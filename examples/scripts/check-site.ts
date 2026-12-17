// scripts/check-site.ts
// Example 10.3. Checks a built site before release. Confirms that the
// revision a reader sees matches the build record and the source, that no
// metadata outside the agreed list was published, and that no text in the
// site reveals a local folder or network share.
//
// Usage:  node scripts/check-site.ts <site folder> <workspace>
// Reads:  <site>/build-record.json, <site>/index.html, every text file in
//         the site, and rules/publication.json
// Exit:   0 when every check passes, 1 otherwise.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { fail, loadModel, sourceFingerprint } from './load.ts'

const [site, workspace] = process.argv.slice(2)
if (!site || !workspace) fail('Usage: node scripts/check-site.ts <site folder> <workspace>')

type Rules = {
  publishableMetadata: Record<string, string>
  forbiddenText: { pattern: string; reason: string }[]
}
const rules: Rules = JSON.parse(readFileSync('rules/publication.json', 'utf8'))
const problems: string[] = []

// 1. The revision shown to readers, the build record and the source agree.
const record = JSON.parse(readFileSync(join(site, 'build-record.json'), 'utf8'))
const shown = readFileSync(join(site, 'index.html'), 'utf8').match(/id="model-revision">([^<]+)</)?.[1]
const source = sourceFingerprint(workspace)
console.log(`Revision shown on the page: ${shown ?? 'none'}`)
console.log(`Revision in the build record: ${record.modelRevision} (commit ${record.commit})`)
console.log(`Revision of ${workspace} now: ${source}`)
if (shown !== record.modelRevision) problems.push('The page shows a different revision from the build record')
if (record.workspace !== workspace) problems.push(`The site was built from ${record.workspace}, not ${workspace}`)
else if (record.modelRevision !== source) problems.push(`The source has changed since the site was built`)

// Every text file in the site, read once.
function textFiles(folder: string): string[] {
  return readdirSync(folder).flatMap(name => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return textFiles(path)
    return ['.html', '.js', '.css', '.json', '.txt', '.svg'].includes(extname(name)) ? [path] : []
  })
}
const files = textFiles(site).map(path => ({ path, text: readFileSync(path, 'utf8') }))
console.log(`Text files scanned: ${files.length}`)

// 2. Metadata. The LikeC4 build includes every metadata value in the site,
// so a key that is not on the agreed list must not be in the model that is
// published. Report each one, and whether its value can be found in the site.
const model = await loadModel(workspace)
for (const element of model.elements()) {
  for (const [name, value] of Object.entries(element.getMetadata())) {
    if (name in rules.publishableMetadata) continue
    const found = files.some(f => f.text.includes(String(value)))
    problems.push(`${element.id} metadata '${name}' is not on the publication list` +
      (found ? ' and its value is in the site' : ''))
  }
}

// 3. Text that reveals where the site was built or where files are kept.
for (const { pattern, reason } of rules.forbiddenText) {
  const expression = new RegExp(pattern)
  for (const file of files) {
    const match = file.text.match(expression)
    if (match) problems.push(`${relative(site, file.path)} contains ${reason}: ${match[0]}`)
  }
}

for (const problem of problems) console.log(`  problem: ${problem}`)
console.log(problems.length === 0 ? 'The site may be released.' : `${problems.length} problem(s). Do not release this site.`)
process.exit(problems.length === 0 ? 0 : 1)
