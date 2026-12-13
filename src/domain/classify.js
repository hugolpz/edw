/**
 * Occupation (P106) QIDs per activity group. Labels verified on Wikidata.
 * Order matters: a person with several groups gets the first match.
 */
export const OCCUPATION_GROUPS = {
  business: {
    Q43845: 'businessperson',
    Q131524: 'entrepreneur',
    Q1979607: 'financier',
    Q484876: 'chief executive officer',
    Q806798: 'banker',
    Q6606110: 'industrialist',
    Q215536: 'merchant',
    Q2961975: 'business executive',
    Q911554: 'business magnate',
  },
  politics: {
    Q82955: 'politician',
    Q193391: 'diplomat',
    Q372436: 'statesperson',
  },
  journalism: {
    Q1930187: 'journalist',
    Q17351648: 'newspaper editor',
    Q4178004: 'publicist',
    Q164236: 'war correspondent',
  },
  activism: {
    Q3578589: 'environmentalist',
    Q62933979: 'indigenous leader',
  },
}

export const ACTIVITIES = ['business', 'politics', 'journalism', 'activism', 'other']
/**
 * Death types aligned with ICD-10 groups, in display order.
 * Order also fixes each type's chart color.
 */
export const DEATH_TYPES = [
  'disease',
  'transport accident',
  'other accident',
  'suicide',
  'homicide',
  'undetermined',
  'war & execution',
  'unknown',
]

/** Every occupation QID the elite query should match. */
export function elitesOccupationIds() {
  return Object.values(OCCUPATION_GROUPS).flatMap((group) => Object.keys(group))
}

export function activityGroup(occupationIds) {
  for (const [group, ids] of Object.entries(OCCUPATION_GROUPS)) {
    if (occupationIds.some((id) => id in ids)) return group
  }
  return 'other'
}

// ICD-10 external-cause ranges (V01–Y36), as [first, last, type].
const EXTERNAL_RANGES = [
  ['V01', 'V99', 'transport accident'],
  ['W00', 'X59', 'other accident'],
  ['X60', 'X84', 'suicide'],
  ['X85', 'Y09', 'homicide'],
  ['Y10', 'Y34', 'undetermined'],
  ['Y35', 'Y36', 'war & execution'],
]

/**
 * Death type from one ICD-10 code (or range such as "C00-C97").
 * Injuries without intent (chapters S and T) count as accidents, as ICD
 * coding rules do. Returns null for a code it cannot place.
 */
export function typeFromIcd(code) {
  const match = /^([A-Z])(\d{2})?/.exec(code ?? '')
  if (!match) return null
  const [, letter, digits = '00'] = match
  const key = `${letter}${digits}`
  if (key === 'R99') return 'undetermined'
  if (letter <= 'R' || letter === 'U') return 'disease'
  if (letter === 'S' || letter === 'T') return 'other accident'
  const range = EXTERNAL_RANGES.find(([first, last]) => key >= first && key <= last)
  return range ? range[2] : null
}

/**
 * Wikidata items whose type cannot come from an ICD code or a parent class,
 * or whose ICD code would mislead. Reviewed by hand (December 2026).
 */
const EXPLICIT_TYPES = {
  // manners of death (P1196)
  Q3739104: 'disease', // natural causes
  Q12136: 'disease', // disease
  Q191089: 'disease', // old age
  Q21142718: 'other accident', // accidental death
  Q171558: 'other accident', // accident
  Q149086: 'homicide', // homicide
  Q855919: 'undetermined', // unnatural death
  Q117007836: 'undetermined', // undetermined
  Q15729048: 'undetermined', // pending investigation
  Q25476356: 'undetermined', // death in custody
  Q1036604: 'undetermined', // line-of-duty death
  // intent unknown, so not the ICD default (accident or assault)
  Q2140674: 'undetermined', // gunshot wound (ICD X95 = assault)
  Q15824243: 'undetermined', // shot to the head
  Q2252077: 'undetermined', // shooting
  Q12796: 'undetermined', // firearm
  Q3054261: 'undetermined', // explosive device
  Q40867: 'undetermined', // poison
  Q175111: 'undetermined', // hanging to death (suicide or execution)
  Q220277: 'undetermined', // defenestration
  Q130757859: 'undetermined', // fall out of a window
  // executions, war and state violence (ICD Y35–Y36)
  Q8454: 'war & execution', // capital punishment
  Q15747939: 'war & execution', // execution by shooting
  Q204933: 'war & execution', // decapitation (ICD S18 = neck injury)
  Q12287716: 'war & execution', // People's Court (Bulgaria, 1944–45)
  Q187650: 'war & execution', // Great Purge
  Q210392: 'war & execution', // killed in action
  Q18663901: 'war & execution', // death in battle
  Q1056901: 'war & execution', // casualty
  Q2763: 'war & execution', // The Holocaust
  Q80034: 'war & execution', // Armenian Genocide
  Q9388656: 'war & execution', // Palmiry massacre
  // homicide without a parent class saying so
  Q2223653: 'homicide', // terrorist attack
  Q891854: 'homicide', // bomb attack
  Q11244: 'homicide', // car bomb
  Q51159762: 'homicide', // deliberate poisoning
  Q664971: 'homicide', // ligature strangulation
  Q132781: 'homicide', // torture
  Q191503: 'homicide', // duel
  Q56514238: 'homicide', // mass killing
  Q34581: 'disease', // childbirth (ICD O)
  Q207550: 'disease', // infarction
  Q4651894: 'disease', // death from AIDS-related complications
  Q770709: 'other accident', // blunt trauma (injury without intent, ICD S/T)
  Q1259359: 'homicide', // drive-by shooting
  Q2380335: 'war & execution', // airstrike
  Q178795: 'war & execution', // land mine
  Q554308: 'war & execution', // mortar ammunition
  // added with Belarus, Serbia, Slovakia and Hungary (December 2026)
  Q275466: 'disease', // embolism (first ICD code T79.1 is traumatic embolism)
  Q107538694: 'disease', // ischemic stroke
  Q1145328: 'undetermined', // strangling (assault or execution)
  Q468455: 'undetermined', // death by burning (execution, torture or accident)
  Q650711: 'war & execution', // combat
  Q678146: 'war & execution', // bombardment
  Q628505: 'war & execution', // labor camp
}

// Keywords in parent-class labels, checked in this order.
const PARENT_KEYWORDS = [
  ['war & execution', ['capital punishment', 'execution', 'battle', 'airstrike', 'war crime', 'killed in action']],
  ['homicide', ['homicide', 'murder', 'terrorist', 'assault']],
  ['suicide', ['suicide']],
  ['transport accident', ['aviation', 'aircraft', 'traffic', 'railway', 'transport collision', 'tram']],
  ['other accident', ['accident', 'falling', 'fire', 'earthquake', 'lightning']],
  ['disease', ['disease', 'cancer', 'neoplasm', 'tumor', 'syndrome', 'infection', 'failure', 'pneumonia',
    'embolism', 'thrombosis', 'bleeding', 'infarction', 'pandemic', 'health problem', 'symptom']],
]

function typeFromParents(parents) {
  for (const [type, keywords] of PARENT_KEYWORDS) {
    for (const parent of parents) {
      if (keywords.some((k) => parent.toLowerCase().includes(k))) return { type, parent }
    }
  }
  return null
}

/**
 * Death type of one cause or manner item, with the rule that decided it:
 * explicit table, then ICD-10 code (P494), then parent-class keywords.
 */
export function causeType({ id, icd, parents }) {
  if (EXPLICIT_TYPES[id]) return { type: EXPLICIT_TYPES[id], rule: 'explicit' }
  for (const code of icd) {
    const type = typeFromIcd(code)
    if (type) return { type, rule: `icd ${code}` }
  }
  const fromParent = typeFromParents(parents)
  if (fromParent) return { type: fromParent.type, rule: `parent "${fromParent.parent}"` }
  return { type: 'undetermined', rule: 'no match' }
}

// When a person has several causes, the most specific external type wins.
const PRIORITY = [
  'war & execution',
  'homicide',
  'suicide',
  'transport accident',
  'other accident',
  'undetermined',
  'disease',
]

/**
 * Death type of a person from cause (P509) and manner (P1196) QIDs.
 * `types` maps item QIDs to a death type; an unlisted item is undetermined.
 * Nothing recorded gives 'unknown'.
 */
export function deathType({ causes, manners }, types) {
  const ids = [...causes, ...manners]
  if (ids.length === 0) return 'unknown'
  const found = ids.map((id) => types[id] ?? 'undetermined')
  return PRIORITY.find((type) => found.includes(type))
}
