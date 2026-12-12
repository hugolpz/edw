/** Natural log of k! by summation (exact enough for death counts). */
function logFactorial(k) {
  let sum = 0
  for (let i = 2; i <= k; i++) sum += Math.log(i)
  return sum
}

/**
 * One-sided p-value: probability of observing at least `o` events when `e`
 * are expected (Poisson). Computed in log space so large counts stay finite.
 */
export function poissonUpperP(o, e) {
  if (o <= 0) return 1
  if (e <= 0) return 0
  let below = 0
  let logTerm = -e // log P(X = 0)
  for (let k = 0; k < o; k++) {
    below += Math.exp(logTerm)
    logTerm += Math.log(e) - Math.log(k + 1)
  }
  return Math.max(0, Math.min(1, 1 - below)) || Math.exp(o * Math.log(e) - e - logFactorial(o))
}

/** 95% (by default) confidence interval of an observed Poisson count, Byar approximation. */
export function poissonCI(o, z = 1.96) {
  const high = (o + 1) * (1 - 1 / (9 * (o + 1)) + z / (3 * Math.sqrt(o + 1))) ** 3
  if (o === 0) return [0, high]
  const low = o * (1 - 1 / (9 * o) - z / (3 * Math.sqrt(o))) ** 3
  return [low, high]
}

/**
 * Funnel-plot control limits for an observed/expected ratio at expected count
 * `e`, from the square-root approximation of the Poisson distribution
 * (sd of √O is about 1/2). z = 1.96 gives 95% limits, 3.09 gives 99.8%.
 */
export function funnelLimits(e, z = 1.96) {
  const root = Math.sqrt(e)
  const low = root > z / 2 ? (root - z / 2) ** 2 / e : 0
  const high = (root + z / 2) ** 2 / e
  return [low, high]
}

/** Benjamini–Hochberg adjusted p-values (false discovery rate), in input order. */
export function benjaminiHochberg(pValues) {
  const n = pValues.length
  const order = pValues.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0])
  const adjusted = new Array(n)
  let running = 1
  for (let rank = n; rank >= 1; rank--) {
    const [p, index] = order[rank - 1]
    running = Math.min(running, (p * n) / rank)
    adjusted[index] = running
  }
  return adjusted
}

/**
 * Upper CUSUM of standardized Poisson excess, z = (O − E) / √E.
 * `alarm` is the first index where the sum passes h; `onset` is the index
 * where that run of excess started. Both null without an alarm.
 */
export function cusum(points, { k = 0.5, h = 4 } = {}) {
  const values = []
  let sum = 0
  let runStart = 0
  let alarm = null
  let onset = null
  points.forEach(({ observed, expected }, i) => {
    const z = expected > 0 ? (observed - expected) / Math.sqrt(expected) : 0
    if (sum === 0) runStart = i
    sum = Math.max(0, sum + z - k)
    values.push(sum)
    if (alarm === null && sum > h) {
      alarm = i
      onset = runStart
    }
  })
  return { values, alarm, onset }
}
