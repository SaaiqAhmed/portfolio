import { expect, PAGES, test } from './helpers'

// Nothing here depends on the browser or the screen, so one project runs it.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'chromium-desktop', 'Checked once, in one browser')
})

const REAL_PAGES = PAGES.filter((path) => path !== '/no-such-page')

test.describe('for search engines and shared links', () => {
  test('every page has its own title and description', async ({ page }) => {
    const seen = new Map<string, string>()
    for (const path of REAL_PAGES) {
      await page.goto(path)
      const title = await page.title()
      const description = await page.locator('meta[name="description"]').getAttribute('content')
      expect(title, path).toBeTruthy()
      expect(description, path).toBeTruthy()
      for (const text of [title, description!]) {
        expect(seen.get(text), `"${text}" is on both ${seen.get(text)} and ${path}`).toBeUndefined()
        seen.set(text, path)
      }
    }
  })

  test('a shared link has a picture, and the browser tab has an icon', async ({ page }) => {
    await page.goto('/')
    const picture = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(await page.locator('meta[property="og:image:alt"]').getAttribute('content')).toBeTruthy()
    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')!))
    expect(icons.length).toBeGreaterThan(1)

    // The picture's address names the public site, which the tests do not run on.
    for (const address of [new URL(picture!).pathname, ...icons]) {
      const file = await page.request.get(address)
      expect(file.status(), address).toBe(200)
      expect(file.headers()['content-type'], address).toMatch(/^image\//)
    }
  })

  test('the sitemap lists pages that exist, and robots.txt points to it', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text()
    expect(robots).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m)
    expect(robots).toMatch(/^Disallow: \/api\/$/m)

    const sitemap = await (await request.get('/sitemap.xml')).text()
    const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address!)
    const paths = listed.map((address) => new URL(address).pathname)
    // The home page, About, the project list and at least one project.
    expect(paths).toEqual(
      expect.arrayContaining(REAL_PAGES.filter((path) => path !== '/styleguide')),
    )
    expect(paths).not.toContain('/styleguide')
    for (const path of paths) expect((await request.get(path)).status(), path).toBe(200)
  })
})

test.describe('the security headers', () => {
  test('come with every page, including the 404 page', async ({ request }) => {
    for (const path of ['/', '/projects', '/no-such-page']) {
      const headers = (await request.get(path)).headers()
      expect(headers, path).toMatchObject({
        'content-security-policy': "frame-ancestors 'none'",
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
      })
      expect(headers['strict-transport-security'], path).toMatch(/^max-age=\d+/)
    }
  })

  test('include a policy in each page that names every script allowed to run', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path)
      const policy = await page
        .locator('meta[http-equiv="Content-Security-Policy"]')
        .getAttribute('content')
      expect(policy, path).toContain("default-src 'self'")
      expect(policy, path).toMatch(
        /script-src 'self' ('sha256-[^']+' )+https:\/\/challenges\.cloudflare\.com;/,
      )
      expect(policy, path).not.toMatch(/unsafe-inline|unsafe-eval/)
    }
  })

  test('come with the answers of the contact form address too', async ({ request }) => {
    const answer = await request.get('/api/contact')
    expect(answer.status()).toBe(405)
    expect(answer.headers()).toMatchObject({
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    })
  })
})
