<template>
  <form class="space-y-5" @submit.prevent="handleGenerate">
    <!-- Error banner -->
    <div
      v-if="errorMsg"
      class="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
      role="alert"
    >
      <strong>Error:</strong>
      <div class="whitespace-pre-wrap break-words mt-1">{{ errorMsg }}</div>
    </div>

    <div class="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div>
        <div class="text-sm font-semibold text-foreground">
          Select 2 Markets
        </div>
        <p class="text-xs text-muted-foreground mt-1">
          Paste Polymarket URLs or open search.
        </p>
      </div>

      <Button type="button" variant="outline" @click="openMarketSearchDialog">
        Open Search
      </Button>
    </div>

    <SearchDialog
      v-model:open="openSearchDialog"
      v-model:select-option-a="searchOptionA"
      v-model:select-option-b="searchOptionB"
    />

    <div class="grid gap-4 lg:grid-cols-2">
      <!-- Market A -->
      <div class="space-y-4 rounded-xl border border-base-300 bg-base-200/40 p-4">
        <div
          class="flex items-center justify-between gap-2 border-b border-base-300 pb-2"
        >
          <div class="badge badge-primary badge-sm font-mono">MARKET A</div>
          <span
            class="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/45"
          >
            X axis
          </span>
        </div>

        <div class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Event or market URL
          </label>
          <input
            v-model="marketUrlA"
            :disabled="isLoading"
            placeholder="https://polymarket.com/event/..."
            class="input input-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
            @input="handleInputMarketUrlA"
          />
        </div>

        <div v-if="marketsA?.length > 0" class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Select market
          </label>
          <select
            v-model="marketA"
            :disabled="isLoading"
            class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
          >
            <option v-for="market in marketsA" :key="market.id" :value="market">
              {{ market.question }}
            </option>
          </select>
        </div>

        <div v-if="outcomesA?.length > 0" class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Select outcome
          </label>
          <select
            v-model="tokenIdA"
            :disabled="isLoading"
            class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
          >
            <option
              v-for="outcome in outcomesA"
              :key="outcome.tokenId"
              :value="outcome.tokenId"
            >
              {{ outcome.name }}
            </option>
          </select>
        </div>
      </div>

      <!-- Market B -->
      <div class="space-y-4 rounded-xl border border-base-300 bg-base-200/40 p-4">
        <div
          class="flex items-center justify-between gap-2 border-b border-base-300 pb-2"
        >
          <div class="badge badge-secondary badge-sm font-mono">MARKET B</div>
          <span
            class="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/45"
          >
            Y axis
          </span>
        </div>

        <div class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Event or market URL
          </label>
          <input
            v-model="marketUrlB"
            :disabled="isLoading"
            placeholder="https://polymarket.com/event/..."
            class="input input-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
            @input="handleInputMarketUrlB"
          />
        </div>

        <div v-if="marketsB?.length > 0" class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Select market
          </label>
          <select
            v-model="marketB"
            :disabled="isLoading"
            class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
          >
            <option v-for="market in marketsB" :key="market.id" :value="market">
              {{ market.question }}
            </option>
          </select>
        </div>

        <div v-if="outcomesB?.length > 0" class="field-group flex flex-col gap-1.5">
          <label
            class="field-label text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
          >
            Select outcome
          </label>
          <select
            v-model="tokenIdB"
            :disabled="isLoading"
            class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
          >
            <option
              v-for="outcome in outcomesB"
              :key="outcome.tokenId"
              :value="outcome.tokenId"
            >
              {{ outcome.name }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-4">
      <div
        class="field-group flex flex-col gap-1.5 transition-opacity"
        :class="{'opacity-50': !isCustomWindow}"
      >
        <label
          class="field-label inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
        >
          Begin date
          <FieldHelp label="Begin date">
            First day of price history to fetch (included). Used only when Time window is "Custom dates".
          </FieldHelp>
        </label>
        <input
          v-model="startDate"
          :disabled="isLoading || !isCustomWindow"
          :aria-disabled="!isCustomWindow"
          type="date"
          class="input input-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border px-3 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-60"
        />
      </div>

      <div
        class="field-group flex flex-col gap-1.5 transition-opacity"
        :class="{'opacity-50': !isCustomWindow}"
      >
        <label
          class="field-label inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
        >
          End date
          <FieldHelp label="End date">
            Last day of price history to fetch (included). Long ranges are fetched in 15-day pieces, so they can take a few seconds.
          </FieldHelp>
        </label>
        <input
          v-model="endDate"
          :disabled="isLoading || !isCustomWindow"
          :aria-disabled="!isCustomWindow"
          type="date"
          class="input input-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border px-3 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-60"
        />
      </div>

      <div class="field-group flex flex-col gap-1.5">
        <label
          class="field-label inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
        >
          Time window
          <FieldHelp label="Time window">
            "Custom dates" uses the begin and end dates. The other options fetch a period that ends now; "Market lifetime" goes back to when the market opened.
          </FieldHelp>
        </label>
        <select
          v-model="windowValue"
          :disabled="isLoading"
          class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
        >
          <option
            v-for="opt in windowOptions"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </option>
        </select>
      </div>

      <div class="field-group flex flex-col gap-1.5">
        <label
          class="field-label inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-base-content/65"
        >
          Bucket size
          <FieldHelp label="Bucket size">
            How far apart price points are. Smaller buckets show more detail but are kept for less time: 1 minute for 7 days, 5 minutes for 60 days, 30 minutes for 90 days; 3 and 12 hours are kept permanently. Sizes that won't work with the chosen window or dates are greyed out. Auto lets Polymarket choose. Points from the two markets are paired when they fall within one bucket of each other.
          </FieldHelp>
        </label>
        <select
          v-model.number="bucketSeconds"
          :disabled="isLoading"
          class="select select-bordered h-10 w-full rounded-lg border-base-300 bg-base-100 text-sm border focus:ring-primary/20 px-3"
        >
          <option
            v-for="opt in bucketOptions"
            :key="opt.value"
            :value="opt.value"
            :disabled="opt.disabled"
            :title="opt.reason || undefined"
            class="disabled:text-base-content/35"
          >
            {{ opt.disabled ? `${opt.label} (${opt.reason})` : opt.label }}
          </option>
        </select>
      </div>
    </div>

    <div class="space-y-2">
      <button
        type="submit"
        :disabled="!canGenerate || isLoading"
        :aria-disabled="!canGenerate || isLoading"
        class="btn h-11 w-full text-sm font-semibold tracking-wide transition-all duration-200"
        :class="
          canGenerate && !isLoading
            ? 'btn-primary shadow-md shadow-primary/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30'
            : 'btn-ghost border border-base-300 bg-base-200/80 text-base-content/55'
        "
      >
        {{ isLoading ? "GENERATING..." : "GENERATE HISTORICAL CORRELATION" }}
      </button>

      <p class="text-xs text-base-content/60">
        {{
          canGenerate
            ? "Ready to fetch historical snapshots and compute correlation."
            : "Pick 2 outcomes and a valid start/end date."
        }}
      </p>
    </div>
  </form>
</template>

<script setup lang="ts">
import {computed, ref, watch, onMounted} from "vue";
import type {PolymarketEvent, PolymarketMarket} from "@/types";
import {parseIfString, parsePolymarketUrl} from "@/utils/trading/useTradingUtils.ts";
import {useMarketData} from "@/queries";
import {Button} from "@/components/ui/button";
import {
  POLYMARKET_BUCKET_SECONDS,
  POLYMARKET_INTERVAL_BUCKET_FLOOR,
  type PolymarketGammaSearchEvent,
  type PolymarketPriceHistoryInterval,
  type SelectMarketOption,
} from "@/api/polymarket.ts";
import SearchDialog from "@/components/HistoricalCorrelation/SearchDialog.vue";
import FieldHelp from "@/components/HistoricalCorrelation/FieldHelp.vue";
import {useRoute} from "vue-router";

const route = useRoute();

const tokenIdA = defineModel<string>("tokenIdA", {default: ""});
const tokenIdB = defineModel<string>("tokenIdB", {default: ""});
const startDate = defineModel<string>("startDate", {default: ""});
const endDate = defineModel<string>("endDate", {default: ""});
type WindowValue = "custom" | PolymarketPriceHistoryInterval;
const windowValue = defineModel<WindowValue>("window", {default: "custom"});
// 0 = auto (server picks the grain).
const bucketSeconds = defineModel<number>("bucketSeconds", {default: 0});

const windowOptions: { value: WindowValue; label: string }[] = [
  {value: "custom", label: "Custom dates"},
  {value: "1h", label: "Last hour"},
  {value: "6h", label: "Last 6 hours"},
  {value: "1d", label: "Last day"},
  {value: "1w", label: "Last week"},
  {value: "1m", label: "Last month"},
  {value: "max", label: "Market lifetime"},
];
const allowedWindows = windowOptions.map((o) => o.value as string);

const BUCKET_LABELS: Record<number, string> = {
  60: "1 minute",
  300: "5 minutes",
  1800: "30 minutes",
  10800: "3 hours",
  43200: "12 hours",
};
// Retention per grain (Polymarket v2 docs, checked live 2026-12-13): older
// data at that grain comes back empty. Undefined = kept permanently.
const BUCKET_RETENTION_DAYS: Record<number, number | undefined> = {
  60: 7,
  300: 60,
  1800: 90,
};
// Length of each relative window in seconds; undefined = whole market life.
const INTERVAL_SECONDS: Partial<Record<PolymarketPriceHistoryInterval, number>> = {
  "1h": 3600,
  "6h": 6 * 3600,
  "1d": 86400,
  "1w": 7 * 86400,
  "1m": 30 * 86400,
};
// With interval max/all, buckets finer than this only cover the last 30 days.
const LIFETIME_MIN_BUCKET_SECONDS = 10800;
// A correlation needs several points; fewer buckets than this in the window is useless.
const MIN_POINTS = 3;
const DAY_SECONDS = 86400;

const isCustomWindow = computed(() => windowValue.value === "custom");

type BucketOption = { value: number; label: string; disabled: boolean; reason: string };

/** Why `bucket` can't be used with the selected window or dates ("" = usable). */
function bucketUnavailableReason(bucket: number): string {
  if (!isCustomWindow.value) {
    const iv = windowValue.value as PolymarketPriceHistoryInterval;
    const floor = POLYMARKET_INTERVAL_BUCKET_FLOOR[iv];
    if (floor && bucket < floor) return "not allowed for this window";
    const length = INTERVAL_SECONDS[iv];
    if (length === undefined) {
      return bucket < LIFETIME_MIN_BUCKET_SECONDS ? "only covers the last 30 days" : "";
    }
    return length / bucket < MIN_POINTS ? "too coarse for this window" : "";
  }

  const start = new Date(startDate.value).getTime() / 1000;
  const end = new Date(endDate.value).getTime() / 1000 + DAY_SECONDS; // end date is included
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return "";
  if ((end - start) / bucket < MIN_POINTS) return "too coarse for these dates";
  const retention = BUCKET_RETENTION_DAYS[bucket];
  if (retention && Date.now() / 1000 - start > retention * DAY_SECONDS) {
    return `only kept for ${retention} days`;
  }
  return "";
}

const bucketOptions = computed<BucketOption[]>(() => [
  {value: 0, label: "Auto", disabled: false, reason: ""},
  ...POLYMARKET_BUCKET_SECONDS.map((v) => {
    const reason = bucketUnavailableReason(v);
    return {value: v, label: BUCKET_LABELS[v] ?? `${v}s`, disabled: !!reason, reason};
  }),
]);

// Fall back to Auto when the window or dates make the chosen bucket unusable
// (also covers a bucket restored from a shared link).
watch([bucketOptions, bucketSeconds], ([opts, current]) => {
  if (opts.find((o) => o.value === current)?.disabled !== false) {
    bucketSeconds.value = 0;
  }
}, {immediate: true});

// Map a legacy `fidelity` (minutes) URL param to the nearest v2 bucket.
function nearestBucket(minutes: number): number {
  const target = minutes * 60;
  return POLYMARKET_BUCKET_SECONDS.reduce((best, v) =>
    Math.abs(v - target) < Math.abs(best - target) ? v : best,
  );
}

defineProps<{
  isLoading: boolean;
}>();

const emit = defineEmits(["generate", "update:chartTitle"]);

const canGenerate = computed(() => {
  if (
    !marketA.value ||
    !marketB.value ||
    !tokenIdA.value ||
    !tokenIdB.value
  ) {
    return false;
  }

  if (!isCustomWindow.value) return true;
  if (!startDate.value || !endDate.value) return false;

  const start = new Date(startDate.value).getTime();
  const end = new Date(endDate.value).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && start <= end;
});

function handleGenerate() {
  const url = new URL(window.location.href);

  url.searchParams.set("marketA", marketA.value?.slug ?? "");
  url.searchParams.set("tokenIdA", tokenIdA.value);

  url.searchParams.set("marketB", marketB.value?.slug ?? "");
  url.searchParams.set("tokenIdB", tokenIdB.value);

  // Dates only matter for "Custom dates"; relative windows end "now".
  if (isCustomWindow.value) {
    url.searchParams.set("startDate", startDate.value);
    url.searchParams.set("endDate", endDate.value);
  } else {
    url.searchParams.delete("startDate");
    url.searchParams.delete("endDate");
  }
  url.searchParams.set("window", windowValue.value);
  url.searchParams.set("bucket", String(bucketSeconds.value));
  url.searchParams.delete("interval");
  url.searchParams.delete("fidelity");

  window.history.replaceState({}, "", url.toString());

  emit("generate");
}

interface MarketOutcome {
  name: string;
  tokenId: string;
  buyPrice: number;
}

const marketUrlA = ref("");
const marketUrlB = ref("");
const marketA = ref<PolymarketMarket | null>(null);
const marketB = ref<PolymarketMarket | null>(null);

const marketsA = ref<PolymarketMarket[]>([]);
const marketsB = ref<PolymarketMarket[]>([]);
const errorMsg = ref<string | null>(null);
const endpointsA = ref<string | null>(null);
const endpointsB = ref<string | null>(null);

function computeEndpointFromUrl(url: string): string | null {
  errorMsg.value = null;
  if (!url) return null;

  const parsed = parsePolymarketUrl(url);
  if (!parsed) {
    errorMsg.value = "Invalid Polymarket URL: " + url;
    console.error("Failed to parse polymarket URL: ", url);
    return null
  }

  return parsed.type === "market" ? `/markets/slug/${parsed.slug}` : `/events/slug/${parsed.slug}`;
}

const toMarketList = (value: PolymarketEvent | PolymarketMarket | unknown): PolymarketMarket[] => {
  if (!value || typeof value !== "object") return [];
  if ("markets" in value && Array.isArray((value as PolymarketEvent).markets)) {
    return (value as PolymarketEvent).markets;
  }
  const marketValue = value as PolymarketMarket;
  return marketValue.id ? [marketValue] : [];
};

const {data: marketDataA, error: marketErrorA} = useMarketData(endpointsA, "historical-correlation-a");
const {data: marketDataB, error: marketErrorB} = useMarketData(endpointsB, "historical-correlation-b");

watch(marketErrorA, (err) => {
  errorMsg.value = toMessage(err);
});

watch(marketErrorB, (err) => {
  errorMsg.value = toMessage(err);
});

watch(marketDataA, (value) => {
  marketsA.value = toMarketList(value);

  // if restoring from url queries
  const savedMarketSlugA = route.query.marketA;

  if (typeof savedMarketSlugA === "string") {
    marketA.value =
      marketsA.value.find(m => m.slug === savedMarketSlugA) ?? null;
  }
}, {immediate: true});

watch(marketDataB, (value) => {
  marketsB.value = toMarketList(value);

  // if restoring from url queries
  const savedMarketSlugB = route.query.marketB;

  if (typeof savedMarketSlugB === "string") {
    marketB.value =
      marketsB.value.find(m => m.slug === savedMarketSlugB) ?? null;
  }
}, {immediate: true});

function handleInputMarketUrlA(event: Event) {
  const input = event.target as HTMLInputElement;
  marketUrlA.value = input.value.trim();

  endpointsA.value = computeEndpointFromUrl(marketUrlA.value);
}

function handleInputMarketUrlB(event: Event) {
  const input = event.target as HTMLInputElement;
  marketUrlB.value = input.value.trim();

  endpointsB.value = computeEndpointFromUrl(marketUrlB.value);
}

// нормализатор ошибки в строку
function toMessage(err: unknown): string {
  if (!err) return "";
  if (typeof err === "string") return "Failed to fetch data: " + err;
  if (err instanceof Error) {
    return "Failed to fetch data: " + (err.message || String(err));
  }
  try {
    return "Failed to fetch data: " + String(err);
  } catch {
    return "";
  }
}

const toOutcomes = (market: PolymarketMarket | null): MarketOutcome[] => {
  if (!market) return [];
  const names = (parseIfString(market.outcomes) as string[] | undefined) ?? [];
  const clobIds = (parseIfString(market.clobTokenIds) as string[] | undefined) ?? [];
  const prices = (parseIfString(market.outcomePrices) as string[] | undefined) ?? [];

  return names.map((name, index) => ({
    name,
    tokenId: clobIds[index] || "",
    buyPrice: parseFloat(prices[index] ?? "0") || 0,
  }));
};

const outcomesA = ref<MarketOutcome[]>([]);
const outcomesB = ref<MarketOutcome[]>([]);

watch(marketA, (value) => {
  if (value) {
    const newOutcomes = toOutcomes(value);
    outcomesA.value = newOutcomes;

    // if restoring from url query
    if (pendingTokenIdA.value) {
      const savedOutcome = newOutcomes.find(
        o => o.tokenId === pendingTokenIdA.value
      );

      if (savedOutcome) {
        tokenIdA.value = savedOutcome.tokenId;
        pendingTokenIdA.value = null;
        return;
      }
    }

    const matchingTokenId = findMatchingTokenId(
      outcomesA.value,
      newOutcomes,
      tokenIdA.value
    );

    if (matchingTokenId) {
      tokenIdA.value = matchingTokenId;
    } else {
      tokenIdA.value = newOutcomes[0]?.tokenId || "";
    }
  } else {
    outcomesA.value = [];
    tokenIdA.value = "";
  }
}, {immediate: true});

watch(marketB, (value) => {
  if (value) {
    const newOutcomes = toOutcomes(value);
    outcomesB.value = newOutcomes;

    // if restoring from url queries
    if (pendingTokenIdB.value) {
      const savedOutcome = newOutcomes.find(
        o => o.tokenId === pendingTokenIdB.value
      );

      if (savedOutcome) {
        tokenIdB.value = savedOutcome.tokenId;
        pendingTokenIdB.value = null;
        return;
      }
    }

    const matchingTokenId = findMatchingTokenId(
      outcomesB.value,
      newOutcomes,
      tokenIdB.value
    );

    if (matchingTokenId) {
      tokenIdB.value = matchingTokenId;
    } else {
      tokenIdB.value = newOutcomes[0]?.tokenId || "";
    }
  } else {
    outcomesB.value = [];
    tokenIdB.value = "";
  }
}, {immediate: true});

function findMatchingTokenId(
  oldOutcomes: MarketOutcome[],
  newOutcomes: MarketOutcome[],
  oldTokenId: string,
): string | undefined {
  // Check that both arrays contain the same names
  const oldName = new Set(oldOutcomes.map(o => o.name))
  const newName = new Set(newOutcomes.map(o => o.name))

  if (
    oldName.size !== newName.size ||
    [...oldName].some(name => !newName.has(name))
  ) {
    return
  }

  // Find outcome in the old list by tokenId
  const oldOutcome = oldOutcomes.find(o => o.tokenId === oldTokenId);
  if (!oldOutcome) {
    return undefined
  }

  // Find matching outcome in new list by name
  const newOutcome = newOutcomes.find(o => o.name === oldOutcome.name)

  return newOutcome?.tokenId
}

const selectedOutcomeNameA = computed(() => {
  const selected = outcomesA.value.find((o) => o.tokenId === tokenIdA.value);
  return selected?.name ?? "Market A";
});

const selectedOutcomeNameB = computed(() => {
  const selected = outcomesB.value.find((o) => o.tokenId === tokenIdB.value);
  return selected?.name ?? "Market B";
});

const xAxisName = defineModel<string>("xAxisName", {default: ""});
const yAxisName = defineModel<string>("yAxisName", {default: ""});

watch(selectedOutcomeNameA, (v) => {
  xAxisName.value = v;
}, {immediate: true});

watch(selectedOutcomeNameB, (v) => {
  yAxisName.value = v;
}, {immediate: true});

const chartTitle = computed(() => {
  if (!marketA.value || !marketB.value) return "";
  return `${selectedOutcomeNameA.value.toUpperCase()} - ${marketA.value?.question} vs ${selectedOutcomeNameB.value.toUpperCase()} - ${marketB.value?.question}`;
})

watch(chartTitle, (v) => emit("update:chartTitle", v), {immediate: true});

/// Search
const openSearchDialog = ref(false);

const searchOptionA = ref<SelectMarketOption>({
  name: "Market A",
  event: null,
  market: null,
  isSelected: false,
});

const searchOptionB = ref<SelectMarketOption>({
  name: "Market B",
  event: null,
  market: null,
  isSelected: false,
});

function openMarketSearchDialog() {
  openSearchDialog.value = true;
}

function toPolymarketEventUrl(event: PolymarketGammaSearchEvent | null) {
  const slug = (event?.slug ?? "").trim();
  if (!slug) return "https://polymarket.com";
  return `https://polymarket.com/event/${encodeURIComponent(slug)}`;
}

watch(searchOptionA, (a) => {
  if (a?.isSelected) {
    marketUrlA.value = toPolymarketEventUrl(a.event)
    marketsA.value = a.event?.markets as PolymarketMarket[] ?? [];
    marketA.value = marketsA.value.find(m => m.id === a.market?.id) ?? null;
  } else if (marketUrlA.value !== "" && marketA.value !== null && marketsA.value.length > 0) {
    marketUrlA.value = "";
    marketA.value = null;
    marketsA.value = [];
  }
}, {immediate: true, deep: true})

watch(searchOptionB, (b) => {
  if (b?.isSelected) {
    marketUrlB.value = toPolymarketEventUrl(b.event)
    marketsB.value = b.event?.markets as PolymarketMarket[] ?? [];
    marketB.value = marketsB.value.find(m => m.id === b.market?.id) ?? null;
  } else if (marketUrlB.value !== "" && marketB.value !== null && marketsB.value.length > 0) {
    marketUrlB.value = "";
    marketB.value = null;
    marketsB.value = [];
  }
}, {immediate: true, deep: true})

watch([marketA, marketB], ([a, b]) => {
  if (a && b) {
    // Don't overwrite dates when loading a saved configuration.
    if (typeof route.query.startDate === "string" && typeof route.query.endDate === "string") {
      return;
    }

    const aIso = a.startDateIso ?? "";
    const bIso = b.startDateIso ?? "";

    if (!aIso && !bIso) return;

    startDate.value = aIso > bIso ? aIso : bIso;
    endDate.value = new Date().toISOString().slice(0, 10);
  }
}, {immediate: true});

// restore from queries
const isRestoringFromUrl = ref(false);
const pendingTokenIdA = ref<string | null>(null);
const pendingTokenIdB = ref<string | null>(null);

function restoreFromSavedUrl() {
  const savedMarketSlugA = route.query.marketA;
  const savedTokenIdA = route.query.tokenIdA;

  const savedMarketSlugB = route.query.marketB;
  const savedTokenIdB = route.query.tokenIdB;

  const savedStartDate = route.query.startDate;
  const savedEndDate = route.query.endDate;
  const savedWindow = route.query.window;
  const savedBucket = route.query.bucket;
  // Legacy links (pre v2) carried `fidelity` in minutes.
  const savedFidelity = route.query.fidelity;

  // Not a saved correlation URL
  if (
    typeof savedMarketSlugA !== "string" ||
    typeof savedTokenIdA !== "string" ||
    typeof savedMarketSlugB !== "string" ||
    typeof savedTokenIdB !== "string"
  ) {
    return;
  }

  // Restore basic configuration
  if (typeof savedStartDate === "string") {
    startDate.value = savedStartDate;
  }

  if (typeof savedEndDate === "string") {
    endDate.value = savedEndDate;
  }

  if (typeof savedWindow === "string" && allowedWindows.includes(savedWindow)) {
    windowValue.value = savedWindow as WindowValue;
  }

  if (typeof savedBucket === "string") {
    const parsedBucket = Number(savedBucket);
    if (parsedBucket === 0 || (POLYMARKET_BUCKET_SECONDS as readonly number[]).includes(parsedBucket)) {
      bucketSeconds.value = parsedBucket;
    }
  } else if (typeof savedFidelity === "string") {
    const parsedFidelity = Number(savedFidelity);
    if (Number.isFinite(parsedFidelity) && parsedFidelity > 0) {
      bucketSeconds.value = nearestBucket(parsedFidelity);
    }
  }

  isRestoringFromUrl.value = true;

  // Keep token IDs until the corresponding market/outcomes are loaded.
  pendingTokenIdA.value = savedTokenIdA;
  pendingTokenIdB.value = savedTokenIdB;

  // Trigger your existing market fetching
  endpointsA.value = `/markets/slug/${savedMarketSlugA}`;
  endpointsB.value = `/markets/slug/${savedMarketSlugB}`;

  marketUrlA.value =
    `https://polymarket.com/market/${savedMarketSlugA}`;

  marketUrlB.value =
    `https://polymarket.com/market/${savedMarketSlugB}`;
}

watch([marketA, marketB, tokenIdA, tokenIdB], ([a, b, tokenA, tokenB]) => {
    if (!isRestoringFromUrl.value || !a || !b || !tokenA || !tokenB) {
      return;
    }

    isRestoringFromUrl.value = false;

    emit("generate");
  },
  {flush: "post"}
);

onMounted(() => {
  restoreFromSavedUrl();
});

</script>

<style scoped>
/*
 * Fields use px-3 (12px) on both sides; the trailing icon of each field is
 * placed so its visible edge is also 12px from the right border.
 */

/* Replace the native arrow (which hugs the right edge) with an inset chevron.
   The chevron path spans x 4–12 of its 16px box, so an 8px offset leaves a
   12px visible gap. Text stops 36px from the edge to clear it. */
.select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 2.25rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23737373' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.5rem center;
  background-size: 1rem 1rem;
  cursor: pointer;
}

/* Drop the native calendar icon's extra margin so it sits at the 12px padding edge. */
input[type="date"]::-webkit-calendar-picker-indicator {
  margin: 0;
  padding: 0;
  cursor: pointer;
}

.select:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
