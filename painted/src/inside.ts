/** Behind the water: one room of dark stone. All its light comes through the fall, and a little from the crystals. */
import { A, G, TAU, blend, cell, ribbon, clamp, curve, fade, glow, layer, lerp, lin, Pic, poly, rng, sm, trace, vn, word, words } from './lib'
import { BN, PX, TILE, brush, crystal, grain1, hairs, pebble } from './tile'
import { block, stone, type Body, type Wall } from './rock'
import { FLOOR as SING, STANDS, stillGems } from './gems'
import { paintArt, ART } from './wallart'
import { ARCH, stillArch } from './arch'
export const IW = 640, IH = 576
const TONES = ['#0b1132', '#141e4a', '#1f3266', '#2f5283', '#4c81a0', '#86b9bd', '#d6ead2', '#fff6d8'], lut = words(TONES, 0.6)
const FLOOR = ['#0d1638', '#172a56', '#234775', '#397195', '#66a5b0', '#a8d6c8', '#eef6d6'], floorLut = words(FLOOR, 0.62)
/** The opening that the water falls before; the way out is on its left side. */
export const GATE: number[][] = []
{ // Broken out of the rock: it goes in corners, and between them the edge crumbles.
  const P = [[222, 346], [216, 318], [225, 292], [219, 262], [233, 238], [235, 204], [253, 184], [258, 160], [283, 149], [297, 130], [330, 135], [352, 123], [383, 137], [391, 155], [413, 166], [416, 196], [429, 214], [424, 250], [435, 276], [428, 306], [432, 345]]
  for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5); for (let j = 0; j < n; j++) { const u = j / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u); GATE.push([x + (j ? (vn(x / 6, y / 6, 3) - 0.5) * 5 : 0), y + (j ? (vn(x / 6, y / 6, 7) - 0.5) * 5 : 0)]) } } GATE.push(P[P.length - 1])
}
export const inGate = (x: number, y: number) => { let c = false; for (let i = 0, j = GATE.length - 1; i < GATE.length; j = i++) if (GATE[i][1] > y !== GATE[j][1] > y && x < ((GATE[j][0] - GATE[i][0]) * (y - GATE[i][1])) / (GATE[j][1] - GATE[i][1]) + GATE[i][0]) c = !c; return c }
export const EXIT = [240, 352] as const
/** The floor: how far inside of its edge a place is. */
export const floorIn = (x: number, y: number) => { const a = Math.atan2(y - 446, x - 322); return (1 - Math.hypot((x - 322) / (222 + 12 * Math.sin(a * 3)), (y - 446) / (110 + 7 * Math.sin(a * 4 + 1)))) * 110 }
const puddle = (x: number, y: number) => (1 - Math.hypot((x - 336) / (92 + 9 * Math.sin((y + x) / 17)), (y - 364) / 24)) * 24
const walls: Body[] = []
{
  const r = rng(77)
  for (let x = -10; x < 650; ) { const w = 34 + r() * 44, c = x + w / 2, d = Math.abs(c - 322), low = 352 + 34 * sm(90, 330, d); block(walls, c, low, w + 8, 400, 4 + 12 * r(), (x * 7) | 0, { st: 0 }); if (r() < 0.7) block(walls, c + 6, low + 3, w * 0.9, 90 + r() * 120, 22 + r() * 6, (x * 7 + 3) | 0); x += w * 0.92 }
  for (const [x, y, w, h, z] of [[60, 420, 90, 230, 52], [596, 424, 96, 250, 52], [16, 470, 90, 190, 66], [636, 480, 90, 190, 66], [126, 380, 56, 120, 40], [528, 376, 60, 150, 40], [104, 600, 130, 84, 90], [214, 622, 120, 74, 96], [318, 640, 130, 80, 99], [430, 624, 126, 82, 94], [544, 604, 130, 96, 90], [20, 610, 100, 180, 86], [630, 610, 100, 180, 86]]) block(walls, x, y, w, h, z, x * 3 + y)
  // What the three crystals hang from.
  block(walls, 504, 217, 98, 34, 58, 9, { ridge: -0.3, top: 9, sl: 0.02 })
  // The light stands in the opening: every face is reckoned toward it.
  for (const b of walls) { let x = 326 - b.x, y = 232 - b.y, z = 70 - b.base * 0.5; const k = 1 / Math.hypot(x, y, z); x *= k; y *= k; z *= k; b.lit = b.ps.map((p) => 0.12 + 0.78 * Math.max(0, p[0] * x + p[1] * y + p[2] * z)) }
}
const near = (x: number, y: number) => Math.hypot((x - 326) / 1.05, y - 250)
const wall: Wall = { bodies: walls, lut, sun: false, skip: (x, y) => (y < 352 && inGate(x, y)) || floorIn(x, y) > (vn(x / 7, y / 5, 2) - 0.5) * 7, field: (x, y) => 0.24 * sm(190, 96, near(x, y)) - 0.27 * sm(130, 340, near(x, y)) - 0.12 * sm(170, 60, y) - 0.13 * sm(1.2, 0.5, Math.hypot((x - 506) / 52, (y - 258) / 52)) - 0.1 * sm(1.2, 0.6, Math.hypot((x - ARCH[0]) / 44, (y - 362) / 48)) }
export const insidePixels = (tx: number, ty: number, px: Uint32Array) => cavePixels(tx * TILE, ty * TILE, A, PX, px)
/** Any square of it, as fine as one likes: its corner, points to a step of the world, its side in points. */
export function* cavePixels(x0: number, y0: number, a: number, n: number, px: Uint32Array): Generator<void> {
  const fine = a > A, white = word('#f4fff4'), deep = word('#14406c')
  px.fill(word('#0b1132'))
  for (let j = 0; j < n; j++) { const y = y0 + j / a; if (y < 300) continue
    for (let i = 0; i < n; i++) {
      const x = x0 + i / a, f = floorIn(x, y); if (f < -8) continue
      const b = fine ? hairs(x * A, y * A, a) + 0.16 * grain1(x, y, 0.6) : brush[((((y0 * A + j) % BN) + BN) % BN) * BN + (x0 * A + i) % BN], d = Math.hypot((x - 330) / 1.5, (y - 340) / 0.95)
      let t = 0.84 - 0.66 * sm(12, 176, d + (vn(x / 26, y / 12, 3) - 0.5) * 34)
      // Slabs of stone: each has its own tone, and a dark seam round it that has light on its far lip.
      const u = x / 44 + (vn(x / 19, y / 11, 4) - 0.5) * 0.3, v = y / 23 + (vn(x / 17, y / 10, 5) - 0.5) * 0.3, I = Math.floor(u), J = Math.floor(v); let d1 = 9, d2 = 9, own = 0
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const e = Math.hypot(I + p + 0.15 + 0.7 * cell(I + p, J + q, 1) - u, J + q + 0.15 + 0.7 * cell(I + p, J + q, 2) - v); if (e < d1) { d2 = d1; d1 = e; own = cell(I + p, J + q, 3) } else if (e < d2) d2 = e }
      const lit = 1 - sm(20, 170, d), seam = d2 - d1; t += (own - 0.5) * (0.07 + 0.12 * lit); if (seam < 0.05) t -= 0.05 + 0.13 * lit; else if (seam < 0.1) t += 0.07 * lit
      t += b * (0.25 + 0.5 * lit) - 0.16 * sm(12, 0, f)
      t += 0.34 * sm(1, 0.2, Math.hypot((x - 246) / 46, (y - 372) / 40))
      let c = floorLut[(clamp(t, 0.03, 1) * 255) | 0]
      const p = puddle(x, y) + (vn(x / 13, y / 8, 1) - 0.5) * 6
      if (p > 0) { c = floorLut[(clamp(0.94 - 0.36 * sm(0, 20, p) + b * 0.3) * 255) | 0]; if (p < 1.6) c = blend(c, white, 0.5 * sm(0.3, 0.6, vn(x / 8, y / 5, 4))) } else if (p > -5) c = blend(c, deep, 0.5 * sm(-5, -1, p))
      px[j * n + i] = c
    }
    if ((j & 15) === 15) yield
  }
  const it = stone(px, x0, y0, n, brush, BN, wall, a); for (;;) { if (it.next().done) break; yield }
}
/** By hand: small crystals and pebbles at the foot of the walls, and light on the edge of the opening. */
export const insideHands = (tx: number, ty: number, c: HTMLCanvasElement, px: Uint32Array) => caveHands(tx * TILE, ty * TILE, A, PX, c, px)
export function* caveHands(x0: number, y0: number, a: number, n: number, c: HTMLCanvasElement, px: Uint32Array): Generator<void> {
  const tx = Math.floor((x0 + 1) / TILE), ty = Math.floor((y0 + 1) / TILE), g = c.getContext('2d')!; g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), n, n), 0, 0); yield
  g.setTransform(a, 0, 0, a, -x0 * a, -y0 * a)
  if (ty < 3 && tx > 0 && tx < 4) { // The thickness of the stone round the light.
    // The broken thickness of the stone: faces of different breadth and tone, some lit, some not, with gaps between.
    const o = GATE, r = rng(31), C = ['#5f9aa6', '#8fc0ba', '#c9e2cc', '#3f7592', '#e6f1d4']; for (let i = 0; i < o.length - 1; ) { const m = Math.min(o.length - 1 - i, 2 + ((r() * 6) | 0)), P = o.slice(i, i + m + 1), a = P[0], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, up = ny < -0.5, w = (up ? 1.6 : 3) + r() * (up ? 5 : 9), k = up ? [0, 1, 3][(r() * 3) | 0] : [1, 2, 4, 0][(r() * 4) | 0]; i += m; if (r() < 0.2) continue
      const e = P.map(([x, y], j) => { const q = w * (j === 0 ? 0.5 + r() * 0.5 : j === m ? r() * 0.7 : 0.7 + r() * 0.5); return [x + nx * q, y + ny * q + (up ? 0 : r() * 1.5)] }); poly(g, P.concat(e.slice().reverse()), C[k]); poly(g, P.concat(P.map(([x, y], j) => [x + (e[j][0] - x) * 0.36, y + (e[j][1] - y) * 0.36]).reverse()), fade(up ? '#cfeadb' : '#fffbe6', up ? 0.5 : 0.8)) }
  }
  for (const [sx, sy, , s] of stands) for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; pebble(g, sx + u * 74 * s, sy + 5 + 5 * Math.sin(i * 2.4), (2.4 + ((i * 7) % 4)) * s, i + (sx | 0), 0.5, 0.75) }
  g.save(); g.globalCompositeOperation = 'screen'; for (const [x, y, k, s] of stands) { glow(g, x + 6, y + 14, 74 * s, 24 * s, HUE[k], 0.5); glow(g, x + 2, y + 7, 36 * s, 11 * s, HUE[k], 0.5) } for (const [x, y, , k, s] of GROWN) glow(g, x, y, 46 * s, 46 * s, HUE[k], 0.42); g.restore()
  for (const [x, y, a, k, s, f] of GROWN) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); glow(g, 0, 0, 24, 10, '#0a1030', 0.8); for (const [X, Y, h, w, l] of SHAPES[f]) crystal(g, X, Y, h, w, l, k); g.restore() } yield
  if (tx > 2 && ty > 0) { stillArch(g); picture(g); g.save(); g.translate(ART[0], ART[1]); paintArt(g); g.restore(); stillGems(g) }
  const r = rng(6); for (let i = 0; i < 26; i++) { const a = r() * TAU, k = 0.92 + r() * 0.1, x = 322 + Math.cos(a) * 214 * k, y = 446 + Math.sin(a) * 104 * k; if (y > 352) pebble(g, x, y, 2 + r() * r() * 7, i, 0.42 + 0.3 * sm(0, 170, Math.hypot(x - 326, y - 350)), 0.75) }
  yield
}
/** Few, large, cut: each stand is three or four crystals of one kind. x, y, kind, size. */
export const stands = STANDS
const HUE = ['#4fd0d4', '#9a7cf0', '#f0849c', '#f0b850']
/** Each group has grown in its own way. */
export const SHAPES = [
  [[-17, -3, 50, 17, -0.42], [18, -2, 56, 17, 0.36], [0, 0, 92, 25, 0.05], [-9, 5, 27, 11, -0.2], [15, 6, 22, 10, 0.5]],
  [[-26, 0, 36, 12, -0.85], [-13, -2, 54, 15, -0.42], [26, 0, 44, 13, 0.62], [7, -2, 72, 19, 0.14], [-2, 5, 22, 9, -0.12], [32, 5, 16, 7, 0.95]],
  [[13, 2, 34, 12, 0.74], [-4, 0, 76, 21, 0.3], [-13, 4, 20, 9, -0.35]],
  [[-21, 2, 22, 8, -0.66], [-10, 0, 38, 11, -0.28], [2, -1, 30, 10, 0.08], [22, 3, 22, 8, 0.72], [12, 1, 46, 12, 0.34], [5, 6, 14, 7, 0]],
]
/** Some come out of the wall and some hang from above: x, y, which way, kind, size, form. */
export const GROWN = [[166, 262, 1.15, 0, 0.5, 3], [210, 52, 2.9, 2, 0.62, 1], [424, 34, 3.3, 0, 0.72, 0], [70, 296, 1.0, 1, 0.66, 0], [118, 88, 2.5, 3, 0.42, 3]] as const
/** Far in, on the dark wall, someone has painted long ago with red earth: three that walk one behind the other, toward a turning sun. */
export const PICTURE = [566, 327] as const
const turns = (n = 90) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * TAU * 2.6, q = 1.5 * Math.exp(0.135 * a); return [PICTURE[0] + 24 + Math.cos(a) * q, PICTURE[1] - 22 + Math.sin(a) * q] })
type Dab = (p: number[][], w: number | ((t: number) => number), a?: number) => void
/** One with a hat, one with long ears, one that is broad. */
const beast = (dab: Dab, i: number) => { const [x, y] = PICTURE
  if (i === 0) { dab([[x - 6, y + 2], [x - 6, y - 7], [x - 5.4, y - 12]], (t) => 4 - 2 * t); dab([[x - 11, y - 14.6], [x - 5.6, y - 16], [x, y - 14.6]], 2.4); dab([[x - 8, y + 9], [x - 7, y + 4], [x - 6, y + 1]], 1.8); dab([[x - 2, y + 9], [x - 4, y + 5], [x - 6, y + 1]], 1.8); dab([[x - 6, y - 6], [x - 1, y - 8], [x + 3, y - 12]], 1.6) }
  if (i === 1) { dab([[x - 28, y + 4], [x - 22, y + 2], [x - 17, y - 1]], (t) => 7 - 3 * t); dab([[x - 17, y - 2], [x - 20, y - 9], [x - 24, y - 12]], 1.9); dab([[x - 16, y - 2], [x - 17, y - 9], [x - 19, y - 14]], 1.9); dab([[x - 26, y + 9], [x - 25, y + 5], [x - 25, y + 3]], 1.6); dab([[x - 18, y + 9], [x - 18, y + 4], [x - 18, y + 2]], 1.6) }
  if (i === 2) { dab([[x - 47, y + 4], [x - 41, y + 1], [x - 36, y + 4]], 7); dab([[x - 48, y + 9], [x - 46, y + 6], [x - 44, y + 4]], 1.8); dab([[x - 34, y + 9], [x - 36, y + 6], [x - 38, y + 4]], 1.8); dab([[x - 45, y - 3], [x - 44, y - 1], [x - 43, y]], 2.6); dab([[x - 38, y - 3], [x - 38, y - 1], [x - 38, y]], 2.6) } }
export function picture(g: G) {
  const [x, y] = PICTURE, c = '#b5684c', r = rng(5), dab = (p: number[][], w: number | ((t: number) => number), a = 0.8) => { ribbon(g, curve(p, false, 5), w, fade(c, a)); ribbon(g, curve(p.map(([u, v]) => [u + 0.5, v + 0.4]), false, 5), typeof w === 'number' ? w * 0.5 : (t) => w(t) * 0.5, fade('#e79a68', a * 0.6)) }
  dab(turns(40).concat([]), 1.5, 0.75); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; dab([[x + 24 + Math.cos(a) * 17, y - 22 + Math.sin(a) * 17], [x + 24 + Math.cos(a) * 20, y - 22 + Math.sin(a) * 20], [x + 24 + Math.cos(a) * 23, y - 22 + Math.sin(a) * 23]], 1.7) }
  for (let i = 0; i < 3; i++) beast(dab, i)
  for (let i = 0; i < 16; i++) { g.fillStyle = fade(c, 0.5); g.beginPath(); g.arc(x - 50 + r() * 100, y - 40 + r() * 54, 0.4 + r() * 0.6, 0, TAU); g.fill() }
}
/** A hand on the wall. The Sun turns once, quickly and bright; the three light up one after the other, from the last to the first, and hop. `t`: s since then. */
export const stirs = (g: G, part: number, t: number, still: boolean) => { if (t > 2.6 || t < 0) return; const [x, y] = PICTURE, out = 1 - sm(1.5, 2.6, t); g.save(); g.globalCompositeOperation = 'screen'
  if (part === 2) { const L = turns(), n = L.length - 1, u = still ? 1 : clamp(t / 1.1), P = L.slice(0, Math.max(4, Math.ceil(n * u))); glow(g, x + 24, y - 22, 30, 30, '#ff9d4a', 0.7 * u * out); ribbon(g, P, 6, fade('#ff9d4a', 0.4 * out)); ribbon(g, P, 2.1, fade('#ffe9b8', out)); for (let i = 0; i < 9; i++) { const v = still ? 1 : clamp((t - 0.35 - i * 0.09) / 0.3), a = (i / 9) * TAU + 0.2 + (still ? 0 : 0.7 * sm(0.3, 1.8, t)), k = 17 + 3 * v; if (v > 0) ribbon(g, [[x + 24 + Math.cos(a) * k, y - 22 + Math.sin(a) * k], [x + 24 + Math.cos(a) * (k + 4 * v), y - 22 + Math.sin(a) * (k + 4 * v)], [x + 24 + Math.cos(a) * (k + 8 * v), y - 22 + Math.sin(a) * (k + 8 * v)]], 2.2, fade('#ffe2a0', v * out)) } }
  else if (part === 1) for (let i = 0; i < 3; i++) { const v = t - 0.16 - (2 - i) * 0.34, a = clamp(v / 0.12) * out; if (a <= 0) continue; g.save(); g.translate(0, still || v > 0.44 ? 0 : -5.5 * Math.sin((Math.PI * v) / 0.44)); glow(g, x - [6, 22, 41][i], y - 2, 15, 15, '#ff8a4a', 0.5 * a); beast((p, w) => { ribbon(g, curve(p, false, 5), w, fade('#ffb06a', 0.95 * a)); ribbon(g, curve(p, false, 5), typeof w === 'number' ? w * 0.45 : (k) => w(k) * 0.45, fade('#fff0c8', 0.9 * a)) }, i); g.restore() }
  g.restore() }
/** Light goes up in one group of the big crystals, a piece after the other, the highest last. `t`: s since a hand was on it. */
export const chimes = (g: G, i: number, t: number, still: boolean) => { if (t > 3) return; const [X, Y, kind, s, f] = stands[i], out = 1 - sm(1.7, 3, t); g.save(); g.translate(X, Y); g.scale(s, s); g.globalCompositeOperation = 'screen'
  rings(f).forEach(([x, y, h, w, l], j) => { const v = still ? 1 : clamp((t - j * 0.17) / 0.4); if (v <= 0) return; const e = 1 - (1 - v) ** 2, at = (u: number) => [x + Math.sin(l) * h * u, y - Math.cos(l) * h * u], P = [0.06, 0.3, 0.55, 0.75, 0.95].map((u) => at(u * e)), [a, b] = at(0.9 * e); ribbon(g, P, w * 0.62, fade(HUE[kind], 0.42 * out)); ribbon(g, P, (k) => w * 0.24 * (0.4 + 0.6 * k), fade('#ffffff', 0.8 * out)); if (v < 1 || out > 0.6) glow(g, a, b, 10, 10, '#ffffff', 0.75 * out) }); g.restore() }
/** Its pieces, the small ones first: so high is each of them, and so it sounds. */
export const rings = (f: number) => [...SHAPES[f]].sort((a, b) => a[2] - b[2])
/** When the child comes near, light runs along the turning line, from the middle outward. */
export const wakes = (g: G, a: number, t: number, still: boolean) => { if (a < 0.02) return; const L = turns(), n = L.length - 1, f = still ? n : Math.min(n, ((t % 7) / 3.6) * n), P = L.slice(Math.max(0, (still ? 0 : f - n * 0.7) | 0), (f | 0) + 1), e = still ? 1 : clamp((7 - (t % 7)) / 2.4); g.globalCompositeOperation = 'screen'; if (P.length > 3) { ribbon(g, P, (v) => 5 * Math.sin(Math.PI * clamp(0.06 + v * 0.9)), fade('#ff9d4a', 0.3 * a * e)); ribbon(g, P, (v) => 1.7 * Math.sin(Math.PI * clamp(0.06 + v * 0.9)), fade('#ffe2a0', 0.95 * a * e)) } g.globalCompositeOperation = 'source-over' }
export let gems: { pic: Pic; halo: Pic; kind: number }[] = []
export function* makeInside(): Generator<void> {
  const H = ['#6fe6e6', '#b79cff', '#ff9fb4', '#ffd070'], out: typeof gems = []
  for (const [, , kind, s, f] of stands) { out.push({ kind, pic: layer(-52 * s, -100 * s, 104 * s, 112 * s, (g) => { g.scale(s, s); glow(g, 0, 4, 40, 9, '#070c26', 0.7); for (const [x, y, h, w, l] of SHAPES[f]) crystal(g, x, y, h, w, l, kind) }), halo: layer(-110 * s, -140 * s, 220 * s, 200 * s, (g) => { glow(g, 0, -34 * s, 108 * s, 96 * s, H[kind], 0.62); glow(g, 0, 8 * s, 80 * s, 24 * s, H[kind], 0.5) }, 0.5) }); yield }
  gems = out
}
let back: Pic | null = null, shaft: Pic | null = null
export const gatePic = () => (back ??= layer(210, 118, 226, 240, (g) => {
  // What is outside, as it is seen through water: light above, the green of the meadow below.
  trace(g, GATE); g.clip(); g.fillStyle = lin(g, 0, 126, 0, 350, [[0, '#d8f6f0'], [0.3, '#fbffee'], [0.55, '#c9efe0'], [0.72, '#9cd9c0'], [0.86, '#79c0b4'], [1, '#bfeee6']]); g.fillRect(200, 110, 240, 250)
  glow(g, 320, 215, 86, 78, '#fffef0', 0.9); for (const [x, y, w, h, c] of [[262, 296, 44, 16, '#86cd8c'], [360, 300, 60, 14, '#7cc49a'], [310, 312, 60, 12, '#a6dc9a'], [230, 280, 22, 40, '#b5e08e'], [232, 320, 20, 26, '#8ccf86']] as const) glow(g, x, y, w, h, c, 0.7)
}))
/** Wet stones along the foot of the opening, with a gap where one goes out. */
let sill: Pic | null = null
export const sillPic = () => (sill ??= layer(200, 326, 250, 40, (g) => {
  glow(g, 241, 352, 26, 8, '#f4ffd8', 0.75); poly(g, curve([[226, 344], [256, 344], [262, 350], [254, 356], [230, 356], [222, 351]], true, 5), '#8fc3bd'); poly(g, curve([[229, 344], [252, 344], [256, 348], [246, 352], [230, 351]], true, 5), '#e4f4d6')
  const r = rng(14); for (const [x, y, q] of [[212, 346, 9], [221, 350, 5], [263, 347, 6], [271, 350, 4], [279, 348, 5.5], [292, 350, 4], [396, 349, 5], [406, 347, 7.5], [417, 351, 5.5], [426, 346, 10], [438, 350, 7]]) pebble(g, x, y, q, (r() * 99) | 0, 0.42, 0.78)
}))
export const shaftPic = () => (shaft ??= layer(130, 200, 400, 330, (g) => { for (const [x, w, dx, a] of [[268, 40, -70, 0.2], [330, 60, 6, 0.24], [392, 34, 78, 0.18]]) poly(g, [[x - w / 2, 215], [x + w / 2, 215], [x + dx + w * 1.05, 520], [x + dx - w * 1.05, 520]], lin(g, 0, 215, 0, 520, [[0, fade('#eafff0', 0)], [0.22, fade('#eafff0', a)], [0.5, fade('#c4f2ea', a * 0.55)], [1, fade('#c4f2ea', 0)]])); glow(g, 326, 366, 130, 34, '#eafff0', 0.35) }, 0.5))
export const inFree = (x: number, y: number) => { if (Math.hypot(x - EXIT[0], (y - EXIT[1]) * 1.4) < 17) return true; if (Math.abs(x - ARCH[0]) < 13 && y > ARCH[1] + 6 && y < ARCH[1] + 30) return true; if (floorIn(x, y) < 12 || puddle(x, y) > 4) return false; for (const [a, b, , s] of stands) if (((x - a) / (34 * s)) ** 2 + ((y - b) / (12 * s)) ** 2 < 1) return false; for (const m of SING) if (((x - m.x) / 11) ** 2 + ((y - m.y) / 6) ** 2 < 1) return false; return true }
