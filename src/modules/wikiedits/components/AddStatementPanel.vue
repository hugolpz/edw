<script setup>
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '../../auth/store.js'
import { AuthExpiredError } from '../../auth/wikiApi.js'
import { EDITABLE } from '../data/claims.js'
import { addStatement } from '../data/editApi.js'
import EntitySearch from './EntitySearch.vue'

const props = defineProps({
  qid: { type: String, required: true },
  name: { type: String, required: true },
  property: { type: String, required: true },
  /** Quick picks, as [{ qid, label }]. */
  suggestions: { type: Array, default: () => [] },
  /** Prefill for the reference URL (the source being read). */
  sourceUrl: { type: String, default: '' },
})
const emit = defineEmits(['saved'])

const auth = useAuthStore()
const value = ref(null)
const referenceUrl = ref(props.sourceUrl)
const status = ref('idle') // idle | saving | done | existing
const error = ref('')

watch(() => [props.qid, props.property], () => {
  value.value = null
  status.value = 'idle'
  error.value = ''
})
watch(() => props.sourceUrl, (url) => (referenceUrl.value = url))

const isWikipedia = computed(() => /wikipedia\.org/.test(referenceUrl.value))

async function save() {
  if (!value.value || status.value === 'saving') return
  status.value = 'saving'
  error.value = ''
  const send = () => addStatement({ qid: props.qid, property: props.property, value: value.value.qid, referenceUrl: referenceUrl.value.trim(), token: auth.token })
  try {
    let result
    try {
      result = await send()
    } catch (e) {
      if (!(e instanceof AuthExpiredError) || !(await auth.refresh())) throw e
      result = await send()
    }
    status.value = result.existing ? 'existing' : 'done'
    if (!result.existing) emit('saved', { property: props.property, value: value.value })
  } catch (e) {
    error.value = e instanceof AuthExpiredError ? 'Your session expired, please log in again.' : e.message
    status.value = 'idle'
  }
}
</script>

<template>
  <div class="space-y-3">
    <p class="hud-label">Add {{ EDITABLE[property] }} to {{ name }} · <a class="underline" :href="`https://www.wikidata.org/wiki/${qid}`" target="_blank" rel="noopener">{{ qid }}</a></p>
    <p v-if="!auth.enabled" class="text-[var(--ink-2)]">Editing is off on this server (no Wikimedia login configured). You can still edit on Wikidata directly.</p>
    <p v-else-if="!auth.loggedIn" class="text-[var(--ink-2)]">
      <button class="hud-button" type="button" @click="auth.login()">Log in with Wikimedia</button> to add it from here. Edits are made under your own account.
    </p>
    <template v-else>
      <EntitySearch v-model="value" :label="`Value of ${EDITABLE[property]}`" :suggestions="suggestions" />
      <label class="block">
        <span class="hud-label">Source URL (reference, recommended)</span>
        <input v-model="referenceUrl" class="hud-control mt-1 w-full" type="url" placeholder="https://… obituary, news article, official record" />
      </label>
      <p v-if="isWikipedia" class="text-sm text-[var(--ink-2)]">Wikipedia is not accepted as a source on Wikidata: prefer the article's own reference (obituary, news report).</p>
      <div class="flex items-center gap-3">
        <button class="hud-button" type="button" :disabled="!value || status === 'saving'" @click="save">
          {{ status === 'saving' ? 'Saving…' : 'Save to Wikidata' }}
        </button>
        <span v-if="status === 'done'" role="status">Saved. <a class="underline" :href="`https://www.wikidata.org/wiki/${qid}`" target="_blank" rel="noopener">See the item</a></span>
        <span v-if="status === 'existing'" role="status">Someone added a value meanwhile: nothing was written.</span>
      </div>
      <p v-if="error" class="text-[var(--alert)]" role="alert">{{ error }}</p>
    </template>
  </div>
</template>
