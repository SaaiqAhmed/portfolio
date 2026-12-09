// The maths of the card wheel on the home page: a row of cards with no ends.

/** How many cards show to each side of the centre before the wheel hides them. */
const REACH = 2.5
/** Over how much of a card's width a card fades as it nears that limit. */
const FADE = 0.5

/**
 * Where card `index` sits on a wheel of `count` cards that has turned to `position`, counted
 * in cards from the centre: negative is to the left. The wheel has no ends, so this is the
 * shorter way round.
 */
export function offsetOf(index: number, position: number, count: number) {
  const ahead = (((index - position) % count) + count) % count
  return ahead > count / 2 ? ahead - count : ahead
}

/**
 * How much of a card shows at that offset, from 0 to 1. A card is gone before it reaches the
 * far side of the wheel, which is where it passes from one edge to the other.
 */
export function showing(offset: number, count: number) {
  const reach = Math.min(REACH, count / 2)
  return Math.min(1, Math.max(0, (reach - Math.abs(offset)) / FADE))
}
