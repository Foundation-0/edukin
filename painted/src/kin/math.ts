/** Small numbers shared by every kin. The step is fixed, so the same wishes always give the same film. */
export const DT = 1 / 60
/** The camera looks down on the valley: how much of depth (SP) and of height (CP) it shows. */
export const SP = 0.45
export const CP = Math.sqrt(1 - SP * SP)
export const TAU = Math.PI * 2
/** A kin is drawn at 48 headings, 7.5 degrees apart (its head goes by half of that, see `turnedYaw`). */
export const TURN = TAU / 48

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
/** How far x has come from a to b, softly, 0 to 1. */
export const ramp01 = (x: number, a: number, b: number) => smooth((x - a) / (b - a))
export const wrap = (a: number) => a - TAU * Math.round(a / TAU)
export const sq = (x: number) => x * x
export const snap = (x: number, step: number) => Math.round(x / step) * step

/** A value that follows another as a weight on a spring does. */
export interface S {
  x: number
  v: number
}
export const s0 = (x = 0): S => ({ x, v: 0 })
/** `w` how quick (1/s), `z` how soon it stops swinging (1: not at all). */
export const follow = (s: S, to: number, w: number, z: number) => {
  s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * DT
  s.x += s.v * DT
}
/** The same for an angle: it goes the short way round. */
export const followAngle = (s: S, to: number, w: number, z: number) => {
  follow(s, s.x + wrap(to - s.x), w, z)
  if (s.x > 60 || s.x < -60) s.x = wrap(s.x)
}

/**
 * A limb of two bones, `a` long and `b` long, from one place to another (x, y, z): where its joint is, in `out` at `at`.
 * It bends to the side that `to` points to. If it does not reach, it is straight.
 */
export function joint(from: ArrayLike<number>, end: ArrayLike<number>, a: number, b: number, to: readonly [number, number, number], out: number[] | Float64Array, at = 0) {
  const dx = end[0] - from[0]
  const dy = end[1] - from[1]
  const dz = end[2] - from[2]
  const long = Math.hypot(dx, dy, dz) || 1e-6
  const d = clamp(long, Math.abs(a - b), a + b)
  // How far along the straight way the joint is, and how far beside it.
  const t = (a * a - b * b + d * d) / (2 * d || 1)
  const h = Math.sqrt(Math.max(0, a * a - t * t))
  const ux = dx / long
  const uy = dy / long
  const uz = dz / long
  const q = to[0] * ux + to[1] * uy + to[2] * uz
  const sx = to[0] - q * ux
  const sy = to[1] - q * uy
  const sz = to[2] - q * uz
  const n = h / (Math.hypot(sx, sy, sz) || 1)
  out[at] = from[0] + ux * t + sx * n
  out[at + 1] = from[1] + uy * t + sy * n
  out[at + 2] = from[2] + uz * t + sz * n
}

/** Dice of its own, so that one kin never changes the luck of another. */
export interface Dice {
  n: number
}
export const roll = (d: Dice) => {
  d.n = (Math.imul(d.n, 1664525) + 1013904223) >>> 0
  let t = d.n
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
