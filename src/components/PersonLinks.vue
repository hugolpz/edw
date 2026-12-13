<script setup>
import { computed, watchEffect } from 'vue'
import { useFactsStore } from '../stores/facts.js'
import { wikidataUrl, wikipediaLinks } from '../domain/personLinks.js'

/**
 * A person's name linking to Wikidata, then small links to their Wikipedia
 * articles: English when there is one, otherwise up to 3 from the largest
 * Wikipedias. The articles come with the person's live Wikidata facts.
 */
const props = defineProps({
  qid: { type: String, required: true },
  name: { type: String, required: true },
  /** Show the name as plain text (when the row itself is clickable), keeping the small links. */
  plain: { type: Boolean, default: false },
})

const facts = useFactsStore()
// Lists ask for all their people at once; this only fetches people no list asked for.
watchEffect(() => facts.ensure([props.qid]))
const checked = computed(() => !!facts.byId[props.qid])
const articles = computed(() => wikipediaLinks(facts.byId[props.qid]?.wikis))
const small = 'text-[10px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline'
</script>

<template>
  <span class="inline-flex flex-wrap items-baseline gap-x-1.5">
    <span v-if="plain">{{ name }}</span>
    <a v-else :href="wikidataUrl(qid)" target="_blank" rel="noopener" class="text-[var(--hud)] hover:underline" :title="`${name} on Wikidata (${qid})`">{{ name }}</a>
    <a v-if="plain" :href="wikidataUrl(qid)" target="_blank" rel="noopener" :class="small" :title="`${name} on Wikidata (${qid})`" @click.stop>WD</a>
    <span v-if="articles.length" class="text-[10px] text-[var(--ink-2)]" title="Wikipedia articles">[<template v-for="(a, i) in articles" :key="a.lang"><template v-if="i"> · </template><a
          :href="a.url"
          target="_blank"
          rel="noopener"
          class="hover:text-[var(--ink)] hover:underline"
          :lang="a.lang"
          :title="`${name} on the ${a.lang} Wikipedia`"
          @click.stop
        >{{ a.lang }}</a></template>]</span>
    <span v-else-if="checked" class="text-[10px] text-[var(--ink-2)] opacity-60" title="No Wikipedia article in any language">[–]</span>
  </span>
</template>
