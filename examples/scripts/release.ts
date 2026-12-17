// scripts/release.ts
// Example 12.3. Archives a release of one workspace and later checks that
// the archive still reproduces the same model.
//
// Usage:  node scripts/release.ts archive <workspace> <records.json> <release id>
//         node scripts/release.ts reproduce <release folder>
// Writes: archive  -> releases/<release id>/ with a copy of every source file
//                     and release.json (file hashes, model revision, versions)
//         reproduce -> nothing outside a temporary folder that is removed
// Exit:   0 when the archive is written, or when the reproduction matches.
//         1 when anything differs.

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fail, openWorkspace, sourceFingerprint } from './load.ts'

const sha256 = (path: string) =>
  createHash('sha256').update(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')).digest('hex')

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    return entry.isDirectory() ? filesIn(path) : [path]
  }).sort()
}

// The tools that turn records into source. A release records their versions
// and the hashes of the generator's own files, which are not archived because
// the repository's history already keeps them.
const generatorFiles = ['scripts/generate-catalogue.ts', 'scripts/catalogue/contract.ts', 'scripts/catalogue/build.ts']
const versions = () => ({
  likec4: JSON.parse(readFileSync('node_modules/likec4/package.json', 'utf8')).version as string,
  node: process.version,
  packageLock: sha256('package-lock.json'),
  generator: createHash('sha256')
    .update(generatorFiles.map(sha256).join(''))
    .digest('hex'),
})

const [mode, ...args] = process.argv.slice(2)

if (mode === 'archive') {
  const [workspace, recordsPath, id] = args
  if (!workspace || !recordsPath || !id) fail('Usage: node scripts/release.ts archive <workspace> <records.json> <release id>')
  const folder = join('releases', id)
  if (existsSync(folder)) fail(`${folder} already exists. A release is never overwritten.`)
  const likec4 = await openWorkspace(workspace) // refuses a workspace with errors
  likec4.dispose()

  // The archive holds the workspace and the records it was generated from.
  const sources = [...new Set([...filesIn(workspace), join(recordsPath)])].sort()
  for (const file of sources) {
    mkdirSync(join(folder, 'files', dirname(file)), { recursive: true })
    cpSync(file, join(folder, 'files', file))
  }
  const release = {
    release: id,
    workspace,
    records: recordsPath,
    modelRevision: sourceFingerprint(workspace),
    files: Object.fromEntries(sources.map(file => [file.replace(/\\/g, '/'), sha256(file)])),
    versions: versions(),
    archivedAt: new Date().toISOString(),
  }
  writeFileSync(join(folder, 'release.json'), JSON.stringify(release, null, 2) + '\n')
  console.log(`Archived ${workspace} as ${id}: ${sources.length} files, model revision ${release.modelRevision}`)
  console.log(`Written to ${folder}. Keep this folder read-only.`)
} else if (mode === 'reproduce') {
  const [folder] = args
  if (!folder) fail('Usage: node scripts/release.ts reproduce <release folder>')
  const release = JSON.parse(readFileSync(join(folder, 'release.json'), 'utf8'))
  const problems: string[] = []
  console.log(`Release ${release.release}, archived ${release.archivedAt}`)

  // 1. The archived files are the files that were archived.
  for (const [file, hash] of Object.entries(release.files as Record<string, string>)) {
    const path = join(folder, 'files', file)
    if (!existsSync(path)) problems.push(`missing from the archive: ${file}`)
    else if (sha256(path) !== hash) problems.push(`changed since archiving: ${file}`)
  }
  console.log(`Archived files checked: ${Object.keys(release.files).length}`)

  // 2. The tools are the ones the release was made with, or the difference is stated.
  const now = versions()
  for (const name of ['likec4', 'node', 'packageLock', 'generator'] as const) {
    const same = now[name] === release.versions[name]
    console.log(`${name}: ${same ? 'same as at release' : `${release.versions[name]} at release, ${now[name]} now`}`)
  }

  // 3. In a temporary copy, regenerate from the archived records and load the result.
  const scratch = mkdtempSync(join(tmpdir(), 'reproduce-'))
  cpSync(join(folder, 'files'), scratch, { recursive: true })
  const workspace = join(scratch, release.workspace)
  const records = join(scratch, release.records)
  const generate = spawnSync(`node scripts/generate-catalogue.ts "${records}" "${workspace}" --check`, {
    shell: true, encoding: 'utf8',
  })
  console.log(generate.status === 0
    ? 'Generated source: reproduced exactly from the archived records'
    : 'Generated source: differs from what the archived records produce now')
  if (generate.status !== 0) problems.push(`regeneration differs:\n${generate.stderr.trim()}`)
  const revision = sourceFingerprint(workspace)
  console.log(`Model revision: ${revision === release.modelRevision ? 'matches' : 'differs'} (${revision})`)
  if (revision !== release.modelRevision) problems.push('the model revision differs')
  const likec4 = await openWorkspace(workspace)
  likec4.dispose()
  console.log(`Archived workspace loads without errors: ${relative(scratch, workspace)}`)
  rmSync(scratch, { recursive: true, force: true })

  for (const problem of problems) console.error(`problem: ${problem}`)
  console.log(problems.length === 0 ? 'Reproduced.' : 'Not reproduced.')
  process.exit(problems.length === 0 ? 0 : 1)
} else {
  fail('Usage: node scripts/release.ts archive <workspace> <records.json> <release id>\n' +
    '       node scripts/release.ts reproduce <release folder>')
}
