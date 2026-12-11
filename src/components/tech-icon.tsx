import * as icons from 'simple-icons'
import type { SimpleIcon } from 'simple-icons'
import { site, type TechKey } from '@content/site'

// Server-only: importing the whole icon set here keeps all of it out of the browser.

/** A technology's name, and its logo if the icon set has one. */
function lookUp(tech: TechKey) {
  const { name, icon }: { name: string; icon?: string } = site.tech[tech]
  const logo =
    icon && (icons as Record<string, SimpleIcon>)[`si${icon[0]?.toUpperCase()}${icon.slice(1)}`]
  return { name, logo }
}

/** A technology's logo, or its name in a chip when the icon set has no logo for it. */
function TechIcon({ tech, withName = false }: { tech: TechKey; withName?: boolean }) {
  const { name, logo } = lookUp(tech)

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

/** What a project is built with, as a list. `label` names the list where no heading does. */
export function TechList({
  tech,
  label,
  withName,
  className,
}: {
  tech: readonly TechKey[]
  label?: string
  withName?: boolean
  className?: string
}) {
  return (
    <ul aria-label={label} className={className}>
      {tech.map((key) => (
        <li key={key} className="flex">
          <TechIcon tech={key} withName={withName} />
        </li>
      ))}
    </ul>
  )
}

/** A technology's logo, where it has one, and its name: the inside of a filter's button. */
export function TechName({ tech }: { tech: TechKey }) {
  const { name, logo } = lookUp(tech)
  return (
    <>
      {logo && (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current">
          <path d={logo.path} />
        </svg>
      )}
      {name}
    </>
  )
}
