import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Minus, Plus, Square, Box } from 'lucide-react'
import { board, colors, ANCHORAGE } from '../server/board.js'
import { createStage, clear, paint, mesh, box, canvasTexture, still, type Stage } from './stage'
import type { Voyage } from './types'

const SIDE = 12.2,
  HALF = SIDE / 2,
  CORNER = 1.6,
  PX = 2048 / SIDE
const BAND = 0.36
// The town in the middle of the board stands for the bank.
const TOWN = [2.6, 0.5, -0.3] as const

// Where space i sits. `inner` points from the board's edge to its middle.
function cell(i: number) {
  const side = Math.floor(i / 10),
    k = i % 10
  const edge = HALF - CORNER / 2,
    along = k ? HALF - CORNER - (k - 0.5) : edge
  const [x, z] = [
    [along, edge],
    [-edge, along],
    [-along, -edge],
    [edge, -along]
  ][side]
  const inner = k
    ? [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0]
      ][side]
    : [0, 0]
  const upright = side % 2 === 0
  return { x, z, inner, w: !k || !upright ? CORNER : 1, d: !k || upright ? CORNER : 1 }
}
const cellAt = (x: number, z: number) =>
  board.findIndex((_, i) => {
    const c = cell(i)
    return Math.abs(x - c.x) <= c.w / 2 && Math.abs(z - c.z) <= c.d / 2
  })

function wrap(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  line: number
) {
  const rows: string[] = []
  for (const word of text.split(' ')) {
    const tried = rows.length ? rows[rows.length - 1] + ' ' + word : word
    if (rows.length && c.measureText(tried).width <= width) rows[rows.length - 1] = tried
    else rows.push(word)
  }
  rows.forEach((row, i) => c.fillText(row, x, y + i * line, width))
}
function icon(c: CanvasRenderingContext2D, kind: string, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = c.fillStyle = '#174e5c'
  c.lineWidth = 7
  c.lineCap = c.lineJoin = 'round'
  const path = (d: string, fill = false) => (fill ? c.fill(new Path2D(d)) : c.stroke(new Path2D(d)))
  if (kind === 'ferry') (path('M-38 6H38L24 28H-24ZM-18 6V-10H18V6M0 -10V-30', true), path('M0 -10V-30'))
  if (kind === 'utility') path('M0 -32C22 -4 26 6 26 14a26 26 0 0 1 -52 0C-26 6 -22 -4 0 -32Z', true)
  if (kind === 'tax') path('M-26 -18H26V24H-26ZM-26 -6H26M-10 8H10')
  if (kind === 'anchor')
    path('M0 -20V30M-18 -8H18M-30 8Q-24 32 0 30Q24 32 30 8M7 -28a7 7 0 1 0 -14 0a7 7 0 1 0 14 0')
  if (kind === 'fund') path('M-30 -4Q-30 -24 0 -24T30 -4V24H-30ZM-30 0H30M0 -6V10')
  if (kind === 'fortune') {
    c.font = '800 78px DM, sans-serif'
    c.fillStyle = '#a03a5e'
    c.fillText('?', 0, 26)
  }
  if (kind === 'jail') path('M-28 -26H28V26H-28ZM-12 -26V26M4 -26V26M18 -26V26')
  if (kind === 'transfer') path('M0 -30L28 -18V4Q22 24 0 32Q-22 24 -28 4V-18Z')
  if (kind === 'start') path('M30 0H-28M-6 -22L-30 0L-6 22')
  c.restore()
}
function paintBoard(c: CanvasRenderingContext2D) {
  c.fillStyle = '#1d5b62'
  c.fillRect(0, 0, 2048, 2048)
  const inner = CORNER * PX
  const sea = c.createRadialGradient(1024, 1024, 100, 1024, 1024, 900)
  sea.addColorStop(0, '#7fd0c6')
  sea.addColorStop(1, '#2b829a')
  c.fillStyle = sea
  c.fillRect(inner, inner, 2048 - inner * 2, 2048 - inner * 2)
  c.strokeStyle = '#d7fff255'
  c.lineWidth = 6
  for (let i = 0; i < 90; i++) {
    const x = inner + 40 + ((i * 397) % (2048 - inner * 2 - 140)),
      y = inner + 40 + ((i * 241) % (2048 - inner * 2 - 80))
    c.stroke(new Path2D(`M${x} ${y}q14 12 28 0t28 0`))
  }
  c.textAlign = 'center'
  c.fillStyle = '#fff3cf'
  c.font = '650 112px Fraunces, serif'
  c.fillText('Harbor Exchange', 1024, 700)
  for (const [x, y, label, fill] of [
    [690, 1380, 'Harbor Fortune', '#f7d9cf'],
    [1360, 1380, 'Community Fund', '#dcecd2']
  ] as const) {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x - 180, y - 70, 360, 190, 18)
    c.fill()
    c.fillStyle = '#174e5c'
    c.font = '750 36px DM, sans-serif'
    c.fillText(label, x, y + 40)
  }
  board.forEach((space, i) => {
    const at = cell(i),
      x = (at.x + HALF - at.w / 2) * PX,
      y = (at.z + HALF - at.d / 2) * PX,
      w = at.w * PX,
      h = at.d * PX,
      band = BAND * PX
    c.fillStyle = space.price ? '#fff4d6' : '#f6e2b0'
    c.fillRect(x, y, w, h)
    // The text box is whatever the colour band leaves over.
    let [left, top, width, height] = [x, y, w, h]
    if (space.group >= 0) {
      c.fillStyle = space.color
      const [ix, iz] = at.inner
      if (iz) {
        c.fillRect(x, iz < 0 ? y : y + h - band, w, band)
        top += iz < 0 ? band : 0
        height -= band
      } else {
        c.fillRect(ix < 0 ? x : x + w - band, y, band, h)
        left += ix < 0 ? band : 0
        width -= band
      }
    }
    c.strokeStyle = '#3b4a41'
    c.lineWidth = 4
    c.strokeRect(x, y, w, h)
    const mid = left + width / 2,
      tall = height > 190
    c.fillStyle = '#153a33'
    c.font = (i % 10 ? '750 ' : '800 ') + (i % 10 ? 31 : 38) + 'px DM, sans-serif'
    wrap(c, space.name, mid, top + 38, width - 14, i % 10 ? 33 : 42)
    if (space.kind !== 'site') {
      c.save()
      c.translate(mid, top + height * (tall ? 0.56 : 0.64))
      if (!tall) c.scale(0.7, 0.7)
      icon(c, space.kind, 0, 0)
      c.restore()
    }
    const price = space.price ? '$' + space.price : space.amount ? 'Pay $' + space.amount : ''
    if (price) {
      c.fillStyle = '#153a33'
      c.font = '800 33px DM, sans-serif'
      c.fillText(price, mid, top + height - 16)
    }
  })
}

function boat(color: string, token: number, number: number) {
  const group = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-0.24, -0.13)
  shape.lineTo(0.13, -0.13)
  shape.quadraticCurveTo(0.34, -0.05, 0.36, 0)
  shape.quadraticCurveTo(0.34, 0.05, 0.13, 0.13)
  shape.lineTo(-0.24, 0.13)
  const hull = mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelSize: 0.02, bevelThickness: 0.02 }),
    paint(color, 0.35, 0.25)
  )
  hull.rotation.x = -Math.PI / 2
  hull.position.y = 0.03
  group.add(hull)
  if (token % 2 === 0) {
    const mast = box(0.025, 0.46, 0.025, '#4a3426')
    mast.position.y = 0.38
    const sail = new THREE.Shape()
    sail.moveTo(0, 0)
    sail.lineTo(token === 4 ? 0.2 : 0.26, 0)
    sail.lineTo(0, 0.36)
    const cloth = mesh(
      new THREE.ExtrudeGeometry(sail, { depth: 0.015, bevelEnabled: false }),
      paint(token === 0 ? '#fff8e6' : '#ffd46a', 0.9)
    )
    cloth.position.set(0.02, 0.2, -0.008)
    group.add(mast, cloth)
    if (token !== 0) {
      const second = cloth.clone()
      second.scale.set(-0.75, 0.75, 1)
      second.position.x = -0.02
      group.add(second)
    }
  } else {
    const cabin = box(token === 3 ? 0.34 : 0.22, 0.13, 0.19, '#fff1cf')
    cabin.position.set(-0.04, 0.22, 0)
    group.add(cabin)
    for (let i = 0; i < (token === 3 ? 2 : 1); i++) {
      const funnel = mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.19, 12), paint(color))
      funnel.position.set(-0.11 + i * 0.13, 0.36, 0)
      group.add(funnel)
    }
    if (token === 5) {
      const crane = box(0.025, 0.3, 0.025, '#4a3426')
      crane.position.set(0.16, 0.3, 0)
      crane.rotation.z = -0.6
      group.add(crane)
    }
  }
  const badge = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: canvasTexture(128, 128, (c) => {
        c.fillStyle = color
        c.strokeStyle = 'white'
        c.lineWidth = 10
        c.beginPath()
        c.arc(64, 64, 56, 0, Math.PI * 2)
        c.fill()
        c.stroke()
        c.fillStyle = 'white'
        c.font = '800 72px DM, sans-serif'
        c.textAlign = 'center'
        c.fillText(String(number), 64, 90)
      }),
      depthTest: false
    })
  )
  badge.position.y = 0.86
  badge.scale.setScalar(0.34)
  group.add(badge)
  group.scale.setScalar(0.85)
  return group
}
// Where a captain's boat rests on a space; `j` of `n` share it.
function berth(i: number, j: number, n: number) {
  const at = cell(i),
    [ix, iz] = at.inner
  const [ux, uz] = i % 10 ? [ix, iz] : [0, -1]
  const across = n > 1 ? (j % 2 ? 0.23 : -0.23) : 0
  const along = n > 2 ? 0.2 - Math.floor(j / 2) * 0.4 : -0.14
  return new THREE.Vector3(at.x + ux * along - uz * across, 0.03, at.z + uz * along + ux * across)
}

function building(hotel: boolean) {
  const group = new THREE.Group()
  const color = hotel ? '#c4372b' : '#2c8b57'
  const w = hotel ? 0.52 : 0.18,
    h = hotel ? 0.2 : 0.13
  const walls = box(w, h, 0.2, color)
  walls.position.y = h / 2
  const prism = new THREE.Shape()
  prism.moveTo(-0.125, 0)
  prism.lineTo(0.125, 0)
  prism.lineTo(0, hotel ? 0.14 : 0.11)
  const roof = mesh(
    new THREE.ExtrudeGeometry(prism, { depth: w + 0.02, bevelEnabled: false }),
    paint(hotel ? '#8d241c' : '#1f6a42')
  )
  roof.rotation.y = Math.PI / 2
  roof.position.set(-(w + 0.02) / 2, h, 0)
  group.add(walls, roof)
  return group
}

const pipSpots = [
  [],
  [[0, 0]],
  [
    [-1, -1],
    [1, 1]
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1]
  ]
]
// Material order is +x −x +y −y +z −z; opposite faces add to seven.
const faces = [3, 4, 1, 6, 2, 5]
const normals = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1)
]
function die() {
  const materials = faces.map(
    (n) =>
      new THREE.MeshStandardMaterial({
        roughness: 0.35,
        map: canvasTexture(128, 128, (c) => {
          c.fillStyle = '#fff8e3'
          c.fillRect(0, 0, 128, 128)
          c.fillStyle = n === 1 ? '#c2392c' : '#153e3e'
          for (const [x, y] of pipSpots[n]) {
            c.beginPath()
            c.arc(64 + x * 33, 64 + y * 33, n === 1 ? 17 : 12, 0, Math.PI * 2)
            c.fill()
          }
        })
      })
  )
  return mesh(new RoundedBoxGeometry(0.85, 0.85, 0.85, 3, 0.12), materials)
}
const showing = (value: number, yaw: number) =>
  new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    .multiply(
      new THREE.Quaternion().setFromUnitVectors(
        normals[faces.indexOf(value)],
        new THREE.Vector3(0, 1, 0)
      )
    )

function scenery() {
  const group = new THREE.Group()
  const add = (m: THREE.Object3D, x: number, y: number, z: number) => {
    m.position.set(x, y, z)
    group.add(m)
  }
  const cylinder = (top: number, bottom: number, h: number, color: string, sides = 20) =>
    mesh(new THREE.CylinderGeometry(top, bottom, h, sides), paint(color))
  // Lighthouse island
  add(cylinder(1.05, 1.2, 0.18, '#e4bd78', 9), -2.6, 0.09, -0.3)
  for (let i = 0; i < 4; i++)
    add(
      cylinder(0.3 - i * 0.035, 0.34 - i * 0.035, 0.36, i % 2 ? '#cf4a35' : '#fff1cf'),
      -2.6,
      0.36 + i * 0.36,
      -0.3
    )
  add(cylinder(0.3, 0.3, 0.06, '#1d4654'), -2.6, 1.65, -0.3)
  add(cylinder(0.16, 0.16, 0.24, '#ffd769'), -2.6, 1.8, -0.3)
  add(mesh(new THREE.ConeGeometry(0.26, 0.28, 20), paint('#1d4654')), -2.6, 2.06, -0.3)
  // Town island
  add(cylinder(1.1, 1.25, 0.18, '#e4bd78', 9), 2.6, 0.09, -0.3)
  for (const [x, z, h, roof] of [
    [2.2, -0.55, 0.5, '#c94a2d'],
    [2.85, -0.45, 0.7, '#1d7278'],
    [2.55, 0.15, 0.4, '#e08a32']
  ] as const) {
    add(box(0.46, h, 0.42, '#f8e3b4'), x, 0.18 + h / 2, z)
    const top = mesh(new THREE.ConeGeometry(0.4, 0.3, 4), paint(roof))
    top.rotation.y = Math.PI / 4
    add(top, x, 0.33 + h, z)
  }
  for (const [x, z, s] of [
    [-3.25, 0.25, 1],
    [-1.95, 0.15, 0.7],
    [3.3, 0.35, 0.8],
    [1.9, 0.2, 0.6]
  ]) {
    add(cylinder(0.05 * s, 0.05 * s, 0.2 * s, '#654831', 8), x, 0.18 + 0.1 * s, z)
    add(mesh(new THREE.ConeGeometry(0.24 * s, 0.6 * s, 10), paint('#25765b')), x, 0.18 + 0.48 * s, z)
  }
  return group
}

// Money on its way between captains, the bank or the pot.
function coin() {
  const gold = paint('#ffc928', 0.35)
  gold.emissive.set('#7a5200')
  const disc = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 24), gold)
  disc.visible = false
  return disc
}
function tag(text: string, color: string) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: canvasTexture(320, 128, (c) => {
        c.font = '800 76px DM, sans-serif'
        c.textAlign = 'center'
        const width = Math.min(300, c.measureText(text).width + 56)
        c.fillStyle = color
        c.strokeStyle = 'white'
        c.lineWidth = 8
        c.beginPath()
        c.roundRect(160 - width / 2, 12, width, 104, 52)
        c.fill()
        c.stroke()
        c.fillStyle = 'white'
        c.fillText(text, 160, 91, 260)
      }),
      depthTest: false,
      opacity: 0
    })
  )
  sprite.scale.set(1.75, 0.7, 1)
  sprite.renderOrder = 1
  return sprite
}
// What one captain received and paid in the latest move.
const sum = (list: Voyage['flow']['list']) => list.reduce((n, m) => n + m.amount, 0)
export const received = (g: Voyage, who: number) => sum(g.flow.list.filter((m) => m.to === who))
export const paid = (g: Voyage, who: number) => sum(g.flow.list.filter((m) => m.from === who))

// How long the dice and boat take, so payments and the next question can wait for them.
export function voyageTime(now: Voyage, before: Voyage) {
  if (still()) return 0
  const sailed = now.motion.id !== before.motion.id
  return (
    (now.rollId !== before.rollId ? 700 : 0) + (sailed ? Math.abs(now.motion.steps) * 120 || 350 : 0)
  )
}

type Scene = {
  stage: Stage
  dynamic: THREE.Group
  dice: THREE.Mesh[]
  boats: THREE.Group[]
  seen?: Voyage
}
export function HarborBoard({
  g,
  selected,
  select
}: {
  g: Voyage
  selected?: number
  select: (i: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene>(null)
  const pickRef = useRef(select)
  pickRef.current = select
  const [flat, setFlat] = useState(false)
  const [ready, setReady] = useState(true)

  useEffect(() => {
    const stage = createStage(host.current!, 6.45, { tilt: [2.7, 1.55], aim: 0.07 })
    if (!stage) return setReady(false)
    const base = box(SIDE + 0.5, 0.42, SIDE + 0.5, '#7b4a2c')
    base.position.y = -0.23
    const texture = canvasTexture(2048, 2048, paintBoard)
    const top = mesh(
      new THREE.PlaneGeometry(SIDE, SIDE),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 })
    )
    top.rotation.x = -Math.PI / 2
    top.castShadow = false
    top.position.y = 0.001
    const dynamic = new THREE.Group()
    const dice = [die(), die()]
    dice.forEach((d, i) => d.position.set(i ? 0.62 : -0.62, 0.43, 1.05))
    stage.scene.add(base, top, scenery(), dynamic, ...dice)
    stage.onPick((p) => {
      const i = cellAt(p.x, p.z)
      if (i >= 0) pickRef.current(i)
    })
    // Repaint once the bundled fonts arrive.
    void document.fonts.load('700 30px DM').then(() => {
      paintBoard((texture.image as HTMLCanvasElement).getContext('2d')!)
      texture.needsUpdate = true
      stage.draw()
    })
    scene.current = { stage, dynamic, dice, boats: [] }
    return () => {
      scene.current = null
      stage.dispose()
    }
  }, [])

  useEffect(() => {
    const view = scene.current
    if (!view) return
    const { stage, dynamic, dice, boats, seen } = view
    stage.settle()
    clear(dynamic)
    const frame = (i: number, color: string, y: number) => {
      const at = cell(i)
      for (const [w, d, x, z] of [
        [at.w, 0.07, 0, -at.d / 2],
        [at.w, 0.07, 0, at.d / 2],
        [0.07, at.d, -at.w / 2, 0],
        [0.07, at.d, at.w / 2, 0]
      ]) {
        const edge = box(w, 0.05, d, color)
        edge.position.set(at.x + x, y, at.z + z)
        dynamic.add(edge)
      }
    }
    g.lots.forEach((lot, i) => {
      if (lot.owner < 0) return
      const at = cell(i),
        [ix, iz] = at.inner,
        upright = iz !== 0
      const flag = box(upright ? 0.86 : 0.16, 0.09, upright ? 0.16 : 0.86, colors[lot.owner])
      // Ownership pegs sit just outside the board, so they never hide a name.
      flag.position.set(at.x - ix * 0.9, 0.02, at.z - iz * 0.9)
      dynamic.add(flag)
      if (lot.mortgaged) {
        const cover = mesh(
          new THREE.PlaneGeometry(at.w - 0.06, at.d - 0.06),
          new THREE.MeshBasicMaterial({ color: '#22302c', transparent: true, opacity: 0.5 })
        )
        cover.castShadow = false
        cover.rotation.x = -Math.PI / 2
        cover.position.set(at.x, 0.012, at.z)
        dynamic.add(cover)
      }
      const count = lot.level === 5 ? 1 : lot.level
      for (let k = 0; k < count; k++) {
        const home = building(lot.level === 5),
          across = (k - (count - 1) / 2) * 0.23,
          reach = (upright ? at.d : at.w) / 2 - BAND / 2
        home.position.set(
          at.x + ix * reach + (upright ? across : 0),
          0,
          at.z + iz * reach + (upright ? 0 : across)
        )
        if (!upright) home.rotation.y = Math.PI / 2
        dynamic.add(home)
      }
    })
    if (!g.players[g.turn].out) frame(g.players[g.turn].pos, '#ffb423', 0.03)
    if (selected !== undefined) frame(selected, '#ffffff', 0.06)

    const moved = seen && seen.motion.id !== g.motion.id,
      rolled = seen && seen.rollId !== g.rollId
    const rests: THREE.Vector3[] = []
    g.players.forEach((p, seat) => {
      boats[seat] ??= boat(colors[seat], p.token, seat + 1)
      const ship = boats[seat]
      stage.scene.add(ship)
      ship.visible = !p.out
      const fleet = g.players.flatMap((q, j) => (!q.out && q.pos === p.pos ? [j] : []))
      const rest = (rests[seat] = berth(p.pos, Math.max(0, fleet.indexOf(seat)), fleet.length))
      if (!moved || g.motion.seat !== seat) return void ship.position.copy(rest)
      const { start, steps } = g.motion,
        hops = Math.abs(steps) || 1
      const route = [berth(start, 0, 1)]
      for (let k = 1; k < hops; k++) route.push(berth((start + Math.sign(steps) * k + 40) % 40, 0, 1))
      route.push(rest)
      ship.position.copy(route[0])
      stage.tween(
        steps ? hops * 120 : 350,
        (t) => {
          const at = t * hops,
            k = Math.min(hops - 1, Math.floor(at)),
            f = at - k
          ship.position.lerpVectors(route[k], route[k + 1], f)
          ship.position.y += Math.sin(Math.PI * f) * (steps ? 0.45 : 2.2)
        },
        rolled ? 700 : 0
      )
    })
    dice.forEach((d, i) => {
      const end = showing(g.dice[i] || (i ? 2 : 1), i ? 0.35 : -0.25)
      if (!rolled) return void d.quaternion.copy(end)
      const axis = new THREE.Vector3(i ? -1 : 1, 0.4, i ? 0.7 : -0.6).normalize()
      stage.tween(650, (t) => {
        const left = (1 - t) ** 2
        d.quaternion.setFromAxisAngle(axis, left * Math.PI * 5).multiply(end)
        d.position.y = 0.43 + Math.sin(Math.PI * t) * 1.5
      })
    })
    if (seen && seen.flow.id !== g.flow.id) {
      const wait = voyageTime(g, seen),
        pot = cell(ANCHORAGE)
      const spot = (who: number | string) =>
        typeof who === 'number'
          ? rests[who]
          : who === 'pot'
            ? new THREE.Vector3(pot.x, 0, pot.z)
            : new THREE.Vector3(...TOWN)
      for (const { from, to } of g.flow.list)
        for (let k = 0; k < 5; k++) {
          const disc = coin()
          dynamic.add(disc)
          stage.tween(
            700,
            (t) => {
              disc.visible = t > 0 && t < 1
              disc.position.lerpVectors(spot(from), spot(to), t)
              disc.position.y += 0.35 + Math.sin(Math.PI * t) * 1.7
              disc.rotation.set(t * 6, 0, 0.5)
            },
            wait + k * 90
          )
        }
      g.players.forEach((_, seat) => {
        const gain = received(g, seat),
          loss = paid(g, seat)
        const tags = [gain && tag('+$' + gain, '#1c7a4c'), loss && tag('−$' + loss, '#b3322a')]
        tags
          .filter((x) => typeof x === 'object')
          .forEach((label, k) => {
            // Stacked on screen, so two amounts stay readable from any angle.
            label.center.set(0.5, 0.5 - k * 1.05)
            dynamic.add(label)
            stage.tween(
              1900,
              (t) => {
                label.position.copy(rests[seat])
                label.position.y = 1.35 + t * 0.35
                label.material.opacity = Math.min(1, t * 8, (1 - t) * 4)
              },
              wait
            )
          })
      })
    }
    view.seen = g
    stage.draw()
  }, [g, selected])

  return (
    <div className={'table3d' + (ready ? '' : ' unavailable')}>
      <div
        ref={host}
        className="stage"
        role="img"
        aria-label="Harbor Exchange board in 3D. Use All spaces for a list."
      />
      {!ready && <p>This computer cannot draw the 3D board. Use the list of spaces below.</p>}
      <div className="camera row">
        <button
          title={flat ? 'Tilted view' : 'Top view'}
          aria-label={flat ? 'Tilted view' : 'Top view'}
          onClick={() => {
            scene.current?.stage.view(flat ? 'tilted' : 'top')
            setFlat(!flat)
          }}
        >
          {flat ? <Box size={17} /> : <Square size={17} />}
        </button>
        <button aria-label="Zoom out" title="Zoom out" onClick={() => scene.current?.stage.zoom(1.18)}>
          <Minus size={17} />
        </button>
        <button aria-label="Zoom in" title="Zoom in" onClick={() => scene.current?.stage.zoom(1 / 1.18)}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  )
}
