import Link from 'next/link'
import type { ComponentProps } from 'react'

// Every button fills with the accent under the pointer, whatever it looks like at rest.
const fill = 'hover:border-accent hover:bg-accent hover:text-void'

const variants = {
  primary: 'min-h-11 px-5 bg-ink text-void hover:bg-accent',
  secondary: `min-h-11 border border-mute px-5 ${fill}`,
  // Round, for a single icon. Name it with a visually hidden label beside the icon. It is a
  // filled disc that turns to the accent, as the main button does. One of a pair that switches
  // something (`aria-pressed`) is outlined until it is the one in use.
  icon: 'size-11 bg-ink text-void hover:bg-accent disabled:bg-surface disabled:text-mute/50 aria-[pressed=false]:border aria-[pressed=false]:border-mute aria-[pressed=false]:bg-transparent aria-[pressed=false]:text-ink aria-[pressed=false]:hover:border-accent aria-[pressed=false]:hover:bg-accent aria-[pressed=false]:hover:text-void',
  // Small, for a row of choices.
  chip: `min-h-9 border border-mute px-3.5 ${fill}`,
}

type Props = { variant?: keyof typeof variants } & (
  ComponentProps<typeof Link> | ComponentProps<'button'>
)

/** A link when it is given `href`, otherwise a button. Both look the same. */
export function Button({ variant = 'primary', ...props }: Props) {
  const className = `inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-small font-semibold transition-colors duration-(--duration-quick) aria-disabled:pointer-events-none aria-disabled:opacity-60 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-void aria-pressed:hover:border-accent aria-pressed:hover:bg-accent ${variants[variant]}`
  return 'href' in props ? (
    <Link {...props} className={className} />
  ) : (
    <button type="button" {...props} className={className} />
  )
}
