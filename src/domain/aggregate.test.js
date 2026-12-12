import { describe, it, expect } from 'vitest'
import { typesFromCauses, toRecord, filterRecords, summarize, summarizeBy, VIOLENT_TYPES, violentShare, sortByViolentShare } from './aggregate.js'

const causes = {
  Q12078: { label: 'cancer', icd: ['C00-C97'], parents: [] },
  Q149086: { label: 'homicide', icd: [], parents: [] },
}

const person = (overrides) => ({
  id: 'Q1',
  name: 'A',
  countries: ['Q212'],
  birth: '1950-01-01T00:00:00Z',
  death: '2000-01-01T00:00:00Z',
  occupations: ['Q82955'],
  causes: ['Q12078'],
  manners: [],
  netWorth: null,
  ...overrides,
})

describe('typesFromCauses', () => {
  it('maps each cause QID to its death type', () => {
    expect(typesFromCauses(causes)).toEqual({ Q12078: 'disease', Q149086: 'homicide' })
  })
})

describe('toRecord', () => {
  it('adds activity, death type, age, early flag and cause labels', () => {
    expect(toRecord(person(), causes, 65)).toMatchObject({
      activity: 'politics',
      deathType: 'disease',
      age: 50,
      early: true,
      causeLabels: ['cancer'],
    })
  })

  it('keeps unknown age as null', () => {
    expect(toRecord(person({ birth: null }), causes, 65)).toMatchObject({ age: null, early: null })
  })
})

describe('filterRecords', () => {
  const records = [
    toRecord(person({ id: 'Q1' }), causes, 65),
    toRecord(person({ id: 'Q2', countries: ['Q36'], occupations: ['Q43845'], causes: [] }), causes, 65),
  ]

  it('keeps everything with "all" filters', () => {
    expect(filterRecords(records, { nation: 'all', activity: 'all', deathType: 'all' })).toHaveLength(2)
  })

  it('filters by nation, activity and death type', () => {
    expect(filterRecords(records, { nation: 'Q36', activity: 'all', deathType: 'all' }).map((r) => r.id)).toEqual(['Q2'])
    expect(filterRecords(records, { nation: 'all', activity: 'politics', deathType: 'all' }).map((r) => r.id)).toEqual(['Q1'])
    expect(filterRecords(records, { nation: 'all', activity: 'all', deathType: 'unknown' }).map((r) => r.id)).toEqual(['Q2'])
  })

  it('keeps only people at or above a net-worth threshold when one is set', () => {
    const rich = toRecord(person({ id: 'Q3', netWorth: 2e9 }), causes, 65)
    const all = { nation: 'all', activity: 'all', deathType: 'all' }
    expect(filterRecords([...records, rich], { ...all, minNetWorth: 1e9 }).map((r) => r.id)).toEqual(['Q3'])
    expect(filterRecords([...records, rich], { ...all, minNetWorth: 0 })).toHaveLength(3)
  })
})

describe('summarize', () => {
  it('counts people, known ages, early deaths and the rate', () => {
    const records = [
      toRecord(person({ id: 'Q1' }), causes, 65),
      toRecord(person({ id: 'Q2', birth: '1900-01-01' }), causes, 65),
      toRecord(person({ id: 'Q3', birth: null, causes: [] }), causes, 65),
    ]
    expect(summarize(records)).toEqual({ total: 3, withAge: 2, early: 1, rate: 0.5, unknownDeathType: 1 })
  })

  it('has a null rate with no known ages', () => {
    expect(summarize([]).rate).toBeNull()
  })
})

describe('summarizeBy', () => {
  it('summarizes each value of a field, counting multi-country people in each', () => {
    const records = [
      toRecord(person({ id: 'Q1', countries: ['Q212', 'Q36'] }), causes, 65),
      toRecord(person({ id: 'Q2', countries: ['Q36'] }), causes, 65),
    ]
    const rows = summarizeBy(records, 'countries', ['Q212', 'Q36'])
    expect(rows.map((r) => [r.value, r.total])).toEqual([['Q212', 1], ['Q36', 2]])
  })
})

describe('violent share of the death mix', () => {
  const row = (country, counts, total) => ({ country, total, counts: { disease: 0, suicide: 0, homicide: 0, 'war & execution': 0, unknown: 0, ...counts } })

  it('counts suicide, homicide and war & execution', () => {
    expect(VIOLENT_TYPES).toEqual(['suicide', 'homicide', 'war & execution'])
  })

  it('is their share of the deaths with a recorded cause', () => {
    expect(violentShare(row('A', { suicide: 2, homicide: 1, 'war & execution': 1, disease: 4, unknown: 10 }, 18))).toBe(0.5)
    expect(violentShare(row('B', { unknown: 5 }, 5))).toBeNull()
  })

  it('sorts countries by that share, highest first, countries without recorded causes last', () => {
    const rows = [
      row('low', { suicide: 1, disease: 9 }, 10),
      row('none', { unknown: 3 }, 3),
      row('high', { homicide: 3, disease: 1 }, 4),
      row('mid', { 'war & execution': 1, disease: 1 }, 2),
    ]
    expect(sortByViolentShare(rows).map((r) => r.country)).toEqual(['high', 'mid', 'low', 'none'])
    expect(rows[0].country).toBe('low') // input unchanged
  })
})
