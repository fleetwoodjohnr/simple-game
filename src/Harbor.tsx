import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Dices, Handshake, Flag, Building2, Coins, LockKeyhole, ChevronRight } from 'lucide-react'
import {
  board,
  groups,
  colors,
  tokens,
  rent,
  payoff,
  mortgageValue,
  supply,
  worth,
  BOND,
  SALARY
} from '../server/board.js'
import { HarborBoard, voyageTime } from './HarborBoard'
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
  const whole = g.lots[i].level === 5 && supply(g.lots).houses < 4
  return whole
    ? 'Clear district · +$' + (groups[b.group].reduce((n, j) => n + g.lots[j].level, 0) * b.build) / 2
    : 'Sell ' + (g.lots[i].level === 5 ? 'hotel' : 'house') + ' · +$' + b.build / 2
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

function Holdings({ s, act, close }: { close: () => void } & PortProps) {
  const { pub: g, you } = s
  const debt = g.phase === 'debt' ? g.debts[0] : undefined
  const ids = g.lots.flatMap((l, i) => (l.owner === you ? [i] : []))
  const left = supply(g.lots)
  return (
    <Modal title={debt ? 'Raise funds' : 'Your deeds'} close={close}>
      <div className="cashline">
        {debt
          ? 'Still short $' + Math.max(0, debt.amount - g.players[you].cash)
          : 'Cash $' + g.players[you].cash}
        <small>
          {left.houses} houses and {left.hotels} hotels left
        </small>
      </div>
      {ids.map((i) => {
        const l = g.lots[i],
          b = board[i]
        return (
          <div key={i} className="holding" style={{ borderLeftColor: b.color }}>
            <strong>{b.name}</strong>
            <small>
              {b.district || 'Service'} · {l.mortgaged ? 'Mortgaged' : '$' + due(g, i) + ' rent'}
              {l.level ? ' · ' + level(l.level) : ''}
            </small>
            <Develop s={s} act={act} i={i} />
          </div>
        )
      })}
      <p>
        Own a whole district to build. Houses go up and come down evenly. Sell a district’s buildings
        before mortgaging or trading it.
      </p>
      <button className="btn primary" onClick={close}>
        Done
      </button>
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
  const [modal, set] = useState<'trade' | 'holdings'>()
  const { pub: g, you, seats } = s,
    { phase, players, turn, auction: a, trade: t, event } = g
  const who = s.awaiting[0],
    mine = who === you,
    player = players[turn]
  const close = () => set(undefined)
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
  const mayManage = you === turn && ['roll', 'buy', 'manage', 'debt'].includes(phase)
  const owns = g.lots.some((l) => l.owner === you)
  const tools = (
    <>
      {(mayManage || phase === 'debt') && (
        <div className="row tools">
          <button className="btn" disabled={!owns} onClick={() => set('holdings')}>
            <Building2 size={18} />
            {phase === 'debt' ? 'Raise funds' : 'Deeds'}
          </button>
          {mayManage && (
            <button className="btn" onClick={() => set('trade')}>
              <Handshake size={18} />
              Trade
            </button>
          )}
        </div>
      )}
      {modal === 'holdings' && <Holdings s={s} act={act} close={close} />}
      {modal === 'trade' && mayManage && <TradeForm s={s} act={act} close={close} />}
    </>
  )
  let body
  if (phase === 'roll')
    body = (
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
  else if (phase === 'buy') {
    const i = player.pos,
      b = board[i]
    body = (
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
        <button className="btn" onClick={() => act({ t: g.rules.noAuction ? 'skip' : 'auction' })}>
          {g.rules.noAuction ? 'Leave it' : 'Auction'}
        </button>
      </>
    )
  } else if (a)
    body = (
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
  else if (t) {
    const terms = (ids: number[], cash: number, pass: string | null) =>
      [
        ...ids.map((i) => board[i].name + (g.lots[i].mortgaged ? ' (mortgaged)' : '')),
        pass && deck(pass) + ' pass',
        cash > 0 && '$' + cash
      ]
        .filter(Boolean)
        .join(' + ')
    body = (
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
  } else if (phase === 'debt') {
    const debt = g.debts[0]
    body = (
      <>
        <h3>Raise ${debt.amount - players[you].cash}</h3>
        <p>
          You owe ${debt.amount} · {debt.reason}. Sell buildings or mortgage deeds.
        </p>
      </>
    )
  } else
    body = (
      <>
        {g.doubles > 0 && <p>Doubles! Roll again.</p>}
        <button className="btn primary go" onClick={() => act({ t: 'end' })}>
          <Flag size={17} />
          {g.doubles ? 'Take extra roll' : 'End turn'}
        </button>
      </>
    )
  return (
    <>
      {body}
      {tools}
    </>
  )
}

// Holds back the next question until the dice have landed and the boat has arrived.
function useSailing(g: Voyage) {
  const [sailing, set] = useState(false)
  const seen = useRef({ motion: g.motion.id, roll: g.rollId })
  useLayoutEffect(() => {
    const moved = seen.current.motion !== g.motion.id,
      rolled = seen.current.roll !== g.rollId
    seen.current = { motion: g.motion.id, roll: g.rollId }
    if (!moved && !rolled) return
    set(true)
    const timer = setTimeout(() => set(false), voyageTime(rolled, moved ? g.motion.steps : 0))
    return () => clearTimeout(timer)
  }, [g.motion.id, g.rollId])
  return sailing
}

export function Harbor({ s, act }: PortProps) {
  const { pub: g } = s
  const who = s.awaiting[0]
  const [captain, detail] = useState<number>()
  const [site, inspect] = useState<number>()
  const sailing = useSailing(g)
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
        <HarborBoard g={g} selected={site} select={inspect} />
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
          {!!g.rollId && (
            <p className="rolled">
              Rolled {g.dice[0]} + {g.dice[1]} = <b>{g.dice[0] + g.dice[1]}</b>
            </p>
          )}
          {sailing ? (
            <p className="waiting">Under way…</p>
          ) : (
            <Decision s={s} act={act} key={g.phase + '-' + who} />
          )}
        </div>
        <div className="captains">
          {s.seats.map((seat, i) => {
            const player = g.players[i]
            return (
              <button
                className={'captain ' + (who === i ? 'current' : '')}
                style={{ borderLeftColor: colors[i] }}
                key={i}
                onClick={() => detail(i)}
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
                <span>{player.out ? 'Out' : '$' + player.cash}</span>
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
      {captain !== undefined && (
        <Modal title={s.seats[captain].name} close={() => detail(undefined)}>
          <p>
            Cash ${g.players[captain].cash} · worth ${worth(g.lots, g.players, captain)} ·{' '}
            {board[g.players[captain].pos].name}
          </p>
          {g.players[captain].passes.map((k) => (
            <p key={k}>{deck(k)} release pass</p>
          ))}
          <h3>Deeds</h3>
          {g.lots.every((l) => l.owner !== captain) && <p>None yet.</p>}
          {g.lots.map(
            (l, i) =>
              l.owner === captain && (
                <p key={i} className="row spread">
                  <span className="row">
                    <i className="swatch" style={{ background: board[i].color }} />
                    {board[i].name}
                  </span>
                  <span>{l.mortgaged ? 'Mortgaged' : '$' + due(g, i) + ' rent'}</span>
                </p>
              )
          )}
        </Modal>
      )}
    </section>
  )
}
