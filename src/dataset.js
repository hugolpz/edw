/**
 * The dataset is loaded at runtime, so it can be refreshed without rebuilding
 * the app: data/index.json (countries, causes, former-state counts), then one
 * file per country, data/countries/<QID>.json, only for the countries shown.
 * Both are written by the data commands (see README).
 *
 * Earlier versions wrote a single data/elites.json; it is still read when no
 * index exists, split in memory, so an old download keeps working.
 */
import { COUNTRY_LIST, useCountryList } from './domain/countries.js'
import { splitByCountry } from './domain/datasetFiles.js'

const BASE = `${import.meta.env.BASE_URL}data/`
let index = null
const files = new Map() // QID -> Promise<persons>

async function getJson(path) {
  const response = await fetch(`${BASE}${path}`)
  // A missing file can come back as the app page (Vite's dev server does that): treat it as 404.
  const status = response.ok && !/json/.test(response.headers.get('content-type') ?? '') ? 404 : response.status
  if (status !== 200) throw Object.assign(new Error(`Could not load data/${path} (HTTP ${status}).`), { status })
  return response.json()
}

/** Read the index (or the single-file dataset of earlier versions). */
export async function loadIndex() {
  try {
    index = await getJson('index.json')
  } catch (error) {
    if (error.status !== 404) throw error
    index = await loadLegacy().catch(() => {
      throw new Error('No dataset yet: data/index.json is missing. Run npm run fetch-countries.')
    })
  }
  // Regions group the country picker; an index without them borrows those of the app's own list.
  const regions = Object.fromEntries(COUNTRY_LIST.map((c) => [c.qid, c.region]))
  index.countries = index.countries.map((c) => ({ ...c, region: c.region ?? regions[c.qid] ?? 'Other' }))
  useCountryList(index.countries)
  return index
}

async function loadLegacy() {
  const old = await getJson('elites.json')
  const perCountry = splitByCountry(old.persons, old.countries.map((c) => c.qid))
  for (const [qid, persons] of Object.entries(perCountry)) files.set(qid, Promise.resolve(persons))
  return {
    format: 1,
    fetchedAt: old.fetchedAt,
    countries: old.countries.map((c) => ({ ...c, people: perCountry[c.qid].length, file: null })),
    causes: old.causes,
    predecessors: old.predecessors,
  }
}

export function getIndex() {
  if (!index) throw new Error('Dataset not loaded: call loadIndex() first.')
  return index
}

/** People of one country, fetched once; a failed fetch can be retried. */
export function loadCountry(qid) {
  if (!files.has(qid)) {
    const entry = getIndex().countries.find((c) => c.qid === qid)
    if (!entry?.file) return Promise.reject(new Error(`No data file for ${qid}.`))
    const request = getJson(entry.file).then((json) => json.persons)
    request.catch(() => files.delete(qid))
    files.set(qid, request)
  }
  return files.get(qid)
}
