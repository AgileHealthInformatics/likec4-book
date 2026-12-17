// scripts/ea-to-records.ts
// Example 12.1. Turns an export of one Enterprise Architect package into
// records that meet the Chapter 7 exchange contract. Every element and
// connector receives one outcome from the mapping register: mapped,
// excluded with a reason, or reported for review. Nothing is written back
// to EA, and EA is not needed to run this.
//
// Usage:  node scripts/ea-to-records.ts <ea-export.json> <mapping-register.json> <crosswalk.json> <records.json>
// Writes: the records file only. Generate model source from it with
//         scripts/generate-catalogue.ts, exactly as in Chapter 7.
// Exit:   0 when every item has an outcome, 1 otherwise.

import { writeFileSync, readFileSync } from 'node:fs'
import type { Catalogue, ElementRecord, RelationshipRecord } from './catalogue/contract.ts'
import { fail } from './load.ts'

type EaElement = {
  ElementGUID: string; Name: string; Type: string; Stereotype: string; Status: string; Notes: string
  TaggedValues: Record<string, string>
}
type EaConnector = {
  ConnectorGUID: string; Name: string; Type: string; Stereotype: string; Direction: string
  ClientGUID: string; SupplierGUID: string; TaggedValues: Record<string, string>
}
type Entry = {
  id: string; for: 'element' | 'connector'; type: string; stereotype: string
  action: 'map' | 'exclude' | 'review'; target?: string; reason?: string; reviewer: string
}

const [exportPath, registerPath, crosswalkPath, recordsPath] = process.argv.slice(2)
if (!exportPath || !registerPath || !crosswalkPath || !recordsPath) {
  fail('Usage: node scripts/ea-to-records.ts <ea-export.json> <mapping-register.json> <crosswalk.json> <records.json>')
}
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const ea: { package: { Name: string }; exportedOn: string; elements: EaElement[]; connectors: EaConnector[] } = read(exportPath)
const register: { entries: Entry[] } = read(registerPath)
const identifiers: Record<string, string> = read(crosswalkPath).identifiers

const ruleFor = (kind: Entry['for'], item: { Type: string; Stereotype: string }) =>
  register.entries.find(e => e.for === kind && e.type === item.Type && e.stereotype === (item.Stereotype ?? ''))

type Outcome = { item: string; name: string; outcome: 'mapped' | 'excluded' | 'review'; detail: string }
const outcomes: Outcome[] = []
const elements: ElementRecord[] = []
const relationships: RelationshipRecord[] = []
const keyOfGuid = new Map<string, string>() // GUID of a mapped element -> register key
const nameOfGuid = new Map(ea.elements.map(e => [e.ElementGUID, e.Name]))
// The last four characters of a GUID are enough to find the item in this export.
const short = (guid: string) => guid.slice(-5, -1)

// Elements.
for (const element of ea.elements) {
  const item = `element ${short(element.ElementGUID)}`
  const rule = ruleFor('element', element)
  const record = (outcome: Outcome['outcome'], detail: string) => outcomes.push({ item, name: element.Name, outcome, detail })
  if (!rule) { record('review', `no register entry for ${element.Type} «${element.Stereotype}»`); continue }
  if (rule.action === 'exclude') { record('excluded', `${rule.id}: ${rule.reason}`); continue }
  if (rule.action === 'review') { record('review', `${rule.id}: ${rule.reason}`); continue }
  const key = element.TaggedValues.RegisterKey
  if (!key) { record('review', `${rule.id}: no RegisterKey, so it has no durable identity`); continue }
  const id = identifiers[key]
  if (!id) { record('review', `${rule.id}: no agreed LikeC4 identifier for ${key} in the crosswalk`); continue }
  elements.push({
    key,
    id,
    kind: key.startsWith('FEN-SUP-') ? 'external' : 'system',
    title: element.Name,
    description: element.Notes,
    steward: element.TaggedValues.Steward ?? '',
    status: ['Approved', 'Implemented'].includes(element.Status) ? 'approved' : 'draft',
  })
  keyOfGuid.set(element.ElementGUID, key)
  record('mapped', `${rule.id}: ${key} as ${id}${element.Status === 'Approved' || element.Status === 'Implemented' ? '' : ` (status ${element.Status}, so draft)`}`)
}

// Connectors. A mapped connector keeps EA's direction: the client end is the
// source and the supplier end is the target.
for (const connector of ea.connectors) {
  const ends = `${nameOfGuid.get(connector.ClientGUID) ?? connector.ClientGUID} to ${nameOfGuid.get(connector.SupplierGUID) ?? connector.SupplierGUID}`
  const item = `connector ${short(connector.ConnectorGUID)}`
  const name = `${connector.Type} «${connector.Stereotype}» ${ends}`
  const rule = ruleFor('connector', connector)
  const record = (outcome: Outcome['outcome'], detail: string) => outcomes.push({ item, name, outcome, detail })
  if (!rule) { record('review', `no register entry for ${connector.Type} «${connector.Stereotype}»`); continue }
  if (rule.action === 'exclude') { record('excluded', `${rule.id}: ${rule.reason}`); continue }
  if (rule.action === 'review') { record('review', `${rule.id}: ${rule.reason}`); continue }
  const from = keyOfGuid.get(connector.ClientGUID)
  const to = keyOfGuid.get(connector.SupplierGUID)
  const key = connector.TaggedValues.RegisterKey
  if (!from || !to) { record('review', `${rule.id}: ${!from ? 'source' : 'target'} element was not mapped`); continue }
  if (!key) { record('review', `${rule.id}: no RegisterKey`); continue }
  if (connector.Direction !== 'Source -> Destination') { record('review', `${rule.id}: direction is ${connector.Direction}`); continue }
  relationships.push({ key, from, to, kind: rule.target!, title: connector.Name, status: 'approved' })
  record('mapped', `${rule.id}: ${key} ${from} -[${rule.target}]-> ${to}`)
}

const catalogue: Catalogue = {
  source: `EA package ${ea.package.Name}`,
  sourceRevision: ea.exportedOn,
  elements,
  relationships,
}
writeFileSync(recordsPath, JSON.stringify(catalogue, null, 2) + '\n')

for (const o of outcomes) console.log(`${o.item}  ${o.outcome.padEnd(8)}  ${o.name}\n    ${o.detail}`)
const total = ea.elements.length + ea.connectors.length
const count = (outcome: string) => outcomes.filter(o => o.outcome === outcome).length
console.log(`${total} items: ${count('mapped')} mapped, ${count('excluded')} excluded, ${count('review')} for review`)
console.log(`Records written to ${recordsPath}. Nothing was written to EA.`)
if (outcomes.length !== total) fail('Some items received no outcome. This is a fault in the script.')
