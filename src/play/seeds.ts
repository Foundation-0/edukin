/**
 * A dandelion seed in the air.
 *
 * What is true, and what the player can find out by playing:
 * - A seed falls slowly, at a steady speed, because the air has to squeeze through its parachute of hairs. Here
 *   that speed is 0.49 m/s at the `AIR` scale (`FALL` = 3.4 drawn units a second). Cummins et al. measured about
 *   0.39 m/s for a real dandelion seed, so ours falls a little fast; the difference is stated, not hidden.
 *   Source: Cummins et al., "A separated vortex ring underlies the flight of the dandelion", Nature 562,
 *   414-418 (2018).
 * - It weighs almost nothing, so it takes up the speed of the air round it almost at once: with a steady fall
 *   speed `wt` its response time is `wt / g`, about a twentieth of a second.
 * - While it falls the wind carries it along. So how far it goes is the wind's speed times the time it stays up:
 *   a seed let go from higher up, or in a stronger wind, lands farther away, always downwind.
 * - Rising air keeps a seed up for longer. Bare ground and rock in sunshine warm the air above them, and that air
 *   rises. Seeds that go far have nearly always been lifted. Source: Tackenberg, Poschlod and Kahmen, "Dandelion
 *   seed dispersal: the horizontal wind speed does not matter for long-distance dispersal - it is updraft!",
 *   Plant Biology 5, 451-454 (2003).
 *
 * - No two seeds are quite alike, and no two ride the same swirl of air. Drop tests give 0.39 m/s with a spread between
 *   seeds of about 15 percent either way (worked out from the interval Cummins et al. give for ten seeds). The wind at
 *   grass height swirls by a fifth or more of its speed, up and down as well as along. So one head becomes a string of
 *   single seeds, and some come down near while others sail on.
 *
 * Drawn large (see `DRIFT` in wind.ts): a real seed released at grass height mostly lands within a few metres.
 */
import type { Point } from '../land'
import { profile } from '../physics/air'
import { AWAY_AGE, AWAY_H } from '../physics/bodies'
import { HEAD_SEEDS, lettingGo } from '../physics/heads'
import { relax } from '../physics/num'
import { AIR, G } from '../physics/units'
import type { Ground, Landing, Seed } from './types'
import { DRIFT } from './wind'

/** Drawn units a second that a seed sinks through still air. */
export const FALL = 3.4
/** Height a seed leaves a clock on its stalk, and one held up in the hand. */
export const STALK = 9
export const HAND = 16
/** Seconds a seed takes to pick up the speed of the air round it: its fall speed over gravity. */
const TAU = FALL / (G * AIR)
/**
 * Drawn units a second of each seed's own slow wander: across the wind, along it, and up and down. Decoration: it stands
 * for eddies too small for the gusts. It swings both ways and carries a seed nowhere in the end, and up and down it is always less than the
 * fall of the slowest seed, so that a seed in it never climbs by itself.
 */
const WEAVE = 7
const SURGE = 5
const BOB = 1.6
/** A seed's own fall speed as a share of `FALL`: evenly between these, which is 15 percent either way as a deviation. */
const SLOWEST = 0.74
const QUICKEST = 1.26

export interface SeedAir {
  /** The wind at a spot now, in metres a second, `z` metres above the ground when a height is given. */
  wind: (x: number, y: number, z?: number) => Point
  /** Rising air at a spot, in drawn units a second (0 over cool ground), `z` metres up when a height is given. */
  lift: (x: number, y: number, z?: number) => number
  /** What lies under a spot. */
  ground: (x: number, y: number) => Ground
}

/** The number the next seed gets. A check that plays the same minutes twice starts the count again. */
export const numbers = { next: 0 }
/** Seeds leaving one clock: a loose cluster that the wind then pulls apart. `push` is a puff of breath. */
export function release(
  at: Point,
  h: number,
  count: number,
  by: Seed['by'],
  rand: () => number,
  push: Point = { x: 0, y: 0 },
): Seed[] {
  return Array.from({ length: count }, () => ({
    x: at.x + (rand() - 0.5) * 5,
    y: at.y + (rand() - 0.5) * 3,
    h: h + rand() * 4,
    vx: push.x + (rand() - 0.5) * 16,
    vy: push.y + (rand() - 0.5) * 10,
    age: -rand() * 0.25,
    n: numbers.next++,
    // The seeds a kin tries things out with are all alike, or what it finds out would be about the seeds.
    ...(by === 'show' ? {} : { fall: SLOWEST + (QUICKEST - SLOWEST) * rand() }),
    by,
    ox: at.x,
    oy: at.y,
  }))
}

const num = (v: number) => (Number.isFinite(v) ? v : 0)

/**
 * Moves every seed on by `dt` seconds. Seeds that reach the ground are taken out of the list and returned with
 * where they landed and on what. A seed that climbs out of the meadow (above `AWAY_H`) or stays up longer than
 * `AWAY_AGE` is taken out too and handed to `gone`. It did not land, so it is never returned as a landing.
 */
export function stepSeeds(seeds: Seed[], dt: number, air: SeedAir, gone?: (s: Seed) => void): Landing[] {
  const down: Landing[] = []
  if (!(dt > 0)) return down
  for (let i = seeds.length - 1; i >= 0; i--) {
    const s = seeds[i]
    if (s.age < 0) {
      // Not let go yet. If it lets go inside this step, it flies for what is left of the step.
      s.age += dt
      if (s.age <= 0) continue
    } else s.age += dt
    const h = Math.min(dt, s.age)
    s.ox ??= s.x
    s.oy ??= s.y
    s.lo ??= s.h
    const z = s.h / AIR,
      w = air.wind(s.x, s.y, z),
      wx = num(w.x),
      wy = num(w.y),
      speed = Math.hypot(wx, wy),
      len = speed || 1,
      // It never flies quite straight: each has its own slow weave across the wind.
      weave = Math.sin(s.age * 1.9 + s.n * 2.4) * WEAVE,
      // Its own swirl of air along the wind and up and down (a bare test seed with no fall speed of its own has none).
      own = s.fall === undefined ? 0 : 1,
      surge = own * Math.sin(s.age * 1.3 + s.n * 1.7) * SURGE,
      tx = wx * DRIFT + (wx * surge - wy * weave) / len,
      ty = wy * DRIFT + (wy * surge + wx * weave) / len,
      // Still air lets it sink at its own steady fall speed. Rising air takes that much off, or carries it up.
      th = num(air.lift(s.x, s.y, z)) + own * Math.sin(s.age * 2.3 + s.n * 3.1) * BOB - FALL * (s.fall ?? 1),
      x0 = s.x,
      y0 = s.y,
      h0 = s.h,
      vh0 = s.vh ?? 0
    // Drag pulls each part of its velocity toward the air round it, exactly for the step. The place moves by
    // the exact integral of that velocity, so a seed lands in the same spot whatever the size of the step.
    const vx = relax(s.vx, tx, TAU, h),
      vy = relax(s.vy, ty, TAU, h),
      vh = relax(vh0, th, TAU, h)
    s.x += tx * h + (s.vx - vx) * TAU
    s.y += ty * h + (s.vy - vy) * TAU
    s.h += th * h + (vh0 - vh) * TAU
    s.vx = vx
    s.vy = vy
    s.vh = vh
    s.sum = (s.sum ?? 0) + speed * h
    if (s.h <= 0) {
      if (h0 > 0) {
        // It went a little under the ground inside this step: wind back to the moment it touched.
        const over = s.h / (s.h - h0)
        s.x -= (s.x - x0) * over
        s.y -= (s.y - y0) * over
        s.age -= h * over
      }
      s.h = 0
      s.lo = 0
      seeds.splice(i, 1)
      down.push({ seed: s, x: s.x, y: s.y, on: air.ground(s.x, s.y) })
      continue
    }
    if (s.h < s.lo) s.lo = s.h
    if (s.h - s.lo > (s.up ?? 0)) s.up = s.h - s.lo
    if (s.h > AWAY_H || s.age > AWAY_AGE) {
      seeds.splice(i, 1)
      gone?.(s)
    }
  }
  return down
}

/**
 * Where a seed let go at `from` and height `h` would come down in a steady wind with no lift: the rule a player
 * can work out. Used by the kin to guess where to run, and by the tests. The wind is slower near the ground, so
 * a caller with the head-height wind passes it times `meanProfile(h / AIR)`.
 */
export function landingGuess(from: Point, h: number, wind: Point): Point {
  const time = h / FALL
  return { x: from.x + wind.x * DRIFT * time, y: from.y + wind.y * DRIFT * time }
}

/**
 * Which seeds of a head on its stalk let go now, as a list of their numbers. `mask` has a bit set for each seed
 * already gone, `felt` is the air speed at the head in m/s, and `hourWind` is the almanac's mean wind (given at
 * head height for a person, 2 m). A seed's hold is set by the wind it has already stood, and a head on its stalk
 * stands lower, in slower air. So the mean is brought down to stalk height before the two are compared.
 */
export function headShed(key: string, mask: number, felt: number, hourWind: number): number[] {
  return lettingGo(key, mask, HEAD_SEEDS, felt, hourWind * profile(STALK / AIR))
}
