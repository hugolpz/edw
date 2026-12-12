import { describe, it, expect } from 'vitest'
import { hasValue, buildItemClaim, buildReference, editSummary, itemValues, editPreview } from './claims.js'

const claim = (rank, id) => ({ rank, mainsnak: { snaktype: 'value', datavalue: { value: { id } } } })

describe('hasValue', () => {
  it('sees a usable statement and ignores deprecated or empty ones', () => {
    expect(hasValue({ claims: { P509: [claim('normal', 'Q12152')] } }, 'P509')).toBe(true)
    expect(hasValue({ claims: { P509: [claim('deprecated', 'Q12152')] } }, 'P509')).toBe(false)
    expect(hasValue({ claims: { P509: [{ rank: 'normal', mainsnak: { snaktype: 'somevalue' } }] } }, 'P509')).toBe(false)
    expect(hasValue({ claims: {} }, 'P509')).toBe(false)
  })
})

describe('buildItemClaim', () => {
  it('builds a wbcreateclaim call with an item value', () => {
    const call = buildItemClaim({ qid: 'Q42', property: 'P509', value: 'Q12152', baserevid: 7, summary: 's', token: 't' })
    expect(call).toEqual({
      action: 'wbcreateclaim',
      entity: 'Q42',
      property: 'P509',
      snaktype: 'value',
      value: JSON.stringify({ 'entity-type': 'item', 'numeric-id': 12152 }),
      baserevid: '7',
      summary: 's',
      token: 't',
    })
  })

  it('refuses ids that are not items and properties that cannot be edited', () => {
    expect(() => buildItemClaim({ qid: 'P1', property: 'P509', value: 'Q1' })).toThrow('item')
    expect(() => buildItemClaim({ qid: 'Q1', property: 'P509', value: 'cancer' })).toThrow('item')
    expect(() => buildItemClaim({ qid: 'Q1', property: 'P31', value: 'Q5' })).toThrow('property')
  })
})

describe('buildReference', () => {
  it('cites a URL with its retrieval date', () => {
    const call = buildReference({ statement: 'Q42$abc', property: 'P509', url: 'https://example.org/obituary', retrieved: '2026-12-12', token: 't' })
    expect(call.action).toBe('wbsetreference')
    expect(call.statement).toBe('Q42$abc')
    expect(call.property).toBe('P509')
    const snaks = JSON.parse(call.snaks)
    expect(snaks.P854[0].datavalue.value).toBe('https://example.org/obituary')
    expect(snaks.P813[0].datavalue.value.time).toBe('+2026-12-12T00:00:00Z')
    expect(snaks.P813[0].datavalue.value.precision).toBe(11)
  })

  it('refuses anything but an http(s) URL', () => {
    expect(() => buildReference({ statement: 'Q1$a', property: 'P509', url: 'javascript:alert(1)', retrieved: '2026-12-12' })).toThrow('URL')
  })
})

describe('editSummary', () => {
  it('names the property and the tool', () => {
    expect(editSummary('P509')).toBe('Add cause of death (Elite Mortality Watch investigator)')
  })
})

describe('itemValues', () => {
  it('lists the item values of a property, best rank first, deprecated last', () => {
    const entity = { claims: { P509: [claim('deprecated', 'Q1'), claim('normal', 'Q2'), claim('preferred', 'Q3')] } }
    expect(itemValues(entity, 'P509')).toEqual([
      { qid: 'Q3', rank: 'preferred' },
      { qid: 'Q2', rank: 'normal' },
      { qid: 'Q1', rank: 'deprecated' },
    ])
  })
  it('keeps "unknown value" statements, without a qid', () => {
    expect(itemValues({ claims: { P1196: [{ rank: 'normal', mainsnak: { snaktype: 'somevalue' } }] } }, 'P1196')).toEqual([{ qid: null, rank: 'normal', unknown: true }])
    expect(itemValues({ claims: {} }, 'P1196')).toEqual([])
  })
})

describe('editPreview', () => {
  it('says in one sentence what will be written', () => {
    expect(editPreview({ name: 'Ivan Petrov', qid: 'Q42', property: 'P509', value: { qid: 'Q12152', label: 'myocardial infarction' }, referenceUrl: 'https://b.com/obit', today: '2026-12-12' })).toBe(
      'Ivan Petrov (Q42): cause of death = myocardial infarction (Q12152), reference https://b.com/obit, retrieved 2026-12-12.',
    )
    expect(editPreview({ name: 'Ivan Petrov', qid: 'Q42', property: 'P1196', value: { qid: 'Q10737', label: 'suicide' }, referenceUrl: '' })).toBe(
      'Ivan Petrov (Q42): manner of death = suicide (Q10737), without reference.',
    )
  })
})
