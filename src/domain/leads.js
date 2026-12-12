/**
 * Leads for the investigation: cells with a significant excess
 * (adjusted p-value q below maxQ and ratio above 1), strongest first.
 */
export function leads(cells, { maxQ = 0.05, max = 3 } = {}) {
  return cells
    .filter((c) => c.enough && c.q !== null && c.q < maxQ && c.ratio > 1)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, max)
}

const one = (x) => x.toFixed(1)

/** One plain sentence built only from the computed numbers. */
export function describeLead(c, countryNames) {
  return (
    `${countryNames[c.country]}: ${c.observed} ${c.type} deaths where ${one(c.expected)} were expected, ` +
    `${one(c.ratio)}× the other elites (95% CI ${one(c.ci[0])}–${one(c.ci[1])}).`
  )
}
