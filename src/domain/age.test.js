import { describe, it, expect } from 'vitest'
import { ageAtDeath, isEarlyDeath } from './age.js'

describe('ageAtDeath', () => {
  it('uses birth and death dates', () => {
    expect(ageAtDeath('1950-01-01', '2010-06-01')).toBe(60)
  })

  it('does not count a birthday that has not happened yet', () => {
    expect(ageAtDeath('1950-06-15', '2010-06-14')).toBe(59)
  })

  it('reads Wikidata dateTime values', () => {
    expect(ageAtDeath('1950-06-15T00:00:00Z', '2010-06-14T00:00:00Z')).toBe(59)
  })

  it('reads dates before year 1', () => {
    expect(ageAtDeath('-0100-07-12T00:00:00Z', '-0044-03-15T00:00:00Z')).toBe(55)
  })

  it('returns null for an unreadable date', () => {
    expect(ageAtDeath('t123', '2010-06-01')).toBeNull()
  })

  it('returns null when a date is missing', () => {
    expect(ageAtDeath(undefined, '2010-06-01')).toBeNull()
    expect(ageAtDeath('1950-01-01', null)).toBeNull()
  })
})

describe('isEarlyDeath', () => {
  it('is true below the cut-off age', () => {
    expect(isEarlyDeath('1950-01-01', '2010-06-01', 65)).toBe(true)
  })

  it('is false at or above the cut-off age', () => {
    expect(isEarlyDeath('1940-01-01', '2010-06-01', 65)).toBe(false)
  })

  it('is null when age is unknown', () => {
    expect(isEarlyDeath(null, '2010-06-01', 65)).toBeNull()
  })
})
