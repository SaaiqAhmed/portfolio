import { describe, expect, it } from 'vitest'
import { matches, toggle } from './filters'

const projects = {
  forecast: { tech: ['python', 'r'], year: 2023, tags: ['university'] },
  dashboard: { tech: ['python', 'sql'], year: 2025, tags: ['university'] },
  wardrobe: { tech: ['typescript'], year: 2025, tags: ['personal'] },
}

/** The names of the projects a visitor is left with for an address such as `tech=r&year=2025`. */
const shown = (query: string) =>
  Object.entries(projects)
    .filter(([, project]) => matches(project, new URLSearchParams(query)))
    .map(([name]) => name)

describe('filtering projects', () => {
  it('shows every project when nothing is chosen', () => {
    expect(shown('')).toEqual(['forecast', 'dashboard', 'wardrobe'])
  })

  it('widens the list with each choice of the same kind', () => {
    expect(shown('tech=r')).toEqual(['forecast'])
    expect(shown('tech=r&tech=typescript')).toEqual(['forecast', 'wardrobe'])
  })

  it('narrows the list with each further kind', () => {
    expect(shown('tech=python')).toEqual(['forecast', 'dashboard'])
    expect(shown('tech=python&year=2025')).toEqual(['dashboard'])
    expect(shown('tech=python&year=2025&tag=personal')).toEqual([])
  })

  it('filters by year and by tag on their own', () => {
    expect(shown('year=2025')).toEqual(['dashboard', 'wardrobe'])
    expect(shown('tag=university')).toEqual(['forecast', 'dashboard'])
  })

  it('shows nothing for a value no project has', () => {
    expect(shown('tech=cobol')).toEqual([])
  })

  it('ignores the parts of the address that are not filters', () => {
    expect(shown('view=list&utm_source=mail')).toEqual(['forecast', 'dashboard', 'wardrobe'])
  })
})

describe('switching one filter', () => {
  it('turns it on, keeping the others and the layout', () => {
    const next = toggle(new URLSearchParams('tech=python&view=list'), 'tech', 'r')
    expect(next.getAll('tech')).toEqual(['python', 'r'])
    expect(next.get('view')).toBe('list')
  })

  it('turns it off when it was on', () => {
    const next = toggle(new URLSearchParams('tech=python&tech=r&year=2025'), 'tech', 'python')
    expect(next.getAll('tech')).toEqual(['r'])
    expect(next.getAll('year')).toEqual(['2025'])
  })

  it('leaves the address it was given untouched', () => {
    const before = new URLSearchParams('tech=python')
    toggle(before, 'tech', 'python')
    expect(before.toString()).toBe('tech=python')
  })
})
