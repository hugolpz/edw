import { describe, it, expect } from 'vitest'
import { wikiLanguages, sourcePages, searchLinks, introOf, isDeathCategory, cleanCategory, sourceCandidates } from './sources.js'

describe('wikiLanguages', () => {
  it('puts English first, then the languages of the person’s countries', () => {
    expect(wikiLanguages(['Q159'])).toEqual(['en', 'ru'])
    expect(wikiLanguages(['Q212', 'Q159'])).toEqual(['en', 'uk', 'ru'])
    expect(wikiLanguages(['Q999'])).toEqual(['en'])
  })
})

describe('sourcePages', () => {
  it('lists the Wikipedia biographies the item links to, in language order', () => {
    const sitelinks = { ruwiki: { title: 'Иван' }, enwiki: { title: 'Ivan' }, dewiki: { title: 'Iwan' } }
    expect(sourcePages(sitelinks, ['Q159'])).toEqual([
      { lang: 'en', title: 'Ivan', url: 'https://en.wikipedia.org/wiki/Ivan' },
      { lang: 'ru', title: 'Иван', url: 'https://ru.wikipedia.org/wiki/%D0%98%D0%B2%D0%B0%D0%BD' },
    ])
  })
})

describe('searchLinks', () => {
  it('searches Google for the death and its cause, Google News for the death', () => {
    const links = searchLinks('Ivan Petrov')
    expect(links.map((l) => l.label)).toEqual(['Google', 'Google News'])
    expect(links[0].url).toBe('https://www.google.com/search?q=%22Ivan+Petrov%22+death+and+cause')
    expect(links[1].url).toBe('https://news.google.com/search?q=%22Ivan+Petrov%22+death')
  })
})

describe('introOf', () => {
  it('keeps the text before the first section heading', () => {
    expect(introOf('Ivan was a banker.\nHe lived in Moscow.\n\n\n== Life ==\nBorn in 1950.')).toBe('Ivan was a banker.\nHe lived in Moscow.')
  })
})

describe('categories', () => {
  it('drops the namespace and spots death-related categories', () => {
    expect(cleanCategory('Category:Suicides in Russia')).toBe('Suicides in Russia')
    expect(isDeathCategory('Suicides in Russia')).toBe(true)
    expect(isDeathCategory('Deaths from lung cancer')).toBe(true)
    expect(isDeathCategory('Road incident deaths in Poland')).toBe(true)
    expect(isDeathCategory('Russian bankers')).toBe(false)
    expect(isDeathCategory('2026 deaths')).toBe(false) // date only, says nothing about the cause
    expect(isDeathCategory('20th-century deaths')).toBe(false)
  })
})

describe('sourceCandidates', () => {
  it('drops Wikimedia, authority-control and map links, and duplicates', () => {
    const urls = [
      'https://www.bbc.com/news/world-europe-123',
      'https://commons.wikimedia.org/wiki/File:X.jpg',
      'https://ru.wikipedia.org/wiki/Иван',
      'https://www.wikidata.org/wiki/Q1',
      'https://viaf.org/viaf/123',
      'https://isni.org/isni/000',
      'https://geohack.toolforge.org/geohack.php?x',
      'https://www.bbc.com/news/world-europe-123',
      '//www.example.org/protocol-relative',
    ]
    expect(sourceCandidates(urls)).toEqual(['https://www.bbc.com/news/world-europe-123', 'https://www.example.org/protocol-relative'])
  })

  it('puts links that look like obituaries or death reports first', () => {
    const urls = ['https://a.org/profile', 'https://b.com/2020/obituary-ivan', 'https://c.ru/news/umer-ivan', 'https://d.pl/zmarl-jan']
    expect(sourceCandidates(urls).slice(0, 3)).toEqual(['https://b.com/2020/obituary-ivan', 'https://c.ru/news/umer-ivan', 'https://d.pl/zmarl-jan'])
  })
})

describe('wikiLanguages for Latin America', () => {
  it('uses Spanish, and French for Haiti', () => {
    expect(wikiLanguages(['Q414'])).toEqual(['en', 'es'])
    expect(wikiLanguages(['Q790'])).toEqual(['en', 'fr'])
    expect(wikiLanguages(['Q298', 'Q419'])).toEqual(['en', 'es'])
  })
})
