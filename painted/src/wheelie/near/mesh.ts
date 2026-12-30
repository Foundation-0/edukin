/** Plates: a few outlines, one behind the other, with skin drawn over them. Corners are rounded, ends are cut open and one sees that the shell is hollow. */
import { type V, add, cross, mul, norm, sub, mixv, dot, len } from './m3'
export type P2 = [number, number] | [number, number, number]
export interface Mesh { p: number[]; n: number[]; i: number[]; mat: number; t?: number[]; wire?: string; bias?: number; grid?: V[][]; gn?: V[][]; soft?: boolean }
export interface Row { o: V; X: V; Y: V; Z: V; pts: P2[] }
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
export const spline = (L: V[], t: number): V => { const n = L.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), f = x - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(n, i + 2)]; return [0, 1, 2].map((k) => cr(a[k], b[k], c[k], d[k], f)) as V }
/** A closed outline with round corners: each corner becomes `m` places, each side has one more in its middle. */
const fillet = (p: V[], r: number, m = 5): V[] => { const N = p.length, out: V[] = []; for (let i = 0; i < N; i++) { const a = p[(i + N - 1) % N], b = p[i], c = p[(i + 1) % N], s = mixv(b, a, r), e = mixv(b, c, r); for (let j = 0; j <= m; j++) { const t = j / m; out.push(mixv(mixv(s, b, t), mixv(b, e, t), t)) } out.push(mixv(e, mixv(c, b, r), 0.33)); out.push(mixv(e, mixv(c, b, r), 0.67)) } return out }
const gridMesh = (g: V[][], closed: boolean, mat: number, flip = false): Mesh => {
  const R = g.length, C = g[0].length, p: number[] = [], n: number[] = [], idx: number[] = [], gn: V[][] = []
  for (let r = 0; r < R; r++) { gn[r] = []; for (let c = 0; c < C; c++) {
    const a = g[Math.max(0, r - 1)][c], b = g[Math.min(R - 1, r + 1)][c], l = closed ? g[r][(c + C - 1) % C] : g[r][Math.max(0, c - 1)], q = closed ? g[r][(c + 1) % C] : g[r][Math.min(C - 1, c + 1)]
    let m = norm(cross(sub(q, l), sub(b, a))); if (flip) m = mul(m, -1); gn[r][c] = m; p.push(...g[r][c]); n.push(...m) } }
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < (closed ? C : C - 1); c++) { const d = (c + 1) % C, A = r * C + c, B = r * C + d, E = A + C, D = B + C; idx.push(A, B, D, A, D, E) }
  return { p, n, i: idx, mat, grid: g, gn }
}
const join = (a: Mesh, b: Mesh) => { const o = a.p.length / 3; a.p.push(...b.p); a.n.push(...b.n); a.i.push(...b.i.map((i) => i + o)) }
export interface Skin { mat: number; round?: number; steps?: number; /** thickness of the shell at its open ends, 0: closed */ lip?: number; hollow?: number; inner?: number; bulge?: number }
/** Skin over rows. Gives the shell and, where it is open, the dark hollow. */
export function loft(rows: Row[], s: Skin): Mesh[] {
  const st = s.steps ?? 6, raw = rows.map((r) => r.pts.map((q): V => add(add(add(r.o, r.X, q[0]), r.Y, q[1]), r.Z, (q[2] ?? 0)))), N = raw.length, g: V[][] = []
  for (let i = 0; i <= (N - 1) * st; i++) { const t = i / ((N - 1) * st), row = raw[0].map((_, c) => spline(raw.map((r) => r[c]), t)); g.push(fillet(row, s.round ?? 0.22)) }
  // Which way is out: seen from the middle of a row.
  const mid = Math.floor(g.length / 2), cen = (r: V[]): V => mul(r.reduce((a, b) => add(a, b), [0, 0, 0] as V), 1 / r.length), m = gridMesh(g, true, s.mat); let o = 0; for (let c = 0; c < g[mid].length; c++) o += dot(m.gn![mid][c], sub(g[mid][c], cen(g[mid])))
  const flip = o < 0, main = flip ? gridMesh(g, true, s.mat, true) : m, dark: Mesh = { p: [], n: [], i: [], mat: s.inner ?? 1 }
  for (const e of [0, 1]) { const E = e ? g[g.length - 1] : g[0], I = e ? g[g.length - 2] : g[1], c = cen(E), T = norm(sub(c, cen(I))), size = E.reduce((a, q) => a + len(sub(q, c)), 0) / E.length; if (size < 0.05) continue
    const lip = s.lip ?? 0.5, k = 1 - Math.min(0.8, lip / size), at = (f: number, d: number) => E.map((q): V => add(add(c, sub(q, c), f), T, d)), F = (e === 1) !== flip
    const b = 0.16; join(main, gridMesh([E, at(1 - b / size, b * 0.8), at(k, b * 0.8)], true, s.mat, !F ? true : false))
    join(dark, gridMesh([at(k, b * 0.8), at(k * 0.94, -(s.hollow ?? 1.2)), at(0.01, -(s.hollow ?? 1.2) * 1.1)], true, dark.mat, !F ? true : false)) }
  return [main, dark]
}
/** Rows along a line that lies in the plane of X and Z. pts at each knot. */
export const along = (path: V[], secs: P2[][], side: V = [0, 1, 0]): Row[] => path.map((o, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], Z = norm(sub(b, a)), X = norm(cross(side, Z)), Y = cross(Z, X); return { o, X, Y, Z, pts: secs[i] } })
/** A band that lies on a skin and follows its form. q: places (along 0..1, around in corners), width in px. */
export function band(m: Mesh, corners: number, q: [number, number][], w: number, mat: number, up = 0.05, wire?: string, n = 40): Mesh {
  const g = m.grid!, R = g.length, C = g[0].length, per = C / corners, look = (G: V[][], u: number, s: number): V => { const r = Math.min(R - 1.001, Math.max(0, u * (R - 1))), c = (((s * per + 2.5) % C) + C) % C, i = Math.floor(r), j = Math.floor(c), k = (j + 1) % C; return mixv(mixv(G[i][j], G[i][k], c - j), mixv(G[i + 1][j], G[i + 1][k], c - j), r - i) }
  const L = q.map(([a, b]): V => [a, b, 0]), pts = Array.from({ length: n + 1 }, (_, i) => { const t = spline(L, i / n); return { p: look(g, t[0], t[1]), n: norm(look(m.gn!, t[0], t[1])) } })
  return strip(pts, w, mat, up, wire)
}
/** At play size the lines of light are drawn thicker, or they would be lost. */
export const pen = { k: 1 }
export function strip(pts: { p: V; n: V }[], w: number | ((t: number) => number), mat: number, up = 0.05, wire?: string): Mesh {
  const K = wire ? pen.k : 1, p: number[] = [], nn: number[] = [], idx: number[] = [], t: number[] = [], N = pts.length
  pts.forEach((a, i) => { const d = norm(sub(pts[Math.min(N - 1, i + 1)].p, pts[Math.max(0, i - 1)].p)), s = norm(cross(d, a.n)), W = (typeof w === 'number' ? w : w(i / (N - 1))) / 2 * K; for (const k of [-1, 0, 1]) { p.push(...add(add(a.p, s, W * k), a.n, k ? up : up * 1.2)); nn.push(...a.n); t.push(i / (N - 1)) } if (i) for (const k of [0, 1]) { const A = (i - 1) * 3 + k; idx.push(A, A + 1, A + 4, A, A + 4, A + 3) } })
  return { p, n: nn, i: idx, mat, t, wire, bias: up, soft: true }
}
/** A ring about X, or a part of one. r: middle radius, sec: outline as (outward, along X). */
export function hoop(r: number, sec: P2[], mat: number, a0 = 0, a1 = Math.PI * 2, o: Partial<Skin> = {}, n = 60): Mesh[] {
  const full = a1 - a0 > 6.28, k = Math.max(3, Math.round((n * (a1 - a0)) / 6.283)), rows: Row[] = Array.from({ length: k + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / k, d: V = [0, Math.cos(a), Math.sin(a)]; return { o: mul(d, r), X: d, Y: [1, 0, 0], Z: [0, -Math.sin(a), Math.cos(a)], pts: sec } })
  const m = loft(rows, { mat, steps: 1, round: 0.25, ...o }); return full ? [m[0]] : m
}
export function ball(c: V, r: V, mat: number, n = 20): Mesh { const g: V[][] = [], gn: V[][] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; g.push([]); gn.push([]); for (let j = 0; j < n * 2; j++) { const b = (j / n) * Math.PI, d: V = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; g[i].push([c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]]); gn[i].push(norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]])) } } const m = gridMesh(g, true, mat); m.n = gn.flat().flat(); m.gn = gn; return m }
/** A turned piece about an axis: places as (along, radius). */
export function turned(o: V, ax: V, prof: [number, number][], mat: number, n = 28): Mesh { const Z = norm(ax), h: V = Math.abs(Z[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], X = norm(cross(h, Z)), Y = cross(Z, X), g: V[][] = []; const put = (a: number, r: number) => g.push(Array.from({ length: n }, (_, j) => { const b = (j / n) * 6.28318; return add(add(add(o, Z, a), X, Math.cos(b) * r), Y, Math.sin(b) * r) }))
  const m: Mesh = { p: [], n: [], i: [], mat }; for (let i = 0; i < prof.length - 1; i++) { g.length = 0; put(...prof[i]); put(...prof[i + 1]); const da = prof[i + 1][0] - prof[i][0], dr = prof[i + 1][1] - prof[i][1], q = gridMesh(g, true, mat); q.n = []; for (let r = 0; r < 2; r++) for (let j = 0; j < n; j++) { const b = (j / n) * 6.28318, rad = add(mul(X, Math.cos(b)), Y, Math.sin(b)); q.n.push(...norm(add(mul(rad, da), Z, -dr))) } join(m, q) } return m }
export const tube = (path: V[], r: number | ((t: number) => number), mat: number, n = 20, side: V = [0, 1, 0]): Mesh[] => { const L = Array.from({ length: n + 1 }, (_, i) => spline(path, i / n)), f = typeof r === 'number' ? () => r : r; return loft(along(L, L.map((_, i) => { const q = f(i / n); return [[q, q], [-q, q], [-q, -q], [q, -q]] as P2[] }), side), { mat, steps: 1, round: 0.5, lip: 0.05, hollow: 0.05, inner: mat }) }
/** The other side of the body. */
export const mirror = (m: Mesh): Mesh => ({ ...m, p: m.p.map((q, i) => (i % 3 === 1 ? -q : q)), n: m.n.map((q, i) => (i % 3 === 1 ? -q : q)), i: m.i.slice(), wire: m.wire?.replace(/L$/, 'R') })
