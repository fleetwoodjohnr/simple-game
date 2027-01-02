import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import packet from 'dns-packet'
import { serve } from '../server/index.js'
import { reply, HOST } from '../server/lan.js'
import { scatter } from '../server/seabattle.js'

// Stands in for the firewall and mDNS so tests never prompt or touch the network.
function fake() {
  const calls = []
  return {
    calls,
    ports: [0],
    announce: () => (calls.push('announce'), () => calls.push('silence')),
    addressFor: async () => '192.168.1.20',
    firewall: async () => ({
      zone: 'home',
      redirected: calls.includes('allow'),
      open: calls.includes('allow')
    }),
    allow: async () => void calls.push('allow'),
    disallow: async () => void calls.push('disallow')
  }
}
async function connect(t, port, host, origin = 'http://' + host) {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws', { origin, headers: { Host: host } })
  t.after(() => ws.terminate())
  const c = { ws, send: (m) => ws.send(JSON.stringify(m)) }
  ws.on('message', (raw) => {
    const m = JSON.parse(raw)
    if (m.t === 'sync') c.view = m
    if (m.t === 'error') c.error = m.text
    ws.emit('received')
  })
  c.wait = async (ok) => {
    const signal = AbortSignal.timeout(3000)
    while (!ok(c.view)) await once(ws, 'received', { signal })
    return c.view
  }
  await once(ws, 'open')
  c.send({ t: 'hello' })
  await c.wait(Boolean)
  return c
}
const get = (port, host) =>
  new Promise((resolve, reject) =>
    http
      .get({ port, host: '127.0.0.1', path: '/', headers: { Host: host } }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
      .on('error', reject)
  )
async function setup(t, network = fake()) {
  const dir = mkdtempSync(join(tmpdir(), 'simple-games-lan-'))
  const server = await serve(dir, 0, { pace: 60000, network })
  t.after(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const home = Number(new URL(server.url).port)
  const host = await connect(t, home, '127.0.0.1:' + home)
  const on = async () => {
    host.send({ t: 'lan', on: true })
    const { lan } = await host.wait((s) => s.lan.on && !s.lan.busy)
    return Number(new URL(lan.ip).port)
  }
  return { dir, network, server, home, host, on }
}
// Without a firewall redirect, the address includes the port.
const unprotected = () => ({ ...fake(), firewall: async () => null })

test('Phones reach the table only by its name or address, and only while switched on', async (t) => {
  const { host, on, home } = await setup(t, unprotected())
  assert.equal(host.view.lan.on, false)
  assert.equal(await get(home, HOST), 403)
  const port = await on()
  assert.equal(host.view.lan.url, 'http://' + HOST + ':' + port)
  // 404 means allowed, before the interface has been built.
  for (const name of [HOST, HOST + ':' + port, '127.0.0.1:' + port])
    assert.ok([200, 404].includes(await get(port, name)), name)
  for (const name of ['evil.example', 'simple-games.local.evil.example', '8.8.8.8'])
    assert.equal(await get(port, name), 403)
  await assert.rejects(connect(t, port, HOST, 'http://evil.example'))
  const phone = await connect(t, port, HOST)
  host.send({ t: 'lan', on: false })
  await once(phone.ws, 'close')
  await host.wait((s) => !s.lan.on && !s.lan.busy)
  await assert.rejects(get(port, HOST))
})
test('A phone joins and plays but cannot open, resume, recover or flip the switch', async (t) => {
  const { host, on } = await setup(t, unprotected())
  const port = await on()
  const phone = await connect(t, port, HOST)
  assert.equal(phone.view.remote, true)
  assert.equal(phone.view.lan, undefined)
  for (const m of [
    { t: 'open', id: 'hearts', replace: true },
    { t: 'recover' },
    { t: 'lan', on: false }
  ]) {
    phone.error = ''
    phone.send(m)
    await phone.wait(() => phone.error)
  }
  assert.equal(host.view.lan.on, true)
  host.send({ t: 'open', id: 'harbor' })
  await phone.wait((s) => s.phase === 'lobby')
  phone.send({ t: 'join', name: 'Phone' })
  await phone.wait((s) => s.seats.some((p) => p.mine))
  host.send({ t: 'start' })
  await phone.wait((s) => s.phase === 'game' && s.you >= 0)
  // Nonsense from the network is refused and the game carries on.
  for (const a of [
    { t: 'trade', give: null, want: 5, to: 'x' },
    { t: 'trade', to: 0, cash: 1, give: [null], want: [{}] },
    { t: 'constructor' }
  ]) {
    phone.error = ''
    phone.send({ t: 'act', a, seat: phone.view.you, revision: phone.view.revision })
    await phone.wait(() => phone.error)
  }
  host.ws.close()
  await phone.wait((s) => !s.hostOnline)
  phone.error = ''
  phone.send({ t: 'recover' })
  await phone.wait(() => phone.error)
  assert.equal(phone.view.phase, 'game')
})
test('A phone plays Sea Battle and is never sent the other fleet', async (t) => {
  const { host, on } = await setup(t, unprotected())
  const phone = await connect(t, await on(), HOST)
  const received = []
  phone.ws.on('message', (raw) => received.push(JSON.parse(raw)))
  const play = (c, a) => c.send({ t: 'act', a, seat: c.view.you, revision: c.view.revision })
  host.send({ t: 'open', id: 'seabattle' })
  await phone.wait((s) => s.phase === 'lobby')
  phone.send({ t: 'join', name: 'Phone' })
  await phone.wait((s) => s.seats.some((p) => p.mine))
  host.send({ t: 'start' })
  await phone.wait((s) => s.phase === 'game')
  await host.wait((s) => s.phase === 'game')
  const fleet = scatter()
  // Nonsense from the network is refused and the game carries on.
  for (const a of [
    { t: 'fire', at: 1 },
    { t: 'place' },
    { t: 'place', ships: 'all' },
    { t: 'place', ships: [null, {}, 1, 'x', []] },
    { t: 'place', ships: fleet.map((s) => ({ ...s, at: 99 })) }
  ]) {
    phone.error = ''
    play(phone, a)
    await phone.wait(() => phone.error)
  }
  play(host, { t: 'place', ships: fleet })
  await phone.wait((s) => s.pub.placed[0])
  play(phone, { t: 'place', ships: scatter() })
  await phone.wait((s) => s.pub.placed[1])
  await host.wait((s) => s.pub.placed[1])
  assert.deepEqual(host.view.priv.fleet, fleet)
  if (phone.view.pub.turn === 0) play(host, { t: 'fire', at: 0 })
  await phone.wait((s) => s.awaiting[0] === 1)
  play(phone, { t: 'fire', at: fleet[0].at })
  const { pub } = await phone.wait((s) => s.pub.last?.from === 1)
  assert.deepEqual(pub.last, { from: 1, at: fleet[0].at, hit: true, sunk: null })
  for (const view of received.filter((m) => m.pub)) {
    assert.ok(view.you === 1 && !view.pub.seas.some((sea) => sea.ships.length))
    assert.notDeepEqual(view.priv.fleet, fleet)
    assert.deepEqual(Object.keys(view.priv), ['fleet'])
  }
})
test('A phone plays checkers, including a double jump, and cannot move for the host', async (t) => {
  const { host, on } = await setup(t, unprotected())
  const phone = await connect(t, await on(), HOST)
  const play = (c, a) => c.send({ t: 'act', a, seat: c.view.you, revision: c.view.revision })
  const refuse = async (a) => {
    phone.error = ''
    play(phone, a)
    await phone.wait(() => phone.error)
  }
  host.send({ t: 'open', id: 'checkers' })
  host.send({ t: 'option', key: 'assist', value: 1 })
  await phone.wait((s) => s.phase === 'lobby')
  phone.send({ t: 'join', name: 'Phone' })
  await phone.wait((s) => s.seats.some((p) => p.mine))
  host.send({ t: 'start' })
  await phone.wait((s) => s.phase === 'game')
  await host.wait((s) => s.phase === 'game')
  // The phone works out its own advice, so it needs the option and the moves so far.
  assert.deepEqual([phone.view.options.assist, phone.view.pub.steps], [1, []])
  await refuse({ t: 'move', from: 'a3', to: 'b4' })
  for (const [n, line] of 'b6a5 a3b4 c7b6 b4c5 b6d4 c3e5 e5c7'.split(' ').entries()) {
    const mover = [host, phone, host, phone, host, phone, phone][n]
    await mover.wait((s) => s.pub.steps.length === n && s.awaiting[0] === s.you)
    if (n === 1)
      for (const a of [
        { t: 'move' },
        { t: 'move', from: 5, to: {} },
        { t: 'move', from: 'a3', to: 'a4' },
        { t: 'move', from: 'a3', to: 'a3' },
        { t: 'move', from: 'd6', to: 'c5' },
        { t: 'accept' },
        { t: '__proto__' }
      ])
        await refuse(a)
    play(mover, { t: 'move', from: line.slice(0, 2), to: line.slice(2) })
  }
  const { pub } = await host.wait((s) => s.pub.steps.length === 7)
  assert.equal(pub.history.at(-1), 'c3xe5xc7')
  assert.deepEqual(pub.captured, ['M', 'm', 'm'])
  assert.deepEqual(host.view.awaiting, [0])
})
test('The firewall is asked once, hides the port, and the choice survives a restart', async (t) => {
  const network = fake()
  const { host, dir } = await setup(t, network)
  host.send({ t: 'lan', on: true })
  const { lan } = await host.wait((s) => s.lan.on && !s.lan.busy)
  assert.deepEqual([lan.url, lan.ip, lan.blocked], ['http://' + HOST, 'http://192.168.1.20', false])
  assert.deepEqual(network.calls, ['announce', 'allow'])
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'settings.json'))), { phones: true })
  // A restart shares again without a prompt, and says so if the firewall now blocks it.
  const next = fake()
  const again = await serve(dir, 0, { network: next })
  t.after(() => again.close())
  const port = Number(new URL(again.url).port)
  const later = await connect(t, port, '127.0.0.1:' + port)
  await later.wait((s) => s.lan.on && !s.lan.busy)
  assert.equal(later.view.lan.blocked, true)
  assert.deepEqual(next.calls, ['announce'])
  later.send({ t: 'lan', on: true })
  await later.wait((s) => s.lan.blocked === false && !s.lan.busy)
  later.send({ t: 'lan', on: false })
  await later.wait((s) => !s.lan.on && !s.lan.busy)
  assert.deepEqual(next.calls, ['announce', 'allow', 'silence', 'disallow'])
})
test('A busy port is reported and leaves the switch off', async (t) => {
  const blocker = http.createServer().listen(0, '0.0.0.0')
  await once(blocker, 'listening')
  t.after(() => blocker.close())
  const { host } = await setup(t, { ...fake(), ports: [blocker.address().port] })
  host.send({ t: 'lan', on: true })
  await host.wait((s) => s.lan.error && !s.lan.busy)
  assert.equal(host.view.lan.on, false)
})
test('Multicast DNS replies survive the wire for iPhone, Android and IPv6 lookups', () => {
  const ask = (type, name = HOST) =>
    packet.decode(packet.encode({ type: 'query', id: 77, questions: [{ name, type }] }))
  const wire = (r) => packet.decode(packet.encode({ ...r, type: 'response' }))
  const iphone = wire(reply(ask('A', 'Simple-Games.local'), 5353, '10.0.0.5'))
  assert.equal(iphone.answers[0].data, '10.0.0.5')
  assert.equal(iphone.answers[0].flush, true)
  assert.equal(iphone.id, 0)
  assert.equal(iphone.questions.length, 0)
  const android = wire(reply(ask('A'), 40000, '10.0.0.5'))
  assert.equal(android.id, 77)
  assert.equal(android.questions[0].name, HOST)
  assert.equal(android.answers[0].flush, false)
  assert.ok(android.answers[0].ttl <= 10)
  assert.deepEqual(wire(reply(ask('AAAA'), 5353, '10.0.0.5')).answers[0].data.rrtypes, ['A'])
  assert.equal(reply(ask('A', 'printer.local'), 5353, '10.0.0.5'), null)
  assert.equal(reply(ask('A'), 5353, null), null)
})
