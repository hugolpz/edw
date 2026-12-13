// POST /api/wiki { host, params }: relays a call to Wikidata or Meta as the
// logged-in user (bearer token from the browser). A fixed allow-list keeps it
// from being an open proxy: edit tokens, user info, new statements of the
// properties the edit form offers, their references, the qualifiers of an
// estimated date of birth, and the user's own User:<name>/edw page.
import { EDITABLE, QUALIFIERS } from '../src/modules/wikiedits/data/claims.js'

/** Wikidata properties the Investigator may add: the ones its edit form offers (one list, in claims.js). */
export const EDITABLE_PROPERTIES = Object.keys(EDITABLE)
const WIKIDATA = 'www.wikidata.org'
const META = 'meta.wikimedia.org'
export const HOSTS = [WIKIDATA, META]

/** May a qualifier `qualifier` go on a statement of `statement`? (date of birth: earliest, latest, circa) */
export const qualifierAllowed = (statement, qualifier) => !!QUALIFIERS[statement]?.includes(qualifier)
const QUALIFIER_PROPERTIES = Object.values(QUALIFIERS).flat()

const isQuery = (p) =>
  p.action === 'query' && ((p.meta === 'tokens' && p.type === 'csrf') || p.meta === 'userinfo')

/**
 * Is this call allowed? `userName` is the name Wikimedia gives for the token
 * (looked up by the server, never taken from the browser).
 */
export function allowedCall(host, params, userName = null) {
  if (!HOSTS.includes(host) || !params) return false
  if (isQuery(params)) return true
  if (host === WIKIDATA) {
    if (params.action === 'wbcreateclaim' || params.action === 'wbsetreference') {
      return EDITABLE_PROPERTIES.includes(params.property)
    }
    // The statement's own property is checked against Wikidata before relaying (see handleRelay).
    if (params.action === 'wbsetqualifier') return QUALIFIER_PROPERTIES.includes(params.property)
    return false
  }
  return params.action === 'edit' && !!userName && params.title === `User:${userName}/edw`
}

async function readJson(req, limit = 32_768) {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > limit) throw Object.assign(new Error('body too large'), { status: 413 })
    chunks.push(c)
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}
}

async function wikiCall(host, params, authorization, userAgent) {
  return fetch(`https://${host}/w/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: authorization, 'User-Agent': userAgent },
    body: new URLSearchParams({ ...params, format: 'json' }),
  })
}

/** The user name behind a bearer token, from Meta; null if the token is not valid. */
async function userNameOf(authorization, userAgent) {
  const r = await wikiCall(META, { action: 'query', meta: 'userinfo' }, authorization, userAgent)
  const name = (await r.json().catch(() => ({})))?.query?.userinfo?.name
  return name && !/^\d+\.\d+|:/.test(name) ? name : null // anonymous answers carry an IP
}

export function createRelay({ json, requestedWith, userAgent }) {
  return async function handleRelay(req, res) {
    if (req.method !== 'POST' || req.headers['x-requested-with'] !== requestedWith) return json(res, 403, { error: 'forbidden' })
    const authorization = req.headers.authorization
    if (!authorization?.startsWith('Bearer ')) return json(res, 401, { error: 'no_token' })
    const { host, params } = await readJson(req)
    // `property` is only a hint for the allow-list; Wikimedia does not need it on wbsetreference.
    const { property, ...sent } = params ?? {}
    const userName = host === META && params?.action === 'edit' ? await userNameOf(authorization, userAgent) : null
    if (!allowedCall(host, params, userName)) return json(res, 400, { error: 'call_not_allowed' })
    if (params.action === 'wbsetreference') {
      // The statement id names the item and property; check the property is the one announced.
      const statement = await statementProperty(sent.statement, userAgent)
      if (statement !== property) return json(res, 400, { error: 'call_not_allowed' })
    }
    if (params.action === 'wbsetqualifier') {
      // `claim` names the statement: only a date of birth takes these qualifiers.
      if (!qualifierAllowed(await statementProperty(params.claim, userAgent), params.property)) return json(res, 400, { error: 'call_not_allowed' })
    }
    // `property` is part of the call itself for new statements and qualifiers; a hint otherwise.
    const up = await wikiCall(host, ['wbcreateclaim', 'wbsetqualifier'].includes(params.action) ? params : sent, authorization, userAgent)
    res.writeHead(up.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(Buffer.from(await up.arrayBuffer()))
  }
}

/** Property of a Wikidata statement, from its id ("Q1$uuid"); null if not found. */
async function statementProperty(id, userAgent) {
  if (!/^Q\d+\$[\w-]+$/i.test(id ?? '')) return null
  const url = `https://${WIKIDATA}/w/api.php?${new URLSearchParams({ action: 'wbgetclaims', claim: id, format: 'json' })}`
  const claims = (await (await fetch(url, { headers: { 'User-Agent': userAgent } })).json().catch(() => ({})))?.claims ?? {}
  return Object.keys(claims)[0] ?? null
}
