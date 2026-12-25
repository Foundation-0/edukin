/** The toy at the heart of the valley: pick, blow and watch; a stroke for your own kin; and how things answer a hand. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { airAt } from '../src/physics/air'
import { BREATH_U0, breathe } from '../src/physics/hands'
import { AIR } from '../src/physics/units'
import { answerOf, heardBoth, touchVerb } from '../src/play/answers'
import { BREATH_ALL, BREATH_IN, BREATH_OUT, breathAt, breathPose, lettingTimes, mouthWay, type Breath } from '../src/play/breath'
import { BRUSH } from '../src/play/clocks'
import { FALL, HAND, release, stepSeeds, type SeedAir } from '../src/play/seeds'
import { brushes, pickSpot } from '../src/play/stand'
import { GLAD, MORE, stepGlad, stroke, twirls } from '../src/play/stroke'
import type { Seed } from '../src/play/types'
import { specimensOf } from '../src/living/specimens'
import type { Specimen } from '../src/living/types'

const dice = (seed = 7) => {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}
const span = (list: number[]) => Math.max(...list) - Math.min(...list)

/** A clock blown by a hero who faces `way` (1 downwind, -1 into the wind), in the valley's own air. */
function blown(windSpeed: number, way: 1 | -1, seed = 7) {
  const rand = dice(seed),
    breeze = { windFrom: 270, windSpeed },
    seeds = release({ x: 0, y: 0 }, HAND, 13, 'hero', rand),
    breath: Breath = { at: { x: -15 * way, y: 0 }, dir: { x: way, y: 0 }, k: 0 },
    lungs = { air: 1 }
  let t = 0
  lettingTimes(13, rand).forEach((t, i) => (seeds[i].age = -t))
  const air: SeedAir = {
    wind: (x, y, z = 1) => {
      const w = airAt({ breeze, t }, x, y, z),
        b = breathAt(breath, x, y, z * AIR - 19)
      return { x: w.x + b.x, y: w.y + b.y }
    },
    lift: (x, y, z = 1) => breathAt(breath, x, y, z * AIR - 19).z * AIR,
    ground: () => 'grass',
  }
  const down: { x: number; t: number }[] = []
  return {
    seeds,
    down,
    run(seconds: number) {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        t += 1 / 60
        // One whole breath from full lungs, as the child's own is.
        breath.k = breathe(lungs, t >= BREATH_IN && t < BREATH_IN + BREATH_OUT, 1, 1 / 60) / BREATH_U0
        for (const d of stepSeeds(seeds, 1 / 60, air)) down.push({ x: d.x, t })
      }
      return this
    },
  }
}

test('a head empties seed by seed over a breath, thick at first and one by one at the end', () => {
  const times = lettingTimes(13, dice())
  assert.equal(times.length, 13)
  assert.ok(times[0] >= BREATH_IN && times[0] < BREATH_IN + 0.1, 'the first goes as the breath starts: ' + times[0])
  assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]), 'in order')
  assert.ok(times[12] <= BREATH_IN + BREATH_OUT, 'none is left when the breath is over: ' + times[12])
  assert.ok(times[4] - times[0] < times[12] - times[8], 'the last ones hang on longer')
  const now = blown(3, 1).run(0.7).seeds
  assert.ok(now.some((s) => s.age > 0) && now.some((s) => s.age < 0), 'part way through, some fly and some still sit')
})

test('blown seeds string out along the wind so that one can be followed by eye', () => {
  for (const wind of [2.8, 4, 6]) {
    const seeds = blown(wind, 1).run(3).seeds
    assert.equal(seeds.length, 13, 'all of them up after three seconds')
    const long = span(seeds.map((s) => s.x)),
      tall = span(seeds.map((s) => s.y - s.h))
    assert.ok(long > 30 && long < 130, `a string and not a blob, at ${wind} m/s: ${long.toFixed(0)} units long`)
    assert.ok(tall > 9, 'and not one flat line either: ' + tall.toFixed(0))
  }
  // They come down one after another, some near and some far.
  const all = blown(2.8, 1).run(14)
  assert.equal(all.seeds.length, 0)
  assert.ok(span(all.down.map((d) => d.t)) > 1.5, 'over more than a second and a half')
  assert.ok(span(all.down.map((d) => d.x)) > 40, 'and over a stretch of grass')
})

test('the breath only gets the seeds off the head: the wind decides where they go', () => {
  const mean = (list: { x: number }[]) => list.reduce((a, d) => a + d.x, 0) / list.length
  const withIt = mean(blown(4, 1).run(14).down),
    against = mean(blown(4, -1).run(14).down)
  assert.ok(against > 25, 'blown into the wind, they still come down downwind: ' + against)
  assert.ok(withIt > against, 'only not as far')
  // Right at the start they do go the way they were blown.
  const early = blown(1.2, -1).run(0.5).seeds.filter((s) => s.age > 0)
  assert.ok(mean(early) < 0, 'the breath is felt first: ' + mean(early))
})

test('each seed falls at its own speed, close to the usual one, and no swirl of air lifts it by itself', () => {
  const seeds = release({ x: 0, y: 0 }, HAND, 400, 'hero', dice())
  const falls = seeds.map((s) => s.fall!)
  const m = falls.reduce((a, b) => a + b, 0) / falls.length,
    sd = Math.sqrt(falls.reduce((a, b) => a + (b - m) ** 2, 0) / falls.length)
  assert.ok(Math.abs(m - 1) < 0.03, 'the mean is the usual fall speed: ' + m)
  assert.ok(sd > 0.1 && sd < 0.2, 'about 15 percent either way: ' + sd)
  const flying: Seed[] = seeds.slice(0, 60).map((s) => ({ ...s, age: 0, h: 60 }))
  const still: SeedAir = { wind: () => ({ x: 3, y: 0 }), lift: () => 0, ground: () => 'grass' }
  let last = flying.map((s) => s.h)
  for (let i = 0; i < 240; i++) {
    stepSeeds(flying, 1 / 60, still)
    flying.forEach((s, k) => assert.ok(s.h <= last[k] + 1e-9, 'it never climbs in air that does not rise'))
    last = flying.map((s) => s.h)
  }
  assert.ok(flying.every((s) => (s.up ?? 0) === 0))
  assert.ok(Math.abs(60 - last.reduce((a, b) => a + b, 0) / 60 - 4 * FALL) < 1.5, 'and together they sink at the usual speed')
})

test('a breath reaches out the way the hero faces, fades with distance, and is over when the lungs are empty', () => {
  const b: Breath = { at: { x: 0, y: 0 }, dir: mouthWay('left'), k: 0.8 }
  const near = breathAt(b, -10, 0),
    far = breathAt(b, -50, 0)
  assert.ok(near.x < -3 && near.y === 0, 'strong at the clock: ' + near.x)
  assert.ok(far.x < 0 && Math.abs(far.x) < Math.abs(near.x) / 3, 'weak a few steps off')
  assert.ok(Math.abs(breathAt(b, 20, 0).x) === 0, 'nothing behind')
  assert.ok(Math.abs(breathAt(b, -10, 30).x) < 0.1, 'nothing to the side')
  assert.equal(breathAt({ ...b, k: 0 }, -10, 0).x, 0, 'no air, no breath')
  // The lungs give it: hard at first, softer as they empty, and next to nothing is left after one whole breath.
  const lungs = { air: 1 },
    first = breathe(lungs, true, 1, 1 / 60)
  let last = first
  for (let t = 0; t < BREATH_OUT; t += 1 / 60) {
    const u = breathe(lungs, true, 1, 1 / 60)
    assert.ok(u <= last, 'it only gets softer')
    last = u
  }
  assert.ok(last < first / 2 && lungs.air < 0.15, `spent: ${last} m/s, ${lungs.air} left`)
  assert.ok(breathPose(0) && breathPose(BREATH_IN + 0.1)!.lean > 0, 'the hero draws breath, then leans in')
  assert.equal(breathPose(BREATH_ALL), undefined)
})

test('the hero stands beside a clock and in front of its patch, in the open, and never walks through it', () => {
  const hero = { x: 0, y: 0 },
    clock = { x: 60, y: 30 },
    free = () => 0
  const p = pickSpot(hero, clock, free, 26)
  assert.ok(p.x < clock.x && Math.abs(p.y - clock.y) < 4, 'beside it, on the side it came from')
  assert.ok(Math.hypot(p.x - clock.x, p.y - clock.y) < 24, 'within reach of a hand')
  assert.ok(!brushes(hero, p, clock) && Math.abs(p.x - clock.x) > BRUSH, 'without brushing it')
  assert.ok(pickSpot(hero, clock, free, 26, 38).y >= 38, 'in front of the leaves of the patch')
  // Something is drawn over the near side: it goes round to the other.
  const round = pickSpot({ x: 60, y: 90 }, clock, (x) => (x < 60 ? 3 : 0), 26)
  assert.ok(round.x > clock.x)
  // Covered everywhere: the least covered place. No place at all: a step short, as before.
  assert.ok(pickSpot(hero, clock, (x) => (x < 45 ? 1 : 3), 26).x < 45)
  const last = pickSpot(hero, clock, () => Infinity, 26)
  assert.ok(Math.abs(Math.hypot(last.x - clock.x, last.y - clock.y) - 14) < 0.01)
  assert.ok(brushes({ x: 0, y: 30 }, { x: 100, y: 30 }, clock) && !brushes({ x: 0, y: 60 }, { x: 100, y: 60 }, clock))
})

test('your own kin is glad every time it is stroked, and gladder when you go on', () => {
  const hero = { x: 0, y: 0 },
    kin = { x: 30, y: 5 },
    open = () => true
  let k = stroke(undefined, kin, hero)
  assert.equal(k.coming, false)
  let high = 0,
    seconds = 0
  while (stepGlad(k, 1 / 60, hero, open)) {
    high = Math.max(high, k.hop)
    seconds += 1 / 60
  }
  assert.ok(high > 6, 'it hops: ' + high)
  assert.equal(k.face, -1, 'looking at the hero')
  assert.ok(Math.abs(seconds - GLAD) < 0.1)
  k = stroke(k, kin, hero)
  assert.equal(k.n, 2, 'a second stroke soon after counts on')
  k = stroke(k, kin, hero)
  assert.ok(twirls(k), 'and the third is a twirl')
  stepGlad(k, 0.2, hero, open)
  assert.equal(k.face, 1, 'it turns right round')
  assert.equal(stroke({ ...k, t: MORE }, kin, hero).n, 1, 'after a pause it starts again')
  // With reduced motion it does not hop.
  const calm = stroke(undefined, kin, hero)
  stepGlad(calm, 0.15, hero, open, true)
  assert.equal(calm.hop, 0)
})

test('a kin some way off comes to be stroked, and does not go through a wall to do it', () => {
  const hero = { x: 0, y: 0 }
  const k = stroke(undefined, { x: 140, y: 0 }, hero)
  assert.equal(k.coming, true)
  for (let i = 0; i < 90 && k.coming; i++) stepGlad(k, 1 / 60, hero, () => true)
  assert.ok(!k.coming && Math.abs(k.x) < 34, 'it has come over: ' + k.x)
  const shut = stroke(undefined, { x: 140, y: 0 }, hero)
  stepGlad(shut, 1 / 60, hero, (x) => x > 139)
  assert.equal(shut.coming, false, 'it is glad where it is')
  assert.ok(shut.x > 139)
})

test('everything a hand can reach answers first, and only doors and signs do not', () => {
  const all = specimensOf('valley')
  for (const s of all)
    if (s.taxon === 'cottage' || s.taxon === 'signpost') assert.equal(answerOf(s), undefined)
    else {
      assert.ok(answerOf(s), `${s.taxon} answers`)
      assert.ok(touchVerb(s), `${s.taxon} has a word for it`)
    }
  const like = (kind: Specimen['kind'], taxon: string) => answerOf({ kind, taxon } as Specimen)
  // Grains locked together ring, grains glued together thud.
  for (const t of ['granite', 'basalt', 'marble', 'slate', 'quartz', 'magnetite', 'flowstone']) assert.equal(like('rock', t), 'ring', t)
  for (const t of ['sandstone', 'limestone']) assert.equal(like('rock', t), 'thud', t)
  const heard = new Set(all.filter((s) => s.kind === 'rock').map((s) => answerOf(s)))
  assert.deepEqual([...heard].sort(), ['ring', 'thud'], 'the valley has both to find')
  // A poisonous toadstool is on the list: they are blown on and never touched.
  assert.equal(touchVerb({ kind: 'fungus', taxon: 'flyagaric' } as Specimen), 'Blow on')
  assert.equal(heardBoth({ rang: 4 }), false)
  assert.equal(heardBoth({ rang: 1, thud: 1 }), true)
})
