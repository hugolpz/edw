import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { getDataset } from '../dataset.js'
import { typesFromCauses, toRecord } from '../domain/aggregate.js'
import { DEATH_TYPES } from '../domain/classify.js'
import { COUNTRIES } from '../domain/countries.js'
import { compareMatrix, inYears, timeSeries, deathYear } from '../domain/compare.js'
import { leads } from '../domain/leads.js'

export const YEAR_MIN = 1900
export const YEAR_MAX = 2026
export const ANALYZED_TYPES = DEATH_TYPES.filter((t) => t !== 'unknown')
const COUNTRY_IDS = Object.keys(COUNTRIES)
export const useDashboardStore = defineStore('dashboard', () => {
  const data = getDataset()
  const types = typesFromCauses(data.causes)
  const allRecords = data.persons.map((p) => toRecord(p, data.causes, 65, types))
  const filters = reactive({ activity: 'all', knownOnly: true })
  const years = reactive({ from: YEAR_MIN, to: YEAR_MAX })
  const windowSize = ref(10)
  const playing = ref(false)
  const focus = reactive({ country: 'Q159', type: 'homicide' })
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
  const mix = computed(() =>
    COUNTRY_IDS.map((country) => {
      const rows = windowed.value.filter((r) => r.countries.includes(country))
      const counts = Object.fromEntries(DEATH_TYPES.map((t) => [t, 0]))
      rows.forEach((r) => counts[r.deathType]++)
      return { country, total: rows.length, counts }
    }),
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

  // Open the file on the strongest lead over the whole period, if any.
  const opening = topLeads.value[0]
  if (opening) setFocus(opening.country, opening.type)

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
    setYears,
    play,
    stop,
    resetYears,
  }
})
