import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { RendererPref } from '../state/machine.ts'
import { Stage2D } from '../stage2d/Stage2D.tsx'
import { runtime } from '../testing/testApi.ts'
import { hasWebGL2, usePrefersReducedMotion } from '../ui/env.ts'
import { clink } from '../ui/sound.ts'
import type { Layout } from './layout.ts'
import type { StageSpec } from './spec.ts'

// Only this import pulls in three.js, and it only runs when the 3D stage is chosen.
const Canvas3D = lazy(() => import('../stage3d/Canvas3D.tsx'))

class Boundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

type Problem = 'unsupported' | 'context-lost' | 'error'
const NOTICE: Record<Problem, string> = {
  unsupported: 'Flat view: this device has no 3D',
  'context-lost': 'Flat view: 3D stopped',
  error: 'Flat view: 3D did not load',
}
const land = () => { if (runtime.state?.muted === false) clink() }
const CAMERA = { switch: 'instrument', podium: 'podium', luck: 'ceiling', wall: 'wall', judge: 'arena' } as const

export function Stage({ spec, layout, pref, label, dim }: { spec: StageSpec; layout: Layout; pref: RendererPref; label: string; dim: boolean }) {
  const reduced = usePrefersReducedMotion()
  const [problem, setProblem] = useState<Problem | null>(() => (pref !== '2d' && !hasWebGL2() ? 'unsupported' : null))
  const [ready, setReady] = useState(false)
  const [settled, setSettled] = useState(false)
  // After a lost context the canvas stays mounted for two seconds in case the browser restores it.
  const [canvasAlive, setCanvasAlive] = useState(true)
  const losses = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const fader = useRef<HTMLDivElement>(null)

  const flat = pref === '2d' || problem !== null
  runtime.renderer = flat ? '2d' : 'webgl'

  const lost = useCallback(() => {
    losses.current++
    setProblem('context-lost')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCanvasAlive(false), 2000)
  }, [])
  const restored = useCallback(() => {
    if (losses.current > 1) return
    clearTimeout(timer.current)
    setProblem(null)
  }, [])
  const failed = useCallback(() => { setProblem('error'); setCanvasAlive(false) }, [])
  const onReady = useCallback(() => setReady(true), [])
  const flatSettled = useCallback((v: boolean) => { if (runtime.renderer === '2d') setSettled(v) }, [])
  const deepSettled = useCallback((v: boolean) => { if (runtime.renderer === 'webgl') setSettled(v) }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const mode = spec.mode
  useEffect(() => {
    if (!reduced) fader.current?.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  }, [mode, reduced])

  return (
    <div data-testid="stage" data-renderer={flat ? '2d' : 'webgl'} data-state={settled ? 'settled' : 'moving'}
      data-camera={CAMERA[mode]} data-reduced-motion={reduced} className={`stage ${dim ? 'stage-dim' : ''}`}>
      <div ref={fader} className="absolute inset-0">
        {pref !== '2d' && problem !== 'unsupported' && canvasAlive && (
          <div data-testid={flat ? undefined : 'stage-canvas'} aria-hidden className="canvas-holder" data-ready={ready} hidden={flat}>
            <Boundary onFail={failed}>
              <Suspense fallback={null}>
                <Canvas3D spec={spec} layout={layout} reduced={reduced} onLand={land} onReady={onReady} onSettled={deepSettled} onLost={lost} onRestored={restored} />
              </Suspense>
            </Boundary>
          </div>
        )}
        {flat && <Stage2D spec={spec} layout={layout} reduced={reduced} label={label} onSettled={flatSettled} />}
      </div>
      {problem && <p data-testid="renderer-notice" data-reason={problem} className="notice mono">{NOTICE[problem]}</p>}
    </div>
  )
}
