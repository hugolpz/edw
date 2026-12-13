<script setup>
import { storeToRefs } from 'pinia'
import { useDashboardStore, ANALYZED_TYPES } from '../stores/dashboard.js'
import { COUNTRIES } from '../domain/countries.js'
import { ratioColor } from '../theme.js'
import { ratioText } from '../charts/scale.js'
import { showTooltip, hideTooltip } from '../tooltip.js'

const store = useDashboardStore()
const { matrix, focus, loaded } = storeToRefs(store)
const cell = (country, type) => matrix.value.find((c) => c.country === country && c.type === type)
const significant = (c) => c.enough && c.q < 0.05

function hover(event, c) {
  showTooltip(event, `${COUNTRIES[c.country]} · ${c.type}`, c.enough
    ? [`${ratioText(c.ratio)} the other elites (95% CI ${c.ci[0].toFixed(1)}–${c.ci[1].toFixed(1)})`,
       `${c.observed} observed · ${c.expected.toFixed(1)} expected`,
       `adjusted p = ${c.q.toPrecision(2)}${significant(c) ? ' · signal' : ''}`]
    : [`${c.observed} observed · ${c.expected.toFixed(1)} expected`, 'too few expected deaths to test'])
}
</script>

<template>
  <section id="signal-matrix" class="hud-panel" aria-labelledby="matrix-title">
    <h2 id="matrix-title" class="hud-title mb-1">Signal matrix</h2>
    <p class="mb-3 text-xs text-[var(--ink-2)]">
      Each cell: share of that death type compared with the elites of the {{ loaded.length - 1 }} other loaded countries, age-standardized.
      <span class="text-[var(--ink)]">◆</span> marks a signal that survives the false-discovery correction (q &lt; 0.05).
    </p>
    <div class="overflow-x-auto">
      <table class="w-full border-separate text-sm" style="border-spacing: 2px">
        <thead>
          <tr>
            <th></th>
            <th v-for="t in ANALYZED_TYPES" :key="t" class="hud-label px-1 pb-1 text-center font-normal normal-case tracking-normal">
              {{ t }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="country in loaded" :key="country">
            <th class="pr-2 text-left font-normal" :class="country === focus.country ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'">{{ COUNTRIES[country] }}</th>
            <td v-for="t in ANALYZED_TYPES" :key="t" class="p-0">
              <button
                class="num h-9 w-full min-w-[56px] rounded text-xs text-white"
                :class="country === focus.country && t === focus.type ? 'ring-2 ring-white' : ''"
                :style="{ background: ratioColor(cell(country, t).ratio), opacity: cell(country, t).enough ? 1 : 0.6 }"
                :aria-label="`${COUNTRIES[country]}, ${t}: ${ratioText(cell(country, t).ratio)}`"
                @pointermove="hover($event, cell(country, t))"
                @focus="hover($event, cell(country, t))"
                @pointerleave="hideTooltip"
                @blur="hideTooltip"
                @click="store.setFocus(country, t)"
              >
                <span v-if="significant(cell(country, t))" aria-hidden="true">◆ </span>{{ cell(country, t).enough ? ratioText(cell(country, t).ratio) : '·' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
