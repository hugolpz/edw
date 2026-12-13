<script setup>
import { computed } from 'vue'
import { useInvestigatorStore } from '../store.js'
import { MISSING } from '../domain/gaps.js'
import { ACTIVITIES } from '../../../domain/classify.js'
import { COUNTRIES } from '../../../domain/countries.js'
import { DEFAULT_AGES, useDashboardStore } from '../../../stores/dashboard.js'
import AgeRange from '../../../components/AgeRange.vue'

const store = useInvestigatorStore()
const dashboard = useDashboardStore()
const fmt = (n) => n.toLocaleString('en')
const rows = computed(() => [...store.summary].sort((a, b) => b.missing - a.missing))
const max = computed(() => Math.max(1, ...store.summary.map((r) => r.missing)))
function setAges(min, max) {
  store.filters.ageMin = min
  store.filters.ageMax = max
}
</script>

<template>
  <section id="investigator-focus" class="hud-panel space-y-4" aria-label="Focus">
    <h2 class="hud-title">01 · Focus</h2>
    <fieldset class="space-y-1">
      <legend class="hud-label">Missing information</legend>
      <label v-for="(m, key) in MISSING" :key="key" class="mr-4 inline-flex items-center gap-2">
        <input v-model="store.filters.missing" type="radio" :value="key" /> {{ m.label }}
      </label>
    </fieldset>
    <div class="flex flex-wrap gap-4">
      <label class="flex flex-col gap-1">
        <span class="hud-label">Nationality</span>
        <select v-model="store.filters.country" class="hud-control">
          <option value="all">All countries</option>
          <option v-for="id in dashboard.loaded" :key="id" :value="id">{{ COUNTRIES[id] }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1">
        <span class="hud-label">Activity</span>
        <select v-model="store.filters.activity" class="hud-control capitalize">
          <option value="all">All elites</option>
          <option v-for="a in ACTIVITIES.filter((a) => a !== 'other')" :key="a" :value="a">{{ a }}</option>
        </select>
      </label>
      <AgeRange :min="store.filters.ageMin" :max="store.filters.ageMax" :default-min="DEFAULT_AGES.ageMin" :default-max="DEFAULT_AGES.ageMax" @change="setAges" />
    </div>
    <table class="w-full text-sm">
      <caption class="hud-label pb-1 text-left">People without {{ MISSING[store.filters.missing].label }}, by nationality. Click to focus.</caption>
      <tbody>
        <tr v-for="r in rows" :key="r.country" class="cursor-pointer hover:bg-white/5" :class="store.filters.country === r.country ? 'text-[var(--hud)]' : ''" @click="store.filters.country = r.country">
          <td class="w-28 py-0.5 pr-2">{{ COUNTRIES[r.country] }}</td>
          <td class="py-0.5">
            <div class="h-2 rounded-r bg-[var(--hud)]" :style="{ width: `${(r.missing / max) * 100}%` }" />
          </td>
          <td class="num w-36 py-0.5 pl-2 text-right text-[var(--ink-2)]">{{ fmt(r.missing) }} of {{ fmt(r.total) }} ({{ (r.share * 100).toFixed(0) }}%)</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
