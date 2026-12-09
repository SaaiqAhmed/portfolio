import { describe, expect, it } from 'vitest'
import { checkContact } from './contact'

const valid = {
  email: 'visitor@example.com',
  message: 'Hello, I would like to talk about a role.',
}
const errors = (input: unknown) => {
  const result = checkContact(input)
  return 'errors' in result ? result.errors : undefined
}

describe('checking a contact message', () => {
  it('accepts an address and a message, and trims the space around them', () => {
    expect(
      checkContact({ email: '  visitor@example.com ', message: `\n${valid.message}  ` }),
    ).toEqual({ data: valid })
  })

  it('drops any field it does not know', () => {
    expect(checkContact({ ...valid, admin: true })).toEqual({ data: valid })
  })

  it.each([
    '',
    'visitor',
    'visitor@',
    '@example.com',
    'visitor@example',
    'visitor@@example.com',
    'vis itor@example.com',
    'visitor@example.com, other@example.com',
  ])('rejects %j as an email address', (email) => {
    expect(errors({ ...valid, email })).toEqual({
      email: 'Enter an email address, like name@example.com.',
    })
  })

  it('rejects an address longer than any real one', () => {
    const email = `${'a'.repeat(243)}@example.com`
    expect(errors({ ...valid, email })).toEqual({ email: 'That address is too long.' })
  })

  it('wants at least ten characters of message, not counting the space around them', () => {
    expect(errors({ ...valid, message: '   Hi there   ' })).toEqual({
      message: 'Write at least 10 characters.',
    })
    expect(errors({ ...valid, message: '0123456789' })).toBeUndefined()
  })

  it('caps the message at 5,000 characters', () => {
    expect(errors({ ...valid, message: 'a'.repeat(5000) })).toBeUndefined()
    expect(errors({ ...valid, message: 'a'.repeat(5001) })).toEqual({
      message: 'Keep the message under 5,000 characters.',
    })
  })

  it('reports both fields at once, with one reason each', () => {
    expect(errors({ email: 'nope', message: 'short' })).toEqual({
      email: 'Enter an email address, like name@example.com.',
      message: 'Write at least 10 characters.',
    })
  })

  it('asks for a field that is missing or is not text', () => {
    expect(errors({})).toEqual({
      email: 'Enter your email address.',
      message: 'Write a message.',
    })
    expect(errors({ email: ['visitor@example.com'], message: { text: valid.message } })).toEqual({
      email: 'Enter your email address.',
      message: 'Write a message.',
    })
  })

  it.each([null, undefined, 'email=visitor@example.com', 42, []])(
    'rejects %j, which is not a set of fields',
    (input) => {
      expect(errors(input)).toBeDefined()
    },
  )
})
