import { readdir, readFile } from 'node:fs/promises'
import { evaluate } from '@mdx-js/mdx'
import { cache } from 'react'
import * as runtime from 'react/jsx-runtime'
import { parse } from 'yaml'
import { z } from 'zod'
import { site, type TagKey, type TechKey } from '@content/site'
import { hasImage } from './images'

// The shape of the content files in content/. Every file is checked against these at build
// time, so a typo or a missing field stops the build with the file and the field named.

const keys = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as [K, ...K[]]

/** A picture. Leave `src` out and the site draws a labelled placeholder in its place. */
const image = z.strictObject({
  src: z
    .string()
    .refine(hasImage, {
      error: 'there is no such file in content/images (restart `npm run dev` after adding one)',
    })
    .optional(),
  alt: z.string().min(1),
})

const when = {
  year: z.number().int().min(1900).max(2100),
  month: z.number().int().min(1).max(12).optional(),
}

export const projectSchema = z.strictObject({
  title: z.string().min(1),
  year: when.year,
  summary: z.string().min(1).max(200),
  tags: z.array(z.enum(keys<TagKey>(site.tags))).min(1),
  tech: z.array(z.enum(keys<TechKey>(site.tech))).min(1),
  cover: image,
  gallery: z.array(image).default([]),
  github: z.url().optional(),
  team: z
    .array(z.strictObject({ name: z.string().min(1), linkedin: z.url().optional() }))
    .default([]),
  featured: z.boolean().default(false),
})

export const eventSchema = z.strictObject({
  ...when,
  title: z.string().min(1),
  photos: z.array(image).default([]),
})

const place = z.strictObject({
  name: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
})

/** The scroll-driven map of a move between two cities, placed on the timeline by its date. */
export const mapSchema = z.strictObject({
  type: z.literal('map'),
  ...when,
  title: z.string().min(1),
  from: place,
  to: place,
})

export type Image = z.infer<typeof image>

/** Checks one file's front matter, and throws an error that names the file and each bad field. */
export function check<T>(file: string, schema: z.ZodType<T>, data: unknown) {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  throw new Error(
    result.error.issues
      .map((issue) => `${file}: ${issue.path.join('.') || 'front matter'}: ${issue.message}`)
      .join('\n'),
  )
}

/** Reads every .mdx file in a content folder: its checked front matter and its rendered body. */
async function load<T>(folder: string, schemaFor: (data: unknown) => z.ZodType<T>) {
  const names = (await readdir(`content/${folder}`)).filter((name) => name.endsWith('.mdx'))
  return Promise.all(
    names.sort().map(async (name) => {
      const file = `content/${folder}/${name}`
      const slug = name.slice(0, -'.mdx'.length)
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
        throw new Error(`${file}: name the file in lower case with hyphens, like my-project.mdx`)

      const text = await readFile(file, 'utf8')
      const parts = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text)
      if (!parts) throw new Error(`${file}: the file must open with front matter between --- lines`)
      let data: unknown
      try {
        data = parse(parts[1]!)
      } catch (error) {
        throw new Error(`${file}: the front matter is not valid YAML. ${(error as Error).message}`)
      }

      const { default: Body } = await evaluate(parts[2]!, runtime)
      return { ...check(file, schemaFor(data), data), slug, Body }
    }),
  )
}

/** Every project, newest first. */
export const getProjects = cache(async () =>
  (await load('projects', () => projectSchema)).sort(
    (a, b) => b.year - a.year || a.title.localeCompare(b.title),
  ),
)

/** Where an entry falls in time, as a fractional year. An entry with no month opens its year. */
export const timeOf = ({ year, month = 1 }: { year: number; month?: number }) =>
  year + (month - 1) / 12

/** Every timeline entry, oldest first. Events and map interludes share one folder. */
export const getTimeline = cache(async () => {
  const isMap = (data: unknown) => (data as { type?: unknown } | null)?.type === 'map'
  const entries = await load(
    'timeline',
    (data): z.ZodType<z.infer<typeof mapSchema> | z.infer<typeof eventSchema>> =>
      isMap(data) ? mapSchema : eventSchema,
  )
  return entries.sort((a, b) => timeOf(a) - timeOf(b))
})

export type Project = Awaited<ReturnType<typeof getProjects>>[number]
export type TimelineEntry = Awaited<ReturnType<typeof getTimeline>>[number]
