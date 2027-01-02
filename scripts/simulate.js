// Party Station's bot simulation, expanded to every size, difficulty and option.
import { modules, levels } from '../server/registry.js'
import assert from 'node:assert/strict'
for (const mod of modules) {
  const { id, minPlayers, maxPlayers, options } = mod.meta
  // The first option in every choice, then each other value of each option on its own.
  const variants = [
    {},
    ...options.flatMap((o) => o.choices.filter((c) => c.v !== o.def).map((c) => ({ [o.key]: c.v })))
  ]
  let count = 0,
    longest = 0
  for (let n = minPlayers; n <= maxPlayers; n++)
    for (const picked of variants)
      // Chess and checkers CPUs think for up to a second a move, so whole matches use the quick level.
      for (const level of id === 'chess' || id === 'checkers' ? ['easy'] : [...levels, 'mixed'])
        for (let run = 0; run < Number(process.argv[2] || 5); run++) {
          const config = {
            seats: Array.from({ length: n }, (_, i) => ({ name: 'Bot ' + i, bot: true })),
            options: picked
          }
          let game = mod.create(config)
          let steps = 0
          while (!game.over()) {
            if (++steps > 60000)
              throw Error('Stalled ' + id + ' ' + n + ' ' + JSON.stringify(picked) + ' ' + level)
            if (steps % 59 === 2) {
              const before = game.pub()
              game = mod.restore(config, JSON.parse(JSON.stringify(game.state)))
              assert.deepEqual(game.pub(), before)
            }
            const p = game.awaiting()[0]
            if (p === undefined) {
              assert.ok(game.pending?.() != null)
              game.tick()
              continue
            }
            const a = game.botAct(p, level === 'mixed' ? levels[p % 3] : level)
            assert.ok(a)
            const { err } = game.act(p, a)
            assert.ok(!err, JSON.stringify({ id, n, picked, level, p, a, err }))
            if (id === 'harbor') {
              const { players, lots } = game.pub()
              assert.ok(players.every((p) => p.cash >= 0))
              assert.ok(lots.every((l) => l.owner < 0 || !players[l.owner].out))
            }
          }
          assert.ok(game.over().title)
          count++
          longest = Math.max(longest, steps)
        }
  console.log(id, count, 'matches finished. Longest:', longest, 'steps')
}
