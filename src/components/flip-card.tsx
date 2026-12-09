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
  const faces = useRef<HTMLDivElement>(null)
  const turned = useRef(flipped)

  // The turn: a spring, so it runs a little past half a turn and settles, and a card turned
  // back half way turns from where it is. The card lifts towards the visitor as it goes.
  useEffect(() => {
    if (turned.current === flipped) return
    turned.current = flipped
    // Where the stylesheet found no 3D, the faces cross-fade instead.
    if (getComputedStyle(faces.current!).transformStyle !== 'preserve-3d') return
    // Hold the side that was showing until the library arrives, or the stylesheet's stand-in
    // shows the other side for a frame before the turn starts.
    faces.current!.style.transform ||= `rotateY(${flipped ? 0 : 180}deg)`
    let gone = false
    import('animejs').then(({ animate, spring }) => {
      if (gone) return
      animate(faces.current!, {
        rotateY: flipped ? 180 : 0,
        ease: spring({ bounce: 0.3, duration: 650 }),
      })
      animate(faces.current!, {
        scale: [
          { to: 1.06, duration: 220, ease: 'out(2)' },
          { to: 1, duration: 480, ease: 'inOut(2)' },
        ],
      })
    })
    return () => {
      gone = true
    }
  }, [flipped])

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
      <div ref={faces} className={styles.faces}>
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
