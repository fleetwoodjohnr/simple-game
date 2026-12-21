import { useState } from 'react'
import { Anchor, Dices, Handshake, Flag } from 'lucide-react'
import { board, rent, fee, refund } from '../server/legacy/board.js'
import { Port } from './Art'
import { Modal } from './Common'
import type { GameProps, PortState, Seat } from './types'
const colors = ['#b83335', '#1856a7', '#8e4793', '#26734a', '#bd5c0b', '#30323c']
const coords = (i: number) =>
  i < 6 ? [i + 1, 1] : i < 12 ? [7, i - 5] : i < 18 ? [19 - i, 7] : [1, 25 - i]
function Pin({ i }: { i: number }) {
  return (
    <span className="pin" style={{ background: colors[i] }}>
      {i + 1}
    </span>
  )
}
function Board({ g, seats }: { g: PortState; seats: Seat[] }) {
  const [site, inspect] = useState<number>()
  const lot = site !== undefined ? g.lots[site] : null
  return (
    <div className="board">
      <div className="sea">
        <svg viewBox="0 0 600 390" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <Port />
        </svg>
        <div className="portmark">
          <Anchor />
          Harbor Exchange
        </div>
        {g.die > 0 && (
          <span className="die" key={g.turn + '-' + g.round} aria-label={'Rolled ' + g.die}>
            {' ⚀⚁⚂⚃⚄⚅'[g.die]}
          </span>
        )}
      </div>
      {board.map((b, i) => {
        const { owner, level } = g.lots[i],
          [x, y] = coords(i)
        return (
          <button
            className={'lot ' + (i === g.players[g.turn].pos ? 'here' : '')}
            key={i}
            onClick={() => inspect(i)}
            style={{ gridColumn: x, gridRow: y, borderColor: b.color }}
          >
            <strong>{b.name}</strong>
            <small>
              {!b.price ? (
                '+$60'
              ) : owner < 0 ? (
                '$' + b.price
              ) : (
                <>
                  <b style={{ color: colors[owner] }}>P{owner + 1}</b> {'★'.repeat(level)} $
                  {rent(g.lots, i)}
                </>
              )}
            </small>
            <span className="pieces">
              {g.players.map((p, j) => (!p.out && p.pos === i ? <Pin key={j} i={j} /> : null))}
            </span>
          </button>
        )
      })}
      {site !== undefined && lot && (
        <Modal title={board[site].name} close={() => inspect(undefined)}>
          {board[site].price ? (
            <>
              <p>
                {board[site].district} district · ${board[site].price}
              </p>
              <p>
                {lot.owner >= 0
                  ? 'Owned by ' + seats[lot.owner].name + ' · Level ' + lot.level
                  : 'Available for purchase'}
              </p>
              <p>
                Rent ${rent(g.lots, site)} · Upgrade ${board[site].price / 2} · Sell $
                {refund(site, lot.level)}
              </p>
            </>
          ) : (
            <p>Land here to collect $60 in cargo fees.</p>
          )}
        </Modal>
      )}
    </div>
  )
}
function TradeForm({ s, act, cancel }: GameProps<'harbor'> & { cancel: () => void }) {
  const { pub: g, you: p } = s
  const others = g.players.flatMap((q, j) => (q.out || j === p ? [] : [j]))
  const [to, target] = useState(others[0])
  function options(owner: number) {
    return (
      <>
        <option value={-1}>No site</option>
        {g.lots.map((l, i) =>
          l.owner === owner ? (
            <option value={i} key={i}>
              {board[i].name} · Level {l.level}
            </option>
          ) : null
        )}
      </>
    )
  }
  return (
    <Modal title="Make a trade" close={cancel}>
      <p>Offer a site, cash, or both. Each player must receive something.</p>
      <form
        className="offer"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          act({
            t: 'trade',
            to,
            give: Number(f.get('give')),
            want: Number(f.get('want')),
            cash: Number(f.get('pay')) - Number(f.get('receive'))
          })
          cancel()
        }}
      >
        <label>
          Trade with
          <select onChange={(e) => target(+e.target.value)}>
            {others.map((j) => (
              <option key={j} value={j}>
                {s.seats[j].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Offer<select name="give">{options(p)}</select>
        </label>
        <label>
          Request
          <select key={to} name="want">
            {options(to)}
          </select>
        </label>
        <label>
          Pay ($)
          <input name="pay" type="number" min="0" defaultValue="0" max={g.players[p].cash} />
        </label>
        <label>
          Receive ($)
          <input name="receive" type="number" min="0" defaultValue="0" max={g.players[to].cash} />
        </label>
        <button className="btn primary">Send offer</button>
      </form>
    </Modal>
  )
}
function Decision({ s, act }: GameProps<'harbor'>) {
  const { pub: g, seats, you } = s
  const [offering, set] = useState(false)
  const { players, phase, turn, auction: a, trade: t } = g
  const who = s.awaiting[0]
  const pos = players[turn].pos,
    b = board[pos]
  if (who !== you)
    return (
      <div className="wait">
        {seats[who].name}{' '}
        {a
          ? 'is bidding on ' + b.name
          : t
            ? 'is reviewing an offer'
            : phase === 'debt'
              ? 'is selling assets'
              : 'is playing'}
      </div>
    )
  if (phase === 'roll')
    return (
      <button className="btn primary" onClick={() => act({ t: 'roll' })}>
        <Dices />
        Roll die
      </button>
    )
  if (phase === 'buy')
    return (
      <>
        <h3>
          {b.name} · ${b.price}
        </h3>
        <p>Rent ${rent(g.lots, pos)} per visit</p>
        <div className="row">
          <button
            className="btn primary"
            disabled={players[you].cash < b.price}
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
        <p>{a.high < 0 ? 'No bids yet' : seats[a.high].name + ' leads at $' + (a.next - 10)}</p>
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
    const terms = (i: number, cash: number) =>
      [i >= 0 ? board[i].name : '', cash > 0 ? '$' + cash : ''].filter(Boolean).join(' + ')
    return (
      <>
        <h3>{seats[turn].name} offers a trade</h3>
        <p>
          Get {terms(t.give, t.cash)} for {terms(t.want, -t.cash)}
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
  if (g.debt)
    return (
      <>
        <h3>
          Raise ${g.debt.amount - players[you].cash} to pay{' '}
          {g.debt.to < 0 ? 'port dues' : seats[g.debt.to].name}
        </h3>
        {g.lots.map((l, i) =>
          l.owner === you ? (
            <button key={i} className="btn" onClick={() => act({ t: 'sell', i })}>
              Sell {board[i].name} · ${refund(i, l.level)}
            </button>
          ) : null
        )}
      </>
    )
  return (
    <>
      <div className="row">
        <button className="btn primary" onClick={() => act({ t: 'end' })}>
          <Flag size={16} />
          End turn
        </button>
        {!g.traded && (
          <button className="btn" disabled={!g.lots.some((l) => l.owner >= 0)} onClick={() => set(true)}>
            <Handshake size={18} />
            Trade
          </button>
        )}
      </div>
      {!!s.priv?.upgrades.length && (
        <details>
          <summary>Upgrade sites</summary>
          {s.priv.upgrades.map((i) => (
            <button className="btn" key={i} onClick={() => act({ t: 'upgrade', i })}>
              {board[i].name} · ${board[i].price / 2}
            </button>
          ))}
        </details>
      )}
      {offering && <TradeForm s={s} act={act} cancel={() => set(false)} />}
    </>
  )
}
export function LegacyHarbor({ s, act }: GameProps<'harbor'>) {
  const { pub: g } = s
  return (
    <section className="harbor">
      <Board g={g} seats={s.seats} />
      <div className="panel pad market">
        <h1>Harbor Exchange</h1>
        <small>
          Round {g.round} · Port dues ${fee(g.round)}
        </small>
        <div className="ledger">
          {s.seats.map((seat, i) => (
            <div key={i} className={'row ' + (s.awaiting.includes(i) ? 'current' : '')}>
              <Pin i={i} />
              <strong>
                {seat.name}
                {i === s.you ? ' (you)' : ''}
              </strong>
              <span>{g.players[i].out ? 'Out' : '$' + g.players[i].cash}</span>
            </div>
          ))}
        </div>
        <div className="decision" aria-live="polite">
          <Decision s={s} act={act} />
        </div>
        <div className="log">
          {g.log.slice(0, 4).map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      </div>
    </section>
  )
}
