/** Where a leap can end. The legs only choose how high: the speed along the ground stays what it was. */
import { GRAVITY, STONES, depth, open, stoneAt } from './ground'
/** How high a leap goes, px: at least, at most. */
export const LOW = 3, HIGH = 14, ASIDE = 0.35
const time = (h: number) => 2 * Math.sqrt((2 * h) / GRAVITY)
export interface Leap { /** how long, s */ T: number; /** the way, one long */ way: [number, number]; far: number }
const dry = (X: number, Y: number) => depth(X, Y) === 0 && open(X, Y) > 1
/** One can simply walk there: then no leap is needed. */
const walked = (X: number, Y: number, c: number, s: number, d: number) => { for (let q = 3; q < d; q += 3) if (depth(X + c * q, Y + s * q) > 0) return false; return true }
/** The farthest dry place that a leap can hit at this speed, straight ahead within 20 degrees. `most`: no farther than this. */
export function landing(X: number, Y: number, vx: number, vy: number, most = 1e9): Leap | null {
  const v = Math.hypot(vx, vy); if (v < 20) return null
  const a0 = Math.atan2(vy, vx), near = v * time(LOW), far = Math.min(most, v * time(HIGH)), here = stoneAt(X, Y); let best: Leap | null = null, score = -1e9
  const weigh = (d: number, a: number) => { const s = d - Math.abs(a) * 30; if (s > score) { score = s; best = { T: d / v, way: [Math.cos(a0 + a), Math.sin(a0 + a)], far: d } } }
  // To the bank: two feet need a little room there.
  for (let d = far; d >= near; d -= 1.5) for (const a of [0, 0.12, -0.12, 0.24, -0.24, ASIDE, -ASIDE]) { const c = Math.cos(a0 + a), s = Math.sin(a0 + a), x = X + c * d, y = Y + s * d; if (dry(x, y) && stoneAt(x, y) < 0 && dry(x + c * 4, y + s * 4) && !walked(X, Y, c, s, d)) weigh(d, a) }
  // To a stone: its middle is the aim. Not quite the middle will do too, when that is all the speed allows.
  STONES.forEach((q, i) => { if (i === here) return; const dx = q[0] - X, dy = q[1] - Y, D = Math.hypot(dx, dy), b = Math.atan2(dy, dx) - a0, a = Math.atan2(Math.sin(b), Math.cos(b)); if (Math.abs(a) > ASIDE) return; const d = Math.max(near, Math.min(far, D)); if (Math.abs(d - D) < q[2] * 0.6) weigh(d, a) })
  return best
}
