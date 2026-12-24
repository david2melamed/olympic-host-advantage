import assert from 'node:assert/strict'
import { test } from 'node:test'
import { liftTag, selectSentence } from '../src/copy/sentences.ts'
import { DEFAULT_STATE, reducer, type AppState } from '../src/state/machine.ts'
import { selectSlice, VERDICT_COPY } from '../src/state/selectors.ts'
import { isNavigation, parseUrl, toSearch } from '../src/state/url.ts'
import { data, SLICES, state } from './helpers.ts'

const ids = new Set<string>(data.games.map((g) => g.id))
const load = (q: string): AppState => ({ ...DEFAULT_STATE, ...parseUrl(q, ids) })

test('URL: round trip, clean default, one bad value never spoils the rest', () => {
  assert.equal(toSearch(DEFAULT_STATE, ''), '')
  assert.equal(toSearch(load('?mode=switch&season=all&metric=gold&pos=home'), '?mode=switch&season=all&metric=gold&pos=home'), '')
  const q = '?mode=podium&season=winter&anomalies=exclude&metric=bronze&unit=share&base=surrounding&pos=away&renderer=2d&game=2008-summer'
  assert.equal(toSearch(load(q), ''), q)
  const bad = load('?mode=nope&game=1897-summer&season=winter&utm_source=x')
  assert.deepEqual([bad.mode, bad.scope, bad.season], ['switch', 'all', 'winter'])
  assert.equal(toSearch(bad, '?mode=nope&game=1897-summer&season=winter&utm_source=x'), '?season=winter&utm_source=x')
  assert.equal(load('?game=usa').scope, 'usa')
  assert.ok(isNavigation('', '?mode=wall') && isNavigation('', '?game=usa') && !isNavigation('', '?season=winter'))
})

test('reducer: filters reset luck, samples advance and wrap, the wall opens at GUEST', () => {
  let s = state({ mode: 'luck' })
  for (let i = 0; i < 65; i++) s = reducer(s, { type: 'SHUFFLE_ONCE' })
  assert.deepEqual(s.luck, { phase: 'sample', sampleIndex: 0, taps: 65 })
  assert.equal(reducer(s, { type: 'REVEAL_ALL' }).luck.phase, 'revealed')
  for (const a of [{ type: 'SET_SEASON', season: 'winter' }, { type: 'SET_METRIC', metric: 'total' }, { type: 'SET_UNIT', unit: 'share' }, { type: 'SET_BASELINE', baseline: 'surrounding' }, { type: 'SET_ANOMALIES', anomalies: 'exclude' }] as const)
    assert.equal(reducer(s, a).luck.phase, 'idle')
  const o = reducer(state({ mode: 'wall' }), { type: 'OPEN_FROM_WALL', gameId: '1976-summer' })
  assert.deepEqual([o.mode, o.scope, o.gameId, o.switchPos], ['switch', 'game', '1976-summer', 'away'])
})

test('the opening flip ends on HOST, whoever ends it', () => {
  const intro = state({ intro: true, switchPos: 'away' })
  assert.equal(toSearch(intro, ''), '')
  for (const a of [{ type: 'FINISH_INTRO' }, { type: 'FLIP_SWITCH' }, { type: 'SET_METRIC', metric: 'silver' }, { type: 'SET_MODE', mode: 'wall' }] as const) {
    const s = reducer(intro, a)
    assert.deepEqual([s.intro, s.switchPos], [false, 'home'], a.type)
  }
})

test('frame 1 is HOST unless a link asks for GUEST', () => {
  assert.equal(DEFAULT_STATE.switchPos, 'home')
  assert.equal(load('').switchPos, 'home')
  assert.equal(load('?pos=away').switchPos, 'away')
  assert.equal(load('?pos=home').switchPos, 'home')
})

test('sentences: every slice states its own counts and an honest verdict', () => {
  for (const { key, state: s } of SLICES) {
    const x = selectSlice(data, s)
    assert.ok(selectSentence(data, { ...s, mode: 'wall' }).lead.includes(`${x.more} of ${x.n} `), key)
    const luck = selectSentence(data, { ...s, mode: 'luck', luck: { phase: 'revealed', taps: 0 } }).lead
    assert.ok(luck.endsWith(VERDICT_COPY[x.verdict]), key)
    assert.equal(luck.includes('never'), x.wins.atLeastAsExtreme === 0, key)
  }
  for (const g of data.games) for (const mode of ['switch', 'podium', 'judge'] as const)
    assert.doesNotMatch(Object.values(selectSentence(data, state({ mode, scope: 'game', gameId: g.id }))).join(' '), /NaN|undefined|null/)
})

test('lift tag', () => {
  assert.equal(liftTag(7.301887, 16.509434, 'gold', 'count').text, '+126% GOLD \u00b7 2.3\u00d7')
  assert.deepEqual(liftTag(10, 6, 'gold', 'count'), { text: '\u221240% GOLD \u00b7 0.6\u00d7', direction: 'down' })
  assert.equal(liftTag(0, 0, 'gold', 'count').text, 'SAME GOLD')
  assert.equal(liftTag(0, 3, 'gold', 'count').text, '+3 GOLD')
})
