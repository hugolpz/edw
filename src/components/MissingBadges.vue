<script setup>
import { computed } from 'vue'
import { FIELDS, missingFields, caseUpdate } from '../domain/personFacts.js'

/**
 * Five small letters, one per Wikidata field: red when the field is missing,
 * faint when present, "·" while not checked. Optional fields (ethnic group,
 * usually empty) turn green when present and stay faint when empty.
 */
const props = defineProps({
  record: { type: Object, required: true },
  facts: { type: Object, default: null },
})
const state = computed(() => missingFields(props.record, props.facts))
// Cause or manner present now that the snapshot did not have: shown in green.
const update = computed(() => caseUpdate(props.record, props.facts))
const isNew = (key) => !state.value[key] && update.value?.[key]?.added.length > 0
const missing = computed(() => FIELDS.filter((f) => !f.optional && state.value[f.key]).map((f) => f.label))
const recorded = computed(() => FIELDS.filter((f) => f.optional && state.value[f.key] === false).map((f) => f.label))
function tone(f) {
  const s = state.value[f.key]
  if (s === null) return 'text-[var(--ink-2)] opacity-50'
  if (isNew(f.key) || (f.optional && !s)) return 'bg-[#4cc38a26] text-[var(--good)]'
  if (s && !f.optional) return 'bg-[#eb626326] text-[var(--alert)]'
  return 'text-[var(--ink-2)] opacity-25'
}
const title = computed(() => {
  const unchecked = FIELDS.filter((f) => state.value[f.key] === null).map((f) => f.label)
  const parts = [missing.value.length ? `Missing on Wikidata: ${missing.value.join(', ')}` : 'Nothing missing on Wikidata']
  if (recorded.value.length) parts.push(`recorded: ${recorded.value.join(', ')}`)
  if (unchecked.length) parts.push(`not checked yet: ${unchecked.join(', ')}`)
  const added = FIELDS.filter((f) => isNew(f.key)).map((f) => f.label)
  if (added.length) parts.push(`added on Wikidata since the snapshot: ${added.join(', ')}`)
  return parts.join('; ')
})
</script>

<template>
  <span class="inline-flex gap-px font-mono text-[10px] leading-none" :title="title" :aria-label="title" role="img">
    <span
      v-for="f in FIELDS"
      :key="f.key"
      class="inline-block w-3 rounded-sm py-0.5 text-center"
      :class="tone(f)"
      aria-hidden="true"
    >{{ state[f.key] === null ? '·' : f.short }}</span>
  </span>
</template>
