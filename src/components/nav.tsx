'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef, useSyncExternalStore } from 'react'

const links = [
  { href: '/about', label: 'About Me' },
  { href: '/projects', label: 'Projects' },
  { href: '/#contact', label: 'Contact' },
]

function onScroll(notify: () => void) {
  window.addEventListener('scroll', notify, { passive: true })
  return () => window.removeEventListener('scroll', notify)
}

export function Nav({ name }: { name: string }) {
  const pathname = usePathname()
  // Re-renders only when the page crosses the threshold, not on every scroll event.
  const scrolled = useSyncExternalStore(
    onScroll,
    () => window.scrollY > 8,
    () => false,
  )
  const menu = useRef<HTMLDivElement>(null)

  const items = (linkClass: string) =>
    links.map(({ href, label }) => (
      <li key={href}>
        <Link
          href={href}
          aria-current={pathname.startsWith(href) ? 'page' : undefined}
          // The menu lives in the layout, so it would stay open across a page change.
          onClick={() => menu.current?.hidePopover()}
          className={`${linkClass} decoration-accent decoration-2 underline-offset-8 transition-colors duration-(--duration-quick) hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline`}
        >
          {label}
        </Link>
      </li>
    ))

  return (
    <header
      data-scrolled={scrolled || undefined}
      className="bar fixed inset-x-0 top-0 z-10 flex h-nav items-center justify-between px-gutter"
    >
      <Link href="/" className="display text-[1.0625rem]">
        {name}
      </Link>
      <nav aria-label="Main">
        <ul className="hidden gap-9 text-small sm:flex">{items('text-mute')}</ul>
        {/* The popover API supplies Escape, click-away, focus return and the expanded state. */}
        <button
          type="button"
          popoverTarget="menu"
          className="-mr-3 px-3 py-2 text-small font-medium sm:hidden"
        >
          Menu
        </button>
        <div
          id="menu"
          ref={menu}
          popover="auto"
          className="menu fixed inset-x-0 top-nav bottom-auto m-0 w-full max-w-none border-t border-line bg-surface px-gutter py-8 text-ink"
        >
          <ul className="display grid gap-5 text-h2">{items('')}</ul>
        </div>
      </nav>
    </header>
  )
}
