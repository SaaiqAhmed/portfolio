'use client'

import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Button } from './button'
import { Icon } from './icons'

/**
 * A row of items that scrolls sideways and settles on each item. The scrolling is the
 * browser's own, so touch, trackpads and the keyboard work as they do anywhere else, and a
 * vertical scroll over the row still moves the page. Pointer devices also get arrow buttons.
 */
export function Scroller({ label, children }: { label: string; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(true)

  useEffect(() => {
    const row = track.current!
    const measure = () => {
      setAtStart(row.scrollLeft <= 1)
      setAtEnd(row.scrollLeft + row.clientWidth >= row.scrollWidth - 1)
    }
    const resized = new ResizeObserver(measure)
    resized.observe(row)
    row.addEventListener('scroll', measure, { passive: true })
    return () => {
      resized.disconnect()
      row.removeEventListener('scroll', measure)
    }
  }, [])

  const move = (direction: 1 | -1) => {
    const row = track.current!
    const [first, second] = row.children as unknown as HTMLElement[]
    // One item and its gap; the track's snap points finish the job.
    const distance = second ? second.offsetLeft - first!.offsetLeft : row.clientWidth
    row.scrollBy({ left: direction * distance })
  }

  // Left alone, a browser scrolls an item the keyboard has reached only until its nearest
  // edge shows, and the snapping then pulls the row back, which leaves the item cut off.
  // This takes the row to the item's own resting place. A click needs no such help.
  const reveal = (event: FocusEvent<HTMLUListElement>) => {
    const row = event.currentTarget
    const item = [...row.children].find((child) => child.contains(event.target))
    if (!item || !event.target.matches(':focus-visible')) return
    const [inner, outer] = [item.getBoundingClientRect(), row.getBoundingClientRect()]
    if (inner.left < outer.left || inner.right > outer.right)
      // A frame later, because WebKit's own scroll comes after this event and would cancel it.
      requestAnimationFrame(() => item.scrollIntoView({ inline: 'start', block: 'nearest' }))
  }

  return (
    <div>
      {/* The row runs to both edges of the screen, however wide the page around it is, and
          its first item still lines up with the page. `--bleed` is the distance between the
          two. The space above and below gives a card room to turn over without being clipped. */}
      <ul
        ref={track}
        aria-label={label}
        onFocus={reveal}
        className="-mx-(--bleed) -my-10 flex snap-x snap-mandatory scroll-px-(--bleed) gap-6 overflow-x-auto overflow-y-hidden overscroll-x-contain px-(--bleed) py-10 [--bleed:calc(max(0px,(100vw_-_var(--container-page))_/_2)_+_var(--spacing-gutter))] [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {children}
      </ul>
      <div
        className={`mt-8 hidden justify-end gap-3 pointer-fine:flex ${atStart && atEnd ? 'invisible' : ''}`}
      >
        <Button variant="icon" disabled={atStart} onClick={() => move(-1)}>
          <Icon name="arrow-left" />
          <span className="sr-only">Scroll back</span>
        </Button>
        <Button variant="icon" disabled={atEnd} onClick={() => move(1)}>
          <Icon name="arrow-right" />
          <span className="sr-only">Scroll forward</span>
        </Button>
      </div>
    </div>
  )
}
