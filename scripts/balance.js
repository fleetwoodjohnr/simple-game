import { create, restore } from '../server/harbor.js'
import assert from 'node:assert/strict'
const runs = Number(process.argv[2] ?? 500)
let seed = 171236,
  count = 0
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const levels = ['easy', 'standard', 'hard', 'mixed']
for (let n = 2; n <= 6; n++) {
  const rounds = []
  for (const level of levels)
    for (let run = 0; run < runs; run++) {
      const config = { random, seats: Array.from({ length: n }, (_, i) => ({ name: 'CPU ' + i })) }
      let g = create(config),
        step = 0
      while (!g.over()) {
        if (++step > 20000)
          throw Error(
            'Stall ' + JSON.stringify({ n, level, run, round: g.state.round, players: g.state.players })
          )
        if (step === 50) g = restore(config, JSON.parse(JSON.stringify(g.state)))
        const p = g.awaiting()[0],
          move = g.botAct(p, level === 'mixed' ? levels[p % 3] : level)
        const { err } = g.act(p, move)
        if (err) throw Error(JSON.stringify({ n, level, run, move, err }))
        const s = g.state
        assert.ok(s.pot >= 0 && s.players[p].cash >= 0)
      }
      assert.equal(g.state.players.filter((p) => !p.out).length, 1)
      assert.ok(g.state.lots.every((l) => l.owner === -1 || !g.state.players[l.owner].out))
      rounds.push(g.state.round)
      count++
    }
  rounds.sort((a, b) => a - b)
  console.log(
    n,
    'players:',
    rounds.length,
    'matches. Rounds, median',
    rounds[rounds.length / 2],
    'p95',
    rounds[Math.floor(rounds.length * 0.95)],
    'max',
    rounds.at(-1)
  )
}
console.log(count, 'completed matches')
