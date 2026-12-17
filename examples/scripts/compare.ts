// scripts/compare.ts
// Compares two revisions of a model by durable key (Chapter 8). Elements
// without a key are matched by identifier, which a rename or move defeats.
// Used by compare-revisions.ts and review-packet.ts.

import { loadModel, metadataText } from './load.ts'

type Snapshot = { id: string; fields: Record<string, string> }

// One entry per element, keyed by durable key where there is one.
async function snapshot(workspace: string) {
  const model = await loadModel(workspace)
  const byKey = new Map<string, Snapshot>()
  const keyOf = new Map<string, string>() // identifier -> matching key
  for (const element of model.elements()) {
    const key = metadataText(element, 'key') ?? `id:${element.id}`
    keyOf.set(element.id, key)
    const fields: Record<string, string> = {
      kind: element.kind,
      title: element.title,
      description: element.description.text ?? '',
      tags: [...element.tags].sort().join(' '),
    }
    for (const [name, value] of Object.entries(element.getMetadata())) fields[`metadata.${name}`] = String(value)
    byKey.set(key, { id: element.id, fields })
  }
  // Relationships have no durable key here. Describe each by its endpoints'
  // keys, kind and label, so that a move does not look like a new arrow.
  const relationships = new Set<string>()
  for (const r of model.relationships()) {
    relationships.add(`${keyOf.get(r.source.id)} -[${r.kind ?? ''}]-> ${keyOf.get(r.target.id)} '${r.title ?? ''}'`)
  }
  return { byKey, relationships }
}

export async function compareRevisions(beforePath: string, afterPath: string): Promise<string[]> {
  const before = await snapshot(beforePath)
  const after = await snapshot(afterPath)
  const lines: string[] = []

  for (const key of [...new Set([...before.byKey.keys(), ...after.byKey.keys()])].sort()) {
    const b = before.byKey.get(key)
    const a = after.byKey.get(key)
    if (!b) { lines.push(`${key} added as ${a!.id}`); continue }
    if (!a) { lines.push(`${key} removed (was ${b.id})`); continue }
    if (a.id !== b.id) lines.push(`${key} moved or renamed: ${b.id} -> ${a.id}`)
    for (const name of [...new Set([...Object.keys(b.fields), ...Object.keys(a.fields)])].sort()) {
      if (b.fields[name] !== a.fields[name]) {
        lines.push(`${key} ${name}: '${b.fields[name] ?? ''}' -> '${a.fields[name] ?? ''}'`)
      }
    }
  }
  for (const r of [...before.relationships].filter(r => !after.relationships.has(r)).sort()) lines.push(`relationship removed: ${r}`)
  for (const r of [...after.relationships].filter(r => !before.relationships.has(r)).sort()) lines.push(`relationship added: ${r}`)

  return lines
}
