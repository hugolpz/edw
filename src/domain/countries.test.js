import { describe, it, expect } from 'vitest'
import { COUNTRY_LIST, COUNTRIES, ISO_TO_QID, PREDECESSORS, countryNames } from './countries.js'

describe('country config', () => {
  it('has a unique QID, a name and a unique 3-digit ISO numeric code per country', () => {
    const qids = COUNTRY_LIST.map((c) => c.qid)
    const isos = COUNTRY_LIST.map((c) => c.iso)
    expect(new Set(qids).size).toBe(qids.length)
    expect(new Set(isos).size).toBe(isos.length)
    COUNTRY_LIST.forEach((c) => {
      expect(c.qid).toMatch(/^Q\d+$/)
      expect(c.iso).toMatch(/^\d{3}$/)
      expect(c.name.length).toBeGreaterThan(0)
    })
  })

  it('derives the name and ISO lookups from the list', () => {
    expect(COUNTRIES.Q184).toBe('Belarus')
    expect(ISO_TO_QID['688']).toBe('Q403')
  })
})

describe('countryNames', () => {
  it('joins names as an English list', () => {
    expect(countryNames(['Q212'])).toBe('Ukraine')
    expect(countryNames(['Q212', 'Q218'])).toBe('Ukraine and Romania')
    expect(countryNames(['Q212', 'Q218', 'Q219'])).toBe('Ukraine, Romania and Bulgaria')
  })
})

describe('predecessor config', () => {
  it('lists unique QIDs that are not current countries', () => {
    const qids = PREDECESSORS.map((p) => p.qid)
    expect(new Set(qids).size).toBe(qids.length)
    qids.forEach((q) => expect(COUNTRIES[q]).toBeUndefined())
  })
})

describe('useCountryList', () => {
  it('replaces the countries in place, so every importer sees the dataset list', async () => {
    const { useCountryList } = await import('./countries.js')
    const before = [...COUNTRY_LIST]
    useCountryList([{ qid: 'Q20', name: 'Norway', iso: '578' }])
    expect(COUNTRY_LIST).toHaveLength(1)
    expect(COUNTRIES).toEqual({ Q20: 'Norway' })
    expect(ISO_TO_QID).toEqual({ 578: 'Q20' })
    useCountryList(before)
    expect(COUNTRY_LIST).toHaveLength(before.length)
  })
})
