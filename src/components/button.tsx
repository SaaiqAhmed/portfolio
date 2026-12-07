import Link from 'next/link'
import type { ComponentProps } from 'react'

const variants = {
  primary: 'bg-ink text-void hover:bg-accent',
  secondary: 'border border-mute text-ink hover:border-ink',
}

type Props = { variant?: keyof typeof variants } & (
  ComponentProps<typeof Link> | ComponentProps<'button'>
)

/** A link when it is given `href`, otherwise a button. Both look the same. */
export function Button({ variant = 'primary', ...props }: Props) {
  const className = `inline-flex min-h-11 items-center justify-center rounded-full px-5 text-small font-semibold transition-colors duration-(--duration-quick) ${variants[variant]}`
  return 'href' in props ? (
    <Link {...props} className={className} />
  ) : (
    <button type="button" {...props} className={className} />
  )
}
