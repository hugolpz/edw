import { describe, it, expect } from 'vitest'
import { oauthSettings } from './auth.mjs'

describe('oauthSettings', () => {
  it('reads the server names', () => {
    const s = oauthSettings({ OAUTH_CLIENT_ID: 'id', OAUTH_CLIENT_SECRET: 's', OAUTH_REDIRECT_URI: 'https://edw.toolforge.org/' })
    expect(s).toEqual({ clientId: 'id', clientSecret: 's', redirectUri: 'https://edw.toolforge.org/', enabled: true })
  })

  it('accepts the VITE_ names used by the other WikiTools for the public values', () => {
    const s = oauthSettings({
      VITE_OAUTH_CLIENT_ID: 'id',
      VITE_OAUTH_REDIRECT_URI: 'http://localhost:8079/oauth/wikimedia/success',
      OAUTH_CLIENT_SECRET: 's',
    })
    expect(s.clientId).toBe('id')
    expect(s.redirectUri).toBe('http://localhost:8079/oauth/wikimedia/success')
    expect(s.enabled).toBe(true)
  })

  it('prefers the server names when both are set', () => {
    expect(oauthSettings({ OAUTH_CLIENT_ID: 'a', VITE_OAUTH_CLIENT_ID: 'b' }).clientId).toBe('a')
  })

  it('stays disabled without a secret, and never reads a VITE_ secret', () => {
    expect(oauthSettings({ VITE_OAUTH_CLIENT_ID: 'id', VITE_OAUTH_REDIRECT_URI: 'x', OAUTH_CLIENT_SECRET: '' }).enabled).toBe(false)
    expect(oauthSettings({ VITE_OAUTH_CLIENT_ID: 'id', VITE_OAUTH_REDIRECT_URI: 'x', VITE_OAUTH_CLIENT_SECRET: 's' }).enabled).toBe(false)
  })
})
