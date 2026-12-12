<script setup>
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES, PREDECESSOR_NAMES } from '../domain/countries.js'
import { deathYear } from '../domain/compare.js'

const PAGE = 50
const store = useDashboardStore()
const { people, focus, years } = storeToRefs(store)
const shown = ref(PAGE)
watch(people, () => (shown.value = PAGE))
const visible = computed(() => people.value.slice(0, shown.value))
</script>

<template>
  <section class="hud-panel" aria-labelledby="people-title">
    <h2 id="people-title" class="hud-title mb-1">Case list · {{ COUNTRIES[focus.country] }} · {{ focus.type }} · {{ years.from }}–{{ years.to }}</h2>
    <p class="mb-2 text-xs text-[var(--ink-2)]">{{ people.length }} people. Each name opens the Wikidata record, so every count can be checked against its source.</p>
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="hud-label text-left">
          <tr>
            <th class="py-1 pr-3 font-normal">Name</th>
            <th class="py-1 pr-3 font-normal">Died</th>
            <th class="py-1 pr-3 text-right font-normal">Age</th>
            <th class="py-1 pr-3 font-normal">Activity</th>
            <th class="py-1 pr-3 font-normal">Citizenship</th>
            <th class="py-1 font-normal">Cause / manner on Wikidata</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in visible" :key="r.id" class="border-t border-white/5">
            <td class="py-1 pr-3">
              <a :href="`https://www.wikidata.org/wiki/${r.id}`" target="_blank" rel="noopener" class="text-[var(--hud)] hover:underline">{{ r.name }}</a>
            </td>
            <td class="num py-1 pr-3">{{ deathYear(r) }}</td>
            <td class="num py-1 pr-3 text-right">{{ r.age ?? 'missing' }}</td>
            <td class="py-1 pr-3 capitalize">{{ r.activity }}</td>
            <td class="py-1 pr-3 text-[var(--ink-2)]">
              {{ r.via?.length ? `${r.via.map((q) => PREDECESSOR_NAMES[q]).join(', ')} → by place of death` : 'direct' }}
            </td>
            <td class="py-1 text-[var(--ink-2)]">{{ r.causeLabels.join(', ') }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="shown < people.length" class="hud-button mt-3" @click="shown += PAGE">Show {{ Math.min(PAGE, people.length - shown) }} more</button>
  </section>
</template>
