import { describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'
import { check, eventSchema, mapSchema, projectSchema } from './content'

// Stands in for the list of pictures in content/images.
vi.mock('./images', () => ({ hasImage: (src: string) => src === 'forecast/cover.png' }))

const FILE = 'content/projects/forecast.mdx'

const project = {
  title: 'Rental Market Forecasting',
  year: 2023,
  summary: 'Forecasts weekly rents across Melbourne suburbs.',
  tags: ['university'],
  tech: ['python', 'r'],
  cover: { alt: 'A chart of rents by suburb' },
}
const event = { year: 2021, title: 'Started university' }
const map = {
  type: 'map',
  year: 2022,
  title: 'Perth to Melbourne',
  from: { name: 'Perth', lat: -31.95, lon: 115.86 },
  to: { name: 'Melbourne', lat: -37.81, lon: 144.96 },
}

/** The lines of the error an author would see when the build stops, or none if the file is fine. */
function problems(schema: z.ZodType, data: unknown) {
  try {
    check(FILE, schema, data)
    return []
  } catch (error) {
    return (error as Error).message.split('\n')
  }
}

describe('checking a project file', () => {
  it('accepts a project, and fills in the optional parts left out', () => {
    expect(check(FILE, projectSchema, project)).toEqual({
      ...project,
      gallery: [],
      team: [],
      featured: false,
    })
  })

  it('accepts a picture file that exists, and names the field when it does not', () => {
    const withCover = (src: string) => ({ ...project, cover: { src, alt: 'A chart' } })
    expect(problems(projectSchema, withCover('forecast/cover.png'))).toEqual([])
    expect(problems(projectSchema, withCover('forecast/missing.png'))).toEqual([
      `${FILE}: cover.src: there is no such file in content/images (restart \`npm run dev\` after adding one)`,
    ])
  })

  it('stops for a picture with no alt text, naming the file and the picture', () => {
    expect(problems(projectSchema, { ...project, cover: {} })[0]).toMatch(
      /^content\/projects\/forecast\.mdx: cover\.alt: /,
    )
    const gallery = [{ alt: 'First screenshot' }, { alt: '' }]
    expect(problems(projectSchema, { ...project, gallery })[0]).toMatch(
      /^content\/projects\/forecast\.mdx: gallery\.1\.alt: /,
    )
  })

  it('stops for a tag or a technology that content/site.ts does not define', () => {
    expect(problems(projectSchema, { ...project, tags: ['univeristy'] })[0]).toMatch(
      /^content\/projects\/forecast\.mdx: tags\.0: /,
    )
    expect(problems(projectSchema, { ...project, tech: ['python', 'cobol'] })[0]).toMatch(
      /^content\/projects\/forecast\.mdx: tech\.1: /,
    )
  })

  it('catches a misspelt field name', () => {
    const [problem] = problems(projectSchema, { ...project, feetured: true })
    expect(problem).toContain(FILE)
    expect(problem).toContain('feetured')
  })

  it('wants links as full addresses', () => {
    expect(problems(projectSchema, { ...project, github: 'github.com/someone' })[0]).toMatch(
      /forecast\.mdx: github: /,
    )
    const team = [{ name: 'A teammate', linkedin: 'their profile' }]
    expect(problems(projectSchema, { ...project, team })[0]).toMatch(
      /forecast\.mdx: team\.0\.linkedin: /,
    )
  })

  it('lists every problem in the file at once', () => {
    const broken = { ...project, title: undefined, year: 'last year', tags: [] }
    expect(problems(projectSchema, broken)).toHaveLength(3)
  })
})

describe('checking a timeline file', () => {
  it('accepts an event with just a year and a title', () => {
    expect(check(FILE, eventSchema, event)).toEqual({ ...event, photos: [] })
  })

  it('stops for a month that does not exist', () => {
    expect(problems(eventSchema, { ...event, month: 13 })[0]).toMatch(/forecast\.mdx: month: /)
  })

  it('stops for a photo with no alt text', () => {
    expect(problems(eventSchema, { ...event, photos: [{}] })[0]).toMatch(
      /forecast\.mdx: photos\.0\.alt: /,
    )
  })

  it('accepts a map between two places', () => {
    expect(check(FILE, mapSchema, map)).toEqual(map)
  })

  it('stops for a place that is not on the globe, or a map with an end missing', () => {
    const offGlobe = { ...map, from: { ...map.from, lat: -131.95 } }
    expect(problems(mapSchema, offGlobe)[0]).toMatch(/forecast\.mdx: from\.lat: /)
    expect(problems(mapSchema, { ...map, to: undefined })[0]).toMatch(/forecast\.mdx: to: /)
  })
})
