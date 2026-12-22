import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join, newGame, species, type Game, type Id } from '../src/game'
import { NIGHT, callOf, kinCall } from '../src/curiosity/calls'
import { CALL_ORDER, RULES, isEmerged, progressOf, stageOf } from '../src/curiosity/emergence'
import { nextQuestion } from '../src/curiosity/trail'
import { freshCuriosity } from '../src/curiosity/state'
import { freshLiving } from '../src/living/state'
import { DAY, type InstrumentId } from '../src/living/types'
import { INSTRUMENT_SPOTS } from '../src/living/kit'
import { skyAt } from '../src/living/almanac'
import { freshPlay } from '../src/play/save'
import { LORE } from '../src/curiosity/lore'

const ids = Object.keys(species) as Id[]
/** Spriglet has joined, seeds have been seen on the water, and an event has been and gone. */
function game(t = 134 * DAY + 600, seed = 7): Game {
  const g = newGame({ x: 0, y: 0 })
  g.living = freshLiving(seed)
  g.living.t = t
  g.curiosity = freshCuriosity()
  g.play = freshPlay()
  g.play.firsts['first-water'] = 5
  g.valley = { day: 100, brewing: null }
  join(g, 'pip', 10)
  g.curiosity.emerged.pip = 10
  return g
}

test('until all six are out there is always an invitation, it is a question, and it names nobody still hidden', () => {
  const kits: InstrumentId[][] = [[], ['stopwatch'], ['thermometer'], ['stopwatch', 'thermometer', 'compass', 'scratch']]
  const texts = new Set<string>()
  for (let seed = 1; seed <= 12; seed++)
    for (const kit of kits)
      for (let h = 0; h < 48; h += 1)
        for (const met of [[], ['dew'], ['dew', 'stone', 'ember'], ['dew', 'stone', 'ember', 'volt']] as Id[][]) {
          const g = game((60 + seed * 23) * DAY + h * 60, seed)
          for (const id of met) join(g, id, 20)
          g.living!.kit.push(...kit.filter((k) => !g.living!.kit.includes(k)))
          const call = kinCall(g)
          assert.ok(call, 'someone is always calling')
          assert.ok(!isEmerged(g, call.id))
          assert.ok(call.text.length <= 50 && call.text.endsWith('?'), call.text)
          assert.ok(call.hint.length <= 70 && !/—/.test(call.hint), call.hint)
          for (const id of ids) if (!isEmerged(g, id)) assert.ok(!`${call.text} ${call.hint}`.includes(species[id].name), `${call.text} spoils ${id}`)
          assert.equal(!!call.target, call.when !== 'wait', 'it points somewhere, unless it says to wait')
          texts.add(call.text)
        }
  assert.ok(texts.size > 8, 'and it is not always the same one: ' + texts.size)
})

test('a tool that is not in the bag yet is where it was left, and once it is there the call moves to the place itself', () => {
  const g = game()
  const first = kinCall(g)!
  assert.equal(first.id, 'dew')
  assert.deepEqual(first.target, INSTRUMENT_SPOTS.stopwatch && { x: Math.round(INSTRUMENT_SPOTS.stopwatch.x), y: Math.round(INSTRUMENT_SPOTS.stopwatch.y) })
  g.living!.kit.push('stopwatch')
  const second = kinCall(g)!
  assert.equal(second.id, 'dew')
  assert.notDeepEqual(second.target, first.target)
  assert.notEqual(second.text, first.text)
})

test('a kin that can come out now is called first, to its own spot; one that waits for the sky lets another be called', () => {
  const g = game()
  g.curiosity!.ready = { stone: 1 }
  assert.equal(stageOf(g, 'stone'), 'ready')
  const out = kinCall(g)!
  assert.equal(out.id, 'stone')
  assert.equal(out.when, 'out')
  assert.ok(RULES.stone.spots.some((s) => Math.round(s.x) === out.target!.x && Math.round(s.y) === out.target!.y))
  // Horolune only comes to a clear sky with the Moon up: by day it is not what the pill talks about.
  g.curiosity!.ready = { luna: 1 }
  assert.equal(callOf(g, 'luna').when, 'wait')
  assert.equal(callOf(g, 'luna').target, undefined)
  assert.notEqual(kinCall(g)!.id, 'luna')
})

test('the calls follow the order the kin are met in, and stop when all are out', () => {
  const g = game(),
    called: Id[] = []
  for (let i = 0; i < 6; i++) {
    const c = kinCall(g)
    if (!c) break
    called.push(c.id)
    join(g, c.id, 30 + i)
  }
  assert.equal(called.length, 5)
  assert.equal(new Set(called).size, 5)
  assert.ok(called.every((id) => CALL_ORDER.includes(id)))
  assert.equal(kinCall(g), undefined)
  assert.equal(nextQuestion(g).step, 'more')
})

test('the air wobbles over a stone only while the Sun warms it', () => {
  const seen = { sun: 0, not: 0 }
  for (let h = 0; h < 24 * 20; h++) {
    const g = game(134 * DAY + h * 60)
    g.living!.kit.push('stopwatch')
    const call = callOf(g, 'ember'),
      { sunny } = skyAt(g.living!.t, g.living!.seed)
    seen[sunny ? 'sun' : 'not']++
    assert.equal(/wobble/.test(call.text), sunny, call.text)
    assert.ok(call.target, 'and there is something to do in any weather')
  }
  assert.ok(seen.sun > 20 && seen.not > 20)
})

test('in the dark, with nothing to measure and nobody to come out, it asks about the night', () => {
  let nights = 0
  for (let h = 0; h < 24 * 30; h++) {
    const g = game(134 * DAY + h * 60)
    g.living!.kit.push('stopwatch', 'thermometer', 'compass', 'scratch')
    const c = kinCall(g)!
    if (c.when !== 'wait' || skyAt(g.living!.t, g.living!.seed).daylight) continue
    nights++
    assert.equal(c.text, NIGHT.text)
  }
  assert.ok(nights > 0)
})

test('what a kin needs is what its call asks for: every step a call reads is still there', () => {
  const g = game()
  for (const [id, n] of [['dew', 2], ['stone', 2], ['ember', 2], ['volt', 2], ['luna', 2]] as [Id, number][])
    assert.equal(progressOf(g, id).length, n, id + ' has the needs calls.ts takes apart')
  for (const id of ids) assert.ok(LORE[id].firstWords.length > 0)
})
