// scripts/reconcile-candidates.ts
// Example 11.1. Checks candidate facts extracted from a document by an AI
// model against the document itself and against the clinical systems
// catalogue, then joins the reviewers' decisions. Generates no model source.
//
// Usage:  node scripts/reconcile-candidates.ts <document.md> <candidates.json> <catalogue.json> [review.json]
// Output: one line per candidate with its mechanical checks and its decision.
// Exit:   0 when every accepted candidate names a reviewer and an evidence
//         location, 1 otherwise. Candidates with no decision are reported as
//         pending and do not fail the run.

import { readFileSync } from 'node:fs'
import type { Catalogue } from './catalogue/contract.ts'
import { fail } from './load.ts'

type Candidate = {
  id: string
  type: 'element' | 'relationship'
  name?: string
  from?: string
  to?: string
  title?: string
  attribute?: string
  value?: string
  basis: 'stated' | 'inferred'
  quote: string
}
type Decision = { candidate: string; decision: 'accepted' | 'rejected' | 'deferred'; reviewer: string; evidence: string; note?: string }

const [documentPath, candidatesPath, cataloguePath, reviewPath] = process.argv.slice(2)
if (!documentPath || !candidatesPath || !cataloguePath) {
  fail('Usage: node scripts/reconcile-candidates.ts <document.md> <candidates.json> <catalogue.json> [review.json]')
}

// Compare text with runs of white space reduced to one space, because line
// breaks in the document are not part of what it says.
const squash = (text: string) => text.replace(/\s+/g, ' ').trim()
const document = squash(readFileSync(documentPath, 'utf8'))
const { candidates }: { candidates: Candidate[] } = JSON.parse(readFileSync(candidatesPath, 'utf8'))
const catalogue: Catalogue = JSON.parse(readFileSync(cataloguePath, 'utf8'))
const decisions: Decision[] = reviewPath ? JSON.parse(readFileSync(reviewPath, 'utf8')).decisions : []

// Names in the document are matched to catalogue titles exactly, ignoring
// case. A near match is not a match. A person decides whether 'results
// viewer' and 'Pathology results viewer' are the same system.
const byTitle = new Map(catalogue.elements.map(e => [e.title.toLowerCase(), e]))
const lookup = (name = '') => byTitle.get(name.toLowerCase())

function registerCheck(c: Candidate): string {
  if (c.type === 'element') {
    const entry = lookup(c.name)
    if (!entry) return `not in catalogue: no entry titled '${c.name}'`
    if (c.attribute === 'owner' && c.value !== entry.steward) {
      return `differs: ${entry.key} has steward '${entry.steward}', candidate says owner '${c.value}'`
    }
    return `agrees with ${entry.key}`
  }
  const from = lookup(c.from)
  const to = lookup(c.to)
  if (!from || !to) {
    return `unresolved: no catalogue entry titled '${!from ? c.from : c.to}'`
  }
  const same = catalogue.relationships.find(r => r.from === from.key && r.to === to.key)
  const reverse = catalogue.relationships.find(r => r.from === to.key && r.to === from.key)
  if (c.title?.startsWith('no longer:')) {
    return same ? `differs: ${same.key} '${same.title}' is still current in the catalogue` : 'agrees: nothing current in the catalogue'
  }
  if (same) return same.title === c.title ? `agrees with ${same.key}` : `agrees with ${same.key} (catalogue title '${same.title}')`
  if (reverse) return `reversed: the catalogue has ${reverse.key} from ${c.to} to ${c.from}`
  return `not in catalogue: ${from.key} to ${to.key}`
}

const describe = (c: Candidate) =>
  c.type === 'element'
    ? `${c.name}${c.attribute ? ` ${c.attribute} = ${c.value}` : ''}`
    : `${c.from} -> ${c.to} '${c.title}'`

const problems: string[] = []
const counts = new Map<string, number>()
for (const c of candidates) {
  const quote = document.includes(squash(c.quote)) ? 'quote found' : 'QUOTE NOT FOUND'
  const decision = decisions.find(d => d.candidate === c.id)
  const status = decision?.decision ?? 'pending'
  counts.set(status, (counts.get(status) ?? 0) + 1)
  console.log(`${c.id} ${c.type} ${describe(c)}`)
  console.log(`     ${c.basis}, ${quote}, ${registerCheck(c)}`)
  console.log(`     decision: ${status}${decision ? ` by ${decision.reviewer || '(no reviewer)'}; evidence: ${decision.evidence || '(none)'}` : ''}`)
  if (quote !== 'quote found' && status === 'accepted') problems.push(`${c.id} is accepted but its quote is not in the document`)
  if (status === 'accepted' && (!decision!.reviewer.trim() || !decision!.evidence.trim())) {
    problems.push(`${c.id} is accepted without a named reviewer and an evidence location`)
  }
}
for (const d of decisions) {
  if (!candidates.some(c => c.id === d.candidate)) problems.push(`review names ${d.candidate}, which is not a candidate`)
}

const order = ['accepted', 'rejected', 'deferred', 'pending']
console.log(`${candidates.length} candidates: ${order.map(s => `${counts.get(s) ?? 0} ${s}`).join(', ')}`)
for (const problem of problems) console.error(`problem: ${problem}`)
process.exit(problems.length === 0 ? 0 : 1)
