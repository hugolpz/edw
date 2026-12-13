<script setup>
import { computed } from 'vue'
import { CASE_UPDATES, caseUpdate } from '../domain/personFacts.js'
import { useFactsStore } from '../stores/facts.js'

/**
 * A small tag when the person's cause or manner of death changed on Wikidata
 * since the snapshot. `short` shows "Updated"; otherwise the case wording.
 */
const props = defineProps({
  record: { type: Object, required: true },
  short: { type: Boolean, default: false },
})
const facts = useFactsStore()
const update = computed(() => caseUpdate(props.record, facts.byId[props.record.id]))
const ICON = { resolved: '✓', amended: '↻', withdrawn: '✗' }
const title = computed(() => {
  const u = update.value
  if (!u) return ''
  const part = (name, d) => d && [d.added.length && `${name} added: ${d.added.map(facts.causeLabel).join(', ')}`, d.removed.length && `${name} removed: ${d.removed.map(facts.causeLabel).join(', ')}`].filter(Boolean).join('; ')
  return [CASE_UPDATES[u.status].label, part('cause', u.cause), part('manner', u.manner)].filter(Boolean).join(' · ')
})
</script>

<template>
  <span
    v-if="update"
    class="inline-flex items-center gap-1 whitespace-nowrap rounded border px-1 text-[10px] uppercase tracking-wider"
    :class="update.status === 'withdrawn' ? 'border-[var(--alert)] text-[var(--alert)]' : 'border-[var(--good)] text-[var(--good)]'"
    :title="title"
  >
    <span aria-hidden="true">{{ ICON[update.status] }}</span>{{ short ? 'Updated' : CASE_UPDATES[update.status].label }}
  </span>
</template>
