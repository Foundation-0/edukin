/**
 * Where the ring goes. A battle starts between the player and the wild one, but a ring dropped on a tree, the
 * cottage or the middle of the river would be hard to see and hard to stand in. This scores a few candidate
 * centres near the midpoint by what lies inside: trees, rocks and buildings count against a spot, a river through
 * the middle counts a lot against it, and water at the edge of the ring is a good thing (the water moves are
 * stronger there). Pure: no DOM.
 */
import { halfH, halfW, onBridge, water } from '../land'
import { specimensOf } from '../living/specimens'
import type { Specimen } from '../living/types'
import { RING_RADIUS, type Point } from './types'

const CELL = 80
const key = (cx: number, cy: number) => (cx + 100) * 1000 + (cy + 100)
let grid: Map<number, Specimen[]> | null = null
const WEIGHT: Record<string, number> = {
  cottage: 16,
  waterwheel: 9,
  millstone: 3,
  standingstone: 3,
  signpost: 1,
  deadlog: 1,
  fence: 0.5,
  bridge: 0,
  steppingstones: 0,
}
const weigh = (s: Specimen) =>
  s.kind === 'tree' ? 3 : s.kind === 'rock' ? 1.3 : s.kind === 'shrub' ? 0.3 : s.kind === 'structure' ? (WEIGHT[s.taxon] ?? 1) : 0
function build() {
  const m = new Map<number, Specimen[]>()
  for (const s of specimensOf('valley')) {
    if (!weigh(s)) continue
    const k = key(Math.floor(s.x / CELL), Math.floor(s.y / CELL))
    const l = m.get(k)
    if (l) l.push(s)
    else m.set(k, [s])
  }
  return m
}

/** How crowded a ring centred at `c` is: lower is clearer. Exported so tests can compare spots. */
export function crowding(c: Point, r = RING_RADIUS): number {
  grid ??= build()
  let score = 0
  const x0 = Math.floor((c.x - r - 20) / CELL),
    x1 = Math.floor((c.x + r + 20) / CELL),
    y0 = Math.floor((c.y - r - 20) / CELL),
    y1 = Math.floor((c.y + r + 70) / CELL)
  for (let i = x0; i <= x1; i++)
    for (let j = y0; j <= y1; j++)
      for (const s of grid.get(key(i, j)) ?? []) {
        const dx = s.x - c.x,
          dy = s.y - c.y,
          d = Math.hypot(dx, dy),
          w = weigh(s)
        // Things inside the ring count in full. Tall things just south of it hang their crowns over it.
        if (d <= r) score += w
        else if (s.kind !== 'rock' && Math.abs(dx) <= r && dy > 0 && dy < r + 45) score += w * 0.5
      }
  // Water: a river through the middle is bad, water at the edge is good.
  let inner = 0,
    edge = 0,
    n = 0
  const step = 16
  for (let dx = -r; dx <= r; dx += step)
    for (let dy = -r; dy <= r; dy += step) {
      const d = Math.hypot(dx, dy)
      if (d > r) continue
      n++
      const p = { x: c.x + dx, y: c.y + dy }
      if (!water(p.x, p.y) || onBridge(p.x, p.y)) continue
      if (d < r * 0.6) inner++
      else edge++
    }
  score += (inner / n) * 60 - Math.min(edge / n, 0.12) * 20
  return score
}

/** Keeps the whole ring on the map, so no creature stands where the camera cannot show it. */
const keep = (c: Point): Point => ({
  x: Math.max(-halfW + RING_RADIUS + 8, Math.min(halfW - RING_RADIUS - 8, c.x)),
  y: Math.max(-halfH + RING_RADIUS + 8, Math.min(halfH - RING_RADIUS - 8, c.y)),
})

/** The best centre for a ring between the player and the wild one: the wild one stays well inside it. */
export function ringCentre(foeAt: Point, player: Point): Point {
  const dx = player.x - foeAt.x,
    dy = player.y - foeAt.y,
    d = Math.hypot(dx, dy),
    u = d < 1e-6 ? { x: 0, y: 1 } : { x: dx / d, y: dy / d }
  const base = keep({ x: foeAt.x + u.x * 44, y: foeAt.y + u.y * 44 })
  let best = { c: base, score: crowding(base) }
  for (let ox = -30; ox <= 30; ox += 15)
    for (let oy = -30; oy <= 30; oy += 15) {
      if (!ox && !oy) continue
      const c = keep({ x: base.x + ox, y: base.y + oy }),
        gap = Math.hypot(c.x - foeAt.x, c.y - foeAt.y)
      if (gap < 30 || gap > 84) continue
      const score = crowding(c) + Math.hypot(ox, oy) * 0.12
      if (score < best.score) best = { c, score }
    }
  return { x: Math.round(best.c.x * 10) / 10, y: Math.round(best.c.y * 10) / 10 }
}
