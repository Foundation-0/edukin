import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  answer,
  berry,
  capture,
  catchChance,
  completeProject,
  encounter,
  fight,
  ids,
  loadGame,
  maxHp,
  moves,
  newGame,
  rest,
  saveGame,
  xpNeeded,
  type Game,
  type Id,
} from '../src/game'
import { oldStart, reloaded } from './old-start'
import {
  berryHealing,
  catchThreshold,
  guard,
  missingNeeds,
  projectState,
  rank,
  skillNames,
  type Skill,
} from '../src/fieldwork'
import { lessons } from '../src/lessons'
import { projects, type Project } from '../src/projects'

const answers = (p: Project) => p.steps.map((step) => step.answer)
const forSkill = (skill: Skill) => projects.filter((p) => p.skill === skill)

function learn(g: Game, id: Id, count: number) {
  const partner = g.team.find((m) => m.id === id)!
  for (let i = partner.mastery; i < count; i++) answer(g, id, i, lessons[id][i].answer)
}

function collect(except?: Id) {
  const g = oldStart()
  for (const id of ids) {
    if (id === 'pip' || id === except) continue
    rest(g)
    encounter(g, id)
    for (let i = 0; i < 4 && catchChance(g) < 100; i++) fight(g, 0)
    assert.equal(catchChance(g), 100)
    capture(g, () => 0.99999)
    assert.equal(g.team.at(-1)?.id, id)
  }
  return g
}

function earn(g: Game, p: Project) {
  for (const need of p.needs) learn(g, need.id, need.lesson)
  assert.equal(completeProject(g, p.id, answers(p)).status, 'earned')
}

test('each pair can unlock in either lesson order and every project can be earned together', () => {
  assert.equal(new Set(projects.map((p) => p.id)).size, 6)
  for (const skill of Object.keys(skillNames) as Skill[]) assert.equal(forSkill(skill).length, 2)
  const all = collect()
  for (const p of projects) {
    assert.notEqual(p.needs[0].id, p.needs[1].id)
    assert.equal(p.steps.length, 2)
    for (const [first, last] of [p.needs, [...p.needs].reverse()]) {
      const g = collect()
      assert.deepEqual(missingNeeds(g, p), p.needs)
      learn(g, first.id, first.lesson)
      learn(g, last.id, last.lesson - 1)
      assert.deepEqual(missingNeeds(g, p), [last])
      const before = structuredClone(g)
      assert.equal(completeProject(g, p.id, answers(p)).status, 'locked')
      assert.deepEqual(g, before)
      learn(g, last.id, last.lesson)
      assert.equal(projectState(g, p), 'ready')
    }
    earn(all, p)
    assert.equal(projectState(all, p), 'done')
  }
  assert.equal(all.completedProjects.length, 6)
})

test('both applied choices are required and only the two partners gain XP, once', () => {
  const g = collect()
  const p = projects[0]
  for (const need of p.needs) learn(g, need.id, need.lesson)
  const pair = p.needs.map(({ id }) => g.team.find((m) => m.id === id)!)
  pair[0].xp = xpNeeded(pair[0]) - 2
  pair[1].xp = 0
  const before = structuredClone(g)
  const correct = answers(p)
  assert.equal(completeProject(g, 'unknown', correct).status, 'invalid')
  for (const invalid of [[], [correct[0]], [...correct, 0], [-1, correct[1]], Array(2)])
    assert.equal(completeProject(g, p.id, invalid).status, 'invalid')
  for (const [i, step] of p.steps.entries()) {
    const choices = [...correct]
    choices[i] = (step.answer + 1) % step.choices.length
    assert.deepEqual(completeProject(g, p.id, choices), { status: 'wrong', message: step.hint })
  }
  assert.deepEqual(g, before)
  const result = completeProject(g, p.id, correct)
  assert.equal(result.status, 'earned')
  assert.match(result.message, /reached level/)
  const expected = before.team.find((m) => m.id === pair[0].id)!
  expected.level++
  expected.hp += 3
  expected.xp = 1
  before.team.find((m) => m.id === pair[1].id)!.xp += 3
  before.completedProjects.push(p.id)
  assert.equal(completeProject(g, p.id, correct).status, 'done')
  assert.deepEqual(g, before)
})

test('either project grants rank one, and catch odds agree with throws at each threshold', () => {
  const tasks = forSkill('observation')
  const target = ids.find((id) => id !== 'pip' && tasks.every((p) => p.needs.every((n) => n.id !== id)))!
  for (const order of [tasks, [...tasks].reverse()]) {
    const g = collect(target)
    for (const [i, threshold] of [40, 45, 50].entries()) {
      if (i) earn(g, order[i - 1])
      assert.equal(rank(g, 'observation'), i)
      assert.equal(catchThreshold(g), threshold)
      const trial = structuredClone(g)
      encounter(trial, target)
      const foe = trial.battle!.foe
      foe.hp = Math.floor((maxHp(foe) * threshold) / 100) + 1
      assert.ok(catchChance(trial) < 100)
      foe.hp--
      assert.equal(catchChance(trial), 100)
      capture(trial, () => 0.99999)
      assert.equal(trial.team.at(-1)?.id, target)
    }
  }
})

test('guard previews, incoming damage and berry recovery follow earned ranks', () => {
  const g = collect()
  learn(g, 'pip', 2)
  for (let i = 0; i <= 2; i++) {
    if (i) {
      earn(g, forSkill('testing')[i - 1])
      earn(g, forSkill('prediction')[i - 1])
    }
    const trial = structuredClone(g)
    rest(trial)
    const m = active(trial)
    m.hp = 1
    assert.equal(berryHealing(trial), 20 + 4 * i)
    berry(trial)
    assert.equal(m.hp, 21 + 4 * i)
    encounter(trial, 'luna')
    trial.battle!.turn = 2
    assert.equal(guard(trial), 8 + i)
    assert.equal(moves(m, trial.battle, trial)[2].hint, 'Blocks ' + (8 + i) + ' damage')
    const hp = m.hp
    fight(trial, 2)
    assert.equal(hp - m.hp, 14 - (8 + i))
  }
})

test('v1 saves retain encounters and recover eligible projects without replaying rewards', () => {
  const g = collect()
  reloaded(g)
  encounter(g, 'ember')
  fight(g, 0)
  let raw = JSON.stringify({ ...g, completedProjects: undefined })
  const store = {
    getItem: () => raw,
    setItem: (_: string, data: string) => {
      raw = data
    },
  }
  assert.deepEqual(loadGame(store), g)
  raw = JSON.stringify({ ...g, completedProjects: projects.map((p) => p.id) })
  assert.deepEqual(loadGame(store), g)
  earn(g, projects[0])
  assert.ok(saveGame(g, store))
  assert.deepEqual(loadGame(store), g)
  const bad = { ...g, completedProjects: [...g.completedProjects, 'unknown', projects[0].id] }
  assert.equal(saveGame(bad, store), false)
  assert.deepEqual(JSON.parse(raw), g)
  raw = JSON.stringify(bad)
  const restored = loadGame(store)!
  assert.deepEqual(restored, g)
  assert.equal(completeProject(restored, projects[0].id, answers(projects[0])).status, 'done')
  assert.deepEqual(restored, g)
})
