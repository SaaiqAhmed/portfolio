'use client'

import type { FocusEvent, ReactNode } from 'react'

/** Puts the page where this slide covers the screen, unless it is there already. */
function rest(slide: Element) {
  // Never where the page may rest between two slides (a short screen, see globals.css), and
  // never while the visitor has zoomed in or a phone's keyboard is up.
  const view = window.visualViewport
  if (!getComputedStyle(document.documentElement).scrollSnapType.includes('mandatory')) return
  if (view && (view.scale !== 1 || view.height < innerHeight - 1)) return
  const { top, bottom } = slide.getBoundingClientRect()
  const away = Math.max(top, Math.min(0, bottom - innerHeight))
  if (Math.round(away)) scrollBy({ top: away, behavior: 'instant' })
}

/**
 * The slides of the home page. The stylesheet makes the page settle on one (see globals.css),
 * and for every scroll a visitor makes the browser sees to that. To show a control the
 * keyboard has reached, though, browsers scroll the page themselves and get it wrong: Firefox
 * settles on the slide and then moves on to centre the control, which leaves the page between
 * two slides with their content faded, and Safari can leave the control off screen. So a
 * control the keyboard reaches has its slide put in place.
 */
export function Deck({ children }: { children: ReactNode }) {
  const reveal = (event: FocusEvent<HTMLElement>) => {
    const control = event.target
    const slide = control.closest('.deck > section')
    // A press of the mouse lands on something that is in view already.
    if (!slide || !control.matches(':focus-visible')) return
    // Firefox's second move comes a frame or two later and Safari's own scroll comes after
    // this event, so the slide is held in place for a moment and not only put there once.
    const until = performance.now() + 250
    const hold = () => {
      if (document.activeElement !== control) return
      rest(slide)
      if (performance.now() < until) requestAnimationFrame(hold)
    }
    hold()
  }

  return (
    <main className="deck" onFocus={reveal}>
      {children}
    </main>
  )
}
