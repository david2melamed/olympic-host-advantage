import { PHYSICS } from '../design/tokens.ts'
import type { StackMetal, StackSpec, WallItem } from '../stage/spec.ts'

/** One fixed pool for the whole app. Meshes are never remounted; only their counts change. */
export const POOL_METALS: readonly StackMetal[] = ['gold', 'silver', 'bronze', 'stone']
export const POOL_LIMITS: Record<StackMetal, number> = { gold: 110, silver: 110, bronze: 110, stone: 54 }
export const POOL_CAPACITY = 384
const START: Record<StackMetal, number> = { gold: 0, silver: 110, bronze: 220, stone: 330 }

const FREE = 0, AWAKE = 1, ASLEEP = 2, LEAVING = 3

/** Repeatable scatter: a real stack is never perfectly straight. */
const scatter = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}
const f32 = () => new Float32Array(POOL_CAPACITY)

export type Visit = (metal: StackMetal, x: number, y: number, z: number, tiltX: number, spin: number, tiltZ: number, radius: number, height: number) => void

export class MedalPool {
  private readonly x = f32()
  private readonly rest = f32()
  private readonly y = f32()
  private readonly vy = f32()
  private readonly delay = f32()
  private readonly spin = f32()
  private readonly tilt = f32()
  private readonly phase = f32()
  private readonly age = f32()
  private readonly radius = f32()
  private readonly height = f32()
  private readonly jx = f32()
  private readonly jz = f32()
  private readonly fall = f32()
  private readonly state = new Uint8Array(POOL_CAPACITY)
  private stacks = new Map<string, { spec: StackSpec; members: number[] }>()
  private group = ''
  private debt = 0
  private fresh = true
  onLand: (() => void) | null = null

  target = 0
  awake = 0
  get settled(): boolean { return this.awake === 0 }
  get asleep(): number {
    let n = 0
    for (let i = 0; i < POOL_CAPACITY; i++) if (this.state[i] === ASLEEP) n++
    return n
  }

  private take(metal: StackMetal): number {
    const from = START[metal]
    const to = from + POOL_LIMITS[metal]
    for (let i = from; i < to; i++) if (this.state[i] === FREE) return i
    // Out of room: a medal that is already on its way out gives up its place.
    for (let i = from; i < to; i++) if (this.state[i] === LEAVING) return i
    return -1
  }

  /** Point the pool at a new picture. Medals already in the right place stay; `group` changes clear the table. */
  sync(specs: readonly StackSpec[], group: string, instant: boolean): void {
    if (group !== this.group) {
      this.state.fill(FREE)
      this.stacks.clear()
      this.group = group
    }
    this.fresh = true
    this.debt = 0
    this.target = specs.reduce((n, s) => n + s.count, 0)
    const wanted = new Set(specs.map((s) => s.id))
    for (const [id, stack] of this.stacks) {
      if (wanted.has(id)) continue
      this.release(stack.members, 0, instant)
      this.stacks.delete(id)
    }
    const drops = Math.max(1, ...specs.map((s) => s.count - (this.stacks.get(s.id)?.members.length ?? 0)))
    // Fall time from the spawn height, plus a bounce, plus the longest metal delay, must fit the budget.
    const stagger = Math.min(PHYSICS.stagger, (PHYSICS.settleWithin - 1.05) / drops)
    for (const spec of specs) {
      const old = this.stacks.get(spec.id)
      if (old && old.spec.metal !== spec.metal) this.release(old.members, 0, instant)
      const members = old && old.spec.metal === spec.metal ? old.members : []
      this.release(members, spec.count, instant)
      const kept = members.length
      for (let level = kept; level < spec.count; level++) {
        const i = this.take(spec.metal)
        if (i < 0) break
        const seed = i * 7 + level
        this.state[i] = AWAKE
        this.spin[i] = scatter(seed) * 0.07 // +-4 degrees
        this.jx[i] = scatter(seed + 0.3) * 0.006
        this.jz[i] = scatter(seed + 0.6) * 0.006
        this.phase[i] = scatter(seed + 0.9) * Math.PI
        this.tilt[i] = 0.42 + 0.2 * Math.abs(scatter(seed + 0.1))
        this.vy[i] = 0
        this.age[i] = 0
        this.y[i] = spec.base + spec.count * spec.pitch + PHYSICS.spawnHeight
        this.fall[i] = this.y[i] ?? 0
        this.delay[i] = (level - kept) * stagger + PHYSICS.metalDelay[spec.metal]
        members.push(i)
      }
      members.forEach((i, level) => {
        const was = this.rest[i] ?? 0
        this.x[i] = spec.x
        this.radius[i] = spec.radius
        this.height[i] = spec.pitch * 0.995
        this.rest[i] = spec.base + level * spec.pitch
        if (this.state[i] === ASLEEP && was !== this.rest[i]) this.y[i] = this.rest[i] ?? 0
        if (instant) this.land(i)
      })
      this.stacks.set(spec.id, { spec, members })
    }
    this.count()
  }

  private land(i: number): void {
    this.state[i] = ASLEEP
    this.y[i] = this.rest[i] ?? 0
    this.vy[i] = 0
    this.tilt[i] = 0
    this.age[i] = 1
  }

  private release(members: number[], keep: number, instant: boolean): void {
    const gone = members.splice(keep)
    const step = Math.min(0.02, 0.2 / Math.max(1, gone.length))
    gone.forEach((i, n) => {
      if (instant || (this.state[i] === AWAKE && (this.delay[i] ?? 0) > 0)) { this.state[i] = FREE; return }
      this.state[i] = LEAVING
      this.age[i] = 0
      this.vy[i] = 4.6
      this.delay[i] = (gone.length - 1 - n) * step
    })
  }

  private count(): void {
    let n = 0
    for (let i = 0; i < POOL_CAPACITY; i++) if (this.state[i] === AWAKE || this.state[i] === LEAVING) n++
    this.awake = n
  }

  /** Fixed-step integration. No allocation, no engine: each medal already knows its slot. */
  advance(delta: number): void {
    if (this.awake === 0) return
    // Rendering sleeps while nothing moves, so the first delta after a change is meaningless.
    this.debt = Math.min(this.debt + (this.fresh ? PHYSICS.step : delta), PHYSICS.step * PHYSICS.maxSubsteps)
    this.fresh = false
    while (this.debt >= PHYSICS.step) {
      this.debt -= PHYSICS.step
      this.step(PHYSICS.step)
    }
    this.count()
  }

  private step(dt: number): void {
    for (let i = 0; i < POOL_CAPACITY; i++) {
      const state = this.state[i]
      if (state !== AWAKE && state !== LEAVING) continue
      const wait = this.delay[i] ?? 0
      if (wait > 0) { this.delay[i] = wait - dt; continue }
      let v = this.vy[i] ?? 0
      let y = this.y[i] ?? 0
      if (state === LEAVING) {
        v -= 12 * dt
        this.vy[i] = v
        this.y[i] = y + v * dt
        this.x[i] = (this.x[i] ?? 0) + 7.5 * dt
        this.tilt[i] = (this.tilt[i] ?? 0) + 3 * dt
        const age = (this.age[i] ?? 0) + dt
        this.age[i] = age
        if (age >= PHYSICS.leave) this.state[i] = FREE
        continue
      }
      const rest = this.rest[i] ?? 0
      v -= PHYSICS.gravity * dt
      y += v * dt
      if (y <= rest) {
        y = rest
        if ((this.age[i] ?? 0) === 0) {
          this.onLand?.()
          this.tilt[i] = 0
          v = -v * PHYSICS.restitution
          this.age[i] = dt // start of the 90 ms squash
        } else if (v > -1.6) {
          this.vy[i] = 0
          this.y[i] = rest
          if ((this.age[i] ?? 0) >= 0.09) this.land(i)
          else this.age[i] = (this.age[i] ?? 0) + dt
          continue
        } else v = -v * PHYSICS.restitution
      }
      if ((this.age[i] ?? 0) > 0) this.age[i] = (this.age[i] ?? 0) + dt
      this.vy[i] = v
      this.y[i] = y
    }
  }

  forEach(visit: Visit): void {
    for (const metal of POOL_METALS) {
      const from = START[metal]
      for (let i = from; i < from + POOL_LIMITS[metal]; i++) {
        const state = this.state[i]
        if (state === FREE || (state === AWAKE && (this.delay[i] ?? 0) > 0)) continue
        const y = this.y[i] ?? 0
        const age = this.age[i] ?? 0
        let lean = this.tilt[i] ?? 0
        let r = this.radius[i] ?? 0
        let h = this.height[i] ?? 0
        if (state === AWAKE) {
          if (age === 0) {
            // Tumble in the air, flatten out just before landing.
            const left = (y - (this.rest[i] ?? 0)) / Math.max(0.01, (this.fall[i] ?? 0) - (this.rest[i] ?? 0))
            lean *= Math.sin(Math.min(1, left * 1.6) * Math.PI * 0.5)
          } else if (age < 0.09) h *= 1 - 0.04 * Math.sin((age / 0.09) * Math.PI)
        } else if (state === LEAVING) {
          const fade = Math.min(1, (PHYSICS.leave - age) / (PHYSICS.leave * 0.45))
          r *= fade
          h *= fade
        }
        const p = this.phase[i] ?? 0
        visit(metal, (this.x[i] ?? 0) + (this.jx[i] ?? 0), y, this.jz[i] ?? 0, lean * Math.cos(p), this.spin[i] ?? 0, lean * Math.sin(p), r, h)
      }
    }
  }
}

/** The wall: one scaled instance per stack. Sorting and filtering glide to the new layout. */
export class WallStacks {
  private items: { spec: WallItem; from: [number, number, number]; delay: number }[] = []
  private time = 0
  private span = 0
  private fresh = true
  target = 0
  get settled(): boolean { return this.time >= this.span }

  sync(next: readonly WallItem[], instant: boolean): void {
    const now = new Map<string, [number, number, number]>()
    this.items.forEach((it) => now.set(it.spec.id, this.pose(it)))
    const lowX = Math.min(0, ...next.map((n) => n.x))
    const width = Math.max(1, Math.max(0, ...next.map((n) => n.x)) - lowX)
    this.items = next.map((spec) => ({ spec, from: now.get(spec.id) ?? [spec.x, spec.y, 0], delay: 0.35 * ((spec.x - lowX) / width) }))
    this.target = next.length
    this.time = 0
    this.span = instant ? 0 : 0.85
    this.fresh = true
  }
  advance(delta: number): void {
    if (this.settled) return
    this.time += this.fresh ? 1 / 60 : Math.min(delta, 0.3)
    this.fresh = false
  }
  private pose(it: { spec: WallItem; from: [number, number, number]; delay: number }): [number, number, number] {
    const t = this.settled ? 1 : Math.min(1, Math.max(0, (this.time - it.delay) / 0.48))
    const e = 1 - (1 - t) ** 3
    const mix = (a: number, b: number) => a + (b - a) * e
    return [mix(it.from[0], it.spec.x), mix(it.from[1], it.spec.y), mix(it.from[2], it.spec.height)]
  }
  forEach(visit: Visit, z: number): void {
    for (const it of this.items) {
      const [x, y, h] = this.pose(it)
      if (h > 0.001) visit(it.spec.metal, x, y, z, 0, 0, 0, it.spec.radius, h)
    }
  }
}
