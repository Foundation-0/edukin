// What carries a kite. Air rises for two reasons here: something warm lies under it, or the wind blows it up a slope.
// Rules only. All places are map units, and `y` is up.
import { rising, type Body, type Weather } from './rules'
import type { Vec3 } from './bow'

/** Something on the ground that may be warmer than the air: a rock, a patch of ground, a kin. */
export interface Warm {
  x: number
  y: number
  z: number
  body: Body
}

/** How fast the air rises at a place, in units a second, from all the warm things that lie under it. */
export function thermal(warm: readonly Warm[], air: number, at: Vec3): number {
  let up = 0
  for (const w of warm) up += rising(w.body, air, Math.hypot(w.x - at[0], w.z - at[2]), at[1] - w.y)
  return up
}

/**
 * Wind that meets a hill has nowhere to go but up it. `blow` is where the wind goes to, as a unit vector (east, south),
 * `slope` how much the ground rises to the east and to the south, and `above` how high over the ground one is.
 */
export function upslope(w: Weather, blow: readonly [number, number], slope: readonly [number, number], above: number): number {
  const climb = w.wind * (blow[0] * slope[0] + blow[1] * slope[1])
  return climb > 0 ? climb * 5 * Math.max(0, 1 - above / 320) : 0
}
