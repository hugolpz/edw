import { describe, it, expect } from 'vitest'
import { allowedCall, qualifierAllowed, EDITABLE_PROPERTIES } from './relay.mjs'
import { EDITABLE } from '../src/modules/wikiedits/data/claims.js'

const W = 'www.wikidata.org'
const M = 'meta.wikimedia.org'

describe('allowedCall', () => {
  it('allows token and user-info queries on Wikidata and Meta', () => {
    expect(allowedCall(W, { action: 'query', meta: 'tokens', type: 'csrf' })).toBe(true)
    expect(allowedCall(M, { action: 'query', meta: 'userinfo' })).toBe(true)
  })

  it('allows every property the edit form offers, and only those', () => {
    // The form (claims.js EDITABLE) and this allow-list must not drift apart:
    // a property missing here fails on save with "call_not_allowed".
    expect([...EDITABLE_PROPERTIES].sort()).toEqual(Object.keys(EDITABLE).sort())
  })

  it('allows new statements only for the editable properties', () => {
    for (const property of ['P509', 'P1196', 'P21', 'P172', 'P569']) {
      expect(allowedCall(W, { action: 'wbcreateclaim', property, entity: 'Q1' }), property).toBe(true)
      expect(allowedCall(W, { action: 'wbsetreference', statement: 'Q1$abc', property }), property).toBe(true)
    }
    expect(allowedCall(W, { action: 'wbcreateclaim', property: 'P31', entity: 'Q1' })).toBe(false)
  })

  it('allows references on a statement of an editable property only', () => {
    expect(allowedCall(W, { action: 'wbsetreference', statement: 'Q1$abc', property: 'P509' })).toBe(true)
    expect(allowedCall(W, { action: 'wbsetreference', statement: 'Q1$abc', property: 'P31' })).toBe(false)
  })

  it('allows only the date-of-birth qualifiers (earliest, latest, circa)', () => {
    for (const property of ['P1319', 'P1326', 'P1480']) expect(allowedCall(W, { action: 'wbsetqualifier', claim: 'Q1$abc', property }), property).toBe(true)
    expect(allowedCall(W, { action: 'wbsetqualifier', claim: 'Q1$abc', property: 'P31' })).toBe(false)
    expect(qualifierAllowed('P569', 'P1319')).toBe(true)
    expect(qualifierAllowed('P509', 'P1319')).toBe(false) // on a cause of death: refused
  })

  it('allows edits on Meta only to the user’s own /edw page', () => {
    expect(allowedCall(M, { action: 'edit', title: 'User:Yug/edw' }, 'Yug')).toBe(true)
    expect(allowedCall(M, { action: 'edit', title: 'User:Other/edw' }, 'Yug')).toBe(false)
    expect(allowedCall(M, { action: 'edit', title: 'User:Yug/edw' }, null)).toBe(false)
    expect(allowedCall(M, { action: 'edit', title: 'Main Page' }, 'Yug')).toBe(false)
  })

  it('refuses other wikis and other actions', () => {
    expect(allowedCall('en.wikipedia.org', { action: 'edit', title: 'User:Yug/edw' }, 'Yug')).toBe(false)
    expect(allowedCall(W, { action: 'wbeditentity' })).toBe(false)
    expect(allowedCall(W, { action: 'edit', title: 'User:Yug/edw' }, 'Yug')).toBe(false)
  })
})
