import { board, JAIL } from './board.js'

const card = (title, description, action, value = 0) => ({ title, description, action, value })
export const decks = {
  fortune: [
    card('Crown charter', 'Sail to Crown Harbor.', 'to', 39),
    card('Tugboat escort', 'Sail to Home Port and collect your salary.', 'to', 0),
    card('Festival night', 'Sail to West Pier. Collect your salary if you pass Home Port.', 'to', 24),
    card('Sunrise run', 'Sail to Daybreak Quay. Collect your salary if you pass Home Port.', 'to', 11),
    card('Night crossing', 'Sail to the next ferry line. Pay its owner double.', 'nearest', 'ferry'),
    card('Express crossing', 'Sail to the next ferry line. Pay its owner double.', 'nearest', 'ferry'),
    card(
      'Meter reading',
      'Sail to the next utility. Pay its owner 10× a fresh dice throw.',
      'nearest',
      'utility'
    ),
    card('Cargo dividend', 'Collect $50.', 'credit', 50),
    card('Coastguard pass', 'Keep this pass to leave jail or trade it.', 'pass'),
    card('Fog bank', 'Drift back three spaces.', 'move', -3),
    card('Missing manifest', 'Go straight to Port Jail.', 'jail'),
    card('Hull inspection', 'Pay $25 per house and $100 per hotel.', 'repairs', [25, 100]),
    card('Speeding in the channel', 'Pay a $15 fine.', 'fine', 15),
    card('Reef excursion', 'Sail to the Reef Line. Collect your salary if you pass Home Port.', 'to', 5),
    card('Harbormaster', 'You are elected. Pay every other captain $50.', 'payEach', 50),
    card('Loan matures', 'Your pier loan pays out $150.', 'credit', 150)
  ],
  fund: [
    card('Tugboat escort', 'Sail to Home Port and collect your salary.', 'to', 0),
    card('Ledger error', 'The bank owes you $200.', 'credit', 200),
    card('Ship’s surgeon', 'Pay a $50 fee.', 'fine', 50),
    card('Share sale', 'Collect $50.', 'credit', 50),
    card('Civic waiver', 'Keep this pass to leave jail or trade it.', 'pass'),
    card('Pier code violation', 'Go straight to Port Jail.', 'jail'),
    card('Holiday fund matures', 'Collect $100.', 'credit', 100),
    card('Duty refund', 'Collect $20.', 'credit', 20),
    card('Launch day', 'Collect $10 from every other captain.', 'collectEach', 10),
    card('Waterfront insurance', 'Your claim pays $100.', 'credit', 100),
    card('Infirmary bill', 'Pay $100.', 'fine', 100),
    card('Navigation school', 'Pay $50 in fees.', 'fine', 50),
    card('Pilot’s fee', 'Collect $25 for guiding a freighter.', 'credit', 25),
    card('Seawall repairs', 'Pay $40 per house and $115 per hotel.', 'repairs', [40, 115]),
    card('Regatta runner-up', 'Collect $10.', 'credit', 10),
    card('Old captain’s will', 'You inherit $100.', 'credit', 100)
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
export const die = (random) => 1 + Math.floor(random() * 6)
export function rollDice(s, random) {
  const a = die(random),
    b = die(random)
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
  if (event.action === 'move') return event.value
  if (event.action === 'to') return (event.value - pos + 40) % 40
  if (event.action === 'nearest') {
    let d = 1
    while (board[(pos + d) % 40].kind !== event.value) d++
    return d
  }
  return 0
}
