// A small Three.js table shared by both boards: lights, an orbit camera, clicking and tweens.
// It only draws when something changes, so an idle game costs nothing.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export type Stage = ReturnType<typeof stageOn>
// `tilt` is the camera's [height, distance] per unit of board half-width, `aim` where it looks,
// and `fit` the window shape, width over height, below which the whole board no longer fits.
export type View = { tilt: [number, number]; aim: number; fit?: number }
export function createStage(host: HTMLElement, size: number, look: View) {
  try {
    return stageOn(host, size, look, new THREE.WebGLRenderer({ antialias: true, alpha: true }))
  } catch {
    return null // No WebGL: callers show their flat board instead.
  }
}
function stageOn(host: HTMLElement, size: number, look: View, renderer: THREE.WebGLRenderer) {
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NoToneMapping
  host.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200)
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x4a5d55, 1.75))
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.6)
  sun.position.set(-size * 0.5, size * 1.2, size * 0.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  const reach = size * 1.15
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    far: size * 4
  })
  scene.add(sun)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.minDistance = size * 1.2
  controls.maxDistance = size * 4.5
  controls.maxPolarAngle = 1.3

  type Tween = { start: number; ms: number; step: (t: number) => void }
  let tweens: Tween[] = [],
    frame = 0,
    dead = false
  const draw = () => {
    if (!frame && !dead) frame = requestAnimationFrame(loop)
  }
  function loop(now: number) {
    frame = 0
    for (const tween of [...tweens]) {
      const t = tween.ms ? Math.min(1, Math.max(0, (now - tween.start) / tween.ms)) : 1
      tween.step(t)
      if (t === 1) tweens = tweens.filter((other) => other !== tween)
    }
    renderer.render(scene, camera)
    if (tweens.length) draw()
  }
  controls.addEventListener('change', draw)

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setSize(w, h)
    camera.aspect = w / h
    // Narrow windows zoom out so the whole board stays in frame.
    camera.zoom = Math.min(1, camera.aspect / (look.fit ?? 1.15))
    camera.updateProjectionMatrix()
    draw()
  })
  resize.observe(host)

  function view(name: 'tilted' | 'top', flipped = false) {
    const side = flipped ? -1 : 1
    if (name === 'top') camera.position.set(0, size * 3.25, 0.01 * side)
    else camera.position.set(0, size * look.tilt[0], size * look.tilt[1] * side)
    controls.target.set(0, 0, name === 'top' ? 0 : size * look.aim * side)
    controls.update()
    draw()
  }
  view('tilted')

  // A click that did not drag reports where it landed.
  const ray = new THREE.Raycaster()
  let down = [0, 0],
    pick: ((point: THREE.Vector3) => void) | undefined
  renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || !pick) return
    const box = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - box.left) / box.width) * 2 - 1,
        -((e.clientY - box.top) / box.height) * 2 + 1
      ),
      camera
    )
    const hit = ray.intersectObjects(scene.children, true)[0]
    if (hit) pick(hit.point)
  })

  return {
    scene,
    draw,
    view,
    onPick(fn: (point: THREE.Vector3) => void) {
      pick = fn
    },
    zoom(factor: number) {
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target)
      controls.update()
      draw()
    },
    tween(ms: number, step: (t: number) => void, delay = 0) {
      const instant = still()
      if (!instant && delay) step(0)
      tweens.push({ start: performance.now() + (instant ? 0 : delay), ms: instant ? 0 : ms, step })
      draw()
    },
    settle() {
      for (const tween of tweens) tween.step(1)
      tweens = []
    },
    dispose() {
      dead = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      controls.dispose()
      clear(scene)
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }
}
// Frees GPU memory for everything under a group, then empties it.
export function clear(group: THREE.Object3D) {
  group.traverse((node) => {
    const mesh = node as THREE.Mesh
    mesh.geometry?.dispose()
    for (const material of [mesh.material].flat()) {
      if (!material) continue
      ;(material as THREE.MeshStandardMaterial).map?.dispose()
      material.dispose()
    }
  })
  group.clear()
}
export const paint = (color: THREE.ColorRepresentation, rough = 0.6, metal = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) {
  const m = new THREE.Mesh(geometry, material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}
export const box = (w: number, h: number, d: number, color: THREE.ColorRepresentation) =>
  mesh(new THREE.BoxGeometry(w, h, d), paint(color))
export function canvasTexture(
  width: number,
  height: number,
  draw: (c: CanvasRenderingContext2D) => void
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
