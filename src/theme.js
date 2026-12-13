/**
 * Chart colors for the dark cockpit surface (#191919).
 * Categorical slots are the validated dark palette (all checks pass);
 * each death type keeps its slot everywhere, whatever the filters.
 */
export const TYPE_COLORS = {
  disease: '#338ced',
  'transport accident': '#e76624',
  'other accident': '#00a888',
  suicide: '#d28e05',
  homicide: '#e24d8b',
  undetermined: '#0aac23',
  'war & execution': '#9887ef',
  unknown: '#474747',
}

export const INK = '#efefef'
export const INK_2 = '#9c9c9c'
export const GRID = '#303030'
export const AXIS = '#474747'
export const SURFACE = '#191919'
export const ALERT = '#eb6263' // diverging red pole: excess
export const LOW = '#338ced' // diverging blue pole: deficit
export const MID = '#383838' // diverging neutral midpoint

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => {
  const [x, y] = [hex(a), hex(b)]
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}

/**
 * Diverging color for an observed/expected ratio on a log scale:
 * gray at 1, red for excess, blue for deficit, saturating at 4× and ¼.
 * `mid` is the gray at 1 (the map uses a lighter one, to stand out from the land around it).
 */
export function ratioColor(ratio, mid = MID) {
  if (ratio === null || ratio === undefined) return '#222222'
  const t = Math.max(-1, Math.min(1, Math.log2(Math.max(ratio, 1e-3)) / 2))
  return t >= 0 ? mix(mid, ALERT, t) : mix(mid, LOW, -t)
}

/**
 * Map land, in steps of lightness on the dark surface: land outside the
 * tool, countries not loaded (both neutral, so they never read as a ratio),
 * then loaded countries: ratio colors around `mid`, outlined in light gray.
 */
export const MAP = {
  outside: '#252525',
  outsideStroke: '#333333',
  notLoaded: '#3a3a3a',
  notLoadedStroke: '#545454',
  mid: '#707070',
  loadedStroke: INK_2,
  tooFew: '#2b2b2b',
}
