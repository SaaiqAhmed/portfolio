'use client'

import { useEffect, useRef, type FocusEvent, type ReactNode } from 'react'
import { warp } from './warp'

type Gsap = (typeof import('gsap'))['gsap']

/** How long, in seconds, the transitions take to catch up with the page. */
const CATCH_UP = 0.9
/** How far content rises as it leaves or arrives, as a share of the screen's height. */
const RISE = 0.08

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
 * The transitions between slides. Each slide goes from arriving (0, below the screen) through
 * at rest (1) to leaving upwards (2). Where the page is between two slides sets where each
 * slide should be, and the slides ease there over a moment instead of jumping, so a scroll the
 * browser makes in one jump still plays as a transition. Marked parts: `pin` is content, `halo`
 * is gradient art, `grain` is a slide's grain. Returns how to undo it all and how to finish it
 * at once.
 */
function transitions(gsap: Gsap, deck: HTMLElement) {
  const slides = [...deck.children].map((slide) => {
    const halo = slide.querySelector<HTMLElement>('.halo')
    return {
      pins: [...slide.querySelectorAll<HTMLElement>('.pin')],
      halo,
      lens: halo && warp(halo),
      grain: slide.querySelector<HTMLElement>('.grain'),
    }
  })
  const comeIn = gsap.parseEase('power2.out')
  const goOut = gsap.parseEase('power2.in')
  const fadeOut = gsap.parseEase('power1.in')
  const swell = gsap.parseEase('sine.inOut')
  let tops: number[] = []
  let frame = 0

  /** How far a move that starts at `start` and lasts `length` has gone by `t`, eased. */
  const part = (t: number, start: number, length: number, ease: (p: number) => number) =>
    ease(Math.min(1, Math.max(0, (t - start) / length)))

  // How far the page has gone from each slide to the next (0 to 1), as eased so far.
  const moved = slides.slice(1).map(() => ({ p: 0 }))

  // A slide's look is worked out from where it is alone, never from what it showed before,
  // so however the page jumps about (a reload that opens it further down, a long frame) it
  // shows what it should. Content rises in from below and goes on up and away, its parts one
  // after another. The art pours out of a black hole and falls back in (see warp.ts). The
  // grain grows stronger towards the middle of each move.
  const draw = () => {
    const rise = innerHeight * RISE
    slides.forEach(({ pins, halo, lens, grain }, index) => {
      const t = (index ? moved[index - 1]!.p : 1) + (moved[index]?.p ?? 0)
      pins.forEach((pin, order) => {
        const arrived = part(t, 0.3 + 0.06 * order, 0.45, comeIn)
        const left = part(t, 1 + 0.05 * order, 0.35, goOut)
        pin.style.opacity = String(arrived * (1 - left))
        pin.style.translate = `0 ${rise * (1 - arrived - left)}px`
      })
      if (halo && lens) {
        // How far the art has fallen in: 0 at rest, 1 gone.
        const fallen = 1 - part(t, 0.2, 0.7, comeIn) * (1 - part(t, 1, 0.6, fadeOut))
        halo.style.opacity = String(1 - fallen ** 3)
        // Where it cannot be bent, it twists and shrinks into its centre instead.
        const bent = lens.bend(fallen)
        halo.style.rotate = bent ? '' : `${0.3 * fallen}turn`
        halo.style.scale = bent ? '' : String(1 - 0.8 * fallen)
      }
      grain?.style.setProperty('--flare', String(1 + 0.8 * swell(1 - Math.abs(((t * 2) % 2) - 1))))
    })
  }

  const follow = moved.map((proxy) =>
    gsap.quickTo(proxy, 'p', { duration: CATCH_UP, ease: 'power1.out', onUpdate: draw }),
  )

  /** Where the page is between each slide and the next. */
  const targets = () =>
    moved.map((_, index) => {
      const p = (scrollY - (tops[index + 1]! - innerHeight)) / innerHeight
      return Math.min(1, Math.max(0, p))
    })

  const measure = () => {
    tops = [...deck.children].map((slide) => slide.getBoundingClientRect().top + scrollY)
  }

  /** Puts every slide where the page is, without easing. */
  const now = () => {
    targets().forEach((p, index) => follow[index]!(p, p))
    draw()
  }

  const onScroll = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      targets().forEach((p, index) => {
        if (p !== moved[index]!.p) follow[index]!(p)
      })
    })
  }
  // Slides change height with the window, and also without it: as the font arrives, or as the
  // contact form shows its errors. Either way the slides ease to their new places, and a slide
  // caught on its way moves by the new screen's height.
  const resized = new ResizeObserver(() => {
    measure()
    draw()
    onScroll()
  })

  measure()
  now()
  addEventListener('scroll', onScroll, { passive: true })
  resized.observe(deck)
  return {
    undo: () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      resized.disconnect()
      follow.forEach((set) => set.tween.kill())
      for (const { pins, halo, lens, grain } of slides) {
        lens?.undo()
        for (const element of [...pins, halo, grain])
          for (const name of ['opacity', 'translate', 'rotate', 'scale', '--flare'])
            element?.style.removeProperty(name)
      }
    },
    now,
  }
}

/**
 * The slides of the home page. The stylesheet makes the page settle on one (see globals.css),
 * and for every scroll a visitor makes the browser sees to that. Between two slides GSAP plays
 * a transition (see `transitions`), loaded once the page is up.
 *
 * To show a control the keyboard has reached, though, browsers scroll the page themselves and
 * get it wrong: Firefox settles on the slide and then moves on to centre the control, which
 * leaves the page between two slides with their content faded, and Safari can leave the
 * control off screen. So a control the keyboard reaches has its slide put in place, with the
 * transition finished at once.
 */
export function Deck({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  const finish = useRef(() => {})

  useEffect(() => {
    // A screen too short for the page to settle on each slide gets no transitions: there the
    // page can come to rest between two slides (see globals.css).
    const short = matchMedia('(max-height: 30rem)')
    let undo = () => {}
    // Counts the starts, so that only the latest one, still mounted, sets the transitions up.
    let starts = 0
    const start = () => {
      const mine = ++starts
      undo()
      undo = () => {}
      finish.current = () => {}
      if (short.matches) return
      import('gsap').then(({ gsap }) => {
        if (mine !== starts || short.matches) return
        const made = transitions(gsap, main.current!)
        undo = made.undo
        finish.current = made.now
      })
    }
    start()
    short.addEventListener('change', start)
    return () => {
      starts++
      short.removeEventListener('change', start)
      undo()
    }
  }, [])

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
      finish.current()
      if (performance.now() < until) requestAnimationFrame(hold)
    }
    hold()
  }

  return (
    <main ref={main} className="deck" onFocus={reveal}>
      {children}
    </main>
  )
}
