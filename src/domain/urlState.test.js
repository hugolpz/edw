import { describe, it, expect } from 'vitest'
import { readUrlState, writeUrlState, typeSlug } from './urlState.js'

const codes = { Q212: 'ua', Q159: 'ru' }
const scope = {
  countries: ['Q212', 'Q159'],
  codes,
  types: ['disease', 'suicide', 'homicide', 'war & execution', 'transport accident'],
  activities: ['business', 'politics', 'journalism', 'activism', 'other'],
  yearMin: 1900,
  yearMax: 2026,
}

describe('typeSlug', () => {
  it('makes death types readable in a URL', () => {
    expect(typeSlug('war & execution')).toBe('war-execution')
    expect(typeSlug('transport accident')).toBe('transport-accident')
    expect(typeSlug('homicide')).toBe('homicide')
  })
})

describe('readUrlState', () => {
  it('reads every shared setting', () => {
    expect(readUrlState('?country=Q159&type=war-execution&activity=business&among=all&from=1990&to=2010', scope)).toEqual({
      country: 'Q159',
      type: 'war & execution',
      activity: 'business',
      knownOnly: false,
      from: 1990,
      to: 2010,
    })
  })

  it('accepts "recorded" and "all" activities', () => {
    expect(readUrlState('?among=recorded&activity=all', scope)).toEqual({ knownOnly: true, activity: 'all' })
  })

  it('ignores unknown or malformed values, so a bad link still opens', () => {
    expect(readUrlState('?country=Q1&type=flu&activity=pirates&among=some&from=abc&to=', scope)).toEqual({})
  })

  it('clamps years to the data range and keeps from ≤ to', () => {
    expect(readUrlState('?from=1800&to=2100', scope)).toEqual({ from: 1900, to: 2026 })
    expect(readUrlState('?from=2010&to=1990', scope)).toEqual({ from: 1990, to: 2010 })
  })

  it('is empty without parameters', () => {
    expect(readUrlState('', scope)).toEqual({})
  })
})

describe('writeUrlState', () => {
  const state = { country: 'Q212', type: 'war & execution', activity: 'all', knownOnly: true, from: 1990, to: 2026 }

  it('writes every setting, so a link keeps its meaning if defaults change', () => {
    expect(writeUrlState(state, '', { codes }).toString()).toBe('country=ua&type=war-execution&activity=all&among=recorded&from=1990&to=2026')
  })

  it('keeps unrelated parameters such as the view', () => {
    expect(writeUrlState({ ...state, knownOnly: false }, '?view=investigator&country=ru', { codes }).toString()).toBe(
      'view=investigator&country=ua&type=war-execution&activity=all&among=all&from=1990&to=2026',
    )
  })

  it('reads back what it writes', () => {
    expect(readUrlState(`?${writeUrlState(state, '', { codes })}`, scope)).toEqual(state)
  })
})

describe('age range in the URL', () => {
  const ages = { ...scope, ageMin: 0, ageMax: 120 }

  it('reads age=18-70, and age=all as the full range', () => {
    expect(readUrlState('?age=18-70', ages)).toEqual({ ageMin: 18, ageMax: 70 })
    expect(readUrlState('?age=all', ages)).toEqual({ ageMin: 0, ageMax: 120 })
    expect(readUrlState('?age=70-18', ages)).toEqual({ ageMin: 18, ageMax: 70 })
  })

  it('ignores malformed ranges and clamps to the bounds', () => {
    expect(readUrlState('?age=old', ages)).toEqual({})
    expect(readUrlState('?age=18-', ages)).toEqual({})
    expect(readUrlState('?age=10-200', ages)).toEqual({ ageMin: 10, ageMax: 120 })
  })

  it('writes the range, or all for the full range', () => {
    const base = { country: 'Q212', type: 'homicide', activity: 'all', knownOnly: true, from: 1900, to: 2026 }
    expect(writeUrlState({ ...base, ageMin: 18, ageMax: 70 }, '', ages).get('age')).toBe('18-70')
    expect(writeUrlState({ ...base, ageMin: 0, ageMax: 120 }, '', ages).get('age')).toBe('all')
  })
})

describe('country codes in the URL', () => {
  it('reads web-domain country codes, in any case', () => {
    expect(readUrlState('?country=ru', scope)).toEqual({ country: 'Q159' })
    expect(readUrlState('?countries=ua,RU,xx', scope)).toEqual({ loaded: ['Q212', 'Q159'] })
  })

  it('still reads QIDs, so older links keep working, without counting a country twice', () => {
    expect(readUrlState('?countries=Q212,ru,ua&country=Q159', scope)).toEqual({ loaded: ['Q212', 'Q159'], country: 'Q159' })
  })

  it('writes codes, and the QID for a country without a code', () => {
    const base = { country: 'Q212', type: 'homicide', activity: 'all', knownOnly: true, from: 1900, to: 2026 }
    expect(writeUrlState({ ...base, loaded: ['Q212', 'Q159', 'Q999'] }, '', { codes }).get('countries')).toBe('ua,ru,Q999')
  })
})

describe('loaded countries in the URL', () => {
  it('reads a comma-separated list of known countries, in the given order, once each', () => {
    expect(readUrlState('?countries=Q159,q212,Q159,Q1', scope)).toEqual({ loaded: ['Q159', 'Q212'] })
    expect(readUrlState('?countries=Q1', scope)).toEqual({})
    expect(readUrlState('?countries=', scope)).toEqual({})
  })

  it('writes the list when there is one', () => {
    const base = { country: 'Q212', type: 'homicide', activity: 'all', knownOnly: true, from: 1900, to: 2026 }
    expect(writeUrlState({ ...base, loaded: ['Q212', 'Q159'] }, '').get('countries')).toBe('Q212,Q159')
    expect(writeUrlState(base, '').has('countries')).toBe(false)
  })
})
