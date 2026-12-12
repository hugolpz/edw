import { describe, it, expect } from 'vitest'
import { allowedCall, EDITABLE_PROPERTIES } from './relay.mjs'

const W = 'www.wikidata.org'
const M = 'meta.wikimedia.org'

describe('allowedCall', () => {
  it('allows token and user-info queries on Wikidata and Meta', () => {
    expect(allowedCall(W, { action: 'query', meta: 'tokens', type: 'csrf' })).toBe(true)
    expect(allowedCall(M, { action: 'query', meta: 'userinfo' })).toBe(true)
  })

  it('allows new statements only for the editable properties', () => {
    expect(EDITABLE_PROPERTIES).toEqual(['P509', 'P1196'])
    expect(allowedCall(W, { action: 'wbcreateclaim', property: 'P509', entity: 'Q1' })).toBe(true)
    expect(allowedCall(W, { action: 'wbcreateclaim', property: 'P31', entity: 'Q1' })).toBe(false)
  })

  it('allows references on a statement of an editable property only', () => {
    expect(allowedCall(W, { action: 'wbsetreference', statement: 'Q1$abc', property: 'P509' })).toBe(true)
    expect(allowedCall(W, { action: 'wbsetreference', statement: 'Q1$abc', property: 'P31' })).toBe(false)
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
