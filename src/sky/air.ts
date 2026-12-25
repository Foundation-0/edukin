// The air the airship flies through. Everything here is plain arithmetic on positions so that it can be
// tested without a canvas. The flight draws what these functions describe, nothing more.
export type Point = { x: number; y: number }
const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(x, h))
const smooth = (x: number) => {
  const u = clamp(x, 0, 1)
  return u * u * (3 - 2 * u)
}

/** Where each island floats, in flight units (10 units are one metre). Windmill Reach, Bellwater, Lantern Peak, Stormcrown. */
export const spots: Point[] = [
  { x: -157, y: -75 },
  { x: -119, y: 94 },
  { x: 152, y: 90 },
  { x: 127, y: -81 },
]
export const ceiling = -230
export const floor = 230

/**
 * Wind speed grows with height above the ground, because the ground drags on the air close to it. The
 * flight has no ground, so the low edge of the sky plays the part of the surface and the top is the fastest.
 * At the middle height the factor is 1, so the number on the wind gauge stays the island-level wind.
 */
export function heightFactor(y: number) {
  return 0.7 + 0.6 * clamp((floor - y) / (floor - ceiling), 0, 1)
}
export const windAt = (base: number, y: number) => base * heightFactor(y)
/** The upper band, where the faster streaks and the log entry belong. */
export const inUpperBand = (y: number) => y < -120

// ---- Thermals -------------------------------------------------------------------------------------------
// Sunlit rock warms the air above it. Warm air is lighter, so it rises as a column. Water warms slowly, so
// Bellwater makes none. Stormcrown makes one only once its storm has lifted and the sun reaches it.
export interface Thermal {
  island: number
  x: number
  base: number
  top: number
  radius: number
}
export function thermals(restored: boolean): Thermal[] {
  const out: Thermal[] = []
  for (const i of [0, 2, 3]) {
    if (i === 3 && !restored) continue
    const { x, y } = spots[i]
    out.push({ island: i, x: x + (i === 2 ? -34 : 36), base: y - 46, top: Math.max(y - 200, ceiling + 10), radius: 42 })
  }
  return out
}
/** Warm columns lean downwind: the wind carries the rising air sideways as it climbs. */
export function thermalCentre(t: Thermal, y: number, wind: number) {
  const height = clamp(t.base - y, 0, t.base - t.top)
  return t.x + Math.sign(wind) * Math.min(Math.abs(wind), 8) * height * 0.04
}
/** Climb rate in m/s at a point. Strongest in the middle of the column, nothing outside it. */
export function thermalLift(t: Thermal, x: number, y: number, wind: number) {
  if (y > t.base || y < t.top) return 0
  const along = (t.base - y) / (t.base - t.top)
  const r = t.radius * (0.75 + 0.5 * along)
  const d = Math.abs(x - thermalCentre(t, y, wind)) / r
  if (d >= 1) return 0
  return 5 * (1 - d * d) * (1 - 0.35 * along)
}

// ---- Ridge lift ------------------------------------------------------------------------------------------
// Wind that meets a cliff cannot go through it, so it goes up and over. The lift is on the windward face,
// the side the wind hits. No wind, no ridge lift.
export interface Ridge {
  island: number
  face: number
  side: -1 | 1
  top: number
  bottom: number
  reach: number
}
export function ridges(wind: number): Ridge[] {
  if (Math.abs(wind) < 1) return []
  const side = wind > 0 ? -1 : 1
  return spots.map(({ x, y }, island) => ({
    island,
    side,
    face: x + side * 80,
    top: y - 100,
    bottom: y + 22,
    reach: 40,
  }))
}
export function ridgeLift(r: Ridge, x: number, y: number, wind: number) {
  if (y > r.bottom || y < r.top) return 0
  const out = (x - r.face) * r.side
  if (out < -6 || out > r.reach) return 0
  return Math.min(Math.abs(wind), 10) * 0.5 * (1 - Math.max(out, 0) / r.reach)
}

// ---- Geese -----------------------------------------------------------------------------------------------
// A V of geese. Each bird flies in the lifting air swirling off the wingtip of the bird ahead, which saves
// it effort. The pocket behind the V gives a ship a gentle draft.
export const gooseSpeed = 12 // m/s, heading east
export const gooseSpan = 840
export function flock(t: number, offset = 0) {
  const x = -420 + ((((t * gooseSpeed * 10 + offset) % gooseSpan) + gooseSpan) % gooseSpan)
  const y = -30 + 40 * Math.sin(x * 0.012)
  const birds: Point[] = [{ x, y }]
  for (let k = 1; k <= 3; k++) {
    birds.push({ x: x - k * 14, y: y - k * 8 }, { x: x - k * 14, y: y + k * 8 })
  }
  return { x, y, birds }
}
/** The pocket behind and between the arms of the V. */
export function draftPocket(f: { x: number; y: number }, x: number, y: number) {
  const behind = f.x - x
  return behind > 10 && behind < 90 && Math.abs(y - f.y) <= behind * 0.65
}
export const draftBoost = 4 // m/s along the flock's heading

// ---- Clouds ----------------------------------------------------------------------------------------------
export interface Puff {
  x: number
  y: number
  rx: number
  ry: number
}
// The first one lies below the gap between the lower docks, not in it: the way from Bellwater to Lantern Peak stays
// clear, and a child who wants to know what a cloud is like inside can dive into it.
export const puffs: Puff[] = [
  { x: 16, y: 158, rx: 52, ry: 20 },
  { x: 28, y: -168, rx: 58, ry: 22 },
  { x: -262, y: 6, rx: 50, ry: 20 },
  { x: 268, y: 168, rx: 52, ry: 20 },
]
/** 0 outside, up to 1 in the middle of a cloud. */
export function cloudDepth(x: number, y: number) {
  let best = 0
  for (const p of puffs) best = Math.max(best, 1 - Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry))
  return clamp(best * 1.6, 0, 1)
}

/**
 * How misty the view gets after `seconds` inside a cloud. It is thickest on the way in and then thins, so a ship that
 * stays there can still be seen and steered.
 */
export const cloudMist = (depth: number, seconds: number) => depth * 0.8 * (0.45 + 0.55 * Math.exp(-seconds / 1.5))

// ---- Rainbow ---------------------------------------------------------------------------------------------
// The primary bow is a circle of angular radius 42 degrees about the antisolar point, the spot exactly
// opposite the Sun. Drops only send colour back to you from inside that circle's edge, so you need the Sun
// behind you and rain in front of you. The backdrop draws the Sun on the left, about 28 degrees up.
export const SUN_SIDE = -1
export const SUN_ELEVATION = 28
export const BOW_RADIUS = 42
/** How high the top of the bow stands above the horizon. Zero or less means it is hidden below it. */
export const bowTop = (sunElevation = SUN_ELEVATION) => BOW_RADIUS - sunElevation
export interface Shower {
  x: number
  y: number
}
export const showers: Shower[] = [
  { x: 262, y: -8 },
  { x: -268, y: 22 },
]
/** 0 to 1: how strongly a bow shows for a ship at `x`, `y` heading `facing` (1 east, -1 west). */
export function rainbow(x: number, y: number, facing: number, sunElevation = SUN_ELEVATION) {
  if (bowTop(sunElevation) <= 0) return 0
  // The Sun must be behind the ship: the ship faces away from the side the Sun is on.
  if (facing * SUN_SIDE >= 0) return 0
  let best = 0
  for (const s of showers) {
    const ahead = (s.x - x) * facing
    if (ahead < 30 || ahead > 330) continue
    if (Math.abs(s.y - y) > 140) continue
    best = Math.max(best, smooth(1 - Math.abs(ahead - 150) / 190))
  }
  return best
}

// ---- Landing ---------------------------------------------------------------------------------------------
// A moving air mass carries the ship with it. Flying into the wind, the ground slides past more slowly than
// the air does, so there is less speed to lose at touchdown. This is why planes and ships land into the wind.
export const LANDING_LIMIT = 12 // m/s over the ground
export const RING_RADIUS = 22
export const APPROACH_RANGE = 70
export const APPROACH_AIRSPEED = 10
/** Airspeed the pilot may use: the full speed far out, an approach speed once near the mooring ring. */
export const approachAirspeed = (cruise: number, distance: number) =>
  distance < APPROACH_RANGE ? Math.min(cruise, APPROACH_AIRSPEED) : cruise
export const facingWind = (headingX: number, wind: number) => headingX * wind < 0
export function touchdown(ground: number, headingX: number, wind: number) {
  return {
    soft: ground <= LANDING_LIMIT,
    into: facingWind(headingX, wind),
    margin: clamp(1 - ground / LANDING_LIMIT, 0, 1),
  }
}

// ---- The sky log -----------------------------------------------------------------------------------------
export const logEntries = {
  thermal: ['Thermal', 'Warm air rises over sunny rock. Birds circle in it to climb without flapping.'],
  ridge: ['Ridge lift', 'Wind that hits a cliff has to go up and over, so the air climbs on the side the wind hits.'],
  upper: ['Wind aloft', 'Wind blows faster higher up, because the ground drags on the air near it.'],
  geese: ['Geese in a V', 'Each goose rides the lifting air from the wingtip ahead, so the flock saves energy.'],
  cloud: ['Cloud', 'A cloud is billions of tiny water drops. Fly through one and the drops stick to you.'],
  rainbow: ['Rainbow', 'You see a rainbow with the Sun behind you and rain ahead. Sunlight bends and bounces inside the drops.'],
  headwind: ['Into the wind', 'Facing the wind, the ground slides by slower. That is why planes and ships land into the wind.'],
} as const
export type LogId = keyof typeof logEntries
export const logIds = Object.keys(logEntries) as LogId[]
