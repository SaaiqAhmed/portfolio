import type { Metadata } from 'next'
import { ViewTransition, type ReactNode } from 'react'
import { siGithub } from 'simple-icons'
import { site } from '@content/site'
import { Button } from '@/components/button'
import { ContactForm } from '@/components/contact-form'
import { FlipGroup } from '@/components/flip-card'
import { Icon, linkedinPath } from '@/components/icons'
import { Picture } from '@/components/picture'
import { ProjectCard } from '@/components/project-card'
import { Scroller } from '@/components/scroller'
import { TitleSlide } from '@/components/title-slide'
import { getProjects } from '@/lib/content'

export const metadata: Metadata = { alternates: { canonical: '/' } }

/** One full-screen section of the home page, with the grain behind its content. */
function Slide({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      // The same space above and below keeps the content centred beneath the fixed bar.
      className="relative isolate grid min-h-dvh snap-start snap-always content-center overflow-clip py-[calc(var(--spacing-nav)+1rem)]"
    >
      <div className="grain absolute inset-0 -z-1" aria-hidden="true" />
      <div className="mx-auto w-full max-w-page min-w-0 px-gutter">{children}</div>
    </section>
  )
}

export default async function HomePage() {
  const featured = (await getProjects()).filter((project) => project.featured)
  const social = [
    { name: 'LinkedIn', href: site.social.linkedin, viewBox: '0 0 16 16', path: linkedinPath },
    { name: 'GitHub', href: site.social.github, viewBox: '0 0 24 24', path: siGithub.path },
  ]

  return (
    <ViewTransition enter="page" exit="page" default="none">
      <main className="deck">
        <TitleSlide />

        <Slide id="about">
          <div className="grid items-center gap-x-10 gap-y-6 beside:grid-cols-2 lg:gap-x-20">
            {/* The title slide's art again, sized so that the photo fills its dark centre. The
                glow reaches past the photo, furthest at the top and the left. The margins leave
                it room under the bar, and the photo sits right of centre to balance it. The
                largest size keeps the glow off the text once the page stops growing. */}
            <div className="relative left-[calc(var(--body)*0.11)] mx-auto mt-[calc(var(--body)*0.24)] mb-[calc(var(--body)*0.09)] size-(--body) [--body:min(60vw,30vh)] beside:[--body:min(29vw,46vh,32rem)]">
              <picture>
                <source srcSet="/art/corona.avif" type="image/avif" />
                <img
                  className="absolute top-1/2 left-1/2 -z-2 size-[200%] max-w-none -translate-1/2"
                  src="/art/corona.webp"
                  alt=""
                  width={1600}
                  height={1600}
                  loading="lazy"
                />
              </picture>
              <Picture
                image={site.photo}
                // One size that covers both layouts, so the photo is not fetched too small.
                sizes="min(60vw, 46vh, 32rem)"
                className="size-full"
              />
            </div>
            <div>
              <h2 id="about-title" className="display text-h2">
                About me
              </h2>
              <p className="mt-6 max-w-[34rem] text-lead">{site.about}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/about">More about me</Button>
                <Button variant="secondary" href={site.resume} download prefetch={false}>
                  Download résumé
                  <Icon name="download" className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </Slide>

        <Slide id="projects">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="projects-title" className="display text-h2">
              Projects
            </h2>
            <Button variant="secondary" href="/projects">
              All projects
            </Button>
          </div>
          <div className="mt-8">
            <FlipGroup>
              <Scroller label="Featured projects">
                {featured.map((project) => (
                  <li key={project.slug} className="w-[min(22rem,78vw,44vh)] shrink-0 snap-start">
                    <ProjectCard project={project} />
                  </li>
                ))}
              </Scroller>
            </FlipGroup>
          </div>
        </Slide>

        <Slide id="contact">
          <div className="grid gap-x-10 gap-y-10 beside:grid-cols-2 lg:gap-x-20">
            <div>
              <h2 id="contact-title" className="display text-h2">
                Get in touch
              </h2>
              <p className="mt-6 max-w-[30rem] text-lead">
                Send me a message here, or find me on LinkedIn and GitHub.
              </p>
              <ul className="mt-8 flex gap-3">
                {social.map(({ name, href, viewBox, path }) => (
                  <li key={name}>
                    <Button variant="icon" href={href}>
                      <svg aria-hidden="true" viewBox={viewBox} className="size-5 fill-current">
                        <path d={path} />
                      </svg>
                      <span className="sr-only">{name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
            <ContactForm siteKey={site.turnstileSiteKey} />
          </div>
        </Slide>
      </main>
    </ViewTransition>
  )
}
