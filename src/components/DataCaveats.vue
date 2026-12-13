<script setup>
import { computed } from 'vue'
import { PREDECESSORS } from '../domain/countries.js'
import { ANALYZED_TYPES, useDashboardStore } from '../stores/dashboard.js'

defineProps({ fetchedAt: { type: String, required: true } })
const store = useDashboardStore()
const fmt = (n) => n.toLocaleString('en')
const others = computed(() => store.loaded.length - 1)
const cells = computed(() => store.loaded.length * ANALYZED_TYPES.length)
</script>

<template>
  <section id="data-caveats" class="hud-panel border-[#d28e05]/40" aria-labelledby="caveats-title">
    <h2 id="caveats-title" class="hud-title mb-2">Method and limits</h2>
    <ul class="grid gap-2 text-sm leading-relaxed text-[var(--ink-2)] md:grid-cols-2">
      <li><strong class="text-[var(--ink)]">Comparison:</strong> each country's elites against the elites of the {{ others }} other loaded countries (add or remove countries above: the ratios change), standardized by age band at death. Ratio = observed ÷ expected deaths of a type (standardized proportional mortality). 95% intervals are exact Poisson (Byar).</li>
      <li><strong class="text-[var(--ink)]">Signals:</strong> one-sided Poisson tests, corrected with Benjamini–Hochberg across the {{ cells }} cells. Cells expecting fewer than 5 deaths are not tested.</li>
      <li><strong class="text-[var(--ink)]">Onset:</strong> 5-year bins, CUSUM of standardized excess (k = 0.5, alarm above 4); the onset is where the run of excess began.</li>
      <li><strong class="text-[var(--ink)]">Reporting bias:</strong> Wikidata records violent deaths far more often than illness. Switch "count shares among" to all deaths for a lower bound.</li>
      <li><strong class="text-[var(--ink)]">Coverage:</strong> famous people and some countries are over-represented.</li>
      <li>
        <strong class="text-[var(--ink)]">Former states:</strong> people recorded only as citizens of one of {{ PREDECESSORS.length }} former states (Soviet Union, Yugoslavia, Czechoslovakia, Russian and Ottoman empires, ...)
        are assigned to today's country of their place of death ({{ (store.viaShare * 100).toFixed(0) }}% of people here).
        Left out: {{ fmt(store.predecessors.abroad) }} who died outside the countries in scope and {{ fmt(store.predecessors.noDeathPlace) }} with no place of death recorded.
        A place of death in a contested area (such as Crimea) can count for two countries.
        <template v-if="store.predecessors.failed.length"> {{ store.predecessors.failed.length }} query ranges could not be downloaded.</template>
      </li>
      <li><strong class="text-[var(--ink)]">Classification:</strong> causes map to ICD-10 groups from their ICD-10 code, a reviewed table, or parent classes. Gunshot wounds, hangings and falls from windows without a stated intent count as undetermined.</li>
      <li><strong class="text-[var(--ink)]">Control:</strong> Hungary is included as a control: a government that calls itself an "illiberal democracy" but has no known pattern of political killings. A signal there would point to a bias in the method.</li>
      <li><strong class="text-[var(--ink)]">Elite:</strong> an occupation in business, politics, journalism or activism (environmentalists, indigenous leaders). Net-worth data covers almost no deceased person.</li>
      <li><strong class="text-[var(--ink)]">Not yet:</strong> comparisons with each country's general public and with EU-27 citizens (WHO and Eurostat baselines).</li>
    </ul>
    <p class="mt-3 text-xs text-[var(--ink-2)]">Wikidata snapshot: {{ fetchedAt.slice(0, 10) }}. Method: docs/surveillance-method.md.</p>
  </section>
</template>
