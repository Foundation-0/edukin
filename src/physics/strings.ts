/**
 * Strings that sound sets swinging, each with a note of its own.
 *
 * A string swings by itself at one pitch f, and also at 2 f in two loops and 3 f in three. A sound pushes on every
 * string, but the pushes add up only when they come in time with the string's own swing. Out of time they undo each
 * other, and the string hardly moves. That is all there is here: the drive and the slow dying away of a resonator,
 * solved exactly for each step,
 *
 *   dA/dt = -A / tau + F exp(i D t),   D = 2 pi (sound - own pitch)
 *
 * so a string answers its own note, a loud note swings it wide, a neighbour half a tone off does next to nothing, and
 * it goes on for a while after the sound has stopped. (Rayleigh, "The Theory of Sound", vol. 1, ch. 3 and 6.)
 *
 * What the eye is shown is slowed down. A string at 400 Hz is a blur, so `shapeAt` turns `SLOW` times slower, like a
 * string under a flashing lamp. The width and the number of loops are the true ones.
 */

/** How many times slower than the sound the drawn swing is. */
export const SLOW = 80
/** Loops followed: one, two and three. */
export const LOOPS = 3
/** Seconds in which a string that is left alone loses all but a third of its swing. Two loops die twice as fast. */
export const RING_TAU = 0.55

export interface Tone {
  /** Pitch, Hz. */
  hz: number
  /** Loudness at the string, 0 to 1. */
  loud: number
  /** Seconds since it began to be heard here. */
  age: number
}

export interface Strung {
  /** Its own pitch, Hz. */
  hz: number
  /** The swing in one, two and three loops, as complex numbers. */
  re: number[]
  im: number[]
  /** Where the drawn swing is, radians, for one loop. */
  phase: number
}

export const newString = (hz: number): Strung => ({ hz, re: Array(LOOPS).fill(0), im: Array(LOOPS).fill(0), phase: 0 })

/** One step. `tones` are the sounds that can be heard here during it. */
export function stringStep(s: Strung, tones: readonly Tone[], h: number): void {
  for (let n = 1; n <= LOOPS; n++) {
    const tau = RING_TAU / n,
      keep = Math.exp(-h / tau),
      i = n - 1
    let re = s.re[i] * keep,
      im = s.im[i] * keep
    for (const t of tones) {
      if (!(t.loud > 0) || !(t.hz > 0) || t.age < 0) continue
      const D = 2 * Math.PI * (t.hz - n * s.hz),
        // More loops are harder to push: the push falls off with their number.
        F = t.loud / (tau * n),
        // F exp(i D age) (exp(i D h) - keep) / (1 / tau + i D)
        d = (1 / tau) ** 2 + D * D,
        nr = Math.cos(D * h) - keep,
        ni = Math.sin(D * h),
        qr = (nr / tau + ni * D) / d,
        qi = (ni / tau - nr * D) / d,
        c = Math.cos(D * t.age),
        k = Math.sin(D * t.age)
      re += F * (qr * c - qi * k)
      im += F * (qr * k + qi * c)
    }
    s.re[i] = re
    s.im[i] = im
  }
  s.phase = (s.phase + (2 * Math.PI * s.hz * h) / SLOW) % (2 * Math.PI)
}

/** How wide it swings in `n` loops, 0 to about 1. A long loud note of its own pitch brings it to its loudness. */
export const swingOf = (s: Strung, n = 1): number => Math.hypot(s.re[n - 1], s.im[n - 1])
/** How wide it swings, all loops together. */
export const ringing = (s: Strung): number => {
  let e = 0
  for (let n = 1; n <= LOOPS; n++) e += swingOf(s, n) ** 2
  return Math.sqrt(e)
}
/** The loops it swings in most. */
export function loopsOf(s: Strung): number {
  let best = 1
  for (let n = 2; n <= LOOPS; n++) if (swingOf(s, n) > swingOf(s, best)) best = n
  return best
}
/** How far out of line the string is at `u` along it (0 to 1), -1 to 1, slowed down. */
export function shapeAt(s: Strung, u: number): number {
  let y = 0
  for (let n = 1; n <= LOOPS; n++) y += swingOf(s, n) * Math.sin(n * Math.PI * u) * Math.cos(n * s.phase)
  return y
}
/** The edge of the blur at `u` along it, 0 to 1. For reduced motion: the shape is there and nothing moves. */
export function blurAt(s: Strung, u: number): number {
  let y = 0
  for (let n = 1; n <= LOOPS; n++) y += swingOf(s, n) * Math.abs(Math.sin(n * Math.PI * u))
  return y
}

/** How long each string is when they are all alike and pulled alike: half as long for twice the pitch (Mersenne). */
export const stringLengths = (hz: readonly number[], longest: number): number[] => {
  const low = Math.min(...hz)
  return hz.map((f) => (longest * low) / f)
}
