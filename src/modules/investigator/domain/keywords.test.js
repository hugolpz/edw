import { describe, it, expect } from 'vitest'
import { keywordContexts, countHits, DEFAULT_KEYWORDS } from './keywords.js'

const text = 'In 2008 the banker was found dead at his dacha. Police said he died of a gunshot wound; the family disputed the suicide finding for years.'

describe('keywordContexts', () => {
  it('returns each hit with up to twelve words before and after, within its sentence', () => {
    const [hit] = keywordContexts(text, ['gunshot'])
    expect(hit.keyword).toBe('gunshot')
    expect(hit.match).toBe('gunshot')
    expect(hit.before).toBe('Police said he died of a') // the sentence starts at "Police"
    expect(hit.after).toBe('wound; the family disputed the suicide finding for years.')
  })

  it('stops at twelve words in a long sentence', () => {
    const long = `${'a '.repeat(20)}died ${'b '.repeat(20)}`
    const [hit] = keywordContexts(long, ['died'])
    expect(hit.before.split(' ')).toHaveLength(12)
    expect(hit.after.split(' ')).toHaveLength(12)
    expect([hit.cutBefore, hit.cutAfter]).toEqual([true, true])
  })

  it('says when the context is not cut (the whole sentence is shown)', () => {
    const [hit] = keywordContexts(text, ['gunshot'])
    expect([hit.cutBefore, hit.cutAfter]).toEqual([false, false])
  })

  it('matches word beginnings, ignoring case and punctuation', () => {
    expect(keywordContexts(text, ['Suicid']).map((h) => h.match)).toEqual(['suicide'])
    expect(keywordContexts(text, ['police']).map((h) => h.match)).toEqual(['Police'])
  })

  it('matches phrases of several words', () => {
    const [hit] = keywordContexts(text, ['found dead'])
    expect(hit.match).toBe('found dead')
    expect(hit.before).toBe('In 2008 the banker was')
    expect(hit.after).toBe('at his dacha.')
  })

  it('honours a custom window and returns hits in text order', () => {
    const hits = keywordContexts(text, ['suicide', 'died'], { window: 2 })
    expect(hits.map((h) => h.keyword)).toEqual(['died', 'suicide'])
    expect(hits[0].before).toBe('said he')
  })

  it('does not cut sentences at initials or common abbreviations', () => {
    const [hit] = keywordContexts('The minister A. I. Petrov died in Moscow. Dr. Ivanov signed the report.', ['died'])
    expect(hit.before).toBe('The minister A. I. Petrov')
    expect(hit.after).toBe('in Moscow.')
    const [ru] = keywordContexts('Умер в 2008 г. в Москве. Похоронен там же.', ['умер'])
    expect(ru.after).toBe('в 2008 г. в Москве.')
  })

  it('treats a line break as the end of a sentence', () => {
    const [hit] = keywordContexts('Career\nHe died in 2001', ['died'])
    expect(hit.before).toBe('He')
  })

  it('ends sentences at non-Latin punctuation marks', () => {
    const cases = [
      ['पुलिस आई। वह died गया। फिर', 'वह', 'गया।'], // Devanagari danda
      ['قال؟ ثم died هنا؟ بعد', 'ثم', 'هنا؟'], // Arabic question mark
      ['Ի՞նչ։ Նա died այստեղ։ Հետո', 'Նա', 'այստեղ։'], // Armenian full stop
      ['Πού\u037E Εκεί died τότε\u037E Μετά', 'Εκεί', 'τότε\u037E'], // Greek question mark, written as U+037E (Unicode normalization turns it into ';', which cannot end a sentence)
      ['ተናገረ። እሱ died ነው። ከዚያ', 'እሱ', 'ነው።'], // Ethiopic full stop
    ]
    for (const [sentence, before, after] of cases) {
      const [hit] = keywordContexts(sentence, ['died'])
      expect([hit.before, hit.after]).toEqual([before, after])
    }
  })

  it('splits at full-width marks even without a following space', () => {
    const [hit] = keywordContexts('Earlier news。He died at home！Later report', ['died'])
    expect(hit.before).toBe('He')
    expect(hit.after).toBe('at home！')
  })

  it('does not match a phrase across two sentences', () => {
    expect(keywordContexts('He was found. Dead leaves fell.', ['found dead'])).toEqual([])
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
