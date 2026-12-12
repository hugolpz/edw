<script setup>
import { computed, ref, watch } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { MISSING } from '../domain/gaps.js'
import { isDeathCategory, searchLinks } from '../domain/sources.js'
import { COUNTRIES } from '../../../domain/countries.js'
import { deathYear } from '../../../domain/compare.js'
import { EDITABLE } from '../../wikiedits/data/claims.js'
import AddStatementPanel from '../../wikiedits/components/AddStatementPanel.vue'

const store = useInvestigatorStore()
const person = computed(() => store.selected)
const properties = computed(() => MISSING[store.filters.missing].properties)
const property = ref('P509')
const sourceUrl = ref('')
watch(properties, (list) => (property.value = list[0]), { immediate: true })
watch(person, () => (sourceUrl.value = ''))
const links = computed(() => (person.value ? searchLinks(person.value.name, deathYear(person.value)) : []))
const MAX_HITS = 30

function saved() {
  store.markEdited(person.value.id)
}
</script>

<template>
  <section class="hud-panel space-y-4" aria-label="Sources">
    <h2 class="hud-title">04 · Sources</h2>
    <p v-if="!person" class="text-[var(--ink-2)]">Pick a person in the case files to read their biographies.</p>
    <template v-else>
      <header>
        <p class="text-xl font-semibold">{{ person.name }}</p>
        <p class="text-sm text-[var(--ink-2)]">
          {{ person.countries.map((c) => COUNTRIES[c]).join(', ') }} · <span class="capitalize">{{ person.activity }}</span> · died {{ deathYear(person) }}<template v-if="person.age !== null"> aged {{ person.age }}</template>
          · <a class="underline" :href="`https://www.wikidata.org/wiki/${person.id}`" target="_blank" rel="noopener">Wikidata {{ person.id }}</a>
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
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <a class="font-semibold underline" :href="page.url" target="_blank" rel="noopener">{{ page.title }} <span class="text-[var(--ink-2)]">· {{ page.lang }}.wikipedia ↗</span></a>
          <button class="hud-button text-xs" type="button" @click="sourceUrl = page.url">Use as source URL</button>
        </div>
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
        <h3 class="hud-label">05 · Edit Wikidata</h3>
        <div v-if="properties.length > 1" class="flex gap-2">
          <button v-for="p in properties" :key="p" class="hud-button" :class="property === p ? 'border-[var(--hud)]' : ''" type="button" @click="property = p">{{ EDITABLE[p] }}</button>
        </div>
        <AddStatementPanel :qid="person.id" :name="person.name" :property="property" :suggestions="store.suggestions[property]" :source-url="sourceUrl" @saved="saved" />
      </div>
    </template>
  </section>
</template>
