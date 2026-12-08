import type { MetadataRoute } from 'next'
import { site } from '@content/site'
import { getProjects } from '@/lib/content'

// A static export writes this file once, at build time.
export const dynamic = 'force-static'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const projects = (await getProjects()).map(({ slug }) => `/projects/${slug}`)
  return ['/', '/about', '/projects', ...projects].map((path) => ({
    url: new URL(path, site.url).href,
  }))
}
