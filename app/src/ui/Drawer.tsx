import { useEffect, useRef, type ReactNode } from 'react'
import { infer } from '../data/inference.ts'
import { baselineValues, isCounted, selectSlice, VERDICT_COPY } from '../state/selectors.ts'
import { Icon, trapTab, useApp } from './bits.tsx'

/** Never prints zero: a p-value has a floor set by how it was computed. */
const pText = (p: number) => (p < 0.0001 ? p.toExponential(1).replace('e-', ' × 10^\u2212') : p.toFixed(4))
const Row = ({ k, children }: { k: string; children: ReactNode }) => <tr><th scope="row">{k}</th><td className="num">{children}</td></tr>

export function Drawer() {
  const { data, state, dispatch } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    ref.current?.focus()
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus() }
  }, [])
  const x = selectSlice(data, state)
  const share = state.unit === 'share'
  const f = (v: number) => `${v.toFixed(2)}${share ? '%' : ''}`
  const diffs = data.games.flatMap((g) => {
    const b = isCounted(g, state) ? baselineValues(g, state) : null
    return b ? [(share ? g.home.sharePct : g.home.medals)[state.metric] - b[state.metric]] : []
  })
  const t = infer(diffs)
  const close = () => dispatch({ type: 'TOGGLE_DETAILS' })
  const pick = [
    state.metric === 'total' ? 'all medals' : state.metric, share ? 'share of medals' : 'medal count',
    state.season === 'all' ? 'Summer and Winter' : state.season === 'summer' ? 'Summer' : 'Winter',
    state.baseline === 'prev' ? 'home vs the Games before' : 'home vs the Games before and after',
    state.anomalies === 'exclude' ? 'without 1904, 1980 and 1984 Summer' : 'every host',
  ].join(' · ')
  return (
    <>
      <div className="scrim" onClick={close} aria-hidden />
      <div ref={ref} className="drawer" data-testid="details-drawer" data-state="open" role="dialog" aria-modal="true" aria-label="The numbers" tabIndex={-1} onKeyDown={trapTab}>
        <div className="sheet-head"><h2>The numbers</h2><button type="button" className="round" aria-label="Close" onClick={close}><Icon name="close" size={15} /></button></div>
        <p className="nerd-note">{pick}</p>
        <h3 className="mono meta">Hosts</h3>
        <table><tbody>
          <Row k="More / same / fewer at home">{x.more} / {x.same} / {x.fewer} of {x.n}</Row>
          <Row k="Mean before → home">{f(x.baselineMean)} → {f(x.homeMean)}</Row>
          <Row k="Mean lift">{f(x.lift.observed)}</Row>
        </tbody></table>
        <h3 className="mono meta">10,000 shuffles · {VERDICT_COPY[x.verdict]}</h3>
        <table>
          <thead><tr><td /><th scope="col">Hosts up</th><th scope="col">Mean lift</th></tr></thead>
          <tbody>
            {([
              ['Real result', (s) => s.observed], ['Best shuffle', (s) => s.maxTrial], ['Typical shuffle', (s) => s.percentiles.p50],
              ['99.9% of shuffles below', (s) => s.percentiles.p99_9],
            ] as [string, (s: typeof x.wins) => number][]).map(([k, get]) => <tr key={k}><th scope="row">{k}</th><td className="num">{get(x.wins)}</td><td className="num">{f(get(x.lift))}</td></tr>)}
            <tr><th scope="row">Shuffles this good</th><td className="num">{x.wins.atLeastAsExtreme.toLocaleString('en-US')}</td><td className="num">{x.lift.atLeastAsExtreme.toLocaleString('en-US')}</td></tr>
            <tr><th scope="row">One-sided p, (b + 1) / 10,001</th><td className="num">{x.wins.p.toFixed(4)}</td><td className="num">{x.lift.p.toFixed(4)}</td></tr>
          </tbody>
        </table>
        <p className="nerd-note">Each shuffle swaps the “home” label among a country’s own Games. The slices overlap and are not corrected for multiple comparisons; the default gold count is the main test.</p>
        <h3 className="mono meta">Classical tests, two-sided</h3>
        <table><tbody>
          <Row k={`Paired t, df ${t.n - 1}`}>t = {t.t.toFixed(2)}, p = {pText(t.tP)}</Row>
          <Row k="95% CI of the lift">{f(t.ci[0])} to {f(t.ci[1])}</Row>
          <Row k="Cohen’s dz">{t.dz.toFixed(2)}</Row>
          <Row k="Wilcoxon signed-rank">p = {pText(t.wilcoxonP)}</Row>
          <Row k="Sign test">p = {pText(t.signP)}</Row>
        </tbody></table>
        <h3 className="mono meta">What published studies say</h3>
        <ul className="findings">{data.findings.map((x) => <li key={x.id}>{x.claim} <cite>{x.url.startsWith('http') ? <a href={x.url} target="_blank" rel="noreferrer">{x.citation}</a> : x.citation}</cite></li>)}</ul>
        <h3 className="mono meta">Sources · data as of {data.dataDate}</h3>
        <ul className="findings">{data.sources.filter((s) => s.url.startsWith('http')).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul>
      </div>
    </>
  )
}
