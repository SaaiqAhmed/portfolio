'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { GROUPS, isView, matches, toggle, type Group, type View } from '@/lib/filters'
import { leavingList } from './back-link'
import { Button } from './button'
import { Icon } from './icons'
import styles from './catalogue.module.css'

type Props = {
  /** Every project: what it can be filtered by, and its tile, already rendered. */
  items: {
    slug: string
    tech: readonly string[]
    year: number
    tags: readonly string[]
    tile: ReactNode
  }[]
  /** The filters on offer, one entry per kind. An option's label can carry a logo. */
  facets: { group: Group; label: string; options: { value: string; label: ReactNode }[] }[]
}

// The layout a visitor last chose is kept in their browser, for their next visit.
const STORED = 'projects-view'

function onStorage(notify: () => void) {
  window.addEventListener('storage', notify)
  return () => window.removeEventListener('storage', notify)
}

function storedView(): View {
  try {
    const stored = localStorage.getItem(STORED)
    return isView(stored) ? stored : 'grid'
  } catch {
    // Storage can be switched off. The layout then starts as a grid on every visit.
    return 'grid'
  }
}

const count = (n: number) => `${n} project${n === 1 ? '' : 's'}`

function Shelves({
  items,
  facets,
  params,
  view,
  early = false,
}: Props & { params: URLSearchParams; view: View; early?: boolean }) {
  const shown = items.filter((item) => matches(item, params))
  const filtered = GROUPS.some((group) => params.has(group))

  // The address is the state: writing it re-renders the catalogue, and it is what gets shared.
  const show = (next: URLSearchParams, layout = view) => {
    next.set('view', layout)
    window.history.replaceState(null, '', `?${next}`)
  }
  const choose = (layout: View) => {
    try {
      localStorage.setItem(STORED, layout)
    } catch {
      // Storage is switched off, so the choice lasts for this visit only.
    }
    show(new URLSearchParams(params), layout)
  }

  return (
    <div className="data-early:invisible">
      {early && (
        // The page is built before anyone's address or saved layout is known, so it arrives as
        // the full grid. Where that is not what this visitor should see, hide it for the moment
        // it takes the real state to load, so the wrong list never flashes up. If the rest of
        // the page's code never arrives, the full list comes back by itself.
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(location.search||localStorage.getItem("${STORED}")==="list"){const e=document.currentScript.parentElement;e.dataset.early="";setTimeout(()=>delete e.dataset.early,4000)}}catch{}`,
          }}
        />
      )}

      <div className="grid gap-4">
        {facets.map(({ group, label, options }) => (
          <div
            key={group}
            role="group"
            aria-labelledby={`filter-${group}`}
            className="grid gap-x-6 gap-y-2 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
          >
            <p id={`filter-${group}`} className="text-small text-mute sm:pt-1.5">
              {label}
            </p>
            <ul className="flex flex-wrap gap-2">
              {options.map((option) => (
                <li key={option.value}>
                  <Button
                    variant="chip"
                    aria-pressed={params.getAll(group).includes(option.value)}
                    onClick={() => show(toggle(params, group, option.value))}
                  >
                    {option.label}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-10 mb-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <p role="status" className="text-small">
          {filtered ? `${shown.length} of ${count(items.length)}` : count(items.length)}
        </p>
        {filtered && (
          <Button variant="chip" onClick={() => show(new URLSearchParams())}>
            Clear filters
          </Button>
        )}
        <div role="group" aria-label="Layout" className="ml-auto flex gap-2">
          <Button variant="icon" aria-pressed={view === 'grid'} onClick={() => choose('grid')}>
            <Icon name="grid" />
            <span className="sr-only">Grid</span>
          </Button>
          <Button variant="icon" aria-pressed={view === 'list'} onClick={() => choose('list')}>
            <Icon name="list" />
            <span className="sr-only">List</span>
          </Button>
        </div>
      </div>

      {shown.length ? (
        <ul
          className={styles.tiles}
          data-view={view}
          // Lets the project page know that its visitor came from here. A click that opens the
          // project in another tab or window, or saves it, leaves this one on the list.
          onClickCapture={(event) => {
            const link = (event.target as Element).closest('a')
            if (link && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey))
              leavingList(link.pathname)
          }}
        >
          {shown.map((item) => (
            <li key={item.slug}>{item.tile}</li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-start gap-4 border-t border-line py-16">
          <p className="display text-h3">No projects match all of those filters.</p>
          <p className="text-mute">Take one off, or clear them all to see every project.</p>
          <Button onClick={() => show(new URLSearchParams())}>Clear filters</Button>
        </div>
      )}
    </div>
  )
}

function Live(props: Props) {
  const params = useSearchParams()
  const stored = useSyncExternalStore(onStorage, storedView, () => 'grid' as const)
  const inAddress = params.get('view')
  return <Shelves {...props} params={params} view={isView(inAddress) ? inAddress : stored} />
}

/**
 * The browsable list of projects: filters, a count, a choice of grid or list, and the tiles.
 * Reading the address is only possible in the browser, so the page is built with the full,
 * unfiltered grid, which is also what a visitor without JavaScript gets.
 */
export function Catalogue(props: Props) {
  return (
    <Suspense fallback={<Shelves {...props} params={new URLSearchParams()} view="grid" early />}>
      <Live {...props} />
    </Suspense>
  )
}
