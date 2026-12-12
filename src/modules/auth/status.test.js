import { describe, it, expect } from 'vitest'
import { loginStatus, readCallback } from './status.js'

describe('loginStatus', () => {
  it('is off when the server has no OAuth settings', () => {
    expect(loginStatus({ enabled: false, ready: true, loggedIn: false })).toBe('off')
  })
  it('is checking until the session is restored', () => {
    expect(loginStatus({ enabled: false, ready: false, loggedIn: false })).toBe('checking')
    expect(loginStatus({ enabled: true, ready: false, loggedIn: false })).toBe('checking')
  })
  it('is in or out once ready', () => {
    expect(loginStatus({ enabled: true, ready: true, loggedIn: true })).toBe('in')
    expect(loginStatus({ enabled: true, ready: true, loggedIn: false })).toBe('out')
  })
})

describe('readCallback', () => {
  it('reads the code and state Wikimedia sends back', () => {
    expect(readCallback('?code=abc&state=xyz')).toEqual({ code: 'abc', state: 'xyz' })
  })
  it('reads a refusal, with its description', () => {
    expect(readCallback('?error=access_denied&error_description=The+user+denied')).toEqual({ error: 'The user denied' })
    expect(readCallback('?error=invalid_request')).toEqual({ error: 'invalid_request' })
  })
  it('is null on ordinary pages', () => {
    expect(readCallback('?view=investigator')).toBeNull()
    expect(readCallback('')).toBeNull()
  })
})
