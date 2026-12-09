// Finishes the static export in out/. Runs by itself after `npm run build`.
import { createHash } from 'node:crypto'
import { readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'

const OUT = 'out'
const entries = await readdir(OUT, { recursive: true, withFileTypes: true })

// The router fetches each page ahead of a click from files named `__next.<part>.<part>.txt`.
// Built on Windows, Next 16.5 writes them as `__next.<part>\<part>.txt` instead, because its
// exporter only turns forward slashes into dots, and every one of those fetches fails. This
// moves them to the names the router asks for. A build on Linux or macOS has nothing to move.
for (const entry of entries) {
  if (!entry.isFile()) continue
  const parts = join(entry.parentPath, entry.name).split(sep)
  const from = parts.findIndex((part) => part.startsWith('__next.'))
  if (from < 0 || from === parts.length - 1) continue
  await rename(parts.join(sep), join(...parts.slice(0, from), parts.slice(from).join('.')))
}
for (const entry of entries) {
  if (entry.isDirectory() && entry.name.startsWith('__next.'))
    await rm(join(entry.parentPath, entry.name), { recursive: true, force: true })
}

// Each page gets a Content Security Policy that lets the browser run the site's own files, the
// scripts written into that page, and nothing else. Next writes those scripts into the page
// as it builds, so they are named here by their fingerprints. A server that answers each
// request could hand out a fresh password instead, but these pages are files. The policy
// travels inside the page for the same reason: no two pages share a list. The spam check on
// the contact form is the one outside party, and it loads from Cloudflare.
// `frame-ancestors` cannot be set from inside a page, so public/_headers sends it.
const TURNSTILE = 'https://challenges.cloudflare.com'
const CHARSET = '<meta charSet="utf-8"/>'
for (const entry of entries) {
  if (!entry.isFile() || !entry.name.endsWith('.html')) continue
  const file = join(entry.parentPath, entry.name)
  const html = await readFile(file, 'utf8')
  const scripts = html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)
  const prints = new Set(
    [...scripts].map(
      ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
    ),
  )
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${[...prints].join(' ')} ${TURNSTILE}`,
    `frame-src ${TURNSTILE}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ')
  // The policy only governs what comes after it, so it goes first, straight after the tag
  // that has to stay at the very top.
  if (!html.includes(CHARSET))
    throw new Error(`${file}: found no charset tag to put the policy after`)
  await writeFile(
    file,
    html.replace(
      CHARSET,
      `${CHARSET}<meta http-equiv="Content-Security-Policy" content="${policy}"/>`,
    ),
  )
}
