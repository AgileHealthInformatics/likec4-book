// scripts/view-members.ts
// Example 6.2. Compares the elements in the model with the elements drawn in
// one named view, and lists dynamic view steps that match no relationship.
//
// Usage:  node scripts/view-members.ts <workspace> <viewId>
// Exit:   0 on success, 1 if the workspace has errors or the view is missing.

import { fail, loadModel } from './load.ts'

const [workspace = 'ch05', viewId = 'serviceDeskLinks'] = process.argv.slice(2)
const model = await loadModel(workspace)

// findView returns null for an unknown id, where view() would throw.
const view = model.findView(viewId)
if (view === null) {
  fail(`No view called ${viewId}. Views: ${[...model.views()].map(v => v.id).sort().join(', ')}`)
}

// The view's elements include parents drawn as boundaries around children,
// even when the view source does not name them.
// Identifiers are typed strings in LikeC4. Plain strings are enough here.
const shown = new Set<string>([...view.elements()].map(element => element.id))
const all: string[] = [...model.elements()].map(element => element.id).sort()

console.log(`View ${view.id}: ${view.titleOrId}`)
console.log(`\nIn the view (${shown.size}):`)
for (const id of all.filter(id => shown.has(id))) console.log(`  ${id}`)
console.log(`\nIn the model but not in the view (${all.length - shown.size}):`)
for (const id of all.filter(id => !shown.has(id))) console.log(`  ${id}`)

// A dynamic view step is drawn whether or not the model records the
// relationship. A step backed by no relationship is an unsupported claim.
if (view.isDynamicView()) {
  const unsupported = [...view.edges()].filter(edge => [...edge.relationships()].length === 0)
  console.log(`\nSteps with no model relationship (${unsupported.length}):`)
  for (const edge of unsupported) {
    console.log(`  ${edge.source.id} -> ${edge.target.id} '${edge.label ?? ''}'`)
  }
}
