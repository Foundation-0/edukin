/**
 * The white on the ground: hoar frost on the grass, and lying snow or frozen rain on everything. The picture
 * and the grip of the ground both read this one answer, so ground that slips is always ground that looks white.
 *
 * Hoar frost. On a clear, calm night the grass gives its heat to the sky and ends up several degrees colder than
 * the air a person walks in (the reason a "ground frost" comes on nights when the air is a little warmer). When
 * the grass is colder than the dew point, water settles on it out of the air, and below freezing it settles as
 * ice. It builds over the night and goes after sunrise, or bit by bit as the air warms past freezing. A bare path keeps the day's warmth coming up from the
 * soil below, so the paths stay dark, and the frost lies on the grass beside them.
 * Source: Oke, "Boundary Layer Climates" (1987), ch. 2 and 4, for the cooling and for dew and frost. How many
 * degrees colder (`CHILL`) and how fast it builds are game values, not measured.
 *
 * Snow and frozen rain lie wherever they fell while the air is at or below freezing, for the three hours that
 * the rest of the game calls the ground wet. Falling snow counts too, whatever the air: the ground is whitening.
 *
 * Nothing is saved. It is worked out again from the almanac, so a loaded game finds the same frost.
 */
import { airTemperature, dewPoint, rainSince, skyAt, snowing } from '../living/almanac'
import { clamp } from './num'

export interface White {
  /** Hoar frost on grass, sand and rock, 0 none .. 1 thick. Never on a path. */
  hoar: number
  /** Lying snow or frozen rain, on every kind of ground, 0 none .. 1 thick. */
  snow: number
}

/** Ground with nothing white on it. */
export const BARE: White = Object.freeze({ hoar: 0, snow: 0 })

/** How much colder than the air grass gets under a clear sky with no wind, degrees C. */
const CHILL = 4.5
/** Minutes per look back, and how far back: long enough to reach the evening before from any morning. */
const SLOT = 30,
  SPAN = 16 * 60
/** Hours of frost weather that make a full white coat. */
const COAT_HOURS = 3
/** Hours after sunrise at which the frost starts to go, and by which it has gone. */
const GOES = 1,
  GONE = 2.5
/** Air this warm leaves no frost, degrees C. Between freezing and here it thins, so it melts and never just goes. */
const THAWED = 1.5
/** Lying snow or ice is never so thin that it can be felt and not seen. */
const LEAST = 0.4

/** How cold the grass is, degrees C, when the Sun is off it. */
export function grassNight(airC: number, cover: number, wind: number): number {
  return airC - CHILL * clamp(1 - cover / 0.7, 0, 1) * clamp(1 - wind / 8, 0, 1)
}

/** What the grass gains in one slot of frost weather, 0 when water does not settle on it. */
function settles(t: number, seed: number, altitude: number): number {
  const s = skyAt(t, seed)
  if (s.sun.elevation > 0 || s.weather.rain > 0) return 0
  const cold = grassNight(airTemperature(t, seed, { altitude }), s.weather.cover, s.weather.windSpeed)
  return cold < 0 && cold <= dewPoint(t, seed, altitude) ? SLOT / 60 / COAT_HOURS : 0
}

/** The white on the ground at game minute `t`, at a height above the meadow in metres. */
export function whiteAt(t: number, seed: number, altitude = 0): White {
  const m = Math.floor(t)
  if (!Number.isFinite(m)) return BARE
  const air = airTemperature(m, seed, { altitude }),
    fell = rainSince(m, seed, 3),
    falling = snowing(m, seed, altitude),
    snow = falling || (air <= 0 && fell > 0) ? clamp(fell / 3, LEAST, 1) : 0
  if (air >= THAWED) return snow > 0 ? { hoar: 0, snow } : BARE
  let coat = 0
  const last = Math.floor(m / SLOT) * SLOT
  for (let k = last - SPAN; k <= last; k += SLOT) {
    // Warm air melts what was there.
    coat = airTemperature(k, seed, { altitude }) >= THAWED ? 0 : Math.min(1, coat + settles(k, seed, altitude))
  }
  coat *= clamp(1 - air / THAWED, 0, 1)
  const now = skyAt(m, seed),
    up = now.hour - now.sunrise
  if (up > GOES && now.hour < 18) coat *= clamp((GONE - up) / (GONE - GOES), 0, 1)
  return coat > 0 || snow > 0 ? { hoar: coat, snow } : BARE
}
