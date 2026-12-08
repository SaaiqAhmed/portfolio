// Site-wide settings. Edit values here; no component code needs to change.
// Search the project for PLACEHOLDER to find everything that still needs real content.

export const site = {
  name: 'Saaiq Ahmed',

  // PLACEHOLDER: the public address of the site, once the domain is bought.
  url: 'https://example.com',

  // Shown in a row beneath the name on the home page.
  keywords: ['Data Science', 'Machine Learning', 'AI'],

  // PLACEHOLDER: the short paragraph beside the photo on the home page.
  about:
    'Placeholder paragraph. Two or three sentences on who you are, what you do now and what you are looking for next.',

  // The photo on the home page. The file lives in content/images.
  photo: { src: 'saaiq.png', alt: 'Portrait of Saaiq Ahmed' },

  // The file the "Download résumé" button serves. It lives in public/.
  resume: '/SaaiqAhmed_resume.docx',

  social: {
    linkedin: 'https://www.linkedin.com/in/saaiq-ahmed-364b5a219/',
    github: 'https://github.com/SaaiqAhmed',
  },

  // PLACEHOLDER: Cloudflare's test key for the contact form's spam check, which always passes.
  // Replace it with the site key of your own Turnstile widget (the README has the steps).
  // The end-to-end tests set the variable, so they always build with the test key.
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '1x00000000000000000000AA',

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
  about: string
  photo: { src: string; alt: string }
  resume: string
  social: { linkedin: string; github: string }
  turnstileSiteKey: string
  tags: Record<string, { label: string; colour: `band-${2 | 3 | 4 | 5}` }>
  tech: Record<string, { name: string; icon?: string }>
}

export type TagKey = keyof typeof site.tags
export type TechKey = keyof typeof site.tech

/** Every tag and every technology, in the order given above. */
export const tagKeys = Object.keys(site.tags) as TagKey[]
export const techKeys = Object.keys(site.tech) as TechKey[]
