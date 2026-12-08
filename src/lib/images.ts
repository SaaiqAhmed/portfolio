import { readFileSync } from 'node:fs'

type Entry = { width: number; height: number; widths: number[]; print: string }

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
  const picture = pictures()[src]
  if (!picture)
    throw new Error(
      `content/images/${src} was not found. Restart \`npm run dev\` after adding a picture.`,
    )
  const { width, height, widths, print } = picture
  const stem = `/img/${src}.${print}`
  const set = (format: string) => widths.map((w) => `${stem}-${w}.${format} ${w}w`).join(', ')
  return {
    width,
    height,
    avif: set('avif'),
    webp: set('webp'),
    fallback: `${stem}-${widths[0]}.webp`,
  }
}
