// Tiny dependency-free server for Toolforge: serves the built app (dist/) and
// the dataset (public/data/, written by the data commands, kept across deploys).
// POST /deploy installs a release signed by GitHub Actions (see DEPLOY.md).
// /auth/* (Wikimedia login) and POST /api/wiki (edits as the user) serve the
// Investigator; both are off until the OAuth settings are in .env.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_BODY_BYTES, installRelease, verifyRequest } from './deploy.mjs'
import { loadDotEnv } from './dotenv.mjs'
import { createAuth } from './auth.mjs'
import { createRelay } from './relay.mjs'

loadDotEnv(process.env.ENV_FILE ?? fileURLToPath(new URL('../.env', import.meta.url)))

const PORT = Number(process.env.PORT ?? 8080)
const APP_ROOT = fileURLToPath(new URL('../', import.meta.url))
const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const DATA = fileURLToPath(new URL('../public/data/', import.meta.url))
const DEPLOY_SECRET = process.env.DEPLOY_SECRET
const RELEASE = (() => {
  try {
    return JSON.parse(readFileSync(new URL('../dist/version.json', import.meta.url), 'utf8'))
  } catch {
    return { sha: 'dev' }
  }
})()
let deploying = false

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers })
  res.end(JSON.stringify(body))
}

const REQUESTED_WITH = 'EliteMortalityWatch'
// Wikimedia's User-Agent policy asks for a contact; browsers cannot set one, so the server does.
const USER_AGENT = `EliteMortalityWatch/0.3 (${process.env.CONTACT ?? 'https://edw.toolforge.org'}) node`
const auth = createAuth({ env: process.env, json, requestedWith: REQUESTED_WITH })
const relay = createRelay({ json, requestedWith: REQUESTED_WITH, userAgent: USER_AGENT })

async function readRaw(req, limit) {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > limit) throw Object.assign(new Error('body too large'), { status: 413 })
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

async function handleDeploy(req, res) {
  if (!DEPLOY_SECRET) return json(res, 404, { error: 'not_found' })
  if (deploying) return json(res, 409, { error: 'deploy_in_progress' })
  deploying = true
  try {
    const body = await readRaw(req, MAX_BODY_BYTES)
    const check = verifyRequest({
      secret: DEPLOY_SECRET,
      timestamp: req.headers['x-deploy-timestamp'],
      signature: req.headers['x-deploy-signature'],
      body,
    })
    if (!check.ok) {
      console.warn(`deploy refused: ${check.reason}`)
      return json(res, 401, { error: 'unauthorized' })
    }
    await installRelease(APP_ROOT, body)
    console.log('deploy installed, restarting to load the new release')
    json(res, 200, { ok: true })
    setTimeout(() => process.exit(0), 800) // Toolforge restarts the webservice job on the new files
  } catch (e) {
    console.error('deploy failed:', e.message)
    if (!res.headersSent) json(res, e.status ?? 500, { error: e.status === 413 ? 'too_large' : 'deploy_failed' })
  } finally {
    deploying = false
  }
}

const isFile = (file) => stat(file).then((s) => s.isFile(), () => false)

/** A file under `root`, or null for paths that leave it or do not exist. */
async function resolveIn(root, rel) {
  const file = join(root, rel)
  if (!file.startsWith(root)) return null
  return (await isFile(file)) ? file : null
}

// Text files are sent gzipped when the browser accepts it (country data files
// shrink about 8×). Compressed copies are kept until the file changes.
const COMPRESSIBLE = new Set(['.json', '.js', '.css', '.html', '.svg', '.txt'])
const gzipCache = new Map() // path -> { mtimeMs, body }
function gzipped(file, mtimeMs, raw) {
  const hit = gzipCache.get(file)
  if (hit?.mtimeMs === mtimeMs) return hit.body
  const body = gzipSync(raw, { level: 6 })
  if (gzipCache.size > 200) gzipCache.delete(gzipCache.keys().next().value)
  gzipCache.set(file, { mtimeMs, body })
  return body
}

async function serveStatic(req, res, pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return json(res, 400, { error: 'bad_path' })
  }
  const rel = normalize(decoded).replace(/^([/\\])+/, '')
  const isData = rel.startsWith('data/')
  const file = isData
    ? await resolveIn(DATA, rel.slice('data/'.length))
    : (await resolveIn(DIST, rel || 'index.html')) ?? (await resolveIn(DIST, 'index.html'))
  if (!file) return json(res, 404, { error: isData ? 'no such data file: run npm run fetch-countries' : 'run npm run build first' })
  const { mtimeMs, mtime } = await stat(file)
  const headers = { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Last-Modified': mtime.toUTCString(), Vary: 'Accept-Encoding' }
  if (isData) headers['Cache-Control'] = 'no-cache' // revalidate: data is refreshed in place
  else if (rel.startsWith('assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable'
  else headers['Cache-Control'] = 'no-cache' // the page itself: always check for a new release
  // Unchanged since the browser's copy (second precision, as in HTTP dates): no body.
  const since = Date.parse(req.headers['if-modified-since'] ?? '')
  if (since && Math.floor(mtimeMs / 1000) * 1000 <= since) {
    res.writeHead(304, headers)
    return res.end()
  }
  let body = await readFile(file)
  if (COMPRESSIBLE.has(extname(file)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    body = gzipped(file, mtimeMs, body)
    headers['Content-Encoding'] = 'gzip'
  }
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x')
    if (pathname === '/version' && req.method === 'GET') return json(res, 200, RELEASE)
    if (pathname === '/deploy' && req.method === 'POST') return await handleDeploy(req, res)
    if (pathname.startsWith('/auth/')) return await auth.handleAuth(req, res, pathname)
    if (pathname === '/api/wiki') return auth.enabled ? await relay(req, res) : json(res, 404, { error: 'login_disabled' })
    if (pathname.startsWith('/api/')) return json(res, 404, { error: 'not_found' })
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method_not_allowed' })
    return await serveStatic(req, res, pathname)
  } catch (e) {
    console.error(e)
    if (!res.headersSent) json(res, e.status ?? 500, { error: e.status === 413 ? 'too_large' : 'server_error' })
  }
}).listen(PORT, () => console.log(`Elite Mortality Watch server on :${PORT}`))
