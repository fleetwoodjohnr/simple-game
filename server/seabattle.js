// Sea Battle: two hidden fleets on ten-by-ten seas. A square is a number, row * 10 + column.
// The client imports the ship list and placement helpers from here too.
export const ships = [
  { name: 'Carrier', size: 5 },
  { name: 'Battleship', size: 4 },
  { name: 'Cruiser', size: 3 },
  { name: 'Submarine', size: 3 },
  { name: 'Destroyer', size: 2 }
]
export const squareName = (at) => 'ABCDEFGHIJ'[Math.floor(at / 10)] + ((at % 10) + 1)
const inSea = (at) => Number.isInteger(at) && at >= 0 && at < 100

// A ship lies right or down from the square `at`. `k` is its place in the list above.
export const covers = (k, { at, down }) =>
  Array.from({ length: ships[k].size }, (_, i) => at + i * (down ? 10 : 1))
export const inside = (k, { at, down }) => (down ? Math.floor(at / 10) : at % 10) + ships[k].size <= 10
export function valid(fleet) {
  if (!Array.isArray(fleet) || fleet.length !== ships.length) return false
  if (!fleet.every((s, k) => s && inSea(s.at) && typeof s.down === 'boolean' && inside(k, s)))
    return false
  const squares = fleet.flatMap((s, k) => covers(k, s))
  return new Set(squares).size === squares.length
}
export function scatter(random = Math.random) {
  while (true) {
    const fleet = ships.map(() => ({ at: Math.floor(random() * 100), down: random() < 0.5 }))
    if (valid(fleet)) return fleet
  }
}

const AGAIN = 1,
  SALVO = 2
export const meta = {
  id: 'seabattle',
  name: 'Sea Battle',
  minPlayers: 2,
  maxPlayers: 2,
  options: [
    {
      key: 'firing',
      label: 'Firing',
      def: 0,
      choices: [
        { v: 0, label: 'One shot each' },
        { v: AGAIN, label: 'Fire again after a hit' },
        { v: SALVO, label: 'Salvo: a shot per ship' }
      ]
    }
  ]
}
// Time to see where the last shot landed before the turn, or the shared screen, moves on.
const LOOK_MS = 1300

// Picks a square from what everyone can see, so a CPU never knows more than a person would.
export function aim({ shots, ships: shown }, level, random = Math.random) {
  const fired = new Set(shots.map((s) => s.at))
  const gone = new Set(shown.flatMap((s) => covers(s.k, s)))
  const burning = new Set(shots.filter((s) => s.hit && !gone.has(s.at)).map((s) => s.at))
  const any = (list) => list[Math.floor(random() * list.length)]
  const free = Array.from({ length: 100 }, (_, at) => at).filter((at) => !fired.has(at))
  if ((level === 'easy' && random() < 0.5) || (level !== 'hard' && !burning.size)) return any(free)
  // Count the ways each ship still afloat could lie, favouring those that explain the most hits.
  const weight = Array(100).fill(0)
  ships.forEach((_, k) => {
    if (shown.some((s) => s.k === k)) return
    for (let at = 0; at < 100; at++)
      for (const down of [false, true]) {
        if (!inside(k, { at, down })) continue
        const squares = covers(k, { at, down })
        if (squares.some((sq) => fired.has(sq) && !burning.has(sq))) continue
        const hits = squares.filter((sq) => burning.has(sq)).length
        if (burning.size && !hits) continue
        for (const sq of squares) weight[sq] += 10 ** hits
      }
  })
  const best = Math.max(...free.map((at) => weight[at]))
  return any(free.filter((at) => weight[at] === best))
}

export function create(config) {
  const { random = Math.random } = config
  return restore(config, {
    edition: 1,
    fleets: [null, null],
    shots: [[], []], // by the player who fired
    turn: random() < 0.5 ? 0 : 1,
    left: config.options?.firing === SALVO ? ships.length : 1,
    from: null, // who fired last
    pause: false
  })
}

export function restore(config, s) {
  const pair = (x, ok) => Array.isArray(x) && x.length === 2 && x.every(ok)
  if (
    s.edition !== 1 ||
    !pair(s.fleets, (f) => f === null || valid(f)) ||
    !pair(s.shots, (l) => Array.isArray(l) && l.every(inSea) && new Set(l).size === l.length) ||
    ![0, 1].includes(s.turn) ||
    ![null, 0, 1].includes(s.from) ||
    !Number.isInteger(s.left)
  )
    throw Error('Unknown sea battle save')
  const { seats, random = Math.random } = config,
    firing = config.options?.firing ?? 0
  const placing = () => s.fleets.includes(null)
  const shipAt = (sea, at) => s.fleets[sea].findIndex((ship, k) => covers(k, ship).includes(at))
  const sunk = (sea, k) => covers(k, s.fleets[sea][k]).every((at) => s.shots[1 - sea].includes(at))
  const afloat = (sea) => ships.filter((_, k) => !sunk(sea, k)).length
  const winner = () => (placing() ? -1 : [0, 1].findIndex((p) => !afloat(1 - p)))
  const waiting = () => {
    if (placing()) return [0, 1].filter((p) => !s.fleets[p])
    return s.pause || winner() >= 0 ? [] : [s.turn]
  }
  return {
    state: s,
    awaiting: waiting,
    priv: (p) => ({ fleet: s.fleets[p] }),
    act(p, a) {
      if (!a || !waiting().includes(p)) return { err: 'It is not your turn.' }
      if (placing()) {
        if (a.t !== 'place' || !valid(a.ships)) return { err: 'Those ships do not fit.' }
        s.fleets[p] = a.ships.map(({ at, down }) => ({ at, down }))
        return {}
      }
      if (a.t !== 'fire' || !inSea(a.at)) return { err: 'That shot is unavailable.' }
      if (s.shots[p].includes(a.at)) return { err: 'You already fired there.' }
      s.shots[p].push(a.at)
      s.from = p
      if (firing !== AGAIN || shipAt(1 - p, a.at) < 0) s.left--
      if (!s.left && winner() < 0) s.pause = true
      return {}
    },
    pending: () => (s.pause ? LOOK_MS : null),
    tick() {
      s.pause = false
      s.turn = 1 - s.turn
      s.left = firing === SALVO ? afloat(s.turn) : 1
    },
    // Everyone receives this, so a ship may appear only once it is sunk or the game is over.
    pub() {
      const over = winner() >= 0
      const seas = [0, 1].map((sea) => ({
        shots: s.shots[1 - sea].map((at) => ({ at, hit: shipAt(sea, at) >= 0 })),
        ships: placing()
          ? []
          : s.fleets[sea]
              .map((ship, k) => ({ k, ...ship, sunk: sunk(sea, k) }))
              .filter((ship) => over || ship.sunk)
      }))
      const { from } = s
      const at = s.shots[from]?.at(-1),
        hit = at === undefined ? -1 : shipAt(1 - from, at)
      return {
        placed: s.fleets.map(Boolean),
        turn: s.turn,
        left: s.left,
        pause: s.pause,
        over,
        seas,
        last:
          at === undefined
            ? null
            : { from, at, hit: hit >= 0, sunk: hit >= 0 && sunk(1 - from, hit) ? hit : null }
      }
    },
    botAct(p, level = 'standard') {
      if (placing()) return { t: 'place', ships: scatter(random) }
      return { t: 'fire', at: aim(this.pub().seas[1 - p], level, random) }
    },
    over() {
      const p = winner()
      if (p < 0) return null
      return {
        title: seats[p].name + ' wins!',
        lines: ['Sank the whole fleet with ' + s.shots[p].length + ' shots.']
      }
    }
  }
}
