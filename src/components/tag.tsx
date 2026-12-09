import { site, type TagKey } from '@content/site'

// Written out in full: Tailwind only generates the classes it can find in the source.
const fills = {
  'band-2': 'bg-band-2',
  'band-3': 'bg-band-3',
  'band-4': 'bg-band-4',
  'band-5': 'bg-band-5',
}

/** A project tag, such as "Personal", filled with the colour set for it in the site config. */
function Tag({ tag }: { tag: TagKey }) {
  const { label, colour } = site.tags[tag]
  return (
    <span
      className={`inline-block rounded-chip px-2 py-0.5 text-micro font-semibold text-void ${fills[colour]}`}
    >
      {label}
    </span>
  )
}

/** A project's tags, as a list. */
export function Tags({ tags, className }: { tags: readonly TagKey[]; className?: string }) {
  return (
    <ul aria-label="Tags" className={className}>
      {tags.map((tag) => (
        <li key={tag} className="flex">
          <Tag tag={tag} />
        </li>
      ))}
    </ul>
  )
}
