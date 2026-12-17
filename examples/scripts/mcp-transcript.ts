// scripts/mcp-transcript.ts
// Example 11.2. Talks to the LikeC4 MCP server the way an AI client would,
// and saves every message in both directions, so that you can see exactly
// what model data would reach the client.
//
// Usage:  node scripts/mcp-transcript.ts <workspace> <transcript.json>
// Starts: npx likec4 mcp --stdio --read-only <workspace>
//         The server is stopped when the script ends.
// Writes: the transcript file only.

import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fail } from './load.ts'

const [workspace, transcriptPath] = process.argv.slice(2)
if (!workspace || !transcriptPath) fail('Usage: node scripts/mcp-transcript.ts <workspace> <transcript.json>')

// --read-only keeps the server from offering tools that change files.
const server = spawn(`npx likec4 mcp --stdio --read-only "${workspace}"`, {
  shell: true,
  stdio: ['pipe', 'pipe', 'ignore'],
})
type Message = { jsonrpc: '2.0'; id?: number; method?: string; params?: unknown; result?: any; error?: unknown }
const transcript: { direction: 'client to server' | 'server to client'; message: Message }[] = []
const waiting = new Map<number, (message: Message) => void>()

// The stdio transport carries one JSON-RPC message per line.
createInterface({ input: server.stdout! }).on('line', line => {
  if (!line.trim().startsWith('{')) return
  const message: Message = JSON.parse(line)
  transcript.push({ direction: 'server to client', message })
  if (message.id !== undefined) waiting.get(message.id)?.(message)
})

let nextId = 1
function send(method: string, params: unknown, notification = false): Promise<Message> {
  const message: Message = notification ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: nextId++, method, params }
  transcript.push({ direction: 'client to server', message })
  server.stdin!.write(JSON.stringify(message) + '\n')
  if (notification) return Promise.resolve(message)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No answer to ${method} within 60 seconds`)), 60_000)
    waiting.set(message.id!, answer => {
      clearTimeout(timer)
      resolve(answer)
    })
  })
}

try {
  const init = await send('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'fenmoor-transcript', version: '1.0.0' },
  })
  console.log(`Server: ${init.result.serverInfo.name} ${init.result.serverInfo.version}`)
  await send('notifications/initialized', {}, true)

  const list = await send('tools/list', {})
  const tools: { name: string; annotations?: { readOnlyHint?: boolean } }[] = list.result.tools
  console.log(`Tools offered: ${tools.length}`)
  console.log(`  ${tools.map(t => t.name).sort().join(', ')}`)

  const element = await send('tools/call', { name: 'read-element', arguments: { id: 'survey' } })
  const query = await send('tools/call', {
    name: 'query-incomers-graph',
    arguments: { elementId: 'handbook.site' },
  })
  for (const [label, answer] of [['read-element survey', element], ['query-incomers-graph handbook.site', query]] as const) {
    // LikeC4 returns its answer as structured content, which the client
    // passes to the AI model as it is.
    const data = answer.result?.structuredContent ?? answer.result?.content ?? answer.error
    console.log(`${label}: ${JSON.stringify(data).length} characters of JSON${answer.result?.isError ? ' (tool reported an error)' : ''}`)
  }
} finally {
  server.kill()
}

writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2) + '\n')
console.log(`${transcript.length} messages saved to ${transcriptPath}`)

// Look for anything that reveals where the files are on this computer.
const here = process.cwd()
const all = JSON.stringify(transcript)
const escapedHere = JSON.stringify(here).slice(1, -1)
console.log(all.includes(escapedHere)
  ? `The transcript contains the local folder path ${here}`
  : 'The transcript contains no local folder path')
