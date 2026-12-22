/**
 * What a kin's body feels, and how it stands.
 *
 * A wish comes from a number the simulation holds. This is the first of them: the wind on a kin's fur, and the wind
 * it has got used to. A gust is wind well above the usual, so in a windy hour a kin does not start at every breath,
 * and in a still one it notices a small front.
 *
 * All pure: nothing here is saved, draws, or reads a clock of its own.
 */
import { clamp, relax } from '../physics/num'

export interface Body {
  /** The wind the body feels now, m/s, and the wind it has got used to. */
  felt: number
  usual: number
  /** 1 rested to 0 out of breath. */
  breath: number
  /** How much warmer than the air it is, K. */
  warm: number
  /** 0 dry to 1 soaked. */
  wet: number
  /** How much it shakes with fright, 0 to 1. */
  tremble: number
}

export interface Feel {
  /** How fast it is moving, and the fastest it can, units a second. */
  speed: number
  top: number
  /** The wind at the height of a kin (`KIN_Z`), m/s. */
  wind: number
  /** How much warmer than the air the ground under it is, K. */
  groundK: number
  lying: boolean
  /** Rain, mm an hour, and whether something keeps it off. */
  rain: number
  covered: boolean
}

/** How high above the ground a kin feels the wind, metres. */
export const KIN_Z = 0.3
/** Seconds to feel a change of the wind, and to get used to it. */
export const FELT_TAU = 0.5
export const USUAL_TAU = 20
/**
 * A gust is felt from this speed on, once it is this many times the usual. In the median hour (5 m/s at the height of
 * a head) a kin feels 2.8 m/s: an ordinary swing of the wind does not count and a gust front does.
 */
export const GUST_FROM = 3.2
export const GUST_OVER = 1.5
/** An hour this windy in the open is one long gust, m/s. */
export const GALE = 8

const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0)

export function freshBody(wind = 0): Body {
  return { felt: safe(wind), usual: safe(wind), breath: 1, warm: 0, wet: 0, tremble: 0 }
}

/** One step of the body. Breath, warmth and wet fur rest at their resting values until something moves them. */
export function stepBody(b: Body, f: Feel, h: number): void {
  if (!(h > 0)) return
  const wind = safe(f.wind)
  b.felt = relax(b.felt, wind, FELT_TAU, h)
  b.usual = relax(b.usual, wind, USUAL_TAU, h)
}

/** Whether the wind the body feels is a gust. `open` is the wind of the hour in the open, m/s. */
export function gusty(b: Body, open: number): boolean {
  return b.felt >= GUST_FROM && (b.felt >= GUST_OVER * b.usual || open >= GALE)
}

/** How a kin holds itself, as its picture is drawn: how tall, how far it leans (about its feet), a shift, and lying. */
export interface Pose {
  sy: number
  rot: number
  dx: number
  lie: boolean
}
export const UPRIGHT: Pose = Object.freeze({ sy: 1, rot: 0, dx: 0, lie: false })

/** Braced against a gust: low, and leaning into the wind. `wx` is the wind across the screen, m/s, of a speed `w`. */
export function braced(wx: number, w: number): Pose {
  return { sy: 0.94, rot: w > 0 ? -0.1 * clamp(wx / w, -1, 1) : 0, dx: 0, lie: false }
}

/** One pose on its way to another, so that nothing a kin does begins or ends with a jump. */
export function easePose(p: Pose, to: Pose, h: number, tau = 0.09): Pose {
  return {
    sy: relax(p.sy, to.sy, tau, h),
    rot: relax(p.rot, to.rot, tau, h),
    dx: relax(p.dx, to.dx, tau, h),
    lie: to.lie,
  }
}

/** So near upright that it may as well be drawn so. */
export const isUpright = (p: Pose): boolean =>
  !p.lie && Math.abs(p.sy - 1) < 0.012 && Math.abs(p.rot) < 0.012 && Math.abs(p.dx) < 0.5
