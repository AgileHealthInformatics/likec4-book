// scripts/compare-revisions.ts
// Example 8.2. Prints the differences between two revisions of a model,
// matched by durable key. The comparison itself is in compare.ts.
//
// Usage:  node scripts/compare-revisions.ts <before-workspace> <after-workspace>

import { compareRevisions } from './compare.ts'
import { fail } from './load.ts'

const [beforePath, afterPath] = process.argv.slice(2)
if (!beforePath || !afterPath) fail('Usage: node scripts/compare-revisions.ts <before-workspace> <after-workspace>')

const lines = await compareRevisions(beforePath, afterPath)
console.log(lines.length === 0 ? 'No differences.' : lines.join('\n'))
