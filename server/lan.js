// Letting phones on the same Wi-Fi reach the table at http://simple-games.local.
import dgram from 'node:dgram'
import net from 'node:net'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import multicast from 'multicast-dns'

export const HOST = 'simple-games.local'
const PORT = 47646
// Linux keeps port 80 for root, so allow() has the firewall redirect it instead.
export const ports = process.platform === 'linux' ? [PORT] : [80, PORT]

// This computer's address as seen from `peer`; by default, on the network with
// the internet route. Connecting a UDP socket picks a route without sending.
export function addressFor(peer = '192.0.2.1') {
  return new Promise((resolve) => {
    const socket = dgram.createSocket('udp4')
    socket.connect(9, peer, (err) => {
      const address = err ? null : socket.address().address
      socket.close()
      resolve(address)
    })
  })
}

// The multicast DNS reply (RFC 6762) to a decoded query, or null if it is not for us.
export function reply(query, port, address) {
  const questions = query.questions.filter((q) => q.name.toLowerCase() === HOST)
  if (!questions.length || !address) return null
  const oneShot = port !== 5353
  const ttl = oneShot ? 10 : 120
  const flush = !oneShot
  const a = { name: HOST, type: 'A', ttl, flush, data: address }
  // Says there is no IPv6 address, so phones do not wait for one.
  const only = { name: HOST, type: 'NSEC', ttl, flush, data: { nextDomain: HOST, rrtypes: ['A'] } }
  const wanted = questions.some((q) => q.type === 'A' || q.type === 'ANY')
  return {
    // Simple resolvers, such as Android's, match the reply by its ID and question.
    ...(oneShot && { id: query.id, questions }),
    answers: wanted ? [a] : [only],
    additionals: wanted ? [only] : [a]
  }
}

// Answer for HOST until the returned function is called.
// ponytail: two hosts on one network both claim the name; probe first if that comes up.
export function announce() {
  const mdns = multicast()
  mdns.on('error', (e) => console.error('Cannot announce ' + HOST + ': ' + e.message))
  mdns.on('query', async (query, from) => {
    if (!reply(query, from.port, '0.0.0.0')) return
    const answer = reply(query, from.port, await addressFor(from.address))
    if (answer) mdns.respond(answer, from.port === 5353 ? undefined : from)
  })
  return async () => {
    const data = await addressFor()
    const done = () => mdns.destroy()
    if (data) mdns.respond([{ name: HOST, type: 'A', ttl: 0, flush: true, data }], done)
    else done()
  }
}

// firewalld (Fedora, RHEL, openSUSE). Windows and macOS ask by themselves.
const run = promisify(execFile)
const own = PORT + '/tcp'
const redirect = 'port=80:proto=tcp:toport=' + PORT
export async function firewall() {
  if (process.platform !== 'linux') return null
  try {
    const ip = await addressFor()
    const [iface] =
      Object.entries(os.networkInterfaces()).find(([, list]) => list.some((a) => a.address === ip)) ?? []
    const { stdout } = await run('firewall-cmd', ['--get-zone-of-interface=' + iface]).catch(() =>
      run('firewall-cmd', ['--get-default-zone'])
    )
    const zone = stdout.trim()
    const has = (rule) =>
      run('firewall-cmd', ['--zone=' + zone, rule]).then(
        () => true,
        () => false
      )
    const [mdns, redirected, port] = await Promise.all([
      has('--query-service=mdns'),
      has('--query-forward-port=' + redirect),
      has('--query-port=' + own)
    ])
    return { zone, redirected, open: mdns && (redirected || port) }
  } catch {
    return null // Not installed or not running.
  }
}
const busy = (port) =>
  new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1')
    const done = (value) => () => {
      socket.destroy()
      resolve(value)
    }
    socket.once('connect', done(true)).once('error', done(false))
  })
// One password prompt covers every change, now and after a restart. A dismissed
// prompt changes nothing; firewall() then reports what is really open.
const change = (zone, ...rules) =>
  run('pkexec', [
    'sh',
    '-c',
    'zone=$1; shift; for rule; do firewall-cmd --zone="$zone" "$rule"; firewall-cmd --permanent --zone="$zone" "$rule"; done',
    'sh',
    zone,
    ...rules
  ]).catch(() => {})
export async function allow() {
  const wall = await firewall()
  if (!wall || (wall.open && wall.redirected)) return
  // Never take port 80 from a web server that is already using it.
  const taken = await busy(80)
  if (taken && wall.open) return
  await change(
    wall.zone,
    '--add-service=mdns',
    taken ? '--add-port=' + own : '--add-forward-port=' + redirect
  )
}
export async function disallow() {
  const wall = await firewall()
  if (!wall) return
  // Only the exact port allow() adds: removing it from a wider range would split that range.
  const { stdout } = await run('firewall-cmd', ['--zone=' + wall.zone, '--list-ports'])
  const rules = [
    ...(wall.redirected ? ['--remove-forward-port=' + redirect] : []),
    ...(stdout.trim().split(/\s+/).includes(own) ? ['--remove-port=' + own] : [])
  ]
  if (rules.length) await change(wall.zone, ...rules)
}
