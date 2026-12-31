import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadGame, saveGame, companion, type Game } from '../src/game'
import { restoreTaught } from '../src/field/save'
import {
  GUIDED_COOLDOWN, GUIDED_LIMIT, GUIDE_CAP, GUIDE_STEPS, STEP, goTick, guideEndLines, guideGo, guideHelper, guideHint, guideLine, guidePuzzle, guideKey, guideVisit, isGuided, isTaught,
  lessonFor, markTaught, plantGuide, skipTips, startGuidedCalm, trialSpot,
} from '../src/field/guide'
import { answer, openPuzzle } from '../src/field/notice'
import { drainEvents, step } from '../src/field/sim'
import { movesFor } from '../src/field/moves'
import { NEED_WANTS } from '../src/field/goals'
import { game } from './field-helpers'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

test('taught restores strictly and survives a save', () => {
  assert.deepEqual(restoreTaught(['focus', 'nope', 'first', 'first', 7]), ['first', 'focus'])
  assert.deepEqual(restoreTaught('x'), [])
  const g = game(['dew', 'pip'])
  markTaught(g, 'first')
  markTaught(g, 'pick')
  const s = store()
  assert.ok(saveGame(g, s as never))
  assert.deepEqual(loadGame(s as never)?.taught, ['first', 'pick'])
  g.taught = ['first', 'zzz'] as never
  const s2 = store()
  assert.ok(saveGame(g, s2 as never))
  assert.deepEqual(loadGame(s2 as never)?.taught, ['first'])
  const old = game(['dew'])
  const s3 = store()
  saveGame(old, s3 as never)
  assert.equal(loadGame(s3 as never)?.taught, undefined)
})

test('one control is taught per moment, in order, then the guide stops', () => {
  const g: Pick<Game, 'taught'> = {}
  const seen: string[] = []
  for (let i = 0; i < 6; i++) {
    const l = lessonFor(g, 2)
    if (!l) break
    seen.push(l.id)
    markTaught(g, l.id)
  }
  assert.deepEqual(seen, ['pick', 'come', 'bold', 'focus'])
  assert.equal(lessonFor(g, 3), null)
  const one: Pick<Game, 'taught'> = {}
  assert.equal(lessonFor(one, 1)?.id, 'pick', 'a lone kin is sent first: nobody is told to call back what they never sent')
  assert.match(lessonFor(one, 1)!.line, /Press 1 to choose your kin\. Press it again where you want it to help/)
  assert.match(lessonFor(one, 1, true)!.line, /Tap your kin, then tap where it should help/)
  markTaught(one, 'pick')
  assert.equal(lessonFor(one, 1)?.id, 'come')
  assert.match(lessonFor({}, 2)!.line, /Press 1 or 2/)
  const done: Pick<Game, 'taught'> = {}
  skipTips(done)
  assert.equal(lessonFor(done, 3), null)
})

test('the guided calm cannot be lost, has a glow, and a wrong answer leaves the right one', () => {
  const g = game(['dew', 'pip'])
  const m = startGuidedCalm(g, companion('ember'), g.position)!
  assert.ok(isGuided(g, m))
  assert.equal(m.units.filter((u) => u.side === 'ally').length, 1)
  assert.equal(m.units.find((u) => u.side === 'ally')!.species, 'dew')
  const glow = plantGuide(m, g.position)
  const p = guidePuzzle(m, glow)
  assert.equal(p.steps[0].options.length, 3)
  assert.ok(p.dash)
  m.puzzle = p
  const wrong = p.steps[0].options.find((o) => o.id !== p.right[0])!
  assert.notEqual(wrong.id, p.right[0])
  const r = answer(m, p.id, p.right[0])
  assert.ok(r.right && r.done)
  for (let i = 0; i < 200; i++) step(m, 0.5)
  assert.ok(m.goal.kind === 'calm' && m.goal.calm > 10)
  assert.notEqual(m.over, 'lost', 'it cannot be lost')
  assert.ok(m.units.every((u) => !u.downed))
  markTaught(g, 'first')
  assert.ok(isTaught(g, 'first') && !isGuided(g, m))
  void GUIDE_CAP
  void openPuzzle
})

test('the guided moment asks first: a prediction with three pictures, a wrong idea is tried, the right one lights the puddle', () => {
  const g = game(['dew', 'pip'])
  const m = startGuidedCalm(g, companion('ember'), g.position)!
  const glow = plantGuide(m, g.position)
  const p = guidePuzzle(m, glow)
  assert.equal(GUIDE_STEPS[STEP.predict].id, 'predict')
  assert.equal(GUIDE_STEPS[STEP.walk].id, 'walk')
  assert.match(p.steps[0].prompt, /It is too hot\. What do you think will cool it\?/)
  const texts = p.steps[0].options.map((o) => o.text).sort()
  assert.deepEqual(texts, ['A warm rock', 'The Sun', 'The puddle'])
  assert.ok(p.steps[0].options.every((o) => o.icon), 'each answer has a picture')
  assert.equal(guideKey(p, p.right[0]), 'water')
  const wrong = p.steps[0].options.find((o) => o.id !== p.right[0])!
  const hint = guideHint(p, wrong.id, 'Rillip')
  assert.match(hint, /Rillip tried it\. The calm bar did not move\./)
  assert.match(hint, /does not cool anyone/)
  // The wrong idea is tried at a spot inside the grid, beside the wild kin, on a different side for each idea.
  const hero = g.position
  const sun = trialSpot(m, hero, 'sun'),
    rock = trialSpot(m, hero, 'rock')
  const w = m.units.find((u) => u.side === 'wild')!
  for (const q of [sun, rock]) {
    assert.ok(Math.hypot(q.x - w.pos.x, q.y - w.pos.y) <= 36)
    assert.ok(q.x >= m.grid.origin.x && q.x <= m.grid.origin.x + 384 && q.y >= m.grid.origin.y && q.y <= m.grid.origin.y + 384)
  }
  assert.ok(Math.hypot(sun.x - rock.x, sun.y - rock.y) > 20)
  assert.match(guideLine(GUIDE_STEPS[STEP.walk], false), /press E/)
  assert.doesNotMatch(guideLine(GUIDE_STEPS[STEP.walk], true), /press E|Press E/)
  assert.match(guideLine(GUIDE_STEPS[STEP.walk], true), /tap it/)
})

test('the guided accident cooldown outlasts the guided moment', () => {
  const g = game(['dew', 'pip'])
  const m = startGuidedCalm(g, companion('ember'), g.position)!
  assert.ok(GUIDED_COOLDOWN > GUIDED_LIMIT * 2)
  assert.equal(m.units.find((u) => u.side === 'wild')!.cd[0], GUIDED_COOLDOWN)
  // Even counted down twice a second it never reaches zero inside the limit.
  assert.ok(m.units.find((u) => u.side === 'wild')!.cd[0] - GUIDED_LIMIT * 2 > 0)
})

test('Spriglet has no cooling move, yet the guided helper still reaches the puddle and splashes', () => {
  const g = game(['pip'])
  // The fact behind the old blocker: none of its four moves is a cooling one.
  assert.deepEqual(movesFor('pip', 4, NEED_WANTS.hot), [])
  assert.equal(guideHelper(g)?.id, 'pip')
  const m = startGuidedCalm(g, companion('ember'), g.position)!
  const helper = m.units.find((u) => u.side === 'ally')!
  assert.equal(helper.species, 'pip')
  const glow = plantGuide(m, g.position)
  assert.equal(guidePuzzle(m, glow).dash, null, 'no move to dash with')
  // Hold the calm where the guide's cap leaves it, then send the helper.
  const calm0 = (m.goal as { calm: number }).calm
  const go = guideGo(m, glow)!
  assert.equal(go.kind, 'lend')
  assert.equal(go.helper, helper.key)
  let castAt = -1
  let near = Infinity
  let landed = false
  let calmed = false
  for (let i = 0; i < 160; i++) {
    step(m, 0.25)
    if (goTick(m, go) && castAt < 0) {
      castAt = i
      near = Math.hypot(helper.pos.x - glow.x, helper.pos.y - glow.y)
    }
    for (const e of drainEvents(m)) {
      if (e.kind === 'move' && e.by === helper.key) landed = true
      if (e.kind === 'calm' && e.why) calmed = true
    }
    if (landed) break
  }
  assert.ok(castAt >= 0, 'the splash was thrown')
  assert.ok(near <= 24, 'the helper stood at the puddle when it threw it: ' + near)
  assert.ok(landed, 'the splash landed as a real move')
  assert.ok(calmed, 'the splash met the wild kin need, so the calm rule fired')
  assert.ok((m.goal as { calm: number }).calm > calm0, 'the calm rose because of it')
  assert.equal(helper.downed, false)
})

test('in the watch step a kin that cannot cool walks up to the wild one, and nothing is said to have helped', () => {
  for (const id of ['pip', 'stone', 'luna', 'volt', 'ember'] as const) {
    const g = game([id])
    const m = startGuidedCalm(g, companion('dew'), g.position)!
    const helper = m.units.find((u) => u.side === 'ally')!,
      wild = m.units.find((u) => u.side === 'wild')!
    helper.pos = { x: wild.pos.x - 48, y: wild.pos.y + 8 }
    m.player = { x: wild.pos.x - 120, y: wild.pos.y + 60 }
    let there = false
    while (m.time < 5 && !there) {
      there = guideVisit(m, helper.key)
      step(m, 0.05)
    }
    assert.ok(there, id + ' gets there')
    for (let k = 0; k < 60; k++) (guideVisit(m, helper.key), step(m, 0.05))
    assert.ok(Math.hypot(helper.pos.x - wild.pos.x, helper.pos.y - wild.pos.y) < 45, id + ' stays by it')
    assert.equal((m.goal as { met: number }).met, 0, id + ' met no need')
  }
  const dew = game(['dew'])
  const m = startGuidedCalm(dew, companion('ember'), dew.position)!
  assert.equal(guideVisit(m, 'dew'), false, 'one that can cool is left to try')
  assert.match(guideLine(GUIDE_STEPS[STEP.predict], false, true), /helped a little/)
  assert.doesNotMatch(guideLine(GUIDE_STEPS[STEP.predict], false, false), /helped/)
})

test('a kin that can cool dashes with its own move', () => {
  const g = game(['dew'])
  const m = startGuidedCalm(g, companion('ember'), g.position)!
  const glow = plantGuide(m, g.position)
  assert.ok(guidePuzzle(m, glow).dash)
  const go = guideGo(m, glow)!
  assert.equal(go.kind, 'dash')
  const helper = m.units.find((u) => u.side === 'ally')!
  assert.equal(helper.plan.kind, 'work')
})

test('the end lines claim a splash only when one happened', () => {
  const yes = guideEndLines('Spriglet', 'Cindrift', true)
  assert.match(yes[0], /Spriglet splashed water on Cindrift/)
  assert.ok(yes.some((l) => /heat/.test(l)))
  assert.ok(!yes.some((l) => /shade/i.test(l)), 'shade is not what was used')
  const no = guideEndLines('Spriglet', 'Cindrift', false)
  assert.ok(no.every((l) => !/splash|water|shade/i.test(l)), no.join(' '))
})
