import { preload } from 'react-dom'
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
  // The page's head names the opening picture too. Chrome does not look ahead for files in a
  // page that carries its security policy in a meta tag, as these do, so without this the
  // picture waits for whatever holds up the page above it. On a slow phone connection that
  // cost the project list more than a second.
  if (priority)
    preload(fallback, {
      as: 'image',
      type: 'image/avif',
      imageSrcSet: avif,
      imageSizes: sizes,
      fetchPriority: 'high',
    })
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
        // The opening picture is drawn together with the page around it; any other picture may
        // follow a moment later, so that it never holds the page up.
        decoding={priority ? undefined : 'async'}
        className={className}
      />
    </picture>
  )
}
