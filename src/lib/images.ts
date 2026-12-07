import { readFileSync } from 'node:fs'

type Entry = { width: number; height: number; widths: number[] }

let manifest: Record<string, Entry> | undefined

/** The pictures in content/images, as recorded by scripts/images.mjs when it made their copies. */
function pictures() {
  if (!manifest) {
    try {
      manifest = JSON.parse(readFileSync('node_modules/.cache/portfolio/images.json', 'utf8'))
    } catch {
      manifest = {}
    }
  }
  return manifest!
}

export const hasImage = (src: string) => src in pictures()

/** Everything an `<img>` needs to offer the browser the right copy of a picture. */
export function sources(src: string) {
  const { width, height, widths } = pictures()[src]!
  const stem = `/img/${src.replace(/\.\w+$/, '')}`
  const set = (format: string) => widths.map((w) => `${stem}-${w}.${format} ${w}w`).join(', ')
  return {
    width,
    height,
    avif: set('avif'),
    webp: set('webp'),
    fallback: `${stem}-${widths[0]}.webp`,
  }
}
