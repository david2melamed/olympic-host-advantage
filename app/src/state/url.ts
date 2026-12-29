import type { GameId } from '../types/olympics.ts'
import { DEFAULT_STATE, type AppState } from './machine.ts'

const ENUMS = {
  mode: ['switch', 'podium', 'luck', 'wall', 'judge'],
  season: ['all', 'summer', 'winter'],
  anomalies: ['include', 'exclude'],
  metric: ['gold', 'silver', 'bronze', 'total'],
  unit: ['count', 'share'],
  base: ['prev', 'surrounding'],
  pos: ['home', 'away'],
  renderer: ['auto', 'webgl', '2d'],
} as const
type Param = keyof typeof ENUMS
const FIELD = {
  mode: 'mode', season: 'season', anomalies: 'anomalies', metric: 'metric',
  unit: 'unit', base: 'baseline', pos: 'switchPos', renderer: 'rendererPref',
} as const satisfies Record<Param, keyof AppState>
const PARAMS = Object.keys(ENUMS) as Param[]

/**
 * Never throws. Each missing or invalid value falls back to its own default.
 * `game` is one of the 55 IDs or `usa`; without it the plinths show all 55 hosts.
 */
export function parseUrl(search: string, ids: ReadonlySet<string>): Partial<AppState> {
  const q = new URLSearchParams(search)
  const out: Record<string, unknown> = {}
  for (const p of PARAMS) {
    const v = q.get(p)
    out[FIELD[p]] = v !== null && (ENUMS[p] as readonly string[]).includes(v) ? v : DEFAULT_STATE[FIELD[p]]
  }
  const g = q.get('game')
  const known = g !== null && ids.has(g)
  out.scope = known ? 'game' : g === 'usa' ? 'usa' : 'all'
  out.gameId = known ? (g as GameId) : DEFAULT_STATE.gameId
  return out as Partial<AppState>
}

/** Omits defaults and keeps unknown parameters such as utm_*. */
export function toSearch(s: AppState, current: string): string {
  const q = new URLSearchParams(current)
  for (const p of PARAMS) {
    const v = String(p === 'pos' && s.intro ? DEFAULT_STATE.switchPos : s[FIELD[p]])
    if (v === DEFAULT_STATE[FIELD[p]]) q.delete(p)
    else q.set(p, v)
  }
  // The podium always shows one Games, whatever the scope, so a link must name it unless it is the default.
  const single = s.scope === 'game' || (s.mode === 'podium' && s.gameId !== DEFAULT_STATE.gameId)
  if (single) q.set('game', s.gameId)
  else if (s.scope === 'usa') q.set('game', 'usa')
  else q.delete('game')
  const str = q.toString()
  return str ? '?' + str : ''
}

/** `mode` and `game` make history entries; filters replace the current one. */
export function isNavigation(from: string, to: string): boolean {
  const a = new URLSearchParams(from)
  const b = new URLSearchParams(to)
  return a.get('mode') !== b.get('mode') || a.get('game') !== b.get('game')
}
