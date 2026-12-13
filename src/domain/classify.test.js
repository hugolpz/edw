import { describe, it, expect } from 'vitest'
import { activityGroup, typeFromIcd, causeType, deathType } from './classify.js'

describe('activityGroup', () => {
  it('maps business occupations to business', () => {
    expect(activityGroup(['Q43845'])).toBe('business') // businessperson
    expect(activityGroup(['Q806798'])).toBe('business') // banker
  })

  it('maps politics occupations to politics', () => {
    expect(activityGroup(['Q82955'])).toBe('politics') // politician
    expect(activityGroup(['Q193391'])).toBe('politics') // diplomat
  })

  it('maps journalism occupations to journalism', () => {
    expect(activityGroup(['Q1930187'])).toBe('journalism') // journalist
    expect(activityGroup(['Q164236'])).toBe('journalism') // war correspondent
  })

  it('maps environmentalists and indigenous leaders to activism', () => {
    expect(activityGroup(['Q3578589'])).toBe('activism') // environmentalist
    expect(activityGroup(['Q62933979'])).toBe('activism') // indigenous leader
  })

  it('prefers business, then politics, then journalism, then activism', () => {
    expect(activityGroup(['Q1930187', 'Q82955'])).toBe('politics')
    expect(activityGroup(['Q82955', 'Q43845'])).toBe('business')
    expect(activityGroup(['Q3578589', 'Q1930187'])).toBe('journalism')
  })

  it('falls back to other', () => {
    expect(activityGroup(['Q33999'])).toBe('other') // actor
    expect(activityGroup([])).toBe('other')
  })
})

describe('typeFromIcd', () => {
  it('maps chapters A to R to disease', () => {
    expect(typeFromIcd('I21')).toBe('disease')
    expect(typeFromIcd('C00-C97')).toBe('disease')
    expect(typeFromIcd('U07.1')).toBe('disease') // COVID-19
  })

  it('maps R99 to undetermined', () => {
    expect(typeFromIcd('R99')).toBe('undetermined')
  })

  it('maps external causes by code range', () => {
    expect(typeFromIcd('V89.9')).toBe('transport accident')
    expect(typeFromIcd('W19')).toBe('other accident')
    expect(typeFromIcd('X33')).toBe('other accident')
    expect(typeFromIcd('X60')).toBe('suicide')
    expect(typeFromIcd('X84')).toBe('suicide')
    expect(typeFromIcd('X95')).toBe('homicide')
    expect(typeFromIcd('Y20')).toBe('undetermined')
    expect(typeFromIcd('Y35.5')).toBe('war & execution')
  })

  it('treats injuries without intent (S, T) as accidents, as ICD coding rules do', () => {
    expect(typeFromIcd('T75.1')).toBe('other accident') // drowning
    expect(typeFromIcd('S06')).toBe('other accident')
  })

  it('returns null for codes it cannot read', () => {
    expect(typeFromIcd('Z99')).toBeNull()
    expect(typeFromIcd('')).toBeNull()
  })
})

describe('causeType', () => {
  it('applies explicit rules before ICD codes', () => {
    expect(causeType({ id: 'Q2140674', icd: ['X95', 'T14.1'], parents: [] })).toEqual({
      type: 'undetermined',
      rule: 'explicit',
    }) // gunshot wound: intent unknown
    expect(causeType({ id: 'Q3739104', icd: [], parents: [] }).type).toBe('disease') // natural causes
  })

  it('overrides misleading ICD codes and parents found in the data', () => {
    expect(causeType({ id: 'Q275466', icd: ['T79.1', 'I74'], parents: [] }).type).toBe('disease') // embolism
    expect(causeType({ id: 'Q1145328', icd: [], parents: ['execution method'] }).type).toBe('undetermined') // strangling
  })

  it('uses the first readable ICD-10 code', () => {
    expect(causeType({ id: 'Qx', icd: ['Z99', 'I21'], parents: [] })).toEqual({ type: 'disease', rule: 'icd I21' })
  })

  it('falls back to keywords in the parent classes', () => {
    expect(causeType({ id: 'Qx', icd: [], parents: ['aviation accident'] })).toEqual({
      type: 'transport accident',
      rule: 'parent "aviation accident"',
    })
    expect(causeType({ id: 'Qx', icd: [], parents: ['type of disease', 'neoplasm'] }).type).toBe('disease')
    expect(causeType({ id: 'Qx', icd: [], parents: ['homicide', 'punishment'] }).type).toBe('homicide')
  })

  it('is undetermined when nothing matches', () => {
    expect(causeType({ id: 'Qx', icd: [], parents: ['extraordinary court'] })).toEqual({
      type: 'undetermined',
      rule: 'no match',
    })
  })
})

describe('deathType', () => {
  const types = { Q12078: 'disease', Q9687: 'transport accident', Q2140674: 'undetermined', Q10737: 'suicide' }

  it('is unknown when cause and manner are missing', () => {
    expect(deathType({ causes: [], manners: [] }, types)).toBe('unknown')
  })

  it('uses the type of the cause or manner', () => {
    expect(deathType({ causes: ['Q12078'], manners: [] }, types)).toBe('disease')
    expect(deathType({ causes: [], manners: ['Q10737'] }, types)).toBe('suicide')
  })

  it('lets the more specific external type win', () => {
    expect(deathType({ causes: ['Q2140674'], manners: ['Q10737'] }, types)).toBe('suicide')
    expect(deathType({ causes: ['Q12078', 'Q9687'], manners: [] }, types)).toBe('transport accident')
  })

  it('treats a cause missing from the table as undetermined', () => {
    expect(deathType({ causes: ['Qunlisted'], manners: [] }, types)).toBe('undetermined')
  })
})
