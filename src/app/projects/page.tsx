import type { Metadata } from 'next'
import { site, tagKeys, techKeys } from '@content/site'
import { Catalogue } from '@/components/catalogue'
import { Page } from '@/components/page'
import { ProjectTile } from '@/components/project-tile'
import { TechName } from '@/components/tech-icon'
import { getProjects } from '@/lib/content'

export const metadata: Metadata = {
  title: 'Projects',
  description: `Projects by ${site.name}, to browse by technology, year and tag.`,
  // A filtered list is the same page at another address. This names the one to index.
  alternates: { canonical: '/projects' },
}

export default async function ProjectsPage() {
  const projects = await getProjects()
  const years = [...new Set(projects.map((project) => project.year))]
  // Filters are listed in the order the site config gives them, and only if a project uses them.
  const used = <K extends string>(keys: K[], of: (project: (typeof projects)[number]) => K[]) =>
    keys.filter((key) => projects.some((project) => of(project).includes(key)))

  return (
    <Page>
      <h1 className="display mb-12 text-h1">Projects</h1>
      <Catalogue
        items={projects.map((project, index) => ({
          slug: project.slug,
          tech: project.tech,
          year: project.year,
          tags: project.tags,
          tile: <ProjectTile project={project} priority={index === 0} />,
        }))}
        facets={[
          {
            group: 'tech',
            label: 'Technology',
            options: used(techKeys, (project) => project.tech).map((key) => ({
              value: key,
              label: <TechName tech={key} />,
            })),
          },
          {
            group: 'year',
            label: 'Year',
            options: years.map((year) => ({ value: String(year), label: String(year) })),
          },
          {
            group: 'tag',
            label: 'Tag',
            options: used(tagKeys, (project) => project.tags).map((key) => ({
              value: key,
              label: site.tags[key].label,
            })),
          },
        ]}
      />
    </Page>
  )
}
