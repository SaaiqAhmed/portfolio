// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leavingList } from './back-link'
import { Catalogue } from './catalogue'

vi.mock('./back-link', () => ({ leavingList: vi.fn() }))

// In a browser, Next re-renders whatever reads the address when `history.replaceState` changes
// it. These two pieces stand in for that.
vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (notify) => {
          window.addEventListener('address', notify)
          return () => window.removeEventListener('address', notify)
        },
        () => window.location.search,
      ),
    ),
}))
const replaceState = window.history.replaceState.bind(window.history)
window.history.replaceState = (...args) => {
  replaceState(...args)
  window.dispatchEvent(new Event('address'))
}

const tile = (name: string) => <a href={`/projects/${name.toLowerCase()}`}>{name}</a>
const items = [
  {
    slug: 'forecast',
    tech: ['python', 'r'],
    year: 2023,
    tags: ['university'],
    tile: tile('Forecast'),
  },
  {
    slug: 'dashboard',
    tech: ['python', 'sql'],
    year: 2025,
    tags: ['university'],
    tile: tile('Dashboard'),
  },
  {
    slug: 'wardrobe',
    tech: ['typescript'],
    year: 2025,
    tags: ['personal'],
    tile: tile('Wardrobe'),
  },
]
const option = (label: string) => ({ value: label.toLowerCase(), label })
const facets = [
  {
    group: 'tech' as const,
    label: 'Technology',
    options: ['Python', 'R', 'TypeScript'].map(option),
  },
  { group: 'year' as const, label: 'Year', options: ['2025', '2023'].map(option) },
  { group: 'tag' as const, label: 'Tag', options: ['Personal', 'University'].map(option) },
]

/** Opens the project list at an address, as a visitor arriving there would. */
function visit(address = '/projects') {
  window.history.replaceState(null, '', address)
  render(<Catalogue items={items} facets={facets} />)
}

const press = (name: string) => fireEvent.click(screen.getAllByRole('button', { name }).at(-1)!)
const pressed = (name: string) =>
  screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true'
const projects = () => screen.queryAllByRole('link').map((link) => link.textContent)
const count = () => screen.getByRole('status').textContent
/** The layout the tiles are drawn in: the stylesheet reads it from the list itself. */
const layout = () => screen.getAllByRole('list').at(-1)!.getAttribute('data-view')

// A browser's storage, kept in memory, so the tests do not depend on what Node offers in its place.
const stored = new Map<string, string>()
beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  })
})
afterEach(cleanup)

describe('a project opened from the list', () => {
  it('is noted for its way back, unless it was opened in another tab', () => {
    visit()
    const tile = screen.getByRole('link', { name: 'Forecast' })
    // Nothing here can follow a link.
    tile.addEventListener('click', (event) => event.preventDefault())

    fireEvent.click(tile, { ctrlKey: true })
    expect(leavingList).not.toHaveBeenCalled()
    fireEvent.click(tile)
    expect(leavingList).toHaveBeenCalledWith('/projects/forecast')
  })
})

describe('the layout of the project list', () => {
  it('starts as a grid of every project', () => {
    visit()
    expect(layout()).toBe('grid')
    expect([pressed('Grid'), pressed('List')]).toEqual([true, false])
    expect(projects()).toEqual(['Forecast', 'Dashboard', 'Wardrobe'])
    expect(count()).toBe('3 projects')
  })

  it('switches to a list and back, and keeps the choice in the address', () => {
    visit()
    press('List')
    expect(layout()).toBe('list')
    expect([pressed('Grid'), pressed('List')]).toEqual([false, true])
    expect(window.location.search).toBe('?view=list')

    press('Grid')
    expect(layout()).toBe('grid')
    expect(window.location.search).toBe('?view=grid')
  })

  it('is remembered on the next visit', () => {
    visit()
    press('List')
    cleanup()

    visit()
    expect(layout()).toBe('list')
    expect(pressed('List')).toBe(true)
  })

  it('follows a shared address over what was remembered', () => {
    localStorage.setItem('projects-view', 'list')
    visit('/projects?view=grid')
    expect(layout()).toBe('grid')
  })

  it('falls back to the grid for a layout that does not exist', () => {
    localStorage.setItem('projects-view', 'carousel')
    visit('/projects?view=mosaic')
    expect(layout()).toBe('grid')
  })

  it('still switches when the browser refuses to store anything', () => {
    const refuse = () => {
      throw new Error('storage is off')
    }
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse })
    visit()
    expect(layout()).toBe('grid')
    press('List')
    expect(layout()).toBe('list')
  })
})

describe('the filters of the project list', () => {
  it('narrow the list, mark the chip and count what is left', () => {
    visit()
    press('Python')
    expect(projects()).toEqual(['Forecast', 'Dashboard'])
    expect(pressed('Python')).toBe(true)
    expect(count()).toBe('2 of 3 projects')
    expect(new URLSearchParams(window.location.search).getAll('tech')).toEqual(['python'])
  })

  it('come off again when their chip is chosen a second time', () => {
    visit()
    press('Python')
    press('Python')
    expect(pressed('Python')).toBe(false)
    expect(projects()).toHaveLength(3)
    expect(count()).toBe('3 projects')
  })

  it('combine across kinds, and clear in one step without losing the layout', () => {
    visit()
    press('List')
    press('Python')
    press('2025')
    expect(projects()).toEqual(['Dashboard'])
    expect(count()).toBe('1 of 3 projects')

    press('Clear filters')
    expect(projects()).toHaveLength(3)
    expect(layout()).toBe('list')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('explain an empty result and offer the way out', () => {
    visit()
    press('TypeScript')
    press('University')
    expect(projects()).toEqual([])
    expect(count()).toBe('0 of 3 projects')
    expect(screen.getByText('No projects match all of those filters.')).toBeTruthy()

    press('Clear filters')
    expect(projects()).toHaveLength(3)
  })

  it('are read from a shared address', () => {
    visit('/projects?tech=r&view=list')
    expect(projects()).toEqual(['Forecast'])
    expect(pressed('R')).toBe(true)
    expect(layout()).toBe('list')
  })
})
