// The contact form's checks, written out by hand: a validation library would be most of the
// home page's own script, for two fields.

// One address and nothing else: no spaces, one @, and a dot in what follows it.
const EMAIL =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/

/** The longest message the form takes, in characters. */
export const MESSAGE_MAX = 5000

type Contact = { email: string; message: string }
export type ContactErrors = Partial<Record<keyof Contact, string>>

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : undefined)

/**
 * Checks what the contact form sends. The form and the Worker both call this, so a message the
 * form accepts is one the server accepts. Returns the tidied fields, or one error per bad field.
 */
export function checkContact(input: unknown): { data: Contact } | { errors: ContactErrors } {
  const fields = (input ?? {}) as Record<string, unknown>
  const [email, message] = [text(fields.email), text(fields.message)]
  const errors: ContactErrors = {}

  if (email === undefined) errors.email = 'Enter your email address.'
  else if (!EMAIL.test(email)) errors.email = 'Enter an email address, like name@example.com.'
  else if (email.length > 254) errors.email = 'That address is too long.'

  if (message === undefined) errors.message = 'Write a message.'
  else if (message.length < 10) errors.message = 'Write at least 10 characters.'
  else if (message.length > MESSAGE_MAX)
    errors.message = `Keep the message under ${MESSAGE_MAX.toLocaleString('en')} characters.`

  if (email === undefined || message === undefined || errors.email || errors.message)
    return { errors }
  return { data: { email, message } }
}
