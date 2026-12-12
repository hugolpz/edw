import { describe, it, expect } from 'vitest'
import { readUrlState, writeUrlState, typeSlug } from './urlState.js'

const scope = {
  countries: ['Q212', 'Q159'],
  types: ['disease', 'suicide', 'homicide', 'war & execution', 'transport accident'],
  activities: ['business', 'politics', 'journalism', 'other'],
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
    expect(writeUrlState(state, '').toString()).toBe('country=Q212&type=war-execution&activity=all&among=recorded&from=1990&to=2026')
  })

  it('keeps unrelated parameters such as the view', () => {
    expect(writeUrlState({ ...state, knownOnly: false }, '?view=investigator&country=Q159').toString()).toBe(
      'view=investigator&country=Q212&type=war-execution&activity=all&among=all&from=1990&to=2026',
    )
  })

  it('reads back what it writes', () => {
    expect(readUrlState(`?${writeUrlState(state, '')}`, scope)).toEqual(state)
  })
})
