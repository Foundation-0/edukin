/**
 * Stone in beds, painted: the five beds of the rock kin, the three beds in the wall, and the snail that was buried in one
 * of them. One painter for all, at any size, so that the half stone in the hand can truly be compared with the wall.
 */
import { G, TAU, clamp, curve, fade, glow, lin, mix, poly, ribbon, rng, trace } from './lib'

export type Rock = 'slate' | 'pale' | 'grey' | 'red' | 'ochre'
/** Line, deep, shade, middle, light, brightest. */
export const STONE: Record<Rock, readonly string[]> = {
  slate: ['#332c40', '#463e52', '#5e556a', '#7a7184', '#9b93a2', '#c0bac2'],
  pale: ['#83705c', '#ab977a', '#cbb893', '#e2d3b0', '#f1e6c9', '#fcf6e2'],
  grey: ['#3f4650', '#59636c', '#76828a', '#959fa2', '#b4bbb9', '#d6dad3'],
  red: ['#642f2f', '#8c4539', '#b05c48', '#cc7a5c', '#e29d79', '#f5c7a2'],
  ochre: ['#6f4c2c', '#976a37', '#bf8c45', '#dcae5f', '#f0cd86', '#fcebb8'],
}
/** A small sea shell: a fan with ribs. */
const fan = (g: G, x: number, y: number, s: number, a: number, lo: string, hi: string) => {
  g.save(); g.translate(x, y); g.rotate(a); const p: number[][] = [[0, s * 0.62]]; for (let i = 0; i <= 8; i++) { const q = Math.PI * (1.08 + (0.84 * i) / 8), k = s * (0.94 + 0.08 * Math.cos(i * Math.PI)); p.push([Math.cos(q) * k, Math.sin(q) * k * 0.92 + s * 0.16]) }
  g.save(); g.translate(s * 0.13, s * 0.17); poly(g, p, fade(lo, 0.75)); g.restore(); poly(g, p, hi)
  g.strokeStyle = fade(lo, 0.8); g.lineWidth = s * 0.12; g.beginPath(); for (let i = 1; i < 5; i++) { const q = Math.PI * (1.08 + 0.168 * i); g.moveTo(0, s * 0.5); g.lineTo(Math.cos(q) * s * 0.84, Math.sin(q) * s * 0.78 + s * 0.16) } g.stroke(); g.restore()
}
/** A tiny coil, and a tiny tusk. */
const coil = (g: G, x: number, y: number, s: number, a: number, lo: string, hi: string) => {
  const L: number[][] = []; for (let i = 0; i <= 22; i++) { const q = a + (i / 22) * TAU * 1.7, k = s * (1 - (i / 22) * 0.92) * 0.8; L.push([x + Math.cos(q) * k, y + Math.sin(q) * k]) }
  g.fillStyle = fade(lo, 0.7); g.beginPath(); g.arc(x + s * 0.12, y + s * 0.16, s, 0, TAU); g.fill(); g.fillStyle = hi; g.beginPath(); g.arc(x, y, s * 0.96, 0, TAU); g.fill(); ribbon(g, L, (t) => s * 0.24 * (1 - t * 0.5), fade(lo, 0.9))
}
const tusk = (g: G, x: number, y: number, s: number, a: number, lo: string, hi: string) => { const c = Math.cos(a), d = Math.sin(a), P = curve([[x - c * s, y - d * s], [x + d * s * 0.22, y - c * s * 0.22], [x + c * s, y + d * s]], false, 5); ribbon(g, P.map(([u, v]) => [u + s * 0.12, v + s * 0.16]), (t) => s * 0.6 * (0.2 + t), fade(lo, 0.7)); ribbon(g, P, (t) => s * 0.52 * (0.16 + t), hi) }

export interface Shellet { x: number; y: number; s: number; k: number; a: number }
/** Where the tiny shells of a pale bed lie: rows of them, as a tide leaves them. `f`: the size of what is in the stone. */
function shellets(W: number, H: number, f: number, seed: number, dens = 1): Shellet[] {
  const r = rng(seed * 77 + 5), out: Shellet[] = [], rows = Math.max(1, Math.round(H / (f * 13)))
  for (let j = 0; j < rows; j++) { const y0 = (H * (j + 0.55)) / rows; for (let x = r() * f * 6; x < W; x += f * (5 + r() * 14) / dens) { const s = f * (1.5 + r() * r() * 2.1); out.push({ x, y: y0 + (r() - 0.5) * f * 6.5, s, k: (r() * 3) | 0, a: (r() - 0.5) * 1.8 }) } }
  return out
}
export const shellet = (g: G, q: Shellet, lit = 0) => { const lo = mix('#93806a', '#c98a3c', lit), hi = mix('#fdf8e8', '#fff2b8', lit); (q.k === 0 ? fan : q.k === 1 ? coil : tusk)(g, q.x, q.y, q.s, q.a, lo, hi) }

/**
 * A field of one kind of stone, W by H, that goes on without a seam from its right end to its left. `f` is the size of a
 * grain: 1 in the wall of the close view, less on a small shell.
 */
export function rock(g: G, kind: Rock, W: number, H: number, f: number, seed: number, o: { shells?: boolean } = {}) {
  const C = STONE[kind], r = rng(seed * 311 + 9), T = (i: number) => C[i]
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = lin(g, 0, 0, 0, H, [[0, mix(T(3), T(4), 0.55)], [0.45, T(3)], [1, mix(T(3), T(2), 0.4)]]); g.fillRect(0, 0, W, H)
  // Everything that lies across the end of the field is painted at the other end too.
  const wrap = (fn: () => void, x: number, l: number) => { fn(); if (x + l > W) { g.save(); g.translate(-W, 0); fn(); g.restore() } if (x < 0) { g.save(); g.translate(W, 0); fn(); g.restore() } }
  const band = (x: number, y: number, l: number, w: number, col: string, a: number, bow = 1) => { const p = r() * TAU, P: number[][] = []; for (let i = 0; i <= 9; i++) P.push([x + (l * i) / 9, y + Math.sin(p + (i / 9) * 3.4) * w * 0.35 * bow]); wrap(() => ribbon(g, P, (t) => w * Math.sin(Math.PI * clamp(0.03 + t * 0.94)) ** 0.45, fade(col, a)), x, l) }
  const dot = (n: number, s: number, cols: string[], a: number) => { for (let i = 0; i < n; i++) { g.fillStyle = fade(cols[(r() * cols.length) | 0], a * (0.5 + 0.5 * r())); g.beginPath(); g.ellipse(r() * W, r() * H, s * (0.6 + r() * 0.8), s * (0.45 + r() * 0.5), 0, 0, TAU); g.fill() } }
  const area = (W * H) / (f * f)
  // Broad quiet washes first.
  for (let i = 0, n = Math.ceil(area / 420) + 2; i < n; i++) band(r() * W, r() * H, f * (26 + r() * 40), f * (5 + r() * 8), T(r() < 0.5 ? 2 : 4), 0.26)
  if (kind === 'pale') {
    for (let y = f * 3; y < H; y += f * (4.5 + r() * 4)) for (let x = r() * f * 20; x < W; x += f * (16 + r() * 34)) band(x, y + (r() - 0.5) * f * 2, f * (14 + r() * 26), f * (0.9 + r() * 1.3), T(r() < 0.6 ? 2 : 5), 0.55)
    dot(area / 60, f * 0.55, [T(5), T(2), T(1)], 0.55); if (o.shells !== false) for (const q of shellets(W, H, f, seed)) wrap(() => shellet(g, q), q.x - q.s, q.s * 2)
  } else if (kind === 'grey') {
    // Mud settles in many thin even sheets.
    for (let y = f * 1.2; y < H; y += f * (2.1 + r() * 1.2)) for (let x = -r() * f * 30; x < W; x += f * (30 + r() * 40)) band(x, y, f * (30 + r() * 46), f * (0.55 + r() * 0.8), T([1, 2, 4, 5][(r() * 3.4) | 0]), 0.5, 0.6)
    for (let i = 0, n = area / 520; i < n; i++) { const x = r() * W, y = r() * H, l = f * (2 + r() * 3.5); wrap(() => ribbon(g, [[x, y], [x + l * 0.5, y - f * 0.3], [x + l, y]], f * 0.9, fade(T(0), 0.5)), x, l) }
    dot(area / 260, f * 0.32, [T(5)], 0.7)
  } else if (kind === 'red' || kind === 'ochre') {
    // Wind lays sand in slanting sheets, one set over the other.
    for (let y = -f * 2; y < H; ) { const set = f * (kind === 'red' ? 9 + r() * 11 : 7 + r() * 8), l = set * (1.5 + r() * 0.8), p = r() * TAU, wave = (x: number) => Math.sin((x / W) * TAU * 2 + p) * f * 1.6
      for (let x = -l; x < W; x += f * (2.6 + r() * 3.4)) { const a = r(), up = r() * 0.5, x1 = x + l * (1 - up * 0.6); wrap(() => ribbon(g, curve([[x, y + set * 0.97 + wave(x)], [x + l * 0.34, y + set * 0.84 + wave(x + l * 0.3)], [x + l * 0.7, y + set * 0.5 + wave(x + l * 0.6)], [x1, y + set * (0.1 + up * 0.7) + wave(x1)]], false, 5), f * (0.4 + a * a * 1.5), fade(T(a < 0.42 ? 2 : a < 0.56 ? 1 : a < 0.8 ? 4 : 5), 0.36)), x, l) }
      const L: number[][] = []; for (let i = 0; i <= 40; i++) L.push([(W * i) / 40, y + wave((W * i) / 40)]); ribbon(g, L, (t) => f * (0.8 + 0.5 * Math.sin(t * 25)), fade(T(1), 0.4)); ribbon(g, L.map(([x, v]) => [x, v + f * 0.9]), () => f * 0.5, fade(T(5), 0.35)); y += set }
    dot(area / 17, f * 0.52, [T(5), T(1), T(4), T(0)], 0.62)
  } else {
    // Old melted rock: crystals of three colours, and wide joints.
    for (let i = 0, n = area / 26; i < n; i++) { const x = r() * W, y = r() * H, s = f * (0.9 + r() * 1.7), a = r() * TAU, c = T([1, 2, 4, 5][(r() * 3.5) | 0]); wrap(() => poly(g, [0, 1, 2, 3].map((q) => [x + Math.cos(a + q * 1.57) * s * (q & 1 ? 0.6 : 1), y + Math.sin(a + q * 1.57) * s * (q & 1 ? 0.6 : 0.8)]), fade(c, 0.6)), x - s, s * 2) }
    for (let x = f * 9; x < W; x += f * (22 + r() * 16)) ribbon(g, curve([[x, -1], [x + f * (r() - 0.5) * 6, H * 0.5], [x + f * (r() - 0.5) * 6, H + 1]], false, 4), f * 0.9, fade(T(0), 0.55))
  }
  g.restore()
}

// ---- the snail ------------------------------------------------------------------------------------------------------
/** The broken edge that goes through the middle of the snail, from above to below, in its own radius. */
export const BREAK: readonly (readonly number[])[] = [[0.2, -1.62], [-0.1, -1.18], [0.17, -0.74], [-0.13, -0.3], [0.13, 0.12], [-0.16, 0.56], [0.12, 1.0], [-0.06, 1.5]]
/** The lost piece: the left half of the snail with a little of its pale bed round it. */
export const PIECE: number[][] = [...curve([[0.2, -1.62], [-0.7, -1.5], [-1.34, -1.02], [-1.6, -0.2], [-1.46, 0.66], [-0.92, 1.3], [-0.06, 1.5]], false, 5), ...BREAK.slice(1, -1).map((p) => [p[0], p[1]]).reverse()]
const RING = ['#5e4038', '#84604f', '#a9826a', '#c9a486', '#e6caa8', '#f8e8cc']
/** A coiled shell turned to stone, radius R. `half`: 0 whole, -1 only what lies left of the break, 1 only what lies right. */
export function snail(g: G, x: number, y: number, R: number, half: -1 | 0 | 1 = 0, lit = 0) {
  g.save(); g.translate(x, y); g.scale(R, R)
  if (half) { const far = half * 3; trace(g, [...BREAK.map((p) => [p[0], p[1]]), [far, 1.5], [far, -1.62]]); g.clip() }
  // It widens by the same share in each turn, as real ones do.
  const turns = 3.3, less = 0.66, rad = (t: number) => less ** (t * turns), ang = (t: number) => 0.72 + t * turns * TAU, mid = (t: number) => { const k = rad(t), q = (k * (1 + less)) / 2, a = ang(t); return [Math.cos(a) * q * 1.06 + 0.03, Math.sin(a) * q - 0.02, (k * (1 - less)) / 2] }
  const n = 120, P = Array.from({ length: n + 1 }, (_, i) => mid(i / n)), edge = Array.from({ length: 41 }, (_, i) => { const t = i / 40 / turns, k = rad(t), a = ang(t); return [Math.cos(a) * k * 1.06 + 0.03, Math.sin(a) * k - 0.02] }), T = [mix(RING[1], '#c0843c', lit * 0.4), mix(RING[2], '#d99a50', lit * 0.5), mix(RING[3], '#f0bc6a', lit * 0.6), mix(RING[4], '#ffe6a6', lit)]
  poly(g, edge.map(([a, b]) => [a + 0.07, b + 0.1]), fade(RING[0], 0.6)); poly(g, edge.map(([a, b]) => [a * 1.04, b * 1.04]), RING[0]); poly(g, edge, T[0])
  g.lineCap = 'butt'; for (let pass = 0; pass < 3; pass++) for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], w = [1.72, 1.08, 0.4][pass], d = [0.02, -0.2, -0.42][pass], up = -(a[0] * 0.6 + a[1] * 0.8) / (Math.hypot(a[0], a[1]) || 1); if (pass === 2 && (up < 0.1 || i % 6 === 5)) continue; g.strokeStyle = pass === 0 ? mix(T[1], RING[1], clamp(-up * 0.5)) : pass === 1 ? mix(T[2], T[1], clamp(0.3 - up * 0.8)) : T[3]; g.lineWidth = a[2] * w; const e = 0.25, X = a[2] * d; g.beginPath(); g.moveTo(a[0] + X, a[1] + X); g.lineTo(b[0] + X + (b[0] - a[0]) * e, b[1] + X + (b[1] - a[1]) * e); g.stroke() }
  // Ribs across the coil.
  g.lineCap = 'round'; for (let i = 0; i < n * 0.74; i += 2.4) { const j = i | 0, a = P[j], b = P[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; g.strokeStyle = fade(RING[0], 0.42); g.lineWidth = a[2] * 0.22; g.beginPath(); g.moveTo(a[0] + nx * a[2] * 0.8, a[1] + ny * a[2] * 0.8); g.quadraticCurveTo(a[0] + (b[0] - a[0]) * 1.2, a[1] + (b[1] - a[1]) * 1.2, a[0] - nx * a[2] * 0.72, a[1] - ny * a[2] * 0.72); g.stroke() }
  g.restore()
}
/** The half stone by itself, R as in `snail`: a broken corner of the pale bed with the left half of the snail in it. */
export function piece(g: G, x: number, y: number, R: number, o: { flush?: number; lit?: number; shade?: number; f?: number } = {}) {
  const up = 1 - (o.flush ?? 0), P = PIECE.map(([a, b]) => [a * R, b * R]), f = o.f ?? R / 17
  g.save(); g.translate(x, y); if (up > 0.01) { glow(g, R * -0.45, R * 1.25, R * 1.5, R * 0.55, '#33222c', 0.42 * up * (o.shade ?? 1)); g.save(); g.translate(R * 0.07 * up, R * 0.12 * up); poly(g, P, STONE.pale[0]); g.restore() }
  g.save(); trace(g, P); g.clip(); g.translate(-1.7 * R, -1.7 * R); rock(g, 'pale', 3.4 * R, 3.4 * R, f, 21); g.restore()
  g.save(); trace(g, P); g.clip(); snail(g, 0, 0, R, -1, o.lit ?? 0)
  // Where it broke the stone is fresh and bright; round the outside it is worn.
  ribbon(g, BREAK.map(([a, b]) => [a * R - R * 0.05, b * R]), R * 0.13, fade('#fffdf0', 0.85 * up + 0.1)); g.restore()
  if (up > 0.01) { ribbon(g, P.slice(3, 22), R * 0.1, fade('#fffaf0', 0.75 * up)); ribbon(g, P.slice(18, 30), R * 0.12, fade(STONE.pale[1], 0.8 * up)) }
  g.restore()
}
