<script setup>
import { computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { useFactsStore } from '../stores/facts.js'
import { CASE_UPDATES, caseUpdate } from '../domain/personFacts.js'
import { deathType } from '../domain/classify.js'
import { COUNTRIES } from '../domain/countries.js'
import { deathYear } from '../domain/compare.js'
import CaseUpdateTag from './CaseUpdateTag.vue'

/**
 * Cases that moved on Wikidata since the snapshot: people of the loaded
 * countries edited since the download, and any person already read for the
 * case list or the Investigator. The statistics stay on the snapshot.
 */
const store = useDashboardStore()
const facts = useFactsStore()
const { loaded, records } = storeToRefs(store)
const snapshot = new Date(store.fetchedAt)
const snapshotDay = snapshot.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })

watch(loaded, (list) => facts.checkChanges(list, store.fetchedAt), { immediate: true })

const updates = computed(() =>
  records.value
    .map((r) => ({ r, u: caseUpdate(r, facts.byId[r.id]) }))
    .filter((x) => x.u)
    .map(({ r, u }) => {
      const f = facts.byId[r.id]
      const now = deathType({ causes: f.causes.map((v) => v.qid), manners: f.manners.map((v) => v.qid) }, facts.types)
      return { r, u, now, labels: [...f.causes, ...f.manners].map((v) => v.label), modified: facts.changes.edited[r.id] ?? null }
    })
    .sort((a, b) => (b.modified ?? '').localeCompare(a.modified ?? '') || (deathYear(b.r) ?? 0) - (deathYear(a.r) ?? 0)),
)
const counts = computed(() => Object.fromEntries(Object.keys(CASE_UPDATES).map((k) => [k, updates.value.filter((x) => x.u.status === k).length])))
const edited = computed(() => Object.keys(facts.changes.edited).length)
const history = (qid) => `https://www.wikidata.org/w/index.php?title=${qid}&action=history`
</script>

<template>
  <section id="case-updates" class="hud-panel" aria-labelledby="case-updates-title">
    <h2 id="case-updates-title" class="hud-title mb-1">Case updates · Wikidata since the snapshot of {{ snapshotDay }}</h2>
    <p class="text-xs text-[var(--ink-2)]">
      Investigators keep adding evidence to Wikidata. People of the loaded countries whose item changed since the download are checked again, with everyone already read for the case list or the Investigator.
      Ratios and charts still use the snapshot: the next download includes these cases.
    </p>
    <p class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" role="status">
      <span v-if="facts.changes.status === 'loading' || facts.pending" class="text-[var(--hud)]">Checking Wikidata…</span>
      <span v-else>{{ edited }} edited since the snapshot ({{ facts.changes.checked.length }} of {{ loaded.length }} countries checked).</span>
      <span v-for="(c, k) in CASE_UPDATES" :key="k" :title="c.hint">{{ c.label }}: <strong>{{ counts[k] }}</strong></span>
      <span v-if="facts.changes.error" class="text-[var(--alert)]">{{ facts.changes.error }}</span>
    </p>
    <div v-if="updates.length" class="mt-2 max-h-80 overflow-auto">
      <table class="w-full text-sm">
        <thead class="hud-label sticky top-0 bg-[var(--surface)] text-left">
          <tr>
            <th class="py-1 pr-3 font-normal">Name</th>
            <th class="py-1 pr-3 font-normal">Country</th>
            <th class="py-1 pr-3 font-normal">Died</th>
            <th class="py-1 pr-3 font-normal">Snapshot</th>
            <th class="py-1 pr-3 font-normal">Wikidata now</th>
            <th class="py-1 pr-3 font-normal">Death type</th>
            <th class="py-1 font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="x in updates" :key="x.r.id" class="border-t border-white/5 align-top">
            <td class="py-1 pr-3">
              <a :href="`https://www.wikidata.org/wiki/${x.r.id}`" target="_blank" rel="noopener" class="text-[var(--hud)] hover:underline">{{ x.r.name }}</a>
            </td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">{{ x.r.countries.map((c) => COUNTRIES[c]).join(', ') }}</td>
            <td class="num py-1 pr-3">{{ deathYear(x.r) }}</td>
            <td class="py-1 pr-3 text-[var(--ink-2)]"><s v-if="x.r.causeLabels.length" class="opacity-70">{{ x.r.causeLabels.join(', ') }}</s><template v-else>nothing</template></td>
            <td class="py-1 pr-3">{{ x.labels.join(', ') || 'nothing' }}</td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">
              <template v-if="x.r.deathType !== x.now">{{ x.r.deathType }} → <span class="text-[var(--ink)]">{{ x.now }}</span></template>
              <template v-else>{{ x.now }}</template>
            </td>
            <td class="py-1">
              <CaseUpdateTag :record="x.r" />
              <a class="ml-1 text-xs underline" :href="history(x.r.id)" target="_blank" rel="noopener" title="Who changed the item, and when">history ↗</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else-if="facts.changes.status === 'ready' && !facts.pending" class="mt-2 text-sm text-[var(--ink-2)]">No case changed on Wikidata since the snapshot, among the people checked.</p>
    <p class="mt-2 text-xs text-[var(--ink-2)]">
      Not covered: a cause removed from someone not yet listed, and citizens of former states (counted by place of death), until they appear in a list.
    </p>
  </section>
</template>
