// How the seeds of the landing page's dandelion clock fly. Lengths are in the page's own fat pixels, times in
// seconds. Pure, so the rules run in the node tests; clock.ts draws them.
//
// It is the valley's own way of flying, made small: every seed goes along with the air at the air's pace, and sinks
// through it at a pace of its own. The breath and the warm air near the ground carry them up first, and that dies away.

export interface Seed {
  x: number
  y: number
  /** How fast this one sinks through still air. No two are quite alike, which is what spreads them out. */
  sink: number
  /** Where it is in its own little swing from side to side. */
  sway: number
  age: number
  /** It has come to rest here, and stays. */
  rests?: boolean
}
export interface Air {
  /** The steady breeze, to the right. */
  wind: number
  /** How fast the air by the clock rises at first. */
  lift: number
}
/** Seconds for the rising air to lose most of its strength. */
const FADES = 1.6

/** The air for a page this big: strong enough to take the seeds over the cards and off the far side. */
export const airFor = (w: number, h: number): Air => ({ wind: w / 10, lift: h * 0.62 })

export function letGo(x: number, y: number, n: number, rand: () => number = Math.random): Seed[] {
  return Array.from({ length: n }, () => ({
    x: x + (rand() - 0.5) * 7,
    y: y + (rand() - 0.5) * 7,
    sink: 5 + rand() * 9,
    sway: rand() * 7,
    // They do not all let go at once.
    age: -rand() * 1.6,
  }))
}

/**
 * Moves one seed on by `dt`. `ledge` is the top edge of the Play card: a seed that comes down across it may catch
 * there. Returns false once the seed has left the page.
 */
export function fly(s: Seed, air: Air, dt: number, page: { w: number; h: number }, ledge?: { left: number; right: number; top: number }): boolean {
  if (s.rests) return true
  s.age += dt
  if (s.age < 0) return true
  const was = s.y
  // Off the head and up to the breeze's own pace in about half a second.
  s.x += air.wind * Math.min(1, 0.25 + s.age * 1.5) * dt + Math.sin(s.age * 2.4 + s.sway) * 5 * dt
  s.y += (s.sink - air.lift * Math.exp(-s.age / FADES) * Math.min(1, s.age * 2)) * dt
  // One seed in three or so has the kind of tuft that holds on: which ones is settled by the seed itself.
  if (ledge && s.sway < 2.6 && was < ledge.top && s.y >= ledge.top && s.x > ledge.left + 6 && s.x < ledge.right - 6) {
    s.y = ledge.top
    s.rests = true
  }
  return s.x < page.w + 8 && s.y < page.h + 8
}
