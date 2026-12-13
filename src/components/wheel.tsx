'use client'

import { Children, use, useEffect, useRef, type ReactNode } from 'react'
import { offsetOf, showing } from '@/lib/wheel'
import { Button } from './button'
import { FlipContext } from './flip-card'
import { Icon } from './icons'
import styles from './wheel.module.css'

// The scrolling runs through this many copies of the row of resting places. The wheel always
// comes to rest in the middle copy, so there is room to throw it a long way in either
// direction.
const SETS = 5
/** How far, in pixels, the mouse moves before a press becomes a drag and not a click. */
const DRAG_START = 6
/** How long, in seconds, an arrow takes to turn the wheel onto the next card. */
const TURN = 0.65

/**
 * A row of cards with no ends: after the last comes the first. The browser's own sideways
 * scrolling moves it, so swipes, trackpads and momentum work as they do anywhere else, and a
 * vertical scroll over it still moves the page. What scrolls is a row of empty resting places.
 * The cards stay put inside it, and a script places each one by how far the row has scrolled,
 * counted round the number of cards (the stylesheet turns that into a place on a wheel). When
 * scrolling stops, the row jumps back by whole turns, which changes nothing on screen.
 * A mouse can also drag it, and pointer devices get arrow buttons. Every move a script makes,
 * and every move a mouse or trackpad leaves between two cards, ends in a glide onto a card
 * (GSAP), not in the browser's snap, which can be a jump. A finger keeps the browser's own
 * momentum and snapping, which already glide.
 * Without scripts it is a plain row that scrolls.
 */
export function Wheel({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const turn = useRef<(cards: number) => void>(() => {})
  const count = Children.count(children)
  const setFlipped = use(FlipContext)?.[1]

  useEffect(() => {
    if (count < 2) return
    const wheel = root.current!
    const track = wheel.querySelector<HTMLElement>(`.${styles.track}`)!
    const stage = wheel.querySelector<HTMLElement>(`.${styles.stage}`)!
    const cards = [...stage.children] as HTMLElement[]
    const finger = matchMedia('(pointer: coarse)')
    // Safari before 26.2 does not say when scrolling has ended, so there a pause stands for it.
    const hearsEnd: boolean = 'onscrollend' in window
    const middle = count * Math.floor(SETS / 2)
    let step = 1
    let resting = middle
    let frame = 0
    let idle = 0
    let drag: { id: number; from: number; x: number; t: number; v: number; moved: boolean } | null =
      null
    // The glide in progress: the resting place it is headed for, from where and how it goes.
    let glide: {
      to: number
      tween: GSAPTween
      from: number
      left: number
      curve: (p: number) => number
    } | null = null
    // Where the wheel stood when a card was last pressed. A turned card turns back once the
    // wheel has moved half a card from there, counted round the wheel.
    let pressed: number | null = null
    let gsap: (typeof import('gsap'))['gsap'] | undefined
    import('gsap').then((module) => (gsap = module.gsap))

    /** Which resting place is at the centre. Between two of them it is a fraction. */
    const position = () => (track.scrollLeft + track.clientWidth / 2) / step - 0.5
    const leftFor = (place: number) => (place + 0.5) * step - track.clientWidth / 2
    /** Whether the wheel is more than a pixel from a resting place. */
    const off = (place: number) => Math.abs(leftFor(place) - track.scrollLeft) >= 1

    const draw = () => {
      frame = 0
      // The scroll position is rounded to a pixel, so a resting place can read a hair off.
      // Within that hair the card is square on, which keeps its text sharp.
      const read = position()
      const at = Math.abs(read - Math.round(read)) < 0.004 ? Math.round(read) : read
      if (pressed !== null && Math.abs(offsetOf(0, read - pressed, count)) > 0.5) {
        pressed = null
        setFlipped?.(null)
      }
      cards.forEach((card, index) => {
        const offset = offsetOf(index, at, count)
        const shown = showing(offset, count)
        card.style.setProperty('--o', offset.toFixed(3))
        card.style.opacity = shown.toFixed(2)
        // A card that cannot be seen must not take a click meant for what is behind it.
        card.toggleAttribute('data-off', shown === 0)
      })
    }

    const settle = (): void => {
      if (drag?.moved || glide) return
      wheel.removeAttribute('data-dragging')
      const read = position()
      const now = Math.round(read)
      // A mouse or a trackpad can leave the wheel between two cards. It glides onto the nearer.
      if (off(now) && !finger.matches) return go(now, 0.45)
      resting = middle + ((((now - middle) % count) + count) % count)
      if (resting !== now) track.scrollTo({ left: leftFor(resting), behavior: 'instant' })
    }

    const stop = () => {
      glide?.tween.kill()
      glide = null
      wheel.removeAttribute('data-gliding')
    }

    /** Glides to a resting place, slowing as it arrives. */
    const go = (
      place: number,
      duration = 0.6,
      ease: string | ((p: number) => number) = 'power3.out',
    ): void => {
      stop()
      if (!off(place)) return settle()
      const left = leftFor(place)
      // GSAP arrives a moment after the page. Until then the browser glides.
      if (!gsap) return track.scrollTo({ left, behavior: 'smooth' })
      wheel.toggleAttribute('data-gliding', true)
      const curve = typeof ease === 'string' ? gsap.parseEase(ease) : ease
      const from = track.scrollLeft
      const tween = gsap.to(track, {
        scrollLeft: left,
        duration,
        ease: curve,
        onComplete: () => {
          stop()
          settle()
        },
      })
      glide = { to: place, tween, from, left, curve }
    }

    /** How fast the glide in progress moves the row, in pixels a second. */
    const speed = () => {
      if (!glide) return 0
      const { tween, from, left, curve } = glide
      const p = tween.progress()
      const [a, b] = [Math.max(0, p - 0.01), Math.min(1, p + 0.01)]
      return ((left - from) * (curve(b) - curve(a))) / (b - a) / tween.duration()
    }

    // An arrow turns the wheel by a card. Pressed again while the wheel is still turning, it
    // carries on at the speed it has instead of starting again from rest, so pressing again
    // and again turns it smoothly.
    turn.current = (by) => {
      const moving = speed()
      let place = (glide?.to ?? Math.round(position())) + by
      stop()
      // A long run of presses could reach the end of the row. Far from the middle, the row
      // first jumps back by whole turns, which changes nothing on screen.
      const turns = Math.trunc((place - middle) / count)
      if (turns) {
        track.scrollLeft -= turns * count * step
        place -= turns * count
      }
      const distance = leftFor(place) - track.scrollLeft
      // A curve that leaves at the speed the wheel has (`carry` is that speed as a share of
      // the average) and slows onto the card. Over three times the average it would overshoot.
      const carry = distance ? Math.min(3, Math.max(-3, (moving * TURN) / distance)) : 0
      const keep = (p: number) => p * p * (3 - 2 * p) + carry * p * (1 - p) * (1 - p)
      go(place, TURN, carry ? keep : 'power3.inOut')
    }

    /** Brings a card to the centre, the shorter way round. */
    const centre = (target: EventTarget | null) => {
      const index = cards.findIndex((card) => card.contains(target as Node))
      const at = Math.round(position())
      const away = index < 0 ? 0 : Math.round(offsetOf(index, at, count))
      if (!away) return
      // The keyboard moving into the back of a turned card must not turn it back.
      if (pressed !== null && cards[index]!.querySelector('[data-flipped]')) pressed += away
      go(at + away)
    }
    const onFocus = (event: FocusEvent) => {
      // A mouse press focuses a card too, and that may be the start of a drag.
      if (!(event.target as Element).matches(':focus-visible')) return
      // A frame later, because WebKit's own scroll comes after this event and would cancel it.
      requestAnimationFrame(() => centre(event.target))
    }
    // A card turns over where it stands; the wheel does not move.
    const onClick = () => (pressed = position())
    // Taking hold of the wheel, or scrolling it sideways, stops a glide where it is.
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) stop()
    }

    const onScroll = () => {
      frame ||= requestAnimationFrame(draw)
      // Firefox and WebKit can leave out `scrollend` after a wheel, so a pause stands in for it
      // too, except under a finger, which may only be resting.
      if (hearsEnd && finger.matches) return
      clearTimeout(idle)
      idle = window.setTimeout(settle, 140)
    }

    const onDown = (event: PointerEvent) => {
      stop()
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      const { pointerId: id, clientX: x, timeStamp: t } = event
      drag = { id, from: x, x, t, v: 0, moved: false }
    }
    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      // The button was let go somewhere this row never heard about.
      if (!(event.buttons & 1)) {
        drag = null
        return
      }
      if (!drag.moved) {
        if (Math.abs(event.clientX - drag.from) < DRAG_START) return
        drag.moved = true
        drag.x = event.clientX
        // From here the row follows the mouse wherever it goes, and settling has to wait.
        track.setPointerCapture(drag.id)
        wheel.toggleAttribute('data-dragging', true)
      }
      const moved = event.clientX - drag.x
      const elapsed = Math.max(1, event.timeStamp - drag.t)
      drag.v = 0.7 * (moved / elapsed) + 0.3 * drag.v
      drag.x = event.clientX
      drag.t = event.timeStamp
      track.scrollLeft -= moved
    }
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return
      const { moved, v, t } = drag
      drag = null
      if (!moved) return
      // The click that ends a drag is not a click on a card.
      const swallow = (click: Event) => {
        click.stopPropagation()
        click.preventDefault()
      }
      wheel.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => wheel.removeEventListener('click', swallow, { capture: true }))
      // Thrown, it carries on the way it was going and slows onto the nearest card. A glide
      // that eases out like this starts at three times its average speed, so over 0.6 s it
      // leaves at the speed the mouse let go.
      const thrown = event.timeStamp - t <= 80 && Math.abs(v) > 0.1
      const left = track.scrollLeft - (thrown ? v * 200 : 0)
      go(Math.round((left + track.clientWidth / 2) / step - 0.5), thrown ? 0.6 : 0.45)
    }
    // Without this a press on a card's picture starts dragging the picture itself.
    const onDragStart = (event: DragEvent) => event.preventDefault()

    const measure = () => {
      // Not `offsetWidth`: a resting place is rarely a whole number of pixels wide, and the
      // rounding would add up along the row.
      step = wheel.querySelector(`.${styles.slots} > *`)!.getBoundingClientRect().width || 1
      track.scrollTo({ left: leftFor(resting), behavior: 'instant' })
      draw()
    }
    wheel.toggleAttribute('data-wheel', true)
    measure()
    const resized = new ResizeObserver(measure)
    resized.observe(track)

    track.addEventListener('scroll', onScroll, { passive: true })
    track.addEventListener('scrollend', settle)
    track.addEventListener('pointerdown', onDown)
    track.addEventListener('pointermove', onMove)
    track.addEventListener('pointerup', onUp)
    track.addEventListener('pointercancel', onUp)
    track.addEventListener('dragstart', onDragStart)
    stage.addEventListener('focusin', onFocus)
    stage.addEventListener('click', onClick)
    track.addEventListener('wheel', onWheel, { passive: true })
    track.addEventListener('touchstart', stop, { passive: true })
    return () => {
      stop()
      cancelAnimationFrame(frame)
      clearTimeout(idle)
      track.removeEventListener('wheel', onWheel)
      track.removeEventListener('touchstart', stop)
      resized.disconnect()
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('scrollend', settle)
      track.removeEventListener('pointerdown', onDown)
      track.removeEventListener('pointermove', onMove)
      track.removeEventListener('pointerup', onUp)
      track.removeEventListener('pointercancel', onUp)
      track.removeEventListener('dragstart', onDragStart)
      stage.removeEventListener('focusin', onFocus)
      stage.removeEventListener('click', onClick)
    }
  }, [count, setFlipped])

  return (
    // A single card has nowhere to turn to, so it is never made into a wheel.
    <div ref={root} className={styles.wheel} data-turns={count > 1 || undefined}>
      {/* The row runs to both edges of the screen, however wide the page around it is.
          `--bleed` is the distance from the page's edge to the screen's. The space above and
          below gives a card room to turn over and to glow without being clipped; there is more
          above, where a card turned over comes forward and grows. Whatever sits just above the
          wheel must be drawn over that space, or it cannot be clicked there. */}
      <div
        className={`${styles.track} scroll-row -mx-(--bleed) -mt-16 -mb-10 scroll-px-(--bleed) px-(--bleed) pt-16 pb-10 [--bleed:calc(max(0px,(100vw_-_var(--container-page))_/_2)_+_var(--spacing-gutter))]`}
      >
        <ul aria-label={label} className={styles.stage}>
          {children}
        </ul>
        <div className={styles.slots} aria-hidden="true">
          {Array.from({ length: count * SETS }, (_, place) => (
            <span key={place} />
          ))}
        </div>
      </div>
      {count > 1 && (
        <div className={styles.arrows}>
          <Button variant="icon" onClick={() => turn.current(-1)}>
            <Icon name="arrow-left" />
            <span className="sr-only">Previous project</span>
          </Button>
          <Button variant="icon" onClick={() => turn.current(1)}>
            <Icon name="arrow-right" />
            <span className="sr-only">Next project</span>
          </Button>
        </div>
      )}
    </div>
  )
}
