// Finishes the static export in out/. Runs by itself after `npm run build`.
import { readdir, rename, rm } from 'node:fs/promises'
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
