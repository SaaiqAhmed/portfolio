'use client'

import { useEffect, useRef } from 'react'

type Gsap = (typeof import('gsap'))['gsap']

/** How long the tail lingers behind the head, in milliseconds. */
const TAIL = 220
/** The head's radius in pixels: at rest, and swollen over something to click. */
const HEAD = 4.5
const SWOLLEN = 15
/** What the head swells over. */
const CLICKABLE = 'a[href], button:not(:disabled), label[for], select, summary, [role="button"]'
/** Where the comet makes way for the browser's own cursor. Keep in step with globals.css. */
const NATIVE = 'input, textarea, iframe, :popover-open'

/** A colour the stylesheet names, as `r, g, b`, so it can be drawn see-through. */
function channels(pen: CanvasRenderingContext2D, colour: string) {
  // The canvas reads any colour the stylesheet can hold, and gives an opaque one back as #rrggbb.
  pen.fillStyle = colour
  return String(pen.fillStyle)
    .match(/\w\w/g)!
    .map((hex) => parseInt(hex, 16))
    .join(', ')
}

/**
 * Draws the comet on the canvas and moves it with the mouse. GSAP eases the head's speed, its
 * swelling and its fading, and its ticker runs the drawing, only while something moves.
 * Returns how to undo it all.
 */
function comet(gsap: Gsap, canvas: HTMLCanvasElement) {
  const root = document.documentElement
  const pen = canvas.getContext('2d')!
  const style = getComputedStyle(root)
  const ink = channels(pen, style.getPropertyValue('--color-ink'))
  const accent = channels(pen, style.getPropertyValue('--color-accent'))

  /** Where the pointer has been lately, oldest first, and when. */
  const trail: { x: number; y: number; at: number }[] = []
  /** The head: where it is, how fast it goes (pixels a second), how swollen, how visible. */
  const head = { x: 0, y: 0, vx: 0, vy: 0, swell: 0, shown: 0 }
  const ease = (name: keyof typeof head, duration: number) =>
    gsap.quickTo(head, name, { duration, ease: 'power3.out' })
  const easing = {
    vx: ease('vx', 0.25),
    vy: ease('vy', 0.25),
    swell: ease('swell', 0.3),
    shown: ease('shown', 0.2),
  }
  // What each was last asked to ease to: asking again for the same would restart the easing.
  const aim = { vx: 0, vy: 0, swell: 0, shown: 0 }
  let native = false
  let awake = false

  const draw = (now: number) => {
    const ratio = devicePixelRatio
    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, width, height)
    // Faded out, over a text field or outside the window: nothing to draw.
    if (!head.shown) return
    pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    pen.globalAlpha = head.shown

    // The faster the head goes, the longer and thinner it draws out along its way.
    const stretch = Math.min(Math.hypot(head.vx, head.vy) / 1500, 1.5)
    const radius = HEAD + (SWOLLEN - HEAD) * head.swell
    const across = radius / Math.sqrt(1 + stretch)

    // The tail: a ribbon through where the pointer has been, narrowing and fading with age.
    // Out along one edge (`side` 1) and back along the other (-1). As the head swells over
    // something to click, the tail fades away.
    const edge = (index: number, side: number) => {
      const { x, y, at } = trail[index]!
      const before = trail[Math.max(0, index - 1)]!
      const after = trail[Math.min(trail.length - 1, index + 1)]!
      const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
      const half = side * across * Math.max(0, 1 - (now - at) / TAIL)
      pen.lineTo(
        x + ((before.y - after.y) / length) * half,
        y + ((after.x - before.x) / length) * half,
      )
    }
    if (trail.length > 1 && head.swell < 1) {
      pen.beginPath()
      for (let index = 0; index < trail.length; index++) edge(index, 1)
      for (let index = trail.length - 1; index >= 0; index--) edge(index, -1)
      const tip = trail[0]!
      const shade = pen.createLinearGradient(tip.x, tip.y, head.x, head.y)
      shade.addColorStop(0, `rgba(${ink}, 0)`)
      shade.addColorStop(1, `rgba(${ink}, ${0.5 * (1 - head.swell)})`)
      pen.fillStyle = shade
      pen.fill()
    }

    pen.translate(head.x, head.y)
    pen.rotate(Math.atan2(head.vy, head.vx))
    pen.beginPath()
    pen.ellipse(0, 0, radius * (1 + stretch), across, 0, 0, Math.PI * 2)
    // White at rest; over something to click, the accent, see-through so the label shows.
    pen.fillStyle = `rgba(${ink}, ${1 - head.swell})`
    pen.fill()
    pen.fillStyle = `rgba(${accent}, ${head.swell * 0.55})`
    pen.fill()
    // A white rim keeps it in sight on a button that has itself turned the accent.
    pen.strokeStyle = `rgba(${ink}, ${head.swell * 0.9})`
    pen.lineWidth = 1.5
    pen.stroke()
  }

  const wake = () => {
    if (!awake) gsap.ticker.add(tick)
    awake = true
  }
  const steer = (key: keyof typeof aim, to: number) => {
    if (aim[key] === to) return
    easing[key]((aim[key] = to))
    wake()
  }

  const tick = () => {
    const now = performance.now()
    while (trail.length && now - trail[0]!.at > TAIL) trail.shift()
    // The speed over the last moment of the trail, which is steadier than from one frame to
    // the next. Still for that long, the head is at rest.
    const since = trail.find(({ at }) => at >= now - 60)
    const newest = trail.at(-1)
    const span = since && newest ? (newest.at - since.at) / 1000 : 0
    steer('vx', span ? (newest!.x - since!.x) / span : 0)
    steer('vy', span ? (newest!.y - since!.y) / span : 0)
    draw(now)
    // Nothing left to move: the ticker stops until the mouse does.
    if (!trail.length && !gsap.isTweening(head)) {
      awake = false
      gsap.ticker.remove(tick)
    }
  }
  const onMove = (event: PointerEvent) => {
    // A finger or a pen has no arrow to stand in for, and a pen hovering needs its own back.
    if (event.pointerType !== 'mouse') {
      delete root.dataset.comet
      return steer('shown', 0)
    }
    const points = event.getCoalescedEvents?.()
    for (const { clientX, clientY, timeStamp } of points?.length ? points : [event])
      trail.push({ x: clientX, y: clientY, at: timeStamp })
    head.x = event.clientX
    head.y = event.clientY
    root.dataset.comet = ''
    steer('shown', native ? 0 : 1)
    wake()
  }
  const onOver = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const target = event.target as Element
    native = Boolean(target.closest(NATIVE))
    steer('shown', native ? 0 : 1)
    steer('swell', target.closest(CLICKABLE) ? 1 : 0)
  }
  // Leaving the window, or going into a frame such as the spam check.
  const onOut = (event: PointerEvent) => {
    if (!event.relatedTarget) steer('shown', 0)
  }

  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerover', onOver, { passive: true })
  addEventListener('pointerout', onOut, { passive: true })
  return () => {
    removeEventListener('pointermove', onMove)
    removeEventListener('pointerover', onOver)
    removeEventListener('pointerout', onOut)
    gsap.ticker.remove(tick)
    for (const set of Object.values(easing)) set.tween.kill()
    delete root.dataset.comet
  }
}

/**
 * The cursor, where there is a mouse: a white dot that draws out into a comet as it moves and
 * leaves a fading tail. Over anything to click it swells, turns the accent and drops its
 * tail. Until it has loaded, and on touch screens, the browser's own cursor stays.
 */
export function Comet() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    // Not with the system's high-contrast colours, where the visitor's own pointer must stay.
    if (!matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)').matches) return
    let undo = () => {}
    let live = true
    import('gsap').then(({ gsap }) => {
      if (live) undo = comet(gsap, canvas.current!)
    })
    return () => {
      live = false
      undo()
    }
  }, [])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-100 size-full"
    />
  )
}
