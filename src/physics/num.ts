/**
 * Small numeric tools for the physics core: clamps, seeded noise, and exact one-step solutions of the three
 * laws the movers lean on (relaxing toward a target, quadratic drag, and a damped spring).
 *
 * The exact steps are exact for a target that stays constant over the step. In a field that changes from
 * place to place they are only as good as that assumption, so they do not make a result free of the step size.
 * Everything here is a pure function of its inputs. No clock and no unseeded chance is ever read.
 */

export interface Vec {
  x: number
  y: number
}

/** Hold `v` between `lo` and `hi`. */
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)

/** The vector (x, y), shortened to length `max` if it is longer. The direction is kept. */
export function clampMag(x: number, y: number, max: number): Vec {
  if (!(max > 0)) return { x: 0, y: 0 }
  const m = Math.hypot(x, y)
  if (m <= max) return { x, y }
  const k = max / m
  return { x: x * k, y: y * k }
}

/** A seeded stream of numbers, 0 <= r < 1. The same seed always gives the same stream. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Final scramble of a 32 bit integer, so that close inputs give far apart outputs. */
function mix32(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/**
 * A repeatable number, 0 <= r < 1, for one grid cell. Integers in. Only integer mixing is used (no sine),
 * so every machine gives the same answer. Fractions are floored first.
 */
export function hash2(ix: number, iy: number, seed = 0): number {
  let h = (seed | 0) ^ 0x9e3779b9
  h = mix32(h ^ Math.imul(Math.floor(ix) | 0, 0x27d4eb2d))
  h = mix32(h ^ Math.imul(Math.floor(iy) | 0, 0x165667b1))
  return h / 4294967296
}

/** A repeatable number, 0 <= r < 1, for a string. FNV-1a over the characters, then one final scramble. */
export function hashStr(s: string, seed = 0): number {
  let h = (0x811c9dc5 ^ (seed | 0)) >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return mix32(h) / 4294967296
}

/** Exact solution over h of dv/dt = (target - v) / tau. A tau of zero or less means "already there". */
export function relax(v: number, target: number, tau: number, h: number): number {
  if (!(tau > 0)) return target
  return target + (v - target) * Math.exp(-h / tau)
}

/** Exact solution over h of dv/dt = -k v |v|. Returns the new v. */
export function quadDrag(v: number, k: number, h: number): number {
  return v / (1 + k * Math.abs(v) * h)
}

export interface Spring {
  x: number
  v: number
}

/** How close zeta must be to 1 to count as critically damped. */
const CRIT_BAND = 1e-8

/**
 * Exact step of x'' + 2 zeta omega x' + omega^2 (x - target) = 0 (under, critically and over damped).
 * Changes `s` in place. An omega of zero or less means no spring at all, so the body just coasts.
 */
export function springStep(s: Spring, target: number, omega: number, zeta: number, h: number): void {
  if (!(omega > 0)) {
    s.x += s.v * h
    return
  }
  const z = zeta > 0 ? zeta : 0
  const y0 = s.x - target
  const v0 = s.v
  if (Math.abs(z - 1) < CRIT_BAND) {
    // Critically damped: y = (y0 + c t) e^(-omega t), with c = v0 + omega y0.
    const e = Math.exp(-omega * h)
    const c = v0 + omega * y0
    s.x = target + (y0 + c * h) * e
    s.v = (v0 - omega * c * h) * e
    return
  }
  if (z < 1) {
    // Under damped: a decaying swing at the damped frequency wd.
    const wd = omega * Math.sqrt(1 - z * z)
    const a = z * omega
    const e = Math.exp(-a * h)
    const cos = Math.cos(wd * h)
    const sin = Math.sin(wd * h)
    const b = (v0 + a * y0) / wd
    s.x = target + e * (y0 * cos + b * sin)
    s.v = e * (v0 * cos - ((omega * omega * y0 + a * v0) / wd) * sin)
    return
  }
  // Over damped: two decaying exponentials with rates r1 (slow) and r2 (fast).
  const root = omega * Math.sqrt(z * z - 1)
  const r1 = -z * omega + root
  const r2 = -z * omega - root
  const A = (v0 - r2 * y0) / (r1 - r2)
  const B = y0 - A
  const e1 = Math.exp(r1 * h)
  const e2 = Math.exp(r2 * h)
  s.x = target + A * e1 + B * e2
  s.v = A * r1 * e1 + B * r2 * e2
}

/** A critically damped spring step: the fastest approach to the target that never swings past it from rest. */
export function critStep(s: Spring, target: number, omega: number, h: number): void {
  springStep(s, target, omega, 1, h)
}
