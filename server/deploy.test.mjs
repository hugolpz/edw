import { describe, it, expect } from 'vitest'
import { checkEntries, sign, verifyRequest } from './deploy.mjs'

const entry = (name, type = '-') => `${type}rw-r--r-- u/g 10 2026-12-12 10:00 ${name}`
const required = [entry('dist/index.html'), entry('server/index.mjs'), entry('server/auth.mjs'), entry('server/relay.mjs')]

describe('checkEntries', () => {
  it('accepts the app, server and data-command folders', () => {
    const listing = [...required, entry('scripts/countries.js'), entry('src/domain/countries.json'), entry('queries/elites.rq'), entry('package.json')].join('\n')
    expect(checkEntries(listing)).toEqual({ ok: true })
  })

  it('refuses the data folders, so a deploy never overwrites the dataset', () => {
    expect(checkEntries([...required, entry('public/data/elites.json')].join('\n')).ok).toBe(false)
    expect(checkEntries([...required, entry('.env')].join('\n')).ok).toBe(false)
  })

  it('refuses symlinks and parent paths', () => {
    expect(checkEntries([...required, entry('dist/x', 'l')].join('\n')).ok).toBe(false)
    expect(checkEntries([...required, entry('dist/../../x')].join('\n')).ok).toBe(false)
  })
})

describe('verifyRequest', () => {
  const secret = 'x'.repeat(32)
  const body = Buffer.from('release')

  it('accepts a fresh, correctly signed upload', () => {
    const timestamp = String(Date.now())
    expect(verifyRequest({ secret, timestamp, signature: `sha256=${sign(secret, timestamp, body)}`, body }).ok).toBe(true)
  })

  it('refuses an old timestamp', () => {
    const timestamp = String(Date.now() - 10 * 60 * 1000)
    expect(verifyRequest({ secret, timestamp, signature: sign(secret, timestamp, body), body }).ok).toBe(false)
  })
})
