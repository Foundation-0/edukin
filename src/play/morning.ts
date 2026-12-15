/**
 * The first morning of a new game. The valley's weather is whatever the almanac makes of the save's seed, and it
 * can rain at breakfast. A child's first minutes should not be spent waiting for it to stop, so a new game looks
 * for a seed whose first morning is dry, bright and breezy, with no dew on the dandelion clocks. After that the
 * weather is the almanac's, untouched.
 */
import { airTemperature, dewPoint, rainSince, skyAt } from '../living/almanac'
import type { Minutes } from '../living/types'

const RAD = Math.PI / 180

/** Whether the six hours from `t` are fit for seeds to fly: dry, not foggy, a steady breeze, Sun for the first two. */
export function fineMorning(seed: number, t: Minutes): boolean {
  if (rainSince(t, seed, 3) > 0) return false
  const sky = skyAt(t, seed),
    rise = sky.day * 1440 + Math.round(sky.sunrise * 60),
    since = sky.hour - sky.sunrise
  // Dew lingers a couple of hours after a night that cooled to its dew point (the rule the valley itself uses).
  if (since > 0 && since < 2.5 && airTemperature(rise, seed, { altitude: 0 }) - dewPoint(rise, seed) < 1.5)
    return false
  for (let m = 0; m <= 360; m += 20) {
    const w = skyAt(t + m, seed).weather
    if (w.rain > 0 || w.fog || w.windSpeed < 2.6 || w.windSpeed > 7.5) return false
    if (m <= 120 && w.state !== 'clear' && w.state !== 'fair') return false
    // A wind with some east or west in it, so the lean of the flowers can be seen from the first minute.
    if (m <= 60 && Math.abs(Math.sin(w.windFrom * RAD)) < 0.4) return false
  }
  return true
}

/** The first seed at or after `seed` with a fine first morning at `t`, or `seed` itself if none turns up. */
export function fineStart(seed: number, t: Minutes): number {
  for (let i = 0; i < 600; i++) {
    const s = (seed + i * 7919) % 2147483647
    if (fineMorning(s, t)) return s
  }
  return seed
}
