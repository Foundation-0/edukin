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
  BOUND,
  CREEP,
  RUN,
  pet,
  shyRadius,
  stepShy,
  type Shy,
  type ShyEvent,
  type ShyWorld,
} from '../src/play/shy'
import { freshPlay, restorePlay } from '../src/play/save'
import { HABIT_IDS } from '../src/play/habits'
import { ids } from '../src/game'
import type { Seed } from '../src/play/types'
import { AIR } from '../src/physics/units'
import { hopTime } from '../src/physics/walker'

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

test('the shows a child has explained are kept in the save, and nothing else is', () => {
  assert.deepEqual(restorePlay({ shown: ['show-rise', 'show-downwind'] }).shown, ['show-rise', 'show-downwind'])
  const junk = ['show-lee', 'show-lee', 'show-nothing', 'constructor', 7, null, { id: 'show-rise' }, 'show-outside']
  assert.deepEqual(restorePlay({ shown: junk }).shown, ['show-lee', 'show-outside'], 'known ones, once each')
  // A save from before there were shows has none, and neither has a new game.
  assert.ok(!('shown' in restorePlay({ firsts: { 'first-puff': 12 } })))
  assert.ok(!('shown' in freshPlay()))
  for (const bad of ['show-lee', 3, null, { 0: 'show-lee' }, [], ['nope']]) assert.ok(!('shown' in restorePlay({ shown: bad })))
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

/** One fright: the hero strides at a wild kin from the west. Gives its track, step by step. */
function fright() {
  const s = freshShy({ x: 0, y: 0 })
  const hero = { x: -140, y: 0 }
  const track: { state: string; x: number; y: number; hop: number; speed: number }[] = []
  let px = s.x,
    py = s.y
  live(s, 6, { hero, moving: true, rand: dice(7) }, (t, w) => {
    track.push({ state: s.state, x: s.x, y: s.y, hop: s.hop, speed: Math.hypot(s.x - px, s.y - py) * 60 })
    px = s.x
    py = s.y
    w.moving = t < 1.5
    if (w.moving) hero.x += 104 / 60
  })
  return track
}

test('a shy kin runs on real legs: it takes a moment to get going and never outruns its gait', () => {
  const track = fright()
  const flee = track.findIndex((p) => p.state === 'flee')
  assert.ok(flee >= 0, 'it bolted')
  const fast = Math.max(...track.map((p) => p.speed))
  assert.ok(fast <= RUN * 1.02, 'never faster than a run: ' + fast.toFixed(1))
  assert.ok(fast > RUN * 0.95, 'and it does get up to a run: ' + fast.toFixed(1))
  // From rest it is at nine tenths of a run within a fifth of a second, but not in its first step.
  const quick = track.findIndex((p, i) => i > flee && p.speed >= RUN * 0.9)
  assert.ok(quick > flee + 2, 'it does not start at full speed')
  assert.ok((quick - flee) / 60 <= 0.2, 'up to speed in ' + ((quick - flee) / 60).toFixed(3) + ' s')
  assert.ok(
    track[flee + 2].speed < RUN * 0.5,
    'its first strides are slow: ' + track[flee + 2].speed.toFixed(1),
  )
  // Its bounds are thrown and fall: never higher than the gait throws them, and down between each.
  const hops = track.filter((p) => p.state === 'flee').map((p) => p.hop)
  assert.ok(Math.max(...hops) <= 4 + 1e-9 && Math.max(...hops) > 3.5, 'bounds about 4 high')
  assert.ok(hops.filter((h) => h === 0).length >= 3, 'and it touches the ground between them')

  // Creeping up to someone who keeps still, it keeps to a creep and stops where it meant to.
  const s = freshShy({ x: 0, y: 0 })
  let px = s.x,
    py = s.y,
    top = 0,
    crept = 0
  live(s, 20, { hero: { x: 180, y: 0 } }, () => {
    const v = Math.hypot(s.x - px, s.y - py) * 60
    if (s.state === 'come') {
      top = Math.max(top, v)
      crept++
    }
    px = s.x
    py = s.y
  })
  assert.ok(crept > 0, 'it crept closer')
  assert.ok(top <= CREEP * 1.02 && top > CREEP * 0.9, 'at a creep, no faster: ' + top.toFixed(1))
  assert.ok(Math.hypot(s.vx ?? 0, s.vy ?? 0) === 0, 'and it is standing still at the end')
})

test('the same fright twice is the same run, step for step', () => {
  assert.deepEqual(fright(), fright())
})

test('a pounce is a thrown leap: 15 high, and down again in 0.45 s', () => {
  // A seed far too high to catch, so the whole leap is seen.
  const seed: Seed = { x: 10, y: 0, h: 60, vx: 0, vy: 0, age: 1, n: 1, by: 'hero' }
  const s: Shy = { ...freshShy({ x: 0, y: 0 }, 0.3), state: 'pounce', after: 1 }
  let steps = 0,
    peak = 0,
    last = 0,
    falls = 0
  const world: ShyWorld = {
    hero: { x: 0, y: 400 },
    moving: false,
    seeds: [seed],
    open: () => true,
    rand: dice(3),
  }
  while (s.state === 'pounce' && steps < 200) {
    stepShy(s, 1 / 60, world)
    if (s.state !== 'pounce') break
    steps++
    peak = Math.max(peak, s.hop)
    if (s.hop < last) falls++
    last = s.hop
  }
  assert.ok(Math.abs(steps / 60 - 0.45) <= 0.02, 'it lasts ' + (steps / 60).toFixed(3) + ' s')
  assert.ok(Math.abs(hopTime(15) - 0.45) < 0.005, 'which is what gravity gives a leap that high')
  assert.ok(Math.abs(peak - 15) <= 0.5, 'and peaks at ' + peak.toFixed(2))
  assert.ok(falls > 8, 'up, and then down')
  assert.ok(
    Math.abs(s.x - 20) < 1.5 && Math.abs(s.y) < 1e-9,
    'it flew straight, and as far again past the top',
  )
})

test('it leaps at where a drifting seed will be, not where it is', () => {
  // A seed 12 units to the east drifts north at 21 units a second. A leap aimed at where the seed is now
  // would come down about 9 units behind it (21 times the 0.45 s of the leap).
  const seed: Seed = { x: 12, y: 0, h: 13, vx: 0, vy: 21, age: 1, n: 1, by: 'hero' }
  const s: Shy = { ...freshShy({ x: 0, y: 0 }, 0.3), state: 'pounce', after: 1 }
  const world: ShyWorld = {
    hero: { x: 0, y: 400 },
    moving: false,
    seeds: [seed],
    open: () => true,
    rand: dice(3),
  }
  const start = { x: seed.x, y: seed.y }
  let caught: Seed | undefined,
    t = 0,
    heading = 0
  while (!caught && t < 0.6) {
    seed.x += seed.vx / 60
    seed.y += seed.vy / 60
    const e = stepShy(s, 1 / 60, world).find((q) => q.kind === 'caught')
    t += 1 / 60
    if (t < 0.03) heading = Math.atan2(s.vy ?? 0, s.vx ?? 0)
    if (e && e.kind === 'caught') caught = e.seed
  }
  assert.ok(caught, 'it caught the seed')
  assert.ok(
    t >= 0.4 * hopTime(15) && t <= 0.5 * hopTime(15) + 1 / 60,
    'near the top of the leap: ' + t.toFixed(3),
  )
  const off = Math.hypot(s.x - caught.x, s.y - caught.y)
  // The two meet at the top of the leap. It snaps a moment before that, with the seed a snout's length ahead.
  assert.ok(off < 3, 'and was all but under it: ' + off.toFixed(2))
  // The seed has drifted one step by the time it takes off.
  const lead = Math.atan2(21 / 60 + 21 * (hopTime(15) / 2), start.x)
  assert.ok(
    Math.abs(heading - lead) < 0.01,
    'it took off ahead of the seed, by ' + heading.toFixed(3) + ' rad',
  )
  assert.ok(Math.hypot(caught.x - start.x, caught.y - start.y) > 3, 'the seed had moved on by then')
  // The same leap at a seed it takes to be standing still comes down 9 units behind the drifting one, and the
  // leap that leads it does not. (The seed is held too high to catch, so that the whole leap is seen.)
  const behind = (known: number) => {
    const high: Seed = { x: 12, y: 0, h: 60, vx: 0, vy: known, age: 1, n: 1, by: 'hero' }
    const k: Shy = { ...freshShy({ x: 0, y: 0 }, 0.3), state: 'pounce', after: 1 }
    let gap = 0
    for (let i = 0; i < 60 && k.state === 'pounce'; i++) {
      gap = high.y - k.y
      stepShy(k, 1 / 60, { ...world, seeds: [high] })
      high.y += 21 / 60
    }
    return gap
  }
  assert.ok(behind(0) > 8.5, 'a straight leap ends behind the seed: ' + behind(0).toFixed(1))
  assert.ok(Math.abs(behind(21)) < 0.5, 'a leap that leads it keeps up: ' + behind(21).toFixed(1))
})

test('a shy kin takes off the way it is already running, and does not spin round to leap', () => {
  // Seeds come down one after another on the breeze, some from behind it and some ahead. What it faced as it ran
  // up to a seed is what it faces in the leap.
  let spun = 0,
    leaps = 0
  for (let run = 1; run <= 20; run++) {
    const r = dice(run)
    const s = freshShy({ x: 0, y: 0 }, 0.3)
    for (let n = 1; n <= 5; n++) {
      const seed: Seed = {
        x: s.x + (r() - 0.5) * 160,
        y: s.y + (r() - 0.5) * 60,
        h: 14 + r() * 8,
        vx: 15 + r() * 25,
        vy: (r() - 0.5) * 20,
        age: 0,
        n,
        by: 'hero',
      }
      const seeds = [seed]
      let was = s.state,
        face = s.face
      live(s, 2, { hero: { x: 0, y: 400 }, seeds, rand: r }, () => {
        // In its first step off the ground.
        if (s.state === 'pounce' && was === 'pounce' && s.t < 1.5 / 60) {
          leaps++
          if (s.face !== face) spun++
        }
        was = s.state
        face = s.face
        seed.x += seed.vx / 60
        seed.y += seed.vy / 60
        seed.h -= 0.1
        if (seed.h <= 0) seeds.length = 0
      })
    }
  }
  assert.ok(leaps > 60, 'it leapt at plenty of them: ' + leaps)
  assert.equal(spun, 0, 'and never spun round as it took off')
})

test('put to sleep in the middle of a run, a shy kin wakes where it lay down', () => {
  const s = freshShy({ x: 0, y: 0 }, 0.3)
  const seed: Seed = { x: 140, y: 0, h: 40, vx: 0, vy: 0, age: 1, n: 1, by: 'hero' }
  live(s, 0.6, { hero: { x: 0, y: 400 }, seeds: [seed] })
  assert.ok(s.state === 'chase' && (s.vx ?? 0) > BOUND * 0.9, 'it was in full run')
  // What the view does at dusk and in the rain.
  s.state = 'hide'
  s.hop = 0
  const x = s.x
  live(s, 1, { hero: { x: 0, y: 400 } })
  assert.equal(s.x, x, 'it does not slide on when it wakes')
})

test('a shy kin that meets a hedge on its way to a clock gives up and comes back, and does not push at it', () => {
  let shut = false
  const free = (x: number, y: number) => !(shut && x > 60 && Math.abs(y) < 200)
  const s: Shy = { ...freshShy({ x: 0, y: 0 }, STILL_CAP), state: 'fetch', to: { x: 140, y: 0 } }
  let gave = -1
  live(s, 4, { hero: { x: -40, y: 0 }, clock: { x: 140, y: 0 }, open: free, free }, (t) => {
    if (t > 0.2) shut = true
    if (gave < 0 && s.state !== 'fetch') gave = t
  })
  assert.ok(gave > 0.9 && gave < 1.5, 'it gave up after a moment: ' + gave.toFixed(2))
  assert.ok(s.x < 61, 'and never went through')
})

test('under a seed still too high to leap at, a shy kin keeps step with it and does not dart to and fro', () => {
  const seed: Seed = { x: 60, y: 0, h: 40, vx: 8, vy: 3, age: 1, n: 1, by: 'hero' }
  const s = freshShy({ x: 0, y: 0 }, 0.3)
  let turns = 0,
    face = s.face,
    apart = 0,
    top = 0
  live(s, 6, { hero: { x: 0, y: 400 }, seeds: [seed] }, (t) => {
    const from = { x: s.x, y: s.y, vx: s.vx ?? 0, vy: s.vy ?? 0 }
    top = Math.max(top, Math.hypot(from.vx, from.vy))
    seed.x += seed.vx / 60
    seed.y += seed.vy / 60
    if (s.face !== face) turns++
    face = s.face
    if (t > 1.5) apart = Math.max(apart, Math.hypot(s.x - seed.x, s.y - seed.y))
  })
  assert.equal(s.state, 'chase', 'it is still waiting for the seed to sink')
  assert.equal(turns, 0, 'it never turned about')
  assert.ok(apart < 2, 'it stayed under the seed: ' + apart.toFixed(2))
  assert.ok(top <= BOUND * 1.02 && top > BOUND * 0.9, 'at a bound, no faster: ' + top.toFixed(1))
})

test('with water in the way a shy kin that is won over sits down on the bank and calls, wherever it started', () => {
  for (const x of [0, 0.3, 20, -37]) {
    const bank = (_x: number, y: number) => !(y > 40 && y < 90)
    const s = freshShy({ x, y: 0 }, 1)
    let sat = 0,
      wet = false
    live(s, 6, { hero: { x: 0, y: 120 }, open: bank, free: bank }, () => {
      if (s.state === 'sit') sat++
      if (!bank(s.x, s.y)) wet = true
    })
    assert.ok(sat > 60, 'from ' + x + ' it sat and called: ' + sat + ' steps')
    assert.ok(!wet, 'and never stepped into the water')
    assert.ok(s.y > 36, 'as near as the bank lets it get')
  }
})

test('on frost a shy kin is slower to get going, and still stops on the spot it was making for', () => {
  const run = (grip: number) => {
    const s: Shy = {
      ...freshShy({ x: 0, y: 0 }),
      state: 'home',
      to: { x: 150, y: 0 },
      home: { x: 150, y: 0 },
    }
    let quick = 0,
      far = 0,
      jump = 0,
      px = s.x
    live(s, 4, { hero: { x: 150, y: 400 }, grip: () => grip }, (t) => {
      if (!quick && (s.vx ?? 0) >= BOUND * 0.9) quick = t
      far = Math.max(far, s.x)
      jump = Math.max(jump, Math.abs(s.x - px) * 60)
      px = s.x
    })
    return { s, quick, far, jump }
  }
  const dry = run(1),
    frost = run(0.3)
  assert.ok(dry.quick > 0 && frost.quick > dry.quick * 2, 'frost holds its feet less well')
  for (const r of [dry, frost]) {
    assert.ok(r.far < 151 && Math.abs(r.s.x - 150) <= 1.5, 'it stopped on the spot: ' + r.s.x.toFixed(2))
    assert.ok(r.jump <= BOUND * 1.02, 'and never jumped along: ' + r.jump.toFixed(1))
  }
})

test('what a kin has used by itself is kept, and anything that is not an idea of a real companion is dropped', () => {
  const good = { 'pip:show-lee': 200000, 'ember:rockHeat': 0, 'luna:show-outside': 12.5 }
  assert.deepEqual(restorePlay({ habits: good }).habits, good)
  assert.deepEqual(
    restorePlay({
      habits: {
        ...good,
        'pip:show-nothing': 1,
        'rex:show-lee': 1,
        pip: 1,
        'show-lee': 1,
        'pip:show-lee:more': 1,
        'constructor:show-lee': 1,
        'pip:constructor': 1,
        'dew:show-lee': -1,
        'volt:show-lee': Number.NaN,
        'stone:show-lee': '7',
        'luna:show-rise': Infinity,
      },
    }).habits,
    good,
  )
  // Every kin with every idea fits, and no more than that is read.
  const all = Object.fromEntries(ids.flatMap((k) => HABIT_IDS.map((h, i) => [`${k}:${h}`, i])))
  assert.equal(Object.keys(all).length, 30)
  assert.deepEqual(restorePlay({ habits: all }).habits, all)
  // A save from before has none, and none is made up. A damaged one costs nothing else.
  assert.ok(!('habits' in restorePlay({ firsts: { 'first-puff': 12 } })))
  for (const habits of [null, 7, 'x', [], [1], {}, { a: 1 }]) {
    const p = restorePlay({ habits, trust: 0.5 })
    assert.ok(!('habits' in p))
    assert.equal(p.trust, 0.5)
  }
})
