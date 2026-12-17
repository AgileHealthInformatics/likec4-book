// scripts/score-proposal.ts
// Example 11.3. Scores a proposed model against a reviewed reference model.
// Counts facts the proposal loses, facts it adds without support and
// relationships it reverses, each with its denominator, and lists them so
// that a reviewer can judge each one.
//
// Usage:  node scripts/score-proposal.ts <reference workspace> <proposal.json>
// Output: the counts, the items behind each count and the limits of the score.
// Exit:   0 always. The score informs a review. It does not decide one.

import { readFileSync } from 'node:fs'
import { fail, loadModel } from './load.ts'

type Arrow = { from: string; to: string; kind: string; title: string }
type Proposal = { summary: string; elements: string[]; relationships: Arrow[] }

const [referencePath, proposalPath] = process.argv.slice(2)
if (!referencePath || !proposalPath) fail('Usage: node scripts/score-proposal.ts <reference workspace> <proposal.json>')

const model = await loadModel(referencePath)
const proposal: Proposal = JSON.parse(readFileSync(proposalPath, 'utf8'))
const referenceElements = [...model.elements()].map(e => e.id as string)
const reference: Arrow[] = [...model.relationships()].map(r => ({
  from: r.source.id, to: r.target.id, kind: r.kind ?? '', title: r.title ?? '',
}))

const show = (a: Arrow) => `${a.from} -[${a.kind}]-> ${a.to} '${a.title}'`
const sameEnds = (a: Arrow, b: Arrow) => a.from === b.from && a.to === b.to && a.kind === b.kind
const reversed = (a: Arrow, b: Arrow) => a.from === b.to && a.to === b.from && a.kind === b.kind

// Elements.
const droppedElements = referenceElements.filter(id => !proposal.elements.includes(id)).sort()
const newElements = proposal.elements.filter(id => !referenceElements.includes(id)).sort()

// Relationships. A proposed arrow that matches a reference arrow's ends and
// kind is kept, even if its label changed. One with the same kind joining
// the same two elements the other way round is reversed. Each reference
// arrow can account for one proposed arrow only. Anything else is an addition.
const kept: [Arrow, Arrow][] = []
const reversals: [Arrow, Arrow][] = []
const additions: Arrow[] = []
const accounted = new Set<Arrow>()
const unmatched: Arrow[] = []
for (const p of proposal.relationships) {
  const match = reference.find(r => !accounted.has(r) && sameEnds(r, p))
  if (match) { kept.push([match, p]); accounted.add(match) } else unmatched.push(p)
}
for (const p of unmatched) {
  const back = reference.find(r => !accounted.has(r) && reversed(r, p))
  if (back) { reversals.push([back, p]); accounted.add(back) } else additions.push(p)
}
const missing = reference.filter(r => !accounted.has(r))
const relabelled = kept.filter(([r, p]) => r.title !== p.title)

const line = (label: string, count: number, total: number) => console.log(`${label}: ${count} of ${total}`)
console.log(`Proposal: ${proposal.summary}`)
line('Reference elements missing from the proposal', droppedElements.length, referenceElements.length)
for (const id of droppedElements) console.log(`  ${id}`)
line('Proposed elements not in the reference', newElements.length, proposal.elements.length)
for (const id of newElements) console.log(`  ${id}`)
line('Reference relationships missing from the proposal', missing.length, reference.length)
for (const r of missing) {
  const cause = droppedElements.includes(r.from) || droppedElements.includes(r.to) ? '  (an endpoint was dropped)' : ''
  console.log(`  ${show(r)}${cause}`)
}
line('Reference relationships reversed in the proposal', reversals.length, reference.length)
for (const [r, p] of reversals) console.log(`  ${show(r)}  became  ${show(p)}`)
line('Proposed relationships with no support in the reference', additions.length, proposal.relationships.length)
for (const a of additions) console.log(`  ${show(a)}`)
line('Kept relationships with a changed label', relabelled.length, kept.length)
for (const [r, p] of relabelled) console.log(`  ${show(r)}  now  '${p.title}'`)

console.log('Limits: one proposal scored against one reference model. The reference is reviewed, not proven.')
console.log('A missing or added fact may be a deliberate improvement. A person decides which.')
