import { describe, it, expect } from 'vitest'
import { splitByCountry, datasetIndex, mergeCountryFiles, countryFile } from './datasetFiles.js'

const p = (id, countries, extra = {}) => ({ id, name: id, countries, causes: [], manners: [], occupations: [], via: [], ...extra })

describe('splitByCountry', () => {
  it('puts each person in the file of each of their countries in scope', () => {
    const files = splitByCountry([p('a', ['Q212']), p('b', ['Q212', 'Q159']), p('c', ['Q159', 'Q999'])], ['Q212', 'Q159', 'Q20'])
    expect(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.map((x) => x.id)]))).toEqual({
      Q212: ['a', 'b'],
      Q159: ['b', 'c'],
      Q20: [],
    })
  })
})

describe('countryFile', () => {
  it('is a path under data/', () => expect(countryFile('Q212')).toBe('countries/Q212.json'))
})

describe('datasetIndex', () => {
  it('lists every country with its file and number of people, plus the shared tables', () => {
    const index = datasetIndex({
      fetchedAt: 't',
      countries: [{ qid: 'Q212', name: 'Ukraine', iso: '804', region: 'Europe' }],
      perCountry: { Q212: [p('a', ['Q212']), p('b', ['Q212'])] },
      causes: { Q1: { label: 'x' } },
      predecessors: { abroad: 1, noDeathPlace: 2, failed: [] },
    })
    expect(index).toEqual({
      format: 2,
      fetchedAt: 't',
      countries: [{ qid: 'Q212', name: 'Ukraine', iso: '804', region: 'Europe', people: 2, file: 'countries/Q212.json' }],
      causes: { Q1: { label: 'x' } },
      predecessors: { abroad: 1, noDeathPlace: 2, failed: [] },
    })
  })
})

describe('mergeCountryFiles', () => {
  it('keeps one record per person, with only the loaded countries', () => {
    const merged = mergeCountryFiles([[p('a', ['Q212']), p('b', ['Q212', 'Q159'])], [p('b', ['Q212', 'Q159']), p('c', ['Q159', 'Q20'])]], ['Q212', 'Q159'])
    expect(merged.map((x) => [x.id, x.countries])).toEqual([
      ['a', ['Q212']],
      ['b', ['Q212', 'Q159']],
      ['c', ['Q159']],
    ])
  })

  it('drops a dual citizen to the loaded country only', () => {
    expect(mergeCountryFiles([[p('b', ['Q212', 'Q159'])]], ['Q212'])[0].countries).toEqual(['Q212'])
  })
})
