// American checkers: the rules, and a CPU that searches with the same deepening loop as chess.
// A step is one slide or one jump, so a multi-jump is several steps by the same player. With the
// optional-jumps rule, a step from a square to itself ends a multi-jump early.
import { choose, deepen, tick, MATE } from './engine.js'
import { duel } from './duel.js'

export const meta = {
  id: 'checkers',
  name: 'Checkers',
  minPlayers: 2,
  maxPlayers: 2,
  levels: ['beginner', 'easy', 'standard', 'hard'],
  options: [
    {
      key: 'side',
      label: 'Player 1 plays',
      def: 0,
      choices: [
        { v: 0, label: 'Black (moves first)' },
        { v: 1, label: 'White' },
        { v: 2, label: 'Random' }
      ]
    },
    {
      // Advice is worked out in each player's own window, by src/checkersCoach.js.
      key: 'assist',
      label: 'Assist mode',
      def: 0,
      choices: [
        { v: 0, label: 'Off' },
        { v: 1, label: 'Moves and strategy' }
      ]
    },
    {
      key: 'free',
      label: 'Jumps are optional',
      def: 0,
      choices: [
        { v: 0, label: 'Off' },
        { v: 1, label: 'On' }
      ]
    }
  ]
}
export const open = true

// A position is 64 squares from a8 to h1: 1 for a man and 2 for a king, negative for Black.
// `chain` is the piece in the middle of a multi-jump, or -1. `free` makes jumps optional.
export const MAN = 1,
  KING = 2
const LETTERS = { 1: 'M', 2: 'D', '-1': 'm', '-2': 'd' } // D for dame, as K is a chess king
export const name = (at) => 'abcdefgh'[at & 7] + (8 - (at >> 3))

// Written like chess's FEN, so the same board can draw it.
export function write({ board, side, chain }) {
  let text = ''
  for (let at = 0; at < 64; at++) {
    if (at && !(at & 7)) text += '/'
    text += LETTERS[board[at]] ?? 1
  }
  return text + (side === 1 ? ' w' : ' b') + (chain < 0 ? '' : ' ' + name(chain))
}
export function position(text, free = false) {
  const [rows, turn, chain] = text.split(' ')
  const board = new Int8Array(64)
  let at = 0
  for (const c of rows.replaceAll('/', ''))
    if (c >= '1' && c <= '8') at += +c
    else board[at++] = (c.toLowerCase() === 'd' ? KING : MAN) * (c === c.toUpperCase() ? 1 : -1)
  return {
    board,
    side: turn === 'w' ? 1 : -1,
    chain: chain ? (8 - +chain[1]) * 8 + 'abcdefgh'.indexOf(chain[0]) : -1,
    free
  }
}
const START = '1m1m1m1m/m1m1m1m1/1m1m1m1m/8/8/M1M1M1M1/1M1M1M1M/M1M1M1M1 b'

// Every legal step, jumps first. `over` is the square jumped, or 0 (always empty) for a slide.
export function steps({ board, side, chain, free }) {
  const jumps = [],
    slides = []
  for (let from = chain < 0 ? 0 : chain; from <= (chain < 0 ? 63 : chain); from++) {
    const piece = board[from] * side
    if (piece <= 0) continue
    for (const dy of piece === KING ? [-1, 1] : [-side])
      for (const dx of [-1, 1]) {
        const x = (from & 7) + dx,
          y = (from >> 3) + dy,
          next = y * 8 + x
        if (x < 0 || x > 7 || y < 0 || y > 7) continue
        if (!board[next]) slides.push({ from, to: next, over: 0 })
        else if (board[next] * side < 0 && x > 0 && x < 7 && y > 0 && y < 7) {
          const to = next + dy * 8 + dx
          if (!board[to]) jumps.push({ from, to, over: next })
        }
      }
  }
  if (chain >= 0) return free ? [...jumps, { from: chain, to: chain, over: 0 }] : jumps
  return free ? [...jumps, ...slides] : jumps.length ? jumps : slides
}
export function play({ board, side, chain, free }, { from, to, over }) {
  const next = { board: board.slice(), side: -side, chain: -1, free }
  if (from === to) return next
  const piece = board[from],
    crowned = piece === side * MAN && to >> 3 === (side === 1 ? 0 : 7)
  next.board[from] = 0
  next.board[to] = crowned ? side * KING : piece
  if (!over) return next
  next.board[over] = 0
  // Being crowned ends the turn, even with another jump in reach.
  const more = { ...next, side, chain: to }
  return !crowned && steps(more)[0]?.over ? more : next
}
export function perft(pos, depth) {
  if (!depth) return 1
  let n = 0
  for (const step of steps(pos)) {
    const next = play(pos, step)
    n += perft(next, next.side === pos.side ? depth : depth - 1)
  }
  return n
}

// How far a square is from the middle, 0 (centre) to 6 (corner).
const off = (at) => Math.abs((at >> 3) - 3.5) + Math.abs((at & 7) - 3.5) - 1
const gap = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)))
// Positive when the side to move is better, in hundredths of a man.
export function evaluate({ board, side }) {
  let material = 0,
    place = 0
  const men = [[], []]
  for (let at = 0; at < 64; at++) {
    const piece = board[at]
    if (!piece) continue
    const color = piece > 0 ? 1 : -1,
      king = piece * color === KING,
      row = color === 1 ? 7 - (at >> 3) : at >> 3
    men[+(color < 0)].push(at)
    material += color * (king ? 160 : 100)
    // Kings belong in the middle. Men advance, but the back row stops the other side's kings.
    place += color * (king ? 16 - off(at) * 4 : row * 4 + (row ? 0 : 16) - (off(at) > 3 ? 3 : 0))
  }
  const count = men[0].length + men[1].length
  // A lead counts for more with fewer pieces left, so the leader trades and then closes in.
  let score = material * (1 + (24 - count) / 24) + place
  if (count <= 8 && Math.abs(material) >= 60) {
    const [hunters, prey] = material > 0 ? men : [men[1], men[0]]
    let far = 0
    for (const at of hunters)
      if (Math.abs(board[at]) === KING) far += Math.min(...prey.map((other) => gap(at, other)))
    score -= Math.sign(material) * far * 6
  }
  return score * side
}
function search(pos, depth, alpha, beta, ply, clock) {
  tick(clock)
  let list = steps(pos)
  if (!list.length) return ply - MATE
  if (depth <= 0) {
    // Never stop to count in the middle of an exchange.
    if (!list[0].over) return evaluate(pos)
    if (pos.free) {
      const stand = evaluate(pos)
      if (stand >= beta) return stand
      alpha = Math.max(alpha, stand)
      list = list.filter((step) => step.over)
    }
  }
  for (const step of list) {
    const score = after(pos, step, depth, alpha, beta, ply, clock)
    if (score >= beta) return score
    alpha = Math.max(alpha, score)
  }
  return alpha
}
// The value of a step to whoever plays it. A multi-jump keeps the turn and costs no depth.
function after(pos, step, depth, alpha, beta, ply, clock) {
  const next = play(pos, step)
  return next.side === pos.side
    ? search(next, depth, alpha, beta, ply, clock)
    : -search(next, depth - 1, -beta, -alpha, ply + 1, clock)
}

const levels = {
  beginner: { depth: 1, budget: 200, slip: 0.8 },
  easy: { depth: 2, budget: 200, slip: 0.3 },
  standard: { depth: 5, budget: 600, slip: 0 },
  hard: { depth: 40, budget: 900, slip: 0 }
}
// `seen` holds earlier positions, which a side that is ahead should not return to.
const rank = (pos, list, limits, n, seen) =>
  deepen(list, limits, n, (step, depth, floor, clock) => {
    const score = after(pos, step, depth + 1, floor, Infinity, 0, clock)
    return score > -60 && seen.has(write(play(pos, step))) ? Math.min(score, -20) : score
  })
export function bestStep(pos, level = 'standard', random = Math.random, seen = new Map()) {
  const list = steps(pos),
    limits = levels[level]
  if (list.length < 2) return list[0]
  return choose(list, limits.slip, random, (order) => rank(pos, order, limits, 1, seen))
}
// Up to three good steps for the coach. `mate` counts the moves to a forced win.
export const suggest = (pos, seen = new Map(), limits = levels.hard) =>
  rank(pos, steps(pos), limits, 3, seen).map(({ m, score }) => ({
    ...m,
    score,
    ...(score > MATE - 100 && { mate: (MATE - score + 1) / 2 })
  }))

// Plays out the steps of a match, keeping what its rules and its screen need to know.
export function replay(list, free) {
  const game = { pos: position(START, free), history: [], captured: [], seen: new Map(), quiet: 0 }
  game.seen.set(write(game.pos), 1)
  for (const [from, to] of list) if (!advance(game, from, to)) throw Error('Illegal checkers step')
  return game
}
function advance(game, from, to) {
  const { pos, history, seen } = game
  const step = steps(pos).find((s) => name(s.from) === from && name(s.to) === to)
  if (!step) return false
  game.pos = play(pos, step)
  if (from !== to) {
    if (pos.chain < 0) history.push(from + (step.over ? 'x' : '-') + to)
    else history[history.length - 1] += 'x' + to
    game.quiet = step.over || Math.abs(pos.board[step.from]) === MAN ? 0 : game.quiet + 1
  }
  if (step.over) game.captured.push(LETTERS[pos.board[step.over]])
  if (game.pos.side !== pos.side) {
    const key = write(game.pos)
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  return true
}

export function create(config) {
  const side = config.options?.side ?? 0,
    random = config.random ?? Math.random
  return restore(config, {
    edition: 1,
    white: side === 2 ? (random() < 0.5 ? 0 : 1) : 1 - side,
    steps: [],
    resigned: null,
    agreed: false,
    offer: false,
    offeredAt: -1
  })
}
export function restore(config, s) {
  if (s.edition !== 1 || ![0, 1].includes(s.white) || !Array.isArray(s.steps))
    throw Error('Unknown checkers save')
  const { random = Math.random } = config
  const game = replay(s.steps, !!config.options?.free)
  const mover = () => (game.pos.side === 1 ? s.white : 1 - s.white)
  const table = duel(config, s, {
    mover,
    played: () => game.history.length,
    // A CPU takes the draw when it is clearly worse off, or not ahead and nothing has happened lately.
    concedes: () => evaluate(game.pos) >= (game.quiet >= 20 ? -50 : 150),
    finish() {
      const { board, side } = game.pos
      if (!steps(game.pos).length)
        return {
          winner: 1 - mover(),
          reason: board.some((x) => x * side > 0) ? 'by blocking every move' : 'by taking every piece'
        }
      if (game.seen.get(write(game.pos)) > 2) return { winner: null, reason: 'by threefold repetition' }
      if (game.quiet >= 80) return { winner: null, reason: 'by the forty-move rule' }
      return null
    },
    move({ from, to }) {
      if (!advance(game, from, to)) return false
      s.steps.push([from, to])
      return true
    }
  })
  return {
    ...table,
    pub() {
      const { pos, history, captured } = game
      const last = s.steps.findLast(([from, to]) => from !== to)
      return {
        fen: write(pos),
        white: s.white,
        turn: mover(),
        check: false,
        offer: s.offer,
        history,
        last: last ? { from: last[0], to: last[1] } : null,
        captured,
        ending: table.ending(),
        steps: s.steps,
        chain: pos.chain < 0 ? null : name(pos.chain),
        moves: steps(pos).map((m) => ({ from: name(m.from), to: name(m.to), jump: !!m.over }))
      }
    },
    botAct(p, level = 'standard') {
      if (s.offer) return { t: 'decline' }
      const { from, to } = bestStep(game.pos, level, random, game.seen)
      return { t: 'move', from: name(from), to: name(to) }
    }
  }
}
