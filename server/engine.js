// The CPU opponent: a small 0x88 move generator and alpha-beta search. chess.js stays the
// referee. It is roughly a thousand times too slow to search with, hence this.
// ponytail: runs on the server thread for at most `budget` ms; move to a worker thread if
// a stronger (slower) opponent is ever wanted.
const PAWN = 1,
  KNIGHT = 2,
  BISHOP = 3,
  ROOK = 4,
  QUEEN = 5,
  KING = 6
const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33],
  DIAGONAL = [-17, -15, 15, 17],
  STRAIGHT = [-16, -1, 1, 16],
  ALL = [...DIAGONAL, ...STRAIGHT]
// Castling rights lost when a piece leaves or lands on a corner or king square.
const RIGHTS = new Uint8Array(128).fill(15)
for (const [square, keep] of [
  [112, 13],
  [119, 14],
  [116, 12],
  [0, 7],
  [7, 11],
  [4, 3]
])
  RIGHTS[square] = keep

const name = (sq) => 'abcdefgh'[sq & 7] + (8 - (sq >> 4))

export function position(fen) {
  const [rows, turn, castle, ep] = fen.split(' ')
  const board = new Int8Array(128),
    kings = [0, 0]
  let sq = 0
  for (const c of rows) {
    if (c === '/') sq = (sq & 0x70) + 16
    else if (c >= '1' && c <= '8') sq += +c
    else {
      const type = 'pnbrqk'.indexOf(c.toLowerCase()) + 1,
        black = c !== c.toUpperCase()
      board[sq] = black ? -type : type
      if (type === KING) kings[+black] = sq
      sq++
    }
  }
  return {
    board,
    kings,
    side: turn === 'b' ? -1 : 1,
    castle:
      (castle.includes('K') && 1) |
      (castle.includes('Q') && 2) |
      (castle.includes('k') && 4) |
      (castle.includes('q') && 8),
    ep: ep === '-' ? -1 : (8 - +ep[1]) * 16 + 'abcdefgh'.indexOf(ep[0])
  }
}

function attacked(p, sq, by) {
  const { board } = p
  // A pawn of side `by` attacks from one rank behind the target.
  for (const d of by === 1 ? [15, 17] : [-15, -17])
    if (!((sq + d) & 0x88) && board[sq + d] === by * PAWN) return true
  for (const d of KNIGHT_STEPS) if (!((sq + d) & 0x88) && board[sq + d] === by * KNIGHT) return true
  for (const d of ALL) {
    const diagonal = d === -17 || d === -15 || d === 15 || d === 17
    for (let t = sq + d, near = true; !(t & 0x88); t += d, near = false) {
      const piece = board[t] * by
      if (!board[t]) continue
      if (piece === QUEEN || piece === (diagonal ? BISHOP : ROOK) || (near && piece === KING))
        return true
      break
    }
  }
  return false
}
export const inCheck = (p, side = p.side) => attacked(p, p.kings[side === 1 ? 0 : 1], -side)

// Pseudo-legal moves; make() reports whether the mover's king survived.
function generate(p, capturesOnly) {
  const { board, side } = p,
    moves = []
  const add = (from, to, flag = '', promotion = 0) =>
    moves.push({ from, to, flag, promotion, captured: flag === 'ep' ? -side : board[to] })
  for (let from = 0; from < 120; from++) {
    if (from & 0x88) {
      from += 7
      continue
    }
    if (board[from] * side <= 0) continue
    const type = board[from] * side
    if (type === PAWN) {
      const forward = -16 * side,
        last = side === 1 ? 0 : 7,
        start = side === 1 ? 6 : 1
      const push = (to, flag) => {
        if (to >> 4 === last) for (const q of [QUEEN, KNIGHT, ROOK, BISHOP]) add(from, to, flag, q)
        else add(from, to, flag)
      }
      for (const d of [forward - 1, forward + 1]) {
        const to = from + d
        if (to & 0x88) continue
        if (board[to] * side < 0) push(to)
        else if (to === p.ep) add(from, to, 'ep')
      }
      const one = from + forward
      if (one & 0x88 || board[one]) continue
      if (!capturesOnly || one >> 4 === last) push(one)
      if (!capturesOnly && from >> 4 === start && !board[one + forward])
        add(from, one + forward, 'double')
      continue
    }
    const steps =
      type === KNIGHT ? KNIGHT_STEPS : type === BISHOP ? DIAGONAL : type === ROOK ? STRAIGHT : ALL
    const slides = type !== KNIGHT && type !== KING
    for (const d of steps)
      for (let to = from + d; !(to & 0x88); to += d) {
        if (board[to] * side > 0) break
        if (board[to] || !capturesOnly) add(from, to)
        if (board[to] || !slides) break
      }
    if (type === KING && !capturesOnly && !attacked(p, from, -side)) {
      const [short, long] = side === 1 ? [1, 2] : [4, 8]
      if (p.castle & short && !board[from + 1] && !board[from + 2] && !attacked(p, from + 1, -side))
        add(from, from + 2, 'short')
      if (
        p.castle & long &&
        !board[from - 1] &&
        !board[from - 2] &&
        !board[from - 3] &&
        !attacked(p, from - 1, -side)
      )
        add(from, from - 2, 'long')
    }
  }
  return moves
}
function make(p, m) {
  const { board, side } = p,
    piece = board[m.from]
  m.castle = p.castle
  m.wasEp = p.ep
  m.piece = piece
  board[m.to] = m.promotion ? m.promotion * side : piece
  board[m.from] = 0
  if (m.flag === 'ep') board[m.to + 16 * side] = 0
  if (m.flag === 'short') {
    board[m.from + 1] = board[m.from + 3]
    board[m.from + 3] = 0
  }
  if (m.flag === 'long') {
    board[m.from - 1] = board[m.from - 4]
    board[m.from - 4] = 0
  }
  if (piece * side === KING) p.kings[side === 1 ? 0 : 1] = m.to
  p.castle &= RIGHTS[m.from] & RIGHTS[m.to]
  p.ep = m.flag === 'double' ? m.from - 16 * side : -1
  p.side = -side
  if (!inCheck(p, side)) return true
  unmake(p, m)
  return false
}
function unmake(p, m) {
  const { board } = p,
    side = -p.side
  p.side = side
  board[m.from] = m.piece
  board[m.to] = m.flag === 'ep' ? 0 : m.captured
  if (m.flag === 'ep') board[m.to + 16 * side] = m.captured
  if (m.flag === 'short') {
    board[m.from + 3] = board[m.from + 1]
    board[m.from + 1] = 0
  }
  if (m.flag === 'long') {
    board[m.from - 4] = board[m.from - 1]
    board[m.from - 1] = 0
  }
  if (m.piece * side === KING) p.kings[side === 1 ? 0 : 1] = m.from
  p.castle = m.castle
  p.ep = m.wasEp
}
export function perft(p, depth) {
  if (!depth) return 1
  let n = 0
  for (const m of generate(p)) {
    if (!make(p, m)) continue
    n += perft(p, depth - 1)
    unmake(p, m)
  }
  return n
}

const VALUE = [0, 100, 320, 330, 500, 900, 0]
// How far a square is from the middle, 0 (centre) to 6 (corner).
const off = (sq) => Math.abs((sq >> 4) - 3.5) + Math.abs((sq & 7) - 3.5) - 1
function evaluate(p) {
  let score = 0,
    material = 0
  const { board, kings } = p
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) {
      sq += 7
      continue
    }
    const piece = board[sq]
    if (!piece) continue
    const type = Math.abs(piece),
      color = piece > 0 ? 1 : -1,
      rank = color === 1 ? 7 - (sq >> 4) : sq >> 4
    if (type !== PAWN) material += VALUE[type]
    let bonus = 0
    if (type === PAWN) {
      const file = sq & 7
      bonus = rank * rank * 3 + (file === 3 || file === 4 ? rank * 4 : 0)
    } else if (type === KNIGHT) bonus = 30 - off(sq) * 12
    else if (type === BISHOP) bonus = 15 - off(sq) * 5 - (rank === 0 ? 14 : 0)
    else if (type === ROOK) bonus = rank === 6 ? 20 : 0
    else if (type === QUEEN) bonus = 6 - off(sq) * 2
    score += color * (VALUE[type] + bonus)
  }
  const endgame = material <= 2600
  for (const [color, sq] of [
    [1, kings[0]],
    [-1, kings[1]]
  ]) {
    const rank = color === 1 ? 7 - (sq >> 4) : sq >> 4
    // Hide early, march to the middle once the heavy pieces are gone.
    score += color * (endgame ? -off(sq) * 10 : -rank * 18 + (Math.abs((sq & 7) - 3.5) > 2 ? 24 : 0))
  }
  // With a winning endgame, herd the lone king to the edge and bring ours close.
  if (endgame && Math.abs(score) > 300) {
    const lead = score > 0 ? 0 : 1,
      a = kings[lead],
      b = kings[1 - lead]
    const gap = Math.abs((a >> 4) - (b >> 4)) + Math.abs((a & 7) - (b & 7))
    score += (lead ? -1 : 1) * (off(b) * 14 + (14 - gap) * 6)
  }
  return score * p.side
}

export const MATE = 100000
const OUT = Symbol('out of time')
export const tick = (clock) => {
  if (!(++clock.n & 1023) && Date.now() > clock.end) throw OUT
}
const order = (moves, p) =>
  moves.sort(
    (a, b) =>
      (b.captured ? 10 * VALUE[Math.abs(b.captured)] - Math.abs(p.board[b.from]) : 0) +
      b.promotion * 100 -
      ((a.captured ? 10 * VALUE[Math.abs(a.captured)] - Math.abs(p.board[a.from]) : 0) +
        a.promotion * 100)
  )
function search(p, depth, alpha, beta, ply, clock) {
  tick(clock)
  // Look one ply further out of check, so a mate on the horizon is not mistaken for a gain.
  const checked = ply < 8 && inCheck(p)
  if (checked) depth = Math.max(depth, 0) + 1
  const quiet = depth <= 0
  if (quiet) {
    const stand = evaluate(p)
    if (stand >= beta || ply > 12) return stand
    alpha = Math.max(alpha, stand)
  }
  let legal = 0
  for (const m of order(generate(p, quiet), p)) {
    if (!make(p, m)) continue
    legal++
    let score
    try {
      score = -search(p, depth - 1, -beta, -alpha, ply + 1, clock)
    } finally {
      unmake(p, m)
    }
    if (score >= beta) return score
    alpha = Math.max(alpha, score)
  }
  if (!legal && !quiet) return checked ? ply - MATE : 0
  return alpha
}

const levels = {
  beginner: { depth: 1, budget: 200, slip: 0.8 },
  easy: { depth: 1, budget: 200, slip: 0.35 },
  standard: { depth: 3, budget: 600, slip: 0 },
  hard: { depth: 20, budget: 900, slip: 0 }
}
const legalMoves = (p) => generate(p).filter((m) => make(p, m) && (unmake(p, m), true))
const result = (m) => ({
  from: name(m.from),
  to: name(m.to),
  ...(m.promotion && { promotion: 'pnbrqk'[m.promotion - 1] })
})
// The best `n` moves with their scores and the depth reached, highest first, looking deeper until
// time runs out.
// `rate(move, depth, floor, clock)` scores a move, or returns floor or less if it cannot beat it.
export function deepen(moves, { depth, budget }, n, rate) {
  const clock = { n: 0, end: Infinity },
    deadline = Date.now() + budget
  let best = []
  for (let d = 1; d <= depth; d++) {
    const top = []
    try {
      for (const m of moves) {
        const floor = top[n - 1]?.score ?? -Infinity
        const score = rate(m, d - 1, floor, clock)
        if (score <= floor) continue
        top.push({ m, score, depth: d })
        top.sort((a, b) => b.score - a.score)
        top.length = Math.min(top.length, n)
      }
    } catch (e) {
      if (e !== OUT) throw e
      break
    }
    best = top
    // Always finish one full look. After that the clock counts.
    clock.end = deadline
    // Search the previous favourites first next time round.
    const ahead = best.map((x) => x.m)
    moves = [...ahead, ...moves.filter((m) => !ahead.includes(m))]
    if (best[0].score > MATE - 100) break
  }
  return best
}
// `avoid` lists moves that would repeat the position, which a side that is ahead should skip.
const rank = (p, moves, limits, n, avoid) =>
  deepen(order(moves, p), limits, n, (m, depth, floor, clock) => {
    make(p, m)
    let score
    try {
      score = -search(p, depth, -Infinity, -floor, 1, clock)
    } finally {
      unmake(p, m)
    }
    return avoid.includes(name(m.from) + name(m.to)) && score > -100 ? Math.min(score, -20) : score
  })
// Easier levels sometimes play anything. Otherwise `rank` picks from the moves, shuffled so equal
// positions do not always produce the same game.
export function choose(moves, slip, random, rank) {
  const any = (n) => Math.floor(random() * n)
  if (random() < slip) return moves[any(moves.length)]
  for (let i = moves.length - 1; i > 0; i--) {
    const j = any(i + 1)
    ;[moves[i], moves[j]] = [moves[j], moves[i]]
  }
  return rank(moves)[0].m
}
export function bestMove(fen, level = 'standard', random = Math.random, avoid = []) {
  const p = position(fen)
  const moves = legalMoves(p)
  if (!moves.length) return null
  const limits = levels[level]
  return result(choose(moves, limits.slip, random, (list) => rank(p, list, limits, 1, avoid)))
}
// `mate` counts the moves to a forced checkmate.
const rated = ({ m, score, depth }) => ({
  ...result(m),
  score,
  depth,
  ...(score > MATE - 100 && { mate: (MATE - score + 1) / 2 })
})
// Up to three good moves for the coach.
export function suggest(fen, avoid = [], limits = levels.hard) {
  const p = position(fen)
  return rank(p, legalMoves(p), limits, 3, avoid).map(rated)
}
// How the best move compares with the one played, `at` being where that one goes. Both are scored
// to the same depth, as a deeper look at only one of them would skew the difference.
export function weigh(fen, at, limits = levels.hard) {
  const p = position(fen),
    moves = legalMoves(p),
    [best] = rank(p, moves, limits, 1, [])
  const mine = moves.filter((m) => {
    const { from, to, promotion } = result(m)
    return from === at.from && to === at.to && promotion === at.promotion
  })
  const [played] =
    best.m === mine[0] ? [best] : rank(p, mine, { depth: best.depth, budget: Infinity }, 1, [])
  return { best: rated(best), played: rated(played) }
}
// Positive when the side to move is better, in hundredths of a pawn.
export const advantage = (fen) => evaluate(position(fen))
