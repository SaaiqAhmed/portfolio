import type { TechKey } from '@content/site'
import { Button } from './button'
import { FlipCard } from './flip-card'
import { Placeholder } from './placeholder'
import { TechIcon } from './tech-icon'

type Props = { slug: string; title: string; summary: string; tech: readonly TechKey[] }

/** The plus mark from Lucide (ISC licence). Turned 45 degrees it is the close mark. */
function Plus({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-9 shrink-0 rounded-full p-2 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M5 12h14M12 5v14" />
    </svg>
  )
}

/** A project on the home page: its image and name on the front, the details on the back. */
export function ProjectCard({ slug, title, summary, tech }: Props) {
  return (
    <FlipCard
      label={title}
      front={
        <div className="relative flex flex-col justify-end">
          <div className="absolute inset-0">
            <Placeholder label={`${title} cover`} />
          </div>
          {/* The shade stays dense behind the name, so it reads over any image, even a white one. */}
          <div className="relative flex items-end justify-between gap-4 bg-linear-to-t from-void/90 via-void/70 via-55% to-transparent p-6 pt-24">
            {/* The card's button already carries the name for screen readers. */}
            <p aria-hidden="true" className="display text-h3">
              {title}
            </p>
            <Plus className="bg-ink text-void" />
          </div>
        </div>
      }
      back={
        <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6">
          <h3 className="display text-h3">{title}</h3>
          <ul aria-label="Built with" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {tech.map((key) => (
              <li key={key} className="flex">
                <TechIcon tech={key} />
              </li>
            ))}
          </ul>
          <p className="text-small text-mute">{summary}</p>
          <div className="mt-auto flex items-end justify-between gap-4">
            <Button href={`/projects/${slug}`}>
              View project<span className="sr-only">: {title}</span>
            </Button>
            <Plus className="rotate-45 border border-mute" />
          </div>
        </div>
      }
    />
  )
}
