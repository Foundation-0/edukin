/**
 * Dandelion seeds let go from the airship's bow.
 *
 * A seed weighs almost nothing, so it goes where the air goes: along with the wind, faster higher up, and upward
 * wherever the air is rising. Nothing on the ship's dials says where a warm column is. The seeds show it.
 *
 * Plain arithmetic on the same functions the ship flies by (air.ts), so it is tested without a canvas.
 */
import {
  ceiling,
  floor,
  ridgeLift,
  ridges,
  thermalCentre,
  thermalLift,
  thermals,
  windAt,
  type Point,
  type Thermal,
} from './air'

export interface Tuft extends Point {
  /** Speed over the ground in m/s. Positive y is downward, as everywhere in the flight. */
  vx: number
  vy: number
  /** Seconds since it left the clock, and how long it is followed. */
  age: number
  life: number
  /** Where in its little wobble it started. */
  spin: number
  /** The height it was let go at. */
  y0: number
}

/** How fast a dandelion seed sinks through still air, m/s (docs/science.md). */
export const SINK = 0.4
/** Flight units in a metre. */
const UNITS = 10
/** Seeds on one clock, and the most the sky keeps track of at once. */
export const HEAD = 14
export const MOST = 90

/**
 * What the air itself is doing at a point, in m/s. Outside rising air it is the wind for that height. On the
 * windward side of a cliff it is the wind plus the climb. Inside a warm column the air climbs along the column,
 * which leans downwind, so it does not blow straight through.
 */
export function airAt(x: number, y: number, wind: number, restored: boolean) {
  let lift = 0,
    column: Thermal | undefined
  for (const th of thermals(restored)) {
    const l = thermalLift(th, x, y, wind)
    if (l > lift) {
      lift = l
      column = th
    }
  }
  let ridge = 0
  // Under Stormcrown's unsolved storm nothing rises there: its cliff gives no lift either.
  for (const r of ridges(wind)) if (restored || r.island !== 3) ridge = Math.max(ridge, ridgeLift(r, x, y, wind))
  const across = windAt(wind, y)
  if (column && lift >= ridge) {
    const lean = Math.sign(wind) * Math.min(Math.abs(wind), 8) * 0.04,
      k = Math.min(1, lift / 2)
    return { x: across * (1 - k) + lean * lift * k, y: -lift, lift, column }
  }
  return { x: across, y: -ridge, lift: ridge, column: undefined }
}

/** A head of seeds leaves the bow. They start with some of the ship's own speed and a little scatter. */
export function releaseTufts(from: Point, ship: Point, n: number, rand: () => number): Tuft[] {
  const out: Tuft[] = []
  for (let i = 0; i < n; i++)
    out.push({
      x: from.x + (rand() - 0.5) * 6,
      y: from.y + (rand() - 0.5) * 5,
      vx: ship.x * 0.6 + (rand() - 0.5) * 5,
      vy: ship.y * 0.6 + (rand() - 0.7) * 3,
      age: 0,
      life: 7 + rand() * 4,
      spin: rand() * 6.283,
      y0: from.y,
    })
  return out
}

/** Whether any seed has been carried at least `by` flight units above where it was let go. */
export const risen = (list: readonly Tuft[], by: number) => list.some((s) => s.y0 - s.y >= by)

/** Moves every seed on by `dt` seconds and drops the ones that have gone. */
export function stepTufts(list: Tuft[], dt: number, wind: number, restored: boolean) {
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i]
    s.age += dt
    const air = airAt(s.x, s.y, wind, restored)
    // No two seeds are quite alike and no air is quite smooth: each sinks a little faster or slower than the
    // next and is nudged by its own small gusts, so a puff opens out into a streak that shows the air's shape.
    const own = Math.sin(s.spin * 7.3)
    let ax = air.x + own * 0.55,
      ay = air.y + SINK * (1 + 0.3 * Math.cos(s.spin * 5.1)) + Math.sin(s.spin * 3 + s.age * 2.1) * 0.3
    if (air.column) {
      // Air is drawn in at the foot of a warm column and turns as it climbs: the seed is carried toward the
      // middle and round it.
      const centre = thermalCentre(air.column, s.y, wind),
        k = Math.min(1, air.lift / 2)
      ax += ((centre - s.x) / UNITS) * 0.9 * k + Math.cos(s.spin + s.age * 3.2) * 1.6 * k
    } else ax += Math.cos(s.spin + s.age * 1.7) * 0.4
    // With so little weight it takes up the air's speed in a fraction of a second.
    const ease = Math.min(1, dt * 4)
    s.vx += (ax - s.vx) * ease
    s.vy += (ay - s.vy) * ease
    s.x += s.vx * UNITS * dt
    s.y += s.vy * UNITS * dt
    if (s.age > s.life || s.y > floor + 30 || s.y < ceiling - 30 || Math.abs(s.x) > 430) list.splice(i, 1)
  }
  if (list.length > MOST) list.splice(0, list.length - MOST)
}
