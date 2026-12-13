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

/** Lower case, without accents: "José" -> "jose". */
const fold = (text) => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Does the person match a free-text search? Every word of `query` must
 * appear in one of their values: name, QID, countries, dates of death and
 * birth, age, activity, causes and manners, and the gender and ethnic group
 * read from Wikidata (`facts`). Case and accents are ignored. A word made
 * of digits only must be a whole year, age or day ("2022", "68", "7").
 */
export function matchesSearch(record, query, { countryName = () => '', facts = null } = {}) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const labels = (list) => (list ?? []).map((v) => v.label)
  const values = [
    record.name,
    record.id,
    ...record.countries.flatMap((c) => [c, countryName(c)]),
    record.death?.slice(0, 10),
    record.birth?.slice(0, 10),
    record.age,
    record.activity,
    ...(record.causeLabels ?? []),
    ...labels(facts?.gender),
    ...labels(facts?.ethnic),
    ...labels(facts?.causes),
    ...labels(facts?.manners),
  ]
  const text = fold(values.filter((v) => v !== null && v !== undefined && v !== '').join('\n'))
  // A number alone is a year, an age or a day: it must be a whole token, not part of a QID or a longer number.
  const tokens = new Set(text.split(/[^\p{L}\p{N}]+/u))
  return words.every((w) => (/^\d+$/.test(w) ? tokens.has(w) || tokens.has(w.padStart(2, '0')) : text.includes(w)))
}
