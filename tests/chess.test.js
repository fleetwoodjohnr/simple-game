import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { create, restore, repeats } from '../server/chess.js'
import { bestMove, perft, position, suggest, weigh } from '../server/engine.js'
import { advise, judge, summary } from '../src/coach.js'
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
  for (const level of ['beginner', 'easy', 'standard', 'hard']) {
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
test('Very easy loses to Easy', () => {
  let seed = 7
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  let wins = 0
  for (let n = 0; n < 6; n++) {
    const chess = new Chess(),
      strong = n % 2 ? 'w' : 'b'
    for (let i = 0; i < 200 && !chess.isGameOver(); i++)
      chess.move(bestMove(chess.fen(), chess.turn() === strong ? 'easy' : 'beginner', random))
    if (chess.isCheckmate()) wins += chess.turn() === strong ? -1 : 1
  }
  assert.ok(wins >= 4, wins + ' of 6')
})
test('the coach ranks mate first and explains real features of the position', () => {
  const quick = { depth: 3, budget: 2000 }
  const [first, ...rest] = suggest('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', [], quick)
  assert.deepEqual([first.from, first.to, first.mate], ['d1', 'd8', 1])
  assert.ok(rest.every((m) => m.score < first.score))
  const help = (line) => advise(line ? line.split(' ') : [], quick)
  const why = (line, san) => help(line).moves.find((m) => m.san === san)?.why

  assert.deepEqual(
    help('')
      .moves.slice(0, 2)
      .map((m) => m.san),
    ['e4', 'd4']
  )
  assert.match(help('').tips[0], /centre with a pawn on d4 or e4/)
  assert.match(why('e4 c5', 'Nf3'), /^Sicilian Defence: /)
  assert.match(help('e4 e5 Nf3 Nc6 Bc4').tips[0], /^Italian Game: /)
  const danger = help('e4 e5 Bc4 Nc6 Qh5')
  assert.match(danger.tips[0], /checkmate with Qxf7#/)
  assert.ok(danger.moves.every((m) => m.why.startsWith('Stops the checkmate threat.')))
  const mate = help('e4 e5 Bc4 Nc6 Qh5 Nf6')
  assert.match(mate.moves[0].why, /^Checkmate/)
  assert.match(mate.tips.join(), /^You can force checkmate/)
  assert.ok(help('e4 e5 f4 Qh4+').moves.every((m) => /check/.test(m.why)))
  assert.ok(help('e4 d5 exd5 Qxd5 Nc3').tips.includes('Your queen on d5 is under attack.'))
  // The knight takes on c7 with check and also hits the rook on a8.
  assert.match(why('d4 Nf6 Nc3 a6 Bf4 h6 Nb5 g6', 'Nxc7+'), /Forks the .*(king on e8|rook on a8)/)
})
test('the coach offers up to three distinct legal moves throughout a match', () => {
  let seed = 11
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const chess = new Chess()
  for (let i = 0; i < 120 && !chess.isGameOver(); i++) {
    const { moves, tips } = advise(chess.history(), { depth: 1, budget: 200 })
    assert.ok(moves.length > 0 && moves.length < 4 && tips.length > 0 && tips.length < 4, chess.fen())
    assert.equal(new Set(moves.map((m) => m.from + m.to)).size, moves.length)
    for (const m of moves) assert.ok(m.why && chess.moves().includes(m.san), m.san)
    // Half the moves are random, to reach untidy positions.
    const pool = i % 2 ? moves.map((m) => m.san) : chess.moves()
    chess.move(pool[Math.floor(random() * pool.length)])
  }
  assert.deepEqual(advise(['f3', 'e5', 'g4', 'Qh4#']), { moves: [], tips: [] })
})
test('the best move and the one played are compared at the same depth', () => {
  // Moving the king ignores a free queen. With no time at all, one full look is still finished.
  const fen = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1'
  for (const budget of [0, 2000]) {
    const { best, played } = weigh(fen, { from: 'e1', to: 'f1' }, { depth: 3, budget })
    assert.deepEqual([best.from, best.to], ['d2', 'd5'])
    assert.equal(best.depth, played.depth)
    assert.ok(best.score - played.score > 500)
  }
  const same = weigh(fen, { from: 'd2', to: 'd5' }, { depth: 3, budget: 2000 })
  assert.deepEqual(same.best, same.played)
})
test('the coach grades a move, says what it allows and names a better one', () => {
  const quick = { depth: 3, budget: 2000 }
  const grade = (line) => {
    const moves = line.split(' ')
    return judge(moves, moves.length - 1, quick)
  }
  assert.equal(grade('e4').grade, 'book')
  const mated = grade('e4 e5 Bc4 Nc6 Qh5 Nf6')
  assert.deepEqual([mated.grade, mated.kind, mated.color], ['blunder', 'mated', 'b'])
  assert.match(mated.notes[0], /^It allows Qxf7#. Checkmate!/)
  assert.match(mated.notes[1], /^Better: \S+\. Stops the checkmate threat/)
  assert.ok(mated.chance > 99)
  const mate = grade('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#')
  assert.deepEqual([mate.grade, mate.notes], ['best', ['Checkmate!']])
  const missed = grade('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxe5+')
  assert.deepEqual([missed.kind, missed.better.san], ['missedMate', 'Qxf7#'])
  const hung = grade('e4 e5 Qh5 Nc6 Qxh7')
  assert.deepEqual([hung.grade, hung.kind], ['blunder', 'lost'])
  assert.match(hung.notes[0], /^It allows Rxh7. Takes the queen/)
  // Notes serve both players in a recap, so they never say whose piece it is.
  assert.match(grade('e4 a6 Nf3 h6 d4 Nc6 Bc4 Nf6 Nc3').notes[0], /^(?!.*your)/)
  // A repetition throws away a won game, which only the full history shows.
  const shuffle = 'e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2 Nf6 Nf3 Ng8 Ng1 Nf6 Nf3 Ng8 Ng1'
  const drawn = grade(shuffle)
  assert.deepEqual([drawn.grade, drawn.notes[0]], ['blunder', 'It ends the game as a draw.'])
  assert.ok(Math.abs(drawn.chance - 50) < 1e-9)
})
test('the recap totals each player and suggests what to work on', () => {
  const moves = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#'.split(' ')
  const judged = moves.map((_, i) => judge(moves, i, { depth: 3, budget: 2000 }))
  const white = summary(judged, 'w'),
    black = summary(judged, 'b')
  assert.ok(white.accuracy > 85 && black.accuracy < white.accuracy)
  assert.equal(
    Object.values(white.counts).reduce((a, b) => a + b),
    4
  )
  assert.deepEqual([black.counts.blunder, black.counts.book], [1, 1])
  assert.deepEqual(white.tips, [])
  assert.match(black.tips[0].text, /^You allowed a forced checkmate once\./)
  assert.equal(black.tips[0].ply, 5)
  assert.equal(summary([], 'w').accuracy, null)
  // Every kind of error has advice, and its lesson exists. Costliest first, three at most.
  const kinds = ['mated', 'missedMate', 'lost', 'missed', 'opening', 'middlegame', 'endgame']
  kinds.forEach((kind, i) => {
    const error = (kind, loss, ply) => ({ color: 'w', grade: 'mistake', kind, loss, ply })
    const { tips } = summary([error(kind, 12, 2), error(kind, 15, 8), error('lost', 1, 0)], 'w')
    assert.equal(tips[0].ply, 8)
    assert.ok(
      lessons.some((l) => l.title === tips[0].lesson),
      kind
    )
    assert.equal(
      summary(
        kinds.map((k, j) => error(k, j === i ? 30 : 10, j)),
        'w'
      ).tips.length,
      3
    )
  })
})
test('with the coach you can take back a move and the CPU reply, and only then', () => {
  const undo = (g) => g.act(g.awaiting()[0], { t: 'undo' })
  const { g, config } = table({ assist: 2 }, 'cpu')
  assert.match(undo(g).err, /no move/)
  play(g, 'e2e4', 'd7d5')
  const before = g.pub()
  play(g, 'e4d5')
  // Not while the CPU is thinking.
  assert.ok(g.act(0, { t: 'undo' }).err && g.act(1, { t: 'undo' }).err)
  play(g, 'd8d5')
  const saved = restore(config, JSON.parse(JSON.stringify(g.state)))
  for (const game of [g, saved]) {
    assert.deepEqual(undo(game), {})
    assert.deepEqual(game.pub(), before)
    play(game, 'e4e5')
  }
  // As Black, the CPU's opening move stays.
  const black = table({ assist: 2, side: 1 }, 'cpu').g
  play(black, 'e2e4')
  assert.ok(undo(black).err)
  play(black, 'e7e5', 'g1f3')
  assert.deepEqual(undo(black), {})
  assert.deepEqual(black.pub().history, ['e4'])
  for (const [options, kind] of [
    [{ assist: 2 }, 'local'],
    [{ assist: 1 }, 'cpu'],
    [{}, 'cpu']
  ]) {
    const other = table(options, kind).g
    play(other, 'e2e4', 'e7e5')
    assert.ok(undo(other).err)
    assert.equal(other.pub().history.length, 2)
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
