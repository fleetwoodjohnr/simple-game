// Harbor Exchange: the classic property-trading rules on an original harbour board.
import {
  board,
  groups,
  buildable,
  rent,
  worth,
  payoff,
  interest,
  mortgageValue,
  SALARY,
  BOND,
  START_CASH
} from './board.js'
import { makeDecks, draw, returnPass, sail, rollDice, die, distance, detain } from './voyage.js'
import { choose } from './skipper.js'

const onOff = [
  { v: 0, label: 'Off' },
  { v: 1, label: 'On' }
]
const houseRule = (key, label) => ({ key, label, def: 0, choices: onOff })
export const meta = {
  id: 'harbor',
  name: 'Harbor Exchange',
  minPlayers: 2,
  maxPlayers: 6,
  options: [
    {
      key: 'cash',
      label: 'Starting cash',
      def: START_CASH,
      choices: [1000, 1500, 2500].map((v) => ({ v, label: '$' + v }))
    },
    {
      key: 'rounds',
      label: 'Game length',
      def: 0,
      choices: [
        { v: 0, label: 'Last captain standing' },
        { v: 20, label: '20 rounds, richest wins' },
        { v: 40, label: '40 rounds, richest wins' }
      ]
    },
    houseRule('jackpot', 'Free Anchorage jackpot'),
    houseRule('doubleStart', 'Double pay on Home Port'),
    houseRule('noAuction', 'No auctions'),
    houseRule('jailNoRent', 'No rent while jailed')
  ]
}
// Every table is public: players sharing a screen never need to hide it.
export const open = true

const empty = () => ({ owner: -1, level: 0, mortgaged: false })
export function create(config) {
  const random = config.random ?? Math.random
  const rules = Object.fromEntries(meta.options.map((o) => [o.key, config.options?.[o.key] ?? o.def]))
  return restore(config, {
    edition: 3,
    rules,
    players: config.seats.map((seat, i) => ({
      cash: rules.cash,
      pos: 0,
      out: false,
      jail: 0,
      passes: [],
      token: seat.token ?? i
    })),
    lots: board.map(empty),
    decks: makeDecks(random),
    pot: 0,
    flow: { id: 0, list: [] },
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
    offered: {},
    auction: null,
    debts: [],
    after: 'manage',
    estate: []
  })
}

export function restore(config, s) {
  if (s.edition !== 3 || s.lots?.length !== 40 || !s.decks || !s.rules)
    throw Error('Unknown harbor save')
  s.flow ??= { id: 0, list: [] } // Saves from before 0.6.0
  const { players, lots, rules } = s,
    { seats, random = Math.random } = config
  let slow = 1
  const name = (i) => seats[i]?.name
  const holdings = (p) => lots.flatMap((l, i) => (l.owner === p ? [i] : []))
  const alive = () => players.flatMap((p, i) => (p.out ? [] : [i]))
  const note = (msg) => {
    s.log.unshift(msg)
    if (s.log.length > 30) s.log.pop()
  }
  // Every dollar moves through here, so the table can show who paid whom.
  // `from` and `to` are seats, 'bank' or 'pot'.
  function pay(from, to, amount, reason) {
    if (!amount) return
    if (from === 'pot') s.pot -= amount
    else if (from !== 'bank') players[from].cash -= amount
    if (to === 'pot') s.pot += amount
    else if (to !== 'bank') players[to].cash += amount
    s.flow.list.push({ from, to, amount, reason })
  }
  const sink = () => (rules.jackpot ? 'pot' : 'bank')
  const waiting = () => {
    if (s.phase === 'over') return []
    if (s.phase === 'trade') return [s.trade.to]
    if (s.phase === 'auction') return [s.auction.bidder]
    if (s.phase === 'debt') return [s.debts[0].payer]
    return [s.turn]
  }
  const total = () => s.dice[0] + s.dice[1]
  const bare = (i) => {
    const group = groups[board[i].group]
    return !group || group.every((j) => !lots[j].level)
  }
  function assets(p) {
    const options = { mortgage: [], redeem: [], upgrade: [], demolish: [], transfer: [] }
    const mine = waiting()[0] === p
    const develop = mine && ['roll', 'buy', 'manage'].includes(s.phase)
    const raise = develop || (mine && s.phase === 'debt')
    for (const i of holdings(p)) {
      const l = lots[i],
        site = board[i],
        group = groups[site.group]
      if (bare(i)) {
        options.transfer.push(i)
        if (raise && !l.mortgaged) options.mortgage.push(i)
      }
      if (develop && l.mortgaged && players[p].cash >= payoff(i)) options.redeem.push(i)
      if (raise && l.level && group.every((j) => lots[j].level <= l.level)) options.demolish.push(i)
      if (
        develop &&
        l.level < 5 &&
        players[p].cash >= site.build &&
        buildable(lots, i) &&
        group.every((j) => lots[j].level >= l.level)
      )
        options.upgrade.push(i)
    }
    return options
  }
  function standings() {
    return alive().sort((a, b) => worth(lots, players, b) - worth(lots, players, a))
  }
  function next() {
    s.doubles = 0
    if (alive().length === 1) {
      s.phase = 'over'
      return
    }
    do {
      s.turn = (s.turn + 1) % players.length
      if (!s.turn) s.round++
    } while (players[s.turn].out)
    s.phase = rules.rounds && s.round > rules.rounds ? 'over' : 'roll'
  }
  // Runs whatever was waiting on payments and estate auctions.
  function proceed() {
    if (alive().length === 1) {
      s.debts = []
      s.estate = []
      s.auction = null
      s.phase = 'over'
      return
    }
    if (s.estate.length) return startAuction(s.estate.shift())
    const after = s.after
    s.after = 'manage'
    if (players[s.turn].out || after === 'next') next()
    else if (after === 'move') {
      s.phase = 'manage'
      move(total())
    } else s.phase = after
  }
  function bankrupt(p, to) {
    const player = players[p]
    player.out = true
    player.jail = 0
    note(name(p) + ' went bankrupt.')
    s.debts = s.debts.filter((d) => d.payer !== p && d.to !== p)
    const heir = Number.isInteger(to) && !players[to].out ? to : null
    for (const i of holdings(p)) {
      if (heir === null) {
        lots[i] = empty()
        if (!rules.noAuction) s.estate.push(i)
      } else {
        lots[i].owner = heir
        if (lots[i].mortgaged)
          s.debts.push({ payer: heir, amount: interest(i), to: 'bank', reason: 'mortgage interest' })
      }
    }
    for (const key of [...player.passes]) {
      if (heir === null) returnPass(s, player, key)
      else {
        player.passes.splice(player.passes.indexOf(key), 1)
        players[heir].passes.push(key)
      }
    }
  }
  function settle() {
    while (s.debts.length) {
      const { payer, amount, to, reason } = s.debts[0],
        p = players[payer]
      if (p.cash < amount) {
        s.phase = 'debt'
        const a = assets(payer)
        if (a.demolish.length || a.mortgage.length) return
      }
      const paid = Math.min(amount, p.cash)
      pay(payer, to, paid, reason)
      s.debts.shift()
      note(name(payer) + ' paid ' + (name(to) ? name(to) + ' ' : '') + '$' + paid + ' · ' + reason)
      if (paid < amount) bankrupt(payer, to)
    }
    proceed()
  }
  function charge(bills, after = 'manage') {
    s.debts.push(...bills.filter((b) => b.amount > 0))
    s.after = after
    settle()
  }
  const bill = (amount, to, reason, payer = s.turn) => ({ payer, amount, to, reason })
  function jail() {
    detain(s)
    note(name(s.turn) + ' was taken to Port Jail.')
    s.phase = 'manage'
  }
  function move(steps, double = false) {
    const p = players[s.turn]
    if (sail(s, steps)) {
      const salary = rules.doubleStart && p.pos === 0 ? SALARY * 2 : SALARY
      pay('bank', s.turn, salary, 'Home Port')
      note(name(s.turn) + ' collected $' + salary + ' at Home Port.')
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
        charge([bill(b.amount, sink(), b.name)])
        break
      case 'transfer':
        jail()
        break
      case 'anchor':
        if (rules.jackpot && s.pot) {
          s.winPot = { amount: s.pot, seat: s.turn, id: s.motion.id }
          note(name(s.turn) + ' collected the $' + s.pot + ' jackpot.')
          pay('pot', s.turn, s.pot, 'Free Anchorage jackpot')
        }
        break
      case 'jail':
      case 'start':
        break
      default: {
        if (l.owner === -1) s.phase = 'buy'
        else if (l.owner !== s.turn && !l.mortgaged) {
          if (rules.jailNoRent && players[l.owner].jail)
            return note(name(l.owner) + ' is in jail. No rent.')
          let due = rent(lots, i, total())
          if (double && b.kind === 'ferry') due *= 2
          if (double && b.kind === 'utility') due = (die(random) + die(random)) * 10
          charge([bill(due, l.owner, 'rent for ' + b.name)])
        }
      }
    }
  }
  function applyCard() {
    const event = s.event,
      p = players[s.turn],
      others = alive().filter((q) => q !== s.turn)
    s.phase = 'manage'
    s.event = null
    note(event.title + ' · ' + event.description)
    switch (event.action) {
      case 'credit':
        pay('bank', s.turn, event.value, event.title)
        break
      case 'fine':
        charge([bill(event.value, sink(), event.title)])
        break
      case 'repairs': {
        const [house, hotel] = event.value
        const cost = holdings(s.turn).reduce(
          (n, i) => n + (lots[i].level === 5 ? hotel : lots[i].level * house),
          0
        )
        charge([bill(cost, sink(), event.title)])
        break
      }
      case 'payEach':
        charge(others.map((q) => bill(event.value, q, event.title)))
        break
      case 'collectEach':
        charge(others.map((q) => bill(event.value, s.turn, event.title, q)))
        break
      case 'jail':
        jail()
        break
      case 'pass':
        break // The card was removed from the draw pile when revealed.
      default:
        move(distance(p.pos, event), event.action === 'nearest')
    }
  }
  function give(p, i, price) {
    pay(p, 'bank', price, board[i].name)
    lots[i].owner = p
    note(name(p) + ' bought ' + board[i].name + ' for $' + price + '.')
  }
  function startAuction(site) {
    s.phase = 'auction'
    s.auction = { site, high: -1, price: 0, bidder: s.turn, passed: [] }
    advanceAuction()
  }
  function advanceAuction() {
    const a = s.auction
    for (let j = 1; j <= players.length; j++) {
      const p = (j + a.bidder) % players.length
      if (p !== a.high && !players[p].out && players[p].cash >= a.price + 10 && !a.passed.includes(p)) {
        a.bidder = p
        return
      }
    }
    if (a.high >= 0) give(a.high, a.site, a.price)
    else note('No bids for ' + board[a.site].name + '.')
    s.auction = null
    proceed()
  }
  function validOffer(p, a) {
    const { to, give: offered, want, cash, givePass, wantPass } = a
    if (!alive().includes(to) || to === p || !Number.isSafeInteger(cash)) return false
    function valid(side, items, pass, amount) {
      return (
        Array.isArray(items) &&
        items.length <= 28 &&
        new Set(items).size === items.length &&
        items.every((i) => Number.isInteger(i) && lots[i]?.owner === side && bare(i)) &&
        (pass == null || players[side].passes.includes(pass)) &&
        (items.length || pass || amount > 0)
      )
    }
    if (!valid(p, offered, givePass, cash) || !valid(to, want, wantPass, -cash)) return false
    // Whoever receives a mortgaged deed pays the bank 10% straight away.
    const fee = (items) => items.reduce((n, i) => n + (lots[i].mortgaged ? interest(i) : 0), 0)
    return players[p].cash - cash >= fee(want) && players[to].cash + cash >= fee(offered)
  }
  function exchange() {
    const { from, to, give: offered, want, cash, givePass, wantPass } = s.trade
    function transfer(a, b, sites, key) {
      for (const i of sites) {
        lots[i].owner = b
        if (lots[i].mortgaged) pay(b, 'bank', interest(i), 'mortgage interest')
      }
      if (key) {
        const hand = players[a].passes
        hand.splice(hand.indexOf(key), 1)
        players[b].passes.push(key)
      }
    }
    if (cash > 0) pay(from, to, cash, 'trade')
    else pay(to, from, -cash, 'trade')
    transfer(from, to, offered, givePass)
    transfer(to, from, want, wantPass)
  }
  function manageAsset(p, t, i) {
    const b = board[i],
      l = lots[i]
    if (t === 'mortgage') {
      pay('bank', p, mortgageValue(i), 'mortgage on ' + b.name)
      l.mortgaged = true
    }
    if (t === 'redeem') {
      pay(p, 'bank', payoff(i), 'redeeming ' + b.name)
      l.mortgaged = false
    }
    if (t === 'upgrade') {
      l.level++
      pay(p, 'bank', b.build, (l.level === 5 ? 'hotel at ' : 'house at ') + b.name)
    }
    if (t === 'demolish') {
      pay('bank', p, b.build / 2, (l.level === 5 ? 'hotel' : 'house') + ' sold at ' + b.name)
      l.level--
    }
    note(name(p) + ' · ' + t + ' · ' + b.name)
  }
  function handle(p, a) {
    const invalid = { err: 'That move is unavailable.' }
    if (waiting()[0] !== p || !a) return invalid
    const player = players[p]
    if (['upgrade', 'demolish', 'mortgage', 'redeem'].includes(a.t)) {
      if (!assets(p)[a.t].includes(a.i)) return invalid
      manageAsset(p, a.t, a.i)
      if (s.phase === 'debt') settle()
      return {}
    }
    if (a.t === 'trade') {
      if (p !== s.turn || !['roll', 'buy', 'manage', 'debt'].includes(s.phase)) return invalid
      if (!validOffer(p, a)) return { err: 'Both sides must offer available deeds or cash.' }
      const { to, give: offered, want, cash, givePass = null, wantPass = null } = a
      s.trade = { from: p, to, give: offered, want, cash, givePass, wantPass, back: s.phase }
      s.offered[p] = s.round
      s.phase = 'trade'
      note(name(p) + ' offered ' + name(to) + ' a trade.')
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
          charge([bill(BOND, sink(), 'jail fee')], 'roll')
          break
        }
        if (a.t !== 'roll') return invalid
        s.winPot = null
        const mode = rollDice(s, random)
        note(name(p) + ' rolled ' + s.dice.join(' + ') + '.')
        if (mode === 'wait') {
          note('No doubles. Still in jail.')
          s.phase = 'manage'
        }
        if (mode === 'bond') charge([bill(BOND, sink(), 'jail fee')], 'move')
        if (mode === 'jail') {
          s.phase = 'manage'
          note('Three doubles. ' + name(p) + ' goes to Port Jail.')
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
        if (a.t === 'buy' && player.cash >= price) {
          s.phase = 'manage'
          give(p, player.pos, price)
        } else if (a.t === 'auction' && !rules.noAuction) startAuction(player.pos)
        else if (a.t === 'skip') {
          s.phase = 'manage'
          note(name(p) + ' passed on ' + board[player.pos].name + '.')
        } else return invalid
        break
      }
      case 'auction':
        if (a.t === 'bid' && [10, 50, 100].includes(a.add) && player.cash >= s.auction.price + a.add) {
          s.auction.high = p
          s.auction.price += a.add
        } else if (a.t === 'pass') s.auction.passed.push(p)
        else return invalid
        advanceAuction()
        break
      case 'manage':
        if (a.t !== 'end') return invalid
        if (s.doubles) s.phase = 'roll'
        else next()
        break
      case 'trade': {
        if (a.t !== 'accept' && a.t !== 'decline') return invalid
        const back = s.trade.back
        if (a.t === 'accept') exchange()
        note(name(p) + (a.t === 'accept' ? ' accepted' : ' declined') + ' the trade.')
        s.trade = null
        s.phase = back
        if (back === 'debt') settle()
        break
      }
      default:
        return invalid
    }
    return {}
  }
  function act(p, a) {
    const { rollId, motion, flow } = s
    s.flow = { id: flow.id + 1, list: [] }
    const result = handle(p, a)
    if (result.err) s.flow = flow
    // Give the table time to watch the dice (1), the boat (120 ms a space) and any payment (2)
    // before the next CPU move. A CPU's own purchase needs no pause.
    const chosen = ['buy', 'upgrade', 'demolish', 'mortgage', 'redeem'].includes(a?.t)
    slow = 1
    if (rollId !== s.rollId) slow++
    if (motion.id !== s.motion.id) slow += Math.max(0.5, Math.abs(s.motion.steps) * 0.18)
    if (s.flow.list.length > (chosen ? 1 : 0)) slow += 2
    return result
  }
  return {
    state: s,
    act,
    awaiting: waiting,
    priv: assets,
    slow: () => slow,
    pub() {
      const { decks, ...publicState } = s
      return publicState
    },
    botAct: (p, level = 'standard') => choose(s, p, level, assets, random),
    over: () => {
      if (s.phase !== 'over') return null
      const order = standings()
      return {
        title: name(order[0]) + ' wins!',
        lines: players.map(
          (p, i) =>
            name(i) +
            (p.out
              ? ' went bankrupt'
              : ' finished worth $' + worth(lots, players, i) + ' with ' + holdings(i).length + ' deeds')
        )
      }
    }
  }
}
