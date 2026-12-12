// Dashboard settings in the address bar, so a view can be shared as a link:
// ?country=Q212&type=homicide&activity=all&among=recorded&from=1990&to=2026
// Pure functions: the store decides when to read and write.

/** "war & execution" → "war-execution": readable in a URL, no escaping needed. */
export const typeSlug = (type) => type.replace(/\s*&\s*/g, '-').replace(/\s+/g, '-')

const KEYS = ['country', 'type', 'activity', 'among', 'from', 'to']
const year = (text) => (/^\d{4}$/.test(text ?? '') ? Number(text) : null)

/**
 * Settings found in the query string, validated against what the data
 * contains. Unknown or malformed values are left out, so a bad link still opens.
 *
 * @param {string} search query string
 * @param {{ countries: string[], types: string[], activities: string[], yearMin: number, yearMax: number }} scope
 */
export function readUrlState(search, { countries, types, activities, yearMin, yearMax }) {
  const params = new URLSearchParams(search)
  const out = {}
  const country = params.get('country')?.toUpperCase()
  if (countries.includes(country)) out.country = country
  const type = types.find((t) => typeSlug(t) === params.get('type'))
  if (type) out.type = type
  const activity = params.get('activity')
  if (activity === 'all' || activities.includes(activity)) out.activity = activity
  const among = params.get('among')
  if (among === 'recorded' || among === 'all') out.knownOnly = among === 'recorded'

  const clamp = (y) => Math.min(yearMax, Math.max(yearMin, y))
  let from = year(params.get('from'))
  let to = year(params.get('to'))
  if (from !== null) from = clamp(from)
  if (to !== null) to = clamp(to)
  if (from !== null && to !== null && from > to) [from, to] = [to, from]
  if (from !== null) out.from = from
  if (to !== null) out.to = to
  return out
}

/**
 * Query string with every setting written out (a shared link keeps its meaning
 * if the defaults change), keeping parameters it does not own, such as `view`.
 */
export function writeUrlState({ country, type, activity, knownOnly, from, to }, search) {
  const params = new URLSearchParams(search)
  for (const k of KEYS) params.delete(k)
  params.set('country', country)
  params.set('type', typeSlug(type))
  params.set('activity', activity)
  params.set('among', knownOnly ? 'recorded' : 'all')
  params.set('from', String(from))
  params.set('to', String(to))
  return params
}
