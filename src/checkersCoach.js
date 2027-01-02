// The checkers coach: good moves with a reason each, and strategy tips, for whoever is to move.
// The CPU's search decides what is good. The reasons only state what can be checked on the board.
import { steps, play, suggest, name, KING } from '../server/checkers.js'

const side = (pos, color) => Array.from(pos.board.keys()).filter((at) => pos.board[at] * color > 0)
const isKing = (pos, at) => Math.abs(pos.board[at]) === KING
const passed = (pos) => ({ ...pos, side: -pos.side, chain: -1 })
// What the side to move has beyond the other side, in checkers. A king counts for one and a half.
const lead = (pos) =>
  pos.board.reduce((n, x) => n + Math.sign(x) * (Math.abs(x) === KING ? 1.5 : 1), 0) * pos.side
// The same once every jump has been played out.
function settle(pos) {
  const jumps = steps(pos).filter((s) => s.over)
  let best = !jumps.length || pos.free ? lead(pos) : -Infinity
  for (const step of jumps) best = Math.max(best, outcome(pos, step))
  return best
}
function outcome(pos, step) {
  const next = play(pos, step)
  return next.side === pos.side ? settle(next) : -settle(next)
}
const threatens = (pos) => settle(pos) > lead(pos)
// How many pieces a jump can take before the turn ends.
function run(pos, step) {
  if (!step.over) return 0
  const next = play(pos, step)
  return 1 + (next.side === pos.side ? Math.max(...steps(next).map((s) => run(next, s))) : 0)
}
// A checker that no enemy piece stands in front of.
function clear(pos, at) {
  const color = Math.sign(pos.board[at])
  return !isKing(pos, at) && !side(pos, -color).some((x) => ((at >> 3) - (x >> 3)) * color > 0)
}
const middle = (at) => (at & 7) > 1 && (at & 7) < 6 && at >> 3 > 2 && at >> 3 < 5

function reason(pos, step, mate) {
  const { from, to, over } = step
  if (from === to) return 'Stopping here leaves you better placed than jumping on.'
  const next = play(pos, step),
    notes = []
  if (mate === 1) return 'Wins the game.'
  if (mate) return 'Forces a win in ' + mate + ' moves.'
  if (steps(pos).length === 1) notes.push('Your only legal move.')
  if (over) {
    const n = run(pos, step),
      gain = outcome(pos, step) - lead(pos)
    notes.push(
      (n > 1
        ? 'Jumps ' + n + ' pieces in a row.'
        : isKing(pos, over)
          ? 'Jumps a king.'
          : 'Jumps a checker.') +
        (gain > 0 ? ' You come out ahead.' : gain < 0 ? '' : ' They can jump back to even it up.')
    )
  }
  if (isKing(next, to) && !isKing(pos, from)) notes.push('Reaches the far row and becomes a king.')
  if (!over) {
    const reply = steps(next).some((s) => s.over),
      swing = -settle(next) + lead(next)
    if (swing > 0) notes.push('Gives up a piece to win more back.')
    else if (swing < 0)
      notes.push('They gain from the next jumps, but the computer finds little better.')
    else {
      if (threatens(passed(pos))) notes.push('Deals with their threat to jump.')
      if (reply) notes.push('If they jump you, you can jump back.')
      else if (!threatens(pos) && threatens(passed(next))) notes.push('Threatens a jump.')
    }
    if (clear(next, to)) notes.push('Has a clear run to be crowned.')
    if (middle(to) && !middle(from)) notes.push('Moves into the middle of the board.')
    if (!notes.length) notes.push('A safe move: they have no jump after it.')
  }
  return notes.slice(0, 2).join(' ')
}

function strategy(pos, turns) {
  const list = steps(pos),
    mine = side(pos, pos.side),
    theirs = side(pos, -pos.side),
    ahead = lead(pos),
    out = []
  if (pos.free && pos.chain >= 0) out.push('You may jump again or end your turn.')
  else if (list[0].over && !pos.free)
    out.push(
      list.length > 1
        ? 'You must jump. Compare where each jump leaves you.'
        : 'You must jump, and there is only one way.'
    )
  else if (threatens(passed(pos)))
    out.push('Careful: they are ready to jump you. Move away, block, or set up a jump back.')
  const near = theirs.find((at) => {
    const rows = pos.side === 1 ? 7 - (at >> 3) : at >> 3
    return !isKing(pos, at) && rows < 3
  })
  if (near !== undefined) out.push('Their checker on ' + name(near) + ' is close to being crowned.')
  const runner = mine.find((at) => clear(pos, at))
  if (runner !== undefined)
    out.push('Your checker on ' + name(runner) + ' has a clear run to be crowned.')
  if (theirs.length && mine.length === 1 && ahead < 0)
    out.push('Shelter in a double corner, by g1 and h2 or a7 and b8, and play for a draw.')
  else if (ahead >= 1) out.push('You are ahead. Trade one for one whenever you can.')
  else if (ahead <= -1) out.push('You are behind. Avoid even trades and look for two-for-one jumps.')
  if (mine.some((at) => isKing(pos, at)) && theirs.some((at) => !isKing(pos, at)))
    out.push('Use your king to attack checkers from behind. They cannot jump backwards.')
  if (turns < 16)
    out.push(
      'Keep most of your back row at home. It stops them making kings.',
      'Head for the middle. A checker at the edge has only one way forward.'
    )
  out.push('Before you move, check what it lets them jump.')
  return out.slice(0, 3)
}

// `game` comes from replay() in server/checkers.js. `limits` caps the search, as in engine.js.
export function advise({ pos, seen, history }, limits) {
  if (!steps(pos).length) return { moves: [], tips: [] }
  const ideas = suggest(pos, seen, limits)
  const moves = ideas
    .filter((m) => m.score > ideas[0].score - 60)
    .map((m) => ({
      san: m.from === m.to ? 'End turn' : name(m.from) + (m.over ? 'x' : '-') + name(m.to),
      from: name(m.from),
      to: name(m.to),
      why: reason(pos, m, m.mate)
    }))
  return {
    moves,
    tips: ideas[0].mate
      ? ['You can force a win. Look for jumps and squeezes that leave them no move.']
      : strategy(pos, history.length)
  }
}
