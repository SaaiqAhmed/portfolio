import type { Locator } from '@playwright/test'
import {
  atEnd,
  centredCard,
  expect,
  featuredCards,
  settleOn,
  test,
  timelineEntries,
} from './helpers'

// What a visitor gets who has asked their device for less motion: things still fade from one
// to the next, and nothing slides, turns or grows.
test.use({ reducedMotion: 'reduce' })

/** Whether something is where the page laid it out, at its own size and in focus. */
const unmoved = async (part: Locator) => {
  for (const property of ['transform', 'translate', 'scale', 'filter'])
    await expect(part, property).toHaveCSS(property, 'none')
}

test.describe('with reduced motion', () => {
  test('the home sections fade as the page moves on, and nothing else', async ({ page, visit }) => {
    await visit('/')
    const tied = await page.evaluate(() => CSS.supports('animation-timeline: view()'))
    test.skip(!tied, 'This browser cannot tie an animation to scrolling, so sections only scroll')
    const title = page.getByRole('heading', { level: 1 })
    // The wrapper that fades holds the title, and the picture that fades sits behind it.
    const faded = (part: Locator) =>
      part.evaluate((element) => {
        let opacity = 1
        for (let node: Element | null = element; node; node = node.parentElement)
          opacity *= Number(getComputedStyle(node).opacity)
        return opacity
      })
    const place = async () => Math.round((await title.boundingBox())!.y)
    const start = await place()

    // A third of the way to the next section. Snapping is off so that the page can stop there.
    const moved = await page.evaluate(() => {
      document.documentElement.style.setProperty('scroll-snap-type', 'none', 'important')
      window.scrollTo({ top: window.innerHeight * 0.3, behavior: 'instant' })
      return Math.round(window.scrollY)
    })
    await expect.poll(() => faded(title)).toBeLessThan(0.5)
    // The title has gone up with the page instead of holding still, and its ring has not grown.
    expect(Math.abs((await place()) - (start - moved))).toBeLessThanOrEqual(2)
    for (const part of await page.locator('main > section').first().locator('.pin, .halo').all())
      await expect(part).toHaveCSS('scale', 'none')
  })

  test('the timeline shows one event at a time and only fades between them', async ({
    page,
    visit,
    scroll,
  }) => {
    await visit('/about')
    const [first, second] = [timelineEntries(page).nth(0), timelineEntries(page).nth(1)]
    // An event too long for the screen still turns the page into a plain list, by design.
    test.skip((await page.locator('[data-list]').count()) > 0, 'The page is a list on this screen')
    await expect(first).toHaveCSS('opacity', '1')
    await expect(second).toHaveCSS('opacity', '0')

    for (let moves = 0; moves < 20 && !(await second.getAttribute('data-current')); moves++)
      await scroll(0.5)
    await expect(second).toHaveCSS('opacity', '1')
    await expect(first).toHaveCSS('opacity', '0')
    // Neither the event that left nor the one that arrived moved, shrank or blurred.
    for (const entry of [first, second]) await unmoved(entry)
  })

  test('the map is a still picture of the finished route', async ({ page, visit, scroll }) => {
    await visit('/about')
    const map = page.locator('[data-map]')
    test.skip((await map.count()) === 0, 'The timeline has no map')
    /** What the map shows: the area in view, how much line is drawn, and where the dots are. */
    const picture = () =>
      map.evaluate((svg) => ({
        view: svg
          .firstElementChild!.getAttribute('viewBox')!
          .split(' ')
          .map((part) => Math.round(Number(part))),
        line: Math.round(svg.querySelector<SVGPathElement>('path:last-of-type')!.getTotalLength()),
        dots: [...svg.querySelectorAll('circle')].map((dot) => dot.getAttribute('cx')),
      }))
    const finished = await picture()

    await expect(map).toHaveAttribute('data-arrived')
    // Both cities are named from the start, and the line between them is whole.
    for (const city of await map.locator('g').all()) await expect(city).toHaveCSS('opacity', '1')
    expect(finished.line).toBeGreaterThan(0)

    // Nothing about it changes as the page scrolls past.
    for (let moves = 0; moves < 60 && !(await atEnd(page)); moves++) {
      await scroll(0.6)
      expect(await picture()).toEqual(finished)
    }
  })

  test('a project card swaps faces with a cross-fade, not a turn', async ({ page, visit }) => {
    await visit('/')
    const card = featuredCards(page).first()
    const toggle = card.getByRole('button')
    const back = card.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`)
    const front = back.locator('xpath=preceding-sibling::*')
    await expect(back).toHaveCSS('opacity', '0')
    await settleOn(card)

    await toggle.click()
    await expect(back).toHaveCSS('opacity', '1')
    await expect(front).toHaveCSS('opacity', '0')
    for (const part of [back, front, back.locator('..')]) await unmoved(part)
    // The link on the back still works.
    await card.locator('a').click()
    await expect(page).toHaveURL(/\/projects\/[a-z0-9-]+$/)
  })

  test('the wheel of projects is a flat strip that still goes round', async ({ page, visit }) => {
    await visit('/')
    const cards = featuredCards(page)
    const count = await cards.count()
    test.skip(count < 2, 'A single featured project has nowhere to turn to')
    await settleOn(cards.first())
    await expect.poll(() => centredCard(page)).toBe(0)

    // Every card faces forward at its full size and brightness, side by side.
    for (const card of await cards.all()) {
      await expect(card).toHaveCSS('transform', /^matrix\(1, 0, 0, 1, -?[\d.]+, 0\)$/)
      await expect(card).toHaveCSS('filter', 'none')
    }
    // Backwards from the first card is the last one.
    await cards
      .first()
      .locator('..')
      .locator('..')
      .evaluate((scroller) => {
        const place = scroller.querySelector(':scope > [aria-hidden="true"] > *')!
        scroller.scrollBy({ left: -place.getBoundingClientRect().width, behavior: 'instant' })
      })
    await expect.poll(() => centredCard(page)).toBe(count - 1)
  })
})
