// The small movements that make a kin look alive: a leap when it is glad, a tilt of the head when something does
// not fit, a breath, a stretch and squash with each hop, a look round when it has stood still for a while.
// Numbers only: main.ts draws them. With reduced motion the kin keep still and only turn to face things.
import type { Follower } from './play'
import type { Vec3 } from './gl/math'

export interface Life {
  /** Seconds of leap, tilt and hard shiver left. */
  leap: number
  tilt: number
  shiver: number
  /** Seconds it has stood still, and the hop it had then. */
  still: number
  hop: number
  /** Its own rhythm, so that two kin do not breathe together. */
  beat: number
}
export const LEAP = 0.42,
  TILT = 0.9
export const newLife = (beat = 0): Life => ({ leap: 0, tilt: 0, shiver: 0, still: 0, hop: 0, beat })

export function stepLife(l: Life, f: Follower, dt: number) {
  l.leap = Math.max(0, l.leap - dt)
  l.tilt = Math.max(0, l.tilt - dt)
  l.shiver = Math.max(0, l.shiver - dt)
  l.still = Math.abs(f.hop - l.hop) > 4 * dt ? 0 : l.still + dt
  l.hop = f.hop
}

/** Turns a kin to look along (dx, dz) as the camera sees it. A direction almost straight in or out changes nothing. */
export function faceAlong(f: Follower, dx: number, dz: number, right: Vec3) {
  const d = Math.hypot(dx, dz) || 1,
    side = (dx * right[0] + dz * right[2]) / d
  if (Math.abs(side) > 0.2) f.flip = side < 0
}

export interface Pose {
  /** Units off the ground, and how wide and tall it is drawn, as shares of its picture. */
  up: number
  wide: number
  tall: number
  /** Looking the other way for a moment. */
  round: boolean
}
/** How a kin is drawn right now. `spry` is how lively it is (0 to 1), `hug` whether it is pressed up to something. */
export function poseOf(l: Life, clock: number, spry: number, hug: 0 | 1 | 2, quiet: boolean): Pose {
  if (quiet) return { up: 0, wide: hug === 2 ? 1.12 : 1, tall: 1, round: false }
  const step = Math.abs(Math.sin(l.hop * 0.16)),
    moving = l.still < 0.12,
    t = l.leap > 0 ? 1 - l.leap / LEAP : 0,
    leap = l.leap > 0 ? 4 * t * (1 - t) : 0
  // Off the ground it is stretched tall, and as it lands it is squashed flat.
  let tall = 1 + (moving ? (step - 0.45) * 0.14 : 0) + (l.leap > 0 ? (leap - 0.35) * 0.22 : 0)
  // Standing, it breathes: slower when it is cold.
  if (!moving && l.leap <= 0) tall += Math.sin(clock * (1.6 + 1.6 * spry) + l.beat) * 0.025
  // In a hug it leans in and spreads; with the whole belly, more.
  if (hug) tall -= (hug === 2 ? 0.13 : 0.05) + Math.sin(clock * 5) * 0.015
  const look = (clock + l.beat * 3) % 11
  return {
    up: (moving ? step : 0) * (1.5 + 3 * spry) + leap * 9,
    wide: 1 + (1 - tall) * 0.9 + (hug === 2 ? 0.05 : 0),
    tall,
    round:
      (l.tilt > 0 && Math.sin(((TILT - l.tilt) / TILT) * Math.PI * 4) > 0) ||
      (!hug && l.still > 3 && l.leap <= 0 && look < 0.9),
  }
}
