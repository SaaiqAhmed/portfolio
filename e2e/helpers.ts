import { readdirSync } from 'node:fs'
import { test as base, expect, type Locator, type Page } from '@playwright/test'

export { expect }

// Whichever project comes first stands for all of them, so adding, renaming or removing a
// project never breaks a test.
export const PROJECT = `/projects/${readdirSync('content/projects')[0]!.replace(/\.mdx$/, '')}`

/** One of every kind of page. The last address has no page, so it shows the 404 page. */
export const PAGES = ['/', '/about', '/projects', PROJECT, '/styleguide', '/no-such-page']

/** Resolves once the scroller has not moved for a quarter of a second: snapping has finished. */
function still(element?: Element) {
  const scroller = element ?? document.scrollingElement!
  return new Promise<void>((resolve) => {
    let last = NaN
    let since = performance.now()
    const look = () => {
      const now = scroller.scrollLeft + scroller.scrollTop
      if (now !== last) [last, since] = [now, performance.now()]
      if (performance.now() - since > 250) resolve()
      else requestAnimationFrame(look)
    }
    look()
  })
}

/** Waits until the page, or a row that scrolls inside it, has come to rest. */
export const atRest = (target: Page | Locator) =>
  'goto' in target ? target.evaluate(still, undefined) : target.evaluate(still)

/**
 * Goes to the section of the home page that holds something, and waits for the page to settle
 * there: a click made while it is still moving can land on something else. The page goes to
 * the top of the section first, which is where a visitor's own scrolling leaves it. Asked only
 * to show the thing itself, Firefox leaves the page between two sections.
 */
export async function settleOn(target: Locator) {
  await target.evaluate((element) =>
    element.closest('main > section')!.scrollIntoView({ behavior: 'instant' }),
  )
  // A section taller than the screen may still have to scroll inside itself.
  await target.scrollIntoViewIfNeeded()
  await atRest(target.page())
  await arrived(target)
}

/** Waits until the content of the home page's section that holds something has risen into
 * place, which it does after the page settles there (see deck.tsx). */
export const arrived = (target: Locator) => target.evaluate(unmoving, 'main > section')

/** A link in the bar at the top. On a phone the links are in a menu, which this opens. */
export async function navLink(page: Page, name: string) {
  const nav = page.getByRole('navigation', { name: 'Main' })
  const menu = nav.getByRole('button', { name: 'Menu' })
  // Asked of the menu and not of the link: a menu that is closing still shows its links for
  // the moment it takes to fade.
  const closed = () => nav.locator('[popover]').evaluate((panel) => !panel.matches(':popover-open'))
  if ((await menu.isVisible()) && (await closed())) await menu.click()
  return nav.getByRole('link', { name, exact: true })
}

/**
 * Resolves once a script has stopped animating something (or what it sits inside, given a
 * selector): such motion shows only as inline styles that change from frame to frame, so
 * this waits for ten frames in a row without a change.
 */
function unmoving(element: Element, within?: string) {
  const root = within ? element.closest(within)! : element
  const look = () =>
    [root, ...root.querySelectorAll('[style]')].map((node) => node.getAttribute('style')).join()
  return new Promise<void>((resolve) => {
    let [last, same] = [look(), 0]
    const tick = () => {
      const now = look()
      same = now === last ? same + 1 : 0
      last = now
      if (same >= 10) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

/**
 * Waits until nothing inside something is still moving or fading, such as a card that is
 * turning over: its CSS transitions, and the scripts that move it. Asked to press something
 * that moves, Playwright scrolls it about between tries, and any sideways scroll of the wheel
 * turns the wheel.
 */
export const finished = async (target: Locator) => {
  await target.evaluate((element) =>
    Promise.all(
      element
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished.catch(() => {})),
    ),
  )
  await target.evaluate(unmoving)
}

/** The timeline's entries on the About page: its events and its map. */
export const timelineEntries = (page: Page) => page.locator('main ol > li')

/** The cards on the wheel of featured projects on the home page. */
export const featuredCards = (page: Page) =>
  page.getByRole('list', { name: 'Featured projects' }).locator('> li')

/** Which featured card sits at the centre of the wheel, or -1 while it is between two. */
export const centredCard = (page: Page) =>
  featuredCards(page).evaluateAll((cards) => {
    const middle = (element: Element) => {
      const { left, width } = element.getBoundingClientRect()
      return left + width / 2
    }
    const centre = middle(cards[0]!.parentElement!)
    return cards.findIndex((card) => Math.abs(middle(card) - centre) <= 1)
  })

/** One of the site's colours, written the way the browser reports a colour it has drawn. */
export const colour = (page: Page, name: 'void' | 'ink' | 'accent') =>
  page.evaluate((token) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(--color-${token})`
    const drawn = getComputedStyle(probe).color
    probe.remove()
    return drawn
  }, name)

/** Whether the page has been scrolled as far down as it goes. */
export const atEnd = (page: Page) =>
  page.evaluate(
    () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1,
  )

const EXPECTED = [
  // A failure the test asked for: an address that is meant to have no page, a send that is
  // meant to fail, or the spam check when a test blocks it. Any other file that fails to load
  // is a fault.
  /^Failed to load resource.* \(\S*(\/no-such-|\/api\/contact|challenges\.cloudflare\.com)\S*\)$/,
  // WebKit's report of a page that Next was fetching ahead of time when the test moved on.
  /127\.0\.0\.1:8787\S* due to access control checks/,
  // The spam check writing to its own frame before that has loaded, as WebKit and then Firefox
  // report it. It tries again, and the check goes on as usual.
  /^Unable to post message to https:\/\/challenges\.cloudflare\.com\. Recipient has origin http:\/\/127\.0\.0\.1:8787\b/,
  /target origin provided \(.https:\/\/challenges\.cloudflare\.com.\) does not match the recipient window.s origin \(.http:\/\/127\.0\.0\.1:8787.\)/,
]

type Fixtures = {
  /** Opens a page of the site and waits until it answers to clicks. */
  visit: (path: string) => Promise<void>
  /**
   * Scrolls down by a number of screens (up, if negative) and waits for the page to settle.
   * Where there is a mouse it turns the wheel. Playwright cannot drag a finger across a
   * touch screen, so there the page is scrolled by script; the browser snaps it all the same.
   */
  scroll: (screens: number) => Promise<void>
  problems: void
}

export const test = base.extend<Fixtures>({
  visit: async ({ page }, provide) => {
    await provide(async (path) => {
      await page.goto(path)
      // React marks each element it has taken over. Until then a button does nothing.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('header, main button')].every((element) =>
          Object.keys(element).some((key) => key.startsWith('__react')),
        ),
      )
    })
  },

  scroll: async ({ page, isMobile }, provide) => {
    await provide(async (screens) => {
      const { width, height } = page.viewportSize()!
      const distance = Math.round(height * screens)
      if (isMobile) {
        await page.evaluate((top) => window.scrollBy({ top, behavior: 'instant' }), distance)
      } else {
        await page.mouse.move(width / 2, height / 2)
        await page.mouse.wheel(0, distance)
      }
      await atRest(page)
    })
  },

  // Every test also fails if the page threw an error, logged one, or broke its own Content
  // Security Policy along the way.
  problems: [
    async ({ page }, provide) => {
      const problems: string[] = []
      const note = (problem: string) => {
        if (!EXPECTED.some((known) => known.test(problem))) problems.push(problem)
      }
      page.on('crash', () => note('The page crashed'))
      page.on('pageerror', (error) => note(`Uncaught: ${error.message}`))
      page.on('console', (message) => {
        if (message.type() === 'error') note(`${message.text()} (${message.location().url})`)
      })
      await page.addInitScript(() => {
        if (window.top !== window) return
        addEventListener('securitypolicyviolation', (event) =>
          console.error(`Policy broken: ${event.violatedDirective} by ${event.blockedURI}`),
        )
      })
      await provide()
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})
