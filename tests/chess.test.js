import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { create, restore, repeats } from '../server/chess.js'
import { bestMove, perft, position } from '../server/engine.js'
import { lessons } from '../src/lessons.js'

const table = (options = {}, kind = 'local') => {
  const config = {
    options,
    seats: [
      { name: 'Mira', kind: 'local' },
      { name: 'Kai', kind }
    ]
  }
  return { config, g: create(config) }
}
const play = (g, ...moves) => {
  for (const m of moves)
    assert.deepEqual(
      g.act(g.awaiting()[0], { t: 'move', from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }),
      {},
      m
    )
}

test('the CPU move generator agrees with the published node counts', () => {
  // Standard perft positions: castling, en passant, pins and promotion all matter here.
  for (const [fen, depth, nodes] of [
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]
  ])
    assert.equal(perft(position(fen), depth), nodes, fen)
})
test('checkmate ends the game and names the winner; the side option swaps colours', () => {
  const { g } = table()
  play(g, 'f2f3', 'e7e5', 'g2g4', 'd8h4')
  assert.equal(g.over().title, 'Kai wins!')
  assert.match(g.over().lines[0], /checkmate/)
  assert.deepEqual(g.awaiting(), [])
  assert.equal(table({ side: 1 }).g.awaiting()[0], 1)
})
test('illegal and out-of-turn moves are refused', () => {
  const { g } = table()
  assert.ok(g.act(0, { t: 'move', from: 'e2', to: 'e5' }).err)
  assert.ok(g.act(1, { t: 'move', from: 'e7', to: 'e5' }).err)
  assert.ok(g.act(0, { t: 'move', from: 5, to: {} }).err)
  assert.deepEqual(g.pub().history, [])
})
test('castling, en passant and under-promotion', () => {
  const { g } = table()
  play(g, 'e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6', 'a6a5', 'g1f3', 'a5a4', 'f1e2', 'a4a3', 'e1g1')
  assert.equal(g.pub().history.at(-1), 'O-O')
  assert.deepEqual(g.pub().captured, ['p'])
  play(g, 'a3b2', 'd6c7', 'b2a1n')
  assert.match(g.pub().history.at(-1), /a1=N/)
})
test('threefold repetition survives a save', () => {
  const { g, config } = table()
  play(g, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1')
  const saved = restore(config, JSON.parse(JSON.stringify(g.state)))
  assert.deepEqual(saved.pub(), g.pub())
  play(saved, 'f6g8')
  assert.match(saved.over().lines[0], /repetition/)
})
test('resigning, draw offers between people and a CPU that declines', () => {
  const people = table().g
  assert.deepEqual(people.act(0, { t: 'draw' }), {})
  assert.deepEqual(people.awaiting(), [1])
  people.act(1, { t: 'decline' })
  assert.deepEqual(people.awaiting(), [0])
  assert.ok(people.act(0, { t: 'draw' }).err)
  play(people, 'e2e4')
  people.act(1, { t: 'draw' })
  people.act(0, { t: 'accept' })
  assert.equal(people.over().title, 'Draw')

  const solo = table({}, 'cpu').g
  assert.match(solo.act(0, { t: 'draw' }).err, /declines/)
  solo.act(0, { t: 'resign' })
  assert.equal(solo.over().title, 'Kai wins!')
})
test('the CPU mates in one, takes a free queen and always plays a legal move', () => {
  const mate = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
  for (const level of ['standard', 'hard'])
    assert.deepEqual(bestMove(mate, level), { from: 'd1', to: 'd8' })
  assert.deepEqual(bestMove('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1', 'standard'), { from: 'd2', to: 'd5' })
  assert.equal(bestMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'hard'), null)
  for (const level of ['easy', 'standard', 'hard']) {
    const { g } = table({}, 'cpu')
    for (let i = 0; i < (level === 'hard' ? 8 : 40) && !g.over(); i++) {
      const p = g.awaiting()[0]
      assert.deepEqual(g.act(p, g.botAct(p, level)), {}, level)
    }
  }
})
test('the CPU converts king and queen, or king and rook, against a lone king', () => {
  for (const fen of ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', '8/8/8/4k3/8/8/8/3RK3 w - - 0 1']) {
    const chess = new Chess(fen)
    for (let i = 0; i < 100 && !chess.isGameOver(); i++)
      chess.move(bestMove(chess.fen(), 'standard', () => 0.5, repeats(chess)))
    assert.ok(chess.isCheckmate(), fen + ' → ' + chess.fen())
  }
})
test('every lesson position, line and puzzle solution is legal', () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length)
  const load = (fen) => new Chess(fen, { skipValidation: true })
  for (const l of lessons) {
    // A strict load rejects positions that could not arise, such as a missing king.
    new Chess(l.fen)
    const game = load(l.fen)
    for (const [san, note] of l.line ?? []) {
      assert.ok(note)
      game.move(san)
    }
    if (!l.goal) continue
    assert.ok(l.hint && l.praise, l.id)
    const solutions = load(l.fen)
      .moves({ verbose: true })
      .filter((m) => {
        const after = load(m.after)
        if (l.goal === 'mate') return after.isCheckmate()
        if (l.goal === 'check') return after.inCheck()
        return l.goal.includes(m.from + m.to + (m.promotion ?? ''))
      })
    assert.ok(solutions.length, l.id)
    if (Array.isArray(l.goal)) assert.equal(solutions.length, l.goal.length, l.id)
  }
})
