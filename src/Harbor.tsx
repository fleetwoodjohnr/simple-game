import { useState } from 'react'
import {
  Dices,
  Handshake,
  Flag,
  Building2,
  Coins,
  LockKeyhole,
  Anchor,
  ChevronRight
} from 'lucide-react'
import { board, colors, rent, payoff, BOND, UPKEEP } from '../server/board.js'
import { Islands } from './Islands'
import { EventArt, ShipIcon, LandmarkArt } from './PortArt'
import { Modal } from './Common'
import type { PortProps, Estate, Voyage } from './types'
import './harbor.css'

const deck = (key: string) => (key === 'fortune' ? 'Harbor Fortune' : 'Community Fund')
const money = (g: Voyage, i: number) => rent(g.lots, i, g.dice[0] + g.dice[1] || 7)
const choices = (i: number) => ({
  upgrade: 'Build · $' + board[i].build,
  demolish: 'Sell level · $' + board[i].build / 2,
  mortgage: 'Mortgage · $' + board[i].price / 2,
  redeem: 'Redeem · $' + payoff(i)
})
function Holdings({ s, act, close }: { close: () => void } & PortProps) {
  const { pub: g, you, priv: allowed } = s
  const debt = g.debt
  const ids = g.lots.flatMap((l, i) => (l.owner === you ? [i] : []))
  return (
    <Modal title={debt ? 'Raise funds' : 'Your sites'} close={close}>
      <div className="cashline">
        {debt ? 'Still due $' + (debt.amount - g.players[you].cash) : 'Balance $' + g.players[you].cash}
      </div>
      {ids.map((i) => {
        const l = g.lots[i],
          b = board[i],
          actions = choices(i)
        return (
          <div key={i} className="holding">
            <div className="row">
              <svg viewBox="-42 -80 84 92" width={46} aria-hidden>
                <LandmarkArt i={i} level={l.level} />
              </svg>
              <div>
                <strong>{b.name}</strong>
                <br />
                <small>
                  {b.district || 'Service'} · {l.mortgaged ? 'Mortgaged' : '$' + money(g, i) + ' rent'}
                  {b.build ? ' · ' + (l.level === 5 ? 'Tower' : 'Level ' + l.level) : ''}
                </small>
              </div>
            </div>
            <div className="row flexwrap">
              {(Object.keys(actions) as (keyof typeof actions)[]).map(
                (t) =>
                  allowed?.[t as keyof Estate].includes(i) && (
                    <button key={t} onClick={() => act({ t, i })}>
                      {actions[t]}
                    </button>
                  )
              )}
            </div>
          </div>
        )
      })}
      <p>
        Own all three sites in a district to build evenly. Sell all levels before mortgaging or trading.
        Mortgaged sites collect no rent.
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
      l.owner === owner && !g.lots.some((other, j) => other.level && board[j].group === board[i].group)
        ? [i]
        : []
    )
    return (
      <fieldset key={owner}>
        <legend>{owner === p ? 'You offer' : 'You request'}</legend>
        {sites.map((i) => (
          <label className="row" key={i}>
            <input type="checkbox" name={key} value={i} />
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
        {error && <p role="alert">{error}</p>}
        <button className="btn primary">Send offer</button>
      </form>
    </Modal>
  )
}
function Decision({ s, act }: PortProps) {
  const [modal, set] = useState<'trade' | 'holdings'>()
  const { pub: g, you, seats } = s,
    { phase, players, turn, auction: a, trade: t, debt, event } = g
  const who = s.awaiting[0],
    mine = who === you,
    player = players[turn]
  const pos = player.pos,
    b = board[pos]
  const owned = g.lots.filter((l) => l.owner === turn).length
  const close = () => set(undefined)
  const waiting = (
    <p className="waiting">
      {seats[who].name}{' '}
      {a
        ? 'is bidding on ' + b.name
        : t
          ? 'is considering a trade'
          : player.jail
            ? 'is in Port Jail'
            : 'is playing'}
      …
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
          <button className="btn primary" onClick={() => act({ t: 'ack' })}>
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
              <LockKeyhole size={19} /> Detained · Try {player.jail} of 3
            </h3>
            <p>Roll doubles to leave. A third miss costs ${BOND}.</p>
            {player.passes.map((key) => (
              <button key={key} className="btn" onClick={() => act({ t: 'release', key })}>
                Use {deck(key)} pass
              </button>
            ))}
            <button className="btn" disabled={player.cash < BOND} onClick={() => act({ t: 'bond' })}>
              Pay ${BOND} bond
            </button>
          </>
        )}
        <button className="btn primary" onClick={() => act({ t: 'roll' })}>
          <Dices />
          Roll dice
        </button>
      </>
    )
  if (phase === 'buy')
    return (
      <>
        <h3>
          {b.name} · ${b.price}
        </h3>
        <p>
          {b.district || 'Service'} · ${money(g, pos)} rent
        </p>
        <div className="row">
          <button
            className="btn primary"
            disabled={player.cash < b.price}
            onClick={() => act({ t: 'buy' })}
          >
            Buy
          </button>
          <button className="btn" onClick={() => act({ t: 'auction' })}>
            Auction
          </button>
        </div>
      </>
    )
  if (a)
    return (
      <>
        <h3>Auction · {b.name}</h3>
        <p>{a.high < 0 ? 'Opening bid' : seats[a.high].name + ' leads with $' + (a.next - 10)}</p>
        <div className="row">
          <button className="btn primary" onClick={() => act({ t: 'bid' })}>
            Bid ${a.next}
          </button>
          <button className="btn" onClick={() => act({ t: 'pass' })}>
            Pass
          </button>
        </div>
      </>
    )
  if (t) {
    const terms = (ids: number[], cash: number, pass?: string) =>
      [
        ...ids.map((i) => board[i].name + (g.lots[i].mortgaged ? ' (mortgaged)' : '')),
        pass && deck(pass) + ' pass',
        cash > 0 && '$' + cash
      ]
        .filter(Boolean)
        .join(' + ')
    return (
      <>
        <h3>Offer from {seats[turn].name}</h3>
        <p>Receive {terms(t.give, t.cash, t.givePass)}</p>
        <p>Give {terms(t.want, -t.cash, t.wantPass)}</p>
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
  return (
    <>
      {debt ? (
        <>
          <h3>Raise ${debt.amount - player.cash}</h3>
          <p>
            Pay ${debt.amount} for {debt.reason}. Sell levels or mortgage sites.
          </p>
        </>
      ) : (
        <>
          {g.doubles > 0 ? <p>Doubles! You have another roll.</p> : <p>Wages due · ${owned * UPKEEP}</p>}
          <button className="btn primary" onClick={() => act({ t: 'end' })}>
            <Flag size={17} />
            {g.doubles ? 'Take extra roll' : 'End turn'}
          </button>
        </>
      )}
      <div className="row">
        <button className="btn" disabled={!owned} onClick={() => set('holdings')}>
          <Building2 size={18} />
          {debt ? 'Raise funds' : 'Manage'}
        </button>
        {!debt && !g.traded && (
          <button className="btn" onClick={() => set('trade')}>
            <Handshake size={18} />
            Trade
          </button>
        )}
      </div>
      {modal === 'holdings' && <Holdings s={s} act={act} close={close} />}
      {modal === 'trade' && !debt && <TradeForm s={s} act={act} close={close} />}
    </>
  )
}

export function Harbor({ s, act }: PortProps) {
  const { pub: g } = s
  const who = s.awaiting[0]
  const [captain, detail] = useState<number>()
  return (
    <section className="exchange">
      <Islands s={s} />
      <aside className="panel manifest">
        <div className="row spread">
          <strong className="round">Round {g.round}</strong>
          <div className="row pot">
            <Coins size={18} /> Pot ${g.pot}
          </div>
        </div>
        <div className="captains">
          {s.seats.map((seat, i) => {
            const player = g.players[i]
            return (
              <button
                className={'row captain ' + (who === i ? 'current' : '')}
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
                {!!player.jail && <LockKeyhole size={15} aria-label="Detained" />}
                <span>{player.out ? 'Out' : '$' + player.cash}</span>
              </button>
            )
          })}
        </div>
        <div className="playarea" aria-live="polite">
          <div className="row place">
            <Anchor size={15} />
            {board[g.players[g.turn].pos].name} · {s.you === who ? 'Your move' : s.seats[who].name}
          </div>
          {g.winPot && g.winPot.amount > 0 && (
            <div key={g.winPot.id} className="windfall">
              {s.seats[g.winPot.seat].name} won ${g.winPot.amount}!
            </div>
          )}
          <Decision s={s} act={act} key={g.phase + '-' + who} />
        </div>
        <div className="shiplog">
          <strong>Ship’s log</strong>
          {g.log.length ? (
            g.log.map((l, i) => <p key={i}>{l}</p>)
          ) : (
            <p>All captains start at Home Port. Roll to set sail.</p>
          )}
        </div>
        {captain !== undefined && (
          <Modal title={s.seats[captain].name} close={() => detail(undefined)}>
            <p>
              Balance ${g.players[captain].cash} · {board[g.players[captain].pos].name}
            </p>
            {g.players[captain].passes.map((k) => (
              <p key={k}>{deck(k)} release pass</p>
            ))}
            <h3>Portfolio</h3>
            {g.lots.every((l) => l.owner !== captain) && <p>No sites yet.</p>}
            {g.lots.map(
              (l, i) =>
                l.owner === captain && (
                  <p key={i} className="row spread">
                    {board[i].name}
                    <span>{l.mortgaged ? 'Mortgaged' : '$' + money(g, i) + ' rent'}</span>
                  </p>
                )
            )}
          </Modal>
        )}
      </aside>
    </section>
  )
}
