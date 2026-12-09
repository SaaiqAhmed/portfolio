import styles from './stars.module.css'

/** The same sky on every visit: a small seeded random number generator (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = seeded(2003)
/** The height of the drawing, for a width of 1600. */
const HEIGHT = 1160
// Faint points of light, drawn once. Most are white; a few take the palette's cyan and
// periwinkle. The box is cropped to the screen's shape, so a phone shows fewer of them. Its
// height is in proportion to the sky's (see the stylesheet), so the stars keep the size and
// spacing they were drawn at.
const faint = Array.from({ length: 93 }, () => {
  const tint = random()
  return {
    x: (random() * 1600).toFixed(1),
    y: (random() * HEIGHT).toFixed(1),
    r: (0.5 + random() ** 3 * 1.1).toFixed(2),
    opacity: (0.18 + random() * 0.5).toFixed(2),
    tint: tint < 0.12 ? styles.periwinkle : tint < 0.27 ? styles.cyan : undefined,
  }
})

/** How many stars shine. Their places and rhythms are in the stylesheet. */
const SHINING = 12

/**
 * Sparse stars behind every page, behind the gradient art and the grain, so that the art hides
 * them as a planet would. Nothing here runs a script: the brighter stars shine with CSS
 * animations of opacity and transform, which the browser runs off the main thread.
 */
export function Stars() {
  return (
    <div className={styles.sky} aria-hidden="true">
      <svg viewBox={`0 0 1600 ${HEIGHT}`} preserveAspectRatio="xMidYMid slice">
        {faint.map(({ x, y, r, opacity, tint }, index) => (
          <circle key={index} cx={x} cy={y} r={r} opacity={opacity} className={tint} />
        ))}
      </svg>
      {Array.from({ length: SHINING }, (_, index) => (
        <i key={index} className={styles.star} />
      ))}
    </div>
  )
}
