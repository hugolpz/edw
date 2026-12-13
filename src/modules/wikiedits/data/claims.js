// Pure helpers to read and write item-valued statements on Wikidata,
// adapted from lingua-deck's wikiedits (which writes coordinates).

/** Properties the Investigator can add, with their labels. The server's edit allow-list (server/relay.mjs) reads this list. */
export const EDITABLE = {
  P509: 'cause of death',
  P1196: 'manner of death',
  P21: 'sex or gender',
  P172: 'ethnic group',
  P569: 'date of birth',
}
/** Properties whose value is a date, not an item. */
const DATE_PROPERTIES = new Set(['P569'])
export const isDateProperty = (property) => DATE_PROPERTIES.has(property)
const GREGORIAN = 'http://www.wikidata.org/entity/Q1985727'

const ITEM = /^Q(\d+)$/

const valued = (claims = []) => claims.filter((c) => c.mainsnak?.snaktype === 'value' && c.mainsnak.datavalue)

/** Does the item already carry a usable (not deprecated) statement for `prop`? */
export function hasValue(entity, prop) {
  return valued(entity?.claims?.[prop]).some((c) => c.rank !== 'deprecated')
}

const RANK_ORDER = { preferred: 0, normal: 1, deprecated: 2 }

/** Item values of `prop`, best rank first: [{ qid, rank }], with { qid: null, unknown: true } for "unknown value". */
export function itemValues(entity, prop) {
  return (entity?.claims?.[prop] ?? [])
    .filter((c) => c.mainsnak?.snaktype === 'somevalue' || c.mainsnak?.datavalue?.value?.id)
    .map((c) => (c.mainsnak.snaktype === 'somevalue' ? { qid: null, rank: c.rank, unknown: true } : { qid: c.mainsnak.datavalue.value.id, rank: c.rank }))
    .sort((a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank])
}

/** Date values of `prop`, best rank first, labelled at their precision (year, month or day). */
export function timeValues(entity, prop) {
  return (entity?.claims?.[prop] ?? [])
    .filter((c) => c.mainsnak?.snaktype === 'somevalue' || c.mainsnak?.datavalue?.value?.time)
    .map((c) => {
      if (c.mainsnak.snaktype === 'somevalue') return { qid: null, rank: c.rank, unknown: true }
      const { time, precision } = c.mainsnak.datavalue.value
      const [y, m, d] = time.replace(/^\+/, '').slice(0, 10).split('-')
      return { qid: null, rank: c.rank, label: precision >= 11 ? `${y}-${m}-${d}` : precision === 10 ? `${y}-${m}` : y.replace(/^0+(?=\d)/, '') }
    })
    .sort((a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank])
}

/** "1950", "1950-03" or "1950-03-04" as a Wikidata time with its precision; null if not a real past date. */
export function parseDate(text) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec((text ?? '').trim())
  if (!m) return null
  const [, y, mo, d] = m
  const year = Number(y)
  if (year > new Date().getFullYear()) return null
  if (mo && (Number(mo) < 1 || Number(mo) > 12)) return null
  if (d) {
    const date = new Date(Date.UTC(year, Number(mo) - 1, Number(d)))
    if (date.getUTCDate() !== Number(d) || date > new Date()) return null
  }
  const label = [y, mo, d].filter(Boolean).join('-')
  return { time: `+${y}-${mo ?? '00'}-${d ?? '00'}T00:00:00Z`, precision: d ? 11 : mo ? 10 : 9, label }
}

/**
 * Qualifiers the tool may add, per statement property: on a date of birth
 * estimated from an age at death, earliest date (P1319), latest date (P1326)
 * and sourcing circumstances (P1480) = circa. The server reads this list too.
 */
export const QUALIFIERS = { P569: ['P1319', 'P1326', 'P1480'] }
export const CIRCA = 'Q5727902'

const DAY = 86_400_000
const pad = (n, w = 2) => String(n).padStart(w, '0')
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate() // m: 1-12
const dayTime = (date) => {
  const label = `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
  return { time: `+${label}T00:00:00Z`, precision: 11, label }
}
/** The same day `years` earlier; 29 February becomes 28 February in a common year. */
function yearsBefore([y, m, d], years) {
  const year = y - years
  return new Date(Date.UTC(year, m - 1, Math.min(d, daysIn(year, m))))
}

/** Best-ranked date of death (P570) of an item, as { time, precision }; null if none. */
export function deathTime(entity) {
  const claims = valued(entity?.claims?.P570).filter((c) => c.rank !== 'deprecated').sort((a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank])
  const value = claims[0]?.mainsnak.datavalue.value
  return value?.time ? { time: value.time, precision: value.precision } : null
}

/**
 * Date of birth estimated from the date of death and the age at death.
 * Born between `earliest` and `latest` (day precision; a death known to the
 * month or year widens the range); `value` is the year holding most of
 * that range, at year precision. Null without a death date at year
 * precision or better, or for an age that is not a whole number 0–130.
 */
export function birthFromAge(death, age) {
  if (!death?.time || death.precision < 9 || !Number.isInteger(age) || age < 0 || age > 130) return null
  const [y, m, d] = death.time.replace(/^\+/, '').slice(0, 10).split('-').map(Number)
  const first = death.precision >= 11 ? [y, m, d] : death.precision === 10 ? [y, m, 1] : [y, 1, 1]
  const last = death.precision >= 11 ? [y, m, d] : death.precision === 10 ? [y, m, daysIn(y, m)] : [y, 12, 31]
  const latest = yearsBefore(last, age) // turned `age` on or before the death
  const earliest = new Date(yearsBefore(first, age + 1).getTime() + DAY) // not yet `age + 1`
  // Year with the most days of the range; the earlier one on a tie.
  let best = null
  for (let year = earliest.getUTCFullYear(); year <= latest.getUTCFullYear(); year++) {
    const from = Math.max(earliest.getTime(), Date.UTC(year, 0, 1))
    const to = Math.min(latest.getTime(), Date.UTC(year, 11, 31))
    const days = (to - from) / DAY + 1
    if (!best || days > best.days) best = { year, days }
  }
  const label = pad(best.year, 4)
  return { value: { time: `+${label}-00-00T00:00:00Z`, precision: 9, label }, earliest: dayTime(earliest), latest: dayTime(latest) }
}

/** One sentence saying what a save will write, shown before the user confirms. */
export function editPreview({ name, qid, property, value, referenceUrl, today = new Date().toISOString().slice(0, 10) }) {
  const ref = referenceUrl?.trim() ? `reference ${referenceUrl.trim()}, retrieved ${today}` : 'without reference'
  const estimate = value.estimate ? ` (circa; earliest date ${value.estimate.earliest.label}, latest date ${value.estimate.latest.label})` : ''
  return `${name} (${qid}): ${EDITABLE[property]} = ${value.label}${value.qid ? ` (${value.qid})` : ''}${estimate}, ${ref}.`
}

export const editSummary = (property) => `Add ${EDITABLE[property]} (Elite Mortality Watch investigator)`

/** Parameters of `action=wbcreateclaim` adding `property` = item `value` to item `qid`. */
export function buildItemClaim({ qid, property, value, baserevid, summary, token }) {
  if (!ITEM.test(qid ?? '')) throw new RangeError(`Not an item id: ${qid}`)
  if (!EDITABLE[property]) throw new RangeError(`This property cannot be edited here: ${property}`)
  if (isDateProperty(property)) throw new RangeError(`${property} takes a date, not an item`)
  const numeric = ITEM.exec(value ?? '')
  if (!numeric) throw new RangeError(`The value must be a Wikidata item, got: ${value}`)
  return {
    action: 'wbcreateclaim',
    entity: qid,
    property,
    snaktype: 'value',
    value: JSON.stringify({ 'entity-type': 'item', 'numeric-id': Number(numeric[1]) }),
    ...(baserevid ? { baserevid: String(baserevid) } : {}),
    ...(summary ? { summary } : {}),
    token,
  }
}

/**
 * Parameters of `action=wbsetreference`: reference URL (P854) and retrieval
 * date (P813, day precision). `property` lets our server check the statement.
 */
export function buildReference({ statement, property, url, retrieved, token }) {
  if (!/^https?:\/\/\S+$/i.test(url ?? '')) throw new RangeError(`Not a web URL: ${url}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrieved ?? '')) throw new RangeError(`Not a date: ${retrieved}`)
  const snaks = {
    P854: [{ snaktype: 'value', property: 'P854', datavalue: { type: 'string', value: url } }],
    P813: [
      {
        snaktype: 'value',
        property: 'P813',
        datavalue: {
          type: 'time',
          value: { time: `+${retrieved}T00:00:00Z`, timezone: 0, before: 0, after: 0, precision: 11, calendarmodel: 'http://www.wikidata.org/entity/Q1985727' },
        },
      },
    ],
  }
  return {
    action: 'wbsetreference',
    statement,
    property,
    snaks: JSON.stringify(snaks),
    'snaks-order': JSON.stringify(['P854', 'P813']),
    summary: 'Add reference (Elite Mortality Watch investigator)',
    token,
  }
}

/**
 * Parameters of `action=wbsetqualifier` adding a qualifier to statement
 * `claim`: a date ({ time, precision }) or an item id.
 */
export function buildQualifier({ claim, property, value, token }) {
  if (!/^Q\d+\$[\w-]+$/i.test(claim ?? '')) throw new RangeError(`Not a statement id: ${claim}`)
  if (!Object.values(QUALIFIERS).flat().includes(property)) throw new RangeError(`This qualifier cannot be added here: ${property}`)
  const item = ITEM.exec(typeof value === 'string' ? value : '')
  if (!item && !value?.time) throw new RangeError('The qualifier value must be a date or an item')
  return {
    action: 'wbsetqualifier',
    claim,
    property,
    snaktype: 'value',
    value: JSON.stringify(item ? { 'entity-type': 'item', 'numeric-id': Number(item[1]) } : { time: value.time, timezone: 0, before: 0, after: 0, precision: value.precision, calendarmodel: GREGORIAN }),
    summary: 'Add qualifier (Elite Mortality Watch investigator)',
    token,
  }
}

/** Parameters of `action=wbcreateclaim` adding the date `value` (from parseDate) to item `qid`. */
export function buildTimeClaim({ qid, property, value, baserevid, summary, token }) {
  if (!ITEM.test(qid ?? '')) throw new RangeError(`Not an item id: ${qid}`)
  if (!isDateProperty(property)) throw new RangeError(`${property} does not take a date`)
  if (!value?.time) throw new RangeError('The value must be a date')
  return {
    action: 'wbcreateclaim',
    entity: qid,
    property,
    snaktype: 'value',
    value: JSON.stringify({ time: value.time, timezone: 0, before: 0, after: 0, precision: value.precision, calendarmodel: GREGORIAN }),
    ...(baserevid ? { baserevid: String(baserevid) } : {}),
    ...(summary ? { summary } : {}),
    token,
  }
}
