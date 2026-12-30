/** Long shadows in the low Sun: the true shape comes from the helper (cast.ts), here it is dyed and laid down. */
import { canvas, sm, type G, type Pic } from './lib'
import { FORE, REACH, type Cast } from './cast'
import { TALL, type Sun } from './sun'
/** Shade in this valley is blue green, never grey. */
const DYE = [10, 48, 66]
/** It lies in slices, one behind the other, so that what stands before a part of it stays before it. They melt into each other over `SOFT` px. */
export const SLICES = 5
const SOFT = 7
/** The helper beside the page does the counting: the pixels of all slices, side by side, `w` wide. */
export interface Dyed { w: number; h: number; ox: number; oy: number; W: number; px: ArrayBuffer }
export const tint = (s: Cast): Dyed => {
  const step = s.w / SLICES, sw = Math.ceil(step) + SOFT, W = sw * SLICES, a = new Uint8Array(s.a), d = new Uint8ClampedArray(W * s.h * 4)
  for (let i = 0; i < SLICES; i++) { const from = Math.round(step * i) - SOFT, to = Math.round(step * (i + 1))
    for (let k = 0; k < sw; k++) { const x = from + k; if (x < 0 || x >= s.w || x >= to) continue
      // It begins softly at the feet and grows paler toward the head, where the light of the sky fills it.
      const u = x - s.ox, v = Math.min(i ? (k + 0.5) / SOFT : 1, i < SLICES - 1 ? (to - x - 0.5) / SOFT : 1, 1) * sm(0, 12, u) * (0.66 - 0.16 * Math.min(1, u / (TALL * REACH))); if (v <= 0) continue
      for (let y = 0; y < s.h; y++) { const e = a[y * s.w + x]; if (!e) continue; const o = (y * W + i * sw + k) * 4; d[o] = DYE[0]; d[o + 1] = DYE[1]; d[o + 2] = DYE[2]; d[o + 3] = e * v } } }
  return { w: s.w, h: s.h, ox: s.ox, oy: s.oy, W, px: d.buffer as ArrayBuffer }
}
/** And here it becomes a picture. */
export const dye = (s: Dyed, old?: Pic | null): Pic => {
  const c = old && old.c.width >= s.W && old.c.height >= s.h ? old.c : canvas(s.W + 24, s.h + 16), q = c.getContext('2d')!
  q.clearRect(0, 0, c.width, c.height); q.putImageData(new ImageData(new Uint8ClampedArray(s.px), s.W, s.h), 0, 0); return { c, x: -s.ox, y: -s.oy, w: s.w, h: s.h }
}
/** (x, y): the feet on the ground; z: how high they are in a leap; i: which slice. */
export const layDark = (g: G, p: Pic, s: Sun, x: number, y: number, z: number, a: number, i: number) => {
  const v = a * sm(0.2, 0.75, Math.abs(s.kx)); if (v < 0.02) return
  const step = p.w / SLICES, sw = Math.ceil(step) + SOFT; g.save(); g.globalAlpha = v; g.transform(s.kx / REACH, (s.ky - FORE) / REACH, 0, 1, x + z * s.kx, y + z * s.ky); g.drawImage(p.c, sw * i, 0, sw, p.h, p.x + Math.round(step * i) - SOFT, p.y, sw, p.h); g.restore()
}
/** Down to here on the map a slice reaches; `tall`: how high the one is who throws it. */
export const reach = (y: number, s: Sun, i: number, tall = TALL) => y + 10 + ((tall + 6) * s.ky * (i + 1)) / SLICES
