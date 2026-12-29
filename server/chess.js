// Chess. chess.js referees; engine.js supplies the CPU's moves.
import { Chess } from 'chess.js'
import { bestMove, advantage } from './engine.js'

export const meta = {
  id: 'chess',
  name: 'Chess',
  minPlayers: 2,
  maxPlayers: 2,
  levels: ['beginner', 'easy', 'standard', 'hard'],
  options: [
    {
      key: 'side',
      label: 'Player 1 plays',
      def: 0,
      choices: [
        { v: 0, label: 'White' },
        { v: 1, label: 'Black' },
        { v: 2, label: 'Random' }
      ]
    },
    {
      // Advice is worked out in each player's own window, by src/coach.js.
      key: 'assist',
      label: 'Assist mode',
      def: 0,
      choices: [
        { v: 0, label: 'Off' },
        { v: 1, label: 'Moves and strategy' }
      ]
    }
  ]
}
export const open = true

// Moves that would return to an earlier position, so a winning CPU does not shuffle.
export function repeats(chess) {
  const short = (fen) => fen.split(' ').slice(0, 4).join(' ')
  const seen = new Set(chess.history({ verbose: true }).map((m) => short(m.before)))
  return chess
    .moves({ verbose: true })
    .filter((m) => seen.has(short(m.after)))
    .map((m) => m.from + m.to)
}

export function create(config) {
  const side = config.options?.side ?? 0,
    random = config.random ?? Math.random
  return restore(config, {
    edition: 1,
    white: side === 2 ? (random() < 0.5 ? 0 : 1) : side,
    moves: [],
    resigned: null,
    agreed: false,
    offer: false,
    offeredAt: -1
  })
}

export function restore(config, s) {
  if (s.edition !== 1 || ![0, 1].includes(s.white) || !Array.isArray(s.moves))
    throw Error('Unknown chess save')
  const { seats, random = Math.random } = config
  // Replaying the moves keeps the history that threefold repetition depends on.
  const chess = new Chess()
  for (const m of s.moves) chess.move(m)
  const seatOf = (color) => (color === 'w' ? s.white : 1 - s.white)
  const mover = () => seatOf(chess.turn())
  function ending() {
    if (s.resigned !== null) return { winner: 1 - s.resigned, reason: 'by resignation' }
    if (s.agreed) return { winner: null, reason: 'by agreement' }
    if (chess.isCheckmate()) return { winner: 1 - mover(), reason: 'by checkmate' }
    if (chess.isStalemate()) return { winner: null, reason: 'by stalemate' }
    if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
    if (chess.isThreefoldRepetition()) return { winner: null, reason: 'by threefold repetition' }
    if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'by the fifty-move rule' }
    return null
  }
  const waiting = () => (ending() ? [] : [s.offer ? 1 - mover() : mover()])
  function act(p, a) {
    const invalid = { err: 'That move is unavailable.' }
    if (waiting()[0] !== p || !a) return invalid
    if (s.offer) {
      if (a.t !== 'accept' && a.t !== 'decline') return invalid
      s.agreed = a.t === 'accept'
      s.offer = false
      return {}
    }
    if (a.t === 'resign') s.resigned = p
    else if (a.t === 'draw') {
      if (s.offeredAt === s.moves.length) return { err: 'You already offered a draw this turn.' }
      s.offeredAt = s.moves.length
      // A CPU takes the draw only when it is clearly worse off.
      if (seats[1 - p].kind === 'cpu') {
        if (advantage(chess.fen()) < 150) return { err: seats[1 - p].name + ' declines the draw.' }
        s.agreed = true
      } else s.offer = true
    } else if (a.t === 'move') {
      const { from, to, promotion } = a
      if (typeof from !== 'string' || typeof to !== 'string') return invalid
      const legal = chess
        .moves({ verbose: true })
        .find((m) => m.from === from && m.to === to && (!m.promotion || m.promotion === promotion))
      if (!legal) return invalid
      const move = { from, to, ...(legal.promotion && { promotion }) }
      chess.move(move)
      s.moves.push(move)
    } else return invalid
    return {}
  }
  return {
    state: s,
    act,
    awaiting: waiting,
    priv: () => ({}),
    pub() {
      const history = chess.history({ verbose: true }),
        end = ending()
      return {
        fen: chess.fen(),
        white: s.white,
        turn: mover(),
        check: chess.inCheck(),
        offer: s.offer,
        history: history.map((m) => m.san),
        last: history.length ? { from: history.at(-1).from, to: history.at(-1).to } : null,
        captured: history
          .filter((m) => m.captured)
          .map((m) => (m.color === 'w' ? m.captured : m.captured.toUpperCase())),
        ending: end
      }
    },
    botAct(p, level = 'standard') {
      if (s.offer) return { t: 'decline' }
      return { t: 'move', ...bestMove(chess.fen(), level, random, repeats(chess)) }
    },
    over() {
      const end = ending()
      if (!end) return null
      const moves = Math.ceil(chess.history().length / 2)
      return {
        title: end.winner === null ? 'Draw' : seats[end.winner].name + ' wins!',
        lines: [(end.winner === null ? 'Drawn ' : 'Won ') + end.reason + ' after ' + moves + ' moves.']
      }
    }
  }
}
