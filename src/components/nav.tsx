'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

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

  // Contact is a section of the home page, not a page. It is current while that section
  // covers the middle of the screen.
  const [atContact, setAtContact] = useState(false)
  useEffect(() => {
    const section = pathname === '/' ? document.getElementById('contact') : null
    if (!section) return
    const observer = new IntersectionObserver(([entry]) => setAtContact(entry!.isIntersecting), {
      rootMargin: '-50% 0px',
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [pathname])

  const current = (href: string) => {
    if (href.includes('#')) return pathname === '/' && atContact ? 'location' : undefined
    return pathname.startsWith(href) ? 'page' : undefined
  }

  const items = (linkClass: string) =>
    links.map(({ href, label }) => (
      <li key={href}>
        <Link
          href={href}
          aria-current={current(href)}
          // The menu lives in the layout, so it would stay open across a page change.
          onClick={() => menu.current?.hidePopover()}
          className={`${linkClass} decoration-accent decoration-2 underline-offset-8 transition-colors duration-(--duration-quick) hover:text-ink aria-[current]:text-ink aria-[current]:underline`}
        >
          {label}
        </Link>
      </li>
    ))

  return (
    <header data-scrolled={scrolled || undefined} className="bar fixed inset-x-0 top-0 z-10 h-nav">
      {/* The same column as the page below, so the name sits on the content's left edge. */}
      <div className="mx-auto flex h-full max-w-page items-center justify-between px-gutter">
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
      </div>
    </header>
  )
}
