import countryList from './countries.json' with { type: 'json' }

/**
 * Nations in scope (P27 country of citizenship), from countries.json:
 * QID, English name and ISO 3166 numeric code (P299, used by the world map),
 * all taken from Wikidata. Add a country with `npm run data:add -- Q…`
 * (see README), not by hand. Notes: Hungary is a control ("illiberal
 * democracy" without a known killing pattern); the Nordic and Baltic
 * countries are stable democracies, mostly a neutral reference.
 */
export const COUNTRY_LIST = [...countryList]

/**
 * Former states. People whose only citizenship in scope is one of these
 * are assigned to today's country of their place of death (P20 → P17), if that
 * country is in COUNTRY_LIST. QIDs verified on Wikidata (December 2026).
 */
export const PREDECESSORS = [
  { qid: 'Q15180', name: 'Soviet Union' },
  { qid: 'Q2184', name: 'Russian SFSR' },
  { qid: 'Q133356', name: 'Ukrainian SSR' },
  { qid: 'Q2895', name: 'Byelorussian SSR' },
  { qid: 'Q130280', name: 'Estonian SSR' },
  { qid: 'Q192180', name: 'Latvian SSR' },
  { qid: 'Q173761', name: 'Lithuanian SSR' },
  { qid: 'Q34266', name: 'Russian Empire' },
  { qid: 'Q62633', name: 'Grand Duchy of Finland' },
  { qid: 'Q36704', name: 'Yugoslavia' },
  { qid: 'Q191077', name: 'Kingdom of Yugoslavia' },
  { qid: 'Q83286', name: 'SFR Yugoslavia' },
  { qid: 'Q838261', name: 'FR Yugoslavia' },
  { qid: 'Q37024', name: 'Serbia and Montenegro' },
  { qid: 'Q241748', name: 'Kingdom of Serbia' },
  { qid: 'Q33946', name: 'Czechoslovakia' },
  { qid: 'Q28513', name: 'Austria-Hungary' },
  { qid: 'Q171150', name: 'Kingdom of Hungary' },
  { qid: 'Q940741', name: 'Second Hungarian Republic' },
  { qid: 'Q16410', name: "Hungarian People's Republic" },
  { qid: 'Q12560', name: 'Ottoman Empire' },
  { qid: 'Q207272', name: 'Second Polish Republic' },
  { qid: 'Q211274', name: "Polish People's Republic" },
  { qid: 'Q221457', name: 'Congress Poland' },
  { qid: 'Q203493', name: 'Kingdom of Romania' },
  { qid: 'Q842794', name: 'Socialist Republic of Romania' },
  { qid: 'Q147909', name: 'Kingdom of Bulgaria' },
  { qid: 'Q121932', name: "People's Republic of Bulgaria" },
  { qid: 'Q62589', name: 'Union between Sweden and Norway' },
]

/** Predecessor QID to name. */
export const PREDECESSOR_NAMES = Object.fromEntries(PREDECESSORS.map((p) => [p.qid, p.name]))

/**
 * Countries loaded when the link names none: Ukraine and its neighbours, a
 * light start (the full dataset is too heavy to load at once). Others are
 * loaded on demand from the country picker.
 */
export const DEFAULT_LOADED = ['Q212', 'Q159', 'Q184', 'Q36'] // Ukraine, Russia, Belarus, Poland

/** QID to name. */
export const COUNTRIES = Object.fromEntries(COUNTRY_LIST.map((c) => [c.qid, c.name]))

/** ISO numeric code to QID, for the world map. */
export const ISO_TO_QID = Object.fromEntries(COUNTRY_LIST.map((c) => [c.iso, c.qid]))

/** QID to web-domain country code (ISO 3166-1 alpha-2, lower case), for the address bar. */
export const COUNTRY_CODES = Object.fromEntries(COUNTRY_LIST.map((c) => [c.qid, c.code]))
const BUNDLED_CODES = { ...COUNTRY_CODES }

/**
 * Use the country list stored in the dataset (written by the data commands),
 * so a country added on the server shows without rebuilding the app.
 * Updates the exported objects in place: importers keep their references.
 */
export function useCountryList(list) {
  COUNTRY_LIST.splice(0, COUNTRY_LIST.length, ...list)
  for (const table of [COUNTRIES, ISO_TO_QID]) for (const key of Object.keys(table)) delete table[key]
  for (const c of list) {
    COUNTRIES[c.qid] = c.name
    ISO_TO_QID[c.iso] = c.qid
    // A dataset written before codes existed has none: keep the bundled one.
    const code = c.code ?? BUNDLED_CODES[c.qid]
    if (code) COUNTRY_CODES[c.qid] = code
  }
}

/** "A, B and C" from QIDs. */
export function countryNames(qids = Object.keys(COUNTRIES)) {
  const names = qids.map((q) => COUNTRIES[q])
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
