// scripts/ci.ts
// Chapter 10. Runs the checks that guard publication, in the same order on
// your computer and in GitHub Actions, and keeps the full output of each
// step in the reports folder so that a reviewer can read why a run failed.
//
// Usage:  node scripts/ci.ts
// Writes: reports/NN-<step>.log for every step, reports/summary.md,
//         and, if every check passes, the site folder from scripts/build-site.ts
// Exit:   0 when every step passes, 1 otherwise.
//
// All checks run even after one fails, so that a reviewer sees every problem
// in one report. The build runs only when every check has passed, so that a
// revision that fails a check never produces a site that could be published.

import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

type Step = { name: string; command: string; env?: Record<string, string> }

// Each command is a single string run by the shell, so that npx resolves the
// same way on Windows, macOS and Linux.
const checks: Step[] = [
  { name: 'typecheck', command: 'npx tsc -p .' },
  { name: 'validate-fenmoor', command: 'npx likec4 validate fenmoor' },
  { name: 'validate-ch04', command: 'npx likec4 validate ch04' },
  { name: 'validate-ch05', command: 'npx likec4 validate ch05' },
  { name: 'validate-ch07', command: 'npx likec4 validate ch07' },
  { name: 'format-ch05', command: 'npx likec4 format --check ch05' },
  { name: 'format-ch07', command: 'npx likec4 format --check ch07' },
  { name: 'policy-ch05', command: 'npx vitest run', env: { WORKSPACE: 'ch05' } },
  { name: 'policy-ch07', command: 'npx vitest run', env: { WORKSPACE: 'ch07' } },
  { name: 'keys-ch05', command: 'node scripts/check-keys.ts ch05' },
  { name: 'generated-ch07', command: 'node scripts/generate-catalogue.ts ch07/records/catalogue.json ch07 --check' },
]
const builds: Step[] = [
  { name: 'build-site', command: 'node scripts/build-site.ts ch05 site' },
  { name: 'check-site', command: 'node scripts/check-site.ts site ch05' },
]

// Start each run with an empty reports folder, so that an old log can never
// be mistaken for the result of this run.
const reports = 'reports'
rmSync(reports, { recursive: true, force: true })
mkdirSync(reports)

type Result = { step: Step; status: 'passed' | 'failed' | 'not run'; seconds: number; log: string }
const results: Result[] = []
let number = 0

function run(step: Step): Result {
  number += 1
  const log = `${String(number).padStart(2, '0')}-${step.name}.log`
  const started = Date.now()
  const outcome = spawnSync(step.command, {
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, ...step.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  })
  const seconds = (Date.now() - started) / 1000
  const status = outcome.status === 0 ? 'passed' : 'failed'
  const env = step.env ? Object.entries(step.env).map(([k, v]) => `${k}=${v} `).join('') : ''
  writeFileSync(join(reports, log), [
    `$ ${env}${step.command}`,
    `exit code: ${outcome.status ?? outcome.signal}`,
    '',
    outcome.stdout ?? '',
    outcome.stderr ?? '',
  ].join('\n'))
  console.log(`${status === 'passed' ? 'pass' : 'FAIL'}  ${step.name}  (${seconds.toFixed(1)} s)`)
  return { step, status, seconds, log }
}

for (const step of checks) results.push(run(step))
const checksPassed = results.every(r => r.status === 'passed')
// A build step runs only if every step before it passed.
for (const step of builds) {
  const clear = checksPassed && results.every(r => r.status === 'passed')
  results.push(clear ? run(step) : { step, status: 'not run', seconds: 0, log: '' })
}

const failed = results.filter(r => r.status === 'failed')
const notRun = results.filter(r => r.status === 'not run')
const verdict = failed.length === 0
  ? 'Every step passed.'
  : `${failed.length} step(s) failed and ${notRun.length} were not run. Read the log of the first failed step first.`
const summary = [
  '# Architecture checks',
  '',
  '| Step | Result | Seconds | Log |',
  '|---|---|---|---|',
  ...results.map(r => `| ${r.step.name} | ${r.status} | ${r.seconds.toFixed(1)} | ${r.log} |`),
  '',
  verdict,
  '',
]
writeFileSync(join(reports, 'summary.md'), summary.join('\n'))
console.log(verdict)
process.exit(failed.length === 0 ? 0 : 1)
