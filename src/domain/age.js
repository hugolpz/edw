const DATE = /^(-?\d+)-(\d{2})-(\d{2})/

/**
 * Year, month and day from an ISO date or Wikidata dateTime
 * (YYYY-MM-DD or YYYY-MM-DDThh:mm:ssZ, with an optional leading minus).
 * Returns null when the value is missing or unreadable.
 */
export function parseDate(value) {
  const match = DATE.exec(value ?? '')
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  return { year, month, day }
}

/**
 * Age in whole years at death. Returns null when a date is missing.
 */
export function ageAtDeath(birth, death) {
  const b = parseDate(birth)
  const d = parseDate(death)
  if (!b || !d) return null
  const birthdayPassed = d.month > b.month || (d.month === b.month && d.day >= b.day)
  return d.year - b.year - (birthdayPassed ? 0 : 1)
}

/**
 * True when age at death is below the cut-off. Null when age is unknown.
 */
export function isEarlyDeath(birth, death, cutoff = 65) {
  const age = ageAtDeath(birth, death)
  if (age === null) return null
  return age < cutoff
}
