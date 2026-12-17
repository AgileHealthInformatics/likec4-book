// scripts/catalogue/contract.ts
// The exchange contract for the Fenmoor clinical systems catalogue (Chapter 7).
// It states what a record must contain before a program may turn it into
// model source, and records a decision for every record it is given.
// Fenmoor Community Health is fictional.

export type ElementRecord = {
  key: string // durable register key, e.g. FEN-APP-0003. Never reused
  id: string // LikeC4 identifier, e.g. epr. May change. The key may not
  kind: string // 'system' or 'external'
  title: string
  description: string
  steward: string
  status: string // only 'approved' records reach the model
}

export type RelationshipRecord = {
  key: string // e.g. FEN-REL-0001
  from: string // element key, not identifier, so that a rename cannot break it
  to: string
  kind: string // a relationship kind from the Fenmoor glossary
  title: string
  status: string
}

export type Catalogue = {
  source: string
  sourceRevision: string
  elements: ElementRecord[]
  relationships: RelationshipRecord[]
}

export type Decision = 'accepted' | 'rejected' | 'excluded'
export type Outcome = { key: string; decision: Decision; reason?: string }

const elementKinds = new Set(['system', 'external'])
const relationshipKinds = new Set(['sends'])
const elementKey = /^FEN-(APP|SUP)-\d{4}$/
const relationshipKey = /^FEN-REL-\d{4}$/
const identifier = /^[a-z][A-Za-z0-9]*$/

// Check every record against the contract. The result holds the records that
// may be built and one outcome per record, so that nothing disappears silently.
export function checkCatalogue(catalogue: Catalogue) {
  const outcomes: Outcome[] = []
  const elements: ElementRecord[] = []
  const relationships: RelationshipRecord[] = []
  const seenKeys = new Set<string>()
  const seenIds = new Set<string>()

  const reject = (key: string, reason: string) => outcomes.push({ key, decision: 'rejected', reason })

  for (const record of catalogue.elements) {
    if (!elementKey.test(record.key)) reject(record.key, 'key does not match FEN-APP-nnnn or FEN-SUP-nnnn')
    else if (seenKeys.has(record.key)) reject(record.key, 'duplicate key')
    else if (!identifier.test(record.id)) reject(record.key, `identifier ${record.id} is not a valid LikeC4 name`)
    else if (seenIds.has(record.id)) reject(record.key, `identifier ${record.id} is already used`)
    else if (!elementKinds.has(record.kind)) reject(record.key, `kind ${record.kind} is not allowed`)
    else if (record.title.trim() === '') reject(record.key, 'title is empty')
    else if (record.status !== 'approved') outcomes.push({ key: record.key, decision: 'excluded', reason: `status is ${record.status}` })
    else {
      elements.push(record)
      outcomes.push({ key: record.key, decision: 'accepted' })
    }
    seenKeys.add(record.key)
    seenIds.add(record.id)
  }

  // An approved relationship must join two accepted elements. A relationship
  // to a draft or missing element would otherwise point at nothing. A draft
  // relationship is excluded before its endpoints are checked, because it
  // may name a system that has not been catalogued yet.
  const accepted = new Set(elements.map(record => record.key))
  for (const record of catalogue.relationships) {
    if (!relationshipKey.test(record.key)) reject(record.key, 'key does not match FEN-REL-nnnn')
    else if (seenKeys.has(record.key)) reject(record.key, 'duplicate key')
    else if (!relationshipKinds.has(record.kind)) reject(record.key, `relationship kind ${record.kind} is not allowed`)
    else if (record.status !== 'approved') outcomes.push({ key: record.key, decision: 'excluded', reason: `status is ${record.status}` })
    else if (!accepted.has(record.from)) reject(record.key, `unresolved endpoint ${record.from}`)
    else if (!accepted.has(record.to)) reject(record.key, `unresolved endpoint ${record.to}`)
    else {
      relationships.push(record)
      outcomes.push({ key: record.key, decision: 'accepted' })
    }
    seenKeys.add(record.key)
  }

  // Sort by key so that output order never depends on the order of the file.
  const byKey = (a: { key: string }, b: { key: string }) => a.key.localeCompare(b.key)
  return { elements: elements.sort(byKey), relationships: relationships.sort(byKey), outcomes: outcomes.sort(byKey) }
}
