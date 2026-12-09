import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Every page is pre-rendered to static files; Cloudflare serves them without running code.
  output: 'export',
  // The idle dev badge sits in the corner of review screenshots.
  devIndicators: false,
  // A phone on the same network opens the dev server by this computer's address. Next refuses
  // its dev scripts to any address but localhost unless it is listed here, and the page then
  // never starts: nothing that needs a script works. Private network addresses only.
  // (`*` stands for one part of an address, so 172.16.0.0/12 has to be listed a part at a time.)
  allowedDevOrigins: [
    '10.*.*.*',
    ...Array.from({ length: 16 }, (_, part) => `172.${16 + part}.*.*`),
    '192.168.*.*',
  ],
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
}

export default nextConfig
