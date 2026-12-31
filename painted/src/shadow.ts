/** Long shadows in the low Sun: the true shape comes from the helper (cast.ts), here it is dyed and laid down. */
import { canvas, sm, type G, type Pic } from './lib'
import { FORE, REACH, type Cast } from './cast'
import { TALL, type Sun } from './sun'
/** Shade in this valley is blue green, never grey. */
const DYE = [10, 48, 66]
/** It lies in slices, one behind the other, so that what stands before a part of it stays before it. They melt into each other over `SOFT` px. */
export const SLICES = 5
const SOFT = 7
/** The helper beside the page does the counting: the pixels of all slices, side by side, `w` wide; `k` of them to a step of the world. */
export interface Dyed { k: number; w: number; h: number; ox: number; oy: number; W: number; px: ArrayBuffer; /** from which row to which there is any of it, slice by slice */ rows: number[] }
export const tint = (s: Cast): Dyed => {
  const { k: K } = s, soft = SOFT * K, step = s.w / SLICES, sw = Math.ceil(step) + soft, W = sw * SLICES, a = new Uint8Array(s.a), d = new Uint8ClampedArray(W * s.h * 4), rows: number[] = []
  for (let i = 0; i < SLICES; i++) { const from = Math.round(step * i) - soft, to = Math.round(step * (i + 1)); let top = s.h, end = 0
    for (let k = 0; k < sw; k++) { const x = from + k; if (x < 0 || x >= s.w || x >= to) continue
      // It begins softly at the feet and grows paler toward the head, where the light of the sky fills it.
      const u = (x - s.ox) / K, v = Math.min(i ? (k + 0.5) / soft : 1, i < SLICES - 1 ? (to - x - 0.5) / soft : 1, 1) * sm(0, 12, u) * (0.66 - 0.16 * Math.min(1, u / (TALL * REACH))); if (v <= 0) continue
      for (let y = 0; y < s.h; y++) { const e = a[y * s.w + x]; if (!e) continue; if (y < top) top = y; if (y >= end) end = y + 1; const o = (y * W + i * sw + k) * 4; d[o] = DYE[0]; d[o + 1] = DYE[1]; d[o + 2] = DYE[2]; d[o + 3] = e * v } } rows.push(top, end) }
  return { k: K, w: s.w, h: s.h, ox: s.ox, oy: s.oy, W, px: d.buffer as ArrayBuffer, rows }
}
export interface Dark extends Pic { rows?: number[] }
/** And here it becomes a picture. */
export const dye = (s: Dyed, old?: Pic | null): Dark => {
  const c = old && old.c.width >= s.W && old.c.height >= s.h ? old.c : canvas(s.W + 24, s.h + 16), q = c.getContext('2d')!
  q.clearRect(0, 0, c.width, c.height); q.putImageData(new ImageData(new Uint8ClampedArray(s.px), s.W, s.h), 0, 0); return { c, x: -s.ox / s.k, y: -s.oy / s.k, w: s.w / s.k, h: s.h / s.k, s: s.k, rows: s.rows }
}
/** (x, y): the feet on the ground; z: how high they are in a leap; i: which slice. */
export const layDark = (g: G, p: Pic, s: Sun, x: number, y: number, z: number, a: number, i: number) => {
  const v = a * sm(0.2, 0.75, Math.abs(s.kx)); if (v < 0.02) return
  const k = p.s ?? 1, step = (p.w * k) / SLICES, sw = Math.ceil(step) + SOFT * k; g.save(); g.globalAlpha = v; g.transform(s.kx / REACH, (s.ky - FORE) / REACH, 0, 1, x + z * s.kx, y + z * s.ky); g.drawImage(p.c, sw * i, 0, sw, p.h * k, p.x + Math.round(step * i) / k - SOFT, p.y, sw / k, p.h); g.restore()
}
/** Down to here on the map a slice reaches; `tall`: how high the one is who throws it. */
export const reach = (y: number, s: Sun, i: number, tall = TALL) => y + 10 + ((tall + 6) * s.ky * (i + 1)) / SLICES
/** Where that slice lies: [left, top, right, bottom]; null: there is nothing of it. */
export const darkAt = (p: Dark, s: Sun, x: number, y: number, z: number, i: number): [number, number, number, number] | null => { const k = p.s ?? 1, step = (p.w * k) / SLICES, sw = Math.ceil(step) + SOFT * k, a0 = p.rows?.[i * 2] ?? 0, a1 = p.rows?.[i * 2 + 1] ?? p.h * k; if (a1 <= a0 || Math.abs(s.kx) < 0.2) return null; const u0 = p.x + Math.round(step * i) / k - SOFT, u1 = u0 + sw / k, a = s.kx / REACH, b = (s.ky - FORE) / REACH, X = x + z * s.kx, Y = y + z * s.ky + p.y; return [X + Math.min(a * u0, a * u1), Y + a0 / k + Math.min(b * u0, b * u1), X + Math.max(a * u0, a * u1), Y + a1 / k + Math.max(b * u0, b * u1)] }
