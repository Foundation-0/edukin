/**
 * Cobblet, the rock kin of the cave: a gruff old digger of a cub that carries five beds of rock and can be a heap of stones.
 *
 * It is painted with the paintbox of the valley (lib.ts) and not with the round brush of `kin/`, because its beds have to be
 * counted, sunk one by one, opened by a gap, and shown large in the close view: one body, painted at any size.
 *
 *   const c = newCobblet({ x, y })                 a body
 *   stepCobblet(c, dt, wish)                       fixed steps of 1/60 s inside, no dice but its own
 *   const p = cobPicture(c)                        its picture, 2 px to one unit: { c, ox, oy, x, y }
 *   drawCobblet(g, c)                              or straight on to a canvas, its feet at (0, 0), at the scale that is set
 *
 * Whoever moves it says only where it is and what it does. Its face stays turned as `face` says, so it can go backwards.
 */
import { A, G, Pic, TAU, clamp, curve, fade, glow, layer, leafy, lerp, lin, mix, poly, put, ribbon, rng, sm, trace } from './lib'
import { BREAK, PIECE, STONE, piece, rock, snail, type Rock } from './strata'
/** One unit of its body in units of the map: so it stands as high as the explorer, and is broader. */
export const SIZE = 0.86
const SP = 0.45, CP = Math.sqrt(1 - SP * SP), DT = 1 / 60

export type CobAct =
  /** A heap of stones. `beds` says how many of the five stand out of the ground. */
  | 'heap'
  /** Its nose looks out under the rim; its whole face does, low on the ground. */
  | 'nose' | 'face'
  /** Four feet come out under the heap, and nothing else yet. */
  | 'feet'
  | 'stand' | 'yawn' | 'listen' | 'sit' | 'glad'
  /** A paw on something: say where with `paw`. */
  | 'paw'
  /** The shell is shut; with a gap and one eye in it; with a paw pushed out under the rim, that points down. */
  | 'shut' | 'gap' | 'push'
  /** It has turned its back and holds still. */
  | 'back'
  /** It leans on what is on the side `face` looks to. */
  | 'lean'
export interface CobWish {
  x: number; y: number
  act: CobAct
  /** Where it faces: 0 east, PI/2 to us. It may walk backwards. */
  face?: number
  gaze?: { x: number; y: number; h: number }
  beds?: number
  paw?: { x: number; y: number; h: number }
  /** The snail in its pale bed is whole. */
  whole?: boolean
  /** How far its beds are lit, 0 to 5, from the lowest up. */
  glow?: number
  mood?: 'gruff' | 'calm' | 'wonder' | 'shy'
  /** 0 to 1: how much it listens to somebody who is quiet. The slit grows, the eye opens, and it leans out. */
  heed?: number
  /** Less motion. */
  still?: boolean
}
interface S { x: number; v: number }
const s0 = (x = 0): S => ({ x, v: 0 })
const go = (s: S, to: number, w: number, z = 1) => { s.v += (w * w * (to - s.x) - 2 * z * w * s.v) * DT; s.x += s.v * DT }
const turn = (a: number) => a - TAU * Math.round(a / TAU)
interface Foot { x: number; y: number; h: number; fx: number; fy: number; t: number; up: boolean }
interface Grit { x: number; y: number; h: number; vx: number; vh: number; t: number; c: string; s: number }
export interface Cobblet {
  x: number; y: number; wish: CobWish; act: CobAct; at: number; t: number; over: number; yaw: number; vyaw: number; phase: number; speed: number
  rise: S; sink: S; out: S; gap: S; tilt: S; bob: S; hf: S; hu: S; hl: S; hy: S; hp: S; hr: S; open: S; brow: S; yawn: S; push: S; paw: S; whole: S
  blink: number; next: number; dice: () => number; feet: Foot[]; grit: Grit[]; look: number[]; rattle: number; key: string; pic: HTMLCanvasElement | null; g: G | null
}

// ---- the beds -------------------------------------------------------------------------------------------------------
/** From the lowest up: what it is of, how thick, how far out. In the middle the same three as in the wall: red, grey, pale. */
export const BEDS: readonly { k: Rock; t: number; r: number }[] = [{ k: 'slate', t: 4.8, r: 18.6 }, { k: 'pale', t: 8.8, r: 17.7 }, { k: 'grey', t: 4.9, r: 15.7 }, { k: 'red', t: 5.6, r: 15.2 }, { k: 'ochre', t: 5, r: 11.9 }]
const FOOT = BEDS.map((_, i) => BEDS.slice(0, i).reduce((s, b) => s + b.t, 0)), HIGH = FOOT[4] + BEDS[4].t
/** How deep it sits in the ground with `n` beds showing. With none, one flat stone is left to see. */
const deep = (n: number) => { const a = [0, FOOT[1], FOOT[2], FOOT[3], FOOT[4], FOOT[4] + 2.6], v = 5 - clamp(n, 0, 5), i = Math.min(4, Math.floor(v)); return lerp(a[i], a[i + 1], v - i) }
/** Rock breaks at corners, and time wears them: for each bed the angles of its corners, from its nose, and how far out they are. */
const CORNER = BEDS.map((b, i) => { const r = rng(i * 41 + 17), n = [10, 11, 9, 10, 7][i]; return Array.from({ length: n }, (_, k) => [((k + 0.5 + (r() - 0.5) * 0.62) / n) * TAU, b.r * (1.035 + (r() - 0.5) * 0.075)]).map(([a, d]) => { const e = a - Math.PI; return [i === 1 && Math.abs(e) < 0.34 ? Math.PI + (e < 0 ? -0.36 : 0.34) : a, d] }) })
const sideOf = (i: number, q: number) => { const C = CORNER[i], n = C.length; q = ((q % TAU) + TAU) % TAU; let k = n - 1; for (let j = 0; j < n; j++) if (q >= C[j][0]) k = j; else break; if (q < C[0][0]) k = n - 1; return k }
const wide = (i: number, q: number) => { const C = CORNER[i], n = C.length, k = sideOf(i, q), a = C[k], b = C[(k + 1) % n], x0 = Math.cos(a[0]) * a[1], y0 = Math.sin(a[0]) * a[1], dx = Math.cos(b[0]) * b[1] - x0, dy = Math.sin(b[0]) * b[1] - y0, c = Math.cos(q), s = Math.sin(q); return lerp((x0 * dy - y0 * dx) / (c * dy - s * dx), BEDS[i].r, 0.3) }
/** The snail sits in the pale bed, at the very back. */
const SR = 3.55, SU = 4.3
/** Where the crack is at a height, along the skin of the shell from the back. It goes through the middle of the snail. */
const crackX = (u: number) => { const v = (u - FOOT[1] - SU) / SR; if (Math.abs(v) < 1.55) { const y = -v; for (let i = 1; i < BREAK.length; i++) if (y <= BREAK[i][1] || i === BREAK.length - 1) { const a = BREAK[i - 1], b = BREAK[i]; return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]))) * SR } } const Z = [-0.6, 0.9, -0.2, 1.3, 0.1, 1.5, 0.5, 2.1, 0.9, 2.3, 1.2, 2.8, 1.6, 3], v2 = clamp(u / 2.5, 0, 12.9), j = Math.floor(v2); return lerp(Z[j], Z[j + 1], v2 - j) - 1 }
/** The outer side of each bed, laid flat: from its nose round and back to its nose. */
const skins = new Map<number, HTMLCanvasElement[]>()
function skin(q: number, whole: boolean) {
  const id = q * 2 + (whole ? 1 : 0); let v = skins.get(id); if (v) return v
  v = BEDS.map((b, i) => layer(0, 0, TAU * b.r, b.t, (g) => {
    const W = TAU * b.r, C = STONE[b.k], M = W / 2, f = 0.235; rock(g, b.k, W, b.t, f, 4 + i * 3)
    // Worn round above, in shade below.
    g.fillStyle = lin(g, 0, 0, 0, b.t, [[0, fade(C[5], 0.72)], [0.16, fade(C[5], 0.2)], [0.36, fade(C[4], 0)], [0.66, fade(C[1], 0)], [0.88, fade(C[1], 0.42)], [1, fade(C[0], 0.72)]]); g.fillRect(0, 0, W, b.t)
    const sx = (u: number) => M + crackX(u), y = (u: number) => b.t - (u - FOOT[i])
    const L: number[][] = []; for (let u = FOOT[i] + b.t + 0.2; u > FOOT[i] - 0.3; u -= 0.28) L.push([sx(u), y(u)])
    if (i === 1) { g.save(); g.translate(M, b.t - SU)
      if (whole) { piece(g, 0, 0, SR, { flush: 1, f }); snail(g, 0, 0, SR, 0, 0.75); ribbon(g, BREAK.map((p) => [p[0] * SR, p[1] * SR]), 0.26, fade('#6d4a3e', 0.55)) }
      else { // An empty place, as large as what was lost.
        const P = PIECE.map((p) => [p[0] * SR, p[1] * SR]); poly(g, P.map((p) => [p[0] - 0.16, p[1] - 0.2]), '#fffaf0'); poly(g, P, '#574039'); g.save(); trace(g, P); g.clip(); g.translate(0.5, 0.75); poly(g, P, '#7f6554'); poly(g, P.map((p) => [p[0] * 0.92 + 0.2, p[1] * 0.9 + 0.5]), '#9a7f69'); for (const [a, b, l] of [[-4.6, -1, 3], [-4, 0.9, 3.4], [-3.4, 2.7, 2.6], [-3.6, -2.6, 2]]) ribbon(g, curve([[a, b], [a + l * 0.5, b - 0.3], [a + l, b + 0.1]], false, 4), 0.42, fade('#c9b08f', 0.6)); g.strokeStyle = fade('#5f473e', 0.7); g.lineWidth = 0.34; g.beginPath(); g.arc(-0.2, -0.3, 2.9, 1.7, 4.6); g.moveTo(-0.6, -1.6); g.arc(-0.1, -0.2, 1.5, 1.9, 4.4, false); g.stroke(); g.restore(); snail(g, 0, 0, SR, 1, 0.22) }
      g.restore() }
    const thin = i === 1 && whole ? 0.24 : 0.75; ribbon(g, L.map((p) => [p[0] + 0.4, p[1]]), () => thin + 0.35, fade(C[5], 0.75)); ribbon(g, L, (t) => thin * (0.7 + 0.5 * Math.abs(Math.sin(t * 9 + i))), fade(mix(C[0], '#2c2030', 0.5), i === 1 && whole ? 0.4 : 0.95))
  }, q).c); skins.set(id, v); return v
}
const MOSS = ['#2c5b45', '#3f7c48', '#669f4c', '#9cc65c', '#cfe07e']
/** A soft round limb. */
const limb = (g: G, p: number[][], w: number, col: string) => { trace(g, p, false); g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke() }
/** One bed, its middle at (0, 0) on the height of its foot, seen when it faces `yaw`. */
function bed(g: G, i: number, yaw: number, q: number, whole: boolean) {
  const { k, t, r } = BEDS[i], N = q > 6 ? 150 : 46, C = STONE[k], sk = skin(q, whole)[i], H = t * CP, edge: number[][] = [], top: number[][] = []
  for (let j = 0; j <= N; j++) { const a = Math.PI * (1 - j / N), R = wide(i, a - yaw); edge.push([Math.cos(a) * R, Math.sin(a) * R * SP]) }
  for (let j = 0; j < N * 2; j++) { const a = (j / N) * Math.PI, R = wide(i, a - yaw) * 0.955; top.push([Math.cos(a) * R, Math.sin(a) * R * SP - H]) }
  const back: number[][] = []; for (let j = 0; j <= 24; j++) { const a = -(j / 24) * Math.PI, R = wide(i, a - yaw); back.push([Math.cos(a) * R * 0.985, Math.sin(a) * R * SP - H + 0.3]) }
  const e = edge[0], f = edge[N], shape = [...edge.map(([x, y]) => [x * 0.985, y - 0.15]), [f[0] * 1.006, -H * 0.4], [f[0] * 1.0, -H * 0.8], ...back, [e[0] * 1.0, -H * 0.8], [e[0] * 1.006, -H * 0.4]]
  // A thin line in its own dark tone, on the side of the shade only.
  poly(g, shape.map(([x, y]) => [x + 0.34, y + 0.4]), C[0]); poly(g, shape, C[2])
  g.save(); trace(g, shape); g.clip()
  const s = sk.width / (TAU * r)
  for (let j = 0; j < N; j++) { const a = Math.PI * (1 - j / N), b = Math.PI * (1 - (j + 1) / N), x0 = edge[j][0], x1 = edge[j + 1][0]; if (x1 - x0 < 0.01) continue
    // Going right over the side that is turned to us one goes back round the body.
    const u = (((a - yaw) % TAU) + TAU) % TAU, w = (a - b) * r * s, y = (edge[j][1] + edge[j + 1][1]) / 2 - H, sx = clamp((TAU - u) * r * s, 0, sk.width - w)
    g.drawImage(sk, sx, 0, Math.max(0.6, w), sk.height, x0 - 0.06, y - 0.2, x1 - x0 + 0.2, H + 0.4) }
  // Each broken side has a tone of its own: toward the light, along it, away from it.
  for (let j = 0; j < N; ) { const m = sideOf(i, Math.PI * (1 - (j + 0.5) / N) - yaw); let e = j; while (e < N && sideOf(i, Math.PI * (1 - (e + 0.5) / N) - yaw) === m) e++
    const n = CORNER[i].length, a0 = CORNER[i][m][0], a1 = CORNER[i][(m + 1) % n][0] + (m === n - 1 ? TAU : 0), q = (a0 + a1) / 2 + yaw, v = -0.72 * Math.cos(q) + 0.5 * Math.sin(q) - 0.18, face = [...edge.slice(j, e + 1).map(([x, y]) => [x, y + 0.5]), ...edge.slice(j, e + 1).reverse().map(([x, y]) => [x, y - H - 0.5])]
    poly(g, face, v > 0 ? fade(C[5], 0.46 * v) : fade(C[0], Math.min(0.5, -0.62 * v)))
    // Where two sides meet the corner is chipped, and catches the light.
    if (j) { const [x, y] = edge[j], c = 0.6 + 0.8 * ((m * 0.618 + i * 0.3) % 1); poly(g, [[x - c, y - H - 0.4], [x + c * 1.3, y - H - 0.4], [x + c * 0.5, y - H + c * 0.7], [x + 0.1, y - H + c * 1.3], [x - c * 0.5, y - H + c * 0.5]], C[4]); poly(g, [[x - c, y - H - 0.4], [x + c * 0.4, y - H - 0.4], [x - c * 0.1, y - H + c * 0.9], [x - c * 0.5, y - H + c * 0.5]], C[5]); ribbon(g, [[x, y - H + c], [x + 0.2, y - H * 0.4], [x, y]], 0.5, fade(v > 0 ? C[5] : C[0], 0.4)) } j = e }
  g.fillStyle = lin(g, -r, 0, r, 0, [[0, fade(C[5], 0.1)], [0.25, fade(C[5], 0.16)], [0.45, fade(C[4], 0)], [0.68, fade(C[0], 0)], [1, fade(C[0], 0.36)]]); g.fillRect(-r - 2, -H - r, r * 2 + 4, H + r * 2)
  // Its flat top looks up to the light.
  poly(g, top, lin(g, -r, -H - r * SP, r * 0.8, -H + r * SP, [[0, C[5]], [0.5, C[4]], [1, C[3]]]))
  if (Math.sin(yaw) < 0.5) { const q = yaw + Math.PI, a = q + (crackX(FOOT[i] + t) / r) * -1, x = Math.cos(a) * r * 0.97, y = Math.sin(a) * r * SP * 0.97 - H, L = [[x, y + 0.3], [x * 0.84 + 0.5, (y + H) * 0.8 - H], [x * 0.66 - 0.5, (y + H) * 0.6 - H], [x * 0.4, (y + H) * 0.36 - H]]; ribbon(g, L, (v) => 0.9 * (1 - v * 0.8), fade(mix(C[0], '#2c2030', 0.4), 0.85)) }
  if (i === 4) { poly(g, top.map(([x, y]) => [x * 0.72 - r * 0.12, (y + H) * 0.62 - H - r * 0.06]), fade(C[5], 0.8)); const c = Math.cos(yaw + 2.5), d = Math.sin(yaw + 2.5), m = rng(5), X = c * r * 0.42, Y = d * r * 0.42 * SP - H + 0.3; g.restore(); g.save(); for (const [a, b, l] of [[0.04, 1, 0], [0.4, 0.8, -0.5], [0.75, 0.5, -1.1]]) leafy(g, X - 0.4 * (1 - b), Y + l, 6 * b, 2.9 * b, 1.7, MOSS[Math.round(a * 4)], m, { flat: 0.2, droop: 0.4 })
    // One seedling has taken root on it.
    const sx = X + 0.8, sy = Y - 1.6; ribbon(g, curve([[sx, sy], [sx + 0.2, sy - 2.4], [sx - 0.3, sy - 4.4]], false, 4), 0.8, '#4d8a48'); for (const [w, l] of [[-1, 4], [1, 3.4]]) { const x = sx - 0.3, y = sy - 4.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * l * 0.3, y - 2.9, x + w * l, y - 1.9); g.quadraticCurveTo(x + w * l * 0.7, y + 0.4, x, y); g.fillStyle = w < 0 ? '#a9d468' : '#6bab4e'; g.fill() } }
  g.restore()
  if (i !== 4) ribbon(g, edge.slice(4, 27).map(([x, y]) => [x * 0.97, y * 0.96 - H + 0.35]), 0.62, fade('#fffbea', 0.42))
}
/** Where the snail is as it is seen now, in units of the map from the root of the body. The lost piece goes there. */
export const snailAt = (c: Cobblet): [number, number] => { const a = c.yaw + Math.PI; return [Math.cos(a) * BEDS[1].r * SIZE, (Math.sin(a) * BEDS[1].r * SP - (Math.max(0, c.rise.x) - c.sink.x + FOOT[1] + SU) * CP) * SIZE] }
export const SNAIL = SR * SIZE
/** Beds seen from 48 sides are kept: small pictures that are painted once. */
const kept = new Map<number, Pic>(), TURNS = 48
/** On a slow phone it turns in larger steps, and only one new picture of a bed is made at a time: the others follow a moment later, as stone does. */
let thrifty = false, few = 0; const lastBed: (Pic | undefined)[] = []
export const thrift = (on: boolean) => { thrifty = on; few = 1 }
const bedPic = (i: number, yaw: number, whole: boolean) => { const S = thrifty ? 2 : 1, n = ((Math.round((yaw / TAU) * (TURNS / S)) * S % TURNS) + TURNS) % TURNS, id = n * 16 + i * 2 + (whole && i === 1 ? 1 : 0); let p = kept.get(id); if (!p && thrifty && few-- <= 0 && lastBed[i]) return lastBed[i]!; if (!p) kept.set(id, (p = layer(-22, -20, 44, 31, (g) => bed(g, i, (n / TURNS) * TAU, 5, whole), A * 1.5))); return (lastBed[i] = p) }

/** Large ones, for the close view: only the last of each bed is kept. */
const large: { id: string; p: Pic }[] = []
const bedLarge = (i: number, yaw: number, whole: boolean, q: number) => { const n = Math.round((yaw / TAU) * 120), id = [n, whole && i === 1, q].join(); if (large[i]?.id !== id) large[i] = { id, p: layer(-22, -20, 44, 31, (g) => bed(g, i, (n / 120) * TAU, Math.max(8, Math.ceil(q)), whole), q) }; return large[i].p }

// ---- the body -------------------------------------------------------------------------------------------------------
export function newCobblet(at: { x: number; y: number; face?: number; act?: CobAct; seed?: number }): Cobblet {
  const wish: CobWish = { x: at.x, y: at.y, act: at.act ?? 'heap', face: at.face ?? Math.PI / 2, beds: 5 }, c: Cobblet = {
    x: at.x, y: at.y, wish, act: wish.act, at: 0, t: 0, over: 0, yaw: wish.face!, vyaw: 0, phase: 0, speed: 0,
    rise: s0(), sink: s0(), out: s0(), gap: s0(), tilt: s0(), bob: s0(), hf: s0(), hu: s0(), hl: s0(), hy: s0(), hp: s0(), hr: s0(), open: s0(1), brow: s0(), yawn: s0(), push: s0(), paw: s0(), whole: s0(),
    blink: 0, next: 2, dice: rng(at.seed ?? 11), feet: [0, 1, 2, 3].map(() => ({ x: at.x, y: at.y, h: 0, fx: 0, fy: 0, t: 0, up: false })), grit: [], look: [0, 0], rattle: 0, key: '', pic: null, g: null }
  for (let i = 0; i < 90; i++) once(c, wish); c.t = c.at = 0; c.grit.length = 0
  return c
}
/** Hind left, fore left, hind right, fore right. */
const HOME = [[-10.6, -10], [11.4, -9.2], [-10.6, 10], [11.4, 9.2]], WHEN = [0, 0.22, 0.5, 0.72]
export function stepCobblet(c: Cobblet, dt: number, wish: CobWish) { c.over = Math.min(0.2, c.over + dt); const x = c.x, y = c.y, n = Math.floor(c.over / DT + 1e-6); for (let i = 1; i <= n; i++) once(c, { ...wish, x: lerp(x, wish.x, i / n), y: lerp(y, wish.y, i / n) }); c.over -= n * DT }
function throwUp(c: Cobblet, n: number, wideR: number, up: number, cols: readonly string[], h = 0.5) { for (let i = 0; i < n && c.grit.length < 26; i++) { const a = c.dice() * TAU; c.grit.push({ x: Math.cos(a) * wideR * (0.8 + 0.3 * c.dice()), y: Math.sin(a) * wideR * SP, h, vx: Math.cos(a) * (8 + 14 * c.dice()), vh: up * (0.5 + 0.6 * c.dice()), t: 0.5 + 0.3 * c.dice(), c: cols[(c.dice() * cols.length) | 0], s: 0.5 + c.dice() * 0.7 }) } }
/** It shakes grit out of its joints: a cough, a thump, a click. */
export const puff = (c: Cobblet, how: 'cough' | 'thump' | 'click') => { if (c.wish.still) return; if (how === 'cough') { c.bob.v += 26; c.rattle = 0.4; throwUp(c, 9, 15, 26, ['#e9dcc0', '#cbb893', '#fff6e0'], 9) } else if (how === 'click') { c.bob.v -= 26; c.rattle = 0.2; throwUp(c, 5, 13, 30, ['#fff6e0', '#f0cd86'], 12) } else { c.bob.v -= 34; throwUp(c, 7, 19, 30, ['#e2d3b0', '#c9ad84']) } }
function once(c: Cobblet, w: CobWish) {
  const still = !!w.still, heed = w.heed ?? 0; if (w.act !== c.act) { c.act = w.act; c.at = 0 } c.at += DT; c.t += DT; c.wish = w
  const vx = (w.x - c.x) / DT, vy = (w.y - c.y) / DT, put = Math.hypot(vx, vy) * DT > 14; c.x = w.x; c.y = w.y; const v = put ? 0 : Math.hypot(vx, vy); c.speed += (v - c.speed) * 0.25
  const goes = c.speed > 3, act = c.act, t = c.at, shut = act === 'heap' || act === 'shut' || act === 'gap' || act === 'push' || act === 'nose'
  // ---- turning: it has weight ----
  const to = w.face ?? (goes ? Math.atan2(vy / 0.8, vx) : c.yaw), d = turn(to - c.yaw); c.vyaw = clamp(c.vyaw + (d * 70 - c.vyaw * 15) * DT, -3.4, 3.4); c.yaw = turn(c.yaw + c.vyaw * DT)
  const s = Math.sin(c.yaw), co = Math.cos(c.yaw), near = co >= 0 ? 1 : -1
  // ---- how it is held ----
  let rise = 6.4, sink = 0, out = 1, gap = 0, tilt = 0, hf = 19.2 - 3.4 * Math.max(0, s), hu = 7.4 + 3.4 * Math.max(0, s), hl = 0, hy = 0, hp = 0, hr = 0, open = 0.86, brow = w.mood === 'wonder' ? 1 : w.mood === 'gruff' ? -0.8 : w.mood === 'shy' ? 0.5 : 0.12, yawn = 0, push = 0, paw = 0, q = 9, free = 1
  if (shut) { rise = 0; out = 0; free = 0; hf = 6; hu = 3; sink = act === 'heap' ? deep(w.beds ?? 5) : 0; q = 15
    if (act === 'nose') { out = 0.5; rise = 2.6; hf = 14.6 + (still ? 0 : 0.5 * Math.sin(c.t * 5) * (c.t % 2.4 < 1 ? 1 : 0)); hu = 0.4; q = 8; out += 0.14 * heed; hf += 2 * heed; hu += 1.2 * heed }
    if (act === 'gap') { gap = 1 + 0.42 * heed; brow = -1 + 1.8 * heed; open = 0.86 + 0.24 * heed; tilt = 0.05 * heed * near } if (act === 'push') { gap = 0.8; push = 1; brow = -1 } }
  else if (act === 'feet') { out = 0; hf = 6; hu = 3; rise = 6.4 + (still ? 0 : 0.5 * Math.sin(t * 9)); q = 7 }
  else if (act === 'face') { rise = 2.8; hf = 20.5 - 2 * Math.max(0, s); hu = 5.2 + 2.6 * Math.max(0, s); /* It leans out to whoever is so quiet: the whole neck, and the shell after it. */ hf += 4.4 * heed; hu += 2.2 * heed; tilt = 0.12 * heed * near; open = 0.86 + 0.14 * heed }
  else if (act === 'yawn') { const k = sm(0, 0.7, t) * (1 - sm(1.9, 2.5, t)); yawn = k; hp = 0.42 * k; hu += 2.4 * k; open = 1 - k; brow = k; free = 1 - k }
  else if (act === 'listen') { rise = 4.4; const k = sm(0, 0.5, t); hu = lerp(hu, 0.6 + 1.4 * Math.max(0, s), k); hf += 1.6 * k; hr = 1.12 * near * k; hl = 1.5 * k * near; free = 0; open = 0.35; brow = 0.6; tilt = 0.05 * near * k }
  else if (act === 'sit') { rise = 3; tilt = -0.09 * near * Math.abs(co); hu += 1.6; hf -= 1.6 }
  else if (act === 'glad') { open = 0; brow = 0.7; hu += 0.6 + (still ? 0 : 0.7 * Math.abs(Math.sin(t * 5)) * (1 - sm(1.2, 2, t))); hp = 0.12 }
  else if (act === 'paw') { paw = sm(0.1, 0.6, t); rise = 6.4; hp = -0.1; brow = 0.7 }
  else if (act === 'back') { hu += 0.4; hp = -0.12; free = 0.25; brow = 0.4 }
  else if (act === 'lean') { tilt = 0.2 * near * sm(0, 0.8, t) * Math.max(0.3, Math.abs(co)); rise = 5.4; open = 0.5; hu -= 1; free = 0.3; hr = 0.1 * near }
  if (goes && !shut) { c.phase = (c.phase + (c.speed / 21) * DT) % 1; const p = c.phase * TAU; if (!still) { tilt += 0.055 * Math.sin(p); rise += 0.6 * Math.cos(2 * p); hu += 0.7 * Math.cos(2 * p - 0.8); hr -= 0.06 * Math.sin(p) } }
  // ---- looking: the eyes go first ----
  let gx = 0, gy = 0; const look = w.gaze; if (look) { const dx = look.x - c.x - co * 20, dz = (look.y - c.y) / 0.8 - s * 16, a = Math.atan2(dz, dx), up = Math.atan2(look.h - 9, Math.max(12, Math.hypot(dx, dz))), off = turn(a - c.yaw); hy = clamp(off, -1.05, 1.05) * free * 0.8; hp += clamp(up * 0.7, -0.35, 0.4) * free; gx = clamp(Math.cos(a) * 1.1 - Math.cos(c.yaw + c.hy.x), -1, 1); gy = clamp((Math.sin(a) - Math.sin(c.yaw + c.hy.x)) * 0.6 - up, -1, 1) }
  c.look[0] += (gx - c.look[0]) * 0.16; c.look[1] += (gy - c.look[1]) * 0.16
  if (sink > c.sink.x + 0.2) go(c.sink, sink, 30, 0.62); else go(c.sink, sink, 15, 0.9); c.sink.x = clamp(c.sink.x, 0, HIGH)
  go(c.rise, rise, q, still ? 1 : 0.7); go(c.out, out, out > c.out.x ? 7 : 20); go(c.gap, gap, 13, 0.8); go(c.push, push, 12, 0.7); go(c.paw, paw, 12); go(c.tilt, tilt, 11, still ? 1 : 0.5); go(c.bob, 0, 24, still ? 1 : 0.3)
  go(c.hf, hf, q, 0.85); go(c.hu, hu, q, still ? 1 : 0.62); go(c.hl, hl, q); go(c.hy, hy, 9, 0.85); go(c.hp, hp, 11, 0.8); go(c.hr, hr, 9, 0.75); go(c.open, c.blink > 0 ? 0 : open, 30); go(c.brow, brow, 12); go(c.yawn, yawn, 11, 0.8); go(c.whole, w.whole ? 1 : 0, 20)
  c.blink -= DT; if ((c.next -= DT) < 0) { c.blink = 0.11; c.next = 2.4 + c.dice() * 3.4 } c.rattle = Math.max(0, c.rattle - DT)
  // ---- feet: they stand where they were put, until they are lifted ----
  for (let i = 0; i < 4; i++) { const f = c.feet[i], [a, b] = HOME[i], sit = act === 'sit' || act === 'face' ? (i & 1 ? 1.25 : 0.86) : 1, X = c.x + (a * sit * co - b * s) * SIZE, Y = c.y + (a * sit * s + b * co) * SP * SIZE
    if (put || shut) { f.x = X; f.y = Y; f.h = 0; f.up = false; continue }
    const far = Math.hypot(f.x - X, (f.y - Y) * 1.6), p = (c.phase - WHEN[i] + 1) % 1
    if (!f.up && (goes ? p > 0.62 && far > 1.6 || far > 9 : far > 2.2 && !c.feet.some((o) => o.up))) { f.up = true; f.t = 0; f.fx = f.x; f.fy = f.y }
    if (f.up) { f.t = Math.min(1, f.t + DT / (goes ? Math.min(0.24, 6.5 / c.speed) : 0.17)); const e = f.t * f.t * (3 - 2 * f.t), l = goes ? 0.12 : 0; f.x = lerp(f.fx, X + vx * l, e); f.y = lerp(f.fy, Y + vy * l, e); f.h = still ? 0 : 2.6 * Math.sin(Math.PI * f.t); if (f.t >= 1) { f.up = false; f.h = 0; if (goes && !still) c.bob.v -= 5 } } }
  for (let i = c.grit.length - 1; i >= 0; i--) { const m = c.grit[i]; m.vh -= 190 * DT; m.h += m.vh * DT; m.x += m.vx * DT; m.t -= DT; if (m.h < 0) { m.h = 0; m.vh *= -0.2; m.vx *= 0.6 } if (m.t < 0) c.grit.splice(i, 1) }
}

// ---- its picture ----------------------------------------------------------------------------------------------------
const FUR = ['#4a2f2d', '#6d4739', '#8f634a', '#ae8059', '#caa077', '#e2c199'], FACE = ['#9a7a60', '#cfb193', '#e8d2b0', '#f6e8cb', '#fffaea'], PAW = ['#3f2927', '#5d3f35', '#7d5845', '#9b7356', '#b99270']
/** A round of fur in three tones; its edge is hair where the light changes. */
function fur(g: G, x: number, y: number, rx: number, ry: number, seed: number, P: readonly string[], o: { line?: boolean; from?: number; to?: number; hair?: number; flat?: number } = {}) {
  const r = rng(seed * 57 + 3), h = (o.hair ?? 2.3) * 0.82; if (o.line !== false) leafy(g, x + 0.3, y + 0.42, rx + 0.3, ry + 0.3, h, P[0], rng(seed * 57 + 3), { from: 0.15, to: 2.9, droop: 0.55, dens: 1.5, flat: o.flat })
  leafy(g, x, y, rx, ry, h, P[2], r, { from: 0.15, to: 2.9, droop: 0.55, dens: 1.5, flat: o.flat }); leafy(g, x - rx * 0.12, y - ry * 0.14, rx * 0.82, ry * 0.8, h * 0.9, P[3], r, { droop: 0.7, dens: 1.5, from: -0.4, to: 2.6 }); leafy(g, x - rx * 0.24, y - ry * 0.34, rx * 0.56, ry * 0.46, h * 0.8, P[4], r, { droop: 0.7, dens: 1.5, from: -0.2, to: 3 })
}
const eyeInk = '#33222c'
/** Straight on to a canvas; its root on the ground is (0, 0). `q`: how fine the skin of its beds is (px to one unit). */
export function drawCobblet(g: G, c: Cobblet, o: { q?: number; bare?: boolean } = {}) {
  const yaw = c.yaw, s = Math.sin(yaw), co = Math.cos(yaw), big = !!o.q, w = c.wish, out = clamp(c.out.x), gap = clamp(c.gap.x, 0, 1.5) * 4.6, whole = w.whole === true
  const rise = Math.max(0, c.rise.x + c.bob.x * 0.6), sink = c.sink.x, P = (f: number, l: number, u: number) => [f * co - l * s, (f * s + l * co) * SP - u * CP], breath = w.still ? 0 : 0.35 * Math.sin(c.t * 2.1)
  const inside = out < 0.8, front = s > -0.32
  g.save(); g.scale(SIZE, SIZE)
  // ---- the ground under it ----
  if (!o.bare) { glow(g, 2.6, 2.4, 24, 9.6, '#1c1830', 0.42 * (sink > 1 ? 0.6 : 1)); if (rise < 1.2) glow(g, 0.6, 1.2, 20.5, 10, '#1c1830', 0.5) }
  g.save()
  if (sink > 0.05) { // It has sunk into its hole: only what stands out of the ground is seen.
    const R = BEDS[0].r + 0.5; g.save(); g.beginPath(); g.ellipse(0, 0, R, R * SP, 0, 0, TAU); g.fillStyle = '#54413c'; g.fill(); g.clip(); glow(g, 1.5, 2.6, R, R * SP, '#2a1f2b', 0.9); g.restore()
    g.beginPath(); g.moveTo(-60, -90); g.lineTo(60, -90); g.lineTo(60, 0); g.lineTo(R, 0); g.ellipse(0, 0, R, R * SP, 0, 0, Math.PI); g.lineTo(-60, 0); g.closePath(); g.clip() }
  // ---- feet ----
  const legs = sm(1.6, 3.4, rise) * (inside && c.act !== 'feet' ? sm(0.3, 0.8, out) : 1)
  const foot = (i: number) => { if (legs < 0.05) return; let up = 0; const f = c.feet[i], fore = i & 1; let x = (f.x - c.x) / SIZE, y = (f.y - c.y) / SIZE - f.h * CP; const mine = c.act === 'paw' && c.paw.x > 0.02 && i === (co >= 0 ? 3 : 1); if (mine && w.paw) { const k = clamp(c.paw.x), [hx, hy] = P(HOME[i][0], HOME[i][1], 0), rx = (w.paw.x - c.x) / SIZE - hx, ry = (w.paw.y - c.y - w.paw.h * CP) / SIZE - hy, far = Math.min(1, 13.5 / (Math.hypot(rx, ry) || 1)), X = hx + rx * far, Y = hy + ry * far; x = lerp(x, X, k); y = lerp(y, Y, k) - 5 * Math.sin(Math.PI * k); up = k }
    const [a, b] = P(HOME[i][0] * 0.82, HOME[i][1] * 0.82, rise + 1.5), R = fore ? 4.3 : 4, sx = co * 1.4, L = curve([[a, b], [(a + x) / 2 - co * 0.8, (b + y) / 2 - 0.6 + 2.6 * up], [x, y - 2.2]], false, 4)
    g.globalAlpha = legs; limb(g, L.map(([u, v]) => [u + 0.4, v + 0.3]), 7.4, FUR[0]); limb(g, L, 6.9, FUR[1]); limb(g, L.map(([u, v]) => [u - 0.9, v - 0.2]), 4.2, FUR[2])
    const pad = curve([[x - R, y - 0.8], [x - R * 0.6 + sx, y - 3.4], [x + R * 0.6 + sx, y - 3.4], [x + R, y - 0.8], [x + R * 0.7 + sx, y + 0.9 + s], [x - R * 0.7 + sx, y + 0.9 + s]], true, 5); poly(g, pad.map(([u, v]) => [u + 0.3, v + 0.4]), PAW[0]); poly(g, pad, PAW[2]); poly(g, pad.map(([u, v]) => [x - 0.6 + (u - x) * 0.72, y - 1.5 + (v - y + 1.3) * 0.6]), PAW[3])
    if (s > -0.5) for (let j = -1; j <= 1; j++) { const cx = x + sx * 1.6 + co * R * 0.55 - s * j * 2.3, cy = y - 0.4 + s * 1.2 + co * j * near(co) * 0.8 - Math.abs(co) * 0.4; ribbon(g, [[cx - co * 0.5, cy - 0.9], [cx + co * 0.8, cy + 0.5 + s * 0.4]], 1.25, '#f0e0c0') } g.globalAlpha = 1 }
  const order = [0, 1, 2, 3].sort((a, b) => c.feet[a].y - c.feet[b].y), far = order.filter((i) => HOME[i][0] * s + HOME[i][1] * co < 0), close = order.filter((i) => !far.includes(i)); for (const i of far) foot(i)
  // ---- the fur under the shell, and a stub of a tail ----
  if (rise > 1) { const k = sm(1, 4, rise), tail = P(-19.5, 0, rise + 0.6); if (s > 0) fur(g, tail[0], tail[1], 2.9 * k, 2.5 * k, 8, FUR); fur(g, 0, -rise * 0.62 + 1, 17 * k, Math.min(8.6, 6 + rise * 0.3), 3, FUR, { hair: 2.1 }) }
  if (inside || !front) head(g, c, P, rise, o)
  const shell = () => {
    // ---- the shell: five beds, each on its own ----
    g.save(); g.translate(0, (-rise + sink) * CP); g.rotate(c.tilt.x); g.translate(0, breath * -0.4)
    for (let i = 0; i < 5; i++) {
      const lift = (i > 1 ? gap : 0) + (i > 1 && gap > 1 ? breath * 0.4 : 0), jig = c.rattle > 0 && !w.still ? Math.sin(c.t * 70 + i * 2) * 0.35 * (i > 1 ? 1 : 0.3) : 0, y = -(FOOT[i] + lift) * CP, R = BEDS[i].r, below = i ? BEDS[i - 1].r : 0
      if (i && !(i === 2 && gap > 0.4)) { g.save(); g.beginPath(); g.ellipse(0, y, below * 0.95, below * SP * 0.95, 0, 0, TAU); g.clip(); glow(g, 1.1, y + 1.1, R * 1.13, R * SP * 1.2, STONE[BEDS[i - 1].k][0], 0.72); g.restore() }
      if (i === 2 && gap > 0.4) slit(g, c, -FOOT[2] * CP, gap * CP)
      g.save(); g.translate(jig, y); if (i === 2 && gap > 0.4) g.rotate(-0.012 * gap); put(g, big ? bedLarge(i, yaw, whole, o.q!) : bedPic(i, yaw, whole))
      // Awake: light runs along its joints, bed by bed, and the stone answers it from within.
      const lit = clamp((w.glow ?? 0) - i); if (lit > 0.01) { const T = BEDS[i].t * CP, col = ['#b7a8ff', '#ffe2a0', '#8fe0ec', '#ff9d78', '#ffd36a'][i], arc = (r: number, y0: number, u = 1) => Array.from({ length: 25 }, (_, j) => { const q = Math.PI * (0.5 + (j / 24 - 0.5) * u); return [Math.cos(q) * r, y0 + Math.sin(q) * r * SP] })
        g.globalCompositeOperation = 'soft-light'; glow(g, 0, -T * 0.3, R * 1.1, T + R * SP, '#fff0c0', 0.8 * lit); g.globalCompositeOperation = 'lighter'; glow(g, 0, R * SP * 0.8 - T * 0.4, R * 0.95, T * 0.9 + 2, col, 0.3 * lit)
        const L = arc(R * 1.01, -0.3, 0.2 + 0.8 * lit); ribbon(g, L, (v) => 2.6 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), fade(col, 0.55 * lit)); g.globalCompositeOperation = 'source-over'; ribbon(g, L, (v) => 1 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), fade(mix(col, '#fffbe8', 0.75), 0.95 * lit)) }
      g.restore() }
    g.restore() }
  // Hind legs go in under the rim; the fore legs stand before it when it looks at us.
  const before = (i: number) => !!(i & 1) && s > 0.05 && !inside
  for (const i of close) if (!before(i)) foot(i)
  shell(); for (const i of close) if (before(i)) foot(i)
  if (rise > 1 && s <= 0) { const t = P(-19, 0, rise + 0.8); fur(g, t[0], t[1], 3, 2.7, 8, FUR) }
  if (!inside && front) head(g, c, P, rise, o)
  // ---- a paw comes out of the gap and points down ----
  const push = clamp(c.push.x); if (push > 0.03) { const pat = w.still ? 0 : Math.max(0, Math.sin(c.t * 6.5)) * 1.3 * push, y0 = -FOOT[2] * CP + 5.2, x0 = -8.6, x1 = -10.8 - 0.8 * push, y1 = y0 + 8 * push + pat, L = curve([[x0, y0], [x0 - 1.8 * push, y0 + 2 * push], [x1, y1]], false, 5); g.save(); g.beginPath(); g.moveTo(-60, 40); g.lineTo(-60, y0 - 2); g.lineTo(x0 - 5, y0 - 2.2); g.lineTo(x0 + 6, y0 - 0.6); g.lineTo(60, y0); g.lineTo(60, 40); g.clip(); limb(g, L.map(([a, b]) => [a + 0.5, b + 0.5]), 6.6 * push, FUR[0]); limb(g, L, 5.8 * push, FUR[2]); limb(g, L.map(([a, b]) => [a - 0.8, b]), 3 * push, FUR[3]); g.restore(); fur(g, x1, y1, 3.7 * push, 3.1 * push, 5, PAW, { hair: 1.3 }); for (let j = -1; j <= 1; j++) ribbon(g, [[x1 + j * 1.9, y1 + 1.6 * push], [x1 + j * 2.1, y1 + 4 * push]], 1.3 * push, '#f0e0c0') }
  g.restore()
  // ---- loose stones round the hole ----
  if (sink > 0.05 && !o.bare) { const r = rng(4), k = sm(0, 2, sink); for (let i = 0; i < 15; i++) { const a = 0.12 + (i / 14) * 2.9 + (r() - 0.5) * 0.1, R = BEDS[0].r + 1.2 + r() * 2, q = (0.8 + r() * 1.5) * k, x = Math.cos(a) * R, y = Math.sin(a) * R * SP, C = STONE[(['pale', 'ochre', 'pale', 'ochre', 'red'] as Rock[])[i % 5]].map((v) => mix(v, '#c39a68', 0.5)); g.fillStyle = C[1]; g.beginPath(); g.ellipse(x + 0.2, y + 0.3, q * 1.25, q * 0.9, 0, 0, TAU); g.fill(); g.fillStyle = C[4]; g.beginPath(); g.ellipse(x, y - 0.1, q * 1.1, q * 0.72, 0, 0, TAU); g.fill() } }
  for (const m of c.grit) { g.fillStyle = fade(m.c, clamp(m.t * 3)); g.beginPath(); g.ellipse(m.x, m.y - m.h * CP, m.s, m.s * 0.8, 0, 0, TAU); g.fill() }
  g.restore()
}
/** A paw comes up behind the topmost stone, pats the place where something should lie, finds nothing there, and goes in again. `u`: s since it began, `all`: s that it takes; `x`, `y`: the middle of that place; `arm`: the arm, which is painted before the stones, or else the paw. */
export const feels = (g: G, x: number, y: number, u: number, all: number, still: boolean, arm: boolean) => { const k = sm(0, 0.3, u) * sm(all, all - 0.3, u); if (k < 0.02) return; const at = still ? 0.5 : 0.5 + 0.5 * Math.cos(Math.max(0, u - 0.3) * 3.6), pat = still ? 0 : Math.abs(Math.sin(u * 7.4)) * 2.2, px = x + lerp(-4, 7, at), py = y - 1.5 - pat + 15 * (1 - k), L = curve([[x + 17, y + 24], [x + 21.5, y + 9 + 9 * (1 - k)], [x + 16, y - 4 + 14 * (1 - k)], [px + 4, py - 1.5]], false, 6)
  /* only what stands out behind the two upper stones */ if (arm) { g.save(); trace(g, [[30, -30], [30, 20], [20, 20], [20.5, 13], [18, 11], [17.4, 3], [10, 0], [-30, 0], [-30, -30]].map(([a, b]) => [x + a, y + b])); g.clip(); limb(g, L.map(([a, b]) => [a + 0.5, b + 0.5]), 6.4 * k, FUR[0]); limb(g, L, 5.6 * k, FUR[2]); limb(g, L.map(([a, b]) => [a - 0.8, b - 0.5]), 2.8 * k, FUR[3]); g.restore(); return }
  fur(g, px, py, 4 * k, 3 * k, 5, PAW, { hair: 1.3 }); for (let j = -1; j <= 1; j++) ribbon(g, [[px - 2.4 * k, py + j * 1.6], [px - 4.4 * k, py + 1 + j * 1.7]], 1.2 * k, '#f0e0c0') }
const near = (co: number) => (co >= 0 ? 1 : -1)
/** The dark between two beds, and one eye in it that does not want to be seen. */
function slit(g: G, c: Cobblet, y: number, h: number) {
  const R = 15.4, a: number[][] = [], b: number[][] = []; for (let j = 0; j <= 20; j++) { const q = Math.PI * (1 - j / 20); a.push([Math.cos(q) * R, y + Math.sin(q) * R * SP + 0.5]); b.push([Math.cos(q) * R, y + Math.sin(q) * R * SP - h - 0.6]) }
  poly(g, a.concat(b.slice().reverse()), '#241a28'); g.save(); trace(g, a.concat(b.reverse())); g.clip(); glow(g, 1.6, y + 5.4, 9, 4, '#5b3d38', 0.9)
  const X = 1.6, x = X + c.look[0] * 1.1, Y = y + 6.1 - h * 0.45 + c.look[1] * 0.3, k = clamp(c.open.x * 1.1); fur(g, X, Y + 0.3, 6, 4, 6, [FUR[0], FUR[0], FUR[1], FUR[2], FUR[3]], { line: false, hair: 1.6 }); const big = 1 + 0.34 * (c.wish.heed ?? 0); eye(g, x, Y, 1.85 * big, 2.05 * big, k, c.look, 0); if (k > 0.2) ribbon(g, curve([[X - 3, Y - 1.1], [X - 0.2, Y - 2], [X + 2.6, Y - 0.9]], false, 4), 1.3, FACE[2]); g.restore()
}
function eye(g: G, x: number, y: number, rx: number, ry: number, open: number, look: number[], glad: number) {
  if (open < 0.16) { ribbon(g, curve(glad ? [[x - rx * 1.25, y + 0.5], [x, y - 0.7], [x + rx * 1.25, y + 0.5]] : [[x - rx * 1.25, y], [x, y + 0.75], [x + rx * 1.25, y]], false, 5), 0.8, eyeInk); return }
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.clip(); g.fillStyle = eyeInk; g.fillRect(x - rx, y - ry, rx * 2, ry * 2); const u = x + look[0] * rx * 0.26, v = y + look[1] * ry * 0.22; glow(g, u + rx * 0.08, v + ry * 0.42, rx * 0.86, ry * 0.62, '#8a6fb0', 0.95)
  g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(u - rx * 0.32, v - ry * 0.34, rx * 0.27, 0, TAU); g.fill()
  // A heavy lid: it is seldom wide awake.
  const h = (1 - open) * ry * 2.1; if (h > 0.1) { g.fillStyle = FUR[3]; g.beginPath(); g.ellipse(x, y - ry * 2 + h, rx * 1.7, ry, 0, 0, TAU); g.fill(); g.fillStyle = fade(FUR[1], 0.9); g.fillRect(x - rx, y - ry + h - 0.28, rx * 2, 0.42) } g.restore()
}
function head(g: G, c: Cobblet, P: (f: number, l: number, u: number) => number[], rise: number, o: { q?: number }) {
  if (c.out.x < 0.06) return
  const h = c.yaw + c.hy.x, s = Math.sin(h), co = Math.cos(h), cp = Math.cos(c.hp.x), sp = Math.sin(c.hp.x), [X, Y] = P(c.hf.x, c.hl.x, rise + c.hu.x), w = c.wish
  // A place on the head: forward, to its right, up. And how much it is turned to us.
  const at = (f: number, l: number, u: number) => { const F = f * cp - u * sp, U = f * sp + u * cp; return [F * co - l * s, (F * s + l * co) * SP - U * CP, (F * s + l * co) * CP + U * SP] }
  // The neck goes in under the rim.
  if (c.out.x > 0.7) { const n = P(c.hf.x - 9, c.hl.x * 0.4, rise + c.hu.x * 0.55); fur(g, lerp(n[0], X, 0.3), lerp(n[1], Y, 0.3) + 0.6, 7.6, 6.9, 31, FUR, { hair: 2 }); fur(g, lerp(n[0], X, 0.7), lerp(n[1], Y, 0.7) + 1.4, 7, 6.6, 32, [FUR[1], ...FUR.slice(1)], { line: false, hair: 2 }) }
  g.save(); g.translate(X, Y); g.rotate(c.hr.x)
  const ears = [-1, 1].map((l) => ({ l, p: at(-1.4, l * 7.6, 5.2) })).sort((a, b) => a.p[2] - b.p[2]), ear = ({ l, p }: { l: number; p: number[] }) => { const [x, y] = p; fur(g, x, y, 3.1, 3.2, 9 + l, FUR, { hair: 1.3 }); if (s > -0.2) { g.fillStyle = '#c98474'; g.beginPath(); g.ellipse(x + co * 0.7, y + 0.5, 1.55 * Math.max(0.5, Math.abs(s)), 1.8, 0, 0, TAU); g.fill(); ribbon(g, [[x - 1.6, y + 1.9], [x, y + 1.2], [x + 1.4, y + 2.1]], 1.1, FUR[3]) } }
  ear(ears[0]); if (s < 0.3) ear(ears[1])
  const m = at(5.4, 0, -2.7), cap = at(-1.2, 0, 8.4)
  if (s < -0.25) muzzle()
  fur(g, 0, 0, 9.3, 8.1, 1, FUR); // the skull
  for (const l of [-1, 1]) { const q = at(1.8, l * 6.4, -3); if (q[2] > -2.5 && s > -0.4) fur(g, q[0], q[1], 3.7, 3.3, 14 + l, [FUR[1], FUR[2], FUR[3], FUR[4], FUR[5]], { line: false, hair: 2 }) }
  if (s >= 0.3) ear(ears[1])
  if (s >= -0.25) muzzle()
  function muzzle() {
    const [x, y] = m, yaw = clamp(c.yawn.x), r = [5.5 - 0.6 * Math.abs(co), 3.9 + yaw * 1.6], n = at(10.1, 0, -0.9 + yaw * 1.2)
    fur(g, x, y + yaw * 0.9, r[0], r[1], 21, FACE, { hair: 1.6 }); const k = s > 0.35 ? 0 : 1, mx = lerp(x, n[0], 0.45), my = y + 1.5
    if (yaw > 0.12) { g.fillStyle = '#6d3840'; g.beginPath(); g.ellipse(mx + 0.2, my + yaw * 1.3, 2.7 * (1 - 0.25 * k), 0.4 + 3.1 * yaw, 0, 0, TAU); g.fill(); g.fillStyle = '#dc8078'; g.beginPath(); g.ellipse(mx + 0.2, my + 1 + yaw * 2.6, 1.8 * (1 - 0.25 * k), 0.2 + 1.5 * yaw, 0, 0, TAU); g.fill(); for (const e of [-1, 1]) { g.fillStyle = '#fff6e0'; g.beginPath(); g.moveTo(mx + e * 1.7 - 0.5, my - yaw * 1.4); g.lineTo(mx + e * 1.7 + 0.5, my - yaw * 1.4); g.lineTo(mx + e * 1.7, my - yaw * 1.4 + 1.2); g.fill() } }
    // Glad: the mouth is open in one soft curve, wide above and round below, with the tongue in it.
    else if (c.act === 'glad' && !k) { const w = 3.1, top = my + 0.1, M = (a: number, b: number) => curve([[mx - a, top - 0.5], [mx - a * 0.5, top + 0.35], [mx, top + 0.45], [mx + a * 0.5, top + 0.35], [mx + a, top - 0.5], [mx + a * 0.62, top + b * 0.78], [mx, top + b], [mx - a * 0.62, top + b * 0.78]], true, 6); poly(g, M(w, 3.5), '#7a4b42'); poly(g, M(w - 0.5, 2.95), '#5a2632'); g.fillStyle = '#e58a82'; g.beginPath(); g.ellipse(mx, top + 2.35, 1.35, 0.72, 0, 0, TAU); g.fill(); ribbon(g, [[n[0], n[1] + 1.2], [mx, top + 0.3]], 0.6, fade('#7a4b42', 0.8)); for (const e of [-1, 1]) ribbon(g, curve([[mx + e * (w - 0.3), top - 0.3], [mx + e * (w + 0.5), top - 0.95], [mx + e * (w + 0.6), top - 1.5]], false, 4), 0.55, '#7a4b42') }
    else { const sour = w.mood === 'gruff' ? 1 : w.mood === 'wonder' ? 0.3 : -0.35, d = near(co) * (k ? 1 : 0), L = k ? [[n[0] - d * 0.9, n[1] + 1.8], [mx - d * 0.6, my + 0.8 - sour * 0.3], [mx - d * 3.4, my - 0.1 + sour * 0.7]] : [[mx - 2.5, my + sour * 0.7 - 0.1], [mx - 0.9, my + 0.5 - sour * 0.45], [mx, my - 0.1], [mx + 0.9, my + 0.5 - sour * 0.45], [mx + 2.5, my + sour * 0.7 - 0.1]]; ribbon(g, curve(L, false, 5), 0.68, '#7a4b42'); if (!k) ribbon(g, [[n[0], n[1] + 1.2], [mx, my]], 0.6, fade('#7a4b42', 0.8)) }
    const [a, b] = n; poly(g, curve([[a - 2.1, b - 0.7], [a, b - 1.55], [a + 2.1, b - 0.7], [a + 1.1, b + 0.9], [a, b + 1.35], [a - 1.1, b + 0.9]], true, 5), '#4e3440'); g.fillStyle = fade('#a58390', 0.85); g.beginPath(); g.ellipse(a - 0.5, b - 0.85, 0.95, 0.42, -0.1, 0, TAU); g.fill() }
  // ---- its eyes, and brows that say more than its words ----
  if (s > -0.45) for (const l of [-1, 1]) { const e = at(6.8, l * 4.15, 1.5); if (e[2] < 1.6) continue; const nar = clamp(e[2] / 6.4, 0.55, 1), op = clamp(c.open.x), b = clamp(c.brow.x, -1.2, 1.2), B = at(6.9, l * 4.5, 4.7 + b * 0.75), inn = at(7.6, l * 2, 4.1 + b * 1.5); eye(g, e[0], e[1], 1.62 * nar, 2.05, op, c.look, c.act === 'glad' ? 1 : 0)
    const L = curve([[inn[0], inn[1] + (b < 0 ? 0.5 : 0)], [B[0], B[1] - 0.5], [B[0] + (B[0] - inn[0]) * 0.55, B[1] + 0.8 - b * 0.2]], false, 5); ribbon(g, L.map(([u, v]) => [u + 0.25, v + 0.45]), 2.1, FUR[1]); ribbon(g, L, 1.75, FACE[3]) }
  // ---- a chip of its two oldest beds, worn as a cap ----
  { const [x, y] = cap, r = 6.5, T: number[][] = [], n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + h, R = r * (1 + 0.1 * Math.sin(i * 2.4 + 1)); T.push([Math.cos(a) * R, Math.sin(a) * R * SP]) } T.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
    const slab = (dy: number, H: number, C: readonly string[], k: number) => { const top = curve(T.map(([a, b]) => [x + a * k, y + b * k + dy - H]), true, 3), low = top.map(([a, b]) => [a, b + H]); g.fillStyle = C[2]; for (let q = 0; q <= 4; q++) poly(g, top.map(([a, b]) => [a + (q === 0 ? 0.3 : 0), b + H - (H * q) / 4 + (q === 0 ? 0.4 : 0)]), q === 0 ? C[0] : C[2]); g.save(); trace(g, low); g.clip(); glow(g, x - r * 0.6, y + dy - 0.5, r * 0.8, H + 2, C[4], 0.5); g.restore(); poly(g, top, C[4]); poly(g, top.map(([a, b]) => [x - 0.9 + (a - x) * 0.7, y + dy - H - 0.3 + (b - y - dy + H) * 0.62]), C[5]) }
    slab(0.8, 1.5, STONE.slate, 0.97); slab(-0.6, 2.1, STONE.red, 0.9); const e = at(1.8, 2.2, 10.6); ribbon(g, curve([[x + 0.8, y - 4.9], [x + 1.6, y - 2.4], [e[0] * 0.25 + x + 1, y + 0.6]], false, 4), 0.6, fade(STONE.red[0], 0.7)) }
  g.restore()
}
/** What it looks like, as a word: the same word, the same picture. */
const f = (v: number) => Math.round(v * 12), lookOf = (c: Cobblet) => [c.yaw * 2, c.rise.x, c.sink.x, c.out.x, c.gap.x, c.tilt.x * 6, c.bob.x, c.hf.x, c.hu.x, c.hl.x, c.hy.x * 2, c.hp.x * 2, c.hr.x * 2, c.open.x, c.brow.x, c.yawn.x, c.push.x, c.paw.x, c.look[0], c.look[1], c.wish.still ? 0 : Math.sin(c.t * 2.1) * 0.4, c.wish.glow ?? 0, c.rattle].map(f).join() + (c.wish.whole ? 'w' : '') + c.act + (c.wish.mood ?? '') + c.feet.map((q) => f((q.x - c.x) * 0.5) + ',' + f((q.y - c.y) * 0.5) + ',' + f(q.h * 0.5)).join() + c.grit.map((m) => f(m.x * 0.4) + ',' + f(m.h * 0.4)).join()
/** Large, for the round view: `px` to one unit, painted anew only when it has moved, and at most 24 times a second. */
let big: { c: HTMLCanvasElement; key: string; at: number } | null = null
export function cobLarge(g: G, c: Cobblet, px: number, shade?: { col: string; a: number }) { const W = Math.ceil(64 * px), H = Math.ceil(62 * px); if (!big) big = { c: document.createElement('canvas'), key: '', at: -9 }
  if (big.c.width !== W || big.c.height !== H) { big.c.width = W; big.c.height = H; big.key = '' } const key = lookOf(c) + (shade?.a ?? ''); if (key !== big.key && (big.key === '' || c.t - big.at > 1 / 24 || c.t < big.at)) { big.key = key; big.at = c.t; const b = big.c.getContext('2d')!; b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, W, H); b.setTransform(px, 0, 0, px, 32 * px, 46 * px); b.lineCap = b.lineJoin = 'round'; drawCobblet(b, c, { q: Math.min(12, Math.max(6, Math.round(px * SIZE))) }); if (shade && shade.a > 0.01) { b.globalCompositeOperation = 'source-atop'; b.globalAlpha = shade.a; b.fillStyle = shade.col; b.fillRect(-80, -80, 160, 160) } }
  g.drawImage(big.c, -32, -46, W / px, H / px) }
/** Its picture at two px to one unit, for the page. `hold`: the last one will do, something hides it. Painted anew only when something has moved. (ox, oy): its root, px. */
/** Where the middle of its head is, seen from its foot. */
export const headOf = (c: Cobblet): [number, number] => { const co = Math.cos(c.yaw), s = Math.sin(c.yaw), u = Math.max(0, c.rise.x + c.bob.x * 0.6) + c.hu.x; return [(c.hf.x * co - c.hl.x * s) * SIZE, ((c.hf.x * s + c.hl.x * co) * SP - u * CP) * SIZE] }
export function cobPicture(c: Cobblet, shade?: { col: string; a: number }, hold = false) {
  const W = 150, H = 128, ox = 75, oy = 92; if (!c.pic) { c.pic = document.createElement('canvas'); c.pic.width = W; c.pic.height = H; c.g = c.pic.getContext('2d')! }
  const key = lookOf(c) + (shade?.a ?? 0)
  const same = key === c.key || (hold && c.key !== ''); if (!same) { c.key = key; const g = c.g!; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.setTransform(A, 0, 0, A, ox, oy); g.lineCap = g.lineJoin = 'round'; drawCobblet(g, c); if (shade && shade.a > 0.01) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = shade.a; g.fillStyle = shade.col; g.fillRect(-80, -80, 160, 160) } }
  return { c: c.pic, ox, oy, x: c.x, y: c.y, same }
}
/** Its picture on the page, its root at (x, y): as fine as the canvas can show it when the eye is near. */
export const layCobblet = (g: G, c: Cobblet, x: number, y: number, shade?: { col: string; a: number }, hold = false) => { const m = g.getTransform(), k = Math.hypot(m.a, m.b); if (k > 3.2) { g.save(); g.translate(x, y); cobLarge(g, c, k > 5.5 ? 7 : 5, shade); g.restore(); return } const p = cobPicture(c, shade, hold); g.drawImage(p.c, x - p.ox / 2, y - p.oy / 2, p.c.width / 2, p.c.height / 2) }
