'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './button'
import { Icon } from './icons'

type Slide = { alt: string; picture: ReactNode; thumbnail: ReactNode }

/**
 * A project's pictures, one at a time. The pictures sit side by side in a row that scrolls and
 * settles on each one, so a swipe works as it does anywhere on a phone. The arrows, the
 * thumbnails and the arrow keys all scroll that same row. The frame keeps one shape, so the
 * page beneath it never moves.
 */
export function Gallery({ label, slides }: { label: string; slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null)
  const thumbnails = useRef<HTMLUListElement>(null)
  const [current, setCurrent] = useState(0)

  // Keep the current thumbnail in sight when its row is longer than the screen. Scrolling the
  // row itself, not `scrollIntoView`, leaves the page where it is.
  useEffect(() => {
    const row = thumbnails.current
    const thumbnail = row?.children[current] as HTMLElement | undefined
    if (!row || !thumbnail) return
    row.scrollTo({ left: thumbnail.offsetLeft - (row.clientWidth - thumbnail.offsetWidth) / 2 })
  }, [current])

  const show = (index: number) => {
    const row = track.current!
    row.scrollTo({ left: Math.max(0, Math.min(index, slides.length - 1)) * row.clientWidth })
  }

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (!step) return
        event.preventDefault()
        show(current + step)
      }}
    >
      <div
        ref={track}
        // Focusable, so the keyboard can reach the pictures even where there are no thumbnails.
        tabIndex={0}
        onScroll={(event) => {
          const row = event.currentTarget
          setCurrent(Math.round(row.scrollLeft / row.clientWidth))
        }}
        className="flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-card bg-surface [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {slides.map(({ picture }, index) => (
          <div
            // The pictures never change order, and two may share a description.
            key={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
            className="size-full shrink-0 snap-center"
          >
            {picture}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        // The arrows sit beside the thumbnails, not over the picture, where a pale screenshot
        // would hide them.
        <div className="mt-3 flex items-center gap-3">
          <ul
            ref={thumbnails}
            className="relative flex min-w-0 flex-1 gap-3 overflow-x-auto p-1 [scrollbar-width:none] motion-safe:scroll-smooth"
          >
            {slides.map(({ alt, thumbnail }, index) => (
              <li key={index} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Show picture ${index + 1}: ${alt}`}
                  aria-current={index === current}
                  onClick={() => show(index)}
                  className="block aspect-[16/10] w-20 overflow-hidden rounded-chip opacity-60 outline-offset-2 transition-opacity duration-(--duration-quick) hover:opacity-100 aria-[current=true]:opacity-100 aria-[current=true]:outline-2 aria-[current=true]:outline-ink sm:w-24"
                >
                  {thumbnail}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button variant="icon" disabled={current === 0} onClick={() => show(current - 1)}>
              <Icon name="arrow-left" />
              <span className="sr-only">Previous picture</span>
            </Button>
            <Button
              variant="icon"
              disabled={current === slides.length - 1}
              onClick={() => show(current + 1)}
            >
              <Icon name="arrow-right" />
              <span className="sr-only">Next picture</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
