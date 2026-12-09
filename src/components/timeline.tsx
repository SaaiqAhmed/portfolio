'use client'

import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { flown, frame, within, type Route } from '@/lib/map'
import styles from './timeline.module.css'

type Props = {
  /** One node per event, in order: its year, and how far down the rail it sits (0 to 1). */
  nodes: { year: number; at: number }[]
  /**
   * Everything on the timeline, in order, already rendered. `node` is the node that is current
   * while the entry shows. A map interlude also brings the flight it draws.
   */
  entries: { id: string; node: number; route?: Route; body: ReactNode }[]
}

type Anime = typeof import('animejs')

// The flight waits for a moment before it leaves Perth, and for longer once it reaches
// Melbourne, as shares of the map's stretch of scrolling: a quick scroll still sees it land.
const WAIT = 0.06
const LAND = 0.22

const railY = (at: number) => `${4 + at * 92}%`

/**
 * Redraws a map (see RouteMap) for a flight that is `p` of the way through, from 0 to 1.
 * With no `p` it draws the finished picture: the whole country and the whole flight.
 */
function drawRoute(map: SVGSVGElement, route: Route, p?: number) {
  const box = p === undefined ? route.full : frame(route, p)
  const { via, head } = flown(route, p ?? 1)
  const [geography, comet, ...cities] = map.children
  geography!.setAttribute('viewBox', box.map((n) => n.toFixed(1)).join(' '))
  geography!.lastElementChild!.setAttribute(
    'd',
    `M${route.from.join(' ')}Q${via.map((n) => n.toFixed(1)).join(' ')} ${head.map((n) => n.toFixed(1)).join(' ')}`,
  )
  const at = within(head, box)
  for (const dot of comet!.children) {
    dot.setAttribute('cx', at.x)
    dot.setAttribute('cy', at.y)
  }
  cities.forEach((city, index) => {
    const { x, y } = within(index ? route.to : route.from, box)
    const [dot, name, ring] = city.children
    for (const part of [dot, ring]) {
      part!.setAttribute('cx', x)
      part!.setAttribute('cy', y)
    }
    name!.setAttribute('x', x)
    name!.setAttribute('y', y)
  })
  const done = p ?? 1
  map.toggleAttribute('data-flying', done > 0.01 && done < 0.985)
  map.toggleAttribute('data-arrived', done >= 0.985)
}

/**
 * A map whose flight follows the page. The flight eases after the scroll for a moment instead
 * of jumping with it (anime.js), so a page that moves in steps still flies smoothly. Perth's
 * ring spreads while the flight waits to leave, and Melbourne's dot lands with a spring.
 */
function flight(anime: Anime, map: SVGSVGElement, route: Route) {
  const { createAnimatable, animate, spring } = anime
  const [, , from, to] = map.children
  const shown = { p: 0 }
  let arrived = map.hasAttribute('data-arrived')
  // Showing the finished picture, which the flight must not draw over.
  let whole = false
  // Where the flight was last sent, and whether the map was on stage: a scroll elsewhere on
  // the page sends the same again, which need not restart anything.
  let sent = NaN
  let staged = false
  const ring = from!.lastElementChild as SVGElement
  const waiting = animate(ring, {
    r: [5, 22],
    opacity: [0.7, 0],
    duration: 1600,
    ease: 'out(2)',
    loop: true,
    autoplay: false,
  })
  const follow = createAnimatable(shown, {
    p: 600,
    ease: 'out(3)',
    onRender: () => {
      if (whole) return
      drawRoute(map, route, shown.p)
      const landed = map.hasAttribute('data-arrived')
      if (landed && !arrived) {
        animate(to!.firstElementChild!, {
          scale: [0, 1],
          ease: spring({ bounce: 0.5, duration: 600 }),
        })
        animate(to!.lastElementChild!, {
          r: [5, 26],
          opacity: [0.9, 0],
          duration: 900,
          ease: 'out(3)',
        })
      }
      arrived = landed
    },
  })
  // Paused part way, the ring would hang in the air.
  const stopWaiting = () => {
    waiting.pause()
    ring.style.opacity = '0'
  }
  return {
    /** Flies to `p`, or puts the flight there at once. Without `p`, the finished picture. */
    go(p: number | undefined, current: boolean, now = false) {
      if (p === undefined) {
        if (!whole) {
          whole = true
          stopWaiting()
          drawRoute(map, route)
        }
        return
      }
      if (!whole && !now && p === sent && current === staged) return
      whole = false
      sent = p
      staged = current
      if (current && p < 0.01) waiting.play()
      else stopWaiting()
      follow.p!(p, now ? 0 : 600)
    },
    stop() {
      waiting.revert()
      follow.revert()
    },
  }
}

/**
 * The scroll-driven timeline. Where there is room, the events take turns on a stage that
 * stays put while the page scrolls (the stylesheet decides). Otherwise they are a plain list.
 * Either way the rail fills its nodes as the events are reached. The event arriving on the
 * stage is brought into focus part by part, and its year counts from the one before (GSAP).
 */
export function Timeline({ nodes, entries }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const reached = useRef<SVGRectElement>(null)
  const [current, setCurrent] = useState(0)
  const shown = useRef(current)
  const node = entries[current]?.node ?? -1

  useEffect(() => {
    // Held here, not read from the ref each frame: when the page changes, React empties the
    // ref before it runs this effect's clean-up, and a frame can fall in between.
    const timeline = root.current!
    const items = [...timeline.querySelectorAll<HTMLElement>(`.${styles.entry}`)]
    const steps = [...timeline.querySelector(`.${styles.steps}`)!.children] as HTMLElement[]
    const rail = timeline.querySelector(`.${styles.rail}`)!
    const flights = new Map<number, ReturnType<typeof flight>>()
    let pending = 0
    let gone = false
    let first = true

    const update = () => {
      pending = 0
      // An event taller than the screen cannot share the stage, so the page becomes a list.
      // The stylesheet reads this, and the measurements below then see the layout it chose.
      // The rail is the stage's height below the bar, in the same unit, which a phone's bars
      // sliding away do not change.
      const room = rail.getBoundingClientRect().height - 24
      timeline.toggleAttribute(
        'data-list',
        items.some((item) => item.offsetHeight > room),
      )

      // The steps only take up room while the stage is in use.
      const staged = !!steps[0]?.offsetHeight
      const tops = (staged ? steps : items).map((mark) => mark.getBoundingClientRect().top)
      // On the stage, the step at the top of the screen is the current one. In a list it is
      // the event that has passed two fifths of the way down, or the last one at the end.
      const line = staged ? 1 : window.innerHeight * 0.4
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
      const now =
        !staged && atEnd
          ? tops.length - 1
          : Math.max(
              0,
              tops.findLastIndex((top) => top <= line),
            )
      setCurrent(now)

      flights.forEach((flying, index) => {
        const through = -tops[index]! / steps[index]!.offsetHeight
        const p = staged
          ? Math.min(1, Math.max(0, (through - WAIT) / (1 - WAIT - LAND)))
          : undefined
        flying.go(p, index === now, first)
      })
      first = false
    }
    // Reading the page once a frame is all the work scrolling ever asks for.
    const schedule = () => {
      pending ||= requestAnimationFrame(update)
    }

    // The maps are drawn as finished pictures until anime.js has loaded.
    import('animejs').then((anime) => {
      if (gone) return
      entries.forEach(({ route }, index) => {
        if (route)
          flights.set(index, flight(anime, items[index]!.querySelector('[data-map]')!, route))
      })
      first = true
      schedule()
    })

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      gone = true
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      flights.forEach((flying) => flying.stop())
    }
  }, [entries])

  useEffect(() => {
    reached.current!.style.transform = `scaleY(${nodes[node]?.at ?? 0})`
  }, [nodes, node])

  // The event arriving on the stage comes into focus part by part, rising the way the page
  // moves, and its year counts from the year before. The node that becomes current sends out
  // a ring.
  useEffect(() => {
    const before = shown.current
    shown.current = current
    const timeline = root.current!
    const staged = !!timeline.querySelector<HTMLElement>(`.${styles.steps} > *`)?.offsetHeight
    if (before === current || !staged) return
    const entry = timeline.querySelectorAll(`.${styles.entry}`)[current]!
    const parts = [...(entry.querySelector('article')?.children ?? [])]
    const year = entry.querySelector<HTMLElement>('time > :last-child')
    const [from, to] = [nodes[entries[before]!.node]?.year, nodes[entries[current]!.node]?.year]
    const pulse = timeline.querySelectorAll(`.${styles.pulse}`)[entries[current]!.node]
    let undo = () => {}
    let gone = false
    import('gsap').then(({ gsap }) => {
      if (gone) return
      const blur = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'blur(8px)' : 'none'
      const staging = gsap.timeline({ defaults: { ease: 'power3.out' } })
      staging.fromTo(
        parts,
        { opacity: 0, y: before < current ? 28 : -28, filter: blur },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: 0.08, clearProps: 'all' },
        0.12,
      )
      if (year && from && to && from !== to) {
        const count = { year: from }
        // The text node itself, so that React keeps the one it made.
        const text = year.firstChild!
        staging.to(
          count,
          {
            year: to,
            duration: 0.8,
            ease: 'power2.out',
            onUpdate: () => {
              const shown = String(Math.round(count.year))
              if (text.nodeValue !== shown) text.nodeValue = shown
            },
          },
          0.12,
        )
      }
      if (pulse && entries[before]!.node !== entries[current]!.node)
        staging.fromTo(
          pulse,
          { attr: { r: 5.5 }, opacity: 0.8 },
          { attr: { r: 16 }, opacity: 0, duration: 0.8, ease: 'power2.out' },
          0,
        )
      undo = () => {
        staging.progress(1).kill()
        if (year && to) year.firstChild!.nodeValue = String(to)
      }
    })
    return () => {
      gone = true
      undo()
    }
  }, [current, entries, nodes])

  // An event that is off the stage can still take keyboard focus. Bring it onto the stage.
  const onFocus = (event: FocusEvent<HTMLOListElement>) => {
    // Found among the timeline's own entries: an event's text can hold a list of its own.
    const index = [...event.currentTarget.children].findIndex((entry) =>
      entry.contains(event.target),
    )
    const step = root.current!.querySelector<HTMLElement>(
      `.${styles.steps} > :nth-child(${index + 1})`,
    )
    if (index !== current && step?.offsetHeight)
      window.scrollTo({ top: window.scrollY + step.getBoundingClientRect().top })
  }

  return (
    <div ref={root} className={styles.timeline}>
      <svg className={styles.rail} aria-hidden="true">
        <rect className={styles.line} x="6" y="4%" width="2" height="92%" />
        <rect ref={reached} className={styles.reached} x="6" y="4%" width="2" height="92%" />
        {nodes.map(({ year, at }, index) => (
          <g
            key={index}
            className={styles.node}
            data-reached={index <= node || undefined}
            data-current={index === node || undefined}
          >
            <circle className={styles.pulse} cx="7" cy={railY(at)} r="5.5" />
            <circle className={styles.ring} cx="7" cy={railY(at)} r="5.5" />
            <circle className={styles.dot} cx="7" cy={railY(at)} r="5.5" />
            <text className={styles.year} x="22" y={railY(at)} dy="0.35em">
              {year}
            </text>
          </g>
        ))}
      </svg>
      <ol className={styles.stage} onFocus={onFocus}>
        {entries.map(({ id, body }, index) => (
          <li
            key={id}
            className={styles.entry}
            data-current={index === current || undefined}
            data-past={index < current || undefined}
          >
            {body}
          </li>
        ))}
      </ol>
      <div className={styles.steps} aria-hidden="true">
        {entries.map(({ id, route }) => (
          <div key={id} className={route ? styles.flight : styles.step} />
        ))}
      </div>
    </div>
  )
}
