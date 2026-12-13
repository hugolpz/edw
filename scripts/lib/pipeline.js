// Download pipeline: Wikidata queries, cache in data/raw/, dataset output.
// Used by scripts/countries.js (the npm commands) and scripts/fetch-data.js.
import { readFile, writeFile, mkdir, readdir, rm, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PREDECESSORS } from '../../src/domain/countries.js'
import { OCCUPATION_GROUPS } from '../../src/domain/classify.js'
import { fillTemplate, valuesList, runQuery, groupPersons, mergePersons, parseCauses, causeIdsToFetch, groupByDeathPlace, splitYears } from '../../src/fetch/sparql.js'
import { countryCacheFiles } from './admin.js'
import { splitByCountry, datasetIndex, countryFile } from '../../src/domain/datasetFiles.js'

// Wikimedia asks automated clients for a contact in the User-Agent.
const contact = process.env.WIKIDATA_CONTACT ?? 'https://edw.toolforge.org'
export const userAgent = `EliteMortalityWatch/0.2 (${contact})`
const ROOT = new URL('../../', import.meta.url)
export const COUNTRIES_FILE = new URL('src/domain/countries.json', ROOT)
// The dataset folder: index.json and countries/<QID>.json. DATA_DIR lets a
// server write straight into the deployed site.
export const OUTPUT_DIR = process.env.DATA_DIR ? pathToFileURL(`${resolve(process.env.DATA_DIR)}/`) : new URL('public/data/', ROOT)
export const RAW = new URL('data/raw/', ROOT)
const CAUSE_BATCH = 100
const CAUSE_CACHE = new URL('causes.json', RAW)
const FIRST_YEAR = 1900 // deaths before this year are not needed by the dashboard
const UNTIL_YEAR = 2027
const MIN_SPLIT_YEARS = 4

export const readCountries = async () => JSON.parse(await readFile(COUNTRIES_FILE, 'utf8'))
export const writeCountries = (list) => writeFile(COUNTRIES_FILE, `${JSON.stringify(list, null, 2)}\n`)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const readQuery = (name) => readFile(new URL(`queries/${name}`, ROOT), 'utf8')

export async function runWithRetry(query, label) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await runQuery(query, { userAgent })
    } catch (error) {
      console.warn(`  ${label}: attempt ${attempt} failed (${error.message})`)
      await sleep(5000 * attempt)
    }
  }
  throw new Error(`${label}: giving up after 4 attempts`)
}

// Run a query once and keep its JSON in data/raw/<name>-<hash>.json.
// The hash of the query text makes any change to a query refetch it.
async function cachedQuery(query, name) {
  const hash = createHash('sha256').update(query).digest('hex').slice(0, 10)
  const file = new URL(`${name}-${hash}.json`, RAW)
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'))
  const json = await runWithRetry(query, name)
  await writeFile(file, JSON.stringify(json))
  await sleep(1000)
  return json
}

async function fetchPersons(template, countryList) {
  const lists = []
  for (const { qid: country, name: countryName } of countryList) {
    for (const [group, occupations] of Object.entries(OCCUPATION_GROUPS)) {
      const label = `${countryName} / ${group}`
      const query = fillTemplate(template, {
        COUNTRY: country,
        OCCUPATIONS: valuesList(Object.keys(occupations)),
      })
      const persons = groupPersons(await cachedQuery(query, `${country}-${group}`), country)
      console.log(`${label}: ${persons.length} people`)
      lists.push(persons)
    }
  }
  return mergePersons(lists)
}

// Causes are cached per item, so new people only cost their new causes.
const cacheFile = (query, name) =>
  new URL(`${name}-${createHash('sha256').update(query).digest('hex').slice(0, 10)}.json`, RAW)

// Timeouts come back as HTTP 5xx or as a truncated body that is not JSON.
const isTimeout = (error) => /HTTP 50\d|JSON|Unexpected|Unterminated/.test(error.message)

/**
 * Run a year-ranged query; on timeout, split the range in two and retry
 * each half. Ranges that still fail at MIN_SPLIT_YEARS are reported, not fatal.
 */
async function fetchRange(template, vars, from, until, name, failed) {
  const query = fillTemplate(template, { ...vars, FROM: from, UNTIL: until })
  const file = cacheFile(query, `${name}-${from}-${until}`)
  if (existsSync(file)) return [JSON.parse(await readFile(file, 'utf8'))]
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const json = await runQuery(query, { userAgent })
      await writeFile(file, JSON.stringify(json))
      await sleep(1000)
      return [json]
    } catch (error) {
      console.warn(`  ${name} ${from}-${until}: ${error.message.slice(0, 80)}`)
      if (isTimeout(error)) break
      await sleep(10000 * attempt) // rate limit or network: wait, same range
    }
  }
  if (until - from <= MIN_SPLIT_YEARS) {
    failed.push(`${name} ${from}-${until}`)
    return []
  }
  const [a, b] = splitYears(from, until)
  return [
    ...(await fetchRange(template, vars, ...a, name, failed)),
    ...(await fetchRange(template, vars, ...b, name, failed)),
  ]
}

async function fetchPredecessors(template, countryList) {
  const countryIds = countryList.map((c) => c.qid)
  const lists = []
  const unassigned = { abroad: 0, noDeathPlace: 0 }
  const failed = []
  for (const state of PREDECESSORS) {
    for (const [group, occupations] of Object.entries(OCCUPATION_GROUPS)) {
      const vars = { STATE: state.qid, OCCUPATIONS: valuesList(Object.keys(occupations)) }
      const name = `pred-${state.qid}-${group}`
      const parts = await fetchRange(template, vars, FIRST_YEAR, UNTIL_YEAR, name, failed)
      let assigned = 0
      for (const json of parts) {
        const result = groupByDeathPlace(json, state.qid, countryIds)
        lists.push(result.persons)
        assigned += result.persons.length
        unassigned.abroad += result.unassigned.abroad
        unassigned.noDeathPlace += result.unassigned.noDeathPlace
      }
      console.log(`${state.name} / ${group}: ${assigned} assigned by place of death`)
    }
  }
  return { lists, unassigned, failed }
}

async function fetchCauses(template, persons) {
  const cache = existsSync(CAUSE_CACHE) ? JSON.parse(await readFile(CAUSE_CACHE, 'utf8')) : {}
  const ids = causeIdsToFetch(persons, cache)
  console.log(`causes and manners: ${Object.keys(cache).length} cached, ${ids.length} to fetch`)
  for (let i = 0; i < ids.length; i += CAUSE_BATCH) {
    const batch = ids.slice(i, i + CAUSE_BATCH)
    const query = fillTemplate(template, { CAUSES: valuesList(batch) })
    Object.assign(cache, parseCauses(await runWithRetry(query, `causes ${i}`)))
    await writeFile(CAUSE_CACHE, JSON.stringify(cache))
    console.log(`  causes ${i + batch.length} / ${ids.length}`)
    await sleep(1000)
  }
  const used = new Set(persons.flatMap((p) => [...p.causes, ...p.manners]))
  return Object.fromEntries(Object.entries(cache).filter(([id]) => used.has(id)))
}

/**
 * Build the dataset for every country in countries.json: cached queries are
 * reused, missing ones are downloaded, then the result is written to OUTPUT_DIR.
 */
export async function buildDataset() {
  await mkdir(RAW, { recursive: true })
  const countryList = await readCountries()
  const direct = await fetchPersons(await readQuery('elites.rq'), countryList)
  const former = await fetchPredecessors(await readQuery('predecessor-elites.rq'), countryList)
  const persons = mergePersons([direct, ...former.lists])
  const causes = await fetchCauses(await readQuery('cause-info.rq'), persons)
  const predecessors = { ...former.unassigned, failed: former.failed }
  const perCountry = splitByCountry(persons, countryList.map((c) => c.qid))
  await writeOutput(datasetIndex({ fetchedAt: new Date().toISOString(), countries: countryList, perCountry, causes, predecessors }), perCountry)
  console.log(`Former states: ${former.unassigned.abroad} died outside scope, ${former.unassigned.noDeathPlace} without place of death, ${former.failed.length} year ranges failed`)
  console.log(`Saved ${persons.length} people in ${countryList.length} country files to ${OUTPUT_DIR.pathname}`)
}

/** Write a file in place without ever exposing half of it: temporary file, then rename. */
async function writeAtomic(url, text) {
  const tmp = new URL(`${url.href}.tmp`)
  await writeFile(tmp, text)
  await rename(tmp, url)
}

/**
 * Country files first, then the index that points to them, so the site never
 * lists a country whose file is not there yet. The single-file dataset of
 * earlier versions (elites.json) is removed.
 */
async function writeOutput(index, perCountry) {
  await mkdir(new URL('countries/', OUTPUT_DIR), { recursive: true })
  for (const [qid, people] of Object.entries(perCountry)) {
    await writeAtomic(new URL(countryFile(qid), OUTPUT_DIR), JSON.stringify({ qid, persons: people }))
  }
  await writeAtomic(new URL('index.json', OUTPUT_DIR), JSON.stringify(index))
  await rm(new URL('elites.json', OUTPUT_DIR), { force: true })
}

/** Delete the cached direct-citizenship queries of one country. */
export async function dropCountryCache(qid) {
  if (!existsSync(RAW)) return 0
  const files = countryCacheFiles(await readdir(RAW), qid)
  await Promise.all(files.map((f) => rm(new URL(f, RAW))))
  return files.length
}

/** Delete the whole query cache (all countries, former states and causes). */
export async function dropAllCache() {
  await rm(RAW, { recursive: true, force: true })
}
