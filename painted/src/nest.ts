/**
 * In the hollow of the old tree: warm bark, moss, a winter's store of acorns, and one that sleeps.
 * What the air of the finger does there stands in hollow.ts; here it is only painted.
 */
import { G, Pic, SHADES, TAU, clamp, curve, fade, glow, layer, leafy, lerp, lin, poly, put, ramp, ribbon, rng, sm, trace, tuft } from './lib'
import { LEAF, LONG, NUTS, TAIL, type Hollow } from './hollow'
let room: Pic | null = null, edge: Pic | null = null, back: Pic, front: Pic, head: Pic, fly: Pic, nutPic: Pic, split: Pic, paw: Pic, litter: Pic[]
const acorn = (g: G, x: number, y: number, s: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); poly(g, curve([[-5, -1], [-4.6, 5], [0, 10], [4.6, 5], [5, -1]], true, 5), '#a8692f'); poly(g, curve([[-4.4, -1], [-4, 5], [-0.6, 8.6], [0.6, 3], [0.4, -1]], true, 5), '#d99a4a'); ribbon(g, curve([[-3, 0], [-2.7, 4], [-1.4, 6.6]], false, 4), 1.2, '#f7cf85'); poly(g, curve([[-6.2, 0], [-5.4, -4.4], [0, -6.4], [5.4, -4.4], [6.2, 0], [0, 1.4]], true, 5), '#6b4433'); poly(g, curve([[-5.6, -0.8], [-4.6, -4], [0, -5.8], [1.6, -4.4], [-1, -1]], true, 4), '#9a6a48'); ribbon(g, [[0, -6], [0.6, -9]], 1.4, '#5a3a30'); g.restore() }
const FUR = ['#4a2628', '#773a2f', '#a4553a', '#cb7a4a', '#eeb27c'], CREAM = '#fbe6c0'
/** One lock of hair, thick at its root. */
const lock = (g: G, X: number, Y: number, d: number, l: number, w: number, c: string, bend = 0.25) => { const cx = Math.cos(d), cy = Math.sin(d), ex = X + Math.cos(d + bend) * l, ey = Y + Math.sin(d + bend) * l; g.beginPath(); g.moveTo(X - cy * w * 0.5, Y + cx * w * 0.5); g.quadraticCurveTo(X + cx * l * 0.55 - cy * w * 0.55, Y + cy * l * 0.55 + cx * w * 0.55, ex, ey); g.quadraticCurveTo(X + cx * l * 0.55 + cy * w * 0.4, Y + cy * l * 0.55 - cx * w * 0.4, X + cy * w * 0.5, Y - cx * w * 0.5); g.fillStyle = c; g.fill() }
const ear = (g: G, x: number, y: number, k: number) => {
  g.save(); g.translate(x, y); g.scale(k, k); for (const d of [-2.2, -0.6, 1, 2.4]) lock(g, d * 0.8, -9, -Math.PI / 2 + d * 0.16, 11 - Math.abs(d) * 1.4, 2.4, FUR[1], 0.12)
  poly(g, curve([[-7, 5], [-7.4, -3], [-3, -11], [1.4, -12], [5.6, -6], [7, 4]], true, 6), FUR[1]); poly(g, curve([[-6, 4], [-6, -3], [-2.6, -9.6], [1, -10.4], [3, -4], [2, 4]], true, 6), FUR[3]); poly(g, curve([[-3.4, 4], [-3.4, -2.4], [-0.8, -7.6], [2, -7.2], [4, -2], [4, 4]], true, 6), '#c97a66'); poly(g, curve([[-1.2, 4], [-1, -1], [1, -4.4], [3, -1.4], [3.4, 4]], true, 6), '#e8a68e'); g.restore()
}
const paint = () => {
  room = layer(-104, -104, 208, 208, (g) => {
    const r = rng(8); g.fillStyle = lin(g, 0, -100, 0, 100, [[0, '#2b1f35'], [0.5, '#543445'], [1, '#6d4440']]); g.fillRect(-110, -110, 220, 220)
    glow(g, 14, 16, 110, 90, '#e79a4e', 0.6)
    // The wood goes round the hollow in long bands.
    for (let i = 0; i < 26; i++) { const R = 46 + i * 3 + r() * 4, a0 = 2.9 + r() * 1.6, l = 0.7 + r() * 1.3, L: number[][] = []; for (let j = 0; j <= 16; j++) { const a = a0 + (l * j) / 16, z = R * (1 + 0.03 * Math.sin(a * 7 + i)); L.push([Math.cos(a) * z, 14 + Math.sin(a) * z * 1.04]) } ribbon(g, L, (t) => (2 + 3.4 * ((i * 0.618) % 1)) * Math.sin(Math.PI * t), fade(['#7d4f44', '#3a2638', '#a26a48', '#2d2036'][i % 4], 0.62)) }
    glow(g, 6, 34, 78, 48, '#ffcf7c', 0.42)
    // Its bed: old leaves, then moss.
    for (let i = 0; i < 64; i++) { const x = (r() - 0.5) * 200, y = 54 + Math.abs(x) * -0.12 + r() * 44, a = r() * TAU, l = 11 + r() * 8; g.save(); g.translate(x, y); g.rotate(a); poly(g, curve([[-l, 0], [0, -l * 0.36], [l, 0], [0, l * 0.36]], true, 4), ['#8d4f3a', '#b9713f', '#d79a4c', '#6d3f3c'][i % 4]); ribbon(g, [[-l * 0.8, 0], [l * 0.8, 0]], 0.8, fade('#f1c878', 0.6)); g.restore() }
    for (const [x, y, w, h, t] of [[-58, 74, 46, 18, 0.1], [58, 78, 50, 18, 0.08], [0, 88, 70, 20, 0.14], [-60, 71, 34, 11, 0.36], [54, 75, 36, 11, 0.32], [-4, 82, 52, 13, 0.4], [-66, 68, 18, 6, 0.6], [44, 72, 18, 6, 0.55], [-14, 78, 26, 7, 0.62]]) leafy(g, x, y, w, h, 7, ramp(SHADES.oak, t), r, { flat: 0.4 })
    // A dark nest for the store on the left, bare earth under the heap on the right.
    glow(g, -59, 56, 27, 15, '#2a1c26', 0.55); glow(g, LEAF[0], LEAF[1] + 4, 28, 17, '#2a1a22', 0.8)
  })
  front = layer(-104, 40, 208, 64, (g) => { const r = rng(31); for (const [x, y, w, h, t] of [[-34, 86, 40, 11, 0.12], [40, 88, 44, 11, 0.12], [-46, 82, 22, 6, 0.4], [-12, 85, 24, 5, 0.42], [32, 83, 26, 6, 0.4], [58, 82, 16, 5, 0.56], [-50, 79, 12, 4, 0.62]]) leafy(g, x, y, w, h, 6, ramp(SHADES.oak, t), r, { flat: 0.3 }); for (const [x, y] of [[-20, 82], [14, 86], [70, 82]]) tuft(g, x, y, 11, 6, x + 90, ['#3a8250', '#6bab4e', '#abd05c'], 0.1, 1.2) })
  // The sleeper: a round back, the tail laid about it, the head on its paws.
  back = layer(-60, -52, 120, 104, (g) => {
    const r = rng(3), O = curve([[-40, 14], [-37, -8], [-20, -27], [6, -34], [30, -24], [43, -2], [42, 18], [22, 29], [-22, 29]], true, 9); glow(g, 2, 28, 52, 12, '#1d1220', 0.7)
    // The edge of the coat is made of hair, and a warm light lies along the top of it.
    const fringe = (c: string, l: number, n: number, k: number) => { for (let i = 0; i < n; i++) { const q = ((i + r()) / n) * O.length, p = O[q | 0], o = O[((q | 0) + 1) % O.length], d = Math.atan2(o[1] - p[1], o[0] - p[0]); lock(g, p[0] * k, p[1] * k, d - 0.35, l * (0.7 + r() * 0.6), 2.6, c) } }
    fringe(FUR[1], 9, 60, 0.98); g.save(); trace(g, O); g.clip(); g.fillStyle = lin(g, -20, -36, 16, 34, [[0, '#d88a55'], [0.32, FUR[3]], [0.62, FUR[2]], [1, FUR[0]]]); g.fillRect(-60, -52, 120, 104)
    glow(g, -4, -26, 34, 17, '#f3b880', 0.75); glow(g, 34, 26, 34, 24, '#3a1d26', 0.55); glow(g, -34, 20, 22, 24, '#3a1d26', 0.5)
    // The hip, a round hill of its own.
    glow(g, 25, 12, 27, 25, '#de9159', 0.8); glow(g, 20, 1, 17, 12, '#f5bf88', 0.5); ribbon(g, curve([[-4, 27], [-3, 9], [9, -7], [25, -10]], false, 8), (t) => 4.2 * Math.sin(Math.PI * Math.min(1, t + 0.06)), fade('#4a2628', 0.42)); ribbon(g, curve([[0, 27], [1, 11], [12, -4], [26, -7]], false, 8), (t) => 2 * Math.sin(Math.PI * t), fade('#f8c792', 0.5)); g.restore()
  }, 3)
  head = layer(-36, -42, 66, 66, (g) => {
    const r = rng(9)
    ear(g, 10, -14, 0.92)
    const O = curve([[-25, 5], [-22, -5], [-14, -14], [-1, -18], [12, -13], [19, 0], [13, 13], [-5, 17], [-19, 13]], true, 8); for (let i = 0; i < 34; i++) { const p = O[(16 + r() * 44) | 0], q = Math.atan2(p[1], p[0] + 2); lock(g, p[0] * 0.94, p[1] * 0.94, q + 0.9, 6, 2.2, FUR[2]) }
    g.save(); trace(g, O); g.clip(); g.fillStyle = lin(g, -12, -18, 8, 18, [[0, '#dc9059'], [0.5, FUR[3]], [1, FUR[2]]]); g.fillRect(-36, -42, 66, 66); glow(g, -6, -12, 17, 9, '#f6c08a', 0.75); glow(g, 17, 10, 16, 15, '#5a2b2a', 0.45)
    glow(g, -15, 13, 19, 11, CREAM, 1); glow(g, -10, 14, 17, 8, CREAM, 0.9); glow(g, -4, -2, 9, 8, CREAM, 0.55); glow(g, 3, 8, 8, 6, '#f0876c', 0.4); glow(g, -21, 1, 9, 5, '#b86443', 0.35); g.restore()
    ribbon(g, curve([[-21, 8], [-18, 10.4], [-13.6, 9.2]], false, 4), 1.1, '#7a4038'); for (const [y, a] of [[6, -4], [8, 0], [9, 5]]) ribbon(g, curve([[-15, y], [-25, y + a * 0.6], [-33, y + a * 1.7]], false, 4), (t) => 0.8 * (1 - t), fade('#fff3d8', 0.8))
  }, 3)
  // The bark round the hole, thick and worn smooth, with moss on its lip.
  edge = layer(-124, -124, 248, 248, (g) => {
    const r = rng(12), O: number[][] = [], I: number[][] = [], M: number[][] = []; for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; O.push([Math.cos(a) * (113 + 5 * Math.sin(a * 5 + 1) + r() * 5), Math.sin(a) * (113 + 5 * Math.sin(a * 5 + 1) + r() * 5)]); const k = 93 + 3.4 * Math.sin(a * 3 + 2) + 2 * Math.sin(a * 8); I.push([Math.cos(a) * k, Math.sin(a) * k]); M.push([Math.cos(a) * (k + 9 + 3 * Math.sin(a * 6)), Math.sin(a) * (k + 9 + 3 * Math.sin(a * 6))]) }
    const ring = (a: number[][], b: number[][], c: string) => { g.beginPath(); for (const L of [curve(a, true, 4), curve(b, true, 4).reverse()]) { L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() } g.fillStyle = c; g.fill('evenodd') }
    ring(O, I, '#6b4d47'); ring(M, I, '#3b2b38'); for (let i = 0; i < 54; i++) { const a = r() * TAU, l = 0.1 + r() * 0.34, k = 104 + r() * 10, L: number[][] = []; for (let j = 0; j <= 8; j++) L.push([Math.cos(a + (l * j) / 8) * (k + Math.sin(j) * 1), Math.sin(a + (l * j) / 8) * (k + Math.sin(j) * 1)]); ribbon(g, L, (t) => (1.4 + 2.6 * ((i * 0.37) % 1)) * Math.sin(Math.PI * t), ['#a67d58', '#4c3743', '#8a6550', '#dbb37c'][Math.cos(a - 3.9) > 0.3 ? i % 4 : i % 3]) }
    for (const [a, w] of [[1.2, 26], [1.75, 34], [2.35, 24], [5.5, 18], [4.3, 16]]) { const x = Math.cos(a) * 106, y = Math.sin(a) * 106; for (const [t, k, d] of [[0.14, 1, 0], [0.4, 0.76, -3], [0.62, 0.42, -6]]) leafy(g, x + d * 0.6, y + d, w * k, w * 0.42 * k, 6, ramp(SHADES.oak, t), r, { flat: 0.2 }) }
    for (const [x, y] of [[-70, 92], [44, 104]]) tuft(g, x, y, 22, 9, x | 0, ['#23604e', '#3a8250', '#6bab4e', '#abd05c'], 0.15, 1.1)
  })
  fly = layer(-12, -12, 24, 24, (g) => { glow(g, 0, 0, 12, 12, '#ffe27e', 0.75); glow(g, 0, 0, 3.4, 3.4, '#fffbe0', 1) })
  nutPic = layer(-12, -14, 24, 28, (g) => acorn(g, 0, 0, 1.2, 0), 3)
  // The one that was forgotten: its shell has burst, and a white root looks for the earth.
  split = layer(-22, -20, 44, 44, (g) => {
    ribbon(g, curve([[1, 9], [2, 14], [-3, 18], [-10, 18], [-15, 21]], false, 7), (t) => 4.6 * (1 - 0.75 * t), '#a89a80'); ribbon(g, curve([[1, 8], [1.6, 13], [-3, 17], [-10, 17], [-15, 20]], false, 7), (t) => 3.9 * (1 - 0.8 * t), '#fffbea'); ribbon(g, curve([[-4, 17], [-5, 20], [-3, 23]], false, 4), (t) => 1.6 * (1 - t), '#fffbea')
    g.save(); g.scale(1.55, 1.55); poly(g, curve([[-5, -1], [-4.6, 5], [0, 10], [4.6, 5], [5, -1]], true, 5), '#7d4c33'); poly(g, curve([[-4.4, -1], [-4, 5], [-1.6, 8.2], [-0.4, 3], [-0.8, -1]], true, 5), '#b9783f')
    poly(g, curve([[-0.6, 0.6], [-1.9, 4], [0.1, 9.6], [2.4, 4.6], [1.2, 0.8]], true, 5), '#4a2b28'); poly(g, curve([[-0.1, 1.6], [-1.1, 4.6], [0.3, 8.8], [1.7, 4.8]], true, 5), '#f6e6b4'); poly(g, curve([[-6.2, 0], [-5.4, -4.4], [0, -6.4], [5.4, -4.4], [6.2, 0], [0, 1.4]], true, 5), '#5d3d33'); poly(g, curve([[-5.6, -0.8], [-4.6, -4], [0, -5.8], [1.6, -4.4], [-1, -1]], true, 4), '#8a5f45'); ribbon(g, [[0, -6], [0.6, -9]], 1.4, '#4d322c'); g.restore()
  }, 3)
  paw = layer(-26, -10, 34, 20, (g) => { const b = (p: number[][], c: string) => poly(g, curve(p, true, 6), c); b([[6, -5], [-10, -5.4], [-18, -5], [-21, 0], [-17, 5], [-8, 5.4], [6, 6]], FUR[1]); b([[6, -4], [-10, -4.6], [-17, -4.4], [-19.6, -0.6], [-15, 2.6], [-6, 3], [6, 3]], FUR[3]); for (const y of [-2.4, 0.2, 2.6]) { ribbon(g, [[-14, y], [-20.6, y + 0.4]], 0.9, FUR[1]); ribbon(g, curve([[-20, y - 0.6], [-22.4, y + 0.2], [-22.8, y + 1.6]], false, 3), (t) => 1.3 * (1 - t * 0.6), '#4a2d30') } }, 3)
  // Leaves of the oak, fallen last autumn.
  litter = ['#6f4140', '#94573c', '#b87a42', '#844538', '#c9954c'].map((c, i) => layer(-15, -9, 30, 18, (g) => {
    const P: number[][] = [[-13, 0]]; for (let j = 0; j < 4; j++) { const x = -9 + j * 5.2, w = [4.2, 6.2, 6.4, 4][j]; P.push([x, -w], [x + 2.6, -w * 0.52]) } P.push([13, 0]); const L: number[][] = []; for (let j = 3; j >= 0; j--) { const x = -9 + j * 5.2, w = [4.2, 6.2, 6.4, 4][j]; L.push([x + 2.6, w * 0.52], [x, w]) }
    const o = curve([...P, ...L], true, 5); poly(g, o.map(([x, y]) => [x + 0.4, y + 1.1]), fade('#2a1a22', 0.55)); poly(g, o, c); g.save(); g.beginPath(); o.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); g.fillStyle = fade('#ffe2a0', 0.17); g.fillRect(-14, -9, 28, 9); g.restore(); ribbon(g, curve([[-14.5, 0.8], [0, -0.4], [12, 0]], false, 5), 1.1, fade('#f3cf8c', 0.6)); for (let j = 0; j < 3; j++) for (const s of [-1, 1]) ribbon(g, [[-8 + j * 5.2, 0], [-5 + j * 5.2, s * (3 + (i % 2))]], 0.7, fade('#f3cf8c', 0.35))
  }, 3))
}
/** What the air can stir. `a` is how far it leans now. */
interface Hair { x: number; y: number; l: number; w: number; d: number; c: string; a: number; v: number }
const hairs: Hair[] = [], tufts: { t: number; s: number; l: number; w: number; c: string; a: number; v: number }[] = [], bed: { x: number; y: number; r: number; k: number; z: number; to: [number, number, number]; heap: number; a: number; v: number; dx: number; dy: number }[] = [], flies = [[-70, -14], [60, -36], [76, 14], [-38, -62], [30, -70]].map(([x, y]) => ({ x, y, dx: 0, dy: 0 }))
const strew = () => {
  const r = rng(77)
  for (let i = 0; i < 64; i++) { const u = r() * TAU, q = Math.sqrt(r()); const X = 16 + Math.cos(u) * 34 * q, Y = 33 + Math.sin(u) * 25 * q; hairs.push({ x: X, y: Y, l: 6 + r() * 5, w: 1 + r() * 0.9, d: 0.15 + ((X - 10) / 40) * 0.9, c: fade(Y < 28 + r() * 10 ? (r() < 0.6 ? FUR[4] : FUR[2]) : r() < 0.5 ? FUR[1] : FUR[3], 0.55), a: 0, v: 0 }) }
  hairs.sort((a, b) => a.y - b.y)
  for (let i = 0; i < 150; i++) { const e = i % 3 === 0, v = e ? (r() < 0.5 ? -1 : 1) * (0.86 + r() * 0.14) : (r() - 0.5) * 1.7, light = v + (r() - 0.5) * 0.9; tufts.push({ t: (i + r()) / 150, s: v, l: (e ? 10 : 9) + r() * 6, w: 1.5 + r() * 1.5, c: e ? (v > 0 ? '#f0b87f' : FUR[1]) : light > 0.7 ? '#f0b87f' : light > 0.1 ? '#d98d56' : light > -0.6 ? FUR[2] : FUR[1], a: 0, v: 0 }) }
  // Fourteen loose ones round the bed, and eleven in the heap that hides something.
  for (let i = 0; i < 14; i++) { const x = -52 + (i / 13) * 96 + (r() - 0.5) * 10, y = 78 + r() * 7 - Math.abs(x) * 0.05; bed.push({ x, y, r: r() * TAU, k: (r() * 5) | 0, z: 0.8 + r() * 0.3, to: [x, y, 0], heap: -1, a: 0, v: 0, dx: 0, dy: 0 }) }
  for (let i = 0; i < 11; i++) { const u = (i / 11) * TAU + r() * 0.5, q = i < 7 ? 13 : 5, x = LEAF[0] + Math.cos(u) * q, y = LEAF[1] + Math.sin(u) * q * 0.8 + 1, out = i % 2 ? -1 : 1; bed.push({ x, y, r: r() * TAU, k: i % 5, z: 1 + r() * 0.2, to: out > 0 ? [LEAF[0] + 13 + r() * 9, LEAF[1] - 16 + r() * 22, (r() - 0.5) * 3.4] : [LEAF[0] - 36 + r() * 12, LEAF[1] + 17 + r() * 6, (r() - 0.5) * 3.4], heap: r() * 0.35, a: 0, v: 0, dx: 0, dy: 0 }) }
}
const lie = (h: Hollow) => {
  const t = h.tail, up = t < 0 ? 0 : sm(0, 0.55, t) * (1 - sm(1.5, 2.1, t)), tight = t < 0 ? 0 : sm(1.8, 2.3, t) * (1 - sm(2.8, LONG.tail, t)), P = TAIL.map((p) => [...p])
  P[3][1] -= 5 * up + 1.5 * tight; P[4][0] += 7 * up; P[4][1] += 3 * up - 2.5 * tight; P[5][0] += 13 * up - 2.5 * tight; P[5][1] += 19 * up - 3 * tight; P[2][1] -= 3 * up; return { P, up, tight }
}
let last = 0
/** One step of all that hangs loosely. It is only for the eye, so it follows the picture's own pace. */
const stir = (h: Hollow, t: number, calm: number) => {
  const dt = clamp(t - last, 0, 0.05); last = t
  const wind = (x: number, y: number) => { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy) || 1, n = Math.exp(-(d * d) / 700), p = (h.puffs * 210) / d; return [(h.vx + Math.max(-1, Math.min(1, dx / 9)) * Math.min(150, p * 9)) * n * calm, (h.vy + Math.max(-1, Math.min(1, dy / 9)) * Math.min(150, p * 9)) * n * calm] }
  const lean = (q: { a: number; v: number }, f: number, k = 90, z = 7) => { q.v += (f - k * q.a - z * q.v) * dt; q.a = clamp(q.a + q.v * dt, -1.5, 1.5) }
  for (const q of hairs) { const [a, b] = wind(q.x, q.y); lean(q, (b * Math.cos(q.d) - a * Math.sin(q.d)) * 3.4) }
  const { P } = lie(h), T = curve(P, false, 6); for (const q of tufts) { const p = T[Math.round(q.t * (T.length - 1))], [a, b] = wind(p[0], p[1] + q.s * 8); lean(q, (a - b) * 1.2) }
  for (const q of bed) { const [a, b] = wind(q.x + q.dx, q.y + q.dy); lean(q, (a + b) * 0.9, 50, 5); q.dx += (a * 0.24 - q.dx * 2.6) * dt * 2; q.dy += (b * 0.16 - q.dy * 2.6) * dt * 2 }
  for (const q of flies) { const [a, b] = wind(q.x + q.dx, q.y + q.dy); q.dx += (a * 0.8 - q.dx * 0.9) * dt; q.dy += (b * 0.8 - q.dy * 0.9) * dt }
}
/** The bark round the hole: the rim of the close view. */
export const bark = () => { if (!room) { paint(); strew() } return edge! }
/** What is seen in the round (closeup.ts). */
export const nest = (g: G, t: number, still: boolean, h: Hollow) => {
  bark(); stir(h, t, still ? 0.45 : 1)
  const seen = g.globalAlpha, n = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.5), { P, up, tight } = lie(h), eye = h.eye < 0 ? 0 : sm(0, 0.35, h.eye) * (1 - sm(1.7, 2.25, h.eye)), sway = still ? 0 : 1
  put(g, room!)
  const hair = (X: number, Y: number, d: number, l: number, w: number, c: string, b?: number) => lock(g, X, Y, d, l, w, c, b)
  const nut = (X: number, Y: number, a: number, z = 1) => { g.save(); g.translate(X, Y); g.rotate(a); g.scale(z, z); put(g, nutPic); g.restore() }
  // The sleeper breathes.
  g.save(); g.translate(16, 40); g.scale(0.94, 0.94 * (0.985 + 0.03 * n)); put(g, back, 0, -4); g.restore(); for (const q of hairs) hair(q.x, 40 + (q.y - 40) * (0.985 + 0.03 * n), q.d + q.a, q.l * (1 + 0.7 * Math.min(1, Math.abs(q.a))), q.w * (1 + 0.5 * Math.min(1, Math.abs(q.a))), q.c)
  // The store, and what the paw is doing.
  const f = h.nut, got = f >= 0 && h.under < NUTS.length, rock = f < 0 ? 0 : Math.exp(-f * 2.2) * Math.sin(f * 15) * 0.55, REST_AT = [[-45, 65], [-38, 69], [-53, 68]], TURN = [-0.4, 0.8, -1.7]
  NUTS.forEach(([a, b], i) => { if (i < h.under) return; if (got && i === h.which) return; nut(a, b, TURN[i] + (i === 0 || f >= 0 ? rock * 0.4 : 0), 1.02) })
  for (let i = 0; i < h.under; i++) nut(REST_AT[i][0], REST_AT[i][1] - (f >= 0 ? Math.abs(rock) * 2 : 0), 0.5 + i + rock * (i ? 0.3 : 0.6))
  // The head on its paws.
  g.save(); g.translate(-17, 46 - eye * 1.6 - n * 0.6); g.rotate(-0.03 * eye + (up > 0 ? 0.012 * Math.sin(h.tail * 26) * up : 0)); g.scale(0.94, 0.94)
  g.save(); g.translate(-8, -14); g.rotate(-Math.sin(h.ear * 12) * 0.3 * h.ear); ear(g, 0, -2, 1); g.restore(); put(g, head)
  g.fillStyle = '#c4625c'; const nose = 1 + 0.14 * up * Math.sin(h.tail * 24); g.beginPath(); g.ellipse(-20.8, 4, 3 * nose, 2.4 * nose, 0.2, 0, TAU); g.fill(); g.fillStyle = '#f2a99a'; g.beginPath(); g.ellipse(-21.6, 3.2, 1.1, 0.7, 0.2, 0, TAU); g.fill()
  // One eye opens a little, looks at the air, and is content.
  if (eye > 0.05) { const lx = clamp((h.x + 20) / 60, -1, 1) * 0.9, ly = clamp((h.y - 44) / 60, -1, 1) * 0.6; g.fillStyle = '#33202c'; g.beginPath(); g.ellipse(-3.6, -2, 3.7, 4 * eye, 0.1, 0, TAU); g.fill(); g.fillStyle = '#7a4a2e'; g.beginPath(); g.ellipse(-3.4 + lx, -1.4 + ly, 2.3, 2.5 * eye, 0, 0, TAU); g.fill(); g.fillStyle = '#20121c'; g.beginPath(); g.ellipse(-3.4 + lx * 1.3, -1.6 + ly, 1.4, 1.7 * eye, 0, 0, TAU); g.fill(); g.fillStyle = '#fff7e2'; g.beginPath(); g.arc(-4.8, -2.6 * eye - 0.2, 1.05 * eye, 0, TAU); g.fill()
    // The lid stays half down: it is far too sleepy to be afraid.
    g.fillStyle = '#dd955e'; g.beginPath(); g.ellipse(-3.6, -4.8 - 1.2 * eye, 5.2, 3.4, 0.08, 0, TAU); g.fill(); ribbon(g, curve([[-8, -1.2 - 0.9 * eye], [-3.6, -2 - 1.2 * eye], [0.6, -1.4 - 0.9 * eye]], false, 5), 1.5, '#4a2d30') }
  if (eye < 0.6) ribbon(g, curve([[-7.4, -2.2], [-3.4, 0.9 - 0.5 * tight], [0.8, -2]], false, 5), 1.5, '#4a2d30'); g.restore()
  if (f >= 0) {
    // It rocks; a sleepy paw feels for it and draws it in under the chin.
    const [ax, ay] = got ? NUTS[h.which] : REST_AT[0], reach = sm(0.45, 1.05, f), pull = got ? sm(1.2, 2.2, f) : 0, [bx, by] = REST_AT[Math.min(2, h.under)], X = lerp(ax, bx, pull), Y = lerp(ay, by, pull) + Math.sin(Math.PI * pull) * 2, away = sm(2.35, LONG.nut, f)
    if (got) nut(X, Y, TURN[h.which] + rock - pull * 1.4 + (0.5 + h.under - TURN[h.which] + 1.4) * sm(0.6, 1, pull)); const hx = lerp(lerp(-30, X + 9, reach), -30, away), hy = lerp(lerp(66, Y + 1, reach), 66, away), an = Math.atan2(66 - hy, -26 - hx), pat = Math.sin(clamp(f - 1.05, 0, 0.15) / 0.15 * Math.PI) * 1.5
    if (reach > 0.02 && away < 0.98) { g.save(); const arm = Math.hypot(66 - hy, -26 - hx); if (arm > 6) ribbon(g, curve([[-24, 67], [(-24 + hx) / 2, (66 + hy) / 2 + 3], [hx, hy]], false, 6), () => 9.4, FUR[1]), ribbon(g, curve([[-24, 66], [(-24 + hx) / 2, (66 + hy) / 2 + 1.6], [hx, hy - 0.8]], false, 6), () => 7, FUR[2]); g.translate(hx, hy + pat); g.rotate(an * 0.8); g.scale(0.62, 0.72); put(g, paw); g.restore() }
  }
  // The tail, laid over the nose like a blanket.
  const T = curve(P, false, 9), N = T.length - 1, wide = (q: number) => (12 + 11 * Math.sin(Math.PI * Math.min(1, q * 0.85 + 0.1))) * (1 + 0.14 * up - 0.05 * tight) * (1 - 0.5 * sm(0.84, 1, q)) + n * 0.5
  ribbon(g, T.map(([a, b]) => [a, b + 2]), (q) => wide(q) + 2.6, fade('#2a1a22', 0.5)); ribbon(g, T.map(([a, b]) => [a, b + 1.2]), (q) => wide(q) + 1, FUR[0]); ribbon(g, T, wide, FUR[2]); ribbon(g, T.map(([a, b]) => [a, b - 1.6]), (q) => wide(q) * 0.72 * Math.min(1, q * 5 + 0.25), '#b9663f'); ribbon(g, T.map(([a, b]) => [a, b - 3]), (q) => wide(q) * 0.42 * Math.min(1, q * 5 + 0.25), FUR[3])
  for (const q of tufts) { const i = Math.min(N - 1, Math.round(q.t * N)), p = T[i], o = T[i + 1], d = Math.atan2(o[1] - p[1], o[0] - p[0]), w = wide(q.t) / 2; hair(p[0] - Math.sin(d) * q.s * w, p[1] + Math.cos(d) * q.s * w, d + q.s * (0.5 + 0.6 * up) + q.a, q.l * (1 + 0.25 * up), q.w, q.c, q.s * 0.35) }
  for (let i = -3; i <= 3; i++) { const p = T[N], o = T[N - 4], d = Math.atan2(p[1] - o[1], p[0] - o[0]); hair(p[0] + Math.sin(d) * -i * 1.7, p[1] + Math.cos(d) * i * 1.7, d + i * 0.2 + tufts[140 + i].a, 11 - Math.abs(i), 3, i % 2 ? '#d98d56' : '#f0b87f') }
  // What lies at the edge: old leaves, and under them the one it forgot.
  const open = h.leaf < 0 ? 0 : h.leaf / LONG.leaf; if (open > 0) { g.save(); g.translate(LEAF[0] - 1, LEAF[1] - 8); g.rotate(0.12); const z = 1 + 0.1 * sm(0.2, 0.9, open); g.scale(z, z); put(g, split); g.restore() }
  const leaf = (q: (typeof bed)[number]) => { const o = q.heap < 0 ? 0 : sm(q.heap * 0.6, 0.55 + q.heap, open), w = sway * 0.03 * Math.sin(t * 1.1 + q.r * 3); g.save(); g.translate(lerp(q.x, q.to[0], o) + q.dx, lerp(q.y, q.to[1], o) + q.dy - Math.sin(Math.PI * o) * 5); g.rotate(q.r + q.to[2] * o + q.a * 0.6 + w); g.scale(q.z, q.z * (1 - 0.35 * Math.abs(q.a))); put(g, litter[q.k]); g.restore() }
  for (const q of bed) if (q.heap >= 0) leaf(q)
  put(g, front); for (const q of bed) if (q.heap < 0) leaf(q)
  for (const [i, q] of flies.entries()) { const v = clamp(0.42 + 0.58 * (still ? 0.6 : Math.sin(t * (0.7 + i * 0.13) + i * 2.1))); g.globalAlpha = v * seen; put(g, fly, q.x + q.dx + sway * 2 * Math.sin(t * 0.6 + i), q.y + q.dy + sway * 2 * Math.cos(t * 0.5 + i * 2)) }
  g.globalAlpha = seen
}
