// scripts/quality.ts
// Chapter 9. Reports a few quality measures, each with its numerator,
// denominator and the identifiers that fall short. Measures inform review.
// They are not rules and they never fail the run.
//
// Usage:  node scripts/quality.ts <workspace>

import { loadModel, metadataText } from './load.ts'

const workspace = process.argv[2] ?? 'ch05'
const model = await loadModel(workspace)
const elements = [...model.elements()]
const keyed = elements.filter(e => e.kind === 'system' || e.kind === 'external')

type Element = (typeof elements)[number]

function measure(name: string, population: Element[], passes: (e: Element) => boolean) {
  const short = population.filter(e => !passes(e)).map(e => e.id).sort()
  const count = population.length - short.length
  console.log(`${name}: ${count} of ${population.length}`)
  if (short.length > 0) console.log(`  not yet: ${short.join(', ')}`)
}

measure('Elements with a description', elements, e => (e.description.text ?? '').trim() !== '')
measure('Keyed elements with a named steward', keyed, e => !!metadataText(e, 'steward'))
measure('Keyed elements with a review date (not unknown)', keyed,
  e => /^\d{4}-\d{2}-\d{2}$/.test(metadataText(e, 'reviewed') ?? ''))
measure('Keyed elements with a known source revision', keyed,
  e => (metadataText(e, 'sourceRevision') ?? 'unknown') !== 'unknown')
