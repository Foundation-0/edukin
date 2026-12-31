/**
 * The light of the evening over the meadow: a low warm Sun from the upper right, blue in the hollows, a warm rim on whoever stands there, fireflies.
 * It is laid on piece by piece, as the picture is painted (feel.ts, renew), so it costs nothing by day and no seam is seen.
 *
 *   const dusk = makeEvening()
 *   dusk.lay(g, piece, x, y, w, h, eve, t)     (x, y, w, h): the whole valley and what lies round it, on the map; eve: 0 day, 1 evening
 *   dusk.flies(g, piece, eve, t)             the fireflies over that piece
 *   dusk.rim(picture, shot, old)               the edge of a figure that the Sun still reaches
 */
import { canvas, cell, clamp, glow, layer, lin, type G, type Pic } from './lib'
import type { Shot } from './helper'
import { DEN } from './flora'
/** The Sun stands over the upper right corner of the valley. The place that is lit reaches 200 px past the valley on each side: so much of it lies beyond. */
const N = 160, NEAR = 0.83, UP = 0.11
/** Where something glows by itself: the hollow of the old oak, the cave behind the fall; and how large, px of the map. */
const GLOWS: [number, number, number][] = [[521, 611, 40], [372, 380, 92]], FLIES = 18
export function makeEvening() {
  let warm: HTMLCanvasElement | null = null, gold: HTMLCanvasElement | null = null, W = 0, H = 0
  /** The light changes slowly over the picture, so few points are enough for it. */
  const make = (w: number, h: number) => { W = w; H = h; const k = N / Math.max(w, h), cw = Math.ceil(w * k), ch = Math.ceil(h * k), R = Math.hypot(cw, ch), of = (r: number, S: [number, string][], old: HTMLCanvasElement | null) => { const c = old ?? canvas(1, 1); c.width = cw; c.height = ch; const q = c.getContext('2d')!, l = q.createRadialGradient(cw * NEAR, ch * UP, 0, cw * NEAR, ch * UP, r); for (const [s, v] of S) l.addColorStop(s, v); q.fillStyle = l; q.fillRect(0, 0, cw, ch); return c }
    warm = of(R, [[0, '#ffd49a'], [0.22, '#ffc08e'], [0.42, '#cfa3a8'], [0.64, '#869fcb'], [0.84, '#6685bf'], [1, '#6685bf']], warm); gold = of(R * 0.8, [[0, 'rgba(255,176,80,.5)'], [0.5, 'rgba(255,140,80,.14)'], [1, 'rgba(255,130,90,0)']], gold) }
  let fly: Pic | null = null, glows: Pic[] = []
  const pics = () => { fly = layer(-9, -9, 18, 18, (q) => { glow(q, 0, 0, 9, 9, '#ffe98a', 0.6); glow(q, 0, 0, 3, 3, '#fffbd6', 1) }); glows = [layer(-40, -34, 80, 68, (q) => { glow(q, 0, 0, 36, 30, '#ffb347', 0.45); glow(q, 0, 0, 14, 12, '#ffe59a', 0.45) }, 0.5), layer(-90, -70, 180, 140, (q) => { glow(q, 0, 0, 88, 66, '#4fd8d0', 0.6); glow(q, 14, 8, 34, 28, '#d8ffd2', 0.5) }, 0.5)] }
  return {
    lay(g: G, [x0, y0, x1, y1]: [number, number, number, number], X: number, Y: number, w: number, h: number, eve: number, t: number) {
      if (eve < 0.004) return; if (!warm || Math.abs(w - W) > 0.5 || Math.abs(h - H) > 0.5) make(w, h); if (!fly) pics(); g.globalAlpha = eve; g.globalCompositeOperation = 'multiply'; g.drawImage(warm!, X, Y, w, h); g.globalCompositeOperation = 'screen'
      // The gold reaches four fifths of the way: a piece that lies further off needs none.
      if (Math.hypot(Math.max(0, X + w * NEAR - x1), Math.max(0, y0 - Y - h * UP)) < Math.hypot(w, h) * 0.76) g.drawImage(gold!, X, Y, w, h)
      GLOWS.forEach(([x, y, r], i) => { if ((!i && !DEN.lit) || x + r < x0 || x - r > x1 || y + r < y0 || y - r > y1) return; const p = glows[i]; g.globalAlpha = eve * (i ? 0.8 + 0.08 * Math.sin(t) : 1); g.drawImage(p.c, x + p.x, y + p.y, p.w, p.h) })
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' },
    /** The fireflies: every one whole, and in every picture. They lie on a canvas over the picture. */
    flies(g: G, [x0, y0, x1, y1]: [number, number, number, number], eve: number, t: number) { if (!fly) pics(); g.globalCompositeOperation = 'screen'; for (let i = 0; i < FLIES; i++) { const x = 60 + cell(i, 1, 9) * 520 + Math.sin(t * 0.4 + i * 2) * 16, y = 488 + cell(i, 2, 9) * 440 + Math.sin(t * 0.53 + i) * 9; if (x + 9 < x0 || x - 9 > x1 || y + 9 < y0 || y - 9 > y1) continue; const a = clamp(Math.sin(t * (0.8 + cell(i, 3)) + i * 1.7) * 1.4) * eve; if (a > 0.03) { g.globalAlpha = a; g.drawImage(fly!.c, x - 9, y - 9, 18, 18) } }; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' },
    rim(c: HTMLCanvasElement, s: Shot, old: HTMLCanvasElement | null): HTMLCanvasElement { const k = old && old.width >= s.w && old.height >= s.h ? old : canvas(s.w + 20, s.h + 20), q = k.getContext('2d')!; q.globalCompositeOperation = 'copy'; q.drawImage(c, 0, 0, s.w, s.h, 0, 0, s.w, s.h); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, 0, 0, s.w, s.h, -2, 1.5, s.w, s.h); q.globalCompositeOperation = 'source-in'; q.fillStyle = lin(q as G, 0, 0, 0, s.h, [[0, '#ffd08a'], [0.6, '#f2a05c'], [1, 'rgba(220,120,70,.2)']]); q.fillRect(0, 0, k.width, k.height); return k },
  }
}
