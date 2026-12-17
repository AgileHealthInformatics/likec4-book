// scripts/propose-metadata.ts
// Example 8.1. Selects elements, filters them and proposes a metadata change
// as a list of line edits. Writes the proposal file only. Never changes the
// model source.
//
// Usage:  node scripts/propose-metadata.ts <workspace> <change.json> <proposal.json>
// Exit:   0 when a proposal (possibly empty) is written, 1 on any problem.

import { readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fail, metadataText, openWorkspace, sourceFingerprint } from './load.ts'

type ChangeRequest = {
  id: string
  description: string
  select: { kind: string; metadata: Record<string, string>; stewardIn: string[] }
  set: Record<string, string>
}

export type LineEdit = {
  key: string // durable key of the element, or its identifier if it has none
  element: string
  file: string // relative to the current folder
  line: number // as shown in an editor, counted from 1
  before: string
  after: string
}

const [workspace, changePath, proposalPath] = process.argv.slice(2)
if (!workspace || !changePath || !proposalPath) {
  fail('Usage: node scripts/propose-metadata.ts <workspace> <change.json> <proposal.json>')
}
const change: ChangeRequest = JSON.parse(readFileSync(changePath, 'utf8'))
const likec4 = await openWorkspace(workspace)
const model = await likec4.computedModel()

// 1. Select by kind. 2. Filter by current metadata values and steward.
const selected = [...model.elements()].filter(element =>
  element.kind === change.select.kind &&
  Object.entries(change.select.metadata).every(([name, value]) => metadataText(element, name) === value) &&
  change.select.stewardIn.includes(metadataText(element, 'steward') ?? ''))

// 3. Propose. For each selected element, find the metadata line to change
// inside the element's own metadata block, using the location LikeC4 reports.
const edits: LineEdit[] = []
const problems: string[] = []
for (const element of selected) {
  const block = likec4.languageServices.locate({ element: element.id, property: 'metadata' })
  if (!block) {
    problems.push(`${element.id}: no metadata block`)
    continue
  }
  const file = fileURLToPath(block.uri)
  const lines = readFileSync(file, 'utf8').split('\n')
  for (const [name, value] of Object.entries(change.set)) {
    const pattern = new RegExp(`^(\\s*${name}\\s+)'([^']*)'\\s*$`)
    let found = false
    for (let i = block.range.start.line; i <= block.range.end.line; i++) {
      const match = lines[i]!.match(pattern)
      if (!match) continue
      found = true
      const after = `${match[1]}'${value}'`
      if (after !== lines[i]) {
        edits.push({
          key: metadataText(element, 'key') ?? element.id,
          element: element.id,
          file: relative(process.cwd(), file),
          line: i + 1,
          before: lines[i]!,
          after,
        })
      }
    }
    // Adding a new line is a different kind of change. Report it instead.
    if (!found) problems.push(`${element.id}: no '${name}' line in its metadata block`)
  }
}

edits.sort((a, b) => a.key.localeCompare(b.key) || a.line - b.line)
const proposal = {
  change: change.id,
  description: change.description,
  workspace,
  // A fingerprint of every source file. Approval is valid for this exact baseline.
  baselineRevision: sourceFingerprint(workspace),
  edits,
  approval: { approvedBy: null, approvedOn: null },
}
likec4.dispose()

writeFileSync(proposalPath, JSON.stringify(proposal, null, 2) + '\n')

console.log(`Change ${change.id}: ${selected.length} selected, ${edits.length} edit(s) proposed`)
for (const edit of edits) {
  console.log(`  ${edit.key} ${edit.element} ${edit.file}:${edit.line}`)
  console.log(`    - ${edit.before.trim()}`)
  console.log(`    + ${edit.after.trim()}`)
}
for (const problem of problems) console.error(`  not proposed: ${problem}`)
console.log(`Proposal written to ${proposalPath}. No model file was changed.`)
