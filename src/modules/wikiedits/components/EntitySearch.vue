<script setup>
import { ref, watch } from 'vue'
import { searchItems } from '../data/editApi.js'

const props = defineProps({
  label: { type: String, default: 'Search Wikidata' },
  /** Quick picks shown before typing, as [{ qid, label }]. */
  suggestions: { type: Array, default: () => [] },
})
const model = defineModel({ type: Object, default: null }) // { qid, label } or null

const text = ref('')
const results = ref([])
const error = ref('')
let controller = null
let timer = null

watch(text, (value) => {
  clearTimeout(timer)
  controller?.abort()
  if (!value.trim()) return (results.value = [])
  timer = setTimeout(async () => {
    controller = new AbortController()
    try {
      results.value = await searchItems(value, { signal: controller.signal })
      error.value = ''
    } catch (e) {
      if (e.name !== 'AbortError') error.value = e.message
    }
  }, 250)
})

function pick(item) {
  model.value = item
  text.value = ''
  results.value = []
}
</script>

<template>
  <div class="space-y-2">
    <div v-if="model" class="flex items-center gap-2">
      <span class="rounded border border-[var(--hud)] px-2 py-1">{{ model.label }} <span class="text-[var(--ink-2)]">{{ model.qid }}</span></span>
      <button class="hud-button" type="button" @click="model = null">Change</button>
    </div>
    <template v-else>
      <label class="block">
        <span class="hud-label">{{ props.label }}</span>
        <input v-model="text" class="hud-control mt-1 w-full" type="search" autocomplete="off" />
      </label>
      <ul v-if="results.length" class="max-h-56 overflow-auto rounded border border-white/10">
        <li v-for="r in results" :key="r.qid">
          <button class="w-full px-2 py-1 text-left hover:bg-white/5" type="button" @click="pick(r)">
            {{ r.label }} <span class="text-[var(--ink-2)]">{{ r.qid }} · {{ r.description }}</span>
          </button>
        </li>
      </ul>
      <div v-else-if="!text && props.suggestions.length" class="flex flex-wrap gap-1">
        <button v-for="s in props.suggestions" :key="s.qid" class="hud-button" type="button" @click="pick(s)">{{ s.label }}</button>
      </div>
      <p v-if="error" class="text-[var(--alert)]" role="alert">{{ error }}</p>
    </template>
  </div>
</template>
