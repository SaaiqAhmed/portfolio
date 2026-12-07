import type { ReactNode } from 'react'
import { site, type TagKey, type TechKey } from '@content/site'
import { Button } from '@/components/button'
import { FlipGroup } from '@/components/flip-card'
import { ProjectCard } from '@/components/project-card'
import { Tag } from '@/components/tag'
import { TechIcon } from '@/components/tech-icon'

// Class names are written out in full: Tailwind only generates the ones it finds in the source.
const colours = [
  ['void', 'bg-void', 'Page background'],
  ['surface', 'bg-surface', 'Raised panels: the menu, the back of a card'],
  ['line', 'bg-line', 'Hairlines and borders'],
  ['mute', 'bg-mute', 'Secondary text'],
  ['ink', 'bg-ink', 'Text'],
  ['band-1', 'bg-band-1', 'Outer edge of the art'],
  ['band-2', 'bg-band-2', 'Second band'],
  ['band-3', 'bg-band-3', 'Third band'],
  ['band-4', 'bg-band-4', 'Fourth band'],
  ['band-5', 'bg-band-5', 'Core of the art'],
  ['accent', 'bg-accent', 'Focus ring, current page'],
]

const type = [
  ['h1', 'display text-h1', 'Data Science'],
  ['h2', 'display text-h2', 'Machine Learning'],
  ['h3', 'display text-h3', 'Rental Market Forecasting'],
  ['lead', 'text-lead', 'A lead paragraph opens a page in a sentence or two.'],
  [
    'body',
    'text-body',
    'Body text uses the regular width of the same family, so long passages stay easy to read while headings keep the wide, heavy cut.',
  ],
  ['small', 'text-small', 'Small text, for the navigation, buttons and card summaries.'],
  ['micro', 'text-micro', 'Micro text, for tags and chips.'],
]

const motion = [
  ['quick', 'duration-(--duration-quick) ease-out', 'Hover and focus changes'],
  ['base', 'duration-(--duration-base) ease-out', 'Fades, such as the backing of the bar'],
  ['flip', 'duration-(--duration-flip) ease-in-out', 'A card turning over'],
  ['reveal', 'duration-(--duration-reveal) ease-out', 'The title art arriving on load'],
]

// PLACEHOLDER: sample projects, until the real content files arrive in Phase 2.
const projects: { slug: string; title: string; summary: string; tech: TechKey[] }[] = [
  {
    slug: 'authowrite',
    title: 'Authowrite',
    summary:
      'Placeholder summary. One or two sentences on what the project does and what it set out to find.',
    tech: ['python', 'pytorch', 'react', 'sql'],
  },
  {
    slug: 'rental-market-forecasting',
    title: 'Rental Market Forecasting',
    summary:
      'Placeholder summary. One or two sentences on what the project does and what it set out to find.',
    tech: ['python', 'pandas', 'scikitlearn', 'r'],
  },
]

function Section({
  title,
  intro,
  children,
}: {
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <section className="border-t border-line py-16">
      <h2 className="display text-h2">{title}</h2>
      <p className="mt-4 mb-10 max-w-[60ch] text-mute">{intro}</p>
      {children}
    </section>
  )
}

function Sample({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-12">
      <h3 className="mb-4 text-small font-semibold text-mute">{title}</h3>
      {children}
    </div>
  )
}

/** Every token and shared component of the design system, shown with the live styles. */
export function Styleguide() {
  return (
    <div className="mx-auto max-w-page px-gutter pb-24">
      <Section
        title="Colour"
        intro="Deep neutrals carry the page. The bands are the colours of the gradient art, from its outer edge to its core, and everything coloured on the site is drawn from them."
      >
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-8">
          {colours.map(([name, fill, use]) => (
            <li key={name}>
              <div className={`h-20 rounded-chip border border-line ${fill}`} />
              <p className="mt-3 text-small font-semibold">{name}</p>
              <p className="text-micro text-mute">{use}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Type"
        intro="One family, Archivo, in two cuts. Headings use its wide, heavy cut. Text uses its regular width."
      >
        <dl className="grid gap-y-8 sm:grid-cols-[6rem_1fr]">
          {type.map(([name, classes, sample]) => (
            <div key={name} className="contents">
              <dt className="text-small text-mute sm:pt-1">{name}</dt>
              <dd className={`max-w-[60ch] ${classes}`}>{sample}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        title="Space and shape"
        intro="A page margin that grows with the screen, one bar height, and two corner radii."
      >
        <dl className="grid items-center gap-x-8 gap-y-6 sm:grid-cols-[6rem_auto_1fr]">
          <dt className="text-small text-mute">gutter</dt>
          <dd className="h-3 w-gutter bg-accent" />
          <dd className="text-small">The margin at each side of every page.</dd>
          <dt className="text-small text-mute">nav</dt>
          <dd className="h-3 w-nav bg-accent" />
          <dd className="text-small">The height of the navigation bar.</dd>
          <dt className="text-small text-mute">chip</dt>
          <dd className="h-10 w-24 rounded-chip border border-mute" />
          <dd className="text-small">Corners of tags and chips.</dd>
          <dt className="text-small text-mute">card</dt>
          <dd className="h-16 w-24 rounded-card border border-mute" />
          <dd className="text-small">Corners of cards and images.</dd>
        </dl>
      </Section>

      <Section
        title="Motion"
        intro="Only position and opacity are animated, which keeps scrolling smooth on phones. Point at a row, or tab to it, to play it. Visitors who ask for reduced motion get the end state without the movement."
      >
        <ul className="grid max-w-2xl gap-6">
          {motion.map(([name, timing, use]) => (
            <li key={name}>
              <button type="button" className="group block w-full text-left">
                <span className="text-small font-semibold">{name}</span>
                <span className="ml-3 text-small text-mute">{use}</span>
                <span className="mt-2 block rounded-full bg-surface p-1">
                  <span
                    className={`block group-hover:translate-x-[calc(100%-1rem)] group-focus-visible:translate-x-[calc(100%-1rem)] motion-safe:transition-transform ${timing}`}
                  >
                    <span className="block size-4 rounded-full bg-accent" />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Gradient and grain"
        intro="Gradients are flat bands of colour that step from one to the next, like the contours of a heat map. A fine film grain sits over them. The grain is three small images of specks, layered at different sizes so the texture never visibly repeats. Nothing is blurred or filtered while the page runs."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <figure>
            <div className="placeholder h-48 rounded-card" />
            <figcaption className="mt-3 text-small text-mute">Without grain</figcaption>
          </figure>
          <figure>
            <div className="placeholder grain relative h-48 overflow-hidden rounded-card" />
            <figcaption className="mt-3 text-small text-mute">With grain</figcaption>
          </figure>
        </div>
      </Section>

      <Section
        title="Components"
        intro="The shared parts every page is built from. The navigation bar at the top of this page is one of them: it is clear at the top, gains a backing once the page scrolls, and becomes a menu button on narrow screens."
      >
        <Sample title="Button">
          <div className="flex flex-wrap gap-4">
            <Button href="/about">About me</Button>
            <Button variant="secondary">Download résumé</Button>
          </div>
        </Sample>

        <Sample title="Tag">
          <ul className="flex flex-wrap gap-2">
            {(Object.keys(site.tags) as TagKey[]).map((tag) => (
              <li key={tag} className="flex">
                <Tag tag={tag} />
              </li>
            ))}
          </ul>
        </Sample>

        <Sample title="Tech icon. A technology without a logo in the icon set shows as a chip.">
          <ul className="flex flex-wrap items-center gap-4">
            {(Object.keys(site.tech) as TechKey[]).map((tech) => (
              <li key={tech} className="flex">
                <TechIcon tech={tech} />
              </li>
            ))}
          </ul>
          <ul className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-small">
            {(Object.keys(site.tech) as TechKey[]).map((tech) => (
              <li key={tech} className="flex">
                <TechIcon tech={tech} withName />
              </li>
            ))}
          </ul>
        </Sample>

        <Sample title="Project card. Select a card to turn it over. Select it again, or press Escape, to turn it back. Only one card is turned at a time.">
          <div id="cards" className="grid gap-6 sm:grid-cols-[repeat(2,20rem)]">
            <FlipGroup>
              {projects.map((project) => (
                <ProjectCard key={project.slug} {...project} />
              ))}
            </FlipGroup>
          </div>
        </Sample>
      </Section>
    </div>
  )
}
