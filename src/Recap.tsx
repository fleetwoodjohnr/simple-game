// Move grades, and the recap of a finished chess game. The grading is in coach.js.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, ArrowRight, Box, Grid3x3, Lightbulb, SearchX } from 'lucide-react'
import { ChessBoard } from './ChessBoard'
import { grades, isError, summary, type judge } from './coach.js'
import type { ChessProps } from './types'

export type Judged = ReturnType<typeof judge> & { better?: { from: string; to: string } }
type Grade = keyof typeof grades
const Mark = ({ grade }: { grade: string }) => (
  <i className={'mark ' + grade} aria-hidden="true">
    {grades[grade as Grade].mark}
  </i>
)
export const Verdict = ({ m }: { m: Judged }) => (
  <>
    <p className="grade">
      <Mark grade={m.grade} />
      {m.san} · {grades[m.grade as Grade].label}
    </p>
    {m.notes.map((note) => (
      <p key={note}>{note}</p>
    ))}
  </>
)

const number = (ply: number) => Math.floor(ply / 2) + 1 + (ply % 2 ? '… ' : '. ')
const W = 320,
  H = 92
// White's winning chances after each move. The move list below it is the keyboard route.
function Graph({
  moves,
  total,
  ply,
  go
}: {
  moves: Judged[]
  total: number
  ply: number
  go: (n: number) => void
}) {
  const x = (n: number) => 6 + ((n + 1) / total) * (W - 12),
    y = (chance: number) => 4 + (1 - chance / 100) * (H - 8)
  const line = [[x(-1), y(50)], ...moves.map((m) => [x(m.ply), y(m.chance)])]
    .map((p) => p.join())
    .join(' ')
  return (
    <figure className="chances">
      <figcaption>
        <small>Who was winning</small>
        <small>White up, Black down</small>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Winning chances after each move">
        <polygon points={`${x(-1)},${y(0)} ${line} ${x(moves.at(-1)?.ply ?? -1)},${y(0)}`} />
        <line className="even" x1="6" x2={W - 6} y1={y(50)} y2={y(50)} />
        <polyline points={line} />
        <line className="now" x1={x(ply)} x2={x(ply)} y1="0" y2={H} />
        {moves
          .filter((m) => m.grade === 'mistake' || m.grade === 'blunder')
          .map((m) => (
            <circle key={m.ply} className={m.grade} cx={x(m.ply)} cy={y(m.chance)} r="4" />
          ))}
        {moves.map((m) => (
          <rect
            key={m.ply}
            x={x(m.ply - 0.5)}
            width={(W - 12) / total}
            height={H}
            onClick={() => go(m.ply)}
          >
            <title>
              {number(m.ply) + m.san + ': ' + grades[m.grade as Grade].label}
              {'\nWhite ' + Math.round(m.chance) + '%, Black ' + Math.round(100 - m.chance) + '%'}
            </title>
          </rect>
        ))}
      </svg>
    </figure>
  )
}

export function Recap({
  s,
  bottom,
  flat,
  setFlat,
  close
}: {
  s: ChessProps['s']
  bottom: 'w' | 'b'
  flat: boolean
  setFlat: (flat: boolean) => void
  close: () => void
}) {
  const { history, white } = s.pub,
    total = history.length
  const line = useMemo(() => {
    const chess = new Chess()
    for (const san of history) chess.move(san)
    return chess.history({ verbose: true })
  }, [])
  const [judged, set] = useState<Judged[]>([])
  const [ply, jump] = useState(total - 1)
  const [better, showBetter] = useState(false)
  // Each worker grades every nth move, so a long game takes seconds rather than half a minute.
  useEffect(() => {
    const n = Math.min(4, total, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))
    const workers = Array.from({ length: n }, (_, grade) => {
      const worker = new Worker(new URL('./coach.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => set((old) => [...old, data].sort((a, b) => a.ply - b.ply))
      worker.postMessage({ history, grade, step: n })
      return worker
    })
    return () => workers.forEach((worker) => worker.terminate())
  }, [])
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const now = list.current?.querySelector<HTMLElement>('[aria-current=true]')
    if (now)
      list.current!.scrollTop = now.offsetTop - list.current!.offsetTop - list.current!.clientHeight / 2
  }, [ply])
  function go(n: number) {
    jump(n)
    showBetter(false)
  }
  const colors = ['w', 'b'] as const
  const player = (color: string) => s.seats[color === 'w' ? white : 1 - white]
  const mine = colors.filter((c) => player(c).mine)
  const current = judged.find((m) => m.ply === ply)
  const errors = judged.filter((m) => isError(m.grade) && player(m.color).mine)
  const next = errors.find((m) => m.ply > ply) ?? errors[0]
  const done = judged.length === total
  const totals = done && { w: summary(judged, 'w'), b: summary(judged, 'b') }
  // A better move is shown on the position it was available in.
  const shown = better ? ply - 1 : ply
  const view = line[shown]
  return (
    <section className="chessgame">
      <div className="chart">
        <ChessBoard
          flat={flat}
          fen={view ? view.after : line[0].before}
          bottom={bottom}
          last={view ?? null}
          check={!!view && /[+#]$/.test(view.san)}
          hint={better ? current?.better : undefined}
          pick={() => {}}
        />
      </div>
      <aside className="panel manifest recap">
        <div className="row spread">
          <h2>Game recap</h2>
          <button className="row" onClick={close}>
            <ArrowLeft size={16} />
            Back
          </button>
        </div>
        {totals ? (
          <div className="accuracy row">
            {colors.map((c) => (
              <div key={c}>
                <small>
                  <span className={'disc ' + c} />
                  {player(c).name}
                </small>
                <strong>{totals[c].accuracy === null ? '–' : totals[c].accuracy + '%'}</strong>
                <small>accuracy</small>
              </div>
            ))}
          </div>
        ) : (
          <label className="analysing">
            Checking move {judged.length + 1} of {total}…
            <progress value={judged.length} max={total} />
          </label>
        )}
        <Graph moves={judged} total={total} ply={ply} go={go} />
        <div className="verdict" role="status">
          {current ? (
            <Verdict m={current} />
          ) : (
            <p>{ply < 0 ? 'The starting position.' : 'Checking ' + history[ply] + '…'}</p>
          )}
        </div>
        <div className="row tools">
          <button className="btn" disabled={ply < 0} onClick={() => go(ply - 1)}>
            <ArrowLeft size={17} />
            Back one
          </button>
          <button className="btn" disabled={ply === total - 1} onClick={() => go(ply + 1)}>
            Next
            <ArrowRight size={17} />
          </button>
        </div>
        <div className="row tools">
          <button className="btn primary" disabled={!next} onClick={() => go(next.ply)}>
            <SearchX size={17} />
            Next mistake
          </button>
          <button
            className="btn"
            disabled={!current?.better}
            aria-pressed={better}
            onClick={() => showBetter(!better)}
          >
            <Lightbulb size={17} />
            {better ? 'Show played' : 'Show better'}
          </button>
        </div>
        <ol className="moves" ref={list} aria-label="Moves">
          {Array.from({ length: Math.ceil(total / 2) }, (_, row) => (
            <li key={row}>
              {[row * 2, row * 2 + 1]
                .filter((n) => n < total)
                .map((n) => {
                  const m = judged.find((x) => x.ply === n)
                  return (
                    <button key={n} aria-current={n === ply} onClick={() => go(n)}>
                      {history[n]}
                      {m && <Mark grade={m.grade} />}
                      {m && <span className="sr-only">{grades[m.grade as Grade].label}</span>}
                    </button>
                  )
                })}
            </li>
          ))}
        </ol>
        {totals &&
          mine.map((c) => (
            <section key={c} className="improve">
              <h3>Where {mine.length > 1 ? player(c).name + ' can' : 'to'} improve</h3>
              {!totals[c].tips.length && <p>No clear mistakes in this game. Well played.</p>}
              <ol>
                {totals[c].tips.map((tip) => (
                  <li key={tip.text}>
                    {tip.text} Lesson: <b>{tip.lesson}</b>.{' '}
                    <button onClick={() => go(tip.ply)}>See {number(tip.ply) + history[tip.ply]}</button>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        {totals && (
          <table className="gradecount">
            <thead>
              <tr>
                <th scope="col">Moves</th>
                {colors.map((c) => (
                  <th key={c} scope="col">
                    {player(c).name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(grades) as Grade[]).map((grade) => (
                <tr key={grade}>
                  <th scope="row">
                    <Mark grade={grade} />
                    {grades[grade].label}
                  </th>
                  {colors.map((c) => (
                    <td key={c}>{totals[c].counts[grade]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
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
