/**
 * The two things a child finds by looking: a seed that rises over sun-warmed rock, and frost that slips. Both run on
 * the real valley (its rocks, its paths and its almanac), because the faults they guard against were in how often a
 * true thing could be seen, not in the formula.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WONDERS } from '../src/curiosity/wonders'
import { airTemperature, rainSince, skyAt, snowing } from '../src/living/almanac'
import { specimensOf, trailDistance } from '../src/living/specimens'
import { shelterIndex } from '../src/physics/air'
import { fieldsOf } from '../src/physics/fields'
import { BARE, grassNight, whiteAt } from '../src/physics/frost'
import type { Patch } from '../src/physics/heat'
import { mulberry32 } from '../src/physics/num'
import { AIR, H } from '../src/physics/units'
import { HAND, release, stepSeeds } from '../src/play/seeds'
import { downwind } from '../src/play/wind'

const SEED = 7
const rocks = specimensOf('valley').filter((s) => s.kind === 'rock')
const patches: Patch[] = rocks.map((s) => ({ x: s.x, y: s.y, r: (s.block?.rx ?? 10) + 6, surface: 'rock' }))

/** Blows `n` clocks a few steps upwind of a rock at minutes that `fit`, and gives the most any seed of each rose. */
function blows(n: number, fit: (m: number) => boolean): number[] {
  const rand = mulberry32(5)
  let t = 0,
    m = 0
  const f = fieldsOf({
    seed: SEED,
    sim: () => t,
    minute: () => m,
    breeze: () => skyAt(m, SEED).weather,
    airC: () => airTemperature(m, SEED, { altitude: 0 }),
    wet: () => 0,
    white: () => BARE,
    riverFactor: () => 1,
    water: () => false,
    walkable: () => true,
    heightAt: () => 0,
    onPath: (x, y) => trailDistance(x, y, 26) < 26,
    river: { centre: () => 0, half: () => 0, curvature: () => 0, runs: () => false },
    patches,
    shelters: shelterIndex([]),
  })
  const out: number[] = []
  while (out.length < n) {
    m = Math.floor(rand() * 365 * 1440)
    if (!fit(m)) continue
    const rock = rocks[Math.floor(rand() * rocks.length)],
      d = downwind(skyAt(m, SEED).weather.windFrom),
      up = 8 + rand() * 30,
      side = (rand() - 0.5) * 24
    const list = release({ x: rock.x - d.x * up - d.y * side, y: rock.y - d.y * up + d.x * side }, HAND, 13, 'hero', rand),
      all = [...list]
    for (let i = 0; i < 1800 && list.length; i++) {
      t += H
      stepSeeds(list, H, { wind: (x, y, z = 1) => f.wind(x, y, z), lift: (x, y, z = 1) => f.rise(x, y, z) * AIR, ground: () => 'grass' })
    }
    out.push(Math.max(...all.map((s) => s.up ?? 0)))
  }
  return out
}

test('a clock blown beside a rock on a sunny day sends a seed up more often than not, and never at night', () => {
  const sunny = blows(60, (m) => {
    const s = skyAt(m, SEED)
    return s.sunny && s.sun.elevation > 45 && rainSince(m, SEED, 3) === 0
  })
  // 4 drawn units is what the game counts as a rise. With the first plume about 1 blow in 12 did it.
  const share = sunny.filter((up) => up >= 4).length / sunny.length
  assert.ok(share > 0.5, `rose in ${Math.round(share * 100)} blows of a hundred`)
  assert.ok(Math.max(...sunny) < 60, 'and none is carried off to the clouds')
  const night = blows(15, (m) => {
    const s = skyAt(m, SEED)
    return s.sun.elevation < -5 && Math.abs(s.hour - 3) < 1
  })
  assert.ok(Math.max(...night) < 1, 'cold rock lifts nothing: ' + Math.max(...night))
})

test('frost lies on a clear cold night before and after sunrise, and wherever the hoar frost wonder shows', () => {
  // The two moments from the review: white grass before dawn that did not slip, and a frosty morning with no white.
  assert.equal(whiteAt(32070, SEED).hoar, 1, 'the hour before a frosty sunrise')
  assert.ok(whiteAt(480, SEED).hoar > 0.5, 'half an hour after one')
  const at = { altitude: 0, x: 0, y: 0, region: 'valley' } as never
  let nights = 0,
    snows = 0
  for (let m = 0; m < 365 * 1440; m += 40) {
    const w = whiteAt(m, SEED),
      air = airTemperature(m, SEED, { altitude: 0 })
    assert.ok(w.hoar >= 0 && w.hoar <= 1 && w.snow >= 0 && w.snow <= 1)
    if (air >= 1.5) assert.equal(w.hoar, 0, `no frost in air well above freezing, minute ${m}`)
    if (snowing(m, SEED, 0)) assert.ok(w.snow > 0, `falling snow is white, minute ${m}`)
    if (w.snow > 0) {
      snows++
      assert.ok(rainSince(m, SEED, 3) > 0 || snowing(m, SEED, 0), 'and nothing is white that did not fall')
    }
    if (WONDERS['hoar-frost'].strength(m, SEED, at) > 0) assert.ok(w.hoar > 0.1, `the wonder is on at minute ${m}`)
    const s = skyAt(m, SEED)
    if (w.hoar > 0) {
      nights++
      assert.ok(s.hour < s.sunrise + 2.6 || s.hour > s.sunset - 0.1, `frost does not last the day: minute ${m}`)
    }
  }
  assert.ok(nights > 50 && snows > 50, `${nights} frosty and ${snows} snowy samples in the year`)
  assert.ok(grassNight(2, 0, 0) < 0 && grassNight(2, 1, 0) === 2 && grassNight(2, 0, 9) === 2, 'cloud or wind keeps the grass as warm as the air')
  assert.deepEqual(whiteAt(NaN, SEED), BARE)
})

test('frost melts, it does not vanish: from one minute to the next only a little of it goes', () => {
  // The two mornings from the review, when a thick coat was gone in the second the air read above zero.
  for (const [seed, day, from, to] of [[7, 324, 420, 600], [42, 72, 360, 540]] as const) {
    let last = whiteAt(day * 1440 + from, seed).hoar,
      thin = 0
    assert.ok(last > 0.5, `seed ${seed} day ${day} starts white: ${last}`)
    for (let m = from + 1; m <= to; m++) {
      const now = whiteAt(day * 1440 + m, seed).hoar
      assert.ok(last - now < 0.1, `seed ${seed} day ${day} minute ${m}: ${last} to ${now}`)
      if (now > 0 && now < 0.4) thin++
      last = now
    }
    assert.ok(thin >= 10, `a child can watch it go: ${thin} minutes thin`)
    assert.equal(last, 0, 'and it does go')
  }
})
