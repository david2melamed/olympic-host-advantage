import type { AppState } from '../state/machine.ts'

export interface OlympicsTestApi {
  readonly version: 1
  getState(): Readonly<AppState>
  getRenderer(): 'webgl' | '2d'
  getMedals(): { target: number; settled: number; awake: number }
  isSettled(): boolean
  whenSettled(timeoutMs?: number): Promise<void>
  getFrameStats(): { frames: number; meanMs: number; p95Ms: number; drawCalls: number; triangles: number }
}
declare global {
  interface Window { readonly __OLYMPICS_TEST_API__?: OlympicsTestApi }
}

/** Runtime facts written by the active stage. They are not app state and never cause a render. */
export const runtime = {
  state: null as AppState | null,
  renderer: '2d' as 'webgl' | '2d',
  settled: false,
  medals: () => ({ target: 0, settled: 0, awake: 0 }),
  frames: 0,
  times: new Float32Array(120),
  gpu: () => ({ drawCalls: 0, triangles: 0 }),
}

export function installTestApi(): void {
  if (window.__OLYMPICS_TEST_API__) return
  const api: OlympicsTestApi = Object.freeze({
    version: 1 as const,
    getState() {
      if (!runtime.state) throw new Error('App is not ready')
      return Object.freeze({ ...runtime.state, luck: Object.freeze({ ...runtime.state.luck }) })
    },
    getRenderer: () => runtime.renderer,
    getMedals: () => runtime.medals(),
    isSettled: () => runtime.settled,
    whenSettled: (timeoutMs = 5000) => new Promise<void>((resolve, reject) => {
      const start = performance.now()
      const poll = () => {
        if (runtime.settled) resolve()
        else if (performance.now() - start > timeoutMs) reject(new Error(`Not settled after ${timeoutMs} ms`))
        else setTimeout(poll, 30)
      }
      poll()
    }),
    getFrameStats() {
      const list = [...runtime.times.slice(0, Math.min(runtime.frames, runtime.times.length))].sort((a, b) => a - b)
      const n = list.length
      return {
        frames: runtime.frames,
        meanMs: n ? list.reduce((a, b) => a + b, 0) / n : 0,
        p95Ms: list[Math.floor(n * 0.95)] ?? 0,
        ...(runtime.renderer === 'webgl' ? runtime.gpu() : { drawCalls: 0, triangles: 0 }),
      }
    },
  })
  Object.defineProperty(window, '__OLYMPICS_TEST_API__', { value: api, writable: false, configurable: false })
}
