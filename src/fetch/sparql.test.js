import { describe, it, expect, vi } from 'vitest'
import elitesResponse from './fixtures/elites-response.json'
import causesResponse from './fixtures/causes-response.json'
import { fillTemplate, valuesList, runQuery, groupPersons, mergePersons, parseCauses, causeIdsToFetch, groupByBirthplace, splitYears } from './sparql.js'

describe('fillTemplate', () => {
  it('replaces every placeholder', () => {
    expect(fillTemplate('a {{X}} b {{Y}} {{X}}', { X: '1', Y: '2' })).toBe('a 1 b 2 1')
  })

  it('throws on a placeholder without a value', () => {
    expect(() => fillTemplate('{{MISSING}}', {})).toThrow('MISSING')
  })
})

describe('valuesList', () => {
  it('prefixes QIDs for a VALUES clause', () => {
    expect(valuesList(['Q1', 'Q2'])).toBe('wd:Q1 wd:Q2')
  })
})

describe('runQuery', () => {
  it('posts the query with JSON accept and user agent headers', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, text: async () => JSON.stringify(elitesResponse) })
    const json = await runQuery('SELECT 1', { userAgent: 'Test/1.0', fetchImpl })

    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://query.wikidata.org/sparql')
    expect(options.method).toBe('POST')
    expect(options.headers.Accept).toBe('application/sparql-results+json')
    expect(options.headers['User-Agent']).toBe('Test/1.0')
    expect(options.body.get('query')).toBe('SELECT 1')
    expect(json).toEqual(elitesResponse)
  })

  it('tolerates raw control characters that Wikidata leaves in labels', async () => {
    const text = '{"results":{"bindings":[{"personLabel":{"value":"A\u0007B"}}]}}'
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, text: async () => text })
    const json = await runQuery('SELECT 1', { userAgent: 'T', fetchImpl })
    expect(json.results.bindings[0].personLabel.value).toBe('A B')
  })

  it('throws with the status on an HTTP error', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 429 })
    await expect(runQuery('SELECT 1', { userAgent: 'T', fetchImpl })).rejects.toThrow('429')
  })
})

describe('groupPersons', () => {
  const persons = groupPersons(elitesResponse, 'Q212')

  it('merges rows of the same person', () => {
    expect(persons).toHaveLength(2)
    expect(persons[0]).toEqual({
      id: 'Q1001',
      name: 'Person A',
      countries: ['Q212'],
      birth: '1950-06-15T00:00:00Z',
      death: '2010-06-14T00:00:00Z',
      occupations: ['Q82955', 'Q1930187'],
      causes: ['Q12078'],
      manners: [],
      netWorth: null,
      via: [],
    })
  })

  it('ignores Wikidata "unknown value" placeholders for cause and manner', () => {
    const row = elitesResponse.results.bindings[0]
    const unknown = { type: 'uri', value: 'http://www.wikidata.org/.well-known/genid/ff8e71bd92fc' }
    const blank = { type: 'bnode', value: 't1a2b3' }
    const [p] = groupPersons({ results: { bindings: [{ ...row, cause: unknown, manner: blank }] } }, 'Q212')
    expect(p.causes).toEqual([])
    expect(p.manners).toEqual([])
  })

  it('records missing values as null or empty, not dropped', () => {
    expect(persons[1]).toMatchObject({ birth: null, causes: [], manners: ['Q171558'], netWorth: 1500000000 })
  })
})

describe('mergePersons', () => {
  it('joins records of the same person from several queries', () => {
    const fromUkraine = groupPersons(elitesResponse, 'Q212')
    const fromPoland = groupPersons(elitesResponse, 'Q36').map((p) => ({ ...p, occupations: ['Q43845'] }))
    const merged = mergePersons([fromUkraine, fromPoland])

    expect(merged).toHaveLength(2)
    expect(merged[0].countries).toEqual(['Q212', 'Q36'])
    expect(merged[0].occupations).toEqual(['Q82955', 'Q1930187', 'Q43845'])
  })
})

describe('parseCauses', () => {
  it('reads labels, ICD-10 codes and parent labels', () => {
    expect(parseCauses(causesResponse)).toEqual({
      Q12078: { label: 'cancer', icd: ['C00-C97'], parents: ['disease', 'neoplasm'] },
      Q149086: { label: 'homicide', icd: [], parents: [] },
    })
  })
})

describe('causeIdsToFetch', () => {
  it('lists the distinct causes and manners not yet in the cache', () => {
    const persons = [
      { causes: ['Q1', 'Q2'], manners: ['Q3'] },
      { causes: ['Q2'], manners: ['Q4'] },
    ]
    expect(causeIdsToFetch(persons, { Q1: {}, Q3: {} })).toEqual(['Q2', 'Q4'])
  })
})

describe('groupByBirthplace', () => {
  const uri = (q) => ({ type: 'uri', value: `http://www.wikidata.org/entity/${q}` })
  const row = (person, birthCountry) => ({
    person: uri(person),
    personLabel: { value: person },
    dod: { value: '1950-01-01T00:00:00Z' },
    occ: uri('Q82955'),
    ...(birthCountry ? { birthCountry: uri(birthCountry) } : {}),
  })

  it('assigns people of a former state to the country of their birthplace', () => {
    const json = { results: { bindings: [row('Q1', 'Q212'), row('Q2', 'Q232'), row('Q3')] } }
    const { persons, unassigned } = groupByBirthplace(json, 'Q15180', ['Q212', 'Q159'])
    expect(persons).toHaveLength(1)
    expect(persons[0]).toMatchObject({ id: 'Q1', countries: ['Q212'], via: ['Q15180'] })
    expect(unassigned).toEqual({ abroad: 1, noBirthplace: 1 })
  })

  it('keeps every in-scope country when a birthplace has several', () => {
    const json = { results: { bindings: [row('Q1', 'Q212'), row('Q1', 'Q159')] } }
    expect(groupByBirthplace(json, 'Q15180', ['Q212', 'Q159']).persons[0].countries).toEqual(['Q212', 'Q159'])
  })
})

describe('splitYears', () => {
  it('halves a year range', () => {
    expect(splitYears(1900, 2027)).toEqual([[1900, 1963], [1963, 2027]])
  })
})

describe('mergePersons with former states', () => {
  it('joins the via lists', () => {
    const a = { id: 'Q1', countries: ['Q159'], occupations: [], causes: [], manners: [], via: [], netWorth: null }
    const b = { ...a, countries: ['Q212'], via: ['Q15180'] }
    expect(mergePersons([[a], [b]])[0]).toMatchObject({ countries: ['Q159', 'Q212'], via: ['Q15180'] })
  })
})
