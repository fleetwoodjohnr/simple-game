import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { createLobby } from './lobby.js'
import * as wifi from './lan.js'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
}
const listen = (server, port, host) =>
  new Promise((resolve, reject) => server.once('error', reject).listen(port, host, resolve))
const addresses = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a.family === 'IPv4')
    .map((a) => a.address)

export async function serve(dir, port = 0, { network = wifi, ...settings } = {}) {
  const lan = { on: false, busy: false }
  const lobby = createLobby(dir, { ...settings, lan, share })
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 8192 })
  // Checking Host stops other websites from reaching the table through DNS tricks.
  const local = (host) => ['127.0.0.1:' + port, 'localhost:' + port].includes(host)
  const nearby = (host = '') => [wifi.HOST, ...addresses()].includes(host.replace(/:\d+$/, ''))
  function site(allowed, remote) {
    const server = http.createServer((req, res) => {
      if (!allowed(req.headers.host) || req.method !== 'GET') return res.writeHead(403).end()
      const pathname = req.url.split('?')[0]
      const file = pathname === '/' ? 'index.html' : pathname.slice(1)
      if (!/^(assets\/)?[\w.-]+$/.test(file) || !types[path.extname(file)])
        return res.writeHead(404).end()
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
      if (
        !allowed(req.headers.host) ||
        req.url !== '/ws' ||
        req.headers.origin !== 'http://' + req.headers.host
      )
        return socket.destroy()
      sockets.handleUpgrade(req, socket, head, (ws) => {
        ws.remote = remote
        lobby.attach(ws)
      })
    })
    return server
  }

  // Phones get their own listener, which exists only while the switch is on.
  const file = path.join(dir, 'settings.json')
  let guests, silence, closed
  async function admit() {
    for (const p of network.ports) {
      const server = site(nearby, true)
      try {
        await listen(server, p, '0.0.0.0')
      } catch {
        continue
      }
      if (closed) return server.close()
      guests = server
      silence = network.announce()
      return
    }
    throw Error('Phones can’t join: another program is using the port.')
  }
  function dismiss() {
    silence?.()
    guests?.close()
    guests = silence = undefined
    for (const ws of sockets.clients) if (ws.remote) ws.terminate()
  }
  // Turn the switch on or off, or with no value just check the address again.
  async function share(on, ask = true) {
    if (closed || lan.busy) return
    const update = (values) => {
      Object.assign(lan, values)
      if (!closed) lobby.broadcast()
    }
    update({ busy: true, error: '' })
    try {
      if (on && !guests) await admit()
      if (on === false) dismiss()
      if (typeof on === 'boolean') {
        update({ on })
        if (ask) {
          fs.writeFileSync(file, JSON.stringify({ phones: on }))
          await (on ? network.allow() : network.disallow())
        }
      }
      if (guests) {
        const [wall, ip] = await Promise.all([network.firewall(), network.addressFor()])
        const at = guests?.address()?.port
        const suffix = at === 80 || wall?.redirected ? '' : ':' + at
        update({
          url: 'http://' + wifi.HOST + suffix,
          ip: ip ? 'http://' + ip + suffix : '',
          blocked: !!wall && !wall.open
        })
      }
    } catch (e) {
      lan.error = e.message
    }
    update({ busy: false, on: !!guests })
  }

  const server = site(local, false)
  await listen(server, port, '127.0.0.1')
  port = server.address().port
  let phones = false
  try {
    phones = JSON.parse(fs.readFileSync(file, 'utf8')).phones === true
  } catch {
    // Never switched on.
  }
  if (phones) void share(true, false)
  return {
    url: 'http://127.0.0.1:' + port,
    close() {
      closed = true
      lobby.stop()
      dismiss()
      for (const ws of sockets.clients) ws.terminate()
      sockets.close()
      server.close()
    }
  }
}
