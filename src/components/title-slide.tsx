import { site } from '@content/site'
import styles from './title-corona.module.css'

export function TitleCorona() {
  return (
    <section className={styles.slide} aria-labelledby="title">
      <div className={`${styles.backdrop} grain`} aria-hidden="true">
        <picture>
          <source srcSet="/art/corona.avif" type="image/avif" />
          <img
            className={styles.art}
            src="/art/corona.webp"
            alt=""
            width={1600}
            height={1600}
            fetchPriority="high"
          />
        </picture>
      </div>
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
