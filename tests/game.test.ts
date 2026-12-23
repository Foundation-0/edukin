import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  answer,
  berry,
  berryCapacity,
  canEncounter,
  capture,
  catchChance,
  encounter,
  evolved,
  fight,
  flee,
  ids,
  intent,
  loadGame,
  maxHp,
  moves,
  nameOf,
  newGame,
  rest,
  saveGame,
  species,
  switchLead,
  xpNeeded,
  evolveReady,
  type Game,
  type Id,
} from '../src/game'
import { freshLiving } from '../src/living/state'
import { oldStart, reloaded } from './old-start'
import { lessons } from '../src/lessons'
import { wild } from '../src/land'

function learn(g: Game, index: number) {
  return answer(g, g.lead, index, lessons[g.lead][index].answer)
}

function meet(g: Game, id: Id) {
  encounter(g, id)
  assert.equal(g.battle?.foe.id, id)
}

function catchWithSkill(g: Game, id: Id) {
  meet(g, id)
  g.battle!.foe.hp = 1 // worn down by earlier turns
  assert.equal(catchChance(g), 100)
  capture(g, () => 0.99999)
  assert.equal(g.battle, null)
  assert.equal(g.team.at(-1)?.id, id)
}

test('new players can study during battle, retry and review without losing a turn', () => {
  const g = oldStart()
  const m = active(g)
  assert.equal(m.level, 5)
  assert.equal(m.hp, maxHp(m))
  assert.equal(nameOf(m), 'Spriglet')
  assert.equal(moves(m).length, 1)
  meet(g, 'ember')
  const before = structuredClone(g)
  learn(g, 1)
  answer(g, 'pip', 0, (lessons.pip[0].answer + 1) % 3)
  answer(g, 'ember', 0, lessons.ember[0].answer)
  fight(g, 3)
  assert.deepEqual(g, before)
  learn(g, 0)
  assert.equal(moves(m).length, 2)
  assert.equal(m.xp, 6)
  assert.equal(g.battle?.turn, 1)
  const learned = structuredClone(g)
  learn(g, 0)
  assert.deepEqual(g, learned)
})

test('any ordinary species can be the first catch, even without a lesson', () => {
  for (const id of ids.filter((id) => id !== 'luna' && id !== 'pip')) {
    const g = oldStart()
    meet(g, id)
    for (let i = 0; i < 3 && catchChance(g) < 100; i++) fight(g, 0)
    assert.equal(catchChance(g), 100)
    capture(g)
    assert.equal(g.team[1].id, id)
    assert.equal(g.team[1].hp, maxHp(g.team[1]))
    assert.equal(active(g).battles, 1)
    assert.equal(active(g).xp, 18)
  }
})

test('moves respond to enemy intent, and the big hit can finish the wild one', () => {
  const g = oldStart()
  learn(g, 0)
  learn(g, 1)
  meet(g, 'dew')
  fight(g, 1)
  assert.match(intent(g), /10 damage/)
  const hp = active(g).hp
  fight(g, 2)
  assert.equal(active(g).hp, hp - 2)
  for (let i = 0; i < 6 && g.battle; i++) fight(g, 1)
  assert.equal(g.battle, null)
  assert.equal(g.wins, 1)
  assert.equal(g.battle, null)
  assert.equal(active(g).level, 6)
  assert.equal(active(g).xp, 6)
  assert.equal(evolved(active(g)), false)
  // Evolution follows understanding: a botany pattern found in the valley, then the last lesson.
  g.living = freshLiving(1)
  g.living.patterns = ['thirsty-trees']
  assert.match(learn(g, 2), /evolved into Canopine/)
  assert.equal(maxHp(active(g)), 46)
})

test('all six evolve after three lessons once a pattern in their domain is found, with no battle needed', () => {
  const g = oldStart()
  assert.equal(canEncounter(g, 'luna'), false)
  encounter(g, 'luna')
  assert.equal(g.battle, null)
  for (const id of ids) {
    if (id !== 'pip') {
      rest(g)
      catchWithSkill(g, id)
      assert.equal(canEncounter(g, 'luna'), g.team.length >= 3)
      switchLead(g, id)
    }
    const m = active(g)
    assert.equal(m.battles, 0)
    assert.equal(lessons[id].length, 3)
    for (const [i, lesson] of lessons[id].entries()) {
      assert.ok(lesson.choices[lesson.answer])
      learn(g, i)
      assert.equal(moves(m).length, i + 2)
    }
    assert.equal(evolved(m), false)
  }
  meet(g, 'dew')
  fight(g, 3)
  fight(g, 3)
  assert.equal(g.wins, 6)
  assert.equal(g.team.filter(evolved).length, 0, 'battles alone do not evolve anyone')
  rest(g)
  g.living = freshLiving(1)
  g.living.patterns = ['one-sun', 'warm-wings', 'after-rain', 'thunder-distance', 'rock-families']
  const grown = evolveReady(g)
  assert.deepEqual(grown.map((x) => x.mon.id).sort(), ['dew', 'ember', 'pip', 'stone', 'volt'])
  assert.equal(evolved(g.team.find((m) => m.id === 'luna')!), false, 'no time pattern yet')
  g.living.patterns.push('noon-shadow')
  assert.match(evolveReady(g)[0].message, /evolved into Aeonwing/)
  assert.deepEqual(evolveReady(g), [], 'each evolves once')
  for (const m of g.team) {
    assert.equal(nameOf(m), species[m.id].evolution)
    assert.equal(m.hp, maxHp(m))
    assert.ok(m.xp < xpNeeded(m))
  }
})

test('switches share XP once per participant and repeated encounters allow practice', () => {
  const g = oldStart()
  learn(g, 0)
  catchWithSkill(g, 'dew')
  rest(g)
  meet(g, 'dew')
  const orbs = g.bag.orbs
  assert.equal(catchChance(g), 0)
  capture(g, () => 0)
  assert.equal(g.bag.orbs, orbs)
  fight(g, 0)
  switchLead(g, 'dew')
  fight(g, 0)
  switchLead(g, 'pip')
  switchLead(g, 'dew')
  fight(g, 0)
  fight(g, 0)
  assert.equal(g.battle, null)
  assert.deepEqual(
    g.team.map((m) => m.battles),
    [2, 1],
  )
  assert.equal(active(g).xp, 18)
  assert.equal(g.team.length, 2)
})

test('missed throws, healing, escape and a full loss do not erase learning', () => {
  const g = oldStart()
  const m = active(g)
  learn(g, 0)
  meet(g, 'stone')
  capture(g, () => 0.9)
  assert.equal(g.bag.orbs, 5)
  assert.equal(m.hp, maxHp(m) - 7)
  berry(g)
  assert.equal(m.hp, maxHp(m) - 12)
  flee(g)
  berry(g)
  berry(g)
  assert.equal(g.bag.berries, 1)
  meet(g, 'stone')
  g.battle!.foe.hp = 999 // a foe too strong to beat, so the team takes a break
  for (let i = 0; i < 10 && g.battle; i++) fight(g, 1)
  assert.equal(m.hp, maxHp(m))
  assert.equal(m.mastery, 1)
  assert.equal(m.battles, 0)
  assert.equal(g.wins, 0)
  rest(g)
  assert.deepEqual(g.bag, oldStart().bag)
})

test('a tired lead is replaced and can recover with a berry', () => {
  const g = oldStart()
  learn(g, 0)
  catchWithSkill(g, 'dew')
  meet(g, 'volt')
  active(g).hp = 1
  fight(g, 0)
  fight(g, 0)
  fight(g, 0)
  assert.equal(g.lead, 'dew')
  switchLead(g, 'pip')
  assert.equal(g.lead, 'dew')
  berry(g, 'pip')
  switchLead(g, 'pip')
  assert.equal(g.lead, 'pip')
  assert.equal(active(g).hp, 20)
})

test('saves resume a battle and tolerate malformed or unavailable storage', () => {
  let saved = ''
  const store = {
    getItem: () => saved,
    setItem: (_: string, text: string) => {
      saved = text
    },
  }
  const g = oldStart({ x: 45.2, y: 27 })
  g.audio = false
  learn(g, 0)
  catchWithSkill(g, 'ember')
  switchLead(g, 'ember')
  meet(g, 'stone')
  fight(g, 0)
  assert.equal(saveGame(g, store), true)
  const resumed = loadGame(store)
  assert.deepEqual(resumed, reloaded(g))
  assert.ok(resumed)
  fight(resumed, 0)
  assert.notDeepEqual(resumed, g)
  for (const bad of ['', '{', 'null', '[5]']) {
    saved = bad
    assert.equal(loadGame(store), null)
  }
  // One bad value used to cost the child the whole game. Now only the part that is wrong is put right.
  saved = JSON.stringify({ ...g, lead: 'luna' })
  assert.equal(loadGame(store)!.lead, g.team[0].id, 'a lead that is not on the team: the first kin leads')
  saved = JSON.stringify({ ...g, team: [...g.team, g.team[0]] })
  assert.deepEqual(loadGame(store)!.team, g.team, 'the same kin twice is one kin')
  saved = JSON.stringify({ ...g, battle: {} })
  assert.equal(loadGame(store)!.battle, null, 'a battle that makes no sense is dropped, and only the battle')
  const blocked = () => {
    throw Error('Storage blocked')
  }
  assert.equal(saveGame(g, { setItem: blocked, getItem: blocked }), false)
  assert.equal(loadGame({ setItem: blocked, getItem: blocked }), null)
})

test('switching alone does not grant participation or trigger evolution', () => {
  const g = oldStart()
  learn(g, 0)
  catchWithSkill(g, 'dew')
  rest(g)
  switchLead(g, 'dew')
  for (let i = 0; i < 3; i++) learn(g, i)
  meet(g, 'volt')
  switchLead(g, 'pip')
  fight(g, 1)
  switchLead(g, 'dew')
  switchLead(g, 'pip')
  fight(g, 1)
  capture(g)
  assert.equal(g.wins, 2)
  assert.equal(g.team[1].battles, 0)
  assert.equal(evolved(g.team[1]), false)
})

test('every legal collection order works using the first lesson and starting orbs', () => {
  // Each newly caught friend leads the next encounter. No rest, berry or lucky throw.
  const spawns = [...new Set(wild.map((point) => point.id))]
  assert.deepEqual(new Set(spawns), new Set(ids))
  let paths = 0
  function explore(g: Game) {
    if (g.team.length === ids.length) {
      assert.equal(g.bag.orbs, 1)
      assert.equal(g.wins, 5)
      paths++
      return
    }
    learn(g, 0)
    for (const id of spawns) {
      if (g.team.some((m) => m.id === id) || !canEncounter(g, id)) continue
      const branch = structuredClone(g)
      catchWithSkill(branch, id)
      assert.equal(branch.lead, g.lead)
      switchLead(branch, id)
      explore(branch)
    }
  }
  explore(oldStart())
  assert.equal(paths, 72)
})

function trained(id: Id) {
  const g = oldStart()
  if (id === 'luna') {
    meet(g, 'ember')
    capture(g, () => 0)
    meet(g, 'dew')
    capture(g, () => 0)
  }
  if (id !== 'pip') {
    meet(g, id)
    capture(g, () => 0)
    switchLead(g, id)
  }
  for (let i = 0; i < 3; i++) learn(g, i)
  meet(g, 'stone')
  return g
}

test('Sugar Rush restores only the lead, while Flash Flood restores allies', () => {
  const plant = trained('pip')
  const lead = active(plant)
  lead.hp -= 4
  assert.match(fight(plant, 3), /Healed 4 HP/)
  assert.equal(lead.hp, maxHp(lead) - 7)
  const water = trained('dew')
  const ally = water.team[0]
  ally.hp = 0
  const before = active(water).hp
  assert.match(fight(water, 3), /Allies gained 4 HP/)
  assert.equal(ally.hp, 4)
  assert.equal(active(water).hp, before - 7)
  assert.equal(water.bag.berries, 3)
})

test('attack previews and results agree as enemy HP and intent change', () => {
  for (const [id, boosts] of [
    ['ember', [12, 0, 0]],
    ['volt', [0, 6, 12]],
    ['stone', [0, 12, 0]],
  ] as const) {
    const g = trained(id)
    const m = active(g)
    const base = moves(m)[3].damage
    for (const bonus of boosts) {
      const b = g.battle!
      assert.equal(moves(m, b)[3].damage, base + bonus)
      const expected = Math.min(b.foe.hp, base + bonus)
      const hp = b.foe.hp
      const log = fight(g, 3)
      assert.ok(log.includes('dealt ' + expected))
      assert.equal(hp - b.foe.hp, expected)
      if (!g.battle) break
    }
  }
})

test('Orbit Shift skips the big hit and advances the clock exactly once', () => {
  const g = trained('luna')
  const m = active(g)
  const before = m.hp
  fight(g, 3)
  assert.equal(m.hp, before - 7)
  assert.match(intent(g), /Big hit/)
  assert.match(fight(g, 3), /Dodged/)
  assert.equal(m.hp, before - 7)
  assert.match(intent(g), /Light tap/)
  assert.equal(g.battle?.turn, 3)
})

test('resting tops supplies up but never takes foraged berries away', () => {
  const g = oldStart()
  g.bag.berries = berryCapacity(g) + 2
  g.bag.orbs = 1
  g.team[0].hp = 1
  rest(g)
  assert.equal(g.bag.berries, berryCapacity(g) + 2)
  assert.equal(g.bag.orbs, oldStart().bag.orbs)
  assert.equal(g.team[0].hp, maxHp(g.team[0]))
  g.bag.berries = 0
  rest(g)
  assert.equal(g.bag.berries, berryCapacity(g))
})
