<script setup>
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore, YEAR_MIN, YEAR_MAX, ANALYZED_TYPES, DEFAULT_AGES } from '../stores/dashboard.js'
import AgeRange from './AgeRange.vue'
import { ACTIVITIES } from '../domain/classify.js'
import { COUNTRIES } from '../domain/countries.js'

const store = useDashboardStore()
const { filters, years, windowSize, playing, focus } = storeToRefs(store)
const setFrom = (e) => { store.stop(); store.setYears(Number(e.target.value), years.value.to) }
const setTo = (e) => { store.stop(); store.setYears(years.value.from, Number(e.target.value)) }

// Share this view: country, death type, activity, shares, years.
const shared = ref('')
let sharedTimer = null
async function share() {
  store.stop()
  const url = store.shareUrl()
  try {
    await navigator.clipboard.writeText(url)
    shared.value = 'Link copied'
  } catch {
    window.prompt('Copy this link:', url) // no clipboard access (http, old browser)
    shared.value = ''
  }
  clearTimeout(sharedTimer)
  sharedTimer = setTimeout(() => (shared.value = ''), 2500)
}
</script>

<template>
  <section id="controls" class="hud-panel flex flex-wrap items-end gap-4" aria-label="Controls">
    <label class="flex flex-col gap-1">
      <span class="hud-label">Country</span>
      <select class="hud-control" :value="focus.country" @change="store.setFocus($event.target.value)">
        <option v-for="id in store.loaded" :key="id" :value="id">{{ COUNTRIES[id] }}</option>
      </select>
    </label>
    <label class="flex flex-col gap-1">
      <span class="hud-label">Death type</span>
      <select class="hud-control" :value="focus.type" @change="store.setFocus(null, $event.target.value)">
        <option v-for="t in ANALYZED_TYPES" :key="t" :value="t">{{ t }}</option>
      </select>
    </label>
    <label class="flex flex-col gap-1">
      <span class="hud-label">Activity</span>
      <select v-model="filters.activity" class="hud-control capitalize">
        <option value="all">All elites</option>
        <option v-for="a in ACTIVITIES.filter((a) => a !== 'other')" :key="a" :value="a">{{ a }}</option>
      </select>
    </label>
    <label class="flex flex-col gap-1">
      <span class="hud-label">Count shares among</span>
      <select v-model="filters.knownOnly" class="hud-control">
        <option :value="true">deaths with a recorded cause</option>
        <option :value="false">all deaths</option>
      </select>
    </label>
    <AgeRange :min="filters.ageMin" :max="filters.ageMax" :default-min="DEFAULT_AGES.ageMin" :default-max="DEFAULT_AGES.ageMax" @change="store.setAges" />
    <div class="flex flex-col gap-1">
      <span class="hud-label">Years of death</span>
      <div class="flex items-center gap-2">
        <input class="hud-control num w-20" type="number" :min="YEAR_MIN" :max="YEAR_MAX" :value="years.from" aria-label="From year" @change="setFrom" />
        <span class="text-[var(--ink-2)]">to</span>
        <input class="hud-control num w-20" type="number" :min="YEAR_MIN" :max="YEAR_MAX" :value="years.to" aria-label="To year" @change="setTo" />
      </div>
    </div>
    <input
      class="w-56 accent-[#338ced]"
      type="range"
      :min="YEAR_MIN"
      :max="YEAR_MAX - (years.to - years.from)"
      :value="years.from"
      aria-label="Slide the year window"
      @input="(e) => { store.stop(); const size = years.to - years.from; store.setYears(Number(e.target.value), Number(e.target.value) + size) }"
    />
    <label class="flex flex-col gap-1">
      <span class="hud-label">Sliding window</span>
      <select v-model.number="windowSize" class="hud-control">
        <option :value="5">5 years</option>
        <option :value="10">10 years</option>
        <option :value="20">20 years</option>
        <option :value="30">30 years</option>
      </select>
    </label>
    <button class="hud-button" :aria-pressed="playing" @click="playing ? store.stop() : store.play()">
      {{ playing ? '❚❚ Pause' : '▶ Replay' }}
    </button>
    <button class="hud-button border-[var(--axis)] bg-transparent" @click="store.resetYears()">All years</button>
    <div id="share" class="ml-auto flex items-center gap-2">
      <span v-if="shared" class="text-sm text-[var(--good)]" role="status">{{ shared }}</span>
      <button class="hud-button" type="button" title="Copy a link to this view: country, death type, activity, shares, years and ages" @click="share">Share ↗</button>
    </div>
  </section>
</template>
