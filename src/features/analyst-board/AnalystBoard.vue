<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from "vue";
import MarketSelector from "./MarketSelector.vue";
import BetaDistribution from "./BetaDistribution.vue";
import { analystBeta, type SimulationSummary } from "./beta";
import { marketBeta, type Book, type TopK } from "./book";
import { useAnalystBook } from "./useAnalystBook";

const token = ref(""),
  label = ref("");
const point = ref(50),
  certainty = ref(50),
  k = ref(3),
  allLevels = ref(false);
const topK = computed<TopK>(() =>
  allLevels.value
    ? "max"
    : Number.isInteger(k.value) && k.value >= 0
      ? k.value
      : 0,
);
const kValid = computed(
  () => allLevels.value || (Number.isInteger(k.value) && k.value >= 0),
);
const analyst = computed(() => {
  if (typeof point.value !== "number" || typeof certainty.value !== "number")
    return null;
  try {
    return analystBeta(point.value / 100, certainty.value / 100);
  } catch {
    return null;
  }
});
const { book, status, ready, retry } = useAnalystBook(token);
const visibleLive = shallowRef<Book | null>(null),
  frozen = shallowRef<Book | null>(null);
let redraw: ReturnType<typeof setTimeout> | undefined;
watch(book, (value) => {
  if (!value || !value.synchronized) {
    clearTimeout(redraw);
    redraw = undefined;
    visibleLive.value = value;
    return;
  }
  if (redraw === undefined)
    redraw = setTimeout(() => {
      visibleLive.value = book.value;
      redraw = undefined;
    }, 250);
});
watch(token, () => {
  frozen.value = null;
  visibleLive.value = null;
});
const displayed = computed(() => frozen.value ?? visibleLive.value);
const market = computed(() => {
  if (!displayed.value) return null;
  try {
    return marketBeta(displayed.value, topK.value);
  } catch {
    return null;
  }
});
function capture() {
  if (ready.value && book.value) frozen.value = structuredClone(book.value);
}
const fullDepth = ref(false);
const rows = computed(() => {
  const value = displayed.value;
  const selected = market.value;
  if (!value) return [];
  const bids = [...value.bids].sort((a, b) => b.price - a.price);
  const asks = [...value.asks].sort((a, b) => a.price - b.price);
  const bidIncluded = new Set(selected?.bids.map((l) => l.price));
  const askIncluded = new Set(selected?.asks.map((l) => l.price));
  return [
    ...(fullDepth.value ? asks : asks.slice(0, 20))
      .reverse()
      .map((l) => ({ ...l, side: "Ask", included: askIncluded.has(l.price) })),
    ...(fullDepth.value ? bids : bids.slice(0, 20)).map((l) => ({
      ...l,
      side: "Bid",
      included: bidIncluded.has(l.price),
    })),
  ];
});
const simulation = shallowRef<SimulationSummary | null>(null);
const simulationStatus = ref("Updating…");
let worker: Worker | null = null;
let simulationTimer: ReturnType<typeof setTimeout> | undefined;
let requestId = 0;
watch(
  analyst,
  (value) => {
    const id = ++requestId;
    clearTimeout(simulationTimer);
    worker?.terminate();
    worker = null;
    simulation.value = null;
    simulationStatus.value = value ? "Updating…" : "Enter valid inputs.";
    if (!value) return;
    simulationTimer = setTimeout(() => {
      try {
        worker = new Worker(
          new URL("./simulation.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.onmessage = (event) => {
          if (id !== requestId || event.data.id !== id) return;
          simulation.value = event.data.result ?? null;
          simulationStatus.value = event.data.error ?? "";
          worker?.terminate();
          worker = null;
        };
        worker.onerror = () => {
          if (id === requestId)
            simulationStatus.value = "Simulation unavailable.";
          worker?.terminate();
          worker = null;
        };
        worker.postMessage({ id, alpha: value.alpha, beta: value.beta });
      } catch {
        simulationStatus.value = "Simulation unavailable in this browser.";
      }
    }, 200);
  },
  { immediate: true },
);
onUnmounted(() => {
  requestId++;
  clearTimeout(redraw);
  clearTimeout(simulationTimer);
  worker?.terminate();
});
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const money = (v: number) =>
  v.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
const timestamp = computed(() => {
  if (!displayed.value) return "";
  const n = Number(displayed.value.timestamp);
  return Number.isFinite(n)
    ? new Date(n < 1e12 ? n * 1000 : n).toLocaleString()
    : displayed.value.timestamp;
});
</script>

<template>
  <main class="analyst-board w-full min-w-0 space-y-6 p-4 md:p-6">
    <header>
      <p
        class="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
      >
        Analysis tools
      </p>
      <h1 class="mt-2 text-2xl font-semibold">Analyst Board</h1>
      <p class="mt-2 max-w-3xl text-sm text-muted-foreground">
        Compare your belief about one outcome with a model-implied Beta estimate
        from its order book.
      </p>
    </header>
    <MarketSelector v-model="token" @label="label = $event" />
    <p v-if="label" class="text-sm font-medium">{{ label }}</p>
    <div
      class="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-[minmax(220px,0.8fr)_minmax(0,1fr)_minmax(0,1.2fr)]"
    >
      <section class="board-panel space-y-6">
        <h2 class="text-lg font-semibold">1. Your Inputs</h2>
        <div class="space-y-3">
          <label for="board-point" class="text-sm font-medium"
            >Point estimate (%)</label
          ><input
            id="board-point"
            v-model.number="point"
            class="board-input w-full"
            type="number"
            min="0"
            max="100"
            step="any"
          /><input
            v-model.number="point"
            aria-label="Point estimate slider"
            class="w-full accent-blue-600"
            type="range"
            min="0"
            max="100"
            step="0.1"
          />
          <div class="flex justify-between text-xs text-muted-foreground">
            <span>0 (0%)</span>
            <span>1 (100%)</span>
          </div>
          <p class="text-xs text-muted-foreground">
            Your estimated probability of the selected outcome: 0–100%.
            Endpoints are treated as very near 0% and 100% so the distribution
            remains defined.
          </p>
        </div>
        <div class="space-y-3">
          <label for="board-certainty" class="text-sm font-medium"
            >Certainty (%)</label
          ><input
            id="board-certainty"
            v-model.number="certainty"
            class="board-input w-full"
            type="number"
            min="0"
            max="100"
            step="0.1"
          /><input
            v-model.number="certainty"
            aria-label="Certainty slider"
            class="w-full accent-blue-600"
            type="range"
            min="0"
            max="100"
            step="0.1"
          />
          <p class="text-xs text-muted-foreground">
            0% is broad (ν = 2); 100% is near your point estimate (ν = 10,000).
            Adjust until the shaded 90% range matches your belief.
          </p>
        </div>
        <div class="space-y-3 border-t border-border pt-5">
          <label for="board-k" class="text-sm font-medium"
            >Top K price levels per side</label
          ><input
            id="board-k"
            v-model.number="k"
            :disabled="allLevels"
            class="board-input w-full"
            type="number"
            min="0"
            step="1"
          /><label class="flex items-center gap-2 text-sm"
            ><input v-model="allLevels" type="checkbox" />Max — all available
            levels</label
          >
          <p class="text-xs text-muted-foreground">
            0 selects no depth. K counts aggregated price levels, not individual
            orders.
          </p>
          <p v-if="!kValid" role="alert" class="text-sm text-destructive">
            Enter a nonnegative whole number.
          </p>
        </div>
      </section>
      <section class="board-panel space-y-4" data-test="analyst-panel">
        <h2 class="text-lg font-semibold">2. Your Belief</h2>
        <p class="text-xs text-muted-foreground">
          Subjective Beta distribution
        </p>
        <BetaDistribution
          v-if="analyst"
          :summary="analyst"
          name="Your belief"
        />
        <p v-else role="alert" class="text-sm text-destructive">
          Enter a point estimate of 0–100% and certainty of 0–100%.
        </p>
        <div class="space-y-3 border-t border-border pt-4">
          <h3 class="text-sm font-medium">
            Monte Carlo estimates · 10,000 draws
          </h3>
          <p class="text-xs text-muted-foreground">
            Seed 42026 · these sample estimates are separate from the exact
            statistics above.
          </p>
          <p v-if="simulationStatus" role="status" class="text-sm">
            {{ simulationStatus }}
          </p>
          <dl
            v-if="simulation"
            class="grid grid-cols-2 gap-3 text-sm font-mono"
          >
            <div>
              <dt class="text-muted-foreground">Sample mean</dt>
              <dd>{{ pct(simulation.mean) }}</dd>
            </div>
            <div>
              <dt class="text-muted-foreground">Sample SD</dt>
              <dd>{{ pct(simulation.sd) }}</dd>
            </div>
            <div>
              <dt class="text-muted-foreground">P05</dt>
              <dd>{{ pct(simulation.p05) }}</dd>
            </div>
            <div>
              <dt class="text-muted-foreground">P95</dt>
              <dd>{{ pct(simulation.p95) }}</dd>
            </div>
          </dl>
        </div>
      </section>
      <section class="board-panel min-w-0 space-y-4" data-test="market-panel">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold">3. Market’s Beliefs</h2>
          <span class="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{{
            frozen ? "Frozen snapshot" : ready ? "Live" : "Unavailable"
          }}</span>
        </div>
        <p role="status" class="text-sm text-muted-foreground">{{ status }}</p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="board-button"
            :disabled="!ready"
            data-test="capture"
            @click="capture"
          >
            {{
              frozen ? "Refresh Snapshot" : "Capture Snapshot"
            }}</button><button
            v-if="frozen"
            type="button"
            class="board-button"
            data-test="resume"
            @click="frozen = null"
          >
            Resume Live</button
          ><button
            v-if="token && !ready"
            type="button"
            class="board-button"
            @click="retry"
          >
            Retry connection
          </button>
        </div>
        <p v-if="displayed" class="text-xs text-muted-foreground">
          {{ frozen ? "Captured book" : "Book updated" }}: {{ timestamp }} ·
          tick {{ (displayed.tickSize * 100).toFixed(3) }}¢
        </p>
        <template v-if="market">
          <dl class="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 text-sm">
            <div>
              <dt class="text-muted-foreground">Total Depth</dt>
              <dd class="font-mono" data-test="total-depth">
                {{ money(market.totalDepth) }}
              </dd>
            </div>
            <div>
              <dt class="text-muted-foreground">Included levels</dt>
              <dd class="font-mono">
                {{ market.bids.length }} bid / {{ market.asks.length }} ask
              </dd>
            </div>
            <div>
              <dt class="text-muted-foreground">Max Bet (ask capital)</dt>
              <dd class="font-mono">{{ money(market.maxBet) }}</dd>
            </div>
            <div>
              <dt class="text-muted-foreground">Max Exit (bid capital)</dt>
              <dd class="font-mono">{{ money(market.maxExit) }}</dd>
            </div>
          </dl>
          <p class="text-xs text-muted-foreground">
            Total Depth combines bid and ask capital. Max Bet is the displayed
            buy-side amount; liquidity can change before execution.
          </p>
          <BetaDistribution
            v-if="market.distribution"
            :summary="market.distribution"
            name="Model-implied market belief"
          />
          <p v-else role="status" class="rounded-lg bg-muted p-3 text-sm">
            {{ market.reason }}
          </p>
          <p
            v-if="market.effectiveSpread !== null"
            class="text-xs font-mono text-muted-foreground"
          >
            Bid VWAP {{ pct(market.vwapBid!) }} · Ask VWAP
            {{ pct(market.vwapAsk!) }} · Effective spread
            {{ (market.effectiveSpread * 100).toFixed(3) }}¢
          </p>
        </template>
        <div v-if="displayed" class="space-y-2 border-t border-border pt-4">
          <h3 class="text-sm font-medium">Order book · {{ label }}</h3>
          <p class="text-xs text-muted-foreground">
            Highlighted rows are included in Top K. Prices are cents per share;
            capital = price × shares.
          </p>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-muted-foreground" aria-live="polite">
              Showing {{ rows.length }} of
              {{ displayed.bids.length + displayed.asks.length }} levels
            </p>
            <button
              v-if="displayed.asks.length > 20 || displayed.bids.length > 20"
              type="button"
              :aria-expanded="fullDepth"
              aria-controls="board-order-book"
              data-test="depth-toggle"
              class="board-button"
              @click="fullDepth = !fullDepth"
            >
              {{
                fullDepth
                  ? "Show best 20 levels per side"
                  : `Show all ${displayed.bids.length + displayed.asks.length} levels`
              }}
            </button>
          </div>
          <div
            id="board-order-book"
            :class="fullDepth ? 'max-h-none' : 'max-h-72'"
            class="overflow-auto rounded-lg border border-border"
          >
            <table class="w-full text-right text-xs">
              <thead class="sticky top-0 bg-card">
                <tr>
                  <th class="p-2 text-left">Side</th>
                  <th class="p-2">Price (¢)</th>
                  <th class="p-2">Shares</th>
                  <th class="p-2">Capital ($)</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in rows"
                  :key="`${row.side}-${row.price}`"
                  :class="row.included ? 'bg-blue-500/10' : ''"
                >
                  <td
                    class="p-2 text-left"
                    :class="
                      row.side === 'Ask' ? 'text-red-700' : 'text-green-700'
                    "
                  >
                    {{ row.side }}{{ row.included ? " ✓" : "" }}
                  </td>
                  <td class="p-2 font-mono">
                    {{ (row.price * 100).toFixed(3) }}
                  </td>
                  <td class="p-2 font-mono">
                    {{
                      row.size.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })
                    }}
                  </td>
                  <td class="p-2 font-mono">
                    {{ (row.price * row.size).toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p
            v-if="displayed.lastTradePrice !== null"
            class="text-xs text-muted-foreground"
          >
            Last trade: {{ (displayed.lastTradePrice * 100).toFixed(3) }}¢
          </p>
        </div>
      </section>
    </div>
  </main>
</template>
<style>
@reference "../../style.css";
.analyst-board .board-panel {
  @apply min-w-0 rounded-xl border border-border bg-card p-4 md:p-5;
}
.analyst-board .board-input,
.board-input {
  @apply rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50;
}
.board-button {
  @apply rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50;
}
</style>
