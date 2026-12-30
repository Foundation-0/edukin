/** The true shadow of a body, laid on the ground by a low Sun: every ball and limb of it is thrown there, not its picture. */
import type { Paper } from './kin/paper'
import { FINE } from './kin/fine'
/** One world px high throws its shadow so far in this picture; the page stretches it to the Sun of the moment. */
export const REACH = 2.05, FORE = 0.72
/** Alpha only, one number for a world px. (ox, oy): the feet. */
export interface Cast { w: number; h: number; ox: number; oy: number; a: ArrayBuffer }
let W = 400, H = 230, bits = new Uint8Array(W * H)
export function cast(p: Paper): Cast | undefined {
  if (typeof (p as { shadow?: unknown }).shadow !== 'function') return
  const S = FINE.art, ox = 45 * S, oy = 35 * S; W = 200 * S; H = 115 * S; if (bits.length < W * H) bits = new Uint8Array(W * H); const box = [W, H, 0, 0]; bits.fill(0); p.shadow(bits, W, H, ox, oy, REACH, FORE, 0, box)
  if (box[2] <= box[0]) return
  // Close to the feet it has an edge; the farther the thing that throws it, the softer, as the Sun is not a point.
  const x0 = Math.floor(box[0] / S) - 3, x1 = Math.ceil(box[2] / S) + 3, y0 = Math.floor(box[1] / S) - 3, y1 = Math.ceil(box[3] / S) + 3, w = x1 - x0, h = y1 - y0, a = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const far = Math.max(0, x + x0 - ox / S) / (TALLEST * REACH), r = 1 + far * 2.6, X = (x + x0 + 0.5) * S, Y = (y + y0 + 0.5) * S; let n = 0, s = 0
    for (let j = -r * 0.7; j <= r * 0.7 + 0.01; j += 0.7) for (let i = -r; i <= r + 0.01; i++) { const u = (X + i) | 0, v = (Y + j) | 0; n++; if (u >= 0 && v >= 0 && u < W && v < H && bits[v * W + u]) s++ }
    a[y * w + x] = Math.round((255 * s) / n)
  }
  return { w, h, ox: ox / S - x0, oy: oy / S - y0, a: a.buffer as ArrayBuffer }
}
const TALLEST = 38
