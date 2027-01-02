// Chess. chess.js referees; engine.js supplies the CPU's moves.
import { Chess } from 'chess.js'
import { bestMove, advantage } from './engine.js'
import { duel } from './duel.js'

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
        { v: 1, label: 'Moves and strategy' },
        { v: 2, label: 'Coach grades my moves' }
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
  const { random = Math.random } = config
  // Replaying the moves keeps the history that threefold repetition depends on.
  const chess = new Chess()
  for (const m of s.moves) chess.move(m)
  const mover = () => (chess.turn() === 'w' ? s.white : 1 - s.white)
  const table = duel(config, s, {
    mover,
    played: () => s.moves.length,
    // A CPU takes the draw only when it is clearly worse off.
    concedes: () => advantage(chess.fen()) >= 150,
    finish() {
      if (chess.isCheckmate()) return { winner: 1 - mover(), reason: 'by checkmate' }
      if (chess.isStalemate()) return { winner: null, reason: 'by stalemate' }
      if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
      if (chess.isThreefoldRepetition()) return { winner: null, reason: 'by threefold repetition' }
      if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'by the fifty-move rule' }
      return null
    },
    move({ from, to, promotion }) {
      const legal = chess
        .moves({ verbose: true })
        .find((m) => m.from === from && m.to === to && (!m.promotion || m.promotion === promotion))
      if (!legal) return false
      const move = { from, to, ...(legal.promotion && { promotion }) }
      chess.move(move)
      s.moves.push(move)
      return true
    }
  })
  return {
    ...table,
    // With the coach, you may take back your last move and the CPU's reply to it.
    act(p, a) {
      if (a?.t !== 'undo') return table.act(p, a)
      if (
        config.options?.assist !== 2 ||
        config.seats[1 - p].kind !== 'cpu' ||
        table.awaiting()[0] !== p ||
        s.moves.length < 2
      )
        return { err: 'There is no move to take back.' }
      chess.undo()
      chess.undo()
      s.moves.length -= 2
      return {}
    },
    pub() {
      const history = chess.history({ verbose: true })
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
        ending: table.ending()
      }
    },
    botAct(p, level = 'standard') {
      if (s.offer) return { t: 'decline' }
      return { t: 'move', ...bestMove(chess.fen(), level, random, repeats(chess)) }
    }
  }
}
