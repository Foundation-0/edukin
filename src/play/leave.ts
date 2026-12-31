/**
 * A wild kin that is met, and that nothing is wrong with. It turns to the hero and holds still for a beat, then goes its
 * own way: behind a tree, a bush or a boulder. Just before it slips in there it stops and looks back, once. Some time
 * later it comes out again the way it went. Nothing is said about any of it. Pure: the world finds the way, steps the
 * kin and draws it where it is.
 */
import type { Point } from '../land'

/** Seconds it looks at the hero before it goes, and when in that beat it gives its one small hop. */
export const LOOK = 1.6
const HOP_AT = 0.3
const HOP = 0.36
/** How fast it goes, and how fast with somebody at its heels (world units a second). It comes back at a stroll. */
const TROT = 66
const HURRY = 124
const STROLL = 30
const HEELS = 24
/** Seconds it stops to look back. */
const GLANCE = 1

export interface Leave extends Point {
  t: number
  hop: number
  /** 1 when it looks to the right. */
  face: 1 | -1
  /** What is still ahead of it. */
  way: Point[]
  /** The whole way out, to come back by. */
  out: readonly Point[]
  /** It stops to look back with this many points still ahead: the last place where it can be seen whole. */
  turn: number
  /** It is coming back. */
  back: boolean
  /** Seconds left of the look back; nothing before it has had one. */
  glance?: number
}

/** It has been met at `from`, and will go along `way`. */
export const leave = (from: Point, hero: Point, way: readonly Point[], turn = 0): Leave => ({
  x: from.x,
  y: from.y,
  t: 0,
  hop: 0,
  face: hero.x >= from.x ? 1 : -1,
  way: [...way],
  out: [{ x: from.x, y: from.y }, ...way],
  turn,
  back: false,
})

/** It comes out again and goes back to where it was met. */
export const comeBack = (k: Leave): Leave => ({ ...k, t: LOOK, hop: 0, back: true, glance: 0, way: [...k.out].reverse() })

/** It is still looking at the hero, and has not gone yet. */
export const looking = (k: Leave) => k.t < LOOK

/** One step. False once it has got to the end of its way. `still` leaves out the hops, for reduced motion. */
export function stepLeave(k: Leave, dt: number, hero: Point, still = false): boolean {
  k.t += dt
  const toHero: 1 | -1 = hero.x >= k.x ? 1 : -1
  if (looking(k)) {
    const u = (k.t - HOP_AT) / HOP
    k.face = toHero
    k.hop = still || u < 0 || u > 1 ? 0 : 6 * Math.sin(Math.PI * u)
    return true
  }
  const chased = !k.back && Math.hypot(hero.x - k.x, hero.y - k.y) < HEELS
  if (k.glance === undefined && k.way.length <= k.turn) k.glance = GLANCE
  if (k.glance && k.glance > 0) {
    k.glance = chased ? 0 : k.glance - dt
    // It turns away again to go.
    k.face = k.glance > 0 ? toHero : (-toHero as 1 | -1)
    k.hop = 0
    return true
  }
  let stride = (k.back ? STROLL : chased ? HURRY : TROT) * dt
  while (k.way.length) {
    const to = k.way[0],
      d = Math.hypot(to.x - k.x, to.y - k.y)
    if (Math.abs(to.x - k.x) > 0.2) k.face = to.x > k.x ? 1 : -1
    if (d > stride) {
      k.x += ((to.x - k.x) / d) * stride
      k.y += ((to.y - k.y) / d) * stride
      break
    }
    stride -= d
    k.x = to.x
    k.y = to.y
    k.way.shift()
  }
  k.hop = still ? 0 : Math.abs(Math.sin(k.t * (k.back ? 5 : 9))) * (k.back ? 2 : 4)
  return k.way.length > 0
}
