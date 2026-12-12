// Keyword-in-context scan of source texts: every hit of a keyword, with the
// words around it, so the investigator reads the sentence, not just a count.

/** Starting keywords (English): words that often announce a cause or manner of death. */
export const DEFAULT_KEYWORDS = [
  'died', 'death', 'killed', 'murder', 'suicide', 'shot', 'poison', 'accident', 'crash', 'fell', 'window',
  'cancer', 'heart', 'stroke', 'illness', 'executed', 'found dead',
]

const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu
const norm = (word) => word.replace(EDGES, '').toLocaleLowerCase()

/** Words kept on each side of a hit, within its sentence. */
export const CONTEXT_WORDS = 12

// Marks that end a sentence: Latin . ! ? … and ‼ ⁇ ⁈ ⁉; CJK 。！？｡; Devanagari । ॥;
// Arabic ؟; Urdu ۔; Armenian ։; Ethiopic ።; Burmese ။; Khmer ។; Greek question mark ; (U+037E).
const SENTENCE_END = /[.!?…‼⁇⁈⁉。！？｡।॥؟۔։።။។;]["'”’»)\]]*$/u
// Marks written without a following space in their scripts: split after them first.
const SPACELESS_END = /([。！？｡])(?=\S)/gu
// "Dr. Ivanov", "A. Petrov", "2008 г. в Москве": a period after these does not end a sentence.
const ABBREVIATIONS = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'st', 'jr', 'sr', 'gen', 'col', 'lt', 'gov', 'sen', 'rev', 'vs', 'no', 'гг', 'им', 'ул', 'проф', 'ген', 'św', 'ks', 'płk', 'dr.h.c'])

function endsSentence(token) {
  if (!SENTENCE_END.test(token)) return false
  if (!/\.["'”’»)\]]*$/u.test(token)) return true // any mark other than a period
  const word = norm(token)
  return !(word.length === 1 || ABBREVIATIONS.has(word))
}

/** Words of `text` with the number of the sentence each belongs to. */
function tokenize(text) {
  const tokens = []
  let sentence = 0
  for (const line of (text ?? '').replace(SPACELESS_END, '$1 ').split(/\n+/)) {
    for (const word of line.split(/\s+/).filter(Boolean)) {
      tokens.push({ word, norm: norm(word), sentence })
      if (endsSentence(word)) sentence++
    }
    sentence++ // a line break ends a sentence too
  }
  return tokens
}

/**
 * Hits of `keywords` in `text`, in text order: { keyword, index, before, match, after,
 * cutBefore, cutAfter }.
 * Each keyword word matches the beginning of a text word, ignoring case and
 * punctuation ("suicid" finds "suicide"); a keyword of several words matches
 * consecutive words of one sentence. Up to `window` words are kept on each
 * side, never beyond the sentence of the hit.
 */
export function keywordContexts(text, keywords, { window = CONTEXT_WORDS } = {}) {
  const tokens = tokenize(text)
  const patterns = keywords.map((k) => ({ keyword: k, words: k.split(/\s+/).map(norm).filter(Boolean) })).filter((p) => p.words.length)
  const hits = []
  const join = (list) => list.map((t) => t.word).join(' ')
  for (let i = 0; i < tokens.length; i++) {
    const sentence = tokens[i].sentence
    for (const { keyword, words } of patterns) {
      const span = tokens.slice(i, i + words.length)
      if (span.length < words.length || !words.every((w, j) => span[j].sentence === sentence && span[j].norm.startsWith(w))) continue
      const end = i + words.length
      const same = (t) => t.sentence === sentence
      hits.push({
        keyword,
        index: i,
        before: join(tokens.slice(Math.max(0, i - window), i).filter(same)),
        match: join(span).replace(EDGES, ''),
        after: join(tokens.slice(end, end + window).filter(same)),
        // true when the sentence goes on beyond the window on that side
        cutBefore: i - window > 0 && same(tokens[i - window - 1]),
        cutAfter: end + window < tokens.length && same(tokens[end + window]),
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
