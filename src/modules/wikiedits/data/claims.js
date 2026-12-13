// Pure helpers to read and write item-valued statements on Wikidata,
// adapted from lingua-deck's wikiedits (which writes coordinates).

/** Properties the Investigator can add, with their labels. Mirrors server/relay.mjs. */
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

/** One sentence saying what a save will write, shown before the user confirms. */
export function editPreview({ name, qid, property, value, referenceUrl, today = new Date().toISOString().slice(0, 10) }) {
  const ref = referenceUrl?.trim() ? `reference ${referenceUrl.trim()}, retrieved ${today}` : 'without reference'
  return `${name} (${qid}): ${EDITABLE[property]} = ${value.label}${value.qid ? ` (${value.qid})` : ''}, ${ref}.`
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
