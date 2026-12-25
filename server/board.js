// name, colour, house cost, then each site: [name, price, rent by level 0–5]
/** @type {[string, string, number, ...[string, number, number[]][]][]} */
export const districts = [
  [
    'Driftwood',
    '#8a5a3b',
    50,
    ['Net Loft', 60, [2, 10, 30, 90, 160, 250]],
    ['Fish Hall', 60, [4, 20, 60, 180, 320, 450]]
  ],
  [
    'Seafoam',
    '#5fb9d4',
    50,
    ['Cannery', 100, [6, 30, 90, 270, 400, 550]],
    ['Salt Pier', 100, [6, 30, 90, 270, 400, 550]],
    ['East Dock', 120, [8, 40, 100, 300, 450, 600]]
  ],
  [
    'Coral',
    '#d4508c',
    100,
    ['Daybreak Quay', 140, [10, 50, 150, 450, 625, 750]],
    ['Sun Wharf', 140, [10, 50, 150, 450, 625, 750]],
    ['Lime Bay', 160, [12, 60, 180, 500, 700, 900]]
  ],
  [
    'Lantern',
    '#e8861f',
    100,
    ['Pilot Pier', 180, [14, 70, 200, 550, 750, 950]],
    ['Sail Loft', 180, [14, 70, 200, 550, 750, 950]],
    ['Shipyard', 200, [16, 80, 220, 600, 800, 1000]]
  ],
  [
    'Signal',
    '#cc3a30',
    150,
    ['Tea Dock', 220, [18, 90, 250, 700, 875, 1050]],
    ['Spice Hall', 220, [18, 90, 250, 700, 875, 1050]],
    ['West Pier', 240, [20, 100, 300, 750, 925, 1100]]
  ],
  [
    'Sunrise',
    '#e5bd1f',
    150,
    ['Star Quay', 260, [22, 110, 330, 800, 975, 1150]],
    ['Night Port', 260, [22, 110, 330, 800, 975, 1150]],
    ['Pearl Bay', 280, [24, 120, 360, 850, 1025, 1200]]
  ],
  [
    'Kelp',
    '#26804f',
    200,
    ['Deep Port', 300, [26, 130, 390, 900, 1100, 1275]],
    ['Regatta Club', 300, [26, 130, 390, 900, 1100, 1275]],
    ['Admiral’s Walk', 320, [28, 150, 450, 1000, 1200, 1400]]
  ],
  [
    'Royal',
    '#2b4a9b',
    200,
    ['Beacon Point', 350, [35, 175, 500, 1100, 1300, 1500]],
    ['Crown Harbor', 400, [50, 200, 600, 1400, 1700, 2000]]
  ]
]
export const tokens = ['Sloop', 'Tugboat', 'Schooner', 'Ferry', 'Cruiser', 'Trawler']
export const colors = ['#c53733', '#225aaf', '#863497', '#127449', '#b35208', '#3b3944']
export const START_CASH = 1500,
  SALARY = 200,
  BOND = 50,
  HOUSES = 32,
  HOTELS = 12
export const JAIL = 10,
  ANCHORAGE = 20

const special = {
  0: ['start', 'Home Port'],
  2: ['fund', 'Community Fund'],
  4: ['tax', 'Dock Tax', 200],
  5: ['ferry', 'Reef Line'],
  7: ['fortune', 'Harbor Fortune'],
  10: ['jail', 'Port Jail'],
  12: ['utility', 'Tidal Power'],
  15: ['ferry', 'Bay Line'],
  17: ['fund', 'Community Fund'],
  20: ['anchor', 'Free Anchorage'],
  22: ['fortune', 'Harbor Fortune'],
  25: ['ferry', 'Cape Line'],
  28: ['utility', 'Fresh Water'],
  30: ['transfer', 'Port Patrol'],
  33: ['fund', 'Community Fund'],
  35: ['ferry', 'Gulf Line'],
  36: ['fortune', 'Harbor Fortune'],
  38: ['tax', 'Cargo Tax', 100]
}
const sites = districts.flatMap(([district, color, build, ...list], group) =>
  list.map(([name, price, rents]) => ({
    kind: 'site',
    name,
    amount: 0,
    price,
    rents,
    group,
    district,
    color,
    build
  }))
)
let next = 0
export const board = Array.from({ length: 40 }, (_, i) => {
  if (!special[i]) return sites[next++]
  const [kind, name, amount = 0] = special[i]
  return {
    kind,
    name,
    amount,
    price: kind === 'ferry' ? 200 : kind === 'utility' ? 150 : 0,
    rents: [],
    group: -1,
    district: '',
    color: '#236d75',
    build: 0
  }
})
export const groups = districts.map((_, group) =>
  board.flatMap((b, i) => (b.group === group ? [i] : []))
)
// Owning every site in a district doubles bare rent, even if a neighbour is mortgaged.
export const holds = (lots, i) =>
  board[i].kind === 'site' &&
  lots[i].owner >= 0 &&
  groups[board[i].group].every((j) => lots[j].owner === lots[i].owner)
export const buildable = (lots, i) =>
  holds(lots, i) && groups[board[i].group].every((j) => !lots[j].mortgaged)
export const mortgageValue = (i) => board[i].price / 2
export const interest = (i) => Math.ceil(mortgageValue(i) / 10)
export const payoff = (i) => mortgageValue(i) + interest(i)
export const owned = (lots, i, kind) =>
  lots.filter((l, j) => l.owner === lots[i].owner && board[j].kind === kind).length
export function rent(lots, i, total = 7) {
  const { kind, price, rents } = board[i],
    { owner, mortgaged, level } = lots[i]
  if (!price || mortgaged) return 0
  if (kind === 'site') return rents[level] * (!level && holds(lots, i) ? 2 : 1)
  const count = owner < 0 ? 1 : owned(lots, i, kind)
  return kind === 'ferry' ? 25 * 2 ** (count - 1) : total * (count === 2 ? 10 : 4)
}
export const supply = (lots) => ({
  houses: HOUSES - lots.reduce((n, l) => n + (l.level < 5 ? l.level : 0), 0),
  hotels: HOTELS - lots.filter((l) => l.level === 5).length
})
export const worth = (lots, players, p) =>
  lots.reduce(
    (sum, l, i) =>
      l.owner === p
        ? sum + (l.mortgaged ? mortgageValue(i) : board[i].price) + l.level * board[i].build
        : sum,
    players[p].cash
  )
