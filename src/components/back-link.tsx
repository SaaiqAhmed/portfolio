'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { Icon } from './icons'

let followed: string | undefined

/** The project list calls this with the address of the project link a visitor has just followed. */
export function leavingList(pathname: string) {
  followed = pathname
}

/**
 * The way back to the project list. A visitor who came from the list steps back in history,
 * which returns the list as they left it: its filters, its layout and how far it had scrolled.
 * Anyone else, such as someone who opened a shared link, goes to the full list.
 */
export function BackLink() {
  useEffect(() => {
    // Noted on the history entry itself, so it survives a reload and a trip further forward.
    if (followed === window.location.pathname)
      window.history.replaceState({ ...window.history.state, fromList: true }, '')
    followed = undefined
  }, [])

  return (
    <Link
      href="/projects"
      onClick={(event) => {
        if (!window.history.state?.fromList) return
        event.preventDefault()
        window.history.back()
      }}
      className="-ml-3 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-small font-semibold text-mute transition-colors duration-(--duration-quick) hover:text-accent"
    >
      <Icon name="arrow-left" className="size-4" />
      <span>
        <span className="sr-only">Back to </span>Projects
      </span>
    </Link>
  )
}
