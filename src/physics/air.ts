/**
 * The air field: what the wind does at one spot and one height.
 *
 * The mean wind and its gusts come from `windAt` in `src/play/wind.ts`. This module multiplies and adds to it:
 *
 *   wind(x, y, z) = windAt * frontGain(x, y, t) * profile(z) * shelter(x, y) + sum of breath jets
 *
 * Sources:
 * - Height profile: the logarithmic wind law of the neutral surface layer (Stull 1988, "An Introduction to
 *   Boundary Layer Meteorology", ch. 9). Stated choice: the almanac's wind is the wind at a child's head
 *   height (2 m), not at the standard 10 m mast.
 * - Shelter: the wake of a porous windbreak (Heisler and DeWalle 1988). The distances are not verified.
 * - Breath jet: a round turbulent jet (Rajaratnam 1976; Pope 2000, centreline constant about 6).
 *
 * Everything here is a pure function of its inputs. Speeds are in metres a second. Positions are in map units.
 */
import { BAND_PACE, downwind, DRIFT, windAt, type Breeze } from '../play/wind'
import { clamp, type Vec } from './num'
import { BODY, MAP } from './units'

// ---------------------------------------------------------------------------------------------------------
// Height profile
// ---------------------------------------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------------------------------------
// Shelter
// ---------------------------------------------------------------------------------------------------------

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

export interface ShelterIndex {
  near(x: number, y: number): readonly Shelter[]
}

const NONE: readonly Shelter[] = Object.freeze([])
/** Cell coordinates are shifted by this much so that one number can name a cell. */
const CELL_SHIFT = 1 << 20
const cellKey = (ix: number, iy: number): number => (ix + CELL_SHIFT) * (CELL_SHIFT * 2) + (iy + CELL_SHIFT)

/** Spatial hash; `near` returns the obstacles whose wake could reach the point for any wind direction. */
export function shelterIndex(list: readonly Shelter[], cell = 96): ShelterIndex {
  const size = cell > 0 ? cell : 96
  const cells = new Map<number, Shelter[]>()
  for (const s of list) {
    const L = wakeLength(s)
    if (!(L > 0)) continue
    // The farthest corner of the wake from the obstacle's centre.
    const reach = Math.hypot(L, Math.max(0, s.r) + WAKE_WIDEN * L)
    // A broken obstacle (a place or size that is not a number) shelters nothing, and must not hang the loop.
    if (!Number.isFinite(reach) || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue
    const x0 = Math.floor((s.x - reach) / size),
      x1 = Math.floor((s.x + reach) / size),
      y0 = Math.floor((s.y - reach) / size),
      y1 = Math.floor((s.y + reach) / size)
    for (let ix = x0; ix <= x1; ix++)
      for (let iy = y0; iy <= y1; iy++) {
        const k = cellKey(ix, iy)
        const got = cells.get(k)
        if (got) got.push(s)
        else cells.set(k, [s])
      }
  }
  return {
    near: (x, y) => cells.get(cellKey(Math.floor(x / size), Math.floor(y / size))) ?? NONE,
  }
}

// ---------------------------------------------------------------------------------------------------------
// Gust fronts
// ---------------------------------------------------------------------------------------------------------

/** A patch of faster air. It starts at (x, y) at time `born` and travels downwind for `life` seconds. */
export interface Front {
  x: number
  y: number
  /** Radius in map units. Usually 70. */
  r: number
  /** Extra wind at the centre, as a share of the mean. Usually 0.8. */
  gain: number
  born: number
  /** Seconds. Usually 9. */
  life: number
}

/** The most fronts a caller should keep alive at once. */
export const FRONT_MAX = 3
/** A front travels at this share of the drift speed, the same as the gust bands in `gustAt`. */
export const FRONT_PACE = BAND_PACE
const FRONT_IN = 0.3
const FRONT_OUT = 0.6

/** Where the middle of a front is at time t. */
export function frontAt(f: Front, breeze: Breeze, t: number): Vec {
  const d = downwind(breeze.windFrom),
    gone = breeze.windSpeed * DRIFT * FRONT_PACE * (t - f.born)
  return { x: f.x + d.x * gone, y: f.y + d.y * gone }
}

/** What the wind is multiplied by at (x, y) at time t: 1 with no front near, more inside one. */
export function frontGain(fronts: readonly Front[], breeze: Breeze, x: number, y: number, t: number): number {
  let sum = 0
  if (fronts.length === 0) return 1
  const d = downwind(breeze.windFrom),
    pace = breeze.windSpeed * DRIFT * FRONT_PACE
  for (const f of fronts) {
    const age = t - f.born
    if (!(age >= 0 && age <= f.life) || !(f.r > 0)) continue
    const cx = f.x + d.x * pace * age,
      cy = f.y + d.y * pace * age,
      q2 = ((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (f.r * f.r)
    if (q2 >= 1) continue
    const fade = clamp(Math.min(age / FRONT_IN, (f.life - age) / FRONT_OUT), 0, 1)
    sum += f.gain * (1 - q2) * (1 - q2) * fade
  }
  return 1 + sum
}

// ---------------------------------------------------------------------------------------------------------
// Breath jet
// ---------------------------------------------------------------------------------------------------------

/** One breath. `dir` is a unit vector, `u0` the speed at the lips in m/s. */
export interface Jet {
  x: number
  y: number
  dir: Vec
  u0: number
  born: number
  life: number
}

/** Width of pursed lips, metres. */
export const JET_D0 = 0.016
/** Centreline decay constant of a round jet. */
export const JET_K = 6
/** Half width of the jet for each metre along it. */
export const JET_SPREAD = 0.1
/** The most jets a caller should keep alive at once. */
export const JET_MAX = 4

/** Jet velocity in m/s at a map point. Distances are converted at BODY scale. */
export function jetAt(j: Jet, x: number, y: number, t: number): Vec {
  const age = t - j.born
  if (!(age >= 0 && age <= j.life)) return { x: 0, y: 0 }
  const dx = (x - j.x) / BODY,
    dy = (y - j.y) / BODY,
    s = dx * j.dir.x + dy * j.dir.y
  if (!(s >= 0)) return { x: 0, y: 0 }
  const q = Math.abs(-dx * j.dir.y + dy * j.dir.x)
  // The jet is never narrower than the lips it left, so the core at the mouth has a real width.
  const half = Math.max(JET_SPREAD * s, JET_D0 / 2),
    core = JET_K * JET_D0,
    u = j.u0 * (s > core ? core / s : 1) * Math.exp(-((q / half) * (q / half)))
  return { x: j.dir.x * u, y: j.dir.y * u }
}

// ---------------------------------------------------------------------------------------------------------
// The whole field
// ---------------------------------------------------------------------------------------------------------

export interface AirInputs {
  breeze: Breeze
  /** Seconds on the physics clock. */
  t: number
  shelters?: ShelterIndex
  fronts?: readonly Front[]
  jets?: readonly Jet[]
}

/**
 * The air's velocity in m/s at map point (x, y), `z` metres above the ground. Breath jets are added on top
 * and are not weakened by height or shelter. Shelter wakes lie along the mean wind direction.
 */
export function airAt(a: AirInputs, x: number, y: number, z: number): Vec {
  const w = windAt(a.breeze, x, y, a.t)
  let k = profile(z)
  if (a.fronts && a.fronts.length > 0) k *= frontGain(a.fronts, a.breeze, x, y, a.t)
  if (a.shelters) {
    const near = a.shelters.near(x, y)
    if (near.length > 0) {
      const down = downwind(a.breeze.windFrom)
      let least = 1
      for (const s of near) {
        const f = shelterFactor(x, y, down, s)
        if (f < least) least = f
      }
      k *= least
    }
  }
  let vx = w.x * k,
    vy = w.y * k
  if (a.jets)
    for (const j of a.jets) {
      const v = jetAt(j, x, y, a.t)
      vx += v.x
      vy += v.y
    }
  return { x: vx, y: vy }
}
