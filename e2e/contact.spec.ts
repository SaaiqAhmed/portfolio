import { randomUUID } from 'node:crypto'
import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test } from './helpers'

const MESSAGE = 'Hello. This message was written by an end-to-end test.'
const SENT = 'Message sent. Thank you, I will reply by email.'

const form = (page: Page) => ({
  email: page.getByLabel('Your email'),
  message: page.getByLabel('Message'),
  send: page.getByRole('button', { name: 'Send message' }),
  // The one place the outcome is written, which is also what a screen reader announces.
  status: page.getByRole('status'),
})

// A different address for every test, so each can pick its own mail out of the stand-in's pile.
const address = (start = 'visitor') => `${start}-${randomUUID()}@example.com`

/** The mail that the stand-in for Resend was given for a visitor's address. */
async function mailFrom(request: APIRequestContext, visitor: string) {
  const received = await (await request.get('http://127.0.0.1:8788')).json()
  return (received as { reply_to: string }[]).filter((mail) => mail.reply_to === visitor)
}

test.describe('the contact form', () => {
  test.beforeEach(async ({ visit }) => {
    await visit('/#contact')
  })

  test('sends a message as one email and says so', async ({ page, request }) => {
    const { email, message, send, status } = form(page)
    const visitor = address()
    await expect(status).toBeEmpty()

    await email.fill(visitor)
    await message.fill(MESSAGE)
    await send.click()
    await expect(status).toHaveText(SENT, { timeout: 30_000 })
    // The form is cleared, ready for another message.
    await expect(email).toHaveValue('')
    await expect(message).toHaveValue('')

    // The visitor is only the reply address: the mail goes from and to the site's own addresses.
    expect(await mailFrom(request, visitor)).toEqual([
      expect.objectContaining({
        from: 'Portfolio <form@example.com>',
        to: ['inbox@example.com'],
        reply_to: visitor,
        text: expect.stringContaining(MESSAGE),
      }),
    ])
  })

  test('cannot be sent twice by an impatient visitor', async ({ page, request }) => {
    const { email, message, send, status } = form(page)
    const visitor = address()
    await email.fill(visitor)
    await message.fill(MESSAGE)

    await send.dblclick()
    await expect(status).toHaveText(SENT, { timeout: 30_000 })
    expect(await mailFrom(request, visitor)).toHaveLength(1)
  })

  test('points out what is missing before it sends anything', async ({ page }) => {
    const { email, message, send, status } = form(page)
    await send.click()

    await expect(status).toHaveText('Check the marked fields, then send again.')
    await expect(email).toBeFocused()
    // Each field says what it wants, where a screen reader will read it with the field.
    await expect(email).toHaveAccessibleDescription(
      'Enter an email address, like name@example.com.',
    )
    await expect(message).toHaveAccessibleDescription('Write at least 10 characters.')

    // Mending one field clears its complaint and leaves the other's, with what was typed.
    await email.fill('visitor@example.com')
    await message.fill('Too short')
    await send.click()
    await expect(message).toBeFocused()
    await expect(email).toHaveAccessibleDescription('')
    await expect(message).toHaveAccessibleDescription('Write at least 10 characters.')
    await expect(message).toHaveValue('Too short')
  })

  test('keeps the message when sending fails, so it can be sent again', async ({
    page,
    request,
  }) => {
    const { email, message, send, status } = form(page)
    // The stand-in for the mail service refuses this address.
    const refused = address('fail')
    await email.fill(refused)
    await message.fill(MESSAGE)
    await send.click()

    await expect(status).toHaveText(
      'The message could not be sent. Try again in a moment, or message me on LinkedIn.',
      { timeout: 30_000 },
    )
    await expect(email).toHaveValue(refused)
    await expect(message).toHaveValue(MESSAGE)

    const visitor = address()
    await email.fill(visitor)
    await send.click()
    await expect(status).toHaveText(SENT, { timeout: 30_000 })
    expect(await mailFrom(request, refused)).toHaveLength(0)
    expect(await mailFrom(request, visitor)).toHaveLength(1)
  })

  test('explains itself when the spam check is blocked', async ({ page }) => {
    const { email, message, send, status } = form(page)
    await page.route('https://challenges.cloudflare.com/**', (route) => route.abort())
    await email.fill(address())
    await message.fill(MESSAGE)
    await send.click()

    await expect(status).toHaveText(/^The spam check did not pass\./)
    await expect(message).toHaveValue(MESSAGE)
  })

  test('says it is not set up while the site has no mail keys', async ({ page }) => {
    const { email, message, send, status } = form(page)
    // What the Worker answers until its secrets are set (see worker/index.test.ts).
    await page.route('**/api/contact', (route) =>
      route.fulfill({ status: 503, json: { error: 'not_configured' } }),
    )
    await email.fill(address())
    await message.fill(MESSAGE)
    await send.click()

    await expect(status).toHaveText(
      'This form is not set up yet. Message me on LinkedIn instead.',
      {
        timeout: 30_000,
      },
    )
    await expect(message).toHaveValue(MESSAGE)
  })
})
