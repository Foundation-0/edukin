/** Water that moves. Every piece is a ready strip, ring or loop; the page only slides, stretches and picks. */
import { A, G, PIECE, Pic, TAU, brushes, clamp, curve, fade, glow, inPiece, lay, layIn, layer, lerp, lin, poly, put, ribbon, rng, vn } from './lib'
import { EDDY, FALL, brook, upper } from './place'
const SW = 96, SH = 232 // one strip: as wide as the fall, and so long till it comes round again
let S: { body: Pic; lace: Pic; back: Pic; veil: Pic; lip: Pic; foot: Pic[]; foam: Pic[]; ring: Pic[]; mist: Pic; bow: Pic; beam: Pic; drop: Pic; spark: Pic; arc: Pic[]; net: Pic[]; glint: Pic[]; run: Pic[] } | null = null
const strip = (seed: number, n: number, f: (g: G, r: () => number, i: number, y: number) => void) => layer(0, 0, SW, SH * 2, (g) => { const r = rng(seed); for (let i = 0; i < n; i++) { const y = r() * SH, s = Math.floor(r() * 1e9); for (const d of [-SH, 0, SH, SH * 2]) { const q = rng(s); f(g, q, i, y + d) } } })
const tongue = (g: G, x: number, y: number, l: number, w: number, b: number, col: string) => ribbon(g, curve([[x, y], [x + b, y + l * 0.45], [x + b * 0.4, y + l]], false, 6), (t) => w * Math.sin(Math.PI * clamp(t * 0.94 + 0.03)) ** 0.6 * (0.55 + 0.45 * t), col)
export function* makeWater(): Generator<void> {
  const q: any = {}
  // Broad bands of blue, with gaps between them; then the white lace that runs before them.
  const mk = (seed: number, n: number, cols: string[], l0: number, l1: number, w0: number, w1: number, a: number) => strip(seed, n, (g, r, i, y) => tongue(g, 5 + r() * (SW - 10), y, l0 + r() * (l1 - l0), w0 + r() * r() * (w1 - w0), (r() - 0.5) * 2.4, fade(cols[i % cols.length], a * (0.75 + 0.25 * r()))))
  q.body = mk(3, 74, ['#2f8fc2', '#4fb0d2', '#79cade', '#a9e2e8', '#57b6d6', '#3a9dca'], 34, 96, 4, 13, 0.92); yield
  q.lace = mk(9, 58, ['#ffffff', '#e4f8f8', '#ffffff', '#c8eef2'], 16, 70, 1, 5.6, 0.95); yield
  q.back = mk(21, 104, ['#c4f0ee', '#93dae6', '#ffffff', '#6cc2dc', '#e2faf2', '#a5e2e8'], 70, 150, 2, 9, 0.5); yield
  const w = (y: number) => lerp(FALL.w0, FALL.w1, ((y - FALL.top) / (FALL.foot - FALL.top)) ** 0.7) / 2
  // What does not move: the water is whole at the lip and thinner the farther it falls, so that the dark behind it is seen.
  q.veil = layer(FALL.x - 50, FALL.top - 4, 100, FALL.foot - FALL.top + 8, (g) => {
    const L: number[][] = [], R: number[][] = []; for (let y = FALL.top - 2; y <= FALL.foot + 3; y += 6) { const k = (vn(y / 17, 3, 1) - 0.5) * 4, m = (vn(y / 19, 9, 2) - 0.5) * 4; L.push([FALL.x - w(y) + k, y]); R.unshift([FALL.x + w(y) + m, y]) }
    poly(g, L.concat(R), lin(g, 0, FALL.top, 0, FALL.foot, [[0, '#2c8bbd'], [0.12, '#54b2d2'], [0.4, fade('#6cc2da', 0.82)], [0.72, fade('#58b0d2', 0.5)], [1, fade('#a6dfe8', 0.7)]]))
  })
  q.lip = layer(FALL.x - 42, FALL.top - 14, 84, 40, (g) => { const h = FALL.w0 / 2; poly(g, curve([[FALL.x - h + 3, FALL.top - 13], [FALL.x + h - 3, FALL.top - 13], [FALL.x + h - 1, FALL.top - 2], [FALL.x + h - 2, FALL.top + 7], [FALL.x + h * 0.4, FALL.top + 10], [FALL.x - h * 0.3, FALL.top + 8], [FALL.x - h + 2, FALL.top + 7], [FALL.x - h + 1, FALL.top - 2]], true, 5), lin(g, 0, FALL.top - 13, 0, FALL.top + 9, [[0, fade('#2a86b4', 0)], [0.5, '#2f93c0'], [1, fade('#9adfe8', 0.9)]])); const r = rng(5); for (let i = 0; i < 17; i++) { const x = FALL.x - h + 4 + r() * (h * 2 - 8), l = 14 + r() * 22; tongue(g, x, FALL.top - 8 + r() * 6, l, 1.2 + r() * r() * 4, (x - FALL.x) * 0.03, fade(i % 3 ? '#ffffff' : '#bdeaf0', 0.45 + r() * 0.4)) } }); yield
  // Where it goes into the pool no strand ends in a line: it breaks up into round water, that lies before it.
  q.foot = [0, 1].map((k) => layer(FALL.x - 58, FALL.foot - 9, 116, 18, (g) => { const r = rng(63 + k), h = FALL.w1 / 2; for (const [n, c, y0, y1, r0, r1] of [[34, fade('#8fd2de', 0.85), -2.5, 2.6, 2, 3.4], [30, fade('#cdeef0', 0.9), -2, 1.6, 1.1, 2.4], [20, '#ffffff', -2.4, 0.8, 0.6, 1.5]] as [number, string, number, number, number, number][]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n; i++) { const x = FALL.x + ((i + r()) / n * 2 - 1) * (h + 1), y = FALL.foot + lerp(y0, y1, r()), q = lerp(r0, r1, r()); g.moveTo(x + q * 1.3, y); g.ellipse(x, y, q * 1.3, q * 0.72, 0, 0, TAU) } g.fill() } }))
  // Foam: it boils up under each strand of the water and is thin between them; always being born. Twelve pictures that close.
  q.foam = []; const HILL = (x: number) => 0.34 + 0.66 * Math.max(Math.exp(-(((x + 27) / 9) ** 2)), 0.86 * Math.exp(-(((x - 3) / 12) ** 2)), 0.7 * Math.exp(-(((x - 33) / 8) ** 2)))
  for (let k = 0; k < 12; k++) { q.foam.push(layer(-68, -34, 136, 56, (g) => {
    const L: number[][] = []; for (let i = 0; i < 96; i++) { const u = (k / 12 + ((i * 0.618) % 1)) % 1, s = ((i * 0.382) % 1) * 2 - 1, x = s * (42 + 12 * u), m = HILL(x), a = Math.sin(Math.PI * clamp(u * 0.94 + 0.04)); L.push([x, -Math.sin(Math.PI * u) * 15 * m + ((i % 5) - 2) * 1.7 * m + u * (3 + 4 * (1 - m)), (1.5 + (1.6 + 3.9 * ((i * 0.7549) % 1)) * m * (0.5 + 0.5 * u)) * (0.4 + 0.6 * a)]) }
    L.sort((a, b) => a[1] - b[1]); const all = (dx: number, dy: number, k2: number, c: string, lo = 0) => { g.fillStyle = c; g.beginPath(); for (const [x, y, r] of L) { if (r < lo) continue; g.moveTo(x + dx + r * k2, y + dy); g.ellipse(x + dx, y + dy, r * k2, r * k2 * 0.8, 0, 0, TAU) } g.fill() }
    all(0.8, 3.2, 1.12, fade('#4aa6cc', 0.6)); all(0, 0.3, 1, '#b4e2ec'); all(-0.7, -0.9, 0.78, '#e9f8f6', 1.8); all(-1.2, -1.6, 0.46, '#ffffff', 3)
    // It frays out over the pool in small flakes.
    g.fillStyle = fade('#eefaf6', 0.85); g.beginPath(); for (let i = 0; i < 22; i++) { const u = (k / 12 + ((i * 0.618) % 1)) % 1, s = ((i * 0.7549) % 1) * 2 - 1, x = s * (50 + 14 * u), y = 6 + 9 * u - 5 * s * s, w = (1 + 2.6 * ((i * 0.31) % 1)) * Math.sin(Math.PI * u); g.moveTo(x + w, y); g.ellipse(x, y, w, w * 0.36, 0, 0, TAU) } g.fill()
  })); if (k % 3 === 2) yield }
  // The arcs that go out from the foam: each is two or three broken pieces, very flat, only on the near side.
  q.arc = [[[0.1, 0.36], [0.45, 0.63], [0.78, 0.93]], [[0.05, 0.25], [0.36, 0.7]], [[0.16, 0.5], [0.6, 0.86]]].map((P, k) => layer(-104, -4, 208, 42, (g) => { for (const [a0, a1] of P) { const L: number[][] = []; for (let j = 0; j <= 30; j++) { const a = Math.PI * lerp(a0, a1, j / 30), z = 1 + 0.03 * Math.sin(a * 7 + k * 2); L.push([Math.cos(a) * 98 * z, Math.sin(a) * 31 * z]) } ribbon(g, L, (v) => 2.7 * Math.sin(Math.PI * v) ** 0.7 * (0.7 + 0.3 * Math.sin(v * 9 + k)), fade('#f2fffc', 0.9)); ribbon(g, L.map(([x, y]) => [x + 1, y + 2.2]), (v) => 1.5 * Math.sin(Math.PI * v), fade('#2f86b0', 0.35)) } })); yield
  // Thin lace that lies on the pool below the foam.
  q.net = [0, 1].map((k) => layer(-76, -8, 152, 40, (g) => { const d = rng(41 + k); for (let i = 0; i < 46; i++) { const a = Math.PI * (0.04 + 0.92 * d()), e = 0.5 + 0.5 * d() ** 0.7, x = Math.cos(a) * 72 * e, y = Math.sin(a) * 25 * e, w = (3 + d() * 6) * (1.2 - e * 0.5), t = d() * TAU, L: number[][] = []; for (let j = 0; j <= 9; j++) { const b = t + (j / 9) * (2.4 + d()); L.push([x + Math.cos(b) * w, y + Math.sin(b) * w * 0.38]) } ribbon(g, L, (v) => (1.5 - e) * 1.3 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), fade('#ffffff', 0.85 * (1.25 - e))) } }))
  // A glint is a short flat stroke, or two.
  q.glint = [0, 1, 2].map((k) => layer(-8, -3, 16, 6, (g) => { const d = rng(k + 3); for (let i = 0; i <= k % 2 + 1; i++) { const w = 5.4 - i * 2, y = i * 1.7 - 1, x = (d() - 0.5) * 3; ribbon(g, [[x - w, y], [x, y - 0.25], [x + w, y]], (v) => 1.25 * Math.sin(Math.PI * v), '#fffdf0') } }))
  // Strokes of light and of depth, that the brook carries.
  q.run = [['#a8ece2', 26, 2.2, 0.62], ['#ffffff', 19, 1.6, 0.8], ['#164f86', 24, 3, 0.34], ['#c9f4ea', 13, 1.5, 0.8]].map(([c, l, w, a]: any, k) => layer(-l / 2 - 2, -5, l + 4, 10, (g) => { ribbon(g, curve([[-l / 2, k & 1 ? 1 : -1], [0, 0.4], [l / 2, k & 1 ? -1 : 0.6]], false, 6), (v) => w * Math.sin(Math.PI * v), fade(c, a)); if (k < 2) ribbon(g, [[-l * 0.1, 3], [l * 0.12, 2.8], [l * 0.34, 3.1]], (v) => w * 0.6 * Math.sin(Math.PI * v), fade(c, a * 0.8)) })); yield
  // Rings that open over the pool: five broken ones; the page lets them grow.
  q.ring = []; for (let k = 0; k < 5; k++) q.ring.push(layer(-104, -46, 208, 92, (g) => { let on: number[][] = []; const end = () => { if (on.length > 5) ribbon(g, on, (v) => 3.1 * Math.sin(Math.PI * v) ** 0.8, fade('#f2fffc', 0.95)); on = [] }; for (let j = 0; j <= 150; j++) { const a = (j / 150) * TAU, z = 1 + 0.05 * Math.sin(a * 5 + k * 2) + 0.03 * Math.sin(a * 9 + k), p = [Math.cos(a) * 96 * z, Math.sin(a) * 41 * z]; vn(a * 2.4 + k * 7, k, 3) > 0.5 ? on.push(p) : end() } end() })); yield
  q.mist = layer(-40, -28, 80, 56, (g) => { glow(g, 0, 0, 40, 27, '#f2ffff', 0.6); glow(g, -8, 4, 24, 15, '#ffffff', 0.35) })
  q.bow = layer(-74, -74, 148, 92, (g) => { const c = ['#f28a8a', '#f7bd7e', '#fbeb9a', '#a6e0a0', '#8cc6f0', '#b9a2ec']; g.lineWidth = 2.6; c.forEach((h, i) => { g.strokeStyle = fade(h, 0.6); g.beginPath(); g.arc(0, 0, 68 - i * 2.5, Math.PI * 1.02, Math.PI * 1.98); g.stroke() }); g.globalCompositeOperation = 'destination-in'; g.fillStyle = lin(g, -74, 0, 74, 0, [[0, 'rgba(0,0,0,0)'], [0.3, 'rgba(0,0,0,.5)'], [0.72, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,.6)']]); g.fillRect(-74, -74, 148, 92); g.fillStyle = lin(g, 0, -70, 0, 8, [[0, 'rgba(0,0,0,1)'], [0.7, 'rgba(0,0,0,.7)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-74, -74, 148, 92) })
  q.beam = layer(0, 0, 260, 330, (g) => { for (const [x, w0, w1, a] of [[10, 26, 60, 0.3], [62, 12, 34, 0.22], [96, 34, 78, 0.26], [150, 10, 26, 0.18]]) poly(g, [[x + 4, 0], [x + 4 + w0, 0], [x + 70 + w1 * 0.8, 330], [x + 70, 330]], lin(g, 0, 0, 0, 330, [[0, fade('#fff4c2', 0)], [0.24, fade('#fff4c2', a * 0.75)], [0.6, fade('#fff0b8', a * 0.5)], [1, fade('#fff0b8', 0)]])) }, 0.5)
  q.drop = layer(-2, -3, 4, 6, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, 0.9, 1.7, 0, 0, TAU); g.fill() })
  q.spark = layer(-7, -7, 14, 14, (g) => { glow(g, 0, 0, 7, 7, '#fffbe0', 0.5); g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 1 : 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) } g.fill() })
  for (const k in q) for (const [i, p] of (Array.isArray(q[k]) ? q[k] : [q[k]]).entries()) { p.id = `water:${k}:${i}`; p.most = 4 }
  S = q; yield
}
/** One of the pictures of it, by its name. */
export const waterPic = (k: string, i: number): Pic => { if (!S) for (const _ of makeWater()) void _; const q = (S as any)[k]; return Array.isArray(q) ? q[i] : q }
const BANDS = 26, SPAN = 178
/** How long the water falls, in seconds: from its height, as anything that falls. y = H (t / T)². So in equal times it goes 1, 3, 5, 7. */
const FALLS = 1.81
/** Art px for one world px, as the page paints now. */
export const grain = { a: A, o: 0 }
/** Falling water: one law and one clock for all its strands. Equal pieces of the strip are equal times; the way they cover grows. */
export function fall(g: G, t: number, fine = true, x = FALL.x, y0 = FALL.top, y1 = FALL.foot, w0 = FALL.w0, w1 = FALL.w1) {
  if (!S) return
  if (x === FALL.x) layIn(g, S.veil, 0, 0)
  // From near the pieces are smaller: a strand that widens must not go down in steps.
  const n = fine ? (brushes.at ? BANDS * 3 : BANDS) : 15, H = y1 - y0, snap = (y: number) => Math.round((y - grain.o) * grain.a) / grain.a + grain.o
  for (const [c, a] of [[x === FALL.x ? S.body : S.back, 0], [S.lace, 0.4]] as const) { const near = brushes.whole?.(c, 4), pic = near?.c ?? c.c, k = near?.a ?? A; for (let i = n * 0.12 | 0; i < n; i++) {
    const u = i / n, ya = snap(y0 + H * u * u), yb = snap(y0 + H * ((i + 1) / n) ** 2), w = lerp(w0, w1, u ** 1.2), o = Math.round(((((u * SPAN - ((t * SPAN) / FALLS + a * SH)) % SH) + SH) % SH) * k) / k
    if (yb > ya && yb > PIECE.y0 && ya < PIECE.y1) g.drawImage(pic, 0, o * k, SW * k, (SPAN / n) * k, x - w / 2, ya, w, yb - ya)
  } }
  if (x === FALL.x) { layIn(g, S.lip, 0, 0); layIn(g, S.foot[((t * 7) | 0) % 2], 0, 0) }
}
/** At the way in behind the fall: drops from the stone over it, that burst where they fall, and light that runs over the wet stones, always inwards. In calm mode it only lies there. */
export function door(g: G, t: number, still: boolean, eve: number) { if (!S || !inPiece(...WAYIN)) return
  g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'screen'; if (inPiece(...WET)) for (let i = 0; i < 4; i++) { const P = DOOR[i], u = still ? 0.55 : (t * (0.2 + 0.03 * i) + i * 0.31) % 1, h = still ? 0.9 : Math.sin(Math.PI * u) ** 0.6, n = P.length - 1, a = u * 1.25 - 0.25; for (const [w, k, c] of [[3.4, 0.26, '#4fd0e4'], [1, 0.85, '#e6fffb']] as [number, number, string][]) { const L: number[][] = []; g.globalAlpha = h * k * (1 - 0.25 * eve); for (let j = 0; j <= 14; j++) { const v = Math.max(0, Math.min(1, a + (j / 14) * 0.34)) * n, m = Math.min(n - 1, Math.floor(v)), f = v - m; L.push([P[m][0] + (P[m + 1][0] - P[m][0]) * f, P[m][1] + (P[m + 1][1] - P[m][1]) * f + 1.5 * Math.sin(v * 2.6 + i * 2 + (still ? 0 : t * 0.8))]) } if (reachesIn(L, 3)) ribbon(g, L, (v) => w * 1.25 * Math.sin(Math.PI * clamp(v * 0.94 + 0.03)) ** 0.7, c) } } g.globalCompositeOperation = 'source-over'
  if (!still) for (const [x, y0, y1, T, o] of DROPS) { const v = (t + o) % T, s = 0.5 * 324 * 0.8 * v * v, y = y0 + s; if (y < y1) { g.globalAlpha = 0.95; g.drawImage(S.drop.c, x - 1.3, y - 2, 2.6, 4) } else { const q = v - Math.sqrt((y1 - y0) / 129.6); if (q < 0.45) burst(g, x, y1, q) } } g.restore() }
/** A drop on wet stone makes no ring: it goes apart into small ones, that fall as it fell. */
export const burst = (g: G, x: number, y: number, q: number) => { g.globalAlpha = Math.min(1, 3 * (1 - q / 0.45)); g.fillStyle = '#f1fffc'; g.beginPath(); for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + x, X = x + Math.cos(a) * 21 * q, Y = y + Math.sin(a) * 8 * q - Math.max(0, (24 + 9 * (j % 3)) * q - 130 * q * q), r = 0.62 - 0.16 * (j % 3); g.moveTo(X + r, Y); g.arc(X, Y, r, 0, TAU) } g.fill(); g.globalAlpha = 1 }
const DOOR = [[[446, 434], [428, 424], [410, 414], [396, 408], [384, 402]], [[436, 431], [418, 422], [402, 414], [388, 405]], [[426, 418], [410, 410], [394, 406], [380, 400]], [[414, 420], [400, 413], [386, 407], [374, 401]]], DROPS = [[388, 333, 409, 2.3, 0], [373, 318, 405, 3.1, 1.2], [397, 345, 412, 2.9, 2.2], [381, 314, 403, 4.3, 3]]
/** So far reach the drops and the light at the way in; and the light alone. */
const WAYIN = [360, 308, 456, 446] as const, WET = [364, 390, 456, 446] as const
export const foam = (g: G, x: number, y: number, t: number, k = 1, h = 1) => { if (!S) return; const p = S.foam[((t * 10) | 0) % 12]; if (inPiece(x + p.x * k, y + p.y * k * h, x + (p.x + p.w) * k, y + (p.y + p.h) * k * h)) lay(g, p, x, y, k, k * h) }
export function mist(g: G, x: number, y: number, t: number, wind: number, a = 1) { if (!S || !inPiece(x - 160, y - 130, x + 180, y + 70)) return; const m = S.mist; for (let i = 0; i < 5; i++) { const u = (t * 0.17 + i * 0.2) % 1, s = ((i * 0.382) % 1) * 2 - 1, k = 0.7 + u * 0.9; g.globalAlpha = Math.sin(Math.PI * u) * 0.62 * a; g.drawImage(m.c, x + s * 40 + wind * 26 * u + m.x * k, y - u * 40 + m.y * k, m.w * k, m.h * k) } g.globalAlpha = 1 }
/** Drops that are thrown up, each on its own bow: they rise and fall by the same law as the water. */
export function spray(g: G, x: number, y: number, t: number, wind: number) { if (!S || !inPiece(x - 80, y - 44, x + 86, y + 16)) return; for (let i = 0; i < 9; i++) { const v = t * (1.05 + (i % 3) * 0.13) + i * 0.618, u = v % 1, k = Math.floor(v), s = (((i * 0.382 + k * 0.7549) % 1) * 2 - 1), up = 16 + 22 * ((k * 0.618 + i * 0.27) % 1), z = 2.2 + 1.6 * ((i * 0.43) % 1); g.globalAlpha = Math.min(1, 3 * (1 - u)); g.drawImage(S.drop.c, x + s * 44 + (s * 22 + wind * 14) * u, y - 4 * up * u * (1 - u) + 8 * u, z, z * 1.4) } g.globalAlpha = 1 }
/** What goes out from the foot of the fall: lace that drifts and thins, and flat arcs that widen and melt. */
export function rings(g: G, t: number) {
  if (!S) return; const x = FALL.x
  for (let i = 0; i < 2; i++) { const u = (t / (2.5 * FALLS) + i / 2) % 1, k = 0.72 + 0.5 * u; g.globalAlpha = Math.sin(Math.PI * u) * 0.6; const p = S.net[i]; layIn(g, p, x, 416 + 7 * u, k) }
  for (let i = 0; i < 3; i++) { const u = (t / (3 * FALLS) + i / 3) % 1, k = lerp(0.56, 1.14, u); g.globalAlpha = Math.min(1, u * 5) * (1 - u) ** 1.2 * 0.95; const p = S.arc[i]; layIn(g, p, x + 1, 417 + 8 * u, k) }
  g.globalAlpha = 1
}
export const glint = (g: G, x: number, y: number, a: number) => { if (S && a > 0.05) { const p = S.glint[(Math.abs(x * 7) | 0) % 3], k = 0.6 + 0.5 * a; g.globalAlpha = Math.min(1, a * 1.1); layIn(g, p, x, y, k); g.globalAlpha = 1 } }
/** One ring where something touches the water. */
export function ripple(g: G, x: number, y: number, u: number) { if (!S) return; const p = S.ring[1], k = 0.08 + 0.2 * u; g.globalAlpha = (1 - u) * 0.9; lay(g, p, x, y, k); g.globalAlpha = 1 }
export const rainbow = (g: G, a: number) => { if (S && a > 0.02) { g.globalAlpha = a; layIn(g, S.bow, 352, 424); g.globalAlpha = 1 } }
export const beam = (g: G, x: number, y: number, a: number) => { if (S && a > 0.02) { g.globalAlpha = a; layIn(g, S.beam, x, y); g.globalAlpha = 1 } }
export const spark = (g: G, x: number, y: number, r: number, a: number) => { if (S && a > 0.02) { g.globalAlpha = Math.min(1, a); g.drawImage(S.spark.c, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1 } }
/** Whether a line, so wide to each side, comes into the piece that is painted now. */
const reachesIn = (L: number[][], w: number) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of L) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y) } return inPiece(a - w, b - w, c + w, d + w) }
/** Small strokes of light that the brook carries; over them, at any time, not more than four long lines that follow its bends. */
export function current(g: G, t: number, y0: number, y1: number, fine: boolean) {
  if (!S) return
  for (const c of [brook, upper]) {
    if (c[0][1] > y1 || c[c.length - 1][1] < y0) continue
    const up = c === upper, r = rng(up ? 9 : 4), N = c.length, at = (f: number, side: number, i: number) => { const q = Math.min(N - 2, Math.max(0, f | 0)), e = f - q, s = c[q], s2 = c[q + 1], dx = s2[0] - s[0], dy = s2[1] - s[1], l = Math.hypot(dx, dy) || 1, d = side * lerp(s[2], s2[2], e) + Math.sin(f * 0.8 + i) * 0.8; return [s[0] + dx * e - (dy / l) * d, s[1] + dy * e + (dx / l) * d, dx / l, dy / l] }
    const m = g.getTransform()
    for (let i = 0; i < (up ? 7 : fine ? 30 : 16); i++) {
      const side = (r() * 2 - 1) * 0.86, ph = r(), v = 0.04 * (1.25 - 0.5 * Math.abs(side)) * (up ? 3 : 1), z = 0.7 + r() * 0.5, k = (r() * 4) | 0, u = (ph + t * v) % 1, p = at(u * (N - 1), side, i); if (p[1] < y0 - 14 || p[1] > y1 + 14 || p[0] < PIECE.x0 - 20 || p[0] > PIECE.x1 + 20 || (up && p[1] < 30)) continue
      const s = S.run[k]; g.globalAlpha = Math.min(1, u * 14, (1 - u) * 14) * clamp(0.55 + 0.45 * Math.sin(t * 0.9 + i * 2.4) + 0.2); g.transform(p[2], p[3], -p[3], p[2], p[0], p[1]); lay(g, s, 0, 0, z); g.setTransform(m)
    }
    g.globalAlpha = 1
    for (let i = 0; i < (up ? 1 : 4); i++) {
      const side = [0.3, -0.42, 0.05, -0.12][i], len = 0.13, u = ((t * 0.05 * (up ? 3 : 1) + i * 0.29) % 1) * (1 + len) - len, a = Math.max(up ? N * 0.32 : 0, u * (N - 1)), b = Math.min(N - 1, (u + len) * (N - 1)); if (b - a < 1.2) continue
      if (c[b | 0][1] < y0 - 10 || c[a | 0][1] > y1 + 10) continue
      const p: number[][] = []; for (let j = 0; j <= 14; j++) p.push(at(lerp(a, b, j / 14), side, i)); if (reachesIn(p, 2)) ribbon(g, p, (q) => 1.5 * Math.sin(Math.PI * q) ** 1.3, fade('#ffffff', 0.72))
    }
  }
  whirl(g, t, y0, y1)
}
/** Behind the stone on the right the water turns, now to the left and now to the right; each whirl goes down the brook, widens and fades. */
const TURN = brook.findIndex((p) => p[1] > EDDY[1] + 7)
function whirl(g: G, t: number, y0: number, y1: number) {
  if (EDDY[1] + 90 < y0 || EDDY[1] - 10 > y1) return
  const P = 1.9; for (let i = 0; i < 3; i++) { const n = Math.floor(t / P) - i, u = (t / P - n) / 3.2; if (u > 1) continue; const s = n & 1 ? 1 : -1, c = brook[Math.min(brook.length - 1, TURN + ((u * 11) | 0))], n2 = brook[Math.min(brook.length - 1, TURN + ((u * 11) | 0) + 1)], e = (u * 11) % 1, x = lerp(EDDY[0], lerp(c[0], n2[0], e), Math.min(1, u * 2)) + s * 5.5, y = lerp(c[1], n2[1], e) + 1, R = 3.2 + 4.6 * u, L: number[][] = []; for (let j = 0; j <= 20; j++) { const a = s * (j * 0.42 + t * 2.6), q = R * (0.16 + 0.84 * (j / 20)); L.push([x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q * 0.62]) } if (reachesIn(L, 2)) ribbon(g, L, (v) => 1.5 * Math.sin(Math.PI * clamp(v * 0.92 + 0.06)), fade('#f4fffb', 0.85 * Math.min(1, u * 6) * (1 - u))) }
}
