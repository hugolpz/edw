<script setup>
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES, PREDECESSOR_NAMES } from '../domain/countries.js'
import { deathYear } from '../domain/compare.js'
import { useFactsStore } from '../stores/facts.js'
import { FIELDS } from '../domain/personFacts.js'
import MissingBadges from './MissingBadges.vue'
import CaseUpdateTag from './CaseUpdateTag.vue'
import PersonLinks from './PersonLinks.vue'
import { caseUpdate } from '../domain/personFacts.js'

const PAGE = 50
const store = useDashboardStore()
const { people, focus, years } = storeToRefs(store)
const shown = ref(PAGE)
watch(people, () => (shown.value = PAGE))
const visible = computed(() => people.value.slice(0, shown.value))
// Gender and ethnic group are not in the dataset: read them from Wikidata for every person listed.
const facts = useFactsStore()
watch(people, (list) => facts.ensure(list.map((r) => r.id)), { immediate: true })
const values = (id, key) => facts.byId[id]?.[key]
const updated = (r) => caseUpdate(r, facts.byId[r.id])
/** Cause and manner labels on Wikidata now. */
const nowLabels = (r) => [...facts.byId[r.id].causes, ...facts.byId[r.id].manners].map((v) => v.label)
const legend = FIELDS.filter((f) => !f.optional).map((f) => `${f.short} ${f.label}`).join(' · ')
const optionalLegend = FIELDS.filter((f) => f.optional).map((f) => `${f.short} ${f.label}`).join(' · ')
</script>

<template>
  <section id="people-table" class="hud-panel" aria-labelledby="people-title">
    <h2 id="people-title" class="hud-title mb-1">Case list · {{ COUNTRIES[focus.country] }} · {{ focus.type }} · {{ years.from }}–{{ years.to }}</h2>
    <p class="mb-2 text-xs text-[var(--ink-2)]">{{ people.length }} people. Each name opens the Wikidata record, so every count can be checked against its source.
      <span v-if="facts.pending" role="status"> Reading gender and ethnic group from Wikidata ({{ facts.pending }} left)…</span>
      <span v-if="facts.error" class="text-[var(--alert)]" role="alert"> {{ facts.error }}</span>
      <br />Missing on Wikidata, lit in red: {{ legend }}. Lit in green when recorded (usually left empty): {{ optionalLegend }}.
    </p>
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="hud-label text-left">
          <tr>
            <th class="py-1 pr-3 font-normal">Name</th>
            <th class="py-1 pr-3 font-normal">Died</th>
            <th class="py-1 pr-3 text-right font-normal">Age</th>
            <th class="py-1 pr-3 font-normal">Activity</th>
            <th class="py-1 pr-3 font-normal">Citizenship</th>
            <th class="py-1 pr-3 font-normal">Cause / manner on Wikidata</th>
            <th class="py-1 pr-3 font-normal">Gender</th>
            <th class="py-1 pr-3 font-normal">Ethnic group</th>
            <th class="py-1 font-normal">Missing</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in visible" :key="r.id" class="border-t border-white/5">
            <td class="py-1 pr-3">
              <PersonLinks :qid="r.id" :name="r.name" />
            </td>
            <td class="num py-1 pr-3">{{ deathYear(r) }}</td>
            <td class="num py-1 pr-3 text-right">{{ r.age ?? 'missing' }}</td>
            <td class="py-1 pr-3 capitalize">{{ r.activity }}</td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">
              {{ r.via?.length ? `${r.via.map((q) => PREDECESSOR_NAMES[q]).join(', ')} → by place of death` : r.countries.map((c) => COUNTRIES[c] ?? c).join(', ') }}
            </td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">
              <template v-if="updated(r)">
                <s v-if="r.causeLabels.length" class="opacity-60" title="In the snapshot">{{ r.causeLabels.join(', ') }}</s>
                <span class="text-[var(--ink)]" title="On Wikidata now"> {{ nowLabels(r).join(', ') || 'none' }}</span>
                <CaseUpdateTag :record="r" class="ml-1" />
              </template>
              <template v-else>{{ r.causeLabels.join(', ') }}</template>
            </td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">{{ values(r.id, 'gender')?.map((v) => v.label).join(', ') ?? '…' }}</td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">{{ values(r.id, 'ethnic')?.map((v) => v.label).join(', ') ?? '…' }}</td>
            <td class="py-1"><MissingBadges :record="r" :facts="facts.byId[r.id]" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="shown < people.length" class="hud-button mt-3" @click="shown += PAGE">Show {{ Math.min(PAGE, people.length - shown) }} more</button>
  </section>
</template>
