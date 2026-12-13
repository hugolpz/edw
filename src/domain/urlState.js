// Dashboard settings in the address bar, so a view can be shared as a link:
// ?countries=Q212,Q159&country=Q212&type=homicide&activity=all&among=recorded&from=1990&to=2026&age=18-70
// Pure functions: the store decides when to read and write.

/** "war & execution" → "war-execution": readable in a URL, no escaping needed. */
export const typeSlug = (type) => type.replace(/\s*&\s*/g, '-').replace(/\s+/g, '-')

const KEYS = ['countries', 'country', 'type', 'activity', 'among', 'from', 'to', 'age']
const year = (text) => (/^\d{4}$/.test(text ?? '') ? Number(text) : null)

/**
 * Settings found in the query string, validated against what the data
 * contains. Unknown or malformed values are left out, so a bad link still opens.
 *
 * @param {string} search query string
 * @param {{ countries: string[], types: string[], activities: string[], yearMin: number, yearMax: number, ageMin?: number, ageMax?: number }} scope
 */
export function readUrlState(search, { countries, types, activities, yearMin, yearMax, ageMin = 0, ageMax = 120 }) {
  const params = new URLSearchParams(search)
  const out = {}
  const loaded = [...new Set((params.get('countries') ?? '').toUpperCase().split(',').filter((q) => countries.includes(q)))]
  if (loaded.length) out.loaded = loaded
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

  const age = params.get('age')
  if (age === 'all') Object.assign(out, { ageMin, ageMax })
  const range = /^(\d{1,3})-(\d{1,3})$/.exec(age ?? '')
  if (range) {
    const [lo, hi] = [Number(range[1]), Number(range[2])].sort((a, b) => a - b)
    Object.assign(out, { ageMin: Math.max(ageMin, lo), ageMax: Math.min(ageMax, hi) })
  }
  return out
}

/**
 * Query string with every setting written out (a shared link keeps its meaning
 * if the defaults change), keeping parameters it does not own, such as `view`.
 */
export function writeUrlState({ loaded, country, type, activity, knownOnly, from, to, ageMin: lo, ageMax: hi }, search, { ageMin = 0, ageMax = 120 } = {}) {
  const params = new URLSearchParams(search)
  for (const k of KEYS) params.delete(k)
  if (loaded?.length) params.set('countries', loaded.join(','))
  params.set('country', country)
  params.set('type', typeSlug(type))
  params.set('activity', activity)
  params.set('among', knownOnly ? 'recorded' : 'all')
  params.set('from', String(from))
  params.set('to', String(to))
  if (lo !== undefined && hi !== undefined) params.set('age', lo <= ageMin && hi >= ageMax ? 'all' : `${lo}-${hi}`)
  return params
}
