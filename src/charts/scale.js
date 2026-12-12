/** Linear scale from a domain [d0, d1] to a range [r0, r1]. */
export const linear = ([d0, d1], [r0, r1]) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0)

/** Log scale; values are clamped into the domain so marks stay on the plot. */
export const log = ([d0, d1], [r0, r1]) => (v) => {
  const c = Math.min(Math.max(v, d0), d1)
  return r0 + ((Math.log(c) - Math.log(d0)) / (Math.log(d1) - Math.log(d0))) * (r1 - r0)
}

export const ratioText = (r) => (r === null || r === undefined ? '—' : `${r < 10 ? r.toFixed(1) : Math.round(r)}×`)
