import { describe, it, expect } from 'vitest'
import { parseKeywords, formatKeywordPage, normalizeKeywords } from './keywordPage.js'

describe('normalizeKeywords', () => {
  it('trims, lowercases, removes duplicates and empty entries', () => {
    expect(normalizeKeywords([' Suicide', 'suicide', '', 'heart attack '])).toEqual(['suicide', 'heart attack'])
  })
})

describe('keyword page', () => {
  it('writes a readable list and reads it back', () => {
    const text = formatKeywordPage(['suicide', 'fell from a window'])
    expect(text).toContain('* suicide\n* fell from a window')
    expect(parseKeywords(text)).toEqual(['suicide', 'fell from a window'])
  })

  it('reads list items only, ignoring other text the user added', () => {
    expect(parseKeywords('Notes here\n* poison\n** nested\n*  shot \n')).toEqual(['poison', 'shot'])
  })
})
