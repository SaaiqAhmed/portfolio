import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, featuredCards, finished, PAGES, settleOn, test, timelineEntries } from './helpers'

/** Runs axe's WCAG 2.2 A and AA rules over the page as it stands, and expects no failures. */
async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  // Only what is needed to find the problem, so a failure reads as a short list.
  const found = violations.map(({ id, help, nodes }) => ({
    id,
    help,
    where: nodes.map(({ target }) => target.join(' ')),
  }))
  expect(found).toEqual([])
}

test.describe('the automated accessibility checks pass', () => {
  for (const path of PAGES) {
    test(`on ${path}`, async ({ page, visit }) => {
      await visit(path)
      await check(page)
    })
  }

  test('with the phone menu open', async ({ page, visit }) => {
    const menu = page.getByRole('button', { name: 'Menu' })
    await visit('/')
    test.skip(!(await menu.isVisible()), 'Wider screens show the links in the bar')
    await menu.click()
    await expect(page.getByRole('link', { name: 'Contact' })).toBeVisible()
    await check(page)
  })

  test('with a project card turned over', async ({ page, visit }) => {
    await visit('/')
    const card = featuredCards(page).first()
    await settleOn(card)
    await card.getByRole('button').click()
    await expect(card.getByRole('button')).toHaveAttribute('aria-expanded', 'true')
    // The back has to finish arriving before its colours can be judged.
    await finished(card)
    await check(page)
  })

  test('with the contact form showing its errors', async ({ page, visit }) => {
    await visit('/#contact')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByRole('status')).not.toBeEmpty()
    await check(page)
  })

  test('with the project list as a list, and with nothing in it', async ({ page, visit }) => {
    await visit('/projects?view=list')
    await expect(page.locator('main article').first()).toBeVisible()
    await check(page)

    await visit('/projects?tech=nothing-is-built-with-this')
    await expect(page.getByText('No projects match all of those filters.')).toBeVisible()
    await check(page)
  })

  test('with the timeline scrolled to its end', async ({ page, visit }) => {
    await visit('/about')
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect(timelineEntries(page).last()).toHaveCSS('opacity', '1')
    // Its parts then come into focus one by one (see Timeline), for a while after the event
    // itself has: colours judged before they finish read as too faint.
    await finished(timelineEntries(page).last())
    await check(page)
  })
})

test('the keyboard always shows where it is', async ({ page, visit, browserName }) => {
  test.skip(browserName === 'webkit', "Safari's Tab key passes over links unless a setting is on")
  for (const path of PAGES) {
    await visit(path)
    // The first stops on the page: the bar, then whatever the page opens with.
    let stops = 0
    for (; stops < 8; stops++) {
      await page.keyboard.press('Tab')
      const focus = await page.evaluate(() => {
        const element = document.activeElement!
        // A tile of the project list draws its outline around the whole tile.
        const drawn = [getComputedStyle(element), getComputedStyle(element, '::after')].some(
          (style) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
        )
        return { on: element.tagName, drawn }
      })
      // Past the last stop on a short page, focus leaves the page.
      if (focus.on === 'BODY') break
      expect(focus.drawn, `stop ${stops + 1} on ${path}`).toBe(true)
    }
    expect(stops, `stops on ${path}`).toBeGreaterThan(2)
  }
})
