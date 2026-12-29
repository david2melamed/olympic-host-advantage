import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_STATE, reducer, type Action, type AppState } from '../src/state/machine.ts'
import { parseUrl, toSearch } from '../src/state/url.ts'
import { data, state } from './helpers.ts'

const ids = new Set<string>(data.games.map((g) => g.id))
const reload = (s: AppState): AppState => ({ ...DEFAULT_STATE, ...parseUrl(toSearch(s, ''), ids) })
const after = (...actions: Action[]): AppState => actions.reduce(reducer, state())

test('URL: a podium link reopens the Games on screen, even after an average was picked', () => {
  for (const scope of ['all', 'usa'] as const) {
    const s = after({ type: 'SELECT_GAME', gameId: '2008-summer' }, { type: 'SELECT_SCOPE', scope }, { type: 'SET_MODE', mode: 'podium' })
    assert.equal(toSearch(s, ''), '?mode=podium&game=2008-summer', scope)
    assert.deepEqual([reload(s).mode, reload(s).gameId], ['podium', '2008-summer'], scope)
  }
})

test('URL: the podium keeps the average when the default Games is showing', () => {
  assert.equal(toSearch(state({ mode: 'podium' }), ''), '?mode=podium')
  assert.equal(toSearch(state({ mode: 'podium', scope: 'usa' }), ''), '?mode=podium&game=usa')
})

test('URL: other views still name the average, not the last Games', () => {
  for (const mode of ['switch', 'wall', 'judge', 'luck'] as const) {
    assert.equal(reload(state({ mode, scope: 'all', gameId: '2008-summer' })).scope, 'all', mode)
    assert.equal(reload(state({ mode, scope: 'usa', gameId: '2008-summer' })).scope, 'usa', mode)
  }
})
