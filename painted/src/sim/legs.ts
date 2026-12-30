/** Legs: they push against the ground, as hard as the ground lets them. Everything in ground px (see ground.ts). */
import { GRAVITY, GROUND, STEP, type Kind } from './ground'
export const WALK = 55, RUN = 150
/** What legs can do. The child's and, later, Fernip's: only the numbers differ. */
export interface Legs { /** times the ground's push */ power: number; top: number; /** s in which they want to be as fast as they wish */ tau: number }
export const CHILD: Legs = { power: 1, top: RUN, tau: 0.1 }
/**
 * One step of legs. `v` the speed, `w` the wished speed, `rise` how the ground climbs, `load` what else pulls (px/s2: an arm, deep water).
 * They push hardest from standing and weaker the faster they go; when they brake, only the ground sets the limit.
 * Gives the new speed, and what the legs themselves did (px/s2): poses are made from that.
 */
export function legs(v: readonly [number, number], w: readonly [number, number], on: Kind, rise: readonly [number, number] = [0, 0], load: readonly [number, number] = [0, 0], L: Legs = CHILD, strong = 1): { v: [number, number]; push: [number, number] } {
  const g = GROUND[on], l0 = Math.hypot(w[0], w[1])
  // Up a slope one wishes for less, down for a little more.
  const up = l0 > 1e-6 ? (rise[0] * w[0] + rise[1] * w[1]) / l0 : 0, k = up > 0 ? 1 - 0.9333 * up : 1 - 0.5 * up
  // Whoever only stands there stands on a slope too: the boots hold as much as the hill pulls (`hold`).
  // Heels dug in, it leans into the load at once and does not give way.
  const tau = L.tau / Math.max(1, strong), hold = l0 < 1 ? GRAVITY : 0, ax = (w[0] * k - v[0]) / tau + hold * rise[0], ay = (w[1] * k - v[1]) / tau + hold * rise[1], l = Math.hypot(ax, ay) || 1e-9, s = Math.hypot(v[0], v[1]), dot = ax * v[0] + ay * v[1]
  const most = (dot >= 0 ? g.push * L.power * (1 - 0.45 * Math.min(1, Math.max(0, dot / l) / L.top)) : g.brake * L.power) * strong, q = Math.min(1, most / l), drag = 1 / (1 + g.drag * s * STEP), px = ax * q, py = ay * q
  return { v: [(v[0] + (px + load[0] - GRAVITY * rise[0]) * STEP) * drag, (v[1] + (py + load[1] - GRAVITY * rise[1]) * STEP) * drag], push: [px, py] }
}
