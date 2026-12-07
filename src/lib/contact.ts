// `zod/mini` is the same validator in a form that leaves unused parts out of the browser bundle.
import * as z from 'zod/mini'

const schema = z.object({
  email: z
    .string('Enter your email address.')
    .check(
      z.trim(),
      z.regex(z.regexes.email, 'Enter an email address, like name@example.com.'),
      z.maxLength(254, 'That address is too long.'),
    ),
  message: z
    .string('Write a message.')
    .check(
      z.trim(),
      z.minLength(10, 'Write at least 10 characters.'),
      z.maxLength(5000, 'Keep the message under 5,000 characters.'),
    ),
})

export type Contact = z.infer<typeof schema>
export type ContactErrors = Partial<Record<keyof Contact, string>>

/**
 * Checks what the contact form sends. The form and the Worker both call this, so a message the
 * form accepts is one the server accepts. Returns the tidied fields, or one error per bad field.
 */
export function checkContact(input: unknown): { data: Contact } | { errors: ContactErrors } {
  const result = schema.safeParse(input)
  if (result.success) return { data: result.data }
  const errors: ContactErrors = {}
  for (const { path, message } of result.error.issues) {
    const field = path[0]
    if (field === 'email' || field === 'message') errors[field] ??= message
  }
  return { errors }
}
