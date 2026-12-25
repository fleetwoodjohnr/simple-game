import test from 'node:test'
import assert from 'node:assert/strict'
import * as hearts from '../server/cards/hearts.js'
import * as spite from '../server/cards/spite.js'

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
