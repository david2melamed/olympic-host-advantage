import { useState } from 'react'
import type { GameId, Medal } from '../types/olympics.ts'
import { gameById, shortTitle, timeline, usaGames, type WallSort } from '../state/selectors.ts'
import { Dot, Icon, Sheet, useApp } from './bits.tsx'
import { MuteToggle } from './Corner.tsx'

const QUICK: { id: GameId; label: string; optional: boolean }[] = [
  { id: '2024-summer', label: 'France \u201924', optional: false },
  { id: '2020-summer', label: 'Japan \u201920', optional: false },
  { id: '2012-summer', label: 'UK \u201912', optional: true },
  { id: '2008-summer', label: 'China \u201908', optional: true },
]
const onOff = (v: boolean) => (v ? 'on' : 'off')

export function SeasonFilter({ icons = true }: { icons?: boolean }) {
  const { state, dispatch } = useApp()
  return (
    <div className="seg" role="group" aria-label="Season">
      {(['all', 'summer', 'winter'] as const).map((s) => (
        <button key={s} type="button" data-testid={`filter-season-${s}`} data-state={onOff(state.season === s)} aria-pressed={state.season === s}
          onClick={() => dispatch({ type: 'SET_SEASON', season: s })}>
          {icons && s !== 'all' && <Icon name={s === 'summer' ? 'sun' : 'snow'} />}
          {s === 'all' ? 'All' : s === 'summer' ? 'Summer' : 'Winter'}
        </button>
      ))}
    </div>
  )
}

const MEDALS: { id: Medal; label: string }[] = [
  { id: 'total', label: 'All' }, { id: 'gold', label: 'Gold' }, { id: 'silver', label: 'Silver' }, { id: 'bronze', label: 'Bronze' },
]
export function MetricFilter() {
  const { state, dispatch } = useApp()
  return (
    <div className="grp metrics" role="group" aria-label="Medal">
      {MEDALS.map((m) => (
        <button key={m.id} type="button" className="pill" data-tone="soft" data-testid={`metric-${m.id}`} data-state={onOff(state.metric === m.id)} aria-pressed={state.metric === m.id}
          aria-label={m.id === 'total' ? 'All medals' : m.label} onClick={() => dispatch({ type: 'SET_METRIC', metric: m.id })}>
          {m.id !== 'total' && <Dot metal={m.id} />}{m.label}
        </button>
      ))}
    </div>
  )
}

function UnitFilter() {
  const { state, dispatch } = useApp()
  return (
    <div className="seg" role="group" aria-label="Count or share">
      {(['count', 'share'] as const).map((u) => (
        <button key={u} type="button" data-testid={`unit-${u}`} data-state={onOff(state.unit === u)} aria-pressed={state.unit === u} onClick={() => dispatch({ type: 'SET_UNIT', unit: u })}>
          {u === 'count' ? 'Count' : 'Share'}
        </button>
      ))}
    </div>
  )
}
function OddFilter() {
  const { state, dispatch } = useApp()
  const out = state.anomalies === 'exclude'
  return (
    <button type="button" className="pill" data-tone="soft" data-testid="filter-anomalies" data-state={state.anomalies} aria-pressed={out}
      onClick={() => dispatch({ type: 'SET_ANOMALIES', anomalies: out ? 'include' : 'exclude' })}>
      {out ? 'Odd Games: out' : 'Odd Games: in'}
    </button>
  )
}
function BaselineFilter() {
  const { state, dispatch } = useApp()
  return (
    <div className="seg" role="group" aria-label="Compare with">
      {(['prev', 'surrounding'] as const).map((b) => (
        <button key={b} type="button" data-testid={`baseline-${b}`} data-state={onOff(state.baseline === b)} aria-pressed={state.baseline === b} onClick={() => dispatch({ type: 'SET_BASELINE', baseline: b })}>
          {b === 'prev' ? 'Games before' : 'Before + after'}
        </button>
      ))}
    </div>
  )
}

const SORTS: { id: WallSort; label: string }[] = [{ id: 'year', label: 'Year' }, { id: 'lift', label: 'Lift' }, { id: 'country', label: 'Country' }]
function SortFilter() {
  const { sort, setSort } = useApp()
  return (
    <div className="seg" role="group" aria-label="Sort by">
      {SORTS.map((s) => (
        <button key={s.id} type="button" data-testid={`sort-${s.id}`} data-state={onOff(sort === s.id)} aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.label}</button>
      ))}
    </div>
  )
}

function Options() {
  const { state, layout, dispatch } = useApp()
  const [open, setOpen] = useState(false)
  const changed = state.unit !== 'count' || state.baseline !== 'prev' || state.anomalies !== 'include'
  return (
    <>
      <button type="button" className="round" data-testid="options-toggle" data-state={open ? 'open' : 'closed'} data-changed={changed} aria-haspopup="dialog" aria-expanded={open} aria-label="More ways to compare" title="More ways to compare" onClick={() => setOpen(true)}>
        <Icon name="sliders" size={18} />
      </button>
      {open && (
        <Sheet title="Ways to compare" onClose={() => setOpen(false)}>
          <div className="rows">
            <div><span className="mono meta">Show</span><UnitFilter /></div>
            <div><span className="mono meta">Against</span><BaselineFilter /></div>
            <div><span className="mono meta">1904 · 1980 · 1984</span><OddFilter /></div>
            {state.mode === 'wall' && layout.mobile && <div><span className="mono meta">Sort</span><SortFilter /></div>}
            {layout.mobile && <div><span className="mono meta">Sound</span><MuteToggle /></div>}
            <button type="button" className="link" onClick={() => { setOpen(false); dispatch({ type: 'TOGGLE_DETAILS' }) }}>Show the numbers</button>
          </div>
        </Sheet>
      )}
    </>
  )
}

/** `aggregates` is off where only a single Games makes sense. */
function HostPicker({ aggregates, plain }: { aggregates: boolean; plain?: string }) {
  const { data, state, dispatch } = useApp()
  const [open, setOpen] = useState(false)
  const game = gameById(data, state.gameId)
  const single = state.scope === 'game' || !aggregates
  const quick = plain !== undefined && QUICK.some((q) => q.id === game.id)
  const name = single ? `${game.city} ${game.year}` : state.scope === 'usa' ? `USA \u00b7 ${usaGames(data).length} hostings` : 'All 55 Hosts'
  const visible = plain !== undefined && (!single || quick) ? plain : single ? shortTitle(game) : state.scope === 'usa' ? 'USA' : name
  const choose = (action: () => void) => { action(); setOpen(false) }
  return (
    <>
      <button type="button" className="pill" data-testid="game-picker" data-game={single ? game.id : state.scope} data-state={open ? 'open' : 'closed'}
        data-tone={plain === undefined ? 'soft' : 'ink'}
        data-active={plain === undefined || (single && !quick)}
        aria-haspopup="dialog" aria-expanded={open} aria-label={`All Countries. Now showing ${name}`} onClick={() => setOpen(true)}>
        {visible}<span className="caret" aria-hidden>▾</span>
      </button>
      {open && (
        <Sheet title="Pick a host" onClose={() => setOpen(false)} wide>
          <div className="options">
            {aggregates && (
              <>
                <button type="button" data-testid="game-option-all" data-state={state.scope === 'all' ? 'selected' : 'idle'} aria-pressed={state.scope === 'all'} onClick={() => choose(() => dispatch({ type: 'SELECT_SCOPE', scope: 'all' }))}><b>All 55 Hosts</b><span>average</span></button>
                <button type="button" data-testid="game-option-usa" data-state={state.scope === 'usa' ? 'selected' : 'idle'} aria-pressed={state.scope === 'usa'} onClick={() => choose(() => dispatch({ type: 'SELECT_SCOPE', scope: 'usa' }))}><b>USA</b><span>{usaGames(data).length} hostings</span></button>
              </>
            )}
            {timeline(data).toReversed().map((g) => (
              <button key={g.id} type="button" data-testid={`game-option-${g.id}`} data-state={single && g.id === state.gameId ? 'selected' : 'idle'} aria-pressed={single && g.id === state.gameId}
                aria-label={`${g.city} ${g.year}, ${g.country}, ${g.season}`} onClick={() => choose(() => dispatch({ type: 'SELECT_GAME', gameId: g.id }))}>
                <Icon name={g.season === 'summer' ? 'sun' : 'snow'} size={13} /><b className="num">{g.year}</b><span>{g.city}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

function HostPills() {
  const { state, dispatch } = useApp()
  return (
    <div className="grp">
      <button type="button" className="pill" data-tone="ink" data-testid="scope-all" data-state={onOff(state.scope === 'all')} aria-pressed={state.scope === 'all'} onClick={() => dispatch({ type: 'SELECT_SCOPE', scope: 'all' })}>All 55 Hosts</button>
      <button type="button" className="pill" data-tone="ink" data-testid="scope-usa" data-state={onOff(state.scope === 'usa')} aria-pressed={state.scope === 'usa'} onClick={() => dispatch({ type: 'SELECT_SCOPE', scope: 'usa' })}>USA</button>
      {QUICK.map((q) => {
        const on = state.scope === 'game' && state.gameId === q.id
        return (
          <button key={q.id} type="button" className={`pill ${q.optional ? 'pill-optional' : ''}`} data-tone="ink" data-testid={`quick-${q.id}`} data-state={onOff(on)} aria-pressed={on}
            onClick={() => dispatch({ type: 'SELECT_GAME', gameId: q.id })}>{q.label}</button>
        )
      })}
      <HostPicker aggregates plain="All Countries" />
    </div>
  )
}

export function Proof() {
  const { state, dispatch, layout } = useApp()
  return (
    <button type="button" className="proof" data-testid="mode-luck" data-state={state.mode === 'luck' ? 'active' : 'inactive'} aria-current={state.mode === 'luck' ? 'page' : undefined}
      aria-label="Could It Be Luck?" onClick={() => dispatch({ type: 'SET_MODE', mode: 'luck' })}>
      <span className="spark" aria-hidden>✦</span>{layout.mobile ? (state.mode === 'luck' ? '' : 'Luck?') : 'Could It Be Luck?'}
    </button>
  )
}

function LuckButtons() {
  const { state, dispatch } = useApp()
  const full = state.luck.phase === 'revealed'
  return (
    <div className="grp luck-buttons">
      <button type="button" className="pill" data-tone="ink" data-state="on" data-testid="luck-shuffle" onClick={() => dispatch({ type: 'SHUFFLE_ONCE' })}>Shuffle Luck</button>
      <button type="button" className="pill" data-tone="soft" data-state="on" data-testid="luck-reveal" disabled={full} onClick={() => dispatch({ type: 'REVEAL_ALL' })}>Try 10,000</button>
      <button type="button" className="round" data-testid="luck-reset" aria-label="Start again" title="Start again" disabled={state.luck.phase === 'idle'} onClick={() => dispatch({ type: 'RESET_LUCK' })}><Icon name="reset" size={17} /></button>
    </div>
  )
}

/** Running-track rail with one tick per hosted Games. */
function Scrubber() {
  const { data, state, dispatch } = useApp()
  const list = timeline(data)
  const at = list.findIndex((g) => g.id === state.gameId)
  const game = list[at]
  return (
    <div className="scrubber">
      <span className="mono label-xs">{list[0]?.year}</span>
      <div className="rail">
        <svg viewBox="0 0 540 24" preserveAspectRatio="none" aria-hidden>
          {list.map((g, i) => <line key={g.id} x1={i * 10} x2={i * 10} y1={g.season === 'summer' ? 5 : 8} y2={g.season === 'summer' ? 19 : 16} opacity={g.season === 'summer' ? 1 : 0.45} />)}
        </svg>
        <input type="range" min={0} max={list.length - 1} value={at} aria-label="Pick a Games" aria-valuetext={game ? `${game.city} ${game.year}, ${game.season}` : ''} data-testid="scrubber"
          onChange={(e) => { const g = list[Number(e.target.value)]; if (g) dispatch({ type: 'SELECT_GAME', gameId: g.id }) }} />
      </div>
      <span className="mono label-xs">{list.at(-1)?.year}</span>
    </div>
  )
}

const Rule = () => <i className="vdiv" aria-hidden />

export function Dock() {
  const { state, layout } = useApp()
  const { mode } = state
  if (layout.mobile) {
    return (
      <div className="dock dock-mobile" data-mode={mode}>
        <div className="bar">
          {mode === 'luck' ? <LuckButtons /> : mode === 'podium' ? <Scrubber /> : <HostPicker aggregates />}
          {mode !== 'podium' && mode !== 'luck' && <Options />}
          {mode !== 'podium' && <Proof />}
        </div>
        <div className="bar">
          {mode === 'podium' ? <HostPicker aggregates={false} /> : <SeasonFilter icons={false} />}
          {mode === 'judge' ? null : <MetricFilter />}
          {mode === 'luck' && <Options />}
        </div>
      </div>
    )
  }
  return (
    <div className="dock" data-mode={mode}>
      {mode === 'switch' && <><HostPills /><Rule /><SeasonFilter /><Rule /><MetricFilter /><Options /></>}
      {mode === 'podium' && <><HostPicker aggregates={false} /><Rule /><Scrubber /><Rule /><MetricFilter /><Options /></>}
      {mode === 'wall' && <><span className="mono label-xs dock-label">Sort</span><SortFilter /><Rule /><SeasonFilter /><Rule /><MetricFilter /><Options /></>}
      {mode === 'judge' && <><HostPicker aggregates /><Rule /><SeasonFilter /></>}
      {mode === 'luck' && <><LuckButtons /><Rule /><SeasonFilter /><Rule /><MetricFilter /><Options /></>}
      <Rule /><Proof />
    </div>
  )
}
