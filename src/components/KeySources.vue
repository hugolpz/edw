<script setup>
import { reactive } from 'vue'
import { KEY_SOURCES, mapImage } from '../domain/keySources.js'

const base = import.meta.env.BASE_URL
// Screenshots not added yet: the card shows without them.
const missing = reactive({})
// New section on Yug's talk page on Meta, its heading filled in.
const suggestUrl = `https://meta.wikimedia.org/w/index.php?${new URLSearchParams({
  title: 'User_talk:Yug',
  action: 'edit',
  section: 'new',
  preloadtitle: 'New sources for EDW and corruptions',
})}`
</script>

<template>
  <section id="key-sources" class="hud-panel" aria-labelledby="key-sources-title">
    <h2 id="key-sources-title" class="hud-title mb-1">Other key sources</h2>
    <p class="mb-3 text-xs text-[var(--ink-2)]">Indexes to read alongside the death records: where public corruption is seen as high, where journalists work under threat, and how democratic each country is.</p>
    <ul class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <li v-for="s in KEY_SOURCES" :id="`key-source-${s.slug}`" :key="s.slug" class="flex flex-col gap-2 rounded border border-[#ffffff1a] p-3">
        <figure v-if="!missing[s.slug]">
          <a :href="s.mapUrl" target="_blank" rel="noopener">
            <img :src="`${base}${mapImage(s)}`" :alt="`World map of the ${s.title}, by ${s.author}`" class="w-full rounded bg-white" loading="lazy" @error="missing[s.slug] = true" />
          </a>
          <figcaption class="mt-1 text-[10px] text-[var(--ink-2)]">Map: © {{ s.author }}. Screenshot; open the map for the current, interactive version.</figcaption>
        </figure>
        <p class="text-xs uppercase tracking-wide text-[var(--ink-2)]">{{ s.author }}</p>
        <a :href="s.url" target="_blank" rel="noopener" class="font-semibold text-[var(--hud)] hover:underline">{{ s.title }} ↗</a>
        <p class="text-sm text-[var(--ink-2)]">{{ s.description }}</p>
        <div class="mt-auto flex flex-wrap gap-2 text-xs">
          <a :href="s.url" target="_blank" rel="noopener" class="hud-button">Open the source ↗</a>
          <a v-if="s.mapUrl !== s.url" :href="s.mapUrl" target="_blank" rel="noopener" class="hud-button">World map ↗</a>
        </div>
      </li>
    </ul>
    <p class="mt-3 text-sm text-[var(--ink-2)]">
      Know of a major source?
      <a id="suggest-source" :href="suggestUrl" target="_blank" rel="noopener" class="text-[var(--hud)] hover:underline">Message us so we cite it as well ↗</a>
    </p>
  </section>
</template>
