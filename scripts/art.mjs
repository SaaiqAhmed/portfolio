// Makes the site's art at build time: web copies of the corona, from its picture in
// content/art, and the grain tiles, drawn in code. Rendering the grain is deterministic: the
// same code always produces the same pixels.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/art'
// The art behind the home page's slides. Replace this file to change it: a square picture with
// a transparent background, at least 1600 pixels wide.
const CORONA = 'content/art/corona.webp'

// Seeded so the grain is identical on every build.
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- Grain: specks of light and dark, tiled over the art by CSS.

// Three sparse layers of specks, each on a square tile of a different prime size. Laid over
// one another they only line up again after 251 x 307 x 359 pixels, so no screen is wide enough
// to show the texture repeating. A single tile does, as a faint lattice, on a large display.
// Each layer is [tile size, share of dark specks, share of light specks, speck strength].
// Stronger specks are rarer, as in film, so every layer carries a third of the texture and
// no one tile's pattern stands out.
const GRAIN = [
  [251, 0.12, 0.08, 0.33],
  [307, 0.06, 0.04, 0.45],
  [359, 0.036, 0.024, 0.6],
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
const corona = sharp(CORONA).resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
await Promise.all([
  corona.clone().avif({ quality: 62, effort: 6 }).toFile(`${OUT}/corona.avif`),
  corona.clone().webp({ quality: 84, alphaQuality: 92, effort: 6 }).toFile(`${OUT}/corona.webp`),
  ...GRAIN.map(grain),
])
