// Makes the three pictures that have to exist as files before a build: the icon in the two
// formats older browsers and phones ask for, and the picture shown beside a link to the site
// when someone shares it. The results are committed.
//
// Run it by hand after changing the icon, the name or the title slide: start the site with
// `npm run dev`, then `npm run brand`. Pass another address to photograph a different server.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const APP = 'src/app'
const address = process.argv[2] ?? 'http://localhost:3000'

const tokens = await readFile(`${APP}/globals.css`, 'utf8')
const background = tokens.match(/--color-void: (#[0-9a-f]{6})/)[1]

// The icon is drawn 64 units wide, and an SVG is rendered at 72 units to the inch.
const icon = (size) => sharp(`${APP}/icon.svg`, { density: (72 * size) / 64 }).resize(size)

// A phone rounds the corners of a home-screen icon itself, so this one is a full square.
await icon(180).flatten({ background }).png().toFile(`${APP}/apple-icon.png`)

// An .ico file is a 22-byte header in front of an ordinary PNG.
const png = await icon(32).png().toBuffer()
const header = Buffer.alloc(22)
header.writeUInt16LE(1, 2) // an icon, not a cursor
header.writeUInt16LE(1, 4) // holding one picture
header.writeUInt8(32, 6) // width
header.writeUInt8(32, 7) // height
header.writeUInt16LE(1, 10) // colour planes
header.writeUInt16LE(32, 12) // bits per pixel
header.writeUInt32LE(png.length, 14)
header.writeUInt32LE(header.length, 18) // where the PNG starts
await writeFile(`${APP}/favicon.ico`, Buffer.concat([header, png]))

// The share picture is the title slide itself, at the size social networks ask for.
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  reducedMotion: 'reduce',
})
await page.goto(address, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.addStyleTag({ content: 'header { visibility: hidden }' })
await page.screenshot({ path: `${APP}/opengraph-image.jpg`, quality: 88 })
await browser.close()
