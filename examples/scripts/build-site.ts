// scripts/build-site.ts
// Example 10.3. Builds the LikeC4 site for one workspace beside a stand-in
// for Fenmoor's handbook, and writes a build record that says which model
// revision the site was built from.
//
// Usage:  node scripts/build-site.ts <workspace> <output folder> [base path]
//         The base path is where the site will be served from, '/' by default.
//         For a GitHub Pages project site use '/<repository name>/'.
// Writes: <output>/index.html          stand-in handbook page (fictional)
//         <output>/model/              the LikeC4 site
//         <output>/build-record.json   what was built, from what, and when
// Exit:   0 on success, 1 if the workspace has errors or the build fails.

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fail, openWorkspace, sourceFingerprint } from './load.ts'

const [workspace, output, basePath = '/'] = process.argv.slice(2)
if (!workspace || !output) fail('Usage: node scripts/build-site.ts <workspace> <output folder> [base path]')
if (!basePath.startsWith('/') || !basePath.endsWith('/')) fail('The base path must start and end with /')

// Refuse to build from a workspace with errors, and list its views for the
// links on the handbook page.
const likec4 = await openWorkspace(workspace)
const model = await likec4.computedModel()
const views = [...model.views()].map(view => ({ id: view.id, title: view.title ?? view.id }))
likec4.dispose()
const revision = sourceFingerprint(workspace)

// Start from an empty folder so that nothing from an earlier build survives.
rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })

// Hash history puts the view in the part of the address after '#', so a
// static host needs no special handling of deep links to a view.
const command = `npx likec4 build "${workspace}" -o "${join(output, 'model')}" --base ${basePath}model/ --use-hash-history`
const result = spawnSync(command, { shell: true, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } })
if (result.status !== 0) fail(`The LikeC4 build failed:\n${result.stdout}\n${result.stderr}`)

// The commit is known in GitHub Actions. Elsewhere ask git, and say so
// plainly if neither can tell.
function commit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA
  const git = spawnSync('git rev-parse HEAD', { shell: true, encoding: 'utf8' })
  return git.status === 0 ? git.stdout.trim() : 'not recorded'
}
const likec4Version: string = JSON.parse(readFileSync('node_modules/likec4/package.json', 'utf8')).version
const record = {
  workspace,
  modelRevision: revision,
  commit: commit(),
  likec4: likec4Version,
  node: process.version,
  basePath,
  builtAt: new Date().toISOString(),
}
writeFileSync(join(output, 'build-record.json'), JSON.stringify(record, null, 2) + '\n')

// A stand-in for the handbook's own pages. The real handbook is a Quarto
// site. This page only shows where the model sits beside it and which
// revision a reader is looking at.
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const links = views
  .map(v => `      <li><a href="model/#/view/${encodeURIComponent(v.id)}/">${escape(v.title)}</a></li>`)
  .join('\n')
writeFileSync(join(output, 'index.html'), `<!DOCTYPE html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Digital Services Handbook: architecture</title>
  </head>
  <body>
    <p><strong>Fictional example.</strong> Fenmoor Community Health is not a real organisation.</p>
    <h1>Digital Services Handbook: architecture</h1>
    <p>Architecture model revision <code id="model-revision">${revision}</code>,
       built from <code>${escape(workspace)}</code>.
       <a href="build-record.json">Build record</a>.</p>
    <ul>
${links}
    </ul>
  </body>
</html>
`)

console.log(`Built ${workspace} at model revision ${revision} into ${output}`)
console.log(`${views.length} views linked from ${join(output, 'index.html')}`)
