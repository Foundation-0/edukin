/**
 * A seed that comes down on water does not sink at once. Its parachute keeps it on top, and the water carries it:
 * down the river on the current, or a little along a pond with the wind. After a few seconds it is gone (it
 * soaks through, or reaches the bank). Rules only, so the tests can watch one float.
 */
import type { Point } from '../land'

/** Seconds a floating seed stays afloat, and the second from which it counts as having floated away. */
export const FLOAT_LIFE = 4.5
export const FLOAT_SEEN = 2.2
/** World units a second the river carries a floating seed along, southward. */
export const RIVER_PACE = 13

export interface Floater extends Point {
  age: number
  by: 'hero' | 'gust' | 'kin'
  n: number
}

export interface FloatAir {
  /** Whether a spot is on the river (so the current carries it). */
  inRiver: (x: number, y: number) => boolean
  /** How the river bends: the sideways shift of the current for a step south. */
  bend: (y: number) => number
  /** The wind at a spot, in drawn units a second. */
  wind: (x: number, y: number) => Point
  /** Whether there is still water under a spot. */
  water: (x: number, y: number) => boolean
}

/**
 * Moves every floater on by `dt`. Returns those that have floated long enough to count (once each) and those that
 * have gone, which are taken out of the list.
 */
export function stepFloaters(list: Floater[], dt: number, air: FloatAir) {
  const seen: Floater[] = [],
    gone: Floater[] = []
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i],
      before = f.age
    f.age += dt
    const w = air.wind(f.x, f.y),
      river = air.inRiver(f.x, f.y)
    f.x += (river ? air.bend(f.y) * RIVER_PACE + w.x * 0.15 : w.x * 0.3) * dt
    f.y += (river ? RIVER_PACE : w.y * 0.3) * dt
    if (before <= FLOAT_SEEN && f.age > FLOAT_SEEN) seen.push(f)
    if (f.age >= FLOAT_LIFE || !air.water(f.x, f.y)) {
      gone.push(f)
      list.splice(i, 1)
    }
  }
  return { seen, gone }
}
