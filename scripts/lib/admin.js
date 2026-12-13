/** "Q20", "q20" or a Wikidata URL to "Q20". */
export function normalizeQid(input) {
  const match = /(Q\d+)\s*$/i.exec(String(input ?? '').trim())
  if (!match) throw new Error(`Expected a Wikidata QID such as Q20, got "${input}"`)
  return match[1].toUpperCase()
}

/**
 * Country entry from the lookup query: label, country code (ISO 3166-1
 * alpha-2, P297, lower case: the web-domain code used in the address bar)
 * and ISO 3166 numeric code (P299, used by the map).
 */
export function parseCountryLookup(json, qid) {
  const row = json.results.bindings[0]
  if (!row) throw new Error(`${qid} not found on Wikidata`)
  const name = row.label?.value
  const iso = row.iso?.value
  if (!iso || !/^\d{3}$/.test(iso)) {
    throw new Error(`${qid} (${name ?? 'no label'}) has no ISO 3166 numeric code (P299): not a country, or not one the map can show`)
  }
  const code = row.code?.value
  if (!code || !/^[A-Za-z]{2}$/.test(code)) {
    throw new Error(`${qid} (${name ?? 'no label'}) has no two-letter country code (P297), needed in the address bar`)
  }
  return { qid, name, code: code.toLowerCase(), iso }
}

// English label, else the label for all languages (mul).
export const lookupQuery = (qid) => `SELECT ?label ?code ?iso WHERE {
  OPTIONAL { wd:${qid} rdfs:label ?en . FILTER(lang(?en) = "en") }
  OPTIONAL { wd:${qid} rdfs:label ?mul . FILTER(lang(?mul) = "mul") }
  BIND(COALESCE(?en, ?mul) AS ?label)
  OPTIONAL { wd:${qid} wdt:P297 ?code . }
  OPTIONAL { wd:${qid} wdt:P299 ?iso . }
} LIMIT 1`

/** The list with `entry` appended, or null when its QID is already present. */
export function withCountry(list, entry) {
  if (list.some((c) => c.qid === entry.qid)) return null
  return [...list, entry]
}

/** Cache files of the direct-citizenship queries of one country. */
export function countryCacheFiles(files, qid) {
  return files.filter((f) => f.startsWith(`${qid}-`))
}
