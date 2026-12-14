import type { Locator, Page } from '@playwright/test'
import {
  atRest,
  centredCard,
  colour,
  expect,
  featuredCards,
  finished,
  settleOn,
  test,
} from './helpers'

// The owner chose full motion for every visitor, so these tests run as a device that asks for
// less motion would: the site has to move all the same.
test.use({ reducedMotion: 'reduce' })

const top = (section: Locator) =>
  section.evaluate((element) => Math.round(element.getBoundingClientRect().top))

/** How much of something shows, counting everything it sits inside. */
const showing = (part: Locator) =>
  part.evaluate((element) => {
    let opacity = 1
    for (let node: Element | null = element; node; node = node.parentElement)
      opacity *= Number(getComputedStyle(node).opacity)
    return opacity
  })

const row = (page: Page) => page.getByRole('list', { name: 'Featured projects' })
/** What scrolls: the wheel turns as this row of resting places moves under the cards. */
const track = (page: Page) => row(page).locator('..')
/** Turns the wheel by a number of cards the way a swipe does, by scrolling it. */
const turn = (page: Page, cards: number) =>
  track(page).evaluate((scroller, by) => {
    const place = scroller.querySelector(':scope > [aria-hidden="true"] > *')!
    scroller.scrollBy({ left: place.getBoundingClientRect().width * by, behavior: 'instant' })
  }, cards)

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

  test('each rise away as the page moves on, and return if it comes back', async ({
    page,
    visit,
  }) => {
    await visit('/')
    const title = page.getByRole('heading', { level: 1 })
    const next = page.locator('main > section').nth(1).getByRole('heading')
    const place = async () => Math.round((await title.boundingBox())!.y)
    /** Stops the page part of the way down. Snapping is off, or it could not rest there. */
    const stopAt = (screens: number) =>
      page.evaluate((part) => {
        document.documentElement.style.setProperty('scroll-snap-type', 'none', 'important')
        window.scrollTo({ top: window.innerHeight * part, behavior: 'instant' })
      }, screens)
    await expect.poll(() => showing(title)).toBe(1)
    const start = await place()

    // A third of the way to the next section, the title has all but gone, rising faster than
    // the page. The next section stays unseen until the page is most of the way there.
    await stopAt(0.3)
    await expect.poll(() => showing(title)).toBeLessThan(0.5)
    const moved = await page.evaluate(() => Math.round(window.scrollY))
    await expect.poll(place).toBeLessThan(start - moved - 20)
    expect(await showing(next)).toBeLessThan(0.05)

    await stopAt(1)
    await expect.poll(() => showing(next)).toBe(1)
    await stopAt(0)
    await expect.poll(() => showing(title)).toBe(1)
    await expect.poll(place).toBe(start)
  })

  test('return after the screen changes height, as a phone toolbar makes it', async ({
    page,
    visit,
  }) => {
    await visit('/')
    const title = page.getByRole('heading', { level: 1 })
    await settleOn(page.locator('main > section').nth(2).getByRole('heading').first())
    expect(await showing(title)).toBe(0)
    const size = page.viewportSize()!
    await page.setViewportSize({ ...size, height: size.height + 80 })
    await settleOn(title)
    expect(await showing(title)).toBe(1)
  })

  test('let their art fall into a black hole and pour back out', async ({ page, visit }) => {
    await visit('/')
    const halo = page.locator('.halo').first()
    const look = () =>
      halo.evaluate((element) => {
        const lens = element.querySelector('canvas')
        return {
          bent: Boolean(lens && !lens.hidden),
          turned: !['none', '0deg'].includes(getComputedStyle(element).rotate),
          picture: getComputedStyle(element.querySelector('img')!).visibility,
        }
      })
    const stopAt = (screens: number) =>
      page.evaluate((part) => {
        document.documentElement.style.setProperty('scroll-snap-type', 'none', 'important')
        window.scrollTo({ top: window.innerHeight * part, behavior: 'instant' })
      }, screens)
    const atRest = { bent: false, turned: false, picture: 'visible' }
    // The transitions have loaded once they have drawn the art at rest.
    await expect(halo).toHaveAttribute('style', /opacity/)
    await expect.poll(look).toEqual(atRest)

    // On the way, the graphics card bends it or, where the browser cannot, it twists.
    await stopAt(0.2)
    await expect
      .poll(async () => {
        const { bent, turned } = await look()
        return bent !== turned
      })
      .toBe(true)
    await stopAt(0)
    await expect.poll(look).toEqual(atRest)
  })

  test('return after the page first opens further down, as a reload leaves it', async ({
    page,
    visit,
  }) => {
    await visit('/#contact')
    const about = page.locator('main > section').nth(1).getByRole('heading')
    await settleOn(about)
    expect(await showing(about)).toBe(1)
  })

  test('show whatever the keyboard reaches, on a section that has settled', async ({
    page,
    visit,
  }) => {
    await visit('/')
    const faults: string[] = []
    let reached = 0
    // Browsers differ in what Tab stops at (Safari passes over links), so this follows the
    // focus for long enough to go through every section, whatever the stops are.
    for (let press = 0; press < 20; press++) {
      await page.keyboard.press('Tab')
      await atRest(page)
      await atRest(track(page))
      const fault = await page.evaluate(() => {
        const control = document.activeElement!
        const section = control.closest('main > section')
        if (!section) return null
        let opacity = 1
        for (let node: Element | null = control; node; node = node.parentElement)
          opacity *= Number(getComputedStyle(node).opacity)
        const box = control.getBoundingClientRect()
        const { top, bottom } = section.getBoundingClientRect()
        const name = control.getAttribute('aria-label') || control.textContent || control.id
        if (top > 1 || bottom < innerHeight - 1) return `${name}: the page is between two sections`
        if (opacity < 0.99) return `${name}: faded`
        const out =
          box.top < -1 ||
          box.left < -1 ||
          box.bottom > innerHeight + 1 ||
          box.right > innerWidth + 1
        return out ? `${name}: off screen` : ''
      })
      if (fault === null) continue
      reached++
      if (fault) faults.push(fault)
    }
    expect(faults).toEqual([])
    expect(reached).toBeGreaterThan(5)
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

      // Reached as a visitor reaches it, from the top of its section, and left to settle there:
      // left to bring it into view itself, Playwright scrolls while Firefox snaps, and the page
      // can stop between two sections.
      await settleOn(item)
      // A trial click fails if anything covers the item, such as the bar or a section's edge.
      await item.click({ trial: true })
      // The whole item is on screen from top to bottom. (The row of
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

test.describe('the wheel of featured projects', () => {
  let count = 0

  test.beforeEach(async ({ page, visit }) => {
    await visit('/')
    await settleOn(row(page))
    count = await featuredCards(page).count()
    await expect.poll(() => centredCard(page)).toBe(0)
  })

  test('lets a vertical scroll through to the page', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Playwright has no wheel on a touch screen')
    const before = await page.evaluate(() => window.scrollY)
    await row(page).hover()
    await page.mouse.wheel(0, 600)
    await atRest(page)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
  })

  test('turns sideways without moving the page', async ({ page, isMobile }) => {
    test.skip(count < 2, 'A single featured project has nowhere to turn to')
    const before = await page.evaluate(() => window.scrollY)

    if (isMobile) {
      await turn(page, 1)
    } else {
      await row(page).hover()
      await page.mouse.wheel(300, 0)
    }
    // The next card has come to the centre, and the page has stayed where it was.
    await expect.poll(() => centredCard(page)).toBe(1)
    expect(await page.evaluate(() => window.scrollY)).toBe(before)
  })

  test('has no end: after the last card comes the first', async ({ page }) => {
    test.skip(count < 2, 'A single featured project has nowhere to turn to')
    // Forwards past the last card, one card at a time ...
    for (let turns = 1; turns <= count + 1; turns++) {
      await turn(page, 1)
      await expect.poll(() => centredCard(page)).toBe(turns % count)
    }
    // ... and back again past the first.
    await turn(page, -2)
    await expect.poll(() => centredCard(page)).toBe(count - 1)
    await atRest(track(page))
    await expect(featuredCards(page).nth(count - 1)).toBeInViewport({ ratio: 0.99 })
  })

  test('has arrows wherever there is a mouse, and neither ever runs out', async ({ page }) => {
    const next = page.getByRole('button', { name: 'Next project' })
    const previous = page.getByRole('button', { name: 'Previous project' })
    test.skip(!(await next.isVisible()), 'No mouse here, or a single featured project')

    await next.click()
    await expect.poll(() => centredCard(page)).toBe(1)
    await previous.click()
    await expect.poll(() => centredCard(page)).toBe(0)
    await previous.click()
    await expect.poll(() => centredCard(page)).toBe(count - 1)
    for (const arrow of [previous, next]) await expect(arrow).toBeEnabled()
  })

  test('turns on through quick presses of an arrow, a card for each', async ({ page }) => {
    const next = page.getByRole('button', { name: 'Next project' })
    test.skip(!(await next.isVisible()), 'No mouse here, or a single featured project')
    // Each press comes before the turn before it is done, and they go past a whole turn.
    const { x, y, width, height } = (await next.boundingBox())!
    for (let press = 0; press < count + 2; press++)
      await page.mouse.click(x + width / 2, y + height / 2)
    await atRest(track(page))
    await expect.poll(() => centredCard(page)).toBe(2 % count)
  })

  test('follows a drag of the mouse, which never turns a card over', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A finger scrolls the row itself, and Playwright cannot drag one')
    test.skip(count < 2, 'A single featured project has nowhere to turn to')
    const box = (await featuredCards(page).first().boundingBox())!
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const turned = row(page).locator('[aria-expanded="true"]')
    /** Presses on the centre card, drags it to the left, holds it still and lets go. */
    const drag = async (distance: number) => {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x - distance, y, { steps: 12 })
      // Let go at rest: a wheel that is thrown carries on for a card or two.
      await page.waitForTimeout(150)
      await page.mouse.up()
    }

    // A short drag that ends on the card it began on: the wheel springs back.
    await drag(60)
    await expect.poll(() => centredCard(page)).toBe(0)
    await expect(turned).toHaveCount(0)

    // A drag as long as a card is wide brings the next card to the centre.
    await drag(box.width)
    await expect.poll(() => centredCard(page)).toBe(1)
    await expect(turned).toHaveCount(0)
  })

  test('brings each card to the centre as the keyboard reaches it', async ({ page }) => {
    const cards = featuredCards(page)
    await cards.first().getByRole('button').focus()
    for (const [place, card] of (await cards.all()).entries()) {
      await expect(card.getByRole('button')).toBeFocused()
      await expect.poll(() => centredCard(page)).toBe(place)
      await atRest(track(page))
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

    // A card off to the side turns over where it stands: the wheel stays where it was.
    await toggle(second).scrollIntoViewIfNeeded()
    await atRest(track(page))
    const centred = await centredCard(page)
    await toggle(second).click()
    await expect(toggle(second)).toHaveAttribute('aria-expanded', 'true')
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'false')
    await atRest(track(page))
    expect(await centredCard(page)).toBe(centred)

    await page.keyboard.press('Escape')
    await expect(toggle(second)).toHaveAttribute('aria-expanded', 'false')
  })

  test('keeps its place as it turns, coming only a little forward', async ({ page }) => {
    const [first, second] = [cards(page).nth(0), cards(page).nth(1)]
    const middle = async (card: Locator) => {
      const { x, y, width, height } = (await card.boundingBox())!
      return { x: Math.round(x + width / 2), y: Math.round(y + height / 2), width }
    }
    const before = [await middle(first), await second.boundingBox()]

    await toggle(first).click()
    await expect(toggle(first)).toHaveAttribute('aria-expanded', 'true')
    await finished(first)
    const after = await middle(first)
    expect(Math.abs(after.x - before[0]!.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(after.y - before[0]!.y)).toBeLessThanOrEqual(2)
    expect(after.width / before[0]!.width).toBeLessThan(1.15)
    expect(await second.boundingBox()).toEqual(before[1])
  })

  test('opens its project from the back', async ({ page }) => {
    const card = cards(page).first()
    const title = await toggle(card).innerText()

    await toggle(card).click()
    await finished(card)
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

  test('turns back when the wheel carries it away from the centre', async ({ page }) => {
    test.skip((await cards(page).count()) < 2, 'A single featured project has nowhere to turn to')
    const card = cards(page).first()
    await toggle(card).click()
    await expect(toggle(card)).toHaveAttribute('aria-expanded', 'true')

    await turn(page, 1)
    await expect.poll(() => centredCard(page)).toBe(1)
    await expect(toggle(card)).toHaveAttribute('aria-expanded', 'false')
  })

  test('shows that the pointer is over it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A touch screen has no pointer to hover with')
    const card = cards(page).first()
    // The mark in the corner is a filled disc, which turns to the accent with the card.
    const mark = card.locator('svg').first()
    await page.mouse.move(0, 0)
    await expect(mark).toHaveCSS('background-color', await colour(page, 'ink'))

    await card.hover()
    await expect(mark).toHaveCSS('background-color', await colour(page, 'accent'))
    // A ring in the accent fades in around the card.
    const ring = () =>
      card.evaluate(
        (item) => getComputedStyle(item.querySelector('button + *')!, '::after').opacity,
      )
    await expect.poll(ring).toBe('1')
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
