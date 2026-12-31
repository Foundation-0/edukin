/**
 * A seed that comes down on water does not sink at once. Its parachute keeps it on top, and the water carries it:
 * down the river on the current, or a little along a pond with the wind. After a few seconds it is gone (it
 * soaks through, or reaches the bank). Rules only, so the tests can watch one float.
 *
 * The water does not take hold of it at once. A floating seed picks up the speed of the water over about a third
 * of a second, and the wind adds a little of its own (3 percent; unverified).
 */
import type { Point } from '../land'
import { relax } from '../physics/num'
import { WATER } from '../physics/units'
import type { Floater } from './types'

export type { Floater } from './types'

/** Seconds a floating seed stays afloat, and the second from which it counts as having floated away. */
export const FLOAT_LIFE = 4.5
export const FLOAT_SEEN = 2.2
/** World units a second a river running at 0.6 m/s carries a floating seed along. */
export const RIVER_PACE = 13
/** Seconds a floating seed takes to pick up the speed of the water. */
const FLOAT_TAU = 0.3
/** The share of the wind a floating seed takes on top of the current. */
const LEEWAY = 0.03

export interface FloatAir {
  /** How the top of the water moves at a spot, in metres a second. Null where there is no current to read. */
  current: (x: number, y: number) => Point | null
  /** The wind just over the water at a spot, in metres a second. */
  wind: (x: number, y: number) => Point
  /** Whether there is still water under a spot. */
  water: (x: number, y: number) => boolean
}

const num = (v: number) => (Number.isFinite(v) ? v : 0)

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
    const c = air.current(f.x, f.y),
      w = air.wind(f.x, f.y),
      tx = (num(c?.x ?? 0) + LEEWAY * num(w.x)) * WATER,
      ty = (num(c?.y ?? 0) + LEEWAY * num(w.y)) * WATER,
      vx0 = f.vx ?? 0,
      vy0 = f.vy ?? 0,
      vx = relax(vx0, tx, FLOAT_TAU, dt),
      vy = relax(vy0, ty, FLOAT_TAU, dt)
    // The exact path for a steady pull over the step, so the float is the same at any step size.
    f.x += tx * dt + (vx0 - vx) * FLOAT_TAU
    f.y += ty * dt + (vy0 - vy) * FLOAT_TAU
    f.vx = vx
    f.vy = vy
    if (before <= FLOAT_SEEN && f.age > FLOAT_SEEN) seen.push(f)
    if (f.age >= FLOAT_LIFE || !air.water(f.x, f.y)) {
      gone.push(f)
      list.splice(i, 1)
    }
  }
  return { seen, gone }
}
