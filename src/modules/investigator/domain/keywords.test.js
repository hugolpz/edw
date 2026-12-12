import { describe, it, expect } from 'vitest'
import { keywordContexts, countHits, DEFAULT_KEYWORDS } from './keywords.js'

const text = 'In 2008 the banker was found dead at his dacha. Police said he died of a gunshot wound; the family disputed the suicide finding for years.'

describe('keywordContexts', () => {
  it('returns each hit with six words before and after', () => {
    const [hit] = keywordContexts(text, ['gunshot'])
    expect(hit.keyword).toBe('gunshot')
    expect(hit.match).toBe('gunshot')
    expect(hit.before).toBe('Police said he died of a')
    expect(hit.after).toBe('wound; the family disputed the suicide')
  })

  it('matches word beginnings, ignoring case and punctuation', () => {
    expect(keywordContexts(text, ['Suicid']).map((h) => h.match)).toEqual(['suicide'])
    expect(keywordContexts(text, ['police']).map((h) => h.match)).toEqual(['Police'])
  })

  it('matches phrases of several words', () => {
    const [hit] = keywordContexts(text, ['found dead'])
    expect(hit.match).toBe('found dead')
    expect(hit.before).toBe('In 2008 the banker was')
  })

  it('honours a custom window and returns hits in text order', () => {
    const hits = keywordContexts(text, ['suicide', 'died'], { window: 2 })
    expect(hits.map((h) => h.keyword)).toEqual(['died', 'suicide'])
    expect(hits[0].before).toBe('said he')
  })

  it('handles empty input', () => {
    expect(keywordContexts('', ['died'])).toEqual([])
    expect(keywordContexts(text, [])).toEqual([])
  })
})

describe('countHits', () => {
  it('counts hits per keyword', () => {
    expect(countHits(keywordContexts(text, ['died', 'suicide', 'poison']))).toEqual({ died: 1, suicide: 1 })
  })
})

describe('DEFAULT_KEYWORDS', () => {
  it('starts with words that announce a cause of death', () => {
    expect(DEFAULT_KEYWORDS).toContain('died')
    expect(DEFAULT_KEYWORDS).toContain('suicide')
  })
})
