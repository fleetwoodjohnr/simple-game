import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { serve } from '../server/index.js'
import { once } from 'node:events'

async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'simple-games-'))
  const server = await serve(dir, 0, { pace: 60000 })
  t.after(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  async function session(token) {
    const ws = new WebSocket(server.url.replace('http', 'ws') + '/ws', { origin: server.url })
    const client = { ws, send: (m) => ws.send(JSON.stringify(m)) }
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw)
      if (msg.t === 'welcome') client.token = msg.token
      if (msg.t === 'sync') client.view = msg
      if (msg.t === 'error') client.error = msg.text
      ws.emit('received')
    })
    client.wait = async (ok) => {
      const { signal } = AbortSignal.timeout(3000)
      while (!ok(client.view)) await once(ws, 'received', { signal })
      return client.view
    }
    await once(ws, 'open')
    client.send({ t: 'hello', token })
    await client.wait(Boolean)
    return client
  }
  const host = await session()
  return { session, server, host, dir }
}
test('Independent guest identity, private hands and rejoin with tab token', async (t) => {
  const { session, host, dir } = await setup(t)
  host.send({ t: 'open', id: 'hearts' })
  await host.wait((s) => s.phase === 'lobby')
  const guest = await session(host.token)
  assert.notEqual(guest.token, host.token)
  guest.send({ t: 'join', name: 'Guest' })
  await host.wait((s) => s.seats[3].kind === 'guest')
  guest.send({ t: 'start' })
  await guest.wait(() => guest.error)
  assert.equal(guest.view.phase, 'lobby')
  host.send({ t: 'start' })
  const h = await host.wait((s) => s.phase === 'game')
  const g = await guest.wait((s) => s.phase === 'game')
  assert.equal(h.priv.hand.length, 13)
  assert.ok(g.priv.hand.every((c) => !h.priv.hand.includes(c)))
  assert.ok(!JSON.stringify(h.pub).includes('hands'))
  const observer = await session()
  assert.ok(!observer.view.priv)
  assert.equal(observer.view.you, -1)
  guest.ws.close()
  await host.wait((s) => !s.seats[3].online)
  const restored = await session(guest.token)
  assert.deepEqual(restored.view.priv.hand, g.priv.hand)
  const save = JSON.parse(readFileSync(join(dir, 'hearts.json')))
  assert.equal(save.seats[3].owner, undefined)
  assert.equal(save.state.hands.length, 4)
})
test('Shared-screen passes reveal one seat at a time and survive resume', async (t) => {
  const { host } = await setup(t)
  host.send({ t: 'open', id: 'hearts' })
  host.send({ t: 'toggle', i: 1 })
  host.send({ t: 'start' })
  const h = await host.wait((s) => s.phase === 'game')
  assert.ok(h.handoff && !h.priv)
  host.send({ t: 'reveal', seat: 0 })
  const r = await host.wait((s) => s.priv)
  host.send({
    t: 'act',
    revision: r.revision,
    seat: 0,
    a: { t: 'pass', cards: r.priv.hand.slice(0, 3) }
  })
  const second = await host.wait((s) => s.you === 1)
  assert.ok(second.handoff && !second.priv)
  host.send({ t: 'close' })
  await host.wait((s) => s.phase === 'home')
  host.send({ t: 'open', id: 'hearts', resume: true })
  host.send({ t: 'start' })
  const resumed = await host.wait((s) => s.phase === 'game')
  assert.equal(resumed.you, 1)
  assert.ok(resumed.handoff && !resumed.priv)
})
test('Targeted invalid actions and stale moves do not change a turn', async (t) => {
  const { host } = await setup(t)
  host.send({ t: 'open', id: 'spite' })
  host.send({ t: 'start' })
  const state = await host.wait((s) => s.phase === 'game')
  for (const a of [null, { t: 'discard', to: 0.5, i: 0 }, { t: 'discard', to: 3, i: -1 }]) {
    host.error = ''
    host.send({ t: 'act', seat: 0, revision: state.revision, a })
    await host.wait(() => host.error)
  }
  host.send({ t: 'act', seat: 0, revision: state.revision, a: { t: 'discard', to: 1, i: 0 } })
  const next = await host.wait((s) => s.pub.turn === 1)
  assert.equal(next.pub.discards[0][1].count, 1)
  assert.equal(next.revision, state.revision + 1)
})
