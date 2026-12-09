'use client'

import { useEffect, useRef, type FocusEvent, type ReactNode } from 'react'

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
 * The transitions between slides. Each slide has one timeline: arriving from below (0 to 1),
 * at rest (1), leaving upwards (1 to 2). Where the page is between two slides sets where each
 * timeline should be, and the timelines ease there over a moment instead of jumping, so a
 * scroll the browser makes in one jump still plays as a transition. Marked parts: `pin` is
 * content, `halo` is gradient art, `grain` is a slide's grain. Returns how to undo it all and
 * how to finish it at once.
 */
function transitions(gsap: Gsap, deck: HTMLElement) {
  const slides = [...deck.children] as HTMLElement[]
  const sky = document.querySelector<HTMLElement>('[data-sky]')
  const rise = () => innerHeight * RISE
  let tops: number[] = []
  let frame = 0

  // How far the page has gone from each slide to the next (0 to 1), as eased so far.
  const moved = slides.slice(1).map(() => ({ p: 0 }))
  const timelines: GSAPTimeline[] = []

  const draw = () => {
    slides.forEach((_, index) => {
      const arrived = index ? moved[index - 1]!.p : 1
      const left = moved[index]?.p ?? 0
      timelines[index]!.time(arrived + left)
    })
    // The stars drift up a little with each slide.
    const travelled = moved.reduce((sum, { p }) => sum + p, 0)
    if (sky) sky.style.translate = `0 ${(-3 * travelled).toFixed(3)}vh`
  }

  const context = gsap.context(() => {
    for (const slide of slides) {
      const pins = slide.querySelectorAll('.pin')
      const halo = slide.querySelector('.halo')
      const grain = slide.querySelector('.grain')
      const timeline = gsap.timeline({ paused: true })
      // Both ends of every move are written out. The timelines are measured again whenever the
      // slides change height, and a move that took its start from the page would then start
      // from wherever the slide was left: a slide left faded would stay faded when the page
      // came back to it.
      const leave = { immediateRender: false }
      timeline
        .fromTo(
          pins,
          { opacity: 0, y: rise },
          { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out' },
          0.3,
        )
        .fromTo(
          pins,
          { opacity: 1, y: 0 },
          {
            ...leave,
            opacity: 0,
            y: () => -rise(),
            duration: 0.35,
            stagger: 0.05,
            ease: 'power2.in',
          },
          1,
        )
      if (halo)
        timeline
          .fromTo(
            halo,
            { opacity: 0, scale: 0.85 },
            { opacity: 1, scale: 1, duration: 0.7, ease: 'power2.out' },
            0.2,
          )
          .fromTo(
            halo,
            { opacity: 1, scale: 1 },
            { ...leave, opacity: 0, scale: 1.3, duration: 0.6, ease: 'power1.in' },
            1,
          )
      // The grain grows stronger towards the middle of the move, on both slides alike.
      if (grain)
        timeline.fromTo(
          grain,
          { '--flare': 1 },
          { '--flare': 1.8, duration: 0.5, ease: 'sine.inOut', repeat: 3, yoyo: true },
          0,
        )
      timelines.push(timeline)
    }
  })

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
    tops = slides.map((slide) => slide.getBoundingClientRect().top + scrollY)
    timelines.forEach((timeline) => timeline.invalidate())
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
  // contact form shows its errors. Either way the slides ease to their new places.
  const resized = new ResizeObserver(() => {
    measure()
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
      context.revert()
      sky?.style.removeProperty('translate')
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
