<script setup>
import { computed } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { MISSING } from '../domain/gaps.js'
import { COUNTRIES } from '../../../domain/countries.js'
import { deathYear } from '../../../domain/compare.js'

const store = useInvestigatorStore()
const LIMIT = 200
const shown = computed(() => store.gaps.slice(0, LIMIT))
const hitTitle = (r) => Object.entries(r.counts).map(([k, n]) => `${k}: ${n}`).join(', ')
</script>

<template>
  <section class="hud-panel space-y-2" aria-label="People">
    <h2 class="hud-title">03 · Case files</h2>
    <p class="text-sm text-[var(--ink-2)]">
      {{ store.gaps.length.toLocaleString('en') }} people without {{ MISSING[store.filters.missing].label }}, most recent deaths first<template v-if="store.gaps.length > LIMIT"> (first {{ LIMIT }} shown)</template>.
    </p>
    <div class="max-h-[32rem] overflow-auto">
      <table class="w-full text-sm">
        <thead class="sticky top-0 bg-[var(--surface)] text-left text-[var(--ink-2)]">
          <tr>
            <th class="py-1 pr-2 font-normal">Name</th>
            <th class="py-1 pr-2 font-normal">Country</th>
            <th class="py-1 pr-2 font-normal">Died</th>
            <th class="py-1 pr-2 font-normal">Age</th>
            <th class="py-1 font-normal">Hits</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="r in shown"
            :key="r.id"
            class="cursor-pointer border-t border-white/5 hover:bg-white/5"
            :class="store.selectedId === r.id ? 'bg-white/10' : ''"
            tabindex="0"
            @click="store.select(r.id)"
            @keydown.enter="store.select(r.id)"
          >
            <td class="py-1 pr-2">{{ r.name }}</td>
            <td class="py-1 pr-2 text-[var(--ink-2)]">{{ r.countries.map((c) => COUNTRIES[c]).join(', ') }}</td>
            <td class="num py-1 pr-2">{{ deathYear(r) }}</td>
            <td class="num py-1 pr-2">{{ r.age ?? '–' }}</td>
            <td class="num py-1">
              <span v-if="store.scan.results[r.id]" :title="hitTitle(store.scan.results[r.id])">
                {{ store.scan.results[r.id].pages ? store.scan.results[r.id].total : 'no page' }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
