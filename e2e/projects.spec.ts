import type { Page } from '@playwright/test'
import { atRest, colour, expect, PROJECT, test } from './helpers'

const tiles = (page: Page) => page.locator('main article')
const names = (page: Page) => tiles(page).getByRole('heading').allInnerTexts()
const count = (page: Page) => page.getByRole('status')
const chip = (page: Page, group: string) =>
  page.getByRole('group', { name: group }).getByRole('button').first()
const layout = (page: Page, name: 'Grid' | 'List') =>
  page.getByRole('group', { name: 'Layout' }).getByRole('button', { name })

test.describe('the project list', () => {
  test('narrows to a filter and keeps it in the address', async ({ page, visit }) => {
    await visit('/projects')
    const all = await tiles(page).count()
    await expect(count(page)).toHaveText(`${all} projects`)

    const year = await chip(page, 'Year').innerText()
    await chip(page, 'Year').click()
    await expect(chip(page, 'Year')).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(new RegExp(`[?&]year=${year}(&|$)`))

    const left = await tiles(page).count()
    expect(left).toBeGreaterThan(0)
    await expect(count(page)).toHaveText(`${left} of ${all} projects`)
    for (const tile of await tiles(page).all()) await expect(tile).toContainText(year)

    // The address alone brings the same list back.
    const shown = await names(page)
    await page.reload()
    await expect(chip(page, 'Year')).toHaveAttribute('aria-pressed', 'true')
    expect(await names(page)).toEqual(shown)

    await chip(page, 'Year').click()
    await expect(tiles(page)).toHaveCount(all)
    await expect(count(page)).toHaveText(`${all} projects`)
  })

  test('comes back as it was left, by the Back button or the link', async ({ page, visit }) => {
    await visit('/projects')
    await chip(page, 'Technology').click()
    await layout(page, 'List').click()
    await expect(layout(page, 'List')).toHaveAttribute('aria-pressed', 'true')
    const [address, shown] = [page.url(), await names(page)]

    for (const goBack of [
      () => page.goBack(),
      () => page.getByRole('link', { name: 'Back to Projects' }).click(),
    ]) {
      await tiles(page).first().getByRole('link').click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(shown[0]!)

      await goBack()
      await expect(page).toHaveURL(address)
      await expect(chip(page, 'Technology')).toHaveAttribute('aria-pressed', 'true')
      await expect(layout(page, 'List')).toHaveAttribute('aria-pressed', 'true')
      expect(await names(page)).toEqual(shown)
    }
  })

  test('switches between a grid and a list, and remembers which', async ({ page, visit }) => {
    await visit('/projects')
    const first = tiles(page).first()
    await expect(layout(page, 'Grid')).toHaveAttribute('aria-pressed', 'true')
    const card = (await first.boundingBox())!

    await layout(page, 'List').click()
    await expect(layout(page, 'List')).toHaveAttribute('aria-pressed', 'true')
    // A row is far shorter than a card, and every row starts at the same left edge.
    const row = (await first.boundingBox())!
    expect(row.height).toBeLessThan(card.height / 2)
    const edges = await tiles(page).evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().x),
    )
    expect(new Set(edges).size).toBe(1)

    // The next visit, with nothing in the address, opens as a list too.
    await visit('/projects')
    await expect(layout(page, 'List')).toHaveAttribute('aria-pressed', 'true')
    await expect(first).toBeVisible()
    expect((await first.boundingBox())!.height).toBe(row.height)

    await layout(page, 'Grid').click()
    await expect(layout(page, 'Grid')).toHaveAttribute('aria-pressed', 'true')
    expect((await first.boundingBox())!.height).toBe(card.height)
  })

  test('fills in its layout switch: the one in use, and the other under the pointer', async ({
    page,
    visit,
    isMobile,
  }) => {
    await visit('/projects')
    const [inUse, other] = [layout(page, 'Grid'), layout(page, 'List')]
    await expect(inUse).toHaveCSS('background-color', await colour(page, 'ink'))
    await expect(other).toHaveCSS('background-color', await colour(page, 'line'))
    // Filled discs, not outlines.
    for (const button of [inUse, other]) await expect(button).toHaveCSS('border-top-width', '0px')

    test.skip(isMobile, 'A touch screen has no pointer to hover with')
    await other.hover()
    await expect(other).toHaveCSS('background-color', await colour(page, 'accent'))
  })

  test('opens a shared address exactly as it was shared', async ({ page, visit, context }) => {
    await visit('/projects')
    await chip(page, 'Tag').click()
    await layout(page, 'List').click()
    await expect(page).toHaveURL(/view=list/)
    const shown = await names(page)

    // Someone else's browser: it remembers nothing, and has only the address to go on.
    await context.clearCookies()
    await page.evaluate(() => localStorage.clear())
    await page.goto(page.url())
    await expect(tiles(page).first()).toBeVisible()
    await expect(chip(page, 'Tag')).toHaveAttribute('aria-pressed', 'true')
    await expect(layout(page, 'List')).toHaveAttribute('aria-pressed', 'true')
    expect(await names(page)).toEqual(shown)
  })

  test('says so when nothing matches, and offers the way out', async ({ page, visit }) => {
    await visit('/projects')
    const all = await tiles(page).count()

    await visit('/projects?tech=nothing-is-built-with-this')
    await expect(page.getByText('No projects match all of those filters.')).toBeVisible()
    await expect(count(page)).toHaveText(`0 of ${all} projects`)
    await expect(tiles(page)).toHaveCount(0)

    await page.getByRole('button', { name: 'Clear filters' }).last().click()
    await expect(tiles(page)).toHaveCount(all)
    await expect(page).not.toHaveURL(/tech=/)
  })

  test('still shows every project if the code behind the filters never loads', async ({ page }) => {
    // Every script file arrives empty, so the page never learns what its address asked for.
    await page.route('**/_next/static/**/*.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: '' }),
    )
    await page.goto('/projects?tech=python')
    await expect(tiles(page).first()).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('a project page', () => {
  test('leads back to the full list for someone who arrived directly', async ({ page, visit }) => {
    await visit(PROJECT)
    await page.getByRole('link', { name: 'Back to Projects' }).click()
    await expect(page).toHaveURL('/projects')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects')
  })

  test('shows its pictures one at a time, without moving the page', async ({ page, visit }) => {
    await visit(PROJECT)
    const gallery = page.locator('[aria-roledescription="carousel"]')
    const track = gallery.locator('> div').first()
    const pictures = gallery.locator('[aria-roledescription="slide"]')
    const thumbnails = gallery.getByRole('button', { name: /^Show picture/ })
    const previous = gallery.getByRole('button', { name: 'Previous picture' })
    const next = gallery.getByRole('button', { name: 'Next picture' })
    const last = (await pictures.count()) - 1
    test.skip(last < 1, 'This project has a single picture, so there is nothing to switch')

    /** Where the things around the gallery sit on the page. */
    const places = async () => ({
      gallery: await gallery.boundingBox(),
      title: await page.getByRole('heading', { level: 1 }).boundingBox(),
      page: await page.evaluate(() => [window.scrollY, document.documentElement.scrollHeight]),
    })
    const start = await places()
    const showing = async (index: number) => {
      await expect(thumbnails.nth(index)).toHaveAttribute('aria-current', 'true')
      await atRest(track)
      await expect(pictures.nth(index)).toBeInViewport({ ratio: 0.99 })
      await expect(thumbnails.and(gallery.locator('[aria-current="true"]'))).toHaveCount(1)
      expect(await places()).toEqual(start)
    }

    await showing(0)
    await expect(previous).toBeDisabled()

    await next.click()
    await showing(1)

    await thumbnails.nth(last).click()
    await showing(last)
    await expect(next).toBeDisabled()

    // The arrow keys work once the keyboard is inside the gallery.
    await track.focus()
    await page.keyboard.press('ArrowLeft')
    await showing(last - 1)
    await page.keyboard.press('ArrowRight')
    await showing(last)

    // A swipe scrolls the row of pictures itself, and the rest follows it.
    await track.evaluate((row) => row.scrollTo({ left: 0 }))
    await showing(0)
    await expect(previous).toBeDisabled()
  })
})
