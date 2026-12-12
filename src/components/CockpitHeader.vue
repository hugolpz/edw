<script setup>
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRY_LIST } from '../domain/countries.js'
import LoginButton from '../modules/auth/LoginButton.vue'

const store = useDashboardStore()
const { years, playing } = storeToRefs(store)
</script>

<template>
  <header class="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
    <div>
      <p class="hud-label">Investigation desk · case file EMW-01</p>
      <h1 class="mt-1 text-3xl font-semibold tracking-tight">Elite Mortality Watch</h1>
      <p class="mt-1 max-w-2xl text-[var(--ink-2)]">
        How did the business, political and media elites of {{ COUNTRY_LIST.length }} countries die, and when did their deaths stop looking ordinary?
      </p>
    </div>
    <div class="text-right">
      <LoginButton class="mb-2 justify-end" />
      <p class="hud-label">Window</p>
      <p class="num text-3xl font-semibold" aria-live="polite">{{ years.from }}–{{ years.to }}</p>
      <p class="hud-label" :class="playing ? 'text-[var(--hud)]' : ''">{{ playing ? '● replaying' : 'source: Wikidata' }}</p>
    </div>
  </header>
</template>
