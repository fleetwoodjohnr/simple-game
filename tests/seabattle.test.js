import test from 'node:test'
import assert from 'node:assert/strict'
import { create, restore, valid, scatter, covers, ships, aim, squareName } from '../server/seabattle.js'

const table = (firing = 0) => ({
  seats: [{ name: 'Ada' }, { name: 'Ben' }],
  options: { firing },
  random: () => 0
})
// Ships along the first five rows, each starting in column 1.
const rows = [0, 10, 20, 30, 40].map((at) => ({ at, down: false }))
const wet = (n) => 50 + n
function playing(firing) {
  const g = create(table(firing))
  for (const p of [0, 1]) assert.deepEqual(g.act(p, { t: 'place', ships: rows }), {})
  assert.deepEqual(g.awaiting(), [0])
  return g
}
const fire = (g, p, at) => assert.deepEqual(g.act(p, { t: 'fire', at }), {})

test('Fleets must be five ships inside the sea without overlapping', () => {
  const swap = (k, ship) => rows.map((s, i) => (i === k ? ship : s))
  assert.ok(valid(rows))
  assert.ok(valid(swap(0, { at: 59, down: true })), 'reaches the bottom corner')
  for (const bad of [
    null,
    {},
    [],
    rows.slice(1),
    [...rows, rows[0]],
    swap(0, null),
    swap(0, { at: 6, down: false }), // would wrap onto the next row
    swap(0, { at: 60, down: true }), // would leave the bottom
    swap(1, { at: 4, down: true }), // crosses the carrier
    swap(4, { at: 0.5, down: false }),
    swap(4, { at: -1, down: false }),
    swap(4, { at: '40', down: false }),
    swap(4, { at: 40 })
  ]) {
    assert.ok(!valid(bad), JSON.stringify(bad))
    assert.ok(create(table()).act(0, { t: 'place', ships: bad }).err)
  }
  for (let i = 0; i < 200; i++) assert.ok(valid(scatter()))
  assert.equal(squareName(0) + squareName(99), 'A1J10')
})
test('Both players place in either order, once, before anyone can fire', () => {
  const g = create(table())
  assert.deepEqual(g.awaiting(), [0, 1])
  assert.ok(g.act(0, { t: 'fire', at: 3 }).err)
  assert.deepEqual(g.act(1, { t: 'place', ships: rows.map((s) => ({ ...s, extra: 1 })) }), {})
  assert.deepEqual(g.priv(1).fleet, rows)
  assert.ok(g.act(1, { t: 'place', ships: rows }).err)
  assert.deepEqual(g.pub().placed, [false, true])
  assert.deepEqual(g.act(0, { t: 'place', ships: rows }), {})
  assert.deepEqual(g.awaiting(), [0])
})
test('Classic turns alternate after a pause that shows the result', () => {
  const g = playing()
  fire(g, 0, 0)
  assert.deepEqual(g.awaiting(), [])
  assert.ok(g.pending() > 0)
  assert.deepEqual(g.pub().last, { from: 0, at: 0, hit: true, sunk: null })
  g.tick()
  assert.equal(g.pending(), null)
  assert.deepEqual(g.awaiting(), [1])
  assert.ok(g.act(0, { t: 'fire', at: 1 }).err)
  for (const at of [undefined, null, '5', 1.5, -1, 100]) assert.ok(g.act(1, { t: 'fire', at }).err)
  fire(g, 1, 99)
  assert.equal(g.pub().last.hit, false)
  g.tick()
  assert.ok(g.act(0, { t: 'fire', at: 0 }).err, 'cannot repeat a shot')
})
test('Fire again after a hit keeps the turn until a miss', () => {
  const g = playing(1)
  fire(g, 0, 0)
  assert.deepEqual(g.awaiting(), [0])
  fire(g, 0, wet(0))
  assert.ok(g.pending())
  g.tick()
  assert.deepEqual(g.awaiting(), [1])
})
test('Salvo gives one shot for each ship still afloat', () => {
  const g = playing(2)
  assert.equal(g.pub().left, 5)
  for (const at of [40, 41, wet(0), wet(1), wet(2)]) fire(g, 0, at)
  g.tick()
  assert.equal(g.pub().seas[1].ships[0].k, 4)
  assert.equal(g.pub().left, 4)
  for (let i = 0; i < 4; i++) fire(g, 1, wet(i))
  assert.deepEqual(g.awaiting(), [])
})
test('Sinking every ship wins at once and reveals both fleets', () => {
  const g = playing(1)
  const targets = rows.flatMap((s, k) => covers(k, s))
  assert.equal(targets.length, 17)
  targets.forEach((at, i) => {
    assert.equal(g.over(), null)
    assert.ok(i < 5 || g.pub().seas[1].ships.length)
    assert.equal(g.pub().seas[0].ships.length, 0)
    fire(g, 0, at)
  })
  assert.equal(g.over().title, 'Ada wins!')
  assert.match(g.over().lines[0], /17 shots/)
  assert.deepEqual([g.awaiting(), g.pending()], [[], null])
  assert.deepEqual(
    g.pub().seas.map((sea) => sea.ships.map((s) => s.sunk)),
    [Array(5).fill(false), Array(5).fill(true)]
  )
})
test('The public view is the same wherever unsunk ships lie', () => {
  // The same shots give the same results against either of Ben's fleets.
  const moved = [...rows.slice(0, 4), { at: 95, down: false }]
  const [a, b] = [rows, moved].map((fleet) => {
    const g = create(table(1))
    g.act(0, { t: 'place', ships: rows })
    g.act(1, { t: 'place', ships: fleet })
    for (const at of [0, 1, 2, 3, 4, 10, 20, 77]) fire(g, 0, at)
    return g
  })
  assert.notDeepEqual(a.priv(1), b.priv(1))
  assert.deepEqual(a.pub(), b.pub())
  assert.deepEqual(a.pub().seas[1].ships, [{ k: 0, at: 0, down: false, sunk: true }])
})
test('Saves resume in every phase, and damaged ones are refused', () => {
  const again = (g, firing) => restore(table(firing), JSON.parse(JSON.stringify(g.state)))
  const half = create(table())
  half.act(0, { t: 'place', ships: rows })
  assert.deepEqual(again(half).awaiting(), [1])
  const g = playing()
  fire(g, 0, 0)
  const back = again(g)
  assert.deepEqual(back.pub(), g.pub())
  assert.ok(back.pending())
  for (const change of [
    { edition: 2 },
    { fleets: [rows] },
    { fleets: [rows, rows.slice(1)] },
    { shots: [[1, 1], []] },
    { shots: [[100], []] },
    { turn: 2 },
    { left: null }
  ])
    assert.throws(() => restore(table(), { ...structuredClone(g.state), ...change }))
})
test('CPUs follow up on hits, and harder ones need fewer shots', () => {
  // A small repeatable generator, so this never fails by bad luck.
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const sea = { shots: [44, 45].map((at) => ({ at, hit: true })), ships: [] }
  for (const level of ['standard', 'hard'])
    for (let i = 0; i < 20; i++) assert.ok([43, 46].includes(aim(sea, level, random)))
  const average = (level) => {
    let total = 0
    for (let run = 0; run < 60; run++) {
      const fleet = scatter(random),
        view = { shots: [], ships: [] }
      while (view.ships.length < ships.length) {
        const at = aim(view, level, random)
        assert.ok(!view.shots.some((s) => s.at === at))
        const k = fleet.findIndex((s, i) => covers(i, s).includes(at))
        view.shots.push({ at, hit: k >= 0 })
        const hits = new Set(view.shots.map((s) => s.at))
        if (k >= 0 && covers(k, fleet[k]).every((sq) => hits.has(sq)))
          view.ships.push({ k, ...fleet[k] })
      }
      total += view.shots.length
    }
    return total / 60
  }
  const [easy, standard, hard] = ['easy', 'standard', 'hard'].map(average)
  console.log('Average shots to win:', { easy, standard, hard })
  assert.ok(easy > standard + 5 && standard > hard + 5)
})
