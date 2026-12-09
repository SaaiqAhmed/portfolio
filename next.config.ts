import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'

/** This computer's own addresses on a private network, written out in full. */
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
const lan = Object.values(networkInterfaces())
  .flat()
  .filter((face) => face?.family === 'IPv4' && PRIVATE.test(face.address))
  .map((face) => face!.address)

const nextConfig: NextConfig = {
  // Every page is pre-rendered to static files; Cloudflare serves them without running code.
  output: 'export',
  // The idle dev badge sits in the corner of review screenshots.
  devIndicators: false,
  // A phone on the same network opens the dev server by this computer's address. Next refuses
  // its dev scripts to any address but localhost unless it is listed here, and the page then
  // never starts: nothing that needs a script works. Not wildcards: Next matches `*` against
  // any part of a name, so `192.168.*.*` would also let in a site at 192.168.example.com.
  allowedDevOrigins: lan,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
}

export default nextConfig
