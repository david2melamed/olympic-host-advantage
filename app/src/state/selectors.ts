import type {
  Delegation, Game, GameId, LuckSlice, Medal, MedalCounts, OlympicsData, Season, SliceKey, Snapshot, Unit, Verdict,
} from '../types/olympics.ts'
import type { AppState } from './machine.ts'

export const METALS = ['gold', 'silver', 'bronze'] as const
export type Metal = (typeof METALS)[number]
const EPS = 1e-9

export type Values = MedalCounts
export type Outcome = 'more' | 'same' | 'fewer' | 'no-baseline'

const read = (s: Snapshot, unit: Unit): Values => (unit === 'share' ? s.sharePct : s.medals)
const map = (f: (m: Medal) => number): Values => ({ gold: f('gold'), silver: f('silver'), bronze: f('bronze'), total: f('total') })
const mean = (a: Values, b: Values): Values => map((m) => (a[m] + b[m]) / 2)

type Filters = Pick<AppState, 'season' | 'anomalies' | 'baseline' | 'metric' | 'unit'>

export const sliceKey = (f: Filters, metric: Medal = f.metric): SliceKey =>
  `${f.season}|${f.anomalies}|${f.baseline}|${metric}|${f.unit}`

export function selectSlice(d: OlympicsData, f: Filters, metric?: Medal): LuckSlice {
  return d.luck.slices[sliceKey(f, metric)]
}

export function gameById(d: OlympicsData, id: GameId): Game {
  const g = d.games.find((x) => x.id === id)
  if (!g) throw new Error(`Unknown game ${id}`)
  return g
}

/** What this host is compared with. Null when that comparison does not exist. */
export function baselineValues(g: Game, f: Pick<Filters, 'baseline' | 'unit'>): Values | null {
  if (!g.baselineBefore) return null
  const before = read(g.baselineBefore, f.unit)
  if (f.baseline === 'prev') return before
  return g.baselineAfter ? mean(before, read(g.baselineAfter, f.unit)) : null
}

export function isCounted(g: Game, f: Filters): boolean {
  return (f.season === 'all' || g.season === f.season) &&
    !(f.anomalies === 'exclude' && g.excludedWhenClean) && baselineValues(g, f) !== null
}

export function outcomeOf(before: number | null, home: number): Outcome {
  if (before === null) return 'no-baseline'
  const d = home - before
  return d > EPS ? 'more' : d < -EPS ? 'fewer' : 'same'
}

export interface Tally { more: number; same: number; fewer: number; n: number }

export function tally(games: readonly Game[], f: Filters, since = 0): Tally {
  const t: Tally = { more: 0, same: 0, fewer: 0, n: 0 }
  for (const g of games) {
    if (g.year < since || !isCounted(g, f)) continue
    const b = baselineValues(g, f)
    if (!b) continue
    const o = outcomeOf(b[f.metric], read(g.home, f.unit)[f.metric])
    if (o === 'no-baseline') continue
    t[o]++
    t.n++
  }
  return t
}

export interface SwitchView {
  title: string
  away: Values | null
  home: Values
  /** What the right plinth carries for the current lever position. */
  shown: Values | null
  averaged: boolean
  awayYears: string
  homeYears: string
  substituted: boolean
  counted: boolean
  game: Game | null
}

export const usaGames = (d: OlympicsData): Game[] => d.games.filter((g) => g.noc === 'USA')

export function selectSwitchView(d: OlympicsData, s: AppState): SwitchView {
  const finish = (v: Omit<SwitchView, 'shown'>): SwitchView => ({ ...v, shown: s.switchPos === 'home' ? v.home : v.away })
  if (s.scope === 'all') {
    return finish({
      title: 'All 55 hosts', averaged: true, awayYears: '', homeYears: '', substituted: false, counted: true, game: null,
      away: map((m) => selectSlice(d, s, m).baselineMean),
      home: map((m) => selectSlice(d, s, m).homeMean),
    })
  }
  if (s.scope === 'usa') {
    const list = usaGames(d)
    const average = (pick: (g: Game) => Values) => map((m) => list.reduce((sum, g) => sum + pick(g)[m], 0) / list.length)
    return finish({
      title: `USA \u00b7 ${list.length} hostings`, averaged: true, awayYears: '', homeYears: '', substituted: false, counted: true, game: null,
      away: average((g) => baselineValues(g, s) ?? read(g.home, s.unit)),
      home: average((g) => read(g.home, s.unit)),
    })
  }
  const g = gameById(d, s.gameId)
  const both = s.baseline === 'surrounding' && g.baselineAfter !== null
  const away = baselineValues(g, s) ?? baselineValues(g, { ...s, baseline: 'prev' })
  return finish({
    title: `${g.city} ${g.year}`, averaged: false, game: g, counted: isCounted(g, s), away, home: read(g.home, s.unit),
    awayYears: !g.baselineBefore ? '' : both ? `${g.baselineBefore.year} + ${g.baselineAfter?.year}` : String(g.baselineBefore.year),
    homeYears: String(g.year),
    substituted: g.before?.competed === false || (both && g.after?.competed === false),
  })
}

export type StepState = 'value' | 'absent' | 'none-before' | 'not-yet'
export interface PodiumStep { id: 'before' | 'home' | 'after'; state: StepState; year: number | null; values: Values | null }

export function selectPodiumView(d: OlympicsData, s: Pick<AppState, 'gameId' | 'unit'>): PodiumStep[] {
  const g = gameById(d, s.gameId)
  const step = (id: PodiumStep['id'], snap: Snapshot | null, missing: StepState): PodiumStep =>
    !snap ? { id, state: missing, year: null, values: null }
      : !snap.competed ? { id, state: 'absent', year: snap.year, values: null }
        : { id, state: 'value', year: snap.year, values: read(snap, s.unit) }
  return [step('before', g.before, 'none-before'), step('home', g.home, 'value'), step('after', g.after, 'not-yet')]
}

export type WallSort = 'year' | 'lift' | 'country'
export interface WallTile { game: Game; before: number | null; home: number; outcome: Outcome; counted: boolean }

const chronological = (a: Game, b: Game) => a.year - b.year || (a.season === b.season ? 0 : a.season === 'winter' ? -1 : 1)
export const timeline = (d: OlympicsData): Game[] => [...d.games].sort(chronological)

export function selectWall(d: OlympicsData, f: Filters, sort: WallSort = 'year'): WallTile[] {
  const tiles = timeline(d).map((game): WallTile => {
    const before = baselineValues(game, f)?.[f.metric] ?? null
    const home = read(game.home, f.unit)[f.metric]
    return { game, before, home, outcome: outcomeOf(before, home), counted: isCounted(game, f) }
  })
  const lift = (t: WallTile) => (t.before === null ? -Infinity : t.home - t.before)
  if (sort === 'lift') tiles.sort((a, b) => lift(b) - lift(a))
  if (sort === 'country') tiles.sort((a, b) => a.game.country.localeCompare(b.game.country))
  return tiles
}

/** Replays one of the 64 stored shuffles and counts how many hosts "won" by chance. */
export function sampleWins(d: OlympicsData, f: Filters, sampleIndex: number): number {
  const row = d.luck.samples[f.baseline][sampleIndex]
  if (!row) throw new Error(`No sample ${sampleIndex}`)
  let wins = 0
  for (const g of d.games) {
    if (!isCounted(g, f) || !g.baselineBefore) continue
    const home = read(g.home, f.unit)[f.metric]
    const before = read(g.baselineBefore, f.unit)[f.metric]
    const flip = Number(row[g.index])
    if (f.baseline === 'prev') {
      if ((home - before) * (1 - 2 * flip) > EPS) wins++
    } else if (g.baselineAfter) {
      const x = [home, before, read(g.baselineAfter, f.unit)[f.metric]]
      const h = x[flip] ?? 0
      if (h - (x.reduce((a, b) => a + b, 0) - h) / 2 > EPS) wins++
    }
  }
  return wins
}

export interface GroupChange { away: number; home: number; awayHost: number; awayAwarded: number; homeHost: number; homeAwarded: number }
export interface GroupAverage { medianPp: number; up: number; hosts: number }
export type JudgeReason = 'all-hosts' | 'no-split' | 'no-before'
export type JudgeView =
  | { kind: 'game'; game: Game; awayYear: number; judged: GroupChange; timed: GroupChange }
  | { kind: 'average'; reason: JudgeReason; season: Season; game: Game | null; judged: GroupAverage; timed: GroupAverage }

export const EXAMPLE_GAME: GameId = '2008-summer'

export function selectJudgeView(d: OlympicsData, s: Pick<AppState, 'scope' | 'gameId' | 'season'>): JudgeView {
  const game = s.scope === 'game' ? gameById(d, s.gameId) : null
  const before = game?.baselineBefore ?? null
  const a = before?.sportSplit
  const h = game?.home.sportSplit
  if (game && before && a && h) {
    const change = (k: 'judged' | 'timed'): GroupChange => ({
      away: (100 * a[k].host) / a[k].awarded, home: (100 * h[k].host) / h[k].awarded,
      awayHost: a[k].host, awayAwarded: a[k].awarded, homeHost: h[k].host, homeAwarded: h[k].awarded,
    })
    return { kind: 'game', game, awayYear: before.year, judged: change('judged'), timed: change('timed') }
  }
  const season: Season = s.season !== 'all' ? s.season : (game?.season ?? 'summer')
  const sum = d.judgedVsTimed[season]
  const avg = (k: 'judged' | 'timed'): GroupAverage => ({ medianPp: sum[k].medianSharePp, up: sum[k].up, hosts: sum[k].hosts })
  return { kind: 'average', reason: !game ? 'all-hosts' : before ? 'no-split' : 'no-before', season, game, judged: avg('judged'), timed: avg('timed') }
}

/** Whether the view on screen has a lever. The Judge averages compare no two Games, so they have none. */
export const hasLever = (d: OlympicsData, s: Pick<AppState, 'mode' | 'scope' | 'gameId' | 'season'>): boolean =>
  s.mode === 'switch' || (s.mode === 'judge' && selectJudgeView(d, s).kind === 'game')

export type TeamView =
  | { state: 'value'; kind: 'game'; before: number; home: number }
  | { state: 'value'; kind: 'average'; ratio: number; hosts: number; bigger: number }
  | { state: 'missing' }

export function selectDelegation(d: OlympicsData, v: JudgeView): TeamView {
  if (v.kind === 'game') {
    const b: Delegation | null | undefined = v.game.baselineBefore?.delegation
    const h = v.game.home.delegation
    return b && h ? { state: 'value', kind: 'game', before: b.athletes, home: h.athletes } : { state: 'missing' }
  }
  const t = d.delegation[v.season]
  return { state: 'value', kind: 'average', ratio: t.medianRatio, hosts: t.hosts, bigger: t.biggerAtHome }
}

export interface Badge { word: 'YES' | 'MIXED'; more: number; n: number }
/** The header badge: the same comparison as the page, for hosts since 1992. */
export function selectBadge(d: OlympicsData, f: Filters): Badge {
  const t = tally(d.games, f, 1992)
  return { word: t.n > 0 && t.more / t.n >= 2 / 3 ? 'YES' : 'MIXED', more: t.more, n: t.n }
}

export const VERDICT_COPY: Record<Verdict, string> = {
  'not-luck': 'Almost certainly not luck.',
  'probably-not-luck': 'Probably not luck.',
  'could-be-luck': 'This one could be luck.',
}

const SHORT_CITY: Record<string, string> = {
  'Garmisch-Partenkirchen': 'Garmisch', "Cortina d'Ampezzo": 'Cortina', 'Milano Cortina': 'Milano', 'Los Angeles': 'L.A.',
  'Rio de Janeiro': 'Rio', 'Salt Lake City': 'Salt Lake', 'Mexico City': 'Mexico', 'Squaw Valley': 'Squaw Vly', 'Albertville': 'Albertv.',
  'Lillehammer': 'Lilleh.', 'Pyeongchang': 'Pyeongch.', 'Lake Placid': 'L. Placid',
}
export const shortCity = (city: string): string => SHORT_CITY[city] ?? city
export const shortYear = (y: number): string => `\u2019${String(y % 100).padStart(2, '0')}`
export const shortTitle = (g: Game): string => `${g.city === 'Milano Cortina' ? 'Milano' : shortCity(g.city)} ${g.year}`
