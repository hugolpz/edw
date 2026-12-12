import { inYears, deathYear } from '../../../domain/compare.js'

/** Kinds of missing information the Investigator can focus on, with the Wikidata property to add. */
export const MISSING = {
  cause: { label: 'cause of death', properties: ['P509'] },
  manner: { label: 'manner of death', properties: ['P1196'] },
  both: { label: 'cause and manner of death', properties: ['P509', 'P1196'] },
}

export function isMissing(record, missing) {
  const noCause = !record.causes.length
  const noManner = !record.manners.length
  return missing === 'cause' ? noCause : missing === 'manner' ? noManner : noCause && noManner
}

/** People with that gap, filtered, most recent deaths first (more sources online). */
export function findGaps(records, { country = 'all', missing = 'cause', activity = 'all', from, to, edited = new Set() }) {
  return records
    .filter(
      (r) =>
        !edited.has(r.id) &&
        (country === 'all' || r.countries.includes(country)) &&
        (activity === 'all' || r.activity === activity) &&
        inYears(r, from, to) &&
        isMissing(r, missing),
    )
    .sort((a, b) => deathYear(b) - deathYear(a))
}

/** Per country: people, people with the gap, and the share. */
export function gapSummary(records, countries, missing) {
  return countries.map((country) => {
    const mine = records.filter((r) => r.countries.includes(country))
    const gaps = mine.filter((r) => isMissing(r, missing)).length
    return { country, total: mine.length, missing: gaps, share: mine.length ? gaps / mine.length : 0 }
  })
}
