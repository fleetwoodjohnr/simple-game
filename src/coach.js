// The chess coach: good moves with a reason each and strategy tips for whoever is to move, and
// grades for moves already played. The engine decides what is good. The reasons only state what can
// be checked on the board.
import { Chess } from 'chess.js'
import { suggest, weigh } from '../server/engine.js'
import { repeats } from '../server/chess.js'
import { chapters } from './lessons.js'

const openings = chapters.find((c) => c.title === 'Openings').lessons
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

const foe = (color) => (color === 'w' ? 'b' : 'w')
const on = (x) => names[x.type] + ' on ' + x.square
const all = (chess) => chess.board().flat().filter(Boolean)
const list = (words, last) =>
  words.length < 2 ? words.join() : words.slice(0, -1).join(', ') + last + words.at(-1)

// Attacked while undefended, or by something cheaper.
function threatened(chess, { square, type, color }) {
  const by = chess.attackers(square, foe(color))
  if (type === 'k' || !by.length) return false
  return !chess.isAttacked(square, color) || by.some((from) => worth[chess.get(from).type] < worth[type])
}
const inDanger = (chess, color) => all(chess).filter((x) => x.color === color && threatened(chess, x))

// No enemy pawn ahead of it on its own file or either neighbour.
const passed = (pieces, { square, color }) =>
  !pieces.some(
    (x) =>
      x.type === 'p' &&
      x.color !== color &&
      Math.abs(x.square.charCodeAt(0) - square.charCodeAt(0)) < 2 &&
      (color === 'w' ? x.square[1] > square[1] : x.square[1] < square[1])
  )
const isEndgame = (pieces) =>
  pieces.reduce((n, x) => n + ('pk'.includes(x.type) ? 0 : worth[x.type]), 0) <= 26

// Empty when there is nothing certain to say.
function reason(chess, m, mate, threat) {
  const after = new Chess(m.after),
    pieces = all(after),
    us = m.color,
    them = foe(us),
    moved = { square: m.to, type: m.promotion ?? m.piece, color: us },
    home = us === 'w' ? '1' : '8',
    notes = []
  if (after.isCheckmate()) return 'Checkmate!'
  if (mate) return 'Forces checkmate in ' + mate + ' moves.'
  if (chess.inCheck()) notes.push('Gets out of check.')
  if (threat && !after.moves().some((san) => san.endsWith('#')))
    notes.push('Stops the checkmate threat.')
  if (m.promotion) notes.push('Promotes to a ' + names[m.promotion] + '.')
  if (m.isKingsideCastle() || m.isQueensideCastle())
    notes.push('Castles: the king is safer and a rook joins the game.')
  if (m.captured)
    notes.push(
      'Takes the ' +
        names[m.captured] +
        (after.isAttacked(m.to, them) ? '.' : ', and nothing can take back.')
    )
  // Enemy pieces it newly attacks that are worth more than it, or undefended.
  const hits = pieces.filter(
    (x) =>
      x.color === them &&
      after.attackers(x.square, us).includes(m.to) &&
      !chess.attackers(x.square, us).includes(m.from) &&
      (worth[x.type] > worth[moved.type] || !after.isAttacked(x.square, them))
  )
  const big = hits.filter((x) => x.type !== 'p')
  if (big.length > 1) notes.push('Forks the ' + list(big.map(on), ' and the ') + '.')
  else if (after.inCheck()) notes.push('Gives check.')
  else if (hits.length) notes.push('Attacks the ' + on(big[0] ?? hits[0]) + '.')
  if (threatened(chess, { ...moved, square: m.from, type: m.piece }) && !threatened(after, moved))
    notes.push('Moves the ' + names[m.piece] + ' out of danger.')
  const saved = inDanger(chess, us).find((x) => x.square !== m.from && !threatened(after, x))
  if (saved) notes.push('Answers the threat to your ' + on(saved) + '.')
  if ('nb'.includes(m.piece) && m.from[1] === home && m.to[1] !== home && !isEndgame(pieces))
    notes.push('Develops the ' + names[m.piece] + '.')
  if (m.piece === 'p' && !m.promotion) {
    if (['d4', 'e4', 'd5', 'e5'].includes(m.to)) notes.push('Takes space in the centre.')
    else if (passed(pieces, moved)) notes.push('Advances a passed pawn.')
  }
  if (
    m.piece === 'r' &&
    m.from[0] !== m.to[0] &&
    !pieces.some((x) => x.type === 'p' && x.square[0] === m.to[0])
  )
    notes.push('Puts the rook on an open file.')
  return notes.slice(0, 2).join(' ')
}

// The mate the opponent would play if you passed.
function mateThreat(chess) {
  if (chess.inCheck()) return
  const flipped = new Chess(chess.fen())
  flipped.setTurn(foe(chess.turn()))
  return flipped.moves().find((san) => san.endsWith('#'))
}

function strategy(chess, opening, ply, score, threat) {
  const us = chess.turn(),
    pieces = all(chess),
    mine = pieces.filter((x) => x.color === us),
    theirs = pieces.filter((x) => x.color !== us),
    sum = (side) => side.reduce((n, x) => n + worth[x.type], 0),
    lead = sum(mine) - sum(theirs),
    endgame = isEndgame(pieces),
    out = []
  if (chess.inCheck())
    out.push('You are in check. Move the king, block the line or capture the attacker.')
  else if (threat) out.push('Careful: your opponent threatens checkmate with ' + threat + '.')
  const [target] = inDanger(chess, us).sort((a, b) => worth[b.type] - worth[a.type])
  if (target) out.push('Your ' + on(target) + ' is under attack.')

  if (opening && ply < 16) out.push(opening.title + ': ' + opening.text[0])
  if (ply < 30 && !endgame) {
    const rank = us === 'w' ? '1' : '8',
      centre = us === 'w' ? ['d4', 'e4'] : ['d5', 'e5']
    if (ply < 10 && !mine.some((x) => x.type === 'p' && centre.includes(x.square)))
      out.push('Fight for the centre with a pawn on ' + centre.join(' or ') + '.')
    const idle = mine.filter(
      (x) =>
        x.square[1] === rank &&
        (x.type === 'n' ? 'bg' : x.type === 'b' ? 'cf' : '').includes(x.square[0])
    )
    const rights = chess.getCastlingRights(us)
    if (idle.length > 1)
      out.push(
        'Bring out your knights and bishops. Still at home: ' +
          idle.map((x) => x.square).join(', ') +
          '.'
      )
    else if (rights.k || rights.q) out.push('Castle soon to keep your king safe.')
  }
  // Both must agree, so a trade that is half finished does not count as a lead.
  if (lead > 1 && score > 150) out.push('You are ahead. Trade pieces, but keep your pawns.')
  if (mine.length === 1) out.push('Only your king is left. Keep it off the edge and play for stalemate.')
  else if (lead < -1 && score < -150)
    out.push('You are behind. Keep pieces on and look for checks, captures and threats.')
  if (endgame && mine.length > 1) {
    const runner = mine
      .filter((x) => x.type === 'p' && passed(pieces, x))
      .sort((a, b) => (us === 'w' ? b.square[1] - a.square[1] : a.square[1] - b.square[1]))[0]
    if (theirs.length === 1 && mine.some((x) => 'qr'.includes(x.type)))
      out.push('Drive the lone king to the edge and bring your own king closer. Beware of stalemate.')
    else if (runner)
      out.push('Your ' + on(runner) + ' is passed. Support it with your king and push it.')
    else out.push('Few pieces are left, so your king can fight. Bring it toward the centre.')
  }
  if (!out.length)
    out.push('Check every capture and threat for both sides, then improve your least active piece.')
  return out.slice(0, 3)
}

// `history` is the game so far in standard notation. `limits` caps the search, as in engine.js.
export function advise(history, limits) {
  const chess = new Chess()
  let book = openings,
    opening
  history.forEach((san, i) => {
    chess.move(san)
    book = book.filter((o) => o.line[i]?.[0] === san)
    if (book.length === 1) opening = book[0]
  })
  const legal = chess.moves({ verbose: true }),
    ply = history.length,
    moves = []
  if (chess.isGameOver()) return { moves, tips: [] }
  const add = (m, why) => {
    if (!moves.some((x) => x.from === m.from && x.to === m.to))
      moves.push({ san: m.san, from: m.from, to: m.to, why })
  }
  // While the game follows a known opening, its next move comes first.
  for (const { line, title } of book) {
    if (!line[ply]) continue
    const [san, note] = line[ply]
    const same = book.filter((o) => o.line[ply]?.[0] === san).map((o) => o.title)
    add(
      legal.find((m) => m.san === san),
      same.length > 1 ? 'Can lead to the ' + list(same, ' or ') + '.' : title + ': ' + note
    )
  }
  const threat = mateThreat(chess)
  const ideas = suggest(chess.fen(), repeats(chess), limits)
  for (const { from, to, promotion, score, mate } of ideas)
    if (score > ideas[0].score - 150) {
      const m = legal.find((x) => x.from === from && x.to === to && x.promotion === promotion)
      add(
        m,
        reason(chess, m, mate, threat) || 'A quiet move that holds up when the computer looks ahead.'
      )
    }
  const tips = ideas[0].mate
    ? ['You can force checkmate. Look for checks that leave the king no way out.']
    : strategy(chess, opening, ply, ideas[0].score, threat)
  return { moves: moves.slice(0, 3), tips }
}

// From best to worst.
export const grades = {
  book: { label: 'Book move', mark: '≡' },
  best: { label: 'Best move', mark: '★' },
  excellent: { label: 'Excellent', mark: '!' },
  good: { label: 'Good', mark: '✓' },
  inaccuracy: { label: 'Inaccuracy', mark: '?!' },
  mistake: { label: 'Mistake', mark: '?' },
  blunder: { label: 'Blunder', mark: '??' }
}
export const isError = (grade) => ['inaccuracy', 'mistake', 'blunder'].includes(grade)
// Winning chances from 0 to 100, on the curve Lichess fitted to games between people.
const chance = (score) => 100 / (1 + Math.exp(-0.00368208 * score))
const LOST = -99900

// Grades move number `ply` of a game, counting from 0, by how much it hurt the mover's chances.
// The wording names no side, as a recap covers both players.
export function judge(history, ply, limits = { depth: 4, budget: 900 }) {
  const chess = new Chess()
  for (const san of history.slice(0, ply)) chess.move(san)
  const legal = chess.moves({ verbose: true }),
    find = (moves, x) =>
      moves.find((m) => m.from === x.from && m.to === x.to && m.promotion === x.promotion),
    m = legal.find((x) => x.san === history[ply]),
    threat = mateThreat(chess),
    explain = (position, move, mate, danger) =>
      reason(position, move, mate, danger).replace('to your', 'to the'),
    why = (x) => explain(chess, find(legal, x), x.mate, threat)
  const { best, played } = weigh(m.before, m, limits)
  const phase = isEndgame(all(chess)) ? 'endgame' : ply < 20 ? 'opening' : 'middlegame'
  const praise = why(played),
    ideal = why(best)
  chess.move(m.san)
  // The whole game decides repetition, which the engine cannot see.
  const drawn = chess.isDraw(),
    score = drawn ? 0 : played.score,
    now = chance(score),
    loss = Math.max(0, chance(best.score) - now)
  const book = openings.some((o) => history.slice(0, ply + 1).every((san, i) => o.line[i]?.[0] === san))
  let grade = book
    ? 'book'
    : score >= best.score
      ? 'best'
      : loss < 2
        ? 'excellent'
        : loss < 5
          ? 'good'
          : loss < 10
            ? 'inaccuracy'
            : loss < 20
              ? 'mistake'
              : 'blunder'
  // Chances barely move in a game that is already decided, but dropping a piece still counts, and so
  // does missing a mate, unless it was too long to expect anyone to see.
  if (!book && !isError(grade) && best.score - score >= 300 && !(best.mate > 3)) grade = 'inaccuracy'
  const out = {
    ply,
    color: m.color,
    san: m.san,
    grade,
    loss,
    // White's chances once the move is made.
    chance: m.color === 'w' ? now : 100 - now
  }
  if (!isError(grade))
    return {
      ...out,
      notes: [
        legal.length === 1
          ? 'The only legal move.'
          : praise || (book ? 'A well-known opening move.' : 'A solid, quiet move.')
      ]
    }

  const notes = []
  let kind = best.mate ? 'missedMate' : worth[find(legal, best).captured] > 1 ? 'missed' : phase
  if (drawn) notes.push('It ends the game as a draw.')
  else {
    const next = new Chess(m.after),
      [answer] = suggest(m.after, [], limits),
      reply = find(next.moves({ verbose: true }), answer),
      cost = explain(next, reply, answer.mate)
    if (score < LOST) kind = 'mated'
    // An even trade is no loss.
    else if (reply.captured && worth[reply.captured] > (worth[m.captured] ?? 0) && !best.mate)
      kind = 'lost'
    if (['mated', 'lost'].includes(kind) || /Forks|Promotes/.test(cost))
      notes.push(('It allows ' + reply.san + '. ' + cost).trim())
  }
  const { san, from, to } = find(legal, best)
  notes.push(('Better: ' + san + '. ' + ideal).trim())
  return { ...out, kind, better: { san, from, to }, notes }
}

const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times')
// What to work on for each kind of error, with the lesson that covers it.
const advice = {
  mated: [
    (n) => 'You allowed a forced checkmate ' + times(n) + '.',
    'Before you move, look at every check your opponent could give.',
    'Keep your king safe'
  ],
  missedMate: [
    (n) => 'You missed a forced checkmate ' + times(n) + '.',
    'When their king is short of squares, try every check first.',
    'Back-rank mate'
  ],
  lost: [
    (n) => 'You let your pieces or pawns be taken ' + times(n) + '.',
    'Check what your move leaves undefended and what it puts in reach.',
    'Before every move'
  ],
  missed: [
    (n) => 'You missed a chance to win material ' + times(n) + '.',
    'Look at every capture and fork before you choose a quiet move.',
    'The fork'
  ],
  opening: [
    (n) => 'You lost ground in the opening ' + times(n) + '.',
    'Take the centre, bring out knights and bishops, then castle.',
    'Develop your pieces'
  ],
  middlegame: [
    (n) => 'You drifted in the middlegame ' + times(n) + '.',
    'Ask what your opponent wants, then improve your least active piece.',
    'Before every move'
  ],
  endgame: [
    (n) => 'You slipped in the endgame ' + times(n) + '.',
    'Bring your king forward and push your passed pawns.',
    'Opposition and promotion'
  ]
}
// One player's game: accuracy out of 100, how many of each grade, and up to three things to work on,
// costliest first. `moves` are results from judge().
export function summary(moves, color) {
  const mine = moves.filter((m) => m.color === color),
    counts = Object.fromEntries(Object.keys(grades).map((g) => [g, 0])),
    kinds = {}
  let total = 0
  for (const m of mine) {
    counts[m.grade]++
    // Lichess's curve from lost winning chances to accuracy.
    total += Math.min(100, 103.1668 * Math.exp(-0.04354 * m.loss) - 3.1669)
    if (m.kind) (kinds[m.kind] ??= []).push(m)
  }
  const cost = (list) => list.reduce((n, m) => n + m.loss, 0)
  const tips = Object.entries(kinds)
    .sort(([, a], [, b]) => cost(b) - cost(a))
    .slice(0, 3)
    .map(([kind, list]) => {
      const [what, how, lesson] = advice[kind]
      return {
        text: what(list.length) + ' ' + how,
        lesson,
        // The worst example.
        ply: list.reduce((a, b) => (b.loss > a.loss ? b : a)).ply
      }
    })
  return { accuracy: mine.length ? Math.max(0, Math.round(total / mine.length)) : null, counts, tips }
}
