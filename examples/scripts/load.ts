// scripts/load.ts
// Shared helper for the scripts from Chapter 5 onwards.
// Loads one LikeC4 workspace, refuses to continue if the source has errors,
// and returns the computed model for read-only queries.
// Tested with likec4 1.62.0 on Node.js 24.24.0.

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { LikeC4 } from 'likec4'

// Print a message and stop with exit code 1. Used for problems the person
// running the script can fix, where a stack trace would only distract.
export function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

// Open a workspace and refuse to continue if it is missing or has errors.
// The caller must call dispose() on the result when it has finished.
// A model with language errors is incomplete, so a query on it could
// silently miss elements. Stop instead and show the errors.
export async function openWorkspace(workspace: string) {
  // A missing folder loads without errors and yields an empty model,
  // so every query would succeed and report nothing.
  if (!existsSync(workspace)) {
    fail(`No folder called ${workspace}. Run the script from the examples folder.`)
  }
  const likec4 = await LikeC4.fromWorkspace(workspace, { printErrors: false })
  if (likec4.hasErrors()) {
    for (const error of likec4.getErrors()) {
      console.error(`${error.sourceFsPath}:${error.line + 1}: ${error.message}`)
    }
    likec4.dispose()
    fail(`The workspace ${workspace} has errors. Fix them before querying.`)
  }
  return likec4
}

// Load the workspace and return its computed model for read-only queries.
export async function loadModel(workspace: string) {
  const likec4 = await openWorkspace(workspace)
  const model = await likec4.computedModel()
  likec4.dispose()
  // An empty folder also loads without errors. Treat it as a mistake.
  if ([...model.elements()].length === 0) {
    fail(`The workspace ${workspace} contains no elements.`)
  }
  return model
}

// Read one metadata value as text. Returns undefined when the key is absent,
// which is different from the recorded value 'unknown'.
export function metadataText(
  element: { getMetadata(): Record<string, unknown> },
  name: string,
): string | undefined {
  const value = element.getMetadata()[name]
  return typeof value === 'string' ? value : undefined
}

// A fingerprint of every LikeC4 source file in the workspace: their paths
// relative to the workspace and their contents. Any edit, addition, removal
// or rename of a source file changes it. Used to tie an approval to the exact
// baseline it was given for (Chapter 8).
export function sourceFingerprint(workspace: string): string {
  const files = (readdirSync(workspace, { recursive: true, encoding: 'utf8' }) as string[])
    .filter(name => name.endsWith('.c4') || name.endsWith('.likec4'))
    .map(name => relative(workspace, join(workspace, name)).split('\\').join('/'))
    .sort()
  const hash = createHash('sha256')
  for (const file of files) {
    hash.update(`${file}\n`).update(readFileSync(join(workspace, file), 'utf8').replace(/\r\n/g, '\n')).update('\n')
  }
  return `${files.length}:${hash.digest('hex').slice(0, 16)}`
}
