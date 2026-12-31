/**
 * The hat: a body with little weight and much air. It goes with the air that is round it, falls slowly, hops once or twice, and lies.
 * And where something may lie so that one sees it: in the open, dry, on the glass, not under a crown and not deep in the high grass.
 * All in ground px. What the hat means, and who sits under it, stands in wish.ts.
 */
import { plants } from '../growth'
import { whereIs } from '../regions'
import { steady } from '../wind'
import { GRAVITY, METRE, SQUASH, STEP, depth, open } from './ground'
import { high } from './meadow'
import { freely, type Thing } from './things'
import type { Ring } from './waves'
/** How fast it takes on the speed of the air, 1/s; how fast it falls at last, px/s; how hard the ground holds it, times gravity. */
export const FELT = { drag: 5, fall: 65, holds: 0.55 }
/** The air at a place, px/s to the east: what a thing feels that stands a hand above the grass. */
export const breeze = (X: number, Y: number, t: number) => whereIs(X) ? 0 : 0.32 * METRE * steady(X, Y * SQUASH, t)
/** One step of the hat when nobody has it. `air` is a gust of the story, in all three ways; without one it is the wind of the meadow. */
export function flutter(t: Thing, rings: readonly Ring[], time: number) {
  const a = t.air ?? [breeze(t.X, t.Y, time), 0, 0]
  if (t.Z > 0 || t.vz > 0 || a[2] > FELT.fall) { const k = FELT.drag * STEP * (t.air ? 1 : 0.5); t.vx += (a[0] - t.vx) * k; t.vy += (a[1] - t.vy) * k; t.vz += (-GRAVITY + (GRAVITY / FELT.fall) * (a[2] - t.vz)) * STEP; return }
  if (depth(t.X, t.Y) > 0.8) { freely(t, rings); return }
  const v = Math.hypot(t.vx, t.vy), k = Math.max(0, 1 - (FELT.holds * GRAVITY * STEP) / (v || 1)); t.vx *= k; t.vy *= k
}

/** What stands so that something small behind it cannot be seen: the foot, half as wide as it covers, how high it covers. */
const WIDE: Record<string, [number, number]> = { old: [80, 150], oak: [54, 110], oak2: [54, 100], bent: [50, 88], pine: [44, 112], birch: [38, 108], lime: [42, 92], lime2: [38, 100], warm: [42, 92], spruce: [34, 106], spruce2: [28, 82], may: [30, 72], bush: [24, 27], bush2: [21, 23], fern: [21, 19], fern2: [16, 13], reed: [11, 26], reed2: [11, 26], rock: [24, 27], rock2: [19, 20], rock3: [14, 14], fox: [12, 36] }
const SCREEN = plants.filter(([k]) => WIDE[k]).map(([k, x, y]) => [x, y, ...WIDE[k]])
/** Is something at this place on the ground, as high as a hat, hidden behind a crown, a bush or a stone? */
export const covered = (X: number, Y: number) => { const y = Y * SQUASH; for (const [a, b, w, h] of SCREEN) if (y < b && y > b - h - 6 && X > a - w && X < a + w) return true; return false }
export interface Spot { /** px of room round it */ room?: number; /** so far from the wished place it looks */ far?: number; /** so much more a place costs: 0 it is as good as any */ more?: (X: number, Y: number) => number; /** the high grass does not matter, or is even wanted */ grass?: number; hidden?: boolean }
/** The place nearest to (X, Y) where something may lie so that one sees it. `see`: is it on the glass. */
export function fair(X: number, Y: number, see: (X: number, Y: number) => boolean, o: Spot = {}): [number, number] {
  let best: [number, number] = [X, Y], bc = 1e9; const far = o.far ?? 110
  for (let r = 0; r <= far; r += 11) { const n = r ? Math.max(6, Math.round(r / 7)) : 1; if (r > bc) break
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + r, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r, q = open(x, y); let c = r + (q < (o.room ?? 14) ? 260 + (q < 3 ? 900 : 0) : 0); if (c > bc) continue
      if (!see(x, y)) c += 520; if (depth(x, y) > 0 || depth(x + 7, y) > 0 || depth(x - 7, y) > 0) c += 400; c += (o.grass ?? 60) * high(x, y * SQUASH); if (!o.hidden && covered(x, y)) c += 130; if (c < bc) c += o.more?.(x, y) ?? 0
      if (c < bc) { bc = c; best = [x, y] } } }
  return best
}
