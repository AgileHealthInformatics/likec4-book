// scripts/impact-report.ts
// Example 8.3. Reports what removing one element would do. Confirmed effects
// come from LikeC4's own removal analysis of the source. Possible consequences
// come from following relationships to the elements that depend on it, each
// with the steward recorded for it or a statement that none is recorded.
// Changes nothing.
//
// Usage:  node scripts/impact-report.ts <workspace> <elementId>

import { fileURLToPath } from 'node:url'
import { relative } from 'node:path'
import { fail, metadataText, openWorkspace } from './load.ts'

const [workspace, target] = process.argv.slice(2)
if (!workspace || !target) fail('Usage: node scripts/impact-report.ts <workspace> <elementId>')

const likec4 = await openWorkspace(workspace)
const model = await likec4.computedModel()
const element = model.findElement(target) ?? fail(`No element called ${target}`)
const report = (await likec4.removalImpact.analyze([target])) ?? fail(`LikeC4 found nothing to remove for ${target}`)
likec4.dispose()

console.log(`Impact of removing ${element.id} (${element.title})`)

console.log('\nConfirmed in the source. The removal must change these declarations:')
const where = (uri: string, line: number) => `${relative(process.cwd(), fileURLToPath(uri))}:${line + 1}`
const describe: Record<string, string> = {
  removed: 'removed with the element',
  optional: 'removed only if requested',
  manual: 'must be fixed by hand',
}
for (const ref of [...report.references].sort((a, b) =>
  a.location.uri.localeCompare(b.location.uri) || a.location.range.start.line - b.location.range.start.line)) {
  console.log(`  ${where(ref.location.uri, ref.location.range.start.line)} [${ref.kind}, ${describe[ref.resolution]}] ${ref.text}`)
}
console.log(`  Views whose drawing changes: ${[...report.impact.affectedViews].sort().join(', ') || 'none'}`)
if (report.impact.orphans.length > 0) {
  console.log(`  Left without any relationship: ${[...report.impact.orphans].sort().join(', ')}`)
}

// The steward of an element, or of its nearest ancestor that records one.
function stewardOf(e: typeof element): string {
  for (let current: typeof element | null = e; current; current = current.parent) {
    const steward = metadataText(current, 'steward')
    if (steward) return current === e ? steward : `${steward} (from ${current.id})`
  }
  return 'no steward recorded'
}

console.log('\nPossible consequences, to be confirmed by the stewards named:')
const seen = new Set([element.id])
const queue: { e: typeof element; path: string }[] = [{ e: element, path: element.id }]
const found: string[] = []
while (queue.length > 0) {
  const { e, path } = queue.shift()!
  for (const r of [...e.incoming()].sort((a, b) => a.source.id.localeCompare(b.source.id))) {
    if (seen.has(r.source.id)) continue
    seen.add(r.source.id)
    const chain = `${r.source.id} -[${r.title ?? ''}]-> ${path}`
    found.push(`  ${r.source.id}: ${stewardOf(r.source)}. Depends through ${chain}`)
    queue.push({ e: r.source, path: chain })
  }
}
// An element the removed one acts on may be left with nothing else doing the
// same kind of thing to it, such as nothing else writing to it. Anything else
// connected to that element is listed for its steward to judge.
for (const r of element.outgoing()) {
  const t = r.target
  const others = [...t.incoming()].filter(o => o.source.id !== element.id && o.kind === r.kind)
  if (others.length > 0) continue
  found.push(`  ${t.id}: ${stewardOf(t)}. Nothing else ${r.kind ? `has a '${r.kind}' relationship to` : 'acts on'} it after the removal`)
  for (const user of [...t.incoming()].map(o => o.source).filter(u => u.id !== element.id && !seen.has(u.id))) {
    seen.add(user.id)
    found.push(`  ${user.id}: ${stewardOf(user)}. Connected to ${t.id}, whose only '${r.kind ?? r.title}' relationship goes with the removal`)
  }
}
console.log(found.length > 0 ? found.sort().join('\n') : '  none found in this model')
console.log('\nThe model cannot show effects on anything it does not contain.')
