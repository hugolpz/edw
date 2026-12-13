<script setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES, countryNames } from '../domain/countries.js'
import { describeLead } from '../domain/leads.js'
import { ratioText } from '../charts/scale.js'

const store = useDashboardStore()
const { topLeads, focusCell, focus, coverage, series, years } = storeToRefs(store)
const percent = computed(() => `${(coverage.value.share * 100).toFixed(0)}%`)
</script>

<template>
  <section id="briefing" class="grid gap-4 lg:grid-cols-3" aria-label="Briefing">
    <article id="briefing-question" class="hud-panel">
      <p class="hud-label text-[var(--hud)]">01 · The question</p>
      <p class="mt-2 text-sm leading-relaxed">
        Rumours follow the deaths of the powerful: a fall from a window, a plane that comes down, a sudden illness. Rumour is not evidence.
        Surveillance teams for flu or COVID-19 ask a narrower question: <em>is this more than we would expect?</em>
        This desk asks it about the elites of {{ countryNames() }}, using {{ coverage.deaths.toLocaleString('en') }} deaths recorded on Wikidata for {{ years.from }}–{{ years.to }}.
      </p>
    </article>
    <article id="briefing-signals" class="hud-panel">
      <p class="hud-label text-[var(--hud)]">02 · What the instruments pick up</p>
      <ul v-if="topLeads.length" class="mt-2 space-y-2 text-sm leading-relaxed">
        <li v-for="lead in topLeads" :key="lead.country + lead.type">
          <button class="text-left hover:text-[var(--hud)]" @click="store.setFocus(lead.country, lead.type)">▸ {{ describeLead(lead, COUNTRIES) }}</button>
        </li>
      </ul>
      <p v-else class="mt-2 text-sm leading-relaxed">
        No death type stands out in {{ years.from }}–{{ years.to }} once the result is corrected for the number of comparisons made.
      </p>
      <p v-if="focusCell" class="mt-3 border-t border-white/10 pt-2 text-sm">
        On the desk: <strong>{{ COUNTRIES[focus.country] }} · {{ focus.type }}</strong>,
        {{ focusCell.enough ? `${ratioText(focusCell.ratio)} the other elites` : 'too few deaths to test in this window' }}<template v-if="series.onset">; sustained excess since {{ series.onset }}</template>.
      </p>
    </article>
    <article id="briefing-limits" class="hud-panel">
      <p class="hud-label text-[var(--hud)]">03 · Before you publish</p>
      <ul class="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed">
        <li>Only <strong>{{ percent }}</strong> of these deaths have a recorded cause, and violent deaths are recorded far more often than illness.</li>
        <li>A signal compares shares of deaths, not death rates: it is a lead to check, not a finding.</li>
        <li>Citizens of former states (Soviet Union, Yugoslavia, ...) count for the country where they died; Latin American former states are not handled.</li>
        <li>Russia restricted its mortality statistics after 2022; the comparison here uses other elites, not the Russian public.</li>
      </ul>
    </article>
  </section>
</template>
