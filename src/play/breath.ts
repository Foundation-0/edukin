/**
 * One breath: how long it lasts, the air it pushes, when each seed lets go, and how the hero's body moves with it.
 *
 * What is true, and what the player can see:
 * - A dandelion head does not empty all at once. Each seed has its own hold, so the loosest go first and the last
 *   ones hang on to the end of the breath.
 * - A breath spreads out and slows as it leaves the lips (a round jet: its speed falls as one over the distance;
 *   Pope, "Turbulent Flows", 2000). So it only gets the seeds off the head, and fans them out as they go. A step or two
 *   away the wind has them.
 *
 * The jet is drawn wide, to match a clock that is drawn about three times larger than life beside the child. Its
 * shape along the way is the real one. Rules only: no drawing.
 */
import type { Point } from '../land'

/** Seconds of drawing breath in, with the clock coming to the lips, before the first seed goes. */
export const BREATH_IN = 0.12
/** Seconds a whole breath lasts after that: full lungs are as good as empty then (src/physics/hands.ts). */
export const BREATH_OUT = 1.28
/** Seconds the bare stalk is held out afterwards, looked at, and dropped. */
export const STALK_KEPT = 0.75
export const BREATH_ALL = BREATH_IN + BREATH_OUT + STALK_KEPT

/** Speed of a full breath where the clock is held, metres a second. */
const LIPS = 4.8
/** Drawn units from the lips over which the breath keeps that speed. */
const CORE = 13
/** Half width of the breath at the lips, and what it gains for each unit along. */
const NARROW = 6
const SPREAD = 0.4

export interface Breath {
  /** The lips, on the ground plane. */
  at: Point
  /** The way it is blown, as a unit vector. */
  dir: Point
  /** How hard it is blown now, 0 to 1: the speed at the lips as a share of the fastest (`breathe` in physics/hands.ts). */
  k: number
}

/** The way a hero facing `facing` blows. */
export const mouthWay = (facing: 'down' | 'up' | 'left' | 'right'): Point =>
  facing === 'left' ? { x: -1, y: 0 } : facing === 'right' ? { x: 1, y: 0 } : { x: 0, y: facing === 'up' ? -1 : 1 }

/**
 * The air a breath adds at a spot, in metres a second, with `z` its part upward. `up` is how far the spot is above the
 * lips, in drawn units. Nothing behind the lips or to the side. It flows straight away from the mouth, so what is above
 * the middle of it is carried a little up, and what is below it a little down.
 *
 * GAME RULE, not physics: this is the breath as wide as the clock and its seeds are drawn, and only seeds from a hand
 * and spores feel it so. Everything else feels the narrow jet it stands for (`jetAt` in physics/air.ts).
 */
export function breathAt(b: Breath, x: number, y: number, up = 0): Point & { z: number } {
  const k = b.k,
    dx = x - b.at.x,
    dy = y - b.at.y,
    along = dx * b.dir.x + dy * b.dir.y
  if (!(k > 0) || !(along >= -2)) return { x: 0, y: 0, z: 0 }
  const side = -dx * b.dir.y + dy * b.dir.x,
    across = Math.hypot(side, up),
    half = NARROW + SPREAD * Math.max(0, along),
    u = LIPS * k * (along > CORE ? CORE / along : 1) * Math.exp(-((across / half) ** 2)),
    fan = u / Math.max(CORE, along)
  return { x: b.dir.x * u - b.dir.y * side * fan, y: b.dir.y * u + b.dir.x * side * fan, z: up * fan }
}

/**
 * When each of `count` seeds lets go, as seconds after the press, the loosest first. They come thick at the start of
 * the breath and one by one at the end of it.
 */
export function lettingTimes(count: number, rand: () => number): number[] {
  return Array.from({ length: count }, (_, i) => BREATH_IN + BREATH_OUT * 0.94 * ((i + rand() * 0.7) / count) ** 1.35)
}

/** How the hero's picture is stretched and leaned at `t`, in pixels: up and back to breathe in, forward to blow out. */
export function breathPose(t: number): { wide: number; tall: number; lean: number } | undefined {
  if (!(t >= 0) || t > BREATH_IN + BREATH_OUT) return undefined
  if (t < BREATH_IN) return { wide: 2, tall: 1, lean: -1 }
  const u = (t - BREATH_IN) / BREATH_OUT
  // The chest empties as the air goes out.
  return u < 0.72 ? { wide: u < 0.3 ? 1 : 0, tall: u < 0.3 ? 0 : -1, lean: 1 } : { wide: 0, tall: 0, lean: 0 }
}
