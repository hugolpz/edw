// The user's investigation keywords, kept on Meta at User:<name>/edw as a
// plain wikitext list, so they can read and edit it on the wiki too.

export const keywordPageTitle = (userName) => `User:${userName}/edw`

export const normalizeKeywords = (keywords) => [...new Set(keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))]

/** Keywords from the page: one per top-level list item ("* keyword"). */
export function parseKeywords(wikitext = '') {
  return normalizeKeywords(
    wikitext
      .split('\n')
      .filter((line) => /^\*[^*]/.test(line))
      .map((line) => line.slice(1)),
  )
}

export function formatKeywordPage(keywords) {
  return [
    'Keywords for the [https://edw.toolforge.org Elite Mortality Watch] investigator, one per line.',
    'Saved by the tool; you can edit this list here too.',
    '',
    ...normalizeKeywords(keywords).map((k) => `* ${k}`),
    '',
  ].join('\n')
}
