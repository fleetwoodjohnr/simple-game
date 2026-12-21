import { board, rent, fee, refund } from './board.js'

export const meta = { id: 'harbor', name: 'Harbor Exchange', minPlayers: 2, maxPlayers: 6, options: [] }

export function create(config) {
  return restore(config, {
    players: config.seats.map(() => ({ cash: 500, pos: 0, out: false })),
    lots: board.map(() => ({ owner: -1, level: 0 })),
    round: 1,
    turn: 0,
    phase: 'roll',
    log: [],
    die: 0,
    trade: null,
    auction: null,
    debt: null,
    traded: false
  })
}

export function restore({ seats }, s) {
  const { players, lots } = s
  const name = (i) => seats[i].name
  const owned = (p) => lots.flatMap((lot, i) => (lot.owner === p ? [i] : []))
  const active = () => players.flatMap((p, i) => (p.out ? [] : [i]))
  function note(msg) {
    s.log.unshift(msg)
    s.log.length = Math.min(s.log.length, 6)
  }
  function next() {
    if (active().length === 1) {
      s.phase = 'over'
      return
    }
    do {
      s.turn = (s.turn + 1) % players.length
      if (!s.turn) s.round++
    } while (players[s.turn].out)
    s.phase = 'roll'
    s.traded = false
    if (fee(s.round)) charge(fee(s.round), -1)
  }
  // Keep the debt outstanding until the full amount can be paid or all
  // holdings are liquidated. A creditor receives whatever remains.
  function settle() {
    const { amount, to, resume } = s.debt
    const p = players[s.turn]
    if (p.cash < amount && owned(s.turn).length) {
      s.phase = 'debt'
      return
    }
    const cost = Math.min(p.cash, amount)
    p.cash -= cost
    if (to >= 0) players[to].cash += cost
    note(name(s.turn) + ' paid $' + cost + (to < 0 ? ' in port dues.' : ' to ' + name(to) + '.'))
    s.debt = null
    if (cost < amount) {
      p.out = true
      note(name(s.turn) + ' went bankrupt.')
      next()
    } else s.phase = resume
  }
  function charge(amount, to) {
    s.debt = { amount, to, resume: s.phase }
    settle()
  }
  function roll() {
    const p = players[s.turn]
    s.die = 1 + Math.floor(Math.random() * 6)
    p.pos = (p.pos + s.die) % board.length
    const site = board[p.pos],
      lot = lots[p.pos]
    note(name(s.turn) + ' rolled ' + s.die + ' and reached ' + site.name + '.')
    s.phase = 'manage'
    if (!site.price) {
      p.cash += 60
      note(name(s.turn) + ' earned $60 in cargo fees.')
    } else if (lot.owner === -1) s.phase = 'buy'
    else if (lot.owner !== s.turn) charge(rent(lots, p.pos), lot.owner)
  }
  function buy(p, price) {
    const i = players[s.turn].pos
    lots[i].owner = p
    players[p].cash -= price
    note(name(p) + ' bought ' + board[i].name + ' for $' + price + '.')
    s.phase = 'manage'
    s.auction = null
  }
  function advanceAuction() {
    const a = s.auction
    const n = players.length
    for (let d = 1; d <= n; d++) {
      const p = (a.bidder + d) % n
      if (!players[p].out && !a.passed.includes(p) && p !== a.high && players[p].cash >= a.next) {
        a.bidder = p
        return
      }
    }
    if (a.high >= 0) buy(a.high, a.next - 10)
    else {
      note('No bids. The site remains open.')
      s.auction = null
      s.phase = 'manage'
    }
  }
  function waiting() {
    if (s.phase === 'over') return []
    return [s.auction?.bidder ?? s.trade?.to ?? s.turn]
  }
  function upgradeable(p) {
    return owned(p).filter((i) => lots[i].level < 2 && players[p].cash >= board[i].price / 2)
  }
  function act(p, a) {
    const invalid = { err: 'That action is unavailable.' }
    if (waiting()[0] !== p) return { err: 'Wait for your turn.' }
    const player = players[p],
      i = a.i
    const here = players[s.turn].pos
    switch (s.phase) {
      case 'roll':
        if (a.t !== 'roll') return invalid
        roll()
        break
      case 'buy':
        if (a.t === 'buy' && player.cash >= board[here].price) buy(p, board[here].price)
        else if (a.t === 'auction') {
          s.phase = 'auction'
          s.auction = { bidder: p, passed: [], high: -1, next: board[here].price / 2 }
          advanceAuction()
        } else return invalid
        break
      case 'auction':
        if (a.t === 'bid' && player.cash >= s.auction.next) {
          s.auction.high = p
          s.auction.next += 10
        } else if (a.t === 'pass') s.auction.passed.push(p)
        else return invalid
        advanceAuction()
        break
      case 'debt':
        if (a.t !== 'sell' || !owned(p).includes(i)) return invalid
        player.cash += refund(i, lots[i].level)
        lots[i] = { owner: -1, level: 0 }
        note(name(p) + ' sold ' + board[i].name + ' to the port.')
        settle()
        break
      case 'manage':
        if (a.t === 'end') {
          next()
          break
        }
        if (a.t === 'upgrade' && upgradeable(p).includes(i)) {
          player.cash -= board[i].price / 2
          lots[i].level++
          note(name(p) + ' improved ' + board[i].name + '.')
          break
        }
        if (a.t === 'trade' && !s.traded) {
          // A positive cash adjustment is paid by the current player.
          const { to, give, want, cash } = a
          if (
            !active().includes(to) ||
            to === p ||
            !Number.isInteger(cash) ||
            cash > player.cash ||
            -cash > players[to].cash ||
            (give !== -1 && !owned(p).includes(give)) ||
            (want !== -1 && !owned(to).includes(want)) ||
            (give === -1 && cash <= 0) ||
            (want === -1 && cash >= 0)
          )
            return { err: 'Offer something from each side and check available funds.' }
          s.trade = { to, give, want, cash }
          s.phase = 'trade'
          s.traded = true
          break
        }
        return invalid
      case 'trade': {
        const { give, want, cash } = s.trade
        if (a.t === 'accept') {
          if (give >= 0) lots[give].owner = p
          if (want >= 0) lots[want].owner = s.turn
          player.cash += cash
          players[s.turn].cash -= cash
          note(name(p) + ' accepted a trade with ' + name(s.turn) + '.')
        } else if (a.t === 'decline') note(name(p) + ' declined the trade.')
        else return invalid
        s.trade = null
        s.phase = 'manage'
        break
      }
      default:
        return invalid
    }
    return {}
  }
  // Hard opponents factor district control, rival holdings and upcoming
  // maintenance into bidding, liquidation, upgrades and trade prices.
  function value(p, i, hard) {
    if (i < 0) return 0
    const base = board[i].price * (1 + lots[i].level / 2)
    if (!hard) return base
    const adjacent = owned(p).filter((j) => i !== j && board[j].group === board[i].group).length
    const block = active().some(
      (q) => q !== p && owned(q).filter((j) => board[i].group === board[j].group && i !== j).length === 2
    )
    return Math.round(base * (1 + adjacent * 0.12 + (adjacent === 2 ? 0.4 : 0) + (block ? 0.15 : 0)))
  }
  function botAct(p, level = 'standard') {
    const hard = level === 'hard',
      easy = level === 'easy'
    const loose = easy && Math.random() < 0.45
    const cash = players[p].cash
    const reserve = hard ? Math.max(80, fee(s.round + 2) * 2) : 50
    const here = players[s.turn].pos
    const budget = Math.min(cash - reserve, value(p, here, hard))
    switch (s.phase) {
      case 'roll':
        return { t: 'roll' }
      case 'buy':
        return { t: !loose && budget >= board[here].price ? 'buy' : 'auction' }
      case 'auction':
        return { t: !loose && budget >= s.auction.next ? 'bid' : 'pass' }
      case 'debt': {
        const assets = owned(p)
        if (!loose) assets.sort((a, b) => value(p, a, hard) - value(p, b, hard))
        return { t: 'sell', i: assets[0] }
      }
      case 'trade': {
        const { give, want, cash: delta } = s.trade
        const profit = value(p, give, hard) + delta - value(p, want, hard)
        return {
          t:
            profit >= (loose ? -25 : 0) && (delta >= 0 || cash + delta >= reserve) ? 'accept' : 'decline'
        }
      }
      case 'manage': {
        if (!s.traded && !loose) {
          for (const i of owned(p)) {
            const target = lots.findIndex(
              (l, j) => l.owner >= 0 && l.owner !== p && board[j].group === board[i].group
            )
            if (target < 0) continue
            const cost = value(lots[target].owner, target, false)
            if (cash >= cost + reserve && (!hard || value(p, target, true) > cost))
              return { t: 'trade', to: lots[target].owner, give: -1, want: target, cash: cost }
          }
        }
        const upgrades = upgradeable(p).filter((i) => cash >= board[i].price / 2 + reserve)
        if (hard) upgrades.sort((a, b) => value(p, b, true) - value(p, a, true))
        return !loose && upgrades.length ? { t: 'upgrade', i: upgrades[0] } : { t: 'end' }
      }
    }
  }
  return {
    state: s,
    pub: () => s,
    priv: (p) => ({ upgrades: upgradeable(p) }),
    awaiting: waiting,
    act,
    botAct,
    over: () =>
      s.phase === 'over'
        ? {
            title: name(active()[0]) + ' wins!',
            lines: players.map(
              (p, i) =>
                name(i) +
                (p.out ? ' went bankrupt' : ' has $' + p.cash + ' and ' + owned(i).length + ' sites')
            )
          }
        : null
  }
}
