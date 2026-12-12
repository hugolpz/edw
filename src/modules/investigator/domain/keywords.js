// Keyword-in-context scan of source texts: every hit of a keyword, with the
// words around it, so the investigator reads the sentence, not just a count.

/** Starting keywords (English): words that often announce a cause or manner of death. */
export const DEFAULT_KEYWORDS = [
  'died', 'death', 'killed', 'murder', 'suicide', 'shot', 'poison', 'accident', 'crash', 'fell', 'window',
  'cancer', 'heart', 'stroke', 'illness', 'executed', 'found dead',
]

const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu
const norm = (word) => word.replace(EDGES, '').toLocaleLowerCase()

/**
 * Hits of `keywords` in `text`, in text order: { keyword, index, before, match, after }.
 * Each keyword word matches the beginning of a text word, ignoring case and
 * punctuation ("suicid" finds "suicide"); a keyword of several words matches
 * consecutive words. `window` words are kept on each side.
 */
export function keywordContexts(text, keywords, { window = 6 } = {}) {
  const tokens = (text ?? '').split(/\s+/).filter(Boolean)
  const normalized = tokens.map(norm)
  const patterns = keywords.map((k) => ({ keyword: k, words: k.split(/\s+/).map(norm).filter(Boolean) })).filter((p) => p.words.length)
  const hits = []
  for (let i = 0; i < tokens.length; i++) {
    for (const { keyword, words } of patterns) {
      if (!words.every((w, j) => normalized[i + j]?.startsWith(w))) continue
      const end = i + words.length
      hits.push({
        keyword,
        index: i,
        before: tokens.slice(Math.max(0, i - window), i).join(' '),
        match: tokens.slice(i, end).join(' ').replace(EDGES, ''),
        after: tokens.slice(end, end + window).join(' '),
      })
    }
  }
  return hits
}

/** { keyword: number of hits }, for keywords with at least one hit. */
export function countHits(hits) {
  const counts = {}
  for (const h of hits) counts[h.keyword] = (counts[h.keyword] ?? 0) + 1
  return counts
}
