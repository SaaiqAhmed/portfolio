import { site } from '@content/site'
import styles from './title-transit.module.css'

export function TitleTransit() {
  return (
    <section className={styles.slide} aria-labelledby="title">
      <div className={`${styles.backdrop} grain`} aria-hidden="true">
        <svg className={styles.orbits} viewBox="-100 -30 200 60">
          <ellipse rx="46" ry="11" />
          <ellipse rx="92" ry="24" />
          <circle cx="-43.2" cy="-3.8" r="0.9" fill="var(--color-ink)" />
          <circle cx="75.4" cy="13.8" r="0.6" fill="var(--color-mute)" />
        </svg>
        <picture>
          <source srcSet="/art/transit.avif" type="image/avif" />
          <img
            className={styles.art}
            src="/art/transit.webp"
            alt=""
            width={900}
            height={900}
            fetchPriority="high"
          />
        </picture>
      </div>
      <div className={styles.text}>
        <h1 id="title" className={`${styles.name} display`}>
          {site.name}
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
