import { readApi, WIKIDATA } from '../../auth/wikiApi.js'
import { cleanCategory, introOf, sourcePages } from '../domain/sources.js'

/** Sitelinks of up to 50 items at once: { Q1: { enwiki: { title } } }. */
export async function fetchSitelinks(qids, { signal } = {}) {
  const out = {}
  for (let i = 0; i < qids.length; i += 50) {
    const ids = qids.slice(i, i + 50).join('|')
    const json = await readApi(WIKIDATA, { action: 'wbgetentities', ids, props: 'sitelinks', formatversion: '1' }, { signal })
    for (const [id, e] of Object.entries(json.entities ?? {})) out[id] = e.sitelinks ?? {}
  }
  return out
}

/** Plain text, lead section and visible categories of one Wikipedia page. */
export async function fetchPage({ lang, title, url }, { signal } = {}) {
  const json = await readApi(
    `${lang}.wikipedia.org`,
    { action: 'query', prop: 'extracts|categories', titles: title, explaintext: '1', clshow: '!hidden', cllimit: 'max', redirects: '1' },
    { signal },
  )
  const page = json.query?.pages?.[0] ?? {}
  const text = page.extract ?? ''
  return { lang, title, url, text, intro: introOf(text), categories: (page.categories ?? []).map((c) => cleanCategory(c.title)) }
}

/** The person's Wikipedia biographies (English and their countries' languages), read in full. */
export async function fetchSources(person, sitelinks, { signal } = {}) {
  const links = sitelinks ?? (await fetchSitelinks([person.id], { signal }))[person.id]
  return Promise.all(sourcePages(links, person.countries).map((p) => fetchPage(p, { signal })))
}
