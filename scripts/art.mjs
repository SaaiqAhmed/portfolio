// Draws the site's gradient art and grain tile in code, at build time.
// The forms are soft, so each is rendered small and scaled up by the browser as one static
// texture. That keeps scrolling smooth on phones, where a live blur or SVG filter would not be.
// Rendering is deterministic: the same code always produces the same pixels.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/art'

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

// --- Isobar: soft pressure systems that merge into one another, like a weather map.

/** Each cell is [centreX, centreY, lengthX, lengthY, rotation, strength]. */
function isobar(cells) {
  return (x, y) => {
    // Bending the space the cells sit in is what makes separate ovals flow together.
    const wx = x + 0.17 * Math.sin(1.9 * y + 0.6) + 0.07 * Math.sin(3.7 * y - 1.2 + x)
    const wy = y + 0.15 * Math.sin(1.6 * x - 0.4) + 0.06 * Math.cos(3.4 * x + 0.9 - y)
    let heat = 0
    for (const [cx, cy, lx, ly, rotation, strength] of cells) {
      const dx = wx - cx
      const dy = wy - cy
      const along = dx * Math.cos(rotation) + dy * Math.sin(rotation)
      const across = dy * Math.cos(rotation) - dx * Math.sin(rotation)
      // A slightly flattened bell: a broad warm core with soft bands falling away from it.
      heat += strength * Math.exp(-0.5 * ((along / lx) ** 2 + (across / ly) ** 2) ** 1.15)
    }
    return [heat, smoothstep(0.02, 0.24, heat)]
  }
}

// --- Transit: a small body lit from within, its heat falling away into a wide, faint halo.

function transit(x, y) {
  const BODY = 0.26
  // The hottest point sits off-centre, which is what makes a flat disc read as a sphere.
  const surface = (px, py) => 1 - 0.4 * (Math.hypot(px + 0.05, py + 0.06) / BODY) ** 1.7
  const fromCentre = Math.hypot(x, y) / BODY
  if (fromCentre < 1) return [surface(x, y), 1]

  // Outside the body, the heat carries on down from whatever the surface reached at the
  // nearest point of its edge, so the halo meets the body without a seam.
  const limb = surface(x / fromCentre, y / fromCentre)
  const heat = limb * (1 - clamp01((fromCentre - 1) / 2.7) ** 0.5)
  return [heat, smoothstep(0, 0.22, heat)]
}

// --- Grain: specks of light and dark with random strength, tiled over the art by CSS.

async function grain() {
  const size = 192
  const pixels = new Uint8ClampedArray(size * size * 2)
  const random = mulberry32(7)
  for (let o = 0; o < pixels.length; o += 2) {
    // More dark specks than light: the art gets its printed texture while black stays deep.
    pixels[o] = random() < 0.62 ? 0 : 255
    // Most specks are faint and a few are strong, as in film. Sixteen levels keeps the PNG small.
    const strength = Math.abs(random() + random() + random() - 1.5) / 1.5
    pixels[o + 1] = Math.round(strength * 15) * 17
  }
  await sharp(Buffer.from(pixels.buffer), { raw: { width: size, height: size, channels: 2 } })
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/grain.png`)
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
      [0.34, '#5f7a1c'],
      [0.48, '#ff6f61'],
      [0.64, '#9b92ff'],
      [0.8, '#d9f7f4'],
      [0.93, '#d9f7f4'],
      [1, '#3fbdb5'],
    ]),
    shade: corona,
  }),
  ...[
    {
      file: 'isobar-wide',
      width: 1600,
      height: 1000,
      // The system runs down the right side. Its bright forms reach no further in from the
      // right edge than 0.7 of the height, which leaves the text a clear column on the left.
      cells: [
        [1.08, 0.02, 0.62, 0.2, 0.42, 1.05],
        [0.74, -0.42, 0.26, 0.09, 0.42, 0.62],
        [1.5, 0.78, 0.44, 0.2, 0.3, 1],
        [1.64, -0.3, 0.26, 0.08, 0.42, 0.85],
        [0.74, 0.76, 0.13, 0.09, 0.42, 0.8],
      ],
    },
    {
      file: 'isobar-tall',
      width: 900,
      height: 1600,
      // Upright screens show this drawing whole, so every form keeps clear of its left edge.
      cells: [
        [0.12, -0.27, 0.36, 0.12, 0.7, 1.05],
        [-0.22, -0.57, 0.2, 0.07, 0.7, 0.62],
        [0.42, 0.17, 0.16, 0.1, 0.5, 0.9],
        [-0.22, 0.15, 0.07, 0.1, 0.3, 0.84],
      ],
    },
  ].map(({ cells, ...size }) =>
    render({
      ...size,
      colours: ramp([
        [0, '#150f3d'],
        [0.17, '#3f2cbc'],
        [0.32, '#8fa9ff'],
        [0.46, '#d6f6e4'],
        [0.68, '#d6f6e4'],
        [0.75, '#5c8a1a'],
        [0.84, '#ffc457'],
        [1, '#ffc457'],
      ]),
      shade: isobar(cells),
    }),
  ),
  render({
    file: 'transit',
    width: 900,
    height: 900,
    // The "magma" heat scale familiar from scientific plots: violet through rose to cream.
    colours: ramp([
      [0, '#2a1160'],
      [0.18, '#5a1f8a'],
      [0.36, '#c23b78'],
      [0.56, '#fb8861'],
      [0.76, '#fec98d'],
      [0.92, '#fcfdbf'],
      [1, '#fcfdbf'],
    ]),
    shade: transit,
  }),
  grain(),
])
