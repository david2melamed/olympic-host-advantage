import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createMaterials, discGeometry, medalGeometry, type Materials } from '../design/materials.ts'
import { COLOR } from '../design/tokens.ts'
import { FRONT, PLINTH, type Layout } from '../stage/layout.ts'
import { WALL_Z, type PlinthSpec, type StageSpec } from '../stage/spec.ts'
import { runtime } from '../testing/testApi.ts'
import { MedalPool, POOL_LIMITS, POOL_METALS, WallStacks, type Visit } from './medalPool.ts'

interface Props {
  spec: StageSpec
  layout: Layout
  reduced: boolean
  onLand: () => void
  onReady: () => void
  onSettled: (settled: boolean) => void
  onLost: () => void
  onRestored: () => void
}

/** Shared by everything that animates: whoever is still moving raises `busy` for this frame. */
interface Clockwork { busy: boolean; dirty: boolean }

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
const step = (delta: number) => Math.min(delta, 0.3)

function Medals({ pool, wall, isWall, mats }: { pool: MedalPool; wall: WallStacks; isWall: boolean; mats: Materials }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const [disc, column] = useMemo(() => [medalGeometry(), discGeometry(0.05, 0.025, 28, false)], [])
  useEffect(() => () => { disc.dispose(); column.dispose() }, [disc, column])
  const write = useMemo(() => {
    const dummy = new THREE.Object3D()
    const used = new Uint16Array(POOL_METALS.length)
    const visit: Visit = (metal, x, y, z, tx, spin, tz, r, h) => {
      const k = POOL_METALS.indexOf(metal)
      const mesh = refs.current[k]
      const n = used[k] ?? 0
      if (!mesh || n >= POOL_LIMITS[metal]) return
      dummy.position.set(x, y, z)
      dummy.rotation.set(tx, spin, tz)
      dummy.scale.set(r, h, r)
      dummy.updateMatrix()
      mesh.setMatrixAt(n, dummy.matrix)
      used[k] = n + 1
    }
    return () => {
      used.fill(0)
      if (isWall) wall.forEach(visit, WALL_Z)
      else pool.forEach(visit)
      for (let k = 0; k < POOL_METALS.length; k++) {
        const mesh = refs.current[k]
        if (!mesh) continue
        mesh.count = used[k] ?? 0
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }, [isWall, pool, wall])
  useFrame(write, -2)
  return POOL_METALS.map((metal, k) => (
    <instancedMesh key={metal} ref={(m) => { refs.current[k] = m }} args={[undefined, undefined, POOL_LIMITS[metal]]}
      geometry={isWall ? column : disc} material={(isWall ? mats.columns : mats.medals)[metal]} castShadow receiveShadow frustumCulled={false} />
  ))
}

function Plinth({ spec, mats }: { spec: PlinthSpec; mats: Materials }) {
  const { width, height } = spec
  const geometry = useMemo(() => new RoundedBoxGeometry(width, height, PLINTH.depth, 3, 0.03), [width, height])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <group position-x={spec.x}>
      <mesh geometry={geometry} material={mats.plinth} position-y={height / 2} castShadow receiveShadow />
      <mesh material={mats.ground} position-y={0.004} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[(width * 512) / 408, (PLINTH.depth * 256) / 152]} />
      </mesh>
      {spec.ring && (
        <mesh material={mats.ring} position={[0, height - 0.045, 0]}>
          <boxGeometry args={[width + 0.006, 0.014, PLINTH.depth + 0.006]} />
        </mesh>
      )}
    </group>
  )
}

/** An engraved seat where a stack would stand: zero must look deliberate. */
function Seats({ spec, mats }: { spec: StageSpec; mats: Materials }) {
  return spec.stacks.filter((s) => s.count === 0).map((s) => (
    <mesh key={s.id} material={mats.seat} position={[s.x, s.base + 0.004, 0]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[s.radius * 0.93, s.radius, 48]} />
    </mesh>
  ))
}

/** Frosted pane at the best shuffle. It slides in from the left, and the real stack breaks through it. */
function Ceiling({ ceiling, mats, work, reduced }: { ceiling: NonNullable<StageSpec['ceiling']>; mats: Materials; work: Clockwork; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const time = useRef(0)
  const holeX = ceiling.hole?.x
  const holeR = ceiling.hole?.radius
  const [pane, edge] = useMemo(() => {
    const w = 7.5, d = 1.9
    const shape = new THREE.Shape()
    shape.moveTo(-w / 2, -d / 2).lineTo(w / 2, -d / 2).lineTo(w / 2, d / 2).lineTo(-w / 2, d / 2).closePath()
    if (holeX !== undefined && holeR !== undefined) {
      const hole = new THREE.Path()
      hole.absarc(holeX, 0, holeR, 0, Math.PI * 2, true)
      shape.holes.push(hole)
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 48 }).rotateX(-Math.PI / 2)
    return [g, new THREE.EdgesGeometry(g, 60)]
  }, [holeX, holeR])
  useEffect(() => () => { pane.dispose(); edge.dispose() }, [pane, edge])
  useFrame((_, delta) => {
    if (!ref.current) return
    const t = time.current
    // A glass pane cannot pass through the stack, so it is lowered over it.
    const e = reduced ? 1 : ease((t - 0.7) / 0.6)
    ref.current.position.y = ceiling.y + (1 - e) * 2.6
    ref.current.visible = e > 0
    if (e < 1) { work.busy = true; time.current = t + (t === 0 ? 1 / 60 : step(delta)) }
  }, -2)
  return (
    <group ref={ref} position-y={ceiling.y}>
      <mesh geometry={pane} material={mats.glass} />
      <lineSegments geometry={edge} material={mats.glassEdge} />
    </group>
  )
}

/** All 10,000 shuffles as one pile: a slab per result, as wide as the number of shuffles that got it. */
function Pile({ pile, mats, work, reduced }: { pile: NonNullable<StageSpec['pile']>; mats: Materials; work: Clockwork; reduced: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const time = useRef(0)
  const done = useRef(false)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const pin = useMemo(() => discGeometry(0.02, 0.02, 24, false), [])
  useEffect(() => () => pin.dispose(), [pin])
  const lowest = Math.min(...pile.bars.map((b) => b.level))
  useLayoutEffect(() => { time.current = 0; done.current = false }, [pile])
  useFrame((_, delta) => {
    const mesh = ref.current
    if (!mesh || done.current) return
    const t = time.current
    let moving = false
    pile.bars.forEach((bar, i) => {
      const e = reduced ? 1 : ease((t - (i / pile.bars.length) * 0.6) / 0.35)
      if (e < 1) moving = true
      // Level n is a result of n hosts, so the slab's top sits exactly n discs up.
      dummy.position.set(pile.x, pile.base + (bar.level - 0.5) * pile.pitch, 0)
      dummy.scale.set(Math.max(0.0001, bar.width * e), pile.pitch * 0.9, 0.95 * Math.max(0.0001, e))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.count = pile.bars.length
    mesh.instanceMatrix.needsUpdate = true
    if (moving) { work.busy = true; time.current = t + (t === 0 ? 1 / 60 : step(delta)) } else done.current = true
  }, -2)
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, 64]} material={mats.pile} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
      {/* No shuffle scored zero, so the pile starts above the stone: a museum pin holds it there. */}
      <mesh material={mats.medals.gold} geometry={pin} position={[pile.x, pile.base, 0]} scale={[0.05, Math.max(0.01, (lowest - 1) * pile.pitch), 0.05]} castShadow />
      <mesh material={mats.medals.gold} geometry={pin} position={[pile.x, pile.base, 0]} scale={[0.32, 0.05, 0.32]} castShadow receiveShadow />
    </>
  )
}

function Shelves({ spec, layout, mats }: { spec: StageSpec; layout: Layout; mats: Materials }) {
  const thick = layout.mobile ? 0.024 : 0.05
  const depth = layout.mobile ? 0.2 : 0.34
  return spec.shelves.map((y) => (
    <mesh key={y} material={mats.shelf} position={[0, y - thick / 2, WALL_Z]} receiveShadow>
      <boxGeometry args={[layout.wall.w / layout.S, thick, depth]} />
    </mesh>
  ))
}

function Rig({ layout }: { layout: Layout }) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    camera.fov = layout.fov
    camera.near = Math.max(0.5, layout.dist - 12)
    camera.far = layout.dist + 30
    camera.position.set(0, layout.camH, layout.dist + FRONT)
    camera.rotation.set(0, 0, 0)
    // Lens shift: verticals stay vertical, and the DOM labels line up with the stone to the pixel.
    camera.setViewOffset(size.width, size.height, size.width / 2 - layout.cx, size.height / 2 - (layout.floorY - layout.camH * layout.S), size.width, size.height)
    camera.updateMatrixWorld()
    invalidate()
  }, [camera, size, layout, invalidate])
  return null
}

const YAW = (2.5 * Math.PI) / 180
const PITCH = (1.5 * Math.PI) / 180

function World({ spec, layout, reduced, onLand, onReady, onSettled }: Omit<Props, 'onLost' | 'onRestored'>) {
  const [mats] = useState(createMaterials)
  const [pool] = useState(() => new MedalPool())
  const [wall] = useState(() => new WallStacks())
  const [work] = useState<Clockwork>(() => ({ busy: false, dirty: true }))
  const { gl, scene, invalidate, setDpr } = useThree()
  const table = useRef<THREE.Group>(null)
  const turn = useRef({ mode: spec.mode, time: 9 })
  const pointer = useRef({ x: 0, y: 0, yaw: 0, pitch: 0, vy: 0, vp: 0 })
  const slow = useRef({ time: 0, frames: 0 })
  const ready = useRef(false)
  const isWall = spec.mode === 'wall'

  useEffect(() => () => mats.dispose(), [mats])
  useEffect(() => { pool.onLand = onLand }, [pool, onLand])

  useLayoutEffect(() => {
    pool.sync(spec.stacks, spec.mode, reduced)
    wall.sync(spec.wall, reduced)
    if (turn.current.mode !== spec.mode) turn.current = { mode: spec.mode, time: reduced ? 9 : 0 }
    runtime.medals = () => (isWall
      ? { target: wall.target, settled: wall.settled ? wall.target : 0, awake: wall.settled ? 0 : wall.target }
      : { target: pool.target, settled: pool.asleep, awake: pool.awake })
    work.dirty = true
    runtime.settled = false
    onSettled(false)
    invalidate()
  }, [spec, layout, reduced, pool, wall, work, isWall, onSettled, invalidate])

  useEffect(() => {
    if (reduced || isWall || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      pointer.current.x = pointer.current.y = 0
      invalidate()
      return
    }
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
      invalidate()
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [reduced, isWall, invalidate])

  useFrame((_, delta) => {
    // Count every pass of this frame, including shadows and the glass.
    gl.info.reset()
    work.busy = false
    if (scene.environment) mats.useEnvironment(scene.environment)
    pool.advance(delta)
    wall.advance(delta)
    if (!(isWall ? wall.settled : pool.settled)) work.busy = true

    const group = table.current
    if (!group) return
    const p = pointer.current
    const flat = reduced || isWall
    const goalYaw = flat ? 0 : p.x * YAW
    const goalPitch = flat ? 0 : p.y * PITCH
    if (flat) { p.yaw = 0; p.pitch = 0; p.vy = 0; p.vp = 0 } else {
      // Spring, stiffness 60, damping 18. Integrated in small steps so slow frames stay stable.
      let left = Math.min(delta, 0.1)
      while (left > 0) {
        const dt = Math.min(left, 1 / 120)
        p.vy += (60 * (goalYaw - p.yaw) - 18 * p.vy) * dt
        p.vp += (60 * (goalPitch - p.pitch) - 18 * p.vp) * dt
        p.yaw += p.vy * dt
        p.pitch += p.vp * dt
        left -= dt
      }
      if (Math.abs(goalYaw - p.yaw) + Math.abs(goalPitch - p.pitch) > 0.0004) work.busy = true
      else { p.yaw = goalYaw; p.pitch = goalPitch; p.vy = 0; p.vp = 0 }
    }
    // Judge vs. Stopwatch turns the whole set over like a museum plaque; other views rise into place.
    const t = turn.current
    let spin = 0, rise = 0
    if (t.time < 0.7) {
      const k = t.time / 0.7
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
      if (t.mode === 'judge') spin = Math.PI * (1 - e)
      else if (!isWall) rise = -0.12 * (1 - ease(k))
      t.time += t.time === 0 ? 1 / 60 : step(delta)
      work.busy = true
    }
    group.rotation.set(p.pitch, p.yaw + spin, 0)
    group.position.y = rise
  }, -3)

  // Runs after every animated part has had its say.
  useFrame((_, delta) => {
    runtime.times[runtime.frames % runtime.times.length] = delta * 1000
    runtime.frames++
    if (work.busy) {
      const s = slow.current
      s.time += delta
      s.frames++
      if (s.time > 1) {
        if (s.time / s.frames > 0.02 && gl.getPixelRatio() > 1) setDpr(1)
        s.time = 0
        s.frames = 0
      }
      work.dirty = true
      invalidate()
    } else {
      slow.current.time = slow.current.frames = 0
      if (work.dirty && ready.current) {
        work.dirty = false
        runtime.settled = true
        onSettled(true)
      }
    }
    if (!ready.current) {
      ready.current = true
      requestAnimationFrame(() => { onReady(); invalidate() })
    }
  }, -1)

  return (
    <>
      <Rig layout={layout} />
      <Studio />
      <group ref={table}>
        {spec.plinths.map((p) => <Plinth key={p.id} spec={p} mats={mats} />)}
        <Medals pool={pool} wall={wall} isWall={isWall} mats={mats} />
        <Seats spec={spec} mats={mats} />
        {spec.pile && <Pile pile={spec.pile} mats={mats} work={work} reduced={reduced} />}
        {spec.ceiling && <Ceiling ceiling={spec.ceiling} mats={mats} work={work} reduced={reduced} />}
      </group>
      {isWall ? <Shelves spec={spec} layout={layout} mats={mats} /> : (
        <mesh rotation-x={-Math.PI / 2} material={mats.shadow} receiveShadow>
          <planeGeometry args={[60, 40]} />
        </mesh>
      )}
    </>
  )
}

/** Bright, soft gallery light from the upper left. Memoised: re-rendering it would re-bake the reflections. */
const Studio = memo(function Studio() {
  return (
    <>
      <hemisphereLight args={['#FAF8F4', '#EAE5DA', 0.95]} />
      <directionalLight
        position={[-6, 9, 5]} intensity={2.6} color="#FFF9EE" castShadow
        shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0002} shadow-normalBias={0.02}
        shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-camera-far={30}
      />
      <directionalLight position={[2, 6, -7]} intensity={0.8} color="#FFFFFF" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#8F8A7E']} />
        <Lightformer form="rect" intensity={3.4} color="#FFF9EE" position={[-6, 5, 5]} scale={[6, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#F6F3EC" position={[7, 4, 6]} scale={[4, 6, 1]} />
        <Lightformer form="rect" intensity={0.85} color="#FFFFFF" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[10, 8, 1]} />
        <Lightformer form="rect" intensity={0.1} color="#4A463E" position={[1.2, 1, 8]} scale={[2.4, 7, 1]} />
        <Lightformer form="rect" intensity={0.1} color="#4A463E" position={[-9, 1, -1]} scale={[4, 6, 1]} />
      </Environment>
    </>
  )
})

export default function Canvas3D({ onLost, onRestored, ...world }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const canvas = holder.current?.querySelector('canvas')
    if (!canvas) return
    const lost = (e: Event) => { e.preventDefault(); onLost() }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    }
  }, [onLost, onRestored])
  return (
    <div ref={holder} className="absolute inset-0">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        frameloop="demand"
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
        camera={{ fov: 26, near: 0.5, far: 80, position: [0, 5, 18] }}
        onCreated={({ gl }) => {
          gl.setClearColor(COLOR.limestone, 1)
          gl.info.autoReset = false
          runtime.gpu = () => ({ drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles })
        }}
        aria-hidden
      >
        <World {...world} />
      </Canvas>
    </div>
  )
}
