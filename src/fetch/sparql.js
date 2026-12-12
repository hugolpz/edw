export const ENDPOINT = 'https://query.wikidata.org/sparql'

/** Replace {{NAME}} placeholders. Throws when a value is missing. */
export function fillTemplate(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in vars)) throw new Error(`No value for placeholder ${name}`)
    return vars[name]
  })
}

/** QIDs as the body of a SPARQL VALUES clause. */
export function valuesList(ids) {
  return ids.map((id) => `wd:${id}`).join(' ')
}

/** POST a query to the Wikidata Query Service and return its JSON. */
export async function runQuery(query, { userAgent, fetchImpl = fetch }) {
  const response = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'application/sparql-results+json',
      'User-Agent': userAgent,
    },
    body: new URLSearchParams({ query }),
  })
  if (!response.ok) throw new Error(`Wikidata query failed: HTTP ${response.status}`)
  return JSON.parse(withoutControlCharacters(await response.text()))
}

// Wikidata labels sometimes hold raw control characters, which JSON forbids.
// Tab, line feed and carriage return are kept: they are valid JSON whitespace.
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g
const withoutControlCharacters = (text) => text.replace(CONTROL_CHARACTERS, ' ')

const qid = (binding) => binding?.value.split('/').pop()

// Wikidata "unknown value" comes back as a .well-known/genid URI or a blank
// node, not an item: keep only real item IDs.
const ITEM = /\/entity\/(Q\d+)$/
const itemId = (binding) => ITEM.exec(binding?.value ?? '')?.[1]

function addUnique(list, value) {
  if (value && !list.includes(value)) list.push(value)
}

function newPerson(row, country) {
  return {
    id: qid(row.person),
    name: row.personLabel?.value ?? qid(row.person),
    countries: [country],
    birth: row.dob?.value ?? null,
    death: row.dod?.value ?? null,
    occupations: [],
    causes: [],
    manners: [],
    netWorth: row.netWorth ? Number(row.netWorth.value) : null,
    via: [],
  }
}

/**
 * One record per person from elite query rows (one row per value combination).
 * Missing values stay null or empty so they can be counted as missing.
 */
export function groupPersons(json, country) {
  const byId = new Map()
  for (const row of json.results.bindings) {
    const id = qid(row.person)
    if (!byId.has(id)) byId.set(id, newPerson(row, country))
    const person = byId.get(id)
    addUnique(person.occupations, qid(row.occ))
    addUnique(person.causes, itemId(row.cause))
    addUnique(person.manners, itemId(row.manner))
  }
  return [...byId.values()]
}

/** Join person lists from several queries into one record per person. */
export function mergePersons(lists) {
  const byId = new Map()
  for (const person of lists.flat()) {
    const known = byId.get(person.id)
    if (!known) {
      byId.set(person.id, structuredClone(person))
      continue
    }
    for (const key of ['countries', 'occupations', 'causes', 'manners', 'via']) {
      known[key] ??= []
      ;(person[key] ?? []).forEach((value) => addUnique(known[key], value))
    }
    known.netWorth ??= person.netWorth
  }
  return [...byId.values()]
}

/**
 * People of a former state (`state`), each assigned to today's country of
 * their place of death when it is one of `countryIds`: the death is the
 * event under study. Also counts the people left out: died outside those
 * countries, or with no place of death recorded.
 */
export function groupByDeathPlace(json, state, countryIds) {
  const byId = new Map()
  const places = new Map()
  for (const row of json.results.bindings) {
    const id = qid(row.person)
    if (!byId.has(id)) {
      byId.set(id, { ...newPerson(row, null), countries: [], via: [state] })
      places.set(id, [])
    }
    const person = byId.get(id)
    addUnique(person.occupations, qid(row.occ))
    addUnique(person.causes, itemId(row.cause))
    addUnique(person.manners, itemId(row.manner))
    const country = itemId(row.deathCountry)
    addUnique(places.get(id), country)
    if (countryIds.includes(country)) addUnique(person.countries, country)
  }
  const unassigned = { abroad: 0, noDeathPlace: 0 }
  const persons = []
  for (const [id, person] of byId) {
    if (person.countries.length) persons.push(person)
    else if (places.get(id).length) unassigned.abroad++
    else unassigned.noDeathPlace++
  }
  return { persons, unassigned }
}

/** Two halves of a year range [from, until). */
export function splitYears(from, until) {
  const mid = Math.floor((from + until) / 2)
  return [[from, mid], [mid, until]]
}

const splitList = (binding) => (binding?.value ? binding.value.split('|') : [])

/** Cause QID to label, ICD-10 codes and parent-class labels, from the cause query. */
export function parseCauses(json) {
  const causes = {}
  for (const row of json.results.bindings) {
    causes[qid(row.cause)] = {
      label: row.causeLabel?.value ?? qid(row.cause),
      icd: splitList(row.icd),
      parents: splitList(row.parents),
    }
  }
  return causes
}

/** Distinct cause and manner QIDs of `persons` that `cache` does not hold yet. */
export function causeIdsToFetch(persons, cache) {
  const ids = new Set(persons.flatMap((p) => [...p.causes, ...p.manners]))
  return [...ids].filter((id) => !(id in cache))
}
