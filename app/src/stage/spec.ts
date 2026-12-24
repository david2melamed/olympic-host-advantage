import type { OlympicsData } from '../types/olympics.ts'
import type { AppState } from '../state/machine.ts'
import {
  METALS, sampleWins, selectJudgeView, selectPodiumView, selectSlice, selectSwitchView, selectWall, type Values, type WallSort,
} from '../state/selectors.ts'
import { MAX_DISCS, MEDAL } from '../design/tokens.ts'
import { FRONT, PLINTH, type Layout } from './layout.ts'

export type StackMetal = 'gold' | 'silver' | 'bronze' | 'stone'
export interface StackSpec { id: string; metal: StackMetal; x: number; base: number; count: number; radius: number; pitch: number }
export interface PlinthSpec { id: string; x: number; width: number; height: number; ring: boolean }
export interface WallItem { id: string; metal: StackMetal; x: number; y: number; height: number; radius: number }
/** A small DOM label standing on a plinth where medals would be. */
export interface Marker { id: string; x: number; y: number; text: string; kind: 'zero' | 'note' }
export interface StageSpec {
  mode: AppState['mode']
  plinths: PlinthSpec[]
  stacks: StackSpec[]
  markers: Marker[]
  /** Medals per disc (or percent, or points): 1 unless the stacks would be too tall. */
  perDisc: number
  ceiling: { y: number; hole: { x: number; radius: number } | null } | null
  pile: { x: number; base: number; pitch: number; bars: { level: number; width: number }[] } | null
  wall: WallItem[]
  shelves: number[]
}

/** World-space centre and size of wall cell i. */
export function wallCell(l: Layout, i: number) {
  const { x, y, w, h, cols, rows } = l.wall
  const cw = w / cols
  const ch = h / rows
  const col = i % cols
  const row = Math.floor(i / cols)
  return { left: x + col * cw, top: y + row * ch, w: cw, h: ch, label: l.mobile ? 21 : 34 }
}

const scaleFor = (values: readonly number[]) => Math.max(1, Math.ceil(Math.max(0, ...values.map(Math.round)) / MAX_DISCS))

export function buildSpec(d: OlympicsData, s: AppState, l: Layout, sort: WallSort): StageSpec {
  const spec: StageSpec = { mode: s.mode, plinths: [], stacks: [], markers: [], perDisc: 1, ceiling: null, pile: null, wall: [], shelves: [] }
  const discPitch = l.mobile ? MEDAL.pitchMobile : MEDAL.pitch
  const spread = l.mobile ? PLINTH.spreadMobile : PLINTH.spread
  const trio = (plinth: PlinthSpec, v: Values) => {
    METALS.forEach((metal, i) => {
      const x = plinth.x + (i - 1) * spread
      const count = Math.round(v[metal] / spec.perDisc)
      spec.stacks.push({ id: `${plinth.id}-${metal}`, metal, x, base: plinth.height, count, radius: MEDAL.radius, pitch: discPitch })
      if (count === 0) spec.markers.push({ id: `${plinth.id}-${metal}-zero`, x, y: plinth.height, text: v[metal] === 0 ? '0' : '<1', kind: 'zero' })
    })
  }
  const half = (PLINTH.width + PLINTH.gap) / 2
  const pair = (left: string, right: string, lh: number, rh: number): [PlinthSpec, PlinthSpec] => [
    { id: left, x: -half, width: PLINTH.width, height: lh, ring: false },
    { id: right, x: half, width: PLINTH.width, height: rh, ring: false },
  ]

  if (s.mode === 'switch') {
    const v = selectSwitchView(d, s)
    const [away, home] = pair('away', 'home', PLINTH.low, PLINTH.high)
    spec.plinths = [away, home]
    // Both lever positions share one scale, so a flip never rescales the stacks.
    spec.perDisc = scaleFor(METALS.flatMap((m) => [v.home[m], v.away?.[m] ?? 0]))
    if (v.away) trio(away, v.away)
    else spec.markers.push({ id: 'away-none', x: away.x, y: away.height, text: 'First Games', kind: 'note' })
    if (v.shown) trio(home, v.shown)
    else spec.markers.push({ id: 'home-none', x: home.x, y: home.height, text: 'Nothing to copy', kind: 'note' })
  }

  if (s.mode === 'podium') {
    const steps = selectPodiumView(d, s)
    const width = l.mobile ? PLINTH.podiumWidthMobile : PLINTH.podiumWidth
    spec.perDisc = scaleFor(steps.flatMap((p) => (p.values ? METALS.map((m) => p.values?.[m] ?? 0) : [0])))
    steps.forEach((step, i) => {
      const p: PlinthSpec = { id: step.id, x: (i - 1) * (width + PLINTH.gap), width, height: step.id === 'home' ? PLINTH.high : PLINTH.low, ring: step.id === 'home' }
      spec.plinths.push(p)
      if (step.values) trio(p, step.values)
      else spec.markers.push({
        id: `${step.id}-none`, x: p.x, y: p.height, kind: 'note',
        text: step.state === 'absent' ? 'Didn\u2019t compete' : step.state === 'none-before' ? 'First Games' : 'No Games yet',
      })
    })
  }

  if (s.mode === 'luck') {
    const x = selectSlice(d, s)
    const [luck, real] = pair('luck', 'real', PLINTH.low, PLINTH.low)
    spec.plinths = [luck, real]
    // One disc is one host here, up to 53 of them, so the discs are thinner.
    const pitch = l.mobile ? 0.085 : 0.066
    const radius = 0.8
    const metal: StackMetal = s.metric === 'total' ? 'gold' : s.metric
    spec.stacks.push({ id: 'real', metal, x: real.x, base: real.height, count: x.wins.observed, radius, pitch })
    if (s.luck.phase === 'sample') {
      spec.stacks.push({ id: 'luck', metal: metal === 'silver' ? 'bronze' : 'silver', x: luck.x, base: luck.height, count: sampleWins(d, s, s.luck.sampleIndex), radius, pitch })
    } else if (s.luck.phase === 'revealed') {
      const { hist, maxTrial, observed } = x.wins
      const peak = Math.max(...hist.counts)
      spec.pile = {
        x: luck.x, base: luck.height, pitch,
        bars: hist.counts.flatMap((c, i) => (c > 0 ? [{ level: hist.start + i * hist.step, width: Math.max(0.05, (3.2 * c) / peak) }] : [])),
      }
      spec.ceiling = { y: luck.height + maxTrial * pitch + 0.02, hole: observed > maxTrial ? { x: real.x, radius: radius + 0.05 } : null }
    }
  }

  if (s.mode === 'judge') {
    const v = selectJudgeView(d, s)
    const [judged, timed] = pair('judged', 'timed', PLINTH.low, PLINTH.low)
    spec.plinths = [judged, timed]
    if (v.kind === 'game') {
      spec.perDisc = scaleFor([v.judged.away, v.judged.home, v.timed.away, v.timed.home])
      for (const [p, g] of [[judged, v.judged], [timed, v.timed]] as const) {
        const shown = s.switchPos === 'home' ? g.home : g.away
        const add = (id: string, metal: StackMetal, x: number, value: number) => {
          const count = Math.round(value / spec.perDisc)
          spec.stacks.push({ id: `${p.id}-${id}`, metal, x, base: p.height, count, radius: 0.56, pitch: discPitch })
          if (count === 0) spec.markers.push({ id: `${p.id}-${id}-zero`, x, y: p.height, text: value === 0 ? '0' : '<1', kind: 'zero' })
        }
        add('away', 'silver', p.x - 0.72, g.away)
        add('home', 'gold', p.x + 0.72, shown)
      }
    } else {
      // Quarter-point discs, so 1.4 against 0.9 is visible.
      spec.perDisc = 0.25
      for (const [p, g] of [[judged, v.judged], [timed, v.timed]] as const) {
        spec.stacks.push({ id: `${p.id}-avg`, metal: 'gold', x: p.x, base: p.height, count: Math.max(0, Math.round(g.medianPp / 0.25)), radius: 0.7, pitch: discPitch })
      }
    }
  }

  if (s.mode === 'wall') {
    const tiles = selectWall(d, s, sort)
    const metal: StackMetal = s.metric === 'total' ? 'gold' : s.metric
    tiles.forEach((t, i) => {
      const c = wallCell(l, i)
      const radius = Math.min(l.mobile ? 8.5 : 16, c.w * 0.15) / l.S
      const room = (c.h - c.label - (l.mobile ? 8 : 14)) / l.S
      const top = Math.max(t.before ?? 0, t.home)
      const cx = (c.left + c.w / 2 - l.cx) / l.S
      const y = (l.floorY - (c.top + c.h - c.label)) / l.S
      const put = (side: 'before' | 'home', v: number, m: StackMetal, dx: number) => {
        if (v > 0) spec.wall.push({ id: `${t.game.id}-${side}`, metal: m, x: cx + dx, y, height: Math.max(0.03, (room * v) / top), radius })
      }
      const dx = radius * 1.14
      if (t.before !== null) put('before', t.before, metal, -dx)
      put('home', t.home, t.outcome === 'same' || t.outcome === 'fewer' ? 'stone' : metal, dx)
    })
    for (let r = 0; r < l.wall.rows; r++) {
      const c = wallCell(l, r * l.wall.cols)
      spec.shelves.push((l.floorY - (c.top + c.h - c.label)) / l.S)
    }
  }
  return spec
}

export const WALL_Z = FRONT - 0.2
