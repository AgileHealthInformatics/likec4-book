// scripts/paths.ts
// Example 6.3. Follows outgoing relationships from one element and reports
// every element it can reach, once, with the shortest chain of relationships
// that reaches it. A visited set stops the search going round a cycle.
//
// Usage:  node scripts/paths.ts <workspace> <startId> [incoming]
//         Add 'incoming' to follow relationships backwards and find the
//         elements that depend on the start element.
// Exit:   0 on success, 1 if the workspace has errors or the start is missing.

import { fail, loadModel } from './load.ts'

const [workspace = 'ch05', startId = 'handbook.site', direction = 'outgoing'] = process.argv.slice(2)
const backwards = direction === 'incoming'
const model = await loadModel(workspace)

const start = model.findElement(startId)
if (start === null) {
  fail(`No element called ${startId}`)
}

// One step in a path: the relationship followed and the element reached.
type Step = { from: string; label: string; to: string }

// Breadth-first search. Each element is queued at most once, so the first
// path recorded for it is a shortest path and the loop must terminate.
const pathTo = new Map<string, Step[]>([[start.id, []]])
const queue = [start]
while (queue.length > 0) {
  const current = queue.shift()!
  // Sort the relationships so that ties between equally short paths are
  // broken the same way on every run.
  const relationships = [...(backwards ? current.incoming() : current.outgoing())]
  const far = (r: (typeof relationships)[number]) => (backwards ? r.source : r.target)
  relationships.sort((a, b) =>
    far(a).id.localeCompare(far(b).id) || (a.title ?? '').localeCompare(b.title ?? ''))
  for (const relationship of relationships) {
    const next = far(relationship)
    if (pathTo.has(next.id)) continue // already reached by a path no longer than this one
    const step = { from: current.id, label: relationship.title ?? '', to: next.id }
    pathTo.set(next.id, [...pathTo.get(current.id)!, step])
    queue.push(next)
  }
}

pathTo.delete(start.id)
const reached = [...pathTo.keys()].sort()
const arrow = (label: string) => (backwards ? `<-[${label}]-` : `-[${label}]->`)
console.log(`${backwards ? 'Depending on' : 'Reachable from'} ${start.id}: ${reached.length}`)
for (const id of reached) {
  const steps = pathTo.get(id)!
  const chain = steps.map(step => `${arrow(step.label)} ${step.to}`).join(' ')
  console.log(`  ${id} (${steps.length} step${steps.length === 1 ? '' : 's'}): ${start.id} ${chain}`)
}
