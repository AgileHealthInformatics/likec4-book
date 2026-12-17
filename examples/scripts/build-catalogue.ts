// scripts/build-catalogue.ts
// Example 7.1. Checks the approved catalogue records, builds a model in
// memory and queries it. Writes nothing.
//
// Usage:  node scripts/build-catalogue.ts [records.json]
// Exit:   0 when every record is accepted or excluded, 1 if any is rejected.

import { readFileSync } from 'node:fs'
import { checkCatalogue, type Catalogue } from './catalogue/contract.ts'
import { buildCatalogue } from './catalogue/build.ts'

const recordsPath = process.argv[2] ?? 'ch07/records/catalogue.json'
const catalogue: Catalogue = JSON.parse(readFileSync(recordsPath, 'utf8'))
const { elements, relationships, outcomes } = checkCatalogue(catalogue)

for (const outcome of outcomes) {
  console.log(`${outcome.key}\t${outcome.decision}${outcome.reason ? `\t${outcome.reason}` : ''}`)
}

// In memory every element carries the extract's revision. Only the generator
// in Example 7.2 tracks the revision in which each record last changed.
const revisions = new Map(elements.map(record => [record.key, catalogue.sourceRevision]))
const model = buildCatalogue(elements, relationships, catalogue.source, revisions).toLikeC4Model()

console.log(`\nModel built in memory from ${recordsPath}`)
for (const element of model.elements()) {
  const outgoing = [...element.outgoing()].map(r => `${r.title} ${r.target.id}`)
  console.log(`  ${element.id} (${element.kind}) ${element.title}${outgoing.length ? `: ${outgoing.join('; ')}` : ''}`)
}

if (outcomes.some(outcome => outcome.decision === 'rejected')) process.exitCode = 1
