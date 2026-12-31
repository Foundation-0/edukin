/** The paintbox: numbers, dice, colours, and shapes with a brushed or a leafy edge. World px everywhere; art is 2 px to one. */
export const TAU = Math.PI * 2, A = 2
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const cell = (x: number, y: number, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
// Soft noise is read from a table that comes round again after 64 cells: many times quicker than dice.
const NT = new Float32Array(64 * 64 * 8)
for (let s = 0; s < 8; s++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) NT[(s * 64 + y) * 64 + x] = cell(x, y, s + 90)
export const vn = (x: number, y: number, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
  const o = ((s & 7) * 64) * 64, dx = (s * 13) & 63, a = o + ((j + dx) & 63) * 64, b = o + ((j + dx + 1) & 63) * 64, p = (i + dx) & 63, q = (p + 1) & 63
  return lerp(lerp(NT[a + p], NT[a + q], u), lerp(NT[b + p], NT[b + q], u), v)
}
export const fbm = (x: number, y: number, s = 0) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s + 1) * 0.3 + vn(x * 4.3, y * 4.3, s + 2) * 0.15
const cache = new Map<string, number[]>()
export const rgb = (h: string) => { let v = cache.get(h); if (!v) { const n = parseInt(h.slice(1, 7), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; cache.set(h, v) } return v }
const hexOf = (r: number, g: number, b: number) => '#' + ((1 << 24) | (Math.round(clamp(r, 0, 255)) << 16) | (Math.round(clamp(g, 0, 255)) << 8) | Math.round(clamp(b, 0, 255))).toString(16).slice(1)
export const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); t = clamp(t); return hexOf(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)) }
export const ramp = (list: string[], t: number) => { t = clamp(t) * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(t)); return mix(list[i], list[i + 1], t - i) }
export const fade = (h: string, a: number) => { const p = rgb(h); return `rgba(${p[0]},${p[1]},${p[2]},${a})` }
export const word = (h: string) => { const p = rgb(h); return ((255 << 24) | (p[2] << 16) | (p[1] << 8) | p[0]) >>> 0 }
/** 256 colours of a ramp as words. `hard` 0..1: how much the tones keep to themselves, like laid paint. */
export const words = (pal: string[], hard = 0.6) => Uint32Array.from({ length: 256 }, (_, i) => { const n = pal.length - 1, t = (i / 255) * n, a = Math.min(n - 1, Math.floor(t)), f = t - a, w = 0.5 - 0.5 * hard * 0.92, u = sm(0.5 - w, 0.5 + w, f); return word(mix(pal[a], pal[a + 1], u)) })
export const blend = (a: number, b: number, t: number) => { const s = 1 - t; return ((255 << 24) | (Math.round(((a >> 16) & 255) * s + ((b >> 16) & 255) * t) << 16) | (Math.round(((a >> 8) & 255) * s + ((b >> 8) & 255) * t) << 8) | Math.round((a & 255) * s + (b & 255) * t)) >>> 0 }

export type G = CanvasRenderingContext2D
export const mem = { px: 0 }
export function canvas(w: number, h: number) { const W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h)), c = typeof document === 'undefined' ? (new OffscreenCanvas(W, H) as unknown as HTMLCanvasElement) : document.createElement('canvas'); c.width = W; c.height = H; mem.px += c.width * c.height; return c }
export interface Pic { c: HTMLCanvasElement; x: number; y: number; w: number; h: number; /** how it was painted, so that it can be painted once more and finer (closer.ts) */ fn?: (g: G) => void; /** so many points to a step of the world */ s?: number; /** and never more than so many, however near one is: what is soft or quick needs none */ most?: number; /** and what goes round is as fine as this where there is room for all of it */ best?: number; /** it is painted in one piece, and laid only when all these are there; null: not now */ round?: () => Pic[] | null; /** by this name the helper beside the page knows it too */ id?: string }
/** The finer brush (closer.ts). `dry`: a picture that is laid is painted right there, by its strokes. `bare`: nothing is painted beforehand, one only learns how (in the helper beside the page). `at`: so fine is what is being painted now; 0: as always. `lay`: it lays a finer one of this picture, and says whether it has done so. */
export const brushes: { dry: boolean; bare: boolean; at: number; lay: ((g: G, p: Pic, x: number, y: number, kx: number, ky: number) => boolean) | null; /** a finer one of the whole picture, if it is there: for whoever takes pieces out of it. */ whole: ((p: Pic, most: number, /** false: take what there is, and send for nothing */ ask?: boolean) => { c: CanvasImageSource; a: number } | null) | null; /** The pictures of something that goes round slowly: all are sent for, and as long as only some of them are there, this is the one that is shown; -1: all are there, or none. */ round: ((L: Pic[]) => number) | null } = { dry: false, bare: false, at: 0, lay: null, whole: null, round: null }
/** Is this the finer brush? Then a painter adds what only those see who come close: the rib of a leaf, the light along a blade. */
export const closely = () => brushes.dry && brushes.at > 2
/** A ready picture that covers x..x+w, y..y+h of its own space. */
export function layer(x: number, y: number, w: number, h: number, fn: (g: G) => void, s = A): Pic { if (brushes.bare) return { c: null as unknown as HTMLCanvasElement, x, y, w: Math.ceil(w * s) / s, h: Math.ceil(h * s) / s, fn, s }; const c = canvas(w * s, h * s), g = c.getContext('2d')!, was = brushes.dry; brushes.dry = false; g.setTransform(s, 0, 0, s, -x * s, -y * s); g.lineCap = g.lineJoin = 'round'; fn(g); brushes.dry = was; return { c, x, y, w: c.width / s, h: c.height / s, fn, s } }
/** The piece of the picture that is painted now, in places of the map: what does not reach into it is not laid at all. `inPiece` asks for a box. */
export const PIECE = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 }
/** Where grass is only cut out of somebody: whoever it can touch, [x0, y0, x1, y1]. A blade that touches nobody is not laid. Empty: every blade counts. */
export const AIMS: [number, number, number, number][] = []
export const inPiece = (x0: number, y0: number, x1: number, y1: number) => x1 > PIECE.x0 && x0 < PIECE.x1 && y1 > PIECE.y0 && y0 < PIECE.y1
/** The same for a picture that lies at (x, y), k times as large. */
const picIn = (l: Pic, x: number, y: number, k = 1) => inPiece(x + l.x * k, y + l.y * k, x + (l.x + l.w) * k, y + (l.y + l.h) * k)
export const layIn = (g: G, l: Pic, x: number, y: number, k = 1) => { if (picIn(l, x, y, k)) lay(g, l, x, y, k) }
export const put = (g: G, l: Pic, x = 0, y = 0) => lay(g, l, x, y)
/** The same, `kx` times as wide and `ky` times as high. */
export const lay = (g: G, l: Pic, x: number, y: number, kx = 1, ky = kx) => { if (brushes.dry && l.fn) { g.save(); g.translate(x, y); g.scale(kx, ky); l.fn(g); g.restore() } else if (!brushes.lay || !brushes.at || !brushes.lay(g, l, x, y, kx, ky)) g.drawImage(l.c, x + l.x * kx, y + l.y * ky, l.w * kx, l.h * ky) }

/** Places made into a fine smooth line. */
export function curve(p: number[][], closed = false, n = 8) {
  const N = p.length, out: number[][] = [], at = (i: number) => (closed ? p[(i + N) % N] : p[clamp(i, 0, N - 1)])
  for (let i = 0; i < (closed ? N : N - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t, f = (k: number) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); out.push(b.length > 2 ? [f(0), f(1), f(2)] : [f(0), f(1)]) } }
  if (!closed) out.push(p[N - 1].slice())
  return out
}
export const trace = (g: G, p: number[][], closed = true) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); if (closed) g.closePath() }
export const poly = (g: G, p: number[][], fill: string | CanvasGradient) => { trace(g, p); g.fillStyle = fill; g.fill() }
/** A stroke that swells and tapers. */
export function ribbon(g: G, pts: number[][], w: number | ((t: number) => number), fill?: string) {
  const f = typeof w === 'function' ? w : (t: number) => w * Math.sin(Math.PI * clamp(t * 0.96 + 0.02)) ** 0.7, n = pts.length, R: number[][] = []
  g.beginPath()
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, v = f(i / (n - 1)) / 2, x = pts[i][0], y = pts[i][1]; i ? g.lineTo(x - (dy / l) * v, y + (dx / l) * v) : g.moveTo(x - (dy / l) * v, y + (dx / l) * v); R.push([x + (dy / l) * v, y - (dx / l) * v]) }
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill() }
}
/** Light or shade without an edge. */
export function glow(g: G, x: number, y: number, rx: number, ry: number, col: string, a: number, mode: GlobalCompositeOperation = 'source-over') { g.save(); /* Where shapes are only cut out, light covers as much as it lies there. */ if (g.globalCompositeOperation !== 'destination-out') g.globalCompositeOperation = mode; g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [s, v] of [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]]) q.addColorStop(s, fade(col, a * v)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore() }
/** One pointed leaf is added to the path. */
const leafTo = (g: G, x: number, y: number, l: number, w: number, a: number) => { const c = Math.cos(a), s = Math.sin(a), tx = x + c * l, ty = y + s * l, mx = x + c * l * 0.42, my = y + s * l * 0.42; g.moveTo(x, y); g.quadraticCurveTo(mx - s * w, my + c * w, tx, ty); g.quadraticCurveTo(mx + s * w, my - c * w, x, y) }
/** A heap in ONE tone whose edge is made of leaves: the single thing that crowns, bushes and moss are painted with. */
export function leafy(g: G, x: number, y: number, rx: number, ry: number, leaf: number, col: string, r: () => number, o: { from?: number; to?: number; flat?: number; dens?: number; droop?: number } = {}) {
  const per = TAU * Math.sqrt((rx * rx + ry * ry) / 2), n = Math.max(7, Math.round((per / leaf) * 1.55 * (o.dens ?? 1))), k = r() * TAU, wob = (a: number) => 1 + 0.09 * Math.sin(a * 3 + k) + 0.06 * Math.sin(a * 5 + k * 2)
  const q = (a: number) => { const w = wob(a), s = Math.sin(a); return [x + Math.cos(a) * rx * w, y + s * ry * w * (s > 0 ? 1 - (o.flat ?? 0) : 1)] }
  g.beginPath()
  for (let i = 0; i <= 26; i++) { const p = q((i / 26) * TAU), X = x + (p[0] - x) * 0.93, Y = y + (p[1] - y) * 0.93; i ? g.lineTo(X, Y) : g.moveTo(X, Y) }
  g.closePath(); const L: number[][] = []
  for (let i = 0; i < n; i++) { const a = ((i + r() * 0.7) / n) * TAU; if (o.from !== undefined && !(((a - o.from) % TAU + TAU) % TAU < o.to! - o.from)) continue; const p = q(a), l = leaf * (0.75 + r() * 0.55), e = o.droop ?? 0, b = (e ? Math.atan2(Math.sin(a) * (1 - e) + e * 1.05, Math.cos(a)) : a) + (r() - 0.5) * (1.5 - 0.7 * e) + 0.2 * (1 - e); leafTo(g, x + (p[0] - x) * 0.88, y + (p[1] - y) * 0.88, l, l * 0.36, b); L.push([x + (p[0] - x) * 0.88, y + (p[1] - y) * 0.88, l, b]) }
  g.fillStyle = col; g.fill(); if (closely()) { inner1(g, x, y, rx * 0.86, ry * 0.86 * (1 - (o.flat ?? 0) * 0.4), leaf, col); ribs(g, L, col) }
}
export const leaves = (g: G, list: number[][], col: string) => { g.beginPath(); for (const [x, y, l, a] of list) leafTo(g, x, y, l, l * 0.36, a); g.fillStyle = col; g.fill(); if (closely()) ribs(g, list, col) }
/** From near: each leaf has a rib with light on one side, and a few veins that go out from it. */
function ribs(g: G, list: number[][], col: string) {
  g.lineCap = 'round'; g.lineWidth = 0.11; g.strokeStyle = mix(col, '#0f3a44', 0.24); g.beginPath()
  for (const [x, y, l, a] of list) { if (l < 2.6) continue; const c = Math.cos(a), s = Math.sin(a); for (const u of [0.26, 0.42, 0.58]) for (const d of [-1, 1]) { const w = d * 0.12 * (1.1 - u); g.moveTo(x + c * u * l, y + s * u * l); g.lineTo(x + (c * (u + 0.14) - s * w) * l, y + (s * (u + 0.14) + c * w) * l) } } g.stroke()
  g.lineWidth = 0.17; g.strokeStyle = mix(col, '#fdf6b8', 0.3); g.beginPath()
  for (const [x, y, l, a] of list) { if (l < 2) continue; const c = Math.cos(a), s = Math.sin(a); g.moveTo(x + c * l * 0.12, y + s * l * 0.12); g.lineTo(x + c * l * 0.88, y + s * l * 0.88) } g.stroke()
}
/** And within a heap of leaves, where from afar there is one tone, single leaves lie on each other, a little lighter and a little darker. */
function inner1(g: G, x: number, y: number, rx: number, ry: number, leaf: number, col: string) {
  const n = Math.min(260, Math.round((rx * ry * 2.6) / (leaf * leaf * 0.36))); if (n < 4) return; const at = (i: number, s: number) => cell(i, Math.round(x * 7 + y * 13), s)
  for (const [c, k] of [[mix(col, '#0f3a44', 0.1), 0], [mix(col, '#f4f2a0', 0.1), 1]] as const) { const L: number[][] = []; for (let i = k; i < n; i += 2) { const a = at(i, 1) * TAU, q = 0.88 * Math.sqrt(at(i, 2)); L.push([x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, leaf * (0.55 + 0.35 * at(i, 3)), Math.PI / 2 - Math.cos(a) * 0.9 + (at(i, 4) - 0.5) * 1.5]) } g.beginPath(); for (const [X, Y, l, a] of L) leafTo(g, X, Y, l, l * 0.36, a); g.fillStyle = c; g.fill(); ribs(g, L, c) }
}
/** Grass: blades that spring from one root and bow over. */
export function tuft(g: G, x: number, y: number, h: number, n: number, seed: number, pal: string[], bend = 0, spread = 1) {
  const r = rng(seed * 131 + 17)
  for (let i = 0; i < n; i++) { const u = (n > 1 ? i / (n - 1) : 0.5) * 2 - 1, l = h * (0.62 + 0.38 * r()) * (1 - 0.25 * Math.abs(u)), b = u * 0.55 * spread + bend + (r() - 0.5) * 0.2, x0 = x + u * h * 0.17 * spread, tx = x0 + b * l, ty = y - l * (1 - 0.18 * Math.abs(b)), w = h * 0.055 + 0.3, d = Math.min(1.2, l * 0.16), v = y + (i % 3) * 0.35; /* Each comes narrow out of the ground, and none stands on one line with the next. */ g.beginPath(); g.moveTo(x0 - w * 0.3, v + 0.2); g.quadraticCurveTo(x0 - w * 1.05, v - d * 0.4, x0 - w, v - d); g.quadraticCurveTo(x0 + b * l * 0.18 - w, y - l * 0.62, tx, ty); g.quadraticCurveTo(x0 + b * l * 0.3 + w, y - l * 0.52, x0 + w, v - d); g.quadraticCurveTo(x0 + w * 1.05, v - d * 0.4, x0 + w * 0.3, v + 0.2); g.closePath(); g.fillStyle = ramp(pal, clamp(0.3 + 0.7 * r())); g.fill() }
}
export function flower(g: G, x: number, y: number, r: number, col: string, a = 0, eye = '#ffe27a') { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 5; i++) { const q = a + (i / 5) * TAU, X = x + Math.cos(q) * r * 0.62, Y = y + Math.sin(q) * r * 0.55; g.moveTo(X + r * 0.55, Y); g.ellipse(X, Y, r * 0.55, r * 0.46, q, 0, TAU) } g.fill(); g.fillStyle = eye; g.beginPath(); g.arc(x, y, r * 0.32, 0, TAU); g.fill() }
export const SHADES = {
  oak: ['#1a4448', '#23604e', '#3a8250', '#6bab4e', '#abd05c', '#e9ef96'],
  lime: ['#235a4c', '#33794c', '#58a04b', '#93c653', '#cfe46e', '#fbf7b2'],
  warm: ['#2c5444', '#467447', '#739a48', '#aebf50', '#e0da6e', '#fdf1ac'],
  cool: ['#143a44', '#1d5552', '#30755a', '#539760', '#8fbd6e', '#d3e298'],
  pine: ['#12363f', '#1b504e', '#2b6c58', '#498b60', '#83b06e', '#cadb92'],
  spruce: ['#10313e', '#174648', '#235f54', '#38785d', '#669a69', '#aec788'],
  birch: ['#3b6d50', '#5b8d4e', '#8ab254', '#badb62', '#e3ea8a', '#fefac6'],
  far: ['#4b8480', '#5f9988', '#7cb18e', '#a0c898', '#c6dfa8', '#e8f2c4'],
}
/** One great cluster of a crown: shade, middle, light and a crest, each in one tone; leaves are seen only where they meet. */
export function cluster(g: G, x: number, y: number, rx: number, ry: number, pal: string[], seed: number, tone = 0, leaf = 6, flat = 0.25) {
  const r = rng(seed * 991 + 7), T = (t: number) => ramp(pal, clamp(t + tone))
  leafy(g, x, y, rx, ry, leaf, T(0.2), r, { flat, droop: 0.3, dens: 0.9 })
  leafy(g, x + rx * 0.12, y + ry * 0.42, rx * 0.74, ry * 0.42, leaf * 0.8, T(0.08), r, { flat, droop: 0.5 })
  // Light comes from the upper left: it lies on the cluster in two or three smaller heaps, not in rings.
  const heap = (dx: number, dy: number, w: number, h: number, t: number, l: number) => leafy(g, x + rx * dx, y + ry * dy, rx * w, ry * h, leaf * l, T(t), r, { flat: 0.15, droop: 0.42, dens: 1.1 })
  heap(-0.1, -0.12, 0.82, 0.76, 0.36, 0.85)
  heap(0.3 + 0.1 * r(), -0.2, 0.4, 0.42, 0.47, 0.72); heap(-0.28 - 0.1 * r(), 0.02, 0.46, 0.44, 0.5, 0.72); heap(-0.08, -0.46, 0.5, 0.36, 0.56, 0.72)
  heap(-0.36, -0.12, 0.26, 0.24, 0.66, 0.62); heap(-0.16, -0.6, 0.3, 0.2, 0.71, 0.62)
  // A few leaves on their own, on each side of the borders.
  const some = (n: number, a0: number, a1: number, q0: number, q1: number, t: number) => { const L: number[][] = []; for (let i = 0; i < n; i++) { const a = lerp(a0, a1, r()), q = lerp(q0, q1, r()); L.push([x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, leaf * (0.6 + r() * 0.3), Math.PI / 2 + Math.cos(a) * -0.9 + (r() - 0.5) * 1.7]) } leaves(g, L, T(t)) }
  some(Math.round(rx * 0.5), -0.5, 2.2, 0.45, 0.85, 0.36); some(Math.round(rx * 0.3), 2.2, 5.9, 0.4, 0.85, 0.52); some(Math.round(rx * 0.2), 3.4, 5.2, 0.4, 0.8, 0.8)
}
export const lin = (g: G, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [s, c] of stops) q.addColorStop(s, c); return q }

/**
 * On a slow phone the picture is coarser than what was painted beforehand, and to make it smaller anew in every turn costs more than all else. So a copy of the right size is kept.
 * `s`: points of the glass to one of the picture. Where the copy would not be smaller the thing itself comes back.
 */
const fitted = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
export const fitting = (c: HTMLCanvasElement, w: number, h: number, s: number): HTMLCanvasElement => { const cw = Math.round(w * s), ch = Math.round(h * s); if (cw < 2 || ch < 2 || cw > c.width * 0.8) return c; let q = fitted.get(c); if (!q || q.width !== cw || q.height !== ch) { q = canvas(cw, ch); const o = q.getContext('2d')!; o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, cw, ch); fitted.set(c, q) } return q }
