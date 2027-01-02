// What chess and checkers share: taking turns, resigning, draw offers and the result.
// The saved state `s` holds resigned, agreed, offer and offeredAt. The game supplies the rest:
// who moves, how it ends on the board, moves played so far, whether a CPU would take a draw
// from the player to move, and how to play a move.
export function duel({ seats }, s, { mover, finish, played, concedes, move }) {
  const invalid = { err: 'That move is unavailable.' }
  function ending() {
    if (s.resigned !== null) return { winner: 1 - s.resigned, reason: 'by resignation' }
    if (s.agreed) return { winner: null, reason: 'by agreement' }
    return finish()
  }
  const awaiting = () => (ending() ? [] : [s.offer ? 1 - mover() : mover()])
  return {
    state: s,
    ending,
    awaiting,
    priv: () => ({}),
    act(p, a) {
      if (awaiting()[0] !== p || !a) return invalid
      if (s.offer) {
        if (a.t !== 'accept' && a.t !== 'decline') return invalid
        s.agreed = a.t === 'accept'
        s.offer = false
        return {}
      }
      if (a.t === 'resign') s.resigned = p
      else if (a.t === 'draw') {
        if (s.offeredAt === played()) return { err: 'You already offered a draw this turn.' }
        s.offeredAt = played()
        if (seats[1 - p].kind === 'cpu') {
          if (!concedes()) return { err: seats[1 - p].name + ' declines the draw.' }
          s.agreed = true
        } else s.offer = true
      } else if (a.t !== 'move' || typeof a.from !== 'string' || typeof a.to !== 'string' || !move(a))
        return invalid
      return {}
    },
    over() {
      const end = ending()
      if (!end) return null
      const moves = Math.ceil(played() / 2)
      return {
        title: end.winner === null ? 'Draw' : seats[end.winner].name + ' wins!',
        lines: [(end.winner === null ? 'Drawn ' : 'Won ') + end.reason + ' after ' + moves + ' moves.']
      }
    }
  }
}
