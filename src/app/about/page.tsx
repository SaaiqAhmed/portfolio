import type { Metadata } from 'next'
import { site } from '@content/site'
import { Page } from '@/components/page'
import { Picture } from '@/components/picture'
import { RouteMap, routeBetween } from '@/components/route-map'
import { Timeline } from '@/components/timeline'
import { getTimeline, timeOf } from '@/lib/content'
import { placeNodes } from '@/lib/timeline'

export const metadata: Metadata = {
  title: 'About me',
  description: `The life of ${site.name} so far, as a timeline.`,
  alternates: { canonical: '/about' },
}

// Nodes sit no closer than this share of the rail, however near in time their events are.
const MIN_GAP = 0.05

const monthName = new Intl.DateTimeFormat('en-AU', { month: 'long' })

export default async function AboutPage() {
  const timeline = await getTimeline()
  const events = timeline.filter((entry) => !('type' in entry))
  const at = placeNodes(events.map(timeOf), MIN_GAP)

  const entries = timeline.map((entry, index) => {
    // The node that is current while this entry shows. A map has no node of its own, so the
    // event before it stays current while it plays.
    const node = events.filter((event) => timeline.indexOf(event) <= index).length - 1

    if ('type' in entry) {
      const route = routeBetween(entry.from, entry.to)
      return {
        id: entry.slug,
        node,
        route,
        body: (
          <article className="grid items-center gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h2 className="display text-h2">{entry.title}</h2>
              <div className="prose mt-3 text-mute">
                <entry.Body />
              </div>
            </div>
            <RouteMap route={route} from={entry.from.name} to={entry.to.name} />
          </article>
        ),
      }
    }

    const { year, month, title, photos, Body } = entry
    return {
      id: entry.slug,
      node,
      body: (
        <article>
          <time
            dateTime={month ? `${year}-${String(month).padStart(2, '0')}` : `${year}`}
            className="grid"
          >
            {month && (
              <span className="text-small text-mute">
                {monthName.format(new Date(year, month - 1))}
              </span>
            )}
            <span className="display text-h1">{year}</span>
          </time>
          <h2 className="display mt-4 text-h3">{title}</h2>
          <div className="prose mt-3">
            <Body />
          </div>
          {photos.length > 0 && (
            // A row that scrolls sideways holds any number of photos at one height.
            <ul
              tabIndex={0}
              aria-label={`Photos: ${title}`}
              className="scroll-row -mr-gutter mt-8 gap-3 pr-gutter"
            >
              {photos.map((photo, place) => (
                <li
                  key={place}
                  className={`h-[clamp(8rem,26vh,18rem)] shrink-0 overflow-hidden rounded-chip ${photo.src ? '' : 'aspect-[4/3]'}`}
                >
                  <Picture
                    image={photo}
                    sizes="24rem"
                    // The page opens on the first event, so its first photo should not wait.
                    priority={index === 0 && place === 0}
                    className="h-full w-auto max-w-none"
                  />
                </li>
              ))}
            </ul>
          )}
        </article>
      ),
    }
  })

  return (
    <Page className="">
      <h1 className="sr-only">About me</h1>
      <Timeline
        nodes={events.map(({ year }, index) => ({ year, at: at[index]! }))}
        entries={entries}
      />
    </Page>
  )
}
