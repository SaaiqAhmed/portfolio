import { defineConfig } from '@playwright/test'

// The end-to-end tests run against the production build, served the way Cloudflare serves it:
// the files in out/ and the Worker, both through Wrangler. Never against the dev server.
const SITE = 'http://127.0.0.1:8787'
const CI = Boolean(process.env.CI)

const sizes = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 } },
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: SITE, trace: 'retain-on-failure' },
  // Every size in Chromium and WebKit, and the desktop once more in Firefox.
  projects: [
    ...(['chromium', 'webkit'] as const).flatMap((browserName) =>
      Object.entries(sizes).map(([size, use]) => ({
        name: `${browserName}-${size}`,
        use: { browserName, ...use },
      })),
    ),
    { name: 'firefox-desktop', use: { browserName: 'firefox', ...sizes.desktop } },
  ],
  webServer: [
    // The stand-in for Resend that the Worker's `e2e` environment sends its mail to.
    { command: 'node e2e/mail.mjs', url: 'http://127.0.0.1:8788', reuseExistingServer: !CI },
    {
      command: 'npm run build && npx wrangler dev --env e2e --port 8787 --ip 127.0.0.1',
      url: SITE,
      // Cloudflare's published test key for the spam check: it passes every visitor, and it
      // is the only key the Worker's test secret accepts.
      env: { NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA' },
      timeout: 300_000,
      // A server left running locally is used as it is: rebuild it after changing the site.
      reuseExistingServer: !CI,
    },
  ],
})
