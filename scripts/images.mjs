// Makes web-sized copies of every picture in content/images, at build time, because nothing on
// the live site runs per request to resize them. Each picture becomes AVIF and WebP files at
// several widths in public/img, and its dimensions go into a manifest the site reads.
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SOURCE = 'content/images'
const OUT = 'public/img'
const MANIFEST = 'node_modules/.cache/portfolio/images.json'
const WIDTHS = [320, 480, 640, 800, 960, 1280, 1920]

const posix = (file) => file.split(path.sep).join('/')

// When a file last changed. A picture replaced by an older file keeps that file's own date, so
// the date the contents were written is not enough. The date the file itself changed is.
const changed = (file) =>
  stat(file).then(
    (stats) => Math.max(stats.mtimeMs, stats.ctimeMs),
    () => 0,
  )

const sources = (await readdir(SOURCE, { recursive: true }))
  .map(posix)
  .filter((file) => /\.(png|jpe?g|webp|avif)$/i.test(file))

const manifest = {}
const wanted = new Set()
for (const file of sources) {
  const source = `${SOURCE}/${file}`
  const meta = await sharp(source).metadata()
  // A phone photo can be stored on its side with a note to turn it; use the turned size.
  const { width, height } = meta.autoOrient ?? meta
  const widest = Math.min(width, WIDTHS.at(-1))
  const widths = [...WIDTHS.filter((w) => w < widest), widest]
  manifest[file] = { width, height, widths }

  // The copies keep the picture's whole name, so cover.png and cover.jpg stay apart.
  const stem = `${OUT}/${file}`
  await mkdir(path.dirname(stem), { recursive: true })
  for (const w of widths) {
    const copy = sharp(source).autoOrient().resize(w)
    for (const [format, options] of [
      ['avif', { quality: 50, effort: 5 }],
      ['webp', { quality: 76, alphaQuality: 80, effort: 5 }],
    ]) {
      const out = `${stem}-${w}.${format}`
      wanted.add(out)
      // Encoding is slow, so a copy that is newer than its picture is kept as it is.
      if ((await changed(out)) < (await changed(source)))
        await copy.clone()[format](options).toFile(out)
    }
  }
}

// Copies of pictures that have since been removed must not ship.
await mkdir(OUT, { recursive: true })
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
  const out = posix(path.join(entry.parentPath, entry.name))
  if (entry.isFile() && !wanted.has(out)) await rm(out)
}

await mkdir(path.dirname(MANIFEST), { recursive: true })
await writeFile(MANIFEST, JSON.stringify(manifest))
