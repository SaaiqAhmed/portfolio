import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

const SITE = 'https://example.com'
const VISITOR = 'visitor@example.org'

const secrets = {
  RESEND_API_KEY: 're_key',
  TURNSTILE_SECRET_KEY: 'turnstile-secret',
  CONTACT_TO: 'owner@example.com',
  CONTACT_FROM: 'Portfolio <form@example.com>',
}
const env = {
  ...secrets,
  ASSETS: { fetch: async () => new Response('the 404 page', { status: 404 }) },
}
const message = {
  email: VISITOR,
  message: 'Hello, I would like to talk about a role.',
  token: 'token-from-the-widget',
}

// Stand-ins for Turnstile and Resend, which the Worker reaches through `fetch`. The tests set
// what each one answers, and read back what the Worker sent it.
let human = true
let delivered = true
let sent: { to: 'turnstile' | 'resend'; body: Record<string, unknown>; headers: Headers }[] = []

beforeEach(() => {
  human = true
  delivered = true
  sent = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const to = url.includes('turnstile') ? 'turnstile' : 'resend'
    sent.push({ to, body: JSON.parse(init.body as string), headers: new Headers(init.headers) })
    return to === 'turnstile'
      ? Response.json({ success: human })
      : Response.json({}, { status: delivered ? 200 : 500 })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Env = Parameters<typeof worker.fetch>[1]

/** Posts to the contact address as the site's own form would, and returns the answer. */
async function post(
  body: unknown,
  { headers, ...more }: Partial<Env> & { headers?: Record<string, string> } = {},
) {
  const response = await worker.fetch(
    new Request(`${SITE}/api/contact`, {
      method: 'POST',
      headers: { Origin: SITE, 'CF-Connecting-IP': '203.0.113.7', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { ...env, ...more },
  )
  return { status: response.status, answer: await response.json(), response }
}

describe('a message from the contact form', () => {
  it('reaches the owner as plain text, with the visitor as the address to reply to', async () => {
    expect(await post(message)).toMatchObject({ status: 200, answer: { ok: true } })

    const mail = sent.find(({ to }) => to === 'resend')!
    expect(mail.body).toMatchObject({
      from: secrets.CONTACT_FROM,
      to: [secrets.CONTACT_TO],
      reply_to: VISITOR,
    })
    expect(mail.body.text).toContain(message.message)
    expect(mail.body).not.toHaveProperty('html')
    expect(mail.headers.get('Authorization')).toBe(`Bearer ${secrets.RESEND_API_KEY}`)
    // Resend turns away a request that does not say what is calling.
    expect(mail.headers.get('User-Agent')).toBeTruthy()
  })

  it('is checked with Turnstile, using the secret and the token, before anything is sent', async () => {
    await post(message)
    expect(sent.map(({ to }) => to)).toEqual(['turnstile', 'resend'])
    expect(sent[0]!.body).toMatchObject({
      secret: secrets.TURNSTILE_SECRET_KEY,
      response: message.token,
      remoteip: '203.0.113.7',
    })
  })

  it('is tidied before it is sent', async () => {
    await post({ ...message, email: `  ${VISITOR} `, message: `  ${message.message}\n\n` })
    const mail = sent.find(({ to }) => to === 'resend')!
    expect(mail.body.reply_to).toBe(VISITOR)
    expect(mail.body.text).toMatch(new RegExp(`^${message.message}\n\n-- \n`))
  })
})

describe('a message that should not be sent', () => {
  it('is refused when the spam check fails, and no email goes out', async () => {
    human = false
    expect(await post(message)).toMatchObject({ status: 403, answer: { error: 'challenge' } })
    expect(sent.map(({ to }) => to)).toEqual(['turnstile'])
  })

  it('is refused without a spam token, before anyone is asked', async () => {
    for (const token of [undefined, '', 42, 'x'.repeat(3000)]) {
      expect(await post({ ...message, token })).toMatchObject({
        status: 403,
        answer: { error: 'challenge' },
      })
    }
    expect(sent).toEqual([])
  })

  it('is refused when the spam check cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('network down')
    })
    expect(await post(message)).toMatchObject({ status: 403, answer: { error: 'challenge' } })
  })

  it('is sent back with a reason for each bad field, whatever the page allowed', async () => {
    expect(await post({ ...message, email: 'not an address', message: 'short' })).toMatchObject({
      status: 400,
      answer: {
        error: 'invalid',
        fields: {
          email: 'Enter an email address, like name@example.com.',
          message: 'Write at least 10 characters.',
        },
      },
    })
    expect(sent).toEqual([])
  })

  it('is quietly dropped when a bot has filled in the hidden field', async () => {
    expect(await post({ ...message, subject: 'Cheap watches' })).toMatchObject({
      status: 200,
      answer: { ok: true },
    })
    expect(sent).toEqual([])
  })

  it('is refused when it is not JSON, or is far larger than the form allows', async () => {
    expect(await post('email=visitor@example.org')).toMatchObject({ status: 400 })
    expect(await post({ ...message, message: 'a'.repeat(40_000) })).toMatchObject({ status: 413 })
    // A body that announces such a size is not read at all.
    expect(await post(message, { headers: { 'Content-Length': '40000' } })).toMatchObject({
      status: 413,
    })
    expect(sent).toEqual([])
  })

  it('is refused when it comes from another site, or from no page at all', async () => {
    expect(await post(message, { headers: { Origin: 'https://elsewhere.example' } })).toMatchObject(
      { status: 403, answer: { error: 'forbidden' } },
    )
    const direct = await worker.fetch(
      new Request(`${SITE}/api/contact`, { method: 'POST', body: JSON.stringify(message) }),
      env,
    )
    expect(direct.status).toBe(403)
    expect(sent).toEqual([])
  })

  it('is refused once its sender has gone over the limit', async () => {
    const limit = vi.fn(async () => ({ success: false }))
    expect(await post(message, { LIMITER: { limit } })).toMatchObject({
      status: 429,
      answer: { error: 'rate_limited' },
    })
    // The count is kept per address, as Cloudflare reports it.
    expect(limit).toHaveBeenCalledWith({ key: '203.0.113.7' })
    expect(sent).toEqual([])
  })
})

describe('the Worker itself', () => {
  it('reports a failure when the email service turns the message down', async () => {
    delivered = false
    expect(await post(message)).toMatchObject({ status: 502, answer: { error: 'unsent' } })
  })

  it.each(Object.keys(secrets))('says it is not configured while %s is missing', async (name) => {
    expect(await post(message, { [name]: undefined })).toMatchObject({
      status: 503,
      answer: { error: 'not_configured' },
    })
    expect(sent).toEqual([])
  })

  it('sends to the limiter-less account all the same', async () => {
    expect(await post(message, { LIMITER: undefined })).toMatchObject({ status: 200 })
  })

  it('only takes POST', async () => {
    const response = await worker.fetch(new Request(`${SITE}/api/contact`), env)
    expect(response.status).toBe(405)
  })

  it('tells browsers never to keep an answer', async () => {
    const { response } = await post(message)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('writes nothing about the visitor to the logs, whether the message goes or not', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method),
    )
    await post(message)
    delivered = false
    await post(message)
    human = false
    await post(message)
    await post({ ...message, email: 'not an address' })
    logs.forEach((log) => expect(log).not.toHaveBeenCalled())
  })

  it('leaves every other address to the static files', async () => {
    for (const path of ['/api/other', '/no-such-page']) {
      const response = await worker.fetch(new Request(`${SITE}${path}`), env)
      expect(response.status).toBe(404)
      expect(await response.text()).toBe('the 404 page')
    }
  })
})
