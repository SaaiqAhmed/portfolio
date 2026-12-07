// Site-wide settings. Edit values here; no component code needs to change.
// Search the project for PLACEHOLDER to find everything that still needs real content.

export const site = {
  name: 'Saaiq Ahmed',

  // PLACEHOLDER: the public address of the site, once the domain is bought.
  url: 'https://example.com',

  // Shown in a row beneath the name on the home page.
  keywords: ['Data Science', 'Machine Learning', 'AI'],

  social: {
    linkedin: 'https://www.linkedin.com/in/saaiq-ahmed-364b5a219/',
    github: 'https://github.com/SaaiqAhmed',
  },

  // Project tags. `colour` is one of the palette bands defined in src/app/globals.css.
  tags: {
    personal: { label: 'Personal', colour: 'band-2' },
    university: { label: 'University', colour: 'band-3' },
    hackathon: { label: 'Hackathon', colour: 'band-5' },
  },

  // Technologies. `icon` is a slug from simpleicons.org; leave it out to show the name as a chip.
  tech: {
    python: { name: 'Python', icon: 'python' },
    r: { name: 'R', icon: 'r' },
    sql: { name: 'SQL' },
    java: { name: 'Java' },
    typescript: { name: 'TypeScript', icon: 'typescript' },
    react: { name: 'React', icon: 'react' },
    nextjs: { name: 'Next.js', icon: 'nextdotjs' },
    pytorch: { name: 'PyTorch', icon: 'pytorch' },
    scikitlearn: { name: 'scikit-learn', icon: 'scikitlearn' },
    pandas: { name: 'pandas', icon: 'pandas' },
  },
} as const satisfies SiteConfig

type SiteConfig = {
  name: string
  url: string
  keywords: readonly string[]
  social: { linkedin: string; github: string }
  tags: Record<string, { label: string; colour: `band-${2 | 3 | 4 | 5}` }>
  tech: Record<string, { name: string; icon?: string }>
}

export type TagKey = keyof typeof site.tags
export type TechKey = keyof typeof site.tech
