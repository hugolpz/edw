import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import { getDataset } from '../dataset.js'
import { sortByViolentShare, typesFromCauses, toRecord } from '../domain/aggregate.js'
import { ACTIVITIES, DEATH_TYPES } from '../domain/classify.js'
import { COUNTRIES } from '../domain/countries.js'
import { compareMatrix, inYears, timeSeries, deathYear } from '../domain/compare.js'
import { leads } from '../domain/leads.js'
import { readUrlState, writeUrlState } from '../domain/urlState.js'

export const YEAR_MIN = 1900
export const YEAR_MAX = 2026
export const ANALYZED_TYPES = DEATH_TYPES.filter((t) => t !== 'unknown')
/** The file opened when the link names none. */
export const DEFAULT_FOCUS = { country: 'Q212', type: 'homicide' } // Ukraine, homicide
const COUNTRY_IDS = Object.keys(COUNTRIES)
export const useDashboardStore = defineStore('dashboard', () => {
  const data = getDataset()
  const types = typesFromCauses(data.causes)
  const allRecords = data.persons.map((p) => toRecord(p, data.causes, 65, types))
  const filters = reactive({ activity: 'all', knownOnly: true })
  const years = reactive({ from: YEAR_MIN, to: YEAR_MAX })
  const windowSize = ref(10)
  const playing = ref(false)
  const focus = reactive({ ...DEFAULT_FOCUS })
  let timer = null

  const base = computed(() =>
    allRecords.filter(
      (r) => (filters.activity === 'all' || r.activity === filters.activity) && inYears(r, YEAR_MIN, YEAR_MAX),
    ),
  )
  const windowed = computed(() => base.value.filter((r) => inYears(r, years.from, years.to)))
  const options = computed(() => ({ knownOnly: filters.knownOnly }))
  const matrix = computed(() => compareMatrix(windowed.value, COUNTRY_IDS, ANALYZED_TYPES, options.value))
  const topLeads = computed(() => leads(matrix.value))
  const focusCell = computed(() =>
    matrix.value.find((c) => c.country === focus.country && c.type === focus.type),
  )
  const profile = computed(() => matrix.value.filter((c) => c.country === focus.country))
  const acrossCountries = computed(() => matrix.value.filter((c) => c.type === focus.type))
  const series = computed(() =>
    timeSeries(base.value, focus.country, focus.type, { from: YEAR_MIN, to: YEAR_MAX - 1, bin: 5, ...options.value }),
  )
  const coverage = computed(() => {
    const known = windowed.value.filter((r) => r.deathType !== 'unknown').length
    return { deaths: windowed.value.length, known, share: windowed.value.length ? known / windowed.value.length : 0 }
  })
  // Sorted by the share of suicide, homicide and war & execution among recorded causes.
  const mix = computed(() =>
    sortByViolentShare(
      COUNTRY_IDS.map((country) => {
        const rows = windowed.value.filter((r) => r.countries.includes(country))
        const counts = Object.fromEntries(DEATH_TYPES.map((t) => [t, 0]))
        rows.forEach((r) => counts[r.deathType]++)
        return { country, total: rows.length, counts }
      }),
    ),
  )
  const people = computed(() =>
    windowed.value
      .filter((r) => r.countries.includes(focus.country) && r.deathType === focus.type)
      .sort((a, b) => (deathYear(b) ?? 0) - (deathYear(a) ?? 0)),
  )

  function setFocus(country, type) {
    if (country) focus.country = country
    if (type) focus.type = type
  }

  function setYears(from, to) {
    years.from = Math.max(YEAR_MIN, Math.min(from, YEAR_MAX))
    years.to = Math.max(years.from, Math.min(to, YEAR_MAX))
  }

  function stop() {
    clearInterval(timer)
    playing.value = false
  }

  /** Slide a window of `windowSize` years from the first year to the last. */
  function play(speedMs = 600) {
    stop()
    const size = windowSize.value
    if (years.to - years.from + 1 !== size || years.to >= YEAR_MAX) setYears(YEAR_MIN, YEAR_MIN + size - 1)
    playing.value = true
    timer = setInterval(() => {
      if (years.to >= YEAR_MAX) return stop()
      setYears(years.from + 1, years.to + 1)
    }, speedMs)
  }

  function resetYears() {
    stop()
    setYears(YEAR_MIN, YEAR_MAX)
  }

  // Settings shared in the address bar (?country=…&type=…&activity=…&among=…&from=…&to=…).
  const urlState = computed(() => ({ ...focus, activity: filters.activity, knownOnly: filters.knownOnly, from: years.from, to: years.to }))
  function applyUrl(search) {
    const s = readUrlState(search, { countries: COUNTRY_IDS, types: ANALYZED_TYPES, activities: ACTIVITIES, yearMin: YEAR_MIN, yearMax: YEAR_MAX })
    setFocus(s.country, s.type)
    if (s.activity) filters.activity = s.activity
    if (s.knownOnly !== undefined) filters.knownOnly = s.knownOnly
    if (s.from !== undefined || s.to !== undefined) setYears(s.from ?? YEAR_MIN, s.to ?? YEAR_MAX)
  }
  /** Link to this exact view of the dashboard. */
  const shareUrl = () => {
    const url = new URL(location.href)
    url.search = writeUrlState(urlState.value, '').toString()
    return url.toString()
  }
  if (typeof location !== 'undefined') {
    applyUrl(location.search)
    // Keep the address bar in step, without a history entry per change; not on every Replay frame.
    watch([urlState, playing], () => {
      if (playing.value) return
      history.replaceState(history.state, '', `${location.pathname}?${writeUrlState(urlState.value, location.search)}`)
    }, { immediate: true })
  }

  return {
    fetchedAt: data.fetchedAt,
    records: allRecords,
    causes: data.causes,
    predecessors: data.predecessors ?? { abroad: 0, noDeathPlace: 0, failed: [] },
    viaShare: allRecords.filter((r) => r.via?.length).length / allRecords.length,
    filters,
    years,
    windowSize,
    playing,
    focus,
    windowed,
    matrix,
    topLeads,
    focusCell,
    profile,
    acrossCountries,
    series,
    coverage,
    mix,
    people,
    setFocus,
    shareUrl,
    setYears,
    play,
    stop,
    resetYears,
  }
})
