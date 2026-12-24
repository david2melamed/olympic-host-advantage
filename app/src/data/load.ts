import type { OlympicsData } from '../types/olympics.ts'

/** Cheap shape check at the boundary. The full contract is checked in tests/data.test.ts. */
export function assertOlympicsData(value: unknown): OlympicsData {
  const d = value as OlympicsData | null
  if (
    !d || d.schemaVersion !== 1 || !Array.isArray(d.games) || d.games.length !== 55 ||
    d.luck?.trials !== 10000 || Object.keys(d.luck.slices ?? {}).length !== 96 ||
    !d.judgedVsTimed?.summer || !d.judgedVsTimed.winter
  ) throw new Error('olympics.json does not match schema version 1')
  return d
}

export async function loadOlympicsData(): Promise<OlympicsData> {
  const response = await fetch(import.meta.env.BASE_URL + 'data/olympics.json')
  if (!response.ok) throw new Error(`olympics.json: HTTP ${response.status}`)
  return assertOlympicsData(await response.json())
}
