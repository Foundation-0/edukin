/**
 * What the lead kin does when it is glad: a short run it makes by itself, after which it is back at the hero's side.
 *  - `join`: three bounces, one on each of the last three notes of the chime, then once round the hero.
 *  - `morning`: two hops, then off toward the plant that grew in the night, where it stops and looks back.
 * Pure: the play view steps it and the world draws the kin where it is.
 */
import type { Point } from '../land'

export type CheerKind = 'join' | 'morning'
export interface Cheer extends Point {
  kind: CheerKind
  t: number
  hop: number
  face: 1 | -1
  from: Point
  /** Where a morning's run goes. */
  to?: Point
  /** It has run as far as it goes and is looking back. */
  waiting?: boolean
}

/** Seconds between two notes of the join chime (celebrate.ts plays them 170 ms apart). */
export const NOTE = 0.17
const BOUNCES = 3
/** Once round the hero takes this long. */
export const ROUND = 1.25
const RING = { x: 27, y: 17 }
const HOPS = 0.8
/** How far it runs ahead in the morning, how fast, and how long it waits there. */
export const AHEAD = 78
const RUN = 120
const LOOK = 4.5

export function startCheer(kind: CheerKind, from: Point, to?: Point): Cheer {
  return { kind, t: 0, hop: 0, face: 1, x: from.x, y: from.y, from: { ...from }, to }
}

/** The next step toward a spot, straight on or, past a trunk or a bush, a little to one side of it. */
function onward(p: Point, to: Point, stride: number, open: (x: number, y: number) => boolean): Point | undefined {
  const way = Math.atan2(to.y - p.y, to.x - p.x),
    // One that sat in among bushes may push out of them.
    free = open(p.x, p.y)
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
    const q = { x: p.x + Math.cos(way + turn) * stride, y: p.y + Math.sin(way + turn) * stride }
    if (!free || open(q.x, q.y)) return q
  }
  return undefined
}

/** One step. False when it is over. `open` is free ground: a kin does not run through water or a wall. */
export function stepCheer(c: Cheer, dt: number, hero: Point, open: (x: number, y: number) => boolean): boolean {
  c.t += dt
  if (c.kind === 'join') {
    const jumping = NOTE * (BOUNCES + 1)
    if (c.t < jumping) {
      const beat = c.t / NOTE
      c.hop = beat < 1 ? 0 : Math.abs(Math.sin((beat - 1) * Math.PI)) * 9
      c.face = hero.x >= c.x ? 1 : -1
      return true
    }
    const k = Math.min(1, (c.t - jumping) / ROUND),
      dx = c.from.x - hero.x,
      dy = c.from.y - hero.y,
      start = Math.atan2(dy / RING.y, dx / RING.x),
      a = start + k * Math.PI * 2,
      // It starts from where it stands and settles into the ring in the first quarter.
      far = Math.hypot(dx / RING.x, dy / RING.y) || 1,
      wide = 1 + (far - 1) * Math.max(0, 1 - k * 4),
      p = { x: hero.x + Math.cos(a) * RING.x * wide, y: hero.y + Math.sin(a) * RING.y * wide }
    if (!open(p.x, p.y)) return false
    c.face = p.x >= c.x ? 1 : -1
    c.x = p.x
    c.y = p.y
    c.hop = Math.abs(Math.sin(k * Math.PI * 6)) * 4
    return k < 1
  }
  if (c.t < HOPS || !c.to) {
    c.hop = Math.abs(Math.sin((c.t / HOPS) * Math.PI * 2)) * 8
    c.face = (c.to?.x ?? hero.x) >= c.x ? 1 : -1
    return c.t < HOPS
  }
  const d = Math.hypot(c.to.x - c.x, c.to.y - c.y),
    gone = Math.hypot(c.x - hero.x, c.y - hero.y)
  // Until it is beside the plant, as far ahead as it dares, or shut in.
  if (!c.waiting && d > 16 && gone < AHEAD) {
    const next = onward(c, c.to, Math.min(d, RUN * dt), open)
    if (next) {
      if (Math.abs(next.x - c.x) > 0.2) c.face = next.x > c.x ? 1 : -1
      c.x = next.x
      c.y = next.y
      c.hop = Math.abs(Math.sin(c.t * 9)) * 4
      return true
    }
  }
  if (!c.waiting) {
    c.waiting = true
    c.t = HOPS
  }
  c.face = hero.x >= c.x ? 1 : -1
  const w = c.t - HOPS
  c.hop = w % 1.5 < 0.5 ? Math.abs(Math.sin((w % 1.5) * Math.PI * 4)) * 4 : 0
  // The child is coming: it waits for them to catch up, then walks on beside them.
  return w < LOOK && gone > 30
}
