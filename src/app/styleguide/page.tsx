import type { Metadata } from 'next'
import { Styleguide } from './styleguide'

export const metadata: Metadata = {
  title: 'Styleguide',
  description: 'The design system of this site: its colours, type, spacing, motion and components.',
  robots: { index: false, follow: false },
}

export default function StyleguidePage() {
  return (
    <main className="pt-nav">
      <h1 className="display mx-auto max-w-page px-gutter py-16 text-h1">Styleguide</h1>
      <Styleguide />
    </main>
  )
}
