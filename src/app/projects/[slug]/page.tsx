import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { Button } from '@/components/button'
import { Gallery } from '@/components/gallery'
import { Icon } from '@/components/icons'
import { Page } from '@/components/page'
import { Picture } from '@/components/picture'
import { Tag } from '@/components/tag'
import { TechIcon } from '@/components/tech-icon'
import { getProjects } from '@/lib/content'

type Props = { params: Promise<{ slug: string }> }

// Every project page is built ahead of time; any other address under /projects is a 404.
export const dynamicParams = false

export async function generateStaticParams() {
  return (await getProjects()).map(({ slug }) => ({ slug }))
}

async function getProject({ params }: Props) {
  const { slug } = await params
  return (await getProjects()).find((project) => project.slug === slug) ?? notFound()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, title, summary } = await getProject(props)
  return { title, description: summary, alternates: { canonical: `/projects/${slug}` } }
}

export default async function ProjectPage(props: Props) {
  const { title, year, tags, tech, cover, gallery, github, team, Body } = await getProject(props)
  const chip =
    'inline-flex min-h-9 items-center rounded-full border border-line px-3.5 text-small font-semibold'

  return (
    <Page className="pt-[calc(var(--spacing-nav)+1.5rem)] pb-24">
      <BackLink />
      <article>
        <div className="mt-4 grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Gallery
            label={`Pictures of ${title}`}
            slides={[cover, ...gallery].map((image, index) => ({
              alt: image.alt,
              picture: (
                <Picture
                  image={image}
                  sizes="(min-width: 96rem) 52rem, (min-width: 64rem) 55vw, 100vw"
                  className="size-full object-contain"
                  priority={index === 0}
                />
              ),
              thumbnail: <Picture image={image} sizes="6rem" className="size-full object-cover" />,
            }))}
          />

          <div className="grid content-start gap-8">
            <div>
              <h1 className="display text-h2">{title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="text-small text-mute tabular-nums">{year}</p>
                <ul aria-label="Tags" className="flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <li key={tag} className="flex">
                      <Tag tag={tag} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <section aria-labelledby="stack">
              <h2 id="stack" className="text-small text-mute">
                Built with
              </h2>
              <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3 text-small font-medium">
                {tech.map((key) => (
                  <li key={key} className="flex">
                    <TechIcon tech={key} withName />
                  </li>
                ))}
              </ul>
            </section>

            {github && (
              <div>
                <Button variant="secondary" href={github}>
                  View on GitHub
                  <Icon name="arrow-up-right" className="size-4" />
                </Button>
              </div>
            )}

            {team.length > 0 && (
              <section aria-labelledby="team">
                <h2 id="team" className="text-small text-mute">
                  Team
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {team.map(({ name, linkedin }) => (
                    <li key={name}>
                      {linkedin ? (
                        <Button variant="chip" href={linkedin}>
                          {name}
                          <span className="sr-only"> on LinkedIn</span>
                          <Icon name="arrow-up-right" className="size-3.5" />
                        </Button>
                      ) : (
                        <span className={chip}>{name}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="prose mt-16 lg:mt-24">
          <Body />
        </div>
      </article>
    </Page>
  )
}
