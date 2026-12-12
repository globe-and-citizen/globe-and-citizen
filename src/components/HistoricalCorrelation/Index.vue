<template>
  <main class="flex w-full flex-col gap-6 px-4 py-4 md:px-6 md:py-8 xl:px-8">
    <header class="w-full rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm lg:p-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <div class="flex items-center gap-2">
            <div class="h-2 w-2 rounded-full bg-secondary animate-pulse"/>
            <span class="text-xs font-semibold uppercase tracking-[0.2em] text-base-content/60">
              Correlation Monitor
            </span>
          </div>
          <h1 class="text-2xl font-semibold tracking-tight text-base-content lg:text-3xl">
            Historical Price Correlation
          </h1>
          <p class="max-w-2xl text-sm leading-relaxed text-base-content/70">
            Pick any two markets/outcomes + date range, then generate historical correlation scatter.
          </p>
        </div>
      </div>
    </header>

    <section class="w-full rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm lg:p-6">
      <MarketSelectionForm
        v-model:x-axis-name="xAxisName"
        v-model:y-axis-name="yAxisName"
        v-model:token-id-a="tokenIdA"
        v-model:token-id-b="tokenIdB"
        v-model:start-date="startDate"
        v-model:end-date="endDate"
        v-model:window="historyWindow"
        v-model:bucket-seconds="bucketSeconds"
        :is-loading="isLoading"
        @generate="onGenerate"
        @update:chart-title="(t: string) => chartTitle = t"
      />
    </section>

    <div
      v-if="errorMsg"
      class="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
      role="alert"
    >
      <strong>Error:</strong>
      <div class="whitespace-pre-wrap break-words mt-1">{{ errorMsg }}</div>
    </div>

    <HistoricalScatterPlot
      v-model:paired-samples-count="pairedSamplesCount"
      :x-history="marketAHistory"
      :y-history="marketBHistory"
      :x-label="xAxisName"
      :y-label="yAxisName"
      :title="chartTitle"
      :tolerance="toleranceMinutes"
    />

    <div class="rounded-md border border-base-300 bg-base-200/60 px-3 py-2.5">
      <p class="font-mono text-xs leading-relaxed text-base-content/70">
        {{ statusMessage }}
      </p>
    </div>
  </main>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {toast} from "vue-sonner";
import HistoricalScatterPlot from "./HistoricalScatterPlot.vue";
import MarketSelectionForm from "./MarketSelectionForm.vue";
import {
  getPolymarketPricesHistories,
  POLYMARKET_MAX_RANGE_SECONDS,
  type PolymarketPriceHistoryInterval,
  type PolymarketPriceHistoryPoint,
} from "@/api/polymarket.ts";

defineOptions({name: "HistoricalCorrelationPage"});

const isLoading = ref(false);
const statusMessage = ref("Choose two markets, dates, then click Generate.");

const xAxisName = ref("");
const yAxisName = ref("");
const tokenIdA = ref("");
const tokenIdB = ref("");
const startDate = ref("");
const endDate = ref("");
// "custom" = use the begin/end dates; otherwise a v2 relative interval.
const historyWindow = ref<"custom" | PolymarketPriceHistoryInterval>("custom");
// 0 = let the server pick the grain.
const bucketSeconds = ref(0);
// Bucket width the server actually served, used when bucketSeconds is auto.
const servedResolution = ref(0);
const pairedSamplesCount = ref(0);
const chartTitle = ref("");
const errorMsg = ref("");

const marketAHistory = ref<PolymarketPriceHistoryPoint[]>([]);
const marketBHistory = ref<PolymarketPriceHistoryPoint[]>([]);

// Pair points within one bucket of each other (minutes, as the plot expects).
const toleranceMinutes = computed(() => {
  const seconds = bucketSeconds.value || servedResolution.value || 60;
  return Math.max(1, Math.round(seconds / 60));
});

const windowLabel = computed(() =>
  historyWindow.value === "custom"
    ? `from ${startDate.value} to ${endDate.value}`
    : `over the last ${historyWindow.value}`,
);

watch(pairedSamplesCount, (v) => {
  statusMessage.value = v
    ? `Generated ${v} historical paired samples ${windowLabel.value}.`
    : "No paired samples generated.";
}, { immediate: true });

const onGenerate = async () => {
  if (!tokenIdA.value || !tokenIdB.value) {
    toast.error("Select two outcomes first.");
    return;
  }

  const isCustom = historyWindow.value === "custom";
  const bucket = bucketSeconds.value || undefined;

  // Dates are only read for "Custom dates"; relative windows send just `interval`.
  // `start` is inclusive and `end` exclusive (v2), so end at the start of
  // the day after the chosen end date to include it.
  const startSec = isCustom ? Math.floor(new Date(startDate.value).getTime() / 1000) : 0;
  const endSec = isCustom ? Math.floor(new Date(endDate.value).getTime() / 1000) + 24 * 60 * 60 : 0;

  if (isCustom) {
    if (!startDate.value || !endDate.value) {
      toast.error("Select begin and end date.");
      return;
    }
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || startSec <= 0 || startSec >= endSec) {
      toast.error("Invalid date range.");
      return;
    }
  }

  // clear previous history
  marketAHistory.value = [];
  marketBHistory.value = [];
  servedResolution.value = 0;

  isLoading.value = true;
  statusMessage.value = "Generating historical correlation...";
  try {
    errorMsg.value = "";

    const collect = (res: Awaited<ReturnType<typeof getPolymarketPricesHistories>>) => {
      marketAHistory.value.push(...res.history_a);
      marketBHistory.value.push(...res.history_b);
      servedResolution.value = Math.max(servedResolution.value, res.resolution_seconds);
    };

    if (!isCustom) {
      collect(await getPolymarketPricesHistories({
        market_a: tokenIdA.value,
        market_b: tokenIdB.value,
        interval: historyWindow.value as PolymarketPriceHistoryInterval,
        bucketSeconds: bucket,
      }));
    } else {
      // Explicit start/end windows are capped at 15 days, so page through
      // the range in 15-day chunks ([start, end) — no gap, no overlap).
      let curStart = startSec;
      while (curStart < endSec) {
        const chunkEnd = Math.min(endSec, curStart + POLYMARKET_MAX_RANGE_SECONDS);
        collect(await getPolymarketPricesHistories({
          market_a: tokenIdA.value,
          market_b: tokenIdB.value,
          start: curStart,
          end: chunkEnd,
          bucketSeconds: bucket,
        }));
        curStart = chunkEnd;
      }
    }

    // dedupe by timestamp and sort ascending
    const normalize = (arr: { t: number; p: number }[]) => {
      const map = new Map<number, { t: number; p: number }>();
      for (const it of arr) map.set(it.t, it);
      return Array.from(map.values()).sort((a, b) => a.t - b.t);
    };

    marketAHistory.value = normalize(marketAHistory.value);
    marketBHistory.value = normalize(marketBHistory.value);

    if (!marketAHistory.value.length || !marketBHistory.value.length) {
      // An explicit bucket_seconds is served exactly as asked: if the window is
      // older than that grain's retention, v2 returns an empty page.
      errorMsg.value = bucket
        ? "No price data at this bucket size for the chosen window. Fine buckets are only kept for a limited time; try Auto, 3 hours or 12 hours."
        : "No price data for the chosen window.";
      statusMessage.value = "No price data returned.";
      toast.error("No price data returned");
      return;
    }

    toast.success("Historical correlation generated");
  } catch (error) {
    console.error(error);
    errorMsg.value = error instanceof Error ? error.message : String(error);
    statusMessage.value = "Failed to generate historical correlation.";
    toast.error("Failed to generate historical correlation");
  } finally {
    isLoading.value = false;
  }
};
</script>
