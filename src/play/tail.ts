/**
 * The friends that travel with the hero behind the one that leads. They follow in a line, each in the footsteps of the
 * one before, so they only ever stand where the hero has walked. A friend that has just come out starts where it
 * appeared and trots over to join the end of the line. Pure rules: the world draws them.
 */
import type { Point } from '../land'

/** How far behind the hero, along the way it came, the first of the line walks, and the room each takes (world units). */
export const FIRST_BACK = 60
export const EACH_BACK = 30
/** Footsteps are kept this far apart. */
const CRUMB = 4
/** As fast as a small kin runs (world units a second): quicker than the hero, so it catches up. */
const TOP = 170
/** Farther behind than this (the hero was carried somewhere) a friend is simply there again. */
export const LOST = 420

export interface Follower<Id extends string = string> extends Point {
  id: Id
  /** Its picture, which looks to the left, is mirrored: it faces right. */
  flip: boolean
  trotting: boolean
  /** How fast it goes over the ground, in world units a second. */
  vx: number
  vy: number
}

export function createTail<Id extends string>() {
  /** Where the hero has been, newest first. */
  let crumbs: Point[] = []
  let line: Follower<Id>[] = []

  /** A first line for a hero who has not walked yet: along the longest open way behind, a little bent. */
  function lay(hero: Point, open: (x: number, y: number) => boolean, length: number) {
    let best: Point[] = []
    for (const turn of [Math.PI, Math.PI * 0.8, -Math.PI * 0.8, 0.2, -0.2, Math.PI / 2, -Math.PI / 2]) {
      const way: Point[] = []
      for (let d = 0; d <= length; d += CRUMB) {
        const a = turn + d * 0.006,
          p = { x: hero.x + Math.cos(a) * d, y: hero.y + Math.sin(a) * d * 0.7 }
        if (d > 0 && !open(p.x, p.y)) break
        way.push(p)
      }
      if (way.length > best.length) best = way
    }
    crumbs = onward(best.length ? best : [{ ...hero }], open, length)
  }
  /** The same way, led on round what stops it until there is room for all: nobody stands in somebody else. */
  function onward(way: Point[], open: (x: number, y: number) => boolean, length: number): Point[] {
    let long = 0
    for (let i = 1; i < way.length; i++) long += Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y)
    while (long < length) {
      const p = way[way.length - 1],
        q = way[way.length - 2],
        ahead = q ? Math.atan2(p.y - q.y, p.x - q.x) : Math.PI,
        // Not back over the part of it where the others stand.
        old = way.slice(0, Math.max(0, way.length - Math.ceil(EACH_BACK / CRUMB)))
      let on: Point | undefined
      for (let k = 0; k < 16 && !on; k++) {
        const a = ahead + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8),
          r = { x: p.x + Math.cos(a) * CRUMB, y: p.y + Math.sin(a) * CRUMB }
        if (open(r.x, r.y) && !old.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < EACH_BACK * 0.6)) on = r
      }
      if (!on) break
      way.push(on)
      long += CRUMB
    }
    return way
  }
  /** The spot `back` units along the way the hero came. */
  function along(back: number): Point {
    let left = back
    for (let i = 1; i < crumbs.length; i++) {
      const a = crumbs[i - 1],
        b = crumbs[i],
        d = Math.hypot(b.x - a.x, b.y - a.y)
      if (d >= left && d > 0) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d }
      left -= d
    }
    return crumbs[crumbs.length - 1]
  }

  return {
    get line(): readonly Follower<Id>[] {
      return line
    },
    /** A friend starts here (it has just come out), and comes over by itself. */
    start(id: Id, at: Point) {
      line = [...line.filter((f) => f.id !== id), { id, x: at.x, y: at.y, flip: false, trotting: false, vx: 0, vy: 0 }]
    },
    /** One step: `ids` are the friends in the line now, in the order they joined. */
    step(dt: number, hero: Point, ids: readonly Id[], open: (x: number, y: number) => boolean) {
      const length = FIRST_BACK + EACH_BACK * Math.max(0, ids.length - 1)
      const head = crumbs[0]
      if (!head || Math.hypot(hero.x - head.x, hero.y - head.y) > LOST) {
        lay(hero, open, length)
        line = line.filter((f) => Math.hypot(f.x - hero.x, f.y - hero.y) < LOST)
      } else if (Math.hypot(hero.x - head.x, hero.y - head.y) >= CRUMB) {
        crumbs.unshift({ x: hero.x, y: hero.y })
        crumbs.length = Math.min(crumbs.length, Math.ceil((length * 1.5) / CRUMB) + 8)
      }
      line = ids.map((id, i) => {
        const to = along(FIRST_BACK + EACH_BACK * i)
        const f = line.find((q) => q.id === id) ?? { id, x: to.x, y: to.y, flip: false, trotting: false, vx: 0, vy: 0 }
        const d = Math.hypot(to.x - f.x, to.y - f.y)
        if (d > LOST) return { ...f, x: to.x, y: to.y, trotting: false, vx: 0, vy: 0 }
        // It sets off when its place is a little way off, and does not fuss over the last step.
        const trotting = d > (f.trotting ? 1.5 : 7)
        if (!trotting) return { ...f, trotting, flip: hero.x > f.x, vx: 0, vy: 0 }
        const stride = Math.min(d, Math.min(TOP, 46 + d * 3.2) * dt),
          dx = ((to.x - f.x) / d) * stride,
          dy = ((to.y - f.y) / d) * stride
        return {
          id,
          x: f.x + dx,
          y: f.y + dy,
          vx: dt > 0 ? dx / dt : 0,
          vy: dt > 0 ? dy / dt : 0,
          flip: Math.abs(to.x - f.x) > 1 ? to.x > f.x : f.flip,
          trotting,
        }
      })
    },
    /** The friend under a tap, if any: the one whose middle is nearest. */
    at(p: Point, near = 16): Id | undefined {
      let best: Id | undefined,
        dist = near
      for (const f of line) {
        const d = Math.hypot(f.x - p.x, f.y - 12 - p.y)
        if (d < dist) (dist = d), (best = f.id)
      }
      return best
    },
  }
}
export type Tail<Id extends string> = ReturnType<typeof createTail<Id>>
