import * as icons from 'simple-icons'
import type { SimpleIcon } from 'simple-icons'
import { site, type TechKey } from '@content/site'

/**
 * A technology's logo, or its name in a chip when the icon set has no logo for it.
 * Server-only: importing the whole icon set here keeps all of it out of the browser.
 */
export function TechIcon({ tech, withName = false }: { tech: TechKey; withName?: boolean }) {
  const { name, icon }: { name: string; icon?: string } = site.tech[tech]
  const logo =
    icon && (icons as Record<string, SimpleIcon>)[`si${icon[0]?.toUpperCase()}${icon.slice(1)}`]
  if (icon && !logo)
    throw new Error(`content/site.ts: simpleicons.org has no icon called "${icon}" (for ${name})`)

  if (!logo) {
    return <span className="rounded-chip border border-line px-1.5 py-0.5 text-micro">{name}</span>
  }
  return withName ? (
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current">
        <path d={logo.path} />
      </svg>
      {name}
    </span>
  ) : (
    <svg role="img" viewBox="0 0 24 24" className="size-5 fill-current">
      <title>{name}</title>
      <path d={logo.path} />
    </svg>
  )
}
