import assert from 'node:assert/strict'
import test from 'node:test'
import { answer, ids, loadGame, newGame, species } from '../src/game'
import { oldStart } from './old-start'
import { freshSky } from '../src/sky/state'
import { freshBeds } from '../src/bean-model'
import { METAMAP_CATALOG_DATA } from '../src/backend/metamap/catalog-data'
import { lessons } from '../src/lessons'
import { discoveries } from '../src/origin-rules'
import { recipes } from '../src/breeding'
import { projects } from '../src/projects'
import { fieldIdeas, jobIds, level, paths, qualified, skyIdeas, trades } from '../src/skills'

test('a first lesson counts once and job eligibility awards no extra levels', () => {
  const g = oldStart()
  assert.equal(level(g), 1)
  const m = g.team[0]
  answer(g, m.id, 0, lessons.pip[0].answer)
  answer(g, m.id, 0, lessons.pip[0].answer)
  m.battles = 99
  assert.equal(level(g), 2)
  assert.equal(qualified(g, 'grower'), false)
  g.beds = { ...freshBeds(), fairTest: true }
  assert.equal(qualified(g, 'grower'), true)
  assert.equal(level(g), 3)
})

test('every job checks all of its requirements, in either order', () => {
  for (let mask = 0; mask < 1024; mask++) {
    const has = (i: number) => !!(mask & (1 << i))
    const g = oldStart()
    g.team = ids.map((id, i) => ({ ...g.team[0], id, mastery: Number(i !== 1 && i < 4 && has(i)) }))
    g.sky = { ...freshSky(), solved: [0, 1, 3].filter((_, i) => has(i + 4)) }
    g.beds = { ...freshBeds(), fairTest: has(1) }
    g.contracts = jobIds.slice(0, 3).filter((_, i) => has(i + 7))
    assert.equal(qualified(g, 'grower'), has(0) && has(1))
    assert.equal(qualified(g, 'water'), has(2) && has(5))
    assert.equal(qualified(g, 'mill'), has(3) && has(4))
    assert.equal(qualified(g, 'beacon'), has(6) && has(7) && has(8) && has(9))
  }
})

test('a fully learned save reconstructs each accomplishment once, including reversed contracts', () => {
  const g = oldStart()
  g.team = ids.map((id) => ({ ...g.team[0], id, level: species[id].level, hp: 1, mastery: 3 }))
  g.beds = { ...freshBeds(), fairTest: true }
  g.completedProjects = projects.map((p) => p.id)
  g.origins = discoveries.map((d) => d.id)
  g.garden = recipes.map((r) => r.id)
  g.sky = { ...freshSky(), solved: [0, 1, 2, 3, 3], crew: [0, 1, 2] }
  g.contracts = ['beacon', 'grower', 'mill', 'water', 'water']
  assert.equal(level(g), 1 + 18 + 1 + 6 + 6 + 5 + 4 + 4)
  const restore = () => loadGame({ getItem: () => JSON.stringify(g), setItem: () => {} })!
  assert.deepEqual(restore().contracts, jobIds)
  assert.equal(level(restore()), level(g))
  g.team[2].mastery = 0
  assert.deepEqual(restore().contracts, ['grower', 'mill'])
})

test('practice suggestions resolve to skills in the authored MetaMap catalog', () => {
  const catalog = new Set(METAMAP_CATALOG_DATA.skills.map((s) => s.id))
  const suggestions = [
    ...ids.flatMap((id) => paths[id]),
    ...projects.map((p) => fieldIdeas[p.id]),
    ...skyIdeas,
    ...jobIds.map((id) => trades[id]),
  ]
  for (const [skill, career, idea] of suggestions) {
    assert.ok(catalog.has(skill), skill)
    assert.ok(career && idea)
  }
})
