// scripts/serve.ts
// Example 10.3. Serves a built site folder on your own computer so that you
// can look at it before it is published. For local inspection only.
//
// Usage:  node scripts/serve.ts <site folder> [port]
//         Then open http://localhost:8080/ (or the port you chose).
//         Stop it with Ctrl+C.

import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'

const [folder = 'site', port = '8080'] = process.argv.slice(2)
const root = resolve(folder)
if (!existsSync(root)) {
  console.error(`No folder called ${folder}. Run scripts/build-site.ts first.`)
  process.exit(1)
}

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
  let file = normalize(join(root, path))
  // Never serve anything outside the site folder.
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end()
    return
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found')
    console.log(`404 ${path}`)
    return
  }
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
  response.end(readFileSync(file))
}).listen(Number(port), '127.0.0.1', () => {
  console.log(`Serving ${folder} at http://localhost:${port}/  (Ctrl+C to stop)`)
})
