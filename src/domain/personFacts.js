// Facts about people read live from Wikidata when a list of people is shown:
// gender P21 and ethnic group P172 (not in the dataset), and the current
// cause P509 and manner P1196 of death, to spot cases updated on Wikidata
// since the snapshot was downloaded.

const ITEM = /^Q\d+$/
const qidOf = (uri) => uri?.split('/').pop()

/**
 * Fields checked on each person, in display order, with the property to add.
 * `optional`: usually left empty on Wikidata, so its absence is not flagged;
 * its presence is.
 */
export const FIELDS = [
  { key: 'cause', short: 'C', label: 'cause of death', property: 'P509' },
  { key: 'manner', short: 'M', label: 'manner of death', property: 'P1196' },
  { key: 'gender', short: 'G', label: 'sex or gender', property: 'P21' },
  { key: 'ethnic', short: 'E', label: 'ethnic group', property: 'P172', optional: true },
  { key: 'birth', short: 'B', label: 'date of birth', property: 'P569' },
]

/**
 * SPARQL for gender, ethnic group, cause and manner of death (with English
 * labels) of these people, and their Wikipedia articles. The articles come in
 * a separate UNION branch so they do not multiply the other rows.
 */
export function factsQuery(qids) {
  for (const q of qids) if (!ITEM.test(q)) throw new RangeError(`Not an item id: ${q}`)
  const values = `VALUES ?person { ${qids.map((q) => `wd:${q}`).join(' ')} }`
  return `SELECT ?person ?gender ?genderLabel ?ethnic ?ethnicLabel ?cause ?causeLabel ?manner ?mannerLabel ?article ?wiki WHERE {
  {
    ${values}
    OPTIONAL { ?person wdt:P21 ?gender . }
    OPTIONAL { ?person wdt:P172 ?ethnic . }
    OPTIONAL { ?person wdt:P509 ?cause . }
    OPTIONAL { ?person wdt:P1196 ?manner . }
  } UNION {
    ${values}
    ?article schema:about ?person ; schema:isPartOf ?wiki .
    ?wiki wikibase:wikiGroup "wikipedia" .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
}`
}

/** Language code of a Wikipedia from its address: https://zh-min-nan.wikipedia.org/ -> zh-min-nan. */
const wikiLang = (uri) => uri?.match(/^https?:\/\/([^.]+)\.wikipedia\.org/)?.[1]

/**
 * { QID: { gender, ethnic, causes, manners: [{qid,label}], wikis: {lang: article URL} } }
 * for every person asked, values once each.
 */
export function parseFacts(json, qids) {
  const facts = Object.fromEntries(qids.map((q) => [q, { gender: [], ethnic: [], causes: [], manners: [], wikis: {} }]))
  const add = (list, qid, label) => qid && !list.some((v) => v.qid === qid) && list.push({ qid, label: label ?? qid })
  for (const row of json.results?.bindings ?? []) {
    const f = facts[qidOf(row.person?.value)]
    if (!f) continue
    add(f.gender, qidOf(row.gender?.value), row.genderLabel?.value)
    add(f.ethnic, qidOf(row.ethnic?.value), row.ethnicLabel?.value)
    add(f.causes, qidOf(row.cause?.value), row.causeLabel?.value)
    add(f.manners, qidOf(row.manner?.value), row.mannerLabel?.value)
    const lang = wikiLang(row.wiki?.value)
    if (lang && row.article?.value) f.wikis[lang] = row.article.value
  }
  return facts
}

/**
 * Which fields the person's Wikidata item lacks: true missing, false present,
 * null not checked yet (gender and ethnic group before their facts arrive).
 */
export function missingFields(record, facts) {
  // Cause and manner as Wikidata has them now, once read; the snapshot until then.
  return {
    cause: !(facts?.causes ?? record.causes).length,
    manner: !(facts?.manners ?? record.manners).length,
    birth: !record.birth,
    gender: facts ? !facts.gender.length : null,
    ethnic: facts ? !facts.ethnic.length : null,
  }
}

/** How a case changed on Wikidata since the snapshot, in investigators' words. */
export const CASE_UPDATES = {
  resolved: { label: 'Case resolved on Wikidata', hint: 'no cause nor manner of death in the snapshot; Wikidata has one now' },
  amended: { label: 'New evidence on Wikidata', hint: 'cause or manner of death added or replaced since the snapshot' },
  withdrawn: { label: 'Evidence withdrawn on Wikidata', hint: 'cause or manner of death removed since the snapshot' },
}

function diff(before, now) {
  const added = now.filter((q) => !before.includes(q))
  const removed = before.filter((q) => !now.includes(q))
  return added.length || removed.length ? { added, removed } : null
}

/**
 * Cause and manner of death on Wikidata now, compared with the snapshot.
 * Null when they match, or before the person's facts are read.
 */
export function caseUpdate(record, facts) {
  if (!facts?.causes) return null
  const cause = diff(record.causes, facts.causes.map((v) => v.qid))
  const manner = diff(record.manners, facts.manners.map((v) => v.qid))
  if (!cause && !manner) return null
  const had = record.causes.length + record.manners.length > 0
  const has = facts.causes.length + facts.manners.length > 0
  return { status: !had ? 'resolved' : !has ? 'withdrawn' : 'amended', cause, manner }
}

/**
 * Deceased citizens of `country` whose item was edited after `since` (the
 * snapshot date) and that carry a cause or manner of death now: the cases
 * that may have moved on Wikidata.
 */
export function changedSinceQuery(country, since) {
  if (!ITEM.test(country)) throw new RangeError(`Not an item id: ${country}`)
  const date = new Date(since)
  if (Number.isNaN(date.getTime()) || !/^\d{4}-\d{2}-\d{2}/.test(since)) throw new RangeError(`Not a date: ${since}`)
  const iso = date.toISOString().replace(/\.\d{3}Z$/, 'Z')
  return `SELECT ?person ?modified WHERE {
  ?person wdt:P27 wd:${country} ;
          wdt:P570 ?dod ;
          schema:dateModified ?modified .
  FILTER(?modified > "${iso}"^^xsd:dateTime)
  FILTER EXISTS { ?person wdt:P509|wdt:P1196 ?death . }
}`
}

/** { QID: modified date } from changedSinceQuery. */
export function parseChanged(json) {
  return Object.fromEntries((json.results?.bindings ?? []).map((row) => [qidOf(row.person?.value), row.modified?.value]))
}
