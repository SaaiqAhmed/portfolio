import type { Locator } from '@playwright/test'
import { colour, expect, navLink, PAGES, PROJECT, settleOn, test } from './helpers'

test.describe('the bar at the top', () => {
  for (const path of PAGES) {
    test(`leads to the contact form from ${path}`, async ({ page, visit }) => {
      await visit(path)
      await (await navLink(page, 'Contact')).click()

      await expect(page).toHaveURL('/#contact')
      await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeInViewport()
      await expect(page.getByLabel('Your email')).toBeVisible()
    })
  }

  test('marks where the visitor is', async ({ page, visit }) => {
    await visit(PROJECT)
    await expect(await navLink(page, 'Projects')).toHaveAttribute('aria-current', 'page')
    await expect(await navLink(page, 'About Me')).not.toHaveAttribute('aria-current')

    // Contact is a section of the home page, so it is marked while that section is on screen.
    await (await navLink(page, 'Contact')).click()
    await expect(await navLink(page, 'Contact')).toHaveAttribute('aria-current', 'location')
    await expect(await navLink(page, 'Projects')).not.toHaveAttribute('aria-current')
  })

  test('has no panel, and hides what scrolls beneath it on every page but the home page', async ({
    page,
    visit,
  }) => {
    const bar = page.getByRole('banner')
    /** The strip behind the links: the page's own black, fading out below the bar. */
    const strip = () =>
      bar.evaluate((header) => {
        const { display, backgroundColor, maskImage, webkitMaskImage } = getComputedStyle(
          header,
          '::before',
        )
        return { shown: display !== 'none', backgroundColor, fades: maskImage || webkitMaskImage }
      })

    for (const path of ['/projects', '/about']) {
      await visit(path)
      expect(await strip(), path).toEqual({
        shown: true,
        backgroundColor: await colour(page, 'void'),
        fades: expect.stringContaining('gradient'),
      })
      // The bar itself is never filled in or ruled off.
      await expect(bar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(bar).toHaveCSS('border-bottom-width', '0px')
    }

    // The home page's sections rest below the bar, and its art shows through.
    await visit('/')
    expect((await strip()).shown).toBe(false)
    await expect(bar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  })

  test('changes page without loading the site again', async ({ page, visit }) => {
    await visit('/about')
    await page.evaluate(() => Object.assign(window, { stayed: true }))

    await (await navLink(page, 'Projects')).click()
    await expect(page).toHaveURL('/projects')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects')

    // The name at the left end of the bar is the way home.
    await page.getByRole('banner').getByRole('link').first().click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    expect(await page.evaluate(() => 'stayed' in window)).toBe(true)

    await page.goBack()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projects')
  })

  test('is a menu on a phone, which works from the keyboard too', async ({ page, visit }) => {
    test.skip(!test.info().project.name.endsWith('phone'), 'Wider screens show the links')
    await visit('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    const menu = nav.getByRole('button', { name: 'Menu' })
    const links = nav.getByRole('link')
    await expect(links).toHaveCount(0)

    await menu.focus()
    await page.keyboard.press('Enter')
    await expect(links).toHaveText(['About Me', 'Projects', 'Contact'])
    await page.keyboard.press('Escape')
    await expect(links).toHaveCount(0)
    await expect(menu).toBeFocused()

    await menu.tap()
    await links.first().tap()
    await expect(page).toHaveURL('/about')
    // The menu does not stay open over the page it led to.
    await expect(links).toHaveCount(0)
  })
})

test('an address with no page says so and offers a way on', async ({ page }) => {
  const response = await page.goto('/projects/no-such-project')
  expect(response!.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist')

  await page.getByRole('link', { name: 'Browse projects' }).click()
  await expect(page).toHaveURL('/projects')
})

test('the home page leads on to the rest of the site', async ({ page, visit }) => {
  await visit('/')
  await settleOn(page.getByRole('link', { name: 'More about me' }))
  await page.getByRole('link', { name: 'More about me' }).click()
  await expect(page).toHaveURL('/about')

  await page.goBack()
  await settleOn(page.getByRole('link', { name: 'All projects' }))
  await page.getByRole('link', { name: 'All projects' }).click()
  await expect(page).toHaveURL('/projects')
})

test('the résumé downloads as a file', async ({ page, visit }) => {
  await visit('/')
  await settleOn(page.getByRole('link', { name: 'Download résumé' }))
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download résumé' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.(docx|pdf)$/)
})

test('everything that answers the pointer turns purple under it', async ({
  page,
  visit,
  isMobile,
}) => {
  test.skip(isMobile, 'A touch screen has no pointer to hover with')
  await visit('/')
  const accent = await colour(page, 'accent')
  const about = await navLink(page, 'About Me')
  await about.hover()
  await expect(about).toHaveCSS('color', accent)
  // Outlined buttons fill with it, as the filled ones do.
  for (const name of ['Download résumé', 'All projects']) {
    const button = page.getByRole('link', { name })
    await settleOn(button)
    await button.hover()
    await expect(button, name).toHaveCSS('background-color', accent)
  }
})

test('the pointer is a comet where there is a mouse, and the arrow where there is not', async ({
  page,
  visit,
  isMobile,
}) => {
  await visit('/projects')
  await page.mouse.move(200, 200)
  await page.mouse.move(300, 260, { steps: 5 })
  const cursor = (target: Locator) => target.evaluate((element) => getComputedStyle(element).cursor)
  const body = page.locator('body')
  if (isMobile) {
    expect(await cursor(body)).not.toBe('none')
    return
  }
  // The comet takes over at the first move after it has loaded.
  await expect
    .poll(async () => {
      await page.mouse.move(290, 250)
      await page.mouse.move(300, 260, { steps: 5 })
      return cursor(body)
    })
    .toBe('none')
  // Drawn where the pointer rests.
  const drawn = () =>
    page.locator('body > canvas').evaluate((canvas: HTMLCanvasElement) => {
      const ratio = canvas.width / canvas.clientWidth
      return canvas.getContext('2d')!.getImageData(300 * ratio, 260 * ratio, 1, 1).data[3]
    })
  await expect.poll(drawn).toBeGreaterThan(200)
  // A text field keeps the browser's own cursor.
  await visit('/#contact')
  await page.getByLabel('Message').hover()
  expect(await cursor(page.getByLabel('Message'))).not.toBe('none')
})
