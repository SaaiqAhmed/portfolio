import { describe, expect, it } from 'vitest'
import { routeBetween } from '@/components/route-map'
import { bend, fit, flown, frame, project, within, type Box, type Point } from './map'

// The flight the About page draws.
const route = routeBetween(
  { name: 'Perth', lat: -31.9523, lon: 115.8613 },
  { name: 'Melbourne', lat: -37.8136, lon: 144.9631 },
)

const inside = ([x, y]: Point, [left, top, width, height]: Box) =>
  x >= left && x <= left + width && y >= top && y <= top + height
const centre = ([x, y, width, height]: Box): Point => [x + width / 2, y + height / 2]
const close = (a: Point, b: Point) => {
  expect(a[0]).toBeCloseTo(b[0], 5)
  expect(a[1]).toBeCloseTo(b[1], 5)
}
const steps = Array.from({ length: 101 }, (_, i) => i / 100)

describe('placing things on the map', () => {
  it('puts east to the right and south further down', () => {
    const [perth, melbourne] = [project(115.86, -31.95), project(144.96, -37.81)]
    expect(melbourne[0]).toBeGreaterThan(perth[0])
    expect(melbourne[1]).toBeGreaterThan(perth[1])
  })

  it('fits every point inside a box of the shape asked for', () => {
    const points: Point[] = [
      [0, 0],
      [400, 100],
      [250, -50],
    ]
    const box = fit(points, 2)
    points.forEach((point) => expect(inside(point, box)).toBe(true))
    expect(box[2] / box[3]).toBeCloseTo(2)
    close(centre(box), [200, 25])
  })

  it('reports a position as percentages across and down the frame', () => {
    expect(within([50, 150], [0, 100, 200, 200])).toEqual({ x: '25.00%', y: '25.00%' })
  })
})

describe('the flight path', () => {
  it('bows to the north of the straight line, whichever way the flight goes', () => {
    const middle = (route.from[1] + route.to[1]) / 2
    expect(bend(route.from, route.to)[1]).toBeLessThan(middle)
    expect(bend(route.to, route.from)[1]).toBeLessThan(middle)
  })

  it('starts at the first city and ends at the second', () => {
    close(flown(route, 0).head, route.from)
    close(flown(route, 1).head, route.to)
    close(flown(route, 1).via, route.via)
  })

  it('grows along the finished path, so the line never shifts as it is drawn', () => {
    // The standard formula for a point on the whole curve.
    const onPath = (t: number): Point => [
      (1 - t) ** 2 * route.from[0] + 2 * (1 - t) * t * route.via[0] + t ** 2 * route.to[0],
      (1 - t) ** 2 * route.from[1] + 2 * (1 - t) * t * route.via[1] + t ** 2 * route.to[1],
    ]
    for (const t of [0.1, 0.5, 0.9]) close(flown(route, t).head, onPath(t))
  })
})

describe('the view of the map during the flight', () => {
  it('opens close on the first city', () => {
    const view = frame(route, 0)
    close(centre(view), route.from)
    expect(view[2]).toBeLessThan(route.full[2] / 3)
  })

  it('shows the whole country half way', () => {
    frame(route, 0.5).forEach((value, i) => expect(value).toBeCloseTo(route.full[i]!, 5))
  })

  it('ends close on the second city', () => {
    const view = frame(route, 1)
    close(centre(view), route.to)
    expect(view[2]).toBeLessThan(route.full[2] / 3)
  })

  it('keeps the end of the line in view from take-off to landing', () => {
    for (const p of steps)
      expect(inside(flown(route, p).head, frame(route, p)), `at ${p}`).toBe(true)
  })

  it('keeps its shape while it zooms, so the country is never stretched', () => {
    const shape = route.full[2] / route.full[3]
    for (const p of steps) {
      const [, , width, height] = frame(route, p)
      expect(width / height).toBeCloseTo(shape, 9)
    }
  })

  it('zooms steadily out and back in, with no jump between steps', () => {
    const widths = steps.map((p) => frame(route, p)[2])
    widths.slice(1).forEach((width, i) => {
      const before = widths[i]!
      // Out for the first half, in for the second, never by more than a few percent a step.
      if (i < 50) expect(width).toBeGreaterThanOrEqual(before)
      else expect(width).toBeLessThanOrEqual(before)
      expect(Math.abs(width / before - 1)).toBeLessThan(0.06)
    })
  })
})
