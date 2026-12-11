import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { site } from '@content/site'
import { Comet } from '@/components/comet'
import { Nav } from '@/components/nav'
import { Stars } from '@/components/stars'
import './globals.css'

const archivo = localFont({
  src: '../fonts/Archivo-Variable.woff2',
  weight: '100 900',
  variable: '--font-archivo',
  // The file also carries a width axis. This exposes it, so `font-stretch` picks the wide
  // display cut and the normal text cut from the same download.
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s – ${site.name}` },
  description: `${site.name}. ${site.keywords.join(', ')}.`,
  // Each page's own title and description fill in the rest of what a shared link shows.
  openGraph: { type: 'website', siteName: site.name, locale: 'en_AU' },
}

export const viewport: Viewport = {
  themeColor: '#08080a',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <Stars />
        <Nav name={site.name} />
        {children}
        <Comet />
      </body>
    </html>
  )
}
