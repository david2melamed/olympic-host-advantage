import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import type { Medal, OlympicsData } from '../types/olympics.ts'
import type { Action, AppState } from '../state/machine.ts'
import type { Layout } from '../stage/layout.ts'
import type { WallSort } from '../state/selectors.ts'
import { usePrefersReducedMotion } from './env.ts'

export interface AppContext {
  data: OlympicsData
  state: AppState
  dispatch: Dispatch<Action>
  layout: Layout
  sort: WallSort
  setSort: (s: WallSort) => void
}
export const Ctx = createContext<AppContext | null>(null)
export function useApp(): AppContext {
  const c = useContext(Ctx)
  if (!c) throw new Error('App context is missing')
  return c
}

/** Counts from the old value to the new one. The real value is always in data-value. */
export function Num({ value, format }: { value: number; format: (v: number) => string }) {
  const reduced = usePrefersReducedMotion()
  const [shown, setShown] = useState(value)
  const at = useRef(value)
  useEffect(() => {
    const from = at.current
    if (from === value) return
    if (reduced) { at.current = value; setShown(value); return }
    const start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 600))
      at.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3)
      setShown(at.current)
      if (t < 1) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [value, reduced])
  const settled = shown === value
  // While counting, keep the same number of decimals as the final value.
  const whole = Number.isInteger(value)
  return <>{format(settled ? value : whole ? Math.round(shown) : shown)}</>
}

export const Dot = ({ metal, size = 9 }: { metal: Medal; size?: number }) =>
  <i className={`dot dot-${metal}`} style={{ width: size, height: size }} aria-hidden />

const PATHS = {
  plane: <path d="M2 16l20-6-8 8-3-3-4 3 1-4-6 2z" />,
  house: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  snow: <path d="M12 2v20M4 7l16 10M20 7L4 17" />,
  up: <><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></>,
  down: <><path d="M12 5v14" /><path d="M6 13l6 6 6-6" /></>,
  sliders: <><path d="M3 8h10M19 8h2M3 16h2M11 16h10" /><circle cx="16" cy="8" r="2.6" /><circle cx="8" cy="16" r="2.6" /></>,
  reset: <><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4v5h5" /></>,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  sound: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" /></>,
  muted: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" /></>,
  paddle: <><circle cx="12" cy="9" r="7" /><path d="M12 16v6M9.5 9h5" /></>,
  watch: <><circle cx="12" cy="14" r="8" /><path d="M12 14V9.5M10 2h4M12 2v4" /></>,
} as const
export const Icon = ({ name, size = 14 }: { name: keyof typeof PATHS; size?: number }) =>
  <svg viewBox="0 0 24 24" width={size} height={size} className="icon" aria-hidden>{PATHS[name]}</svg>

/** Popover above the dock on desktop, bottom sheet on a phone. Esc, the scrim and a choice all close it. */
export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    // A list opens on its current choice, which also scrolls it into view. Any other sheet takes focus itself.
    const current = ref.current?.querySelector<HTMLElement>('.options [aria-pressed="true"]')
    ;(current ?? ref.current)?.focus()
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus() }
  }, [])
  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`sheet ${wide ? 'sheet-wide' : ''}`} onKeyDown={trapTab}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="round" aria-label="Close" onClick={onClose}><Icon name="close" size={15} /></button>
        </div>
        {children}
      </div>
    </>
  )
}

export function trapTab(e: React.KeyboardEvent<HTMLElement>): void {
  if (e.key !== 'Tab') return
  const list = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input')]
  const first = list[0]
  const last = list.at(-1)
  if (e.shiftKey && (document.activeElement === first || document.activeElement === e.currentTarget)) { e.preventDefault(); last?.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
}
