/**
 * When a sound gets here, and how loud it still is. Sound goes 343 m in a second (the same number as the echoes), so
 * what happens far off is heard late, and it grows weaker as one over the distance. Map units: two to the metre.
 */
import type { Tone } from './strings'
import { MAP } from './units'

/** Speed of sound, m/s: `SOUND` of src/play/echo.ts. */
export const SOUND = 343

/** Something that sounded. */
export interface Noise {
  x: number
  y: number
  /** When it began, sim seconds. */
  at: number
  /** Pitch, Hz. Leave it out for a noise that has none (a splash, a footfall): no string answers it. */
  hz?: number
  /** Loudness close by, 0 to 1. */
  loud: number
  /** Seconds it lasts. */
  dur: number
}
/** The same, as it is heard at one spot. */
export interface Heard {
  /** Where it comes from, degrees clockwise from north. */
  bearing: number
  /** Metres. */
  metres: number
  /** Loudness here, 0 to 1. */
  loud: number
  hz?: number
  /** Seconds since the start of it got here. */
  age: number
  /** It has not ended yet, as heard here. */
  on: boolean
}

/** Closer than this (metres) a sound is as loud as it gets. The nearest an echo is told from its call. */
export const LOUD_NEAR = 20
/** How long a sound that has ended is still remembered, seconds. */
export const HEARD_FOR = 3

/** What can be heard, or has just been heard, at (x, y) at sim time `t`, the latest first. */
export function heardAt(noises: readonly Noise[], x: number, y: number, t: number): Heard[] {
  const out: Heard[] = []
  for (const q of noises) {
    const dx = q.x - x,
      dy = q.y - y,
      metres = Math.hypot(dx, dy) / MAP,
      age = t - q.at - metres / SOUND
    if (!(age >= 0) || age > q.dur + HEARD_FOR) continue
    out.push({
      bearing: metres > 0 ? ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360 : 0,
      metres,
      loud: Math.min(1, Math.max(0, q.loud)) * Math.min(1, LOUD_NEAR / Math.max(1e-6, metres)),
      ...(q.hz === undefined ? {} : { hz: q.hz }),
      age,
      on: age < q.dur,
    })
  }
  return out.sort((a, b) => a.age - b.age)
}

/** The sounds that are being heard now and have a pitch, for `stringStep`. */
export const tonesOf = (heard: readonly Heard[]): Tone[] =>
  heard.flatMap((q) => (q.on && q.hz !== undefined ? [{ hz: q.hz, loud: q.loud, age: q.age }] : []))
