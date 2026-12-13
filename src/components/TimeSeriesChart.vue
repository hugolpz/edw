<script setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore, YEAR_MIN, YEAR_MAX } from '../stores/dashboard.js'
import { COUNTRIES } from '../domain/countries.js'
import { linear } from '../charts/scale.js'
import { TYPE_COLORS, ALERT, AXIS, GRID, INK, INK_2 } from '../theme.js'
import { showTooltip, hideTooltip } from '../tooltip.js'

const W = 1100, H = 230, HC = 120, M = { l: 44, r: 16, t: 12, b: 26 }
const H_THRESHOLD = 4
const store = useDashboardStore()
const { series, focus, years } = storeToRefs(store)

const points = computed(() => series.value.points)
const x = linear([YEAR_MIN, YEAR_MAX], [M.l, W - M.r])
const mid = (p) => x(p.start + (p.end - p.start + 1) / 2)
const maxY = computed(() => Math.max(4, ...points.value.map((p) => Math.max(p.observed, p.upper))))
const y = computed(() => linear([0, maxY.value], [H - M.b, M.t]))
const yC = computed(() => linear([0, Math.max(H_THRESHOLD * 1.5, ...points.value.map((p) => p.cusum))], [HC - M.b, M.t]))

const band = computed(() => {
  const top = points.value.map((p) => `${mid(p)},${y.value(p.upper)}`)
  const bottom = [...points.value].reverse().map((p) => `${mid(p)},${y.value(p.expected)}`)
  return `M${top.join('L')}L${bottom.join('L')}Z`
})
const line = (key, scale) => `M${points.value.map((p) => `${mid(p)},${scale(p[key])}`).join('L')}`
const decades = Array.from({ length: 13 }, (_, i) => 1900 + i * 10)
const yTicks = computed(() => {
  const step = Math.max(1, Math.ceil(maxY.value / 4))
  return Array.from({ length: 5 }, (_, i) => i * step).filter((t) => t <= maxY.value)
})

function hover(event, p) {
  showTooltip(event, `${p.start}–${p.end} · ${COUNTRIES[focus.value.country]} · ${focus.value.type}`, [
    `${p.observed} observed · ${p.expected.toFixed(1)} expected`,
    p.flagged ? 'above the 95% upper bound: flagged' : 'within the expected range',
    `CUSUM ${p.cusum.toFixed(1)} (alarm above ${H_THRESHOLD})`,
  ])
}
</script>

<template>
  <section id="time-series" class="hud-panel" aria-labelledby="series-title">
    <div class="mb-1 flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="series-title" class="hud-title">Surveillance · {{ COUNTRIES[focus.country] }} · {{ focus.type }}</h2>
      <p class="text-sm">
        <template v-if="series.onset">
          Sustained excess from <strong class="num">{{ series.onset }}</strong>, alarm raised in the {{ series.alarm }}–{{ series.alarm + 4 }} bin.
        </template>
        <template v-else><span class="text-[var(--ink-2)]">No sustained excess (CUSUM below its alarm line).</span></template>
      </p>
    </div>
    <div class="mb-2 flex flex-wrap gap-4 text-xs text-[var(--ink-2)]">
      <span class="flex items-center gap-1"><span class="inline-block h-0.5 w-4" :style="{ background: TYPE_COLORS[focus.type] }"></span>observed deaths per 5 years</span>
      <span class="flex items-center gap-1"><span class="inline-block h-0.5 w-4" :style="{ background: INK_2 }"></span>expected from other elites</span>
      <span class="flex items-center gap-1"><span class="inline-block h-2 w-4 rounded-sm bg-white/10"></span>expected to 95% upper bound</span>
      <span class="flex items-center gap-1"><span class="inline-block h-2 w-2 rounded-full" :style="{ background: ALERT }"></span>flagged bin</span>
      <span class="flex items-center gap-1"><span class="inline-block h-2 w-4 rounded-sm" style="background: rgba(51,140,237,0.18)"></span>current window</span>
    </div>
    <svg :viewBox="`0 0 ${W} ${H}`" class="w-full" role="img" :aria-label="`Observed and expected ${focus.type} deaths over time`">
      <rect v-if="years.from > YEAR_MIN || years.to < YEAR_MAX" :x="x(years.from)" :y="M.t" :width="Math.max(2, x(years.to + 1) - x(years.from))" :height="H - M.t - M.b" fill="rgba(51,140,237,0.18)" />
      <g v-for="t in yTicks" :key="t">
        <line :x1="M.l" :x2="W - M.r" :y1="y(t)" :y2="y(t)" :stroke="t === 0 ? AXIS : GRID" />
        <text :x="M.l - 6" :y="y(t) + 4" text-anchor="end" font-size="11" :fill="INK_2" class="num">{{ t }}</text>
      </g>
      <text v-for="d in decades" :key="d" :x="x(d)" :y="H - 6" text-anchor="middle" font-size="11" :fill="INK_2" class="num">{{ d }}</text>
      <path :d="band" fill="rgba(255,255,255,0.08)" />
      <path :d="line('expected', y)" fill="none" :stroke="INK_2" stroke-width="2" />
      <path :d="line('observed', y)" fill="none" :stroke="TYPE_COLORS[focus.type]" stroke-width="2" />
      <line v-if="series.onset" :x1="x(series.onset)" :x2="x(series.onset)" :y1="M.t" :y2="H - M.b" :stroke="INK" stroke-width="1" />
      <text v-if="series.onset" :x="x(series.onset) + 4" :y="M.t + 10" font-size="11" :fill="INK">onset {{ series.onset }}</text>
      <g v-for="p in points" :key="p.start" @pointermove="hover($event, p)" @pointerleave="hideTooltip">
        <rect :x="x(p.start)" :y="M.t" :width="x(p.end + 1) - x(p.start)" :height="H - M.t - M.b" fill="transparent" />
        <circle v-if="p.observed > 0 || p.flagged" :cx="mid(p)" :cy="y(p.observed)" :r="p.flagged ? 5 : 3"
                :fill="p.flagged ? ALERT : TYPE_COLORS[focus.type]" stroke="#191919" stroke-width="2" />
      </g>
    </svg>
    <p class="hud-label mt-2">CUSUM · cumulative excess, standardized</p>
    <svg :viewBox="`0 0 ${W} ${HC}`" class="w-full" role="img" aria-label="CUSUM of standardized excess">
      <line :x1="M.l" :x2="W - M.r" :y1="yC(0)" :y2="yC(0)" :stroke="AXIS" />
      <line :x1="M.l" :x2="W - M.r" :y1="yC(H_THRESHOLD)" :y2="yC(H_THRESHOLD)" :stroke="ALERT" stroke-width="1" opacity="0.7" />
      <text :x="M.l + 4" :y="yC(H_THRESHOLD) - 4" font-size="10" :fill="ALERT">alarm line</text>
      <path :d="line('cusum', yC)" fill="none" :stroke="INK" stroke-width="2" />
      <text v-for="d in decades" :key="d" :x="x(d)" :y="HC - 6" text-anchor="middle" font-size="11" :fill="INK_2" class="num">{{ d }}</text>
      <g v-for="p in points" :key="p.start" @pointermove="hover($event, p)" @pointerleave="hideTooltip">
        <rect :x="x(p.start)" :y="M.t" :width="x(p.end + 1) - x(p.start)" :height="HC - M.t - M.b" fill="transparent" />
      </g>
    </svg>
  </section>
</template>
