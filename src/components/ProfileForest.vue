<script setup>
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES } from '../domain/countries.js'
import { log, ratioText } from '../charts/scale.js'
import { TYPE_COLORS, AXIS, GRID, INK, INK_2 } from '../theme.js'
import { showTooltip, hideTooltip } from '../tooltip.js'

const W = 560, ROW = 30, M = { l: 130, r: 70, t: 8, b: 28 }
const store = useDashboardStore()
const { profile, focus } = storeToRefs(store)
const x = log([0.125, 8], [M.l, W - M.r])
const ticks = [0.25, 0.5, 1, 2, 4]
const height = () => M.t + profile.value.length * ROW + M.b

function hover(event, c) {
  showTooltip(event, `${COUNTRIES[c.country]} · ${c.type}`, c.enough
    ? [`${ratioText(c.ratio)} (95% CI ${c.ci[0].toFixed(2)}–${c.ci[1].toFixed(2)})`, `${c.observed} observed · ${c.expected.toFixed(1)} expected`]
    : [`${c.observed} observed · too few expected deaths`])
}
</script>

<template>
  <section id="profile-forest" class="hud-panel" aria-labelledby="forest-title">
    <h2 id="forest-title" class="hud-title mb-1">Profile · {{ COUNTRIES[focus.country] }}</h2>
    <p class="mb-2 text-xs text-[var(--ink-2)]">Ratio to the other elites with its 95% confidence interval. A bar that crosses 1× is not conclusive.</p>
    <svg :viewBox="`0 0 ${W} ${height()}`" class="w-full" role="img" :aria-label="`Death-type ratios for ${COUNTRIES[focus.country]}`">
      <g v-for="t in ticks" :key="t">
        <line :x1="x(t)" :x2="x(t)" :y1="M.t" :y2="height() - M.b" :stroke="t === 1 ? AXIS : GRID" :stroke-width="t === 1 ? 1.5 : 1" />
        <text :x="x(t)" :y="height() - M.b + 16" text-anchor="middle" font-size="11" :fill="INK_2" class="num">{{ t }}×</text>
      </g>
      <g v-for="(c, i) in profile" :key="c.type" class="cursor-pointer" tabindex="0"
         @pointermove="hover($event, c)" @focus="hover($event, c)" @pointerleave="hideTooltip" @blur="hideTooltip"
         @click="store.setFocus(null, c.type)">
        <rect :x="0" :y="M.t + i * ROW" :width="W" :height="ROW" :fill="c.type === focus.type ? 'rgba(255,255,255,0.05)' : 'transparent'" />
        <text :x="M.l - 10" :y="M.t + i * ROW + ROW / 2 + 4" text-anchor="end" font-size="12" :fill="c.type === focus.type ? INK : INK_2">{{ c.type }}</text>
        <template v-if="c.enough">
          <line :x1="x(c.ci[0])" :x2="x(c.ci[1])" :y1="M.t + i * ROW + ROW / 2" :y2="M.t + i * ROW + ROW / 2" :stroke="TYPE_COLORS[c.type]" stroke-width="2" stroke-linecap="round" />
          <circle :cx="x(c.ratio)" :cy="M.t + i * ROW + ROW / 2" r="5" :fill="TYPE_COLORS[c.type]" stroke="#191919" stroke-width="2" />
          <text :x="W - M.r + 8" :y="M.t + i * ROW + ROW / 2 + 4" font-size="11" :fill="INK" class="num">{{ ratioText(c.ratio) }}</text>
        </template>
        <text v-else :x="x(1)" :y="M.t + i * ROW + ROW / 2 + 4" text-anchor="middle" font-size="11" :fill="INK_2">too few deaths ({{ c.observed }})</text>
      </g>
    </svg>
  </section>
</template>
