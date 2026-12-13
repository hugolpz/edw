import { META, WIKIDATA, csrfToken, readApi, relay, WikiError } from '../../auth/wikiApi.js'
import { buildItemClaim, buildTimeClaim, buildReference, editSummary, hasValue, isDateProperty, buildQualifier, CIRCA } from './claims.js'
import { formatKeywordPage, keywordPageTitle, parseKeywords } from './keywordPage.js'

/** Labels, statements and latest revision id of an item (anonymous read). */
export async function fetchEntity(qid, { props = 'info|labels|claims|sitelinks', signal } = {}) {
  const json = await readApi(WIKIDATA, { action: 'wbgetentities', ids: qid, props, languages: 'en', formatversion: '1' }, { signal })
  const entity = json.entities?.[qid]
  if (!entity || entity.missing !== undefined) throw new WikiError(`${qid} does not exist on Wikidata`, 'no-such-entity')
  return entity
}

/** English labels (else the label for all languages, mul) and descriptions of items: { Q1: { label, description } }. */
export async function fetchLabels(qids, { signal } = {}) {
  const ids = [...new Set(qids.filter(Boolean))]
  if (!ids.length) return {}
  const json = await readApi(WIKIDATA, { action: 'wbgetentities', ids: ids.slice(0, 50).join('|'), props: 'labels|descriptions', languages: 'en|mul', formatversion: '1' }, { signal })
  return Object.fromEntries(
    Object.entries(json.entities ?? {}).map(([id, e]) => [id, { label: e.labels?.en?.value ?? e.labels?.mul?.value ?? id, description: e.descriptions?.en?.value ?? '' }]),
  )
}

/** Wikidata items matching `text`, as [{ qid, label, description }]. */
export async function searchItems(text, { signal } = {}) {
  if (!text.trim()) return []
  const json = await readApi(WIKIDATA, { action: 'wbsearchentities', search: text, language: 'en', uselang: 'en', type: 'item', limit: '8', formatversion: '1' }, { signal })
  return (json.search ?? []).map((s) => ({ qid: s.id, label: s.label ?? s.id, description: s.description ?? '' }))
}

/**
 * Add `property` = `value` (an item id, or a date from parseDate) to `qid`, then a reference URL if one is given.
 * A date estimated from an age at death (`value.estimate`, from birthFromAge)
 * also gets its qualifiers: earliest date, latest date, circa.
 * Re-reads the item first: if somebody added a value meanwhile, nothing is
 * written and { existing: true } is returned.
 */
export async function addStatement({ qid, property, value, referenceUrl, token, today = new Date().toISOString().slice(0, 10) }) {
  const entity = await fetchEntity(qid, { props: 'info|claims' })
  if (hasValue(entity, property)) return { existing: true }
  const csrf = await csrfToken(WIKIDATA, token)
  const build = isDateProperty(property) ? buildTimeClaim : buildItemClaim
  const created = await relay(WIKIDATA, build({ qid, property, value, baserevid: entity.lastrevid, summary: editSummary(property), token: csrf }), token)
  const statement = created.claim?.id
  let revid = created.pageinfo?.lastrevid ?? null
  if (value?.estimate && statement) {
    const qualifiers = [['P1319', value.estimate.earliest], ['P1326', value.estimate.latest], ['P1480', CIRCA]]
    for (const [qualifier, v] of qualifiers) {
      const added = await relay(WIKIDATA, buildQualifier({ claim: statement, property: qualifier, value: v, token: csrf }), token)
      revid = added.pageinfo?.lastrevid ?? revid
    }
  }
  if (referenceUrl && statement) {
    const referenced = await relay(WIKIDATA, buildReference({ statement, property, url: referenceUrl, retrieved: today, token: csrf }), token)
    revid = referenced.pageinfo?.lastrevid ?? revid
  }
  return { existing: false, statement, revid }
}

/** Keywords saved on Meta (User:<name>/edw); [] when the page does not exist. */
export async function loadKeywords(userName) {
  const json = await readApi(META, { action: 'query', prop: 'revisions', titles: keywordPageTitle(userName), rvprop: 'content', rvslots: 'main' })
  const content = json.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content
  return parseKeywords(content ?? '')
}

export async function saveKeywords(userName, keywords, token) {
  const csrf = await csrfToken(META, token)
  return relay(
    META,
    { action: 'edit', title: keywordPageTitle(userName), text: formatKeywordPage(keywords), summary: 'Save investigation keywords (Elite Mortality Watch)', token: csrf },
    token,
  )
}
