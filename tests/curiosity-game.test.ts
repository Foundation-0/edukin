// Game rules of the Curious Valley: an empty start, companions that join when they emerge, evolution that
// follows understanding, battles under the real sky, and old saves that keep everything they had.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  answer,
  battlePlace,
  canEncounter,
  catchChance,
  companion,
  encounter,
  evolved,
  factorOf,
  fight,
  foeMove,
  guidance,
  howToMeet,
  join,
  loadGame,
  maxHp,
  moves,
  nameOf,
  newGame,
  saveGame,
  type Game,
} from '../src/game'
import { lessons } from '../src/lessons'
import { freshLiving, NEW_GAME_START } from '../src/living/state'
import { earned } from '../src/living/kit'
import { moveFactor } from '../src/curiosity/conditions'

const memory = () => {
  let raw = ''
  return {
    getItem: () => raw,
    setItem: (_: string, v: string) => {
      raw = v
    },
    set: (v: string) => {
      raw = v
    },
  }
}

test('a new game starts with no companion, fresh curiosity and the 15 May clock', () => {
  const g = newGame()
  assert.deepEqual(g.team, [])
  assert.ok(g.curiosity)
  assert.deepEqual(g.curiosity!.emerged, {})
  assert.equal(g.findKit, true)
  g.living = freshLiving(5)
  assert.equal(g.living.t, NEW_GAME_START)
  assert.deepEqual(earned(g), ['stick', 'lens'])
  const store = memory()
  assert.equal(saveGame(g, store), true)
  assert.deepEqual(loadGame(store), g)
})

test('with no companion there are no battles', () => {
  const g = newGame()
  assert.equal(canEncounter(g, 'ember'), false)
  assert.match(encounter(g, 'ember'), /companion/)
  assert.equal(g.battle, null)
  const store = memory()
  store.set(JSON.stringify({ ...g, battle: { foe: companion('ember'), turn: 1, participants: [], log: '' } }))
  // It used to cost the whole save. Now only the battle goes (src/rescue.ts).
  const back = loadGame(store)!
  assert.equal(back.battle, null, 'a battle with an empty team is damage, and only the battle is dropped')
  assert.deepEqual(back.team, [])
})

test('the first companion to emerge joins, leads and counts as emerged', () => {
  const g = newGame()
  const m = join(g, 'stone', 900)
  assert.equal(g.lead, 'stone')
  assert.equal(active(g), m)
  assert.equal(g.curiosity!.emerged.stone, 900)
  join(g, 'pip', 1000)
  assert.equal(g.lead, 'stone', 'later ones do not take the lead')
  assert.equal(join(g, 'pip', 2000), g.team[1], 'joining twice does nothing')
  assert.equal(g.curiosity!.emerged.pip, 1000)
  assert.equal(canEncounter(g, 'pip'), true)
  assert.equal(canEncounter(g, 'dew'), false, 'a kind not noticed yet cannot be met')
  assert.match(howToMeet(g, 'dew'), /learn about its part of the valley/)
})

test('an old save keeps its team, gains curiosity and keeps companions evolved the old way', () => {
  const store = memory()
  const pip = { ...companion('pip'), mastery: 3, battles: 2, level: 7, xp: 0 }
  pip.hp = 18 + 7 * 3 + 10 // full HP of an evolved Canopine at level 7
  const ember = { ...companion('ember'), mastery: 3, battles: 0 }
  const old = { ...newGame(), team: [pip, ember], lead: 'pip' }
  delete (old as Partial<Game>).curiosity
  delete (old as Partial<Game>).findKit
  store.set(JSON.stringify(old))
  const g = loadGame(store)!
  assert.ok(g)
  assert.deepEqual(g.curiosity!.emerged, { pip: 0, ember: 0 })
  assert.equal(g.findKit, undefined, 'old saves keep their lesson grants')
  assert.equal(nameOf(g.team[0]), 'Canopine')
  assert.equal(g.team[0].hp, maxHp(g.team[0]))
  assert.equal(evolved(g.team[1]), false, 'three lessons and no battle was never evolved')
  assert.equal(saveGame(g, store), true)
  assert.deepEqual(loadGame(store), g)
})

test('evolution waits for a pattern in the domain, and the guidance says so', () => {
  const g = newGame()
  g.living = freshLiving(5)
  const m = join(g, 'pip')
  for (let i = 0; i < 3; i++) answer(g, 'pip', i, lessons.pip[i].answer)
  assert.equal(m.mastery, 3)
  assert.equal(evolved(m), false)
  assert.match(guidance(m, g), /pattern/)
  g.living.patterns.push('one-sun')
  m.mastery = 2
  assert.match(answer(g, 'pip', 2, lessons.pip[2].answer), /evolved into Canopine/)
  assert.equal(m.hp, maxHp(m))
})

test('battle moves follow the real sky for both sides, and catching is not offered for team species', () => {
  const g = newGame()
  g.living = freshLiving(11)
  join(g, 'pip')
  g.team[0].mastery = 1
  join(g, 'stone')
  const noon = 134 * 1440 + 12 * 60
  const midnight = 135 * 1440
  for (const t of [noon, midnight]) {
    g.living.t = t
    g.battle = null
    encounter(g, 'stone')
    const [plain, sip] = moves(active(g), g.battle, g)
    assert.equal(plain.factor?.factor, 1)
    assert.ok(sip.factor && sip.factor.why.length > 10)
    assert.deepEqual(sip.factor, moveFactor('pip', 'Sun Sip', t, 11, battlePlace(g)))
    const base = moves(active(g))[1].damage
    assert.equal(sip.damage, Math.max(1, Math.round(base * sip.factor.factor)))
    const foe = foeMove(g)!
    assert.equal(foe.factor?.factor, 1, 'Shardle is steady in all weather')
    assert.equal(catchChance(g), 0)
  }
  g.living.t = noon
  const day = factorOf(g, 'pip', 'Sun Sip')!.factor
  g.living.t = midnight
  const night = factorOf(g, 'pip', 'Sun Sip')!.factor
  assert.ok(day > night, `Sun Sip is stronger at noon (${day}) than at midnight (${night})`)
  const hp = g.battle!.foe.hp
  fight(g, 1)
  assert.ok(g.battle!.foe.hp < hp)
})

test('without a living world (old tests and tools) moves keep their base power', () => {
  const g = newGame()
  join(g, 'pip')
  encounter(g, 'pip')
  assert.equal(moves(active(g), g.battle, g)[0].factor, null)
  assert.equal(foeMove(g)!.factor, null)
})
