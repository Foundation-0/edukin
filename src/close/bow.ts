// Where a rainbow stands. It is no thing at a place: it is a ring round the point straight opposite the Sun, seen from
// one's own eye, and it shows only where there are drops in that direction. Numbers only: nothing is drawn here.
//
// Directions are [east, up, south], as unit vectors. On the valley's map `x` is east and `y` is south, so what lies at
// (x, y) and `h` high is [x, h, y].
export type Vec3 = readonly [number, number, number]

const RAD = Math.PI / 180
/** How far the middle of the bow is from the point opposite the Sun, in degrees. Red is at 42, violet at 40. */
export const BOW = 41.2

/** The direction to something in the sky, from the almanac's height and azimuth (degrees, clockwise from north). */
export function towards(b: { elevation: number; azimuth: number }): Vec3 {
  const e = b.elevation * RAD,
    a = b.azimuth * RAD
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
}

/**
 * How many degrees a direction is from the point straight opposite the Sun, which is where one's own shadow points.
 * In a shower, with drops on every side, the bow stands wherever this is `BOW`.
 */
export const fromShadow = (toward: Vec3, sun: Vec3): number =>
  Math.acos(Math.max(-1, Math.min(1, -(toward[0] * sun[0] + toward[1] * sun[1] + toward[2] * sun[2])))) / RAD

/** A cloud of fine drops hanging in the air. */
export interface Drops {
  x: number
  y: number
  z: number
  r: number
  /** Seconds until it is gone. */
  life: number
}
export interface Bow {
  /** 0 to 1. */
  strength: number
  /** The direction to the drops that show it, and the cosine of how wide they look. */
  toward: Vec3
  cos: number
}

/**
 * The bow that hangs in a cloud of drops, seen from `eye`: the cloud whose direction lies on the ring. `sunShow` is how
 * strongly the Sun's disc shows, 0 behind cloud. Without the Sun there is none.
 */
export function bowOf(mists: readonly Drops[], eye: Vec3, sun: Vec3, sunShow: number): Bow {
  let best: Bow = { strength: 0, toward: [0, 0, 1], cos: 1 }
  if (sun[1] <= 0.02 || sunShow <= 0) return best
  for (const m of mists) {
    const dx = m.x - eye[0],
      dy = m.y - eye[1],
      dz = m.z - eye[2],
      d = Math.hypot(dx, dy, dz)
    if (d < 1) continue
    const toward: Vec3 = [dx / d, dy / d, dz / d],
      wide = Math.atan(m.r / d) / RAD,
      miss = Math.abs(fromShadow(toward, sun) - BOW) - wide
    if (miss > 2) continue
    const strength = sunShow * Math.min(1, m.life / 2) * Math.min(1, 1 - miss / 2) * Math.min(1, 260 / d)
    if (strength > best.strength) best = { strength, toward, cos: Math.cos(Math.atan(m.r / d) + 0.05) }
  }
  return best
}
