import { describe, it, expect } from 'vitest'
import { hasValue, buildItemClaim, buildTimeClaim, buildReference, buildQualifier, birthFromAge, deathTime, QUALIFIERS, editSummary, itemValues, timeValues, editPreview, parseDate, EDITABLE, isDateProperty } from './claims.js'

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

describe('birthFromAge', () => {
  const day = (d) => ({ time: `+${d}T00:00:00Z`, precision: 11 })

  it('gives the birth range and its most likely year from a day of death and an age', () => {
    const b = birthFromAge(day('2020-06-01'), 50)
    expect(b.earliest).toEqual({ time: '+1969-06-02T00:00:00Z', precision: 11, label: '1969-06-02' })
    expect(b.latest).toEqual({ time: '+1970-06-01T00:00:00Z', precision: 11, label: '1970-06-01' })
    expect(b.value).toEqual({ time: '+1969-00-00T00:00:00Z', precision: 9, label: '1969' }) // 213 days in 1969, 152 in 1970
  })

  it('widens the range when the death is known to the month or the year only', () => {
    const month = birthFromAge({ time: '+2020-06-00T00:00:00Z', precision: 10 }, 50)
    expect([month.earliest.label, month.latest.label, month.value.label]).toEqual(['1969-06-02', '1970-06-30', '1969'])
    const year = birthFromAge({ time: '+2020-00-00T00:00:00Z', precision: 9 }, 50)
    expect([year.earliest.label, year.latest.label, year.value.label]).toEqual(['1969-01-02', '1970-12-31', '1970'])
  })

  it('handles a death on 29 February', () => {
    const b = birthFromAge(day('2020-02-29'), 50)
    expect([b.earliest.label, b.latest.label]).toEqual(['1969-03-01', '1970-02-28'])
  })

  it('refuses a missing or imprecise death date and an impossible age', () => {
    expect(birthFromAge(null, 50)).toBeNull()
    expect(birthFromAge({ time: '+2020-00-00T00:00:00Z', precision: 8 }, 50)).toBeNull() // decade
    for (const age of [-1, 131, 50.5, NaN]) expect(birthFromAge(day('2020-06-01'), age)).toBeNull()
  })
})

describe('deathTime', () => {
  it('reads the best-ranked date of death', () => {
    const t = (time, precision, rank) => ({ rank, mainsnak: { snaktype: 'value', datavalue: { value: { time, precision } } } })
    const entity = { claims: { P570: [t('+2019-00-00T00:00:00Z', 9, 'normal'), t('+2020-06-01T00:00:00Z', 11, 'preferred')] } }
    expect(deathTime(entity)).toEqual({ time: '+2020-06-01T00:00:00Z', precision: 11 })
    expect(deathTime({ claims: {} })).toBeNull()
  })
})

describe('buildQualifier', () => {
  it('adds a date or an item qualifier to a date of birth statement', () => {
    const date = buildQualifier({ claim: 'Q1$abc', property: 'P1319', value: { time: '+1969-06-02T00:00:00Z', precision: 11 }, token: 't' })
    expect(date).toMatchObject({ action: 'wbsetqualifier', claim: 'Q1$abc', property: 'P1319', snaktype: 'value', token: 't' })
    expect(JSON.parse(date.value)).toMatchObject({ time: '+1969-06-02T00:00:00Z', precision: 11, calendarmodel: 'http://www.wikidata.org/entity/Q1985727' })
    const circa = buildQualifier({ claim: 'Q1$abc', property: 'P1480', value: 'Q5727902', token: 't' })
    expect(JSON.parse(circa.value)).toEqual({ 'entity-type': 'item', 'numeric-id': 5727902 })
  })

  it('refuses other qualifiers', () => {
    expect(QUALIFIERS).toEqual({ P569: ['P1319', 'P1326', 'P1480'] })
    expect(() => buildQualifier({ claim: 'Q1$abc', property: 'P31', value: 'Q5', token: 't' })).toThrow()
  })
})

describe('editPreview of an estimated birth', () => {
  it('states the range and the qualifiers', () => {
    const b = birthFromAge({ time: '+2020-06-01T00:00:00Z', precision: 11 }, 50)
    expect(editPreview({ name: 'Ivan', qid: 'Q42', property: 'P569', value: { ...b.value, estimate: b }, referenceUrl: '' })).toBe(
      'Ivan (Q42): date of birth = 1969 (circa; earliest date 1969-06-02, latest date 1970-06-01), without reference.',
    )
  })
})
