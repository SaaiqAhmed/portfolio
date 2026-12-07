// TEMPORARY: shows each candidate direction for the Phase 1 review. Deleted once one is approved.
import type { Metadata } from 'next'
import { TitleCorona } from '@/components/title-corona'
import { TitleIsobar } from '@/components/title-isobar'
import { TitleTransit } from '@/components/title-transit'
import { Styleguide } from '../../styleguide/styleguide'
import '../../directions.css'

const titles = { corona: TitleCorona, isobar: TitleIsobar, transit: TitleTransit }

export const metadata: Metadata = {
  title: 'Directions',
  robots: { index: false, follow: false },
}

export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(titles).map((id) => ({ id }))
}

export default async function DirectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const Title = titles[id as keyof typeof titles]
  return (
    <main data-direction={id}>
      <Title />
      <Styleguide />
    </main>
  )
}
