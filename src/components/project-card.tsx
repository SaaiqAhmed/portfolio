import type { Project } from '@/lib/content'
import { Button } from './button'
import { FlipCard } from './flip-card'
import { Icon } from './icons'
import { Picture } from './picture'
import { TechList } from './tech-icon'

// The mark in a card's corner that says it turns over. It is drawn like an icon button, and
// answers the pointer or the keyboard wherever on the card they are.
const mark =
  'size-9 rounded-full bg-ink p-2 text-void transition-colors duration-(--duration-quick) group-hover:bg-accent group-has-[:focus-visible]:bg-accent'

/** A project on the home page: its image and name on the front, the details on the back. */
export function ProjectCard({ project }: { project: Project }) {
  const { slug, title, summary, tech, cover } = project
  return (
    <FlipCard
      label={title}
      front={
        <div className="relative flex flex-col justify-end">
          <div className="absolute inset-0">
            <Picture
              image={cover}
              sizes="min(22rem, 78vw, 44vh)"
              className="size-full object-cover"
            />
          </div>
          {/* The shade stays dense behind the name, so it reads over any image, even a white one. */}
          <div className="relative flex items-end justify-between gap-4 bg-linear-to-t from-void/90 via-void/70 via-55% to-transparent p-6 pt-24">
            {/* The card's button already carries the name for screen readers. */}
            <p aria-hidden="true" className="display text-h3">
              {title}
            </p>
            <Icon name="plus" className={mark} />
          </div>
        </div>
      }
      back={
        <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6">
          <h3 className="display text-h3">{title}</h3>
          <TechList
            tech={tech}
            label="Built with"
            className="flex flex-wrap items-center gap-x-4 gap-y-2"
          />
          <p className="text-small text-mute">{summary}</p>
          <div className="mt-auto flex items-end justify-between gap-4">
            <Button href={`/projects/${slug}`}>
              View project<span className="sr-only">: {title}</span>
            </Button>
            <Icon name="plus" className={`${mark} rotate-45`} />
          </div>
        </div>
      }
    />
  )
}
