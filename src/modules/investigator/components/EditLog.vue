<script setup>
import { useInvestigatorStore } from '../store.js'
import { useAuthStore } from '../../auth/store.js'
import { EDITABLE } from '../../wikiedits/data/claims.js'
import PersonLinks from '../../../components/PersonLinks.vue'

const store = useInvestigatorStore()
const auth = useAuthStore()
const time = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <section v-if="store.edits.length" id="your-edits" class="hud-panel" aria-label="Your edits">
    <h2 class="hud-title">Your edits this visit · {{ store.edits.length }}</h2>
    <ol class="mt-2 space-y-1 text-sm">
      <li v-for="e in store.edits" :key="`${e.qid}-${e.property}-${e.revid}`">
        <span class="text-[var(--ink-2)]">{{ time(e.at) }}</span>
        <PersonLinks :qid="e.qid" :name="e.name" />: {{ EDITABLE[e.property] }} = {{ e.value.label }}
        <a v-if="e.revid" class="underline" :href="`https://www.wikidata.org/w/index.php?diff=${e.revid}`" target="_blank" rel="noopener">edit ↗</a>
      </li>
    </ol>
    <a v-if="auth.userName" class="mt-2 inline-block text-sm underline" :href="`https://www.wikidata.org/wiki/Special:Contributions/${auth.userName}`" target="_blank" rel="noopener">All your Wikidata contributions ↗</a>
  </section>
</template>
