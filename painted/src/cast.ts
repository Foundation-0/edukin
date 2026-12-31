/** The true shadow of a body, laid on the ground by a low Sun: every ball and limb of it is thrown there, not its picture. */
import type { Paper } from './kin/paper'
import { FINE } from './kin/fine'
/** One world px high throws its shadow so far in this picture; the page stretches it to the Sun of the moment. */
export const REACH = 2.05, FORE = 0.72
/** Alpha only, `k` numbers for a world px: one, and two from near, where it is seen how it was laid. (ox, oy): the feet, in numbers. */
export interface Cast { k: number; w: number; h: number; ox: number; oy: number; a: ArrayBuffer }
let W = 400, H = 230, bits = new Uint8Array(W * H)
export function cast(p: Paper): Cast | undefined {
  if (typeof (p as { shadow?: unknown }).shadow !== 'function') return
  const S = FINE.art, ox = 45 * S, oy = 35 * S; W = 200 * S; H = 115 * S; if (bits.length < W * H) bits = new Uint8Array(W * H); const box = [W, H, 0, 0]; bits.fill(0); p.shadow(bits, W, H, ox, oy, REACH, FORE, 0, box)
  if (box[2] <= box[0]) return
  // Close to the feet it has an edge; the farther the thing that throws it, the softer, as the Sun is not a point.
  const k = S > 2.5 ? 2 : 1, m = S / k, e = k > 1 ? S / 2 : 1, x0 = Math.floor(box[0] / m) - 3 * k, x1 = Math.ceil(box[2] / m) + 3 * k, y0 = Math.floor(box[1] / m) - 3 * k, y1 = Math.ceil(box[3] / m) + 3 * k, w = x1 - x0, h = y1 - y0, a = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // How soft it is does not hang on how fine the picture was painted: the steps are as wide as half a step of the world.
    const far = Math.max(0, (x + x0) / k - ox / S) / (TALLEST * REACH), r = (k > 1 ? 1.4 : 1) + far * 2.6, X = (x + x0 + 0.5) * m, Y = (y + y0 + 0.5) * m; let n = 0, s = 0
    for (let j = -r * 0.7; j <= r * 0.7 + 0.01; j += 0.7) for (let i = -r; i <= r + 0.01; i++) { const u = (X + i * e) | 0, v = (Y + j * e) | 0; n++; if (u >= 0 && v >= 0 && u < W && v < H && bits[v * W + u]) s++ }
    a[y * w + x] = Math.round((255 * s) / n)
  }
  return { k, w, h, ox: ox / m - x0, oy: oy / m - y0, a: a.buffer as ArrayBuffer }
}
const TALLEST = 38
