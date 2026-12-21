// Public board data and valuations, shared with the table renderer.
export const districts = [
  ['Coral', '#bf4837', 'Net Loft', 'Fish Hall', 'Cannery'],
  ['Sunrise', '#ce831c', 'Daybreak', 'East Dock', 'Sun Wharf'],
  ['Mariner', '#267b9b', 'Pilot Pier', 'Sail Loft', 'Shipyard'],
  ['Orchard', '#418657', 'Lime Bay', 'Tea Dock', 'Spice Hall'],
  ['Twilight', '#8465a3', 'West Pier', 'Star Quay', 'Night Port'],
  ['Gulf', '#146d68', 'Salt Pier', 'Pearl Bay', 'Deep Port']
]
export const board = districts.flatMap(([district, color, ...sites], group) => [
  {
    name: ['Beacon', 'Market', 'Regatta', 'Marina', 'Tavern', 'Festival'][group],
    group,
    color,
    price: 0,
    district
  },
  ...sites.map((name, i) => ({ name, group, color, district, price: 80 + i * 40 }))
])
export const fee = (round) => 10 * Math.max(0, round - 10)
export const refund = (i, level) => (board[i].price * (2 + level)) / 4
export const complete = (lots, i) =>
  lots[i].owner >= 0 &&
  board.every((b, j) => !b.price || b.group !== board[i].group || lots[j].owner === lots[i].owner)
export const rent = (lots, i) => (board[i].price / 4) * (1 + lots[i].level + Number(complete(lots, i)))
