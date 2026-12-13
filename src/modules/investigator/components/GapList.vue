<script setup>
import { computed, watch } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { MISSING } from '../domain/gaps.js'
import { COUNTRIES } from '../../../domain/countries.js'
import { deathYear } from '../../../domain/compare.js'
import MissingBadges from '../../../components/MissingBadges.vue'
import CaseUpdateTag from '../../../components/CaseUpdateTag.vue'
import PersonLinks from '../../../components/PersonLinks.vue'

const store = useInvestigatorStore()
const LIMIT = 200
const shown = computed(() => store.gaps.slice(0, LIMIT))
// Gender and ethnic group of the people shown, for the "Missing" letters.
watch(shown, (list) => store.facts.ensure(list.map((r) => r.id)), { immediate: true })
const hitTitle = (r) => Object.entries(r.counts).map(([k, n]) => `${k}: ${n}`).join(', ')
</script>

<template>
  <section id="case-files" class="hud-panel space-y-2" aria-label="People">
    <h2 class="hud-title">03 · Case files</h2>
    <p class="text-sm text-[var(--ink-2)]">
      <template v-if="store.search.trim()">
        <strong class="num text-[var(--ink)]">{{ store.gaps.length.toLocaleString('en') }}</strong> of {{ store.allGaps.length.toLocaleString('en') }} people without {{ MISSING[store.filters.missing].label }} match the search</template>
      <template v-else><strong class="num text-[var(--ink)]">{{ store.allGaps.length.toLocaleString('en') }}</strong> people without {{ MISSING[store.filters.missing].label }}</template>,
      most recent deaths first<template v-if="store.gaps.length > LIMIT"> (first {{ LIMIT }} shown)</template>.
    </p>
    <label class="flex items-center gap-2 text-sm">
      <span class="hud-label">Search</span>
      <input
        id="case-search"
        v-model="store.search"
        type="search"
        class="hud-control w-full max-w-md"
        placeholder="Name, year, country, cause, gender…"
        title="Every word must match one of the person's values: name, QID, country, date of death or birth, age, activity, cause or manner of death, gender, ethnic group. Case and accents are ignored."
      />
    </label>
    <p v-if="store.factCheck.needed" class="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-2)]" role="status">
      Read from Wikidata for {{ store.factCheck.checked.toLocaleString('en') }} of {{ store.factCheck.total.toLocaleString('en') }} people in this focus (not in the dataset).
      <span v-if="store.facts.pending">Reading {{ store.facts.pending }}…</span>
      <button v-else-if="store.factCheck.checked < store.factCheck.total" class="hud-button px-2 py-0.5 text-[11px]" type="button" @click="store.checkMore()">Check 1,000 more</button>
      <span v-if="store.facts.error" class="text-[var(--alert)]">{{ store.facts.error }}</span>
    </p>
    <div class="max-h-[32rem] overflow-auto">
      <table class="w-full text-sm">
        <thead class="sticky top-0 bg-[var(--surface)] text-left text-[var(--ink-2)]">
          <tr>
            <th class="py-1 pr-2 font-normal">Name</th>
            <th class="py-1 pr-2 font-normal">Country</th>
            <th class="py-1 pr-2 font-normal">Died</th>
            <th class="py-1 pr-2 font-normal">Age</th>
            <th class="py-1 pr-2 font-normal">Hits</th>
            <th class="py-1 font-normal" title="Missing on Wikidata: C cause, M manner, G gender, E ethnic group, B date of birth">Missing</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="r in shown"
            :key="r.id"
            class="cursor-pointer border-t border-white/5 hover:bg-white/5"
            :class="store.selectedId === r.id ? 'bg-white/10' : ''"
            tabindex="0"
            @click="store.select(r.id)"
            @keydown.enter="store.select(r.id)"
          >
            <td class="py-1 pr-2"><PersonLinks :qid="r.id" :name="r.name" plain /> <CaseUpdateTag :record="r" short /></td>
            <td class="py-1 pr-2 text-[var(--ink-2)]">{{ r.countries.map((c) => COUNTRIES[c]).join(', ') }}</td>
            <td class="num py-1 pr-2">{{ deathYear(r) }}</td>
            <td class="num py-1 pr-2">{{ r.age ?? '–' }}</td>
            <td class="num py-1 pr-2">
              <span v-if="store.scan.results[r.id]" :title="hitTitle(store.scan.results[r.id])">
                {{ store.scan.results[r.id].pages ? store.scan.results[r.id].total : 'no page' }}
              </span>
            </td>
            <td class="py-1"><MissingBadges :record="r" :facts="store.facts.byId[r.id]" /></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!shown.length && store.search.trim()" class="py-2 text-sm text-[var(--ink-2)]">No one matches "{{ store.search }}".</p>
    </div>
  </section>
</template>
