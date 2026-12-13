<script setup>
import { computed } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { MISSING } from '../domain/gaps.js'
import { isDeathCategory, searchLinks } from '../domain/sources.js'
import { COUNTRIES } from '../../../domain/countries.js'
import { deathYear } from '../../../domain/compare.js'
import { wikidataUrl, wikipediaLinks } from '../../../domain/personLinks.js'
import { useFactsStore } from '../../../stores/facts.js'
import AddStatementPanel from '../../wikiedits/components/AddStatementPanel.vue'

const store = useInvestigatorStore()
const person = computed(() => store.selected)
// Start the form on the gap being investigated (its first property when it has two).
const initialProperty = computed(() => MISSING[store.filters.missing].properties[0])
const links = computed(() => (person.value ? searchLinks(person.value.name, deathYear(person.value)) : []))
const MAX_HITS = 30
const facts = useFactsStore()
// English Wikipedia when it has the person, else up to 3 from the largest Wikipedias.
const articles = computed(() => (person.value ? wikipediaLinks(facts.byId[person.value.id]?.wikis) : []))

function saved(edit) {
  store.markEdited(person.value.id, edit)
}
</script>

<template>
  <section id="sources" class="hud-panel space-y-4" aria-label="Sources">
    <h2 class="hud-title">04 · Sources</h2>
    <p v-if="!person" class="text-[var(--ink-2)]">Pick a person in the case files to read their biographies.</p>
    <template v-else>
      <header>
        <p class="text-xl font-semibold">{{ person.name }}</p>
        <p class="text-sm text-[var(--ink-2)]">
          {{ person.countries.map((c) => COUNTRIES[c]).join(', ') }} · <span class="capitalize">{{ person.activity }}</span> · died {{ deathYear(person) }}<template v-if="person.age !== null"> aged {{ person.age }}</template>
          · <a class="underline" :href="wikidataUrl(person.id)" target="_blank" rel="noopener">Wikidata {{ person.id }}</a>
          <template v-for="a in articles" :key="a.lang">
            · <a class="underline" :href="a.url" target="_blank" rel="noopener" :lang="a.lang">Wikipedia ({{ a.lang }})</a>
          </template>
        </p>
        <p class="mt-2 flex flex-wrap gap-2 text-sm">
          <a v-for="l in links" :key="l.label" class="hud-button" :href="l.url" target="_blank" rel="noopener">Search {{ l.label }} ↗</a>
        </p>
        <p class="mt-1 text-xs text-[var(--ink-2)]">Web searches open in a new tab; the tool does not read their results.</p>
      </header>

      <p v-if="store.sources.status === 'loading'" role="status">Reading Wikipedia…</p>
      <p v-else-if="store.sources.status === 'error'" class="text-[var(--alert)]" role="alert">{{ store.sources.error }}</p>
      <p v-else-if="store.sources.status === 'ready' && !store.sources.pages.length" class="text-[var(--ink-2)]">
        No Wikipedia biography in English or in the languages of {{ person.countries.map((c) => COUNTRIES[c]).join(', ') }}.
      </p>

      <article v-for="{ page, hits } in store.hits" :key="page.url" class="space-y-2 border-t border-white/10 pt-3">
        <a class="font-semibold underline" :href="page.url" target="_blank" rel="noopener">{{ page.title }} <span class="text-[var(--ink-2)]">· {{ page.lang }}.wikipedia ↗</span></a>
        <p class="line-clamp-4 whitespace-pre-line text-sm text-[var(--ink-2)]">{{ page.intro }}</p>
        <ul v-if="page.categories.length" class="flex flex-wrap gap-1" aria-label="Categories">
          <li
            v-for="c in page.categories"
            :key="c"
            class="rounded border px-1.5 py-0.5 text-xs"
            :class="isDeathCategory(c) ? 'border-[var(--alert)] text-[var(--ink)]' : 'border-white/10 text-[var(--ink-2)]'"
          >
            {{ c }}
          </li>
        </ul>
        <div>
          <p class="hud-label">{{ hits.length }} keyword hits</p>
          <ol class="mt-1 space-y-1 text-sm">
            <li v-for="h in hits.slice(0, MAX_HITS)" :key="`${h.index}-${h.keyword}`">
              <span class="text-[var(--ink-2)]">{{ `${h.cutBefore ? '…' : ''}${h.before}${h.before ? ' ' : ''}` }}</span><mark class="rounded bg-[var(--mark)] px-0.5 text-[var(--ink)]">{{ h.match }}</mark><span class="text-[var(--ink-2)]">{{ `${h.after ? ' ' : ''}${h.after}${h.cutAfter ? '…' : ''}` }}</span>
            </li>
          </ol>
          <p v-if="hits.length > MAX_HITS" class="text-xs text-[var(--ink-2)]">First {{ MAX_HITS }} shown.</p>
        </div>
      </article>

      <div class="space-y-2 border-t border-white/10 pt-3">
        <h3 class="hud-title">05 · Edit Wikidata</h3>
        <AddStatementPanel
          :qid="person.id"
          :name="person.name"
          :initial-property="initialProperty"
          :suggestions="store.suggestions"
          :source-links="store.sources.links"
          @saved="saved"
        />
      </div>
    </template>
  </section>
</template>
