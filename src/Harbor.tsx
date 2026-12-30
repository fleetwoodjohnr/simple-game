import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Dices,
  Handshake,
  Flag,
  Building2,
  Coins,
  LockKeyhole,
  ChevronRight
} from 'lucide-react'
import {
  board,
  groups,
  colors,
  tokens,
  rent,
  payoff,
  mortgageValue,
  owned,
  worth,
  BOND,
  SALARY
} from '../server/board.js'
import { HarborBoard, voyageTime, received, paid } from './HarborBoard'
import { EventArt, ShipIcon } from './PortArt'
import { Modal } from './Common'
import type { PortProps, Estate, Voyage } from './types'
import './harbor.css'

const deck = (key: string) => (key === 'fortune' ? 'Harbor Fortune' : 'Community Fund')
const due = (g: Voyage, i: number) => rent(g.lots, i, g.dice[0] + g.dice[1] || 7)
const developable = ['upgrade', 'demolish', 'mortgage', 'redeem'] as const
function label(g: Voyage, t: (typeof developable)[number], i: number) {
  const b = board[i]
  if (t === 'upgrade') return (g.lots[i].level === 4 ? 'Build hotel · $' : 'Build house · $') + b.build
  if (t === 'mortgage') return 'Mortgage · +$' + mortgageValue(i)
  if (t === 'redeem') return 'Redeem · $' + payoff(i)
  return 'Sell ' + (g.lots[i].level === 5 ? 'hotel' : 'house') + ' · +$' + b.build / 2
}
function Develop({ s, act, i }: PortProps & { i: number }) {
  return (
    <div className="row flexwrap">
      {developable.map(
        (t) =>
          s.priv?.[t as keyof Estate].includes(i) && (
            <button className="chip" key={t} onClick={() => act({ t, i })}>
              {label(s.pub, t, i)}
            </button>
          )
      )}
    </div>
  )
}
const level = (n: number) => (n === 5 ? 'Hotel' : n + (n === 1 ? ' house' : ' houses'))

// The title deed: everything about one space, plus whatever you may do with it.
function Deed({ s, act, i }: PortProps & { i: number }) {
  const g = s.pub,
    b = board[i],
    lot = g.lots[i]
  const here = g.players.flatMap((p, j) => (!p.out && p.pos === i ? [j] : []))
  const about: Record<string, string> = {
    start: `Collect $${SALARY} each time you reach or pass it.`,
    tax: `Pay $${b.amount}${g.rules.jackpot ? ' into the pot.' : ' to the bank.'}`,
    anchor: g.rules.jackpot ? `Collect the whole $${g.pot} pot.` : 'A free rest. Nothing happens.',
    jail: 'Visiting is free. Jailed captains pay the fee, use a pass or try for doubles.',
    transfer: 'Go straight to Port Jail.',
    fortune: 'Draw a Harbor Fortune card.',
    fund: 'Draw a Community Fund card.'
  }
  const rows =
    b.kind === 'site'
      ? ['Rent', '1 house', '2 houses', '3 houses', '4 houses', 'Hotel'].map((name, n) => [
          name,
          '$' + b.rents[n]
        ])
      : b.kind === 'ferry'
        ? [1, 2, 3, 4].map((n) => [
            n + (n === 1 ? ' line owned' : ' lines owned'),
            '$' + 25 * 2 ** (n - 1)
          ])
        : b.kind === 'utility'
          ? [
              ['One utility', '4 × dice'],
              ['Both utilities', '10 × dice']
            ]
          : []
  return (
    <div className="deed">
      <div className="deedhead" style={{ background: b.color }}>
        <small>{b.district ? b.district + ' district' : b.price ? 'Service' : 'Board space'}</small>
        <strong>{b.name}</strong>
      </div>
      {b.price ? (
        <>
          <p className="owner">
            {lot.owner < 0
              ? 'For sale · $' + b.price
              : s.seats[lot.owner].name +
                (lot.mortgaged ? ' · mortgaged' : ' · rent now $' + due(g, i)) +
                (lot.level ? ' · ' + level(lot.level) : '')}
          </p>
          <table>
            <tbody>
              {rows.map(([name, value], n) => (
                <tr
                  key={name}
                  className={b.kind === 'site' && lot.owner >= 0 && n === lot.level ? 'now' : ''}
                >
                  <th>{name}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            {b.kind === 'site' &&
              `Owning the whole district doubles bare rent. Houses cost $${b.build}. `}
            Mortgage value ${mortgageValue(i)}, redeem for ${payoff(i)}.
          </small>
          <Develop s={s} act={act} i={i} />
        </>
      ) : (
        <p>{about[b.kind]}</p>
      )}
      {here.map((j) => (
        <p key={j} className="row">
          <ShipIcon i={j} token={g.players[j].token} />
          {s.seats[j].name} · {tokens[g.players[j].token]}
        </p>
      ))}
    </div>
  )
}

// Every set of spaces that earns more together: the districts, then the ferries and utilities.
const sets = [
  ...groups,
  ...['ferry', 'utility'].map((kind) => board.flatMap((b, i) => (b.kind === kind ? [i] : [])))
]
const setName = (i: number) =>
  board[i].district || (board[i].kind === 'ferry' ? 'Ferry lines' : 'Utilities')
function buildNote(g: Voyage, set: number[], seat: number) {
  const { kind, build } = board[set[0]]
  if (kind !== 'site') return ''
  if (set.some((i) => g.lots[i].owner !== seat)) return `Own all ${set.length} to build.`
  if (set.some((i) => g.lots[i].mortgaged)) return 'Redeem every mortgage to build.'
  if (set.every((i) => g.lots[i].level === 5)) return 'Fully built.'
  return `Each house or hotel costs $${build}. Build evenly.`
}
// Everything a captain owns, set by set, with what is missing from each.
function Properties({ s, act, seat, close }: PortProps & { seat: number; close: () => void }) {
  const [tab, open] = useState(seat)
  const { pub: g, you } = s,
    player = g.players[tab]
  const debt = owing(s)
  const yours = s.seats[tab].mine,
    ready = tab === you && s.awaiting[0] === you && g.phase !== 'auction' && g.phase !== 'trade'
  const held = sets.filter((set) => set.some((i) => g.lots[i].owner === tab))
  const earns = (i: number) => {
    const { mortgaged, level } = g.lots[i],
      { kind, rents } = board[i]
    if (mortgaged) return 'Mortgaged, no rent'
    if (kind === 'utility') return `Rent ${owned(g.lots, i, kind) === 2 ? 10 : 4} × dice`
    const next = s.priv?.upgrade.includes(i) ? ` · next $${rents[level + 1]}` : ''
    return `Rent $${due(g, i)}${yours ? next : ''}`
  }
  return (
    <Modal title={debt ? 'Raise funds' : 'Properties'} close={close}>
      <div className="portfolio">
        <div className="tabs" role="group" aria-label="Captain">
          {s.seats.map((x, i) => (
            <button
              key={i}
              aria-pressed={i === tab}
              style={{ borderColor: colors[i] }}
              onClick={() => open(i)}
            >
              <span className="flag" style={{ backgroundColor: colors[i] }}>
                {i + 1}
              </span>
              {x.name}
            </button>
          ))}
        </div>
        <div className="cashline">
          {debt && tab === you
            ? 'Still short $' + Math.max(0, debt.amount - player.cash)
            : player.out
              ? 'Out of the game'
              : `Cash $${player.cash} · worth $${worth(g.lots, g.players, tab)}`}
          <small>
            {[
              !player.out && 'At ' + board[player.pos].name,
              ...player.passes.map((k) => deck(k) + ' release pass'),
              yours && !ready && !player.out && 'You can build, sell and mortgage on your turn'
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
        {!held.length && <p>No properties{player.out ? '' : ' yet'}.</p>}
        <div className="sets">
          {held.map((set) => {
            const count = set.filter((i) => g.lots[i].owner === tab).length
            return (
              <section key={set[0]} className={'set' + (count === set.length ? ' whole' : '')}>
                <h3 className="row spread" style={{ background: board[set[0]].color }}>
                  {setName(set[0])}
                  <span>
                    {count} of {set.length}
                  </span>
                </h3>
                {set.map((i) => {
                  const { owner, level: n } = g.lots[i]
                  return owner === tab ? (
                    <div key={i} className="lot">
                      <div className="row spread">
                        <strong>{board[i].name}</strong>
                        {n > 0 && (
                          <span className="homes" role="img" aria-label={level(n)} title={level(n)}>
                            {n === 5 ? (
                              <i className="hotel" />
                            ) : (
                              [...Array(n)].map((_, k) => <i key={k} />)
                            )}
                          </span>
                        )}
                      </div>
                      <small>{earns(i)}</small>
                      {tab === you && <Develop s={s} act={act} i={i} />}
                    </div>
                  ) : (
                    <div key={i} className="lot missing row spread">
                      {board[i].name}
                      <small>{owner < 0 ? 'Unowned · $' + board[i].price : s.seats[owner].name}</small>
                    </div>
                  )
                })}
                {yours && !debt && buildNote(g, set, tab) && <p>{buildNote(g, set, tab)}</p>}
              </section>
            )
          })}
        </div>
        <button className="btn primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  )
}

function TradeForm({ s, act, close }: PortProps & { close: () => void }) {
  const { pub: g, you: p } = s
  const others = g.players.flatMap((pl, j) => (!pl.out && j !== p ? [j] : []))
  const [to, target] = useState(others[0])
  const [error, setError] = useState('')
  function side(owner: number, key: string) {
    const sites = g.lots.flatMap((l, i) =>
      l.owner === owner && !(board[i].group >= 0 && groups[board[i].group].some((j) => g.lots[j].level))
        ? [i]
        : []
    )
    return (
      <fieldset key={owner}>
        <legend>{owner === p ? 'You give' : 'You get'}</legend>
        {sites.map((i) => (
          <label className="row" key={i}>
            <input type="checkbox" name={key} value={i} />
            <i className="swatch" style={{ background: board[i].color }} />
            {board[i].name} {g.lots[i].mortgaged ? '(mortgaged)' : ''}
          </label>
        ))}
        {!!g.players[owner].passes.length && (
          <label>
            Pass
            <select name={key + 'Pass'}>
              <option value="">None</option>
              {g.players[owner].passes.map((k) => (
                <option key={k} value={k}>
                  {deck(k)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Cash (up to ${g.players[owner].cash})
          <input
            type="number"
            name={key + 'Cash'}
            min="0"
            max={g.players[owner].cash}
            defaultValue="0"
          />
        </label>
      </fieldset>
    )
  }
  return (
    <Modal title="Offer a trade" close={close}>
      <form
        className="trader"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const give = data.getAll('give').map(Number),
            want = data.getAll('want').map(Number)
          const cash = Number(data.get('giveCash')) - Number(data.get('wantCash'))
          const givePass = data.get('givePass') || null,
            wantPass = data.get('wantPass') || null
          if (!(give.length || givePass || cash > 0) || !(want.length || wantPass || cash < 0))
            return setError('Offer something from both sides.')
          act({ t: 'trade', to, give, want, givePass, wantPass, cash })
          close()
        }}
      >
        <label>
          Trade with
          <select value={to} onChange={(e) => target(+e.target.value)}>
            {others.map((j) => (
              <option key={j} value={j}>
                {s.seats[j].name}
              </option>
            ))}
          </select>
        </label>
        {side(p, 'give')}
        {side(to, 'want')}
        <small>Receiving a mortgaged deed costs 10% interest right away.</small>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary">Send offer</button>
      </form>
    </Modal>
  )
}

function Decision({ s, act }: PortProps) {
  const { pub: g, you, seats } = s,
    { phase, players, turn, auction: a, trade: t, event } = g
  const who = s.awaiting[0],
    mine = who === you,
    player = players[turn]
  if (who === undefined) return null
  const waiting = (
    <p className="waiting" role="status">
      {seats[who].name}{' '}
      {a ? 'is bidding on ' + board[a.site].name : t ? 'is weighing a trade' : 'is playing'}…
    </p>
  )
  if (event)
    return (
      <div className={'postcard ' + event.key} key={g.motion.id}>
        <strong>{deck(event.key)}</strong>
        <EventArt action={event.action} />
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        {mine ? (
          <button className="btn primary go" onClick={() => act({ t: 'ack' })}>
            Continue <ChevronRight size={18} />
          </button>
        ) : (
          waiting
        )}
      </div>
    )
  if (!mine) return waiting
  if (phase === 'roll')
    return (
      <>
        {player.jail > 0 && (
          <>
            <h3>
              <LockKeyhole size={19} /> In jail · try {player.jail} of 3
            </h3>
            <p>Roll doubles to leave. A third miss costs ${BOND}.</p>
            {player.passes.map((key) => (
              <button key={key} className="btn" onClick={() => act({ t: 'release', key })}>
                Use {deck(key)} pass
              </button>
            ))}
            <button className="btn" disabled={player.cash < BOND} onClick={() => act({ t: 'bond' })}>
              Pay ${BOND} fee
            </button>
          </>
        )}
        <button className="btn primary go" onClick={() => act({ t: 'roll' })}>
          <Dices />
          Roll dice
        </button>
      </>
    )
  if (phase === 'buy') {
    const i = player.pos,
      b = board[i]
    return (
      <>
        <div className="offer-head" style={{ borderTopColor: b.color }}>
          <h3>{b.name}</h3>
          <p>
            {b.district || 'Service'} · rent from ${b.kind === 'site' ? b.rents[0] : due(g, i)}
          </p>
        </div>
        <button
          className="btn primary go"
          disabled={player.cash < b.price}
          onClick={() => act({ t: 'buy' })}
        >
          Buy for ${b.price}
        </button>
        <div className="row">
          {!g.rules.noAuction && (
            <button className="btn" onClick={() => act({ t: 'auction' })}>
              Auction
            </button>
          )}
          <button className="btn" onClick={() => act({ t: 'skip' })}>
            Pass
          </button>
        </div>
      </>
    )
  }
  if (a)
    return (
      <>
        <h3>Auction · {board[a.site].name}</h3>
        <p>
          {a.high < 0 ? 'No bids yet' : seats[a.high].name + ' leads with $' + a.price} · you have $
          {players[you].cash}
        </p>
        <div className="row">
          {[10, 50, 100].map((add) => (
            <button
              key={add}
              className={'btn' + (add === 10 ? ' primary go' : '')}
              disabled={players[you].cash < a.price + add}
              onClick={() => act({ t: 'bid', add })}
            >
              Bid ${a.price + add}
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => act({ t: 'pass' })}>
          Pass
        </button>
      </>
    )
  if (t) {
    const terms = (ids: number[], cash: number, pass: string | null) =>
      [
        ...ids.map((i) => board[i].name + (g.lots[i].mortgaged ? ' (mortgaged)' : '')),
        pass && deck(pass) + ' pass',
        cash > 0 && '$' + cash
      ]
        .filter(Boolean)
        .join(' + ')
    return (
      <>
        <h3>Offer from {seats[t.from].name}</h3>
        <p>
          <b>You get</b> {terms(t.give, t.cash, t.givePass)}
        </p>
        <p>
          <b>You give</b> {terms(t.want, -t.cash, t.wantPass)}
        </p>
        <div className="row">
          <button className="btn primary" onClick={() => act({ t: 'accept' })}>
            Accept
          </button>
          <button className="btn" onClick={() => act({ t: 'decline' })}>
            Decline
          </button>
        </div>
      </>
    )
  }
  if (phase === 'debt') {
    const debt = g.debts[0]
    return (
      <>
        <h3>Raise ${debt.amount - players[you].cash}</h3>
        <p>
          You owe {seats[+debt.to]?.name ?? 'the bank'} ${debt.amount} · {debt.reason}. Choose{' '}
          <b>Raise funds</b> to sell buildings or mortgage deeds.
        </p>
      </>
    )
  }
  return (
    <>
      {g.doubles > 0 && <p>Doubles! Roll again.</p>}
      <button className="btn primary go" onClick={() => act({ t: 'end' })}>
        <Flag size={17} />
        {g.doubles ? 'Take extra roll' : 'End turn'}
      </button>
    </>
  )
}

// The table as everyone has seen it: payments and questions wait for the dice and the boat.
function useSettled(live: Voyage) {
  const [table, set] = useState({ live, shown: live, wait: 0 })
  if (table.live !== live) {
    const wait = voyageTime(live, table.live)
    set({ live, shown: wait ? table.shown : live, wait })
  }
  useEffect(() => {
    if (!table.wait) return
    const timer = setTimeout(() => set({ live, shown: live, wait: 0 }), table.wait)
    return () => clearTimeout(timer)
  }, [table])
  return table.shown
}
const owing = (s: PortProps['s']) =>
  s.pub.phase === 'debt' && s.pub.debts[0].payer === s.you ? s.pub.debts[0] : undefined

// Who paid whom, and for what.
function Slip({ g, seats }: { g: Voyage; seats: PortProps['s']['seats'] }) {
  if (!g.flow.list.length) return null
  const party = (who: number | string) => (
    <span className="row">
      {typeof who === 'number' && <ShipIcon i={who} token={g.players[who].token} />}
      {typeof who === 'number' ? seats[who].name : who === 'pot' ? 'Pot' : 'Bank'}
    </span>
  )
  return (
    <ul className="slip" key={g.flow.id}>
      {g.flow.list.map((m, i) => (
        <li key={i}>
          <div className="row">
            {party(m.from)}
            <ArrowRight size={16} aria-label="paid" />
            {party(m.to)}
            <b>${m.amount}</b>
          </div>
          <small>{m.reason}</small>
        </li>
      ))}
    </ul>
  )
}

export function Harbor({ s, act }: PortProps) {
  const live = s.pub,
    g = useSettled(live),
    sailing = g !== live
  const who = s.awaiting[0],
    { you } = s
  const [book, openBook] = useState<number>()
  // An offer belongs to the moment it was started. It closes if the table moves on.
  const [trading, trade] = useState<number>()
  const mayTrade =
    !sailing && who === you && you === g.turn && ['roll', 'buy', 'manage', 'debt'].includes(g.phase)
  const broke = !!owing(s)
  const [site, inspect] = useState<number>()
  useEffect(() => {
    // Once a debt is paid, step aside so the payment can be seen.
    if (broke) return () => openBook(undefined)
  }, [broke])
  useEffect(() => {
    // Space or Enter plays the main button when nothing else has focus.
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.target !== document.body || (e.key !== ' ' && e.key !== 'Enter')) return
      e.preventDefault()
      document.querySelector<HTMLButtonElement>('.turnbox .go:enabled')?.click()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const at = g.players[g.turn].pos
  const rules = [
    g.rules.jackpot && 'Jackpot',
    g.rules.doubleStart && 'Double Home Port pay',
    g.rules.noAuction && 'No auctions',
    g.rules.jailNoRent && 'No rent from jail',
    g.rules.rounds && 'Round ' + g.round + ' of ' + g.rules.rounds
  ].filter(Boolean)
  return (
    <section className="exchange">
      <div className="chart">
        <HarborBoard g={live} selected={site} select={inspect} />
        <button className="mapinfo" onClick={() => inspect(at)}>
          {s.seats[g.turn].name} is at {board[at].name} <span>View deed ›</span>
        </button>
        <details className="spaces">
          <summary>All spaces</summary>
          <div>
            {board.map((b, i) => {
              const lot = g.lots[i]
              return (
                <button
                  key={i}
                  className="dock"
                  style={{ borderTopColor: b.color }}
                  onClick={() => inspect(i)}
                >
                  {b.name}
                  <small>
                    {lot.owner >= 0 ? s.seats[lot.owner].name : b.price ? '$' + b.price : ''}
                  </small>
                </button>
              )
            })}
          </div>
        </details>
      </div>
      <aside className="panel manifest">
        <div className="row spread">
          <strong className="round">Round {g.round}</strong>
          {!!g.rules.jackpot && (
            <div className="row pot">
              <Coins size={18} /> Pot ${g.pot}
            </div>
          )}
        </div>
        {!!rules.length && <p className="houserules">{rules.join(' · ')}</p>}
        <div className="playarea turnbox" aria-live="polite">
          {g.winPot && (
            <div key={g.winPot.id} className="windfall">
              {s.seats[g.winPot.seat].name} won the ${g.winPot.amount} pot!
            </div>
          )}
          {!!live.rollId && (
            <p className="rolled">
              Rolled {live.dice[0]} + {live.dice[1]} = <b>{live.dice[0] + live.dice[1]}</b>
            </p>
          )}
          {sailing ? (
            <p className="waiting">Under way…</p>
          ) : (
            <>
              <Slip g={g} seats={s.seats} />
              <Decision s={s} act={act} key={g.phase + '-' + who} />
            </>
          )}
        </div>
        <div className="row tools">
          <button
            className={'btn' + (broke ? ' primary' : '')}
            onClick={() => openBook(you >= 0 ? you : g.turn)}
          >
            <Building2 size={18} />
            {broke ? 'Raise funds' : 'Properties'}
          </button>
          <button
            className="btn"
            disabled={!mayTrade}
            title={mayTrade ? undefined : 'You can trade on your turn'}
            onClick={() => trade(s.revision)}
          >
            <Handshake size={18} />
            Trade
          </button>
        </div>
        <div className="captains">
          {s.seats.map((seat, i) => {
            const player = g.players[i],
              gain = received(g, i),
              loss = paid(g, i)
            return (
              <button
                className={'captain ' + (who === i ? 'current' : '')}
                style={{ borderLeftColor: colors[i] }}
                key={i}
                onClick={() => openBook(i)}
              >
                <span className="flag" style={{ backgroundColor: colors[i] }}>
                  {i + 1}
                </span>
                <ShipIcon i={i} token={player.token} />
                <strong>
                  {seat.name}
                  {s.you === i ? ' (you)' : ''}
                </strong>
                {!!player.jail && <LockKeyhole size={15} aria-label="In jail" />}
                <span className="money">
                  {!sailing && gain > 0 && (
                    <b key={'+' + g.flow.id} className="gain">
                      +${gain}
                    </b>
                  )}
                  {!sailing && loss > 0 && (
                    <b key={'-' + g.flow.id} className="loss">
                      −${loss}
                    </b>
                  )}
                  {player.out ? 'Out' : '$' + player.cash}
                </span>
                <span className="deeds">
                  {g.lots.map(
                    (l, j) =>
                      l.owner === i && (
                        <i key={j} title={board[j].name} style={{ background: board[j].color }} />
                      )
                  )}
                </span>
              </button>
            )
          })}
        </div>
        <div className="shiplog">
          <strong>Ship’s log</strong>
          {g.log.length ? (
            g.log.map((l, i) => <p key={i}>{l}</p>)
          ) : (
            <p>All captains start at Home Port. Press Roll or the space bar.</p>
          )}
        </div>
      </aside>
      {site !== undefined && (
        <Modal title={board[site].name} close={() => inspect(undefined)}>
          <Deed s={s} act={act} i={site} />
        </Modal>
      )}
      {book !== undefined && (
        <Properties s={s} act={act} seat={book} close={() => openBook(undefined)} />
      )}
      {mayTrade && trading === s.revision && (
        <TradeForm s={s} act={act} close={() => trade(undefined)} />
      )}
    </section>
  )
}
