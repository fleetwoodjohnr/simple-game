import test from 'node:test'
import assert from 'node:assert/strict'
import * as hearts from '../server/cards/hearts.js'
import * as spite from '../server/cards/spite.js'
import * as harbor from '../server/legacy/harbor.js'
import { rent } from '../server/legacy/board.js'

const table = (size = 2) => ({
  seats: Array.from({ length: size }, (_, i) => ({ name: 'P' + i })),
  options: {}
})
const move = (game, t, params = {}) =>
  assert.deepEqual(game.act(game.awaiting()[0], { t, ...params }), {})
test('Hearts requires distinct owned passes, opens with the lowest club and follows suit', () => {
  const g = hearts.create(table(4))
  const c = g.priv(0).hand[0]
  assert.ok(g.act(0, { t: 'pass', cards: [c, c, c] }).err)
  for (let i = 0; i < 4; i++) move(g, 'pass', { cards: g.priv(i).hand.slice(0, 3) })
  const opener = g.awaiting()[0]
  assert.deepEqual(g.priv(opener).legal, ['2c'])
  move(g, 'play', { card: '2c' })
  const next = g.awaiting()[0]
  g.state.hands[next] = ['Qs', 'Ac', '2h']
  assert.deepEqual(g.priv(next).legal, ['Ac'])
  assert.ok(g.act(next, { t: 'play', card: 'Qs' }).err)
  assert.ok(g.act(opener, { t: 'play', card: 'Ac' }).err)
})
test('Hearts moon scoring and timed transition end a match at the target', () => {
  const g = hearts.create(table(4))
  Object.assign(g.state, {
    phase: 'play',
    hands: [[], [], [], []],
    scores: [0, 80, 0, 0],
    taken: [['Qs', ...Array(13).fill('2h')], [], [], []],
    sweep: { winner: 0 }
  })
  g.tick()
  assert.deepEqual(g.pub().lastRound, [0, 26, 26, 26])
  assert.ok(g.pending() > 0)
  g.tick()
  assert.equal(g.over().title, 'P0 wins!')
})
test('Spite indexes duplicates, retires wild-completed piles and wins on the last payoff card', () => {
  const g = spite.create(table())
  g.state.hands[0] = ['Ac', '2h', 'Ac', 'Xj']
  move(g, 'play', { from: 'hand', i: 2, to: 0 })
  assert.deepEqual(g.priv(0).hand, ['Ac', '2h', 'Xj'])
  g.state.build[1] = Array(11).fill('Ks')
  move(g, 'play', { from: 'hand', i: 2, to: 1 })
  assert.equal(g.pub().build[1].count, 0)
  assert.equal(g.state.spent.length, 12)
  g.state.payoff[0] = ['Kd']
  move(g, 'play', { from: 'payoff', to: 1 })
  assert.equal(g.over().title, 'P0 wins!')
})
function harborGame() {
  const g = harbor.create(table(3))
  g.state.phase = 'buy'
  g.state.players[0].pos = 1
  return g
}
test('Auctions rotate, resume with the correct bidder, and settle once', () => {
  const g = harborGame()
  move(g, 'auction')
  assert.deepEqual(g.awaiting(), [1])
  move(g, 'bid')
  const restored = harbor.restore(table(3), structuredClone(g.state))
  assert.deepEqual(restored.awaiting(), [2])
  move(restored, 'pass')
  move(restored, 'bid')
  move(restored, 'pass')
  assert.equal(restored.pub().players[0].cash, 450)
  assert.equal(restored.pub().lots[1].owner, 0)
  assert.equal(restored.pub().phase, 'manage')
  assert.ok(restored.act(0, { t: 'bid' }).err)
})
test('Harbor upgrades, district bonuses and a two-sided trade with cash', () => {
  const g = harborGame()
  move(g, 'buy')
  move(g, 'upgrade', { i: 1 })
  assert.equal(rent(g.state.lots, 1), 40)
  g.state.lots[2].owner = 0
  g.state.lots[3].owner = 0
  assert.equal(rent(g.state.lots, 1), 60)
  g.state.lots[5].owner = 1
  const offer = { t: 'trade', to: 1, give: 1, want: 5, cash: 30 }
  assert.ok(g.act(0, { ...offer, cash: 501 }).err)
  assert.ok(g.act(0, { ...offer, give: 5 }).err)
  assert.deepEqual(g.act(0, offer), {})
  assert.deepEqual(g.awaiting(), [1])
  assert.ok(g.act(0, { t: 'accept' }).err)
  move(g, 'accept')
  assert.deepEqual(g.state.lots[1], { owner: 1, level: 1 })
  assert.equal(g.state.lots[5].owner, 0)
  assert.equal(g.state.players[1].cash, 530)
  assert.equal(g.state.players[0].cash, 350)
  assert.ok(g.act(0, { ...offer, give: 5, want: 1 }).err)
})
test('Insolvency forces liquidation, transfers remaining cash and awards victory', () => {
  const g = harbor.create(table())
  g.state.players[0].cash = 0
  g.state.lots[9].owner = 0
  for (const i of [1, 2, 3, 5, 6]) g.state.lots[i] = { owner: 1, level: 2 }
  // Every destination from position 0 except Market is a rent payment.
  const savedRandom = Math.random
  try {
    Math.random = () => 0
    move(g, 'roll')
  } finally {
    Math.random = savedRandom
  }
  assert.equal(g.state.phase, 'debt')
  assert.ok(g.act(0, { t: 'end' }).err)
  move(g, 'sell', { i: 9 })
  assert.equal(g.state.players[1].cash, 540)
  assert.equal(g.over().title, 'P1 wins!')
})
