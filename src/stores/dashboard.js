import { defineStore } from 'pinia'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { getIndex, loadCountry } from '../dataset.js'
import { mergeCountryFiles } from '../domain/datasetFiles.js'
import { sortByViolentShare, typesFromCauses, toRecord } from '../domain/aggregate.js'
import { ACTIVITIES, DEATH_TYPES } from '../domain/classify.js'
import { COUNTRY_CODES, DEFAULT_LOADED } from '../domain/countries.js'
import { compareMatrix, inYears, inAges, clampAges, timeSeries, deathYear, AGE_MIN, AGE_MAX } from '../domain/compare.js'
import { leads } from '../domain/leads.js'
import { readUrlState, writeUrlState } from '../domain/urlState.js'

export const YEAR_MIN = 1900
export const YEAR_MAX = 2026
export const ANALYZED_TYPES = DEATH_TYPES.filter((t) => t !== 'unknown')
/** Default ages at death: working-age elites (unknown ages are always kept). */
export const DEFAULT_AGES = { ageMin: 18, ageMax: 70 }
export { AGE_MIN, AGE_MAX }
/** The file opened when the link names none. */
export const DEFAULT_FOCUS = { country: 'Q212', type: 'homicide' } // Ukraine, homicide
export const useDashboardStore = defineStore('dashboard', () => {
  const data = getIndex()
  const types = typesFromCauses(data.causes)
  /** Every country with a data file, from the index (name, region, people). */
  const available = data.countries
  const AVAILABLE_IDS = available.map((c) => c.qid)
  /** Countries loaded and compared, in index order. Only these are analysed: the "other elites" are the other loaded countries. */
  const loaded = ref([])
  const loading = ref([]) // QIDs being fetched
  const loadError = ref('')
  const allRecords = shallowRef([])
  let loadRequest = 0

  /** Load exactly these countries (fetching the files not loaded yet), then rebuild the records. */
  async function setCountries(qids) {
    const wanted = AVAILABLE_IDS.filter((q) => qids.includes(q))
    if (!wanted.length) return
    const request = ++loadRequest
    loading.value = wanted.filter((q) => !loaded.value.includes(q))
    loadError.value = ''
    try {
      const files = await Promise.all(wanted.map(loadCountry))
      if (request !== loadRequest) return // a newer choice won
      allRecords.value = mergeCountryFiles(files, wanted).map((p) => toRecord(p, data.causes, 65, types))
      loaded.value = wanted
      if (!wanted.includes(focus.country)) focus.country = wanted[0]
    } catch (error) {
      if (request === loadRequest) loadError.value = error.message
    } finally {
      if (request === loadRequest) loading.value = []
    }
  }
  const addCountry = (qid) => setCountries([...loaded.value, qid])
  const removeCountry = (qid) => loaded.value.length > 1 && setCountries(loaded.value.filter((q) => q !== qid))
  const filters = reactive({ activity: 'all', knownOnly: true, ...DEFAULT_AGES })
  const years = reactive({ from: YEAR_MIN, to: YEAR_MAX })
  const windowSize = ref(10)
  const playing = ref(false)
  const focus = reactive({ ...DEFAULT_FOCUS })
  let timer = null

  const base = computed(() =>
    allRecords.value.filter(
      (r) =>
        (filters.activity === 'all' || r.activity === filters.activity) &&
        inAges(r, filters.ageMin, filters.ageMax) &&
        inYears(r, YEAR_MIN, YEAR_MAX),
    ),
  )
  const windowed = computed(() => base.value.filter((r) => inYears(r, years.from, years.to)))
  const options = computed(() => ({ knownOnly: filters.knownOnly }))
  const matrix = computed(() => compareMatrix(windowed.value, loaded.value, ANALYZED_TYPES, options.value))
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
      loaded.value.map((country) => {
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

  /** Age-at-death range, clamped to AGE_MIN–AGE_MAX, min ≤ max. */
  function setAges(min, max) {
    const [lo, hi] = clampAges(min, max)
    filters.ageMin = lo
    filters.ageMax = hi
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

  // Settings shared in the address bar (?country=…&type=…&activity=…&among=…&from=…&to=…&age=…).
  const urlState = computed(() => ({
    loaded: loaded.value,
    ...focus,
    activity: filters.activity,
    knownOnly: filters.knownOnly,
    from: years.from,
    to: years.to,
    ageMin: filters.ageMin,
    ageMax: filters.ageMax,
  }))
  const AGE_SCOPE = { ageMin: AGE_MIN, ageMax: AGE_MAX, codes: COUNTRY_CODES }
  const query = (params) => params.toString().replaceAll('%2C', ',') // readable country lists
  function applyUrl(search) {
    const s = readUrlState(search, { countries: AVAILABLE_IDS, codes: COUNTRY_CODES, types: ANALYZED_TYPES, activities: ACTIVITIES, yearMin: YEAR_MIN, yearMax: YEAR_MAX, ...AGE_SCOPE })
    if (s.ageMin !== undefined) setAges(s.ageMin, s.ageMax)
    setFocus(s.country, s.type)
    if (s.activity) filters.activity = s.activity
    if (s.knownOnly !== undefined) filters.knownOnly = s.knownOnly
    if (s.from !== undefined || s.to !== undefined) setYears(s.from ?? YEAR_MIN, s.to ?? YEAR_MAX)
    // The countries named by the link, or the light default; the focus country is always loaded.
    const wanted = s.loaded ?? DEFAULT_LOADED.filter((q) => AVAILABLE_IDS.includes(q))
    return setCountries(focus.country && !wanted.includes(focus.country) ? [focus.country, ...wanted] : wanted.length ? wanted : AVAILABLE_IDS.slice(0, 1))
  }
  /** Link to this exact view of the dashboard. */
  const shareUrl = () => {
    const url = new URL(location.href)
    url.search = query(writeUrlState(urlState.value, '', AGE_SCOPE))
    return url.toString()
  }
  /** Resolves once the first countries are loaded (the app mounts after it). */
  let ready = Promise.resolve()
  if (typeof location !== 'undefined') {
    ready = applyUrl(location.search)
    // Keep the address bar in step, without a history entry per change; not on every Replay frame.
    watch([urlState, playing], () => {
      if (playing.value || !loaded.value.length) return
      history.replaceState(history.state, '', `${location.pathname}?${query(writeUrlState(urlState.value, location.search, AGE_SCOPE))}`)
    }, { immediate: true })
  }

  return {
    fetchedAt: data.fetchedAt,
    available,
    loaded,
    loading,
    loadError,
    ready: () => ready,
    setCountries,
    addCountry,
    removeCountry,
    records: allRecords,
    causes: data.causes,
    predecessors: data.predecessors ?? { abroad: 0, noDeathPlace: 0, failed: [] },
    viaShare: computed(() => (allRecords.value.length ? allRecords.value.filter((r) => r.via?.length).length / allRecords.value.length : 0)),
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
    setAges,
    play,
    stop,
    resetYears,
  }
})
