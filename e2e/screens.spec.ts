import { expect, test, type Page } from '@playwright/test'

// Captures the review screenshots into design/screens/<browser>/. Run with `npm run shots`.

// TEMPORARY: the candidate directions. Once one is approved this becomes the list of pages.
const directions = ['corona', 'isobar', 'transit']

const sizes = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 } },
}

/** Every width the site has to hold together at. */
const widths = [360, 390, 768, 1024, 1366, 1440, 1920, 2560]

/** Waits for the fonts and for every running animation, so a capture shows the final state. */
const settled = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
  })

for (const [size, use] of Object.entries(sizes)) {
  test.describe(size, () => {
    test.use(use)

    for (const id of directions) {
      test(`${id}`, async ({ page }, { project }) => {
        const shot = (name: string) => `design/screens/${project.name}/${id}-${size}-${name}.png`
        await page.goto(`/directions/${id}`)
        await settled(page)
        await page.screenshot({ path: shot('title') })

        // Turn the first card over, so one capture shows a back face beside a front face.
        const card = page.getByRole('button', { name: 'Authowrite' })
        await card.click()
        await expect(card).toHaveAttribute('aria-expanded', 'true')
        await page.mouse.move(0, 0)
        await settled(page)
        await page.locator('#cards').screenshot({
          path: shot('cards'),
          // The fixed bar would otherwise sit across the top of a tall capture.
          style: 'header { visibility: hidden }',
        })

        await page.screenshot({ path: shot('page'), fullPage: true })
      })
    }
  })
}

test('nothing overflows sideways at any supported width', async ({ page }) => {
  for (const route of ['/', '/styleguide', ...directions.map((id) => `/directions/${id}`)]) {
    await page.goto(route)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${route} at ${width}px wide`).toBe(0)
    }
  }
})
