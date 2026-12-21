// The circuit starts at the shipyard. IDs never depend on translated labels.
export const districts = [
  ['Coral', '#d2543b', 'Net Loft', 'Fish Hall', 'Cannery'],
  ['Sunrise', '#de951b', 'Daybreak', 'East Dock', 'Sun Wharf'],
  ['Mariner', '#2483a8', 'Pilot Pier', 'Sail Loft', 'Shipyard'],
  ['Orchard', '#579440', 'Lime Bay', 'Tea Dock', 'Spice Hall'],
  ['Twilight', '#9962b3', 'West Pier', 'Star Quay', 'Night Port'],
  ['Gulf', '#168277', 'Salt Pier', 'Pearl Bay', 'Deep Port']
]
export const tokens = ['Sloop', 'Tugboat', 'Schooner', 'Ferry', 'Cruiser', 'Trawler']
export const colors = ['#c53733', '#225aaf', '#863497', '#127449', '#b35208', '#3b3944']
export const START_CASH = 900,
  SALARY = 90,
  BOND = 50,
  UPKEEP = 6
export const JAIL = 12,
  ANCHORAGE = 20
const special = {
  0: ['start', 'Home Port'],
  3: ['fortune', 'Harbor Fortune'],
  5: ['ferry', 'Reef Line'],
  6: ['fund', 'Community Fund'],
  8: ['tax', 'Dock Tax', 65],
  10: ['market', 'Fish Market'],
  12: ['jail', 'Port Jail'],
  13: ['utility', 'Tidal Power'],
  15: ['ferry', 'Bay Line'],
  17: ['fortune', 'Harbor Fortune'],
  19: ['tax', 'Cargo Tax', 80],
  20: ['anchor', 'Free Anchorage'],
  22: ['fund', 'Community Fund'],
  24: ['market', 'Tea Market'],
  25: ['ferry', 'Cape Line'],
  27: ['utility', 'Fresh Water'],
  29: ['transfer', 'Port Patrol'],
  30: ['market', 'Spice Market'],
  32: ['tax', 'Port Tax', 95],
  34: ['fortune', 'Harbor Fortune'],
  35: ['ferry', 'Gulf Line'],
  37: ['fund', 'Community Fund']
}
let site = 0
export const board = Array.from({ length: 40 }, (_, i) => {
  if (special[i]) {
    const [kind, name, amount = 0] = special[i]
    return {
      kind,
      name,
      amount,
      price: kind === 'ferry' ? 180 : kind === 'utility' ? 140 : 0,
      group: -1,
      district: '',
      color: '#236d75',
      build: 0
    }
  }
  const group = Math.floor(site / 3),
    offset = site++ % 3
  const [district, color, ...names] = districts[group]
  return {
    kind: 'site',
    name: names[offset],
    amount: 0,
    price: 100 + group * 20 + offset * 20,
    group,
    district,
    color,
    build: 50 + group * 10
  }
})
export const groups = districts.map((_, group) =>
  board.flatMap((b, i) => (b.group === group ? [i] : []))
)
export const complete = (lots, i) =>
  lots[i].owner >= 0 &&
  board[i].kind === 'site' &&
  groups[board[i].group].every((j) => lots[i].owner === lots[j].owner && !lots[j].mortgaged)
export const payoff = (i) => Math.ceil((board[i].price * 55) / 100)
export function rent(lots, i, total = 7) {
  const { kind, price } = board[i],
    { owner, mortgaged, level } = lots[i]
  if (!price || mortgaged) return 0
  if (kind === 'site') return (price / 5) * [complete(lots, i) ? 2 : 1, 3, 5, 8, 12, 17][level]
  const count =
    owner < 0
      ? 1
      : lots.filter((l, j) => l.owner === owner && !l.mortgaged && board[j].kind === kind).length
  return kind === 'ferry' ? 35 * count : total * (count === 2 ? 12 : 5)
}
