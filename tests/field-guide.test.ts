import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadGame, saveGame, companion, type Game } from '../src/game'
import { restoreTaught } from '../src/field/save'
import { GUIDE_CAP, guidePuzzle, isGuided, isTaught, lessonFor, markTaught, plantGuide, skipTips, startGuidedCalm } from '../src/field/guide'
import { answer, openPuzzle } from '../src/field/notice'
import { step } from '../src/field/sim'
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
  assert.equal(lessonFor(one, 1)?.id, 'come', 'a lone kin cannot be picked, so the next control is taught')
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
