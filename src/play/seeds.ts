/**
 * A dandelion seed in the air.
 *
 * What is true, and what the player can find out by playing:
 * - A seed falls slowly, at a steady speed of about a third of a metre a second, because the air has to squeeze
 *   through its parachute of hairs. Source: Cummins et al., "A separated vortex ring underlies the flight of the
 *   dandelion", Nature 562, 414-418 (2018).
 * - While it falls the wind carries it along. So how far it goes is the wind's speed times the time it stays up:
 *   a seed let go from higher up, or in a stronger wind, lands farther away, always downwind.
 * - Rising air keeps a seed up for longer. Bare ground and rock in sunshine warm the air above them, and that air
 *   rises. Seeds that go far have nearly always been lifted. Source: Tackenberg, Poschlod and Kahmen, "Dandelion
 *   seed dispersal: the horizontal wind speed does not matter for long-distance dispersal - it is updraft!",
 *   Plant Biology 5, 451-454 (2003).
 *
 * Drawn large (see `DRIFT` in wind.ts): a real seed released at grass height mostly lands within a few metres.
 */
import type { Point } from '../land'
import type { Ground, Landing, Seed } from './types'
import { DRIFT } from './wind'

/** Drawn units a second that a seed sinks through still air. */
export const FALL = 3.4
/** Height a seed leaves a clock on its stalk, and one held up in the hand. */
export const STALK = 9
export const HAND = 16
/** No seed climbs above this, however strong the lift. */
const CEILING = 44
/** After this many seconds the air lets a seed down, whatever is under it. */
const TIRED = 13

export interface SeedAir {
  /** The wind at a spot now, in metres a second. */
  wind: (x: number, y: number) => Point
  /** Rising air at a spot, in drawn units a second (0 over cool ground). */
  lift: (x: number, y: number) => number
  /** What lies under a spot. */
  ground: (x: number, y: number) => Ground
}

let counter = 0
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
    n: counter++,
    by,
  }))
}

/**
 * Moves every seed on by `dt` seconds. Seeds that reach the ground are taken out of the list and returned with
 * where they landed and on what.
 */
export function stepSeeds(seeds: Seed[], dt: number, air: SeedAir): Landing[] {
  const down: Landing[] = []
  for (let i = seeds.length - 1; i >= 0; i--) {
    const s = seeds[i]
    s.age += dt
    if (s.age < 0) continue
    const w = air.wind(s.x, s.y),
      // A seed weighs almost nothing, so it takes up the air's speed in a fraction of a second.
      k = Math.min(1, dt * 3.5),
      // It never flies quite straight: each has its own slow weave across the wind.
      weave = Math.sin(s.age * 1.9 + s.n * 2.4) * 5,
      len = Math.hypot(w.x, w.y) || 1
    s.vx += (w.x * DRIFT + (-w.y / len) * weave - s.vx) * k
    s.vy += (w.y * DRIFT + (w.x / len) * weave - s.vy) * k
    s.x += s.vx * dt
    s.y += s.vy * dt
    const lift = s.age > TIRED ? 0 : air.lift(s.x, s.y),
      bob = Math.sin(s.age * 2.7 + s.n) * 1.6
    s.h = Math.min(CEILING, s.h + (lift - FALL + bob) * dt)
    if (s.h <= 0) {
      s.h = 0
      seeds.splice(i, 1)
      down.push({ seed: s, x: s.x, y: s.y, on: air.ground(s.x, s.y) })
    }
  }
  return down
}

/**
 * Where a seed let go at `from` and height `h` would come down in a steady wind with no lift: the rule a player
 * can work out. Used by the kin to guess where to run, and by the tests.
 */
export function landingGuess(from: Point, h: number, wind: Point): Point {
  const time = h / FALL
  return { x: from.x + wind.x * DRIFT * time, y: from.y + wind.y * DRIFT * time }
}
