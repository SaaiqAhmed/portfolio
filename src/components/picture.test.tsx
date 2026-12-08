// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Picture } from './picture'

// The copies a build would have made of one picture.
vi.mock('@/lib/images', () => ({
  sources: () => ({
    width: 1600,
    height: 1000,
    avif: '/img/chart.png.0a1b2c3d-640.avif 640w, /img/chart.png.0a1b2c3d-1280.avif 1280w',
    webp: '/img/chart.png.0a1b2c3d-640.webp 640w, /img/chart.png.0a1b2c3d-1280.webp 1280w',
    fallback: '/img/chart.png.0a1b2c3d-640.webp',
  }),
}))

afterEach(() => {
  cleanup()
  document.head.replaceChildren()
})

const image = { src: 'chart.png', alt: 'A chart' }
/** The link in the page's head that asks for a picture ahead of time. */
const named = () => document.head.querySelector('link[rel="preload"][as="image"]')

describe('a picture', () => {
  it('is named in the head when a page opens on it, with the copies and sizes it offers', () => {
    const { container } = render(<Picture image={image} sizes="50vw" priority />)
    const source = container.querySelector('source')!
    // A different list or size in the head would make the browser fetch two copies.
    expect(named()?.getAttribute('imagesrcset')).toBe(source.getAttribute('srcset'))
    expect(named()?.getAttribute('imagesizes')).toBe(source.getAttribute('sizes'))
    expect(named()?.getAttribute('type')).toBe(source.getAttribute('type'))
    expect(container.querySelector('img')!.getAttribute('loading')).toBe('eager')
  })

  it('waits until it is needed anywhere else, and stays out of the head', () => {
    const { container } = render(<Picture image={image} sizes="50vw" />)
    expect(named()).toBeNull()
    expect(container.querySelector('img')!.getAttribute('loading')).toBe('lazy')
  })
})
