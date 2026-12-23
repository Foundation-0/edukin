/**
 * How everyone stands when a moment begins: the team in a small arc round the hero, 36 to 48 units out, on the side of
 * the trouble, and never in the flames or the water. Pure.
 */
import { leaveOne } from './goals'
import { dangerAt } from './mind'
import { dist } from './surfaces'
import type { Moment, Point } from './types'

const inGrid = (f: Moment, p: Point): Point => ({
  x: Math.min(f.grid.origin.x + 376, Math.max(f.grid.origin.x + 8, p.x)),
  y: Math.min(f.grid.origin.y + 376, Math.max(f.grid.origin.y + 8, p.y)),
})

/** The nearest place to `p` that is out of the flames and the water, or null. */
function clearNear(f: Moment, p: Point): Point | null {
  for (let r = 12; r <= 156; r += 12)
    for (let k = 0; k < 16; k++) {
      const q = inGrid(f, { x: p.x + Math.cos((k / 8) * Math.PI) * r, y: p.y + Math.sin((k / 8) * Math.PI) * r })
      if (!dangerAt(f, q)) return q
    }
  return null
}

/** Stands the team round the hero, facing `toward` (default: the moment's centre). */
export function arrive(f: Moment, hero: Point, toward: Point = f.centre) {
  f.player = { ...hero }
  const crew = f.units.filter((u) => u.side === 'ally')
  const base = dist(hero, toward) > 8 ? Math.atan2(toward.y - hero.y, toward.x - hero.x) : Math.PI / 2
  const arc = (turn: number) =>
    crew.map((_, i) => {
      const a = base + turn + (i - (crew.length - 1) / 2) * 0.95,
        r = 36 + ((i * 5) % 13)
      return inGrid(f, { x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r })
    })
  // With the flames right ahead, the arc turns to the side nearer to what is being protected.
  const keep = f.goal.kind === 'fire' || f.goal.kind === 'flood' ? f.goal.areas[0].at : toward
  const danger = (spots: Point[]) => spots.filter((p) => dangerAt(f, p)).length
  const far = (spots: Point[]) => spots.reduce((n, p) => n + dist(p, keep), 0)
  let best = arc(0)
  for (const turn of [0.5, 1, 1.5, 2]) {
    if (!danger(best)) break
    const pair = [arc(turn), arc(-turn)].sort((a, b) => danger(a) - danger(b) || far(a) - far(b))
    if (danger(pair[0]) < danger(best)) best = pair[0]
  }
  crew.forEach((u, i) => (u.pos = dangerAt(f, best[i]) ? (clearNear(f, best[i]) ?? best[i]) : best[i]))
  leaveOne(f)
}
