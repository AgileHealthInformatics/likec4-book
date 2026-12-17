// tests/policy.test.ts
// Examples 9.2 and 9.3. Checks a workspace against the Fenmoor rules in
// rules/fenmoor-rules.json. Each failure message starts with the rule id.
//
// Usage:  npx vitest run                         (checks ch05)
//         WORKSPACE=<folder> npx vitest run      (Linux and macOS shells)
//         $env:WORKSPACE='<folder>'; npx vitest run   (PowerShell)
//
// The tests read declarations. Passing them says nothing about the systems
// the model describes.

import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, test } from 'vitest'
import { LikeC4 } from 'likec4'

const workspace = process.env.WORKSPACE ?? 'ch05'
const matrix: { rules: { kind: string; sources: string[]; targets: string[] }[] } =
  JSON.parse(readFileSync('ch05/relationship-rules.json', 'utf8'))

// Loaded once for all tests. A language error fails here, before any policy
// test runs, so a policy failure always refers to a valid model.
let model: Awaited<ReturnType<LikeC4['computedModel']>>
beforeAll(async () => {
  const likec4 = await LikeC4.fromWorkspace(workspace, { printErrors: false })
  const errors = likec4.getErrors().map(e => `${e.sourceFsPath}:${e.line + 1} ${e.message}`)
  expect(errors, `language errors in ${workspace}`).toEqual([])
  model = await likec4.computedModel()
  likec4.dispose()
  expect([...model.elements()].length, `no elements in ${workspace}`).toBeGreaterThan(0)
})

const describeRelationship = (r: { source: { id: string }; target: { id: string }; kind: string | null; title: string | null }) =>
  `${r.source.id} -[${r.kind ?? ''}]-> ${r.target.id} '${r.title ?? ''}'`

describe(`Fenmoor rules for ${workspace}`, () => {
  test('FEN-R-02 every relationship declares a kind', () => {
    const missing = [...model.relationships()]
      .filter(r => !r.kind)
      .map(r => `FEN-R-02 ${describeRelationship(r)}: no relationship kind`)
    expect(missing).toEqual([])
  })

  test('FEN-R-01 relationship endpoints follow the relationship rules', () => {
    const violations: string[] = []
    for (const r of model.relationships()) {
      if (!r.kind) continue // reported by FEN-R-02
      const rule = matrix.rules.find(m => m.kind === r.kind)
      if (!rule) {
        violations.push(`FEN-R-01 ${describeRelationship(r)}: kind '${r.kind}' has no rule`)
        continue
      }
      if (!rule.sources.includes(r.source.kind)) {
        violations.push(`FEN-R-01 ${describeRelationship(r)}: source kind '${r.source.kind}' not permitted for '${r.kind}' (allowed: ${rule.sources.join(', ')})`)
      }
      if (!rule.targets.includes(r.target.kind)) {
        violations.push(`FEN-R-01 ${describeRelationship(r)}: target kind '${r.target.kind}' not permitted for '${r.kind}' (allowed: ${rule.targets.join(', ')})`)
      }
    }
    expect(violations).toEqual([])
  })

  test('FEN-R-03 register keys are present and unique', () => {
    const problems: string[] = []
    const holders = new Map<string, string[]>()
    for (const e of model.elements()) {
      if (e.kind !== 'system' && e.kind !== 'external') continue
      const key = e.getMetadata()['key']
      if (typeof key !== 'string') {
        problems.push(`FEN-R-03 ${e.id}: no key`)
        continue
      }
      holders.set(key, [...(holders.get(key) ?? []), e.id])
    }
    for (const [key, ids] of holders) if (ids.length > 1) problems.push(`FEN-R-03 ${key}: used by ${ids.join(', ')}`)
    expect(problems).toEqual([])
  })
})
