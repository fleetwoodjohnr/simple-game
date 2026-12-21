import { board, groups, BOND, payoff } from './board.js'
import visits from './visits.json' with { type: 'json' }

export function choose(s, p, level, assets, random) {
  const hard = level === 'hard',
    easy = level === 'easy',
    loose = easy && random() < 0.4
  const { players, lots } = s,
    me = players[p],
    cash = me.cash,
    here = players[s.turn].pos
  const reserve = hard ? 120 : 70
  const count = (seat, i) =>
    lots.reduce(
      (n, l, j) =>
        n +
        Number(
          i !== j &&
            l.owner === seat &&
            (board[i].group >= 0 ? board[i].group === board[j].group : board[i].kind === board[j].kind)
        ),
      0
    )
  function value(i) {
    const b = board[i],
      n = count(p, i)
    // Score with per-landing visit frequency, and a premium for a set or a block.
    const traffic = hard ? Math.min(1.6, visits[i] / 28000) : 1
    const blocking = hard && b.group >= 0 && players.some((_, q) => q !== p && count(q, i) === 2)
    return (
      Math.round(b.price * (traffic + n * 0.12 + (n === 2 ? 0.5 : 0) + (blocking ? 0.14 : 0))) -
      (lots[i].mortgaged ? payoff(i) : 0)
    )
  }
  switch (s.phase) {
    case 'roll':
      if (me.jail && me.passes.length && !loose) return { t: 'release', key: me.passes[0] }
      if (me.jail && cash > BOND + reserve && !loose && (!hard || s.round < 10)) return { t: 'bond' }
      return { t: 'roll' }
    case 'card':
      return { t: 'ack' }
    case 'buy':
      return {
        t:
          !loose && cash >= reserve + board[here].price && value(here) >= board[here].price
            ? 'buy'
            : 'auction'
      }
    case 'auction':
      return { t: !loose && s.auction.next <= Math.min(cash - reserve, value(here)) ? 'bid' : 'pass' }
    case 'debt': {
      const a = assets(p),
        t = a.mortgage.length ? 'mortgage' : 'demolish',
        choices = a[t]
      const i = loose ? choices[0] : choices.reduce((best, j) => (value(j) < value(best) ? j : best))
      return { t, i }
    }
    case 'trade': {
      const { give, want, cash: delta, givePass, wantPass } = s.trade
      const price = (ids) => ids.reduce((n, i) => n + value(i), 0)
      const net = delta + price(give) - price(want) + (givePass ? 35 : 0) - (wantPass ? 35 : 0)
      return { t: net >= (loose ? -25 : 0) && cash + delta >= reserve ? 'accept' : 'decline' }
    }
    case 'manage': {
      if (loose) return { t: 'end' }
      const a = assets(p)
      const redeem = a.redeem.find((i) => cash >= reserve + payoff(i))
      if (redeem !== undefined) return { t: 'redeem', i: redeem }
      const upgrades = a.upgrade.filter((i) => cash >= board[i].build + reserve)
      if (upgrades.length) {
        if (hard) upgrades.sort((i, j) => visits[j] - visits[i])
        return { t: 'upgrade', i: upgrades[0] }
      }
      if (!s.traded && cash > reserve + 100) {
        for (const group of groups) {
          const owned = group.filter((i) => lots[i].owner === p)
          if (!owned.length) continue
          const i = group.find((i) => lots[i].owner >= 0 && lots[i].owner !== p && !lots[i].mortgaged)
          if (i === undefined) continue
          const cost = Math.round(board[i].price * (owned.length === 2 ? 1.3 : 1.1))
          if (cash < cost + reserve || value(i) < cost) continue
          const to = lots[i].owner
          const give = hard
            ? a.transfer
                .filter(
                  (j) =>
                    !lots[j].mortgaged &&
                    count(p, j) === 0 &&
                    board[j].price < cost * 0.7 &&
                    value(j) < board[j].price
                )
                .slice(0, 1)
            : []
          return {
            t: 'trade',
            to,
            give,
            want: [i],
            cash: cost - (give.length ? board[give[0]].price : 0)
          }
        }
      }
      return { t: 'end' }
    }
  }
}
