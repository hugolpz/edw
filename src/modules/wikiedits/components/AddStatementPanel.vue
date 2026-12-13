<script setup>
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '../../auth/store.js'
import { AuthExpiredError } from '../../auth/wikiApi.js'
import { EDITABLE, birthFromAge, deathTime, editPreview, isDateProperty, itemValues, parseDate, timeValues } from '../data/claims.js'
import { addStatement, fetchEntity, fetchLabels } from '../data/editApi.js'
import EntitySearch from './EntitySearch.vue'

const props = defineProps({
  qid: { type: String, required: true },
  name: { type: String, required: true },
  /** Property to start with (the gap being investigated). */
  initialProperty: { type: String, default: 'P509' },
  /** Quick picks per property: { P509: [{ qid, label }], P1196: [...] }. */
  suggestions: { type: Object, default: () => ({}) },
  /** Candidate references found in the biographies: [{ url, lang, title }]. */
  sourceLinks: { type: Array, default: () => [] },
})
const emit = defineEmits(['saved'])

const auth = useAuthStore()
const property = ref(props.initialProperty)
const current = ref({ status: 'loading', values: {}, labels: {}, death: null, error: '' })
const value = ref(null)
const dateText = ref('') // typed date, for date properties
const isDate = computed(() => isDateProperty(property.value))
// A date of birth can also be estimated from the age at death (date of death read from the item).
const dateMode = ref('date') // date | age
const ageText = ref('')
const estimate = computed(() => (dateMode.value === 'age' && /^\d{1,3}$/.test(ageText.value.trim()) ? birthFromAge(current.value.death, Number(ageText.value)) : null))
const deathLabel = computed(() => current.value.death && timeValues({ claims: { P570: [{ rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { value: current.value.death } } }] } }, 'P570')[0]?.label)
watch([dateText, estimate, dateMode], () => {
  if (!isDate.value) return
  value.value = dateMode.value === 'age' ? (estimate.value ? { ...estimate.value.value, estimate: estimate.value } : null) : parseDate(dateText.value)
})
const referenceUrl = ref('')
const status = ref('idle') // idle | saving | done | existing
const error = ref('')
const lastSave = ref(null) // { revid, preview }
const showAllLinks = ref(false)
const LINKS_SHOWN = 6

async function loadCurrent() {
  current.value = { status: 'loading', values: {}, labels: {}, death: null, error: '' }
  const qid = props.qid
  try {
    const entity = await fetchEntity(qid, { props: 'info|claims' })
    const values = Object.fromEntries(Object.keys(EDITABLE).map((p) => [p, isDateProperty(p) ? timeValues(entity, p) : itemValues(entity, p)]))
    const labels = await fetchLabels(Object.values(values).flat().map((v) => v.qid))
    if (qid === props.qid) current.value = { status: 'ready', values, labels, death: deathTime(entity), error: '' }
  } catch (e) {
    if (qid === props.qid) current.value = { status: 'error', values: {}, labels: {}, death: null, error: e.message }
  }
}

function reset() {
  value.value = null
  dateText.value = ''
  ageText.value = ''
  referenceUrl.value = ''
  status.value = 'idle'
  error.value = ''
  showAllLinks.value = false
}

watch(() => props.qid, () => {
  property.value = props.initialProperty
  lastSave.value = null
  reset()
  loadCurrent()
}, { immediate: true })
watch(() => props.initialProperty, (p) => (property.value = p))
watch(property, () => {
  value.value = null
  dateText.value = ''
  ageText.value = ''
  status.value = 'idle'
  error.value = ''
})

const existing = computed(() => (current.value.values[property.value] ?? []).filter((v) => v.rank !== 'deprecated'))
const urlOk = computed(() => !referenceUrl.value.trim() || /^https?:\/\/\S+\.\S+$/i.test(referenceUrl.value.trim()))
const isWikipedia = computed(() => /wikipedia\.org/i.test(referenceUrl.value))
const canSave = computed(() => auth.loggedIn && !!value.value && urlOk.value && !existing.value.length && status.value !== 'saving')
const preview = computed(() => (value.value ? editPreview({ name: props.name, qid: props.qid, property: property.value, value: value.value, referenceUrl: referenceUrl.value }) : ''))
const today = new Date().toISOString().slice(0, 10)
/** What the save will write, shown beside the current values once a value is picked. */
const finding = computed(() =>
  auth.loggedIn && value.value && !existing.value.length
    ? { property: property.value, value: value.value, url: referenceUrl.value.trim(), retrieved: today }
    : null,
)
const links = computed(() => (showAllLinks.value ? props.sourceLinks : props.sourceLinks.slice(0, LINKS_SHOWN)))

const valueLabel = (v) => (v.unknown ? 'unknown value' : v.label ?? current.value.labels[v.qid]?.label ?? v.qid)
function shortUrl(url) {
  try {
    const u = new URL(url)
    const path = decodeURIComponent(u.pathname + u.search)
    return `${u.hostname.replace(/^www\./, '')}${path.length > 50 ? `${path.slice(0, 50)}…` : path}`
  } catch {
    return url
  }
}

async function save() {
  if (!canSave.value) return
  status.value = 'saving'
  error.value = ''
  const text = preview.value
  const send = () => addStatement({ qid: props.qid, property: property.value, value: isDate.value ? value.value : value.value.qid, referenceUrl: referenceUrl.value.trim(), token: auth.token })
  try {
    let result
    try {
      result = await send()
    } catch (e) {
      if (!(e instanceof AuthExpiredError) || !(await auth.refresh())) throw e
      result = await send()
    }
    if (result.existing) {
      status.value = 'existing'
    } else {
      status.value = 'done'
      lastSave.value = { revid: result.revid, preview: text }
      emit('saved', { qid: props.qid, name: props.name, property: property.value, value: value.value, revid: result.revid })
    }
    await loadCurrent()
  } catch (e) {
    error.value = e instanceof AuthExpiredError ? 'Your session expired, please log in again.' : e.message
    status.value = 'idle'
  }
}
</script>

<template>
  <div id="edit-wikidata" class="space-y-4">
    <!-- What Wikidata says now -->
    <div id="wikidata-now" class="rounded border border-white/10 p-3">
      <p class="hud-label">
        On Wikidata now ·
        <a class="underline" :href="`https://www.wikidata.org/wiki/${qid}`" target="_blank" rel="noopener">{{ qid }} ↗</a>
      </p>
      <p v-if="current.status === 'loading'" class="mt-1 text-sm text-[var(--ink-2)]" role="status">Reading the item…</p>
      <p v-else-if="current.status === 'error'" class="mt-1 text-sm text-[var(--alert)]" role="alert">{{ current.error }}</p>
      <table v-else class="mt-1 w-full text-sm">
        <thead>
          <tr class="text-left text-xs text-[var(--ink-2)]">
            <th class="w-40 pb-1 pr-3 font-normal" scope="col"><span class="sr-only">Property</span></th>
            <th class="pb-1 pr-3 font-normal uppercase tracking-wider" scope="col">Now</th>
            <th v-if="finding" class="pb-1 font-normal uppercase tracking-wider text-[var(--good)]" scope="col">→ Your findings</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(label, p) in EDITABLE" :key="p" class="border-t border-white/5 align-top">
            <th class="py-1 pr-3 text-left font-normal text-[var(--ink-2)]" scope="row">{{ label }} <span class="text-xs">({{ p }})</span></th>
            <td class="py-1 pr-3">
              <template v-if="current.values[p]?.length">
                <span v-for="(v, i) in current.values[p]" :key="i" :class="v.rank === 'deprecated' ? 'line-through text-[var(--ink-2)]' : ''">
                  {{ i ? ', ' : '' }}<a v-if="v.qid" class="underline-offset-2 hover:underline" :href="`https://www.wikidata.org/wiki/${v.qid}`" target="_blank" rel="noopener">{{ valueLabel(v) }}</a><template v-else>{{ valueLabel(v) }}</template>
                </span>
              </template>
              <span v-else class="text-[var(--alert)]">missing</span>
            </td>
            <td v-if="finding" class="py-1">
              <template v-if="finding.property === p">
                <p class="font-semibold text-[var(--good)]">
                  + {{ finding.value.label }} <span v-if="finding.value.qid" class="font-normal text-[var(--ink-2)]">{{ finding.value.qid }}</span>
                </p>
                <p v-if="finding.value.estimate" class="text-xs text-[var(--ink-2)]">
                  circa · earliest date {{ finding.value.estimate.earliest.label }} · latest date {{ finding.value.estimate.latest.label }}
                </p>
                <p v-if="finding.url" class="text-xs text-[var(--ink-2)]">
                  reference
                  <a class="break-all underline" :href="finding.url" target="_blank" rel="noopener">{{ shortUrl(finding.url) }}</a>,
                  retrieved {{ finding.retrieved }}
                </p>
                <p v-else class="text-xs text-[var(--alert)]">no reference: other editors may remove it</p>
              </template>
              <span v-else class="text-[var(--ink-2)]">unchanged</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Login needed to write -->
    <div v-if="auth.status === 'off'" class="text-sm text-[var(--ink-2)]">
      Editing is off on this server (no Wikimedia login configured). You can still edit on
      <a class="underline" :href="`https://www.wikidata.org/wiki/${qid}`" target="_blank" rel="noopener">Wikidata</a> directly.
    </div>
    <div v-else-if="auth.status !== 'in'" class="flex flex-wrap items-center gap-2 text-sm">
      <button class="hud-button" type="button" :disabled="auth.status === 'checking'" @click="auth.login()">Log in with Wikimedia</button>
      <span class="text-[var(--ink-2)]">to add a missing value from here. Edits are made under your own account.</span>
    </div>

    <form v-else id="edit-form" class="space-y-4" @submit.prevent="save">
      <!-- 1. Property -->
      <fieldset id="edit-property">
        <legend class="hud-label">1 · What to add</legend>
        <div class="mt-1 flex flex-wrap gap-2">
          <button
            v-for="(label, p) in EDITABLE"
            :key="p"
            class="hud-button"
            :class="property === p ? 'border-[var(--hud)] bg-[var(--hud-dim)]' : 'opacity-70'"
            type="button"
            :aria-pressed="property === p"
            @click="property = p"
          >
            {{ label }}<span v-if="current.values[p]?.some((v) => v.rank !== 'deprecated')" class="ml-1 text-[var(--good)]" title="Already on Wikidata">✓</span>
          </button>
        </div>
        <p v-if="existing.length" class="mt-2 text-sm text-[var(--ink-2)]">
          {{ name }} already has a {{ EDITABLE[property] }} on Wikidata ({{ existing.map(valueLabel).join(', ') }}). This tool only adds missing values: to change or add another one,
          <a class="underline" :href="`https://www.wikidata.org/wiki/${qid}#${property}`" target="_blank" rel="noopener">edit the item on Wikidata</a>.
        </p>
      </fieldset>

      <template v-if="!existing.length">
        <!-- 2. Value -->
        <fieldset id="edit-value">
          <legend class="hud-label">2 · Value of {{ EDITABLE[property] }}</legend>
          <template v-if="isDate">
            <div class="mt-1 flex flex-wrap items-center gap-2 text-xs" role="group" aria-label="What the source gives">
              <span class="text-[var(--ink-2)]">The source gives</span>
              <button
                v-for="(label, mode) in { date: 'the date', age: 'an age at death' }"
                :key="mode"
                type="button"
                class="hud-button !px-2 !py-0.5 !text-xs"
                :class="dateMode === mode ? 'border-[var(--hud)] bg-[var(--hud-dim)]' : 'opacity-70'"
                :aria-pressed="dateMode === mode"
                @click="dateMode = mode"
              >{{ label }}</button>
            </div>
            <template v-if="dateMode === 'date'">
              <p class="mt-2 text-xs text-[var(--ink-2)]">Type the date as precise as the source gives it: a year (1950), a month (1950-03) or a day (1950-03-04). Gregorian calendar.</p>
              <input v-model="dateText" class="hud-control mt-2 w-40" :class="dateText && !value ? 'border-[var(--alert)]' : ''" placeholder="YYYY-MM-DD" inputmode="numeric" :aria-invalid="!!dateText && !value" aria-label="Date of birth" />
              <p v-if="dateText && !value" class="mt-1 text-sm text-[var(--alert)]">Not a valid past date: use YYYY, YYYY-MM or YYYY-MM-DD.</p>
            </template>
            <template v-else>
              <p v-if="!current.death" class="mt-2 text-sm text-[var(--alert)]">
                No date of death on Wikidata (at least to the year): the birth cannot be worked out from an age. Add the date of death on Wikidata first.
              </p>
              <template v-else>
                <p class="mt-2 text-xs text-[var(--ink-2)]">Died {{ deathLabel }} (on Wikidata). Age at death, as the source gives it:</p>
                <input v-model="ageText" class="hud-control mt-2 w-24" :class="ageText && !estimate ? 'border-[var(--alert)]' : ''" placeholder="age" inputmode="numeric" :aria-invalid="!!ageText && !estimate" aria-label="Age at death" />
                <p v-if="ageText && !estimate" class="mt-1 text-sm text-[var(--alert)]">Type a whole number of years, 0 to 130.</p>
                <p v-else-if="estimate" class="mt-1 text-sm">
                  Born between <strong>{{ estimate.earliest.label }}</strong> and <strong>{{ estimate.latest.label }}</strong>.
                  Saved as <strong>{{ estimate.value.label }}</strong> (the year holding most of that range), with the qualifiers earliest date, latest date and sourcing circumstances = circa.
                </p>
              </template>
            </template>
          </template>
          <template v-else>
            <p class="mt-1 text-xs text-[var(--ink-2)]">
              Pick a frequent value or search Wikidata. Prefer the most precise item the source supports (for example “myocardial infarction” rather than “disease”).
            </p>
            <EntitySearch v-model="value" class="mt-2" :label="`Search Wikidata for a ${EDITABLE[property]}`" :suggestions="suggestions[property] ?? []" />
          </template>
        </fieldset>

        <!-- 3. Reference -->
        <fieldset id="edit-source">
          <legend class="hud-label">3 · Source (reference URL, strongly recommended)</legend>
          <input
            v-model="referenceUrl"
            class="hud-control mt-1 w-full"
            :class="urlOk ? '' : 'border-[var(--alert)]'"
            type="url"
            inputmode="url"
            placeholder="https://… obituary, news report, official record"
            :aria-invalid="!urlOk"
          />
          <p v-if="!urlOk" class="mt-1 text-sm text-[var(--alert)]">Enter a full web address starting with https://</p>
          <p v-else-if="isWikipedia" class="mt-1 text-sm text-[var(--alert)]">
            Wikipedia is not accepted as a source on Wikidata: use the article's own reference instead, for example one of the links below.
          </p>
          <div v-if="sourceLinks.length" class="mt-2">
            <p class="text-xs text-[var(--ink-2)]">Links cited in the biographies (likely obituaries and death reports first). Open one, check that it states the {{ EDITABLE[property] }}, then use it:</p>
            <ul class="mt-1 space-y-1 text-sm">
              <li v-for="l in links" :key="l.url" class="flex items-center gap-2">
                <button class="hud-button shrink-0 px-2 py-0.5 text-xs" type="button" @click="referenceUrl = l.url">Use</button>
                <a class="truncate underline-offset-2 hover:underline" :href="l.url" target="_blank" rel="noopener" :title="l.url">{{ shortUrl(l.url) }}</a>
                <span class="shrink-0 text-xs text-[var(--ink-2)]">{{ l.lang }}</span>
              </li>
            </ul>
            <button v-if="sourceLinks.length > LINKS_SHOWN" class="mt-1 text-xs underline" type="button" @click="showAllLinks = !showAllLinks">
              {{ showAllLinks ? 'Show fewer' : `Show all ${sourceLinks.length} links` }}
            </button>
          </div>
          <p class="mt-1 text-xs text-[var(--ink-2)]">The retrieval date (today) is added with the URL.</p>
        </fieldset>

        <!-- 4. Save: the check is the "Your findings" column above -->
        <fieldset id="edit-save">
          <legend class="hud-label">4 · Save</legend>
          <p class="mt-1 text-xs text-[var(--ink-2)]">{{ value ? 'Check “Your findings” in the table above, then save.' : 'Pick a value first.' }}</p>
          <div class="mt-2 flex flex-wrap items-center gap-3">
            <button class="hud-button" type="submit" :disabled="!canSave">{{ status === 'saving' ? 'Saving…' : `Save to Wikidata as ${auth.userName}` }}</button>
            <button v-if="value || dateText || ageText || referenceUrl" class="text-sm underline" type="button" @click="reset">Clear</button>
          </div>
        </fieldset>
      </template>

      <p v-if="status === 'existing'" class="text-sm" role="status">Someone added a {{ EDITABLE[property] }} meanwhile: nothing was written. See the values above.</p>
      <p v-if="error" class="text-sm text-[var(--alert)]" role="alert">Not saved: {{ error }}</p>
    </form>

    <p v-if="lastSave" id="edit-saved" class="rounded border border-[var(--good)] p-2 text-sm" role="status">
      Saved: {{ lastSave.preview }}
      <a v-if="lastSave.revid" class="underline" :href="`https://www.wikidata.org/w/index.php?diff=${lastSave.revid}`" target="_blank" rel="noopener">See the edit ↗</a>
    </p>
  </div>
</template>
