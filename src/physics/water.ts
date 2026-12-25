/**
 * The water field: how fast the river runs, which way, and how deep it is, at any point of the channel.
 *
 * Across the channel a point is named by `n`, from -1 at the west bank to +1 at the east bank. The bed is
 * deepest in the middle of a straight reach and leans toward the outside of a bend. Manning's formula
 * (Chow 1959), with the same slope and roughness across the section, makes the speed go as the local depth
 * to the power 2/3. So the water is quick over the deep outside of a bend and slow over the shallow inside.
 *
 * Sign: a positive curvature means the channel curls toward the east, so the EAST bank (n > 0) is the slow
 * inside of the bend and the west bank is the fast outside.
 *
 * Stated simplifications: the speed follows the bed shape, not the pool depth, and the weak surface drift
 * toward the outside of a bend (secondary flow, Rozovskii 1957) has an unverified size.
 * Everything here is a pure function of its inputs.
 */
import { clamp, relax, type Vec } from './num'

/** Speed scale, m/s. Chosen so straight water reads 0.600 m/s at the reference lane. */
export const U0 = 0.808
/** The reference lane: this share of the half width out from the centre line, toward a bank. */
export const LANE = 0.6
/** How long the mill wheel takes to follow a change in the water, seconds. */
export const WHEEL_TAU = 1.2

/** Curvature below this is a straight reach. A full bend is twice this or more. */
const BEND_START = 0.002
const BEND_SPAN = 0.002
/** How hard a full bend leans the bed toward its outside. */
const LEAN = 0.8
/** Surface drift toward the outside of a full bend, as a share of the speed along the channel. */
const DRIFT = 0.05
/** Half step, in map units, for the slope of the centre line. */
const DY = 2

export interface RiverGeom {
  /** The x of the centre line at y, map units. */
  centre(y: number): number
  /** HALF the channel width at y, map units. */
  half(y: number): number
  /** Signed curvature of the centre line, per map unit. Positive curls toward the east. */
  curvature(y: number): number
  /** True where the river exists (south of the head). */
  runs(y: number): boolean
}

/** Bend strength, -1..1, from the signed curvature. 0 on a straight reach, +-1 on a full bend. */
export function bendK(c: number): number {
  // The trailing 'or 0' turns a minus zero into a plain zero.
  return Math.sign(c) * clamp((Math.abs(c) - BEND_START) / BEND_SPAN, 0, 1) || 0
}

/**
 * Relative bed shape across the channel: 0 at both banks, deeper toward the outside of a bend. Never below 0.
 * Beyond a bank (|n| >= 1) there is no bed, so the shape is 0 there. Without this the two factors of the
 * formula both turn negative past n = 1.25 on a full bend and their product would read as water on dry land.
 */
export function shape(n: number, k: number): number {
  if (!(Math.abs(n) < 1)) return 0
  return Math.max(0, (1 - n * n) * (1 - LEAN * k * n))
}

/** The largest value of `shape` across the channel. 1 when straight, about 1.128 on a full bend. */
export function shapeMax(k: number): number {
  const a = LEAN * k
  if (Math.abs(a) < 1e-9) return 1
  // The slope of (1 - n^2)(1 - a n) is 3 a n^2 - 2 n - a. This root is the one inside the channel.
  const n = (1 - Math.sqrt(1 + 3 * a * a)) / (3 * a)
  return shape(n, k)
}

/** Speed along the channel at lane n, m/s. `factor` is how full the river is (1 on a usual day). */
export function laneSpeed(n: number, k: number, factor: number): number {
  return U0 * Math.pow(shape(n, k), 2 / 3) * factor
}

export interface Current {
  /** Surface velocity, m/s. x is east, y is south (downstream). */
  v: Vec
  /** Where the point lies across the channel, -1 west bank .. +1 east bank. */
  n: number
  /** Depth of the water here, metres. */
  depth: number
}

/** The river at map point (x, y). Null on land and north of the head. */
export function currentAt(g: RiverGeom, x: number, y: number, factor: number): Current | null {
  if (!g.runs(y)) return null
  const half = g.half(y)
  if (!(half > 0)) return null
  const n = (x - g.centre(y)) / half
  if (!(Math.abs(n) < 1)) return null
  const c = g.curvature(y)
  const k = bendK(c)
  const speed = laneSpeed(n, k, factor)
  // Tangent of the centre line, pointing downstream (+y).
  const dx = (g.centre(y + DY) - g.centre(y - DY)) / (2 * DY)
  const len = Math.hypot(dx, 1)
  const tx = dx / len
  const ty = 1 / len
  // The normal (ty, -tx) points east. For k > 0 the outer bank is west, so the drift is along minus the normal.
  const drift = -DRIFT * speed * k
  return {
    v: { x: speed * tx + drift * ty, y: speed * ty - drift * tx },
    n,
    depth: depthAt(n, c),
  }
}

/** Depth at lane n where the centre line has curvature c, metres. The deepest sounding is 0.9 to 1.8 m. */
export function depthAt(n: number, c: number): number {
  const k = bendK(c)
  const deepest = clamp(0.9 + 25 * Math.abs(c), 0.9, 1.8)
  return (deepest * shape(n, k)) / shapeMax(k)
}

/**
 * What a reading taken from one bank means: the speed at the reference lane out from that bank
 * ("a stick tossed out from this bank"). `side` is +1 for the east bank and -1 for the west bank.
 */
export function bankReading(g: RiverGeom, y: number, side: 1 | -1, factor: number): number {
  return laneSpeed(side * LANE, bendK(g.curvature(y)), factor)
}

/** One step of the mill wheel: its turning speed (radians per second) eases toward the target. */
export function wheelStep(omega: number, targetRpm: number, h: number): number {
  return relax(omega, (targetRpm * 2 * Math.PI) / 60, WHEEL_TAU, h)
}
