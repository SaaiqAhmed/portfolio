import { defineConfig } from 'vitest/config'

export default defineConfig({
  // The `@/` and `@content/` shortcuts, read from tsconfig.json as the site itself reads them.
  resolve: { tsconfigPaths: true },
  // The *.spec.ts files in e2e/ belong to Playwright.
  test: { include: ['**/*.test.{ts,tsx}'] },
})
