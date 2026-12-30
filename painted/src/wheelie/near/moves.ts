/** All moves, as lists of poses. Each move begins and ends in a pose that another one shares, so nothing jumps. */
import type { Pose } from './body'
import { LEAN, SWAY } from '../ways'
import { EDGE, HOME, HUB, Q, TUCK, Z0, arm, drawn, leg, mixp, slewed, stand, sunk, wheel } from './poses'
export interface Shot { p: Pose; /** how long it stands, ms */ ms: number; /** the feet that stand on the ground: 1 left, 2 right */ down?: number }
export interface Clip { name: string; /** which way it looks, in sixteenths of a turn: 0 to us, 4 to our right, 8 away */ way: number; loop?: boolean; shots: Shot[]; /** world px it goes on in one round */ go?: number }
const TAU = Math.PI * 2, sm = (t: number) => t * t * (3 - 2 * t), way = (i: number) => (i / 16) * TAU
/** From one pose to the next: n pictures, the last one is b itself. k: how it goes. */
const to = (a: Pose, b: Pose, n: number, ms: number, k: (t: number) => number = sm): Shot[] => Array.from({ length: n }, (_, i) => ({ p: mixp(a, b, k((i + 1) / n)), ms }))
/** A little past the end and back, as a spring does. */
const over = (t: number) => { const c = 1.35, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u }
export const PITCH = 0.24, U = 0.73
/** A place on the ground, s units on by its way: seen from here it lies as far away as the map says, not as a flat picture would have it. */
const on = (t: number, s: number, side: number): [number, number] => { const c = Math.cos(t) * s; void side; return [s, -c * (1 - Math.sin(PITCH)) / Math.cos(PITCH)] }
export const clips: Clip[] = []
const H = stand(HOME); export const H0 = H; const add = (name: string, w: number, shots: Shot[], o: Partial<Clip> = {}) => clips.push({ name, way: w, shots, ...o })
// ---------- it stands and breathes
add('stand', 2, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, u = (1 - Math.cos(a)) / 2; return { ms: 230, p: { ...H, at: [0, 0, Z0 - 1.5 * u], leg: H.leg.map((l) => ({ ...l, toe: [l.toe[0], l.toe[1], -(Z0 - 1.5 * u)] })), waist: H.waist + 0.035 * u, neck: H.neck - 0.05 * u, ears: 0.1 * Math.sin(a), arm: H.arm.map((q) => ({ ...q, swing: q.swing + 0.05 * u, out: q.out + 0.03 * Math.sin(a) })) } as Pose } }), { loop: true })
// ---------- it turns: the same stand, seen from all round
for (const w of [0, 1, 3, 4, 5, 6, 7, 8]) add('turn', w, [{ p: stand(way(w)), ms: 55 }])
// ---------- it looks about
{ const l: Pose = { ...H, look: 0.22, nod: -0.16, twist: 0.12, ears: 0.1, eye: [0.05, 0.3], cock: -0.05 }, r: Pose = { ...H, look: -1.1, nod: 0.12, twist: -0.1, ears: 0.06, cock: 0.16, eye: [-0.3, -0.1] }
  add('look', 2, [...to(H, l, 4, 60, over), { p: { ...l, ears: 0.04 }, ms: 520 }, ...to(l, r, 5, 60), { p: { ...r, ears: 0.14, eye: [-0.1, 0] }, ms: 560 }, ...to(r, H, 4, 65)]) }
// ---------- one can see it think: first it notices, then it stands quite still, then the hand comes
{ const a: Pose = { ...H, look: -0.5, nod: -0.12, cock: 0.24, ears: 0.14, twist: -0.06, neck: 0.34, duck: 0.3, eye: [0.1, 0.3] }, b: Pose = { ...a, ears: 0.03, nod: 0.16, cock: 0.3, neck: 0.44, duck: 0.45, eye: [0, -0.2] }, c: Pose = { ...H, nod: 0.02, ears: 0.12, look: -0.3, arm: [arm({ swing: 1.0, out: 0.42, elbow: 1.35, roll: 0.9, grip: 0.05, wrist: -0.2 }), H.arm[1]] }
  add('think', 2, [...to(H, a, 4, 60, over), { p: a, ms: 420 }, ...to(a, b, 3, 80), { p: b, ms: 900 }, ...to(b, c, 5, 60, over), { p: c, ms: 620 }, ...to(c, H, 4, 60)]) }
// ---------- it holds out a hand
const DOWN = Z0 - 11.5, G: Pose = { ...H, at: [0, 0, DOWN], leg: [leg(-4, 15, -DOWN, { knee: 0.5 }), leg(8, -15, -DOWN, { knee: 0.5 })], tilt: 0.16, waist: 0.6, twist: -0.12, look: -0.24, neck: 0.24, nod: -0.36, cock: 0.12, ears: -0.24, duck: 0.12, eye: [0.05, -0.2], arm: [arm({ swing: 1.42, out: 0.16, twist: 0, elbow: 0.12, roll: 1.4, wrist: -0.1, grip: 0.2 }), arm({ swing: 0.75, out: 0.3, twist: -1, elbow: 0.6 })] }
add('give', 2, to(H, G, 8, 55))
add('hold', 2, [0, 1, 2, 3].map((i) => { const u = (1 - Math.cos((i / 4) * TAU)) / 2; return { ms: 300, p: { ...G, waist: G.waist + 0.02 * u, ears: -0.24 + 0.12 * u, arm: [{ ...G.arm[0], swing: 1.42 + 0.03 * u }, G.arm[1]] } as Pose } }), { loop: true })
{ const d: Pose = { ...H, nod: 0.3, neck: 0.42, ears: -0.1, waist: 0.16 }, e: Pose = { ...H, nod: -0.06, neck: 0.36, ears: 0.09 }
  add('nod', 2, [...to(G, H, 6, 50), ...to(H, d, 3, 60), ...to(d, e, 3, 60), ...to(e, d, 2, 70), ...to(d, H, 3, 70)]) }
// ---------- it points the way
const D: Pose = { ...H, twist: 0.2, waist: 0.05, look: -0.02, nod: -0.02, ears: 0.09, eye: [0.05, 0.1], arm: [arm({ swing: 1.42, out: 0.24, elbow: 0.08, roll: 0.5, grip: 0.0 }), H.arm[1]] }
add('point', 2, [...to(H, D, 6, 50, over), { p: D, ms: 900 }])
// ---------- it waves
{ const w = (o: number, r: number): Pose => ({ ...H, side: 0.06, look: -0.45, cock: 0.14 + r * 0.06, nod: 0, ears: 0.1, arm: [arm({ swing: 1.6, out: 0.95 - o * 0.1, twist: 0, elbow: 1.0 + o * 0.22, roll: 0.3 + 0.2 * o, wrist: 0, grip: 0.0 }), H.arm[1]] }), w0 = w(0, 0)
  add('raise', 2, to(H, w0, 6, 50, over)); add('wave', 2, Array.from({ length: 8 }, (_, i) => ({ ms: 62, p: w(1.9 * Math.sin((i / 8) * TAU), Math.sin((i / 8) * TAU - 0.6)) })), { loop: true }) }
// ---------- the sail. The head is drawn in as long as a leaf moves.
const DR = drawn(HOME), full: Pose = { ...DR, leaves: 1 }, S: Pose = { ...H, leaves: 1, waist: -0.04, duck: 0.4, neck: 0.4, nod: -0.22, look: -0.2, ears: 0.15, eye: [0, 0.2], arm: [arm({ swing: 0.62, out: 0.4, twist: -0.7, elbow: 0.6, roll: 1.3, grip: 0.05 }), arm({ swing: 0.62, out: 0.4, twist: -0.7, elbow: 0.6, roll: 1.3, grip: 0.05 })] }
add('open', 2, [...to(DR, full, 9, 55, (t) => t), ...to(full, S, 5, 60)])
add('drink', 2, [0, 1, 2, 3].map((i) => { const u = (1 - Math.cos((i / 4) * TAU)) / 2; return { ms: 420, p: { ...S, at: [0, 0, Z0 - 0.8 * u], leg: S.leg.map((l) => ({ ...l, toe: [l.toe[0], l.toe[1], -(Z0 - 0.8 * u)] })), nod: -0.22 + 0.05 * u, ears: 0.15 - 0.1 * u } as Pose } }), { loop: true })
// ---------- into the wheel: arms and head in, the rim turns round it, sinks, and the feet come up
/** In all of it 0.6 s: 0.14 s in, 0.18 s round, 0.17 s down, 0.1 s feet up. While arms and head go in, the whole of it already leans the way it will go. */
for (const w of [0, 2, 4, 6, 8]) { const t = way(w), a = w === 2 ? H : stand(t), pre: Partial<Pose> = { tilt: 0.1, ears: -0.15 }, b: Pose = { ...drawn(t), ...pre }, c: Pose = { ...slewed(t), ...pre }, d = sunk(t), e = wheel(t)
  const wide = (p: Pose, u: number): Pose => ({ ...p, leg: p.leg.map((l) => ({ ...l, knee: l.knee + 0.9 * Math.sin(Math.PI * u), toe: [l.toe[0], l.toe[1] + Math.sign(l.toe[1]) * 8.5 * Math.sin(Math.PI * u), -p.at[2]] })) as any })
  add('tuck', w, to(a, b, 4, 34)); add('fold', w, [...to(b, c, 5, 36), ...to(c, d, 5, 34, (u) => u * u * (2 - u)).map((s, i) => ({ ...s, p: wide(s.p, (i + 1) / 5) })), ...to(d, e, 3, 34)]) }
// ---------- it rolls. The wheel is painted in 32 ways round; the body hangs in the rim and swings; the whole leans into a bend.
for (let w = 0; w <= 8; w += 0.5) { const e = wheel(way(w)), mood = (s: number): Partial<Pose> => ({ ears: -0.24 + 0.5 * Math.max(0, s), nod: 0.02 - 0.28 * s }); add('roll', w, [...SWAY.map((s) => ({ ms: 0, p: { ...e, ...mood(s), sway: s } })), ...LEAN.map((s) => ({ ms: 0, p: { ...e, lean: s, cock: -s * 0.4 } }))]) }
// ---------- in the wheel it puts its feet down and springs off: four pictures with the feet standing, one in the air
export const KICK = 26
for (let w = 2; w <= 6; w++) { const t = way(w), e = wheel(t), d = sunk(t), up = [1.5, 5, 9, 12], shots: Shot[] = up.map((h, i) => { const s = KICK / 2 - (KICK * i) / 3, q = [0, 1].map(() => on(t, s, 0)); return { ms: 0, down: 3, p: { ...d, ears: -0.15, at: [0, 0, EDGE - HUB + h], leg: d.leg.map((l, k) => leg(q[k][0], Math.sign(l.toe[1]) * 19, -(EDGE - HUB + h) + q[k][1], { blade: [-0.35, -0.1, 0.15, 0.4][i], knee: 1.15, up: 0.4 })) as any } } })
  add('kick', w, [...shots, { ms: 0, p: { ...mixp(shots[3].p, e, 0.55), at: [0, 0, EDGE - HUB] } }]) }
// ---------- it walks: a foot that stands stays where it is
export const DUTY = 0.6, STEPS = 10
for (const w of [0, 2, 4, 6, 8]) { const t = way(w), A = [4.6, 0, 7.6, 0, 11.5, 0, 6.6, 0, 5][w], st = stand(t)
  const at = (u: number): Shot => { let down = 0; const z = Z0 - 0.4 + (w < 3 ? 1 : 0) + 1.3 * Math.cos(2 * TAU * (u - 0.3)), L = [0, 1].map((f) => { const q = (((u + f * 0.5) % 1) + 1) % 1; let s: number, h = 0, bl = 0; if (q < DUTY - 1e-6) { s = A * (1 - (2 * q) / DUTY); down |= 1 << f; bl = 0.25 * (q / DUTY - 0.3) } else { const v = (q - DUTY) / (1 - DUTY); s = A * (2 * sm(v) - 1); h = (w < 4 && !f ? 2.6 : 5) * Math.sin(Math.PI * v) ** 1.2; bl = (w < 4 && !f ? 0.35 : 0.5) * (1 - v) - 0.35 * v } const [x, dz] = on(t, s, 0); return leg(x, f ? -14 : 14, -z + dz + h, { blade: bl, knee: 0.22 }) }), sw = Math.sin(TAU * u)
    return { ms: 62, down, p: { ...st, at: [0, 0, z], waist: 0.16, twist: 0.12 * sw, bank: 0.05 * Math.sin(TAU * u + 0.6), look: st.look - 0.06 * sw, ears: 0.12 * Math.cos(2 * TAU * u), arm: (w > 4 ? [arm({ swing: 0.84 + 0.04 * sw, out: 0.6, twist: -1, elbow: 0.2 }), arm({ swing: 0.84 - 0.04 * sw, out: 0.6, twist: -1, elbow: 0.2 })] : [arm({ swing: 0.5 + 0.22 * sw, elbow: 0.8 }), arm({ swing: 0.5 - 0.22 * sw, elbow: 0.8 })]) as any, leg: L as any } } }
  add('walk', w, Array.from({ length: STEPS }, (_, i) => at(i / STEPS)), { loop: true, go: (2 * A / DUTY) * U }); add('lift', w, [{ ...at(0.0), p: mixp(st, at(0).p, 0.5), ms: 55 }]) }
// ---------- a leap: it winds up the springs of its feet, flies, and they take it up again
export const TALL = Z0 + 8
{ const t = Q, a = stand(t), z = (h: number, o: Partial<Pose>, b = 0, x = 0): Pose => ({ ...a, at: [0, 0, h], leg: a.leg.map((l) => ({ ...l, toe: [l.toe[0] + x, l.toe[1], -h], blade: b })) as any, ...o }), back = [arm({ swing: 0.6, out: 0.25, twist: -0.6, elbow: 0.3 }), arm({ swing: 0.6, out: 0.25, twist: -0.6, elbow: 0.3 })] as any, fore = [arm({ swing: 1.0, out: 0.4, elbow: 0.7 }), arm({ swing: 1.0, out: 0.4, elbow: 0.7 })] as any
  const c = z(Z0 - 8, { waist: 0.42, neck: 0.2, nod: 0, ears: -0.2, arm: back }), l = z(TALL, { waist: 0.18, ears: -0.1, arm: fore }, 0.42, -6), fly = (x: number, h: number, b: number, o: Partial<Pose>): Pose => ({ ...a, at: [0, 0, TALL], waist: 0.22, arm: fore, leg: [leg(x + 3, 12, -TALL + h, { blade: b }), leg(x - 4, -12, -TALL + h + 3, { blade: b })], ...o }), f1 = fly(-12, 5, 0.7, { ears: -0.2 }), f2 = fly(0, 19, 0.2, { ears: 0.1, leg: [leg(-3, 13, -TALL + 11, { blade: 0.35 }), leg(1, -13, -TALL + 19, { blade: 0.1 })] }), f3 = fly(7, 3, -0.2, { ears: 0.5, arm: [arm({ swing: 1.0, out: 0.7 }), arm({ swing: 1.0, out: 0.7 })] })
  const t1 = z(TALL - 3, { ears: 0.45, waist: 0.12, arm: [arm({ swing: 0.8, out: 0.6 }), arm({ swing: 0.8, out: 0.6 })] }), t2 = z(Z0 - 7, { ears: -0.2, waist: 0.36, neck: 0.2, arm: back })
  add('leap', 4, [...to(a, c, 3, 55), { p: mixp(c, l, 0.6), ms: 40, down: 3 }, { p: l, ms: 40, down: 3 }, { p: f1, ms: 0 }, { p: f2, ms: 0 }, { p: f3, ms: 0 }, { p: t1, ms: 36, down: 3 }, { p: mixp(t1, t2, 0.55), ms: 34, down: 3 }, { p: t2, ms: 76, down: 3 }, { p: mixp(t2, a, 0.6), ms: 70, down: 3 }, { p: a, ms: 60 }]) }
void TUCK
export const total = () => clips.reduce((n, c) => n + c.shots.length, 0)
