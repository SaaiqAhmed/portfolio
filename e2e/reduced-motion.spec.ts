import { expect, settleOn, test } from './helpers'

// What a visitor gets who has asked their device for less motion.
test.use({ reducedMotion: 'reduce' })

test.describe('with reduced motion', () => {
  test('the timeline is a plain list beside the rail', async ({ page, visit }) => {
    await visit('/about')
    const entries = page.locator('main ol > li')
    const boxes = await entries.evaluateAll((items) =>
      items.map((item) => {
        const { top, bottom, left } = item.getBoundingClientRect()
        return { top, bottom, left, opacity: getComputedStyle(item).opacity }
      }),
    )
    expect(boxes.length).toBeGreaterThan(1)

    // Every event shows at once, each below the one before, all to the right of the rail.
    const rail = (await page.locator('main svg[aria-hidden="true"]').first().boundingBox())!
    boxes.forEach(({ top, left, opacity }, index) => {
      expect(opacity).toBe('1')
      expect(left).toBeGreaterThanOrEqual(rail.x + rail.width)
      if (index) expect(top).toBeGreaterThanOrEqual(boxes[index - 1]!.bottom)
    })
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
    const line = await map
      .locator('path')
      .last()
      .evaluate((path: SVGPathElement) => path.getTotalLength())
    expect(line).toBeGreaterThan(0)

    // Nothing about it changes as the page scrolls past.
    const atEnd = () =>
      page.evaluate(
        () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1,
      )
    for (let moves = 0; moves < 60 && !(await atEnd()); moves++) {
      await scroll(0.6)
      expect(await picture()).toEqual(finished)
    }
  })

  test('a project card swaps faces with a cross-fade, not a turn', async ({ page, visit }) => {
    await visit('/')
    const card = page.getByRole('list', { name: 'Featured projects' }).locator('> li').first()
    const toggle = card.getByRole('button')
    const back = card.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`)
    const front = back.locator('xpath=preceding-sibling::*')
    await expect(back).toHaveCSS('opacity', '0')
    await settleOn(card)

    await toggle.click()
    await expect(back).toHaveCSS('opacity', '1')
    await expect(front).toHaveCSS('opacity', '0')
    for (const part of [back, front, back.locator('..')])
      await expect(part).toHaveCSS('transform', 'none')
    // The link on the back still works.
    await card.locator('a').click()
    await expect(page).toHaveURL(/\/projects\/[a-z0-9-]+$/)
  })
})
