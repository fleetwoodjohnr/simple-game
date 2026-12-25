import { useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowLeft, ArrowRight, Check, Play, RotateCcw, Grid3x3, Box, Lightbulb } from 'lucide-react'
import { ChessBoard, useFlat } from './ChessBoard'
import { useMoves } from './Chess'
import { chapters, lessons } from './lessons.js'
import './harbor.css'

type Lesson = {
  id: string
  title: string
  text: string[]
  fen: string
  line?: string[][]
  goal?: string | string[]
  hint?: string
  praise?: string
}
type Played = { from: string; to: string; promotion?: string }
const load = (fen: string) => new Chess(fen, { skipValidation: true })

function solves(lesson: Lesson, chess: Chess, m: Played) {
  if (lesson.goal === 'mate') return chess.isCheckmate()
  if (lesson.goal === 'check') return chess.inCheck()
  return lesson.goal!.includes(m.from + m.to + (m.promotion ?? ''))
}

function Page({
  lesson,
  done,
  finish,
  next
}: {
  lesson: Lesson
  done: boolean
  finish: () => void
  next?: () => void
}) {
  const [flat, setFlat] = useFlat()
  const [fen, set] = useState(lesson.fen)
  const [last, setLast] = useState<{ from: string; to: string } | null>(null)
  const [step, setStep] = useState(0)
  const [result, setResult] = useState<'solved' | 'wrong' | 'hint'>()
  const chess = load(fen)
  const reset = () => {
    set(lesson.fen)
    setLast(null)
    setStep(0)
    setResult(undefined)
  }
  // Replays the lesson's line up to move n.
  function go(n: number) {
    const game = load(lesson.fen)
    let move = null
    for (const [san] of lesson.line!.slice(0, n)) move = game.move(san)
    set(game.fen())
    setLast(move && { from: move.from, to: move.to })
    setStep(n)
    if (n === lesson.line!.length) finish()
  }
  const playable = !lesson.line && result !== 'solved' && result !== 'wrong'
  const { selected, targets, pick, chooser } = useMoves(fen, playable, (move) => {
    const game = load(fen)
    game.move(move)
    set(game.fen())
    setLast({ from: move.from, to: move.to })
    if (!lesson.goal) return finish()
    if (solves(lesson, game, move)) {
      setResult('solved')
      finish()
    } else setResult('wrong')
  })
  const note = step > 0 && lesson.line![step - 1]
  return (
    <>
      <div className="chart">
        <ChessBoard
          flat={flat}
          fen={fen}
          bottom="w"
          selected={selected}
          targets={targets}
          last={last}
          check={chess.inCheck()}
          pick={pick}
        />
      </div>
      <aside className="panel manifest lesson">
        <h2>{lesson.title}</h2>
        {lesson.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {lesson.line && (
          <>
            <ol className="line">
              {lesson.line.map(([san], i) => (
                <li key={i}>
                  <button className={i === step - 1 ? 'now' : ''} onClick={() => go(i + 1)}>
                    {(i % 2 === 0 ? i / 2 + 1 + '. ' : '') + san}
                  </button>
                </li>
              ))}
            </ol>
            <p className="feedback" role="status">
              {note ? note[1] : 'Press Next move to begin.'}
            </p>
            <div className="row">
              <button className="btn" disabled={!step} onClick={() => go(step - 1)}>
                <ArrowLeft size={17} />
                Back
              </button>
              <button
                className="btn primary"
                disabled={step === lesson.line.length}
                onClick={() => go(step + 1)}
              >
                Next move
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        )}
        {lesson.goal && (
          <p className={'feedback ' + (result ?? '')} role="status">
            {result === 'solved'
              ? lesson.praise
              : result === 'wrong'
                ? 'Not quite. Try again.'
                : result === 'hint'
                  ? lesson.hint
                  : ''}
          </p>
        )}
        <div className="row tools">
          {!lesson.line && (
            <button className="btn" onClick={reset}>
              <RotateCcw size={16} />
              {result === 'wrong' ? 'Try again' : 'Reset'}
            </button>
          )}
          {lesson.goal && result !== 'solved' && (
            <button
              className="btn"
              onClick={() => {
                reset()
                setResult('hint')
              }}
            >
              <Lightbulb size={16} />
              Hint
            </button>
          )}
          <button className="btn" onClick={() => setFlat(!flat)}>
            {flat ? <Box size={16} /> : <Grid3x3 size={16} />}
            {flat ? '3D board' : '2D board'}
          </button>
        </div>
        {next && (
          <button
            className={'btn' + (done ? ' primary' : '')}
            onClick={() => {
              if (!lesson.goal && !lesson.line) finish()
              next()
            }}
          >
            Next lesson
            <ArrowRight size={17} />
          </button>
        )}
      </aside>
      {chooser}
    </>
  )
}

export function Learn({ back, play }: { back: () => void; play: () => void }) {
  const [done, set] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('learned') ?? '[]')
    } catch {
      return []
    }
  })
  const [current, open] = useState(() =>
    Math.max(
      0,
      lessons.findIndex((l) => !done.includes(l.id))
    )
  )
  const lesson = lessons[current] as Lesson
  const finish = () =>
    set((old) => {
      if (old.includes(lesson.id)) return old
      const all = [...old, lesson.id]
      localStorage.setItem('learned', JSON.stringify(all))
      return all
    })
  return (
    <main className="match">
      <div className="learnbar row spread">
        <button className="back row" onClick={back}>
          <ArrowLeft size={18} />
          Library
        </button>
        <h1>Learn chess</h1>
        <button className="row exit" onClick={play}>
          <Play size={15} />
          Play a game
        </button>
      </div>
      <div className="learn">
        <nav className="panel index" aria-label="Lessons">
          <small>
            {done.length} of {lessons.length} lessons done
          </small>
          {chapters.map((c) => (
            <section key={c.title}>
              <h3>{c.title}</h3>
              {c.lessons.map((l) => (
                <button
                  key={l.id}
                  aria-current={l.id === lesson.id}
                  onClick={() => open(lessons.findIndex((x) => x.id === l.id))}
                >
                  {l.title}
                  {done.includes(l.id) && <Check size={15} aria-label="done" />}
                </button>
              ))}
            </section>
          ))}
        </nav>
        <Page
          key={lesson.id}
          lesson={lesson}
          done={done.includes(lesson.id)}
          finish={finish}
          next={current < lessons.length - 1 ? () => open(current + 1) : undefined}
        />
      </div>
    </main>
  )
}
