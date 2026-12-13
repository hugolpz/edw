import { describe, it, expect } from 'vitest'
import { wikidataUrl, wikipediaLinks, WIKIPEDIA_SIZE_ORDER } from './personLinks.js'

describe('person links', () => {
  it('point to the item on Wikidata', () => {
    expect(wikidataUrl('Q42')).toBe('https://www.wikidata.org/wiki/Q42')
  })
})

describe('wikipediaLinks', () => {
  const url = (l) => `https://${l}.wikipedia.org/wiki/X`
  const wikis = (...langs) => Object.fromEntries(langs.map((l) => [l, url(l)]))

  it('gives the English article alone when there is one', () => {
    expect(wikipediaLinks(wikis('uk', 'en', 'de'))).toEqual([{ lang: 'en', url: url('en') }])
  })

  it('otherwise gives up to 3 articles, from the largest Wikipedias first', () => {
    expect(wikipediaLinks(wikis('uk', 'be', 'ru', 'de', 'pl')).map((l) => l.lang)).toEqual(['de', 'ru', 'pl'])
  })

  it('puts Wikipedias not in the size list last', () => {
    expect(wikipediaLinks(wikis('xx-unknown', 'uk')).map((l) => l.lang)).toEqual(['uk', 'xx-unknown'])
  })

  it('gives nothing without articles or before they are read', () => {
    expect(wikipediaLinks({})).toEqual([])
    expect(wikipediaLinks(undefined)).toEqual([])
  })

  it('ranks English first in the size list', () => expect(WIKIPEDIA_SIZE_ORDER[0]).toBe('en'))
})
