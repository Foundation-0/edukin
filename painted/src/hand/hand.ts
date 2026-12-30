/** The hand: takes the strokes and draws them at any size, stroke by stroke, with the speed of a hand.
 * Nothing here is left to chance: the same numbers always give the same picture, at any moment t. */
import { G, clamp, fade, lerp, mix, rng, sm, vn } from './lib'
import { STROKES, type Stroke } from './strokes'
export type Tool = 'ink' | 'pencil' | 'wood' | 'mud'
export interface Way { name: string; kind: Stroke[1]; p: Float64Array; n: number; t0: number; t1: number } // p: u, v, width, blackness, second; five to a place
export interface Plan { ways: Way[]; total: number; tool: Tool }
export interface Try {
  tool?: Tool; seed?: number
  /** 0 = the lines exactly. 1 = another try by a small hand: corners, middle and dots sit elsewhere and the line shakes. */
  vary?: number
  /** Which strokes, by number; left out = all. */
  only?: number[]
  /** The last stroke breaks off at this part of its way. */
  stop?: number
  /** Slower or faster hand. */
  pace?: number
}
/** Corners, middle and joins: another try moves these, and the lines come along. */
const LAND = [[0, 0], [0.9945, 0], [0.0032, 1.02], [0.9728, 1.0157], [0.4987, 0.5278], [0.5129, 0.1956], [0.1845, 0.505], [0.511, 0.8312], [0.7988, 0.5313]]
/** How a tool goes: sides of the square in one second on a straight line, seconds to lift and set down again, least way between two places. */
const GO = { ink: [1.75, 0.17], pencil: [1.9, 0.15], wood: [0.34, 0.5], mud: [1.05, 0.26] } as const
export function plan(o: Try = {}): Plan {
  const tool = o.tool ?? 'ink', vary = o.vary ?? 0, seed = o.seed ?? 1, r = rng(seed * 7919 + 3), [V, lift] = GO[tool], pace = o.pace ?? 1
  const mv = LAND.map((_, i) => { const a = r() * 6.283, q = vary * (i < 4 ? 0.022 : i === 4 ? 0.035 : 0.05) * (0.4 + r()); return [Math.cos(a) * q, Math.sin(a) * q] })
  const ways: Way[] = []; let t = 0, last: number[] | null = null
  const list = o.only ?? STROKES.map((_, i) => i)
  list.forEach((id, at) => {
    const [name, kind, q] = STROKES[id]; if (tool !== 'ink' && kind === 'mark') return // stray touches belong to the pen
    const raw: number[][] = []
    for (let i = 0; i < q.length; i += 4) raw.push([q[i] / 1e4, q[i + 1] / 1e4, q[i + 2] / 1e4, q[i + 3] / 100])
    // Fine places at one distance, so that bends and speed can be reckoned.
    const step = 0.006, L: number[][] = [raw[0].slice()]; let c = 0
    for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = step - c; for (; s < d; s += step) L.push(a.map((v, k) => lerp(v, b[k], s / d))); c = d - (s - step) }
    L.push(raw[raw.length - 1].slice()); if (kind === 'line' && L.length > 3) for (let g = 0; g < 2; g++) { const M = L.map((p) => p.slice()); for (let i = 1; i < L.length - 1; i++) for (let k = 0; k < 2; k++) L[i][k] = (M[i - 1][k] + 2 * M[i][k] + M[i + 1][k]) / 4 }
    if (L.length > 9) { const M = L.map((p) => p[3]); for (let i = 0; i < L.length; i++) { let a = 0, c = 0; for (let q = Math.max(0, i - 6); q <= Math.min(L.length - 1, i + 6); q++) { a += M[q]; c++ } L[i][3] = a / c } }
    if (vary) for (const p of L) {
      let X = 0, Y = 0, W = 0; LAND.forEach((l, i) => { const w = 1 / ((p[0] - l[0]) ** 2 + (p[1] - l[1]) ** 2 + 1e-4) ** 1.3; X += w * mv[i][0]; Y += w * mv[i][1]; W += w })
      const e = vary * 0.03, x = p[0], y = p[1]; p[0] += X / W + (vn(x * 7 + seed * 3.1, y * 7 + id * 5.3, 1) - 0.5) * e; p[1] += Y / W + (vn(x * 7 + seed * 1.7, y * 7 + id * 2.9, 4) - 0.5) * e; p[2] *= 0.85 + 0.3 * vn(x * 9 + seed, y * 9, 2)
    }
    const m = o.stop !== undefined && at === list.length - 1 ? Math.max(2, Math.round(L.length * o.stop)) : L.length, n = Math.min(m, L.length), p = new Float64Array(n * 5)
    const mid = L.map((a) => a[2]).sort((a, b) => a - b)[L.length >> 1]
    // Lift, travel, set down.
    t += last ? (lift + 0.2 * Math.hypot(L[0][0] - last[0], L[0][1] - last[1]) * (tool === 'wood' ? 2 : 1)) / pace : 0.1; if (kind === 'dot') t += 0.12 / pace
    const t0 = t; let s = 0; const N = L.length, long = (N - 1) * step
    for (let i = 0; i < n; i++) {
      if (i) {
        // Bends: a hand keeps to speed = bend radius to the power of one third. Where the ink spread wide the pen went slowly.
        const h = 4, a = L[Math.max(0, i - h)], b = L[i], d = L[Math.min(N - 1, i + h)], A = Math.atan2(b[1] - a[1], b[0] - a[0]), B = Math.atan2(d[1] - b[1], d[0] - b[0]); let turn = Math.abs(B - A); if (turn > Math.PI) turn = 2 * Math.PI - turn
        const R = (h * step) / Math.max(turn, 0.004), bend = clamp((R / 0.9) ** (1 / 3), 0.22, 1.25), ink = clamp((mid / b[2]) ** 0.8, 0.55, 1.35)
        const end = Math.sqrt(clamp(Math.min(s + 0.004, long - s + 0.004) / Math.min(0.16, long / 2 + 0.004), 0.04, 1)), pull = tool === 'wood' ? 0.55 + 0.9 * Math.abs(Math.sin(s * 11 + id)) : 1
        const v = kind === 'dot' ? 0.03 : V * bend * ink * end * pull * pace; const q = Math.hypot(b[0] - L[i - 1][0], b[1] - L[i - 1][1]); s += q; t += q / v
      }
      p.set([L[i][0], L[i][1], L[i][2], L[i][3], t], i * 5)
    }
    if (kind === 'dot') { t = t0 + (tool === 'wood' ? 0.9 : tool === 'mud' ? 0.3 : 0.16) / pace; for (let i = 0; i < n; i++) p[i * 5 + 4] = lerp(t0, t, i / Math.max(1, n - 1)) }
    last = L[n - 1]; ways.push({ name, kind, p, n, t0, t1: t })
  })
  return { ways, total: t + 0.2, tool }
}
export interface Look {
  /** World px of one side, and the least width a line may have, in px. */
  size: number; thin?: number; bold?: number
  /** Where low light comes from, for cuts, and how strong it is: 0 = straight from above, and cuts are hardly seen. */
  light?: [number, number]; low?: number
  ink?: string; pale?: string
  /** Colours of the wood: shade, floor of the cut, the board, lit wall. */
  tones?: [string, string, string, string]
  seed?: number
}
const WOOD: [string, string, string, string] = ['#3a2030', '#6b4236', '#b07a4c', '#f3cf8e']
/** Draws everything that the hand has done until second t (mud: see mud.ts). The square's corner lies at 0,0 of g. */
export function draw(g: G, pl: Plan, t: number, k: Look) {
  const S = k.size
  g.save(); g.lineCap = g.lineJoin = 'round'
  for (const w of pl.ways) {
    if (t <= w.t0) break
    // How many places are behind the pen, and the place of the pen itself.
    const p = w.p; let n = 1; while (n < w.n && p[n * 5 + 4] <= t) n++
    const X: number[] = [], Y: number[] = [], W: number[] = [], K: number[] = []
    for (let i = 0; i < n; i++) { X.push(p[i * 5] * S); Y.push(p[i * 5 + 1] * S); W.push(p[i * 5 + 2] * S); K.push(p[i * 5 + 3]) }
    if (n < w.n) { const i = (n - 1) * 5, f = clamp((t - p[i + 4]) / (p[i + 9] - p[i + 4] || 1)); X.push(lerp(p[i], p[i + 5], f) * S); Y.push(lerp(p[i + 1], p[i + 6], f) * S); W.push(p[i + 2] * S); K.push(p[i + 3]) }
    if (pl.tool === 'ink' || pl.tool === 'pencil') pen(g, w, X, Y, W, K, k, pl.tool === 'pencil'); else if (pl.tool === 'wood') cut(g, w, X, Y, W, k, n === w.n)
  }
  g.restore()
}
/** Where the pen is at second t, in sides of the square, and whether it touches. */
export function pen_at(pl: Plan, t: number): [number, number, boolean] {
  let a: Way | null = null
  for (const w of pl.ways) { if (t < w.t0) { if (!a) return [w.p[0], w.p[1], false]; const f = sm(a.t1, w.t0, t), e = (a.n - 1) * 5; return [lerp(a.p[e], w.p[0], f), lerp(a.p[e + 1], w.p[1], f), false] } if (t <= w.t1) { let i = 0; while (i < w.n - 1 && w.p[(i + 1) * 5 + 4] <= t) i++; return [w.p[i * 5], w.p[i * 5 + 1], true] } a = w }
  const e = (a!.n - 1) * 5; return [a!.p[e], a!.p[e + 1], false]
}
const normals = (X: number[], Y: number[]) => X.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(X.length - 1, i + 1), x = X[b] - X[a], y = Y[b] - Y[a], l = Math.hypot(x, y) || 1; return [-y / l, x / l] })
/** One side-to-side piece of a line, from offset a to offset b (parts of the half width). */
const quad = (g: G, X: number[], Y: number[], H: number[], N: number[][], i: number, j: number, a: number, b: number) => { g.beginPath(); for (let q = i; q <= j; q++) g.lineTo(X[q] + N[q][0] * H[q] * a, Y[q] + N[q][1] * H[q] * a); for (let q = j; q >= i; q--) g.lineTo(X[q] + N[q][0] * H[q] * b, Y[q] + N[q][1] * H[q] * b); g.closePath(); g.fill() }
export function pen(g: G, w: Way, X: number[], Y: number[], W: number[], K: number[], k: Look, lead: boolean) {
  const n = X.length, N = normals(X, Y), thin = k.thin ?? 0.55, dark = k.ink ?? (lead ? '#4a4650' : '#17131b'), pale = k.pale ?? (lead ? '#9c958f' : '#47505a'), H = W.map((v) => (Math.max(thin, v * (k.bold ?? 1)) / 2)), S = k.size, seed = k.seed ?? 1
  if (n < 2) { X.push(X[0] + 0.01); Y.push(Y[0]); H.push(H[0]); K.push(K[0]); N.push(N[0]) }
  const m = X.length, col = (v: number) => mix(pale, dark, clamp((v - 0.6) / 0.36))
  const cap = (i: number, c: string, e = 0) => { g.fillStyle = c; g.beginPath(); g.arc(X[i], Y[i], H[i] + e, 0, 6.3); g.fill() }
  // The ink creeps a little way into the paper.
  if (!lead && S > 90) { g.globalAlpha = 0.2; const E = H.map((v) => v + S * 0.0011); g.fillStyle = pale; quad(g, X, Y, E, N, 0, m - 1, -1, 1); g.globalAlpha = 1 }
  for (let i = 0; i < m - 1; ) {
    // Lead catches on the grain of the paper: it is lighter here and there.
    const v = lead ? K[i] - 0.34 * vn(X[i] * 0.55 + seed * 7, Y[i] * 0.55, 3) + 0.06 : K[i], j = Math.min(m - 1, i + (lead ? 2 : 1))
    g.globalAlpha = v < 0.55 ? clamp(v * 1.5) : lead ? 0.92 : 1; g.fillStyle = col(v); quad(g, X, Y, H, N, i, Math.min(m - 1, j + 1), -1, 1); i = j
  }
  g.globalAlpha = K[0] < 0.55 ? 0.3 : 1; cap(0, col(K[0])); g.globalAlpha = K[m - 1] < 0.55 ? 0.3 : 1; cap(m - 1, col(K[m - 1])); g.globalAlpha = 1
  // Where the pen went slowly, threads of ink run out along the fibres of the paper.
  if (!lead && S > 260) { const r = rng(seed * 31 + w.p[0] * 1e4); g.strokeStyle = fade(dark, 0.3); g.lineWidth = S * 0.0012; g.beginPath(); for (let i = 1; i < w.n; i++) { const a = r(), b = r(), c = r(); if (i >= m || a > (W[i] / S - 0.0085) * 260) continue; const s = b < 0.5 ? -1 : 1, x = X[i] + N[i][0] * H[i] * 0.9 * s, y = Y[i] + N[i][1] * H[i] * 0.9 * s, l = S * (0.0007 + 0.0012 * c); g.moveTo(x, y); g.lineTo(x + N[i][0] * s * l + (c - 0.5) * l, y + N[i][1] * s * l - l * 0.4) } g.stroke() }
}
function cut(g: G, w: Way, X: number[], Y: number[], W: number[], k: Look, done: boolean) {
  const S = k.size, T = k.tones ?? WOOD, low = k.low ?? 0.8, r = rng((k.seed ?? 1) * 97 + w.p[0] * 1e4), lx = (k.light ?? [-0.7, -0.7])[0], ly = (k.light ?? [-0.7, -0.7])[1], n0 = X.length
  if (n0 < 2) { X.push(X[0] + 0.01); Y.push(Y[0]); W.push(W[0]) }
  const n = X.length, N = normals(X, Y), wide = k.bold ?? 1, mid = 0.017 * S
  // A knife goes in thin, deepens and comes out thin. A finger is as wide as a finger, a little wider where it stays.
  const H = W.map((v, i) => { const e = Math.min(i, (done ? n : n + 6) - 1 - i) * 0.006; return Math.max(k.thin ?? 0.6, wide * (mid * clamp(v / (0.0115 * S), 0.6, 1.35) * (w.kind === 'dot' ? 1 : lerp(0.18, 1, sm(0, 0.045, e))))) / 2 })
  const floor = mix(T[2], T[1], clamp(0.16 + 1.1 * low)), wall = (d: number, base = 0) => { const v = (d + base) * low; return v > 0 ? mix(floor, T[3], clamp(v)) : mix(floor, T[0], clamp(-v * 1.2)) } // without low light a cut is hardly seen
  if (w.kind === 'dot') { // A pit turned with the point, or the press of a fingertip.
    const x = X[n - 1], y = Y[n - 1], f = clamp((n0 - 1) / Math.max(1, w.n - 1)) * 0.5 + 0.5, q = 0.0155 * S * wide * f
    g.fillStyle = wall(-0.8); g.beginPath(); g.arc(x, y, q, 0, 6.3); g.fill()
    g.fillStyle = wall(0.75); g.beginPath(); const a = Math.atan2(-ly, -lx); g.arc(x, y, q, a - 1.35, a + 1.35); g.arc(x + lx * q * 0.55, y + ly * q * 0.55, q * 1.08, a + 1.05, a - 1.05, true); g.closePath(); g.fill()
    if (low > 0.1) { g.strokeStyle = fade(T[3], 0.55 * low); g.lineWidth = Math.max(0.35, S * 0.0022); g.beginPath(); g.arc(x, y, q * 1.12, a - 0.9, a + 0.9); g.stroke() }
    return
  }
  const J = 4, each = (f: (i: number, j: number, d: number) => void) => { for (let i = 0; i < n - 1; i += J) { const j = Math.min(n - 1, i + J); f(i, Math.min(n - 1, j + 1), N[(i + j) >> 1][0] * lx + N[(i + j) >> 1][1] * ly) } }
  // Wood tears a little along its grain, which runs from left to right.
  g.fillStyle = fade(T[1], 0.06 + 0.75 * low); g.beginPath(); for (let i = 2; i < w.n - 2; i++) { const a = r(), b = r(), c = r(); if (i >= n - 1 || a > 0.17 * Math.abs(N[i][0])) continue; const s = b < 0.5 ? -1 : 1, z = N[i][0] * s > 0 ? 1 : -1, x = X[i] + N[i][0] * H[i] * s, y = Y[i] + N[i][1] * H[i] * s, l = S * (0.005 + 0.016 * c); g.moveTo(x - z, y - S * 0.0014); g.lineTo(x + z * l, y + (c - 0.5) * S * 0.002); g.lineTo(x - z, y + S * 0.0014) } g.fill()
  each((i, j, d) => { // the lip that catches light, then the two walls
    g.fillStyle = mix(T[2], T[3], 0.55 * low * Math.abs(d)); quad(g, X, Y, H, N, i, j, 0, d > 0 ? -1.4 : 1.4)
    for (const s of [-1, 1]) { g.fillStyle = wall(-d * s * 0.95, -0.05); quad(g, X, Y, H, N, i, j, 0, s) }
  })
}
