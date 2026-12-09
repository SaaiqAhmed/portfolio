'use client'

import { useRef, useState, type FormEvent } from 'react'
import { checkContact, MESSAGE_MAX, type ContactErrors } from '@/lib/contact'
import { Button } from './button'

declare global {
  interface Window {
    /** The parts of Cloudflare Turnstile's script that the form calls. */
    turnstile?: {
      render(container: HTMLElement, options: Record<string, unknown>): string
      reset(widget: string): void
    }
  }
}

let script: Promise<void> | undefined

/** Fetches the script of the spam check, once. A fetch that failed is tried again next time. */
function loadTurnstile() {
  script ??= new Promise<void>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    element.onload = () => resolve()
    element.onerror = () => {
      script = undefined
      element.remove()
      reject(new Error('The spam check did not load'))
    }
    document.head.append(element)
  })
  return script
}

// What the visitor is told, by the reason the Worker (or the browser) gives for a failure.
const failures: Record<string, string> = {
  invalid: 'Check the marked fields, then send again.',
  challenge:
    'The spam check did not pass. Turn off any content blocker for this page, then send again.',
  rate_limited: 'Too many messages from this connection. Wait a minute, then send again.',
  not_configured: 'This form is not set up yet. Message me on LinkedIn instead.',
  unsent: 'The message could not be sent. Try again in a moment, or message me on LinkedIn.',
}

type Status = { kind: 'idle' | 'sending' | 'sent' | 'failed'; text: string }

/** The contact form: checks the fields, proves the sender is a person, and posts to the Worker. */
export function ContactForm({ siteKey }: { siteKey: string }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' })
  const [errors, setErrors] = useState<ContactErrors>({})
  // A ref, because a second click can arrive before the first one has re-rendered the form.
  const sending = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string>(undefined)
  const answer = useRef<{ resolve(token: string): void; reject(reason: Error): void }>(undefined)

  /** Runs the spam check, and resolves with the token that proves it passed. */
  async function challenge() {
    await loadTurnstile()
    return new Promise<string>((resolve, reject) => {
      answer.current = { resolve, reject }
      // A token works once, so every send runs the check again.
      if (widget.current) return window.turnstile!.reset(widget.current)
      widget.current = window.turnstile!.render(box.current!, {
        sitekey: siteKey,
        theme: 'dark',
        size: 'flexible',
        // Most visitors pass unseen. The box only shows when Cloudflare asks for a click.
        appearance: 'interaction-only',
        retry: 'never',
        'refresh-expired': 'never',
        'response-field': false,
        callback: (token: string) => answer.current?.resolve(token),
        'error-callback': () => {
          answer.current?.reject(new Error('The spam check failed'))
          return true
        },
        'timeout-callback': () => answer.current?.reject(new Error('The spam check timed out')),
      })
    })
  }

  /** Posts the message. Resolves with the reason for a failure, or with nothing on success. */
  async function send(fields: object): Promise<{ error?: string; fields?: ContactErrors }> {
    let token
    try {
      token = await challenge()
    } catch {
      return { error: 'challenge' }
    }
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, token }),
      })
      // An answer with no reason of its own still counts as a failure.
      return response.ok ? {} : { error: 'unsent', ...(await response.json()) }
    } catch {
      return { error: 'unsent' }
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current) return
    const form = event.currentTarget
    const { subject, ...typed } = Object.fromEntries(new FormData(form))
    const checked = checkContact(typed)
    if ('errors' in checked) {
      setErrors(checked.errors)
      setStatus({ kind: 'failed', text: failures.invalid! })
      const first = form.elements.namedItem(Object.keys(checked.errors)[0]!)
      return (first as HTMLElement | null)?.focus()
    }

    sending.current = true
    setErrors({})
    setStatus({ kind: 'sending', text: 'Sending…' })
    const result = await send({ ...checked.data, subject })
    sending.current = false
    if (result.error) {
      // The fields keep what was typed, so nothing has to be written twice.
      setErrors(result.fields ?? {})
      return setStatus({ kind: 'failed', text: failures[result.error] ?? failures.unsent! })
    }
    form.reset()
    setStatus({ kind: 'sent', text: 'Message sent. Thank you, I will reply by email.' })
  }

  const field = (name: keyof ContactErrors) => ({
    id: name,
    name,
    required: true,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className:
      'w-full rounded-chip border border-mute bg-surface px-4 py-3 transition-colors duration-(--duration-quick) hover:border-accent aria-invalid:border-band-2',
  })
  const error = (name: keyof ContactErrors) =>
    errors[name] && (
      <p id={`${name}-error`} className="text-small text-band-2">
        {errors[name]}
      </p>
    )

  return (
    <form
      noValidate
      onSubmit={submit}
      // The spam check comes from Cloudflare. It is only fetched once someone starts to write.
      onFocus={() => void loadTurnstile().catch(() => {})}
      className="grid gap-5"
    >
      <div className="grid gap-2">
        <label htmlFor="email" className="text-small font-semibold">
          Your email
        </label>
        <input {...field('email')} type="email" autoComplete="email" />
        {error('email')}
      </div>
      <div className="grid gap-2">
        <label htmlFor="message" className="text-small font-semibold">
          Message
        </label>
        <textarea {...field('message')} rows={5} maxLength={MESSAGE_MAX} />
        {error('message')}
      </div>
      {/* A trap for bots, which fill in every field. People never see it or reach it. */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="subject">Leave this empty</label>
        <input id="subject" name="subject" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <div ref={box} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button type="submit" aria-disabled={status.kind === 'sending'}>
            Send message
          </Button>
          <p
            role="status"
            className={`text-small ${status.kind === 'failed' ? 'text-band-2' : 'text-band-4'}`}
          >
            {status.text}
          </p>
        </div>
      </div>
    </form>
  )
}
