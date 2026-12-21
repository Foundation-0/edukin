import assert from 'node:assert/strict'
import test from 'node:test'
import { encounter, loadGame, newGame, rest, saveGame } from '../src/game'
import { oldStart, reloaded } from './old-start'
import {
  allOrigins,
  discover,
  discoveries,
  orbCapacity,
  origins,
  pairFor,
  starters,
  type DiscoveryId,
} from '../src/origin-rules'

test('each origin has a unique pair and a condition, and supports retries and reverse order', () => {
  const g = oldStart()
  assert.equal(Object.keys(origins).length, starters.length + discoveries.length)
  assert.equal(pairFor('em', 'em'), undefined)
  assert.equal(discover(g, 'fire', 'rock', 0).status, 'invalid')
  for (const d of discoveries) {
    const [a, b] = d.pair
    assert.equal(pairFor(a, b), d)
    assert.equal(pairFor(b, a), d)
    assert.equal(d.choices.length, 3)
    const before = structuredClone(g)
    for (const i of [-1, NaN, 1.5, 3]) assert.equal(discover(g, a, b, i).status, 'invalid')
    for (const i of d.choices.keys()) {
      if (i !== d.answer) assert.deepEqual(discover(g, a, b, i), { status: 'wrong', message: d.hint })
    }
    assert.deepEqual(g, before)
    assert.equal(discover(g, b, a, d.answer).status, 'earned')
    assert.equal(discover(g, a, b, d.answer).status, 'done')
    before.origins.push(d.id)
    assert.deepEqual(g, before)
  }
  assert.equal(allOrigins(g), true)
  assert.equal(g.bag.orbs, 6)
  rest(g)
  assert.equal(g.bag.orbs, 7)
  rest(g)
  assert.equal(g.bag.orbs, 7)
})

test('the electrical chain requires each discovery and stays separate from melting rock', () => {
  const g = oldStart()
  assert.equal(discover(g, 'spark', 'fuel', 2).status, 'locked')
  assert.equal(discover(g, 'fire', 'iron', 1).status, 'locked')
  assert.equal(discover(g, 'heat', 'rock', 0).status, 'earned')
  assert.equal(discover(g, 'em', 'air', 0).status, 'earned')
  assert.equal(discover(g, 'iron', 'fire', 1).status, 'locked')
  assert.equal(discover(g, 'fuel', 'spark', 2).status, 'earned')
  assert.equal(discover(g, 'fire', 'iron', 1).status, 'earned')
  assert.deepEqual(g.origins, ['magma', 'spark', 'fire', 'melt'])
  assert.equal(orbCapacity(g), 6)
  encounter(g, 'dew')
  assert.equal(discover(g, 'gravity', 'cloud', 1).status, 'locked')
})

test('migration preserves old saves, repairs invalid chains on read, and rejects bad writes', () => {
  const g = reloaded(oldStart())
  let raw = JSON.stringify({ ...g, origins: undefined })
  const store = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value
    },
  }
  assert.deepEqual(loadGame(store), g)
  for (const invalid of [
    null,
    'star',
    ['gravity'],
    ['spark', 'melt'],
    ['fire', 'melt'],
    ['star', 'star'],
    ['unknown'],
  ]) {
    assert.equal(saveGame({ ...g, origins: invalid as DiscoveryId[] }, store), false)
  }
  raw = JSON.stringify({ ...g, origins: ['fire', 'melt', 'star', 'gravity', 'star', 'unknown', 'magma'] })
  assert.deepEqual(loadGame(store)!.origins, ['star', 'magma'])
  g.origins = discoveries.map((d) => d.id).reverse()
  assert.equal(saveGame(g, store), true)
  assert.deepEqual(loadGame(store), g)
  g.origins = ['star', 'star', 'star', 'star', 'star', 'star']
  assert.equal(orbCapacity(g), 6)
})
