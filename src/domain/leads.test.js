import { describe, it, expect } from 'vitest'
import { leads, describeLead } from './leads.js'

const cell = (country, type, ratio, q, observed = 20, expected = 5) => ({
  country, type, ratio, q, observed, expected, enough: true, ci: [ratio * 0.6, ratio * 1.5],
})

describe('leads', () => {
  it('keeps significant excesses, strongest first', () => {
    const cells = [
      cell('A', 'suicide', 2, 0.01),
      cell('B', 'homicide', 3, 0.001),
      cell('C', 'disease', 0.5, 0.001), // a deficit is not a lead
      cell('D', 'suicide', 4, 0.2), // not significant
      { country: 'E', type: 'suicide', enough: false, ratio: null, q: null },
    ]
    expect(leads(cells).map((c) => c.country)).toEqual(['B', 'A'])
  })

  it('limits the number of leads', () => {
    const cells = [1, 2, 3, 4].map((i) => cell(`C${i}`, 'suicide', 1 + i, 0.01))
    expect(leads(cells, { max: 2 })).toHaveLength(2)
  })
})

describe('describeLead', () => {
  it('writes a sentence from the numbers only', () => {
    const text = describeLead(cell('Q159', 'homicide', 3.2, 0.001, 110, 34.4), { Q159: 'Russia' })
    expect(text).toBe('Russia: 110 homicide deaths where 34.4 were expected, 3.2× the other elites (95% CI 1.9–4.8).')
  })
})
