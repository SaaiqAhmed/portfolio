import { describe, expect, it } from 'vitest'
import { offsetOf, showing } from './wheel'

describe('a card on the wheel', () => {
  it('sits at the centre when the wheel has turned to it, however many times round', () => {
    expect(offsetOf(2, 2, 6)).toBe(0)
    expect(offsetOf(2, 14, 6)).toBe(0)
    expect(offsetOf(2, -4, 6)).toBe(0)
  })

  it('is found the shorter way round, so the last card sits just left of the first', () => {
    expect(offsetOf(5, 0, 6)).toBe(-1)
    expect(offsetOf(0, 5, 6)).toBe(1)
    expect(offsetOf(1, 0, 6)).toBe(1)
    expect(offsetOf(4, 0.5, 6)).toBe(-2.5)
  })

  it('moves smoothly as the wheel turns between two cards', () => {
    expect(offsetOf(1, 0.25, 6)).toBeCloseTo(0.75)
    expect(offsetOf(0, 0.25, 6)).toBeCloseTo(-0.25)
  })

  it('shows whole near the centre and is gone before it reaches the far side', () => {
    for (const offset of [0, 1, -1, 2, -2]) expect(showing(offset, 6)).toBe(1)
    expect(showing(3, 6)).toBe(0)
    expect(showing(2.25, 6)).toBe(0.5)
  })

  it('is never seen at the place where it passes from one edge to the other', () => {
    // On a small wheel that place is close to the centre, so fewer cards show.
    for (const count of [2, 3, 4, 5, 6, 9]) expect(showing(count / 2, count)).toBe(0)
    expect(showing(1, 3)).toBe(1)
    expect(showing(0, 1)).toBe(1)
  })
})
