import { useRef, useState } from 'react'
import { useApp } from './bits.tsx'

/** Ceramic housing, brass thumb. Click it, drag it, or use the arrow keys and Space. */
export function Lever() {
  const { state, dispatch, layout } = useApp()
  const home = state.switchPos === 'home'
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  /** Drops the click that ends a mouse drag. A touch drag sends no click, so every new press clears it. */
  const swallow = useRef(false)
  const [at, setAt] = useState<number | null>(null)
  const { k, y } = layout.lever
  const travel = 74 * k
  const place = at ?? (home ? 1 : 0)
  const flip = (to: 'away' | 'home') => {
    if (to === state.switchPos) return
    navigator.vibrate?.(8)
    dispatch({ type: 'FLIP_SWITCH', to })
  }
  return (
    <div className="lever-wrap mono" style={{ left: layout.cx, top: y, '--k': k } as React.CSSProperties}>
      <span className="plate" data-on={!home}>Guest</span>
      <button type="button" className="housing" data-testid="switch-lever" role="switch" aria-checked={home} data-state={state.switchPos}
        aria-label="Hosting at home" data-dragging={at !== null}
        onKeyDown={(e) => {
          swallow.current = false
          // The browser clicks a button again on every repeat of a held Enter.
          if (e.repeat && e.key === 'Enter') e.preventDefault()
        }}
        onPointerDown={(e) => { swallow.current = false; drag.current = { x: e.clientX, from: home ? 1 : 0, moved: false }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const dx = e.clientX - d.x
          if (Math.abs(dx) > 4) d.moved = true
          if (d.moved) setAt(Math.min(1, Math.max(0, d.from + dx / travel)))
        }}
        onPointerUp={() => {
          if (drag.current?.moved && at !== null) { swallow.current = true; flip(at > 0.5 ? 'home' : 'away') }
          drag.current = null
          setAt(null)
        }}
        onPointerCancel={() => { drag.current = null; setAt(null) }}
        onClick={() => {
          if (swallow.current) { swallow.current = false; return }
          flip(home ? 'away' : 'home')
        }}>
        <span className="slot" /><span className="detent detent-l" /><span className="detent detent-r" />
        <span className="thumb" style={{ transform: `translateX(${place * travel}px)` }}><i className="led" data-on={home} /></span>
      </button>
      <span className="plate" data-on={home}>Host</span>
    </div>
  )
}
