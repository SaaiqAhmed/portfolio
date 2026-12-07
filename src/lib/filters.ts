// The project catalogue keeps its state in the address, as `?tech=python&tech=r&year=2024&view=list`,
// so a filtered list can be shared and the Back button returns to it.

/** The kinds of filter. Each is also the name of its values in the address. */
export const GROUPS = ['tech', 'year', 'tag'] as const
export type Group = (typeof GROUPS)[number]

export type View = 'grid' | 'list'
export const isView = (value: unknown): value is View => value === 'grid' || value === 'list'

type Filterable = { tech: readonly string[]; year: number; tags: readonly string[] }

/**
 * Whether a project passes the filters in the address. Choices of the same kind widen the list
 * (Python or R), and each further kind narrows it (and from 2024).
 */
export function matches(project: Filterable, params: URLSearchParams) {
  const has = { tech: project.tech, year: [String(project.year)], tag: project.tags }
  return GROUPS.every((group) => {
    const chosen = params.getAll(group)
    return !chosen.length || chosen.some((value) => has[group].includes(value))
  })
}

/** The address query with one filter switched on if it was off, and off if it was on. */
export function toggle(params: URLSearchParams, group: Group, value: string) {
  const next = new URLSearchParams(params)
  const chosen = next.getAll(group)
  const kept = chosen.filter((other) => other !== value)
  next.delete(group)
  for (const each of kept.length < chosen.length ? kept : [...chosen, value]) {
    next.append(group, each)
  }
  return next
}
