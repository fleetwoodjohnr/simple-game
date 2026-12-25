// CPU captains. They buy, bid, build and, so that matches actually end, trade to finish districts.
import { board, groups, BOND, payoff, interest, mortgageValue } from './board.js'
import visits from './visits.json' with { type: 'json' }

export function choose(s, p, level, assets, random) {
  const hard = level === 'hard',
    easy = level === 'easy',
    loose = easy && random() < 0.3
  const { players, lots } = s,
    me = players[p],
    cash = me.cash
  const reserve = hard ? 150 : 100
  const kin = (i) =>
    board[i].group >= 0
      ? groups[board[i].group]
      : board.flatMap((b, j) => (b.kind === board[i].kind ? [j] : []))
  const count = (seat, i) => kin(i).filter((j) => j !== i && lots[j].owner === seat).length
  // Would owning site i give this seat the whole district?
  const completes = (seat, i) => board[i].group >= 0 && count(seat, i) === kin(i).length - 1
  const blocks = (seat, i) => players.some((q, j) => j !== seat && !q.out && completes(j, i))
  function value(i, seat = p) {
    const b = board[i]
    const traffic = hard ? Math.min(1.4, Math.max(0.9, visits[i] / 30000)) : 1
    let worth = b.price * traffic * (1 + count(seat, i) * 0.25)
    if (completes(seat, i)) worth += b.price
    else if (blocks(seat, i)) worth += b.price * 0.4
    return Math.round(worth) - (lots[i].mortgaged ? payoff(i) : 0)
  }
  function develop() {
    const a = assets(p)
    const redeem = a.redeem.find((i) => cash >= reserve + payoff(i))
    if (redeem !== undefined) return { t: 'redeem', i: redeem }
    const upgrades = a.upgrade.filter((i) => cash >= board[i].build + (easy ? 250 : reserve))
    if (!upgrades.length) return
    // Houses are scarce: finish one district up to hotels before spreading to the next.
    upgrades.sort((i, j) => lots[j].level - lots[i].level || (hard ? visits[j] - visits[i] : 0))
    return { t: 'upgrade', i: upgrades[0] }
  }
  function offer() {
    // One proposal every other round, so people are not pestered.
    if (s.offered[p] !== undefined && s.round - s.offered[p] < 2) return
    const mine = assets(p).transfer
    for (const group of groups) {
      const missing = group.filter((i) => lots[i].owner !== p)
      if (missing.length !== 1) continue
      const i = missing[0],
        to = lots[i].owner
      if (to < 0 || group.some((j) => lots[j].level)) continue
      // Best case for both: swap the deed that finishes their district too.
      const swap = mine.find((j) => completes(to, j) && !completes(p, j) && !group.includes(j))
      if (swap !== undefined) {
        const gap = board[i].price - board[swap].price
        const fee = (j) => (lots[j].mortgaged ? interest(j) : 0)
        if (gap + fee(i) <= cash && fee(swap) - gap <= players[to].cash)
          return { t: 'trade', to, give: [swap], want: [i], cash: gap }
      }
      const premium = Math.min(3.5, 1.6 + s.round / 30)
      const price = Math.round(board[i].price * premium)
      if (cash - price >= reserve / 2) return { t: 'trade', to, give: [], want: [i], cash: price }
    }
  }
  switch (s.phase) {
    case 'roll': {
      if (me.jail && me.passes.length && !loose) return { t: 'release', key: me.passes[0] }
      // Late in the game jail is a safe place to sit and collect.
      const early = lots.filter((l, i) => board[i].price && l.owner < 0).length > 8
      if (me.jail && early && cash > BOND + reserve && !loose) return { t: 'bond' }
      if (!loose) return develop() ?? offer() ?? { t: 'roll' }
      return { t: 'roll' }
    }
    case 'card':
      return { t: 'ack' }
    case 'buy': {
      const i = me.pos,
        price = board[i].price
      const keen = completes(p, i) ? 0 : reserve
      const buy = !loose && cash - price >= keen && value(i) >= price
      return {
        t:
          buy || (s.rules.noAuction && cash >= price + 50)
            ? 'buy'
            : s.rules.noAuction
              ? 'skip'
              : 'auction'
      }
    }
    case 'auction': {
      const { site, price } = s.auction
      const limit = loose ? 0 : Math.min(cash - (completes(p, site) ? 0 : reserve), value(site))
      if (price + 10 > limit) return { t: 'pass' }
      return {
        t: 'bid',
        add: [100, 50, 10].find((add) => price + add <= Math.min(limit, price + limit / 3)) ?? 10
      }
    }
    case 'debt': {
      const a = assets(p)
      // Mortgage loose deeds before tearing anything down.
      const loose = a.mortgage.filter(
        (i) => board[i].group < 0 || !groups[board[i].group].every((j) => lots[j].owner === p)
      )
      const sell = (list, t) => ({ t, i: list.reduce((best, j) => (value(j) < value(best) ? j : best)) })
      if (loose.length) return sell(loose, 'mortgage')
      if (a.demolish.length) return sell(a.demolish, 'demolish')
      return sell(a.mortgage, 'mortgage')
    }
    case 'trade': {
      const { from, give, want, cash: delta, givePass, wantPass } = s.trade
      // `give` comes to us, `want` leaves.
      let gain = delta + (givePass ? 50 : 0) - (wantPass ? 50 : 0)
      for (const i of give) gain += lots[i].mortgaged ? mortgageValue(i) - interest(i) : value(i)
      for (const i of want) {
        const b = board[i]
        let cost = b.price * (1 + count(p, i) * 0.4)
        if (completes(p, i) || (b.group >= 0 && count(p, i) === kin(i).length - 1)) cost += b.price
        // Handing a rival a district hurts, but holding every deed forever stalls the table.
        if (completes(from, i)) cost += b.price * Math.max(0.1, 1 - s.round / 40)
        gain -= cost
      }
      const swaps = give.some((i) => completes(p, i))
      if (swaps) gain += 200
      return { t: gain >= (loose ? -40 : 0) && cash + delta >= 0 ? 'accept' : 'decline' }
    }
    case 'manage':
      if (loose) return { t: 'end' }
      return develop() ?? offer() ?? { t: 'end' }
  }
}
