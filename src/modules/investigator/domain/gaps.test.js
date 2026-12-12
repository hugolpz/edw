import { describe, it, expect } from 'vitest'
import { MISSING, isMissing, findGaps, gapSummary } from './gaps.js'

const rec = (id, country, { causes = [], manners = [], death = '2000-01-01T00:00:00Z', activity = 'politics' } = {}) => ({
  id, name: id, countries: [country], causes, manners, death, activity,
})

describe('isMissing', () => {
  it('knows what each kind of gap means', () => {
    expect(Object.keys(MISSING)).toEqual(['cause', 'manner', 'both'])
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
