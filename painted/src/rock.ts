/**
 * Stone is cut, not textured. Every piece is a body made of a few planes; all of them share one map of heights, so they
 * cut into each other by themselves, and one ray toward the Sun gives every shadow. Each plane has one tone, laid on
 * with a dry brush. Only the pieces that a tile needs are reckoned, so the wall of a whole valley costs nothing until
 * somebody comes near.
 */
import { A, cell, clamp, lerp, rng, sm, vn, words } from './lib'
import { FALL, floor, foot, inArch, rim, step1, step2 } from './place'
export const SLATE = ['#202a4e', '#33446e', '#4c638a', '#7088a2', '#97aab2', '#bfc4b9', '#e8dfc3']
export const slateLut = words(SLATE, 0.62)
type Plane = [number, number, number, number]
const L = [-0.52, -0.62, 0.59]
export interface Body { x: number; y: number; hw: number; hh: number; base: number; ps: Plane[]; lit: number[] }
const unit = (x: number, y: number, z: number, d: number): Plane => { const k = 1 / Math.hypot(x, y, z); return [x * k, y * k, z * k, d] }
export const bodies: Body[] = []
let UP0 = 0, UP = 0
/** A cut block: a light left face, a shaded right face, a sloping top that takes the light. (x, y): the middle of its foot. */
export function block(into: Body[], x: number, y: number, w: number, h: number, base: number, seed: number, o: { ridge?: number; top?: number; deep?: number; st?: number; sl?: number } = {}) {
  const d = rng(seed * 77 + 11), hw = w / 2, hh = h / 2, k = (o.ridge ?? d() * 0.9 - 0.5) * hw, f = o.deep ?? 1, l = (0.3 + d() * 0.42) * f, r = (0.42 + d() * 0.5) * f, tl = (d() - 0.5) * 0.26, top = o.top ?? 5 + d() * 5
  const st = o.st ?? 0, more = Math.max(Math.abs(st), Math.abs(o.sl ?? 0)) * hw
  const a = unit(-l, 0.06 + d() * 0.1, 1, 0), b = unit(r, 0.1 + d() * 0.12, 1, 0); a[3] = a[0] * k; b[3] = b[0] * k
  const s1 = 0.12 * (d() - 0.5), s2 = 0.12 * (d() - 0.5)
  const ps: Plane[] = [a, b, unit((st + tl) * 1.6, -1.7, 1, 0), unit(-1, s1, 0, hw), unit(1, s2, 0, hw), unit(-(o.sl ?? 0), 1, 0, hh), unit(st + tl * 0.7, -1, 0, hh)]
  ps[2][3] = -ps[2][1] * (hh - top)
  // Broken corners: one above, one lower down, so that no two pieces are alike.
  if (d() < 0.75) { const q = 0.5 + d() * 0.35; ps.push(unit(-1.1, -0.9, 0.8, (hw + hh) * q * 0.62)) }
  if (d() < 0.75) { const q = 0.5 + d() * 0.35; ps.push(unit(1.2, -0.8, 0.8, (hw + hh) * q * 0.66)) }
  if (h > 44) ps.push(unit((d() - 0.5) * 0.9, 0.5 + d() * 0.4, 1, hh * (0.3 + d() * 0.42)))
  if (w > 40) ps.push(unit(-0.8 - d() * 0.5, 0.25 - d() * 0.6, 1, hw * (0.42 + d() * 0.3)))
  into.push({ x, y: y - hh, hw: hw + 2, hh: hh + 2 + more, base, ps, lit: ps.map((p) => p[0] * L[0] + p[1] * L[1] + p[2] * L[2]) })
}
{
  const run = (x0: number, x1: number, top: (x: number) => number, low: (x: number) => number, z: (x: number) => number, wide: number, seed: number, cut: number) => {
    const r = rng(seed); let x = x0
    while (x < x1) {
      const w = wide * [0.55, 1.25, 0.8, 1.6, 0.65, 1.05][(r() * 6) | 0] * (0.9 + r() * 0.2), c = x + w / 2, st = clamp((top(x + w) - top(x)) / w, -0.8, 0.8) * (0.6 + r() * 0.3), sl = clamp((low(x + w) - low(x)) / w, -0.8, 0.8) * (0.6 + r() * 0.3), t = top(c) - 1 - r() * 5 + (r() < 0.25 ? 7 : 0), b = low(c) + 2 + r() * 5, h = b - t, d = z(c) + r() * 13, sd = (seed * 131 + x) | 0
      if (h > 12) {
        // One quiet tall piece, and before it lower ones that make steps.
        block(bodies, c, b, w + 6, h, d, sd, { st, sl })
        if (h > 60 && r() < cut) { const q = 0.36 + r() * 0.34; block(bodies, c + (r() - 0.5) * w * 0.4, b + 3, w * (0.8 + r() * 0.5), h * q, d + 11 + r() * 6, sd + 1, { sl }) }
        if (h > 96 && r() < cut) { const q = 0.62 + r() * 0.2; block(bodies, c + (r() - 0.5) * w * 0.5, b, w * (0.55 + r() * 0.3), h * q, d + 6 + r() * 5, sd + 2, { sl }) }
      }
      x += w * 0.94
    }
  }
  // The deep recess round the fall, then the upper storey, then the lower one that comes toward us like two arms.
  run(222, 420, rim, () => 399, (x) => 2 + 0.0016 * (x - 320) ** 2, 36, 21, 0.45)
  // What carries the mouth of the cave: two great stones across it, cracked where they meet, and a post on each side.
  block(bodies, 300, 318, 92, 34, 15, 3, { ridge: -0.2, top: 7, sl: 0.04 }); block(bodies, 384, 325, 46, 38, 19, 14, { ridge: 0.3, top: 8, sl: -0.1 }); block(bodies, 262, 332, 32, 44, 20, 8, { ridge: 0.4, top: 6 })
  block(bodies, 246, 414, 30, 96, 21, 5, { ridge: -0.7, top: 6 }); block(bodies, 412, 412, 34, 92, 23, 11, { ridge: 0.1, top: 7 }); block(bodies, 401, 412, 22, 62, 27, 17, { ridge: 0.9, top: 6 })
  UP0 = bodies.length
  run(-20, 240, rim, step1, (x) => 16 - x * 0.03, 52, 5, 0.6); run(400, 660, rim, step1, (x) => 6 + (x - 400) * 0.04, 54, 9, 0.6); UP = bodies.length
  run(-20, 246, step2, foot, (x) => 44 - x * 0.06, 60, 33, 0.7); run(396, 660, step2, foot, (x) => 26 + (x - 396) * 0.07, 62, 47, 0.7)
}
/** Where the stone really begins and ends at x, for the upper and the lower storey: grass hangs and creeps there. */
const edge = (lo: number, hi: number, take: 'top' | 'low') => { const T = new Float32Array(340); for (let i = 0; i < 340; i++) { const x = i * 2 - 20; let v = take === 'top' ? 1e4 : 0; for (const b of bodies.slice(lo, hi)) if (Math.abs(x - b.x) < b.hw - 3) { const e = b.ps[take === 'top' ? 6 : 5], y = b.y + (e[3] - e[0] * (x - b.x)) / e[1]; v = take === 'top' ? Math.min(v, y) : Math.max(v, y) }; T[i] = v } return (x: number) => T[clamp(Math.round((x + 20) / 2), 0, 339)] }
export const topE = edge(0, UP, 'top'), midE = edge(UP0, UP, 'low'), top2E = edge(UP, bodies.length, 'top'), lowE = edge(UP, bodies.length, 'low')
floor.f = (x) => (x > 236 && x < 424 ? foot(x) : Math.max(foot(x), lowE(x)))
/** Light in the bowl: the recess is cool and dim, the right arm has the warm light, the far left keeps the blue. */
const field = (x: number, y: number) => {
  let v = -0.26 * sm(104, 20, Math.abs(x - 322)) * sm(150, 230, y) + 0.12 * sm(400, 500, x) - 0.06 * sm(120, 20, x)
  v += 0.12 * sm(1.1, 0.4, Math.hypot((x - 210) / 60, (y - 300) / 110)) + 0.1 * sm(1.1, 0.4, Math.hypot((x - 500) / 80, (y - 410) / 60))
  return v - 0.16 * sm(30, 0, (y > step2(x) ? foot(x) : step1(x)) - y)
}
export interface Wall { bodies: Body[]; field: (x: number, y: number) => number; lut: Uint32Array; skip: (x: number, y: number) => boolean; sun: boolean }
export const outside: Wall = { bodies, field: (x, y) => { const w = Math.abs(x - FALL.x) - lerp(FALL.w0, FALL.w1, sm(FALL.top, FALL.foot, y)) / 2; return field(x, y) - (w < 15 ? 0.13 * sm(15, 2, w) : 0) }, lut: slateLut, skip: (x, y) => y > 296 && y < 405 && x > 234 && x < 418 && inArch(x, y), sun: true }
/** The stone inside the mouth: the same hand, but it stands in the dark, and a light comes from round a corner on the right. */
const deep: Body[] = []
{
  const r = rng(58)
  for (let x = 236; x < 412;) { const w = 17 + r() * 22; block(deep, x + w / 2, 402 + r() * 5, w + 5, 104, 4 + 7 * r() + 0.004 * (x - 330) ** 2, (x * 9) | 0, { st: 0 }); if (r() < 0.75) block(deep, x + w / 2 + 3, 406, w * 0.9, 24 + r() * 44, 15 + r() * 8, (x * 9 + 4) | 0); x += w * 0.9 }
  for (const [x, y, w, h, z] of [[262, 334, 50, 24, 40], [318, 326, 56, 18, 38], [374, 338, 40, 26, 42]]) block(deep, x, y, w, h, z, x)
  for (const b of deep) { let x = 394 - b.x, y = 388 - b.y, z = 40; const k = 1 / Math.hypot(x, y, z); x *= k; y *= k; z *= k; b.lit = b.ps.map((p) => 0.08 + 0.74 * Math.max(0, p[0] * x + p[1] * y + p[2] * z)) }
}
export const mouth: Wall = { bodies: deep, field: (x, y) => { const d = Math.hypot((x - 390) / 1.25, y - 390); return 0.2 * sm(70, 8, d) - 0.24 * sm(24, 110, d) - 0.12 * sm(340, 310, y) }, lut: words(['#0d1538', '#15244f', '#1e3b6c', '#2d6088', '#46899c', '#7dbdb2', '#c4dfb8'], 0.6), skip: (x, y) => !(y > 296 && y < 408 && x > 236 && x < 414 && inArch(x, y)), sun: false }
/** A grain at a place, dark (-1) or light (1), and mostly none. */
const speck = (x: number, y: number, s: number) => { const i = Math.floor(x / s), j = Math.floor(y / s), c = cell(i, j, 61); if (c > 0.15) return 0; const u = x / s - i - 0.3 - 0.4 * cell(i, j, 62), v = y / s - j - 0.3 - 0.4 * cell(i, j, 63); return u * u + v * v * 1.6 > 0.05 + 0.05 * cell(i, j, 64) ? 0 : c < 0.075 ? -1 : 1 }
const jump2 = (v: number, m: number) => ((v % m) + m) % m, pick2 = (b: Float32Array, n: number, r: number, c: number) => b[jump2(Math.floor(r), n) * n + jump2(Math.floor(c), n)]
const near2 = (b: Float32Array, n: number, r: number, c: number) => { const i = Math.floor(r), j = Math.floor(c), u = r - i, v = c - j; return (pick2(b, n, i, j) * (1 - u) + pick2(b, n, i + 1, j) * u) * (1 - v) + (pick2(b, n, i, j + 1) * (1 - u) + pick2(b, n, i + 1, j + 1) * u) * v }
/** Lays the stone of one tile into `px`. (x0, y0): its corner, world px; n: its side, art px. Gives back in between. */
export function* stone(px: Uint32Array, x0: number, y0: number, n: number, brush: Float32Array, bn: number, wall: Wall = outside, a = 2): Generator<void, boolean> {
  // `a`: points to a step of the world. Whatever is told in points of the coarse painting is so many times more of them from near: `k`.
  const k2 = a / 2, M = 44 * k2, fine = a > 2, A = a, three = Math.round(3 * k2), two = Math.round(2 * k2)
  const { field, sun } = wall, off: number[] = [], list = wall.bodies.filter((b) => b.x + b.hw > x0 - M / A && b.x - b.hw < x0 + n / A && b.y + b.hh > y0 - M / A && b.y - b.hh < y0 + n / A + 6)
  if (!list.length) return false
  for (const b of list) off.push((b.x * 7 + b.y * 31) | 0)
  const N = n + M + Math.round(8 * k2), z = new Float32Array(N * N).fill(-99), id = new Int16Array(N * N).fill(-1), pl = new Uint8Array(N * N), lit = new Float32Array(N * N)
  // Hand-cut edges: the place where a plane is asked for wanders a little. Read from a net of 2 art px.
  const wx = new Float32Array(N * N), wy = new Float32Array(N * N)
  { const K = 4 * k2, n4 = Math.ceil(N / K) + 2, U = new Float32Array(n4 * n4), V = new Float32Array(n4 * n4)
    for (let j = 0; j < n4; j++) { const y = y0 + (j * K - M) / A; for (let i = 0; i < n4; i++) { const x = x0 + (i * K - M) / A; U[j * n4 + i] = (vn(x / 9, y / 9, 3) - 0.5) * 4 + (vn(x / 2.8, y / 2.8, 5) - 0.5) * 1.6; V[j * n4 + i] = (vn(x / 9, y / 9, 4) - 0.5) * 4 + (vn(x / 2.8, y / 2.8, 6) - 0.5) * 1.6 } }
    for (let j = 0; j < N; j++) { const b = (j / K) | 0, v = j / K - b; for (let i = 0; i < N; i++) { const a = (i / K) | 0, u = i / K - a, q = b * n4 + a; wx[j * N + i] = (U[q] * (1 - u) + U[q + 1] * u) * (1 - v) + (U[q + n4] * (1 - u) + U[q + n4 + 1] * u) * v; wy[j * N + i] = (V[q] * (1 - u) + V[q + 1] * u) * (1 - v) + (V[q + n4] * (1 - u) + V[q + n4 + 1] * u) * v } if ((j & 63) === 63) yield }
  }
  for (let b = 0; b < list.length; b++) {
    const B = list[b], ps = B.ps, i0 = Math.max(0, Math.floor((B.x - B.hw - x0) * A + M)), i1 = Math.min(N - 1, Math.ceil((B.x + B.hw - x0) * A + M)), j0 = Math.max(0, Math.floor((B.y - B.hh - y0) * A + M)), j1 = Math.min(N - 1, Math.ceil((B.y + B.hh - y0) * A + M))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * N + i, X = x0 + (i - M) / A - B.x + wx[q], Y = y0 + (j - M) / A - B.y + wy[q]; let v = 1e9, k = -1
      for (let p = 0; p < ps.length; p++) { const P = ps[p], g = P[3] - P[0] * X - P[1] * Y; if (P[2] < 0.02) { if (g < 0) { v = -1e9; break } } else { const h = g / P[2]; if (h < v) { v = h; k = p } } }
      if (v < -60 || k < 0) continue
      v += B.base; if (v > z[q]) { z[q] = v; id[q] = b; pl[q] = k; lit[q] = B.lit[k] }
    }
    yield
  }
  const T = wall.lut, FN = Math.floor(n / (4 * a)) + 2, F = new Float32Array(FN * FN)
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) F[j * FN + i] = field(x0 + i * 4, y0 + j * 4)
  for (let j = 0; j < n; j++) {
    const y = y0 + j / A
    for (let i = 0; i < n; i++) {
      const q = (j + M) * N + i + M; if (id[q] < 0) continue
      const x = x0 + i / A
      if (wall.skip(x, y)) continue
      const me = z[q], v = lit[q]
      let t = v < 0.1 ? 0.2 + v * 0.6 : v < 0.34 ? 0.3 : v < 0.55 ? 0.45 : v < 0.72 ? 0.57 : v < 0.86 ? 0.68 : 0.82
      // One ray to the Sun. What is not reached lies in one even blue shade.
      if (sun && v > 0.1) { let hit = 0; for (let s = 2; s < 40; s += 3) { const h = z[q + Math.round(L[1] * s * k2) * N + Math.round(L[0] * s * k2)], up = me + (L[2] * s) / 2 + 1; if (h > up) hit += h > up + 1.4 ? 2 : 1; if (hit > 1) break } if (hit) t = hit > 1 ? 0.17 + v * 0.08 : lerp(t, 0.2, 0.5) }
      const u = z[q - three * N], l = z[q - three], r = z[q + three], d = z[q + three * N], ul = z[q - two * N - two]
      // A thin warm rim where an edge turns to the light; a dark crease where one piece goes under another.
      if (v > 0.3 && t > 0.3) { if (ul < me - 4 || u < me - 4) t += 0.15; else if (l < me - 4) t += 0.1 }
      if (u > me + 5 || l > me + 5) t -= 0.09; if (r > me + 6 || d > me + 6) t -= 0.05
      // The dry brush: long strokes down the face, along it on the tops.
      const flat = pl[q] === 2 || pl[q] === 6, bx = flat ? ((y0 * A + j) * 2 + pl[q] * 71) : (((x0 * A + i) * 1.5 + pl[q] * 57 + off[id[q]]) | 0), by = flat ? (x0 * A + i) : (y0 * A + j)
      if (!fine) t += brush[(((bx % bn) + bn) % bn) * bn + (((by % bn) + bn) % bn)] * 0.3
      else { // From near: the same strokes with their hairs, single grains, and here and there a crack as thin as a thread.
        const X = x * 2, Y = y * 2, o = pl[q] * 71, m = flat ? near2(brush, bn, Y * 2 + o, X) * 0.9 + 0.5 * pick2(brush, bn, (Y * 2 + o) * k2, X * k2) : near2(brush, bn, X * 1.5 + pl[q] * 57 + off[id[q]], Y) * 0.9 + 0.5 * pick2(brush, bn, (X * 1.5 + pl[q] * 57 + off[id[q]]) * k2, Y * k2)
        t += m * 0.32; t += 0.05 * speck(x, y, 0.62) + 0.035 * speck(x + 9, y + 5, 1.3); const w = Math.abs(vn(x / 7 + off[id[q]], y / 13, 2) - 0.5 + (vn(x / 1.9, y / 2.3, 7) - 0.5) * 0.12); if (w < 0.011 && vn(x / 15, y / 15, 1) > 0.5) t -= 0.1 }
      { const e8 = 4 * A, j8 = (j / e8) | 0, i8 = (i / e8) | 0, a = j8 * FN + i8, u = i / e8 - i8, w = j / e8 - j8; t += (F[a] * (1 - u) + F[a + 1] * u) * (1 - w) + (F[a + FN] * (1 - u) + F[a + FN + 1] * u) * w }
      px[j * n + i] = T[(clamp(t) * 255) | 0]
    }
    if ((j & 15) === 15) yield
  }
  return true
}
