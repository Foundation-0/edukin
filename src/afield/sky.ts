// What the sky looks like at a moment, worked out from the almanac's own Sun, Moon and weather.
// Numbers only: the renderer turns them into a picture.
import type { Sky } from '../living/types'
import { LATITUDE } from '../living/types'
import { clamp, cross, normalize, smooth, type Vec3 } from './gl/math'

const RAD = Math.PI / 180
type Colour = [number, number, number]
const hex = (c: number): Colour => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
const blend = (a: Colour, b: Colour, t: number): Colour => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

/** The direction to something in the sky. Azimuth is degrees clockwise from north; x is east, z is south, y is up. */
export function towards(b: { elevation: number; azimuth: number }): Vec3 {
  const e = b.elevation * RAD,
    a = b.azimuth * RAD
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
}

export interface Heavens {
  sun: Vec3
  moon: Vec3
  /** The direction from the Moon to the Sun, in the frame the Moon's disc is drawn in: it sets the lit side. */
  moonLit: Vec3
  zenith: Colour
  horizon: Colour
  /** The colour of sunlight now, and how strongly the Sun's disc shows (0 under cloud or below the horizon). */
  sunTint: Colour
  sunShow: number
  /** What everything on the ground is multiplied by. */
  light: Colour
  /** 0 by day, 1 in full night: the stars. */
  night: number
  cover: number
  /** How quickly the distance fades into the horizon's colour (per unit). */
  haze: number
  /** How far the stars have wheeled round the pole, in radians, and the pole's own direction. */
  wheel: number
  pole: Vec3
}

const DAY = hex(0x3f8fe0),
  DAY_LOW = hex(0xc4e6fb),
  DUSK = hex(0x4a4f96),
  DUSK_LOW = hex(0xffac70),
  NIGHT = hex(0x0a0f2c),
  NIGHT_LOW = hex(0x1c2b4d),
  GREY = hex(0x8f9aa6),
  GREY_LOW = hex(0xb8c0c6)

/** The direction of the point the stars turn about: due north, as high as the valley's latitude. */
export const POLE = towards({ elevation: LATITUDE, azimuth: 0 })

export function heavens(sky: Sky): Heavens {
  const e = sky.sun.elevation,
    // 0 in the dark, 1 once the Sun is well up; and how much of the hour is twilight.
    day = smooth((e + 4) / 16),
    glow = smooth((e + 10) / 8) * (1 - smooth((e - 4) / 14)),
    night = 1 - smooth((e + 12) / 10),
    w = sky.weather,
    dull = smooth((w.cover - 0.55) / 0.4) * (w.rain > 0 ? 1 : 0.85)
  let zenith = blend(blend(NIGHT, DAY, day), DUSK, glow * 0.7),
    horizon = blend(blend(NIGHT_LOW, DAY_LOW, day), DUSK_LOW, glow)
  const dim = 1 - night * 0.7
  zenith = blend(zenith, [GREY[0] * dim, GREY[1] * dim, GREY[2] * dim], dull)
  horizon = blend(horizon, [GREY_LOW[0] * dim, GREY_LOW[1] * dim, GREY_LOW[2] * dim], dull)
  // Low sunlight has come the long way through the air and lost its blue.
  const warm = 1 - smooth((e - 2) / 22),
    sunTint: Colour = [1, 1 - 0.32 * warm, 1 - 0.62 * warm],
    // The almanac's own brightness (0.18 at darkest to 1), tinted: warm at the ends of the day, blue at night.
    // Nights are kept light enough to walk by.
    k = 0.22 + 0.78 * sky.light,
    light = blend(
      blend([k * 0.62, k * 0.78, k * 1.5], [k, k, k], smooth((e + 6) / 10)),
      [k * 1.06, k * 0.9, k * 0.78],
      glow * 0.6 * (1 - dull),
    )
  const sun = towards(sky.sun),
    moon = towards(sky.moon),
    // The lit side of the Moon faces the Sun. The side is taken from where the Sun really is; how much is lit
    // from the almanac's phase (0 new, 0.5 full).
    aside = normalize(cross(cross(moon, sun), moon)),
    phi = sky.moon.phase * Math.PI * 2,
    s = Math.abs(Math.sin(phi)),
    c = Math.cos(phi)
  return {
    sun,
    moon,
    moonLit: [aside[0] * s + moon[0] * c, aside[1] * s + moon[1] * c, aside[2] * s + moon[2] * c],
    zenith,
    horizon,
    sunTint,
    sunShow: clamp(1 - dull * 1.2) * smooth((e + 1.5) / 3),
    light,
    night,
    cover: w.cover,
    haze: (w.fog ? 1 / 320 : 1 / 5200) * (1 + w.rain * 0.4 + dull * 0.6),
    // The stars turn once in a sidereal day: a whole turn every 23 h 56 min.
    wheel: ((sky.t / (23 * 60 + 56)) % 1) * Math.PI * 2,
    pole: POLE,
  }
}
