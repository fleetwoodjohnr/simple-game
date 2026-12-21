import { board, JAIL } from './board.js'

const card = (title, description, action, value = 0) => ({ title, description, action, value })
export const decks = {
  fortune: [
    card('Following wind', 'Sail four spaces ahead.', 'move', 4),
    card('Fog bank', 'Backtrack three spaces.', 'move', -3),
    card('Night crossing', 'Take the next ferry landing.', 'nearest', 'ferry'),
    card('Tugboat escort', 'Return directly to Home Port and collect your cargo payment.', 'home'),
    card('Salvage rights', 'A diver recovers a lost anchor. Collect $100.', 'credit', 100),
    card('Pearl diver', 'Sell a rare pearl for $75.', 'credit', 75),
    card('Broken mast', 'Pay a $60 safety penalty into the pot.', 'fine', 60),
    card('Oil spill', 'Pay $90 for the cleanup.', 'fine', 90),
    card('Harbor pilot', 'Pilot a freighter in for $45.', 'credit', 45),
    card('Missing manifest', 'Report directly to Port Jail.', 'jail'),
    card('Coastguard pass', 'Keep this pass to leave jail or trade it.', 'pass'),
    card('Hull inspection', 'Pay $15 per building level into the pot.', 'repairs', 15),
    card('Drifting cargo', 'Sail back to the previous dock.', 'move', -1),
    card('Reef rescue', 'Earn $65 helping a stranded crew.', 'credit', 65),
    card('Customs check', 'Pay a $45 customs penalty.', 'fine', 45),
    card('Shore leave', 'Visit the next cargo market.', 'nearest', 'market')
  ],
  fund: [
    card('Library fundraiser', 'Contribute $40 to the community pot.', 'fine', 40),
    card('Harbor festival', 'Your stall earns $70.', 'credit', 70),
    card('Storm damage', 'Pay $20 per building level for seawall repairs.', 'repairs', 20),
    card('Civic waiver', 'Keep this pass to leave jail or trade it.', 'pass'),
    card('Pier code violation', 'Go straight to Port Jail.', 'jail'),
    card('Founders’ prize', 'The council awards you $95.', 'credit', 95),
    card('Harbor cleanup', 'Pay a $55 litter penalty.', 'fine', 55),
    card('Grand parade', 'Join the next ferry landing.', 'nearest', 'ferry'),
    card('Safe harbor', 'Sail to Free Anchorage and collect the pot.', 'anchor'),
    card('New charts', 'Advance two spaces.', 'move', 2),
    card('Lifeboat donation', 'Pay $35 into the community pot.', 'fine', 35),
    card('Waterfront insurance', 'Your claim pays $85.', 'credit', 85),
    card('Open studios', 'Local artists pay you $50.', 'credit', 50),
    card('Night watch', 'Pay $75 for an unlit pier.', 'fine', 75),
    card('School regatta', 'Your crew earns $30.', 'credit', 30),
    card('Old harbor trail', 'Sail back five spaces.', 'move', -5)
  ]
}

export const deckNames = ['fortune', 'fund']
export function makeDecks(random) {
  return Object.fromEntries(
    deckNames.map((key) => {
      const cards = decks[key].map((_, i) => i)
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[cards[i], cards[j]] = [cards[j], cards[i]]
      }
      return [key, cards]
    })
  )
}
export function returnPass(s, p, key) {
  p.passes.splice(p.passes.indexOf(key), 1)
  s.decks[key].push(decks[key].findIndex((c) => c.action === 'pass'))
}
// The same movement code powers real games and the statistical model.
// Each stop gets a chance to resolve its own landing, including chained draws.
export function sail(s, steps) {
  const p = s.players[s.turn],
    start = p.pos
  p.pos = (start + steps + 40) % 40
  s.motion = { id: s.motion.id + 1, seat: s.turn, start, steps }
  return start + steps >= 40
}
export function detain(s) {
  const p = s.players[s.turn]
  s.motion = { id: s.motion.id + 1, seat: s.turn, start: p.pos, steps: 0 }
  p.pos = JAIL
  p.jail = 1
  s.doubles = 0
}
export function rollDice(s, random) {
  const a = 1 + Math.floor(random() * 6),
    b = 1 + Math.floor(random() * 6)
  s.dice = [a, b]
  s.rollId++
  const p = s.players[s.turn]
  if (p.jail) {
    s.doubles = 0
    if (a === b) {
      p.jail = 0
      return 'move'
    }
    if (p.jail === 3) {
      p.jail = 0
      return 'bond'
    }
    p.jail++
    return 'wait'
  }
  s.doubles = a === b ? s.doubles + 1 : 0
  if (s.doubles === 3) {
    detain(s)
    return 'jail'
  }
  return 'move'
}
export function draw(s, key) {
  const pile = s.decks[key],
    index = pile.shift(),
    event = decks[key][index]
  if (event.action !== 'pass') pile.push(index)
  else s.players[s.turn].passes.push(key)
  return { key, index, ...event }
}
export function distance(pos, event) {
  if (event.action === 'home') return 40 - pos
  if (event.action === 'anchor') return (20 - pos + 40) % 40
  if (event.action === 'move') return event.value
  if (event.action === 'nearest') {
    let d = 1
    while (board[(pos + d) % 40].kind !== event.value) d++
    return d
  }
  return 0
}
