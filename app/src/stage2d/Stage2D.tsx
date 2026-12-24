import { useEffect, type CSSProperties } from 'react'
import { COLOR } from '../design/tokens.ts'
import { PLINTH, project, type Layout } from '../stage/layout.ts'
import { WALL_Z, type StackMetal, type StageSpec } from '../stage/spec.ts'
import { runtime } from '../testing/testApi.ts'

const SHADE: Record<StackMetal, [string, string, string]> = {
  gold: ['#A88A2E', '#E6D28A', '#D4B24C'],
  silver: ['#8E9194', '#E6E8E9', '#C9CCCE'],
  bronze: ['#5F4B37', '#A98F72', '#8A6F52'],
  stone: ['#98938A', '#CFCAC0', '#B4AFA4'],
}
const D = PLINTH.depth / 2

function Defs() {
  return (
    <defs>
      {(Object.keys(SHADE) as StackMetal[]).map((m) => {
        const [deep, hi, mid] = SHADE[m]
        return (
          <linearGradient key={m} id={`side-${m}`}>
            <stop offset="0" stopColor={mid} /><stop offset="0.22" stopColor={hi} /><stop offset="0.55" stopColor={mid} /><stop offset="1" stopColor={deep} />
          </linearGradient>
        )
      })}
      <filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9" /></filter>
    </defs>
  )
}

/** A disc or column with the same perspective as the 3D camera. */
function Drum({ l, metal, x, y, z, r, h, top }: { l: Layout; metal: StackMetal; x: number; y: number; z: number; r: number; h: number; top: boolean }) {
  const a = project(l, x, y, z)
  const b = project(l, x, y + h, z)
  const rx = r * l.S * a.s
  const flat = (at: number) => Math.max(0.4, Math.abs(project(l, x, at, z + r).y - project(l, x, at, z - r).y) / 2)
  const [ra, rb] = [flat(y), flat(y + h)]
  return (
    <>
      <path d={`M${a.x - rx},${b.y} L${a.x - rx},${a.y} A${rx},${ra} 0 0 0 ${a.x + rx},${a.y} L${a.x + rx},${b.y} Z`} fill={`url(#side-${metal})`} stroke={SHADE[metal][0]} strokeWidth={0.5} />
      <ellipse cx={b.x} cy={b.y} rx={rx} ry={rb} fill={SHADE[metal][2]} stroke={SHADE[metal][1]} strokeWidth={0.7} />
      {top && <ellipse cx={b.x} cy={b.y - rb * 0.55} rx={rx * 0.11} ry={rb * 0.13} fill="#3B3428" opacity={0.75} />}
    </>
  )
}

export function Stage2D({ spec, layout: l, reduced, label, onSettled }: {
  spec: StageSpec; layout: Layout; reduced: boolean; label: string; onSettled: (settled: boolean) => void
}) {
  useEffect(() => {
    const target = spec.mode === 'wall' ? spec.wall.length : spec.stacks.reduce((n, s) => n + s.count, 0)
    let done = false
    runtime.medals = () => ({ target, settled: done ? target : 0, awake: done ? 0 : target })
    runtime.settled = false
    onSettled(false)
    const timer = setTimeout(() => { done = true; runtime.settled = true; onSettled(true) }, reduced ? 0 : 1250)
    return () => clearTimeout(timer)
  }, [spec, l, reduced, onSettled])

  const quad = (pts: [number, number, number][]) => pts.map((p) => { const q = project(l, ...p); return `${q.x},${q.y}` }).join(' ')
  const px = (n: number) => n * l.S
  return (
    <svg data-testid="stage-2d" className="absolute inset-0 block" width={l.w} height={l.h} viewBox={`0 0 ${l.w} ${l.h}`} role="img" aria-label={label}>
      <Defs />
      {spec.shelves.map((y) => (
        <rect key={y} x={l.wall.x} width={l.wall.w} y={l.floorY - px(y)} height={4} rx={1.5} fill={COLOR.plinth} stroke={COLOR.plinthEdge} strokeWidth={0.5} />
      ))}
      {spec.wall.map((w) => <Drum key={w.id} l={l} metal={w.metal} x={w.x} y={w.y} z={WALL_Z} r={w.radius} h={w.height} top={false} />)}
      {spec.plinths.map((p) => {
        const [x0, x1] = [p.x - p.width / 2, p.x + p.width / 2]
        const inner = p.x < 0 ? x1 : x0
        return (
          <g key={p.id}>
            <polygon points={quad([[x0 + 0.2, 0, D], [x1 + 1.3, 0, 0.3], [x1 + 1.3, 0, -D], [x0 + 0.2, 0, -D]])} fill={COLOR.shadow} opacity={0.2} filter="url(#soft)" />
            {Math.abs(p.x) > 0.01 && <polygon points={quad([[inner, 0, D], [inner, p.height, D], [inner, p.height, -D], [inner, 0, -D]])} fill={COLOR.plinthEdge} />}
            <polygon points={quad([[x0, p.height, D], [x1, p.height, D], [x1, p.height, -D], [x0, p.height, -D]])} fill={COLOR.plinthTop} />
            <polygon points={quad([[x0, 0, D], [x1, 0, D], [x1, p.height, D], [x0, p.height, D]])} fill={COLOR.plinth} />
            {p.ring && <polyline points={quad([[x0, p.height - 0.045, D], [x1, p.height - 0.045, D]])} stroke={COLOR.prussian} strokeWidth={1.5} fill="none" />}
          </g>
        )
      })}
      {spec.pile && (() => {
        const low = Math.min(...spec.pile.bars.map((b) => b.level)) - 1
        const [a, b] = [project(l, spec.pile.x, spec.pile.base, 0), project(l, spec.pile.x, spec.pile.base + low * spec.pile.pitch, 0)]
        return <line x1={a.x} x2={a.x} y1={a.y} y2={b.y} stroke={COLOR.gold} strokeWidth={px(0.1)} />
      })()}
      {spec.pile?.bars.map((b, i) => (
        <rect key={b.level} className={reduced ? '' : 'grow-2d'} style={{ '--delay': `${i * 18}ms` } as CSSProperties}
          x={l.cx + px((spec.pile?.x ?? 0) - b.width / 2)} width={px(b.width)}
          y={project(l, 0, (spec.pile?.base ?? 0) + b.level * (spec.pile?.pitch ?? 0), 0).y} height={px((spec.pile?.pitch ?? 0) * 0.9)}
          fill="#C9C4B8" stroke="#A39D90" strokeWidth={0.5} />
      ))}
      {spec.ceiling && <polygon points={quad([[-3.75, spec.ceiling.y, -0.95], [3.75, spec.ceiling.y, -0.95], [3.75, spec.ceiling.y, 0.95], [-3.75, spec.ceiling.y, 0.95]])} fill={COLOR.glassTint} fillOpacity={0.6} stroke="#B9B1A0" />}
      {spec.stacks.map((s) => (
        <g key={s.id}>
          {s.count === 0 && (() => {
            const c = project(l, s.x, s.base, 0)
            const ry = Math.abs(project(l, s.x, s.base, s.radius).y - project(l, s.x, s.base, -s.radius).y) / 2
            return <ellipse cx={c.x} cy={c.y} rx={px(s.radius) * c.s} ry={ry} fill="none" stroke="#BDB19B" strokeWidth={2} />
          })()}
          {Array.from({ length: s.count }, (_, i) => (
            <g key={`${s.metal}-${i}`} className={reduced ? '' : 'drop-2d'} style={{ '--delay': `${Math.min(i * 28, 700)}ms` } as CSSProperties}>
              <Drum l={l} metal={s.metal} x={s.x} y={s.base + i * s.pitch} z={0} r={s.radius} h={s.pitch * 0.94} top={i === s.count - 1} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  )
}
