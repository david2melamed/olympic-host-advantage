import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { selectSentence } from './copy/sentences.ts'
import { loadOlympicsData } from './data/load.ts'
import { DEFAULT_STATE, reducer, type AppState, type Mode } from './state/machine.ts'
import { selectJudgeView, timeline, type WallSort } from './state/selectors.ts'
import { isNavigation, parseUrl, toSearch } from './state/url.ts'
import { computeLayout } from './stage/layout.ts'
import { buildSpec } from './stage/spec.ts'
import { Stage } from './stage/Stage.tsx'
import { runtime } from './testing/testApi.ts'
import type { OlympicsData } from './types/olympics.ts'
import { Ctx } from './ui/bits.tsx'
import { Aside, MuteToggle } from './ui/Corner.tsx'
import { Dock } from './ui/Dock.tsx'
import { Drawer } from './ui/Drawer.tsx'
import { useViewport } from './ui/env.ts'
import { Header } from './ui/Header.tsx'
import { Overlay } from './ui/Overlay.tsx'
import { unlockSound } from './ui/sound.ts'

const MUTE_KEY = 'host-switch-muted'
const KEYS: Mode[] = ['switch', 'podium', 'wall', 'judge']

function initialState(data: OlympicsData): AppState {
  const ids = new Set<string>(data.games.map((g) => g.id))
  const state = { ...DEFAULT_STATE, ...parseUrl(location.search, ids) }
  let muted = true
  try { muted = localStorage.getItem(MUTE_KEY) !== 'off' } catch { /* private mode: stay muted */ }
  // Frame 1 is HOST (the towering Host stack), matching the hero mockup. A link may still ask
  // for GUEST via pos=away. There is no opening GUEST -> HOST flip, so intro is never pending.
  return { ...state, muted, intro: false }
}

function Instrument({ data }: { data: OlympicsData }) {
  const [state, dispatch] = useReducer(reducer, null, () => initialState(data))
  const [sort, setSort] = useState<WallSort>('year')
  const { w, h } = useViewport()
  const lever = state.mode === 'switch' || (state.mode === 'judge' && selectJudgeView(data, state).kind === 'game')
  const layout = useMemo(() => computeLayout(w, h, state.mode, lever), [w, h, state.mode, lever])
  // Only fields that change the picture, so opening a drawer never disturbs the medals.
  const { mode, scope, gameId, season, anomalies, metric, unit, baseline, switchPos, luck } = state
  const spec = useMemo(
    () => buildSpec(data, { ...DEFAULT_STATE, mode, scope, gameId, season, anomalies, metric, unit, baseline, switchPos, luck }, layout, sort),
    [data, mode, scope, gameId, season, anomalies, metric, unit, baseline, switchPos, luck, layout, sort],
  )
  runtime.state = state

  // ---- URL: state writes it, Back and Forward read it.
  const hydrating = useRef(true)
  const lastPush = useRef(0)
  useEffect(() => {
    const to = toSearch(state, location.search)
    const correcting = hydrating.current
    hydrating.current = false
    if (to === location.search) return
    const now = performance.now()
    // Dragging the scrubber passes many Games; that is one trip, not fifty history entries.
    const sameTrip = now - lastPush.current < 500 && new URLSearchParams(to).get('mode') === new URLSearchParams(location.search).get('mode')
    const push = !correcting && isNavigation(location.search, to) && !sameTrip
    if (!correcting && isNavigation(location.search, to)) lastPush.current = now
    history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + to + location.hash)
  }, [state])
  useEffect(() => {
    const ids = new Set<string>(data.games.map((g) => g.id))
    const pop = () => { hydrating.current = true; dispatch({ type: 'HYDRATE_FROM_URL', patch: parseUrl(location.search, ids) }) }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [data])

  // ---- Sound choice is remembered; browsers still need one gesture before audio may start.
  useEffect(() => {
    try { localStorage.setItem(MUTE_KEY, state.muted ? 'on' : 'off') } catch { /* private mode */ }
    if (state.muted) return
    window.addEventListener('pointerdown', unlockSound, { once: true })
    return () => window.removeEventListener('pointerdown', unlockSound)
  }, [state.muted])

  const step = useCallback((by: number) => {
    const s = runtime.state
    if (!s) return
    const list = timeline(data)
    const next = list[list.findIndex((g) => g.id === s.gameId) + by]
    if (next) dispatch({ type: 'SELECT_GAME', gameId: next.id })
  }, [data])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = runtime.state
      if (!s || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      const dialog = document.querySelector('[role="dialog"]')
      if (e.key === 'Escape') {
        if (s.detailsOpen) dispatch({ type: 'TOGGLE_DETAILS' })
        else dialog?.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click()
        return
      }
      const el = e.target instanceof HTMLElement ? e.target : null
      if (dialog || el?.closest('input,select,textarea')) return
      const view = KEYS[Number(e.key) - 1]
      if (view) { dispatch({ type: 'SET_MODE', mode: view }); return }
      if (e.key.toLowerCase() === 'l') { dispatch({ type: 'SET_MODE', mode: 'luck' }); return }
      const arrow = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (s.mode === 'podium' && arrow) { step(arrow); return }
      if (s.mode !== 'switch' && s.mode !== 'judge') return
      if (arrow) dispatch({ type: 'FLIP_SWITCH', to: arrow < 0 ? 'away' : 'home' })
      // A focused button already answers Space itself.
      else if (e.key === ' ' && !el?.closest('button,a')) { e.preventDefault(); dispatch({ type: 'FLIP_SWITCH' }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  const { lead, detail } = selectSentence(data, state)
  const context = useMemo(() => ({ data, state, dispatch, layout, sort, setSort }), [data, state, layout, sort])
  const shownGame = mode === 'podium' ? gameId : scope === 'game' ? gameId : scope
  return (
    <Ctx value={context}>
      <main className="app" data-testid="app-root" data-state="ready" data-mode={mode} data-game={shownGame} data-scope={scope} data-season={season} data-anomalies={anomalies}
        data-metric={metric} data-unit={unit} data-baseline={baseline} data-mobile={layout.mobile}>
        <Stage spec={spec} layout={layout} pref={state.rendererPref} label={`${lead} ${detail}`.trim()} dim={mode === 'luck'} />
        <Header />
        <Aside />
        <Overlay spec={spec} />
        {!layout.mobile && <div className="corner"><MuteToggle /></div>}
        <Dock />
        {state.detailsOpen && <Drawer />}
      </main>
    </Ctx>
  )
}

export function App() {
  const [data, setData] = useState<OlympicsData | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    loadOlympicsData().then(setData, (error: unknown) => { console.warn(error); setFailed(true) })
  }, [])
  useEffect(load, [load])
  if (data) return <Instrument data={data} />
  return (
    <main className="app" data-testid="app-root" data-state={failed ? 'error' : 'loading'}>
      {failed && (
        <div className="load-error" role="alert">
          <p>The medal data did not load.</p>
          <button type="button" className="pill" data-tone="ink" data-state="on" onClick={load}>Try again</button>
        </div>
      )}
    </main>
  )
}
