// The maths of the map interlude on the About page: where places sit on the map, the curve a
// flight takes between two of them, and which part of the map is on show at each moment.

/** A place on the map, in hundredths of a degree. x grows eastwards and y grows southwards. */
export type Point = readonly [x: number, y: number]

/** A rectangle of the map: its top-left corner, then its size. */
export type Box = readonly [x: number, y: number, width: number, height: number]

export type Route = { from: Point; to: Point; via: Point; full: Box }

// A degree of longitude is shorter than a degree of latitude, more so away from the equator.
// Squeezing longitude by the cosine of Australia's middle latitude keeps its shape true.
const SQUEEZE = Math.cos((27 * Math.PI) / 180)

/** Places a longitude and latitude on the map. The coastline and the cities all go through this. */
export const project = (lon: number, lat: number): Point => [
  Math.round(lon * SQUEEZE * 100),
  Math.round(-lat * 100),
]

/** The smallest box of the given shape (width over height) that holds every point, with a margin. */
export function fit(points: Point[], shape: number, margin = 0.06): Box {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [left, right, top, bottom] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ]
  const height = Math.max(bottom - top, (right - left) / shape) * (1 + 2 * margin)
  const width = height * shape
  return [(left + right - width) / 2, (top + bottom - height) / 2, width, height]
}

/** The point a flight path bends towards: off the straight line, on its northern side. */
export function bend(from: Point, to: Point, bow = 0.22): Point {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  // (dy, -dx) is the straight line turned a quarter turn. Flip it if that points south.
  const north = dx > 0 ? 1 : -1
  return [(from[0] + to[0]) / 2 + north * dy * bow, (from[1] + to[1]) / 2 - north * dx * bow]
}

/** Where a point falls across and down a box, as the percentages an SVG takes for a position. */
export const within = ([x, y]: Point, [left, top, width, height]: Box) => ({
  x: `${(((x - left) / width) * 100).toFixed(2)}%`,
  y: `${(((y - top) / height) * 100).toFixed(2)}%`,
})

const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

/**
 * The flight so far, when `t` of it has been flown (0 to 1). Part of a curve of this kind is
 * itself such a curve, so the drawn line is always exact: it starts at `from`, bends towards
 * the returned `via` and ends at the returned `head`.
 */
export function flown({ from, via, to }: Route, t: number): { via: Point; head: Point } {
  const start = mix(from, via, t)
  return { via: start, head: mix(start, mix(via, to, t), t) }
}

// How much of the full width a close-up shows.
const CLOSE = 0.24

/**
 * The part of the map on show at progress `p` (0 to 1): close on the start, drawing back to
 * the whole map by the middle of the flight, then closing in on the end.
 */
export function frame({ from, to, full }: Route, p: number): Box {
  const out = Math.sin(Math.PI * p)
  // Zoom reads as even when the size changes by a constant ratio, not a constant amount.
  const size = CLOSE ** (1 - out)
  const [x, y, width, height] = full
  const city = p < 0.5 ? from : to
  const centre = mix(city, [x + width / 2, y + height / 2], out)
  return [
    centre[0] - (width * size) / 2,
    centre[1] - (height * size) / 2,
    width * size,
    height * size,
  ]
}
