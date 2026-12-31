/** A way to a place that was tapped: round trunks and walls, and rather over the stones than through the water. In ground px. */
import { PLACES, arch, whereIs } from '../regions'
import { SQUASH, depth, open, store } from './ground'
const C = 6
/** Each of the three places has a net of its own. */
interface Net { x: number; N: number; R: number; toll: Float32Array | null; best: Float64Array | null; from: Int32Array | null; when: Int32Array | null; turn: number; n: number }
const NETS: Net[] = PLACES.map((q) => ({ x: q.x, N: Math.ceil(q.w / C), R: Math.ceil(q.h / SQUASH / C), toll: null, best: null, from: null, when: null, turn: 0, n: -1 }))
/** Room at the sides of whoever goes there. */
const ROOM = 3
/** What a cell costs: 0 none can go there. Reckoned when it is first asked for. */
const cost = (q: Net) => { let toll = q.toll; const { N, R, x } = q; if (!toll || (x && q.n !== arch.n)) { q.n = arch.n; q.toll = toll = new Float32Array(N * R); for (let j = 0; j < R; j++) price(q, toll, j) } return toll }
/** One row of the net. */
const price = ({ N, x }: Net, toll: Float32Array, j: number) => { for (let i = 0; i < N; i++) { const X = x + (i + 0.5) * C, Y = (j + 0.5) * C, o = open(X, Y); toll[j * N + i] = o < ROOM ? 0 : /* Where the deep water pushes back nobody goes through: it only holds one up. */ store(X, Y) > 400 ? 60 : depth(X, Y) > 0 ? 5 : o < 8 ? 1.5 : 1 } }
/** The same, row by row while the page is made ready: asked for in the middle of a run it would hold a slow phone up for some pictures. */
export function* netted(): Generator<void> { for (const q of NETS) { const n = arch.n, toll = new Float32Array(q.N * q.R); for (let j = 0; j < q.R && !q.toll; j++) { price(q, toll, j); yield } if (!q.toll && arch.n === n) { q.toll = toll; q.n = n } } }
export type Point = [number, number]
const HV: number[] = [], HQ: number[] = []
const netOf = (X: number) => NETS[whereIs(X)], at = (q: Net, X: number, Y: number) => Math.max(0, Math.min(q.R - 1, (Y / C) | 0)) * q.N + Math.max(0, Math.min(q.N - 1, ((X - q.x) / C) | 0))
/** One can go there in a straight line; `max`: and it costs no more than this. */
const straight = (a: Point, b: Point, max = 1e9) => { const Q = netOf(a[0]), T = cost(Q), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 3)); let c = 0; for (let i = 1; i < n; i++) { const t = T[at(Q, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)]; if (!t) return false; c += (l / n) * t } return c <= max + 1 }
/** From here the way goes on, and the place it leads to stays as it is: the corners that lie behind are done with. A leap carries one past them, and nobody runs back through the water for a corner. */
export const onward = (X: number, Y: number, P: Point[]): Point[] => { const here: Point = [X, Y], l = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]); let t = 0, a = P[0], k = -1; for (let i = 0; i < P.length; i++) { t += l(a, P[i]); a = P[i]; const d = l(here, P[i]); if (i ? straight(here, P[i], Math.max(d * 1.6, (l(here, P[0]) + t) * 1.3)) : straight(here, P[0], d * 1.6)) k = i } return k >= 0 ? P.slice(k) : way(X, Y, ...P[P.length - 1]) }
/** The nearest place where one can stand. */
export const near = (X: number, Y: number): Point => { if (open(X, Y) >= ROOM) return [X, Y]; const Q = netOf(X), { N, R } = Q, T = cost(Q), X0 = ((X - Q.x) / C) | 0, Y0 = (Y / C) | 0; let b: Point = [X, Y], bd = 1e9; for (let r = 1; r < 90 && r * C < bd + C; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const u = X0 + i, v = Y0 + j; if (u < 0 || v < 0 || u >= N || v >= R || !T[v * N + u]) continue; const p: Point = [Q.x + (u + 0.5) * C, (v + 0.5) * C], d = Math.hypot(p[0] - X, p[1] - Y); if (d < bd) { bd = d; b = p } } return b }
/** The corners of the way, the last one is the place itself (or the nearest to it where one can stand). */
export function way(X0: number, Y0: number, X1: number, Y1: number): Point[] {
  const Q = netOf(X0), { N, R } = Q, T = cost(Q); /* No way leads out of a place but through its doors. */ if (whereIs(X1) !== whereIs(X0)) return [near(X0, Y0)]; const a = near(X0, Y0), b = near(X1, Y1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (straight(a, b, depth(b[0], b[1]) > 0 || depth(a[0], a[1]) > 0 ? l * 6 : l * 1.6)) return [b]
  const s = at(Q, ...a), e = at(Q, ...b), ex = e % N, ey = (e / N) | 0
  // The same search over and over, sixty times a second at the worst: it keeps its paper, and only looks at what is written on it in this one.
  if (!Q.best) { Q.best = new Float64Array(N * R); Q.from = new Int32Array(N * R); Q.when = new Int32Array(N * R) } const G = Q.best, F = Q.from!, W1 = Q.when!, turn = ++Q.turn
  let n = 0; const push = (v: number, q: number) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (HV[p] <= v) break; HV[i] = HV[p]; HQ[i] = HQ[p]; i = p } HV[i] = v; HQ[i] = q }
  const pop = () => { const t = HQ[0], v = HV[--n], q = HQ[n]; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && HV[c + 1] < HV[c]) c++; if (HV[c] >= v) break; HV[i] = HV[c]; HQ[i] = HQ[c]; i = c } HV[i] = v; HQ[i] = q } return t }
  G[s] = 0; W1[s] = turn; F[s] = -1; push(0, s); let found = false
  while (n) { const q = pop(); if (q === e) { found = true; break } const x = q % N, y = (q / N) | 0, g = G[q]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= N || v >= R) continue; const p = v * N + u; if (!T[p] || (i && j && (!T[y * N + u] || !T[v * N + x]))) continue; const d = g + (i && j ? 1.414 : 1) * C * T[p]; if (W1[p] !== turn || d < G[p] - 1e-9) { W1[p] = turn; G[p] = d; F[p] = q; push(d + Math.sqrt((u - ex) * (u - ex) + (v - ey) * (v - ey)) * C, p) } } }
  if (!found) return [b]
  const cells: number[] = []; for (let q = e; q >= 0; q = F[q]) cells.push(q); cells.reverse()
  const P = (q: number): Point => [Q.x + ((q % N) + 0.5) * C, (((q / N) | 0) + 0.5) * C], out: Point[] = []; let p = a, i = 1
  while (i < cells.length) { let k = i; for (let j = i; j < cells.length && j < i + 60; j++) if (straight(p, P(cells[j]), G[cells[j]] - G[cells[i - 1]] + C)) k = j; p = P(cells[k]); out.push(p); i = k + 1 }
  if (out.length) out[out.length - 1] = b; else out.push(b); return out
}
