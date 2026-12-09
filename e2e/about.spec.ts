import type { Page } from '@playwright/test'
import { atEnd, expect, test, timelineEntries as entries } from './helpers'

// The owner chose full motion for every visitor, so these tests run as a device that asks for
// less motion would: the site has to move all the same.
test.use({ reducedMotion: 'reduce' })

const map = (page: Page) => page.locator('[data-map]')
/** How much of the flight path is drawn, in the map's own units. */
const drawn = (page: Page) =>
  map(page)
    .locator('path')
    .last()
    .evaluate((path: SVGPathElement) => Math.round(path.getTotalLength()))
/** The place in the list of whichever entry is on the stage. */
const current = (page: Page) =>
  entries(page).evaluateAll((items) => items.findIndex((item) => item.hasAttribute('data-current')))

test.describe('the timeline on the About page', () => {
  test.beforeEach(async ({ page, visit }) => {
    await visit('/about')
    await expect(entries(page).first()).toHaveAttribute('data-current')
    // An event too long for the screen turns the page into a plain list, by design.
    const list = await page.locator('[data-list]').count()
    test.skip(list > 0, 'An event is taller than this screen, so the page is a list')
  })

  test('puts each event on the stage in turn', async ({ page, scroll }) => {
    const total = await entries(page).count()
    await expect(entries(page).first()).toHaveCSS('opacity', '1')
    await expect(entries(page).nth(1)).toHaveCSS('opacity', '0')

    const seen = [0]
    for (let moves = 0; moves < 80 && !(await atEnd(page)); moves++) {
      await scroll(0.5)
      const now = await current(page)
      if (now !== seen.at(-1)) seen.push(now)
    }
    // Every entry had its turn, in order, and none came back.
    expect(seen).toEqual(Array.from({ length: total }, (_, index) => index))
    await expect(entries(page).last()).toHaveCSS('opacity', '1')
    await expect(entries(page).first()).toHaveCSS('opacity', '0')

    // The rail has followed along: it now names the year of the last event.
    const year = await entries(page).locator('time').last().getAttribute('datetime')
    const years = page.locator('main svg[aria-hidden="true"] text')
    await expect
      .poll(() =>
        years.evaluateAll((labels) =>
          labels
            .filter((label) => getComputedStyle(label).opacity === '1')
            .map((label) => label.textContent),
        ),
      )
      .toEqual([year!.slice(0, 4)])
  })

  test('draws the flight as the page scrolls, and undraws it on the way back', async ({
    page,
    scroll,
  }) => {
    test.skip((await map(page).count()) === 0, 'The timeline has no map')
    const flight = await entries(page).evaluateAll((items) =>
      items.findIndex((item) => item.querySelector('[data-map]')),
    )
    // Before its turn the map waits at the start: no line yet, and no arrival.
    await expect.poll(() => drawn(page)).toBe(0)
    await expect(map(page)).not.toHaveAttribute('data-arrived')

    const lengths: number[] = []
    for (let moves = 0; moves < 80 && (await current(page)) <= flight; moves++) {
      await scroll(0.4)
      if ((await current(page)) !== flight) continue
      await expect(map(page)).toBeInViewport()
      lengths.push(await drawn(page))
    }
    // The line only ever grew, in several steps, and the map ended on its arrival.
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b))
    expect(new Set(lengths).size).toBeGreaterThan(3)
    await expect(map(page)).toHaveAttribute('data-arrived')
    // The line eases after the scroll, so it may still be finishing its last stretch.
    const whole = await drawn(page)
    expect(whole).toBeGreaterThanOrEqual(lengths.at(-1)!)

    // Scrolling back up plays it in reverse.
    for (let moves = 0; moves < 80 && (await current(page)) > flight; moves++) await scroll(-0.4)
    await scroll(-1)
    expect(await drawn(page)).toBeLessThan(whole)
    await expect(map(page)).not.toHaveAttribute('data-arrived')
  })

  test('brings an event onto the stage when the keyboard reaches into it', async ({ page }) => {
    // A row of photos can take focus, so the Tab key can land in an event that is off stage.
    const withPhotos = entries(page).filter({ has: page.locator('ul[tabindex="0"]') })
    test.skip((await withPhotos.count()) < 2, 'Fewer than two events have photos to focus')
    const entry = withPhotos.last()

    await entry.locator('ul[tabindex="0"]').focus()
    await expect(entry).toHaveAttribute('data-current')
    await expect(entry).toHaveCSS('opacity', '1')
    await expect(entry.locator('ul[tabindex="0"]')).toBeInViewport()
  })
})
