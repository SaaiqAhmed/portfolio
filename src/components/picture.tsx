import type { Image } from '@/lib/content'
import { sources } from '@/lib/images'
import { Placeholder } from './placeholder'

/**
 * A picture from content/images, offered to the browser in modern formats at several widths.
 * A picture with no file yet is drawn as a labelled placeholder that fills the same space.
 * `sizes` says how wide the picture is shown, so the browser can pick the smallest copy.
 * `priority` is for the one picture a page opens on: it loads at once instead of when needed.
 */
export function Picture({
  image,
  sizes,
  className,
  priority = false,
}: {
  image: Image
  sizes: string
  className?: string
  priority?: boolean
}) {
  if (!image.src) return <Placeholder label={image.alt} />
  const { width, height, avif, webp, fallback } = sources(image.src)
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={avif} sizes={sizes} />
      <img
        src={fallback}
        srcSet={webp}
        sizes={sizes}
        alt={image.alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        className={className}
      />
    </picture>
  )
}
