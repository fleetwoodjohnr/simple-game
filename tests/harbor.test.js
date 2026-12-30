import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { create, restore } from '../server/harbor.js'
import { board, groups, payoff, rent, JAIL, START_CASH, SALARY } from '../server/board.js'
import { decks } from '../server/voyage.js'
import { saves } from '../server/saves.js'

// Indices used below.
const NET_LOFT = 1,
  FISH_HALL = 3,
  REEF = 5,
  TIDAL = 12,
  BAY = 15,
  FRESH = 28

function table(options = {}, seats = 2) {
  const queue = []
  const config = {
    options,
    seats: ['Mira', 'Kai', 'Noor'].slice(0, seats).map((name) => ({ name })),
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
  const top = (key, action, value) => {
    const deck = s.decks[key]
    const i = deck.findIndex(
      (id) => decks[key][id].action === action && (value === undefined || decks[key][id].value === value)
    )
    assert.ok(i >= 0, key + ' ' + action)
    deck.unshift(...deck.splice(i, 1))
  }
  const turn = (at) => {
    p.pos = at
    s.phase = 'roll'
  }
  return { config, g, s, p, roll, top, turn }
}
function move(g, t, fields = {}) {
  const seat = g.awaiting()[0]
  assert.deepEqual(g.act(seat, { t, ...fields }), {}, t + ' during ' + g.state.phase)
}
const refused = (g, t, fields = {}) => assert.ok(g.act(g.awaiting()[0], { t, ...fields }).err, t)

test('the classic 40-space layout with two 16-card decks', () => {
  const { g, s } = table()
  assert.equal(board.length, 40)
  assert.deepEqual(
    groups.map((x) => x.length),
    [2, 3, 3, 3, 3, 3, 3, 2]
  )
  const count = (kind) => board.filter((b) => b.kind === kind).length
  assert.deepEqual(
    ['site', 'ferry', 'utility', 'tax', 'fortune', 'fund'].map(count),
    [22, 4, 2, 2, 3, 3]
  )
  assert.equal(s.players[0].cash, START_CASH)
  assert.equal(g.pub().decks, undefined)
  for (const key of ['fortune', 'fund']) assert.equal(new Set(s.decks[key]).size, 16)
  const rows = readFileSync(new URL('../docs/dice-counts.csv', import.meta.url), 'utf8')
    .trim()
    .split('\n')
  assert.equal(rows.length, 41)
})
test('buying, rent, doubles and the salary for passing Home Port', () => {
  const { s, g, p, roll, turn } = table()
  roll(1, 2)
  move(g, 'buy')
  assert.equal(s.lots[FISH_HALL].owner, 0)
  assert.equal(p.cash, START_CASH - 60)
  move(g, 'end')
  roll(1, 2)
  assert.equal(s.players[1].cash, START_CASH - 4)
  assert.deepEqual(g.pub().flow.list, [{ from: 1, to: 0, amount: 4, reason: 'rent for Fish Hall' }])
  // A refused move leaves the payment on show, and the next real one clears it.
  refused(g, 'roll')
  assert.equal(s.flow.list.length, 1)
  move(g, 'end')
  assert.deepEqual(s.flow.list, [])
  turn(35)
  roll(3, 3)
  assert.equal(p.cash, START_CASH - 60 + 4 + SALARY)
  assert.equal(s.doubles, 1)
  move(g, 'buy')
  move(g, 'end')
  assert.equal(s.turn, 0)
  assert.equal(s.phase, 'roll')
})
test('district, ferry and utility rents', () => {
  const { s } = table()
  s.lots[NET_LOFT].owner = 0
  assert.equal(rent(s.lots, NET_LOFT), 2)
  s.lots[FISH_HALL].owner = 0
  assert.equal(rent(s.lots, NET_LOFT), 4)
  // A mortgaged neighbour does not undo the doubling.
  s.lots[FISH_HALL].mortgaged = true
  assert.equal(rent(s.lots, NET_LOFT), 4)
  assert.equal(rent(s.lots, FISH_HALL), 0)
  for (const [n, i] of [REEF, BAY, 25, 35].entries()) {
    s.lots[i].owner = 1
    assert.equal(rent(s.lots, REEF), 25 * 2 ** n)
  }
  s.lots[TIDAL].owner = 1
  assert.equal(rent(s.lots, TIDAL, 9), 36)
  s.lots[FRESH].owner = 1
  assert.equal(rent(s.lots, TIDAL, 9), 90)
})
test('building is even and locks mortgages', () => {
  const { s, g, p } = table()
  refused(g, 'upgrade', { i: NET_LOFT })
  for (const i of groups[0]) s.lots[i].owner = 0
  for (let level = 1; level <= 5; level++)
    for (const i of groups[0]) {
      move(g, 'upgrade', { i })
      if (i === NET_LOFT) refused(g, 'upgrade', { i })
    }
  assert.equal(rent(s.lots, NET_LOFT), 250)
  refused(g, 'mortgage', { i: NET_LOFT })
  for (let level = 5; level > 0; level--) for (const i of groups[0]) move(g, 'demolish', { i })
  assert.equal(p.cash, START_CASH - 500 + 250)
  move(g, 'mortgage', { i: NET_LOFT })
  assert.equal(payoff(NET_LOFT), 33)
  refused(g, 'upgrade', { i: FISH_HALL })
  move(g, 'redeem', { i: NET_LOFT })
})
test('the bank never runs out of houses or hotels', () => {
  const { s, g, p } = table()
  p.cash = 1e6
  for (const i of groups.flat()) s.lots[i].owner = 0
  for (let level = 1; level <= 5; level++) for (const i of groups.flat()) move(g, 'upgrade', { i })
  assert.ok(groups.flat().every((i) => s.lots[i].level === 5))
  refused(g, 'upgrade', { i: NET_LOFT })
  move(g, 'demolish', { i: NET_LOFT })
  assert.equal(s.lots[NET_LOFT].level, 4)
  assert.equal(s.lots[FISH_HALL].level, 5)
})
test('jail: three doubles, visiting, the fee, a pass and the third miss', () => {
  const { s, g, p, roll, turn } = table()
  roll(1, 1)
  move(g, 'ack')
  s.doubles = 2
  turn(0)
  roll(3, 3)
  assert.equal(p.pos, JAIL)
  assert.equal(p.jail, 1)
  assert.equal(s.doubles, 0)
  s.phase = 'roll'
  move(g, 'bond')
  assert.equal(p.jail, 0)
  p.jail = 1
  p.passes.push('fund')
  s.decks.fund.splice(
    s.decks.fund.findIndex((id) => decks.fund[id].action === 'pass'),
    1
  )
  move(g, 'release', { key: 'fund' })
  assert.equal(s.decks.fund.length, 16)
  p.jail = 1
  const cash = p.cash
  for (let i = 0; i < 2; i++) {
    roll(1, 2)
    assert.equal(p.pos, JAIL)
    s.phase = 'roll'
  }
  roll(1, 2)
  assert.equal(p.pos, JAIL + 3)
  assert.equal(p.cash, cash - 50)
})
test('cards move boats, pay captains and collect from them', () => {
  const { s, g, p, roll, top, turn } = table({}, 3)
  s.lots[BAY].owner = 1
  turn(5)
  top('fortune', 'nearest', 'ferry')
  roll(1, 1)
  assert.equal(p.pos, 7)
  move(g, 'ack')
  assert.equal(p.pos, BAY)
  assert.equal(p.cash, START_CASH - 50)
  turn(0)
  top('fortune', 'payEach')
  roll(3, 4)
  move(g, 'ack')
  assert.equal(p.cash, START_CASH - 150)
  assert.deepEqual(
    s.players.map((q) => q.cash),
    [START_CASH - 150, START_CASH + 100, START_CASH + 50]
  )
  turn(0)
  top('fund', 'collectEach')
  s.players[2].cash = 0
  s.lots[NET_LOFT].owner = 2
  roll(1, 1)
  move(g, 'ack')
  // The third captain must raise the money before play continues.
  assert.equal(s.phase, 'debt')
  assert.deepEqual(g.awaiting(), [2])
  move(g, 'mortgage', { i: NET_LOFT })
  assert.equal(s.players[2].cash, 20)
  assert.equal(s.phase, 'manage')
  assert.deepEqual(g.awaiting(), [0])
})
test('a rent debtor hands everything to the creditor', () => {
  const { s, g, p, roll } = table({}, 3)
  p.cash = 0
  s.lots[NET_LOFT] = { owner: 0, level: 0, mortgaged: true }
  s.lots[39] = { owner: 1, level: 5, mortgaged: false }
  p.pos = 35
  roll(1, 3)
  assert.ok(p.out)
  assert.equal(s.lots[NET_LOFT].owner, 1)
  assert.equal(s.players[1].cash, START_CASH - 3)
  assert.equal(s.turn, 1)
  assert.equal(s.phase, 'roll')
  assert.equal(g.over(), null)
})
test('bankruptcy to the bank auctions the estate', () => {
  const { s, g, p, roll, config } = table({}, 3)
  p.cash = 0
  s.lots[REEF] = { owner: 0, level: 0, mortgaged: true }
  roll(1, 3)
  assert.ok(p.out)
  assert.equal(s.phase, 'auction')
  assert.equal(s.auction.site, REEF)
  const saved = restore(config, JSON.parse(JSON.stringify(s)))
  move(saved, 'bid', { add: 100 })
  move(saved, 'pass')
  assert.equal(saved.state.lots[REEF].owner, 1)
  assert.equal(saved.state.lots[REEF].mortgaged, false)
  assert.equal(saved.state.players[1].cash, START_CASH - 100)
  assert.equal(saved.state.turn, 1)
  assert.equal(saved.state.phase, 'roll')
})
test('a captain can pass on a property and nobody gets it', () => {
  const { s, g, roll } = table()
  roll(1, 2)
  move(g, 'skip')
  assert.equal(s.lots[FISH_HALL].owner, -1)
  assert.equal(s.auction, null)
  assert.deepEqual(g.awaiting(), [0])
  assert.equal(s.phase, 'manage')
})
test('auctions take any of three raises and pass the site to the last bidder', () => {
  const { s, g, roll } = table({}, 3)
  roll(1, 2)
  move(g, 'auction')
  assert.deepEqual(g.awaiting(), [1])
  refused(g, 'bid', { add: 7 })
  move(g, 'bid', { add: 50 })
  move(g, 'bid', { add: 10 })
  move(g, 'pass')
  move(g, 'pass')
  assert.equal(s.lots[FISH_HALL].owner, 2)
  assert.equal(s.players[2].cash, START_CASH - 60)
  assert.equal(s.phase, 'manage')
  assert.deepEqual(g.awaiting(), [0])
})
test('trades work before rolling, move mortgaged deeds with interest and can be declined', () => {
  const { s, g, p } = table()
  s.lots[NET_LOFT] = { owner: 0, level: 0, mortgaged: true }
  s.lots[REEF].owner = 1
  const offer = { t: 'trade', to: 1, give: [NET_LOFT], want: [REEF], cash: -35 }
  assert.ok(g.act(0, { ...offer, give: [NET_LOFT, NET_LOFT] }).err)
  assert.ok(g.act(0, { ...offer, cash: -9999 }).err)
  assert.ok(g.act(0, { ...offer, want: [NET_LOFT] }).err)
  move(g, 'trade', offer)
  move(g, 'decline')
  assert.equal(s.phase, 'roll')
  move(g, 'trade', offer)
  move(g, 'accept')
  assert.equal(p.cash, START_CASH + 35)
  assert.equal(s.players[1].cash, START_CASH - 35 - 3)
  assert.deepEqual([s.lots[NET_LOFT].owner, s.lots[REEF].owner], [1, 0])
  assert.deepEqual(s.flow.list, [
    { from: 1, to: 0, amount: 35, reason: 'trade' },
    { from: 1, to: 'bank', amount: 3, reason: 'mortgage interest' }
  ])
  assert.equal(s.phase, 'roll')
})
test('every cash change in a CPU match is a recorded payment', () => {
  let seed = 7
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const config = {
    random,
    options: { jackpot: 1 },
    seats: ['A', 'B', 'C', 'D'].map((name) => ({ name }))
  }
  const g = create(config),
    s = g.state
  while (!g.over()) {
    const cash = s.players.map((p) => p.cash),
      pot = s.pot,
      seat = g.awaiting()[0]
    assert.deepEqual(g.act(seat, g.botAct(seat)), {})
    const sum = (who) =>
      s.flow.list.reduce(
        (n, m) => n + (m.to === who ? m.amount : 0) - (m.from === who ? m.amount : 0),
        0
      )
    s.players.forEach((p, i) => assert.equal(p.cash - cash[i], sum(i)))
    assert.equal(s.pot - pot, sum('pot'))
    assert.ok(s.flow.list.every((m) => m.amount > 0 && m.reason))
  }
})
test('house rule: jackpot collects taxes and fees; without it they leave the game', () => {
  for (const jackpot of [0, 1]) {
    const { s, p, roll, turn, g } = table({ jackpot })
    turn(1)
    roll(1, 2)
    assert.equal(p.cash, START_CASH - 200)
    assert.equal(s.pot, jackpot ? 200 : 0)
    move(g, 'end')
    move(g, 'roll')
    s.turn = 0
    turn(17)
    roll(1, 2)
    assert.equal(p.cash, START_CASH - 200 + (jackpot ? 200 : 0))
    assert.equal(s.pot, 0)
  }
})
test('house rules: double pay, no auctions, no jail rent, starting cash and round limit', () => {
  const double = table({ doubleStart: 1 })
  double.turn(36)
  double.roll(1, 3)
  assert.equal(double.p.cash, START_CASH + SALARY * 2)

  const quiet = table({ noAuction: 1 })
  quiet.roll(1, 2)
  refused(quiet.g, 'auction')
  move(quiet.g, 'skip')
  assert.equal(quiet.s.lots[FISH_HALL].owner, -1)

  const jailed = table({ jailNoRent: 1 })
  jailed.s.lots[FISH_HALL].owner = 1
  jailed.s.players[1].jail = 1
  jailed.roll(1, 2)
  assert.equal(jailed.p.cash, START_CASH)

  assert.equal(table({ cash: 2500 }).p.cash, 2500)

  const short = table({ rounds: 20 })
  short.s.round = 20
  short.s.turn = 1
  short.s.phase = 'manage'
  short.s.players[1].cash = 9000
  move(short.g, 'end')
  assert.equal(short.g.over().title, 'Kai wins!')
  assert.deepEqual(short.g.awaiting(), [])
})
test('matches survive the save store, and saves from older boards are retired', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sg-harbor-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { config, g } = table({ jackpot: 1 })
  const seats = [
    { kind: 'local', name: 'Mira' },
    { kind: 'cpu', name: 'Kai' }
  ]
  saves(dir).save({ id: 'harbor', options: config.options, seats, game: g })
  const data = saves(dir).load('harbor')
  assert.deepEqual(restore(data, data.state).pub(), g.pub())
  // Saves from before payments were recorded still open.
  const { flow, ...older } = data.state
  assert.deepEqual(restore(data, older).pub().flow, { id: 0, list: [] })
  writeFileSync(
    join(dir, 'harbor.json'),
    JSON.stringify({ ...data, state: { ...data.state, edition: 2 } })
  )
  assert.equal(saves(dir).load('harbor').unreadable, true)
})
