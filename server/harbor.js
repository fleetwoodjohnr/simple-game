import { board, groups, complete, payoff, rent, SALARY, BOND, START_CASH, UPKEEP } from './board.js'
import { makeDecks, draw, returnPass, sail, rollDice, distance, detain } from './voyage.js'
import { restore as restoreLegacy, meta } from './legacy/harbor.js'
import { choose } from './skipper.js'
export { meta }

const empty = () => ({ owner: -1, level: 0, mortgaged: false })
export function create(config) {
  const random = config.random ?? Math.random
  return restore(config, {
    edition: 2,
    players: config.seats.map((seat, i) => ({
      cash: START_CASH,
      pos: 0,
      out: false,
      jail: 0,
      passes: [],
      token: seat.token ?? i
    })),
    lots: board.map(empty),
    decks: makeDecks(random),
    pot: 0,
    winPot: null,
    event: null,
    dice: [0, 0],
    doubles: 0,
    rollId: 0,
    motion: { id: 0, seat: 0, start: 0, steps: 0 },
    round: 1,
    turn: 0,
    phase: 'roll',
    log: [],
    trade: null,
    traded: false,
    auction: null,
    debt: null
  })
}

export function restore(config, s) {
  if (s.edition === undefined && s.lots?.length === 24) return restoreLegacy(config, s)
  if (s.edition !== 2 || s.lots?.length !== 40 || !s.decks) throw Error('Unknown harbor save')
  const { players, lots } = s,
    { seats, random = Math.random } = config
  const name = (i) => seats[i].name
  const owned = (p) => lots.flatMap((l, i) => (l.owner === p ? [i] : []))
  const alive = () => players.flatMap((p, i) => (p.out ? [] : [i]))
  const note = (msg) => {
    s.log.unshift(msg)
    if (s.log.length > 12) s.log.pop()
  }
  const waiting = () => (s.phase === 'over' ? [] : [s.trade?.to ?? s.auction?.bidder ?? s.turn])
  const total = () => s.dice[0] + s.dice[1]
  function canTransfer(i) {
    const group = groups[board[i].group]
    return !group || group.every((j) => !lots[j].level)
  }
  function assets(p) {
    const options = { mortgage: [], redeem: [], upgrade: [], demolish: [], transfer: [] }
    const manage = s.phase === 'manage' && s.turn === p
    for (let i = 0; i < lots.length; i++) {
      const l = lots[i]
      if (l.owner !== p) continue
      const site = board[i],
        group = groups[site.group]
      if (canTransfer(i)) {
        options.transfer.push(i)
        if (!l.mortgaged) options.mortgage.push(i)
      }
      if (manage && l.mortgaged && players[p].cash >= payoff(i)) options.redeem.push(i)
      if (l.level && group.every((j) => lots[j].level <= l.level)) options.demolish.push(i)
      if (
        manage &&
        l.level < 5 &&
        players[p].cash >= site.build &&
        complete(lots, i) &&
        group.every((j) => lots[j].level >= l.level)
      )
        options.upgrade.push(i)
    }
    return options
  }
  function next() {
    s.doubles = 0
    s.traded = false
    if (alive().length === 1) {
      s.phase = 'over'
      return
    }
    do {
      s.turn = (s.turn + 1) % players.length
      if (!s.turn) s.round++
    } while (players[s.turn].out)
    s.phase = 'roll'
  }
  function settle() {
    const { amount, to, reason, resume } = s.debt,
      p = players[s.turn]
    if (p.cash < amount) {
      const a = assets(s.turn)
      if (a.demolish.length || a.mortgage.length) {
        s.phase = 'debt'
        return
      }
    }
    const paid = Math.min(amount, p.cash)
    p.cash -= paid
    if (to === 'pot') s.pot += paid
    else if (Number.isInteger(to)) players[to].cash += paid
    note(name(s.turn) + ' paid $' + paid + ' · ' + reason + (to === 'pot' ? ' → pot' : ''))
    s.debt = null
    if (paid < amount) {
      p.out = true
      for (const i of owned(s.turn)) lots[i] = empty()
      for (const key of [...p.passes]) returnPass(s, p, key)
      note(name(s.turn) + ' went bankrupt.')
      next()
    } else if (resume === 'next') next()
    else if (resume === 'move') move(total())
    else s.phase = resume
  }
  function charge(amount, to, reason, resume = 'manage') {
    s.debt = { amount, to, reason, resume }
    settle()
  }
  function jail() {
    detain(s)
    note(name(s.turn) + ' was detained at Port Jail.')
    s.phase = 'manage'
  }
  function move(steps) {
    const p = players[s.turn]
    if (sail(s, steps)) {
      p.cash += SALARY
      note('Home Port paid ' + name(s.turn) + ' $' + SALARY + '.')
    }
    const i = p.pos,
      b = board[i],
      l = lots[i]
    s.phase = 'manage'
    note(name(s.turn) + ' reached ' + b.name + '.')
    switch (b.kind) {
      case 'fortune':
      case 'fund':
        s.event = draw(s, b.kind)
        s.phase = 'card'
        break
      case 'tax':
        charge(b.amount, 'pot', b.name)
        break
      case 'transfer':
        jail()
        break
      case 'anchor':
        s.winPot = { amount: s.pot, seat: s.turn, id: s.motion.id }
        note(name(s.turn) + ' collected the $' + s.pot + ' pot.')
        p.cash += s.pot
        s.pot = 0
        break
      case 'market':
        p.cash += 40
        note('Market sale · +$40')
        break
      case 'jail':
      case 'start':
        break
      default:
        if (l.owner === -1) s.phase = 'buy'
        else if (l.owner !== s.turn && !l.mortgaged)
          charge(rent(lots, i, total()), l.owner, 'rent to ' + name(l.owner))
    }
  }
  function applyCard() {
    const event = s.event,
      p = players[s.turn]
    s.phase = 'manage'
    s.event = null
    note(event.title + ' · ' + event.description)
    switch (event.action) {
      case 'credit':
        p.cash += event.value
        break
      case 'fine':
        charge(event.value, 'pot', event.title)
        break
      case 'repairs':
        charge(
          owned(s.turn).reduce((cost, i) => cost + lots[i].level * event.value, 0),
          'pot',
          event.title
        )
        break
      case 'jail':
        jail()
        break
      case 'pass':
        break // The card was removed from the draw pile when revealed.
      default:
        move(distance(p.pos, event))
    }
  }
  function buy(p, amount) {
    const i = players[s.turn].pos
    players[p].cash -= amount
    lots[i].owner = p
    s.phase = 'manage'
    s.auction = null
    note(name(p) + ' bought ' + board[i].name + ' for $' + amount + '.')
  }
  function advanceAuction() {
    const a = s.auction
    for (let j = 1; j <= players.length; j++) {
      const p = (j + a.bidder) % players.length
      if (p !== a.high && !players[p].out && players[p].cash >= a.next && !a.passed.includes(p)) {
        a.bidder = p
        return
      }
    }
    if (a.high >= 0) buy(a.high, a.next - 10)
    else {
      s.phase = 'manage'
      s.auction = null
      note('No bids. The site remains open.')
    }
  }
  function validOffer(p, a) {
    const { to, give, want, cash, givePass, wantPass } = a
    if (
      !alive().includes(to) ||
      to === p ||
      !Number.isSafeInteger(cash) ||
      cash > players[p].cash ||
      -cash > players[to].cash
    )
      return false
    function valid(side, items, pass, amount) {
      return (
        Array.isArray(items) &&
        items.length <= 24 &&
        new Set(items).size === items.length &&
        items.every((i) => Number.isInteger(i) && lots[i]?.owner === side && canTransfer(i)) &&
        (pass == null || players[side].passes.includes(pass)) &&
        (items.length || pass || amount > 0)
      )
    }
    return valid(p, give, givePass, cash) && valid(to, want, wantPass, -cash)
  }
  function exchange(p) {
    const { give, want, cash, givePass, wantPass } = s.trade
    function transfer(from, to, sites, key) {
      for (const i of sites) lots[i].owner = to
      if (key) {
        const hand = players[from].passes
        hand.splice(hand.indexOf(key), 1)
        players[to].passes.push(key)
      }
    }
    transfer(s.turn, p, give, givePass)
    transfer(p, s.turn, want, wantPass)
    players[p].cash += cash
    players[s.turn].cash -= cash
  }
  function act(p, a) {
    const invalid = { err: 'That move is unavailable.' }
    if (waiting()[0] !== p || !a) return invalid
    const player = players[p],
      i = a.i
    if (
      ['debt', 'manage'].includes(s.phase) &&
      ['upgrade', 'demolish', 'mortgage', 'redeem'].includes(a.t)
    ) {
      if (!assets(p)[a.t].includes(i)) return invalid
      const b = board[i],
        l = lots[i]
      if (a.t === 'mortgage') {
        player.cash += b.price / 2
        l.mortgaged = true
      }
      if (a.t === 'redeem') {
        player.cash -= payoff(i)
        l.mortgaged = false
      }
      if (a.t === 'upgrade') {
        player.cash -= b.build
        l.level++
      }
      if (a.t === 'demolish') {
        player.cash += b.build / 2
        l.level--
      }
      note(name(p) + ' · ' + a.t + ' · ' + b.name)
      if (s.debt) settle()
      return {}
    }
    switch (s.phase) {
      case 'roll': {
        if (player.jail && a.t === 'release' && player.passes.includes(a.key)) {
          returnPass(s, player, a.key)
          player.jail = 0
          note(name(p) + ' used a release pass.')
          break
        }
        if (player.jail && a.t === 'bond' && player.cash >= BOND) {
          player.jail = 0
          charge(BOND, 'bank', 'release bond', 'roll')
          break
        }
        if (a.t !== 'roll') return invalid
        s.winPot = null
        const mode = rollDice(s, random)
        note(name(p) + ' rolled ' + s.dice.join(' + ') + '.')
        if (mode === 'wait') {
          note('No doubles. Still detained.')
          s.phase = 'manage'
        }
        if (mode === 'bond') charge(BOND, 'bank', 'release bond', 'move')
        if (mode === 'jail') {
          s.phase = 'manage'
          note('Three doubles · detained at Port Jail.')
        }
        if (mode === 'move') move(total())
        break
      }
      case 'card':
        if (a.t !== 'ack') return invalid
        applyCard()
        break
      case 'buy': {
        const price = board[player.pos].price
        if (a.t === 'buy' && player.cash >= price) buy(p, price)
        else if (a.t === 'auction') {
          s.phase = 'auction'
          s.auction = { high: -1, bidder: p, next: price / 2, passed: [] }
          advanceAuction()
        } else return invalid
        break
      }
      case 'auction':
        if (a.t === 'bid' && player.cash >= s.auction.next) {
          s.auction.high = p
          s.auction.next += 10
        } else if (a.t === 'pass') s.auction.passed.push(p)
        else return invalid
        advanceAuction()
        break
      case 'manage':
        if (a.t === 'trade' && !s.traded) {
          if (!validOffer(p, a)) return { err: 'Both sides must offer available assets or cash.' }
          const { to, give, want, cash, givePass, wantPass } = a
          s.trade = { to, give, want, cash, givePass: givePass ?? null, wantPass: wantPass ?? null }
          s.phase = 'trade'
          s.traded = true
        } else if (a.t === 'end') {
          if (s.doubles) {
            s.phase = 'roll'
            break
          }
          const due = owned(p).length * UPKEEP
          if (due) charge(due, 'bank', 'crew wages', 'next')
          else next()
        } else return invalid
        break
      case 'trade':
        if (a.t === 'accept') exchange(p)
        else if (a.t !== 'decline') return invalid
        note(name(p) + (a.t === 'accept' ? ' accepted' : ' declined') + ' a trade.')
        s.trade = null
        s.phase = 'manage'
        break
      default:
        return invalid
    }
    return {}
  }
  return {
    state: s,
    act,
    awaiting: waiting,
    priv: assets,
    pub() {
      const { decks, ...publicState } = s
      return publicState
    },
    botAct: (p, level = 'standard') => choose(s, p, level, assets, random),
    over: () =>
      s.phase === 'over'
        ? {
            title: name(alive()[0]) + ' wins!',
            lines: players.map(
              (p, i) =>
                name(i) +
                (p.out
                  ? ' went bankrupt'
                  : ' finished with $' + p.cash + ' and ' + owned(i).length + ' sites')
            )
          }
        : null
  }
}
