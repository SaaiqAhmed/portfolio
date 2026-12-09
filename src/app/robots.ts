import type { MetadataRoute } from 'next'
import { site } from '@content/site'

// A static export writes this file once, at build time.
export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', site.url).href,
  }
}
