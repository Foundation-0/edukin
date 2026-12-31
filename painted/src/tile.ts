/** One tile of the ground, 128 world px wide, painted a little at a time. First what is reckoned, then what is put down by hand. */
import { A, SHADES, TAU, blend, cell, clamp, closely, curve, fade, flower, glow, G, lay, layer, leafy, lerp, mix, Pic, poly, put, ramp, ribbon, rng, sm, trace, tuft, vn, word, words } from './lib'
import { EDDY, inArch, deepIn, foot, frogStone, ledge, rim, shelfLow, shelfTop, step1, step2, stones, tall, tone, wayD, wet } from './place'
import { slateLut, mouth, stone, topE, midE, top2E, lowE } from './rock'
export const TILE = 128, PX = TILE * A
export const GRASS = ['#1c5450', '#2b7052', '#479150', '#7eb44e', '#b8d45c', '#eef090']
const HIGH = ['#3a7360', '#548f63', '#80ae62', '#b0ca6c', '#d9e088', '#f8f3b8']
const EARTH = ['#4a3f44', '#6b5648', '#947352', '#bd9763', '#dfbd82', '#f6dfa8']
const BED = ['#173f6c', '#1c5c8c', '#247fa8', '#43a6b8', '#86cfc4', '#cdeecb']
const low = words(GRASS, 0.55), high = words(HIGH, 0.55), earth = words(EARTH, 0.6), bed = words(BED, 0.42)
export const highRamp = HIGH

/** The brush, laid once: strokes in grey on a tile that comes round again. -0.5 .. 0.5. */
export const BN = 384
export const brush = new Float32Array(BN * BN)
/** Whoever asks first begins; whoever asks meanwhile goes on with the same work, and it is done once. */
let strokes: Generator<void> | null = null
export function* makeBrush(): Generator<void> { strokes ??= brushwork(); while (!strokes.next().done) yield }
function* brushwork(): Generator<void> {
  const r = rng(5), b = brush
  for (const [L, w, n, j, al] of [[70, 17, 900, 0.09, 0.9], [38, 9, 2600, 0.15, 0.7], [20, 4.5, 5200, 0.22, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const cx = r() * BN, cy = r() * BN, l = L * (0.6 + r() * 0.6), h = w * (0.6 + r() * 0.6), a = (r() - 0.5) * 0.3, v = (r() - 0.5) * 2 * j, k = r() * 60, ca = Math.cos(a), sa = Math.sin(a)
      for (let y = -h - 6; y <= h + 6; y++) for (let x = -l; x <= l; x++) {
        const u = (x * ca + y * sa) / l, t = (-x * sa + y * ca) / h, d = u * u + t * t; if (d > 1) continue
        // The ends of a stroke are dry: single hairs.
        const hair = NTn(t * 5 + k), e = Math.abs(u), c = e > 0.55 ? sm(hair, hair - 0.35, (e - 0.55) * 1.7) : 1; if (c <= 0) continue
        const q = (((cy + y) | 0) + BN) % BN * BN + (((cx + x) | 0) + BN) % BN; b[q] += (v * (0.85 + hair * 0.3) - b[q]) * c * al * (d > 0.8 ? 0.6 : 1)
      }
      if ((i & 63) === 63) yield
    }
  }
}
const NTn = (t: number) => vn(t, 3.3, 5)

/** Small things that many tiles share. */
let T: { low: Pic[][]; high: Pic[][]; peb: Pic[]; hang: Pic[][]; long: Pic[][] } | null = null
export function* makeStamps(): Generator<void> {
  const q: any = { low: [], high: [], peb: [], hang: [], long: [] }
  for (const [name, pal] of [['low', GRASS], ['high', HIGH]] as const) for (let k = 0; k < 8; k++) { const t = k / 7, R: Pic[] = []; for (let i = 0; i < 8; i++) R.push(layer(-7, -9, 14, 10, (g) => tuft(g, 0, 0, 3.4 + (i % 4) * 1.1, 4 + (i % 4), i * 7 + k, [ramp(pal, t - 0.12), ramp(pal, t + 0.05), ramp(pal, t + 0.18)], 0.16, 1.25))); q[name].push(R); yield }
  // Grass that hangs over an edge.
  for (let k = 0; k < 6; k++) { const t = 0.1 + k / 7, R: Pic[] = []; for (let i = 0; i < 6; i++) R.push(layer(-7, -7, 14, 18, (g) => { const r = rng(i * 9 + k); for (let j = 0; j < 9; j++) { const x = (r() - 0.5) * 11, l = 3 + r() * (i % 3 ? 5 : 9), d = (r() - 0.5) * 3; ribbon(g, curve([[x, -3 - r() * 2], [x + d * 0.4, l * 0.3], [x + d, l]], false, 5), (u) => 1.7 * (1 - u * 0.9) * (closely() ? Math.min(1, 0.12 + u * 3.4) : 1), ramp(HIGH, t + (r() - 0.62) * 0.34)) } })); q.hang.push(R); yield }
  // The high grass as it is seen lying under what moves.
  for (let k = 0; k < 7; k++) { const t = 0.16 + k * 0.115, R: Pic[] = []; for (let i = 0; i < 5; i++) R.push(layer(-12, -17, 30, 19, (g) => blades(g, 0, 0, 13, 7, i * 5 + k, t, 0.5))); q.long.push(R); yield }
  for (let i = 0; i < 14; i++) q.peb.push(layer(-7, -5, 14, 10, (g) => pebble(g, 0, 0, 1.6 + (i % 7) * 0.62, i, i % 5 === 0 ? 0.1 : 0)))
  T = q
}
/** One blade: narrow where it comes out of the ground, broad a little above it, and a tip that the wind lays over. */
const blade = (g: G, X: number, Y: number, wd: number, l: number, b: number, tx: number, ty: number) => {
  const h = Math.min(2.6, l * 0.2), d = 0.5; g.beginPath(); g.moveTo(X - wd * 0.32, Y + d); g.quadraticCurveTo(X - wd * 1.02, Y - h * 0.3, X - wd * 0.98 + b * l * 0.012, Y - h); g.quadraticCurveTo(X - wd * 0.8 + b * l * 0.12, Y - l * 0.62, tx, ty); g.quadraticCurveTo(X + wd + b * l * 0.32, Y - l * 0.5, X + wd * 0.98 + b * l * 0.03, Y - h); g.quadraticCurveTo(X + wd * 1.02, Y - h * 0.3, X + wd * 0.32, Y + d); g.quadraticCurveTo(X, Y + d + wd * 0.34, X - wd * 0.32, Y + d); g.closePath() }
/** How far such a bunch reaches to the left and to the right of its place. */
export const spread = (h: number, n: number, seed: number, lean: number, wide = 11): [number, number] => { const r = rng(seed * 57 + 3), wd = 0.75 + h * 0.035; let a = 0, b = 0; for (let i = 0; i < n; i++) { const X = (r() - 0.5) * wide; r(); const w = r(), k = r(), to = (lean * (0.75 + 0.5 * k) + (k - 0.5) * 0.3) * h * (0.66 + 0.4 * w); a = Math.min(a, X - wd * 1.1 + Math.min(0, to)); b = Math.max(b, X + wd * 1.1 + Math.max(0, to)) } return [a, b] }
/** Long blades that bow with the wind: the root dark, the back light. */
export function blades(g: G, x: number, y: number, h: number, n: number, seed: number, t: number, lean: number, wide = 11, pal = GRASS) {
  const r = rng(seed * 57 + 3), L = Array.from({ length: n }, () => [(r() - 0.5) * wide, r(), r(), r()]).sort((a, b) => a[1] - b[1])
  for (const [dx, v, w, k] of L) {
    const l = h * (0.66 + 0.4 * w), b = lean * (0.75 + 0.5 * k) + (k - 0.5) * 0.3, X = x + dx, Y = y - 1.6 + v * 2.4, tx = X + b * l, ty = Y - l * (1 - 0.3 * Math.min(1.2, b * b)), wd = 0.75 + h * 0.035
    blade(g, X, Y, wd, l, b, tx, ty)
    const q = clamp(t - 0.16 + 0.3 * v + (k > 0.8 ? 0.12 : 0)); g.fillStyle = ramp(pal, q); g.fill()
    if (closely()) { g.lineCap = 'round'; g.lineWidth = 0.2; g.strokeStyle = ramp(pal, clamp(q + 0.13)); g.beginPath(); g.moveTo(X - wd * 0.2, Y - l * 0.12); g.quadraticCurveTo(X - wd * 0.35 + b * l * 0.2, Y - l * 0.58, tx - b * l * 0.05, ty + l * 0.06); g.stroke(); g.lineWidth = 0.14; g.strokeStyle = ramp(pal, clamp(q - 0.12)); g.beginPath(); g.moveTo(X + wd * 0.5, Y - 0.4); g.quadraticCurveTo(X + wd * 0.5 + b * l * 0.27, Y - l * 0.5, tx - b * l * 0.08, ty + l * 0.1); g.stroke() }
  }
}
const PEB = [['#4b5876', '#7f8ea2', '#b7bdb8', '#ebe3cb'], ['#5a5262', '#92848a', '#c6b7a8', '#f3e4c8'], ['#3f5068', '#6b8192', '#a3b4b3', '#dbe0cf']]
export function pebble(g: G, x: number, y: number, r: number, seed: number, wetness = 0, flat = 0.62) {
  const d = rng(seed * 31 + 5), c = PEB[seed % 3].map((q) => mix(q, '#1f3f66', wetness)), p: number[][] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = r * (0.86 + d() * 0.24); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q * flat]) }
  const s = curve(p, true, 4)
  poly(g, s.map(([a, b]) => [a + r * 0.16, b + r * 0.3]), fade('#16344a', 0.4)); poly(g, s, c[1]); g.save(); trace(g, s); g.clip()
  poly(g, s.map(([a, b]) => [a - r * 0.16, b - r * 0.26]), c[2]); poly(g, s.map(([a, b]) => [x + (a - x) * 0.7 - r * 0.24, y + (b - y) * 0.6 - r * 0.34 * flat - r * 0.1]), c[3]); g.restore()
}
const jump = (v: number, m: number) => ((v % m) + m) % m
/** Goes over a net of dice, so that neighbouring tiles agree on what grows across their border. */
function* scattered(x0: number, y0: number, TILE: number, pad: number, c: number, seed: number, f: (x: number, y: number, r: (k: number) => number) => void): Generator<void> {
  for (let j = Math.floor((y0 - 4) / c); j * c < y0 + TILE + pad; j++) { for (let i = Math.floor((x0 - pad) / c); i * c < x0 + TILE + pad; i++) f((i + cell(i, j, seed)) * c, (j + cell(i, j, seed + 1)) * c, (k) => cell(i, j, seed + 2 + k)); yield }
}
/** The strokes of the brush at a place of the world. From near they are the same strokes, and in them lie finer ones of the same brush: its hairs. */
const near1 = (u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, x = jump(i, BN), y = jump(j, BN) * BN, X = x + 1 === BN ? 0 : x + 1, Y = y + BN === BN * BN ? 0 : y + BN; return (brush[y + x] * (1 - a) + brush[y + X] * a) * (1 - b) + (brush[Y + x] * (1 - a) + brush[Y + X] * a) * b }
/** (u, v): the place in points of the coarse painting; a: so many points to a step of the world. */
export const hairs = (u: number, v: number, a: number) => near1(u, v) * 0.9 + 0.5 * brush[jump(Math.floor(v * a * 0.5), BN) * BN + jump(Math.floor(u * a * 0.5), BN)]
/** Single grains, dark and light, as large as `s` steps of the world: only whoever comes close sees them. */
export const grain1 = (x: number, y: number, s: number) => { const i = Math.floor(x / s), j = Math.floor(y / s), c = cell(i, j, 47); if (c > 0.16) return 0; const dx = x / s - i - 0.5 - (cell(i, j, 48) - 0.5) * 0.4, dy = y / s - j - 0.5 - (cell(i, j, 49) - 0.5) * 0.4, d = Math.hypot(dx, dy * 1.4); return d > 0.42 ? 0 : (c < 0.09 ? -1 : 1) * (dy > 0.08 ? 0.6 : 1) }
/** What is reckoned: ground, ways, water and stone. It needs no page, so it can run beside it. */
export const tilePixels = (tx: number, ty: number, px: Uint32Array) => landPixels(tx * TILE, ty * TILE, A, PX, px)
/** Any square of the ground, as fine as one likes. (x0, y0): its corner; a: points to a step of the world; n: its side in points. */
export function* landPixels(x0: number, y0: number, a: number, n: number, px: Uint32Array): Generator<void> {
  const bn = BN, fine = a > A, A2 = a
  const H1 = word('#e9f2d8'), foam = word('#dcf6ee'), deepShade = word('#10345c'), k0 = word('#23344e')
  // ---- the ground, the ways and the water
  for (let j = 0; j < n; j++) {
    const y = y0 + j / A2, by = fine ? 0 : jump(y0 * A + j, bn) * bn
    for (let i = 0; i < n; i++) {
      const x = x0 + i / A2, b = fine ? hairs(x * A, y * A, a) : brush[by + jump(x0 * A + i, bn)]
      let t = tone(x, y); const up = y < step2(x) + 4, w = wet(x, y) + (vn(x / 5, y / 4, 2) - 0.5) * 3.4
      let col = (up ? high : low)[(clamp(t + b * 0.9) * 255) | 0]
      if (w > -13) {
        const wN = wet(x, y - 5.5) + (vn(x / 5, (y - 5.5) / 4, 2) - 0.5) * 3.4
        if (w > 0) {
          if (wN <= 0) {
            // The far bank: in half the places grass hangs down over it; between them wet stone and mud, that melt into the water.
            let q = 0; while (q < 7 && wet(x, y - q) + (vn(x / 5, (y - q) / 4, 2) - 0.5) * 3.4 > 0) q += 0.5
            const over = 1.4 + 6.5 * sm(0.42, 0.66, vn(x / 23, y / 60, 4)) - 2.4 * vn(x / 1.7, y / 30, 6), st = vn(x / 8, y / 14, 1)
            if (q < over) col = low[(clamp(t - 0.05 - q * 0.035 + b * 0.7) * 255) | 0]
            else col = st > 0.52 ? slateLut[(clamp(0.5 + t * 0.2 - q * 0.05 + b) * 255) | 0] : earth[(clamp(0.34 + t * 0.32 - q * 0.05 + b * 1.1) * 255) | 0]
            col = blend(col, bed[(clamp(0.74 + b * 0.4) * 255) | 0], 0.75 * sm(3.2, 6, q + (vn(x / 3, y / 3, 5) - 0.5) * 2.4))
          } else {
            // Water: pale over the shallows, then clear steps down into blue. The ground still shows through near the bank.
            const pool = y > 380 && y < 500, d = w + (vn(x / 13, y / 5, 6) - 0.5) * 5 + (vn(x / 34, y / 22, 0) - 0.5) * (y > 380 ? 26 : 12), k = y > 470 ? deepIn(x, y) + (vn(x / 15, y / 9, 2) - 0.5) * 9 : d - 12, run = 0.2 * sm(-2, 14, d) + 0.44 * sm(-9, 7, k), dp = lerp(run, sm(0, 46, d) * 0.86, pool ? sm(512, 476, y) : 0)
            let v = 0.93 - dp + b * 0.4 + (t - 0.35) * 0.14
            if (pool) v -= 0.05 * sm(60, 0, Math.abs(x - 322)) ; if (y < 170) v += 0.06
            col = bed[(clamp(v) * 255) | 0]
            // Shade of the far bank, and stones on the bottom.
            const sh = wet(x, y - 13); if (sh < 2) col = blend(col, deepShade, 0.42 * sm(3, -4, sh))
            // Dark gravel and pale sand under the shallows, as soft shapes without a line round them.
            if (d < 30) { const s = vn(x / 6.5, y / 3.6, 1) + (vn(x / 2.6, y / 1.9, 6) - 0.5) * 0.3; col = blend(col, s > 0.5 ? foam : k0, 0.17 * sm(22, 4, d) * Math.min(1, Math.abs(s - 0.5) * 5)) }
            if (fine) { /* Thin lines run over the water, as the current goes. */ const l = Math.abs(vn(x * 0.34 + 5, y * 1.5 + x * 0.07, 3) - 0.5); if (l < 0.045) col = blend(col, foam, 0.2 * (1 - l / 0.045) * sm(0.45, 0.7, vn(x / 9, y / 6, 4))) }
            if (w < 1.6) col = blend(col, foam, 0.42 * sm(0.36, 0.6, vn(x / 7, y / 6, 2)))
          }
        } else {
          // The bank: worn earth and sand, then grass again. Damp where the water licks it.
          const s = vn(x / 13, y / 11, 7), band = 9.4 * sm(0.36, 0.86, s) - 0.4; if (w > -band) { const e = clamp(0.44 + t * 0.44 + b * 1.1 - 0.3 * sm(-2.6, -0.2, w) + (fine ? 0.12 * grain1(x, y, 0.8) : 0)); col = blend(col, earth[(e * 255) | 0], sm(-band, -band + (fine ? 0.4 : 1.6), w + b * 6 + (fine ? (vn(x / 0.6, y / 1.6, 5) - 0.5) * 2 : 0))) }
        }
      } else {
        // Trodden earth: its edge is frayed by blades, its middle worn light, with no strokes across it.
        const k = wayD(x, y) + (vn(x / 24, y / 18, 1) - 0.5) * 7 + (vn(x / 4.6, y / 5, 3) - 0.5) * 3.4 + (vn(x / 1.5, y / 2.6, 6) - 0.5) * 3
        // From near one sees the blades that fray it, each for itself, where there was a soft edge.
        const edge = fine ? 1 - sm(7.6, 8.2, k + (vn(x / 0.7 + y * 0.35, y / 2.3, 5) - 0.5) * 1.9 + (vn(x / 0.33, y / 1.3, 2) - 0.5) * 0.7) : sm(9.6, 6.2, k)
        if (k < 10) { const e = clamp(0.43 + t * 0.46 + b * 0.42 + 0.08 * sm(5, 0, k) + (vn(x / 9, y / 7, 5) - 0.5) * 0.2 + (vn(x / 2.7, y / 2.2, 2) - 0.5) * 0.1 + (fine ? 0.13 * grain1(x, y, 0.7) + 0.09 * grain1(x + 31, y + 17, 1.5) + (vn(x * 1.7, y * 2.3, 1) - 0.5) * 0.1 : 0)); col = blend(col, earth[(e * 255) | 0], edge * 0.94) }
      }
      if (y < 110) col = blend(col, H1, 0.5 * sm(110, -30, y))
      px[j * n + i] = col
    }
    if ((j & 15) === 15) yield
  }
  // ---- the wall
  { const it = stone(px, x0, y0, n, brush, bn, undefined, a); for (;;) { const s = it.next(); if (s.done) break; yield } }
  const S = n / a; if (x0 < 480 && x0 + S > 230 && y0 < 490 && y0 + S > 296) { const it = stone(px, x0, y0, n, brush, bn, mouth, a); for (;;) { const s = it.next(); if (s.done) break; yield } shelf(px, x0, y0, a, n); yield }
}
/** What is put down by hand on top of it. */
export const tileHands = (tx: number, ty: number, c: HTMLCanvasElement, px: Uint32Array) => landHands(tx * TILE, ty * TILE, A, PX, c, px)
export function* landHands(x0: number, y0: number, a: number, n: number, c: HTMLCanvasElement, px: Uint32Array): Generator<void> {
  const g = c.getContext('2d')! as G, TILE = n / a, scatter = (x: number, y: number, pad: number, c1: number, seed: number, f: (x: number, y: number, r: (k: number) => number) => void) => scattered(x, y, TILE, pad, c1, seed, f)
  g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), n, n), 0, 0); yield
  g.setTransform(a, 0, 0, a, -x0 * a, -y0 * a); g.lineCap = g.lineJoin = 'round'
  const near = (l: number, b: number, c1: number, d: number) => l < x0 + TILE && c1 > x0 && b < y0 + TILE && d > y0
  if (near(220, 280, 490, 490)) yield* cave(g)
  const S = T!
  // ---- grass that hangs over the rim, and over the edge of the ledge
  for (const [f, a, b] of [[topE, -10, 650], [top2E, -10, 232], [top2E, 408, 650]] as const) { for (let x = Math.max(a, x0 - 8); x < Math.min(b, x0 + TILE + 8); x += 3.4) { const i = Math.round(x / 3.4), X = i * 3.4; if (f === topE && X > 283 && X < 357) continue; const y = f(X) + (cell(i, 7) - 0.5) * 3; if (y < y0 - 20 || y > y0 + TILE + 12) continue; const t = tone(X, y - 7) - 0.06, k = clamp(Math.round((t - 0.1) * 7), 0, 5); if (vn(X / 15, 4, 2) > 0.3 || cell(i, 9) < 0.45) put(g, S.hang[k][i % 6 < 0 ? 0 : i % 6], X, y) } yield }
  // ---- moss and trailing green on the stone
  yield* scatter(x0, y0, 16, 21, 61, (x, y, r) => { const f = foot(x), a = rim(x), s1 = step1(x), s2 = step2(x), on = (y > a + 14 && y < s1 - 6) || (y > s2 + 12 && y < f - 8) || (y > a + 14 && y < 290 && x > 230 && x < 410); if (!on || Math.abs(x - 320) < 48 || inArch(x, y - 6) || inArch(x, y + 10)) return; const damp = sm(150, 40, Math.abs(x - 320)), v = vn(x / 40, y / 26, 3); if (v < 0.6 - damp * 0.14 || r(0) > 0.34) return; const q = rng((x * 9 + y) | 0), w = 3.5 + r(1) * r(1) * 12, p = SHADES.cool, tn = x > 380 ? 0.12 : 0; leafy(g, x, y, w, w * 0.34, 3.6, ramp(p, 0.14 + tn), q); leafy(g, x - 1, y - 0.8, w * 0.8, w * 0.22, 3.2, ramp(p, 0.36 + tn), q); leafy(g, x - 2, y - 1.6, w * 0.45, w * 0.12, 2.8, ramp(p, 0.56 + tn), q); for (let i = 0; i < 3; i++) { const X = x + (q() - 0.5) * w * 1.5, l = 5 + q() * 12; ribbon(g, curve([[X, y], [X + (q() - 0.5) * 2, y + l * 0.5], [X + (q() - 0.5) * 3, y + l]], false, 4), 0.8, ramp(p, 0.3 + tn)); for (let k2 = 0.2; k2 < 1; k2 += 0.24) leafy(g, X + (q() - 0.5) * 2, y + l * k2, 1.1, 1, 1.9, ramp(p, 0.36 + tn + q() * 0.24), q) } })
  // ---- grass creeps on to the foot of the wall
  for (const [f, a, b] of [[lowE, -10, 232], [lowE, 428, 650], [midE, -10, 226], [midE, 410, 650]] as const) for (let x = Math.max(a, x0 - 8); x < Math.min(b, x0 + TILE + 8); x += 3) { const i = Math.round(x / 3), X = i * 3, y = f(X) + 2 + cell(i, 11) * 3; if (y < y0 - 2 || y > y0 + TILE + 12) continue; const P = f === lowE ? S.low : S.high, k = clamp(Math.round(tone(X, y + 6) * 7), 0, 7); put(g, P[k][Math.abs(i) % 8], X, y) }
  yield
  // ---- tufts where light meets shade, flowers, small stones along the water
  const dry = (x: number, y: number) => !(x > 216 && x < 424 && y > topE(x) - 3 && y < 440) && wet(x, y) < -5 && wayD(x, y) > 9 && (y < topE(x) - 2 || (y > midE(x) + 3 && y < top2E(x) - 1) || y > lowE(x) + 4)
  yield* scatter(x0, y0, 10, 6, 1, (x, y, r) => { if (tall(x, y) > 0.35 || !dry(x, y)) return; const e = Math.abs(tone(x, y - 5) - tone(x, y + 5)) * 5 + Math.abs(tone(x - 6, y) - tone(x + 6, y)) * 4 + (vn(x / 26, y / 18, 5) > 0.6 ? 0.34 : 0.03); if (r(0) > e) return; const P = y < step2(x) + 3 ? S.high : S.low, k = clamp(Math.round(tone(x, y) * 7), 0, 7); put(g, P[k][(r(1) * 8) | 0], x, y) })
  yield* scatter(x0, y0, 8, 6.5, 21, (x, y, r) => { const w = wet(x, y), v = vn(x / 31, y / 24, 0), bar = y > 480 && w > 0 && deepIn(x, y) < -13; if (w > (bar ? 15 : 2) || w < -11 + 6 * r(3) || y < 20 || ledge(x, y) || (y > 340 && y < foot(x) + 3)) return; if (r(0) > (bar ? 0.34 : 2.6 * (v - 0.46)) ) return; const z = 0.5 + 0.9 * r(1) * r(1) + v * 0.24, p = S.peb[(r(2) * 14) | 0]; lay(g, p, x, y, z) })
  // ---- grass of the far bank that bows over the water
  yield* scatter(x0, y0, 12, 5.5, 33, (x, y, r) => { if (y < 470 || y > 990 || wet(x, y) > -0.5 || wet(x, y + 3.5) < 0 || vn(x / 23, y / 60, 4) < 0.46 || r(0) > 0.8) return; const t = tone(x, y); put(g, S.low[clamp(Math.round(t * 7), 0, 7)][(r(1) * 8) | 0], x, y + 2.6); const z = 0.42 + r(2) * 0.2, p = S.hang[clamp(Math.round(t * 5) - 1, 0, 4)][(r(3) * 6) | 0]; g.globalAlpha = 0.9; lay(g, p, x, y + 2, z); g.globalAlpha = 1 })
  // ---- a few big ones that the brook has left lying
  yield* scatter(x0, y0, 16, 34, 91, (x, y, r) => { const w = wet(x, y); if (w > 6 || w < -8 || y < 470 || r(0) > 0.6) return; const q = 4.4 + r(1) * 3.4; pebble(g, x, y, q, (r(2) * 99) | 0, w > 0 ? 0.12 : 0, 0.7); if (w < 1) for (let i = -2; i <= 2; i++) put(g, S.low[clamp(Math.round(tone(x, y) * 7), 0, 7)][(i + 9) % 8], x + i * q * 0.45, y + q * 0.7) })
  // ---- grass that grows into the way
  yield* scatter(x0, y0, 10, 7, 51, (x, y, r) => { const k = wayD(x, y); if (k < 5.5 || k > 12 || r(0) > 0.5 || wet(x, y) > -4) return; put(g, S.low[clamp(Math.round(tone(x, y) * 7 + (r(2) - 0.4) * 2), 0, 7)][(r(1) * 8) | 0], x, y) })
  yield* scatter(x0, y0, 6, 19, 57, (x, y, r) => { const k = wayD(x, y); if (k > 7 || r(0) > 0.4 || wet(x, y) > -4) return; const p = S.peb[(r(1) * 7) | 0]; lay(g, p, x, y, 0.7) })
  // ---- broad flat stones in the way, worn by feet
  yield* scatter(x0, y0, 14, 25, 63, (x, y, r) => { const k = wayD(x, y); if (k > 5.5 || r(0) > 0.5 || wet(x, y) > -6) return; const w = 3.6 + r(1) * 3.4, d = rng((x * 7 + y) | 0), p: number[][] = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, q = 0.84 + d() * 0.3; p.push([x + Math.cos(a) * w * q, y + Math.sin(a) * w * 0.5 * q]) } const s = curve(p, true, 4), t = tone(x, y); poly(g, s.map(([a, b]) => [a + 0.4, b + 1]), fade('#6b5648', 0.75)); poly(g, s, ramp(['#8f8478', '#b7a78e', '#d9c7a2'], t)); poly(g, s.map(([a, b]) => [x + (a - x) * 0.7 - w * 0.1, y + (b - y) * 0.62 - 0.5]), ramp(['#a99b88', '#cdbb9a', '#efdfb8'], t)) })
  yield* scatter(x0, y0, 8, 17, 41, (x, y, r) => { const v = vn(x / 38, y / 30, 7); if (v < 0.6 || r(0) > 0.55 || !dry(x, y) || tall(x, y) > 0.2 || y < rim(x)) return; const c1 = ['#fff6e8', '#ffd0c4', '#d9caff', '#ffe28a'][(vn(x / 60, y / 60, 6) * 4.99) | 0]; for (let i = 0; i < 3; i++) flower(g, x + (r(i + 1) - 0.5) * 13, y + (r(i + 4) - 0.5) * 8, 1.1 + r(i) * 0.6, c1 ?? '#fff6e8', i) })
  // ---- the high grass that lies under what moves
  yield* scatter(x0, y0, 20, 8, 71, (x, y, r) => { const v = tall(x, y); if (v < 0.25 || r(0) > v * 1.2) return; const k = clamp(Math.round((tone(x, y) - 0.12) / 0.115 - (r(2) > 0.5 ? 1 : 0)), 0, 6); const p = S.long[k][(r(1) * 5) | 0], z = 0.62 + 0.38 * v; lay(g, p, x, y, z) })
  // ---- stones one can step on
  for (let i = 0; i < stones.length; i++) { const [x, y, r] = stones[i]; if (near(x - 14, y - 10, x + 14, y + 12)) step(g, x, y, r, i + 3) }
  if (near(250, 555, 290, 592)) step(g, EDDY[0], EDDY[1], EDDY[2], 6)
  if (near(190, 455, 236, 490)) step(g, frogStone[0], frogStone[1], frogStone[2], 11)
}
/** A flat stone in the water: a top in the light, a wet side, a white line where the water parts. */
export function step(g: G, x: number, y: number, r: number, seed: number) {
  const d = rng(seed * 19), p: number[][] = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, q = r * (0.9 + d() * 0.2); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.55]) }
  const s = curve(p, true, 5)
  poly(g, s.map(([a, b]) => [a + 2.5, b + 6.5]), fade('#0f3560', 0.45)); for (const [k2, a0, a1, w2] of [[1.1, -2.7, -1.2, 1.5], [1.14, 0.2, 1, 1.5], [1.14, 1.9, 2.8, 1.7]]) { const q: number[][] = []; for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10), X = x + Math.cos(a) * r * k2, Y = y + 4.4 + Math.sin(a) * r * 0.6 * k2; if (wet(X, Y) > 2) q.push([X, Y]) } if (q.length > 4) ribbon(g, q, (t) => w2 * Math.sin(Math.PI * t), fade('#e2f8f4', 0.8)) }
  g.beginPath(); for (const [a, b] of s) g.lineTo(a, b); g.closePath(); g.fillStyle = '#3a4c70'; g.save(); g.translate(0, 4); g.fill(); g.restore(); g.save(); g.translate(0, 2); g.fillStyle = '#54688a'; g.fill(); g.restore()
  poly(g, s, '#97a7ae'); g.save(); trace(g, s); g.clip(); poly(g, s.map(([a, b]) => [a - r * 0.12, b - r * 0.12]), '#c4c8b8'); poly(g, s.map(([a, b]) => [x + (a - x) * 0.66 - r * 0.2, y + (b - y) * 0.6 - r * 0.13]), '#ece3c6'); g.restore()
  ribbon(g, curve([[x + r * 0.1, y - r * 0.3], [x + r * 0.3, y], [x + r * 0.16, y + r * 0.34]]), 0.8, '#7f90a0')
}
/** Four worn slabs that lead behind the water, and the steps up to them: the same stone and brush as the wall, only wet. */
const SEAMS = [236, 286, 335, 381, 423, 470]
/** The steps: x, y, half as wide, half as high. */
const STEPS = [[470, 471, 10.5, 5.4], [464, 459, 10, 5], [455, 446.5, 11.5, 5.4], [444, 435, 12, 5.6]]
function shelf(px: Uint32Array, x0: number, y0: number, A2: number, PX: number) { const fine = A2 > A
  for (let j = 0; j < PX; j++) { const y = y0 + j / A2; if (y < 384 || y > 486) continue
    for (let i = 0; i < PX; i++) {
      const x = x0 + i / A2; if (x < 234 || x > 486) continue
      const b = fine ? hairs(x * A, y * A, A2) + 0.06 * grain1(x, y, 0.6) : brush[jump(y0 * A + j, BN) * BN + jump(x0 * A + i, BN)], c = fine ? hairs(y * A * 2, x * A, A2) : brush[jump(x0 * A + i, BN) * BN + jump((y0 * A + j) * 2, BN)], fray = (vn(x / 3.2, y / 3.2, 5) - 0.5) * 1.8
      let k = -1; const u = x + (y - 405) * 0.45 + (vn(x / 11, y / 6, 1) - 0.5) * 5; for (let q = 0; q < 5; q++) if (u >= SEAMS[q] && u < SEAMS[q + 1]) k = q
      if (k >= 0) {
        const own = cell(k, 3, 7), seam = Math.min(u - SEAMS[k], SEAMS[k + 1] - u), top = shelfTop(x) + fray, low = shelfLow(x) + fray * 0.8 + (own - 0.5) * 3 + 2.4 * sm(4, 0, seam), thick = 6 + own * 3
        if (y > top && y < low) {
          // Light comes from the open side; far in, under the stone, it is dim. Water stands on it and shines.
          let t = 0.36 + 0.2 * sm(330, 440, x) + (own - 0.5) * 0.12 + b * 0.5 + 0.1 * sm(low - 5, low, y) - 0.14 * sm(top + 5, top, y)
          const shine = vn(x / 17 + 3, y / 3.4, 6); t += 0.34 * sm(0.66, 0.8, shine + b * 0.5) * (0.5 + 0.5 * sm(300, 400, x))
          if (seam < 1.1) t = 0.16; else if (seam < 2.4 && u - SEAMS[k] < 3) t += 0.1
          if (y > low - 1.1) t += 0.14
          px[j * PX + i] = slateLut[(clamp(t, 0.06, 0.95) * 255) | 0]; continue
        }
        if (y >= low && y < low + thick) { const d = (y - low) / thick; px[j * PX + i] = slateLut[(clamp(0.3 - 0.16 * d + c * 0.5 + 0.07 * sm(340, 440, x) - (seam < 1.6 ? 0.12 : 0)) * 255) | 0]; continue }
      }
      for (let q = 0; q < STEPS.length; q++) {
        const [sx, sy, w, h] = STEPS[q], g = 1 + (vn(x / 6 + q * 5, y / 6, 4) - 0.5) * 0.3, p = Math.abs((x - sx) / w) ** 2.6 + Math.abs((y - sy) / h) ** 2.6, d = Math.abs((x - sx) / w) ** 2.6 + Math.abs((y - sy - 4.5) / h) ** 2.6
        if (p < g) { const n = (x - sx) / w * 0.5 + (y - sy) / h * 0.6; px[j * PX + i] = slateLut[(clamp(0.66 - 0.13 * n + b * 0.6 + (vn(x / 7, y / 4, 2) - 0.5) * 0.16 - 0.1 * sm(0.5, 0, p)) * 255) | 0] }
        else if (d < g && y > sy) px[j * PX + i] = slateLut[(clamp(0.27 + c * 0.6) * 255) | 0]
      }
    }
  }
}
/** By hand at the mouth: moss on the stones that carry it, green that hangs down, and coloured light on the rock, with no cause to be seen. */
function* cave(g: G): Generator<void> {
  // The way in. It goes into the dark like a passage: a dark mouth in broken corners, a second one in it that is darker, and far in it, low, the light of the crystals. So one sees that there is something behind the water.
  { const A1 = [[352, 403], [355, 372], [360, 350], [358, 332], [366, 318], [376, 312], [386, 317], [390, 331], [398, 341], [395, 360], [401, 377], [397, 391], [401, 405]], A2 = [[358, 402], [361, 376], [366, 356], [372, 343], [381, 340], [386, 352], [391, 366], [389, 384], [394, 402]]
    g.save(); trace(g, A1); g.clip(); const d = g.createLinearGradient(0, 310, 0, 406); d.addColorStop(0, 'rgba(9,16,46,.96)'); d.addColorStop(0.6, 'rgba(12,24,62,.93)'); d.addColorStop(1, 'rgba(22,52,96,.72)'); g.fillStyle = d; g.fillRect(340, 300, 70, 110); poly(g, A2, 'rgba(6,10,34,.82)')
    g.globalCompositeOperation = 'screen'; glow(g, 376, 392, 17, 25, '#3aa6cf', 0.62); glow(g, 381, 396, 12, 13, '#8f7be8', 0.7); g.globalCompositeOperation = 'source-over'; for (const [x, y, h, w, l, k2] of [[371, 398, 15, 4.4, -0.16, 0], [384, 399, 11, 3.8, 0.2, 1], [378, 400, 20, 5.4, 0.04, 0]]) crystal(g, x, y, h, w, l, k2); glow(g, 378, 391, 9, 15, '#bff6ff', 0.4, 'screen'); g.restore()
    // Its edge is wet, and where it is wet there lies light on it.
    for (const [P, w, a] of [[[[391, 331], [398.6, 341], [395.6, 360], [401.4, 377], [397.6, 391], [401, 402]], 1.5, 0.75], [[[366, 317.4], [376, 311.4], [386, 316.4], [390.6, 330]], 1.1, 0.55]] as [number[][], number, number][]) ribbon(g, curve(P, false, 5), (t) => w * (0.35 + 0.75 * Math.abs(Math.sin(t * 7 + w))), fade('#c9f4ee', a))
    // And from in there light runs out over the wet stones, as far as somebody may stand who has not made up his mind yet.
    g.save(); g.globalCompositeOperation = 'screen'; glow(g, 384, 407, 27, 6, '#7fe6ea', 0.6); glow(g, 404, 414, 27, 5, '#5cc6dc', 0.42); g.restore() }
  const p = SHADES.cool, q = rng(23)
  for (const [x, y, w] of [[262, 300, 17], [296, 296, 15], [376, 300, 18], [404, 322, 11], [250, 330, 10]]) {
    leafy(g, x, y, w, w * 0.3, 3.4, ramp(p, 0.16), q); leafy(g, x - 1, y - 1, w * 0.8, w * 0.2, 3, ramp(p, 0.4), q); leafy(g, x - 3, y - 1.8, w * 0.4, w * 0.12, 2.6, ramp(p, 0.62), q)
    for (let i = 0; i < w / 2.6; i++) { const X = x + (q() - 0.5) * w * 1.7, l = 7 + q() * q() * 30; ribbon(g, curve([[X, y], [X + (q() - 0.5) * 2, y + l * 0.5], [X + (q() - 0.5) * 3, y + l]], false, 4), 0.8, ramp(p, 0.24)); for (let k2 = 0.2; k2 < 1; k2 += 3.2 / l) leafy(g, X + (q() - 0.5) * 2, y + l * k2, 1.1, 1, 1.9, ramp(p, 0.3 + q() * 0.3), q) }
  }
  yield
  // Moss in the corners of the slabs, and one step that somebody has mended with a board.
  for (const [x, y, w] of [[423, 418, 6], [440, 426, 5], [452, 437, 5], [476, 466, 5], [455, 455, 4]]) { leafy(g, x, y, w, w * 0.36, 2.6, '#2f6a50', q); leafy(g, x - 0.6, y - 0.7, w * 0.6, w * 0.2, 2.2, '#6da552', q) }
  g.save(); g.translate(464, 458); g.rotate(-0.08); poly(g, [[-10, 1.6], [10.5, 1], [10, 4.6], [-9.6, 5]], '#4b3440'); poly(g, [[-10.4, -2.4], [10.6, -3], [10.4, 1.6], [-10, 2.2]], '#b98a5a'); poly(g, [[-10.4, -2.4], [10.6, -3], [10.5, -1.4], [-10.3, -0.8]], '#dcb482'); ribbon(g, [[-8, 0.6], [0, 0.2], [8, 0.5]], 0.6, '#8a6146'); for (const x of [-8, 8]) { g.fillStyle = '#463642'; g.beginPath(); g.arc(x, -0.6, 0.8, 0, TAU); g.fill() } g.restore(); yield
}
const GEM = [['#1e5f8e', '#3fb4c8', '#8ceade', '#eafff4'], ['#5a4aa0', '#9a84dc', '#d2bff6', '#fbf2ff'], ['#a0527e', '#e58cae', '#ffc6cf', '#fff4ea'], ['#a8702c', '#ecb04c', '#ffe08a', '#fffbe0']]
/** A crystal: six sides, of which three are seen, each in one tone, and a cut point. */
export function crystal(g: G, x: number, y: number, h: number, w: number, lean: number, kind: number) {
  const c = GEM[kind % 4]; g.save(); g.translate(x, y); g.rotate(lean)
  const s = h * 0.7, t = h, a = w * 0.5, m = -w * 0.12, n = w * 0.22
  poly(g, [[-a, 0], [m, 1], [m, -s * 0.94], [-a, -s]], c[2]); poly(g, [[m, 1], [n, 1], [n, -s * 0.98], [m, -s * 0.94]], c[1]); poly(g, [[n, 1], [a, 0], [a, -s * 0.9], [n, -s * 0.98]], c[0])
  const p = [-w * 0.06, -t]; poly(g, [[-a, -s], [m, -s * 0.94], p], c[3]); poly(g, [[m, -s * 0.94], [n, -s * 0.98], p], c[2]); poly(g, [[n, -s * 0.98], [a, -s * 0.9], p], c[1])
  g.strokeStyle = fade(c[3], 0.4); g.lineWidth = Math.max(0.5, w * 0.05); g.beginPath(); g.moveTo(-a, -s * 0.12); g.lineTo(-a, -s); g.lineTo(p[0], p[1]); g.stroke(); poly(g, [[-a * 0.72, -s * 0.24], [-a * 0.5, -s * 0.22], [-a * 0.5, -s * 0.7], [-a * 0.72, -s * 0.74]], fade('#ffffff', 0.4))
  // From near: what has grown inside it, thin veils and a few sparks, and a line of light on the edge between two faces.
  if (closely()) { const q = (i: number, s: number) => cell(i, Math.round(h * 9 + x), s); g.lineWidth = 0.18; for (let i = 0; i < 9; i++) { const u = -a * 0.8 + q(i, 1) * a * 1.7, v = -s * (0.12 + 0.7 * q(i, 2)), l = w * (0.12 + 0.2 * q(i, 3)); g.strokeStyle = fade('#ffffff', 0.16 + 0.2 * q(i, 4)); g.beginPath(); g.moveTo(u, v); g.quadraticCurveTo(u + l * 0.5, v - l * 0.5, u + l, v - l * 0.2); g.stroke() } g.strokeStyle = fade('#ffffff', 0.5); g.lineWidth = 0.22; g.beginPath(); g.moveTo(m, -s * 0.06); g.lineTo(m, -s * 0.94); g.lineTo(p[0], p[1]); g.stroke(); g.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) { g.globalAlpha = 0.35 + 0.5 * q(i, 7); g.beginPath(); g.arc(-a * 0.8 + q(i, 5) * a * 1.6, -s * (0.1 + 0.8 * q(i, 6)), 0.14 + 0.16 * q(i, 8), 0, TAU); g.fill() } g.globalAlpha = 1 }
  // Its root is dark, and grown into the stone.
  const d = g.createLinearGradient(0, 2, 0, -s * 0.62); d.addColorStop(0, 'rgba(14,24,66,.86)'); d.addColorStop(0.4, 'rgba(20,36,92,.42)'); d.addColorStop(1, 'rgba(20,36,92,0)'); poly(g, [[-a, 0], [m, 1], [n, 1], [a, 0], [a, -s * 0.66], [-a, -s * 0.66]], d)
  g.restore()
}
