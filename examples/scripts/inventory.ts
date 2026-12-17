// scripts/inventory.ts
// Example 6.1. Prints one tab-separated line per element: identifier, kind,
// durable key, title and description. Lines are sorted by identifier so that
// two runs on the same source produce identical output.
//
// Usage:  node scripts/inventory.ts <workspace>
// Exit:   0 on success, 1 if the workspace has errors.

import { loadModel, metadataText } from './load.ts'

const workspace = process.argv[2] ?? 'ch05'
const model = await loadModel(workspace)

// A tab or line break inside a description would split one record across
// columns or lines. Replace them so that every element stays on one line.
function oneLine(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim()
}

const rows: string[] = []
for (const element of model.elements()) {
  rows.push([
    element.id,
    element.kind,
    metadataText(element, 'key') ?? '-',
    oneLine(element.title),
    oneLine(element.description.text),
  ].join('\t'))
}

rows.sort()
console.log(['id', 'kind', 'key', 'title', 'description'].join('\t'))
console.log(rows.join('\n'))
console.error(`${rows.length} elements`)
