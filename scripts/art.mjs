// Draws the site's gradient art and grain tiles in code, at build time.
// The forms are soft, so each is rendered small and scaled up by the browser as one static
// texture. That keeps scrolling smooth on phones, where a live blur or SVG filter would not be.
// Rendering is deterministic: the same code always produces the same pixels.
import { mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/art'

// The art is drawn in the palette's band colours, read from the design tokens so that a
// colour is only ever defined in one place.
const tokens = await readFile('src/app/globals.css', 'utf8')
const band = (n) => tokens.match(new RegExp(`--color-band-${n}: (#[0-9a-f]{6})`))[1]

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const mix = (a, b, t) => a + (b - a) * t
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Seeded so the dither and grain are identical on every build.
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Colours are blended in OKLab: blending in sRGB turns the mid-tones between hues muddy.
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function hexToOklab(hex) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => 255 * toSrgb(clamp01(v)))
}

/**
 * Turns colour stops into a lookup table from heat (0 to 1) to RGB.
 * `plateau` holds each colour for a while before it blends into the next. That hold is what
 * reads as banded contours, like a thermal map, instead of one continuous gradient.
 */
function ramp(stops, plateau = 0.18) {
  const labs = stops.map(([at, hex]) => [at, hexToOklab(hex)])
  return Array.from({ length: 1024 }, (_, i) => {
    const heat = i / 1023
    const next = Math.max(
      1,
      labs.findIndex(([at]) => at >= heat),
    )
    const [from, a] = labs[next - 1]
    const [to, b] = labs[next]
    const t = smoothstep(plateau, 1 - plateau, (heat - from) / (to - from))
    return oklabToRgb(a.map((v, k) => mix(v, b[k], t)))
  })
}

/**
 * Renders one artwork. `shade(x, y)` returns [heat, alpha, shadow] for a point, where y runs
 * from -1 (top) to 1 and x is scaled by the aspect ratio. Art fades out through alpha, so it
 * sits on the page background with no visible edge at any size.
 */
async function render({ file, width, height, colours, shade }) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const random = mulberry32(1)
  const aspect = width / height
  for (let row = 0, o = 0; row < height; row++) {
    const y = ((row + 0.5) / height) * 2 - 1
    for (let col = 0; col < width; col++, o += 4) {
      const x = (((col + 0.5) / width) * 2 - 1) * aspect
      const [heat, alpha, shadow = 0] = shade(x, y)
      const rgb = colours[Math.round(clamp01(heat) * 1023)]
      // Half a level of noise before rounding stops dark gradients from banding.
      const dither = random() - 0.5
      for (let k = 0; k < 3; k++) pixels[o + k] = rgb[k] * (1 - shadow) + dither
      pixels[o + 3] = alpha * 255 + dither
    }
  }
  const image = sharp(Buffer.from(pixels.buffer), { raw: { width, height, channels: 4 } })
  await Promise.all([
    image.clone().avif({ quality: 62, effort: 6 }).toFile(`${OUT}/${file}.avif`),
    image.clone().webp({ quality: 84, alphaQuality: 92, effort: 6 }).toFile(`${OUT}/${file}.webp`),
  ])
}

// --- Corona: a dark body whose rim radiates banded light, brighter towards the light source.

const CORONA_RADIUS = 0.5
const CORONA_LIGHT = Math.atan2(-0.75, -0.66) // the light sits behind the upper left

function corona(x, y) {
  const angle = Math.atan2(y, x)
  const lit = 0.5 + 0.5 * Math.cos(angle - CORONA_LIGHT)
  const limbHeat = 0.7 + 0.3 * lit
  const fromLimb = Math.hypot(x, y) - CORONA_RADIUS
  if (fromLimb < 0) return [limbHeat, 1, 1 - smoothstep(-0.005, 0, fromLimb)]

  // Slow waves around the rim. The body stays a perfect circle while the glow around it
  // swells and thins, so the bands read as fluid, not as a target.
  const wobble =
    0.55 * Math.sin(2 * angle + 0.7) +
    0.45 * Math.sin(3 * angle - 1.9) +
    0.2 * Math.sin(5 * angle + 0.4)
  const reach = CORONA_RADIUS * (0.2 + 0.56 * lit ** 1.3) * (1 + 0.24 * wobble)
  const heat = limbHeat * (1 - clamp01(fromLimb / reach) ** 0.8)
  return [heat, smoothstep(0, 0.3, heat)]
}

// --- Grain: specks of light and dark, tiled over the art by CSS.

// Three sparse layers of specks, each on a square tile of a different prime size. Laid over
// one another they only line up again after 251 x 307 x 359 pixels, so no screen is wide enough
// to show the texture repeating. A single tile does, as a faint lattice, on a large display.
// Each layer is [tile size, share of dark specks, share of light specks, speck strength].
// Stronger specks are rarer, as in film, so every layer carries a third of the texture and
// no one tile's pattern stands out.
const GRAIN = [
  [251, 0.2, 0.13, 0.33],
  [307, 0.1, 0.07, 0.45],
  [359, 0.06, 0.04, 0.6],
]

async function grain([size, dark, light, strength], index) {
  const pixels = new Uint8ClampedArray(size * size * 4)
  const random = mulberry32(7 + index)
  for (let o = 0; o < pixels.length; o += 4) {
    const roll = random()
    if (roll >= dark + light) continue
    // More dark specks than light: the art gets its printed texture while black stays deep.
    pixels.fill(roll < dark ? 0 : 255, o, o + 3)
    pixels[o + 3] = strength * 255
  }
  // Empty, dark and light are three colours, which a two-bit palette holds.
  await sharp(Buffer.from(pixels.buffer), { raw: { width: size, height: size, channels: 4 } })
    .png({ palette: true, colours: 4, dither: 0, compressionLevel: 9, effort: 10 })
    .toFile(`${OUT}/grain-${index + 1}.png`)
}

await mkdir(OUT, { recursive: true })
await Promise.all([
  render({
    file: 'corona',
    width: 1600,
    height: 1600,
    colours: ramp([
      [0, '#1b220b'],
      [0.2, '#4a6016'],
      [0.34, band(1)],
      [0.48, band(2)],
      [0.64, band(3)],
      [0.8, band(4)],
      [0.93, band(4)],
      [1, band(5)],
    ]),
    shade: corona,
  }),
  ...GRAIN.map(grain),
])
