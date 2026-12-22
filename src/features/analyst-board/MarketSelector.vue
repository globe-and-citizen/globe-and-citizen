<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useMarketData } from "@/queries";
import { type PolymarketGammaSearchMarket } from "@/api/polymarket";
import type { PolymarketMarket } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ChevronDown from "@/assets/icons/chevron-down.svg";
import SearchDialog from "@/components/HistoricalCorrelation/SearchDialog.vue";

const token = defineModel<string>({ required: true });
const emit = defineEmits<{ label: [value: string] }>();
const url = ref("");
const endpoint = ref<string | null>(null);
const error = ref("");
const marketId = ref("");
const {
  data,
  isFetching,
  error: queryError,
} = useMarketData(endpoint, "analyst-board");
const markets = computed<PolymarketMarket[]>(() => {
  const value = data.value;
  if (!value) return [];
  return "markets" in value && Array.isArray(value.markets)
    ? value.markets
    : [value as PolymarketMarket];
});
const market = computed(() =>
  markets.value.find((m) => m.id === marketId.value),
);
function array(value: unknown): string[] {
  try {
    const result = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(result) ? result.map(String) : [];
  } catch {
    return [];
  }
}
const outcomes = computed(() => {
  const names = array(market.value?.outcomes),
    ids = array(market.value?.clobTokenIds);
  return names
    .map((name, i) => ({ name, id: ids[i] ?? "" }))
    .filter((o) => /^\d+$/.test(o.id));
});
watch(markets, (ms) => {
  marketId.value =
    ms.find((m) => m.id === marketId.value)?.id ?? ms[0]?.id ?? "";
});
watch(outcomes, (os) => {
  if (!os.some((o) => o.id === token.value)) token.value = os[0]?.id ?? "";
});
watch([market, token], () =>
  emit(
    "label",
    `${market.value?.question ?? ""}${token.value ? " — " + (outcomes.value.find((o) => o.id === token.value)?.name ?? "") : ""}`,
  ),
);
function loadUrl() {
  error.value = "";
  try {
    const parsed = new URL(url.value.trim());
    if (
      !["polymarket.com", "www.polymarket.com"].includes(parsed.hostname) ||
      !["https:", "http:"].includes(parsed.protocol)
    )
      throw new Error();
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (!["event", "market"].includes(parts[0]) || !parts[1]) throw new Error();
    const type =
      parts[0] === "market" || parts.length > 2 ? "markets" : "events";
    const slug = parts[parts.length - 1];
    const nextEndpoint = `/${type}/slug/${encodeURIComponent(slug)}`;
    if (endpoint.value !== nextEndpoint) {
      token.value = "";
      marketId.value = "";
      endpoint.value = nextEndpoint;
    }
  } catch {
    error.value = "Enter a Polymarket event or market URL.";
  }
}
const open = ref(false);
function choose(m: PolymarketGammaSearchMarket) {
  if (!m.slug) return;
  url.value = `https://polymarket.com/market/${m.slug}`;
  loadUrl();
  open.value = false;
}
</script>

<template>
  <section class="rounded-xl border border-border bg-card p-5 space-y-5">
    <div class="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div>
        <h2 class="text-sm font-semibold text-foreground">Select 1 Market</h2>
        <p class="mt-1 text-xs text-muted-foreground">
          Paste a Polymarket URL or open search.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="w-fit justify-self-start xl:justify-self-end"
        @click="open = true"
        >Open Search</Button
      >
    </div>

    <SearchDialog
      v-model:open="open"
      single
      :selected-market-id="marketId"
      @select="choose"
    />

    <form
      class="space-y-4 rounded-xl border border-border bg-muted/30 p-4"
      @submit.prevent="loadUrl"
    >
      <div
        class="border-b border-border pb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground"
      >
        Market
      </div>
      <div class="flex flex-col gap-1.5">
        <label
          for="board-market-url"
          class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
          >Event or market URL</label
        >
        <div class="flex flex-wrap gap-2">
          <Input
            id="board-market-url"
            v-model="url"
            class="h-10 min-w-0 flex-1 basis-48"
            placeholder="https://polymarket.com/event/..."
            type="url"
            required
            @change="loadUrl"
          />
          <Button
            type="submit"
            variant="outline"
            class="h-10"
            :disabled="isFetching"
            >{{ isFetching ? "Loading…" : "Load market" }}</Button
          >
        </div>
      </div>
      <p
        v-if="error || queryError"
        role="alert"
        class="text-sm text-destructive"
      >
        {{ error || "Could not load this market. Check the URL and retry." }}
      </p>
      <div
        v-if="markets.length"
        class="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      >
        <div class="flex min-w-0 flex-col gap-1.5">
          <label
            for="board-market"
            class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >Select market</label
          >
          <div class="relative min-w-0">
            <select
              id="board-market"
              v-model="marketId"
              :disabled="isFetching"
              class="h-10 w-full min-w-0 appearance-none rounded-lg border border-input bg-background pl-3 pr-10 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option v-for="m in markets" :key="m.id" :value="m.id">
                {{ m.question }}
              </option>
            </select>
            <ChevronDown
              aria-hidden="true"
              class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
            />
          </div>
        </div>
        <div v-if="outcomes.length" class="flex min-w-0 flex-col gap-1.5">
          <label
            for="board-outcome"
            class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >Select outcome</label
          >
          <div class="relative min-w-0">
            <select
              id="board-outcome"
              v-model="token"
              :disabled="isFetching"
              class="h-10 w-full min-w-0 appearance-none rounded-lg border border-input bg-background pl-3 pr-10 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option
                v-for="outcome in outcomes"
                :key="outcome.id"
                :value="outcome.id"
              >
                {{ outcome.name }}
              </option>
            </select>
            <ChevronDown
              aria-hidden="true"
              class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
            />
          </div>
        </div>
      </div>
      <p
        v-if="market && !outcomes.length"
        class="text-sm text-muted-foreground"
      >
        This market has no available outcome tokens.
      </p>
      <p v-if="market?.closed" class="text-sm text-muted-foreground">
        This market is closed; an active two-sided book may be unavailable.
      </p>
    </form>
  </section>
</template>
