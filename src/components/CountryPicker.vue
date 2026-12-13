<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'

/**
 * Which countries are loaded and compared. The data is split by country so
 * the page only downloads what it shows; the "other elites" of every ratio
 * are the other loaded countries, so the choice changes the ratios.
 */
const store = useDashboardStore()
const { loaded, loading, loadError } = storeToRefs(store)
const available = computed(() => store.available) // a plain list: storeToRefs skips it
const open = ref(false)
const fmt = (n) => n.toLocaleString('en')

const regions = computed(() => {
  const groups = new Map()
  for (const c of available.value) {
    const region = c.region ?? 'Other'
    if (!groups.has(region)) groups.set(region, [])
    groups.get(region).push(c)
  }
  return [...groups].map(([name, countries]) => ({ name, countries, ids: countries.map((c) => c.qid) }))
})
const people = computed(() => available.value.filter((c) => loaded.value.includes(c.qid)).reduce((n, c) => n + (c.people ?? 0), 0))
const names = computed(() => available.value.filter((c) => loaded.value.includes(c.qid)).map((c) => c.name))
const isLoaded = (qid) => loaded.value.includes(qid)
const isLoading = (qid) => loading.value.includes(qid)

function toggle(qid) {
  if (isLoaded(qid)) store.removeCountry(qid)
  else store.addCountry(qid)
}
const loadRegion = (ids) => store.setCountries([...new Set([...loaded.value, ...ids])])
const dropRegion = (ids) => {
  const rest = loaded.value.filter((q) => !ids.includes(q))
  if (rest.length) store.setCountries(rest)
}
</script>

<template>
  <section id="country-picker" class="hud-panel" aria-label="Countries">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p class="hud-label">Countries compared</p>
      <p class="text-sm">
        {{ names.join(', ') }}
        <span class="text-[var(--ink-2)]">· {{ loaded.length }} of {{ available.length }} · {{ fmt(people) }} people</span>
      </p>
      <span v-if="loading.length" class="text-sm text-[var(--hud)]" role="status">Loading {{ loading.length }} {{ loading.length > 1 ? 'countries' : 'country' }}…</span>
      <button class="hud-button ml-auto" type="button" :aria-expanded="open" aria-controls="country-picker-list" @click="open = !open">
        {{ open ? 'Close' : 'Add or remove countries' }}
      </button>
    </div>
    <p v-if="loadError" class="mt-2 text-sm text-[var(--alert)]" role="alert">{{ loadError }}</p>

    <div v-if="open" id="country-picker-list" class="mt-3 space-y-3">
      <p class="text-xs text-[var(--ink-2)]">
        Each ratio compares a country with the other loaded countries, so adding or removing countries changes the ratios.
        Countries are downloaded only when you add them.
      </p>
      <div v-for="r in regions" :key="r.name">
        <div class="flex items-baseline gap-3">
          <p class="hud-label">{{ r.name }}</p>
          <button class="text-xs underline" type="button" @click="loadRegion(r.ids)">add all</button>
          <button class="text-xs underline" type="button" @click="dropRegion(r.ids)">remove all</button>
        </div>
        <ul class="mt-1 flex flex-wrap gap-1.5">
          <li v-for="c in r.countries" :key="c.qid">
            <button
              type="button"
              class="rounded border px-2 py-0.5 text-sm"
              :class="isLoaded(c.qid) ? 'border-[var(--hud)] bg-[var(--hud-dim)]' : 'border-white/15 text-[var(--ink-2)] hover:text-[var(--ink)]'"
              :aria-pressed="isLoaded(c.qid)"
              :disabled="isLoading(c.qid) || (isLoaded(c.qid) && loaded.length === 1)"
              :title="isLoaded(c.qid) ? 'Remove from the comparison' : 'Download and add to the comparison'"
              @click="toggle(c.qid)"
            >
              {{ isLoaded(c.qid) ? '✓ ' : '+ ' }}{{ c.name }}
              <span class="text-xs text-[var(--ink-2)]">{{ isLoading(c.qid) ? '…' : fmt(c.people ?? 0) }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
