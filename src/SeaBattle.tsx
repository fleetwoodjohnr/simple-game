import { useState } from 'react'
import { Box, Crosshair, Grid3x3, RotateCw, Shuffle } from 'lucide-react'
import { ships as fleet, covers, scatter, squareName, valid } from '../server/seabattle.js'
import { useFlat } from './ChessBoard'
import { FlatSea, SeaBoard } from './SeaBoard'
import type { Afloat, SeaProps, Ship } from './types'
import './harbor.css'

// Fingers cover small squares, so a first tap aims and a second one fires.
const touch = window.matchMedia('(pointer: coarse)').matches

// Puts ship `k` where it is wanted, or in the nearest place that is free.
function settle(ships: Ship[], k: number, { at, down }: Ship) {
  const away = (to: number) =>
    Math.hypot(Math.floor(to / 10) - Math.floor(at / 10), (to % 10) - (at % 10))
  return (
    Array.from({ length: 100 }, (_, to) => to)
      .sort((a, b) => away(a) - away(b))
      .map((to) => ships.map((s, i) => (i === k ? { at: to, down } : s)))
      .find(valid) ?? ships
  )
}
// Slides a ship just far enough to reach a square.
function reach(k: number, { at, down }: Ship, to: number): Ship {
  const slide = (from: number, goal: number) => Math.min(goal, Math.max(from, goal - fleet[k].size + 1))
  const row = Math.floor(to / 10),
    column = to % 10
  return down
    ? { at: slide(Math.floor(at / 10), row) * 10 + column, down }
    : { at: row * 10 + slide(at % 10, column), down }
}

export function SeaBattle({ s, act }: SeaProps) {
  const g = s.pub,
    me = s.you
  const placing = !g.placed.every(Boolean)
  const mine = s.awaiting.includes(me)
  const [flat, setFlat] = useFlat('flatsea', touch)
  const [draft, arrange] = useState<Ship[]>(() => scatter())
  const [held, hold] = useState(0)
  const [aimed, aim] = useState<number>()
  const editing = placing && mine
  const turnHeld = () => arrange(settle(draft, held, { ...draft[held], down: !draft[held].down }))

  // The large board is always the sea under fire. Before that, it is your own.
  const main = placing ? Math.max(0, me) : 1 - g.turn
  const title = (sea: number) => (sea === me ? 'Your waters' : s.seats[sea].name + '’s waters')
  function afloat(sea: number): Afloat[] {
    const own = sea === me ? (editing ? draft : s.priv?.fleet) : null
    const down = g.seas[sea].ships
    return own ? own.map((ship, k) => ({ k, ...ship, sunk: down.some((x) => x.k === k) })) : down
  }
  const board = (sea: number) => ({
    label: title(sea),
    sea,
    enemy: me >= 0 && sea !== me,
    shots: g.seas[sea].shots,
    ships: afloat(sea),
    last: g.last && 1 - g.last.from === sea ? g.last.at : undefined
  })
  function fire(at: number) {
    aim(undefined)
    act({ t: 'fire', at })
  }
  function pick(at: number) {
    if (editing) {
      const k = draft.findIndex((ship, i) => covers(i, ship).includes(at))
      if (k === held) turnHeld()
      else if (k >= 0) hold(k)
      else arrange(settle(draft, held, reach(held, draft[held], at)))
    } else if (!g.seas[main].shots.some((shot) => shot.at === at)) {
      if (touch && at !== aimed) aim(at)
      else fire(at)
    }
  }

  const who = (seat: number) => (seat === me ? 'You' : s.seats[seat].name)
  const report =
    g.last &&
    who(g.last.from) +
      (g.last.sunk !== null
        ? ' sank the ' + fleet[g.last.sunk].name + ' at '
        : g.last.hit
          ? ' hit a ship at '
          : ' missed at ') +
      squareName(g.last.at) +
      '.'
  const shots = g.left > 1 ? ' · ' + g.left + ' shots left' : ''
  const status = g.over
    ? who(g.turn) + (g.turn === me ? ' win' : ' wins')
    : placing
      ? mine
        ? 'Place your ships'
        : 'Waiting for ' +
          s.awaiting.map((seat) => s.seats[seat].name).join(' and ') +
          ' to place ships…'
      : g.pause
        ? 'Turn over'
        : mine
          ? 'Your turn to fire' + shots
          : s.seats[g.turn].name + ' is taking aim…' + shots

  function side(seat: number) {
    const lost = g.seas[seat].ships.filter((ship) => ship.sunk).map((ship) => ship.k)
    return (
      <div className={'side' + (!g.over && !placing && g.turn === seat ? ' current' : '')}>
        <strong>
          {s.seats[seat].name}
          {seat === me ? ' (you)' : ''}
        </strong>
        <small>{placing ? (g.placed[seat] ? 'Ready' : 'Placing') : 5 - lost.length + ' afloat'}</small>
        <ul className="tally">
          {fleet.map((ship, k) => (
            <li key={k} className={lost.includes(k) ? 'sunk' : ''}>
              {ship.name}
              {lost.includes(k) && <span className="sr-only"> sunk</span>}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <section className="chessgame seabattle">
      <div className="chart">
        <h1>{title(main)}</h1>
        <SeaBoard
          flat={flat}
          {...board(main)}
          aimed={aimed}
          held={editing ? held : undefined}
          pick={mine ? pick : undefined}
        />
      </div>
      <aside className="panel manifest">
        <div className="report" role="status">
          <p className="status">{status}</p>
          {editing ? (
            <p>Select a ship, then a square to move it there. Select it again to turn it.</p>
          ) : (
            report && <p>{report}</p>
          )}
        </div>
        {editing ? (
          <>
            <div className="yard">
              {fleet.map((ship, k) => (
                <button key={k} aria-pressed={k === held} onClick={() => hold(k)}>
                  {ship.name} <small>{ship.size}</small>
                </button>
              ))}
            </div>
            <div className="row tools">
              <button className="btn" onClick={turnHeld}>
                <RotateCw size={17} />
                Rotate
              </button>
              <button className="btn" onClick={() => arrange(scatter())}>
                <Shuffle size={17} />
                Shuffle
              </button>
            </div>
            <button className="btn primary go" onClick={() => act({ t: 'place', ships: draft })}>
              Ready
            </button>
          </>
        ) : (
          <>
            {touch && mine && (
              <button
                className="btn primary go"
                disabled={aimed === undefined}
                onClick={() => aimed !== undefined && fire(aimed)}
              >
                <Crosshair size={18} />
                {aimed === undefined ? 'Tap a square to aim' : 'Fire at ' + squareName(aimed)}
              </button>
            )}
            {!placing && (
              <figure>
                <figcaption>{title(1 - main)}</figcaption>
                <FlatSea {...board(1 - main)} />
              </figure>
            )}
            {side(Math.max(0, me))}
            {side(1 - Math.max(0, me))}
          </>
        )}
        <div className="row tools">
          <button className="btn" onClick={() => setFlat(!flat)}>
            {flat ? <Box size={17} /> : <Grid3x3 size={17} />}
            {flat ? '3D board' : '2D board'}
          </button>
        </div>
      </aside>
    </section>
  )
}
