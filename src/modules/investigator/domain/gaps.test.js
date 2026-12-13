import { describe, it, expect } from 'vitest'
import { MISSING, isMissing, findGaps, gapSummary, matchesSearch } from './gaps.js'

const rec = (id, country, { causes = [], manners = [], death = '2000-01-01T00:00:00Z', activity = 'politics', age = 60 } = {}) => ({
  id, name: id, countries: [country], causes, manners, death, activity, age,
})

describe('isMissing', () => {
  it('knows what each kind of gap means', () => {
    expect(Object.keys(MISSING)).toEqual(['cause', 'manner', 'both', 'gender', 'ethnic', 'birth'])
    expect(isMissing(rec('a', 'Q1'), 'cause')).toBe(true)
    expect(isMissing(rec('a', 'Q1', { causes: ['Q12152'] }), 'cause')).toBe(false)
    expect(isMissing(rec('a', 'Q1', { causes: ['Q12152'] }), 'manner')).toBe(true)
    expect(isMissing(rec('a', 'Q1', { manners: ['Q10737'] }), 'both')).toBe(false)
  })
})

describe('findGaps', () => {
  const records = [
    rec('old', 'Q159', { death: '1950-05-01T00:00:00Z' }),
    rec('recent', 'Q159', { death: '2020-05-01T00:00:00Z' }),
    rec('known', 'Q159', { causes: ['Q12152'] }),
    rec('other', 'Q212', { activity: 'business' }),
    rec('ancient', 'Q159', { death: '1800-01-01T00:00:00Z' }),
  ]

  it('filters by nationality, missing information, activity and years, most recent deaths first', () => {
    expect(findGaps(records, { country: 'Q159', missing: 'cause', from: 1900, to: 2026 }).map((r) => r.id)).toEqual(['recent', 'old'])
    expect(findGaps(records, { country: 'all', missing: 'cause', activity: 'business', from: 1900, to: 2026 }).map((r) => r.id)).toEqual(['other'])
  })

  it('filters by age at death, always keeping people whose age is unknown', () => {
    const aged = [
      rec('young', 'Q159', { age: 45 }),
      rec('elderly', 'Q159', { age: 82 }),
      rec('unknown', 'Q159', { age: null }),
    ]
    expect(findGaps(aged, { missing: 'cause', from: 1900, to: 2026, ageMin: 18, ageMax: 70 }).map((r) => r.id).sort()).toEqual(['unknown', 'young'])
    expect(findGaps(aged, { missing: 'cause', from: 1900, to: 2026 }).map((r) => r.id)).toHaveLength(3) // no range: everyone
  })

  it('leaves out people already edited in this session', () => {
    expect(findGaps(records, { country: 'Q159', missing: 'cause', from: 1900, to: 2026, edited: new Set(['recent']) }).map((r) => r.id)).toEqual(['old'])
  })
})

describe('gapSummary', () => {
  it('counts people and gaps per country', () => {
    const records = [rec('a', 'Q159'), rec('b', 'Q159', { causes: ['Q1'] }), rec('c', 'Q212', { manners: ['Q2'] })]
    expect(gapSummary(records, ['Q159', 'Q212'], 'cause')).toEqual([
      { country: 'Q159', total: 2, missing: 1, share: 0.5 },
      { country: 'Q212', total: 1, missing: 1, share: 1 },
    ])
  })
})

describe('gaps read from Wikidata on demand', () => {
  const facts = { a: { gender: [], ethnic: [{ qid: 'Q1' }] }, b: { gender: [{ qid: 'Q6581097' }], ethnic: [] } }
  it('is missing only once checked; unchecked people are neither', () => {
    expect(isMissing(rec('a', 'Q1'), 'gender', facts.a)).toBe(true)
    expect(isMissing(rec('b', 'Q1'), 'gender', facts.b)).toBe(false)
    expect(isMissing(rec('c', 'Q1'), 'gender')).toBe(null)
    expect(isMissing(rec('b', 'Q1'), 'ethnic', facts.b)).toBe(true)
  })
  it('finds people without a date of birth from the dataset', () => {
    expect(isMissing({ ...rec('a', 'Q1'), birth: null }, 'birth')).toBe(true)
    expect(isMissing({ ...rec('a', 'Q1'), birth: '1950-01-01T00:00:00Z' }, 'birth')).toBe(false)
  })
  it('lists and counts only checked people for gender and ethnic group', () => {
    const records = [rec('a', 'Q1'), rec('b', 'Q1'), rec('c', 'Q1')]
    expect(findGaps(records, { missing: 'gender', facts, from: 1900, to: 2026 }).map((r) => r.id)).toEqual(['a'])
    expect(gapSummary(records, ['Q1'], 'ethnic', facts)).toEqual([{ country: 'Q1', total: 2, missing: 1, share: 0.5 }])
  })
})

describe('matchesSearch', () => {
  const r = {
    id: 'Q4446105', name: 'Vladimir Sungorkin', countries: ['Q159'], activity: 'journalism', age: 68,
    death: '2022-08-16T00:00:00Z', birth: '1954-01-01T00:00:00Z', causes: ['Q12202'], manners: [], causeLabels: ['stroke'],
  }
  const context = { countryName: (q) => ({ Q159: 'Russia' })[q], facts: { gender: [{ qid: 'Q6581097', label: 'male' }], ethnic: [], causes: [], manners: [] } }

  it('keeps everyone when the search is empty', () => {
    expect(matchesSearch(r, '', context)).toBe(true)
    expect(matchesSearch(r, '   ', context)).toBe(true)
  })

  it('matches any value: name, QID, country, years, age, activity, cause, gender', () => {
    for (const q of ['sungor', 'q4446105', 'russia', '2022', '2022-08', '1954', '68', 'journalism', 'stroke', 'male']) {
      expect(matchesSearch(r, q, context), q).toBe(true)
    }
    expect(matchesSearch(r, 'ukraine', context)).toBe(false)
  })

  it('matches a number as a whole year, age or day, not inside a QID or another number', () => {
    expect(matchesSearch({ ...r, id: 'Q12022490', death: '1956-07-22T00:00:00Z' }, '2022', context)).toBe(false)
    expect(matchesSearch({ ...r, age: 70, birth: '1968-01-01T00:00:00Z' }, '68', context)).toBe(false)
    expect(matchesSearch(r, '16', context)).toBe(true) // day of death
  })

  it('needs every word to match, ignoring case and accents', () => {
    expect(matchesSearch(r, 'VLADIMIR 2022', context)).toBe(true)
    expect(matchesSearch(r, 'vladimir 2021', context)).toBe(false)
    expect(matchesSearch({ ...r, name: 'José Núñez' }, 'jose nunez', context)).toBe(true)
  })
})
