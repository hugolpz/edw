<script setup>
import { ref } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { useAuthStore } from '../../auth/store.js'

const store = useInvestigatorStore()
const auth = useAuthStore()
const draft = ref('')
function add() {
  store.addKeywords(draft.value)
  draft.value = ''
}
</script>

<template>
  <section id="investigator-keywords" class="hud-panel space-y-3" aria-label="Keywords">
    <h2 class="hud-title">02 · Keywords</h2>
    <p class="text-sm text-[var(--ink-2)]">
      Words scanned in the Wikipedia biographies; each hit is shown with up to 12 words before and after, within its sentence. A keyword matches the beginning of a word, so "suicid" also finds "suicide". Add words in other languages for local biographies.
    </p>
    <ul class="flex flex-wrap gap-1">
      <li v-for="k in store.keywords" :key="k" class="flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-sm">
        {{ k }}
        <button type="button" class="text-[var(--ink-2)] hover:text-[var(--ink)]" :aria-label="`Remove ${k}`" @click="store.removeKeyword(k)">×</button>
      </li>
    </ul>
    <form class="flex flex-wrap gap-2" @submit.prevent="add">
      <input v-model="draft" class="hud-control min-w-48 flex-1" placeholder="Add keywords, comma-separated" aria-label="New keywords" />
      <button class="hud-button" type="submit" :disabled="!draft.trim()">Add</button>
      <button class="hud-button" type="button" @click="store.resetKeywords()">Reset</button>
      <button v-if="auth.loggedIn" class="hud-button" type="button" @click="store.saveUserKeywords()">Save to my Meta page</button>
    </form>
    <p v-if="!auth.loggedIn && auth.enabled" class="text-sm text-[var(--ink-2)]">Log in to keep your keywords on Meta (User:&lt;you&gt;/edw).</p>
    <p v-if="store.keywordStatus" class="text-sm" role="status">{{ store.keywordStatus }}</p>
    <div class="flex items-center gap-3 border-t border-white/10 pt-3">
      <button class="hud-button" type="button" :disabled="store.scan.status === 'scanning' || !store.gaps.length" @click="store.scanList(100)">Scan the first {{ Math.min(100, store.gaps.length) }} people</button>
      <span v-if="store.scan.status === 'scanning'" class="num text-sm" role="status">{{ store.scan.done }} / {{ store.scan.total }}</span>
      <span v-else-if="store.scan.status === 'done'" class="text-sm text-[var(--ink-2)]">Hit counts are shown in the list.</span>
    </div>
  </section>
</template>
