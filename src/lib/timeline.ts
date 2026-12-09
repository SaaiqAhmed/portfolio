/**
 * Where each event's node sits along the rail, from 0 (the first event) to 1 (the latest).
 * Nodes are placed in proportion to time, so the gaps between them show how long passed.
 * Events close together would overlap, so no two nodes sit nearer than `minGap`.
 */
export function placeNodes(times: number[], minGap: number) {
  const first = times[0] ?? 0
  const span = (times.at(-1) ?? 0) - first
  const at = times.map((time) => (span ? (time - first) / span : 0))
  // Never ask for more room than the rail has.
  const gap = Math.min(minGap, 1 / Math.max(1, at.length - 1))

  // Push crowded nodes down the rail, then back up from its end if that overshot it.
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i]!, at[i - 1]! + gap)
  if (at.length) at[at.length - 1] = Math.min(at.at(-1)!, 1)
  for (let i = at.length - 2; i >= 0; i--) at[i] = Math.min(at[i]!, at[i + 1]! - gap)
  return at
}
