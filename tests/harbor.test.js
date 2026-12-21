import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { create, restore } from '../server/harbor.js'
import { create as classic } from '../server/legacy/harbor.js'
import { board, groups, payoff, rent, JAIL, START_CASH } from '../server/board.js'
import { decks, draw } from '../server/voyage.js'
import { saves } from '../server/saves.js'

const table = () => {
  const queue = []
  const config = {
    seats: [
      { name: 'Mira', kind: 'local', token: 5 },
      { name: 'Kai', kind: 'cpu', token: 2 }
    ],
    random: () => queue.shift() ?? 0.5
  }
  const g = create(config),
    s = g.state,
    p = s.players[0]
  const roll = (a, b) => {
    queue.push((a - 0.5) / 6, (b - 0.5) / 6)
    move(g, 'roll')
    assert.deepEqual(s.dice, [a, b])
  }
  const top = (key, id) => {
    const deck = s.decks[key]
    deck.unshift(...deck.splice(deck.indexOf(id), 1))
  }
  return { config, g, s, p, roll, top }
}
function move(g, t, fields = {}) {
  const seat = g.awaiting()[0]
  assert.deepEqual(g.act(seat, { t, ...fields }), {}, t + ' during ' + g.state.phase)
}

test('40 spaces, six districts, two separate decks and exact two-dice probabilities', () => {
  const { g, s } = table()
  assert.equal(s.lots.length, 40)
  assert.equal(board.length, 40)
  assert.deepEqual(
    groups.map((g) => g.length),
    [3, 3, 3, 3, 3, 3]
  )
  assert.deepEqual(
    s.players.map((p) => p.token),
    [5, 2]
  )
  assert.equal(g.pub().decks, undefined)
  for (const key of ['fortune', 'fund']) {
    assert.equal(decks[key].length, 16)
    assert.equal(new Set(s.decks[key]).size, 16)
  }
  const rows = readFileSync(new URL('../docs/dice-counts.csv', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
  assert.equal(rows.length, 40)
  for (const [from, row] of rows.entries()) {
    const counts = row.split(',').slice(1).map(Number)
    assert.equal(counts.length, 40)
    assert.equal(
      counts.reduce((a, b) => a + b),
      36
    )
    for (let step = 2; step <= 12; step++)
      assert.equal(counts[(from + step) % 40], 6 - Math.abs(step - 7))
  }
})
test('three doubles cause detention, while a normal jail landing is a visit', () => {
  const { g, s, roll, p } = table()
  roll(1, 1)
  move(g, 'buy')
  move(g, 'end')
  roll(1, 1)
  move(g, 'buy')
  move(g, 'end')
  assert.equal(s.doubles, 2)
  roll(6, 6)
  assert.equal(p.pos, JAIL)
  assert.equal(p.jail, 1)
  assert.equal(s.doubles, 0)
  move(g, 'end')
  assert.equal(s.turn, 1)
  roll(6, 6)
  assert.equal(s.players[1].pos, JAIL)
  assert.equal(s.players[1].jail, 0)
})
test('patrol, free release doubles and voluntary bonds never feed the pot', () => {
  const { s, g, p, roll } = table()
  p.pos = 25
  roll(2, 2)
  assert.equal(p.pos, JAIL)
  assert.equal(s.doubles, 0)
  s.phase = 'roll'
  roll(4, 4)
  assert.equal(p.jail, 0)
  assert.equal(s.doubles, 0)
  assert.equal(p.pos, 20)
  p.pos = JAIL
  p.jail = 1
  s.phase = 'roll'
  move(g, 'bond')
  assert.equal(p.cash, START_CASH - 50)
  assert.equal(s.phase, 'roll')
  assert.equal(s.pot, 0)
})
test('third miss requires a bond and resumes the same move after a mortgage', () => {
  const { s, p, roll, g } = table()
  p.pos = JAIL
  p.jail = 1
  p.cash = 0
  s.lots[1].owner = 0
  for (let i = 1; i <= 2; i++) {
    roll(1, 2)
    assert.equal(p.jail, i + 1)
    assert.equal(p.pos, JAIL)
    s.phase = 'roll'
  }
  roll(1, 2)
  assert.equal(s.phase, 'debt')
  move(g, 'mortgage', { i: 1 })
  assert.equal(p.pos, JAIL + 3)
  assert.equal(p.cash, 0)
  assert.equal(s.pot, 0)
  assert.equal(s.phase, 'buy')
})
test('a pass leaves its deck, survives a save and returns once after use', () => {
  const { s, g, config, top, roll } = table()
  top('fortune', 10)
  roll(1, 2)
  assert.equal(s.phase, 'card')
  assert.equal(s.decks.fortune.length, 15)
  const saved = restore(config, JSON.parse(JSON.stringify(s)))
  assert.deepEqual(saved.pub(), g.pub())
  assert.equal(saved.pub().decks, undefined)
  move(saved, 'ack')
  const p = saved.state.players[0]
  saved.state.phase = 'roll'
  p.pos = JAIL
  p.jail = 1
  move(saved, 'release', { key: 'fortune' })
  assert.deepEqual(p.passes, [])
  assert.equal(p.jail, 0)
  assert.equal(saved.state.decks.fortune.at(-1), 10)
  assert.equal(saved.state.decks.fortune.length, 16)
  assert.ok(saved.act(0, { t: 'release', key: 'fortune' }).err)
})
test('tax, both card decks and level repairs fund one pot, then Free Anchorage clears it', () => {
  const { s, g, p, roll, top } = table()
  roll(3, 5)
  assert.equal(s.pot, 65)
  p.pos = 0
  s.phase = 'roll'
  top('fortune', 6)
  roll(1, 2)
  move(g, 'ack')
  assert.equal(s.pot, 125)
  p.pos = 0
  s.phase = 'roll'
  top('fund', 0)
  roll(2, 4)
  move(g, 'ack')
  assert.equal(s.pot, 165)
  for (const i of groups[0]) Object.assign(s.lots[i], { owner: 0, level: 1 })
  p.pos = 0
  s.phase = 'roll'
  top('fund', 2)
  roll(2, 4)
  move(g, 'ack')
  assert.equal(s.pot, 225)
  assert.equal(p.cash, START_CASH - 225)
  p.pos = 13
  s.phase = 'roll'
  roll(3, 4)
  assert.equal(s.winPot.amount, 225)
  assert.equal(s.pot, 0)
  assert.equal(p.cash, START_CASH)
  move(g, 'end')
  assert.equal(p.cash, START_CASH - 18)
  assert.equal(s.pot, 0)
})
test('movement cards resolve the destination, including tax and a forward crossing', () => {
  const { s, p, g, roll, top } = table()
  top('fund', 9)
  roll(2, 4)
  move(g, 'ack')
  assert.equal(s.pot, 65)
  assert.equal(p.pos, 8)
  s.phase = 'roll'
  p.pos = 30
  top('fund', 8)
  roll(3, 4)
  move(g, 'ack')
  assert.equal(p.pos, 20)
  assert.equal(p.cash, START_CASH + 90)
  assert.equal(s.pot, 0)
})
test('only cash actually collected from insolvent captains is paid into the pot', () => {
  const { s, g, p, roll } = table()
  p.cash = 10
  s.lots[1].owner = 0
  roll(3, 5)
  assert.equal(s.phase, 'debt')
  assert.equal(s.pot, 0)
  move(g, 'mortgage', { i: 1 })
  assert.equal(s.pot, 60)
  assert.equal(s.lots[1].owner, -1)
  assert.ok(p.out)
  assert.match(g.over().title, /Kai wins/)
})
test('rent follows active ferry and utility networks and goes to the owner', () => {
  const { s, g, p, roll } = table()
  for (const i of [5, 15, 13, 27]) s.lots[i].owner = 1
  assert.equal(rent(s.lots, 5), 70)
  assert.equal(rent(s.lots, 13, 11), 132)
  s.lots[27].mortgaged = true
  assert.equal(rent(s.lots, 13, 11), 55)
  assert.equal(rent(s.lots, 27, 11), 0)
  roll(2, 3)
  assert.equal(s.players[1].cash, START_CASH + 70)
  assert.equal(p.cash, START_CASH - 70)
  move(g, 'end')
  assert.equal(s.pot, 0)
})
test('even building and selling, tower rent, mortgage locking and exact redemption', () => {
  const { s, g, p } = table()
  s.phase = 'manage'
  assert.ok(g.act(0, { t: 'upgrade', i: 1 }).err)
  for (const i of groups[0]) s.lots[i].owner = 0
  assert.equal(rent(s.lots, 1), 40)
  for (let level = 1; level <= 5; level++)
    for (const i of groups[0]) {
      move(g, 'upgrade', { i })
      if (i === 1) assert.ok(g.act(0, { t: 'upgrade', i }).err)
    }
  assert.equal(rent(s.lots, 1), 340)
  assert.ok(g.act(0, { t: 'mortgage', i: 2 }).err)
  for (let level = 5; level > 0; level--)
    for (const i of groups[0]) {
      move(g, 'demolish', { i })
      if (i === 1) assert.ok(g.act(0, { t: 'demolish', i }).err)
    }
  const before = p.cash
  move(g, 'mortgage', { i: 1 })
  assert.equal(p.cash, before + 50)
  assert.equal(payoff(1), 55)
  assert.equal(g.priv(0).upgrade.length, 0)
  move(g, 'redeem', { i: 1 })
  assert.equal(p.cash, before - 5)
})
test('an auction restores its high bidder and the next person can pass', () => {
  const { s, config, g, roll } = table()
  roll(2, 3)
  move(g, 'auction')
  move(g, 'bid')
  assert.equal(s.auction.high, 1)
  const saved = restore(config, structuredClone(s))
  assert.deepEqual(saved.awaiting(), [0])
  move(saved, 'pass')
  assert.equal(saved.state.lots[5].owner, 1)
  assert.equal(saved.state.players[1].cash, START_CASH - 90)
})
test('a multi-site offer must be authorized and moves cash, a pass and a mortgage together', () => {
  const { s, g, p, top } = table()
  s.phase = 'manage'
  top('fund', 3)
  draw(s, 'fund')
  s.lots[1].owner = s.lots[4].owner = 0
  s.lots[1].mortgaged = true
  s.lots[15].owner = 1
  const offer = { t: 'trade', to: 1, give: [1, 4], givePass: 'fund', want: [15], cash: -35 }
  assert.ok(g.act(0, { ...offer, give: [1, 1] }).err)
  assert.ok(g.act(0, { ...offer, cash: -1000 }).err)
  assert.ok(g.act(0, { ...offer, want: [1] }).err)
  move(g, 'trade', offer)
  assert.ok(g.act(0, { t: 'accept' }).err)
  move(g, 'accept')
  assert.equal(p.cash, START_CASH + 35)
  assert.equal(s.players[1].cash, START_CASH - 35)
  assert.deepEqual(s.players[1].passes, ['fund'])
  assert.deepEqual(
    [1, 4, 15].map((i) => s.lots[i].owner),
    [1, 1, 0]
  )
  assert.equal(s.lots[1].mortgaged, true)
  assert.ok(g.act(0, offer).err)
})
test('both editions restore through the on-disk save store', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sg-harbor-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { config, g } = table()
  for (const game of [classic(config), g]) {
    saves(dir).save({ id: 'harbor', ...config, game })
    const data = saves(dir).load('harbor')
    assert.deepEqual(restore(data, data.state).pub(), game.pub())
  }
})
