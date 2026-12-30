/** The place itself: where the wall, the water, the ways and the light are. World px, zero at the upper left. */
import { clamp, curve, fbm, lerp, sm, vn } from './lib'
export const W = 640, H = 1000
/** So far one can see up from the place: hills and sky lie there. */
export const TOP = -104
const line = (p: number[]) => { const q: number[][] = []; for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]); return q }
const along = (p: number[][]) => { const n = 330, T = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 - 10; let k = 1; while (k < p.length - 1 && p[k][0] < x) k++; const a = p[k - 1], b = p[k]; T[i] = lerp(a[1], b[1], sm(0, 1, clamp((x - a[0]) / (b[0] - a[0])))) } return (x: number) => { const f = clamp((x + 10) / 2, 0, n - 1.001), i = f | 0; return lerp(T[i], T[i + 1], f - i) } }
/** The rim of the bowl, the foot of its upper storey, the edge of the ledge before it, and the foot of the wall. */
export const rim = along(line([-10, 306, 34, 300, 70, 268, 118, 262, 150, 216, 192, 208, 222, 160, 254, 148, 284, 141, 356, 141, 390, 150, 428, 160, 452, 200, 500, 208, 532, 252, 578, 262, 612, 304, 650, 310]))
export const step1 = along(line([-10, 398, 40, 392, 90, 360, 140, 340, 178, 322, 214, 300, 236, 292, 404, 292, 430, 306, 476, 330, 520, 352, 566, 384, 610, 404, 650, 410]))
export const step2 = along(line([-10, 436, 44, 428, 96, 394, 146, 372, 186, 350, 222, 318, 236, 296, 404, 296, 424, 324, 470, 362, 516, 384, 560, 418, 606, 440, 650, 446]))
export const foot = along(line([-10, 566, 46, 552, 96, 512, 146, 474, 186, 440, 222, 410, 258, 397, 396, 397, 424, 410, 462, 440, 504, 474, 556, 518, 606, 552, 650, 566]))
/** The foot of the wall as the stones really stand. */
export const floor = { f: foot }
export const FALL = { x: 320, top: 139, foot: 409, w0: 70, w1: 90 }
export const POOL = { x: 322, y: 452, rx: 122, ry: 53 }
/** The young river above, and the stream that leaves the pool: x, y, half its width. */
export const upper = curve(line([306, -20, 324, 12, 338, 40, 330, 72, 318, 104, 320, 146]).map((p, i) => [p[0], p[1], [30, 26, 24, 25, 31, 35][i]]), false, 6)
export const brook = curve([[312, 486, 32], [298, 512, 22], [274, 548, 19], [260, 592, 28], [274, 634, 21], [306, 670, 27], [328, 708, 28], [336, 748, 18], [310, 800, 27], [286, 852, 20], [300, 908, 28], [320, 960, 24], [320, 1030, 30]], false, 8)
/** Stepping stones over the brook, from the right bank to the left, and the places on the banks before them. */
export const stones = [[338, 684, 8.2], [319, 690, 7.2], [301, 698, 8.6]] as const
export const stonesAll = [[358, 677], ...stones.map((s) => [s[0], s[1] - 2]), [280, 708]]
/** One stone alone in the brook; behind it the water turns. */
export const EDDY = [269, 574, 7.4] as const
export const frogStone = [212, 470, 13] as const
export const ways = [
  /* it comes out from under the bushes at the lower edge: there the valley ends */ curve(line([580, 960, 562, 926, 520, 860, 474, 806, 436, 756, 404, 706, 388, 656, 392, 606, 414, 560, 440, 516, 462, 490, 471, 468, 462, 450]), false, 8),
  curve(line([394, 676, 376, 679, 356, 678]), false, 8), /* from the stones into the west meadow; where the grass is high it has long since closed over it */ curve(line([282, 708, 250, 716, 222, 734, 198, 742]), false, 8),
]
/** The mouth of the cave: broken out of the rock, so its edge goes in corners. */
export const ARCH = line([250, 404, 247, 383, 252, 366, 248, 350, 257, 337, 259, 322, 272, 317, 279, 310, 304, 312, 326, 306, 349, 309, 366, 306, 371, 317, 387, 320, 391, 333, 399, 342, 396, 360, 402, 376, 398, 392, 401, 404])
export const inArch = (x: number, y: number) => { x += (vn(x / 5, y / 6, 3) - 0.5) * 4; y += (vn(x / 7, y / 5, 4) - 0.5) * 3.4; let c = false; for (let i = 0, j = ARCH.length - 1; i < ARCH.length; j = i++) if (ARCH[i][1] > y !== ARCH[j][1] > y && x < ((ARCH[j][0] - ARCH[i][0]) * (y - ARCH[i][1])) / (ARCH[j][1] - ARCH[i][1]) + ARCH[i][0]) c = !c; return c }
/** The edge of the shelf, back and front. */
export const shelfTop = (x: number) => (x > 408 ? lerp(399, 424, sm(408, 456, x)) : 398) + (vn(x / 9, 1, 2) - 0.5) * 3, shelfLow = (x: number) => lerp(412, 436, sm(392, 440, x))
/** The wet shelf that leads behind the water. */
export const ledge = (x: number, y: number) => x > 238 && x < 452 && y > 393 && y < lerp(412, 436, sm(392, 440, x)) + 1.2 * Math.sin(x * 0.21)

/** How far a place is from a line. Pieces of the line that cannot be the nearest are passed over at once. */
const far = (l: number[][]) => {
  const n = l.length - 1, S = new Float64Array(n * 6), B: number[][] = []
  for (let i = 0; i < n; i++) S.set([l[i][0], l[i][1], l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1], l[i][2] ?? 0, l[i + 1][2] ?? 0], i * 6)
  for (let i = 0; i < n; i += 6) { const q = l.slice(i, Math.min(n, i + 6) + 1), x = q.map((p) => p[0]), y = q.map((p) => p[1]); B.push([Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y), Math.max(...q.map((p) => p[2] ?? 0)), i, Math.min(n, i + 6)]) }
  let last = 0
  return (x: number, y: number) => {
    let b = 1e9; const first = last
    for (let t = -1; t < B.length; t++) {
      if (t === first) continue
      const k = t < 0 ? first : t, q = B[k]
      if (t >= 0) { const u = x < q[0] ? q[0] - x : x > q[1] ? x - q[1] : 0, v = y < q[2] ? q[2] - y : y > q[3] ? y - q[3] : 0, m = b + q[4]; if (m <= 0 ? u || v : u * u + v * v > m * m) continue }
      for (let i = q[5]; i < q[6]; i++) { const o = i * 6, vx = S[o + 2], vy = S[o + 3], dx = x - S[o], dy = y - S[o + 1]; let w = (dx * vx + dy * vy) / (vx * vx + vy * vy || 1); w = w < 0 ? 0 : w > 1 ? 1 : w; const ex = dx - vx * w, ey = dy - vy * w, d = Math.sqrt(ex * ex + ey * ey) - S[o + 4] - (S[o + 5] - S[o + 4]) * w; if (d < b) { b = d; last = k } }
    }
    return b
  }
}
// How far inside the water a place is (below 0: dry), and how far from the middle of a way. Reckoned once on a coarse net.
const N = 4, GW = W / N + 4, GH = H / N + 4
const net = (f: (x: number, y: number) => number) => { const T = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) T[j * GW + i] = f((i - 1) * N, (j - 1) * N); return (x: number, y: number) => { const fx = clamp(x / N + 1, 0, GW - 1.001), fy = clamp(y / N + 1, 0, GH - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, a = j * GW + i; return (T[a] * (1 - u) + T[a + 1] * u) * (1 - v) + (T[a + GW] * (1 - u) + T[a + GW + 1] * u) * v } }
const toUpper = far(upper), toBrook = far(brook)
export const wet = net((x, y) => {
  if (y < 170) return -toUpper(x, y)
  const a = Math.atan2((y - POOL.y) / POOL.ry, (x - POOL.x) / POOL.rx), k = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7), q = Math.hypot((x - POOL.x) / (POOL.rx * k), (y - POOL.y) / (POOL.ry * k)), p = (1 - q) * POOL.ry * (0.9 + 0.5 * Math.abs(Math.cos(a)))
  // The pool ends at the shelf of stone before the cave.
  const s = -toBrook(x, y), t = Math.min(p, y - (ledge(x, 400) || x < 460 ? lerp(412, 436, sm(392, 440, x)) - 1 : 0))
  const h = Math.max(0, 7 - Math.abs(s - t)); return Math.max(s, t) + h * h / 28
})
// The deep bed of the brook lies on the outer side of each bend; on the inner side there is a bar of gravel.
const chan = brook.map((p, i) => { const n = brook.length, a = brook[Math.max(0, i - 9)], b = brook[Math.min(n - 1, i + 9)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, off = clamp(((p[0] - (a[0] + b[0]) / 2) * -dy + (p[1] - (a[1] + b[1]) / 2) * dx) / l / 9, -0.46, 0.46) * p[2]; return [p[0] - (dy / l) * off, p[1] + (dx / l) * off, p[2] * 0.42] })
const toChan = far(chan), W0 = far(ways[0]), W1 = far(ways[1]), W2 = far(ways[2])
export const deepIn = net((x, y) => (y < 470 ? 0 : -toChan(x, y)))
/** The way to the birches is walked less and less, till the grass has it. */
export const wayD = net((x, y) => Math.min(W0(x, y), W1(x, y) + 1.5, W2(x, y) + 2 + 5.6 * sm(200, 96, x)))
/** Warm light falls into the bowl in a few places; all else is calm shade. x, y, half as wide, half as high, how much. */
const SUN = [[398, 596, 96, 62, 0.5], [546, 808, 88, 50, 0.5], [150, 760, 104, 56, 0.46], [452, 770, 80, 40, 0.34], [250, 884, 60, 30, 0.2], [470, 508, 46, 24, 0.34], [120, 612, 60, 28, 0.28], [180, 516, 44, 22, 0.2], [560, 900, 60, 30, 0.22], [376, 880, 40, 20, 0.16]]
/** Crowns that throw shade: x, y, half as wide, half as high. Trees stand in `growth`. */
export const shades: number[][] = []
const lowTone = (x: number, y: number) => {
  let v = 0.24 + 0.2 * (fbm(x / 62, y / 34, 3) - 0.35)
  for (const [a, b, c, d, k] of SUN) { const dx = (x - a) / c, dy = (y - b) / d; if (dx * dx + dy * dy > 2.2) continue; v += k * sm(1.16, 0.6, Math.hypot(dx, dy) + (vn(x / 15, y / 8, 1) - 0.5) * 0.52) }
  v -= 0.12 * sm(34, 0, y - foot(x)) + 0.13 * sm(900, 1000, y) + 0.1 * sm(70, 0, Math.min(x, W - x))
  return v
}
const highTone = (x: number, y: number) => 0.32 + 0.27 * sm(0.38, 0.64, fbm(x / 76, y / 28, 2)) + 0.16 * sm(26, 3, rim(x) - y) + 0.1 * sm(80, 0, y)
const shelfTone = (x: number, y: number) => 0.3 + 0.3 * sm(0.4, 0.6, fbm(x / 40, y / 14, 5)) + (x > 320 ? 0.2 : 0.04)
export const raw = (x: number, y: number) => {
  const up = y < rim(x) + 3, shelf = !up && y < step2(x) + 3; let v = up ? highTone(x, y) : shelf ? shelfTone(x, y) : lowTone(x, y)
  let s = 0
  for (const [a, b, c, d] of shades) { const dx = (x - a) / c, dy = (y - b) / d; if (dx > 1.3 || dx < -1.3 || dy > 1.3 || dy < -1.3) continue; s = Math.max(s, sm(1.12, 0.66, Math.hypot(dx, dy) + (vn(x / 8, y / 5, 6) - 0.5) * 0.7)) }
  return clamp(v - s * (0.1 + 0.34 * v), 0.02, 0.98)
}
export const tone = (() => { let f: ((x: number, y: number) => number) | null = null; return (x: number, y: number) => (f ??= net(raw))(x, y) })()
/** Where the grass stands high: 0 none to 1. In Fernip's place (glade.ts) it is trodden down. */
const TALL = [[150, 772, 116, 84], [96, 660, 70, 44], [208, 872, 74, 50], [452, 700, 60, 44], [500, 640, 50, 32], [350, 606, 50, 52], [438, 586, 40, 40], [344, 548, 44, 26], [470, 846, 70, 48], [570, 880, 60, 60], [392, 830, 44, 60], [170, 566, 60, 32], [560, 756, 60, 40]]
export const tall = net((x, y) => { let v = 0; for (const [a, b, c, d] of TALL) v = Math.max(v, 1.25 - Math.hypot((x - a) / c, (y - b) / d)); v += (vn(x / 22, y / 14, 4) - 0.5) * 0.34; v *= sm(0.75, 1.15, Math.hypot((x - 486) / 104, (y - 741) / 21)) * sm(0.7, 1.2, Math.hypot((x - 432) / 24, (y - 678) / 13)) * sm(0.75, 1.2, Math.hypot((x - 544) / 70, (y - 808) / 38)); const w = wet(x, y), k = wayD(x, y); return clamp(v * 2) * sm(-9, -17, w) * sm(9, 16, k) * sm(8, 20, y - foot(x)) })

// ---------- where one can go
export const C = 5, CW = W / C, CH = H / C
export const blocks: number[][] = [] // x, y, half as wide, half as high: trunks and stones
const STAIR = [[440, 428], [456, 441], [468, 456], [470, 474]], toStair = far(STAIR)
export const free = (x: number, y: number) => {
  if (x < 8 || x > W - 8 || y > H - 14) return false
  if (ledge(x, y) && y > 397) return true
  // Slabs lead from the bank up to the shelf.
  if (y > 420 && y < 484 && toStair(x, y) < 8) return true
  if (y < floor.f(x) + 5 || wet(x, y) > -3) return false
  for (const [a, b, c, d] of blocks) if (((x - a) / c) ** 2 + ((y - b) / d) ** 2 < 1) return false
  return true
}
/** In the pool or the brook, deep enough to swim. */
export const swim = (x: number, y: number) => y > 414 && wet(x, y) > 6 && y < 660
let grid: Uint8Array | null = null
export const cells = () => { if (!grid) { grid = new Uint8Array(CW * CH); for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const x = (i + 0.5) * C, y = (j + 0.5) * C; grid[j * CW + i] = (free(x, y) ? 1 : 0) | (swim(x, y) ? 2 : 0) } } return grid }
