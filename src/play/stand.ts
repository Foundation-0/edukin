/**
 * Where the hero stands to pick a clock, so the child can see their own hands do it: beside the clock, in front of the
 * patch it grows in, and not behind anything drawn over that spot. Rules only.
 */
import type { Point } from '../land'
import { BRUSH } from './clocks'

/** Side by side with a clock: near enough for the hand, too far to brush it. */
const BESIDE = 14

/** Whether a straight walk from `a` to `b` would brush through a clock at `c`. */
export function brushes(a: Point, b: Point, c: Point): boolean {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = dx * dx + dy * dy,
    k = len ? Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len)) : 0
  return Math.abs(a.x + dx * k - c.x) <= BRUSH + 1 && Math.abs(a.y + dy * k - c.y) <= BRUSH + 1
}

/**
 * The best spot to pick the clock at `c` from. `foot` is how far down the screen the patch it grows in reaches, if it
 * grows in one. `cover` says how much of a hero standing at a spot something else is drawn over: 0 for none, more for
 * more, and Infinity where nobody can stand. `reach` is how far a hand can pick. The side the hero comes from is tried
 * first. When nowhere will do, it is a step short of the clock.
 */
export function pickSpot(
  hero: Point,
  c: Point,
  cover: (x: number, y: number) => number,
  reach: number,
  foot = -Infinity,
): Point {
  const near = hero.x <= c.x ? -1 : 1,
    // In front of the leaves of the patch, or the hero is drawn behind them.
    y = Math.max(c.y + 2, foot + 2),
    tries: Point[] = []
  for (const down of [0, 6])
    for (const side of [near, -near]) for (const out of [BESIDE, BESIDE + 5, BESIDE + 9]) tries.push({ x: c.x + side * out, y: y + down })
  tries.push({ x: c.x, y: Math.max(c.y + 13, foot + 2) })
  let best: Point | undefined,
    least = Infinity
  for (const p of tries) {
    if (Math.hypot(p.x - c.x, p.y - c.y) >= reach - 2 || brushes(hero, p, c)) continue
    const hidden = cover(p.x, p.y)
    if (hidden === 0) return p
    if (hidden < least) {
      least = hidden
      best = p
    }
  }
  if (best) return best
  const d = Math.hypot(c.x - hero.x, c.y - hero.y) || 1,
    k = Math.max(0, d - BESIDE) / d
  return { x: hero.x + (c.x - hero.x) * k, y: hero.y + (c.y - hero.y) * k }
}
