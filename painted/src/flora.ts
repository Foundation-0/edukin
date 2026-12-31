/**
 * Trees, bushes and all that stands. A crown is 5 to 10 great clusters; the whole plant is painted ready in nine leans,
 * from still to a strong gust, and each cluster goes a little its own way in them. The page then only picks the lean.
 */
import { A, AIMS, PIECE, SHADES, TAU, brushes, cell, clamp, closely, curve, fade, flower, G, glow, layer, leafy, leaves, lerp, lin, canvas, cluster, Pic, poly, put, ramp, ribbon, rng, trace, tuft } from './lib'
import type { Kind } from './growth'
import { blades, spread } from './tile'
const LEANS = 9
/** Its leans; and the trunk alone, that stays when the leaves open. */
export interface Design { pics: Pic[]; sway: number; wood?: Pic }
const BARK = { oak: ['#3b2f40', '#6b4d47', '#a67d58', '#dbb37c'], pine: ['#55303a', '#9c573f', '#dc9158', '#f8c888'], birch: ['#8590a8', '#d6d6cd', '#fffaf0', '#fffdf6'], dark: ['#25293c', '#443f50', '#756459', '#a88f76'] }
type Bark = string[]
/** A limb that tapers: one tone in the light, one in the middle, one in the shade. */
function limb(g: G, p: number[][], w0: number, w1: number, b: Bark) {
  const c = curve(p, false, 6), f = (t: number) => lerp(w0, w1, t ** 0.8); ribbon(g, c, f, b[1]); g.save(); g.clip()
  ribbon(g, c.map(([x, y], i) => [x + f(i / c.length) * 0.34, y]), (t) => f(t) * 0.6, b[0]); ribbon(g, c.map(([x, y], i) => [x - f(i / c.length) * 0.36, y]), (t) => f(t) * 0.36, b[2]); ribbon(g, c.map(([x, y], i) => [x - f(i / c.length) * 0.44, y]), (t) => f(t) * 0.12, b[3])
  // From near: the furrows of the bark. They run along the wood, dark with a light lip, and none is as long as the trunk.
  if (closely() && w0 > 2) { const n = c.length, m = Math.min(120, Math.round(w0 * n * 0.34)); g.lineCap = 'round'; for (let i = 0; i < m; i++) { const q = (s: number) => cell(i, Math.round(w0 * 10 + p[0][0]), s), u = Math.floor(q(1) * (n - 3)), l = 2 + ((q(2) * 5) | 0), e = (q(3) - 0.5) * 0.94, pts = c.slice(u, u + l + 1).map(([x, y], j) => [x + e * f((u + j) / n) + 0.22 * Math.sin((u + j) * 1.7 + i), y]); if (pts.length < 3) continue; for (const [d, col, a, w] of [[0, b[0], 0.55, 0.28], [-0.26, b[3], 0.3, 0.16]] as const) { trace(g, pts.map(([x, y]) => [x + d, y]), false); g.strokeStyle = fade(col, a); g.lineWidth = w * (0.6 + 0.8 * q(4)); g.stroke() } } }
  g.restore()
}
interface Heap { x: number; y: number; rx: number; ry: number; tone: number; front: number }
interface Plan { w: number; bark: keyof typeof BARK; trunk: number[][]; tw: [number, number]; arms: number[][][]; heaps: number[][]; leaf: number; flat: number; roots?: number }
const PLAN: Record<string, Plan> = {
  // The old one: wide, leaning a little, with a hollow in it.
  old: { w: 92, bark: 'oak', tw: [32, 20], leaf: 7.4, flat: 0.3, roots: 1, trunk: [[2, 1], [-1, -18], [3, -36], [-1, -60]], arms: [[[-4, -38], [-22, -52], [-46, -64]], [[5, -40], [24, -54], [50, -66]], [[0, -50], [-6, -70], [-14, -84]]], heaps: [[-10, -124, 34, 23, 0.02, 0], [36, -112, 32, 22, -0.05, 0], [-56, -68, 31, 20, 0, 1], [58, -71, 32, 21, -0.09, 1], [-38, -98, 34, 23, 0.05, 1], [24, -92, 36, 23, -0.03, 1], [-4, -72, 34, 18, -0.08, 1], [-18, -116, 28, 18, 0.1, 1]] },
  oak: { w: 62, bark: 'oak', tw: [14, 5], leaf: 6.4, flat: 0.3, trunk: [[0, 1], [-1, -16], [2, -30], [0, -44], [2, -60]], arms: [[[0, -24], [-11, -36], [-24, -44]], [[1, -28], [13, -40], [26, -46]]], heaps: [[0, -88, 26, 18, 0.02, 0], [26, -70, 23, 16, -0.07, 0], [-32, -56, 23, 15, 0, 1], [32, -52, 22, 14, -0.1, 1], [-14, -68, 26, 17, 0.07, 1], [12, -58, 24, 14, -0.04, 1]] },
  // Another oak: forked low, one arm far out.
  oak2: { w: 62, bark: 'oak', tw: [13, 4], leaf: 6.2, flat: 0.32, trunk: [[2, 1], [4, -12], [-2, -26], [-7, -42], [-6, -62]], arms: [[[1, -12], [11, -25], [18, -50]], [[12, -26], [26, -36], [38, -40]], [[-4, -30], [-16, -40], [-28, -42]]], heaps: [[-6, -80, 24, 16, 0.03, 0], [22, -74, 24, 17, -0.05, 0], [40, -50, 20, 12, -0.08, 1], [-32, -52, 23, 14, 0.03, 1], [-14, -66, 24, 15, 0.08, 1], [17, -58, 22, 14, -0.02, 1]] },
  round2: { w: 42, bark: 'dark', tw: [8, 4], leaf: 5.6, flat: 0.28, trunk: [[0, 1], [-4, -12], [3, -28], [1, -44]], arms: [[[-1, -20], [-10, -30], [-17, -34]], [[2, -28], [11, -38], [18, -48]]], heaps: [[4, -84, 17, 14, 0.05, 0], [16, -66, 18, 14, -0.07, 0], [-16, -44, 18, 11, 0.02, 1], [-7, -66, 19, 14, 0.06, 1], [12, -52, 17, 11, -0.05, 1]] },
  round: { w: 46, bark: 'dark', tw: [10, 5], leaf: 5.8, flat: 0.28, trunk: [[0, 1], [2, -14], [-1, -32]], arms: [[[0, -20], [-8, -30], [-16, -38]], [[0, -22], [9, -31], [16, -38]]], heaps: [[10, -66, 20, 15, -0.05, 0], [-7, -74, 21, 15, 0.05, 0], [-20, -48, 19, 13, 0.03, 1], [19, -46, 18, 12, -0.09, 1], [-2, -56, 22, 14, 0.04, 1]] },
  may: { w: 34, bark: 'dark', tw: [7, 3.5], leaf: 4.6, flat: 0.25, trunk: [[0, 1], [4, -12], [-1, -26], [3, -36]], arms: [[[1, -16], [-8, -26], [-15, -30]], [[0, -24], [9, -32], [15, -34]]], heaps: [[4, -56, 15, 11, 0.03, 0], [-14, -40, 14, 9, 0.03, 1], [16, -40, 14, 9, -0.06, 1], [1, -46, 15, 10, 0.05, 1]] },
  pine: { w: 52, bark: 'pine', tw: [9, 3.4], leaf: 5, flat: 0.62, trunk: [[0, 1], [4, -20], [-3, -44], [5, -68], [1, -88]], arms: [[[-1, -46], [-14, -52], [-29, -56]], [[3, -60], [16, -66], [29, -66]], [[2, -78], [-8, -84], [-17, -88]]], heaps: [[2, -80, 16, 6.5, -0.1, 0], [-31, -61, 19, 8, 0.02, 1], [31, -71, 18, 7.6, -0.06, 1], [-15, -92, 18, 8, 0.05, 1], [11, -101, 19, 9, 0.06, 1]] },
  // It has leaned over the edge all its life.
  bent: { w: 58, bark: 'pine', tw: [10, 3.2], leaf: 5, flat: 0.62, trunk: [[0, 2], [-7, -13], [-5, -29], [11, -43], [29, -50]], arms: [[[-5, -27], [-18, -35], [-30, -38]], [[9, -42], [13, -56], [10, -66]]], heaps: [[23, -46, 13, 5, -0.13, 0], [-31, -43, 17, 7.4, 0, 1], [36, -58, 20, 8, -0.03, 1], [-6, -60, 14, 6, 0.04, 1], [12, -74, 19, 8.6, 0.07, 1]] },
}
/** The dice for one picture are thrown beforehand: so it is the same picture each time it is painted. */
const again = (r: () => number, n: number, fn: (g: G, r: () => number) => void) => { const D = Array.from({ length: n }, r); return (g: G) => { let i = 0; fn(g, () => D[i++]) } }
/** Is somebody at home in the hollow of the old oak? A light there calls, so it is dark until it can answer. */
export const DEN = { lit: false }
function planted(name: string, pal: string[], seed: number, o: { hollow?: boolean; blossom?: string[]; berries?: boolean } = {}): Design {
  const p = PLAN[name], r = rng(seed * 17 + 3), bark = BARK[p.bark], top = Math.max(...p.heaps.map((h) => h[3] - h[1])) + 10, W = p.w
  const heaps: Heap[] = p.heaps.map(([x, y, rx, ry, tone, front]) => ({ x, y, rx, ry, tone, front })), pics = heaps.map((h, i) => layer(-h.rx - 11, -h.ry - 11, 2 * h.rx + 22, 2 * h.ry + 22, again(r, o.blossom ? 5 * Math.ceil(h.rx * 1.7) : 0, (g, r) => {
    cluster(g, 0, 0, h.rx, h.ry, pal, seed * 31 + i, h.tone, p.leaf, p.flat)
    if (o.blossom) for (let q = 0; q < h.rx * 1.7; q++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.95; flower(g, Math.cos(a) * h.rx * d, Math.sin(a) * h.ry * d - 1, 1.3 + r() * 0.9, o.blossom[(r() * o.blossom.length) | 0], r() * 6, '#f6c86a') }
  })))
  const ph = heaps.map(() => r() * TAU)
  const arms = (g: G) => { for (const a of p.arms) limb(g, a, p.tw[0] * 0.5, 2.6, bark) }
  /** Leaves before the wood: so that every arm goes up into them and none ends in the air. */
  const sprigs = (g: G, s: number) => { const q = rng(seed * 7 + 2); for (const a of p.bark === 'pine' ? [...p.arms, p.trunk] : p.arms) { const c = curve(a, false, 6); for (const [u, k] of a === p.trunk ? [[1, 1.2]] : [[0.62, 0.62], [0.82, 0.9], [1, 1.1]]) { const [x, y] = c[Math.min(c.length - 1, (u * (c.length - 1)) | 0)], z = p.leaf * 1.5 * k, X = x + s * (-y / 90) * 4 + (q() - 0.5) * 4, Y = y + 1 + (q() - 0.5) * 3; leafy(g, X, Y + 1.5, z, z * 0.55, p.leaf * 0.8, ramp(pal, 0.16), q, { flat: p.flat }); leafy(g, X - 1, Y, z * 0.8, z * 0.42, p.leaf * 0.72, ramp(pal, 0.36 - x / 260), q, { flat: p.flat }); leafy(g, X - 2.4, Y - 1.2, z * 0.42, z * 0.22, p.leaf * 0.62, ramp(pal, 0.58 - x / 240), q, { flat: p.flat }) } } }
  const wood = (g: G) => {
    const k = p.tw[0] / 10; for (const [x, y, w] of [[-9, 2.6, 5], [8, 3, 5], [1, 4.4, 4.4]]) { /* The roots of the great oak go into the ground close to it: farther out only their red tips would be seen, through the grass. */ const e = p.roots ? 0.48 : 1; limb(g, [[x * 0.2 * k, -8 * k], [x * 0.5 * k * e, -1.4 * k], [x * k * e, y * k * (p.roots ? 0.34 : 0.7)]], w * k, 0.8, bark) }
    limb(g, p.trunk, p.tw[0], p.tw[1], bark)
    if (p.roots) { for (const [x, y, l, a] of [[-7, -12, 16, -1.5], [6, -14, 20, -1.6], [-3, -34, 15, -1.45], [8, -40, 12, -1.6]]) ribbon(g, curve([[x, y], [x + Math.cos(a) * l * 0.5 + 1, y + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]]), 1.2, fade('#33283a', 0.7)); leafy(g, -8, -2, 7, 5, 3, '#4f8b4c', rng(4)); leafy(g, -9, -4, 5, 3, 2.6, '#8fbf58', rng(5)) }
    if (o.hollow) { // A hollow with a small warm light in it, when its turn has come.
      const q = curve([[-5, -27], [1, -32], [6, -26], [5.5, -17], [0, -13], [-5, -17]], true, 5); poly(g, q.map(([x, y]) => [x * 1.34, (y + 22) * 1.26 - 22]), '#8d6750'); poly(g, q.map(([x, y]) => [x * 1.2 + 0.7, (y + 22) * 1.14 - 21.4]), '#4a3440'); poly(g, q, '#241c36'); g.save(); trace(g, q); g.clip(); if (DEN.lit) { glow(g, 1, -14, 7, 8, '#ffc45e', 0.95); glow(g, 0.6, -14, 3, 3.4, '#fff3c0', 0.9) } g.restore()
    }
  }
  const out: Pic[] = []
  for (let k = 0; k < LEANS; k++) {
    const s = k / (LEANS - 1)
    out.push(layer(-W, -top, 2 * W + 8, top + 8, (g) => {
      const one = (i: number) => { const h = heaps[i], a = -h.y / 90, l = s * a * 5.2 + Math.sin(s * 5 + ph[i]) * 0.7 * a; g.save(); g.translate(h.x + l, h.y + s * a * 0.8 + Math.cos(s * 4 + ph[i]) * 0.4); g.rotate(0.05 * s * Math.sin(ph[i] + s * 2) + 0.012 * s); put(g, pics[i]); g.restore() }
      heaps.forEach((h, i) => { if (!h.front) one(i) }); arms(g); wood(g); sprigs(g, s)
      heaps.forEach((h, i) => { if (h.front) { g.save(); g.globalCompositeOperation = 'source-atop'; glow(g, h.x + 5, h.y + h.ry * 0.5, h.rx * 1.12, h.ry * 1.1, '#0f3344', 0.5); g.restore(); one(i) } })
      if (o.berries) { const q = rng(9); for (const h of heaps) if (h.front) for (let i = 0; i < 4; i++) { const x = h.x + (q() - 0.5) * h.rx * 1.4 + s * 3, y = h.y + (q() - 0.2) * h.ry; for (const [a, b] of [[0, 0], [2.2, 0.6], [0.8, 2]]) { g.fillStyle = '#b8303c'; g.beginPath(); g.arc(x + a, y + b, 1.4, 0, TAU); g.fill(); g.fillStyle = '#ff9a78'; g.beginPath(); g.arc(x + a - 0.4, y + b - 0.5, 0.5, 0, TAU); g.fill() } } }
    }))
  }
  return { pics: out, sway: 1, wood: layer(-p.tw[0] * 1.6 - 6, p.heaps[0][1], p.tw[0] * 3.2 + 12, 10 - p.heaps[0][1], (g) => { g.beginPath(); g.rect(-99, o.hollow ? -44 : -26, 198, 60); g.clip(); wood(g); g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, o.hollow ? -44 : -26, 0, o.hollow ? -30 : -14, [[0, '#000'], [1, 'rgba(0,0,0,0)']]); g.fillRect(-99, -60, 198, o.hollow ? 30 : 46) }) }
}
/** Birch: white and thin, its leaves in hanging curtains with air between. */
function birch(seed: number): Design {
  const r = rng(seed * 7 + 1), pal = SHADES.birch, tr = [[0, 1], [3, -24], [-1, -50], [5, -78], [4, -98]], L: number[][] = []
  for (const [bx, by, n, rad] of [[-20, -62, 6, 11], [24, -70, 6, 11], [-10, -90, 6, 10], [7, -100, 5, 9], [6, -78, 6, 12], [-6, -66, 5, 9], [15, -56, 4, 8]]) for (let i = 0; i < n; i++) L.push([bx + (r() - 0.5) * 2 * rad, by + (r() - 0.5) * rad, 13 + r() * 13, r()])
  L.sort((a, b) => a[3] - b[3])
  const out: Pic[] = []
  for (let k = 0; k < LEANS; k++) { const s = k / (LEANS - 1); out.push(layer(-44, -118, 96, 126, (g) => {
    const sprays = (from: number, to: number) => { for (let i = from; i < to; i++) { const [x, y, l, v] = L[i], q = rng(i * 7), a = (-y - 40) / 60, X = x + s * a * 5, t = clamp(0.16 + v * 0.6 - x / 200 + (-y - 60) / 200); const p = curve([[X, y], [X + s * l * 0.14, y + l * 0.5], [X + s * l * 0.42 + Math.sin(i + s * 5) * 0.6, y + l]], false, 5); const A1: number[][] = [], B1: number[][] = []; p.forEach(([a1, b1], j) => { const e = j / p.length; for (const d of [-1, 1]) (d < 0 ? A1 : B1).push([a1, b1, 4.4 * (1 - e * 0.35), Math.PI / 2 + d * (0.75 + q() * 0.3) - s * 0.3]) }); leaves(g, B1, ramp(pal, t - 0.12)); leaves(g, A1, ramp(pal, t + 0.1)) } }
    sprays(0, 16); for (const a of [[[0, -44], [-10, -62], [-21, -67]], [[2, -54], [14, -72], [25, -76]], [[3, -68], [-6, -86], [-13, -91]]]) limb(g, a.map(([x, y]) => [x + s * ((-y - 40) / 60) * 5, y]), 2.8, 0.9, BARK.birch)
    limb(g, tr.map(([x, y]) => [x + s * (y / 98) ** 2 * 5, y]), 6, 1.8, BARK.birch); const q = rng(seed); for (let i = 0; i < 13; i++) { const y = -4 - i * 5.6 - q() * 2, x = (y > -24 ? lerp(0, 3, -y / 24) : y > -50 ? lerp(3, -1, (-y - 24) / 26) : lerp(-1, 5, (-y - 50) / 28)) + s * (y / 98) ** 2 * 5; ribbon(g, [[x - 1 - q() * 1.4, y], [x + 0.4, y - 0.2], [x + q() * 2, y - 0.5]], 1.1 + q(), '#575374') }
    sprays(16, L.length)
  })) } return { pics: out, sway: 1.1, wood: layer(-8, -34, 18, 40, (g) => { g.beginPath(); g.rect(-9, -34, 20, 40); g.clip(); limb(g, tr, 6, 1.8, BARK.birch); const q = rng(seed); for (let i = 0; i < 5; i++) { const y = -4 - i * 5.6 - q() * 2, x = y > -24 ? lerp(0, 3, -y / 24) : 2.6; ribbon(g, [[x - 1 - q() * 1.4, y], [x + 0.4, y - 0.2], [x + q() * 2, y - 0.5]], 1.1 + q(), '#575374') } }) }
}
/** Spruce: tiers of drooping boughs, each in three tones, no two trees with the same outline. */
function spruce(seed: number, H: number, W: number, n: number): Design {
  const r = rng(seed * 71 + 5), pal = SHADES.spruce, T = Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return { u, y: -H + 8 + u * (H - 22), w: W * (0.16 + 0.84 * u ** 0.8) * (0.84 + r() * 0.3), dx: (r() - 0.5) * 3, ph: r() * 6, r: Array.from({ length: 26 }, r) } }), out: Pic[] = []
  for (let k = 0; k < LEANS; k++) { const s = k / (LEANS - 1); out.push(layer(-W - 10, -H - 6, 2 * W + 22, H + 12, (g) => {
    limb(g, [[0, 2], [0, -14]], 6, 5, BARK.dark)
    for (let i = n - 1; i >= 0; i--) { const { u, y, w, dx, ph, r: q } = T[i], X = dx + s * (1 - u) * 5 + Math.sin(s * 4 + ph) * 0.5, h = (H / n) * 1.25
      for (const [row, col, ww] of [[0, ramp(pal, 0.14), 1], [1, ramp(pal, 0.4), 0.94], [2, ramp(pal, 0.64), 0.8]] as const) {
        g.beginPath(); g.moveTo(X, y - h * 0.8); const m = Math.max(3, Math.round(w / 4.2)), a0 = row === 2 ? -1 : -1, a1 = row === 2 ? 0.16 : row === 1 ? 0.72 : 1
        const P: number[][] = []; for (let j = 0; j <= m; j++) { const v = lerp(a0, a1, j / m), e = q[(j * 3 + row * 7) % 26]; P.push([X + v * w * ww, y + h * (0.62 - row * 0.2 - 0.34 * Math.abs(v) ** 1.6 + e * 0.2)]) }
        g.quadraticCurveTo(X + a0 * w * ww * 0.4, y - h * 0.1, P[0][0] - 1.5, P[0][1] + 1); for (let j = 1; j < P.length; j++) { const a = P[j - 1], b = P[j], mx = (a[0] + b[0]) / 2; g.quadraticCurveTo(mx, (a[1] + b[1]) / 2 - h * 0.16, b[0] + (b[0] - X) * 0.04, b[1] + 1.5) } g.quadraticCurveTo(X + a1 * w * ww * 0.45, y - h * 0.1, X, y - h * 0.8); g.closePath(); g.fillStyle = col; g.fill()
      }
      leaves(g, Array.from({ length: Math.round(w / 6) }, (_, j) => [X - w * (0.2 + q[j] * 0.62), y + h * (0.05 - 0.1 * q[j + 5]), 4 + q[j + 3] * 2, 2.3 + q[j] * 0.5]), ramp(pal, 0.86))
    }
    ribbon(g, [[s * 5, -H - 4], [s * 4.8, -H + 2], [s * 4.6, -H + 12]], (t) => 0.7 + 6 * t, ramp(pal, 0.34))
  })) } return { pics: out, sway: 0.8 }
}
function bush(seed: number, w: number, h: number, pal: string[], fl?: string[]): Design {
  const r = rng(seed * 5), L = [[-0.55, 0.42, 0.44], [0.55, 0.4, 0.44], [0, 0.72, 0.52], [-0.16, 0.34, 0.5]], out: Pic[] = [], cl = L.map(([, , k], i) => layer(-w * k - 8, -h * k - 8, 2 * w * k + 16, 2 * h * k + 16, again(r, fl ? 5 * Math.ceil(w * 0.7) : 0, (g, r) => { cluster(g, 0, 0, w * k, h * k, pal, seed * 9 + i, i === 1 ? -0.06 : 0.02, 4.6, 0.4); if (fl) for (let q = 0; q < w * 0.7; q++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.9; flower(g, Math.cos(a) * w * k * d, Math.sin(a) * h * k * d - 1, 1.2 + r() * 0.8, fl[(r() * fl.length) | 0], r() * 6) } })))
  for (let k = 0; k < 5; k++) { const s = k / 4; out.push(layer(-w - 8, -h * 1.4 - 8, 2 * w + 18, h * 1.4 + 13, (g) => L.forEach(([x, y], i) => { g.save(); g.translate(x * w + s * 1.6 * y + Math.sin(s * 5 + i) * 0.4, -y * h); g.rotate(0.03 * s); put(g, cl[i]); g.restore() }))) } return { pics: out, sway: 1 }
}
/** Ferns: long bowed fronds, each a row of small leaves in two tones. */
function fern(seed: number, h: number, n: number, pal: string[]): Design {
  const r = rng(seed * 19 + 3), F = Array.from({ length: n }, (_, i) => ({ u: (i / (n - 1)) * 2 - 1, l: h * (0.76 + r() * 0.34), t: r() })).sort((a, b) => Math.abs(b.u) - Math.abs(a.u)), out: Pic[] = []
  for (let k = 0; k < 5; k++) { const s = k / 4; out.push(layer(-h * 1.5, -h * 1.25, h * 3.1, h * 1.25 + 4, (g) => { for (const { u, l, t } of F) { const c = curve([[0, 0], [u * l * 0.44 + s * l * 0.08, -l * (0.84 - 0.2 * Math.abs(u))], [(u * 1.15 + s * 0.24) * l, -l * (0.9 - 0.78 * Math.abs(u)) + l * 0.12]], false, 9), li = clamp(0.4 - u * 0.17 + t * 0.2), up: number[][] = [], lo: number[][] = []; for (let j = 3; j < c.length; j++) { const e = j / c.length, a = Math.atan2(c[j][1] - c[j - 1][1], c[j][0] - c[j - 1][0]), q = l * 0.3 * Math.sin(Math.PI * (e * 0.86 + 0.13)); up.push([c[j][0], c[j][1], q, a - 1.1]); lo.push([c[j][0], c[j][1], q, a + 1.1]) } const d = u < 0 ? [up, lo] : [lo, up]; leaves(g, d[1], ramp(pal, li - 0.1)); leaves(g, d[0], ramp(pal, li + 0.12)); ribbon(g, c, (e) => l * 0.035 * (1 - e * 0.7), ramp(pal, li + 0.3)) } })) } return { pics: out, sway: 1 }
}
/** Reeds: many thin leaves, long and bowed at their tips, some stalks with a brown head; they stand in the edge of the water. */
function reed(seed: number, n: number): Design {
  const r = rng(seed * 23), R = Array.from({ length: n }, (_, i) => { const x = (r() + r() - 1) * 11; return [x, 17 + r() * 15, x * 0.022 + (r() - 0.5) * 0.3, r(), i] }).sort((a, b) => a[3] - b[3]), out: Pic[] = [], pal = ['#1d5450', '#2f7a55', '#5da252', '#a2cc60', '#e2ec92']
  for (let k = 0; k < 5; k++) { const s = k / 4; out.push(layer(-20, -42, 46, 46, (g) => { for (const [x, l0, b, v, i] of R) { const head = i % 6 === 0, l = head ? l0 * 1.2 : l0, e = b * (head ? 0.5 : 1) + s * 0.3, p = curve([[x * 0.6, 1.8 - x * x * 0.03 + v], [x * 0.7 + e * l * 0.16, -l * 0.5], [x * 0.8 + e * l * 0.62, -l * 0.86], [x * 0.8 + e * l * 1.1, -l * (head ? 1.04 : 0.98 - Math.abs(e) * 0.5)]], false, 5)
    if (head) { ribbon(g, p, () => 1, '#6d9a50'); const a = p[p.length - 1], c = p[p.length - 5]; g.lineCap = 'round'; for (const [w, col, d] of [[3, '#5d3f38', 0], [1.2, '#a87852', -0.6]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(c[0] + d, c[1]); g.lineTo(lerp(c[0], a[0], 0.72) + d, lerp(c[1], a[1], 0.72)); g.stroke() } } else ribbon(g, p, (t) => 1.9 * (1 - t) ** 0.75 + 0.15, ramp(pal, clamp(0.1 + v * 0.62 - x / 60))) } tuft(g, -2, 3.4, 7, 9, seed, ['#1d5450', '#2f7a55', '#5da252'], 0.1, 1.6); tuft(g, 4, 3, 6, 7, seed + 1, ['#1d5450', '#2f7a55'], 0.1, 1.5) })) } return { pics: out, sway: 1.2 }
}
function fox(): Design {
  const out: Pic[] = []; for (let k = 0; k < 5; k++) { const s = k / 4; out.push(layer(-16, -40, 38, 44, (g) => { for (const [x, l, d] of [[-7, 27, 1], [8, 25, 2], [1, 35, 0]]) { const c = curve([[x, 1], [x + s * 1.2, -l * 0.5], [x + s * 4.4, -l]], false, 10); ribbon(g, c, (t) => 1.4 - t * 0.7, '#4d8a4e'); leaves(g, [[x, 0, 8, -2.7], [x, 0, 8, -0.4], [x, -3, 7, -2.2]], '#3f8250'); const m = 11; for (let i = 0; i < m; i++) { const p = c[Math.min(c.length - 1, Math.round((0.3 + (0.7 * i) / m) * (c.length - 1)))], z = 3.1 * (1 - (i / m) * 0.7), sd = i % 2 ? 1 : -1; poly(g, [[p[0], p[1] - z * 0.5], [p[0] + sd * z * 0.95, p[1] + z * 0.4], [p[0] + sd * z * 0.7, p[1] + z * 1.05], [p[0] + sd * z * 0.1, p[1] + z * 0.5]], d === 2 ? '#c95a9e' : '#e27fb6'); poly(g, [[p[0] + sd * z * 0.1, p[1] - z * 0.4], [p[0] + sd * z * 0.72, p[1] + z * 0.36], [p[0] + sd * z * 0.2, p[1] + z * 0.4]], '#ffc3dc') } } })) } return { pics: out, sway: 1 }
}
const STONE = ['#2c3a62', '#4b6087', '#7d91a5', '#b6bfb7', '#ece1c6']
/** A boulder: a few cut faces, moss on its shoulder. */
function rock(seed: number, w: number, h: number): Design {
  return { sway: 0, pics: [layer(-w - 6, -h - 8, 2 * w + 12, h + 14, (g) => {
    const d = rng(seed * 13), P = (x: number, y: number) => [x * w + (d() - 0.5) * 2, -y * h + (d() - 0.5) * 2], a = P(-1, 0.1), b = P(-0.86, 0.6), c = P(-0.42, 0.98), e = P(0.28, 1), f = P(0.8, 0.66), i = P(1, 0.12), j = P(0.6, -0.1), k = P(-0.6, -0.1), m = P(-0.24, 0.66), n = P(0.34, 0.6), o = P(0.16, 0.02)
    g.lineJoin = 'round'; for (const [p, q] of [[[a, b, c, e, f, i, j, k], 1], [[a, b, m, o, k], 3], [[b, c, m], 4], [[c, e, n, m], 4], [[m, n, o], 2], [[e, f, n], 2], [[f, i, j, o, n], 1], [[i, j, o, [n[0] + w * 0.24, n[1] + h * 0.3]], 0]] as [number[][], number][]) { poly(g, p, STONE[q]); g.strokeStyle = STONE[q]; g.lineWidth = 1; g.stroke() }
    ribbon(g, [b, c, e], 1.1, '#fff6dc'); ribbon(g, [m, o], 0.8, fade(STONE[0], 0.6))
    const q = rng(seed); leafy(g, w * 0.02, -h * 0.98, w * 0.56, h * 0.2, 3.4, '#33704f', q, { flat: -0.5 }); leafy(g, -w * 0.06, -h * 1.03, w * 0.46, h * 0.14, 3, '#68a852', q, { flat: -0.3 }); leafy(g, -w * 0.14, -h * 1.07, w * 0.26, h * 0.08, 2.6, '#b4d566', q)
    for (let x = -w; x < w; x += 4) tuft(g, x, 3 + d() * 1.6, 4 + d() * 4, 5, x + seed, ['#1f5a50', '#33784f', '#559a4e'], 0.12, 1.2)
  })] }
}
const make: Record<Kind, () => Design> = {
  old: () => planted('old', SHADES.oak, 3, { hollow: true }), oak: () => planted('oak', SHADES.oak, 5), oak2: () => planted('oak2', SHADES.oak, 11), lime: () => planted('round', SHADES.lime, 7), lime2: () => planted('round2', SHADES.lime, 14), warm: () => planted('round', SHADES.warm, 12), pine: () => planted('pine', SHADES.pine, 2), bent: () => planted('bent', SHADES.pine, 6), may: () => planted('may', SHADES.lime, 8, { blossom: ['#ffd9e2', '#fff4f4', '#ffb9cc'] }), berry: () => planted('may', SHADES.warm, 9, { berries: true }),
  birch: () => birch(3), spruce: () => spruce(2, 108, 29, 9), spruce2: () => spruce(9, 82, 21, 7), bush: () => bush(3, 19, 15, SHADES.oak), bush2: () => bush(6, 16, 12, SHADES.lime, ['#fff3f4', '#ffcfdc']), fern: () => fern(2, 17, 9, SHADES.oak), fern2: () => fern(5, 12, 7, SHADES.lime), reed: () => reed(3, 25), reed2: () => reed(8, 17), fox, rock: () => rock(3, 20, 21), rock2: () => rock(8, 15, 14), rock3: () => rock(5, 10, 8.5),
}
const ready = new Map<Kind, Design>()
export const has = (k: Kind) => ready.get(k)
export const design = (k: Kind) => { let d = ready.get(k); if (!d) { ready.set(k, (d = make[k]())); d.pics.forEach((p, i) => (p.id = `flora:${k}:${i}`)) } return d }

// ---------- the high grass
/** No blade is cut anywhere: a picture is as wide as its blades are when the strongest gust lays them over. `RAIL`: so far its place lies from the left edge of it; `FOOT`: so far above the lower one. */
export const GL = 9, GV = 3, GT = 6
type Kind3 = 'w' | 'c' | 's'
const HIGH3 = { c: 26, s: 26, w: 39 }, FOOT = { c: 3.4, s: 3.4, w: 5.4 }, RAIL = { c: 18, s: 23, w: 42 }, WIDE = { c: 60, s: 46, w: 110 }, KINDS = { c: GV, s: 1, w: 3 }
const leanOf = (l: number) => -0.12 + (l / (GL - 1)) * 1.3, aside = (l: number) => ((l - 4) / 4) * 0.9
type Bunch = [x: number, y: number, h: number, n: number, seed: number, t: number, lean: number, wide: number]
/** The bunches of one picture. Before the feet of the high ones stand a few low ones, so that the grass does not end in one line. `l`: as it leans; the small ones that give way lean to both sides. */
const bunches = (what: Kind3, tn: number, l: number, v: number): Bunch[] => {
  if (what === 's') return [[0, 0, 13, 5, 3, tn, l, 5]]
  if (what === 'c') return [[0, 0, 15.5, 13, v * 7 + 1, tn, leanOf(l), 20], [1, 1.1, 5.6, 6, v * 5 + 2, tn - 0.03, leanOf(l) * 0.6, 21]]
  const q = rng(v * 9 + 4), L: Bunch[] = WHERE(v).map(([i, y]) => { const ph = q(); return [-20 + i * 12 + (q() - 0.5) * 3, y, 13.4 + q() * 3, 13, v * 31 + i * 7 + 1, clamp(tn + (q() - 0.5) * 0.09), leanOf(clamp((l + ph * 1.4 - 0.5) / (GL - 1)) * (GL - 1)), 20] })
  return [...L, [-14, 2.7, 5.4, 6, v * 3 + 5, tn - 0.03, leanOf(l) * 0.6, 26], [10, 3, 6.2, 6, v * 3 + 6, tn - 0.02, leanOf(l) * 0.6, 26]] }
/** For the check only (test-zoom.mjs, edges): so much narrower are the pictures than their blades. */
export const SNUG = { by: 0 }
const reaches = (L: Bunch[]): [number, number] => { let a = 0, b = 0; for (const [x, , h, n, seed, , lean, wide] of L) { const [p, q] = spread(h, n, seed, lean, wide); a = Math.min(a, x + p); b = Math.max(b, x + q) } return [Math.floor(a) - 1 + SNUG.by, Math.ceil(b) + 1 - SNUG.by] }
const grow = (g: G, L: Bunch[]) => { for (const q of L) blades(g, ...q) }
export type Sheet3 = Record<Kind3, { c: HTMLCanvasElement; /** from where to where there are blades, for every kind and lean */ e: [number, number][] }>
/** One sheet each: rows are tones and kinds, columns are leans, from -4 to 4 for the small ones and 0 to 8 for the others. */
export function grassSheet(): Sheet3 {
  const make = (what: Kind3) => { const W = WIDE[what], H = HIGH3[what], N = KINDS[what], c = canvas(W * A * GL, H * A * GT * N), g = c.getContext('2d')!, e: [number, number][] = []
    for (let v = 0; v < N; v++) for (let l = 0; l < GL; l++) for (let t = 0; t < GT; t++) { const L = bunches(what, 0.2 + t * 0.13 + 0.07 * (l / (GL - 1)), what === 's' ? aside(l) : l, v); if (!t) e.push(reaches(L)); g.setTransform(A, 0, 0, A, (l * W + RAIL[what]) * A, ((t * N + v) * H + H - FOOT[what]) * A); grow(g, L) }
    return { c, e } }
  return { c: make('c'), s: make('s'), w: make('w') }
}
/** Lays one of them down with its foot at (x, y); only so wide as there are blades in it, and not at all when it does not reach into the piece that is painted, as it leans just then. */
export const layGrass = (g: G, sheet: Sheet3, what: Kind3, t: number, v: number, l: number, x: number, y: number, kx: number, ky: number) => { const { c, e } = sheet[what], [a, b] = e[v * GL + l], W = WIDE[what], H = HIGH3[what], top = y - (H - FOOT[what]) * ky; if (x + b * kx <= PIECE.x0 || x + a * kx >= PIECE.x1 || top >= PIECE.y1 || top + H * ky <= PIECE.y0 || (AIMS.length && !AIMS.some((r) => x + a * kx < r[2] && x + b * kx > r[0] && top < r[3] && top + H * ky > r[1]))) return; g.drawImage(c, (l * W + RAIL[what] + a) * A, (t * KINDS[what] + v) * H * A, (b - a) * A, H * A, x + a * kx, top, (b - a) * kx, H * ky) }
/** The same for whoever stands near: one picture of each kind, as it leans in a middling wind; the page lets it lean on by itself (feel.ts). `w` a whole piece of a meadow, `c` a clump, `s` a few blades that give way. */
export const NEARLY = 3
const nearly = new Map<string, Pic>()
export const grassPic = (what: Kind3, t: number, v: number): Pic => { const id = `grass:${what}:${t}:${v}`; let p = nearly.get(id); if (p) return p; const L = bunches(what, 0.2 + t * 0.13 + 0.07 * (NEARLY / (GL - 1)), what === 's' ? 0 : NEARLY, v), [a, b] = reaches(L), q = brushes.bare; brushes.bare = true
  p = layer(a, FOOT[what] - HIGH3[what], b - a, HIGH3[what], (g) => grow(g, L)); brushes.bare = q; p.id = id; nearly.set(id, p); return p }
const WHERE = (v: number) => (v === 2 ? [[1.4, -9.3], [0.4, -7], [1, -1.6], [0, 0.8]] : [[2.5, -9.6], [0.5, -9], [3.4, -7.4], [1.5, -6.2], [1, -2.4], [3, -1.6], [0, 0.6], [2, 1.8]])
/** Where a gust goes over short grass: a handful of bent, pale tips. */
export const crests = () => [0, 1, 2].map((k) => layer(-20, -8, 42, 13, (g) => { const r = rng(k * 5 + 2); for (let i = 0; i < 9; i++) blades(g, (r() + r() - 1) * 15, (r() - 0.5) * 7, 5 + r() * 2.5, 2, i + k * 9, 0.6 + r() * 0.14, 0.95, 3) }))
/** Dandelion clocks: full, half blown, bare. */
export const clocks = () => [1, 0.5, 0].map((full) => [0, 1, 2].map((k) => layer(-9, -30, 24, 32, (g) => {
  const s = k / 2, x = s * 4, y = -20 + s * 0.8; ribbon(g, curve([[0, 0.9], [s * 0.2, -3], [s * 1.2, -10], [x, y]], false, 6), (t) => (1.5 - 0.6 * t) * Math.min(1, 0.3 + t * 5), '#cfe08a'); ribbon(g, curve([[0.3, 0.6], [s * 0.2 + 0.3, -3], [s * 1.2 + 0.3, -10], [x + 0.2, y]], false, 6), (t) => 0.42 * Math.min(1, t * 5), '#a9c46a'); blades(g, 0.2, 1.1, 5.4, 6, k + 4, 0.55, 0.2 + s * 0.5, 6)
  if (full) { glow(g, x, y, 5.6, 5.6, '#ffffff', 0.7); const r = rng(5), n = 26 * full; for (let i = 0; i < n; i++) { const a = r() * TAU * (full < 1 ? 0.55 : 1) - 2, d = 2.4 + r() * 1.7, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; g.strokeStyle = fade('#ffffff', 0.6); g.lineWidth = 0.45; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); g.fillStyle = '#ffffff'; for (let j = -1; j <= 1; j++) { g.beginPath(); g.arc(X + Math.cos(a + j * 0.7) * 1, Y + Math.sin(a + j * 0.7) * 1, 0.42, 0, TAU); g.fill() } } }
  g.fillStyle = '#b79a68'; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill()
})))
export const seeds = () => [0, 1, 2, 3].map((k) => layer(-7, -8, 14, 16, (g) => { g.rotate((k - 1.5) * 0.34); g.strokeStyle = fade('#fffef4', 0.95); g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -1); g.lineTo(0, 5); g.stroke(); for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.36; g.beginPath(); g.moveTo(0, -1); g.lineTo(Math.cos(a) * 5, -1 + Math.sin(a) * 5); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(Math.cos(a) * 5, -1 + Math.sin(a) * 5, 0.75, 0, TAU); g.fill() } g.fillStyle = '#8a6a48'; g.beginPath(); g.ellipse(0, 6, 0.8, 1.6, 0, 0, TAU); g.fill() }))
