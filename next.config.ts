import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Every page is pre-rendered to static files; Cloudflare serves them without running code.
  output: 'export',
  // The idle dev badge sits in the corner of review screenshots.
  devIndicators: false,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
}

export default nextConfig
