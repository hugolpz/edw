import { describe, it, expect } from 'vitest'
import { poissonUpperP, poissonCI, funnelLimits, benjaminiHochberg, cusum } from './stats.js'

describe('poissonUpperP', () => {
  it('is the probability of at least o events when e are expected', () => {
    expect(poissonUpperP(5, 2)).toBeCloseTo(0.05265, 4)
  })

  it('is 1 for zero observed', () => {
    expect(poissonUpperP(0, 3)).toBe(1)
  })

  it('stays finite for large counts', () => {
    expect(poissonUpperP(1200, 1000)).toBeGreaterThan(0)
    expect(poissonUpperP(1200, 1000)).toBeLessThan(1e-6)
  })
})

describe('poissonCI', () => {
  it('gives the 95% interval of an observed count (Byar approximation)', () => {
    const [low, high] = poissonCI(10)
    expect(low).toBeCloseTo(4.79, 1)
    expect(high).toBeCloseTo(18.39, 1)
  })

  it('has a lower bound of 0 for zero observed', () => {
    expect(poissonCI(0)[0]).toBe(0)
    expect(poissonCI(0)[1]).toBeCloseTo(3.7, 0)
  })
})

describe('funnelLimits', () => {
  it('narrows around 1 as the expected count grows', () => {
    const [low10, high10] = funnelLimits(10)
    const [low100, high100] = funnelLimits(100)
    expect(low10).toBeLessThan(1)
    expect(high10).toBeGreaterThan(1)
    expect(high100 - low100).toBeLessThan(high10 - low10)
  })

  it('never goes below 0', () => {
    expect(funnelLimits(0.5)[0]).toBe(0)
  })
})

describe('benjaminiHochberg', () => {
  it('returns adjusted p-values in the input order', () => {
    const q = benjaminiHochberg([0.01, 0.04, 0.03, 0.2])
    expect(q[0]).toBeCloseTo(0.04)
    expect(q[1]).toBeCloseTo(0.0533, 3)
    expect(q[2]).toBeCloseTo(0.0533, 3)
    expect(q[3]).toBeCloseTo(0.2)
  })
})

describe('cusum', () => {
  it('accumulates standardized excess and finds the alarm and onset', () => {
    const points = [4, 4, 10, 10, 4].map((o) => ({ observed: o, expected: 4 }))
    const result = cusum(points, { k: 0.5, h: 4 })
    expect(result.values.map((v) => +v.toFixed(2))).toEqual([0, 0, 2.5, 5, 4.5])
    expect(result.alarm).toBe(3)
    expect(result.onset).toBe(2)
  })

  it('has no alarm without excess', () => {
    const points = [4, 3, 5].map((o) => ({ observed: o, expected: 4 }))
    expect(cusum(points).alarm).toBeNull()
  })
})
