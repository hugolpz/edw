// Wikimedia OAuth 2.0 (confidential consumer) for the Investigator, adapted
// from CategoryDownloader. The client secret and the refresh token (httpOnly
// cookie) stay on the server; the browser only holds a short-lived access token.
// Disabled when the client id, the secret or the callback URL is missing:
// /auth/config then answers { enabled: false } and the site stays read-only.
const TOKEN_URL = 'https://meta.wikimedia.org/w/rest.php/oauth2/access_token'
const COOKIE = 'edw_rt'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90

const getCookie = (req, name) =>
  (req.headers.cookie ?? '')
    .split(/;\s*/)
    .map((p) => p.split('='))
    .find(([k]) => k === name)?.[1]

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > 16_384) throw Object.assign(new Error('body too large'), { status: 413 })
    chunks.push(c)
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}
}

/**
 * OAuth settings from the environment. The public values may also use the
 * VITE_ names of the other WikiTools; the secret is read only from
 * OAUTH_CLIENT_SECRET, since Vite would put any VITE_ value in the browser bundle.
 */
export function oauthSettings(env) {
  const clientId = env.OAUTH_CLIENT_ID || env.VITE_OAUTH_CLIENT_ID
  const clientSecret = env.OAUTH_CLIENT_SECRET
  const redirectUri = env.OAUTH_REDIRECT_URI || env.VITE_OAUTH_REDIRECT_URI
  return { clientId, clientSecret, redirectUri, enabled: !!(clientId && clientSecret && redirectUri) }
}

export function createAuth({ env, json, requestedWith }) {
  const { clientId, clientSecret, redirectUri, enabled } = oauthSettings(env)
  const secure = env.INSECURE_COOKIES ? '' : '; Secure'
  const refreshCookie = (value, maxAge) => `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/auth${secure}; Max-Age=${maxAge}`

  async function tokenRequest(params) {
    const r = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
    })
    const body = await r.json().catch(() => ({}))
    return { ok: r.ok && !!body.access_token, body }
  }

  function sendTokens(res, body) {
    const headers = body.refresh_token ? { 'Set-Cookie': refreshCookie(body.refresh_token, COOKIE_MAX_AGE) } : {}
    json(res, 200, { access_token: body.access_token, expires_in: body.expires_in }, headers)
  }

  async function handleAuth(req, res, path) {
    if (req.method === 'GET' && path === '/auth/config') {
      return json(res, 200, enabled ? { enabled, clientId, redirectUri } : { enabled })
    }
    if (!enabled) return json(res, 404, { error: 'login_disabled' })
    // A custom header forces a CORS preflight, so other sites cannot call these endpoints.
    if (req.method !== 'POST' || req.headers['x-requested-with'] !== requestedWith) return json(res, 403, { error: 'forbidden' })
    if (path === '/auth/token') {
      const { code, code_verifier } = await readBody(req)
      if (!code || !code_verifier) return json(res, 400, { error: 'missing parameters' })
      const { ok, body } = await tokenRequest({ grant_type: 'authorization_code', code, code_verifier, redirect_uri: redirectUri })
      if (!ok) console.warn(`login refused by Wikimedia: ${body.error ?? 'no token'} ${body.message ?? body.hint ?? ''}`.trim())
      return ok ? sendTokens(res, body) : json(res, 401, { error: body.error ?? 'token_exchange_failed' })
    }
    if (path === '/auth/refresh') {
      const rt = getCookie(req, COOKIE)
      if (!rt) return json(res, 401, { error: 'no_session' })
      const { ok, body } = await tokenRequest({ grant_type: 'refresh_token', refresh_token: rt })
      if (!ok) {
        console.warn(`session refresh refused by Wikimedia: ${body.error ?? 'no token'}`)
        return json(res, 401, { error: body.error ?? 'refresh_failed' }, { 'Set-Cookie': refreshCookie('', 0) })
      }
      return sendTokens(res, body)
    }
    if (path === '/auth/logout') return json(res, 200, { ok: true }, { 'Set-Cookie': refreshCookie('', 0) })
    return json(res, 404, { error: 'not_found' })
  }

  return { enabled, handleAuth }
}
