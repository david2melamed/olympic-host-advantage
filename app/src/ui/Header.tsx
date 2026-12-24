import { useEffect, useRef } from 'react'
import type { Mode } from '../state/machine.ts'
import { selectBadge } from '../state/selectors.ts'
import { Dot, useApp } from './bits.tsx'

const MODES: { id: Mode; label: string; short: string }[] = [
  { id: 'switch', label: 'Host Switch', short: 'Host Switch' },
  { id: 'podium', label: 'Before\u2009\u00b7\u2009Home\u2009\u00b7\u2009After', short: 'Before \u00b7 Home \u00b7 After' },
  { id: 'wall', label: '55-Host Wall', short: '55-Host Wall' },
  { id: 'judge', label: 'Judge vs. Stopwatch', short: 'Judge vs. Stopwatch' },
]

export function Header() {
  const { data, state, dispatch, layout } = useApp()
  const badge = selectBadge(data, state)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const box = nav.current
    const active = box?.querySelector<HTMLElement>('[data-state="active"]')
    if (box && active) box.scrollLeft = active.offsetLeft - (box.clientWidth - active.offsetWidth) / 2
  }, [state.mode, layout.w])
  const first = data.games.reduce((a, g) => Math.min(a, g.year), 9999)
  const last = data.games.reduce((a, g) => Math.max(a, g.year), 0)
  return (
    <header className="header">
      <div className="title">
        <h1>Does hosting the Olympics win you more medals?</h1>
        <p className="mono meta">{first} – {last}&ensp;·&ensp;{data.games.length} hosted Games</p>
      </div>
      <nav ref={nav} className="modes" aria-label="Views">
        {MODES.map((m) => (
          <button key={m.id} type="button" data-testid={`mode-${m.id}`} data-state={state.mode === m.id ? 'active' : 'inactive'}
            aria-current={state.mode === m.id ? 'page' : undefined} onClick={() => dispatch({ type: 'SET_MODE', mode: m.id })}>
            {layout.mobile ? m.short : m.label}
          </button>
        ))}
      </nav>
      <div className="verdict mono" data-testid="verdict" data-tone={badge.word === 'YES' ? 'yes' : 'mixed'}>
        <Dot metal={state.metric} />
        <span data-testid="stat-since-1992">
          <b>{badge.word}</b><em>·</em>
          {layout.mobile ? <b>{badge.more}/{badge.n}</b> : <b>{badge.more} of {badge.n} since 1992</b>}
        </span>
      </div>
    </header>
  )
}
