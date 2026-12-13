import { describe, it, expect } from 'vitest'
import { ageBand, deathYear, inYears, inAges, clampAges, AGE_MIN, AGE_MAX, compare, compareMatrix, timeSeries } from './compare.js'

let id = 0
const rec = (country, deathType, age = 60, year = 2000) => ({
  id: `Q${++id}`,
  countries: [country],
  deathType,
  age,
  death: `${year}-01-01T00:00:00Z`,
})
const many = (n, ...args) => Array.from({ length: n }, () => rec(...args))

describe('ageBand', () => {
  it('groups ages at death into bands', () => {
    expect(ageBand(30)).toBe('<45')
    expect(ageBand(45)).toBe('45-54')
    expect(ageBand(64)).toBe('55-64')
    expect(ageBand(90)).toBe('85+')
    expect(ageBand(null)).toBe('age unknown')
  })
})

describe('deathYear and inYears', () => {
  it('reads the year of death and filters a year range', () => {
    const r = rec('Q1', 'disease', 60, 1999)
    expect(deathYear(r)).toBe(1999)
    expect(inYears(r, 1990, 1999)).toBe(true)
    expect(inYears(r, 2000, 2010)).toBe(false)
  })
})

describe('compare', () => {
  it('computes observed, expected from the reference mix, ratio and interval', () => {
    // target: 50 deaths, 20 suicides; reference: 100 deaths, 10 suicides -> expected 5
    const target = [...many(20, 'A', 'suicide'), ...many(30, 'A', 'disease')]
    const reference = [...many(10, 'B', 'suicide'), ...many(90, 'B', 'disease')]
    const result = compare(target, reference, 'suicide')
    expect(result.observed).toBe(20)
    expect(result.expected).toBeCloseTo(5)
    expect(result.ratio).toBeCloseTo(4)
    expect(result.ci[0]).toBeGreaterThan(1)
    expect(result.p).toBeLessThan(0.05)
  })

  it('standardizes by age band', () => {
    // all target deaths are young; only young reference deaths are suicides
    const target = many(10, 'A', 'disease', 30)
    const reference = [...many(5, 'B', 'suicide', 30), ...many(5, 'B', 'disease', 30), ...many(90, 'B', 'disease', 80)]
    expect(compare(target, reference, 'suicide').expected).toBeCloseTo(5)
  })

  it('leaves out unknown death types when knownOnly is set', () => {
    const target = [...many(2, 'A', 'suicide'), ...many(8, 'A', 'unknown')]
    const reference = [...many(10, 'B', 'suicide'), ...many(10, 'B', 'disease')]
    expect(compare(target, reference, 'suicide', { knownOnly: false }).expected).toBeCloseTo(5)
    expect(compare(target, reference, 'suicide', { knownOnly: true }).expected).toBeCloseTo(1)
  })

  it('marks results with too few expected deaths', () => {
    const result = compare(many(2, 'A', 'suicide'), many(100, 'B', 'disease'), 'suicide')
    expect(result.enough).toBe(false)
    expect(result.ratio).toBeNull()
  })
})

describe('compareMatrix', () => {
  it('compares each country with all other countries and adds adjusted p-values', () => {
    const records = [
      ...many(20, 'A', 'suicide'), ...many(80, 'A', 'disease'),
      ...many(10, 'B', 'suicide'), ...many(190, 'B', 'disease'),
    ]
    const cells = compareMatrix(records, ['A', 'B'], ['suicide', 'disease'])
    const aSuicide = cells.find((c) => c.country === 'A' && c.type === 'suicide')
    expect(aSuicide.observed).toBe(20)
    expect(aSuicide.expected).toBeCloseTo(5)
    expect(aSuicide.q).toBeGreaterThanOrEqual(aSuicide.p)
    expect(cells).toHaveLength(4)
  })
})

describe('timeSeries', () => {
  it('compares a country with the others in consecutive bins and runs CUSUM', () => {
    const records = []
    for (const year of [1990, 1995, 2000, 2005]) {
      const excess = year >= 2000
      records.push(...many(excess ? 30 : 5, 'A', 'suicide', 60, year), ...many(excess ? 70 : 95, 'A', 'disease', 60, year))
      records.push(...many(5, 'B', 'suicide', 60, year), ...many(95, 'B', 'disease', 60, year))
    }
    const series = timeSeries(records, 'A', 'suicide', { from: 1990, to: 2009, bin: 5 })
    expect(series.points.map((p) => p.start)).toEqual([1990, 1995, 2000, 2005])
    expect(series.points[0].observed).toBe(5)
    expect(series.points[2].observed).toBe(30)
    expect(series.points[2].flagged).toBe(true)
    expect(series.points[0].flagged).toBe(false)
    expect(series.onset).toBe(2000)
  })
})

describe('inAges', () => {
  it('keeps ages at death within the range, bounds included', () => {
    expect(inAges({ age: 18 }, 18, 70)).toBe(true)
    expect(inAges({ age: 70 }, 18, 70)).toBe(true)
    expect(inAges({ age: 71 }, 18, 70)).toBe(false)
    expect(inAges({ age: 17 }, 18, 70)).toBe(false)
  })

  it('always keeps people whose age is unknown', () => {
    expect(inAges({ age: null }, 18, 70)).toBe(true)
    expect(inAges({ age: undefined }, 18, 70)).toBe(true)
    expect(inAges({ age: null }, AGE_MIN, AGE_MAX)).toBe(true)
    expect(inAges({ age: 95 }, AGE_MIN, AGE_MAX)).toBe(true)
  })
})

describe('clampAges', () => {
  it('keeps a range within the bounds, lowest first', () => {
    expect(clampAges(18, 70)).toEqual([18, 70])
    expect(clampAges(70, 18)).toEqual([18, 70])
    expect(clampAges(-5, 300)).toEqual([AGE_MIN, AGE_MAX])
  })
  it('reads an empty or invalid box as the nearest bound', () => {
    expect(clampAges(NaN, 70)).toEqual([AGE_MIN, 70])
    expect(clampAges(18, NaN)).toEqual([18, AGE_MAX])
  })
})
