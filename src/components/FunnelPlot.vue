<script setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES } from '../domain/countries.js'
import { funnelLimits } from '../domain/stats.js'
import { log, ratioText } from '../charts/scale.js'
import { ALERT, AXIS, GRID, INK, INK_2 } from '../theme.js'
import { showTooltip, hideTooltip } from '../tooltip.js'

const W = 560, H = 320, M = { l: 48, r: 70, t: 12, b: 36 }
const store = useDashboardStore()
const { acrossCountries, focus } = storeToRefs(store)

const points = computed(() => acrossCountries.value.filter((c) => c.expected > 0))
const maxE = computed(() => Math.max(20, ...points.value.map((p) => p.expected * 1.5)))
const x = computed(() => log([0.5, maxE.value], [M.l, W - M.r]))
const y = log([0.125, 8], [H - M.b, M.t])

function limitPath(z, side) {
  const steps = 60
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const e = 0.5 * (maxE.value / 0.5) ** (i / steps)
    const value = funnelLimits(e, z)[side]
    if (value > 0) pts.push(`${x.value(e).toFixed(1)},${y(value).toFixed(1)}`)
  }
  return `M${pts.join('L')}`
}

// Label positions pushed apart vertically so country names do not overlap.
const labels = computed(() => {
  const placed = points.value
    .map((p) => ({ country: p.country, x: x.value(p.expected) + 9, y: y(p.observed / p.expected || 0.125) + 4 }))
    .sort((a, b) => a.y - b.y)
  for (let i = 1; i < placed.length; i++) {
    if (Math.abs(placed[i].x - placed[i - 1].x) < 70) placed[i].y = Math.max(placed[i].y, placed[i - 1].y + 13)
  }
  return Object.fromEntries(placed.map((l) => [l.country, l]))
})

const outside = (p) => p.observed / p.expected > funnelLimits(p.expected, 3.09)[1]
const yTicks = [0.25, 0.5, 1, 2, 4]
const xTicks = computed(() => [1, 5, 10, 50, 100, 500, 1000].filter((t) => t <= maxE.value))

function hover(event, p) {
  showTooltip(event, `${COUNTRIES[p.country]} · ${p.type}`, [
    `${p.observed} observed · ${p.expected.toFixed(1)} expected`,
    `ratio ${ratioText(p.observed / p.expected)}${outside(p) ? ' · beyond the 99.8% limit' : ''}`,
  ])
}
</script>

<template>
  <section id="funnel-plot" class="hud-panel" aria-labelledby="funnel-title">
    <h2 id="funnel-title" class="hud-title mb-1">Funnel · {{ focus.type }}</h2>
    <p class="mb-2 text-xs text-[var(--ink-2)]">
      Small populations swing by chance. Inside the funnel is noise; a country above the outer line (99.8%) is a signal.
    </p>
    <div class="mb-1 flex flex-wrap gap-4 text-xs text-[var(--ink-2)]">
      <span class="flex items-center gap-1"><span class="inline-block h-0.5 w-4 bg-[var(--ink-2)]"></span>99.8% limit (outer)</span>
      <span class="flex items-center gap-1"><span class="inline-block h-0.5 w-4 bg-[var(--ink-2)] opacity-60"></span>95% limit (inner)</span>
      <span class="flex items-center gap-1"><span class="inline-block h-2 w-2 rounded-full" :style="{ background: ALERT }"></span>beyond 99.8%</span>
    </div>
    <svg :viewBox="`0 0 ${W} ${H}`" class="w-full" role="img" :aria-label="`Funnel plot of ${focus.type} ratios by country`">
      <g v-for="t in yTicks" :key="t">
        <line :x1="M.l" :x2="W - M.r" :y1="y(t)" :y2="y(t)" :stroke="t === 1 ? AXIS : GRID" :stroke-width="t === 1 ? 1.5 : 1" />
        <text :x="M.l - 6" :y="y(t) + 4" text-anchor="end" font-size="11" :fill="INK_2" class="num">{{ t }}×</text>
      </g>
      <g v-for="t in xTicks" :key="t">
        <text :x="x(t)" :y="H - M.b + 16" text-anchor="middle" font-size="11" :fill="INK_2" class="num">{{ t }}</text>
      </g>
      <text :x="(M.l + W - M.r) / 2" :y="H - 4" text-anchor="middle" font-size="11" :fill="INK_2">expected deaths (log scale)</text>
      <path v-for="side in [0, 1]" :key="`a${side}`" :d="limitPath(1.96, side)" fill="none" :stroke="INK_2" stroke-width="1.5" opacity="0.6" />
      <path v-for="side in [0, 1]" :key="`b${side}`" :d="limitPath(3.09, side)" fill="none" :stroke="INK_2" stroke-width="2" />
      <g v-for="p in points" :key="p.country" class="cursor-pointer" tabindex="0"
         @pointermove="hover($event, p)" @focus="hover($event, p)" @pointerleave="hideTooltip" @blur="hideTooltip"
         @click="store.setFocus(p.country)">
        <circle :cx="x(p.expected)" :cy="y(p.observed / p.expected || 0.125)" r="14" fill="transparent" />
        <circle :cx="x(p.expected)" :cy="y(p.observed / p.expected || 0.125)" r="5"
                :fill="outside(p) ? ALERT : p.country === focus.country ? INK : INK_2" stroke="#191919" stroke-width="2" />
        <text :x="labels[p.country].x" :y="labels[p.country].y" font-size="11" stroke="#191919" stroke-width="4" paint-order="stroke"
              :fill="p.country === focus.country || outside(p) ? INK : INK_2">{{ COUNTRIES[p.country] }}</text>
      </g>
    </svg>
  </section>
</template>
