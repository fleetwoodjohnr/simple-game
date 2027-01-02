import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  restore,
  replay,
  perft,
  position,
  write,
  steps,
  play,
  name,
  bestStep,
  suggest
} from '../server/checkers.js'
import { advise } from '../src/checkersCoach.js'

const table = (options = {}, kind = 'local', random) => {
  const config = {
    options,
    random,
    seats: [
      { name: 'Mira', kind: 'local' },
      { name: 'Kai', kind }
    ]
  }
  return { config, g: create(config) }
}
const go = (g, line) => {
  for (const m of line.split(' '))
    assert.deepEqual(g.act(g.awaiting()[0], { t: 'move', from: m.slice(0, 2), to: m.slice(2) }), {}, m)
}
const list = (pos) => steps(pos).map((s) => name(s.from) + name(s.to))
const after = (pos, move) =>
  play(
    pos,
    steps(pos).find((s) => name(s.from) + name(s.to) === move)
  )
const seeded = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
// An opening that lets White jump twice. It stops after the first: e5c7 is next.
const DOUBLE = 'b6a5 a3b4 c7b6 b4c5 b6d4 c3e5'
const SHOT = '8/m3m3/8/2M3M1/1M1m4/M7/7m/8 w'

test('the move generator agrees with the published checkers node counts', () => {
  const start = replay([], false).pos
  for (const [i, nodes] of [7, 49, 302, 1469, 7361, 36768, 179740].entries())
    assert.equal(perft(start, i + 1), nodes)
  // Reading back a written position changes nothing, including in the middle of a jump.
  const mid = replay(
    DOUBLE.split(' ').map((m) => [m.slice(0, 2), m.slice(2)]),
    false
  ).pos
  for (const pos of [start, mid]) assert.deepEqual(position(write(pos)), pos)
})
test('jumps are required, and a piece keeps jumping until it cannot', () => {
  const pos = position('8/8/3m4/8/1m6/M7/8/6M1 w')
  assert.deepEqual(list(pos), ['a3c5'])
  const mid = after(pos, 'a3c5')
  assert.equal(mid.side, 1)
  assert.deepEqual(list(mid), ['c5e7'])
  assert.deepEqual(steps(after(mid, 'c5e7')), [])

  const { g } = table()
  go(g, DOUBLE)
  assert.deepEqual(g.awaiting(), [1])
  assert.equal(g.pub().chain, 'e5')
  assert.ok(g.act(1, { t: 'move', from: 'e5', to: 'e5' }).err)
  assert.ok(g.act(1, { t: 'move', from: 'a1', to: 'b2' }).err)
  go(g, 'e5c7')
  assert.deepEqual(g.awaiting(), [0])
  assert.equal(g.pub().history.at(-1), 'c3xe5xc7')
})
test('with optional jumps a player can decline, or stop between jumps', () => {
  const { g } = table({ free: 1 })
  go(g, 'b6a5 a3b4')
  assert.deepEqual(list(position('8/8/3m4/8/1m6/M7/8/6M1 w', true)).sort(), ['a3c5', 'g1f2', 'g1h2'])
  go(g, 'c7b6 b4c5 b6d4 c3e5')
  assert.ok(g.pub().moves.some((m) => m.from === 'e5' && m.to === 'e5' && !m.jump))
  go(g, 'e5e5')
  assert.deepEqual(g.awaiting(), [0])
  assert.equal(g.pub().history.at(-1), 'c3xe5')
  // The last move shown is still the jump.
  assert.deepEqual(g.pub().last, { from: 'c3', to: 'e5' })
})
test('being crowned ends the turn; only kings go backwards', () => {
  // b6xd8 is crowned next to another jump, over e7.
  const pos = after(position('8/2m1m3/1M6/8/8/8/8/8 w'), 'b6d8')
  assert.equal(pos.side, -1)
  assert.equal(write(pos).split('/')[0], '111D1111')
  assert.deepEqual(list(position('8/8/8/8/3M4/8/8/8 w')), ['d4c5', 'd4e5'])
  assert.deepEqual(list(position('8/8/8/8/3m4/8/8/8 b')), ['d4c3', 'd4e3'])
  assert.equal(list(position('8/8/8/8/3D4/8/8/8 w')).length, 4)
})
test('illegal and out-of-turn moves are refused; the side option swaps colours', () => {
  const { g } = table()
  for (const a of [
    null,
    { t: 'move' },
    { t: 'move', from: 'b6', to: 'b5' },
    { t: 'move', from: 'a3', to: 'b4' },
    { t: 'move', from: 5, to: {} },
    { t: 'accept' }
  ])
    assert.ok(g.act(0, a).err)
  assert.ok(g.act(1, { t: 'move', from: 'a3', to: 'b4' }).err)
  assert.deepEqual(g.pub().history, [])
  // Black always moves first.
  assert.deepEqual([g.awaiting()[0], g.pub().white], [0, 1])
  const swapped = table({ side: 1 }).g
  assert.deepEqual([swapped.awaiting()[0], swapped.pub().white], [1, 0])
})
test('a save resumes in the middle of a jump, and damaged ones are refused', () => {
  const { g, config } = table()
  go(g, DOUBLE)
  const saved = restore(config, JSON.parse(JSON.stringify(g.state)))
  assert.deepEqual(saved.pub(), g.pub())
  go(saved, 'e5c7')
  for (const broken of [
    { edition: 2 },
    { white: 5 },
    { steps: 'b6a5' },
    { steps: [['b6', 'b5']] },
    { steps: [null] }
  ])
    assert.throws(() => restore(config, { ...g.state, ...broken }))
})
test('resigning, and draw offers to a person and to a CPU', () => {
  const people = table().g
  assert.deepEqual(people.act(0, { t: 'draw' }), {})
  assert.deepEqual(people.awaiting(), [1])
  people.act(1, { t: 'decline' })
  assert.ok(people.act(0, { t: 'draw' }).err)
  go(people, 'b6a5')
  people.act(1, { t: 'draw' })
  people.act(0, { t: 'accept' })
  assert.equal(people.over().title, 'Draw')
  const solo = table({}, 'cpu').g
  assert.match(solo.act(0, { t: 'draw' }).err, /declines/)
  solo.act(0, { t: 'resign' })
  assert.equal(solo.over().title, 'Kai wins!')
})
test('whole matches end for the reason given, under both jump rules', () => {
  const random = seeded(3),
    reasons = new Set()
  for (let n = 0; n < 160; n++) {
    const { g, config } = table({ free: n % 2 }, 'local', random)
    const turns = []
    while (!g.over()) {
      const p = g.awaiting()[0]
      // Aimless play reaches the drawn endings too.
      assert.deepEqual(g.act(p, g.botAct(p, n % 4 < 2 ? 'beginner' : 'easy')), {})
      if (!g.pub().chain) turns.push(g.pub().fen)
    }
    const { fen, ending, turn, history, captured } = g.pub()
    reasons.add(ending.reason)
    const [board, side] = fen.split(' ')
    const mine = board.match(side === 'w' ? /[MD]/g : /[md]/g)
    assert.equal(captured.length + board.match(/[MD]/gi).length, 24)
    if (ending.winner !== null) {
      assert.equal(ending.winner, 1 - turn)
      assert.equal(mine === null, ending.reason === 'by taking every piece')
    } else if (/repetition/.test(ending.reason)) assert.equal(turns.filter((x) => x === fen).length, 3)
    else {
      assert.match(ending.reason, /forty-move/)
      assert.ok(history.slice(-80).every((m) => m.includes('-')))
    }
    assert.deepEqual(restore(config, JSON.parse(JSON.stringify(g.state))).pub(), g.pub())
  }
  assert.ok(reasons.size >= 3, [...reasons].join())
})
test('the CPU finds a two-for-one, closes out an endgame, and every level plays legal moves', () => {
  // Of five legal moves, only c5-b6 wins two for one: a7xc5, then b4xd6xf8.
  for (const level of ['standard', 'hard']) {
    const { from, to } = bestStep(position(SHOT), level)
    assert.equal(name(from) + name(to), 'c5b6')
  }
  const random = seeded(9),
    seen = new Map()
  let pos = position('8/8/8/4d3/8/2D5/5D2/4D3 w')
  for (let i = 0; i < 120 && steps(pos).length; i++) {
    const next = play(pos, bestStep(pos, 'standard', random, seen))
    if (next.side !== pos.side) seen.set(write(next), 1)
    pos = next
  }
  assert.ok(!steps(pos).length && pos.side === -1, write(pos))
  for (const level of ['beginner', 'easy', 'standard', 'hard'])
    for (const free of [0, 1]) {
      const { g } = table({ free }, 'cpu')
      for (let i = 0; i < (level === 'hard' ? 3 : 60) && !g.over(); i++) {
        const p = g.awaiting()[0]
        assert.deepEqual(g.act(p, g.botAct(p, level)), {}, level)
      }
    }
})
test('each level loses to the next', () => {
  const random = seeded(7)
  for (const [weak, strong] of [
    ['beginner', 'easy'],
    ['easy', 'standard']
  ]) {
    let wins = 0
    for (let n = 0; n < 10; n++) {
      const { g } = table({ free: n % 2 }, 'local', random)
      while (!g.over()) {
        const p = g.awaiting()[0]
        g.act(p, g.botAct(p, p === (n >> 1) % 2 ? strong : weak))
      }
      const { winner } = g.pub().ending
      if (winner !== null) wins += winner === (n >> 1) % 2 ? 1 : -1
    }
    assert.ok(wins >= 6, strong + ' by ' + wins + ' of 10')
  }
})
const quick = { depth: 5, budget: 2000 }
const help = (text, free) =>
  advise({ pos: position(text, free), seen: new Map(), history: Array(40).fill('') }, quick)
test('the coach explains real features of the position', () => {
  const why = (text, san, free) => help(text, free).moves.find((m) => m.san === san)?.why
  const opening = advise(replay([], false), quick)
  assert.equal(opening.moves.length, 3)
  assert.match(opening.tips[0], /back row/)
  // b4 and d6 fall to one piece, leaving h8.
  const double = '7d/8/3m4/8/1m6/M7/8/6M1 w'
  assert.match(why(double, 'a3xc5'), /only legal move\. Jumps 2 pieces in a row\. You come out ahead/)
  assert.match(help(double).tips[0], /only one way/)
  assert.match(why('7d/M7/8/8/8/5m2/8/8 w', 'a7-b8'), /becomes a king/)
  const win = help('8/8/8/8/3m4/4M3/8/8 w')
  assert.equal(win.moves[0].why, 'Wins the game.')
  assert.match(win.tips.join(), /force a win/)
  const danger = help('1m1m4/8/8/4m3/3M4/8/8/M5M1 b')
  assert.match(danger.tips[0], /must jump/)
  assert.equal(why(SHOT, 'c5-b6'), 'Gives up a piece to win more back.')
  // Partway through a jump, stopping is offered only when jumps are optional.
  const mid = '3m1m2/8/3m4/2M5/7m/8/8/M5M1 w c5'
  assert.equal(help(mid, true).tips[0], 'You may jump again or end your turn.')
  assert.match(help(mid).tips[0], /You must jump/)
  assert.match(why(mid, 'c5xe7', true), /They can jump back/)
})
test('the coach offers up to three distinct legal moves throughout a match, with true reasons', () => {
  const random = seeded(11),
    shots = []
  for (const free of [false, true])
    for (let n = 0; n < 12; n++) {
      const line = []
      for (let i = 0; i < 140; i++) {
        const game = replay(line, free)
        if (!steps(game.pos).length) break
        const { moves, tips } = advise(game, { depth: 2, budget: 200 })
        assert.ok(moves.length && moves.length < 4 && tips.length && tips.length < 4, write(game.pos))
        assert.equal(new Set(moves.map((m) => m.san)).size, moves.length)
        for (const m of moves) {
          assert.ok(m.why && list(game.pos).includes(m.from + m.to), m.san)
          const next = after(game.pos, m.from + m.to)
          const replies = steps(next).filter((s) => s.over).length
          if (/they have no jump/.test(m.why)) assert.equal(replies, 0)
          if (/win more back|If they jump you/.test(m.why)) assert.ok(replies)
          if (/win more back/.test(m.why)) shots.push(next)
        }
        // Mostly random moves, to reach untidy positions.
        const pick = i % 3 ? steps(game.pos) : moves
        const m = pick[Math.floor(random() * pick.length)]
        line.push(typeof m.from === 'number' ? [name(m.from), name(m.to)] : [m.from, m.to])
      }
    }
  // Every sacrifice it praised really wins material back, whatever the reply.
  assert.ok(shots.length)
  const count = (pos) => pos.board.reduce((sum, x) => sum + x, 0)
  const resolve = (pos, us) => {
    const jumps = steps(pos).filter((s) => s.over)
    if (!jumps.length) return count(pos) * us
    const all = jumps.map((s) => resolve(play(pos, s), us))
    return pos.side === us ? Math.max(...all) : Math.min(...all)
  }
  for (const pos of shots) assert.ok(resolve(pos, -pos.side) > count(pos) * -pos.side, write(pos))
  const over = { pos: position('8/8/8/8/8/8/8/D7 b'), seen: new Map(), history: [] }
  assert.deepEqual(advise(over), { moves: [], tips: [] })
  assert.equal(suggest(position('8/8/8/8/3m4/4M3/8/8 w'), undefined, quick)[0].mate, 1)
})
