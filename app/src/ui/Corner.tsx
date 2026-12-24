import { anomalySticker } from '../copy/stickers.ts'
import { selectSentence } from '../copy/sentences.ts'
import { EXAMPLE_GAME, gameById, isCounted, selectDelegation, selectJudgeView, selectSlice } from '../state/selectors.ts'
import { Icon, useApp } from './bits.tsx'
import { unlockSound } from './sound.ts'

export function MuteToggle() {
  const { state, dispatch } = useApp()
  return (
    <button type="button" className="round round-bare" data-testid="mute-toggle" data-state={state.muted ? 'muted' : 'on'} aria-pressed={!state.muted}
      aria-label="Medal sounds" title={state.muted ? 'Turn medal sounds on' : 'Turn medal sounds off'}
      onClick={() => { if (state.muted) unlockSound(); dispatch({ type: 'TOGGLE_MUTED' }) }}>
      <Icon name={state.muted ? 'muted' : 'sound'} size={17} />
    </button>
  )
}

function JudgeSide() {
  const { data, state, dispatch } = useApp()
  const v = selectJudgeView(data, state)
  const team = selectDelegation(data, v)
  const why = v.kind === 'game' ? null
    : v.reason === 'all-hosts' ? `The middle of ${v.judged.hosts} ${v.season === 'summer' ? 'Summer' : 'Winter'} hosts since 1964.`
      : `No sport-by-sport medals for ${v.game?.city} ${v.game?.year}, so this is the middle of ${v.judged.hosts} ${v.season === 'summer' ? 'Summer' : 'Winter'} hosts.`
  return (
    <>
      {why && <p className="aside-note">{why}</p>}
      {v.kind === 'average' && (
        <button type="button" className="pill pill-line" data-testid="judge-try-example" onClick={() => dispatch({ type: 'SELECT_GAME', gameId: EXAMPLE_GAME })}>Try Beijing 2008</button>
      )}
      <p className="team" data-testid="delegation" data-state={team.state}
        data-before={team.state === 'value' && team.kind === 'game' ? team.before : ''} data-home={team.state === 'value' && team.kind === 'game' ? team.home : ''}>
        <span className="mono label-xs">Team size</span>
        {team.state === 'missing' ? <b>Not known</b>
          : team.kind === 'game' ? <b className="num">{team.before} → {team.home} athletes</b>
            : <b className="num">{team.ratio.toFixed(1)}× bigger at home</b>}
      </p>
    </>
  )
}

/** The answer in words, plus the few plaques that qualify it. */
export function Aside() {
  const { data, state, dispatch, layout } = useApp()
  const { lead, detail } = selectSentence(data, state)
  const single = state.mode === 'podium' || (state.scope === 'game' && (state.mode === 'switch' || state.mode === 'judge'))
  const game = single ? gameById(data, state.gameId) : null
  const counted = !game || state.mode === 'judge' || isCounted(game, state)
  const verdict = state.mode === 'luck' && state.luck.phase === 'revealed' ? selectSlice(data, state).verdict : undefined
  return (
    <div className="aside" data-mode={state.mode}>
      <p className="sentence" data-testid="sentence" aria-live="polite" data-verdict={state.mode === 'luck' ? (verdict ?? selectSlice(data, state).verdict) : undefined}>
        <strong>{lead}</strong>{detail && <> <span>{detail}</span></>}
      </p>
      {state.mode === 'judge' && <JudgeSide />}
      {game && state.mode !== 'judge' && (game.anomalies.length > 0 || !counted) && (
        <ul className="stickers">
          {!counted && <li className="sticker mono" data-testid="not-counted">Not counted here</li>}
          {game.anomalies.map((a) => <li key={a.code} className="sticker mono" data-testid="anomaly-sticker" data-code={a.code} title={a.detail}>{anomalySticker(a)}</li>)}
        </ul>
      )}
      {state.mode === 'wall' && !layout.mobile && <p className="mono label-xs wall-note">Left: before · Right: at home · Each pair has its own scale</p>}
      {(!layout.mobile || state.mode === 'luck') && (
        <button type="button" className="link" data-testid="details-toggle" data-state={state.detailsOpen ? 'open' : 'closed'} aria-haspopup="dialog" aria-expanded={state.detailsOpen}
          onClick={() => dispatch({ type: 'TOGGLE_DETAILS' })}>Show the numbers</button>
      )}
    </div>
  )
}
