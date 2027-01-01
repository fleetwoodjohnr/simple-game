// One side's waters: a 3D sea, or a flat grid of buttons that also serves as the small map.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { ships as fleet, squareName, covers } from '../server/seabattle.js'
import { createStage, clear, paint, mesh, box, canvasTexture, type Stage } from './stage'
import type { Afloat, Waters } from './types'
import './seabattle.css'

export type SeaBoardProps = {
  label: string
  // Whose waters these are, so the board knows a new shot from a change of view.
  sea: number
  enemy: boolean
  shots: Waters['seas'][number]['shots']
  ships: Afloat[]
  last?: number
  aimed?: number
  held?: number
  pick?: (at: number) => void
}
const squares = Array.from({ length: 100 }, (_, at) => at)

// Drawn with the bow to the right, 100 units to a square.
const details = [
  <>
    <path d="M30 50H440" stroke="#fff6dc" strokeWidth="5" strokeDasharray="26 18" />
    <path d="M250 66h80v18h-80Z" />
  </>,
  <>
    <path d="M150 36h90v28h-90ZM262 42h26v16h-26Z" />
    <path d="M90 50h-44M118 50h-10M318 50h44" stroke="#2e3f4b" strokeWidth="9" />
    <circle cx="102" cy="50" r="15" />
    <circle cx="310" cy="50" r="15" />
  </>,
  <>
    <path d="M110 37h66v26h-66Z" />
    <circle cx="74" cy="50" r="13" />
    <path d="M214 50h34" stroke="#2e3f4b" strokeWidth="8" />
    <circle cx="210" cy="50" r="13" />
  </>,
  <path d="M128 38h46q14 12 0 24h-46Z" />,
  <>
    <path d="M62 38h44v24h-44Z" />
    <path d="M132 50h30" stroke="#2e3f4b" strokeWidth="7" />
    <circle cx="130" cy="50" r="11" />
  </>
]
function ShipIcon({ k, at, down, sunk, held }: Afloat & { held: boolean }) {
  const long = fleet[k].size * 100,
    row = Math.floor(at / 10) + 1,
    column = (at % 10) + 1,
    span = ' / span ' + fleet[k].size
  return (
    <svg
      aria-hidden
      className={'ship' + (sunk ? ' sunk' : '') + (held ? ' held' : '')}
      viewBox={down ? `0 0 100 ${long}` : `0 0 ${long} 100`}
      style={{ gridRow: row + (down ? span : ''), gridColumn: column + (down ? '' : span) }}
    >
      <g transform={down ? 'rotate(90) translate(0 -100)' : undefined}>
        <path
          className="hull"
          d={
            k === 3
              ? `M40 30H${long - 50}Q${long - 8} 34 ${long - 8} 50T${long - 50} 70H40Q10 66 10 50T40 30Z`
              : `M14 24H${long - 76}Q${long - 24} 30 ${long - 6} 50Q${long - 24} 70 ${long - 76} 76H14Q6 50 14 24Z`
          }
        />
        <g className="deck">{details[k]}</g>
      </g>
    </svg>
  )
}

export function FlatSea({ label, enemy, shots, ships, last, aimed, held, pick }: SeaBoardProps) {
  const fired = new Map(shots.map((s) => [s.at, s.hit]))
  const names = new Map(ships.flatMap((s) => covers(s.k, s).map((at) => [at, s] as const)))
  const Square = pick ? 'button' : 'span'
  return (
    <div
      className={'seagrid' + (enemy ? ' enemy' : '') + (pick ? ' open' : '')}
      role={pick ? 'group' : 'img'}
      aria-label={label}
    >
      {ships.map((s) => (
        <ShipIcon key={s.k} {...s} held={s.k === held} />
      ))}
      {squares.map((at) => {
        const hit = fired.get(at),
          ship = names.get(at)
        const place: CSSProperties = { gridRow: Math.floor(at / 10) + 1, gridColumn: (at % 10) + 1 }
        return (
          <Square
            key={at}
            style={place}
            className={[
              hit === undefined ? '' : hit ? 'hit' : 'miss',
              at === last && 'last',
              at === aimed && 'aimed'
            ]
              .filter(Boolean)
              .join(' ')}
            {...(pick && {
              onClick: () => pick(at),
              'aria-label': [
                squareName(at),
                ship && fleet[ship.k].name + (ship.sunk ? ' sunk' : ''),
                hit === undefined ? !ship && 'open water' : hit ? 'hit' : 'miss',
                at === aimed && 'aimed'
              ]
                .filter(Boolean)
                .join(' ')
            })}
          >
            {at < 10 && <i className="column">{at + 1}</i>}
            {at % 10 === 0 && <i className="line">{squareName(at)[0]}</i>}
          </Square>
        )
      })}
    </div>
  )
}

const RIM = 11.4
const spot = (at: number, y = 0) => new THREE.Vector3((at % 10) - 4.5, y, Math.floor(at / 10) - 4.5)
function paintSea(c: CanvasRenderingContext2D) {
  const unit = 2048 / RIM,
    edge = 0.7 * unit,
    wide = 10 * unit
  c.clearRect(0, 0, 2048, 2048)
  const sea = c.createRadialGradient(1024, 1024, 100, 1024, 1024, 1300)
  sea.addColorStop(0, '#4fb3bd')
  sea.addColorStop(1, '#1b6a8c')
  c.fillStyle = sea
  c.fillRect(edge, edge, wide, wide)
  c.strokeStyle = '#d7fff244'
  c.lineWidth = 6
  for (let i = 0; i < 130; i++) {
    const x = edge + 20 + ((i * 397) % (wide - 90)),
      y = edge + 20 + ((i * 241) % (wide - 40))
    c.stroke(new Path2D(`M${x} ${y}q14 12 28 0t28 0`))
  }
  c.strokeStyle = '#e9fff866'
  c.lineWidth = 5
  for (let i = 0; i <= 10; i++) {
    const at = edge + i * unit
    c.stroke(new Path2D(`M${at} ${edge}V${edge + wide}M${edge} ${at}H${edge + wide}`))
  }
  c.fillStyle = '#ffeecb'
  c.font = '700 64px DM, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i < 10; i++)
    for (const side of [0.36 * unit, 2048 - 0.36 * unit]) {
      c.fillText(String(i + 1), edge + (i + 0.5) * unit, side)
      c.fillText('ABCDEFGHIJ'[i], side, edge + (i + 0.5) * unit)
    }
}

function warship({ k, at, down, sunk }: Afloat) {
  const size = fleet[k].size,
    long = size * 0.92,
    half = long / 2
  const [steel, deck, dark] = sunk
    ? ['#3d4447', '#4b5356', '#2c3235']
    : [
        ['#6d7f8a', '#a9b4b4', '#3b4b57'],
        ['#5c707d', '#c4a77b', '#33434f']
      ][k === 0 ? 0 : 1]
  const group = new THREE.Group()
  const add = (part: THREE.Mesh, x: number, y: number, z = 0) => {
    part.position.set(x, y, z)
    group.add(part)
    return part
  }
  const slab = (beam: number, scale: number, height: number, color: string, y: number) => {
    const b = beam / 2,
      h = half * scale
    const outline = new THREE.Shape()
    outline.moveTo(-h, -b * 0.8)
    outline.lineTo(h - 0.7, -b)
    outline.quadraticCurveTo(h - 0.12, -b * 0.7, h, 0)
    outline.quadraticCurveTo(h - 0.12, b * 0.7, h - 0.7, b)
    outline.lineTo(-h, b * 0.8)
    const part = mesh(
      new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false }),
      paint(color, 0.55, 0.15)
    )
    part.rotation.x = -Math.PI / 2
    add(part, 0, y)
  }
  const turret = (x: number, y: number, aft = false) => {
    const way = aft ? -1 : 1
    add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.13, 16), paint(steel, 0.5, 0.2)), x, y + 0.06)
    for (const z of [-0.05, 0.05]) {
      const barrel = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), paint(dark))
      barrel.rotation.z = Math.PI / 2
      add(barrel, x + 0.27 * way, y + 0.08, z)
    }
  }
  const funnel = (x: number, y: number) =>
    add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.26, 14), paint(dark)), x, y + 0.13)
  if (k === 3) {
    const body = mesh(new THREE.CapsuleGeometry(0.21, long - 0.42, 8, 18), paint(steel, 0.45, 0.25))
    body.rotation.z = Math.PI / 2
    add(body, 0, 0.1)
    add(box(0.5, 0.24, 0.16, dark), 0.1, 0.38)
    add(box(0.03, 0.26, 0.03, dark), 0.16, 0.6)
  } else if (k === 0) {
    slab(0.56, 0.96, 0.2, dark, 0)
    slab(0.84, 1, 0.07, steel, 0.2)
    for (let x = -half + 0.35; x < half - 0.8; x += 0.5)
      add(box(0.28, 0.01, 0.04, '#fff6dc'), x, 0.276, -0.1)
    add(box(0.6, 0.26, 0.17, deck), 0.35, 0.4, 0.27)
    add(box(0.28, 0.16, 0.14, deck), 0.4, 0.6, 0.27)
    add(box(0.03, 0.26, 0.03, dark), 0.35, 0.78, 0.27)
  } else {
    slab(0.6, 1, 0.2, steel, 0)
    slab(0.5, 0.96, 0.03, deck, 0.2)
    const top = 0.23,
      tower = size * 0.22
    add(box(tower, 0.2, 0.32, steel), -0.05, top + 0.1)
    add(box(tower * 0.5, 0.17, 0.24, '#dfe3dc'), 0.05, top + 0.28)
    turret(half - 0.72, top)
    if (size > 2) turret(-half + 0.45, top, true)
    funnel(-0.05 - tower / 2 - 0.02, top)
    if (size > 3) {
      turret(half - 1.15, top + 0.07)
      funnel(-0.05 - tower / 2 - 0.26, top)
    }
  }
  const mid = (size - 1) / 2
  group.position.copy(spot(at))
  group.position[down ? 'z' : 'x'] += mid
  group.rotation.y = down ? -Math.PI / 2 : 0
  if (sunk) {
    // Settled by the stern and leaning over, with the sea covering the rest.
    for (const part of group.children) part.position.y -= 0.1
    group.rotateX(0.3)
  }
  return group
}
function flame() {
  const group = new THREE.Group()
  for (const [radius, height, color, y] of [
    [0.24, 0.62, '#e2431e', 0.31],
    [0.15, 0.42, '#ffb52e', 0.33]
  ] as const) {
    const cone = mesh(new THREE.ConeGeometry(radius, height, 12), new THREE.MeshBasicMaterial({ color }))
    cone.castShadow = cone.receiveShadow = false
    cone.position.set(radius < 0.2 ? 0.05 : 0, y, radius < 0.2 ? 0.16 : 0)
    group.add(cone)
  }
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({
      color: '#d5311a',
      transparent: true,
      opacity: 0.75,
      depthWrite: false
    })
  )
  glow.rotation.x = -Math.PI / 2
  glow.position.y = 0.012
  group.add(glow)
  return group
}
function splash() {
  const ring = mesh(new THREE.TorusGeometry(0.25, 0.055, 10, 28), paint('#ffffff', 0.5))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.04
  ring.castShadow = false
  return new THREE.Group().add(ring)
}

type Scene = { stage: Stage; rim: THREE.Mesh; moving: THREE.Group; sea?: number; shots: number }
function SolidSea(props: SeaBoardProps & { fail: () => void }) {
  const { label, sea, enemy, shots, ships, last, aimed, held } = props
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene>(null)
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const stage = createStage(host.current!, 5.85, { tilt: [2.35, 1.75], aim: 0.1, fit: 1.4 })
    if (!stage) return latest.current.fail()
    const rim = box(RIM, 0.45, RIM, '#7b4a2c')
    rim.position.y = -0.235
    const texture = canvasTexture(2048, 2048, paintSea)
    const top = mesh(
      new THREE.PlaneGeometry(RIM, RIM),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75, transparent: true })
    )
    top.rotation.x = -Math.PI / 2
    top.castShadow = false
    // The sea is see-through at its border, so draw it before the marks that lie on it.
    top.renderOrder = -1
    const moving = new THREE.Group()
    stage.scene.add(rim, top, moving)
    stage.onPick((p) => {
      const column = Math.floor(p.x + 5),
        row = Math.floor(p.z + 5)
      if (column >= 0 && column < 10 && row >= 0 && row < 10) latest.current.pick?.(row * 10 + column)
    })
    // Repaint once the bundled fonts arrive.
    void document.fonts.load('700 30px DM').then(() => {
      paintSea((texture.image as HTMLCanvasElement).getContext('2d')!)
      texture.needsUpdate = true
      stage.draw()
    })
    scene.current = { stage, rim, moving, shots: 0 }
    return () => {
      scene.current = null
      stage.dispose()
    }
  }, [])

  const layout = ships.map((s) => [s.k, s.at, s.down, s.sunk]).join()
  useEffect(() => {
    const view = scene.current
    if (!view) return
    const { stage, rim, moving } = view
    stage.settle()
    clear(moving)
    ;(rim.material as THREE.MeshStandardMaterial).color.set(enemy ? '#7d2c27' : '#7b4a2c')
    const lay = (at: number, color: string, opacity: number) => {
      const mark = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
      )
      mark.rotation.x = -Math.PI / 2
      mark.position.copy(spot(at, 0.008))
      moving.add(mark)
    }
    if (last !== undefined) lay(last, '#f7d046', 0.5)
    if (aimed !== undefined) lay(aimed, '#ffb423', 0.8)
    for (const ship of ships) {
      if (ship.k === held) for (const at of covers(ship.k, ship)) lay(at, '#ffd76a', 0.55)
      moving.add(warship(ship))
    }
    const fresh = view.sea === sea && shots.length === view.shots + 1
    shots.forEach(({ at, hit }, i) => {
      const mark = hit ? flame() : splash()
      mark.position.copy(spot(at))
      moving.add(mark)
      if (!fresh || i < shots.length - 1) return
      const shell = mesh(new THREE.SphereGeometry(0.13, 14, 10), paint('#22282c', 0.3, 0.4))
      moving.add(shell)
      stage.tween(430, (t) => {
        shell.visible = t < 1
        shell.position.copy(spot(at, 7 * (1 - t * t)))
        shell.position.z += 3 * (1 - t)
      })
      stage.tween(
        420,
        (t) => mark.scale.setScalar(Math.max(0.001, t < 0.6 ? t * 2.5 : 1.5 - (t - 0.6) * 1.25)),
        430
      )
    })
    view.sea = sea
    view.shots = shots.length
    stage.draw()
  }, [sea, enemy, shots.length, layout, last, aimed, held])

  return (
    <div
      ref={host}
      className="stage"
      role="img"
      aria-label={label + ' in 3D. Switch to 2D for keyboard play.'}
    />
  )
}
export function SeaBoard({ flat, ...props }: SeaBoardProps & { flat: boolean }) {
  const [broken, fail] = useState(false)
  return flat || broken ? <FlatSea {...props} /> : <SolidSea {...props} fail={() => fail(true)} />
}
