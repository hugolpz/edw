import { parseDate } from './age.js'
import { poissonUpperP, poissonCI, benjaminiHochberg, cusum } from './stats.js'

/** Below this expected count a ratio is too unstable to show. */
export const MIN_EXPECTED = 5

const BANDS = [
  [45, '<45'],
  [55, '45-54'],
  [65, '55-64'],
  [75, '65-74'],
  [85, '75-84'],
]

export function ageBand(age) {
  if (age === null || age === undefined) return 'age unknown'
  return BANDS.find(([limit]) => age < limit)?.[1] ?? '85+'
}

export function deathYear(record) {
  return parseDate(record.death)?.year ?? null
}

export function inYears(record, from, to) {
  const year = deathYear(record)
  return year !== null && year >= from && year <= to
}

/** Bounds of the age filter: a range from AGE_MIN to AGE_MAX means "all ages". */
export const AGE_MIN = 0
export const AGE_MAX = 120

/** An age range typed by a user, kept within AGE_MIN–AGE_MAX, lowest first; an empty box means its bound. */
export function clampAges(min, max) {
  const clamp = (a, fallback) => (Number.isFinite(a) ? Math.max(AGE_MIN, Math.min(AGE_MAX, a)) : fallback)
  return [clamp(min, AGE_MIN), clamp(max, AGE_MAX)].sort((a, b) => a - b)
}

/**
 * Is the age at death within [min, max]? People whose age is unknown (no
 * birth or death date precise enough) are always kept.
 */
export function inAges(record, min, max) {
  if (record.age === null || record.age === undefined) return true
  return record.age >= min && record.age <= max
}

function countBy(records, key) {
  const counts = new Map()
  for (const r of records) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1)
  return counts
}

/**
 * Indirectly standardized proportional mortality: deaths of `type` in
 * `target` against the number expected if each age band had the reference
 * mix of death types. With knownOnly, deaths of unknown type are left out
 * of both groups (upper bound); without it they stay in (lower bound).
 */
export function compare(target, reference, type, { knownOnly = false } = {}) {
  const keep = (r) => !knownOnly || r.deathType !== 'unknown'
  const t = target.filter(keep)
  const ref = reference.filter(keep)
  const band = (r) => ageBand(r.age)
  const refTotal = countBy(ref, band)
  const refType = countBy(ref.filter((r) => r.deathType === type), band)

  let expected = 0
  for (const [stratum, n] of countBy(t, band)) {
    const total = refTotal.get(stratum)
    if (total) expected += (n * (refType.get(stratum) ?? 0)) / total
  }
  const observed = t.filter((r) => r.deathType === type).length
  const enough = expected >= MIN_EXPECTED
  const [low, high] = poissonCI(observed)
  return {
    observed,
    expected,
    deaths: t.length,
    enough,
    ratio: enough ? observed / expected : null,
    ci: enough ? [low / expected, high / expected] : null,
    p: enough ? poissonUpperP(observed, expected) : null,
  }
}

const ofCountry = (country) => (r) => r.countries.includes(country)
const notOfCountry = (country) => (r) => !r.countries.includes(country)

/**
 * Every country × type compared with the elites of all other countries,
 * with Benjamini–Hochberg adjusted p-values (q) over the testable cells.
 */
export function compareMatrix(records, countries, types, options) {
  const cells = countries.flatMap((country) => {
    const target = records.filter(ofCountry(country))
    const reference = records.filter(notOfCountry(country))
    return types.map((type) => ({ country, type, ...compare(target, reference, type, options) }))
  })
  const tested = cells.filter((c) => c.enough)
  benjaminiHochberg(tested.map((c) => c.p)).forEach((q, i) => (tested[i].q = q))
  cells.forEach((c) => (c.q ??= null))
  return cells
}

/**
 * Consecutive bins of `bin` years: observed vs expected deaths of `type`
 * for one country against all other countries in the same bin.
 * A bin is flagged when observed passes the upper 95% Poisson bound of
 * expected. CUSUM over the bins gives the onset year of a sustained excess.
 */
export function timeSeries(records, country, type, { from, to, bin = 5, knownOnly = false }) {
  const points = []
  for (let start = from; start <= to; start += bin) {
    const end = Math.min(start + bin - 1, to)
    const inBin = records.filter((r) => inYears(r, start, end))
    const result = compare(inBin.filter(ofCountry(country)), inBin.filter(notOfCountry(country)), type, { knownOnly })
    const [, upper] = poissonCI(Math.round(result.expected))
    points.push({
      start,
      end,
      ...result,
      upper: result.expected > 0 ? upper : 0,
      flagged: result.expected > 0 && poissonUpperP(result.observed, result.expected) < 0.025,
    })
  }
  const run = cusum(points)
  return {
    points: points.map((p, i) => ({ ...p, cusum: run.values[i] })),
    alarm: run.alarm === null ? null : points[run.alarm].start,
    onset: run.onset === null ? null : points[run.onset].start,
  }
}
