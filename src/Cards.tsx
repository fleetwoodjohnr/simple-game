import { useState } from 'react'
import { Bot, Heart } from 'lucide-react'
import type { State, GameProps, Pile } from './types'
const glyph: Record<string, string> = { h: '♥', d: '♦', c: '♣', s: '♠', j: '★' }
const suits: Record<string, string> = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' }
const rank = (r: string) => (r === 'T' ? '10' : r === 'X' ? 'JK' : r)
function Card({ c }: { c: string }) {
  const face = rank(c[0]),
    suit = glyph[c[1]]
  const corner = (
    <span data-print={face}>
      <i data-print={suit} />
    </span>
  )
  return (
    <div className={'card suit-' + c[1]} role="img" aria-label={label(c)}>
      {corner}
      <b data-print={suit} />
      {corner}
    </div>
  )
}
function label(c: string) {
  return c === 'Xj' ? 'Joker' : rank(c[0]) + ' of ' + suits[c[1]]
}
function Hand({
  cards,
  selected,
  can,
  pick
}: {
  cards: string[]
  selected: number[]
  can: (i: number) => boolean
  pick: (i: number) => void
}) {
  return (
    <div className="hand">
      {cards.map((c, i) => (
        <button
          key={c + '-' + i}
          disabled={!can(i)}
          aria-label={label(c)}
          aria-pressed={selected.includes(i)}
          style={{ animationDelay: i * 22 + 'ms' }}
          onClick={() => pick(i)}
        >
          <Card c={c} />
        </button>
      ))}
    </div>
  )
}
function Scores({ s }: { s: State }) {
  return (
    <div className="scores">
      {s.seats.map((p, i) => (
        <div className={'player ' + (s.awaiting.includes(i) ? 'active' : '')} key={i}>
          <strong>
            {p.kind === 'cpu' && <Bot size={16} />}
            {p.name}
            {s.you === i ? ' (you)' : ''}
          </strong>
          {s.id === 'hearts' && (
            <span>
              {s.pub.scores[i]} pts{' '}
              {s.pub.phase !== 'roundEnd' ? ' · +' + s.pub.takenPts[i] : ' · +' + s.pub.lastRound[i]}
            </span>
          )}
          {s.id === 'spite' && (
            <span>
              {s.pub.payoff[i].count} left · {s.pub.handCounts[i]} in hand
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
export function Hearts({ s, act }: GameProps<'hearts'>) {
  const { pub: g, priv: p, you, seats } = s
  const [selected, select] = useState<string[]>([])
  const pass = p?.passing
  const playing = g.phase === 'play' && g.turn === you && !!p
  const waiting =
    g.phase === 'pass'
      ? 'Waiting for passes'
      : g.sweep
        ? seats[g.sweep.winner].name + ' takes the trick · ' + g.sweep.pts + ' pts'
        : g.phase === 'roundEnd'
          ? 'Round scores'
          : seats[g.turn]?.name + ' to play'
  const status = pass
    ? 'Pass three cards to ' + seats[(you + g.dir) % seats.length].name
    : playing
      ? 'Your turn · Play a card'
      : waiting
  return (
    <section className="cardgame">
      <div className="row spread gamehead">
        <h1>Hearts</h1>
        <div className="row">
          <Heart size={17} fill={g.heartsBroken ? '#f57f69' : 'none'} />
          {g.heartsBroken ? 'Hearts broken' : 'Hearts intact'} · Round {g.round} · To {g.target}
        </div>
      </div>
      <Scores s={s} />
      <div className="felt">
        {g.phase === 'roundEnd' ? (
          <div>
            <h2>
              {g.shooter >= 0
                ? seats[g.shooter].name + ' shot the moon!'
                : 'Round ' + g.round + ' complete'}
            </h2>
            {g.lastRound.map((v, i) => (
              <div key={i}>
                {seats[i].name} &nbsp; +{v} &nbsp; → &nbsp; {g.scores[i]}
              </div>
            ))}
          </div>
        ) : g.trick.length ? (
          <div className="trick">
            {g.trick.map((t) => (
              <div className={t.seat === g.sweep?.winner ? 'winner' : ''} key={t.seat}>
                <Card c={t.card} />
                <small>{seats[t.seat].name}</small>
              </div>
            ))}
          </div>
        ) : (
          <div className="emptyTrick">
            <span>♣ ♦ ♥ ♠</span>
            {g.phase === 'pass' ? 'Passing round' : 'Lead the trick'}
          </div>
        )}
      </div>
      <div className="prompt row" role="status">
        {status}
        {pass && (
          <button
            className="btn gold"
            disabled={selected.length !== 3}
            onClick={() => {
              act({ t: 'pass', cards: selected })
              select([])
            }}
          >
            Pass {selected.length}/3
          </button>
        )}
      </div>
      {p && (
        <Hand
          key={g.round}
          cards={p.hand}
          selected={selected.map((c) => p.hand.indexOf(c))}
          can={(i) => pass || (playing && p.legal.includes(p.hand[i]))}
          pick={(i) => {
            const c = p.hand[i]
            if (!pass) return act({ t: 'play', card: c })
            if (selected.includes(c)) select(selected.filter((x) => x !== c))
            else if (selected.length < 3) select([...selected, c])
          }}
        />
      )}
    </section>
  )
}
type Source = { from: 'hand' | 'payoff' | 'discard'; i: number }
function Stack({
  pile,
  text,
  choose,
  active = false
}: {
  pile: Pile
  text: string
  choose?: () => void
  active?: boolean
}) {
  return (
    <button
      className={'stack ' + (active ? 'chosen' : '')}
      aria-label={text + (pile.top ? ' ' + label(pile.top) : ' empty')}
      disabled={!choose}
      onClick={choose}
    >
      {pile.top ? <Card c={pile.top} /> : <div className="blank">+</div>}
      <span>{text}</span>
    </button>
  )
}
export function Spite({ s, act }: GameProps<'spite'>) {
  const { pub: g, priv: p, seats, you } = s
  const [pick, set] = useState<Source>()
  const me = g.turn === you && !!p
  const mine = you >= 0 ? you : g.turn
  const legal = p?.legal
  const targets = pick && legal ? (pick.from === 'payoff' ? legal.payoff : legal[pick.from][pick.i]) : []
  const choose = (from: Source['from'], i = 0) =>
    set(pick?.from === from && pick.i === i ? undefined : { from, i })
  function play(to: number) {
    act({ t: 'play', ...pick, to })
    set(undefined)
  }
  return (
    <section className="cardgame spite">
      <div className="row spread gamehead">
        <h1>Spite &amp; Malice</h1>
        <span>{g.stock} in stock</span>
      </div>
      <Scores s={s} />
      <div className="others">
        {seats.map((seat, i) =>
          i === mine ? null : (
            <div key={i}>
              <b>{seat.name}</b> · {g.payoff[i].top && label(g.payoff[i].top!)}{' '}
              <span>
                {g.discards[i].map((d) => (d.top ? rank(d.top[0]) + glyph[d.top[1]] : '–')).join('  ')}
              </span>
            </div>
          )
        )}
      </div>
      <div className="felt">
        <div className="piles">
          {g.build.map((b, i) => (
            <Stack
              key={i}
              pile={b}
              text={'Needs ' + (' A23456789TJQ'[b.need!] || 'A').replace('T', '10')}
              choose={me && targets?.includes(i) ? () => play(i) : undefined}
            />
          ))}
        </div>
      </div>
      <div className="prompt row" role="status">
        {me
          ? pick
            ? pick.from === 'hand'
              ? 'Build or discard to end your turn'
              : 'Choose a build pile'
            : 'Your turn · Choose a card'
          : seats[g.turn].name + ' is playing'}
        {me && legal?.canPass && (
          <button className="btn gold" onClick={() => act({ t: 'pass' })}>
            Pass turn
          </button>
        )}
      </div>
      <div className="personal">
        <Stack
          pile={g.payoff[mine]}
          text={'Payoff · ' + g.payoff[mine].count}
          active={pick?.from === 'payoff'}
          choose={me && legal?.payoff.length ? () => choose('payoff') : undefined}
        />
        <div className="piles">
          {g.discards[mine].map((d, i) => (
            <Stack
              key={i}
              pile={d}
              text={'Discard ' + (i + 1) + ' · ' + d.count}
              active={pick?.from === 'discard' && pick.i === i}
              choose={
                !me
                  ? undefined
                  : pick?.from === 'hand'
                    ? () => {
                        act({ t: 'discard', i: pick.i, to: i })
                        set(undefined)
                      }
                    : legal?.discard[i]
                      ? () => choose('discard', i)
                      : undefined
              }
            />
          ))}
        </div>
        {p && (
          <Hand
            cards={p.hand}
            selected={pick?.from === 'hand' ? [pick.i] : []}
            can={() => me}
            pick={(i) => choose('hand', i)}
          />
        )}
      </div>
    </section>
  )
}
