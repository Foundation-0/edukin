// The world-side rules of the curious valley (src/curiosity/worldlayer.ts): the walking grid built fast,
// tells, what the lead companion notices and asks, when a companion reveals itself, the stepping stones,
// wonder sightings, ambient levels and the lens hint before the first companion.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ids, newGame, type Game } from '../src/game'
import { freshLiving } from '../src/living/state'
import { freshCuriosity } from '../src/curiosity/state'
import { specimenBlocks, specimensOf } from '../src/living/specimens'
import { Trails, steppingStonesOpen } from '../src/land'
import { QUESTIONS } from '../src/curiosity/questions'
import type { Place, WonderId } from '../src/curiosity/types'
import type { Living, Specimen, TaxonId } from '../src/living/types'
import {
  LENS_HELP_SECONDS,
  NOTICE_RANGE,
  REVEAL_RANGE,
  WonderWatch,
  ambientLevels,
  chooseNotice,
  freshInvestigations,
  glintLight,
  lensHelps,
  nearestPlants,
  noticeGap,
  questionFor,
  questionsNear,
  revealDue,
  revealSpot,
  stampBoxes,
  stonesOpen,
  tells,
  waterDistance,
} from '../src/curiosity/worldlayer'

const SEED = 7
const game = (): Game => {
  const g = newGame()
  g.team = []
  g.living = freshLiving(SEED)
  g.curiosity = freshCuriosity()
  return g
}
const valley = specimensOf('valley')
const byKind = (kind: Specimen['kind']) => valley.find((s) => s.kind === kind)!

test('stamping the specimen boxes gives exactly the walls Trails builds from them, before and after opening', () => {
  const blocks = specimenBlocks('valley')
  const slow = new Trails(blocks),
    fast = new Trails([])
  stampBoxes(fast, blocks)
  const diff = (a: Trails, b: Trails) => a.walls.reduce((n, w, i) => n + Number(w !== b.walls[i]), 0)
  assert.equal(diff(slow, fast), 0)
  for (const key of ['stepping-stones', 'echo-cave'] as const) {
    slow.setOpen(key, true)
    fast.setOpen(key, true)
    stampBoxes(fast, blocks)
    assert.equal(diff(slow, fast), 0, key + ' opened')
    slow.setOpen(key, false)
    fast.setOpen(key, false)
    stampBoxes(fast, blocks)
    assert.equal(diff(slow, fast), 0, key + ' closed')
  }
})

test('tells: unexamined specimens tell, examined ones only with something new to do', () => {
  const s = byKind('tree')
  assert.equal(tells(s, [], new Set()), true)
  assert.equal(tells(s, [s.id], new Set()), false)
  assert.equal(tells(s, new Set([s.id]), new Set([s.id])), true)
})

test('fresh investigations: only changeable or instrument-gated ones, possible now, never done on the taxon', () => {
  const s = byKind('tree'),
    living: Living = freshLiving(SEED)
  const always = () => ({ ok: true }) as const
  const fresh = freshInvestigations(s, living, always)
  assert.ok(fresh.length > 0, 'a tree has something that comes and goes')
  assert.ok(!fresh.includes('tree-bark' as never), 'bark is always there, so it never makes a tree tell again')
  assert.deepEqual(freshInvestigations(s, living, () => ({ ok: false, reason: 'not now' }) as never), [])
  // Once done on any specimen of the taxon, it stops calling.
  const done = fresh[0]
  living.readings.push({ investigation: done, taxon: s.taxon, specimen: 'other', t: 0 } as never)
  assert.ok(!freshInvestigations(s, living, always).includes(done))
})

test('rock glints are dull at night and under thick cloud', () => {
  assert.equal(glintLight(true, 0), 1)
  assert.ok(glintLight(true, 1) < glintLight(true, 0.2))
  assert.ok(glintLight(false, 0) < glintLight(true, 1))
})

test('notice gaps are 20 to 60 seconds, fixed by the seed', () => {
  for (let n = 0; n < 200; n++) {
    const v = noticeGap(SEED, n)
    assert.ok(v >= 20 && v < 60)
    assert.equal(v, noticeGap(SEED, n))
  }
  assert.notEqual(noticeGap(SEED, 1), noticeGap(SEED, 2))
})

test('the companion notices the most interesting unexamined thing nearby', () => {
  const asked = (Object.values(QUESTIONS).flatMap((q) => q!.near) as TaxonId[])[0]
  const withQuestion = valley.find((s) => s.taxon === asked)!
  const without = valley.find((s) => !questionsNear(s.taxon).length && s.kind === withQuestion.kind) ?? valley.find((s) => !questionsNear(s.taxon).length)!
  const living = { seen: [] as string[], known: [] as TaxonId[] }
  // Same distance: the one with a question wins.
  assert.equal(chooseNotice([{ specimen: without, distance: 40 }, { specimen: withQuestion, distance: 40 }], living), withQuestion)
  // Examined things and things beyond range are never noticed.
  assert.equal(chooseNotice([{ specimen: withQuestion, distance: 40 }], { ...living, seen: [withQuestion.id] }), undefined)
  assert.equal(chooseNotice([{ specimen: withQuestion, distance: NOTICE_RANGE + 1 }], living), undefined)
  // A kind the child cannot name beats one they can, other things equal.
  const other = valley.find((s) => s.taxon !== withQuestion.taxon && questionsNear(s.taxon).length && s.kind === withQuestion.kind)
  if (other) {
    const pick = chooseNotice([{ specimen: withQuestion, distance: 40 }, { specimen: other, distance: 40 }], { seen: [], known: [withQuestion.taxon] })
    assert.equal(pick, other)
  }
})

test('the question asked matches the thing noticed and prefers one not yet heard', () => {
  const taxa = [...new Set(Object.values(QUESTIONS).flatMap((q) => q!.near))] as TaxonId[]
  for (const t of taxa) {
    const all = questionsNear(t)
    for (let n = 0; n < 6; n++) {
      const k = questionFor(t, [], SEED, n)!
      assert.ok(QUESTIONS[k]!.near.includes(t))
      if (all.length > 1) assert.notEqual(questionFor(t, [k], SEED, n), k)
    }
    // Once every question has been heard, one is still asked.
    assert.ok(questionFor(t, all, SEED, 0))
  }
  const silent = valley.find((s) => !questionsNear(s.taxon).length)
  if (silent) assert.equal(questionFor(silent.taxon, [], SEED, 0), undefined)
})

test('a ready companion reveals only near its spot and when the world allows; never two at once', () => {
  const g = game(),
    spot: Place = { x: 100, y: 100, altitude: 0 }
  const rules = (ready: string[], allow = true) => ({
    stage: (_g: Game, id: string) => (ready.includes(id) ? ('ready' as const) : ('hidden' as const)),
    ready: () => allow,
    spots: () => [spot],
  })
  assert.equal(revealDue(g, 0, { x: 100, y: 100 }, rules([]) as never), null)
  assert.equal(revealDue(g, 0, { x: 100 + REVEAL_RANGE + 40, y: 100 }, rules(['pip']) as never), null)
  assert.equal(revealDue(g, 0, { x: 110, y: 100 }, rules(['pip'], false) as never), null)
  const both = [ids[1], ids[0]]
  const due = revealDue(g, 0, { x: 140, y: 100 }, rules(both) as never)!
  assert.ok(due, 'due when near and allowed')
  assert.equal(due.id, ids[0], 'the first in game order wins, one at a time')
  // Out from the trunk toward the hero, onto open ground.
  assert.ok(due.spot.x > spot.x && due.spot.x <= 140)
})

test('the reveal spot steps out toward the hero onto walkable ground; river and ring spots stay put', () => {
  const spot: Place = { x: 0, y: 0, altitude: 0 }
  const s = revealSpot('pip', spot, { x: 60, y: 0 }, (x) => x >= 32)
  assert.ok(s.x >= 32 && s.x <= 60 && s.y === 0)
  assert.deepEqual(revealSpot('dew', spot, { x: 60, y: 0 }, () => false), spot)
})

test('the stepping stones open only on a low river after a week with no rain', () => {
  for (const f of [0.6, 0.9, 1.01, 1.03, 1.5]) {
    assert.equal(stonesOpen(f, 0), steppingStonesOpen(f))
    assert.equal(stonesOpen(f, 0.2), false)
  }
})

test('each wonder is reported once a spell, when it is both happening and in view', () => {
  const w = new WonderWatch(),
    on = new Map<WonderId, number>([['rainbow', 0.5]])
  assert.deepEqual(w.update(on, new Set()), [])
  assert.deepEqual(w.update(on, new Set(['rainbow'])), [{ id: 'rainbow', strength: 0.5 }])
  assert.deepEqual(w.update(on, new Set()), [])
  assert.deepEqual(w.update(on, new Set(['rainbow'])), [], 'walking to and fro does not report it again')
  assert.deepEqual(w.update(new Map(), new Set()), [])
  assert.equal(w.update(on, new Set(['rainbow'])).length, 1, 'a new spell is a new sighting')
})

test('ambient levels follow the valley: rain, snow, water nearby, wind, the cave', () => {
  const base = { chorus: 0, rain: 0, snow: false, water: 1000, flow: 1, wind: 0 }
  assert.deepEqual(ambientLevels(base), { dawnChorus: 0, rain: 0, river: 0, wind: 0 })
  assert.equal(ambientLevels({ ...base, rain: 16 }).rain, 1)
  assert.equal(ambientLevels({ ...base, rain: 16, snow: true }).rain, 0)
  assert.ok(ambientLevels({ ...base, water: 0, flow: 2 }).river > ambientLevels({ ...base, water: 0, flow: 1 }).river)
  assert.ok(ambientLevels({ ...base, water: 50 }).river > ambientLevels({ ...base, water: 150 }).river)
  assert.ok(ambientLevels({ ...base, wind: 8, cave: true }).wind < ambientLevels({ ...base, wind: 8 }).wind)
  assert.equal(ambientLevels({ ...base, chorus: 0.7 }).dawnChorus, 0.7)
  // Standing in the river is no distance from water; the meadow by the cottage is some way off.
  assert.equal(waterDistance(0, 400), Math.max(0, waterDistance(0, 400)))
  assert.ok(waterDistance(-200, -60) > 50)
})

test('the hand lens helps only before the first companion, for the first two minutes', () => {
  const g = game()
  assert.equal(lensHelps(g, 0), true)
  assert.equal(lensHelps(g, LENS_HELP_SECONDS + 1), false)
  g.curiosity!.emerged.pip = 10
  assert.equal(lensHelps(g, 0), false)
  const plants = nearestPlants(valley, [], { x: 0, y: 0 })
  assert.ok(plants.length > 0 && plants.length <= 3)
  assert.ok(plants.every((s) => ['tree', 'shrub', 'flower', 'moss'].includes(s.kind)))
  const d = plants.map((s) => Math.hypot(s.x, s.y))
  assert.deepEqual(d, [...d].sort((a, b) => a - b))
  assert.ok(!nearestPlants(valley, [plants[0].id], { x: 0, y: 0 }).includes(plants[0]))
})
