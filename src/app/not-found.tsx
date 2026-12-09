import type { Metadata } from 'next'
import { Button } from '@/components/button'
import { Page } from '@/components/page'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <Page className="grid min-h-dvh content-center py-[calc(var(--spacing-nav)+2rem)]">
      <p className="display text-h1 text-mute" aria-hidden="true">
        404
      </p>
      <h1 className="display mt-2 text-h2">This page does not exist</h1>
      <p className="mt-4 text-lead text-mute">
        The address may be mistyped, or the page may have moved.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/">Go to the home page</Button>
        <Button variant="secondary" href="/projects">
          Browse projects
        </Button>
      </div>
    </Page>
  )
}
