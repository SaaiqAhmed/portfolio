import { ViewTransition, type ReactNode } from 'react'

/**
 * The frame of every page but the home page: the grain behind the content, the page margins,
 * and a cross-fade to and from other pages. `className` replaces the space above and below.
 */
export function Page({
  children,
  className = 'pt-[calc(var(--spacing-nav)+3rem)] pb-24',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <main className="relative isolate min-h-dvh">
        <div className="grain absolute inset-0 -z-1" aria-hidden="true" />
        <div className={`mx-auto max-w-page px-gutter ${className}`}>{children}</div>
      </main>
    </ViewTransition>
  )
}
