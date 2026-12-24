import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AppState } from '../src/state/machine.ts'
import { MedalPool, POOL_CAPACITY, POOL_LIMITS, POOL_METALS } from '../src/stage3d/medalPool.ts'
import { computeLayout } from '../src/stage/layout.ts'
import { buildSpec, type StageSpec } from '../src/stage/spec.ts'
import { data, SLICES, state } from './helpers.ts'

const desktop = (s: AppState) => buildSpec(data, s, computeLayout(1440, 900, s.mode), 'year')
const units = ['count', 'share'] as const

function* everySpec(): Generator<[string, StageSpec]> {
  for (const g of data.games) for (const unit of units) {
    for (const switchPos of ['home', 'away'] as const) {
      yield [`${g.id} switch ${switchPos} ${unit}`, desktop(state({ scope: 'game', gameId: g.id, unit, switchPos }))]
      yield [`${g.id} judge ${switchPos}`, desktop(state({ mode: 'judge', scope: 'game', gameId: g.id, switchPos }))]
    }
    yield [`${g.id} podium ${unit}`, desktop(state({ mode: 'podium', gameId: g.id, unit }))]
  }
  for (const { key, state: s } of SLICES) {
    yield [`${key} wall`, desktop({ ...s, mode: 'wall' })]
    yield [`${key} luck`, desktop({ ...s, mode: 'luck', luck: { phase: 'revealed', taps: 0 } })]
    yield [`${key} shuffle`, desktop({ ...s, mode: 'luck', luck: { phase: 'sample', sampleIndex: 5, taps: 6 } })]
  }
}

test('no picture ever needs more medals than the pool holds', () => {
  assert.equal(POOL_METALS.reduce((n, m) => n + POOL_LIMITS[m], 0), POOL_CAPACITY)
  assert.equal(POOL_CAPACITY, 384)
  for (const [name, spec] of everySpec()) for (const m of POOL_METALS) {
    const need = spec.stacks.filter((s) => s.metal === m).reduce((n, s) => n + s.count, 0) + spec.wall.filter((w) => w.metal === m).length
    assert.ok(need <= POOL_LIMITS[m], `${name}: ${need} ${m}`)
    if (spec.mode !== 'luck') for (const s of spec.stacks) assert.ok(s.count <= 32, `${name}: ${s.count} discs`)
  }
})

test('drops land exactly on the data within 1.8 s, and a flip mid-drop retargets', () => {
  const pool = new MedalPool()
  const run = () => { let t = 0; while (!pool.settled && t < 5) { pool.advance(1 / 60); t += 1 / 60 } return t }
  let slowest = 0
  for (const g of data.games) for (const switchPos of ['away', 'home'] as const) {
    const spec = desktop(state({ scope: 'game', gameId: g.id, switchPos }))
    pool.sync(spec.stacks, 'switch', false)
    slowest = Math.max(slowest, run())
    const want = spec.stacks.reduce((n, s) => n + s.count, 0)
    assert.deepEqual([pool.target, pool.asleep, pool.awake], [want, want, 0], g.id)
    let low = Infinity
    pool.forEach((_m, _x, y) => { low = Math.min(low, y) })
    assert.ok(want === 0 || low >= 1.05 - 1e-6, 'no medal sinks into the stone')
  }
  assert.ok(slowest <= 1.85, `slowest ${slowest}`)
  const [home, away] = (['home', 'away'] as const).map((switchPos) => desktop(state({ scope: 'game', gameId: '2008-summer', switchPos })))
  assert.ok(home && away)
  pool.sync(home.stacks, 'switch', false)
  for (let i = 0; i < 12; i++) pool.advance(1 / 60)
  pool.sync(away.stacks, 'switch', false)
  run()
  assert.equal(pool.asleep, away.stacks.reduce((n, s) => n + s.count, 0))
})

test('reduced motion settles instantly', () => {
  const pool = new MedalPool()
  const spec = desktop(state())
  pool.sync(spec.stacks, 'switch', true)
  assert.ok(pool.settled && pool.asleep === pool.target && pool.target === 65)
})

test('plinths and full stacks stay on screen at every supported size', () => {
  for (const [w, h] of [[1440, 900], [1280, 800], [1920, 1080], [390, 844]] as const) for (const mode of ['switch', 'podium'] as const) {
    const l = computeLayout(w, h, mode)
    const half = mode === 'podium' ? (l.mobile ? 5.3 : 5.75) : 3.775
    assert.ok(l.cx - half * l.S >= 0, `${mode} ${w}`)
    assert.ok(l.floorY - (1.25 + 32 * (l.mobile ? 0.15 : 0.105)) * l.S >= l.top - 2, `${mode} ${w}: headroom`)
  }
})
