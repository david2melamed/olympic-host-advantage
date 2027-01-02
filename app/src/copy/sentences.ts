import type { Medal, OlympicsData, Unit } from '../types/olympics.ts'
import type { AppState } from '../state/machine.ts'
import {
  gameById, sampleWins, selectJudgeView, selectPodiumView, selectSlice, selectSwitchView, VERDICT_COPY,
} from '../state/selectors.ts'

export const fmt = (v: number, unit: Unit, averaged = false): string =>
  unit === 'share' ? `${v.toFixed(1)}%` : averaged ? v.toFixed(1) : Number.isInteger(v) ? String(v) : v.toFixed(1)

/** Short labels for a wall tile. Shares get only the decimals needed to keep a real change from reading as no change. */
export function wallLabels(before: number | null, home: number, unit: Unit): { before: string | null; home: string } {
  let digits = 0
  if (before !== null && Math.abs(home - before) > 1e-9) while (digits < 3 && before.toFixed(digits) === home.toFixed(digits)) digits++
  const f = (v: number) => (unit === 'share' ? `${v.toFixed(digits)}%` : fmt(v, unit))
  return { before: before === null ? null : f(before), home: f(home) }
}

export const medalWord =(m: Medal, n = 2): string => (m === 'total' ? (n === 1 ? 'medal' : 'medals') : m === 'gold' ? (n === 1 ? 'gold' : 'golds') : m)
const metalNoun = (m: Medal) => (m === 'total' ? 'medals' : m)

const OPENING = { 'not-luck': 'Yes.', 'probably-not-luck': 'Probably.', 'could-be-luck': 'Hard to say.' } as const

/** Always the counts of the active slice, so the words can never drift from the filters. */
export function sliceSentence(d: OlympicsData, s: AppState, opening = true): string {
  const x = selectSlice(d, s)
  const who = s.season === 'all' ? 'hosts' : `${s.season === 'summer' ? 'Summer' : 'Winter'} hosts`
  const what = s.unit === 'share' ? `a bigger share of ${s.metric === 'total' ? 'the medals' : s.metric}` : `more ${metalNoun(s.metric)}`
  const base = s.baseline === 'surrounding' ? ' than just before and after' : ''
  const odd = s.anomalies === 'exclude' ? ', leaving out the odd Games' : ''
  return `${opening ? OPENING[x.verdict] + ' ' : ''}${x.more} of ${x.n} ${who} won ${what} at home${base}${odd}.`
}

function podiumSentence(d: OlympicsData, s: AppState): string {
  const g = gameById(d, s.gameId)
  const [b, h, a] = selectPodiumView(d, s)
  const at = (step: typeof b) => step?.values?.[s.metric] ?? null
  const before = at(b)
  const home = at(h) ?? 0
  const after = at(a)
  const rise = before === null ? null : Math.sign(home - before)
  const first = rise === null ? (b?.state === 'absent' ? `Not there in ${b.year}` : 'No Games before this one')
    : rise > 0 ? 'Up at home' : rise < 0 ? 'Down at home' : 'No change at home'
  const then = after === null ? (a?.state === 'absent' ? `then missed ${a.year}` : 'and no Games since')
    : after < home ? (rise !== null && rise > 0 ? 'then back down' : 'then down') : after > home ? 'then up again' : 'then level'
  return `${g.country}: ${first === 'Up at home' ? 'up at home' : first.charAt(0).toLowerCase() + first.slice(1)}, ${then}.`
}

function luckSentence(d: OlympicsData, s: AppState): string {
  const x = selectSlice(d, s)
  if (s.luck.phase === 'idle') return `${x.more} of ${x.n} hosts did better at home. Could luck do that?`
  if (s.luck.phase === 'sample') return `By luck alone: ${sampleWins(d, s, s.luck.sampleIndex)} of ${x.n}. For real: ${x.more}.`
  const hits = x.wins.atLeastAsExtreme
  return hits === 0
    ? `Luck never got to ${x.more}. ${VERDICT_COPY[x.verdict]}`
    : `Luck got to ${x.more} in ${hits.toLocaleString('en-US')} of 10,000 tries. ${VERDICT_COPY[x.verdict]}`
}

function judgeSentence(d: OlympicsData, s: AppState): string {
  const v = selectJudgeView(d, s)
  const [j, t] = v.kind === 'game' ? [v.judged.home - v.judged.away, v.timed.home - v.timed.away] : [v.judged.medianPp, v.timed.medianPp]
  const who = v.kind === 'game' ? `${v.game.country} ${v.game.year}: the` : 'The'
  if (j <= 0 && t <= 0) return `${who} share did not grow at home, judged or timed.`
  return Math.abs(j - t) < 0.05 ? `${who} home boost is the same, judged or timed.`
    : j > t ? `${who} home boost is bigger where judges decide.` : `${who} home boost is bigger against the stopwatch.`
}

/** The one line that answers the question for the current view. */
export function selectSentence(d: OlympicsData, s: AppState): { lead: string; detail: string } {
  if (s.mode === 'podium') return { lead: podiumSentence(d, s), detail: sliceSentence(d, s, false) }
  if (s.mode === 'luck') return { lead: luckSentence(d, s), detail: '' }
  if (s.mode === 'judge') return { lead: judgeSentence(d, s), detail: '' }
  if (s.mode === 'wall' || s.scope === 'all') return { lead: sliceSentence(d, s), detail: '' }
  const v = selectSwitchView(d, s)
  const home = fmt(v.home[s.metric], s.unit, v.averaged)
  const noun = s.unit === 'share' ? `of the ${metalNoun(s.metric)}` : medalWord(s.metric)
  const name = s.scope === 'usa' ? 'USA' : (v.game?.country ?? '')
  const lead = v.away
    ? `${name}: ${fmt(v.away[s.metric], s.unit, v.averaged)} ${s.unit === 'count' && v.away[s.metric] === 1 && !v.averaged ? medalWord(s.metric, 1) : noun} away, ${home} at home.`
    : `${name}: ${home} ${noun} at home. No Games before this one.`
  return { lead, detail: sliceSentence(d, s, false) }
}

export interface Lift { text: string; direction: 'up' | 'down' | 'none' }

export const points = (v: number): string => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(1)}`

/** Change in a share, in points. No change gets no arrow, and a tiny one never prints as 0.0. */
export function pointsTag(away: number, home: number): Lift {
  const d = home - away
  if (Math.abs(d) < 1e-9) return { text: 'SAME SHARE', direction: 'none' }
  return { text: `${Math.abs(d) < 0.05 ? '<0.1' : points(d)} points`, direction: d > 0 ? 'up' : 'down' }
}

export function liftTag(away: number | null, home: number, metric: Medal, unit: Unit): Lift {
  const noun = metric === 'total' ? 'MEDALS' : metric.toUpperCase()
  if (away === null) return { text: 'NOTHING TO COMPARE', direction: 'none' }
  const d = home - away
  if (Math.abs(d) < 1e-9) return { text: `SAME ${noun}`, direction: 'none' }
  const direction = d > 0 ? 'up' : 'down'
  const sign = d > 0 ? '+' : '\u2212'
  if (away === 0) return { text: `${sign}${fmt(Math.abs(d), unit)} ${noun}`, direction }
  return { text: `${sign}${Math.round((100 * Math.abs(d)) / away)}% ${noun} \u00b7 ${(home / away).toFixed(1)}\u00d7`, direction }
}
