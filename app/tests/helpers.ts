import { readFileSync } from 'node:fs'
import { assertOlympicsData } from '../src/data/load.ts'
import { DEFAULT_STATE, type AppState } from '../src/state/machine.ts'
import type { SliceKey } from '../src/types/olympics.ts'

export const data = assertOlympicsData(JSON.parse(readFileSync(new URL('../public/data/olympics.json', import.meta.url), 'utf8')))
export const state = (patch: Partial<AppState> = {}): AppState => ({ ...DEFAULT_STATE, ...patch })
export const SLICES = (Object.keys(data.luck.slices) as SliceKey[]).map((key) => {
  const [season, anomalies, baseline, metric, unit] = key.split('|')
  return { key, state: state({ season, anomalies, baseline, metric, unit } as Partial<AppState>) }
})
