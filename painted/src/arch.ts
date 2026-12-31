/**
 * The arch in the cave wall: full of rubble, with a neat pile of striped stones in the middle. When all three crystals hum, the pile
 * lights up bed by bed, puts out four feet, yawns, stands up, looks, and goes down backwards into the dark. The door was somebody: Cobblet.
 */
import { G, Pic, TAU, clamp, curve, fade, glow, layer, lerp, lin, poly, put, ribbon, rng, sm, trace } from './lib'
import { pebble } from './tile'
import { headOf, layCobblet, newCobblet, stepCobblet, type CobWish, type Cobblet } from './cobblet'
/** The middle of its foot. */
export const ARCH = [498, 388] as const
export const GONE = 8.9, DONE = 10.7
/** Broken out of the rock, not built: it goes in corners, and between them the edge crumbles. */
const HOLE: number[][] = (() => { const P = [[-22, 3], [-21, -9], [-22.6, -19], [-18, -29], [-17.6, -37], [-10, -44], [-7, -51], [3, -54], [9, -48.6], [15.4, -44], [16.4, -34], [20.6, -27], [19.6, -15], [22.4, -7], [22, 3]], o: number[][] = [], r = rng(8); P.forEach((p, i) => { if (i) { const q = P[i - 1], n = 3; for (let j = 1; j < n; j++) o.push([lerp(q[0], p[0], j / n) + (r() - 0.5) * 1.7, lerp(q[1], p[1], j / n) + (r() - 0.5) * 1.5]) } o.push(p) }); return o })()
/** What it does at which second after the last crystal lit. */
const waking = (t: number, still: boolean): CobWish => ({ x: 0, y: -14 * sm(7.1, GONE, t), act: t < 3.9 ? 'heap' : t < 4.4 ? 'feet' : t < 5.9 ? 'yawn' : 'stand', face: 1.75, beds: 5, glow: clamp((t - 2.5) / 0.28, 0, 5) * clamp((6.4 - t) / 1.4), gaze: t < 6.2 ? { x: -16, y: 60, h: 6 } : { x: -10, y: 70, h: 26 }, mood: 'gruff', still })
let cob: Cobblet | null = null, at = 0
/** Cobblet on the stair behind the hole. down: 0 it stands in the arch, 1 the edge of the first step has hidden all of it. */
export const onStair = (g: G, c: Cobblet, down: number, dim = 0.22, rock = (_: G) => {}) => {
  g.save(); g.beginPath(); g.rect(-34, -64, 68, down > 0.001 ? lerp(68, 58, clamp(down * 3)) : 72); g.clip(); rock(g); const s = 1 - 0.2 * down; g.translate(0, 1 + down * 36 - 5 * sm(0, 0.4, down)); g.scale(s, s)
  layCobblet(g, c, 0, 0, { col: '#17275f', a: Math.round((dim + (0.76 - dim) * down) * 25) / 25 }); g.restore()
}

// ---------- the rubble
const STONE = [['#1f3266', '#33538a', '#5583a6', '#9cc9cb'], ['#24386a', '#3f6594', '#6c9cb4', '#b9dcd2'], ['#2a2f62', '#4a5488', '#7884ac', '#bcc6d2']]
interface Lump { x: number; y: number; r: number; to: number; at: number; ty: number; s: number }
const L: Lump[] = [[-15, -8, 8, -34, 5.1, 6], [16, -7.5, 8, 31, 5.15, 3], [-15.6, -21, 7.6, -27, 5.0, -1], [15.6, -20.4, 7.4, 39, 5.05, 7], [-11, -33, 7.4, -41, 4.9, 0.5], [12, -32.6, 7, 27, 4.95, 9], [0, -36, 7, -24, 4.8, 9], [-6.4, -45, 5.6, 36, 4.86, 0], [6.6, -44, 5.6, 42, 4.92, 3], [0.4, -51, 4.4, -46, 4.8, 6], [-19, -1, 3.6, -39, 5.3, 9.5], [19.6, -0.5, 3.4, 23, 5.3, 7]].map(([x, y, r, to, at, ty], i) => ({ x, y, r, to, at, ty, s: i }))
const kept = new Map<string, Pic>()
/** Painted once, then only laid down. */
const once = (g: G, key: string, x: number, y: number, w: number, h: number, f: (q: G) => void, s = 3) => { let p = kept.get(key); if (!p) kept.set(key, (p = layer(x, y, w, h, f, s))); put(g, p) }
const lump = (g: G, r: number, seed: number) => once(g, 'l' + r + '/' + seed, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6, (q) => paintLump(q, r, seed))
const shade = (g: G, x: number, y: number, rx: number, ry: number, a: number) => { let p = kept.get('shade'); if (!p) kept.set('shade', (p = layer(-20, -20, 40, 40, (q) => glow(q, 0, 0, 20, 20, '#0a1034', 1), 1))); const o = g.globalAlpha; g.globalAlpha = o * a; g.drawImage(p.c, x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = o }
const paintLump = (g: G, r: number, seed: number) => {
  const d = rng(seed * 57 + 9), c = STONE[seed % 3], P: number[][] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (d() - 0.5) * 0.42, q = r * (0.88 + d() * 0.24); P.push([Math.cos(a) * q * 1.06, Math.sin(a) * q * 0.92]) }
  const m = [r * (0.12 + d() * 0.2), r * (d() * 0.2 - 0.1)]; poly(g, P, c[1]); poly(g, [P[7], P[0], P[1], P[2], P[3], m], c[0]); poly(g, [P[4], P[5], P[6], m], c[2]); poly(g, [P[5], P[6], P[7], [m[0] * 0.8, m[1] - r * 0.42]], c[3])
  for (let i = 0; i < 5; i++) { const x = (d() - 0.7) * r, y = (d() - 0.6) * r, l = r * (0.3 + d() * 0.4); ribbon(g, [[x, y], [x + l * 0.3, y + l]], 0.6 + d(), fade(c[(d() * 4) | 0], 0.4)) }
}
/** Small ones on the ground before it, that dance when the rock hums. */
const PEBS = Array.from({ length: 9 }, (_, i) => { const r = rng(i * 7 + 2); return { x: -25 + i * 6 + r() * 4, y: 6 + r() * 9, r: 1.3 + r() * 1.5, s: (r() * 99) | 0, p: r() * 6 } })
/** Once, by hand, on the wall: the hole, the first steps down, and the broken edge of the stone. */
export const stillArch = (g: G) => {
  g.save(); g.translate(ARCH[0], ARCH[1]); const O = HOLE
  glow(g, 0, -26, 38, 42, '#0a1238', 0.4)
  // The thickness of the wall, in broken faces of every width: on the right it looks toward the fall and is light, on the left it is dark.
  const r = rng(19), n = O.length; for (let i = 0; i < n - 1; ) { const m = Math.min(n - 1 - i, 2 + ((r() * 5) | 0)), P = O.slice(i, i + m + 1), c = P[(m / 2) | 0], side = c[0] / 22, w = 1.5 + r() * (side > 0 ? 6 : 4.4); i += m; const Q = P.map(([x, y], j) => { const q = w * (j === 0 || j === m ? 0.35 + r() * 0.5 : 0.8 + r() * 0.4), h = Math.hypot(x, y + 20) || 1; return [x + (x / h) * q, y + ((y + 20) / h) * q * (y < -30 ? 0.8 : 0.35)] }).reverse()
    poly(g, P.concat(Q), side > 0.15 ? ['#5b8fa8', '#8fc0ba', '#47789a', '#a9d2c4'][(r() * 4) | 0] : ['#2b4678', '#3a6090', '#233a6e'][(r() * 3) | 0]); if (side > 0.15) poly(g, P.concat(P.map(([x, y], j) => [x + (Q[m - j][0] - x) * 0.34, y + (Q[m - j][1] - y) * 0.34]).reverse()), fade('#eef8e0', 0.7)); else ribbon(g, Q, 0.8, fade('#7fb0bc', 0.5)) }
  g.save(); trace(g, O); g.clip(); g.fillStyle = lin(g, 0, -54, 0, 3, [[0, '#070b26'], [0.55, '#0b1236'], [1, '#141d4a']]); g.fillRect(-30, -60, 60, 70)
  // Steps that lead away from us and down: one sees only where one treads, each a little deeper than the one before, and never what holds them up. At the end a low way round a corner.
  poly(g, [[-23, 4], [-10.4, -16], [-11, -40], [-24, -52]], fade('#1a2556', 0.8)); poly(g, [[23, 4], [10.4, -16], [11, -40], [24, -52]], fade('#263870', 0.8))
  poly(g, curve([[-10, -14], [-10.6, -24], [-6.4, -31], [1, -33.4], [7.4, -30], [10.4, -23], [10, -14]], false, 5), '#0a0f2e')
  for (const [y, h, w, c, t] of [[-15.4, 1.8, 10.6, '#4b3c4c', '#7a5f58'], [-12.2, 2.6, 12.8, '#40384f', '#6d5a60'], [-8, 3.5, 15.6, '#353b62', '#5a5f7c'], [-2.6, 4.7, 19.4, '#2d457a', '#5b87a6']] as const) { const q = w - h * 0.66; poly(g, [[-w - 0.8, y + 1.2], [w + 0.8, y + 1], [w + 0.4, y + 2.6], [-w - 0.4, y + 2.8]], '#0b1236'); poly(g, [[-q, y - h], [-q * 0.3, y - h + 0.7], [q * 0.4, y - h + 0.6], [q, y - h - 0.1], [w, y], [w * 0.3, y + 0.9], [-w * 0.4, y + 1], [-w, y + 0.2]], c); ribbon(g, curve([[-w * 0.96, y + 0.1], [-w * 0.3, y + 0.8], [w * 0.4, y + 0.7], [w * 0.96, y]], false, 5), 1.1, fade(t, 0.9)) }
  ribbon(g, curve([[-22, 2.4], [-6, 3], [9, 2.8], [22, 2.2]], false, 5), 1.7, '#7fb3bd'); g.restore(); g.restore()
}
/** t: seconds since the last crystal lit, 0 as long as it is shut, large when it is open. stir: a little shaking, 0 to 1. */
export const drawArch = (g: G, t: number, T: number, stir: number, still: boolean) => {
  g.save(); g.translate(ARCH[0], ARCH[1]); const open = sm(5, 8.6, t), shake = Math.max(stir, sm(0.7, 1.7, t) * (1 - sm(5.4, 7, t)))
  // As long as it is shut and nothing stirs, all of it is one picture.
  if (t <= 0 && shake < 0.01) { once(g, 'shut', -44, -64, 88, 88, (q) => parts(q, 0, 0, 0, true)); g.restore(); return }
  if (open > 0) { // From far below comes the light of a golden room.
    const a = g.globalAlpha; g.globalAlpha = a * open * (still ? 0.94 : 0.94 + 0.06 * Math.sin(T * 0.8)); g.globalCompositeOperation = 'screen'; once(g, 'gold', -34, -60, 68, 78, (q) => { q.save(); trace(q, HOLE); q.clip(); glow(q, 2, -19, 21, 20, '#e8923a', 0.62); glow(q, 3, -20, 10, 11, '#ffd98a', 0.88); glow(q, 1, -8, 15, 9, '#ffb75e', 0.32); q.restore(); glow(q, 0, 7, 30, 7, '#ffc46a', 0.2) }, 1.5); g.globalAlpha = a; g.globalCompositeOperation = 'source-over' }
  if (t >= DONE) { once(g, 'free', -64, -20, 128, 44, (q) => parts(q, 99, 0, 0, true)); g.restore(); return }
  parts(g, t, T, stir, still); g.restore()
}
const parts = (g: G, t: number, T: number, stir: number, still: boolean) => {
  const j = still ? 0 : Math.max(stir * 0.9, sm(0.7, 1.7, t) * (1 - sm(5.4, 7, t)))
  if (t < GONE) {
    if (!cob || at > t) { cob = newCobblet({ x: 0, y: 0, act: 'heap', face: 1.75 }); at = 0 } while (at < t || !at) { at += 1 / 60; stepCobblet(cob, 1 / 60, waking(at, still)) }
    const shiver = still ? 0 : Math.max(stir, sm(0.9, 1.6, t) * (1 - sm(4.6, 5.2, t)) * 0.7), back = L.filter((l) => t < l.at); g.save(); trace(g, HOLE); g.clip(); if (t < 5.4) { g.fillStyle = fade('#0a1032', 0.8 * (1 - sm(4.8, 5.4, t))); g.fillRect(-24, -56, 48, 60) } for (const l of back) { // One stone at the side is pushed out a little and slips back: somebody behind it breathes.
      const out = l.s === 1 || l.s === 4 ? 3.4 * Math.sin(Math.PI * clamp(stir / 1.6)) : 0; g.save(); g.translate(l.x + (l.s === 4 ? -out : out * 0.7) + j * 0.45 * Math.sin(T * 31 + l.s * 2), l.y - j * 0.7 * Math.abs(Math.sin(T * 17 + l.s))); lump(g, l.r, l.s); g.restore() } g.restore()
    // It goes down over the edge of the first step, and the edge hides what has gone.
    g.save(); g.translate(shiver * 0.4 * Math.sin(T * 23), 0); onStair(g, cob, sm(7.1, GONE, t)); g.restore()
  }
  for (const l of L) if (t >= l.at) { const u = clamp((t - l.at) / 1.5), e = 1 - (1 - u) ** 2, fall = clamp(u * 2.6), hop = u < 0.38 ? 0 : 5 * Math.sin(Math.PI * clamp((u - 0.38) / 0.3)) * (l.r / 8), x = lerp(l.x, l.to, e), y = lerp(l.y, l.ty - l.r * 0.5, fall * fall) - hop; shade(g, x + 1, l.ty + l.r * 0.32, l.r * 1.25, l.r * 0.42, 0.5 * fall); g.save(); g.translate(x, y); g.rotate((x - l.x) / l.r / 1.5); lump(g, l.r, l.s); g.restore() }
  for (const p of PEBS) { const z = j * 5.5 * Math.abs(Math.sin(T * (7.4 + p.p * 0.35) + p.p)); if (z > 0.4) { g.globalAlpha = 0.3; g.fillStyle = '#0a1034'; g.beginPath(); g.ellipse(p.x, p.y + 0.8, p.r, p.r * 0.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1 } g.translate(p.x, p.y - z); once(g, 'p' + p.s, -4, -4, 8, 8, (q) => pebble(q, 0, 0, p.r, p.s, 0.42, 0.78)); g.translate(-p.x, z - p.y) }
}
export const inHole = (x: number, y: number) => Math.abs(x - ARCH[0]) < 23 && y > ARCH[1] - 56 && y < ARCH[1] + 8
/** The last stone, that rolls to the feet of the child. */
export const lastStone = (g: G, x: number, y: number, turn: number) => { shade(g, x + 0.6, y + 1.6, 5, 1.9, 0.55); g.save(); g.translate(x, y - 2.6); g.rotate(turn); lump(g, 3.8, 4); g.restore() }
/** How it is just now: wake -1 it sleeps, or seconds since it began to get up; breath 0..1; stir 0..1; down 0..1 on its way over the first step; free: only the open arch and its golden light. */
export interface Sleeper { wake: number; breath: number; stir: number; down: number; free: boolean; act: CobWish['act']; gaze: { x: number; y: number; h: number }; mood: CobWish['mood']; T: number; dt: number; still: boolean }
let mine: Cobblet | null = null, light1 = 0; export const sleeperHead = () => (mine ? headOf(mine) : null)
/**
 * The same arch, moved by the world (sim/cave.ts) and not by a clock of its own. As long as it sleeps the whole heap goes up and down, the upper stones the most, and what lies on it with it.
 * `hat` paints what it wears: (0, 0) is the place on top of the heap, or on its head.
 */
export const drawSleeper = (g: G, q: Sleeper, hat: ((g: G) => void) | null) => {
  g.save(); g.translate(ARCH[0], ARCH[1]); const { T, still } = q, u = q.wake, up = q.free ? 99 : u
  light1 += ((q.free || q.down > 0.02 ? 1 : 0) - light1) * Math.min(1, q.dt * 2.6); if (q.free && still) light1 = 1
  if (light1 > 0.02) { const a = g.globalAlpha; g.globalAlpha = a * light1 * (still ? 0.94 : 0.94 + 0.06 * Math.sin(T * 0.8)); g.globalCompositeOperation = 'screen'; once(g, 'gold', -34, -60, 68, 78, (p) => { p.save(); trace(p, HOLE); p.clip(); glow(p, 2, -19, 21, 20, '#e8923a', 0.62); glow(p, 3, -20, 10, 11, '#ffd98a', 0.88); glow(p, 1, -8, 15, 9, '#ffb75e', 0.32); p.restore(); glow(p, 0, 7, 30, 7, '#ffc46a', 0.2) }, 1.5); g.globalAlpha = a; g.globalCompositeOperation = 'source-over' }
  /* The way down is open: gold comes up the steps and lies on the wet stone before them. */
  if (light1 > 0.02) { g.globalCompositeOperation = 'screen'; const k = light1 * (still ? 0.85 : 0.8 + 0.14 * Math.sin(T * 1.4)); glow(g, 1, -14, 17, 19, '#ffc860', 0.55 * k); glow(g, -4, 14, 44, 13, '#ffb84e', 0.55 * k); g.globalCompositeOperation = 'source-over' }
  if (q.free) { once(g, 'free', -64, -20, 128, 44, (p) => parts(p, 99, 0, 0, true)); mine = null; g.restore(); return }
  mine ??= newCobblet({ x: 0, y: 0, act: 'heap', face: 1.75 }); const shiver = still ? 0 : q.stir * 0.8, lift = (y: number) => (still ? 1.6 : 1) * q.breath * 5.2 * clamp(-(y - 4) / 48)
  stepCobblet(mine, q.dt, { x: 0, y: 0, act: q.act, face: 1.75, beds: 5, glow: 0, gaze: q.gaze, mood: q.mood, still })
  /* Before it gets up it ducks a little, as everybody does who gets up. */ const low1 = still || u < 0 ? 0 : 3.2 * Math.sin(Math.PI * clamp(u / 0.34))
  /* When it gets up, the stones on it slide off to both sides. */ const fall = (l: Lump) => (up < 0 ? -1 : up - (l.at - 4.8) * 0.9 - 0.12)
  g.save(); trace(g, HOLE); g.clip(); g.fillStyle = fade('#0a1032', 0.8 * (1 - sm(0.1, 0.8, Math.max(0, up)))); g.fillRect(-24, -56, 48, 60)
  for (const l of L) if (fall(l) < 0) { const s = l.s; g.save(); g.translate(l.x * (1 + 0.05 * q.breath) + shiver * 0.9 * Math.sin(T * 31 + s * 2), l.y - lift(l.y) - shiver * 1.1 * Math.abs(Math.sin(T * 17 + s))); g.rotate((still ? 0 : 0.06 * (q.breath - 0.5)) * (l.x < 0 ? -1 : 1)); lump(g, l.r, s); g.restore() } g.restore()
  /** From one foot onto the other: it rocks, and what it has on its head rocks with it. */
  const rock = (g: G) => { if (still || q.down <= 0 || q.down >= 1) return; const y = 2 + q.down * 36; g.translate(0, y); g.rotate(0.085 * Math.sin(q.down * 4 * Math.PI)); g.translate(0, -y) }
  g.save(); if (u < 0) { trace(g, HOLE); g.clip() } g.translate(shiver * 0.5 * Math.sin(T * 23), u < 0 ? -lift(-20) : low1); onStair(g, mine, q.down, 0.22, rock); g.restore()
  if (hat) { g.save(); g.translate(0, low1); if (q.down > 0.001) { g.beginPath(); g.rect(-34, -90, 68, lerp(94, 84, clamp(q.down * 3))); g.clip() } rock(g); hat(g); g.restore() }
  for (const l of L) { const t = fall(l); if (t < 0) continue; const v = clamp(t / 1.2), e = 1 - (1 - v) ** 2, drop = clamp(v * 2.6), hop = v < 0.38 || still ? 0 : 5 * Math.sin(Math.PI * clamp((v - 0.38) / 0.3)) * (l.r / 8), x = lerp(l.x, l.to, e), y = lerp(l.y, l.ty - l.r * 0.5, drop * drop) - hop; shade(g, x + 1, l.ty + l.r * 0.32, l.r * 1.25, l.r * 0.42, 0.5 * drop); g.save(); g.translate(x, y); g.rotate((x - l.x) / l.r / 1.5); lump(g, l.r, l.s); g.restore() }
  /* The stones do not end on a line: small ones lie at their foot, and the rock is dark there. */
  if (up < 1) { const o = g.globalAlpha; g.globalAlpha = o * (1 - clamp(up)); once(g, 'foot', -34, -6, 68, 18, (p) => { const d = rng(61); for (let i = 0; i < 26; i++) { const x = -24.5 + i * 1.96 + d(), a = 0.7 + 1.5 * d() * d(), y = 3.9 + 1.5 * d(); p.fillStyle = 'rgba(10,16,52,.34)'; p.beginPath(); p.ellipse(x + 0.4, y + a * 0.62, a * 1.5, a * 0.6, 0, 0, TAU); p.fill() } for (let i = 0; i < 26; i++) { const x = -24.5 + i * 1.96 + d(), a = 0.8 + 1.4 * d() * d(); p.save(); p.translate(x, 2.7 + 2.4 * d()); pebble(p, 0, 0, a, i * 3 + 1, 0.42, 0.78); p.restore() } }); g.globalAlpha = o }
  for (const p of PEBS) { const z = still ? 0 : q.stir * 6.5 * Math.abs(Math.sin(T * (7.4 + p.p * 0.35) + p.p)); if (z > 0.4) { g.globalAlpha = 0.3; g.fillStyle = '#0a1034'; g.beginPath(); g.ellipse(p.x, p.y + 0.8, p.r, p.r * 0.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1 } g.translate(p.x, p.y - z); once(g, 'p' + p.s, -4, -4, 8, 8, (r) => pebble(r, 0, 0, p.r, p.s, 0.42, 0.78)); g.translate(-p.x, z - p.y) }
  g.restore()
}
