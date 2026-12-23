/**
 * The player's own kin, stroked. It never opens a page: it is glad, every time. The first stroke gets a purr, a heart
 * and two hops. Strokes that follow close on each other make it gladder, up to a twirl. Rules only.
 */
import type { Point } from '../land'

/** Seconds one stroke's gladness lasts, and how soon the next must come to count as more of the same. */
export const GLAD = 1.8
export const MORE = 4
/** It comes over when it is farther off than this, and stops this close. */
const FAR = 60
const CLOSE = 30
const TROT = 150

export interface Glad extends Point {
  /** Seconds since the last stroke. */
  t: number
  /** Strokes in a row. */
  n: number
  hop: number
  face: 1 | -1
  coming: boolean
  /** It keeps its feet where they are, and only leans into the hand. */
  leans?: true
}

export function stroke(was: Glad | undefined, kin: Point, hero: Point): Glad {
  const n = was && was.t < MORE ? was.n + 1 : 1,
    at = was && was.t < GLAD ? was : kin
  return {
    x: at.x,
    y: at.y,
    t: 0,
    n,
    hop: 0,
    face: hero.x >= at.x ? 1 : -1,
    coming: Math.hypot(hero.x - at.x, hero.y - at.y) > FAR,
  }
}

/** Every third stroke in a row is a twirl. */
export const twirls = (k: Glad) => k.n % 3 === 0

/** Moves its gladness on. False once that is over (the count of strokes is kept a little longer by the caller). */
export function stepGlad(k: Glad, dt: number, hero: Point, open: (x: number, y: number) => boolean, still = false): boolean {
  k.t += dt
  if (k.coming) {
    const dx = hero.x - k.x,
      dy = hero.y - k.y,
      d = Math.hypot(dx, dy),
      step = Math.min(TROT * dt, d - CLOSE),
      x = k.x + (dx / d) * step,
      y = k.y + (dy / d) * step
    // It comes to be stroked, and is glad when it gets there. Something in the way: it is glad where it is.
    if (d > CLOSE + 1 && k.t < 4 && open(x, y)) {
      k.x = x
      k.y = y
      k.face = dx >= 0 ? 1 : -1
      k.hop = still ? 0 : Math.abs(Math.sin(k.t * 9)) * 4
      return true
    }
    k.coming = false
    k.t = 0
  }
  const home: 1 | -1 = hero.x >= k.x ? 1 : -1,
    spin = twirls(k) && k.t < 0.6 && !still
  k.face = spin && Math.floor(k.t / 0.15) % 2 ? (-home as 1 | -1) : home
  // Two quick hops, the second one smaller. A twirl is one high jump.
  k.hop = still ? 0 : spin ? 13 * Math.sin((Math.PI * k.t) / 0.6) : k.t < 0.72 ? 9 * Math.abs(Math.sin((Math.PI * k.t) / 0.36)) * (k.t < 0.36 ? 1 : 0.6) : 0
  return k.t < GLAD
}
