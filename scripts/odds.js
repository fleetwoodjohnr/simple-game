import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { board } from '../server/board.js'
import { makeDecks, detain, distance, draw, sail, returnPass, rollDice } from '../server/voyage.js'
let seed = 782345
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const matrix = () => board.map(() => board.map(() => 0))
const dice = matrix(),
  observed = matrix()
for (let from = 0; from < 40; from++) {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) dice[from][(from + a + b) % 40]++
  assert.equal(
    dice[from].reduce((a, b) => a + b),
    36
  )
}
const turns = 1000000,
  landings = board.map(() => 0),
  ends = board.map(() => 0)
let rolls = 0
for (let batch = 0; batch < 100; batch++) {
  const p = { pos: 0, jail: 0, passes: [] }
  const s = { players: [p], turn: 0, decks: makeDecks(random), motion: { id: 0 }, rollId: 0 }
  for (let i = 0; i < turns / 100; i++) {
    const from = p.pos
    s.doubles = 0
    if (p.jail && p.passes.length) {
      returnPass(s, p, p.passes[0])
      p.jail = 0
    }
    do {
      rolls++
      const mode = rollDice(s, random)
      if (mode === 'wait') break
      if (mode === 'jail') {
        landings[p.pos]++
        break
      }
      sail(s, s.dice[0] + s.dice[1])
      for (let hops = 0; ; hops++) {
        assert.ok(hops < 40)
        landings[p.pos]++
        const k = board[p.pos].kind
        if (k === 'transfer') {
          detain(s)
          landings[p.pos]++
          break
        }
        if (k !== 'fortune' && k !== 'fund') break
        const event = draw(s, k)
        if (event.action === 'jail') {
          detain(s)
          landings[p.pos]++
          break
        }
        const d = distance(p.pos, event)
        if (!d) break
        sail(s, d)
      }
    } while (s.doubles)
    ends[p.pos]++
    observed[from][p.pos]++
  }
}
assert.equal(
  ends.reduce((a, b) => a + b),
  turns
)
const csv = (rows) =>
  ['from,' + board.map((_, i) => i).join(','), ...rows.map((row, i) => i + ',' + row.join(','))].join(
    '\n'
  ) + '\n'
writeFileSync('docs/dice-counts.csv', csv(dice))
writeFileSync('docs/turn-counts.csv', csv(observed))
writeFileSync('server/visits.json', JSON.stringify(landings) + '\n')
writeFileSync(
  'docs/odds.md',
  `# Harbor Exchange movement model

One million turns across 100 shuffled voyages with seed 782345 produced ${rolls} rolls. A player uses a held pass first, otherwise attempts doubles until release. Money and insolvency are excluded. Actual player choices can change the distribution.

[Dice matrix](dice-counts.csv) gives exact counts out of 36 before special effects. [Turn matrix](turn-counts.csv) records observed start-to-end transitions including doubles, detention and card chains. Divide each entry by its row sum for a conditional probability. An empty row means no turns started there. A visit counts each landing, including intermediate cards and transfers. Multiple visits can happen in a turn. Waiting in jail only counts as an end position.

| Index | Space | Visits per 100 turns | End of turn |
|---|---|---:|---:|
` +
    board
      .map(
        ({ name }, i) =>
          '| ' +
          i +
          ' | ' +
          name +
          ' | ' +
          (landings[i] / 10000).toFixed(3) +
          ' | ' +
          (ends[i] / 10000).toFixed(3) +
          '% |'
      )
      .join('\n') +
    '\n'
)
console.log(turns, 'turns,', rolls, 'rolls')
