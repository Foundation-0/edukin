/**
 * Rings on the water, at most twelve, and what the brook does with what floats on it. One formula gives the height that is
 * drawn and the slope that pushes: a thing rocks because the ring that you see runs under it.
 */
import { brook } from '../place'
import { depth } from './ground'
import { STEP } from './ground'
/** px a second. */
export const SPEED = 53, WIDE = 15
export interface Ring { X: number; Y: number; t: number; /** px high where it began */ a: number }
export const LIFE = 2.6
/** How high a ring still is, `r` px from its middle. */
export const heightOf = (q: Ring, r: number) => { const s = r - SPEED * q.t; if (s > WIDE || s < -2.2 * WIDE) return 0; return (q.a * Math.exp(-q.t * 1.1) * Math.exp(-((s / WIDE) ** 2)) * Math.cos((2 * Math.PI * s) / WIDE)) / Math.sqrt(1 + r / 14) }
export const height = (L: readonly Ring[], X: number, Y: number) => { let h = 0; for (const q of L) h += heightOf(q, Math.hypot(X - q.X, Y - q.Y)); return h }
export const slope = (L: readonly Ring[], X: number, Y: number): [number, number] => { if (!L.length) return [0, 0]; const e = 1; return [(height(L, X + e, Y) - height(L, X - e, Y)) / (2 * e), (height(L, X, Y + e) - height(L, X, Y - e)) / (2 * e)] }
export const throwIn = (L: Ring[], X: number, Y: number, a: number) => { if (depth(X, Y) <= 0) return; if (L.length >= 12) L.shift(); L.push({ X, Y, t: 0, a: Math.min(5, a) }) }
export const turnRings = (L: Ring[]) => { for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += STEP) > LIFE) L.splice(i, 1) }

/** How fast the water goes there, ground px/s. The pool turns slowly and leaves by the brook; at (320, 890) the brook has laid down a bank of gravel, and there it lays what it carries. */
const FLOW = brook.map((p, i) => { const a = brook[Math.max(0, i - 1)], b = brook[Math.min(brook.length - 1, i + 1)], dx = b[0] - a[0], dy = (b[1] - a[1]) / 0.6, l = Math.hypot(dx, dy) || 1; return [p[0], p[1] / 0.6, dx / l, dy / l, p[2]] })
export const current = (X: number, Y: number): [number, number] => {
  if (Y < 800) { const dx = 312 - X, dy = 815 - Y, l = Math.hypot(dx, dy) || 1; return [(dx / l) * 24, (dy / l) * 24] }
  let b = 1e9, k = 0; for (let i = 0; i < FLOW.length; i++) { const d = (FLOW[i][0] - X) ** 2 + (FLOW[i][1] - Y) ** 2; if (d < b) { b = d; k = i } }
  const [x, , c, s, half] = FLOW[k], u = Math.min(1, Math.sqrt(b) / half), v = 40 - 14 * u * u; void x
  // The bank of gravel: from here on the water leans to the right side, and below it there is an eddy that brings back what was carried past.
  const g = Math.max(0, Math.min(1, (Y - 1395) / 50)), over = Math.max(0, Math.min(1, (Y - 1490) / 40))
  return [c * v * (1 - g) + g * 30, s * v * (1 - g) + g * (over ? -34 * over : 14 * (1 - over))]
}
