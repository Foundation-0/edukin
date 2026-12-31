/** The air of the game itself: how fast it goes at a height, how slow it is behind a stone, and how a seed falls in it.
 * profile, meanProfile, shelterFactor and stepLight are taken word for word from the game (src/physics/air.ts and bodies.ts).
 * One unit there is two px here: all of this is reckoned in units. */
export interface Vec { x: number; y: number }
export const PXU = 2, AIR = 7, MAP = 2, G = 9.81, SEED_FALL = 3.4 / AIR, H60 = 1 / 60
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const relax = (v: number, target: number, tau: number, h: number) => (!(tau > 0) ? target : target + (v - target) * Math.exp(-h / tau))
interface Fields { wind(x: number, y: number, z: number): Vec; rise(x: number, y: number, z: number): number }
export interface Light { x: number; y: number; h: number; vx: number; vy: number; vh: number; age: number; lo: number; up: number; windSum: number }
export type LightEnd = 'air' | 'down' | 'away'
const AWAY_H = 84, AWAY_AGE = 120
function windAt(f: Fields, x: number, y: number, z: number): Vec { const w = f.wind(x, y, z); return Number.isFinite(w.x) && Number.isFinite(w.y) ? w : { x: 0, y: 0 } }
/** Roughness length of short grass, metres. */
export const Z0 = 0.03,
  /** Below this height the profile stays flat, metres. */
  Z_MIN = 0.1,
  /** The height the almanac's wind is given at, metres. */
  Z_REF = 2

/** The most the profile may reach, however high. */
const PROFILE_MAX = 1.25
const LOG_REF = Math.log(Z_REF / Z0)
/** The profile at and below `Z_MIN`. */
const PROFILE_FLOOR = Math.log(Z_MIN / Z0) / LOG_REF
/** The height where the profile reaches `PROFILE_MAX`, metres. */
const Z_CAP = Z0 * Math.exp(PROFILE_MAX * LOG_REF)

/** The share of the head-height wind that blows at `z` metres above the ground. It is 1 at `Z_REF`. */
export function profile(z: number): number {
  // A height that is not a number counts as the ground, so one bad reading cannot spoil the wind.
  if (!(z > Z_MIN)) return PROFILE_FLOOR
  return clamp(Math.log(z / Z0) / LOG_REF, 0, PROFILE_MAX)
}

/** Integral of ln(u / Z0) du from Z_MIN to z. */
const logArea = (z: number): number => z * (Math.log(z / Z0) - 1) - Z_MIN * (Math.log(Z_MIN / Z0) - 1)

/** Mean of profile over a fall from z metres to the ground (for the kin's landing guess). */
export function meanProfile(z: number): number {
  if (!(z > Z_MIN)) return PROFILE_FLOOR
  if (z === Infinity) return PROFILE_MAX
  const top = Math.min(z, Z_CAP)
  let area = Z_MIN * PROFILE_FLOOR + logArea(top) / LOG_REF
  if (z > Z_CAP) area += PROFILE_MAX * (z - Z_CAP)
  return area / z
}

/** A thing that breaks the wind. `r` is its radius in map units, `h` its height in metres. */
export interface Shelter {
  x: number
  y: number
  r: number
  h: number
  /** 0 for solid rock, 0.35 for a tree in leaf, 0.7 for a bare tree. */
  porosity: number
}

/** Wake length in obstacle heights. */
const WAKE_HEIGHTS = 8
/** How much the wake's half width grows for each unit downwind. */
const WAKE_WIDEN = 0.15

/** How far downwind the wake of `s` reaches, in map units. */
const wakeLength = (s: Shelter): number => WAKE_HEIGHTS * s.h * MAP

/**
 * The share of the wind left at (px, py) by one obstacle. `down` is the unit vector the wind blows toward.
 * It is exactly 1 upwind of the obstacle, past the end of its wake, and to the side of the wake.
 */
export function shelterFactor(px: number, py: number, down: Vec, s: Shelter): number {
  const dx = px - s.x,
    dy = py - s.y,
    along = dx * down.x + dy * down.y
  if (!(along >= 0)) return 1
  const L = wakeLength(s)
  if (!(along < L)) return 1
  const half = s.r + WAKE_WIDEN * along
  if (!(half > 0)) return 1
  const q = Math.abs(-dx * down.y + dy * down.x) / half
  if (q >= 1) return 1
  const edge = 1 - q * q,
    across = edge * edge,
    floor = clamp(0.3 + 0.5 * s.porosity, 0, 1)
  return 1 - (1 - floor) * (1 - along / L) * across
}

export function stepLight(b: Light, h: number, f: Fields, fall: number): LightEnd {
  const x0 = b.x
  const y0 = b.y
  const h0 = b.h
  if (h > 0) {
    const tau = fall > 0 ? fall / G : 0
    const z = b.h / AIR
    const w = windAt(f, b.x, b.y, z)
    const up = f.rise(b.x, b.y, z)
    const lift = Number.isFinite(up) ? up : 0
    const tx = w.x * AIR
    const ty = w.y * AIR
    const th = (lift - fall) * AIR
    const vx = relax(b.vx, tx, tau, h)
    const vy = relax(b.vy, ty, tau, h)
    const vh = relax(b.vh, th, tau, h)
    // The place moves by the exact integral of that velocity over the step: the target speed for the whole
    // step, plus tau times the speed it had still to make up. So in a steady wind a seed lands in the same
    // place whatever the size of the step.
    b.x += tx * h + (b.vx - vx) * tau
    b.y += ty * h + (b.vy - vy) * tau
    b.h += th * h + (b.vh - vh) * tau
    b.vx = vx
    b.vy = vy
    b.vh = vh
    b.age += h
    b.windSum += Math.hypot(w.x, w.y) * h
  }
  if (b.h <= 0) {
    if (h > 0 && h0 > 0) {
      // It went a little under the ground inside this step. Wind back along the step to the moment it
      // touched, so the landing place does not depend on where the step happened to fall.
      const over = b.h / (b.h - h0)
      b.x -= (b.x - x0) * over
      b.y -= (b.y - y0) * over
      b.age -= h * over
    }
    b.h = 0
    if (b.lo > 0) b.lo = 0
    return 'down'
  }
  if (b.h < b.lo) b.lo = b.h
  if (b.h - b.lo > b.up) b.up = b.h - b.lo
  if (b.h > AWAY_H || b.age > AWAY_AGE) return 'away'
  return 'air'
}
