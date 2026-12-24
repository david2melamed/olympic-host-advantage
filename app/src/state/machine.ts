import type { AnomalyMode, Baseline, GameId, Medal, SeasonFilter, Unit } from '../types/olympics.ts'

export type Mode = 'switch' | 'podium' | 'luck' | 'wall' | 'judge'
export type SwitchPosition = 'away' | 'home'
export type RendererPref = 'auto' | 'webgl' | '2d'
/** What the plinths show: every host averaged, the seven USA hostings averaged, or one Games. */
export type Scope = 'all' | 'usa' | 'game'
export type LuckState =
  | { phase: 'idle' }
  | { phase: 'sample'; sampleIndex: number; taps: number }
  | { phase: 'revealed'; taps: number }

export interface AppState {
  mode: Mode
  scope: Scope
  gameId: GameId
  season: SeasonFilter
  anomalies: AnomalyMode
  metric: Medal
  unit: Unit
  baseline: Baseline
  switchPos: SwitchPosition
  luck: LuckState
  rendererPref: RendererPref
  detailsOpen: boolean
  muted: boolean
  /** True while the one-off opening GUEST -> HOST flip is still pending. Never written to the URL. */
  intro: boolean
}

export type Action =
  | { type: 'SET_MODE'; mode: Mode }
  | { type: 'SELECT_GAME'; gameId: GameId }
  | { type: 'SELECT_SCOPE'; scope: 'all' | 'usa' }
  | { type: 'OPEN_FROM_WALL'; gameId: GameId }
  | { type: 'SET_SEASON'; season: SeasonFilter }
  | { type: 'SET_ANOMALIES'; anomalies: AnomalyMode }
  | { type: 'SET_METRIC'; metric: Medal }
  | { type: 'SET_UNIT'; unit: Unit }
  | { type: 'SET_BASELINE'; baseline: Baseline }
  | { type: 'FLIP_SWITCH'; to?: SwitchPosition }
  | { type: 'SHUFFLE_ONCE' }
  | { type: 'REVEAL_ALL' }
  | { type: 'RESET_LUCK' }
  | { type: 'TOGGLE_DETAILS' }
  | { type: 'TOGGLE_MUTED' }
  | { type: 'FINISH_INTRO' }
  | { type: 'HYDRATE_FROM_URL'; patch: Partial<AppState> }

export const DEFAULT_STATE: AppState = {
  mode: 'switch', scope: 'all', gameId: '2024-summer', season: 'all', anomalies: 'include',
  metric: 'gold', unit: 'count', baseline: 'prev', switchPos: 'home',
  luck: { phase: 'idle' }, rendererPref: 'auto', detailsOpen: false, muted: true, intro: false,
}

export const SAMPLE_COUNT = 64
const IDLE: LuckState = { phase: 'idle' }

function next(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'SET_MODE': return { ...s, mode: a.mode, detailsOpen: false }
    case 'SELECT_GAME': return { ...s, scope: 'game', gameId: a.gameId }
    case 'SELECT_SCOPE': return { ...s, scope: a.scope }
    case 'OPEN_FROM_WALL': return { ...s, scope: 'game', gameId: a.gameId, mode: 'switch', switchPos: 'away' }
    case 'SET_SEASON': return { ...s, season: a.season, luck: IDLE }
    case 'SET_ANOMALIES': return { ...s, anomalies: a.anomalies, luck: IDLE }
    case 'SET_METRIC': return { ...s, metric: a.metric, luck: IDLE }
    case 'SET_UNIT': return { ...s, unit: a.unit, luck: IDLE }
    case 'SET_BASELINE': return { ...s, baseline: a.baseline, luck: IDLE }
    case 'FLIP_SWITCH': return { ...s, switchPos: a.to ?? (s.switchPos === 'away' ? 'home' : 'away') }
    case 'SHUFFLE_ONCE': {
      const taps = s.luck.phase === 'idle' ? 0 : s.luck.taps
      return { ...s, luck: { phase: 'sample', sampleIndex: taps % SAMPLE_COUNT, taps: taps + 1 } }
    }
    case 'REVEAL_ALL': return { ...s, luck: { phase: 'revealed', taps: s.luck.phase === 'idle' ? 0 : s.luck.taps } }
    case 'RESET_LUCK': return { ...s, luck: IDLE }
    case 'TOGGLE_DETAILS': return { ...s, detailsOpen: !s.detailsOpen }
    case 'TOGGLE_MUTED': return { ...s, muted: !s.muted }
    case 'FINISH_INTRO': return { ...s, switchPos: 'home' }
    case 'HYDRATE_FROM_URL': return { ...s, ...a.patch, luck: IDLE }
  }
}

/** Pure. Any action at all ends the opening flip, so it can never fight the visitor. */
export function reducer(s: AppState, a: Action): AppState {
  if (s.intro) {
    // Whatever interrupts the intro, the stage must not be left stranded on GUEST.
    const opened = a.type === 'FLIP_SWITCH' || a.type === 'FINISH_INTRO' ? s : { ...s, switchPos: DEFAULT_STATE.switchPos }
    return next({ ...opened, intro: false }, a)
  }
  return next(s, a)
}
