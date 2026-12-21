import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { createLobby } from './lobby.js'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
}
export async function serve(dir, port = 0, settings = {}) {
  const lobby = createLobby(dir, settings)
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 8192 })
  const allowed = (req) => ['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)
  const server = http.createServer((req, res) => {
    if (!allowed(req) || req.method !== 'GET') return res.writeHead(403).end()
    const pathname = req.url.split('?')[0]
    const file = pathname === '/' ? 'index.html' : pathname.slice(1)
    if (!/^(assets\/)?[\w.-]+$/.test(file) || !types[path.extname(file)]) return res.writeHead(404).end()
    fs.readFile(path.join(dist, file), (err, buf) => {
      if (err) return res.writeHead(404).end()
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)],
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://" +
          req.headers.host +
          "; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"
      })
      res.end(buf)
    })
  })
  server.on('upgrade', (req, socket, head) => {
    if (!allowed(req) || req.url !== '/ws' || req.headers.origin !== 'http://' + req.headers.host)
      return socket.destroy()
    sockets.handleUpgrade(req, socket, head, lobby.attach)
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  port = server.address().port
  return {
    url: 'http://127.0.0.1:' + port,
    close() {
      lobby.stop()
      for (const ws of sockets.clients) ws.terminate()
      sockets.close()
      server.close()
    }
  }
}
