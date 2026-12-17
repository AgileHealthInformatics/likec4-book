// scripts/catalogue/build.ts
// Turns checked catalogue records into a LikeC4 model in memory, using the
// Builder from the likec4 package. Nothing is written to disk here.

import { Builder } from 'likec4/model/builder'
import type { ElementRecord, RelationshipRecord } from './contract.ts'

// The vocabulary repeats the Fenmoor glossary (ch05/glossary.md). The colour
// is declared so that every tool draws external systems alike.
const specification = Builder.specification({
  elements: {
    system: {},
    external: { style: { color: 'muted' } },
  },
  relationships: {
    sends: {},
  },
  metadataKeys: ['key', 'steward', 'source', 'sourceRevision'],
})

// revisions maps each element key to the source revision in which its record
// last changed (see generate-catalogue.ts).
export function buildCatalogue(
  elements: ElementRecord[],
  relationships: RelationshipRecord[],
  source: string,
  revisions: Map<string, string>,
) {
  const idOf = new Map(elements.map(record => [record.key, record.id]))
  return specification.model((helpers, add) => {
    // The typed builder checks identifiers that are written in the code.
    // Catalogue identifiers arrive at run time, so the helpers are used
    // through a looser type here. checkCatalogue has already checked them.
    const { system, external, rel } = helpers as unknown as Record<'system' | 'external' | 'rel', Loose>
    const addAll = add as unknown as Loose
    return addAll(
      ...elements.map(record =>
        (record.kind === 'external' ? external : system)(record.id, {
          title: record.title,
          description: record.description,
          metadata: {
            key: record.key,
            steward: record.steward,
            source,
            sourceRevision: revisions.get(record.key) ?? 'unknown',
          },
        }),
      ),
      ...relationships.map(record =>
        rel(idOf.get(record.from), idOf.get(record.to), {
          kind: record.kind,
          title: record.title,
          metadata: { key: record.key },
        }),
      ),
    )
  })
}

type Loose = (...args: any[]) => any
