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

// The flight waits for a moment at each end of the map's stretch of scrolling, so that the
// opening view and the arrival are each seen before the page moves on.
const HOLD = 0.08

const railY = (at: number) => `${4 + at * 92}%`

/**
 * Redraws a map (see RouteMap) for a flight that is `p` of the way through, from 0 to 1.
 * With no `p` it draws the finished picture: the whole country and the whole flight.
 */
function drawRoute(map: SVGSVGElement, route: Route, p?: number) {
  const box = p === undefined ? route.full : frame(route, p)
  const { via, head } = flown(route, p ?? 1)
  const [geography, ...cities] = map.children
  geography!.setAttribute('viewBox', box.map((n) => n.toFixed(1)).join(' '))
  geography!.lastElementChild!.setAttribute(
    'd',
    `M${route.from.join(' ')}Q${via.map((n) => n.toFixed(1)).join(' ')} ${head.map((n) => n.toFixed(1)).join(' ')}`,
  )
  cities.forEach((city, index) => {
    const { x, y } = within(index ? route.to : route.from, box)
    const [dot, name] = city.children
    dot!.setAttribute('cx', x)
    dot!.setAttribute('cy', y)
    name!.setAttribute('x', x)
    name!.setAttribute('y', y)
  })
  map.toggleAttribute('data-arrived', (p ?? 1) > 0.985)
}

/**
 * The scroll-driven timeline. Where there is room, the events take turns on a stage that
 * stays put while the page scrolls (the stylesheet decides). Otherwise they are a plain list.
 * Either way the rail fills its nodes as the events are reached.
 */
export function Timeline({ nodes, entries }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const reached = useRef<SVGRectElement>(null)
  const [current, setCurrent] = useState(0)
  const node = entries[current]?.node ?? -1

  useEffect(() => {
    // Held here, not read from the ref each frame: when the page changes, React empties the
    // ref before it runs this effect's clean-up, and a frame can fall in between.
    const timeline = root.current!
    const items = [...timeline.querySelectorAll<HTMLElement>(`.${styles.entry}`)]
    const steps = [...timeline.querySelector(`.${styles.steps}`)!.children] as HTMLElement[]
    const drawn = new Map<number, number | undefined>()
    // A visitor who asks for less motion gets the finished map, not the flight.
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let pending = 0

    const update = () => {
      pending = 0
      // An event taller than the screen cannot share the stage, so the page becomes a list.
      // The stylesheet reads this, and the measurements below then see the layout it chose.
      const room = window.innerHeight - document.querySelector('header')!.offsetHeight - 24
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
      setCurrent(
        !staged && atEnd
          ? tops.length - 1
          : Math.max(
              0,
              tops.findLastIndex((top) => top <= line),
            ),
      )

      entries.forEach(({ route }, index) => {
        if (!route) return
        const through = -tops[index]! / steps[index]!.offsetHeight
        const p =
          staged && !still.matches
            ? Math.min(1, Math.max(0, (through - HOLD) / (1 - 2 * HOLD)))
            : undefined
        if (drawn.has(index) && drawn.get(index) === p) return
        drawn.set(index, p)
        drawRoute(items[index]!.querySelector('[data-map]')!, route, p)
      })
    }
    // Reading the page once a frame is all the work scrolling ever asks for.
    const schedule = () => {
      pending ||= requestAnimationFrame(update)
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [entries])

  useEffect(() => {
    reached.current!.style.transform = `scaleY(${nodes[node]?.at ?? 0})`
  }, [nodes, node])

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
