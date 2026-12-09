import australia from '@/lib/australia.json'
import { bend, fit, project, within, type Route } from '@/lib/map'
import styles from './route-map.module.css'

type Place = { name: string; lat: number; lon: number }

const rings = australia.rings.map((ring) => ring.map(([lon, lat]) => project(lon!, lat!)))

// Each point is written as its step from the one before, which keeps the path short.
const coast = rings
  .map(
    (ring) =>
      `M${ring[0]!.join(' ')}l${ring
        .slice(1)
        .map(([x, y], i) => `${x - ring[i]![0]} ${y - ring[i]![1]}`)
        .join(' ')}z`,
  )
  .join('')

// The whole country, with room around it to sit inside the round frame.
const full = fit(rings.flat(), 1, 0.14)

/** The flight between two places, plotted with the same projection as the coastline. */
export function routeBetween(from: Place, to: Place): Route {
  const [start, end] = [project(from.lon, from.lat), project(to.lon, to.lat)]
  return { from: start, to: end, via: bend(start, end), full }
}

/**
 * A line drawing of Australia with a flight path between two cities. As rendered here it is
 * the finished picture: the whole country, the whole path and both cities. On the About page
 * the timeline then redraws it as the page scrolls (see `drawRoute` in timeline.tsx).
 *
 * The map is two layers. The inner one holds the geography and is the one that zooms; its
 * lines keep one thickness at any zoom. The head of the flight, the dots, their rings and the
 * names sit over it, placed in percentages of the frame, so they keep one size too.
 */
export function RouteMap({ route, from, to }: { route: Route; from: string; to: string }) {
  const cities = [
    { key: 'from', name: from, ...within(route.from, full) },
    { key: 'to', name: to, ...within(route.to, full) },
  ] as const

  return (
    <div className={styles.map}>
      <svg
        role="img"
        aria-label={`Map of Australia, with a flight path drawn from ${from} to ${to}`}
        data-map
        data-arrived
      >
        <svg viewBox={full.join(' ')}>
          <path className={styles.coast} d={coast} />
          <path
            className={styles.route}
            d={`M${route.from.join(' ')}Q${route.via.join(' ')} ${route.to.join(' ')}`}
          />
        </svg>
        {/* The head of the flight: a bright point in a soft glow. Shown only in the air. */}
        <g className={styles.head}>
          <circle r="11" />
          <circle r="3.5" />
        </g>
        {cities.map(({ key, name, x, y }) => (
          <g key={key} className={styles[key]}>
            <circle cx={x} cy={y} r="5" />
            <text x={x} y={y} dy="1.9em">
              {name}
            </text>
            {/* A ring that spreads from the dot: Perth's while the flight waits to leave,
                Melbourne's when it lands. */}
            <circle className={styles.ripple} cx={x} cy={y} r="5" />
          </g>
        ))}
      </svg>
    </div>
  )
}
