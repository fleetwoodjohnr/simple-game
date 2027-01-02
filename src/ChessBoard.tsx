// The board used for chess, chess lessons and checkers: a 3D set, or a flat grid of buttons.
// Checkers pieces are m for a checker and d for a king, uppercase for White as in chess.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { ChessPawn, ChessKnight, ChessBishop, ChessRook, ChessQueen, ChessKing } from 'lucide-react'
import { createStage, clear, paint, mesh, box, canvasTexture, type Stage } from './stage'
import './chess.css'

export const pieceNames: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
  m: 'checker',
  d: 'king'
}
const icons = { p: ChessPawn, n: ChessKnight, b: ChessBishop, r: ChessRook, q: ChessQueen, k: ChessKing }
export function PieceIcon({ type, white, size }: { type: string; white: boolean; size?: number }) {
  const look = {
    'aria-hidden': true,
    className: 'pieceicon',
    fill: white ? '#fffaee' : '#2b2220',
    stroke: white ? '#3f2e22' : '#f1dfb8',
    strokeWidth: 1.3
  }
  if (type === 'm' || type === 'd')
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} {...look}>
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="7.6" strokeWidth="0.7" />
        {type === 'd' && (
          <path
            d="M7.2 15.8 6.4 9l3.3 2.6L12 7.4l2.3 4.2L17.6 9l-.8 6.8Z"
            fill="#f0b73f"
            stroke="#7a4d12"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        )}
      </svg>
    )
  const Icon = icons[type as keyof typeof icons]
  return <Icon size={size} {...look} />
}
const FILES = 'abcdefgh'

export function squares(fen: string) {
  const out: Record<string, string> = {}
  fen
    .split(' ')[0]
    .split('/')
    .forEach((row, r) => {
      let file = 0
      for (const c of row)
        if (c >= '1' && c <= '8') file += +c
        else out[FILES[file++] + (8 - r)] = c
    })
  return out
}

export type BoardProps = {
  fen: string
  bottom: 'w' | 'b'
  selected?: string
  targets?: string[]
  last?: { from: string; to: string } | null
  check?: boolean
  hint?: { from: string; to: string }
  pick: (square: string) => void
}
const checkedKing = (fen: string, pieces: Record<string, string>, check?: boolean) =>
  check
    ? Object.keys(pieces).find((sq) => pieces[sq] === (fen.split(' ')[1] === 'w' ? 'K' : 'k'))
    : undefined

function Flat({ fen, bottom, selected, targets = [], last, check, hint, pick }: BoardProps) {
  const pieces = squares(fen),
    king = checkedKing(fen, pieces, check)
  const order = Array.from({ length: 64 }, (_, i) => FILES[i % 8] + (8 - Math.floor(i / 8)))
  if (bottom === 'b') order.reverse()
  return (
    <div className="flatboard">
      {order.map((sq, n) => {
        const piece = pieces[sq]
        const white = piece && piece === piece.toUpperCase()
        const name = piece ? (white ? 'white ' : 'black ') + pieceNames[piece.toLowerCase()] : 'empty'
        return (
          <button
            key={sq}
            aria-label={
              sq +
              ' ' +
              name +
              (targets.includes(sq) ? ', can move here' : '') +
              (hint?.from === sq || hint?.to === sq ? ', suggested' : '')
            }
            aria-pressed={selected === sq}
            className={[
              (FILES.indexOf(sq[0]) + +sq[1]) % 2 ? 'dark' : 'light',
              selected === sq && 'selected',
              targets.includes(sq) && (piece ? 'capture' : 'target'),
              (last?.from === sq || last?.to === sq) && 'last',
              (hint?.from === sq || hint?.to === sq) && 'hint',
              king === sq && 'check'
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => pick(sq)}
          >
            {piece && <PieceIcon type={piece.toLowerCase()} white={!!white} />}
            {n % 8 === 0 && <i className="rank">{sq[1]}</i>}
            {n >= 56 && <i className="file">{sq[0]}</i>}
          </button>
        )
      })}
    </div>
  )
}

// A checker's outline, with a raised rim.
const disc = (y: number) =>
  [
    [0, 0],
    [0.38, 0],
    [0.41, 0.03],
    [0.41, 0.15],
    [0.38, 0.18],
    [0.3, 0.18],
    [0.27, 0.15],
    [0, 0.15]
  ].map(([r, h]) => [r, y + h])
// Turned profiles, as [radius, height].
const profiles: Record<string, number[][]> = {
  p: [
    [0, 0],
    [0.3, 0],
    [0.3, 0.08],
    [0.22, 0.14],
    [0.12, 0.34],
    [0.1, 0.46],
    [0.19, 0.5],
    [0.1, 0.54],
    [0.15, 0.62],
    [0.15, 0.7],
    [0.1, 0.77],
    [0, 0.79]
  ],
  r: [
    [0, 0],
    [0.34, 0],
    [0.34, 0.1],
    [0.25, 0.16],
    [0.2, 0.55],
    [0.27, 0.6],
    [0.27, 0.78],
    [0.17, 0.78],
    [0.17, 0.72],
    [0, 0.72]
  ],
  n: [
    [0, 0],
    [0.33, 0],
    [0.33, 0.09],
    [0.24, 0.15],
    [0.21, 0.24],
    [0, 0.24]
  ],
  b: [
    [0, 0],
    [0.33, 0],
    [0.33, 0.09],
    [0.23, 0.15],
    [0.12, 0.45],
    [0.1, 0.62],
    [0.2, 0.67],
    [0.11, 0.72],
    [0.17, 0.86],
    [0.13, 1],
    [0.04, 1.08],
    [0, 1.09]
  ],
  q: [
    [0, 0],
    [0.37, 0],
    [0.37, 0.1],
    [0.26, 0.17],
    [0.13, 0.6],
    [0.11, 0.85],
    [0.22, 0.9],
    [0.13, 0.95],
    [0.2, 1.15],
    [0.24, 1.23],
    [0.1, 1.2],
    [0, 1.27]
  ],
  k: [
    [0, 0],
    [0.38, 0],
    [0.38, 0.1],
    [0.27, 0.17],
    [0.15, 0.62],
    [0.13, 0.9],
    [0.24, 0.95],
    [0.14, 1],
    [0.21, 1.25],
    [0.08, 1.31],
    [0, 1.31]
  ],
  m: disc(0),
  d: [...disc(0), ...disc(0.2)]
}
function piece(code: string) {
  const type = code.toLowerCase(),
    white = code !== type
  const material = paint(white ? '#f6ead0' : '#3a2d2c', 0.36, 0.12)
  const group = new THREE.Group()
  const add = (geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const part = mesh(geometry, material)
    part.position.set(x, y, z)
    group.add(part)
    return part
  }
  add(
    new THREE.LatheGeometry(
      profiles[type].map(([r, h]) => new THREE.Vector2(r, h)),
      28
    )
  )
  if (type === 'r')
    // Six merlons: four would read as the king's cross from above.
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      const merlon = add(
        new THREE.BoxGeometry(0.09, 0.13, 0.15),
        Math.cos(a) * 0.22,
        0.83,
        Math.sin(a) * 0.22
      )
      merlon.rotation.y = -a
    }
  if (type === 'b') add(new THREE.SphereGeometry(0.055, 12, 10), 0, 1.13)
  if (type === 'q') {
    add(new THREE.SphereGeometry(0.075, 14, 12), 0, 1.31)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      add(new THREE.SphereGeometry(0.045, 10, 8), Math.cos(a) * 0.22, 1.25, Math.sin(a) * 0.22)
    }
  }
  if (type === 'k') {
    add(new THREE.BoxGeometry(0.075, 0.28, 0.075), 0, 1.44)
    add(new THREE.BoxGeometry(0.22, 0.075, 0.075), 0, 1.46)
  }
  if (type === 'd') {
    const gold = paint('#ffc53d', 0.45, 0)
    const band = mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.16, 24), gold)
    band.position.y = 0.43
    group.add(band)
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5
      const point = mesh(new THREE.ConeGeometry(0.085, 0.2, 10), gold)
      point.position.set(Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22)
      group.add(point)
    }
  }
  if (type === 'n') {
    const head = new THREE.Shape(
      [
        [-0.19, 0],
        [0.2, 0],
        [0.17, 0.18],
        [0.05, 0.32],
        [0.13, 0.37],
        [0.29, 0.34],
        [0.34, 0.44],
        [0.21, 0.6],
        [0.08, 0.71],
        [0.03, 0.85],
        [-0.06, 0.73],
        [-0.17, 0.65],
        [-0.23, 0.44],
        [-0.21, 0.2]
      ].map(([x, y]) => new THREE.Vector2(x, y))
    )
    const geometry = new THREE.ExtrudeGeometry(head, {
      depth: 0.13,
      bevelSize: 0.035,
      bevelThickness: 0.045,
      bevelSegments: 3
    })
    geometry.translate(0, 0, -0.065)
    add(geometry, 0, 0.23)
    // Horses look up the board, turned a little so the profile reads from either seat.
    group.rotation.y = (white ? 1 : -1) * 0.45
  }
  return group
}
const at = (sq: string, y = 0) => new THREE.Vector3(FILES.indexOf(sq[0]) - 3.5, y, 4.5 - +sq[1])

type Scene = {
  stage: Stage
  pieces: THREE.Group
  marks: THREE.Group
  labels: THREE.Mesh[]
  fen?: string
}
function Solid(props: BoardProps & { fail: () => void }) {
  const { fen, bottom, selected, targets, last, check, hint } = props
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene>(null)
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const stage = createStage(host.current!, 4.75, { tilt: [2.3, 2.05], aim: 0.05 })
    if (!stage) return latest.current.fail()
    const rim = box(9.2, 0.45, 9.2, '#5a3825')
    rim.position.y = -0.3
    stage.scene.add(rim)
    for (let f = 0; f < 8; f++)
      for (let r = 0; r < 8; r++) {
        const tile = box(1, 0.1, 1, (f + r) % 2 ? '#ecd9ae' : '#97623c')
        tile.position.copy(at(FILES[f] + (r + 1), -0.05))
        tile.castShadow = false
        stage.scene.add(tile)
      }
    // The border text, one sheet to read from each side.
    const labels = [0, Math.PI].map((turn) => {
      const sheet = mesh(
        new THREE.PlaneGeometry(9.2, 9.2),
        new THREE.MeshBasicMaterial({
          transparent: true,
          map: canvasTexture(1024, 1024, (c) => {
            const unit = 1024 / 9.2
            c.fillStyle = '#f2dcae'
            c.font = '700 34px DM, sans-serif'
            c.textAlign = 'center'
            c.textBaseline = 'middle'
            const print = (text: string, x: number, y: number) => {
              c.save()
              c.translate(x, y)
              c.rotate(turn)
              c.fillText(text, 0, 0)
              c.restore()
            }
            for (let i = 0; i < 8; i++) {
              const mid = (1.1 + i) * unit
              for (const edge of [0.3 * unit, 8.9 * unit]) {
                print(FILES[i], mid, edge)
                print(String(8 - i), edge, mid)
              }
            }
          })
        })
      )
      sheet.castShadow = false
      sheet.rotation.x = -Math.PI / 2
      sheet.position.y = -0.06
      return sheet
    })
    // The tiles cover the middle of the label sheet, leaving only the border text.
    const pieces = new THREE.Group(),
      marks = new THREE.Group()
    stage.scene.add(...labels, pieces, marks)
    stage.onPick((p) => {
      const file = Math.floor(p.x + 4),
        rank = Math.floor(5 - p.z)
      if (file >= 0 && file < 8 && rank >= 1 && rank <= 8) latest.current.pick(FILES[file] + rank)
    })
    scene.current = { stage, pieces, marks, labels }
    return () => {
      scene.current = null
      stage.dispose()
    }
  }, [])

  useEffect(() => {
    const view = scene.current
    if (!view) return
    view.labels.forEach((sheet, i) => (sheet.visible = (i === 1) === (bottom === 'b')))
    view.stage.view('tilted', bottom === 'b')
  }, [bottom])

  useEffect(() => {
    const view = scene.current
    if (!view || view.fen === fen) return
    const { stage, pieces } = view
    stage.settle()
    clear(pieces)
    const moving = view.fen !== undefined ? last : null,
      before = squares(view.fen ?? '')
    for (const [sq, code] of Object.entries(squares(fen))) {
      const figure = piece(code)
      figure.position.copy(at(sq))
      pieces.add(figure)
      // Ending a run of jumps early changes the turn but moves nothing.
      if (moving?.to === sq && before[sq] !== code) {
        const from = at(moving.from),
          to = at(sq)
        figure.position.copy(from)
        stage.tween(320, (t) => {
          figure.position.lerpVectors(from, to, t * t * (3 - 2 * t))
          figure.position.y = Math.sin(Math.PI * t) * 0.55
        })
      }
    }
    view.fen = fen
    stage.draw()
  }, [fen, last])

  useEffect(() => {
    const view = scene.current
    if (!view) return
    const { stage, marks } = view
    clear(marks)
    const lay = (sq: string, geometry: THREE.BufferGeometry, color: string, opacity: number) => {
      const mark = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
      )
      mark.rotation.x = -Math.PI / 2
      mark.position.copy(at(sq, 0.012))
      marks.add(mark)
    }
    const pieces = squares(fen)
    for (const sq of last ? [last.from, last.to] : [])
      lay(sq, new THREE.PlaneGeometry(1, 1), '#f7d046', 0.45)
    const king = checkedKing(fen, pieces, check)
    if (king) lay(king, new THREE.CircleGeometry(0.5, 32), '#e0342b', 0.8)
    if (selected) lay(selected, new THREE.PlaneGeometry(1, 1), '#39b98a', 0.75)
    for (const sq of targets ?? [])
      lay(
        sq,
        pieces[sq] ? new THREE.RingGeometry(0.38, 0.49, 32) : new THREE.CircleGeometry(0.17, 24),
        '#146b4e',
        0.85
      )
    // A square frame, so it reads over the other marks.
    for (const sq of hint ? [hint.from, hint.to] : [])
      lay(sq, new THREE.RingGeometry(0.59, 0.7, 4, 1, Math.PI / 4), '#1f6fe0', 0.95)
    stage.draw()
  }, [fen, selected, targets?.join(), last, check, hint?.from, hint?.to])

  return (
    <div
      ref={host}
      className="stage"
      role="img"
      aria-label="Board in 3D. Switch to 2D for keyboard play."
    />
  )
}

export const touch = window.matchMedia('(pointer: coarse)').matches
export function useFlat(key = 'flatchess', start = false) {
  const [flat, set] = useState(() => (localStorage.getItem(key) ?? (start ? 'yes' : 'no')) === 'yes')
  return [
    flat,
    (value: boolean) => {
      set(value)
      localStorage.setItem(key, value ? 'yes' : 'no')
    }
  ] as const
}
export function ChessBoard({ flat, ...props }: BoardProps & { flat: boolean }) {
  const [broken, fail] = useState(false)
  return flat || broken ? <Flat {...props} /> : <Solid {...props} fail={() => fail(true)} />
}
