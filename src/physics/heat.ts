/**
 * Rising air. Sunlit ground warms up, warm ground warms the air on it, and warm air rises.
 *
 * Surface heat budget (a linear slab; Oke 1987 for the form, the coefficients are unverified game values):
 *
 *   C d(theta)/dt = (1 - a) S - L0 - (hc / b + kg) theta,   QH = hc * theta
 *
 * theta is the surface temperature above the air (K), S the sunlight on flat ground (W/m^2), L0 the net
 * long-wave loss, hc the wind-driven exchange with the air, b the share of turbulent heat that warms the air
 * (the rest evaporates water) and kg the loss to the deep ground. The forcing is held constant over each
 * 10 minute interval, so each interval is solved exactly.
 *
 * The heat is never saved. It is replayed from the almanac over the last 240 game minutes, so loading a save
 * gives the same heat as playing through.
 *
 * Plume (free convection speed scale; Wyngaard, Cote and Izumi 1971 for the cube root form): air rises where
 * the ground gives more heat than the grass around it. Sinking air elsewhere is neglected.
 */
import { airTemperature, skyAt, soilMoisture } from '../living/almanac'
import type { Vec } from './num'
import { CP_AIR, G, RHO_AIR } from './units'

export type Surface = 'grass' | 'soil' | 'rock'

export interface SurfaceProps {
  /** Share of sunlight thrown back, 0..1. */
  albedo: number
  /** Slab heat capacity, J m^-2 K^-1. */
  capacity: number
  /** Share of turbulent heat that warms the air when the ground is dry, 0..1. */
  bDry: number
  /** The same share when the ground is soaked. */
  bWet: number
  /** Loss to the deep ground, W m^-2 K^-1. */
  deep: number
}

export const SURFACES: Record<Surface, SurfaceProps> = {
  grass: { albedo: 0.23, capacity: 2.0e4, bDry: 0.35, bWet: 0.25, deep: 4 },
  soil: { albedo: 0.3, capacity: 6.5e4, bDry: 0.5, bWet: 0.25, deep: 6 },
  rock: { albedo: 0.25, capacity: 2.0e5, bDry: 1.0, bWet: 0.4, deep: 12 },
}

/**
 * Named game choices. The law gives the shape (cube root of heat and of height, a finite top); the gain is set so
 * that a child who lets seeds go beside a sunny rock sees one of them climb about two times in three. At a gain
 * where a seed only just climbs, the wind carried it off the rock before the eye could catch it.
 *
 * Measured with the fixed test forcing (clear, dry, wind 3 m/s, air 20 C, held 600 minutes), PLUME_GAIN = 7:
 * - Sun at 60 degrees: rock QH 297 W/m^2, rock theta 17.4 K (299 and 17.5 once fully settled), rise at 1.3 m over
 *   rock 0.98 m/s, over a path 0.61 m/s, over grass 0. A seed falls at 0.49 m/s.
 * - Sun at 35 degrees: rise at 1.3 m over rock 0.83 m/s.
 * - Fully overcast, sun at 60 degrees: rise at 1.3 m over rock 0.61 m/s (daylight still warms dry rock a little).
 * - Night: 0.
 */
export const PLUME_GAIN = 7,
  Z_TOP = 8

/** Minutes per replay interval. */
const STEP_MIN = 10
/** How far back the replay starts, game minutes. */
const SPAN_MIN = 240
/** Plume edge fade length, map units. */
const EDGE = 10
const RAD = Math.PI / 180

export interface Forcing {
  /** Sunlight on flat ground, W/m^2. */
  sun: number
  /** Air temperature, C. */
  airC: number
  /** Wind speed, m/s. */
  wind: number
  /** Ground wetness, 0 dry .. 1 soaked. */
  wet: number
  /** Cloud cover, 0..1. */
  cover: number
}

const unit = (v: number): number => (v > 0 ? (v < 1 ? v : 1) : 0)
const finite = (v: number, or: number): number => (Number.isFinite(v) ? v : or)

/** What the almanac says drives the ground at this game minute. Kasten and Czeplak 1980 for the cloud term. */
export function forcingAt(minute: number, seed: number): Forcing {
  const t = Math.floor(finite(minute, 0))
  const sky = skyAt(t, seed)
  const cover = unit(finite(sky.weather.cover, 0))
  const clear = Math.max(0, 910 * Math.sin(finite(sky.sun.elevation, 0) * RAD) - 30)
  // Falling rain soaks the surface at once; otherwise the soil remembers the last days of rain.
  const wet = sky.weather.rain > 0 ? 1 : unit(finite(soilMoisture(t, seed), 0))
  return {
    sun: clear * (1 - 0.75 * Math.pow(cover, 3.4)),
    airC: finite(airTemperature(t, seed, { altitude: 0 }), 15),
    wind: Math.max(0, finite(sky.weather.windSpeed, 0)),
    wet,
    cover,
  }
}

const exchange = (wind: number): number => 5.7 + 3.8 * Math.max(0, wind)

/**
 * The budget of one kind of ground in one weather: how fast its excess over the air fades (W/m^2/K, `capacity` over this
 * is its time in seconds), and the excess it would end at (K). The one place where the law stands: the valley's rocks, a
 * rock that a kin leans on and the shell of the rock kin all go by it.
 */
export function slab(p: SurfaceProps, f: Omit<Forcing, 'airC'>): { loss: number; rest: number } {
  // A broken reading counts as none: no sun, still air, dry ground, clear sky. The heat stays a number.
  const cover = unit(finite(f.cover, 0))
  const b = p.bDry + (p.bWet - p.bDry) * unit(finite(f.wet, 0))
  const loss = exchange(finite(f.wind, 0)) / b + p.deep
  const l0 = 60 * (1 - cover) + 20 * cover
  return { loss, rest: ((1 - p.albedo) * Math.max(0, finite(f.sun, 0)) - l0) / loss }
}

/**
 * Pure replay: theta (K above the air) at `minute` after `span` minutes from theta = 0, in exact 10 minute
 * steps. The steps are aligned to multiples of 10, and each one uses the forcing at its start.
 */
export function replay(surface: Surface, forcing: (minute: number) => Forcing, minute: number, span = SPAN_MIN): number {
  const p = SURFACES[surface]
  const end = Math.floor(minute / STEP_MIN) * STEP_MIN
  const steps = Math.max(0, Math.round(finite(span, SPAN_MIN) / STEP_MIN))
  const dt = STEP_MIN * 60
  let theta = 0
  for (let k = steps; k > 0; k--) {
    const { loss, rest } = slab(p, forcing(end - k * STEP_MIN))
    theta = rest + (theta - rest) * Math.exp((-dt * loss) / p.capacity)
  }
  return theta
}

const MEMO_CAP = 64
const memo = new Map<string, number>()

/** How many replays are remembered right now. Never more than 64. For tests. */
export const excessMemoSize = (): number => memo.size

/** Surface temperature above the air, K. A pure function of (surface, floor(minute / 10), seed). */
export function excessAt(surface: Surface, minute: number, seed: number): number {
  const bucket = Math.floor(minute / STEP_MIN)
  const key = `${surface}|${bucket}|${seed}`
  let v = memo.get(key)
  if (v === undefined) {
    v = replay(surface, (m) => forcingAt(m, seed), bucket * STEP_MIN)
    if (memo.size >= MEMO_CAP) memo.clear()
    memo.set(key, v)
  }
  return v
}

/** QH, the heat the surface gives the air, W/m^2. Negative when the ground is colder than the air. */
export function heatFlux(surface: Surface, minute: number, seed: number): number {
  const at = Math.floor(minute / STEP_MIN) * STEP_MIN
  return exchange(forcingAt(at, seed).wind) * excessAt(surface, minute, seed)
}

/** Rising air speed, m/s, at z metres over ground that gives dQ W/m^2 more heat than grass. Never negative. */
export function plumeSpeed(dQ: number, z: number, airC: number): number {
  if (!(dQ > 0) || !(z > 0) || !(z < Z_TOP)) return 0
  const w = PLUME_GAIN * Math.cbrt((G / (airC + 273.15)) * (dQ / (RHO_AIR * CP_AIR)) * z) * Math.max(0, 1 - z / Z_TOP)
  return w > 0 && Number.isFinite(w) ? w : 0
}

export interface Patch {
  /** Centre, map units. */
  x: number
  y: number
  /** Radius, map units. */
  r: number
  surface: Surface
}

/**
 * Rising air, m/s, at map point (x, y) and z metres up. Each plume lives over its patch and fades outside the
 * edge. `lean` is how far the plume has drifted downwind at this height, in map units; the caller works it
 * out. `dQ` is each surface's heat over grass, so grass is 0 by definition.
 */
export function riseAt(
  patches: readonly Patch[],
  dQ: Record<Surface, number>,
  airC: number,
  x: number,
  y: number,
  z: number,
  lean: Vec,
): number {
  const px = x - lean.x
  const py = y - lean.y
  let best = 0
  if (patches.length === 0) return 0
  // The speed over the middle of a patch is the same for every patch of one surface, so it is worked out once.
  const top = { grass: -1, soil: -1, rock: -1 }
  for (const p of patches) {
    let w = top[p.surface]
    if (w < 0) w = top[p.surface] = plumeSpeed(dQ[p.surface], z, airC)
    if (w <= best) continue
    const d = Math.max(0, Math.hypot(px - p.x, py - p.y) - p.r) / EDGE
    const v = w * Math.exp(-d * d)
    if (v > best) best = v
  }
  return best
}

/** Cells of the patch grid, map units, and how far outside its edge a plume is still looked for. */
const PATCH_CELL = 96,
  PATCH_FAR = 4 * EDGE

const cellKey = (ix: number, iy: number) => (ix + 32768) * 65536 + iy + 32768

/** The patches whose plume, or whose ground, could reach a point. Asking is quick, however many patches there are. */
export function patchIndex(patches: readonly Patch[]): (x: number, y: number) => readonly Patch[] {
  const none: readonly Patch[] = []
  const cells = new Map<number, Patch[]>()
  for (const p of patches) {
    const far = Math.max(0, p.r) + PATCH_FAR
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(far)) continue
    for (let ix = Math.floor((p.x - far) / PATCH_CELL); ix <= Math.floor((p.x + far) / PATCH_CELL); ix++)
      for (let iy = Math.floor((p.y - far) / PATCH_CELL); iy <= Math.floor((p.y + far) / PATCH_CELL); iy++) {
        const k = cellKey(ix, iy),
          got = cells.get(k)
        if (got) got.push(p)
        else cells.set(k, [p])
      }
  }
  return (x, y) => cells.get(cellKey(Math.floor(x / PATCH_CELL), Math.floor(y / PATCH_CELL))) ?? none
}
