import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answer, loadGame, newGame, saveGame } from '../src/game'
import { oldStart } from './old-start'
import { lessons } from '../src/lessons'
import { qualified } from '../src/skills'
import { comparison, freshBeds, growWeek, observe, restoreBeds } from '../src/bean-model'

test('Leaf Kitchen and Sugar Slows Down are visible in the same plant model', () => {
  for (const extraCO2 of [false, true]) {
    const week = [0, 1, 2, 3].map((light) => observe({ light, extraCO2 }, 7))
    assert.deepEqual(
      week.map((r) => r.sugar),
      [0, 7, 14, extraCO2 ? 21 : 14],
    )
    assert.deepEqual(
      week.map((r) => r.newLeaves),
      [0, 2, 4, extraCO2 ? 7 : 4],
    )
    assert.equal(week[3].limit, extraCO2 ? 'Both' : 'CO₂')
    for (let day = 0; day <= 7; day++) {
      assert.equal(observe({ light: 1, extraCO2 }, day).newLeaves, Math.floor(day / 3))
    }
  }
})

test('Garden Fair Test requires exactly one changed factor for all 64 pairs', () => {
  const conditions = Array.from({ length: 8 }, (_, i) => ({ light: i % 4, extraCO2: i >= 4 }))
  for (const left of conditions)
    for (const right of conditions) {
      const beds = { ...freshBeds(), left, right }
      const factors = Number(left.light !== right.light) + Number(left.extraCO2 !== right.extraCO2)
      assert.equal(
        comparison(beds),
        factors === 0
          ? 'neither'
          : factors === 2
            ? 'both'
            : left.light !== right.light
              ? 'light'
              : 'carbon dioxide',
      )
      assert.equal(growWeek(beds).fairTest, factors === 1)
      assert.equal(beds.grown, false)
      assert.equal(growWeek({ ...beds, fairTest: true }).fairTest, true)
    }
})

test('restoring a trial preserves the setup and evidence and rejects bad data', () => {
  const beds = growWeek({ ...freshBeds(), left: { light: 3, extraCO2: false } })
  const copy = restoreBeds(JSON.parse(JSON.stringify(beds)))
  assert.deepEqual(copy, beds)
  for (const value of [
    undefined,
    null,
    {},
    { ...beds, grown: 1 },
    { ...beds, fairTest: 'yes' },
    { ...beds, left: { light: 3, extraCO2: 1 } },
    ...[-1, 1.5, 4, '0'].map((light) => ({ ...beds, right: { light, extraCO2: false } })),
  ]) {
    assert.equal(restoreBeds(value), undefined)
  }
})

test('a saved fair test and Leaf Kitchen together unlock grower work', () => {
  const g = oldStart()
  g.beds = growWeek({ ...freshBeds(), left: { light: 0, extraCO2: false } })
  assert.equal(qualified(g, 'grower'), false)
  answer(g, 'pip', 0, lessons.pip[0].answer)
  assert.equal(qualified(g, 'grower'), true)
  let data = ''
  const store = {
    setItem: (_key: string, value: string) => {
      data = value
    },
    getItem: () => data,
  }
  assert.ok(saveGame(g, store))
  const restored = loadGame(store)!
  assert.deepEqual(restored.beds, g.beds)
  assert.equal(qualified(restored, 'grower'), true)
  data = JSON.stringify({ ...restored, beds: { ...restored.beds, left: null } })
  const repaired = loadGame(store)!
  assert.equal(repaired.team[0].mastery, 1)
  assert.equal(qualified(repaired, 'grower'), false)
})
