import Link from 'next/link'
import type { Project } from '@/lib/content'
import { Picture } from './picture'
import { Tag } from './tag'
import { TechIcon } from './tech-icon'
import styles from './catalogue.module.css'

/**
 * A project in the catalogue, laid out as a card or as a row by the list that holds it.
 * `priority` is for the tile the page opens on, whose picture should not wait to load.
 */
export function ProjectTile({ project, priority }: { project: Project; priority?: boolean }) {
  const { slug, title, year, tags, tech, cover } = project
  return (
    <article className={styles.tile}>
      <div className={styles.cover}>
        <Picture
          image={cover}
          sizes="(min-width: 96rem) 22rem, (min-width: 42rem) 33vw, 100vw"
          className="size-full object-cover"
          priority={priority}
        />
      </div>
      <h2 className={`${styles.title} display text-h3`}>
        <Link href={`/projects/${slug}`} className={styles.link}>
          {title}
        </Link>
      </h2>
      <p className={styles.year}>{year}</p>
      <ul aria-label="Tags" className={styles.tags}>
        {tags.map((tag) => (
          <li key={tag} className="flex">
            <Tag tag={tag} />
          </li>
        ))}
      </ul>
      <ul aria-label="Built with" className={styles.tech}>
        {tech.map((key) => (
          <li key={key} className="flex">
            <TechIcon tech={key} />
          </li>
        ))}
      </ul>
    </article>
  )
}
