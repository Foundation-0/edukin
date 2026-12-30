/** Finding a way: over cells of 5 px, with leaps from stone to stone where the water is. */
import { W, H, free, stonesAll, wet, frogStone } from './place'
import { IH, IW, inFree } from './inside'
import { onSand, onShore } from './belowpaint'
export interface Step { x: number; y: number; hop?: boolean }
const C = 5
/** In which room `kind` 2 walks: 1 the cave, 2 the still room below it. `sand`: whoever asks next would rather go by the sand, so stone counts as three times as far. */
export const here = { room: 1, sand: false }
/** Kinds of going: 0 on foot, 1 the frog, which may swim, 2 inside the cave. */
const nets: (Uint8Array | null)[] = [null, null, null, null], wide = [W / C, W / C, IW / C, 50], high = [H / C, H / C, Math.ceil(IH / C), 72]
export const swims = (x: number, y: number) => y > 416 && y < 668 && wet(x, y) > -3
export const can = (kind: number, x: number, y: number) => (kind === 2 ? (here.room === 2 ? onShore(x, y) : inFree(x, y)) : free(x, y) || (kind === 1 && swims(x, y)))
const net = (k: number) => { const r = k === 2 && here.room === 2 ? 3 : k; let n = nets[r]; if (!n) { n = nets[r] = new Uint8Array(wide[r] * high[r]); for (let j = 0; j < high[r]; j++) for (let i = 0; i < wide[r]; i++) n[j * wide[r] + i] = can(k, (i + 0.5) * C, (j + 0.5) * C) ? 1 : 0 } return n }
const LINKS: { a: number[]; b: number[]; by: number[][]; kind?: number }[] = [
  { a: stonesAll[0], b: stonesAll[4], by: stonesAll.slice(1) },
  { a: [244, 474], b: [238, 470], by: [[frogStone[0], frogStone[1] - 2]], kind: 1 },
]
export function route(kind: number, x0: number, y0: number, x1: number, y1: number): Step[] | null {
  const below = kind === 2 && here.room === 2, dear = below && (here.sand && onSand(x1, y1)) ? 3 : 1, n = net(kind), w = wide[below ? 3 : kind], h = high[below ? 3 : kind], toll = (q: number) => (dear > 1 && !onSand(((q % w) + 0.5) * C, (((q / w) | 0) + 0.5) * C) ? dear : 1), at = (x: number, y: number) => Math.max(0, Math.min(h - 1, (y / C) | 0)) * w + Math.max(0, Math.min(w - 1, (x / C) | 0))
  const nearest = (q: number) => { if (n[q]) return q; const X = q % w, Y = (q / w) | 0; let b = -1, bd = 1e9; for (let r = 1; r < 26 && b < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const u = X + i, v = Y + j; if (u < 0 || v < 0 || u >= w || v >= h || !n[v * w + u]) continue; const d = i * i + j * j; if (d < bd) { bd = d; b = v * w + u } } return b }
  // The frog's own stone is a place of its own.
  const onStone = kind === 1 && Math.hypot(x1 - frogStone[0], y1 - frogStone[1]) < 14
  const s = nearest(at(x0, y0)), e = onStone ? at(240, 472) : nearest(at(x1, y1)); if (s < 0 || e < 0) return null
  const G = new Float64Array(n.length).fill(1e9), from = new Int32Array(n.length).fill(-1), heap: [number, number][] = [], ex = e % w, ey = (e / w) | 0
  const push = (v: number, q: number) => { let i = heap.length; heap.push([v, q]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v) break; heap[i] = heap[p]; i = p } heap[i] = [v, q] }
  const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c } heap[i] = l } return t[1] }
  const L = kind === 2 ? [] : LINKS.filter((l) => l.kind === undefined).map((l) => [at(l.a[0], l.a[1]), at(l.b[0], l.b[1]), l] as const)
  G[s] = 0; push(0, s); let found = false
  while (heap.length) {
    const q = pop(); if (q === e) { found = true; break } const X = q % w, Y = (q / w) | 0, g = G[q]
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const u = X + i, v = Y + j; if (u < 0 || v < 0 || u >= w || v >= h) continue; const p = v * w + u; if (!n[p] || (i && j && (!n[Y * w + u] || !n[v * w + X]))) continue; const d = g + (i && j ? 1.41 : 1) * toll(p); if (d < G[p]) { G[p] = d; from[p] = q; push(d + Math.hypot(u - ex, v - ey) * 0.98, p) } }
    for (const [a, b] of L) if (kind !== 1 && (q === a || q === b)) { const p = q === a ? b : a, d = g + 15; if (d < G[p]) { G[p] = d; from[p] = q; push(d + Math.hypot((p % w) - ex, ((p / w) | 0) - ey) * 0.5, p) } }
  }
  if (!found) return null
  const cells: number[] = []; for (let q = e; q >= 0; q = from[q]) cells.push(q); cells.reverse()
  const P = (q: number): Step => ({ x: ((q % w) + 0.5) * C, y: (((q / w) | 0) + 0.5) * C }), out: Step[] = []
  const clear = (a: Step, b: Step, cost = 0) => { const l = Math.hypot(b.x - a.x, b.y - a.y), m = Math.ceil(l / 3); let c = 0; for (let i = 1; i <= m; i++) { const q = at(a.x + ((b.x - a.x) * i) / m, a.y + ((b.y - a.y) * i) / m); if (!n[q] && i < m) return false; if (dear > 1) c += ((l / m) * toll(q)) / C } return dear === 1 || c <= cost + 0.8 }
  let i = 0, at0: Step = { x: x0, y: y0 }
  while (i < cells.length) {
    // As far as one sees, straight on; but never across a leap.
    let k = i; for (let j = i; j < cells.length; j++) { if (j > i && jump(cells[j - 1], cells[j], w)) break; if (j === i || clear(at0, P(cells[j]), G[cells[j]] - G[cells[i ? i - 1 : 0]])) k = j; else if (j > k + 6) break }
    at0 = P(cells[k]); out.push(at0)
    if (k + 1 < cells.length && jump(cells[k], cells[k + 1], w)) { const l = L.find(([a, b]) => (a === cells[k] && b === cells[k + 1]) || (b === cells[k] && a === cells[k + 1]))!; const pts = l[0] === cells[k] ? l[2].by : l[2].by.slice(0, -1).reverse().concat([l[2].a]); for (const [x, y] of pts) out.push({ x, y, hop: true }); at0 = out[out.length - 1]; k++ }
    i = k + 1
  }
  if (onStone) out.push({ x: frogStone[0], y: frogStone[1] - 2, hop: true })
  else if (can(kind, x1, y1) && out.length) { const l = out[out.length - 1]; if (!l.hop && Math.hypot(l.x - x1, l.y - y1) < 9) { l.x = x1; l.y = y1 } }
  return out
}
const jump = (a: number, b: number, w: number) => Math.abs((a % w) - (b % w)) > 1 || Math.abs(((a / w) | 0) - ((b / w) | 0)) > 1
