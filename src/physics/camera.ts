/**
 * The camera: a critically damped spring toward where the game wants to look. It trails a running hero by
 * about 15 units and settles in under half a second, and from rest it never swings past its target.
 * Teleports, resizes, film shots, battles and reduced motion snap it instead.
 */
import { critStep, type Spring, type Vec } from './num'

/** Natural frequency of the camera spring, per second. */
export const CAM_OMEGA = 14

export interface Cam {
  x: Spring
  y: Spring
}

/** A camera at rest at `at`. */
export function camOf(at: Vec): Cam {
  return { x: { x: at.x, v: 0 }, y: { x: at.y, v: 0 } }
}

/** Put the camera exactly at `at`, at rest. */
export function camSnap(c: Cam, at: Vec): void {
  c.x.x = at.x
  c.x.v = 0
  c.y.x = at.y
  c.y.v = 0
}

/** One step toward `target`. Returns where the camera now is. */
export function camStep(c: Cam, target: Vec, h: number): Vec {
  critStep(c.x, target.x, CAM_OMEGA, h)
  critStep(c.y, target.y, CAM_OMEGA, h)
  return { x: c.x.x, y: c.y.x }
}
