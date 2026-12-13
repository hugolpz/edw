<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { geoEqualEarth, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import { useDashboardStore } from '../stores/dashboard.js'
import { COUNTRIES, ISO_TO_QID } from '../domain/countries.js'
import { ratioColor, ALERT, LOW, INK, MAP } from '../theme.js'
import { ratioText } from '../charts/scale.js'
import { showTooltip, hideTooltip } from '../tooltip.js'


const W = 960
const H = 470
const land = feature(world, world.objects.countries).features
// Centred on 60°E so Russia stays in one piece. The region view frames the
// loaded countries (Europe to the Pacific when nothing else is loaded).
const REGION = { type: 'MultiPoint', coordinates: [[-15, 32], [175, 32], [-15, 72], [175, 72], [30, 28], [100, 78]] }
const WORLD = { type: 'FeatureCollection', features: land }
function shapesFor(view, loadedIds) {
  const framed = land.filter((f) => loadedIds.includes(ISO_TO_QID[f.id]))
  const frame = view === 'world' || !framed.length ? (view === 'world' ? WORLD : REGION) : { type: 'FeatureCollection', features: framed }
  const projection = geoEqualEarth().rotate([-60, 0]).fitExtent([[8, 8], [W - 8, H - 8]], frame)
  const path = geoPath(projection)
  return land.map((f) => ({ id: f.id, qid: ISO_TO_QID[f.id], d: path(f) }))
}
const view = ref('region')

const store = useDashboardStore()
const { acrossCountries, focus, loaded } = storeToRefs(store)
// Drawn last on top: loaded countries, then the focus, so their outlines are not covered by neighbors.
const layer = (s) => (!s.qid || !loaded.value.includes(s.qid) ? 0 : s.qid === focus.value.country ? 2 : 1)
const shapes = computed(() => shapesFor(view.value, loaded.value).sort((a, b) => layer(a) - layer(b)))
const cellOf = computed(() => Object.fromEntries(acrossCountries.value.map((c) => [c.country, c])))
const isLoaded = (qid) => loaded.value.includes(qid)
// Fill and border of each piece of land (see MAP in theme.js).
function fillOf(qid) {
  if (!qid) return MAP.outside
  if (!isLoaded(qid)) return MAP.notLoaded
  const c = cellOf.value[qid]
  return !c || !c.enough || c.ratio === null ? 'url(#too-few)' : ratioColor(c.ratio, MAP.mid)
}
function strokeOf(qid) {
  if (qid && qid === focus.value.country) return INK
  if (!qid) return MAP.outsideStroke
  return isLoaded(qid) ? MAP.loadedStroke : MAP.notLoadedStroke
}

/** Click: open a loaded country's file, or download and add one. Shift+click: remove a loaded country. */
function pick(qid, event) {
  if (isLoaded(qid) && event?.shiftKey) store.removeCountry(qid)
  else if (isLoaded(qid)) store.setFocus(qid)
  else store.addCountry(qid)
}

function hover(event, qid) {
  if (!isLoaded(qid)) return showTooltip(event, COUNTRIES[qid], ['not loaded · click to add it to the comparison'])
  const c = cellOf.value[qid]
  showTooltip(event, `${COUNTRIES[qid]} · ${focus.value.type}`, (c.enough
    ? [`${ratioText(c.ratio)} the other elites`, `${c.observed} observed · ${c.expected.toFixed(1)} expected`, `adjusted p = ${c.q.toPrecision(2)}`]
    : [`${c.observed} observed · too few expected deaths to test`]
  ).concat(loaded.value.length > 1 ? ['shift+click to remove'] : []))
}
</script>

<template>
  <section id="world-map" class="hud-panel" aria-labelledby="map-title">
    <div class="mb-2 flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="map-title" class="hud-title">Theatre · {{ focus.type }} vs other elites</h2>
      <div class="flex items-center gap-2 text-xs text-[var(--ink-2)]">
        <button class="hud-button px-2 py-0.5 text-[11px]" @click="view = view === 'world' ? 'region' : 'world'">{{ view === 'world' ? 'Zoom to region' : 'Whole world' }}</button>
        <span>¼×</span>
        <span class="h-2 w-28 rounded" :style="{ background: `linear-gradient(90deg, ${LOW}, ${MAP.mid}, ${ALERT})` }"></span>
        <span>4×</span>
        <svg class="ml-2 inline-block h-2.5 w-3.5 rounded-sm" aria-hidden="true"><rect width="100%" height="100%" fill="url(#too-few)" /></svg><span>too few deaths</span>
        <span class="ml-2 inline-block h-2.5 w-3.5 rounded-sm border" :style="{ background: MAP.notLoaded, borderColor: MAP.notLoadedStroke }"></span><span>not loaded</span>
      </div>
    </div>
    <svg :viewBox="`0 0 ${W} ${H}`" class="w-full overflow-hidden" role="img" :aria-label="`World map of ${focus.type} ratios by country`">
      <defs>
        <!-- Loaded, but too few expected deaths to test: hatched, so it does not read as a ratio. -->
        <pattern id="too-few" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" :fill="MAP.tooFew" />
          <line x1="0" y1="0" x2="0" y2="6" :stroke="MAP.mid" stroke-width="2" />
        </pattern>
      </defs>
      <path
        v-for="s in shapes"
        :key="s.id"
        :d="s.d"
        :fill="fillOf(s.qid)"
        :stroke="strokeOf(s.qid)"
        :stroke-width="s.qid === focus.country ? 2 : s.qid && isLoaded(s.qid) ? 0.8 : 0.5"
        :class="s.qid ? 'cursor-pointer' : ''"
        :tabindex="s.qid ? 0 : -1"
        @pointermove="s.qid && hover($event, s.qid)"
        @pointerleave="hideTooltip"
        @focus="s.qid && hover($event, s.qid)"
        @click="s.qid && pick(s.qid, $event)"
        @keydown.enter="s.qid && pick(s.qid, $event)"
      />
    </svg>
    <p class="mt-1 text-xs text-[var(--ink-2)]">Click a highlighted country to open its file, a grey one to add it; Shift+click removes a country. Outlined: current focus.</p>
  </section>
</template>
