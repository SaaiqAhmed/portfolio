// The only code on the site that runs when someone visits: it receives the contact form and
// passes the message on by email. Every page is a file that Cloudflare serves by itself. This
// Worker is started for addresses under /api, and for addresses that have no file.
//
// It keeps nothing about the visitor. It writes no logs, and wrangler.jsonc turns Cloudflare's
// own Worker logs off.
import { checkContact } from '../src/lib/contact'

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> }
  // Optional, so the form still works on an account where this binding cannot be used (see
  // the README).
  LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  // Secrets, set with `wrangler secret put`. The README lists them.
  RESEND_API_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  CONTACT_TO?: string
  CONTACT_FROM?: string
  // Set only by the tests, which send mail to a stand-in for Resend.
  RESEND_URL?: string
}

// Several times the longest message the form allows, with its address and spam-check token.
const MAX_LENGTH = 32_000

// The form reads `error` to choose what to tell the visitor. Nothing here may be cached, and
// a browser shown the answer directly must treat it as data and nothing more. Cloudflare adds
// the headers in public/_headers to files only, so an answer written here brings its own.
const reply = (status: number, error?: string, fields?: object) =>
  Response.json(error ? { error, fields } : { ok: true }, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
    },
  })

async function contact(request: Request, url: URL, env: Env) {
  if (request.method !== 'POST') return reply(405, 'method')
  // A browser states which site a request was sent from, and a page cannot change that. This
  // turns away forms posted from other sites.
  if (request.headers.get('Origin') !== url.origin) return reply(403, 'forbidden')

  const { RESEND_API_KEY, TURNSTILE_SECRET_KEY, CONTACT_TO, CONTACT_FROM } = env
  if (!RESEND_API_KEY || !TURNSTILE_SECRET_KEY || !CONTACT_TO || !CONTACT_FROM)
    return reply(503, 'not_configured')

  // Cloudflare sets this header itself, so a visitor cannot pretend to be another address.
  const ip = request.headers.get('CF-Connecting-IP') ?? ''
  if (env.LIMITER && !(await env.LIMITER.limit({ key: ip })).success)
    return reply(429, 'rate_limited')

  // A body that says it is too large is turned away unread. One that does not say how large it
  // is gets measured once it has been read.
  if (Number(request.headers.get('Content-Length')) > MAX_LENGTH) return reply(413, 'invalid')
  const text = await request.text()
  if (text.length > MAX_LENGTH) return reply(413, 'invalid')
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, 'invalid')
  }
  const { subject, token, ...typed } = { ...(body as Record<string, unknown>) }

  // No person can see the `subject` field, so whatever filled it in is a bot. It is told the
  // message went through, and nothing is sent.
  if (subject) return reply(200)

  const checked = checkContact(typed)
  if ('errors' in checked) return reply(400, 'invalid', checked.errors)
  const { email, message } = checked.data

  if (typeof token !== 'string' || !token || token.length > 2048) return reply(403, 'challenge')
  const human = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: ip || undefined,
    }),
  })
    .then((response) => response.json() as Promise<{ success?: boolean }>)
    .then(
      ({ success }) => success === true,
      () => false,
    )
  if (!human) return reply(403, 'challenge')

  const sent = await fetch(env.RESEND_URL ?? 'https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      // Resend refuses a request that does not name what is calling it.
      'User-Agent': 'portfolio-contact-form',
    },
    // The visitor's address is only ever the reply-to. The sender is an address on this
    // site's own domain, which is what lets the message pass spam filters.
    body: JSON.stringify({
      from: CONTACT_FROM,
      to: [CONTACT_TO],
      reply_to: email,
      subject: `Portfolio message from ${email}`,
      text: `${message}\n\n-- \nSent by ${email} through the contact form on ${url.hostname}.`,
    }),
  }).then(
    (response) => response.ok,
    () => false,
  )
  return sent ? reply(200) : reply(502, 'unsent')
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/contact') return contact(request, url, env)
    // Any other address that reaches the Worker has no file behind it. Handing it back to the
    // static files answers with the site's 404 page.
    return env.ASSETS.fetch(request)
  },
}

export default worker
