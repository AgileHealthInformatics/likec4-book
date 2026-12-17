// scripts/check-keys.ts
// Example 5.3. Lists every durable key with the element that carries it,
// sorted by key, and fails when a key is missing or used twice.
//
// Usage:  node scripts/check-keys.ts <workspace>
// Output: one tab-separated line per key (key, identifier, title).
// Exit:   0 when every key is present and unique, 1 otherwise.
//
// Rule (Fenmoor, see ch05/glossary.md): every element of kind system or
// external carries a key from the application or supplier register.

import { loadModel, metadataText } from './load.ts'

const workspace = process.argv[2] ?? 'ch05'
const model = await loadModel(workspace)

const kindsNeedingKeys = new Set(['system', 'external'])
const holders = new Map<string, string[]>() // key -> identifiers
const lines: string[] = []
const problems: string[] = []

for (const element of model.elements()) {
  const key = metadataText(element, 'key')
  if (key === undefined) {
    if (kindsNeedingKeys.has(element.kind)) {
      problems.push(`missing key: ${element.id}`)
    }
    continue
  }
  holders.set(key, [...(holders.get(key) ?? []), element.id])
  lines.push(`${key}\t${element.id}\t${element.title}`)
}

for (const [key, ids] of holders) {
  if (ids.length > 1) {
    problems.push(`duplicate key ${key}: ${ids.join(', ')}`)
  }
}

// Sorting by key, then by identifier, makes two runs comparable line by line.
lines.sort()
console.log(lines.join('\n'))

if (problems.length > 0) {
  problems.sort()
  for (const problem of problems) console.error(problem)
  process.exitCode = 1
}
