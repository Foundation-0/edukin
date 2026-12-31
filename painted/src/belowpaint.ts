/**
 * The still room, painted. Everything that does not move: the golden dome with its straws, the stair and the blue arch,
 * the shore, the sand, the sorted heaps, the three beds in the wall. The water is not painted at all: it is this same
 * picture upside down (ripple.ts). Places are those of the plan: the shore runs from x 0 to 243.
 */
import { A, G, Pic, TAU, blend, canvas, cell, clamp, closely, curve, fade, glow, layer, lerp, lin, mem, mix as mixer, poly, put, ramp, ribbon, rng, sm, trace, vn, words } from './lib'
import { BN, brush, hairs } from './tile'
/** What is painted: from here to there. A phone shows 0 to 243. */
export const LEFT = -345, RIGHT = 588, ROOF = -44, DEEP = 580
/** The wall stands on this line; about it the dome is mirrored. */
export const FOOT = 297
const cx = 120
/** How far a place is out of the middle, on the left or on the right: there the shore comes forward a little and runs on, in the dusk, to the end of the picture. */
const aside = (x: number) => Math.max(0, 56 - x, x - 224)
const arm = (x: number) => { const d = aside(x); return 36 * (1 - Math.exp(-d / 34)) + sm(0, 40, d) * (15 * (vn(x / 27, 2, 9) - 0.5) + 6 * (vn(x / 9, 4, 9) - 0.5)) }
/** Where the water begins: little bays, and stone that reaches out between them. */
export const edge = (x: number) => 355 + 7 * (vn(x / 21, 5, 2) - 0.5) + 3.6 * (vn(x / 7.5, 1, 6) - 0.5) + 1 * (vn(x / 2.6, 3, 7) - 0.5) + arm(x)
export const foot = (x: number) => FOOT + 1.6 * Math.sin(x / 23) + 0.8 * Math.sin(x / 9 + 2) + 20 * (1 - Math.exp(-Math.max(0, 6 - x) / 66)) + 24 * (1 - Math.exp(-Math.max(0, x - 236) / 60))
/** The strip of sand along the water: how far inside of its rim a place is. */
const sandIn = (x: number, y: number) => { const top = 329 + 1.6 * Math.sin(x / 19) + 1 * Math.sin(x / 6.1 + 1) - 5 * sm(110, 74, x) * sm(52, 66, x) - 3 * sm(200, 236, x), low = edge(x) - 4.6; return Math.min(y - top, low - y, (x - 54) * 0.7 - 0.35 * Math.max(0, 334 - y), (241 - x) * 0.8) }
export const ARCH = [25, 231] as const
export const STAIR = Array.from({ length: 8 }, (_, k) => [70 - 5.7 * k, 304 - 9.1 * k])
export const HEAP = [205, 322] as const, SHELL = [226, 343] as const, HEAPS = [[107, 307.5], [123.5, 304.5], [140, 307], [156.5, 304], [173, 307]] as const
/** The three beds in the wall: x from, x to, and the heights between them, from the top. */
export const BEDS = { x0: 170, x1: 330, y: [238, 259, 279, 299] }
/** The small shells in the pale bed, where each of them lies. */
export const SHELLS = ((r) => Array.from({ length: 15 }, (): [number, number] => [178 + r() * 56, 281 + r() * 13]))(rng(44))
/** The light comes in by a crack far up, falls into the water, and is thrown back on to the dome. */
export const CRACK = [100, 2] as const, FALLS_ON = [124, 418] as const, PATCH = { x: 164, y: 96, rx: 47, ry: 27 }

/** Where one can stand: stone and sand between the wall and the rim, and the stair. */
export const onSand = (x: number, y: number) => sandIn(x, y) > 0
export const onStair = (x: number, y: number) => { const u = (x - 72) / -42, d = Math.abs(y - (306 - u * 70)); return u > -0.05 && u < 1.06 && y < 312 && d < 9 }
export const onShore = (x: number, y: number) => {
  if (onStair(x, y)) return true; if (x < 60 || x > 235 || y < foot(x) + 13 || y > edge(x) - 7) return false
  return !((x - HEAP[0]) ** 2 / 500 + (y - HEAP[1] + 3) ** 2 / 78 < 1) && !HEAPS.some(([a, b]) => (x - a) ** 2 / 170 + (y - b) ** 2 / 26 < 1)
}
const GOLD = ['#23133c', '#48244e', '#7e3d4c', '#b96a44', '#df9d49', '#f5c367', '#ffe4a6', '#fff8e0'], gold = words(GOLD, 0.5)
const FLOOR = ['#28153e', '#51294a', '#85464a', '#b67145', '#d99b52', '#efc072', '#fce3a8'], floorL = words(FLOOR, 0.5)
const SAND = ['#5a3f57', '#96705f', '#c99f74', '#e6c792', '#f5e2b4', '#fff6d8'], sandL = words(SAND, 0.45)
const BLUE = ['#0c1236', '#182a5e', '#2b5590', '#4a8fbc', '#8cc9d8', '#d6f2ea'], blueL = words(BLUE, 0.5)
const RED = words(['#3b1830', '#6d2a35', '#a14234', '#c9643f', '#e6946a'], 0.5), GREY = words(['#2b2442', '#4c4760', '#74727f', '#9c9b9c', '#c6c1b4'], 0.5), PALE = words(['#5d4250', '#9b7c68', '#d3b98e', '#efdfb4', '#fffae0'], 0.5)
/** From near: so many points to a step of the world; 0: as always. The strokes have hairs then, and the single grains are smaller. */
let near1 = 0
const whole1 = (v: number) => (near1 ? v : Math.round(v)), dots = (v: number) => (near1 ? Math.round((v * near1) / A / 2) : v)
const br = (a: number, b: number) => near1 ? hairs(b, a, near1) : brush[((((a | 0) % BN) + BN) % BN) * BN + ((((b | 0) % BN) + BN) % BN)]

/** Once the dome is painted with the bright patch on it, once without. */
let glowing = 0
/** Shelves of the ceiling, one behind the other: the near ones dark, the far ones full of light. From the lip of each hang straws. */
const SHELF = [-52, -8, 30, 62, 88, 109, 125, 138, 148], LAST = SHELF.length - 1
const sag = (x: number) => { const d = Math.abs(x - cx); return 0.0017 * d * d + 0.0000042 * d ** 3 }
const bell = (f: number) => { const n = 2 * (f - Math.floor(f)) - 1; return { n, z: Math.sqrt(Math.max(0, 1 - n * n)) } }
const lipAt = (x: number, k: number) => { const m = 1 - k / (LAST + 1), X = (x - cx) * (1 + k * 0.16) + k * 71; return SHELF[k] + sag(x) + (vn(X / 58, k * 3.1, 4) - 0.5) * 34 * (0.35 + 0.65 * m) + (vn(X / 17, k * 1.7, 5) - 0.5) * 13 * (0.4 + 0.6 * m) + (vn(X / 5, k, 6) - 0.5) * 2.6 }
/** The great curtains hang on both sides, one behind the other, and leave the middle open; behind them lies a farther room, all light. */
const HEMS = [[74, 34, 186, 320, 27], [40, 30, 158, 312, 21]]
const mid = (y: number) => 126 + 5 * Math.sin(y / 47)
const far2 = (x: number, y: number) => Math.hypot((x - 124) / 150, (y - 214) / 210)
function wall(x: number, y: number): number {
  const i = whole1((x - LEFT) * A), j = whole1((y - ROOF) * A), d = far2(x, y)
  let k = 0; while (k <= LAST && y > lipAt(x, k)) k++
  if (k <= LAST) {
    const lo = k ? lipAt(x, k - 1) : -120, hi = lipAt(x, k), m = k / LAST, up = hi - y, X = (x - cx) * (1 + k * 0.16) + k * 71, q = bell(X / (30 - 14 * m) + 1.4 * vn(X / 40, k, 3) + (y - lo) * 0.004)
    let t = lerp(0.24, 0.58, m * m * 0.6 + m * 0.4) - 0.2 * sm(0.55, 1.25, d) + 0.09 * q.z * Math.sign(1) - 0.05 * q.n * Math.sign(x - 124)
    t += 0.12 * sm(22 - 10 * m, 2, up) * (1.1 - d * 0.7); if (up < 1.3) t += 0.13 * clamp(1.15 - d); t -= 0.15 * sm(13 - 6 * m, 0, y - lo) * (1 - 0.4 * m)
    return t + 0.3 * glowing * calm(x, y) + br(X * 2.2 + k * 57, j) * (0.34 - 0.1 * m) + br(j * 1.5 + k * 31, i) * 0.12
  }
  const roof = lipAt(x, LAST), under = 0.13 * sm(12, 0, y - roof), side = Math.sign(126 - x), D = Math.abs(x - mid(y))
  for (let l = 0; l < 2; l++) { // A curtain of stone: it hangs in folds, and near its hem the light comes through it.
    const [at, over, h0, h1, wide] = HEMS[l], X = x + side * (9 * Math.sin(y / 52 + l * 2) + 0.0011 * (y - 150) ** 2 * 0.6) + l * 333, v = bell(X / wide + 1.7 * vn(X / 50, l, 2)), w = bell(X / 8.2 + 2.6 * vn(X / 21, y / 190 + l, 6))
    const h = lerp(h0, h1, sm(at, at + over, D)) - 11 * v.z - 4 * w.z + 8 * vn(x / 23, l, 5); if (y > h) continue
    const e = h - y
    let t = lerp(0.34, 0.5, l) + 0.15 * v.z + 0.15 * v.n * side + 0.07 * w.n * side - 0.3 * sm(0.45, 1.05, d); if (v.z < 0.45) t -= 0.17 * (1 - v.z / 0.45) ** 1.5; if (w.z < 0.3) t -= 0.05
    // Bands of deeper and paler stone, as every curtain has that grew in wet and in dry years.
    t += (0.07 * Math.sin(e / 3.7 + 1.5 * vn(x / 14, 3, 1)) + 0.2) * sm(26, 3, e) * sm(1.05, 0.35, d); if (e < 1.3) t += 0.1
    return t - under - 0.13 * sm(9, 0, foot(x) - y) + 0.22 * glowing * calm(x, y) + br(X * 2.7 + 7 * Math.sin(y / 20), j) * 0.22 + br(j * 2, i) * 0.07
  }
  // The room behind: columns that have grown together from above and from below, paler the farther they are.
  const low = foot(x) - 2, near = sm(0.62, 0.05, Math.hypot((x - 126) / 84, (y - 222) / 96))
  for (let l = 0; l < 3; l++) {
    const gap = [31, 21, 13][l], base = low - l * 11, top = roof - 6; if (y > base) return [0.62, 0.72, 0.84][l] - 0.12 * sm(6, 0, y - base) - 0.13 * sm(6, 0, foot(x) - y) - 0.2 * (1 - near) + br(j * 2, i) * 0.16
    for (let c = Math.floor((x - 14) / gap); c <= Math.floor((x + 14) / gap); c++) {
      const X = (c + 0.25 + 0.5 * cell(c, l, 31)) * gap + 1.2 * Math.sin(y / 17 + c), H = cell(c, l, 32), V = clamp((y - top) / (base - top)), n = V < 0.42 + 0.2 * H ? 1 - V / (0.42 + 0.2 * H) : (V - 0.42 - 0.2 * H) / (0.58 - 0.2 * H), open = H < 0.24 && n < 0.3, hw0 = [8.5, 6, 3.6][l] * (0.6 + 0.8 * cell(c, l, 33)) * (n ** 1.7 + (H > 0.45 ? 0.2 : 0) - (H < 0.2 ? 0.16 : 0)) + (vn(y / 5, c, l) - 0.5) * 1.4, /* What has not grown together yet ends in a tip. */ tip = H < 0.24 ? Math.sqrt(clamp((n - 0.3) / 0.22)) : 1, hw = Math.max([2.4, 1.9, 1.3][l], hw0) * tip, q = (x - X) / Math.max(0.1, hw); if (open || Math.abs(q) > 1) continue
      const g = Math.sign(126 - X) * q; return [0.55, 0.68, 0.8][l] + 0.13 * g + 0.07 * Math.sqrt(1 - q * q) - (g < -0.6 ? 0.06 : 0) - 0.24 * (1 - near) - 0.12 * sm(8, 0, base - y) - under * 0.6 + br(x * 4, j) * 0.18 + 0.12 * glowing * calm(x, y)
    }
  }
  return 0.97 - 0.2 * (1 - near) - under * 0.4 + br(x * 3, j) * 0.14
}
/** The eight steps, cut from the living stone, and the arch at their head. */
const OPEN = [[-15, 4], [-17, -13], [-13, -23], [-15, -32], [-6, -43], [3, -47], [10, -40], [15, -29], [13, -17], [17, -8], [16, 4]].map(([x, y]) => [25 + x, 231 + y])
export const ARCHED: number[][] = []; for (let i = 0; i < OPEN.length - 1; i++) { const [a, b] = OPEN[i], [c, d] = OPEN[i + 1]; for (let j = 0; j < 5; j++) ARCHED.push([lerp(a, c, j / 5) + (j ? (vn(i * 5 + j, 3, 3) - 0.5) * 2.6 : 0), lerp(b, d, j / 5) + (j ? (vn(i * 5 + j, 8, 7) - 0.5) * 2.6 : 0)]) } ARCHED.push(OPEN[OPEN.length - 1])
function stair(x: number, y: number): number {
  if (y > 307) return 0; const i = whole1((x - LEFT) * A), j = whole1((y - ROOF) * A)
  for (let k = 0; k < 8; k++) {
    const [X, Y] = STAIR[k], wob = (vn(x / 5, k * 3, 2) - 0.5) * 1.6, l = X - 16 + (vn(y / 4, k, 3) - 0.5) * 3 - (k > 3 ? (6 + 12 * (k - 3) / 4) * sm(4, 62, y - Y) + 3 * (vn(y / 7, 2, 4) - 0.5) : 0), r = X + 16 + (vn(y / 4, k, 5) - 0.5) * 2.4; if (x < l || x > r || y < Y - 5 + wob * 0.5 + 0.016 * Math.max(0, Math.abs(x - X) - 9) ** 2) continue
    const h = y - Y - wob, u = k / 7; let t = h < 0 ? 0.8 + 0.07 * Math.sin(x / 5 + k) + br(j * 2 + k * 50, i) * 0.3 - (h < -3.6 ? 0.2 : 0) - 0.1 * sm(9, 16, Math.abs(x - X + 3)) : h < 1.1 ? 0.97 : 0.44 - 0.13 * sm(1, 6, h) - 0.2 * sm(6, 40, h) - 0.1 * sm(12, 0, x - l) * sm(4, 20, h) + (h > 5 ? 0.13 * (bell(x / 11 + 1.6 * vn(x / 13, y / 30, 2)).z - 0.5) - 0.16 * sm(8, 0, 307 - y) : 0) + br(x * 5 + k * 40, j) * 0.42 + 0.08 * ((x - X) / 16)
    if (r - x < 1.2 && h > 1) t += 0.12; t = clamp(t - 0.04 * u, 0.03); return blend(floorL[(t * 255) | 0], blueL[(clamp(t + 0.1) * 255) | 0], sm(0.0, 0.8, u) * 0.86 * (1 - 0.72 * sm(8, 62, h + 0.35 * Math.max(0, 20 - x))))
  }
  return 0
}
/** The light that the resting water throws on the dome. */
export const calm = (x: number, y: number) => { const q = Math.hypot((x - PATCH.x) / PATCH.rx, (y - PATCH.y) / PATCH.ry) + (vn(x / 13, y / 9, 3) - 0.5) * 0.22; return sm(1.12, 0.72, q) }
/** How blue it is: near the arch the day of the falls comes in. */
const cool = (x: number, y: number) => 0.92 * sm(1, 0.12, Math.hypot((x - 26) / 62, (y - 226) / (y > 226 ? 92 : 66)))

/** The beds come to light under a lip of flowstone that has run down over them in tongues; on both sides they go on, behind the folds. */
const lipLow = (x: number) => { const a = bell(x / 15 + 0.9 * vn(x / 23, 4, 2)), b = bell(x / 5.3 + 1.3 * vn(x / 11, 7, 2)); return BEDS.y[0] + 1 + 11 * a.z * vn(x / 16, 1, 2) + 3 * b.z + 10 * sm(26, 0, x - BEDS.x0) + 16 * sm(60, 0, BEDS.x1 - x) }
const foldAt = (x: number, y: number) => { const w = 5 * Math.sin(y / 13) + 5 * (vn(x / 9, y / 26, 7) - 0.5); return Math.min(x - BEDS.x0 + w, BEDS.x1 - x + w) }
const bedsIn = (x: number, y: number) => Math.min(foldAt(x, y), y - lipLow(x))
function strata(x: number, y: number): number {
  const w = 1.5 * Math.sin(x / 13) + 1.1 * (vn(x / 5, 2, 3) - 0.5) * 2 - (x - 205) * 0.05, Y = BEDS.y, yy = y + w, k = yy < Y[1] ? 0 : yy < Y[2] ? 1 : 2, h = yy - Y[k], i = whole1((x - LEFT) * A), j = whole1((y - ROOF) * A)
  // Every bed is laid down in thin sheets, and broken into blocks by a few upright cracks.
  const sheet = vn(x / 40, yy / 1.7, k + 1), J = (x + k * 17 + 3 * vn(yy / 6, k, 5) + 13 * vn(x / 31, k, 4)) / (31 + k * 5), nJ = Math.floor(J), jx = J - nJ
  let t = [0.56, 0.58, 0.68][k] + (sheet - 0.5) * 0.22 + (cell(nJ, k, 8) - 0.5) * 0.08 + br(j * 2 + k * 91, i * 1.2) * 0.28 - 0.3 * sm(212, 318, x) + 0.09 * sm(232, 188, x) * sm(300, 250, y)
  if (h < 0.8) t -= 0.13; else if (h < 2.2) t += 0.08; if (jx < 0.025) t -= 0.12; else if (jx < 0.06) t += 0.05
  // Shade under the lip and in the folds, and where the wall comes down to the floor.
  t -= 0.2 * sm(13, 0, foot(x) - y); t -= 0.3 * sm(7, 0, y - lipLow(x)) + 0.24 * sm(11, 0, foldAt(x, y)); t = clamp(t, 0.03)
  return blend([RED, GREY, PALE][k][(t * 255) | 0], gold[(clamp(t + 0.02) * 255) | 0], [0.3, 0.36, 0.2][k])
}
function ground(x: number, y: number): number {
  const i = whole1((x - LEFT) * A), j = whole1((y - ROOF) * A), s = sandIn(x, y) + (vn(x / 15, y / 6, 2) - 0.5) * 6.4 + (vn(x / 6, y / 3, 5) - 0.5) * 1.6, d = Math.hypot((x - 128) / 150, (y - 336) / 60), e = edge(x) - y
  const far = Math.hypot((x - 124) / 118, (y - 330) / 90), dark = 0.2 * sm(0.75, 1.5, far) + 0.09 * sm(1.4, 3.2, far)
  // The stone at the water is wet and dark, here broad and there hardly to be seen, and only now and then a bit of its lip catches the light.
  const wide = 1.2 + 6.5 * vn(x / 11, 3, 2) ** 1.6
  if (e < wide) { const u = e / wide, lit = sm(0.5, 0.72, vn(x / 8, 7, 2)); let t = 0.27 + 0.2 * u + (u > 0.35 && u < 0.7 ? 0.36 * lit : 0) + br(j * 2, i) * 0.2 - 0.1 * sm(1.2, 0, e) - dark; return blend(floorL[(clamp(t, 0.05) * 255) | 0], blueL[(clamp(t + 0.1) * 255) | 0], cool(x, y) * 0.8) }
  // Sand: pale, in low soft waves, and thin where it runs out over the stone.
  let sand = 0, over = 0
  if (s > -5) {
    const q = y * 0.34 + 1.5 * vn(x / 24, y / 15, 4) + 0.5 * Math.sin(x / 19), f = q - Math.floor(q), lit = sm(1.15, 0.1, d)
    let t = 0.5 + 0.2 * lit + (f < 0.2 ? 0.1 : f > 0.84 ? -0.12 : -0.02) * sm(0.3, 0.62, vn(x / 15, y / 7, 3)) + br(j + 40, i * 1.7) * 0.1 + (near1 ? cell(dots(i), dots(j), 6) - 0.5 : cell(i >> 1, j >> 1, 6) - 0.5) * 0.09 - 0.1 * sm(4, 0, s); t -= 0.2 * sm(wide + 5, wide, e); if (cell(dots(i), dots(j), 4) > 0.988) t -= 0.1; t += 0.07 * sm(17, 4, Math.abs(x - 122))
    sand = sandL[(clamp(t - dark * 0.7) * 255) | 0]; const c = cool(x, y) * 0.5; if (c > 0.02) sand = blend(sand, blueL[(clamp(t + 0.1) * 255) | 0], c); over = sm(-2.6, 0.9, s); if (s < -1.6 && cell(dots(i), dots(j), 9) > 0.965 + 0.03 * sm(-1.6, -5, s)) over = 0.75; if (over >= 0.999) return sand
  }
  // Slabs of stone, as in the cave above, but worn round by water, and honey coloured.
  const w = y - foot(x), U = x / 25 + (vn(x / 14, y / 7, 4) - 0.5) * 0.7, V = y / 11.5 + (vn(x / 13, y / 7, 5) - 0.5) * 0.7, I = Math.floor(U), J = Math.floor(V); let d1 = 9, d2 = 9, own = 0
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const h = Math.hypot(I + p + 0.15 + 0.7 * cell(I + p, J + q, 1) - U, J + q + 0.15 + 0.7 * cell(I + p, J + q, 2) - V); if (h < d1) { d2 = d1; d1 = h; own = cell(I + p, J + q, 3) } else if (h < d2) d2 = h }
  const seam = d2 - d1, lit = 1 - sm(0.3, 1.1, d); let t = 0.6 - 0.3 * sm(0.1, 1.1, d) + (own - 0.5) * 0.13 + br(j * 2, i) * 0.34 - 0.26 * sm(10, 0, w) - dark - 0.1 * sm(-5, -1.5, s)
  if (seam < 0.07) t -= 0.17; else if (seam < 0.15) t += 0.09 * lit;
  // Where the arms come forward it is a slope that nobody walks.
  const c = cool(x, y) * 0.8
  let col = floorL[(clamp(t, 0.02) * 255) | 0]; if (c > 0.02) col = blend(col, blueL[(clamp(t + 0.12) * 255) | 0], c); return over ? blend(col, sand, over) : col
}
/** Everything above the water, as words; a few rows at a time. Far out in the dusk one word does for four. */
export function* pixels(px: Uint32Array, x0: number, y0: number, w: number, h: number): Generator<void> { const A = near1 || 2
  const E = Float32Array.from({ length: w }, (_, i) => edge(x0 + (i + 0.5) / A) + 1)
  for (let j = 0; j < h; j++) { const y = y0 + (j + 0.5) / A
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) / A; if (y > E[i]) continue
      if (x < -50 || x > 300) { if (j & 1) { px[j * w + i] = px[(j - 1) * w + i]; if (px[j * w + i]) continue } else if (i & 1 && px[j * w + i - 1]) { px[j * w + i] = px[j * w + i - 1]; continue } }
      const st = x < 90 && x > -60 ? stair(x, y) : 0; if (st) { px[j * w + i] = st; continue }
      if (y > foot(x)) { px[j * w + i] = ground(x, y); continue }
      if (bedsIn(x, y) > 0) { px[j * w + i] = strata(x, y); continue }
      let t = wall(x, y); { // The lip over the beds: round, lit from the room, with a dark line where it ends.
        const u = lipLow(x) - y, f = foldAt(x, y); if (u > 0 && u < 13 && f > -4) { const a = sm(0, 5, f + 4) * sm(13, 8, u), q = bell(x / 5.3 + 1.3 * vn(x / 11, 7, 2)); t = lerp(t, 0.5 + 0.13 * q.z + 0.12 * q.n * -1 + 0.13 * sm(5, 1.4, u) - (u < 0.9 ? 0.2 : 0) - 0.26 * sm(212, 318, x) + br(x * 5, y * 3) * 0.16, a) } else if (f <= 0 && f > -9 && y > lipLow(x)) t += 0.1 * sm(-9, -2, f) - (f > -1 ? 0.16 : 0) }
      const c = cool(x, y); let col = gold[(clamp(t, 0.02) * 255) | 0]; if (c > 0.02) col = blend(col, blueL[(clamp(t + 0.1) * 255) | 0], c); px[j * w + i] = col
    }
    if ((j & 3) === 3) yield
  }
}
/** A thousand thin straws of stone, white, each with a drop at its end. Far ones first. */
function* straws(g: G, x0: number, x1: number): Generator<number> {
  let n = 0
  for (let k = LAST; k >= 0; k--) {
    const near = 1 - k / LAST, gap = lerp(1, 1.75, near), r = (i: number, s: number) => cell(i, k, s + 20)
    for (let i = Math.floor(x0 / gap); i * gap < x1; i++) {
      // They grow in crowds, with bare stone between.
      const x = (i + r(i, 0)) * gap, thick = sm(0.3, 0.72, vn(x / 19, k * 2.7, 1)); if (r(i, 1) > 0.16 + thick * 0.95) continue
      const y = lipAt(x, k) - 1.2 - r(i, 7) * 5 * near, q = r(i, 2), l = lerp(7, 34, near) * (0.3 + 1.2 * q * q) * (0.45 + 0.9 * thick) * (r(i, 3) > 0.965 ? 1.9 : 1), w = lerp(0.5, 1.35, near) * (0.7 + 0.55 * r(i, 4)), Y = y + l * 0.6; if (y + l > foot(x) - 6) continue; const
      lit = clamp(0.97 - 0.62 * sm(0.45, 1.35, far2(x, Y)) + 0.2 * glowing * calm(x, Y) + (r(i, 5) - 0.6) * 0.3), b = 0.72 * cool(x, y + l)
      const C = (t: number) => { const c = ramp(['#4a2440', '#8d4c3c', '#cf8f4c', '#f2cd88', '#fff3cf', '#fffdf2'], clamp(t)); return b > 0.03 ? mixer(c, ramp(BLUE, clamp(t + 0.05)), b) : c }
      // A straw grows narrower to its end, and the drop there is round. Of the far ones one sees only that they are there.
      const straw = (a: number, b: number) => { g.beginPath(); if (near > 0.2) { g.moveTo(x + a * w, y + w * 0.7); g.quadraticCurveTo(x + a * w * 0.9, y - w * 0.3, x + ((a + b) / 2) * w, y - w * 0.4); g.quadraticCurveTo(x + b * w * 0.9, y - w * 0.3, x + b * w, y + w * 0.7); g.lineTo(x + b * w * 0.6, y + l * 0.94); g.quadraticCurveTo(x + b * w * 0.45, y + l + w * 0.1, x + ((a + b) / 2) * w * 0.6, y + l + w * 0.12); g.quadraticCurveTo(x + a * w * 0.6, y + l, x + a * w * 0.68, y + l * 0.9); g.closePath() } else g.rect(x + a * w, y, (b - a) * w, l); g.fill() }
      g.fillStyle = C(lit - 0.34); straw(-0.5, 0.5); g.fillStyle = lin(g, 0, y, 0, y + l, [[0, C(lit - 0.3)], [0.45, C(lit - 0.04)], [1, C(lit + 0.05)]]); straw(-0.5, 0.16)
      if (near > 0.4 && r(i, 6) > 0.5) { g.fillStyle = C(1); g.beginPath(); g.ellipse(x - w * 0.04, y + l + 0.1, w * 0.36, w * 0.5 + 0.14, 0, 0, TAU); g.fill() }
      if (x > 0 && x < 243) n++
    } yield n
  }
}

/** One rounded stone, sorted by its colour. */
function cobble(g: G, x: number, y: number, r: number, pal: string[], seed: number, flat = 0.72) {
  const d = rng(seed * 37 + 3), p: number[][] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, q = r * (0.9 + d() * 0.18); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q * flat]) }
  const s = curve(p, true, 4); poly(g, s, pal[1]); g.save(); trace(g, s); g.clip(); poly(g, s.map(([a, b]) => [a - r * 0.2, b - r * 0.24]), pal[2]); poly(g, s.map(([a, b]) => [x + (a - x) * 0.6 - r * 0.24, y + (b - y) * 0.5 - r * 0.34]), pal[3]); g.restore()
}
const KINDS = [['#4a1c30', '#8c3a34', '#c0593d', '#e58c62'], ['#54301f', '#a06a2c', '#d59a3c', '#f3c96c'], ['#4a3e4a', '#8b7c7a', '#c3b5a4', '#f0e6cc'], ['#1f2a4a', '#3f5a7c', '#6b8ca4', '#a5c1c6'], ['#2a1a3c', '#4c3458', '#735478', '#a583a0']]
const heap = (g: G, x: number, y: number, k: number) => { glow(g, x + 1, y + 1, 14, 4, '#1c0c28', 0.62); const r = rng(k * 7 + 1); for (const [n, h] of [[4, 0], [3, 3.6], [2, 7], [1, 10.4]]) for (let i = 0; i < n; i++) cobble(g, x + (i - (n - 1) / 2) * 4.9 + (r() - 0.5) * 0.7, y - 1.6 - h, 2.75 + r() * 0.35, KINDS[k], k * 20 + n * 5 + i) }

/** Stone that has grown up from the floor, drop by drop: the side to the middle is lit, the other goes into violet. */
const TALL: [number, number, number, number][] = [[9, 0.55, 30, 6.5], [23, 0.2, 17, 4.6], [-15, 0.5, 52, 9], [-38, 0.25, 26, 6], [-84, 0.6, 66, 11], [-112, 0.2, 34, 7], [-168, 0.5, 58, 10], [-226, 0.7, 88, 14], [-262, 0.3, 40, 8], [-318, 0.6, 72, 13], [249, 0.35, 30, 6], [266, 0.7, 54, 9], [292, 0.3, 24, 6], [338, 0.55, 72, 12], [366, 0.2, 38, 8], [428, 0.6, 60, 11], [484, 0.7, 92, 15], [520, 0.3, 42, 9], [570, 0.6, 76, 13]]
const standsAt = (x: number, k: number) => lerp(foot(x) + 8, edge(x) - 3, k)
function* tall(g: G, only?: (x: number) => boolean): Generator<void> {
  for (const [x, k, h, w] of [...TALL].sort((a, b) => standsAt(a[0], a[1]) - standsAt(b[0], b[1]))) {
    if (only && !only(x)) continue; const y = standsAt(x, k), s = x < cx ? 1 : -1, r = rng(Math.round(x * 7 + 4000)), bow = 0.55 + 0.75 * r(), D = 0.18 + 0.5 * sm(60, 330, Math.abs(x - cx)), C = (t: number) => mixer(ramp(GOLD, clamp(t - D * 0.5, 0.05)), x < 40 ? '#4a5a9c' : '#6a3f78', x < 40 ? 0.3 : 0.24), P: number[][] = [], R: number[][] = []; glow(g, x, y + 0.5, w * 2, w * 0.7, '#1c0c28', 0.6)
    for (let i = 0; i <= 9; i++) { const u = i / 9, q = w * ((1 - u) ** bow * 0.86 + 0.14 + 0.1 * Math.sin(u * 7 + x)) * (0.88 + 0.24 * r()); P.push([x - q + r() * 0.6, y - h * u]); R.unshift([x + q - r() * 0.6, y - h * u]) }
    const O = curve([[x, y + w * 0.26], ...P, [x, y - h - 1.4], ...R], true, 4); poly(g, O, C(0.3)); g.save(); trace(g, O); g.clip()
    for (const [a, b, t] of [[0.25, 0.86, 0.42], [0.5, 0.62, 0.56], [0.72, 0.3, 0.7]]) poly(g, curve([...P.map(([X, Y], i) => [x + s * w * (a + 0.16 * (r() - 0.5)) * (1 - i / 11) + (X - x) * b * 0.6, Y]), ...R.map(([X, Y]) => [X + s * w, Y])].map(([X, Y]) => [s > 0 ? X : X, Y]), true, 3), C(t))
    // Drops have run down it: folds from top to foot, not rings.
    for (let i = 0; i < 4; i++) { const a = -0.75 + i * 0.46 + 0.2 * r(), v = 0.5 + 0.4 * r(); ribbon(g, curve([[x + a * w * 0.25, y - h * v], [x + a * w * 0.6, y - h * v * 0.5], [x + a * w * 0.95, y + 1]], false, 4), (t) => 0.3 + 1.1 * t, fade(C(a * s > 0 ? 0.42 : 0.16), 0.4)) }
    glow(g, x, y + 1, w * 1.7, h * 0.36, '#2f1848', 0.5); g.restore(); yield
  }
}
/** Stones that lie at the water, some with one foot in it. */
const ROUND: [number, number, number][] = [[4, 1, 5.4], [13, 3, 3], [31, -1, 4.2], [37, 2.6, 2.4], [47, 0, 3], [66, 2, 2], [71, 3, 1.4], [131, 2.4, 1.7], [196, 2.6, 2.2], [201, 3.4, 1.3], [233, 1, 3.4], [240, 3, 5], [-8, 2, 3.4], [-46, 1, 6], [-60, 3, 3.4], [-140, 1, 7], [-152, 3, 4], [-280, 1, 6.6], [258, 2, 3], [284, 1, 6], [300, 3, 3.6], [396, 1, 7], [410, 3, 4], [548, 2, 6.4]]
const WETS = ['#2a1740', '#5d3550', '#9a6456', '#d8a56e']
const atWater = (g: G, flip: boolean) => { for (const [x, d, r] of ROUND) { const y = edge(x) + d; if (flip) { g.globalAlpha = 0.7; cobble(g, x, y + r * 0.95, r * 0.94, ['#2a1740', '#4a2a48', '#7c4c50', '#a3714f'], Math.abs(x) + 3, 0.6); g.globalAlpha = 1 } else { cobble(g, x, y - r * 0.18, r, WETS, Math.abs(x) + 3, 0.7) } } }

/** Behind the arch: the back of the falling water, blue and white. */
export function day(g: G, t: number) {
  const [ax, ay] = ARCH; g.fillStyle = lin(g, 0, ay - 47, 0, ay + 4, [[0, '#2f7cb4'], [0.35, '#5cb8da'], [0.75, '#b2e8e8'], [1, '#effff4']]); g.fillRect(ax - 20, ay - 50, 40, 58)
  for (let i = 0; i < 11; i++) { const x = ax - 17 + i * 3.3 + cell(i, 1, 3) * 2, w = 0.8 + cell(i, 2, 3) * 1.9, u = (cell(i, 3, 3) + t * (0.5 + 0.2 * cell(i, 4, 3))) % 1, y = ay - 74 + u * 82, l = 14 + 16 * cell(i, 5, 3); ribbon(g, [[x, y], [x, y + l * 0.5], [x, y + l]], w, fade(i % 3 ? '#ffffff' : '#3f97c8', 0.62)) }
}
/** By hand: the stair, the arch, the crack, the heaps and all small things. */
export function* hands(g: G): Generator<void> {
  // The crack far up, and the day in it.
  const [kx, ky] = CRACK; glow(g, kx, ky + 6, 46, 30, '#ffe9a8', 0.6, 'screen')
  poly(g, curve([[kx - 9, -50], [kx - 6, -24], [kx - 10, -8], [kx - 5, 4], [kx - 7, 13], [kx - 1, 24], [kx + 3, 12], [kx + 9, 5], [kx + 6, -10], [kx + 13, -24], [kx + 11, -50]], true, 4), '#ffe7a4'); poly(g, curve([[kx - 5, -50], [kx - 3, -22], [kx - 5, -6], [kx - 1, 6], [kx, 16], [kx + 4, 4], [kx + 2, -10], [kx + 8, -26], [kx + 7, -50]], true, 4), '#fffef0'); yield
  // The arch: broken out of the rock. What is seen in it is the light behind the falls, and round it the thickness of the stone.
  const [ax, ay] = ARCH, r = rng(23), C = ['#3f7fae', '#7cc0d4', '#c5ecec', '#2c5f96', '#e6fbf2']; glow(g, ax, ay - 20, 58, 58, '#6fc4e6', 0.42, 'screen')
  poly(g, ARCHED.map(([x, y]) => [ax + (x - ax) * 1.16, y < ay ? ay - 18 + (y - ay + 18) * 1.13 : y]), '#1b2f66')
  for (let i = 0; i < ARCHED.length - 1; ) { const m = Math.min(ARCHED.length - 1 - i, 2 + ((r() * 4) | 0)), P = ARCHED.slice(i, i + m + 1), a = P[0], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, w = 1.4 + r() * 2.8, k = (r() * 4) | 0; i += m; if (r() < 0.15) continue; const e = P.map(([x, y], q) => { const v = w * (q === m ? r() * 0.7 : 0.6 + r() * 0.5); return [x + nx * v, y + ny * v] }); poly(g, P.concat(e.slice().reverse()), C[k]); poly(g, P.concat(P.map(([x, y], q) => [x + (e[q][0] - x) * 0.4, y + (e[q][1] - y) * 0.4]).reverse()), fade('#f0fff6', 0.75)) }
  g.save(); trace(g, ARCHED); g.clip(); day(g, 0); g.restore(); yield
  glow(g, 76, 308, 22, 4, '#2a1436', 0.4)
  HEAPS.forEach(([x, y], k) => heap(g, x, y, k)); yield; yield* tall(g); yield
  // Tiny shells in the pale bed.
  { for (const [i, [x, y]] of SHELLS.entries()) { g.strokeStyle = fade(i % 3 ? '#a98662' : '#fffdf0', 0.9); g.lineWidth = 0.55; g.beginPath(); for (let n = 0; n <= 48; n++) { const j = n / 4, a = j * 0.75 + i, q = 0.28 + j * 0.13; n ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.85) : g.moveTo(x, y) } g.stroke()
    // From near each has its ribs, and a thin light where it stands out of the stone.
    if (closely()) { g.strokeStyle = fade(i % 3 ? '#7d5d48' : '#c9a878', 0.55); g.lineWidth = 0.12; g.beginPath(); for (let n = 10; n < 48; n++) { const j = n / 4, a = j * 0.75 + i, q = 0.28 + j * 0.13; for (const s of [q - 0.24, q + 0.24]) s < q ? g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s * 0.85) : g.lineTo(x + Math.cos(a + 0.1) * s, y + Math.sin(a + 0.1) * s * 0.85) } g.stroke(); g.strokeStyle = fade('#fff8e0', 0.7); g.lineWidth = 0.14; g.beginPath(); for (let n = 22; n <= 48; n++) { const j = n / 4, a = j * 0.75 + i, q = 0.54 + j * 0.13; n > 22 ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.85) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.85) } g.stroke() } } }
  yield
}
/** The beam: narrow at the crack, wider where it meets the water. */
const beam = (g: G) => { const [x0, y0] = CRACK, [x1, y1] = FALLS_ON; for (const [a, w0, w1, al] of [[-1, 5, 17, 0.2], [0.6, 3, 9, 0.2], [3, 1.2, 4, 0.22], [-6, 1.2, 3, 0.16], [8, 0.8, 2.4, 0.14]]) poly(g, [[x0 + a * 0.4 - w0, y0], [x0 + a * 0.4 + w0, y0], [x1 + a + w1, y1], [x1 + a - w1, y1]], lin(g, 0, y0, 0, y1, [[0, fade('#fff3c8', al * 0.3)], [0.12, fade('#fff3c8', al * 1.5)], [0.55, fade('#ffe6a4', al * 0.8)], [0.82, fade('#ffe6a4', al * 0.5)], [1, fade('#ffe2a0', al * 0.75)]])) }
/** Pale sand, a hand deep under clear water: soft low waves, a few stones, and green shade where it is deepest. */
const STONES = Array.from({ length: 34 }, (_, i) => [-60 + cell(i, 1, 71) * 370, 366 + cell(i, 2, 71) * 200, 1.6 + cell(i, 3, 71) ** 3 * 7, cell(i, 4, 71)])
function sandy(x: number, y: number): number {
  const i = whole1((x - LEFT) * A), j = whole1((y - ROOF) * A), q = y * 0.62 + 5 * vn(x / 34, y / 19, 4) + 2.4 * vn(x / 11, y / 7, 1), f = q - Math.floor(q), e = y - edge(x), deep = sm(20, 110, e) * sm(1.1, 0.4, Math.hypot((x - 124) / 130, (y - 460) / 95))
  let t = 0.67 + 0.12 * (vn(x / 41, y / 17, 7) - 0.4) + (f < 0.24 ? 0.1 * (1 - f / 0.24) : f > 0.82 ? -0.1 : -0.03) * (0.3 + 1.1 * vn(x / 25, y / 12, 6)) + br(j * 2 + 11, i) * 0.34 - 0.24 * sm(12, 0, e) - 0.1 * deep; if (cell(dots(i), dots(j), 4) > 0.985) t -= 0.12
  for (const [a, b, r, c] of STONES) { const u = (x - a) / r, v = (y - b) / (r * 0.6); if (u * u + v * v < 1) { t = 0.42 + 0.2 * c + (u * -0.3 - v * 0.5) * 0.4 + br(i, j) * 0.2 } else { const w = (x - a - r * 0.3) / r, z = (y - b - r * 0.35) / (r * 0.6); if (w * w + z * z < 1.1) t -= 0.16 } }
  return blend(sandL[(clamp(t + 0.04) * 255) | 0], 0xffb4dcea, 0.12 + 0.2 * deep)
}
/** One strip of what is only reckoned: 0 the room, 1 the room with the bright patch on it, 2 the bottom of the water. The helper beside the page can do it too. */
export interface Strip { k: 0 | 1 | 2; x: number; y: number; w: number; h: number }
export function* strip(s: Strip): Generator<void, Uint32Array> {
  const px = new Uint32Array(s.w * s.h); if (s.k === 2) { for (let j = 0; j < s.h; j++) { for (let i = 0; i < s.w; i++) if (s.y + j / A > edge(s.x + i / A) - 2) px[j * s.w + i] = sandy(s.x + i / A, s.y + j / A); if ((j & 7) === 7) yield } return px }
  const was = pixels(px, s.x, s.y, s.w, s.h); for (;;) { glowing = s.k; const e = was.next(); glowing = 0; if (e.done) return px; yield }
}
/** Who does it beside the page, if there is somebody; and what has come back. `wait`: there is nothing to do here but to wait for it. */
export const far = { ask: null as ((key: string, s: Strip) => void) | null, got: new Map<string, Uint32Array>(), wait: false }
const ROWS = 48
function* bits(k: Strip['k'], x: number, y: number, w: number, h: number): Generator<void, Uint32Array> {
  const px = new Uint32Array(w * h), all = Array.from({ length: Math.ceil(h / ROWS) }, (_, n) => ({ n, s: { k, x, y: y + (n * ROWS) / A, w, h: Math.min(ROWS, h - n * ROWS) } as Strip, key: ['room', k, x, y, w, n].join('/') }))
  for (const { n, s, key } of all) { let q = far.got.get(key); while (!q && far.ask) { for (const a of all.slice(n)) if (!far.got.has(a.key)) far.ask(a.key, a.s); far.wait = true; yield; far.wait = false; q = far.got.get(key) } far.got.delete(key); px.set(q ?? (yield* strip(s)), n * ROWS * w) } return px
}
export const room = { /** The picture is there; and the water can move, too. */ seen: false, still: null as HTMLCanvasElement | null, px0: 0, ready: false, x0: 0, w: 0, dome: null as HTMLCanvasElement | null, patch: null as Pic | null, beam: null as Pic | null, y0: 350, mw: 0, mh: 0, mirror: null as Uint32Array | null, bottom: null as Uint32Array | null }
/** Paints the whole room for a picture that goes from x0 to x0 + w. A little at a time. */
export function* makeBelow(x0: number, w: number): Generator<void> {
  const W = Math.round(w * A), H = (DEEP - ROOF) * A, c = canvas(W, H), g = c.getContext('2d')!; room.ready = room.seen = false; g.lineCap = g.lineJoin = 'round'
  { const px = yield* bits(0, x0, ROOF, W, H); g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), W, H), 0, 0) } yield
  g.setTransform(A, 0, 0, A, -x0 * A, -ROOF * A); yield* straws(g, x0, x0 + w) as Generator<any>; yield* hands(g)
  { // The bright patch: the same dome, lit.
    const P = PATCH, X = Math.round(P.x - P.rx * 1.35), Y = Math.round(P.y - P.ry * 1.45), PW = Math.round(P.rx * 2.7), PH = Math.round(P.ry * 2.9), px = yield* bits(1, X, Y, PW * A, PH * A)
    const l = layer(X, Y, PW, PH, () => 0), q = l.c.getContext('2d')!; q.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), PW * A, PH * A), 0, 0); { const it = straws(q, X, X + PW); for (;;) { glowing = 1; const e = it.next(); glowing = 0; if (e.done) break; yield } } const d = q.getImageData(0, 0, PW * A, PH * A); for (let j = 0, o = 3; j < PH * A; j++) for (let i = 0; i < PW * A; i++, o += 4) d.data[o] = 255 * calm(X + i / A, Y + j / A); q.putImageData(d, 0, 0); l.id = 'patch:0:0'; room.patch = l; yield }
  room.beam = beamPic(); yield
  // What the resting water shows: all this upside down, and the farther down the deeper in shade; and the light goes on down into it.
  const y0 = room.y0, h = DEEP - y0, m = canvas(W, h * A), q = m.getContext('2d', { willReadFrequently: true })!; q.setTransform(A, 0, 0, A, -x0 * A, -y0 * A); q.fillStyle = '#23133c'; q.fillRect(x0, y0, w, h); q.save(); q.translate(0, FOOT * 2); q.scale(1, -1); q.drawImage(c, x0, ROOF, W / A, H / A); put(q, room.patch!); q.restore(); yield
  shaded(q, x0, y0, w, h); stood(q, x0, w); yield
  atWater(g, false); Object.assign(room, { dome: c, still: m, x0, w: W / A, seen: true }); yield
  // Only the middle of it can move; far out it is always still.
  const a = Math.max(x0, -92), z = Math.min(x0 + w, 336), PW = Math.round((z - a) * A); room.mirror = new Uint32Array(q.getImageData(Math.round((a - x0) * A), 0, PW, h * A).data.buffer); yield
  room.bottom = yield* bits(2, a, y0, PW, h * A); Object.assign(room, { px0: a, mw: PW, mh: h * A, ready: true })
}
const shaded = (q: G, x0: number, y0: number, w: number, h: number) => { q.globalCompositeOperation = 'multiply'; q.fillStyle = lin(q, 0, edge(120), 0, 540, [[0, '#fff0e0'], [0.3, '#f6dcc2'], [0.62, '#dcb192'], [1, '#9c6f78']]); q.fillRect(x0, y0, w, h); q.globalCompositeOperation = 'screen'; q.globalAlpha = 0.8; q.save(); q.translate(0, FALLS_ON[1] * 2); q.scale(1, -1); put(q, beamPic()); q.restore(); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over' }
let beam1: Pic | null = null
const beamPic = () => (beam1 ??= layer(CRACK[0] - 12, CRACK[1], 60, FALLS_ON[1] - CRACK[1] + 2, beam))
/** What stands at the water stands on its head in it; and close to the stone it is a little darker. */
function stood(q: G, x0: number, w: number) {
  for (const [x, k, H] of TALL) { const y = standsAt(x, k); if (y + H < edge(x) + 4) continue; q.save(); q.translate(0, 2 * y); q.scale(1, -1); q.globalAlpha = 0.85; for (const _ of tall(q, (X) => X === x)) void _; q.restore() } atWater(q, true)
  const E = curve(Array.from({ length: Math.ceil(w / 6) + 2 }, (_, i) => [x0 + i * 6, edge(x0 + i * 6)]), false, 2); q.lineJoin = q.lineCap = 'round'; for (const [W2, a] of [[15, 0.12], [8, 0.16], [3.4, 0.3]]) { q.strokeStyle = fade('#2a1238', a); q.lineWidth = W2; q.beginPath(); E.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke() } }
/** A square of it from near (closer.ts): the room itself, the bright patch that lies on its ceiling, or what the resting water shows of both. */
export function closeBelow(what: 'dome' | 'patch' | 'mirror', x: number, y: number, a: number, w: number, h: number, c: HTMLCanvasElement) {
  if (what === 'mirror') { const g = c.getContext('2d') as unknown as G, H = h / a, W = w / a, up = FOOT * 2 - y - H, P = PATCH, over = x < P.x + P.rx * 1.35 && x + W > P.x - P.rx * 1.35 && up < P.y + P.ry * 1.45 && up + H > P.y - P.ry * 1.45; g.setTransform(a, 0, 0, a, -x * a, -y * a); g.fillStyle = '#23133c'; g.fillRect(x, y, W, H)
    for (const k of over ? (['room', 'patch'] as const) : (['room'] as const)) { const d = canvas(w, h); closeBelow(k as 'dome', x, up, a, w, h, d); g.save(); g.translate(0, FOOT * 2); g.scale(1, -1); g.drawImage(d, x, up, W, H); g.restore() } shaded(g, x, y, W, H); g.lineCap = g.lineJoin = 'round'; stood(g, x - 12, W + 24); return }
  const px = new Uint32Array(w * h), g = c.getContext('2d') as unknown as G, all = (it: Generator<unknown>) => { while (!it.next().done); }; near1 = a; glowing = what === 'patch' ? 1 : 0
  try { all(pixels(px, x, y, w, h)); g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), w, h), 0, 0); g.setTransform(a, 0, 0, a, -x * a, -y * a); g.lineCap = g.lineJoin = 'round'; all(straws(g, x - 4, x + w / a + 4)); if (what !== 'patch') { all(hands(g)); if (what === 'dome') atWater(g, false) } else { const d = g.getImageData(0, 0, w, h); for (let j = 0, o = 3; j < h; j++) for (let i = 0; i < w; i++, o += 4) d.data[o] = 255 * calm(x + i / a, y + j / a); g.putImageData(d, 0, 0) } } finally { near1 = glowing = 0 }
}
export type { Pic }
