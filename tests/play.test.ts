import assert from 'node:assert/strict'
import { test } from 'node:test'
import { specimensOf } from '../src/living/specimens'
import { river, riverWidth, water } from '../src/land'
import { downwind, gustAt, windAt, DRIFT } from '../src/play/wind'
import { fineMorning, fineStart } from '../src/play/morning'
import { skyAt } from '../src/living/almanac'
import { NEW_GAME_START } from '../src/living/state'
import {
  GROWS,
  REGROW,
  SOWN_MAX,
  headOf,
  sownClock,
  takesRoot,
  tidyBlown,
  wildClocks,
} from '../src/play/clocks'
import { FALL, HAND, STALK, landingGuess, release, stepSeeds, type SeedAir } from '../src/play/seeds'
import {
  BOLD,
  FILL,
  STILL_CAP,
  TRUST_SEED,
  freshShy,
  pet,
  shyRadius,
  stepShy,
  type Shy,
  type ShyEvent,
  type ShyWorld,
} from '../src/play/shy'
import { freshPlay, restorePlay } from '../src/play/save'
import type { Seed } from '../src/play/types'
import { AIR } from '../src/physics/units'

/** A steady stream of numbers from 0 up to 1, the same every run. */
const dice = (seed = 7) => {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}
const steady = (wind: { x: number; y: number }, lift = 0): SeedAir => ({
  wind: () => wind,
  lift: () => lift,
  ground: () => 'grass',
})
const fly = (seeds: Seed[], air: SeedAir) => {
  const down = []
  for (let i = 0; i < 4000 && seeds.length; i++) down.push(...stepSeeds(seeds, 1 / 60, air))
  return down
}
const mean = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length

test('the wind blows toward where the almanac says it does not come from', () => {
  // From the west (270 degrees) it blows east; from the north it blows south (south is +y on the map).
  assert.ok(Math.abs(downwind(270).x - 1) < 1e-9 && Math.abs(downwind(270).y) < 1e-9)
  assert.ok(Math.abs(downwind(0).y - 1) < 1e-9 && Math.abs(downwind(0).x) < 1e-9)
  assert.ok(
    Math.abs(downwind(225).x - Math.SQRT1_2) < 1e-9 && Math.abs(downwind(225).y + Math.SQRT1_2) < 1e-9,
  )
})

test('gusts stay near the mean wind, differ from place to place, and travel downwind', () => {
  const w = { windFrom: 270, windSpeed: 4 }
  let lo = Infinity,
    hi = -Infinity
  const all: number[] = []
  for (let x = -600; x <= 600; x += 40)
    for (let t = 0; t < 60; t += 3) {
      const g = gustAt(w, x, 50, t)
      lo = Math.min(lo, g)
      hi = Math.max(hi, g)
      all.push(g)
    }
  assert.ok(lo > 0.5 && hi < 1.5, `gusts stay within half again of the mean: ${lo} to ${hi}`)
  assert.ok(Math.abs(mean(all) - 1) < 0.05, 'they average out to the mean wind')
  assert.ok(hi - lo > 0.5, 'and they are strong enough to see')
  // The gust at a spot now is the gust that was upwind of it a moment ago: a front moves with the air.
  const dt = 2,
    carried = w.windSpeed * DRIFT * 0.8 * dt
  for (const x of [-300, -40, 120, 410])
    assert.ok(
      Math.abs(gustAt(w, x + carried, 0, 10 + dt) - gustAt(w, x, 0, 10)) < 0.12,
      'the front arrived downwind',
    )
  // The direction wanders only a little.
  for (let t = 0; t < 80; t += 5) {
    const v = windAt(w, 100, -40, t)
    assert.ok(v.x > 0 && Math.abs(Math.atan2(v.y, v.x)) < 0.35, 'still an east-going wind')
  }
})

test('a seed lands downwind, and farther in a stronger wind or from higher up', () => {
  const far = (wind: number, h: number) => {
    const seeds = release({ x: 0, y: 0 }, h, 40, 'hero', dice())
    return mean(fly(seeds, steady({ x: wind, y: 0 })).map((d) => d.x))
  }
  const low3 = far(3, STALK),
    low6 = far(6, STALK),
    high3 = far(3, HAND)
  assert.ok(low3 > 40, 'downwind, a good way: ' + low3)
  assert.ok(
    low6 > low3 * 1.7 && low6 < low3 * 2.3,
    `twice the wind, about twice as far: ${low3} then ${low6}`,
  )
  assert.ok(
    high3 > low3 * 1.4,
    `let go from the hand it stays up longer and goes farther: ${low3} then ${high3}`,
  )
  // In still air it comes down close to where it started.
  const still = fly(release({ x: 0, y: 0 }, STALK, 40, 'hero', dice()), steady({ x: 0, y: 0 }))
  assert.ok(
    still.every((d) => Math.hypot(d.x, d.y) < 30),
    'no wind, no journey',
  )
  // The rule of thumb the kin uses matches the flight.
  const guess = landingGuess({ x: 0, y: 0 }, STALK + 2, { x: 3, y: 0 })
  assert.ok(
    Math.abs(guess.x - low3) < low3 * 0.25,
    `distance is wind speed times the time aloft: ${guess.x} against ${low3}`,
  )
  assert.ok(Math.abs((STALK / FALL) * 3 * DRIFT - guess.x) < 30)
})

test('rising air keeps a seed up, and every seed comes down in the end', () => {
  const flat = fly(release({ x: 0, y: 0 }, STALK, 30, 'hero', dice()), steady({ x: 3, y: 0 }))
  const lifted = fly(release({ x: 0, y: 0 }, STALK, 30, 'hero', dice()), steady({ x: 3, y: 0 }, FALL * 0.7))
  assert.ok(
    mean(lifted.map((d) => d.x)) > mean(flat.map((d) => d.x)) * 2,
    'air rising at most of its sinking speed more than doubles the trip',
  )
  // Was: "even over ground that lifts harder than a seed sinks, it is let down after 13 s". That rule was not
  // physics. Rising air is a plume with an edge and a top: a seed is carried up inside it, and once the wind has
  // taken it past the edge it sinks again and lands, beyond the patch.
  const patch: SeedAir = {
    wind: () => ({ x: 3, y: 0 }),
    // Twice the fall speed, for x from 20 to 80 and below a height of 50 drawn units (z is in metres, AIR units each).
    lift: (x, _y, z = 0) => (x >= 20 && x <= 80 && z * AIR < 50 ? FALL * 2 : 0),
    ground: () => 'grass',
  }
  const over = release({ x: 0, y: 0 }, STALK, 20, 'hero', dice())
  let lost = 0
  const landed: { x: number }[] = []
  for (let i = 0; i < 4000 && over.length; i++) landed.push(...stepSeeds(over, 1 / 60, patch, () => lost++))
  assert.equal(over.length, 0, 'none is left in the air for ever')
  assert.equal(landed.length, 20, 'every seed that crossed the patch came down')
  assert.equal(lost, 0)
  assert.ok(
    landed.every((d) => d.x > 80),
    'and each came down beyond the patch: ' + Math.min(...landed.map((d) => d.x)),
  )
  const plain = mean(flat.map((d) => d.x))
  assert.ok(mean(landed.map((d) => d.x)) > plain * 1.5, 'the patch carried them farther than flat air does')
  // Under lift that is everywhere and stronger than the fall speed, nothing ever brings a seed down. It climbs
  // out of the meadow and is handed on as gone. It is never reported as a landing: it did not land.
  const soaring = release({ x: 0, y: 0 }, STALK, 20, 'hero', dice())
  const away: Seed[] = []
  const down: unknown[] = []
  for (let i = 0; i < 4000 && soaring.length; i++)
    down.push(...stepSeeds(soaring, 1 / 60, steady({ x: 3, y: 0 }, FALL * 2), (s) => away.push(s)))
  assert.equal(down.length, 0, 'none is reported as a landing')
  assert.equal(soaring.length, 0, 'none is left in the list')
  assert.equal(away.length, 20, 'all were handed on as gone')
  assert.ok(
    away.every((s) => s.h > 80 && s.up! > 60),
    'each had climbed high above where it started',
  )
})

test('a seed takes up the speed of the wind almost at once', () => {
  // A seed weighs almost nothing: with a fall speed of 0.49 m/s its response time is 0.49 / 9.81, about a
  // twentieth of a second. So within a quarter of a second it moves at 95 percent of the wind or more.
  const s: Seed = { x: 0, y: 0, h: 60, vx: 0, vy: 0, age: 0, n: 3, by: 'hero' }
  const list = [s]
  for (let i = 0; i < 6; i++) stepSeeds(list, 1 / 60, steady({ x: 4, y: 0 }))
  assert.ok(
    s.vx < 4 * DRIFT * 0.95,
    'not at once: it has to be dragged up to speed (' + s.vx + ' after 0.1 s)',
  )
  for (let i = 6; i < 15; i++) stepSeeds(list, 1 / 60, steady({ x: 4, y: 0 }))
  assert.ok(s.age <= 0.25 + 1e-9)
  assert.ok(s.vx >= 4 * DRIFT * 0.95, 'at 95 percent of the wind within 0.25 s: ' + s.vx + ' of ' + 4 * DRIFT)
  assert.ok(s.vx <= 4 * DRIFT + 1e-9, 'and never faster than the air that carries it')
  // It sinks at its steady fall speed by then too.
  assert.ok(Math.abs(s.vh! + FALL) < FALL * 0.02, 'sinking at the fall speed: ' + s.vh)
})

test('a seed reports what it landed on', () => {
  const air: SeedAir = {
    wind: () => ({ x: 4, y: 0 }),
    lift: () => 0,
    ground: (x) => (x > 60 ? 'water' : 'grass'),
  }
  const down = fly(release({ x: 0, y: 0 }, STALK, 30, 'hero', dice()), air)
  assert.ok(down.some((d) => d.on === 'water') && down.every((d) => d.x > 60 === (d.on === 'water')))
})

test('wild clocks stand on open grass: in every dandelion patch, and thick along the path near the start', () => {
  const specimens = specimensOf('valley')
  const clocks = wildClocks(specimens, () => true)
  const patches = specimens.filter((s) => s.taxon === 'dandelion')
  for (const p of patches)
    assert.ok(
      clocks.some((c) => c.patch === p.id),
      'a clock in patch ' + p.id,
    )
  assert.equal(new Set(clocks.map((c) => c.key)).size, clocks.length, 'every clock has its own key')
  const strays = clocks.filter((c) => !c.patch)
  assert.ok(strays.length > 40 && strays.length < 400, 'a meadow of them, not a carpet: ' + strays.length)
  assert.ok(
    strays.every((c) => !water(c.x, c.y)),
    'none in the water',
  )
  const nearStart = clocks.filter((c) => Math.hypot(c.x, c.y) < 200)
  assert.ok(nearStart.length >= 6, 'a new player has clocks in view: ' + nearStart.length)
  // Ground that is not open has none.
  assert.equal(wildClocks(specimens, () => false).filter((c) => !c.patch).length, 0)
})

test('a head is a clock in dry air, folds in the damp, is bare after it is blown and comes back', () => {
  const play = freshPlay()
  const c = { key: 'w:1:1', x: 0, y: 0 }
  const may = { dayOfYear: 134, bright: true, damp: false }
  assert.equal(headOf(c, play, 1000, may), 'clock')
  assert.equal(headOf(c, play, 1000, { ...may, damp: true }), 'damp')
  assert.equal(headOf(c, play, 1000, { ...may, dayOfYear: 10 }), 'none', 'no heads in January')
  play.blown[c.key] = 1000
  assert.equal(headOf(c, play, 1000 + REGROW - 1, may), 'bare')
  assert.equal(headOf(c, play, 1000 + REGROW, may), 'clock')
  tidyBlown(play, 1000 + REGROW)
  assert.deepEqual(play.blown, {}, 'the record forgets heads that have grown back')
})

test('a seed that lands grows: seedling, leaves, a flower that shuts at night, then a clock of its own', () => {
  const play = freshPlay()
  const sown = { x: 30, y: 40, t: 5000 }
  const c = sownClock(sown)
  const day = { dayOfYear: 134, bright: true, damp: false }
  assert.equal(headOf(c, play, 5000, day), 'seed')
  assert.equal(headOf(c, play, 5000 + GROWS.sprout, day), 'seedling')
  assert.equal(headOf(c, play, 5000 + GROWS.rosette, day), 'none')
  assert.equal(headOf(c, play, 5000 + GROWS.flower, day), 'flower')
  assert.equal(headOf(c, play, 5000 + GROWS.flower, { ...day, bright: false }), 'shut')
  assert.equal(headOf(c, play, 5000 + GROWS.clock, day), 'clock')
  assert.equal(
    headOf(c, play, 5000 + GROWS.clock, { ...day, dayOfYear: 340 }),
    'none',
    'it rests through the winter',
  )
  // Room: not on top of another plant, and the valley fills only so far.
  assert.equal(takesRoot({ x: 31, y: 41 }, { sown: [sown] }, []), false)
  assert.equal(takesRoot({ x: 80, y: 41 }, { sown: [sown] }, []), true)
  assert.equal(takesRoot({ x: 80, y: 41 }, { sown: [sown] }, [{ key: 'w', x: 82, y: 40 }]), false)
  const full = Array.from({ length: SOWN_MAX }, (_, i) => ({ x: i * 20, y: 0, t: 0 }))
  assert.equal(takesRoot({ x: -500, y: 300 }, { sown: full }, []), false)
})

/** Runs a shy kin for `seconds`, with the hero where `hero` says, and gathers what happened. */
function live(
  s: Shy,
  seconds: number,
  w: Partial<ShyWorld> & { hero: ShyWorld['hero'] },
  each?: (t: number, w: ShyWorld) => void,
) {
  const world: ShyWorld = { moving: false, seeds: [], open: () => true, rand: dice(3), ...w }
  const events: ShyEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(t, world)
    events.push(...stepShy(s, 1 / 60, world))
  }
  return events
}

test('a shy kin bolts from someone walking at it, and ends up farther away', () => {
  const s = freshShy({ x: 0, y: 0 })
  const hero = { x: 200, y: 0 }
  const events = live(s, 6, { hero, moving: true }, () => {
    // Walk straight at it, at the hero's pace.
    const d = Math.hypot(s.x - hero.x, s.y - hero.y)
    if (d > 1) {
      hero.x += ((s.x - hero.x) / d) * 104 * (1 / 60)
      hero.y += ((s.y - hero.y) / d) * 104 * (1 / 60)
    }
  })
  assert.ok(
    events.some((e) => e.kind === 'fled'),
    'it ran',
  )
  assert.ok(Math.hypot(s.x - hero.x, s.y - hero.y) > 60, 'chasing never catches it')
  assert.equal(s.trust, 0, 'and it trusts the chaser no more than before')
})

test('keeping still wins it over slowly: it creeps closer, then comes and asks', () => {
  const s = freshShy({ x: 0, y: 0 })
  const hero = { x: 150, y: 10 }
  const start = Math.hypot(s.x - hero.x, s.y - hero.y)
  live(s, 30, { hero })
  assert.ok(s.trust > 0.2 && s.trust < BOLD, 'half a minute of company: ' + s.trust)
  assert.ok(Math.hypot(s.x - hero.x, s.y - hero.y) < start - 20, 'it has crept closer by itself')
  const events = live(s, 60, { hero })
  assert.ok(
    events.some((e) => e.kind === 'asked'),
    'once bold it comes and asks for a seed',
  )
  assert.ok(Math.hypot(s.x - hero.x, s.y - hero.y) < 45)
  const more = live(s, 240, { hero })
  assert.equal(s.trust, STILL_CAP, 'patience alone brings it to your side and no further')
  assert.ok(!more.some((e) => e.kind === 'befriended'), 'the last of the way is a gift of seeds')
})

test('seeds on the wind are the quick way: it chases them, catches some, and a few puffs make a friend', () => {
  const s = freshShy({ x: 0, y: 0 })
  const hero = { x: -130, y: 0 }
  const rand = dice(11)
  const air = steady({ x: 3, y: 0 })
  const seeds: Seed[] = []
  const all: ShyEvent[] = []
  let puffs = 0
  for (let round = 0; round < 6 && !all.some((e) => e.kind === 'befriended'); round++) {
    // The hero stands upwind and lets a clock go, so the wind takes the seeds to the kin.
    seeds.push(...release({ x: s.x - 95, y: s.y }, HAND, 9, 'hero', rand))
    puffs++
    all.push(
      ...live(s, 14, { hero, seeds, rand }, () => {
        stepSeeds(seeds, 1 / 60, air)
      }),
    )
  }
  assert.ok(
    all.some((e) => e.kind === 'leapt'),
    'it leapt for them',
  )
  assert.ok(all.filter((e) => e.kind === 'caught').length >= 2, 'and caught some')
  assert.ok(
    all.some((e) => e.kind === 'befriended'),
    'a friend',
  )
  assert.ok(puffs >= 2 && puffs <= 4, 'within a few puffs, and never the first: ' + puffs)
})

test('a seed it cannot get at, over the river or hanging above it, does not hold it for ever', () => {
  const river = (x: number) => x > 60
  const seed = (n: number, x: number, h: number, by: Seed['by']) => ({ ...release({ x, y: 0 }, HAND, 1, by, dice(5))[0], n, x, y: 0, h, vx: 0, vy: 0, age: 1 })
  for (const at of [{ x: 90, h: 8 }, { x: 40, h: 60 }]) {
    const s = freshShy({ x: 0, y: 0 }, 0.6),
      hero = { x: -60, y: 0 },
      seeds = [seed(1, at.x, at.h, 'gust')]
    let next = 2
    const went: string[] = []
    // One after another, as they come on a fine morning.
    live(s, 10, { hero, seeds, open: (x) => !river(x), free: (x) => !river(x) }, (t) => {
      if (t > next * 2) seeds.push(seed(next++, at.x, at.h, 'gust'))
      if (went.at(-1) !== s.state) went.push(s.state)
    })
    assert.ok(went.includes('chase') && !river(s.x), 'it ran for it')
    assert.equal(s.state, 'sit', 'and is back with the player: ' + went.join(' '))
    seeds.push(seed(99, 0, 8, 'hero'))
    live(s, 0.5, { hero, seeds, open: (x) => !river(x), free: (x) => !river(x) })
    assert.ok(['chase', 'pounce'].includes(s.state) || s.got > 0, 'one the player sends still sets it off: ' + s.state)
  }
})

test('real seeds in a real wind over the river do not keep it running along the bank', () => {
  for (const [from, speed] of [[0, 0.5], [0, 1.5], [180, 3]])
    for (let y = -450; y <= 450; y += 100) {
      const rand = dice(y + 991),
        hero = { x: river(y) + riverWidth(y) + 45, y }
      if (water(hero.x, y)) continue
      const s = freshShy({ x: hero.x - 10, y: y + 12 }, 0.6),
        seeds: Seed[] = [],
        land = (x: number, y: number) => !water(x, y)
      let now = 0,
        next = 0,
        run = 0,
        caught = 0
      const air: SeedAir = { wind: (x, y) => windAt({ windFrom: from, windSpeed: speed } as never, now, x, y), lift: () => 0, ground: () => 'grass' }
      const w = air.wind(hero.x, y)
      live(s, 40, { hero, seeds, open: land, free: land, rand }, (t) => {
        now = t
        if (t >= next) {
          next += 2
          seeds.push(...release({ x: river(y) - w.x * 7, y: y - w.y * 7 }, STALK, 1, 'gust', rand))
        }
        stepSeeds(seeds, 1 / 60, air)
        if (s.caught > caught || (s.state !== 'chase' && s.state !== 'pounce')) run = 0
        else run += 1 / 60
        caught = s.caught
        assert.ok(run < 12, `wind ${from} ${speed}, y ${y}: ${run.toFixed(0)} s after a seed it never gets`)
      })
    }
})

test('patience and then one gift of seeds is enough: it never sits beside you a hair short', () => {
  const s = freshShy({ x: 0, y: 0 })
  const hero = { x: 150, y: 10 }
  live(s, 300, { hero })
  assert.equal(s.trust, STILL_CAP)
  assert.equal(s.state, 'sit', 'it is sitting at your side, asking')
  // One clock blown where it sits. However few of the seeds it snaps up, that is the gift it was asking for.
  const seeds: Seed[] = release({ x: hero.x, y: hero.y }, HAND, 9, 'hero', dice(4))
  const events = live(s, 20, { hero, seeds }, () => stepSeeds(seeds, 1 / 60, steady({ x: -3, y: 0 })))
  assert.ok(events.filter((e) => e.kind === 'caught').length >= 1, 'it caught at least one')
  assert.ok(
    events.some((e) => e.kind === 'befriended'),
    'and that was enough: trust ' + s.trust,
  )
  assert.ok(STILL_CAP + TRUST_SEED >= 0.99, 'by the numbers too')
})

test('a fright by the river: it runs along the bank, never into the water, and soon goes to ground', () => {
  // A river runs north to south just east of it, and the hero strides at it from the west.
  const river = (x: number) => x > 40 && x < 90
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const s = freshShy({ x: 20, y: 0 })
    const hero = { x: -60, y: 0 }
    const rand = dice(seed)
    let wet = false,
      fleeing = 0,
      longest = 0
    const events = live(
      s,
      12,
      { hero, moving: true, rand, open: (x) => !river(x), free: (x) => !river(x) },
      (t, w) => {
        // The hero walks for two seconds, then stops and stays stopped.
        w.moving = t < 2
        if (w.moving) hero.x += 104 / 60
        wet ||= river(s.x)
        fleeing = s.state === 'flee' ? fleeing + 1 / 60 : 0
        longest = Math.max(longest, fleeing)
      },
    )
    assert.ok(
      events.some((e) => e.kind === 'fled'),
      'it ran',
    )
    assert.equal(wet, false, 'it never set foot in the water')
    assert.ok(longest < 3, `a fright is over in a moment (${longest.toFixed(1)} s, dice ${seed})`)
    assert.notEqual(s.state, 'flee', 'and it has gone to ground')
  }
})

test('won over across the river: it waits on its bank and calls, and joins when you walk round to it', () => {
  const river = (x: number) => x > 40 && x < 90
  const s = freshShy({ x: 0, y: 0 }, 1)
  const hero = { x: 160, y: 0 }
  let wet = false
  const world = { hero, open: (x: number) => !river(x), free: (x: number) => !river(x) }
  const waiting = live(s, 12, world, () => (wet ||= river(s.x)))
  assert.equal(wet, false, 'it does not cross the water')
  assert.ok(!waiting.some((e) => e.kind === 'befriended'), 'friends are made side by side')
  assert.ok(s.x > 20 && s.x <= 40, 'it has come down to the bank: ' + s.x.toFixed(0))
  assert.ok(['sit', 'come'].includes(s.state), 'and waits there, not bouncing for ever: ' + s.state)
  // The player goes round by the bridge and comes up beside it.
  hero.x = 10
  hero.y = 20
  const met = live(s, 6, world)
  assert.ok(
    met.some((e) => e.kind === 'befriended'),
    'and then it joins',
  )
})

test('seeds the wind brought by itself delight it but do not make it yours', () => {
  const s = freshShy({ x: 0, y: 0 })
  const seeds: Seed[] = []
  const rand = dice(5)
  for (let i = 0; i < 3; i++) {
    seeds.push(...release({ x: -90, y: 0 }, HAND, 9, 'gust', rand))
    live(s, 12, { hero: { x: 0, y: 400 }, seeds, rand }, () =>
      stepSeeds(seeds, 1 / 60, steady({ x: 3, y: 0 })),
    )
  }
  assert.ok(s.caught > 0, 'it played')
  assert.ok(s.trust < TRUST_SEED * 2, 'but the wind is not a friend: ' + s.trust)
})

test('a morning full of the wind\'s seeds does not keep it running: it has had enough, rests, and still runs for yours', () => {
  const s = freshShy({ x: 0, y: 0 }),
    seeds: Seed[] = [],
    rand = dice(5),
    hero = { x: 0, y: 400 }
  let next = 1,
    longest = 0,
    out = 0
  const went = new Set<string>()
  // A seed drifts low past its tuft every half second for a minute.
  live(s, 60, { hero, seeds, rand }, (t) => {
    if (t > next * 0.5)
      seeds.push({ ...release({ x: -60, y: 0 }, HAND, 1, 'gust', rand)[0], n: 1000 + next++, x: -60, y: 0, h: 10, vx: 0, vy: 0, age: 1 })
    for (const q of seeds) q.x += 21 / 60
    while (seeds.length && seeds[0].x > 160) seeds.shift()
    out = s.state === 'hide' || s.state === 'peek' ? 0 : out + 1 / 60
    longest = Math.max(longest, out)
    went.add(s.state)
  })
  assert.ok(s.caught >= FILL && went.has('hide'), `it played and it rested: ${s.caught} caught, ${[...went].join(' ')}`)
  assert.ok(longest < 18, 'never long away from its tuft: ' + longest)
  live(s, 12, { hero, seeds: [], rand })
  s.tired = 5
  const before = s.caught
  live(s, 0.5, { hero, seeds: [{ ...release({ x: 30, y: 0 }, HAND, 1, 'hero', rand)[0], x: 30, y: 0, h: 10, vx: 0, vy: 0, age: 1 }], rand })
  assert.ok(['chase', 'pounce'].includes(s.state) || s.caught > before, 'after it, or has it already: ' + s.state)
})

test('it lets itself be stroked only once it has come to you', () => {
  const wild = freshShy({ x: 0, y: 0 })
  assert.equal(pet(wild), 'bolt')
  const bold = { ...freshShy({ x: 0, y: 0 }, 0.6), state: 'sit' as const }
  assert.equal(pet(bold), 'purr')
  assert.ok(bold.trust >= 0.6, 'a stroke never lowers it')
  assert.ok(
    shyRadius(0) > shyRadius(0.5) && shyRadius(0.5) > shyRadius(1),
    'the more it trusts, the nearer you may come',
  )
})

test('a damaged play record is cleaned, never thrown', () => {
  assert.deepEqual(restorePlay(undefined), freshPlay())
  assert.deepEqual(restorePlay('nonsense'), freshPlay())
  const p = restorePlay({
    blown: { 'w:1:2': 500, '<script>': 1, 'w:3:4': 'soon' },
    sown: [{ x: 10, y: 20, t: 30 }, { x: 1e9, y: 0, t: 1 }, null, { x: 5, y: 5 }],
    firsts: { 'first-puff': 12, 'Bad Key': 3 },
    tally: { caught: 4, nope: -1 },
    trust: 4,
    den: { x: 40, y: -30 },
  })
  assert.deepEqual(p.blown, { 'w:1:2': 500 })
  assert.deepEqual(p.sown, [{ x: 10, y: 20, t: 30 }])
  assert.deepEqual(p.firsts, { 'first-puff': 12 })
  assert.deepEqual(p.tally, { caught: 4 })
  assert.equal(p.trust, undefined)
  assert.deepEqual(p.den, { x: 40, y: -30 })
  const many = restorePlay({ sown: Array.from({ length: 500 }, (_, i) => ({ x: i, y: 0, t: 0 })) })
  assert.equal(many.sown.length, SOWN_MAX)
})

test('a new game looks for a first morning that is dry, bright and breezy', () => {
  const t = NEW_GAME_START
  let moved = 0
  for (const seed of [1, 99, 4242, 1668463165, 2 ** 30]) {
    const s = fineStart(seed, t)
    if (s !== seed) moved++
    assert.ok(fineMorning(s, t), 'seed ' + seed + ' led to a fine morning')
    const w = skyAt(t, s).weather
    assert.equal(w.rain, 0)
    assert.ok(w.windSpeed >= 2.6 && w.windSpeed <= 7.5, 'a steady breeze: ' + w.windSpeed)
  }
  assert.ok(moved > 0, 'some mornings are not fine, and those are passed over')
  assert.equal(fineStart(fineStart(7, t), t), fineStart(7, t), 'a fine one is kept')
})
