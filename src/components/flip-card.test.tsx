// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FlipCard, FlipGroup } from './flip-card'

afterEach(cleanup)

const card = (name: string) => (
  <FlipCard
    label={name}
    front={<p>{name} cover</p>}
    back={<a href={`/projects/${name.toLowerCase()}`}>View {name}</a>}
  />
)

const toggle = (name: string) => screen.getByRole('button', { name })
/** Whether a card's back, and the link on it, can be seen and reached. */
const showsBack = (name: string) => {
  const reachable = (text: string) => !screen.getByText(text).closest('[inert]')
  const [front, back] = [reachable(`${name} cover`), reachable(`View ${name}`)]
  // Exactly one face is ever on show.
  expect(front).not.toBe(back)
  expect(toggle(name).getAttribute('aria-expanded')).toBe(String(back))
  return back
}

describe('a card that turns over', () => {
  it('shows its front first, with the back out of reach', () => {
    render(card('Wardrobe'))
    expect(showsBack('Wardrobe')).toBe(false)
  })

  it('turns over when selected, and back when selected again', () => {
    render(card('Wardrobe'))
    fireEvent.click(toggle('Wardrobe'))
    expect(showsBack('Wardrobe')).toBe(true)
    fireEvent.click(toggle('Wardrobe'))
    expect(showsBack('Wardrobe')).toBe(false)
  })

  it('turns back on Escape', () => {
    render(card('Wardrobe'))
    fireEvent.click(toggle('Wardrobe'))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(showsBack('Wardrobe')).toBe(false)
  })

  it('takes no notice of other keys', () => {
    render(card('Wardrobe'))
    fireEvent.click(toggle('Wardrobe'))
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(showsBack('Wardrobe')).toBe(true)
  })

  it('keeps keyboard focus on the card when Escape closes a back that held it', () => {
    render(card('Wardrobe'))
    fireEvent.click(toggle('Wardrobe'))
    screen.getByRole('link', { name: 'View Wardrobe' }).focus()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(document.activeElement).toBe(toggle('Wardrobe'))
  })

  it('leaves focus alone when Escape is pressed from elsewhere on the page', () => {
    render(
      <>
        {card('Wardrobe')}
        <input aria-label="Your email" />
      </>,
    )
    fireEvent.click(toggle('Wardrobe'))
    const field = screen.getByLabelText('Your email')
    field.focus()
    fireEvent.keyDown(field, { key: 'Escape' })
    expect(document.activeElement).toBe(field)
  })
})

describe('cards in a group', () => {
  const group = (
    <FlipGroup>
      {card('Wardrobe')}
      {card('Authowrite')}
    </FlipGroup>
  )

  it('show one back at a time', () => {
    render(group)
    fireEvent.click(toggle('Wardrobe'))
    expect(showsBack('Wardrobe')).toBe(true)

    fireEvent.click(toggle('Authowrite'))
    expect(showsBack('Authowrite')).toBe(true)
    expect(showsBack('Wardrobe')).toBe(false)
  })

  it('all show their fronts after Escape', () => {
    render(group)
    fireEvent.click(toggle('Authowrite'))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(showsBack('Wardrobe')).toBe(false)
    expect(showsBack('Authowrite')).toBe(false)
  })

  it('turn independently when they are not in a group', () => {
    render(
      <>
        {card('Wardrobe')}
        {card('Authowrite')}
      </>,
    )
    fireEvent.click(toggle('Wardrobe'))
    fireEvent.click(toggle('Authowrite'))
    expect(showsBack('Wardrobe')).toBe(true)
    expect(showsBack('Authowrite')).toBe(true)
  })
})
