'use client'

import { createContext, use, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import styles from './flip-card.module.css'

type Flipped = [id: string | null, set: (id: string | null) => void]

export const FlipContext = createContext<Flipped | null>(null)

/** Shares which card is turned over, so that only one card in the group is at a time. */
export function FlipGroup({ children }: { children: ReactNode }) {
  return <FlipContext value={useState<string | null>(null)}>{children}</FlipContext>
}

/**
 * A card with two faces of the same size. The whole card is one button that turns it over,
 * and whatever the back holds can only be reached while the back is showing.
 * The faces arrive already rendered, so they can stay server components.
 */
export function FlipCard({
  label,
  front,
  back,
}: {
  label: string
  front: ReactNode
  back: ReactNode
}) {
  const own = useState<string | null>(null)
  const [flippedId, setFlippedId] = use(FlipContext) ?? own
  const id = useId()
  const flipped = flippedId === id
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!flipped) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // The back is about to become inert, which would drop keyboard focus if it is in there.
      if (toggle.current?.parentElement?.contains(document.activeElement)) toggle.current.focus()
      setFlippedId(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [flipped, setFlippedId])

  return (
    // `group` lets whatever is on a face answer the pointer or the keyboard anywhere on the card.
    <div className={`${styles.card} group`} data-flipped={flipped || undefined}>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-expanded={flipped}
        aria-controls={id}
        onClick={() => setFlippedId(flipped ? null : id)}
      >
        <span className="sr-only">{label}</span>
      </button>
      <div className={styles.faces}>
        <div className={`${styles.face} ${styles.front}`} inert={flipped}>
          {front}
        </div>
        <div id={id} className={`${styles.face} ${styles.back}`} inert={!flipped}>
          {back}
        </div>
      </div>
    </div>
  )
}
