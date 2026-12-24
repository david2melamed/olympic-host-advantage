import type { CSSProperties, ReactNode } from 'react'
import { fmt, liftTag, type Lift } from '../copy/sentences.ts'
import {
  gameById, METALS, sampleWins, selectJudgeView, selectPodiumView, selectSlice, selectSwitchView, selectWall, shortCity, shortYear,
  timeline, VERDICT_COPY, type GroupAverage, type GroupChange, type Values,
} from '../state/selectors.ts'
import { FRONT, PLINTH, project } from '../stage/layout.ts'
import { wallCell, type StageSpec } from '../stage/spec.ts'
import { Dot, Icon, Num, useApp } from './bits.tsx'
import { Lever } from './Lever.tsx'

function Tag({ lift, quiet }: { lift: Lift; quiet?: boolean }) {
  return (
    <span className="lift mono" data-direction={quiet ? 'none' : lift.direction} key={lift.text}>
      {lift.direction !== 'none' && !quiet && <Icon name={lift.direction} size={11} />}{lift.text}
    </span>
  )
}

/** Plaque under a plinth: type on limestone, no box. */
function Anno({ x, width, children, ...rest }: { x: number; width: number; children: ReactNode } & Record<`data-${string}`, string | number | boolean | undefined>) {
  const { layout: l } = useApp()
  return <div className="anno" style={{ left: l.cx + x * l.S, top: l.annoTop, width: width * l.S } as CSSProperties} {...rest}>{children}</div>
}

const LABEL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' } as const

function Readout({ values, averaged, strong }: { values: Values; averaged: boolean; strong: boolean }) {
  const { state, layout } = useApp()
  const f = (v: number) => fmt(v, state.unit, averaged)
  const total = averaged ? 'Total avg' : 'Total'
  if (layout.mobile) {
    const big = state.metric
    const rest = ([...METALS, 'total'] as const).filter((m) => m !== big)
    return (
      <div className="readout-m num" data-strong={strong}>
        <p className="big"><Dot metal={big} size={8} /><b><Num value={values[big]} format={f} /></b><span>{big === 'total' ? 'medals' : big}</span></p>
        <p className="mono small">{rest.map((m) => <span key={m}>{m === 'total' ? 'All' : LABEL[m].charAt(0)} {f(values[m])}</span>)}</p>
      </div>
    )
  }
  return (
    <div className="readout num" data-strong={strong}>
      {METALS.map((m) => (
        <div key={m} className="cell" data-picked={state.metric === m}>
          <span className="v"><Num value={values[m]} format={f} /></span>
          <span className="mono label-xs"><Dot metal={m} size={7} />{LABEL[m]}</span>
        </div>
      ))}
      <div className="cell cell-total" data-picked={state.metric === 'total'}>
        <span className="v"><Num value={values.total} format={f} /></span>
        <span className="mono label-xs">{total}</span>
      </div>
    </div>
  )
}

function DiscNote({ spec }: { spec: StageSpec }) {
  const { state } = useApp()
  if (state.mode === 'switch' || state.mode === 'podium') {
    if (state.unit === 'share') return <p className="mono disc-note">1 disc = {spec.perDisc}%</p>
    return spec.perDisc > 1 ? <p className="mono disc-note">1 disc = {spec.perDisc}</p> : null
  }
  if (state.mode === 'luck') return <p className="mono disc-note">1 disc = 1 host</p>
  if (state.mode === 'judge') return <p className="mono disc-note">1 disc = {spec.perDisc}{selectorsAverage(spec) ? ' points' : '%'}</p>
  return null
}
const selectorsAverage = (spec: StageSpec) => spec.perDisc < 1

function SwitchAnnos({ spec }: { spec: StageSpec }) {
  const { data, state, layout } = useApp()
  const v = selectSwitchView(data, state)
  const half = (PLINTH.width + PLINTH.gap) / 2
  const home = state.switchPos === 'home'
  const m = state.metric
  const years = (y: string) => (y ? ` \u00b7 ${y}` : '')
  return (
    <>
      <Anno x={-half} width={PLINTH.width} data-testid="switch-value-away" data-value={v.away ? v.away[m] : ''} data-year={v.awayYears} data-substituted={v.substituted}>
        <p className="kicker mono"><Icon name="plane" />{layout.mobile ? `Away${years(v.awayYears)}` : `Normal Games (away)${years(v.awayYears)}`}</p>
        {v.away ? <Readout values={v.away} averaged={v.averaged} strong={false} /> : <p className="none mono">First Games</p>}
        {state.scope === 'usa' && <p className="mono disc-note">{v.title}</p>}
        {state.scope !== 'usa' && <DiscNote spec={spec} />}
      </Anno>
      <Anno x={half} width={PLINTH.width} data-testid="switch-value-home" data-value={v.home[m]} data-year={v.homeYears} data-substituted={false}>
        <p className="kicker kicker-host mono"><Icon name={home ? 'house' : 'plane'} />{home ? (layout.mobile ? `At home${years(v.homeYears)}` : `Hosting at home${years(v.homeYears)}`) : 'Not hosting'}</p>
        {v.shown ? <Readout values={v.shown} averaged={v.averaged} strong /> : <p className="none mono">Nothing to copy</p>}
        {home ? <Tag lift={liftTag(v.away?.[m] ?? null, v.home[m], m, state.unit)} /> : <Tag quiet lift={{ text: 'SAME AS AWAY', direction: 'none' }} />}
      </Anno>
      <Lever />
    </>
  )
}

function SplitFlap() {
  const { data, state, layout } = useApp()
  const g = gameById(data, state.gameId)
  const city = g.city.toUpperCase()
  const year = String(g.year)
  const room = layout.mobile ? layout.w - 32 : Math.min(760, layout.w - 760)
  const size = Math.min(layout.mobile ? 26 : 34, room / (city.length + year.length + 1.2))
  const flaps = (text: string, from: number) => [...text].map((ch, i) => (
    <span key={`${from + i}-${ch}`} className={ch === ' ' ? 'flap flap-gap' : 'flap'} style={{ animationDelay: `${Math.min((from + i) * 30, 400)}ms` }}>{ch}</span>
  ))
  return (
    <div className="flapboard" style={{ top: layout.top, left: layout.cx, '--flap': `${size}px` } as CSSProperties} role="img" aria-label={`${g.city} ${g.year}, ${g.country}`}>
      <div className="flaps" aria-hidden><span className="flap-word">{flaps(city, 0)}</span><span className="flap-word">{flaps(year, city.length)}</span></div>
      <p className="mono meta" aria-hidden>{g.country} · {g.season}</p>
    </div>
  )
}

function PodiumAnnos({ spec }: { spec: StageSpec }) {
  const { data, state, layout: l } = useApp()
  const steps = selectPodiumView(data, state)
  const [before, home, after] = steps
  const m = state.metric
  const gapTag = (i: 0 | 1, a: Values | null | undefined, b: Values | null | undefined) => {
    const p = spec.plinths[i]
    if (!a || !b || !p) return null
    const d = b[m] - a[m]
    const noun = m === 'total' ? 'medals' : m
    return (
      <span className="lift gap-tag mono" data-direction={d > 0 ? 'up' : d < 0 ? 'down' : 'none'} style={{ left: l.cx + (p.x + p.width / 2 + PLINTH.gap / 2) * l.S, top: l.annoTop + (l.mobile ? 50 : 66) }}>
        {Math.abs(d) < 1e-9 ? 'Same' : `${d > 0 ? '+' : '\u2212'}${fmt(Math.abs(d), state.unit)}`}{l.mobile ? '' : ` ${noun}`}
      </span>
    )
  }
  const NONE = { absent: 'Didn\u2019t compete', 'none-before': 'First Games', 'not-yet': 'No Games yet', value: '' } as const
  return (
    <>
      <SplitFlap />
      {steps.map((step, i) => {
        const p = spec.plinths[i]
        if (!p) return null
        return (
          <Anno key={step.id} x={p.x} width={p.width} data-testid={`podium-${step.id}`} data-state={step.state} data-value={step.values ? step.values[m] : ''} data-year={step.year ?? ''}>
            <p className={`kicker mono ${step.id === 'home' ? 'kicker-host' : ''}`}>{step.id}{step.year ? ` \u00b7 ${step.year}` : ''}</p>
            {step.values
              ? l.mobile
                ? <p className="podium-m num" data-strong={step.id === 'home'}><Dot metal={m} size={7} /><b>{fmt(step.values[m], state.unit)}</b></p>
                : <Readout values={step.values} averaged={false} strong={step.id === 'home'} />
              : <p className="none mono">{NONE[step.state]}</p>}
          </Anno>
        )
      })}
      {gapTag(0, before?.values, home?.values)}
      {gapTag(1, home?.values, after?.values)}
      <div className="anno-note" style={{ left: l.cx, top: l.annoTop + (l.mobile ? 58 : 72) }}><DiscNote spec={spec} /></div>
    </>
  )
}

function LuckAnnos({ spec }: { spec: StageSpec }) {
  const { data, state, layout: l } = useApp()
  const x = selectSlice(data, state)
  const half = (PLINTH.width + PLINTH.gap) / 2
  const { luck } = state
  const wins = luck.phase === 'sample' ? sampleWins(data, state, luck.sampleIndex) : null
  const hits = x.wins.atLeastAsExtreme
  const edge = spec.ceiling ? project(l, -3.75, spec.ceiling.y, FRONT) : null
  const big = (v: ReactNode, of: string) => <p className="luck-count num"><b>{v}</b><span>{of}</span></p>
  return (
    <div data-testid="luck-panel" data-state={luck.phase} data-slice={`${state.season}|${state.anomalies}|${state.baseline}|${state.metric}|${state.unit}`}>
      <Anno x={-half} width={PLINTH.width}>
        <p className="kicker mono">{luck.phase === 'revealed' ? 'Luck, 10,000 times' : 'By luck'}</p>
        {luck.phase === 'idle' && big('?', `of ${x.n} hosts`)}
        {wins !== null && luck.phase === 'sample' && (
          <div data-testid="luck-sample" data-index={luck.sampleIndex} data-wins={wins}>
            {big(<Num value={wins} format={String} />, `of ${x.n} hosts`)}
            <p className="mono disc-note">Shuffle {String(luck.taps).padStart(2, '0')}</p>
          </div>
        )}
        {luck.phase === 'revealed' && big(x.wins.maxTrial, 'best shuffle')}
        {luck.phase === 'idle' && <p className="mono disc-note">Press Shuffle Luck</p>}
      </Anno>
      <Anno x={half} width={PLINTH.width}>
        <p className="kicker kicker-host mono">For real</p>
        {big(x.wins.observed, `of ${x.n} hosts`)}
        <DiscNote spec={spec} />
      </Anno>
      {luck.phase === 'revealed' && edge && (
        <>
          <p className="ceiling-label mono label-xs" data-testid="luck-ceiling" data-max-trial={x.wins.maxTrial} data-observed={x.wins.observed} data-at-least={hits} data-verdict={x.verdict}
            style={{ left: edge.x, top: edge.y }}>Luck ceiling · {x.wins.maxTrial}</p>
          <div className="stamp mono" data-verdict={x.verdict} style={l.mobile ? undefined : { left: l.cx + 3.95 * l.S, top: l.top + (l.floorY - l.top) * 0.3 }}>
            <b>{VERDICT_COPY[x.verdict]}</b>
            <span>{hits.toLocaleString('en-US')} of 10,000 shuffles did this well</span>
          </div>
        </>
      )}
    </div>
  )
}

const points = (v: number) => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(1)}`

function JudgeAnnos({ spec }: { spec: StageSpec }) {
  const { data, state, layout: l } = useApp()
  const v = selectJudgeView(data, state)
  const half = (PLINTH.width + PLINTH.gap) / 2
  const home = state.switchPos === 'home'
  const side = (id: 'judged' | 'timed', x: number, g: GroupChange | GroupAverage) => {
    const change = 'away' in g
    return (
      <Anno x={x} width={PLINTH.width} data-testid={`judge-${id}`}
        data-away-share={change ? g.away.toFixed(3) : undefined} data-home-share={change ? g.home.toFixed(3) : undefined} data-median-pp={change ? undefined : g.medianPp}>
        <p className="kicker kicker-host mono"><Icon name={id === 'judged' ? 'paddle' : 'watch'} />{id}</p>
        {change ? (
          <>
            <p className="judge-line num"><span>{g.away.toFixed(1)}%</span><i>→</i><b data-live={home}><Num value={home ? g.home : g.away} format={(n) => `${n.toFixed(1)}%`} /></b></p>
            <p className="mono label-xs">{home ? `${g.homeHost} of ${g.homeAwarded} medals` : `${g.awayHost} of ${g.awayAwarded} medals`}</p>
            {home ? <Tag lift={{ text: `${points(g.home - g.away)} points`, direction: g.home > g.away ? 'up' : 'down' }} /> : <Tag quiet lift={{ text: 'SAME AS AWAY', direction: 'none' }} />}
          </>
        ) : (
          <>
            <p className="judge-line num"><b data-live="true">{points(g.medianPp)}</b><span>points</span></p>
            <p className="mono label-xs">Up for {g.up} of {g.hosts} hosts</p>
            {id === 'timed' ? null : <span className="tag-space" />}
          </>
        )}
      </Anno>
    )
  }
  return (
    <section data-testid="judge-view" data-kind={v.kind} data-reason={v.kind === 'average' ? v.reason : ''} aria-label="Judge vs. Stopwatch: share of medals in judged and timed sports">
      {side('judged', -half, v.judged)}
      {side('timed', half, v.timed)}
      {v.kind === 'game' && (
        <>
          {[-half, half].flatMap((x) => ([[-0.72, String(v.awayYear)], [0.72, home ? String(v.game.year) : 'Guest']] as const).map(([dx, text]) => {
            const p = project(l, x + dx, PLINTH.low, FRONT)
            return <span key={`${x}${dx}`} className="engraved mono" style={{ left: p.x, top: p.y + (l.mobile ? 6 : 12) }}>{text}</span>
          }))}
          <Lever />
        </>
      )}
      {!l.mobile && <div className="anno-note" style={{ left: l.cx, top: l.annoTop + 92 }}><DiscNote spec={spec} /></div>}
    </section>
  )
}

function Wall() {
  const { data, state, dispatch, layout: l, sort } = useApp()
  const tiles = selectWall(data, state, sort)
  const at = new Map(tiles.map((t, i) => [t.game.id, { t, i }]))
  const x = selectSlice(data, state)
  const f = (v: number) => (state.unit === 'share' ? `${Math.round(v)}%` : Number.isInteger(v) ? String(v) : v.toFixed(1))
  return (
    <div data-testid="wall-grid" data-counted={x.n} data-more={x.more} data-same={x.same} data-fewer={x.fewer} role="group" aria-label="55-Host Wall">
      {timeline(data).map((g) => {
        const hit = at.get(g.id)
        if (!hit) return null
        const { t, i } = hit
        const c = wallCell(l, i)
        const words = t.before === null ? `${f(t.home)} at home, nothing to compare` : `${f(t.before)} before, ${f(t.home)} at home`
        return (
          <button key={g.id} type="button" className="tile" data-testid={`wall-tile-${g.id}`} data-outcome={t.outcome} data-counted={t.counted}
            data-before={t.before ?? ''} data-home={t.home}
            style={{ transform: `translate(${c.left}px, ${c.top}px)`, width: c.w, height: c.h, ['--label' as string]: `${c.label}px` }} onClick={() => dispatch({ type: 'OPEN_FROM_WALL', gameId: g.id })}>
            <span className="tile-label" style={{ height: c.label }}>
              <span className="tile-nums num" aria-hidden="true"><i>{t.before === null ? '–' : f(t.before)}</i><b>{f(t.home)}</b></span>
              <span className="mono tile-name">{l.mobile ? g.noc : shortCity(g.city)} {shortYear(g.year)}</span>
            </span>
            <span className="sr-only">{`, ${g.city} ${g.year}, ${g.country}: ${words}${t.counted ? '' : ', not counted'}`}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Overlay({ spec }: { spec: StageSpec }) {
  const { state, layout: l } = useApp()
  return (
    <>
      {state.mode === 'switch' && <SwitchAnnos spec={spec} />}
      {state.mode === 'podium' && <PodiumAnnos spec={spec} />}
      {state.mode === 'luck' && <LuckAnnos spec={spec} />}
      {state.mode === 'judge' && <JudgeAnnos spec={spec} />}
      {state.mode === 'wall' && <Wall />}
      {spec.markers.map((m) => {
        const p = project(l, m.x, m.y, 0)
        return <span key={m.id} className={`marker marker-${m.kind} mono`} style={{ left: p.x, top: p.y }}>{m.text}</span>
      })}
    </>
  )
}
