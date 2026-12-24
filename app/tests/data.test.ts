import assert from 'node:assert/strict'
import { test } from 'node:test'
import { infer } from '../src/data/inference.ts'
import { baselineValues, isCounted, sampleWins, selectBadge, selectDelegation, selectJudgeView, selectPodiumView, selectSlice, selectSwitchView, selectWall, tally } from '../src/state/selectors.ts'
import type { GameId } from '../src/types/olympics.ts'
import { data, SLICES, state } from './helpers.ts'

test('all 96 slices: counts and means recomputed from the games match the file', () => {
  assert.equal(SLICES.length, 96)
  for (const { key, state: s } of SLICES) {
    const x = selectSlice(data, s)
    assert.deepEqual(tally(data.games, s), { more: x.more, same: x.same, fewer: x.fewer, n: x.n }, key)
    assert.equal(x.wins.observed, x.more, key)
    assert.equal(x.wins.hist.counts.reduce((a, b) => a + b, 0), 10000, key)
    assert.equal(x.wins.hist.start + x.wins.hist.step * (x.wins.hist.counts.length - 1), x.wins.maxTrial, `${key}: the pile must reach exactly to the ceiling`)
    assert.equal(selectWall(data, s).filter((t) => t.counted && t.outcome === 'more').length, x.more, key)
  }
})

test('golden values', () => {
  const x = selectSlice(data, state())
  assert.deepEqual([x.more, x.same, x.fewer, x.n, x.wins.maxTrial, x.wins.atLeastAsExtreme], [46, 4, 3, 53, 38, 0])
  assert.deepEqual([x.baselineMean.toFixed(1), x.homeMean.toFixed(1)], ['7.3', '16.5'])
  assert.deepEqual(selectBadge(data, state()), { word: 'YES', more: 19, n: 19 })
  assert.deepEqual(selectBadge(data, state({ metric: 'bronze' })), { word: 'MIXED', more: 9, n: 19 })
  const pill = (gameId: GameId) => { const v = selectSwitchView(data, state({ scope: 'game', gameId })); return [v.away?.gold, v.home.gold] }
  assert.deepEqual(['2024-summer', '2020-summer', '2012-summer', '2008-summer'].map((id) => pill(id as GameId)), [[10, 16], [12, 27], [19, 29], [32, 48]])
})

test('stored shuffles replay to the published win counts', () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => sampleWins(data, state(), i)), [23, 28, 25, 27, 19, 24, 25, 28])
  for (const { key, state: s } of SLICES) {
    const { hist, maxTrial } = selectSlice(data, s).wins
    for (let i = 0; i < 64; i++) {
      const wins = sampleWins(data, s, i)
      assert.ok(wins <= maxTrial && (hist.counts[wins - hist.start] ?? 0) > 0, `${key} sample ${i}: ${wins}`)
    }
  }
})

test('absences, first Games and missing afters are never a zero', () => {
  const steps = (gameId: GameId) => selectPodiumView(data, state({ gameId })).map((p) => p.state)
  assert.deepEqual(steps('1984-summer'), ['absent', 'value', 'value'])
  for (const id of ['1896-summer', '1924-winter'] as GameId[]) assert.equal(steps(id)[0], 'none-before')
  for (const id of ['2024-summer', '2026-winter'] as GameId[]) assert.equal(steps(id)[2], 'not-yet')
  const la = selectSwitchView(data, state({ scope: 'game', gameId: '1984-summer' }))
  assert.deepEqual([la.away?.gold, la.awayYears, la.substituted], [34, '1976', true])
  assert.equal(selectSwitchView(data, state({ scope: 'game', gameId: '1896-summer' })).away, null)
})

test('judge view: real split, or the season average with a reason', () => {
  const bj = selectJudgeView(data, state({ scope: 'game', gameId: '2008-summer' }))
  assert.ok(bj.kind === 'game')
  assert.deepEqual([bj.judged.awayHost, bj.judged.homeHost, bj.judged.homeAwarded], [14, 34, 128])
  assert.equal(selectDelegation(data, bj).state, 'value')
  const paris = selectJudgeView(data, state({ scope: 'game', gameId: '2024-summer' }))
  assert.ok(paris.kind === 'average' && paris.reason === 'no-split' && paris.season === 'summer')
  assert.equal(paris.judged.medianPp, data.judgedVsTimed.summer.judged.medianSharePp)
})

test('classical tests agree with stats_summary.json', () => {
  const s = state()
  const t = infer(data.games.filter((g) => isCounted(g, s)).map((g) => g.home.medals.gold - (baselineValues(g, s)?.gold ?? 0)))
  assert.equal(t.n, 53)
  assert.equal(t.t.toFixed(3), '4.907')
  assert.ok(Math.abs(t.tP - 9.54e-6) < 5e-8)
  assert.deepEqual(t.ci.map((v) => v.toFixed(3)), ['5.442', '12.973'])
  assert.equal(t.dz.toFixed(3), '0.674')
  assert.ok(Math.abs(t.signP - 6.98e-11) < 1e-13)
  assert.ok(Math.abs(t.wilcoxonP - 1.3e-8) < 2e-9, String(t.wilcoxonP))
})
