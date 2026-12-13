import { describe, it, expect } from 'vitest'
import { factsQuery, parseFacts, missingFields, FIELDS, caseUpdate, CASE_UPDATES, changedSinceQuery, parseChanged } from './personFacts.js'

const b = (person, gender, genderLabel, ethnic, ethnicLabel) => ({
  person: { value: `http://www.wikidata.org/entity/${person}` },
  ...(gender ? { gender: { value: `http://www.wikidata.org/entity/${gender}` }, genderLabel: { value: genderLabel } } : {}),
  ...(ethnic ? { ethnic: { value: `http://www.wikidata.org/entity/${ethnic}` }, ethnicLabel: { value: ethnicLabel } } : {}),
})

describe('factsQuery', () => {
  it('asks for gender and ethnic group of the given people only', () => {
    const q = factsQuery(['Q1', 'Q22'])
    expect(q).toContain('VALUES ?person { wd:Q1 wd:Q22 }')
    expect(q).toContain('wdt:P21')
    expect(q).toContain('wdt:P172')
    expect(q).toContain('wdt:P509')
    expect(q).toContain('wdt:P1196')
  })
  it('refuses anything but item ids', () => expect(() => factsQuery(['Q1 } DROP'])).toThrow())
})

describe('parseFacts', () => {
  it('groups values per person, once each, and records people with none', () => {
    const facts = parseFacts({ results: { bindings: [b('Q1', 'Q6581097', 'male', 'Q1', 'Ukrainians'), b('Q1', 'Q6581097', 'male', 'Q2', 'Jews'), b('Q2')] } }, ['Q1', 'Q2', 'Q3'])
    const none = { gender: [], ethnic: [], causes: [], manners: [], wikis: {} }
    expect(facts).toEqual({
      Q1: { ...none, gender: [{ qid: 'Q6581097', label: 'male' }], ethnic: [{ qid: 'Q1', label: 'Ukrainians' }, { qid: 'Q2', label: 'Jews' }] },
      Q2: none,
      Q3: none,
    })
  })
})

describe('parseFacts, Wikipedia articles', () => {
  it('keeps one article URL per Wikipedia language, from the wiki host', () => {
    const art = (lang, title) => ({ person: { value: 'http://www.wikidata.org/entity/Q1' }, article: { value: `https://${lang}.wikipedia.org/wiki/${title}` }, wiki: { value: `https://${lang}.wikipedia.org/` } })
    const f = parseFacts({ results: { bindings: [art('uk', 'A'), art('zh-min-nan', 'B'), art('uk', 'A')] } }, ['Q1']).Q1
    expect(f.wikis).toEqual({ uk: 'https://uk.wikipedia.org/wiki/A', 'zh-min-nan': 'https://zh-min-nan.wikipedia.org/wiki/B' })
  })

  it('asks for Wikipedia sitelinks', () => {
    expect(factsQuery(['Q1'])).toMatch(/wikibase:wikiGroup "wikipedia"/)
  })
})

describe('missingFields', () => {
  const rec = { causes: [], manners: ['Q1'], birth: null }
  it('lists what Wikidata lacks; gender and ethnic group stay unknown until checked', () => {
    expect(missingFields(rec)).toEqual({ cause: true, manner: false, birth: true, gender: null, ethnic: null })
    expect(missingFields({ ...rec, birth: '1950-01-01' }, { gender: [{ qid: 'Q6581072' }], ethnic: [] })).toEqual({ cause: true, manner: false, birth: false, gender: false, ethnic: true })
  })
  it('names each field with its property', () => expect(FIELDS.map((f) => f.property)).toEqual(['P509', 'P1196', 'P21', 'P172', 'P569']))
})

describe('parseFacts, causes and manners', () => {
  it('reads current cause and manner of death', () => {
    const row = { person: { value: 'http://www.wikidata.org/entity/Q1' }, cause: { value: 'http://www.wikidata.org/entity/Q9' }, causeLabel: { value: 'gunshot wound' }, manner: { value: 'http://www.wikidata.org/entity/Q149086' }, mannerLabel: { value: 'homicide' } }
    const f = parseFacts({ results: { bindings: [row, row] } }, ['Q1']).Q1
    expect(f.causes).toEqual([{ qid: 'Q9', label: 'gunshot wound' }])
    expect(f.manners).toEqual([{ qid: 'Q149086', label: 'homicide' }])
  })
})

describe('caseUpdate', () => {
  const facts = (causes, manners) => ({ gender: [], ethnic: [], causes: causes.map((qid) => ({ qid })), manners: manners.map((qid) => ({ qid })) })
  const rec = (causes, manners) => ({ causes, manners })
  it('is null when Wikidata matches the snapshot, or before the check', () => {
    expect(caseUpdate(rec(['Q1'], []), facts(['Q1'], []))).toBe(null)
    expect(caseUpdate(rec(['Q1'], []), undefined)).toBe(null)
  })
  it('resolves a case that had no cause nor manner', () => {
    expect(caseUpdate(rec([], []), facts(['Q9'], ['Q2']))).toEqual({
      status: 'resolved',
      cause: { added: ['Q9'], removed: [] },
      manner: { added: ['Q2'], removed: [] },
    })
  })
  it('records new evidence when a value is added or replaced', () => {
    expect(caseUpdate(rec(['Q1'], []), facts(['Q1'], ['Q2']))).toEqual({ status: 'amended', cause: null, manner: { added: ['Q2'], removed: [] } })
    expect(caseUpdate(rec(['Q1'], []), facts(['Q3'], [])).cause).toEqual({ added: ['Q3'], removed: ['Q1'] })
  })
  it('notices evidence withdrawn', () => {
    expect(caseUpdate(rec(['Q1'], ['Q2']), facts([], [])).status).toBe('withdrawn')
  })
  it('words each status for investigators', () => {
    expect(Object.keys(CASE_UPDATES)).toEqual(['resolved', 'amended', 'withdrawn'])
  })
})

describe('changedSinceQuery', () => {
  it('asks for deceased citizens edited since the snapshot who have a cause or manner', () => {
    const q = changedSinceQuery('Q739', '2026-12-13T01:14:00.000Z')
    expect(q).toContain('wdt:P27 wd:Q739')
    expect(q).toContain('schema:dateModified ?modified')
    expect(q).toContain('"2026-12-13T01:14:00Z"^^xsd:dateTime')
    expect(q).toMatch(/wdt:P509\|wdt:P1196/)
  })
  it('refuses bad input', () => {
    expect(() => changedSinceQuery('Q1 }', '2026-12-13')).toThrow()
    expect(() => changedSinceQuery('Q1', 'yesterday')).toThrow()
  })
  it('parses people with their modification date', () => {
    const json = { results: { bindings: [{ person: { value: 'http://www.wikidata.org/entity/Q5' }, modified: { value: '2026-12-14T10:00:00Z' } }] } }
    expect(parseChanged(json)).toEqual({ Q5: '2026-12-14T10:00:00Z' })
  })
})

describe('missingFields after an update', () => {
  it('uses the cause and manner on Wikidata now', () => {
    const facts = { gender: [], ethnic: [], causes: [{ qid: 'Q9' }], manners: [] }
    expect(missingFields({ causes: [], manners: [], birth: null }, facts)).toMatchObject({ cause: false, manner: true })
  })
})
