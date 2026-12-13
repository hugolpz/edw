import { inYears, inAges, deathYear, AGE_MIN, AGE_MAX } from '../../../domain/compare.js'

/** Kinds of missing information the Investigator can focus on, with the Wikidata property to add. */
export const MISSING = {
  cause: { label: 'cause of death', properties: ['P509'] },
  manner: { label: 'manner of death', properties: ['P1196'] },
  both: { label: 'cause and manner of death', properties: ['P509', 'P1196'] },
  // Not in the dataset: read from Wikidata for the people in view (see stores/facts.js).
  gender: { label: 'sex or gender', properties: ['P21'], fromWikidata: true },
  ethnic: { label: 'ethnic group', properties: ['P172'], fromWikidata: true },
  birth: { label: 'date of birth', properties: ['P569'] },
}

/**
 * Does the person lack that information? For gender and ethnic group the
 * answer needs the person's facts from Wikidata: null until they are read.
 */
export function isMissing(record, missing, facts) {
  if (MISSING[missing]?.fromWikidata) return facts ? !facts[missing].length : null
  if (missing === 'birth') return !record.birth
  const noCause = !record.causes.length
  const noManner = !record.manners.length
  return missing === 'cause' ? noCause : missing === 'manner' ? noManner : noCause && noManner
}

/**
 * People with that gap, filtered, most recent deaths first (more sources online).
 * The age range keeps people whose age is unknown.
 */
export function findGaps(records, { missing = 'cause', facts = {}, ...scope }) {
  return inScope(records, scope).filter((r) => isMissing(r, missing, facts[r.id]) === true)
}

/** People matching the filters, whatever they lack, most recent deaths first: the ones to check. */
export function inScope(records, { country = 'all', activity = 'all', from, to, ageMin = AGE_MIN, ageMax = AGE_MAX, edited = new Set() }) {
  return records
    .filter(
      (r) =>
        !edited.has(r.id) &&
        (country === 'all' || r.countries.includes(country)) &&
        (activity === 'all' || r.activity === activity) &&
        inAges(r, ageMin, ageMax) &&
        inYears(r, from, to),
    )
    .sort((a, b) => deathYear(b) - deathYear(a))
}

/** Per country: people (checked ones, for information read from Wikidata), people with the gap, and the share. */
export function gapSummary(records, countries, missing, facts = {}) {
  return countries.map((country) => {
    const mine = records.filter((r) => r.countries.includes(country) && isMissing(r, missing, facts[r.id]) !== null)
    const gaps = mine.filter((r) => isMissing(r, missing, facts[r.id])).length
    return { country, total: mine.length, missing: gaps, share: mine.length ? gaps / mine.length : 0 }
  })
}
