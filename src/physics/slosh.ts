/**
 * Water in a tank that is carried about.
 *
 * At rest its surface is flat and level, however the tank leans. When the tank speeds up, the water is left behind and
 * piles up at the back, at the slope a / g. When it stops, the water runs on, up the front, and swings to and fro in
 * its first standing wave, slower and slower:
 *
 *   w^2 = g k tanh(k h),   k = pi / L
 *
 * (Lamb, "Hydrodynamics", 1932, art. 227 to 257; the tank forcing after Ibrahim, "Liquid Sloshing Dynamics", 2005).
 * L is how wide the water is along that way and h how deep. So a long low tank swings slowly and a small deep one
 * fast. Only the first wave is followed. In free fall nothing pulls the surface level: it goes on as it was going, and
 * on landing the extra weight swings it quicker.
 *
 * Slopes are rise over run, against the true level, not against the tank. Metres and seconds.
 */
import { springStep, type Spring } from './num'
import { G } from './units'

export interface Slosh {
  /** The slope of the surface east (x) and south (y), and how fast each changes. */
  x: Spring
  y: Spring
  /** How hard the water has just hit the steepest it can stand, 0 to 1, for a drop or two. It fades by itself. */
  splash: number
}

export interface Tank {
  /** How wide the water surface is along x and along y, metres. */
  wx: number
  wy: number
  /** How deep it is, metres. */
  deep: number
  /** Damping ratio. 0.07 swings about five times before it looks still. Weed or a fish in it: more. */
  zeta?: number
  /** The steepest the surface gets, rise over run. Past it the water breaks and loses its speed. */
  steep?: number
}

export const newSlosh = (): Slosh => ({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, splash: 0 })

/** k tanh(k h) for the first wave: times g it is the square of the swing's speed. */
const stiff = (wide: number, deep: number): number => {
  const k = Math.PI / Math.max(1e-3, wide)
  return k * Math.tanh(k * Math.max(1e-3, deep))
}
/** Swings of the first wave, a second. */
export const sloshHz = (wide: number, deep: number, g = G): number => Math.sqrt(g * stiff(wide, deep)) / (2 * Math.PI)

function axis(s: Spring, wide: number, t: Tank, a: number, g: number, h: number): number {
  const c = stiff(wide, t.deep),
    w0 = Math.sqrt(c * G),
    zeta = t.zeta ?? 0.07,
    steep = t.steep ?? 0.8
  if (g > 0.02 * G) {
    const w = Math.sqrt(c * g)
    // The drag is the water's own and does not grow with its weight.
    springStep(s, -a / g, w, (zeta * w0) / w, h)
  } else {
    // Falling freely: no level to go back to.
    const keep = Math.exp(-2 * zeta * w0 * h)
    s.v = s.v * keep - c * a * h
    s.x += s.v * h
  }
  if (Math.abs(s.x) <= steep) return 0
  const hit = Math.min(1, Math.abs(s.v) / (w0 * steep))
  s.x = Math.sign(s.x) * steep
  if (s.v * s.x > 0) s.v *= -0.2
  return hit
}

/**
 * One step. (ax, ay) is how the tank speeds up along the ground, m/s^2, and `az` upward: 0 standing or in steady
 * walking, -9.81 in the air, and large for the moment of a landing.
 */
export function sloshStep(s: Slosh, t: Tank, ax: number, ay: number, az: number, h: number): void {
  const g = Math.min(6 * G, Math.max(0, G + az)),
    hit = Math.max(axis(s.x, t.wx, t, ax, g, h), axis(s.y, t.wy, t, ay, g, h))
  s.splash = Math.max(hit, s.splash * Math.exp(-h / 0.12))
}

/** How far the surface stands above its mean at (x, y) metres from the middle of the tank. */
export const surfaceAt = (s: Slosh, x: number, y = 0): number => s.x.x * x + s.y.x * y

/**
 * Energy of the swing along one way, J for each kg/m^3 and metre of breadth, in still conditions. For the checks: with
 * no drag it does not change.
 */
export const sloshEnergy = (s: Spring, wide: number, deep: number, g = G): number =>
  (wide ** 3 / 24) * (g * s.x ** 2 + s.v ** 2 / stiff(wide, deep))
