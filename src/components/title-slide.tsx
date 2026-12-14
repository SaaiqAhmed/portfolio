import { site } from '@content/site'
import styles from './title-slide.module.css'

/**
 * The site's gradient art, which scripts/art.mjs draws. `priority` is for the title slide,
 * where it is the first thing a visitor sees; anywhere else it waits until it is needed.
 */
export function Corona({
  className,
  priority = false,
}: {
  className?: string
  priority?: boolean
}) {
  return (
    <picture>
      <source srcSet="/art/corona copy.avif" type="image/avif" />
      <img
        className={className}
        src="/art/corona copy.webp"
        alt=""
        width={1600}
        height={1600}
        loading={priority ? undefined : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
      />
    </picture>
  )
}

export function TitleSlide() {
  return (
    <section className={styles.slide} aria-labelledby="title">
      <div className={`${styles.backdrop} grain`} aria-hidden="true">
        {/* `halo` and `pin` are what the page animates between slides (see deck.tsx). The
            art's own arrival on load is on the picture inside, so the two never compete. */}
        <div className={`${styles.art} halo`}>
          <Corona className={styles.glow} priority />
        </div>
      </div>
      <div className={`${styles.text} pin`}>
        <h1 id="title" className={`${styles.name} display`}>
          {site.name.split(' ').map((word) => (
            <span key={word}>{word} </span>
          ))}
        </h1>
        <ul className={styles.keywords} aria-label="Skills">
          {site.keywords.map((keyword) => (
            <li key={keyword}>{keyword}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
