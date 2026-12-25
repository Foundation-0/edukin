/**
 * The wind near the ground, moment to moment. The almanac gives one wind for the whole valley each minute (where it
 * blows from, and its mean speed at head height). Real wind is never that even: it comes in gusts, bands of faster
 * air a few hundred metres apart that travel downwind at about the wind's own speed, and its direction wanders a
 * little as they pass. This module adds that texture, the same for everything that rides the wind (seeds, leaves,
 * the streaks in the air, the lean of the flowers), so the whole valley moves as one body of air.
 *
 * Source: Stull, "Practical Meteorology" (2017), ch. 18: turbulent eddies are carried along by the mean wind
 * (Taylor's hypothesis), and gusts over open country are commonly 1.3 to 1.6 times the mean.
 */
import type { Point } from '../land'

const RAD = Math.PI / 180
const TAU = Math.PI * 2

/**
 * World units a second that a light thing drifts for each metre a second of wind. The valley draws its people and
 * plants much larger than its map scale, and seeds are drawn to match, so that a child can watch one fly.
 */
export const DRIFT = 7
/** World units between one gust front and the next. */
const BAND = 300

export interface Breeze {
  /** Degrees clockwise from north that the wind blows from (the almanac's `windFrom`). */
  windFrom: number
  /** Mean speed in metres a second (the almanac's `windSpeed`). */
  windSpeed: number
  /**
   * How far the gust bands have travelled so far, in world units, added up step by step. Without it they are taken
   * to have travelled at the present speed all along, which is only true while the speed never changes: a small
   * change late in a long game would throw the whole pattern somewhere else in one step.
   */
  travel?: number
}

/** The gust bands move at this share of the drift speed. */
export const BAND_PACE = 0.8
/** Seconds the live wind takes to follow a change in the almanac's. */
const VEER = 4

/** The breeze as it is in the world: always near the almanac's wind, but never jumping, with its gusts carried along. */
export interface LiveBreeze extends Breeze {
  travel: number
}
export const breezeOf = (w: Breeze): LiveBreeze => ({ windFrom: w.windFrom, windSpeed: w.windSpeed, travel: 0 })

/**
 * One step of the live breeze. Its speed and direction ease toward the almanac's, which changes in small steps once
 * a game minute, and the gust bands move on by what they cover in this step. `jump` sets it to the new wind at once
 * (a clock moved by hand, a loaded game).
 */
export function stepBreeze(b: LiveBreeze, to: Breeze, h: number, jump = false): void {
  const k = jump ? 1 : 1 - Math.exp(-h / VEER)
  b.windSpeed += (to.windSpeed - b.windSpeed) * k
  // The short way round the compass.
  const turn = ((((to.windFrom - b.windFrom) % 360) + 540) % 360) - 180
  b.windFrom = (b.windFrom + turn * k + 360) % 360
  b.travel += b.windSpeed * DRIFT * BAND_PACE * h
}

/** The way the wind blows toward, as a unit vector. East is +x and south is +y. */
export const downwind = (windFrom: number): Point => ({
  x: -Math.sin(windFrom * RAD),
  y: Math.cos(windFrom * RAD),
})

/**
 * How hard the wind blows at a spot, as a share of its mean (about 0.55 to 1.45). Fronts lie across the wind and
 * travel with it, bowed a little so no two places feel quite the same gust.
 */
export function gustAt(w: Breeze, x: number, y: number, seconds: number): number {
  const d = downwind(w.windFrom),
    along = x * d.x + y * d.y,
    across = -x * d.y + y * d.x,
    travel = w.travel ?? w.windSpeed * DRIFT * BAND_PACE * seconds,
    phase = (along - travel) / BAND
  return (
    1 +
    0.31 * Math.sin(TAU * phase + 1.3 * Math.sin(across / 170 + seconds * 0.07)) +
    0.14 * Math.sin(TAU * phase * 2.7 + across / 60)
  )
}

/** The wind at a spot now, in metres a second, as a vector that points the way the air is going. */
export function windAt(w: Breeze, x: number, y: number, seconds: number): Point {
  const d = downwind(w.windFrom),
    along = x * d.x + y * d.y,
    across = -x * d.y + y * d.x,
    // The direction swings a few degrees either way as gusts go by.
    swing = (12 * Math.sin(seconds * 0.11 + along / 400) + 6 * Math.sin(seconds * 0.31 + across / 130)) * RAD,
    c = Math.cos(swing),
    s = Math.sin(swing),
    speed = w.windSpeed * gustAt(w, x, y, seconds)
  return { x: (d.x * c - d.y * s) * speed, y: (d.x * s + d.y * c) * speed }
}

/** A word for the wind's strength that matches what the player sees (Beaufort's land signs, shortened). */
export function breezeWord(speed: number): 'still' | 'light' | 'fresh' | 'strong' {
  return speed < 1.6 ? 'still' : speed < 5.5 ? 'light' : speed < 10.8 ? 'fresh' : 'strong'
}
