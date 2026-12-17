// scripts/apply-proposal.ts
// Example 8.2. Applies an approved proposal to the workspace it was made for,
// or with --rollback restores the baseline and verifies the restoration.
//
// Usage:  node scripts/apply-proposal.ts <proposal.json> [--rollback]
// Writes: the model files named in the proposal, and <proposal>.receipt.json
// Exit:   0 on success, 1 if the proposal is unapproved, stale or does not fit.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fail, openWorkspace, sourceFingerprint } from './load.ts'
import type { LineEdit } from './propose-metadata.ts'

type Proposal = {
  change: string
  workspace: string
  baselineRevision: string
  edits: LineEdit[]
  approval: { approvedBy: string | null; approvedOn: string | null }
}

const args = process.argv.slice(2)
const rollback = args.includes('--rollback')
const proposalPath = args.find(a => a !== '--rollback')
if (!proposalPath) fail('Usage: node scripts/apply-proposal.ts <proposal.json> [--rollback]')
const proposal: Proposal = JSON.parse(readFileSync(proposalPath, 'utf8'))
const receiptPath = proposalPath.replace(/\.json$/, '') + '.receipt.json'

// Fingerprint the workspace after confirming that it loads without errors.
async function revisionOf(workspace: string) {
  const likec4 = await openWorkspace(workspace)
  likec4.dispose()
  return sourceFingerprint(workspace)
}

// Replace lines only if every line still holds the expected text. Check all
// edits before writing any, so that a mismatch leaves every file untouched.
function replaceLines(edits: LineEdit[], from: 'before' | 'after', to: 'before' | 'after') {
  const files = new Map<string, string[]>()
  for (const edit of edits) {
    if (!files.has(edit.file)) files.set(edit.file, readFileSync(edit.file, 'utf8').split('\n'))
    const current = files.get(edit.file)![edit.line - 1]
    if (current !== edit[from]) fail(`${edit.file}:${edit.line} does not match the proposal. Nothing was written.`)
  }
  for (const edit of edits) files.get(edit.file)![edit.line - 1] = edit[to]
  for (const [file, lines] of files) writeFileSync(file, lines.join('\n'))
}

if (!rollback) {
  if (!proposal.approval.approvedBy || !proposal.approval.approvedOn) {
    fail(`${proposal.change} has not been approved. Record approvedBy and approvedOn in the proposal first.`)
  }
  const current = await revisionOf(proposal.workspace)
  if (current !== proposal.baselineRevision) {
    fail(`The source has changed since ${proposal.change} was proposed, so its approval no longer applies. Propose again.`)
  }
  replaceLines(proposal.edits, 'before', 'after')
  const after = await revisionOf(proposal.workspace) // also confirms the edited model is valid
  writeFileSync(receiptPath, JSON.stringify({ change: proposal.change, revisionBefore: current, revisionAfter: after }, null, 2) + '\n')
  console.log(`Applied ${proposal.edits.length} edit(s) for ${proposal.change}, approved by ${proposal.approval.approvedBy} on ${proposal.approval.approvedOn}.`)
  console.log(`Receipt written to ${receiptPath}.`)
} else {
  if (!existsSync(receiptPath)) fail(`No receipt at ${receiptPath}, so there is nothing to roll back.`)
  const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'))
  if ((await revisionOf(proposal.workspace)) !== receipt.revisionAfter) {
    fail('The source has changed since the proposal was applied. Restore it from version control instead.')
  }
  replaceLines(proposal.edits, 'after', 'before')
  const restored = await revisionOf(proposal.workspace)
  if (restored !== receipt.revisionBefore) fail('Rollback finished but the source does not match the baseline.')
  console.log(`Rolled back ${proposal.change}. The source matches the baseline revision again.`)
}
