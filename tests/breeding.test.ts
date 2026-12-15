import assert from 'node:assert/strict'
import test from 'node:test'
import { hatch, parentReady, recipeFor, recipes, type ChildId, type ParentId } from '../src/breeding'
import {
  active,
  answer,
  capture,
  encounter,
  fight,
  ids,
  loadGame,
  moves,
  newGame,
  saveGame,
  species,
} from '../src/game'
import { oldStart, reloaded } from './old-start'
import { lessons } from '../src/lessons'

function trainedTeam() {
  const g = oldStart()
  for (const id of ids) {
    if (id !== 'pip') {
      encounter(g, id)
      capture(g, () => 0)
    }
    answer(g, id, 0, lessons[id][0].answer)
  }
  return g
}

test('every child inherits both parents’ elements and unlocks once in either order', () => {
  const elements = new Map<ParentId, string[]>(ids.map((id) => [id, [species[id].element]]))
  assert.equal(recipes.length, 5)
  const g = trainedTeam()
  const team = structuredClone(g.team)
  for (const recipe of recipes) {
    const {
      id,
      parents: [a, b],
      choices,
      answer,
    } = recipe
    assert.notEqual(a, b)
    assert.equal(recipeFor(a, b), recipe)
    assert.equal(recipeFor(b, a), recipe)
    assert.equal(elements.has(id), false)
    assert.deepEqual(recipe.elements, [...elements.get(a)!, ...elements.get(b)!])
    elements.set(id, recipe.elements)
    assert.equal(choices.length, 3)
    assert.ok(choices[answer])
    assert.equal(parentReady(g, id), false)
    const before = structuredClone(g)
    for (const bad of [-1, 0.5, NaN, 3]) assert.equal(hatch(g, a, b, bad).status, 'invalid')
    for (const i of choices.keys()) {
      if (i !== answer) assert.deepEqual(hatch(g, a, b, i), { status: 'wrong', message: recipe.hint })
    }
    assert.deepEqual(g, before)
    assert.equal(hatch(g, b, a, answer).status, 'earned')
    assert.equal(hatch(g, a, b, answer).status, 'done')
    assert.equal(parentReady(g, id), true)
    assert.deepEqual(g.team, team)
    assert.equal(g.garden.filter((child) => child === id).length, 1)
  }
  assert.equal(g.garden.length, 5)
})

test('a catch and a first lesson for each parent are required, with no breeding in battle', () => {
  const g = oldStart()
  const choice = recipeFor('pip', 'ember')!.answer
  const tryPair = () => hatch(g, 'pip', 'ember', choice).status
  assert.equal(hatch(g, 'pip', 'pip', 0).status, 'invalid')
  assert.equal(hatch(g, 'pip', 'luna', 0).status, 'invalid')
  assert.equal(tryPair(), 'locked')
  answer(g, 'pip', 0, lessons.pip[0].answer)
  assert.equal(tryPair(), 'locked')
  encounter(g, 'ember')
  capture(g, () => 0)
  assert.equal(tryPair(), 'locked')
  answer(g, 'ember', 0, lessons.ember[0].answer)
  encounter(g, 'dew')
  const before = structuredClone(g)
  assert.equal(tryPair(), 'locked')
  assert.deepEqual(g, before)
  capture(g, () => 0)
  assert.equal(tryPair(), 'earned')
  assert.deepEqual(g.garden, ['sunpetal'])
})

test('second generation needs both hatchlings, and only the first attack gains the garden bonus', () => {
  const g = trainedTeam()
  const m = active(g)
  const base = moves(m, null, g)
  const combine = () => hatch(g, 'bloom', 'lava', recipeFor('bloom', 'lava')!.answer)
  assert.equal(combine().status, 'locked')
  for (const r of recipes) {
    assert.equal(hatch(g, ...r.parents, r.answer).status, 'earned')
    if (r.id === 'bloom') assert.equal(combine().status, 'locked')
    const preview = moves(m, null, g)
    assert.equal(preview[0].damage, base[0].damage + g.garden.length)
    assert.deepEqual(preview.slice(1), base.slice(1))
  }
  encounter(g, 'luna')
  const hp = g.battle!.foe.hp
  fight(g, 0)
  assert.equal(g.battle!.foe.hp, hp - base[0].damage - 5)
})

test('old and damaged saves keep eligible offspring only, and impossible lineages cannot be saved', () => {
  const g = trainedTeam()
  reloaded(g)
  let raw = JSON.stringify({ ...g, garden: undefined })
  const store = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value
    },
  }
  assert.deepEqual(loadGame(store), g)
  for (const bad of [null, 'bloom', ['grove'], ['lava', 'lava'], ['unknown'], ['bloom', 'grove']]) {
    const corrupt = { ...g, garden: bad as ChildId[] }
    assert.equal(saveGame(corrupt, store), false)
  }
  raw = JSON.stringify({ ...g, garden: ['grove', 'bloom', 'bloom', 'unknown', 'lava'] })
  const restored = loadGame(store)!
  assert.deepEqual(restored.garden, ['grove', 'bloom', 'lava'])
  assert.equal(saveGame(restored, store), true)
  assert.deepEqual(loadGame(store), restored)
  restored.team.find((m) => m.id === 'dew')!.mastery = 0
  assert.equal(saveGame(restored, store), false)
  raw = JSON.stringify(restored)
  assert.deepEqual(loadGame(store)!.garden, ['lava'])
})
