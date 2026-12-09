// Makes web-sized copies of every picture in content/images, at build time, because nothing on
// the live site runs per request to resize them. Each picture becomes AVIF and WebP files at
// several widths in public/img, and its dimensions go into a manifest the site reads.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SOURCE = 'content/images'
const OUT = 'public/img'
const MANIFEST = 'node_modules/.cache/portfolio/images.json'
const WIDTHS = [320, 480, 640, 800, 960, 1280, 1920]
const FORMATS = [
  ['avif', { quality: 50, effort: 5 }],
  ['webp', { quality: 76, alphaQuality: 80, effort: 5 }],
]

const posix = (file) => file.split(path.sep).join('/')

const sources = (await readdir(SOURCE, { recursive: true }))
  .map(posix)
  .filter((file) => /\.(png|jpe?g|webp|avif)$/i.test(file))

const manifest = {}
const wanted = new Set()
for (const file of sources) {
  const picture = await readFile(`${SOURCE}/${file}`)
  const meta = await sharp(picture).metadata()
  // A phone photo can be stored on its side with a note to turn it; use the turned size.
  const { width, height } = meta.autoOrient ?? meta
  const widest = Math.min(width, WIDTHS.at(-1))
  const widths = [...WIDTHS.filter((w) => w < widest), widest]
  // Each copy's name carries a fingerprint of the picture and of the settings above. Replace
  // the picture or change a setting and the copies get new names, so a browser can keep the
  // ones it has for good (see public/_headers).
  const print = createHash('sha256')
    .update(picture)
    .update(JSON.stringify(FORMATS))
    .digest('hex')
    .slice(0, 8)
  manifest[file] = { width, height, widths, print }

  // The copies keep the picture's whole name too, so cover.png and cover.jpg stay apart.
  const stem = `${OUT}/${file}.${print}`
  await mkdir(path.dirname(stem), { recursive: true })
  for (const w of widths) {
    const copy = sharp(picture).autoOrient().resize(w)
    for (const [format, options] of FORMATS) {
      const out = `${stem}-${w}.${format}`
      wanted.add(out)
      // Encoding is slow, and a copy with this name can only hold these pixels.
      if (existsSync(out)) continue
      // Written under another name first, so a run cut short leaves no half-made copy behind.
      await copy.clone()[format](options).toFile(`${out}.part`)
      await rename(`${out}.part`, out)
    }
  }
}

// Copies of pictures that have since been removed or replaced must not ship.
await mkdir(OUT, { recursive: true })
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
  const out = posix(path.join(entry.parentPath, entry.name))
  if (entry.isFile() && !wanted.has(out)) await rm(out)
}

await mkdir(path.dirname(MANIFEST), { recursive: true })
await writeFile(MANIFEST, JSON.stringify(manifest))
