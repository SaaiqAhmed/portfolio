import { describe, expect, it } from 'vitest'
import { placeNodes } from './timeline'

/** Rounds away floating-point dust, so positions compare as a reader would write them. */
const place = (times: number[], minGap: number) =>
  placeNodes(times, minGap).map((at) => Math.round(at * 1000) / 1000)

describe('placing nodes on the rail', () => {
  it('runs from the first event at the top to the last at the bottom', () => {
    const at = place([2003, 2017, 2021, 2026], 0.05)
    expect(at[0]).toBe(0)
    expect(at.at(-1)).toBe(1)
  })

  it('spaces nodes in proportion to the time between their events', () => {
    expect(place([2000, 2005, 2010], 0.05)).toEqual([0, 0.5, 1])
    expect(place([2000, 2001, 2010], 0.05)).toEqual([0, 0.1, 1])
  })

  it('keeps events that are close in time from sitting on top of each other', () => {
    expect(place([2000, 2000.1, 2010], 0.1)).toEqual([0, 0.1, 1])
    // Two events in the same month would otherwise share one spot.
    expect(place([2000, 2005, 2005, 2010], 0.1)).toEqual([0, 0.5, 0.6, 1])
  })

  it('makes room before the end of the rail instead of running past it', () => {
    expect(place([2000, 2009.9, 2010], 0.1)).toEqual([0, 0.9, 1])
    expect(place([2000, 2010, 2010, 2010], 0.1)).toEqual([0, 0.8, 0.9, 1])
  })

  it('shares the rail out evenly when there are more events than the gap allows', () => {
    expect(place([2020, 2020, 2020, 2020, 2020], 0.5)).toEqual([0, 0.25, 0.5, 0.75, 1])
  })

  it('never reorders events or leaves the rail, whatever the dates', () => {
    // A fixed pattern of dates that bunches up at both ends and in the middle.
    const times = Array.from({ length: 40 }, (_, i) => 2000 + ((i * i * 7) % 26) / 3).sort(
      (a, b) => a - b,
    )
    const at = placeNodes(times, 0.02)
    expect(at[0]).toBeGreaterThanOrEqual(0)
    expect(at.at(-1)).toBeLessThanOrEqual(1)
    at.slice(1).forEach((position, i) => expect(position - at[i]!).toBeGreaterThan(0.0199))
  })

  it('handles a single event, and none', () => {
    expect(place([2024], 0.05)).toEqual([0])
    expect(place([], 0.05)).toEqual([])
  })
})
