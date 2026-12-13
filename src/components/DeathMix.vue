<script setup>
import { storeToRefs } from 'pinia'
import { useDashboardStore, ANALYZED_TYPES } from '../stores/dashboard.js'
import { COUNTRIES } from '../domain/countries.js'
import { TYPE_COLORS } from '../theme.js'
import { showTooltip, hideTooltip } from '../tooltip.js'
import { violentShare } from '../domain/aggregate.js'

const store = useDashboardStore()
const { mix, focus } = storeToRefs(store)
const known = (row) => row.total - row.counts.unknown
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(0)}%` : '–')
</script>

<template>
  <section id="death-mix" class="hud-panel" aria-labelledby="mix-title">
    <h2 id="mix-title" class="hud-title mb-1">Death mix · recorded causes</h2>
    <p class="mb-2 text-xs text-[var(--ink-2)]">Share of each death type among deaths with a recorded cause. Countries are sorted by the share of suicide, homicide and war &amp; execution together. The right column shows how many causes are missing.</p>
    <ul class="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--ink-2)]">
      <li v-for="t in ANALYZED_TYPES" :key="t" class="flex items-center gap-1">
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: TYPE_COLORS[t] }"></span>{{ t }}
      </li>
    </ul>
    <div v-for="row in mix" :key="row.country" class="mb-2 grid grid-cols-[90px_1fr_92px] items-center gap-2 text-sm">
      <button class="text-left" :class="row.country === focus.country ? 'text-[var(--ink)]' : 'text-[var(--ink-2)]'" @click="store.setFocus(row.country)">
        {{ COUNTRIES[row.country] }}
      </button>
      <div class="flex h-4 gap-[2px] overflow-hidden rounded">
        <div
          v-for="t in ANALYZED_TYPES.filter((t) => row.counts[t] > 0)"
          :key="t"
          class="h-full cursor-pointer first:rounded-l last:rounded-r"
          :style="{ width: `${(100 * row.counts[t]) / known(row)}%`, background: TYPE_COLORS[t] }"
          tabindex="0"
          @pointermove="showTooltip($event, `${COUNTRIES[row.country]} · ${t}`, [`${row.counts[t]} deaths · ${pct(row.counts[t], known(row))} of recorded causes`, `suicide + homicide + war & execution: ${violentShare(row) === null ? '–' : `${(100 * violentShare(row)).toFixed(0)}%`}`])"
          @pointerleave="hideTooltip"
          @click="store.setFocus(row.country, t)"
        ></div>
        <div v-if="known(row) === 0" class="h-full w-full rounded bg-[#222]"></div>
      </div>
      <span class="num text-right text-xs text-[var(--ink-2)]">{{ pct(row.counts.unknown, row.total) }} missing</span>
    </div>
  </section>
</template>
