import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'
import { serve } from '../server/index.js'
import { scatter } from '../server/seabattle.js'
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
test('Harbor guests choose distinct boats and share the roll without seeing deck order', async (t) => {
  const { session, host, dir } = await setup(t)
  host.send({ t: 'open', id: 'harbor' })
  await host.wait((s) => s.phase === 'lobby')
  const guest = await session()
  guest.send({ t: 'join', name: 'Visitor' })
  await host.wait((s) => s.seats[1].kind === 'guest')
  guest.send({ t: 'token', i: 1, value: 3 })
  await host.wait((s) => s.seats[1].token === 3)
  host.send({ t: 'token', i: 0, value: 3 })
  await host.wait(() => host.error)
  assert.equal(host.view.seats[0].token, 0)
  host.send({ t: 'start' })
  const initial = await guest.wait((s) => s.phase === 'game')
  assert.deepEqual(
    initial.pub.players.map((p) => p.token),
    [0, 3]
  )
  guest.send({ t: 'act', seat: 0, revision: initial.revision, a: { t: 'roll' } })
  await guest.wait(() => guest.error)
  host.send({ t: 'act', seat: 0, revision: initial.revision, a: { t: 'roll' } })
  const view = await guest.wait((s) => s.pub?.rollId === 1)
  const local = await host.wait((s) => s.pub?.rollId === 1)
  assert.deepEqual(view.pub, local.pub)
  assert.equal(view.pub.decks, undefined)
  const data = JSON.parse(readFileSync(join(dir, 'harbor.json'), 'utf8'))
  assert.ok(data.state.decks.fund.length >= 15)
  assert.deepEqual(data.state.dice, view.pub.dice)
})
test('Only chess and checkers offer the Very easy level, and assist mode reaches the table', async (t) => {
  const { host } = await setup(t)
  host.send({ t: 'open', id: 'hearts' })
  await host.wait((s) => s.phase === 'lobby')
  host.send({ t: 'level', i: 1, level: 'beginner' })
  await host.wait(() => host.error)
  assert.equal(host.view.seats[1].level, 'standard')
  for (const id of ['chess', 'checkers']) {
    host.send({ t: 'close' })
    host.send({ t: 'open', id })
    host.send({ t: 'level', i: 1, level: 'beginner' })
    await host.wait((s) => s.id === id && s.seats[1].level === 'beginner')
    host.send({ t: 'option', key: 'assist', value: 1 })
    host.send({ t: 'start' })
    const game = await host.wait((s) => s.id === id && s.phase === 'game')
    assert.equal(game.options.assist, 1)
  }
})
test('Public games on a shared screen never ask players to hide the board', async (t) => {
  const { host } = await setup(t)
  host.send({ t: 'open', id: 'chess' })
  host.send({ t: 'toggle', i: 1 })
  host.send({ t: 'start' })
  const game = await host.wait((s) => s.phase === 'game')
  assert.ok(!game.handoff)
  host.send({ t: 'act', seat: 0, revision: game.revision, a: { t: 'move', from: 'e2', to: 'e4' } })
  const next = await host.wait((s) => s.you === 1)
  assert.ok(!next.handoff)
  host.send({ t: 'act', seat: 1, revision: next.revision, a: { t: 'resign' } })
  const done = await host.wait((s) => s.phase === 'over')
  assert.equal(done.result.title, 'Player 1 wins!')
  assert.equal(done.pub.history.length, 1)
})
test('Two windows can send their fleets at the same moment', async (t) => {
  const { session, host } = await setup(t)
  host.send({ t: 'open', id: 'seabattle' })
  await host.wait((s) => s.phase === 'lobby')
  const guest = await session()
  guest.send({ t: 'join', name: 'Guest' })
  await host.wait((s) => s.seats[1].kind === 'guest')
  host.send({ t: 'start' })
  const { revision } = await guest.wait((s) => s.phase === 'game')
  await host.wait((s) => s.phase === 'game')
  // The second to arrive carries an old revision.
  host.send({ t: 'act', seat: 0, revision, a: { t: 'place', ships: scatter() } })
  guest.send({ t: 'act', seat: 1, revision, a: { t: 'place', ships: scatter() } })
  const game = await host.wait((s) => s.pub.placed.every(Boolean))
  assert.equal(host.error ?? guest.error, undefined)
  // Firing still needs the current revision.
  const shooter = game.awaiting[0] ? guest : host
  shooter.send({ t: 'act', seat: game.awaiting[0], revision, a: { t: 'fire', at: 5 } })
  await shooter.wait(() => shooter.error)
  assert.deepEqual(
    host.view.pub.seas.map((sea) => sea.shots.length),
    [0, 0]
  )
})
test('Fleets stay hidden between turns on a shared screen', async (t) => {
  const { host } = await setup(t)
  host.send({ t: 'open', id: 'seabattle' })
  host.send({ t: 'toggle', i: 1 })
  host.send({ t: 'start' })
  for (const seat of [0, 1]) {
    const pass = await host.wait((s) => s.phase === 'game' && s.you === seat)
    assert.ok(pass.handoff && !pass.priv)
    host.send({ t: 'reveal', seat })
    const { revision } = await host.wait((s) => s.priv)
    host.send({ t: 'act', seat, revision, a: { t: 'place', ships: scatter() } })
  }
  const first = (await host.wait((s) => s.pub.placed.every(Boolean))).you
  // Player 2 placed last, so is already at the screen if they also fire first.
  assert.equal(host.view.handoff, first === 0)
  assert.equal(!host.view.priv, first === 0)
  if (first === 0) host.send({ t: 'reveal', seat: first })
  const { revision } = await host.wait((s) => s.priv)
  host.send({ t: 'act', seat: first, revision, a: { t: 'fire', at: 5 } })
  // The result shows first, without either fleet, and then the other player is asked for.
  const result = await host.wait((s) => s.pub.pause)
  assert.ok(!result.handoff && !result.priv && result.pub.last.at === 5)
  const next = await host.wait((s) => s.you === 1 - first)
  assert.ok(next.handoff && !next.priv)
})
