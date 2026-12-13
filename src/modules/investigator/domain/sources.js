// Where to look for a missing cause of death: the person's Wikipedia
// biographies (English and the languages of their countries) and web searches.

/** Wikipedia language code per country in scope. A country not listed gets English only. */
export const COUNTRY_WIKIS = {
  Q212: 'uk', Q218: 'ro', Q219: 'bg', Q36: 'pl', Q159: 'ru', Q43: 'tr', Q184: 'be', Q403: 'sr', Q214: 'sk',
  Q28: 'hu', Q20: 'no', Q34: 'sv', Q33: 'fi', Q191: 'et', Q211: 'lv', Q37: 'lt',
  // Latin America: Spanish, except Haiti (French)
  Q414: 'es', Q750: 'es', Q298: 'es', Q739: 'es', Q800: 'es', Q241: 'es', Q786: 'es', Q736: 'es', Q792: 'es',
  Q774: 'es', Q790: 'fr', Q783: 'es', Q811: 'es', Q804: 'es', Q733: 'es', Q419: 'es', Q77: 'es', Q717: 'es',
}

export function wikiLanguages(countries) {
  return [...new Set(['en', ...countries.map((c) => COUNTRY_WIKIS[c]).filter(Boolean)])]
}

const pageUrl = (lang, title) => `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`

/** The person's biographies among `sitelinks` (from Wikidata), as [{ lang, title, url }]. */
export function sourcePages(sitelinks = {}, countries = []) {
  return wikiLanguages(countries)
    .filter((lang) => sitelinks[`${lang}wiki`])
    .map((lang) => {
      const title = sitelinks[`${lang}wiki`].title
      return { lang, title, url: pageUrl(lang, title) }
    })
}

/** Web searches to open in a new tab (their results are not read by the tool). */
export function searchLinks(name, year) {
  const q = (extra) => new URLSearchParams({ q: `"${name}" ${extra}`.trim() }).toString()
  return [
    { label: 'Google', url: `https://www.google.com/search?${q(`${year ?? ''} death`)}` },
    { label: 'Google News', url: `https://news.google.com/search?${q(`${year ?? ''}`)}` },
  ]
}

/** Lead section of a plain-text extract: the text before the first "== heading ==". */
export function introOf(text = '') {
  return text.split(/\n+==[^=]/)[0].trim()
}

export const cleanCategory = (title) => title.replace(/^[^:]+:/, '')

const DEATH_WORDS = /death|deaths|died|suicide|murder|assassinat|killed|executed|accident|crash|cancer|disease|poison|drown|homicide|shot|victims/i
// "2026 deaths" or "20th-century deaths" only date the death.
const DATE_ONLY = /^(\d{3,4}s?|\d{1,2}(st|nd|rd|th)-century) deaths$/i
export const isDeathCategory = (name) => DEATH_WORDS.test(name) && !DATE_ONLY.test(name)

// Links that are never a source for a death: Wikimedia projects, authority
// files, maps and search tools.
const NOT_A_SOURCE = /(^|\.)(wikipedia|wikimedia|wikidata|wikiquote|wikisource|wiktionary|mediawiki|toolforge|viaf|isni|worldcat|d-nb|idref|bnf|id\.loc|orcid|openstreetmap|google)\.(org|com|info|fr|gov)$/i
const DEATH_LINK = /obit|death|died|dies|dead|funeral|nekrolog|necrolog|umer|umr|zmar|smrt|smert|elhunyt|meghalt|död|kuoli|surm|miris|mirė|vefat|öldü|почин|умер|помер|смерт|некролог|zmarł/i

/**
 * External links of a biography that could serve as a source on Wikidata
 * (which does not accept Wikipedia itself): Wikimedia, authority-control and
 * map links dropped, duplicates removed, likely obituaries first.
 */
export function sourceCandidates(urls) {
  const seen = new Set()
  const kept = []
  for (const raw of urls) {
    const url = raw.startsWith('//') ? `https:${raw}` : raw
    let host
    try {
      host = new URL(url).hostname
    } catch {
      continue
    }
    if (!/^https?:/.test(url) || NOT_A_SOURCE.test(host) || seen.has(url)) continue
    seen.add(url)
    kept.push(url)
  }
  const deathLike = (u) => DEATH_LINK.test(decodeURIComponent(u))
  return [...kept.filter(deathLike), ...kept.filter((u) => !deathLike(u))]
}
