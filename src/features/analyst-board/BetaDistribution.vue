<script setup lang="ts">
import { computed } from "vue";
import { use } from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  AriaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import VChart from "vue-echarts";
import { densityPoints, type BetaSummary } from "./beta";
use([
  LineChart,
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  AriaComponent,
  CanvasRenderer,
]);
const props = defineProps<{ summary: BetaSummary; name: string }>();
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const parameter = (v: number) =>
  v < 0.001 ? v.toExponential(3) : v.toFixed(3);
const option = computed(() => ({
  animation: false,
  aria: {
    enabled: true,
    description: `${props.name} Beta density. Mean ${pct(props.summary.mean)}, 90% interval ${pct(props.summary.p05)} to ${pct(props.summary.p95)}.`,
  },
  grid: { left: 55, right: 15, top: 25, bottom: 40 },
  tooltip: { trigger: "axis", valueFormatter: (v: number) => v.toFixed(3) },
  xAxis: {
    type: "value",
    min: 0,
    max: 1,
    name: "Probability",
    nameLocation: "middle",
    nameGap: 27,
    axisLabel: { formatter: (v: number) => `${Math.round(v * 100)}%` },
  },
  yAxis: {
    type: "value",
    name: "Density",
    axisLabel: {
      formatter: (v: number) =>
        v >= 1000 ? v.toExponential(0) : String(Number(v.toPrecision(3))),
    },
  },
  series: [
    {
      type: "line",
      name: props.name,
      data: densityPoints(props.summary),
      showSymbol: false,
      lineStyle: { color: "#2563eb", width: 2 },
      markArea: {
        silent: true,
        itemStyle: { color: "rgba(37,99,235,0.12)" },
        data: [[{ xAxis: props.summary.p05 }, { xAxis: props.summary.p95 }]],
      },
      markLine: {
        silent: true,
        symbol: "none",
        label: { show: false },
        data: [{ xAxis: props.summary.mean }],
        lineStyle: { color: "#64748b" },
      },
    },
  ],
}));
</script>
<template>
  <div class="space-y-3">
    <p class="font-mono text-sm">
      Beta(α={{ parameter(summary.alpha) }}, β={{ parameter(summary.beta) }})
    </p>
    <p class="text-xs text-muted-foreground">
      {{ summary.shape }} · concentration {{ summary.concentration.toFixed(2) }}
    </p>
    <VChart
      :option="option"
      autoresize
      class="w-full"
      style="display: block; height: 256px"
      :aria-label="`${name} probability density`"
    />
    <p
      v-if="summary.alpha < 1 || summary.beta < 1"
      class="text-xs text-muted-foreground"
    >
      Boundary peaks can extend beyond the plotted interior curve; the interval
      includes their probability mass.
    </p>
    <dl class="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt class="text-muted-foreground">Mean</dt>
        <dd class="font-mono">{{ pct(summary.mean) }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground">Standard deviation</dt>
        <dd class="font-mono">{{ pct(summary.sd) }}</dd>
      </div>
      <div class="col-span-2">
        <dt class="text-muted-foreground">90% equal-tailed interval</dt>
        <dd class="font-mono">
          {{ pct(summary.p05) }} – {{ pct(summary.p95) }} · width
          {{ pct(summary.p95 - summary.p05) }}
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground">Mean − P05</dt>
        <dd class="font-mono">
          {{ ((summary.mean - summary.p05) * 100).toFixed(1) }} pts
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground">P95 − mean</dt>
        <dd class="font-mono">
          {{ ((summary.p95 - summary.mean) * 100).toFixed(1) }} pts
        </dd>
      </div>
    </dl>
  </div>
</template>
