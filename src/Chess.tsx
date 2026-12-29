import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Flag, Handshake, Lightbulb, RefreshCw, Grid3x3, Box } from 'lucide-react'
import { ChessBoard, useFlat, PieceIcon, pieceNames, squares } from './ChessBoard'
import { Modal } from './Common'
import type { ChessProps } from './types'
import type { advise } from './coach.js'
import './harbor.css'

const points: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

// Selecting a piece and then a highlighted square, asking first what a pawn should become.
export function useMoves(
  fen: string,
  enabled: boolean,
  play: (move: { from: string; to: string; promotion?: string }) => void
) {
  const [selected, select] = useState<string>()
  const [promoting, promote] = useState<{ from: string; to: string }>()
  const moves = useMemo(() => {
    try {
      return new Chess(fen, { skipValidation: true }).moves({ verbose: true })
    } catch {
      return []
    }
  }, [fen])
  useEffect(() => {
    select(undefined)
    promote(undefined)
  }, [fen])
  const targets = enabled ? moves.filter((m) => m.from === selected).map((m) => m.to as string) : []
  function pick(square: string) {
    if (!enabled) return
    if (selected && targets.includes(square)) {
      const move = { from: selected, to: square }
      if (moves.some((m) => m.from === selected && m.to === square && m.promotion)) promote(move)
      else play(move)
      return select(undefined)
    }
    select(square !== selected && moves.some((m) => m.from === (square as Square)) ? square : undefined)
  }
  const chooser = promoting && (
    <Modal title="Promote your pawn" close={() => promote(undefined)}>
      <p>Choose what it becomes. A queen is almost always best.</p>
      <div className="row promote">
        {['q', 'r', 'b', 'n'].map((type) => (
          <button
            key={type}
            className="btn"
            aria-label={pieceNames[type]}
            onClick={() => {
              play({ ...promoting, promotion: type })
              promote(undefined)
            }}
          >
            <PieceIcon type={type} white={fen.split(' ')[1] === 'w'} size={34} />
            {pieceNames[type]}
          </button>
        ))}
      </div>
    </Modal>
  )
  return { selected: enabled ? selected : undefined, targets, pick, chooser }
}

export function ChessGame({ s, act }: ChessProps) {
  const g = s.pub
  const over = !!g.ending
  const mine = !over && s.awaiting[0] === s.you
  const [flat, setFlat] = useFlat()
  const [flipped, flip] = useState(false)
  const [resigning, resign] = useState(false)
  // Face your own pieces. Two people at one screen get the board turned to whoever moves.
  const locals = s.seats.flatMap((seat, i) => (seat.mine ? [i] : []))
  const turnColor = g.fen.split(' ')[1] as 'w' | 'b'
  const facing = useRef<'w' | 'b'>('w')
  if (locals.length === 1) facing.current = locals[0] === g.white ? 'w' : 'b'
  else if (!over) facing.current = turnColor
  const bottom = flipped ? (facing.current === 'w' ? 'b' : 'w') : facing.current
  const { selected, targets, pick, chooser } = useMoves(g.fen, mine && !g.offer, (move) =>
    act({ t: 'move', ...move })
  )
  const coached = !!s.options.assist && mine && !g.offer
  const [advice, setAdvice] = useState<ReturnType<typeof advise>>()
  const [idea, show] = useState(0)
  // The coach thinks for about a second, off the main thread so the board keeps moving.
  useEffect(() => {
    if (!coached) return
    const worker = new Worker(new URL('./coach.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => setAdvice(e.data)
    worker.postMessage(g.history)
    return () => {
      worker.terminate()
      setAdvice(undefined)
      show(0)
    }
  }, [coached, g.history.length])
  const material = g.captured.reduce(
    (n, c) => n + (c === c.toLowerCase() ? 1 : -1) * points[c.toLowerCase()],
    0
  )
  function player(color: 'w' | 'b') {
    const seat = color === 'w' ? g.white : 1 - g.white
    // Captured black pieces are lowercase: those are White's trophies.
    const taken = g.captured.filter((c) =>
      color === 'w' ? c === c.toLowerCase() : c !== c.toLowerCase()
    )
    const lead = color === 'w' ? material : -material
    return (
      <div className={'side' + (!over && turnColor === color ? ' current' : '')}>
        <span className={'disc ' + color} />
        <strong>
          {s.seats[seat].name}
          {locals.length === 1 && s.seats[seat].mine ? ' (you)' : ''}
        </strong>
        <small>{color === 'w' ? 'White' : 'Black'}</small>
        <span className="taken">
          {taken
            .map((c) => c.toLowerCase())
            .sort((a, b) => points[a] - points[b])
            .map((c, i) => (
              <PieceIcon key={i} type={c} white={color === 'b'} size={19} />
            ))}
          {lead > 0 && <b>+{lead}</b>}
        </span>
      </div>
    )
  }
  const mover = s.seats[g.turn].name
  const status = g.ending
    ? (g.ending.winner === null ? 'Draw ' : s.seats[g.ending.winner].name + ' wins ') + g.ending.reason
    : g.offer
      ? mine
        ? 'Your opponent offers a draw'
        : 'Waiting for an answer to the draw offer…'
      : (g.check ? 'Check! ' : '') +
        (mine ? (locals.length > 1 ? mover + ' to move' : 'Your move') : mover + ' is thinking…')
  const rows = Array.from({ length: Math.ceil(g.history.length / 2) }, (_, i) =>
    g.history.slice(i * 2, i * 2 + 2)
  )
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight)
  }, [g.history.length])
  return (
    <section className="chessgame">
      <div className="chart">
        <ChessBoard
          flat={flat}
          fen={g.fen}
          bottom={bottom}
          selected={selected}
          targets={targets}
          last={g.last}
          check={g.check}
          hint={advice?.moves[idea]}
          pick={pick}
        />
      </div>
      <aside className="panel manifest">
        {player(bottom === 'w' ? 'b' : 'w')}
        <p className="status" role="status">
          {status}
        </p>
        {mine && g.offer && (
          <div className="row">
            <button className="btn primary" onClick={() => act({ t: 'accept' })}>
              Accept draw
            </button>
            <button className="btn" onClick={() => act({ t: 'decline' })}>
              Keep playing
            </button>
          </div>
        )}
        {player(bottom)}
        {!!s.options.assist && !over && (
          <section className="coach" aria-label="Coach">
            <p role="status">
              <Lightbulb size={17} />
              {advice
                ? 'Good moves here'
                : coached
                  ? 'Looking for ideas…'
                  : 'Advice appears on your turn'}
            </p>
            {advice?.moves.map((m, i) => (
              <button key={m.san} aria-pressed={i === idea} onClick={() => show(i)}>
                <b>{m.san}</b>
                <small>
                  {m.from} to {m.to}
                </small>
                <span>{m.why}</span>
              </button>
            ))}
            {advice && (
              <ul aria-label="Strategy">
                {advice.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
          </section>
        )}
        <ol className="moves" ref={list} aria-label="Moves">
          {rows.map(([white, black], i) => (
            <li key={i}>
              <span>{white}</span>
              <span>{black}</span>
            </li>
          ))}
        </ol>
        <div className="row tools">
          <button className="btn" disabled={!mine || g.offer} onClick={() => act({ t: 'draw' })}>
            <Handshake size={18} />
            Offer draw
          </button>
          <button className="btn" disabled={!mine || g.offer} onClick={() => resign(true)}>
            <Flag size={17} />
            Resign
          </button>
        </div>
        <div className="row tools">
          <button className="btn" onClick={() => flip(!flipped)}>
            <RefreshCw size={16} />
            Flip board
          </button>
          <button className="btn" onClick={() => setFlat(!flat)}>
            {flat ? <Box size={17} /> : <Grid3x3 size={17} />}
            {flat ? '3D board' : '2D board'}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">
          {g.last
            ? 'Last move ' +
              g.history.at(-1) +
              ', ' +
              pieceNames[squares(g.fen)[g.last.to]?.toLowerCase()]
            : ''}
        </p>
      </aside>
      {chooser}
      {resigning && (
        <Modal title="Resign this game?" close={() => resign(false)}>
          <p>Your opponent wins.</p>
          <button
            className="btn primary"
            onClick={() => {
              resign(false)
              act({ t: 'resign' })
            }}
          >
            Resign
          </button>
        </Modal>
      )}
    </section>
  )
}
