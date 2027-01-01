import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pointsTag } from '../src/copy/sentences.ts'
import { hasLever, selectJudgeView } from '../src/state/selectors.ts'
import type { GameId } from '../src/types/olympics.ts'
import { data, state } from './helpers.ts'

const tag = (gameId: GameId, group: 'judged' | 'timed') => {
  const v = selectJudgeView(data, state({ mode: 'judge', scope: 'game', gameId }))
  assert.ok(v.kind === 'game', gameId)
  return pointsTag(v[group].away, v[group].home)
}

test('lever: only the switch and a Judge view of one Games have one', () => {
  const lever = (patch: Parameters<typeof state>[0]) => hasLever(data, state(patch))
  for (const scope of ['all', 'usa', 'game'] as const) {
    assert.equal(lever({ mode: 'switch', scope }), true, scope)
    for (const mode of ['podium', 'wall', 'luck'] as const) assert.equal(lever({ mode, scope }), false, `${mode} ${scope}`)
  }
  assert.equal(lever({ mode: 'judge', scope: 'game', gameId: '2008-summer' }), true)
  assert.equal(lever({ mode: 'judge', scope: 'all' }), false)
  assert.equal(lever({ mode: 'judge', scope: 'usa' }), false)
  assert.equal(lever({ mode: 'judge', scope: 'game', gameId: '2024-summer' }), false) // no sport split
  assert.equal(lever({ mode: 'judge', scope: 'game', gameId: '1896-summer' }), false) // no Games before
})

test('points tag: real rises and falls keep their sign and arrow', () => {
  assert.deepEqual(pointsTag(10, 12.5), { text: '+2.5 points', direction: 'up' })
  assert.deepEqual(pointsTag(12.5, 10), { text: '\u22122.5 points', direction: 'down' })
})

test('points tag: an unchanged share is not shown as a fall', () => {
  const same = { text: 'SAME SHARE', direction: 'none' }
  assert.deepEqual(tag('1976-summer', 'judged'), same) // 0% both times
  assert.deepEqual(tag('1980-winter', 'judged'), same) // 11.1% both times
  assert.deepEqual(tag('1972-winter', 'timed'), same)
})

test('points tag: a tiny change keeps its arrow but is not printed as 0.0', () => {
  assert.deepEqual(tag('2016-summer', 'judged'), { text: '<0.1 points', direction: 'up' }) // 2.94% to 2.96%
  assert.deepEqual(pointsTag(3, 2.98), { text: '<0.1 points', direction: 'down' })
})

test('points tag: no host gets an arrow next to 0.0', () => {
  for (const g of data.games) {
    const v = selectJudgeView(data, state({ mode: 'judge', scope: 'game', gameId: g.id }))
    if (v.kind !== 'game') continue
    for (const c of [v.judged, v.timed]) assert.doesNotMatch(pointsTag(c.away, c.home).text, /(?<!\d)0\.0/, g.id)
  }
})
