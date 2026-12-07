import { defineConfig } from '@playwright/test'

// For now Playwright only captures the review screenshots (`npm run shots`), from the dev
// server. The end-to-end suite, run against the production build, arrives with Phase 3.
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:3000' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
})
