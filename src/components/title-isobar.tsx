import { site } from '@content/site'
import styles from './title-isobar.module.css'

// The same test as the stylesheet uses to switch between the wide and the upright drawing.
const upright = '(max-aspect-ratio: 3/2)'

export function TitleIsobar() {
  return (
    <section className={styles.slide} aria-labelledby="title">
      <div className={styles.field} aria-hidden="true">
        <picture>
          <source
            media={upright}
            srcSet="/art/isobar-tall.avif"
            type="image/avif"
            width={900}
            height={1600}
          />
          <source
            media={upright}
            srcSet="/art/isobar-tall.webp"
            type="image/webp"
            width={900}
            height={1600}
          />
          <source srcSet="/art/isobar-wide.avif" type="image/avif" />
          <img
            className={styles.art}
            src="/art/isobar-wide.webp"
            alt=""
            width={1600}
            height={1000}
            fetchPriority="high"
          />
        </picture>
      </div>
      <div className={`${styles.grain} grain`} aria-hidden="true" />
      <div className={styles.text}>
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
