import { describe, it, expect } from 'vitest'
import { hasValue, buildItemClaim, buildTimeClaim, buildReference, editSummary, itemValues, timeValues, editPreview, parseDate, EDITABLE, isDateProperty } from './claims.js'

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

describe('more editable properties', () => {
  it('covers gender, ethnic group and date of birth', () => {
    expect(Object.keys(EDITABLE)).toEqual(['P509', 'P1196', 'P21', 'P172', 'P569'])
    expect(isDateProperty('P569')).toBe(true)
    expect(isDateProperty('P21')).toBe(false)
    expect(buildItemClaim({ qid: 'Q1', property: 'P21', value: 'Q6581097' }).property).toBe('P21')
    expect(() => buildItemClaim({ qid: 'Q1', property: 'P569', value: 'Q1' })).toThrow('date')
  })
})

describe('parseDate', () => {
  it('reads a day, a month or a year, as Wikidata times', () => {
    expect(parseDate('1950-03-04')).toEqual({ time: '+1950-03-04T00:00:00Z', precision: 11, label: '1950-03-04' })
    expect(parseDate(' 1950-03 ')).toEqual({ time: '+1950-03-00T00:00:00Z', precision: 10, label: '1950-03' })
    expect(parseDate('1950')).toEqual({ time: '+1950-00-00T00:00:00Z', precision: 9, label: '1950' })
  })
  it('refuses impossible or future dates', () => {
    expect(parseDate('1950-13-01')).toBe(null)
    expect(parseDate('1950-02-30')).toBe(null)
    expect(parseDate('March 1950')).toBe(null)
    expect(parseDate('2999')).toBe(null)
  })
})

describe('buildTimeClaim', () => {
  it('adds a Gregorian date with its precision', () => {
    const call = buildTimeClaim({ qid: 'Q42', property: 'P569', value: parseDate('1950-03'), baserevid: 7, summary: 's', token: 't' })
    expect(call).toMatchObject({ action: 'wbcreateclaim', entity: 'Q42', property: 'P569', snaktype: 'value', baserevid: '7' })
    expect(JSON.parse(call.value)).toEqual({ time: '+1950-03-00T00:00:00Z', timezone: 0, before: 0, after: 0, precision: 10, calendarmodel: 'http://www.wikidata.org/entity/Q1985727' })
  })
  it('only for date properties', () => expect(() => buildTimeClaim({ qid: 'Q42', property: 'P21', value: parseDate('1950') })).toThrow('date'))
})

describe('timeValues', () => {
  it('shows dates at their precision', () => {
    const entity = { claims: { P569: [
      { rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { value: { time: '+1950-03-04T00:00:00Z', precision: 11 } } } },
      { rank: 'deprecated', mainsnak: { snaktype: 'value', datavalue: { value: { time: '+1951-00-00T00:00:00Z', precision: 9 } } } },
      { rank: 'normal', mainsnak: { snaktype: 'somevalue' } },
    ] } }
    expect(timeValues(entity, 'P569')).toEqual([
      { qid: null, rank: 'normal', label: '1950-03-04' },
      { qid: null, rank: 'normal', unknown: true },
      { qid: null, rank: 'deprecated', label: '1951' },
    ])
  })
})

describe('editPreview of a date', () => {
  it('names the date without an item id', () => {
    expect(editPreview({ name: 'Ivan', qid: 'Q42', property: 'P569', value: parseDate('1950'), referenceUrl: '' })).toBe('Ivan (Q42): date of birth = 1950, without reference.')
  })
})
