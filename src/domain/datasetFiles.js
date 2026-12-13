// The dataset on disk: a small index (countries, causes, former-state counts)
// and one file of people per country, so the app loads only the countries
// it shows. Used by the download pipeline (split) and by the app (merge).

/** Path of a country's file, relative to data/. */
export const countryFile = (qid) => `countries/${qid}.json`

/** People per country in scope: a person with two citizenships in scope is in both files. */
export function splitByCountry(persons, countryIds) {
  const files = Object.fromEntries(countryIds.map((qid) => [qid, []]))
  for (const person of persons) for (const qid of person.countries) files[qid]?.push(person)
  return files
}

/** data/index.json: what can be loaded, and the tables every country needs. */
export function datasetIndex({ fetchedAt, countries, perCountry, causes, predecessors }) {
  return {
    format: 2,
    fetchedAt,
    countries: countries.map((c) => ({ ...c, people: perCountry[c.qid]?.length ?? 0, file: countryFile(c.qid) })),
    causes,
    predecessors,
  }
}

/**
 * People of the loaded country files, once each. Citizenships of countries
 * that are not loaded are dropped, so the "other elites" baseline only uses
 * loaded countries.
 */
export function mergeCountryFiles(files, loadedIds) {
  const loaded = new Set(loadedIds)
  const byId = new Map()
  for (const person of files.flat()) {
    if (byId.has(person.id)) continue
    byId.set(person.id, { ...person, countries: person.countries.filter((c) => loaded.has(c)) })
  }
  return [...byId.values()]
}
