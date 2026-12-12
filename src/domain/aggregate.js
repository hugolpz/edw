import { ageAtDeath } from './age.js'
import { activityGroup, causeType, deathType } from './classify.js'

/** Cause QID to death type, from the cached cause details. */
export function typesFromCauses(causes) {
  return Object.fromEntries(
    Object.entries(causes).map(([id, cause]) => [id, causeType({ id, ...cause }).type]),
  )
}

/** A person enriched with the fields the dashboard filters and counts on. */
export function toRecord(person, causes, cutoff, types = typesFromCauses(causes)) {
  const age = ageAtDeath(person.birth, person.death)
  return {
    ...person,
    activity: activityGroup(person.occupations),
    deathType: deathType(person, types),
    age,
    early: age === null ? null : age < cutoff,
    causeLabels: [...person.causes, ...person.manners].map((id) => causes[id]?.label ?? id),
  }
}

const matches = (selected, value) => selected === 'all' || selected === value

// A threshold of 0 or less means no net-worth condition.
const richEnough = (record, minNetWorth) =>
  !(minNetWorth > 0) || (record.netWorth !== null && record.netWorth >= minNetWorth)

export function filterRecords(records, { nation, activity, deathType, minNetWorth = 0 }) {
  return records.filter(
    (r) =>
      (nation === 'all' || r.countries.includes(nation)) &&
      matches(activity, r.activity) &&
      matches(deathType, r.deathType) &&
      richEnough(r, minNetWorth),
  )
}

/** Counts and early-death rate. The rate only uses people with a known age. */
export function summarize(records) {
  const withAge = records.filter((r) => r.early !== null)
  const early = withAge.filter((r) => r.early).length
  return {
    total: records.length,
    withAge: withAge.length,
    early,
    rate: withAge.length ? early / withAge.length : null,
    unknownDeathType: records.filter((r) => r.deathType === 'unknown').length,
  }
}

const valuesOf = (record, field) => [record[field]].flat()

/** One summary per value of a field (a field may hold an array, like countries). */
export function summarizeBy(records, field, values) {
  return values.map((value) => ({
    value,
    ...summarize(records.filter((r) => valuesOf(r, field).includes(value))),
  }))
}

/** Death types counted together to sort the death mix: deliberate killings of oneself or by others. */
export const VIOLENT_TYPES = ['suicide', 'homicide', 'war & execution']

/** Share of suicide, homicide and war & execution among deaths with a recorded cause; null when none is recorded. */
export function violentShare({ total, counts }) {
  const known = total - (counts.unknown ?? 0)
  return known ? VIOLENT_TYPES.reduce((sum, t) => sum + (counts[t] ?? 0), 0) / known : null
}

/** Death-mix rows sorted by violentShare, highest first; rows without a recorded cause last. */
export function sortByViolentShare(rows) {
  return [...rows].sort((a, b) => (violentShare(b) ?? -1) - (violentShare(a) ?? -1))
}
