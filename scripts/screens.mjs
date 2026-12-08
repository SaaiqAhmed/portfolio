// Photographs every page at every size the site has to work at, to be looked over by eye.
// The pictures go to design/screens/, which is not committed.
//
// Run it by hand: build and start the site with `npm run build` and `npm run preview`, then
// `npm run screens`. Pass another address to photograph a different server, and `webkit` or
// `firefox` after it to use another browser.
import { mkdir, readdir } from 'node:fs/promises'
import * as playwright from '@playwright/test'

const address = process.argv[2] ?? 'http://localhost:8787'
const engine = process.argv[3] ?? 'chromium'
const OUT = `design/screens/${engine}`

// Each required width at a height real screens of that width have, and a phone on its side.
const SCREENS = [
  [360, 640],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
]

const [project] = await readdir('content/projects')
const pages = {
  home: '/',
  projects: '/projects',
  'projects-list': '/projects?view=list',
  'projects-empty': '/projects?tech=nothing-is-built-with-this',
  project: `/projects/${project.replace(/\.mdx$/, '')}`,
  'not-found': '/no-such-page',
  styleguide: '/styleguide',
}

await mkdir(OUT, { recursive: true })
const browser = await playwright[engine].launch()

for (const [width, height] of SCREENS) {
  const page = await browser.newPage({ viewport: { width, height } })
  const shoot = (name, options) =>
    page.screenshot({ path: `${OUT}/${name}-${width}x${height}.png`, ...options })
  const scrollTo = async (share) => {
    await page.evaluate((to) => {
      const root = document.documentElement
      window.scrollTo({ top: (root.scrollHeight - window.innerHeight) * to, behavior: 'instant' })
    }, share)
    // Long enough for an image that has just come into view to load, and a fade to finish.
    await page.waitForTimeout(700)
  }

  for (const [name, path] of Object.entries(pages)) {
    await page.goto(address + path, { waitUntil: 'networkidle' })
    // Images below the first screen only load once they are scrolled to.
    await scrollTo(1)
    await scrollTo(0)
    await shoot(name, { fullPage: true })
  }

  // The About page changes as it scrolls, so it is photographed at five points along the way.
  await page.goto(`${address}/about`, { waitUntil: 'networkidle' })
  for (const [index, share] of [0, 0.25, 0.5, 0.75, 1].entries()) {
    await scrollTo(share)
    await shoot(`about-${index + 1}`)
  }
  await page.close()
}

await browser.close()
console.log(`Saved the screenshots to ${OUT}/`)
