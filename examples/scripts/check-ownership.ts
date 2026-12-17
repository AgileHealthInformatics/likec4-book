// scripts/check-ownership.ts
// Example 12.3. Lists the owner of every file under the examples folder, by
// the area with the longest matching prefix in an ownership file, and reports
// files that only the catch-all area covers.
//
// Usage:  node scripts/check-ownership.ts <ownership.json>
// Exit:   0 when every file outside the catch-all has a named area, 1 otherwise.

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fail } from './load.ts'

type Area = { prefix: string; owner: string; authority: string }
const [ownershipPath] = process.argv.slice(2)
if (!ownershipPath) fail('Usage: node scripts/check-ownership.ts <ownership.json>')
const areas: Area[] = JSON.parse(readFileSync(ownershipPath, 'utf8')).areas

// Folders that hold installed packages or the output of a run, never sources.
const skip = new Set(['node_modules', 'scratch', 'reports', 'site', 'releases', '.git'])
function files(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    if (skip.has(entry.name)) return []
    const path = join(folder, entry.name)
    return entry.isDirectory() ? files(path) : [relative('.', path).replace(/\\/g, '/')]
  })
}

// Files at the top of the folder and in scripts/ and ci/ belong to the
// tooling maintainer by design. Anything else left with the catch-all is a gap.
const tooling = (file: string) => !file.includes('/') || file.startsWith('scripts/') || file.startsWith('ci/')
const counts = new Map<string, number>()
const gaps: string[] = []
for (const file of files('.').sort()) {
  const area = areas
    .filter(a => file.startsWith(a.prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0]!
  if (area.prefix === '' && !tooling(file)) gaps.push(file)
  const label = `${area.owner} (${area.prefix || 'everything else'}): ${area.authority}`
  counts.set(label, (counts.get(label) ?? 0) + 1)
}
for (const [label, count] of [...counts].sort()) console.log(`${String(count).padStart(3)}  ${label}`)
for (const gap of gaps) console.log(`  no named area: ${gap}`)
console.log(gaps.length === 0 ? 'Every file has a named owner.' : `${gaps.length} file(s) have no named area.`)
process.exit(gaps.length === 0 ? 0 : 1)
