// Calls to Wikidata and Meta as the logged-in user go through our server
// (POST /api/wiki, see server/relay.mjs), which adds the User-Agent and checks
// each call against an allow-list. Anonymous reads go straight to the wikis.
export const WIKIDATA = 'www.wikidata.org'
export const META = 'meta.wikimedia.org'

export class AuthExpiredError extends Error {}
export class WikiError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code
  }
}

export async function relay(host, params, token) {
  const res = await fetch('/api/wiki', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Requested-With': 'EliteMortalityWatch',
    },
    body: JSON.stringify({ host, params }),
  })
  if (res.status === 401) throw new AuthExpiredError('Your session expired')
  const json = await res.json().catch(() => ({}))
  if (json.error?.code?.startsWith?.('mwoauth-')) throw new AuthExpiredError(json.error.info)
  if (!res.ok || json.error) {
    const info = typeof json.error === 'string' ? json.error : json.error?.info
    throw new WikiError(info ?? `Request failed (${res.status})`, json.error?.code)
  }
  return json
}

export const csrfToken = async (host, token) =>
  (await relay(host, { action: 'query', meta: 'tokens', type: 'csrf', formatversion: '2' }, token)).query.tokens.csrftoken

export async function fetchUserName(token) {
  const info = (await relay(META, { action: 'query', meta: 'userinfo', formatversion: '2' }, token)).query.userinfo
  if (!info || info.anon) throw new AuthExpiredError('Not logged in')
  return info.name
}

/** Anonymous GET on a wiki's Action API (CORS through origin=*). */
export async function readApi(host, params, { signal } = {}) {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params })
  const res = await fetch(`https://${host}/w/api.php?${query}`, { signal })
  if (!res.ok) throw new WikiError(`${host} answered ${res.status}`)
  return res.json()
}
