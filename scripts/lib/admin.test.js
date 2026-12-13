import { describe, it, expect } from 'vitest'
import { normalizeQid, parseCountryLookup, withCountry, countryCacheFiles } from './admin.js'

describe('normalizeQid', () => {
  it('accepts a QID or a Wikidata URL', () => {
    expect(normalizeQid('q20')).toBe('Q20')
    expect(normalizeQid('https://www.wikidata.org/wiki/Q20')).toBe('Q20')
  })

  it('rejects anything else', () => {
    expect(() => normalizeQid('Norway')).toThrow('QID')
  })
})

describe('parseCountryLookup', () => {
  const json = (bindings) => ({ results: { bindings } })

  it('reads name, country code (ISO alpha-2, lower case) and ISO numeric code', () => {
    const result = parseCountryLookup(json([{ label: { value: 'Norway' }, code: { value: 'NO' }, iso: { value: '578' } }]), 'Q20')
    expect(result).toEqual({ qid: 'Q20', name: 'Norway', code: 'no', iso: '578' })
  })

  it('refuses a country without a two-letter code (P297): the address bar needs it', () => {
    expect(() => parseCountryLookup(json([{ label: { value: 'Norway' }, iso: { value: '578' } }]), 'Q20')).toThrow('P297')
  })

  it('refuses an item without an ISO 3166 numeric code (not a country)', () => {
    expect(() => parseCountryLookup(json([{ label: { value: 'Oslo' } }]), 'Q585')).toThrow('ISO')
  })

  it('refuses an unknown item', () => {
    expect(() => parseCountryLookup(json([]), 'Q999999999')).toThrow('not found')
  })
})

describe('withCountry', () => {
  const list = [{ qid: 'Q20', name: 'Norway', iso: '578' }]

  it('appends a new country', () => {
    expect(withCountry(list, { qid: 'Q34', name: 'Sweden', iso: '752' })).toHaveLength(2)
  })

  it('returns null when the country is already present', () => {
    expect(withCountry(list, { qid: 'Q20', name: 'Norway', iso: '578' })).toBeNull()
  })
})

describe('countryCacheFiles', () => {
  it('selects the cached direct queries of one country only', () => {
    const files = ['Q20-business-ab.json', 'Q20-politics-cd.json', 'Q200-business-ef.json', 'pred-Q15180-politics-1900-2027-gh.json', 'causes.json']
    expect(countryCacheFiles(files, 'Q20')).toEqual(['Q20-business-ab.json', 'Q20-politics-cd.json'])
  })
})
