import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import { useDashboardStore, YEAR_MIN, YEAR_MAX } from '../../stores/dashboard.js'
import { useAuthStore } from '../auth/store.js'
import { AuthExpiredError } from '../auth/wikiApi.js'
import { loadKeywords, saveKeywords } from '../wikiedits/data/editApi.js'
import { normalizeKeywords } from '../wikiedits/data/keywordPage.js'
import { COUNTRIES } from '../../domain/countries.js'
import { findGaps, gapSummary } from './domain/gaps.js'
import { countHits, DEFAULT_KEYWORDS, keywordContexts } from './domain/keywords.js'
import { fetchPage, fetchSitelinks, fetchSourceLinks, fetchSources } from './data/wikipedia.js'
import { sourcePages } from './domain/sources.js'

/** Most frequent values of a field (causes or manners) in the data, as quick picks. */
function topValues(records, field, labels, n = 8) {
  const counts = new Map()
  for (const r of records) for (const id of r[field]) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([qid]) => ({ qid, label: labels[qid]?.label ?? qid }))
}

async function pool(items, size, task) {
  const queue = [...items]
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await task(queue.shift())
  }))
}

export const useInvestigatorStore = defineStore('investigator', () => {
  const dashboard = useDashboardStore()
  const auth = useAuthStore()
  const filters = reactive({ country: 'all', missing: 'cause', activity: 'all' })
  const edited = ref(new Set())
  const edits = ref([]) // edits saved in this visit, newest first
  const selectedId = ref(null)
  const sources = reactive({ status: 'idle', pages: [], links: [], error: '' }) // idle | loading | ready | error; links: candidate references
  const keywords = ref([...DEFAULT_KEYWORDS])
  const keywordStatus = ref('') // message about loading or saving the keyword page
  const scan = reactive({ status: 'idle', results: {}, done: 0, total: 0 }) // results: id -> { counts, total, pages }
  let sourceController = null

  const gaps = computed(() => findGaps(dashboard.records, { ...filters, from: YEAR_MIN, to: YEAR_MAX, edited: edited.value }))
  const summary = computed(() => gapSummary(dashboard.records.filter((r) => !edited.value.has(r.id)), Object.keys(COUNTRIES), filters.missing))
  const selected = computed(() => dashboard.records.find((r) => r.id === selectedId.value) ?? null)
  const hits = computed(() => sources.pages.map((page) => ({ page, hits: keywordContexts(page.text, keywords.value) })))
  const suggestions = computed(() => ({
    P509: topValues(dashboard.records, 'causes', dashboard.causes),
    P1196: topValues(dashboard.records, 'manners', dashboard.causes),
  }))

  async function select(id) {
    selectedId.value = id
    sourceController?.abort()
    sourceController = new AbortController()
    const person = selected.value
    Object.assign(sources, { status: 'loading', pages: [], links: [], error: '' })
    try {
      const signal = sourceController.signal
      const pages = await fetchSources(person, null, { signal })
      if (selectedId.value !== id) return
      Object.assign(sources, { status: 'ready', pages })
      const links = await fetchSourceLinks(pages, { signal })
      if (selectedId.value === id) sources.links = links
    } catch (e) {
      if (e.name === 'AbortError' || selectedId.value !== id) return
      Object.assign(sources, { status: 'error', error: e.message })
    }
  }

  /** Scan the biographies of the first `n` people in the list for the keywords. */
  async function scanList(n = 20) {
    const people = gaps.value.slice(0, n)
    Object.assign(scan, { status: 'scanning', results: {}, done: 0, total: people.length })
    try {
      const links = await fetchSitelinks(people.map((p) => p.id))
      await pool(people, 3, async (person) => {
        const pages = await Promise.all(sourcePages(links[person.id], person.countries).map((p) => fetchPage(p).catch(() => null)))
        const found = pages.filter(Boolean).flatMap((page) => keywordContexts(page.text, keywords.value))
        scan.results[person.id] = { counts: countHits(found), total: found.length, pages: pages.filter(Boolean).length }
        scan.done++
      })
      scan.status = 'done'
    } catch (e) {
      scan.status = 'error'
      keywordStatus.value = `Scan stopped: ${e.message}`
    }
  }

  function addKeywords(text) {
    keywords.value = normalizeKeywords([...keywords.value, ...text.split(',')])
  }
  function removeKeyword(k) {
    keywords.value = keywords.value.filter((x) => x !== k)
  }
  const resetKeywords = () => (keywords.value = [...DEFAULT_KEYWORDS])

  async function saveUserKeywords() {
    if (!auth.loggedIn) return
    keywordStatus.value = 'Saving…'
    const send = () => saveKeywords(auth.userName, keywords.value, auth.token)
    try {
      try {
        await send()
      } catch (e) {
        if (!(e instanceof AuthExpiredError) || !(await auth.refresh())) throw e
        await send()
      }
      keywordStatus.value = `Saved to User:${auth.userName}/edw on Meta.`
    } catch (e) {
      keywordStatus.value = `Not saved: ${e.message}`
    }
  }

  // Once logged in, start from the keywords the user saved on Meta, if any.
  watch(
    () => auth.userName,
    async (name) => {
      if (!name) return
      try {
        const saved = await loadKeywords(name)
        if (saved.length) {
          keywords.value = saved
          keywordStatus.value = `Loaded your keywords from User:${name}/edw.`
        }
      } catch (e) {
        keywordStatus.value = `Could not load your keywords: ${e.message}`
      }
    },
    { immediate: true },
  )

  /** Record a saved edit; the person leaves the list of gaps. */
  function markEdited(id, edit = null) {
    edited.value = new Set([...edited.value, id])
    if (edit) edits.value = [{ ...edit, at: new Date() }, ...edits.value]
  }

  return {
    filters, gaps, summary, selected, selectedId, sources, hits, keywords, keywordStatus, scan, suggestions, edits,
    select, scanList, addKeywords, removeKeyword, resetKeywords, saveUserKeywords, markEdited,
  }
})
