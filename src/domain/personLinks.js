// Links about a person: their Wikidata item and their Wikipedia articles.

export const wikidataUrl = (qid) => `https://www.wikidata.org/wiki/${qid}`

/**
 * Wikipedia language editions, largest first by number of articles
 * (order from https://meta.wikimedia.org/wiki/List_of_Wikipedias, 2026;
 * approximate, it changes slowly). Editions not listed rank after these.
 */
export const WIKIPEDIA_SIZE_ORDER = [
  'en', 'ceb', 'de', 'fr', 'sv', 'nl', 'ru', 'es', 'it', 'pl', 'arz', 'zh', 'ja', 'uk', 'vi', 'war', 'ar', 'pt', 'fa', 'ca',
  'id', 'ko', 'sr', 'no', 'tr', 'ce', 'fi', 'cs', 'hu', 'ro', 'tt', 'eu', 'sh', 'zh-min-nan', 'ms', 'uz', 'he', 'eo', 'hy', 'da',
  'bg', 'cy', 'simple', 'sk', 'et', 'be', 'azb', 'kk', 'el', 'min', 'hr', 'lt', 'gl', 'ur', 'az', 'sl', 'lld', 'ka', 'nn', 'hi',
  'th', 'ta', 'bn', 'mk', 'la', 'zh-yue', 'ast', 'lv', 'tg', 'af', 'my', 'mg', 'mr', 'sq', 'bs', 'te', 'oc', 'br', 'be-tarask', 'ml',
]

const rank = (lang) => {
  const i = WIKIPEDIA_SIZE_ORDER.indexOf(lang)
  return i === -1 ? WIKIPEDIA_SIZE_ORDER.length : i
}

/**
 * Wikipedia articles to link, from { lang: URL }: the English one alone when
 * it exists, otherwise up to `max` from the largest Wikipedias.
 */
export function wikipediaLinks(wikis, max = 3) {
  const langs = Object.keys(wikis ?? {})
  const picked = langs.includes('en') ? ['en'] : langs.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).slice(0, max)
  return picked.map((lang) => ({ lang, url: wikis[lang] }))
}
