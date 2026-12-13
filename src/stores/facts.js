import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { changedSinceQuery, factsQuery, parseChanged, parseFacts } from '../domain/personFacts.js'
import { fillTemplate, parseCauses, valuesList } from '../fetch/sparql.js'
import { typesFromCauses } from '../domain/aggregate.js'
import { useDashboardStore } from './dashboard.js'
import causeInfoQuery from '../../queries/cause-info.rq?raw'

const ENDPOINT = 'https://query.wikidata.org/sparql'
const BATCH = 200

/** POST a query to the Wikidata Query Service; waits and retries when it is busy. */
async function sparql(query, attempt = 0) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query }),
  })
  if ((response.status === 429 || response.status >= 500) && attempt < 2) {
    const wait = Number(response.headers.get('retry-after')) || 5 * (attempt + 1)
    await new Promise((r) => setTimeout(r, wait * 1000))
    return sparql(query, attempt + 1)
  }
  if (!response.ok) throw new Error(`Wikidata query failed (HTTP ${response.status})`)
  return response.json()
}

/**
 * Live facts about people, read from Wikidata on demand and kept for the
 * visit: gender and ethnic group (not in the dataset), and current cause and
 * manner of death, to show cases updated since the snapshot. Shared by the
 * case list, the case updates panel and the Investigator.
 */
export const useFactsStore = defineStore('facts', () => {
  const dashboard = useDashboardStore()
  const byId = reactive({}) // QID -> { gender, ethnic, causes, manners }
  const pending = ref(0) // people being fetched
  const error = ref('')
  const causeInfo = reactive({}) // causes met on Wikidata that the snapshot does not know
  const inFlight = new Set()
  let queue = Promise.resolve()

  /** Death type of every known cause or manner, snapshot and new ones. */
  const types = computed(() => typesFromCauses({ ...dashboard.causes, ...causeInfo }))
  const causeLabel = (qid) => causeInfo[qid]?.label ?? dashboard.causes[qid]?.label ?? qid

  /** Label, ICD-10 codes and parents of causes the snapshot does not know, to classify them. */
  async function learnCauses(facts) {
    const ids = [...new Set(Object.values(facts).flatMap((f) => [...f.causes, ...f.manners].map((v) => v.qid)))]
    const unknown = ids.filter((q) => !dashboard.causes[q] && !causeInfo[q])
    if (!unknown.length) return
    Object.assign(causeInfo, parseCauses(await sparql(fillTemplate(causeInfoQuery, { CAUSES: valuesList(unknown) }))))
  }

  /** Fetch the facts of these people that are not known or on their way; resolves when done. */
  function ensure(qids) {
    const todo = [...new Set(qids)].filter((q) => !byId[q] && !inFlight.has(q))
    if (!todo.length) return queue
    todo.forEach((q) => inFlight.add(q))
    pending.value += todo.length
    // One batch at a time, after the earlier requests: the Wikidata service limits bursts.
    queue = queue.then(async () => {
      for (let i = 0; i < todo.length; i += BATCH) {
        const batch = todo.slice(i, i + BATCH)
        try {
          const facts = parseFacts(await sparql(factsQuery(batch)), batch)
          await learnCauses(facts).catch(() => {}) // unclassified causes count as undetermined
          Object.assign(byId, facts)
          error.value = ''
        } catch (e) {
          error.value = e.message
        } finally {
          batch.forEach((q) => inFlight.delete(q))
          pending.value -= batch.length
        }
      }
    })
    return queue
  }

  // People of the loaded countries edited on Wikidata since the snapshot (with a cause or manner).
  const changes = reactive({ status: 'idle', checked: [], edited: {}, error: '' }) // edited: QID -> modified date
  /** Ask Wikidata, country by country, which people were edited since the snapshot, then read their facts. */
  async function checkChanges(countries, since) {
    const ids = new Set(dashboard.records.map((r) => r.id))
    const todo = countries.filter((c) => !changes.checked.includes(c))
    if (!todo.length) return
    changes.status = 'loading'
    changes.error = ''
    for (const country of todo) {
      try {
        const edited = Object.entries(parseChanged(await sparql(changedSinceQuery(country, since)))).filter(([q]) => ids.has(q))
        Object.assign(changes.edited, Object.fromEntries(edited))
        changes.checked.push(country)
        ensure(edited.map(([q]) => q))
      } catch (e) {
        changes.error = e.message
      }
    }
    await queue
    changes.status = 'ready'
  }

  return { byId, pending, error, causeInfo, types, causeLabel, ensure, changes, checkChanges }
})
