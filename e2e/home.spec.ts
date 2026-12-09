import type { Locator, Page } from '@playwright/test'
import { atRest, expect, featuredCards, settleOn, test } from './helpers'

const top = (section: Locator) =>
  section.evaluate((element) => Math.round(element.getBoundingClientRect().top))

test.describe('the sections of the home page', () => {
  test('each settle at the top of the screen in turn', async ({ page, visit, scroll }) => {
    await visit('/')
    const sections = await page.locator('main > section').all()
    expect(sections).toHaveLength(4)

    for (const section of sections) {
      // A little over half a screen at a time, which is enough to tip the page onto the next
      // section, and small enough to stop inside one that is taller than the screen.
      for (let moves = 0; (await top(section)) > 1 && moves < 8; moves++) await scroll(0.55)
      expect(Math.abs(await top(section))).toBeLessThanOrEqual(1)
      await expect(section.getByRole('heading').first()).toBeInViewport()
    }
  })

  test('each dissolve where they stand as the page moves on, and return if it comes back', async ({
    page,
    visit,
  }) => {
    await visit('/')
    const tied = await page.evaluate(() => CSS.supports('animation-timeline: view()'))
    test.skip(!tied, 'This browser cannot tie an animation to scrolling, so sections only scroll')
    const title = page.getByRole('heading', { level: 1 })
    const next = page.locator('main > section').nth(1).getByRole('heading')
    /** How much of something shows, counting everything it sits inside. */
    const showing = (part: Locator) =>
      part.evaluate((element) => {
        let opacity = 1
        for (let node: Element | null = element; node; node = node.parentElement)
          opacity *= Number(getComputedStyle(node).opacity)
        return opacity
      })
    const place = async () => Math.round((await title.boundingBox())!.y)
    /** Stops the page part of the way down. Snapping is off, or it could not rest there. */
    const stopAt = (screens: number) =>
      page.evaluate((part) => {
        document.documentElement.style.setProperty('scroll-snap-type', 'none', 'important')
        window.scrollTo({ top: window.innerHeight * part, behavior: 'instant' })
      }, screens)
    await expect.poll(() => showing(title)).toBe(1)
    const start = await place()

    // A third of the way to the next section, the title has all but gone and has not moved.
    await stopAt(0.3)
    await expect.poll(() => showing(title)).toBeLessThan(0.5)
    expect(Math.abs((await place()) - start)).toBeLessThanOrEqual(2)
    // The next section stays unseen until the page is most of the way there.
    expect(await showing(next)).toBe(0)

    await stopAt(1)
    await expect.poll(() => showing(next)).toBe(1)
    await stopAt(0)
    await expect.poll(() => showing(title)).toBe(1)
    expect(await place()).toBe(start)
  })

  /** Brings every heading and control on the page into view in turn, and tries to use it. */
  async function reachEverything(page: Page) {
    const main = page.locator('main')
    for (const item of await main.locator('h1, h2, a[href], button, input, textarea').all()) {
      // The back of a card and the bot trap are deliberately out of reach.
      const outOfReach =
        !(await item.isVisible()) ||
        (await item.isDisabled()) ||
        (await item.evaluate((element) => !!element.closest('[inert], [aria-hidden="true"]')))
      if (outOfReach) continue

      // A trial click fails if anything covers the item, such as the bar or a section's edge.
      await item.click({ trial: true })
      await atRest(page)
      // Once the page has settled, the whole item is on screen from top to bottom. (The row of
      // cards has its own tests for what lies off to the side.)
      const { y, height } = (await item.boundingBox())!
      const name = (await item.textContent()) || (await item.getAttribute('id')) || 'item'
      expect(y, name).toBeGreaterThanOrEqual(-1)
      expect(y + height, name).toBeLessThanOrEqual(page.viewportSize()!.height + 1)
    }
  }

  test('leave nothing out of reach', async ({ page, visit }) => {
    await visit('/')
    await reachEverything(page)
  })

  test('leave nothing out of reach on a short screen', async ({ page, visit, isMobile }) => {
    // A phone or tablet on its side, or a low browser window: sections here are taller than
    // the screen, so each has to scroll inside itself.
    const { width, height } = page.viewportSize()!
    await page.setViewportSize(isMobile ? { width: height, height: width } : { width, height: 480 })
    await visit('/')
    await reachEverything(page)
  })
})

test.describe('the row of featured projects', () => {
  const row = (page: Page) => page.getByRole('list', { name: 'Featured projects' })

  test.beforeEach(async ({ page, visit }) => {
    await visit('/')
    await settleOn(row(page))
  })

  test('lets a vertical scroll through to the page', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Playwright has no wheel on a touch screen')
    const before = await page.evaluate(() => window.scrollY)
    await row(page).hover()
    await page.mouse.wheel(0, 600)
    await atRest(page)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
  })

  test('scrolls sideways without moving the page', async ({ page, isMobile }) => {
    const longer = await row(page).evaluate((list) => list.scrollWidth > list.clientWidth + 1)
    test.skip(!longer, 'Every featured project fits on this screen')
    const cards = featuredCards(page)
    const before = await page.evaluate(() => window.scrollY)
    const edge = (await cards.first().boundingBox())!.x

    if (isMobile) {
      await row(page).evaluate((list) => list.scrollBy({ left: list.clientWidth / 2 }))
    } else {
      await row(page).hover()
      await page.mouse.wheel(300, 0)
    }
    await atRest(row(page))

    // The row has moved on, and a card has settled where the first one started.
    const edges = await cards.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().x),
    )
    expect(edges[0]).toBeLessThan(edge - 1)
    expect(edges.some((x) => Math.abs(x - edge) <= 1)).toBe(true)
    expect(await page.evaluate(() => window.scrollY)).toBe(before)
  })

  test('has arrows wherever there is a mouse', async ({ page }) => {
    const back = page.getByRole('button', { name: 'Scroll back' })
    const forward = page.getByRole('button', { name: 'Scroll forward' })
    test.skip(!(await forward.isVisible()), 'No mouse here, or every project fits on screen')
    const cards = featuredCards(page)

    await expect(back).toBeDisabled()
    await expect(cards.first()).toBeInViewport({ ratio: 0.99 })

    // Forward to the end of the row, one card at a time.
    for (let presses = 0; presses < 20 && (await forward.isEnabled()); presses++) {
      await forward.click()
      await atRest(row(page))
    }
    await expect(forward).toBeDisabled()
    await expect(cards.last()).toBeInViewport({ ratio: 0.99 })

    await back.click()
    await atRest(row(page))
    await expect(forward).toBeEnabled()
  })

  test('brings each card fully into view as the keyboard reaches it', async ({ page }) => {
    const cards = featuredCards(page)
    await cards.first().getByRole('button').focus()
    for (const card of await cards.all()) {
      await expect(card.getByRole('button')).toBeFocused()
      await atRest(row(page))
      await expect(card).toBeInViewport({ ratio: 0.99 })
      await page.keyboard.press('Tab')
    }
  })
})

test.describe('a project card', () => {
  const cards = featuredCards
  const toggle = (card: Locator) => card.getByRole('button')
  // A plain selector: the link is only in the accessibility tree while the back is showing.
  const link = (card: Locator) => card.locator('a')

  test.beforeEach(async ({ page, visit }) => {
    await visit('/')
    await settleOn(cards(page).first())
  })

  test('turns over to its details, one card at a time', async ({ page }) => {
    const [first, second] = [cards(page).nth(0), cards(page).nth(1)]
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'false')
    // The link on the back cannot be reached while the front is showing.
    await link(first).focus()
    await expect(link(first)).not.toBeFocused()

    await toggle(first).click()
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'true')
    await link(first).focus()
    await expect(link(first)).toBeFocused()

    await toggle(second).click()
    await expect(toggle(second)).toHaveAttribute('aria-expanded', 'true')
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'false')

    await page.keyboard.press('Escape')
    await expect(toggle(second)).toHaveAttribute('aria-expanded', 'false')
  })

  test('keeps its size and its place as it turns', async ({ page }) => {
    const [first, second] = [cards(page).nth(0), cards(page).nth(1)]
    const before = [await first.boundingBox(), await second.boundingBox()]

    await toggle(first).click()
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'true')
    expect([await first.boundingBox(), await second.boundingBox()]).toEqual(before)
  })

  test('opens its project from the back', async ({ page }) => {
    const card = cards(page).first()
    const title = await toggle(card).innerText()

    await toggle(card).click()
    await link(card).click()
    await expect(page).toHaveURL(/\/projects\/[a-z0-9-]+$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  })

  test('works from the keyboard', async ({ page, browserName }) => {
    const card = cards(page).first()
    await toggle(card).focus()
    await page.keyboard.press('Enter')
    await expect(toggle(card)).toHaveAttribute('aria-expanded', 'true')

    // The link on the back is the next stop after the card itself. Safari's Tab key passes
    // over links unless a setting is changed, so there the link is given focus directly.
    if (browserName === 'webkit') await link(card).focus()
    else await page.keyboard.press('Tab')
    await expect(link(card)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(toggle(card)).toHaveAttribute('aria-expanded', 'false')
    await expect(toggle(card)).toBeFocused()
  })

  test('turns in 3D where the browser can draw it', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'The WebKit build for Windows cannot draw in 3D')
    const card = cards(page).first()
    await toggle(card).click()
    // Half a turn about the upright axis leaves the faces mirrored left to right.
    const back = card.locator(`[id="${await toggle(card).getAttribute('aria-controls')}"]`)
    await expect(back.locator('..')).toHaveCSS('transform', /^matrix3d\(-/)
  })
})
