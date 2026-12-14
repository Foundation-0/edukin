import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import { evidence, level, livingCount } from '../src/skills'
import { freshLiving, restoreLiving, trimReadings } from '../src/living/state'
import { record } from '../src/living/investigations'
import { progress } from '../src/living/patterns'
import { specimensOf } from '../src/living/specimens'
import { START } from '../src/living/types'
import type { Reading, TaxonId } from '../src/living/types'

test('living marks do not enter evidence and raise the level slowly', () => {
  const g = newGame()
  const base = level(g)
  g.living = freshLiving(7)
  g.living.known = ['oak', 'willow']
  assert.equal(level(g), base, 'two identifications add no level')
  const nodes = evidence(g).size
  g.living.known = ['oak', 'willow', 'birch', 'alder', 'apple', 'pine', 'spruce', 'bramble', 'hazel', 'bilberry']
  assert.equal(evidence(g).size, nodes)
  assert.equal(livingCount(g), 10)
  assert.equal(level(g), base + 2)
})

test('a bad clock in a save is repaired', () => {
  for (const t of [1e300, Infinity, NaN, -5, 'x', null, 1e10])
    assert.equal(restoreLiving({ t }).t, START)
  assert.equal(restoreLiving({ t: START + 5000 }).t, START + 5000)
  for (const raw of [null, 1, 'x', [], { readings: 5, kit: 'x', picked: 3 }, { readings: [null, 1, {}] }])
    assert.doesNotThrow(() => restoreLiving(raw))
})

test('trimReadings drops the oldest unprotected readings first', () => {
  const living = freshLiving(7)
  const mk = (n: number): Reading => ({
    n,
    investigation: 'tree-leaf',
    specimen: 'x',
    taxon: 'oak' as TaxonId,
    region: 'valley',
    t: START,
    value: 1,
    unit: 'm',
    grade: 'exact',
  })
  living.readings = Array.from({ length: 250 }, (_, i) => mk(i + 1))
  trimReadings(living, new Set([1, 2]))
  assert.equal(living.readings.length, 240)
  assert.deepEqual(living.readings.slice(0, 3).map((r) => r.n), [1, 2, 13])
  assert.equal(living.readings.at(-1)!.n, 250)
})

test('recording past the cap keeps readings a pattern relies on', () => {
  const living = freshLiving(7)
  const s = specimensOf('valley').find((x) => x.tree)!
  const mkProc = () => ({
    investigation: 'tree-leaf' as const,
    specimen: s.id,
    result: { value: 1, unit: 'm' },
  })
  const first = record(living, mkProc() as never, 'exact')
  for (let i = 0; i < 260; i++) record(living, mkProc() as never, 'exact')
  assert.equal(living.readings.length, 240)
  const held = new Set(progress(living).flatMap((p) => p.filled.filter(Boolean).map((r) => r!.n)))
  for (const n of held) assert.ok(living.readings.some((r) => r.n === n))
  void first
})
