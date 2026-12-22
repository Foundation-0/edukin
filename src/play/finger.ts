/**
 * What a finger (or a held mouse button) on the valley means. Two rules a child finds without being told:
 *
 * - A tap goes to a thing and touches it.
 * - Hold the ground, or slide from anywhere, and the hero follows the finger until it lifts.
 *
 * Rules only, so the node tests can check them. The world hands in screen points in CSS pixels, and seconds.
 */
import type { Point } from '../land'

/** A press on open ground held this long becomes a lead, in seconds. */
export const HOLD = 0.22
/** A finger that travels this far, in CSS pixels, is sliding and not tapping. */
export const SLIDE_PX = 12
/** A still press on the ground let go sooner than this was a slow tap after all: the hero goes to where it was. */
export const SLOW_TAP = 0.45
/** The smallest thing a finger can be asked to hit, in CSS pixels each way. */
export const FINGER_PX = 44

export interface Press {
  id: number
  /** Where it began and where it is now, on the screen. */
  from: Point
  at: Point
  /** When it began. */
  t: number
  /** It began on open ground or water. On a thing, holding still is only a slow tap on that thing. */
  bare: boolean
  leading: boolean
  slid: boolean
}

export const press = (id: number, at: Point, t: number, bare: boolean): Press => ({
  id,
  from: { ...at },
  at: { ...at },
  t,
  bare,
  leading: false,
  slid: false,
})

/** The finger moved. */
export function slide(p: Press, at: Point) {
  p.at = { ...at }
  if (!p.slid && Math.hypot(at.x - p.from.x, at.y - p.from.y) >= SLIDE_PX) p.slid = p.leading = true
}

/** Asked once a frame: whether the hero follows this finger now. */
export function leads(p: Press, t: number) {
  if (p.bare && t - p.t >= HOLD) p.leading = true
  return p.leading
}

/** The finger lifted: whether that was a tap, for the world to act on. A lead has already done its work. */
export const wasTap = (p: Press, t: number) => !p.slid && (!p.leading || t - p.t < SLOW_TAP)

/** Whether a tap lands on a box drawn round `box` (its middle), grown for a finger to at least `least` each way. */
export const hits = (p: Point, box: Point & { w: number; h: number }, least = 0) =>
  Math.abs(p.x - box.x) <= Math.max(box.w, least) / 2 && Math.abs(p.y - box.y) <= Math.max(box.h, least) / 2

/** Points to try round a tap that fell between two petals, nearest first, out to `r`. */
export function around(p: Point, r: number): Point[] {
  const out: Point[] = []
  for (let d = 2; d <= r; d += 2)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      out.push({ x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a) })
    }
  return out
}

/** How far to each side the way round a trunk or a boulder is looked for, and how far ahead it is read, in units. */
const ROUND = 20
const AHEAD = 6
/** The share of a push that must lie along a wall for the hero to slide along it. */
const SLIDES = 0.35

/**
 * Pushing straight at a trunk or a boulder: which way to step to get round it. Gives the side (a unit vector) with
 * the nearest way past, or nothing when the way is clear, when there is no way past close by (a wall, a bank), or
 * when it is water ahead: nobody drifts along a bank they are leaning over to look at.
 */
export function wayRound(
  at: Point,
  push: Point,
  open: (x: number, y: number) => boolean,
  wet: (x: number, y: number) => boolean,
): Point | undefined {
  const far = Math.hypot(push.x, push.y)
  if (!(far > 0)) return undefined
  const u = { x: push.x / far, y: push.y / far },
    ahead = { x: at.x + u.x * AHEAD, y: at.y + u.y * AHEAD }
  if (open(ahead.x, ahead.y) || wet(ahead.x, ahead.y)) return undefined
  // A push that also goes along the side of the thing slides along it by itself.
  if (Math.abs(u.x) > SLIDES && open(ahead.x, at.y)) return undefined
  if (Math.abs(u.y) > SLIDES && open(at.x, ahead.y)) return undefined
  // A side that is shut off by something is not looked at any further out.
  const shut = new Set<number>()
  for (let d = 2; d <= ROUND; d += 2) {
    for (const side of [1, -1]) {
      if (shut.has(side)) continue
      const s = { x: -u.y * side, y: u.x * side },
        beside = { x: at.x + s.x * d, y: at.y + s.y * d }
      if (!open(beside.x, beside.y)) shut.add(side)
      else if (open(beside.x + u.x * AHEAD, beside.y + u.y * AHEAD)) return s
    }
  }
  return undefined
}
