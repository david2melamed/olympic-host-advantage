import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wallLabels } from '../src/copy/sentences.ts'
import { selectWall } from '../src/state/selectors.ts'
import { data, state } from './helpers.ts'

test('wall labels: shares are whole percents unless that hides a real change', () => {
  assert.deepEqual(wallLabels(10.2, 15.7, 'share'), { before: '10%', home: '16%' })
  assert.deepEqual(wallLabels(15.789, 16.393, 'share'), { before: '15.8%', home: '16.4%' }) // Lillehammer 1994 gold
  assert.deepEqual(wallLabels(2.837, 2.759, 'share'), { before: '2.84%', home: '2.76%' }) // London 1948 gold
  assert.deepEqual(wallLabels(4, 4, 'share'), { before: '4%', home: '4%' })
  assert.deepEqual(wallLabels(null, 23.3, 'share'), { before: null, home: '23%' })
})

test('wall labels: counts are whole, and averaged baselines keep their half', () => {
  assert.deepEqual(wallLabels(10, 16, 'count'), { before: '10', home: '16' })
  assert.deepEqual(wallLabels(14.5, 15, 'count'), { before: '14.5', home: '15' })
})

test('wall labels: the two numbers match exactly when the outcome is the same', () => {
  for (const unit of ['count', 'share'] as const) for (const baseline of ['prev', 'surrounding'] as const)
    for (const metric of ['gold', 'silver', 'bronze', 'total'] as const)
      for (const t of selectWall(data, state({ mode: 'wall', unit, baseline, metric }))) {
        if (t.before === null) continue
        const label = wallLabels(t.before, t.home, unit)
        assert.equal(label.before === label.home, t.outcome === 'same', `${t.game.id} ${unit} ${baseline} ${metric}`)
      }
})
