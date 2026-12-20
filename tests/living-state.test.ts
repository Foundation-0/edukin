import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import { evidence, level, livingCount } from '../src/skills'
import { freshLiving, restoreLiving, trimReadings, NEW_GAME_START } from '../src/living/state'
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
    assert.equal(restoreLiving({ t }).t, NEW_GAME_START)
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

test('a save from before keeps its clock; new games start on 15 May at 08:00', () => {
  assert.equal(NEW_GAME_START, 134 * 1440 + 8 * 60)
  assert.equal(freshLiving(3).t, NEW_GAME_START)
  const old = restoreLiving({ t: START + 777, seed: 5, kit: ['stick', 'lens', 'compass'] })
  assert.equal(old.t, START + 777)
  assert.deepEqual(old.kit, ['stick', 'lens', 'compass'], 'an old save keeps its instruments')
})

test('readings, patterns and kit entries with the new ids survive a reload', () => {
  const l = freshLiving(9)
  const s = specimensOf('valley').find((x) => x.taxon === 'waterwheel')!
  l.kit.push('lantern', 'net')
  l.patterns.push('thunder-distance', 'cold-air-pools', 'damp-and-dark', 'wheel-and-rain')
  l.known.push('beech', 'sphagnum', 'magnetite')
  for (const [i, inv] of (
    ['thunder-time', 'compass-swing', 'wheel-turns', 'log-count', 'pond-dip', 'moss-squeeze', 'drip-time'] as const
  ).entries())
    l.readings.push({
      n: i + 1,
      investigation: inv,
      specimen: s.id,
      taxon: 'waterwheel',
      region: 'valley',
      t: l.t + i,
      value: 4,
      unit: 'x',
      grade: 'exact',
      extra: { seconds: 4 },
    })
  l.next = 8
  const back = restoreLiving(JSON.parse(JSON.stringify(l)))
  assert.deepEqual(back.kit, l.kit)
  assert.deepEqual(back.patterns, l.patterns)
  assert.deepEqual(back.known, l.known)
  assert.equal(back.readings.length, 7)
  assert.deepEqual(back.readings.map((r) => r.investigation), l.readings.map((r) => r.investigation))
  assert.deepEqual(back.readings[0].extra, { seconds: 4 })
})

test('a corrupt saved reading cannot crash the field book', () => {
  const rock = specimensOf('valley').find((s) => s.taxon === 'granite')!
  const water = specimensOf('valley').find((s) => s.kind === 'water')!
  const base = {
    investigation: 'rock-look',
    specimen: rock.id,
    taxon: rock.taxon,
    region: rock.region,
    t: START,
    value: 1,
    unit: 'identified',
    grade: 'exact',
  }
  const emptyFamily = restoreLiving({ readings: [{ ...base, n: 1, extra: { family: '' } }] })
  const r = emptyFamily.readings[0]
  assert.ok(!(r.extra?.family === ''), 'empty family must be dropped by restore')
  const emptyBank = restoreLiving({
    readings: [
      {
        investigation: 'water-speed',
        specimen: water.id,
        taxon: water.taxon,
        region: water.region,
        t: START,
        value: 1,
        unit: 'm/s',
        grade: 'exact',
        n: 2,
        extra: { bank: '' },
      },
    ],
  })
  assert.ok(!(emptyBank.readings[0].extra?.bank === ''), 'empty bank must be dropped by restore')
  // Taxon and region come from the specimen, not the save.
  const mismatched = restoreLiving({ readings: [{ ...base, n: 3, taxon: 'oak', region: 'shore' }] })
  assert.equal(mismatched.readings[0].taxon, rock.taxon)
  assert.equal(mismatched.readings[0].region, rock.region)
  // Huge times and values are damage.
  const huge = restoreLiving({
    readings: [
      { ...base, n: 4, t: 1e300 },
      { ...base, n: 5, t: START, value: 1e300 },
    ],
  })
  assert.equal(huge.readings.length, 0)
  // Readings come back newest last, and the version marker is stamped.
  const unsorted = restoreLiving({
    readings: [
      { ...base, n: 9 },
      { ...base, n: 4 },
    ],
  })
  assert.deepEqual(unsorted.readings.map((x) => x.n), [4, 9])
  assert.equal(unsorted.v, 2)
  // An unknown extra key is dropped, not kept.
  const extraKey = restoreLiving({ readings: [{ ...base, n: 6, extra: { family: 'igneous', payload: 'x' } }] })
  assert.equal(extraKey.readings[0].extra?.family, 'igneous')
  assert.equal(extraKey.readings[0].extra?.payload, undefined)
})
