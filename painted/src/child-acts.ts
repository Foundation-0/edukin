/**
 * How the child stands, goes and does things: poses as numbers, and a child that goes from one to the next by itself.
 *
 *   childOf(act, t)          the pose of an act at a time (seconds). Same act and time, same picture.
 *   goRig(phase, speed)      the way it goes: phase 0 to 1 is two steps, `strideOf(speed)` px of ground. Speed in px/s: a walk up to 62, a run from 74.
 *   leapRig(u), landRig(t)   in the air, u 0 to 1 from leaving the ground to touching it; and the knees taking the fall
 *   newChild(x, y), stepChild(c, dt, wish)   a child with weight: poses melt, the head goes first, cloth and hair swing after. c.pose is for makeChild().
 */
import { type Face, type Foot, type Hand, type Held, type Pose, type Rig } from './child'
import { clamp, mix, smooth, wrap, SP, CP } from './kin/math'
export type Act = 'stand' | 'go' | 'leap' | 'land' | 'blow' | 'crouch' | 'draw' | 'reach' | 'sit' | 'perch' | 'wave' | 'laugh' | 'peer' | 'kneel' | 'take' | 'gaze' | 'wide' | 'dip' | 'start' | 'lean' | 'hush' | 'down' | 'skid' | 'stumble' | 'sat' | 'tug' | 'haul' | 'stamp'
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, unit = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const face = (o: Partial<Face> = {}): Face => ({ lid: 0.96, brow: 0.15, wry: 0.1, smile: 0.6, mouth: 0, gx: 0, gy: 0, ...o })
const hang = (s: number, f = 0.7, l = 5.3, u = 15.2): Hand => ({ at: [f, s * l, u], el: [-1, s * 0.6, 0], dir: [0.3, -s * 0.06, -1], palm: [0.15, -s, 0], open: 0.35 })
const foot = (s: number, f = 0, l = 2, out = 0.28): Foot => ({ at: [f, s * l, 1.9], pitch: 0, out, knee: [1, s * 0.15, 0] })
/** A foot that stands on its ball: the heel comes up by `p` radians, the ball stays where it was. */
const tip = (s: number, f: number, l: number, p: number, out = 0.2): Foot => { const [x, z] = turn(-2.2, 1.9, -p); return { at: [f + 2.2 + x, s * l, z], pitch: -p, out, knee: [1, s * 0.15, 0] } }
const turn = (x: number, z: number, p: number): [number, number] => [x * cos(p) - z * sin(p), x * sin(p) + z * cos(p)]
export const base = (): Rig => ({ hip: [0, 0, 19], turn: 0, roll: 0, lean: 0.02, bend: 0, side: 0, twist: 0, shrug: 0, head: [0, 0.05, 0], neck: 0.1, hands: [hang(-1), hang(1)], feet: [foot(-1), foot(1)], face: face(), sway: [0, 0], seat: 0 })

// ---------------------------------------------------------------------------------------------- going
/** A gait: ground in two steps; how long a foot is down (part of the round); where it comes down; its toes then; when the heel leaves; its toes at the end; how high it swings. */
interface Gait { S: number; T: number; X: number; heel: number; off: number; toe: number; lift: number }
const WALK: Gait = { S: 29, T: 0.6, X: 8.1, heel: 0.34, off: 0.36, toe: 0.86, lift: 1.7 }, RUN: Gait = { S: 54, T: 0.28, X: 7.4, heel: 0.1, off: 0.12, toe: 1.15, lift: 7 }
const part = (v: number) => smooth(clamp((v - 56) / 30, 0, 1))
const gaitOf = (v: number): Gait => { const k = part(v), a = clamp(0.42 + 0.58 * v / 46, 0.45, 1.16), b = clamp(0.55 + 0.45 * v / 95, 0.8, 1.5), o: any = {}; for (const q in WALK) o[q] = mix((WALK as any)[q] * (q === 'S' || q === 'X' ? a : q === 'heel' || q === 'toe' || q === 'lift' ? 0.3 + 0.7 * a : 1), (RUN as any)[q] * (q === 'S' || q === 'X' ? b : 1), k); return o }
export const strideOf = (v: number) => gaitOf(v).S
/** Where an ankle is: forward, up, toes. While the foot is down its heel, its sole and then its ball stand on one place of the ground, exactly: the foot turns about them. */
function ankle(ph: number, g: Gait): [number, number, number] {
  ph -= Math.floor(ph)
  const down = (q: number): [number, number, number] => { const x = g.X - g.S * q, a = 0.1 * Math.min(1, g.T / 0.6)
    if (q < a) { const p = g.heel * (1 - smooth(q / a)), [f, u] = turn(1.1, 1.9, p); return [x - 1.1 + f, u, p] }
    if (q > g.off) { const p = -g.toe * ((q - g.off) / (g.T - g.off)) ** 1.6, [f, u] = turn(-2.2, 1.9, p); return [x + 2.2 + f, u, p] }
    return [x, 1.9, 0] }
  if (ph <= g.T) return down(ph)
  const e = 1e-3, A = down(g.T), A1 = down(g.T - e), B = down(0), B1 = down(e), h = 1 - g.T, u = (ph - g.T) / h, u2 = u * u, u3 = u2 * u
  const H = (i: number, k0 = 1, k1 = 1) => (2 * u3 - 3 * u2 + 1) * A[i] + (u3 - 2 * u2 + u) * ((A[i] - A1[i]) / e) * h * k0 + (3 * u2 - 2 * u3) * B[i] + (u3 - u2) * ((B1[i] - B[i]) / e) * h * k1
  return [H(0, 0.7, 0.8), H(1, 0.5, 0.2) + g.lift * sin(Math.PI * u ** 0.75) ** 1.3, H(2, 0.35, 0.1) - (g.lift > 3 ? 0.35 : 0.1) * sin(Math.PI * Math.min(1, u * 1.5))]
}
/** How high the body flies between two steps of the run, px. */
const FLY = 2.2
export function goRig(ph: number, v = 46): Rig {
  const r = base(), g = gaitOf(v), k = part(v), big = clamp(g.S / mix(29, 54, k), 0.45, 1.12), a = ph * TAU, mid = (g.X / g.S) * TAU, c = cos(a - mid)
  // Walking, it is highest over the foot that stands. Running, it falls into the knee, and flies between the steps on the true curve of a throw.
  const w = (((ph % 0.5) + 0.5) % 0.5) / 0.5, D = g.T * 2, zw = 18.5 + 0.6 * big * cos(2 * (a - mid)), zr = w < D ? 18.4 - 1.35 * sin((Math.PI * w) / D) : 18.4 + FLY * 4 * ((w - D) / (1 - D)) * (1 - (w - D) / (1 - D))
  r.hip = [mix(0.3, 0.9, k), 0.42 * c, mix(zw, zr, k)]
  const s1 = -cos(a) * big // the right hip is in front when the right foot is
  r.turn = 0.16 * s1; r.roll = 0.05 * c; r.twist = -0.22 * s1 * (1 + 0.4 * k); r.side = -0.03 * c
  r.lean = mix(0.03 + 0.02 * big, 0.24, k); r.bend = 0.03 * k; r.neck = mix(0.05, 0.12, k)
  r.head = [0.09 * -cos(a - 0.7) * -1 * big, mix(0.05, 0.13, k) + 0.035 * cos(2 * (a - mid) - 0.7), 0.035 * cos(a - mid - 0.7)]
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, q = i ? ph : ph + 0.5, [f, u, p] = ankle(q, g)
    r.feet[i] = { at: [f, s * mix(1.45, 1.7, k), u], pitch: p, out: mix(0.12, 0.05, k), knee: [1, s * 0.08, 0] }
    // The arm goes against its leg, a little late; running, it is folded and drives.
    const y = q * TAU, m = -cos(y - 0.35) * big, d = -cos(y - 0.9) * big, on = m > 0 ? m : 0, n = m < 0 ? -m : 0
    const W: Hand = { at: [0.7 + m * 4.3, s * (5.2 - on * 0.9 + n * 0.3), 15.4 + on * 1.9 + n * 0.9], el: [-1, s * 0.4, -0.1], dir: [0.2 + d * 0.6, -s * 0.1, -1], palm: [0.1, -s, 0], open: 0.5 }
    // Running, the fist is thrown up before the chest and the elbow far behind the back, and it stays at the ends of its way longer than in the middle.
    const e = Math.sign(m) * Math.abs(m) ** 0.62, E = e > 0 ? e : 0, N = e < 0 ? -e : 0
    const Q: Hand = { at: [2.6 + E * 7.2 - N * 7.4, s * (4.9 - E * 1.5 + N * 0.9), 20 + E * 6.4 - N * 1.2], el: [-1 + E * 0.6, s * (0.5 + N * 0.2), -0.5 * E + 0.1 * N], dir: [0.55 + E * 0.25 - N * 0.4, -s * 0.2 * E, 0.2 + E * 0.9 - N * 1.1], palm: [0.1, -s, 0], open: 0.1 }
    r.hands[i] = melt(W, Q, k)
  }
  r.sway = [mix(-1.3 * big, -3.3, k) + 0.22 * cos(2 * a - 2), 0.4 * cos(a - 2.6)]
  r.face = face(k > 0.5 ? { smile: 0.95, mouth: 0.36, brow: 0.35 } : { smile: 0.7 })
  return r
}

// ---------------------------------------------------------------------------------------------- leaping
/** `u` 0: the last foot leaves the ground. 1: the first touches it. The game carries the child along its curve; this is what it does up there. */
export function leapRig(u: number): Rig {
  const r = base(), a = smooth(unit(u / 0.35)), b = smooth(unit((u - 0.55) / 0.45)), up = sin(Math.PI * unit(u))
  r.hip = [0.6, 0, 18.6]; r.lean = mix(0.2, 0.1, a) + 0.14 * b; r.bend = 0.05; r.twist = 0.16 * (1 - b); r.turn = -0.14 * (1 - b); r.neck = 0.06; r.head = [0, 0.12 - 0.3 * b, 0]; r.shrug = 0.5 * up
  // The right knee is thrown up and forward; the left leg stays behind and comes after; both reach for the stone.
  r.feet[1] = { at: [mix(5.4, 11.6, a) - 5 * b, 1.5, mix(6.5, 11.2, a) - 8.6 * b], pitch: mix(-0.2, 0.18, a) + 0.06 * b, out: 0.08, knee: [1, 0.1, 0.5] }
  r.feet[0] = { at: [mix(-6.4, -12, a) + 15.6 * b, -1.5, mix(3.2, 10.4, a) - 7.8 * b], pitch: -1.15 + 1.05 * b, out: 0.06, knee: [1, -0.1, 0] }
  // Arms out like wings.
  r.hands[0] = { at: [mix(5, 10.6, a) - 3 * b, -mix(5, 7.4, a) - 0.6 * b, mix(22, 20.8, a) + 0.6 * b], el: [-0.4, -1, -0.8], dir: [1, -0.5, -0.12], palm: [0.2, 0, -1], open: 0.8 }
  r.hands[1] = { at: [mix(-5, -8.8, a) + 10 * b, mix(5.4, 7.2, a) + 1.4 * b, mix(18, 29.5, a) - 6 * b], el: [-0.6, 1, -0.4], dir: [mix(-0.9, 0.4, b), 1, 0.1], palm: [0.2, 0, -1], open: 0.8 }
  r.sway = [-3 + 0.8 * b, 0]; r.face = face({ lid: 1.08, brow: 0.7, smile: 0.9, mouth: 0.5 }); return r
}
/** The knees take the fall, and it comes up again past where it stands and settles: a spring, `t` seconds after it touches. */
export function landRig(t: number): Rig {
  const r = base(), d = Math.exp(-t * 6.2) * cos(t * 10.5) * 1.15 * (1 - Math.exp(-t * 24)), k = Math.max(0, d)
  r.hip = [-0.6 * k, 0, 18.4 - 6.8 * k + 0.9 * Math.min(0, d)]; r.lean = 0.02 + 0.5 * k; r.bend = 0.12 * k; r.neck = 0.05; r.head = [0, 0.05 - 0.05 * k, 0]
  r.feet = [foot(-1, 0.6, 2.4, 0.2), foot(1, 2.6, 2.4, 0.2)]
  for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s, 0.7), { at: [1 - s, s * 8.6, 20.5], el: [-0.6, s, 0.2], dir: [0.4, s, -0.2], palm: [0.1, 0, -1], open: 0.85 } as Hand, unit(k * 1.6)) }
  r.sway = [0.8 * k, 0]; r.face = face({ smile: 0.8, lid: 1, brow: 0.4 }); return r
}

// ---------------------------------------------------------------------------------------------- forces
/** Heels in, the body behind them, the arms thrown on by what the body still has. `k` 0 to 1: how hard. */
export function skidRig(t: number, k = 1): Rig {
  const r = base(), w = sin(t * 23) * 0.35 * k; r.hip = [-3.4 * k, 0.3 * w, 19 - 4.3 * k]; r.lean = 0.02 - 0.3 * k; r.bend = 0.14 * k; r.neck = 0.14; r.head = [0, -0.02 + 0.1 * k, 0.05 * w]; r.shrug = 0.6 * k; r.twist = 0.12 * k; r.turn = 0.16 * k
  r.feet[1] = { at: [8.4 * k, 1.9, 2.3], pitch: 0.42 * k, out: 0.12, knee: [1, 0.12, 0.5] }; r.feet[0] = { at: [3.6 * k, -2.5, 2 + 0.1 * w], pitch: 0.2 * k, out: 0.3, knee: [1, -0.25, 0.5] }
  r.hands[0] = { at: [6.6 * k, -7.6 - 0.5 * w, 21.5 + 1.2 * w], el: [-0.5, -1, -0.5], dir: [0.9, -0.5, 0.25], palm: [0.4, 0, -1], open: 0.9 }; r.hands[1] = { at: [1.6 * k, 9.2 + 0.5 * w, 24.6 - 1.2 * w], el: [-0.6, 1, -0.4], dir: [0.4, 1, 0.2], palm: [0.2, 0, -1], open: 0.95 }
  r.sway = [3.4 * k, 0]; r.face = face({ lid: 1.08, brow: 0.7, smile: 0.55, mouth: 0.4 * k }); return r
}
/** Off its balance: thrown forward (`f` 1) or back (-1), to its right (`s`), it catches itself with a long step and both arms. `u` 0 the blow, 1 it stands again. */
export function stumbleRig(u: number, f: number, s: number): Rig {
  const r = base(), k = Math.sin(Math.PI * Math.min(1, unit(u) * 0.86 + 0.14)), w = sin(u * 15) * (1 - u), b = f < 0 ? -f : 0, o = f > 0 ? f : 0
  r.hip = [(3 * o - 3.2 * b) * k, 1.6 * s * k, 19 - 3.4 * k]; r.lean = 0.02 + (0.52 * o - 0.34 * b) * k; r.side = -0.24 * s * k + 0.06 * w; r.bend = (0.1 * o - 0.03 * b) * k; r.neck = 0.12 - 0.05 * o; r.head = [0.05 * w, (0.22 * o - 0.12 * b) * k, 0.07 * w]; r.shrug = 0.9 * k
  r.feet[0] = { at: [(8.2 * o - 1 * b) * k, -2 + 2.4 * s * k * (s < 0 ? 1 : 0), 1.9], pitch: 0.18 * b * k, out: 0.2, knee: [1, -0.15, 0.2] }
  const back = 7.6 * b - 5.4 * o, p = -(0.75 * o + 0.35 * b) * k; r.feet[1] = { at: [back * -k, 2.2 + 3.4 * Math.max(0, s) * k, 1.9 + 1.7 * -p], pitch: p, out: 0.3, knee: [1, 0.2, 0] }
  r.hands[0] = { at: [3 * o * k + 1.2 * w, -11.4, 23 + 3.4 * w + 2 * b], el: [-0.4, -1, -0.6], dir: [0.4, -1, 0.25 + 0.4 * w], palm: [0.2, 0, -1], open: 1 }; r.hands[1] = { at: [4.4 * o * k - 1.2 * w, 11.4, 24.5 - 3.4 * w + 2 * b], el: [-0.4, 1, -0.6], dir: [0.4, 1, 0.25 - 0.4 * w], palm: [0.2, 0, -1], open: 1 }
  // Two small quick steps, one with each foot, until it has its feet under it again.
  { const q = sin(u * Math.PI * 4) * (1 - u * 0.5); r.feet[0].at[2] += 2.6 * Math.max(0, q); r.feet[1].at[2] += 2.6 * Math.max(0, -q); r.feet[0].at[0] += 1.6 * Math.max(0, q) * (o - b); r.feet[1].at[0] += 1.6 * Math.max(0, -q) * (o - b) }
  r.hands = [melt(hang(-1), r.hands[0], k), melt(hang(1), r.hands[1], k)]; r.sway = [(3 * o - 3 * b) * k, 0]; r.face = face({ lid: 1.12, brow: 0.8, smile: 0.35, mouth: 0.55 * k }); return r
}
/** It has pulled, the other one has let go, and there it sits: down on its behind, the legs in the air for a moment, both hands behind it. Then it has to laugh. */
export function satRig(t: number): Rig {
  const r = base(), d = smooth(unit(t / 0.2)), hop = Math.max(0, sin(Math.PI * unit((t - 0.2) / 0.16))) * 1.3, up = d * (1 - smooth(unit((t - 0.24) / 0.2))), l = smooth(unit((t - 0.32) / 0.16)), h = Math.abs(sin(t * 9)) * l
  r.hip = [-3.4 * d, 0, mix(19, 2.9, d) + hop]; r.lean = -0.34 * d + 0.14 * l; r.bend = 0.12 * d; r.neck = 0.16; r.head = [0.05 * l, 0.02 - 0.2 * up + 0.22 * l, 0.06 * l]; r.seat = d; r.shrug = 0.9 * up + 0.5 * h
  r.feet[0] = { at: [mix(0, 10.4, d), -3.2, 1.9 + 5.4 * up], pitch: 0.9 * d, out: 0.25, knee: [0.4, -0.3, 1] }; r.feet[1] = { at: [mix(0, 9, d), 3, 1.9 + 3.6 * up], pitch: 0.7 * d, out: 0.3, knee: [0.5, 0.3, 1] }
  for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s), { at: [-8, s * 6.6, 1.6 + 4 * up], el: [-1, s * 0.5, 0.3], dir: [-0.7, s * 0.5, -0.3], palm: [0, 0, -1], open: 0.9 } as Hand, d) }
  r.sway = [2 * up, 0]; r.face = face({ lid: mix(1.12, 0.3, l), brow: 0.8, smile: mix(0.3, 1, l), mouth: mix(0.6, 0.75, l) }); return r
}
/** Something in both hands that somebody else has too: heels in, the whole child hangs back on it. `ph`: the steps it makes backwards. */
export function tugRig(t: number, ph: number, k = 1): Rig {
  const r = base(), a = ph * TAU, w = sin(t * 17) * 0.22 * k; r.hip = [-3.4 * k, 0.4 * sin(a), 15.4 - 1.6 * k + w * 0.6]; r.lean = 0.02 - 0.3 * k + 0.02 * w; r.bend = 0.2 * k; r.neck = 0.2; r.head = [0.04 * w, 0.06, 0.08 + 0.05 * w]; r.shrug = 0.7 * k; r.twist = 0.06 * sin(t * 3)
  r.feet[1] = { at: [5.6 - 2.6 * Math.max(0, sin(a)), 2.4, 1.9 + 1.7 * Math.max(0, cos(a))], pitch: 0.28 * k, out: 0.2, knee: [1, 0.2, 0.4] }; r.feet[0] = { at: [2.6 - 2.6 * Math.max(0, -sin(a)), -2.7, 1.9 + 1.7 * Math.max(0, -cos(a))], pitch: 0.16 * k, out: 0.3, knee: [1, -0.3, 0.4] }
  for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [9, s * 1.6, 15.5], el: [-0.5, s, -0.5], dir: [1, -s * 0.2, -0.1], palm: [0, -s, 0.2], open: 0.1 } }
  r.sway = [2 * k, 0]; r.face = face({ lid: 0.55, brow: -0.1, wry: 0.5, smile: 0.5, mouth: 0.18 }); return r
}
/** Something heavy that comes along: it stands before it with a bent back, both hands low on the rim, and goes backwards or sideways. `ph`: its steps; `k`: how hard it pulls; `low`: how low the rim is, px. */
export function haulRig(t: number, ph: number, k = 1, low = 8): Rig {
  const r = base(), a = ph * TAU, w = sin(t * 15) * 0.2 * k, d = clamp((17 - low) / 9, 0, 1), up = Math.max(0, sin(a)), dn = Math.max(0, -sin(a))
  r.hip = [mix(-3, -3.4, k) - 0.8 * d, 0.5 * cos(a), mix(17, 12.4, d) - 0.8 * k + 0.4 * Math.abs(cos(a)) + w * 0.4]; r.lean = mix(0.2, 0.86, d) - 0.16 * k + 0.02 * w; r.bend = 0.16 * d; r.neck = 0.16 - 0.3 * d; r.head = [0.05 * sin(a) + 0.03 * w, 0.02 + 0.16 * d, 0.06 * sin(a)]; r.shrug = 0.5 * k; r.twist = 0.07 * sin(a); r.roll = 0.05 * cos(a)
  r.feet[1] = { at: [2.8 - 4.4 * cos(a), 2.8, 1.9 + 2.4 * up], pitch: 0.2 * k - 0.35 * up, out: 0.3, knee: [1, 0.35, 0.5] }; r.feet[0] = { at: [2.8 + 4.4 * cos(a), -2.8, 1.9 + 2.4 * dn], pitch: 0.2 * k - 0.35 * dn, out: 0.3, knee: [1, -0.35, 0.5] }
  for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [9, s * 2.6, low], el: [-0.4, s, 0.1], dir: [0.8, -s * 0.3, -0.5], palm: [0, -s, 0.2], open: 0.2 } }
  r.sway = [1.4 * k, 0]; r.face = face({ lid: 0.6, brow: 0, wry: 0.5, smile: 0.35, mouth: 0.2 * k, gy: 0.3 }); return r
}
/** Running over something small, it bends and has it: down in a tenth of a second, and slower up again. `s`: how long it still lasts, of 0.36 s. `k`: how far down the right hand is. */
const bow = (s: number) => { const u = unit(1 - s / 0.36); return s <= 0 ? 0 : u < 0.3 ? sin((Math.PI / 2) * (u / 0.3)) : cos((Math.PI / 2) * ((u - 0.3) / 0.7)) ** 1.2 }
function stooped(r: Rig, k: number) { r.lean += 0.62 * k; r.bend += 0.14 * k; r.hip = [r.hip[0] - 1.6 * k, r.hip[1] + 0.6 * k, r.hip[2] - 5.6 * k]; r.side += 0.2 * k; r.head = [r.head[0], r.head[1] - 0.12 * k, r.head[2]]; r.hands[1] = melt(r.hands[1], { at: [7.6, 3.6, 4.4], el: [-0.4, 1, 0.2], dir: [0.6, -0.2, -0.8], palm: [0.4, -0.3, 0.6], open: 0.45 } as Hand, k); r.hands[0] = melt(r.hands[0], { at: [-5.4, -7.6, 18.5], el: [-0.5, -1, 0.2], dir: [-0.7, -0.6, 0.2], palm: [0, 0, -1], open: 0.8 } as Hand, k) }
/** What the pushing legs do to a body that runs: it lies into the push, leans into a bend, sits low when it starts, and wades with its arms held up. Forces in weights of the child: 1 is as much as it weighs. */
function forced(r: Rig, f: number, s: number, wade: number) {
  const a = clamp(f, -0.9, 1.35), up = a > 0 ? a : 0; r.lean += a > 0 ? 0.34 * a : 0.3 * a; r.hip = [r.hip[0] + 1.6 * a, r.hip[1] + 1.1 * clamp(s, -1, 1), r.hip[2] - 1.5 * up]; r.neck -= 0.07 * up; r.head = [r.head[0], r.head[1] + 0.13 * up, r.head[2] - 0.1 * clamp(s, -1, 1)]
  r.side -= 0.2 * clamp(s, -1.1, 1.1); r.roll += 0.08 * clamp(s, -1, 1); r.sway = [r.sway[0] - 1.6 * a, r.sway[1] - 1.5 * clamp(s, -1, 1)]
  if (wade > 0) for (const i of [0, 1]) { const q = i ? 1 : -1; r.hands[i] = melt(r.hands[i], { at: [r.hands[i].at[0] * 0.5 + 1, q * 9.4, 25.4 + r.hands[i].at[0] * 0.25], el: [-0.5, q, -0.5], dir: [0.4, q, 0.15], palm: [0.1, 0, -1], open: 0.8 }, 0.75 * wade); r.feet[i] = { ...r.feet[i], at: [r.feet[i].at[0], r.feet[i].at[1], 1.9 + (r.feet[i].at[2] - 1.9) * (1 + 0.5 * wade)] } }
}

// ---------------------------------------------------------------------------------------------- staying
export function childOf(act: Act, t = 0): Rig {
  if (act === 'go') return goRig(t / 0.62); if (act === 'leap') return leapRig(t / 0.5); if (act === 'land') return landRig(t)
  const r = base(), br = sin(t * 1.9), slow = sin(t * 0.6), [L] = r.hands
  r.shrug = br * 0.14; r.bend = br * 0.01
  // The weight is on one leg; the other rests with its knee let go.
  const ease = (k = 1) => { r.hip = [-0.2, -0.85 * k + slow * 0.08, 19.05]; r.roll = -0.1 * k; r.side = 0.07 * k; r.head[2] = -0.05 * k; r.feet[0] = foot(-1, -0.4, 1.7, 0.15); r.feet[1] = { ...foot(1, 1.5, 2.9, 0.5), knee: [1, 0.4, 0] } }
  if (act === 'stand') { // A thumb under the strap, chin up; now and then it goes up on its toes to see farther.
    ease(); const q = t % 9, up = smooth(unit((q - 5.6) / 0.35)) * (1 - smooth(unit((q - 7.4) / 0.4)))
    r.head = [0.16 * slow, 0.09 + 0.05 * up, -0.06]; L.at = [-0.7, -6.1, 15.9]; L.el = [-1, -1, 0]; r.hands[1] = { at: [3.1, 3, 24.6], el: [-0.85, 0.85, -0.75], dir: [0.05, -0.62, 0.8], palm: [-1, 0, 0], open: 0.05 }
    if (up > 0) { const p = 0.55 * up; r.feet = [tip(-1, -0.4, 1.7, p), tip(1, 1.2, 2.4, p * 0.9, 0.35)]; r.hip[2] += 1.25 * up; r.hands[1].at[2] += 1.25 * up; L.at = [-0.7 - 0.6 * up, -6.1 - 0.9 * up, 15.9 + 2 * up] }
  } else if (act === 'wave') { // With the whole arm, and the rest of the child goes with it.
    const w = sin(t * 8.4); ease(-0.5); r.side = -0.07 - 0.05 * w; r.head = [0.05, 0.1, 0.1 + 0.04 * w]; r.shrug = 0.3; r.feet = [foot(-1, 0, 2.2), foot(1, 0.8, 2.2)]
    r.hands[1] = { at: [-0.8, 10.6 + w * 1.7, 36.6 - Math.abs(w) * 0.6], el: [-0.2, 1, -0.7], dir: [0.05, 0.3 + w * 0.45, 1], palm: [1, 0, 0.1], open: 1 }; L.at = [-0.6, -6, 16.8]; r.face = face({ smile: 1, mouth: 0.5, brow: 0.7 })
  } else if (act === 'peer') { // A hand over the eyes.
    ease(0.7); const p = 0.4; r.feet = [tip(-1, -0.6, 1.8, p), tip(1, 1.6, 2.2, p)]; r.hip[2] = 19.9; r.lean = 0.09; r.neck = 0.16; r.head = [0.22 * slow, 0.07, 0]
    r.hands[1] = { at: [3.4, 4.6, 38.2], el: [0, 1, 0.1], dir: [0.35, -1, 0.05], palm: [-0.2, 0, -1], open: 0.25 }; L.at = [-1.6, -5.8, 17.2]; r.face = face({ lid: 0.8, smile: 0.62, brow: 0 })
  } else if (act === 'stamp') { // One boot after the other, on the earth round something small. It looks where it steps.
    const q = sin(t * 16.4), a = Math.max(0, q), b = Math.max(0, -q); r.hip = [0.2, 0.5 * q, 18.9 - 0.5 * (1 - Math.abs(q))]; r.lean = 0.2; r.neck = 0.14; r.head = [0.1, -0.22, 0.05 * q]; r.side = 0.06 * q
    r.feet = [{ at: [1.4 + 0.8 * a, -2.3, 1.9 + 4.6 * a], pitch: -0.2 * a, out: 0.15, knee: [1, -0.1, 0.4] }, { at: [1.4 + 0.8 * b, 2.3, 1.9 + 4.6 * b], pitch: -0.2 * b, out: 0.15, knee: [1, 0.1, 0.4] }]
    r.hands[0] = { at: [1, -7.4, 17.4 + b], el: [-0.7, -1, 0], dir: [0.5, -0.6, -0.6], palm: [0, 0.4, -1], open: 0.5 }; r.hands[1] = { at: [1, 7.4, 17.4 + a], el: [-0.7, 1, 0], dir: [0.5, 0.6, -0.6], palm: [0, -0.4, -1], open: 0.5 }; r.face = face({ smile: 0.8, brow: 0.4, gy: 0.7 })
  } else if (act === 'laugh') { // It bends her double or him, whoever it is, and then throws the head back.
    const h = Math.abs(sin(t * 9.6)), b = smooth(0.5 + 0.7 * sin(t * 2.5 + 0.6))
    r.hip = [-0.9 + b, 0, 17.7 - h * 0.7]; r.lean = 0.5 - 0.62 * b; r.bend = 0.16 - 0.2 * b; r.neck = 0.1 - 0.12 * b; r.head = [0.04, -0.06 + 0.32 * b, 0.12 * b]; r.shrug = 0.4 + h * 0.5; r.feet = [foot(-1, -0.8, 2.2, 0.3), foot(1, 1.2, 2.3, 0.35)]
    r.hands[0] = { at: [mix(5.2, 3, b), -0.6, mix(17.6, 19.8, b) + h * 0.3], el: [-0.2, -1, -0.2], dir: [0.1, 1, 0], palm: [-1, 0, 0], open: 0.5 }; r.hands[1] = { at: [mix(6, 1.6, b), mix(2.6, 6.8, b), mix(13, 19.4, b)], el: [-0.5, 1, 0], dir: [mix(0.4, 0.6, b), mix(-0.3, 0.5, b), -0.8], palm: [-0.3, -0.6, -0.4], open: 0.7 }
    r.face = { lid: 0.08, brow: 0.8, wry: 0, smile: 1, mouth: 0.8 + h * 0.2, gx: 0, gy: 0 }
  } else if (act === 'blow') { // A dandelion clock: air in, a long breath out, and then watching where they go.
    const inn = smooth(unit(t / 0.55)), u = smooth(unit((t - 0.62) / 0.16)) * (1 - smooth(unit((t - 1.7) / 0.3))), after = smooth(unit((t - 1.8) / 0.5)), full = inn * (1 - smooth(unit((t - 0.62) / 0.9)))
    r.hip = [-0.3 + 0.5 * u, 0, 18.7]; r.lean = 0.04 - 0.1 * full + 0.2 * u; r.bend = -0.06 * full + 0.06 * u; r.neck = 0.1 + 0.12 * u; r.head = [0.12 * after, 0.1 + 0.08 * full - 0.12 * u + 0.12 * after, 0]; r.shrug = 0.7 * full - 0.3 * u; r.feet = [foot(-1, -2.2, 1.9, 0.2), foot(1, 2, 2, 0.18)]
    r.hands[1] = { at: [5.1 + 0.4 * u, 1.4 + after * 1.2, 25.7 - 5.4 * after], el: [-0.3, 1, -0.9], dir: [0.5, -0.6, 0.6], palm: [-0.6, -1, 0], open: 0.08 }; L.at = [-0.2, -5.2, 16.2]
    r.face = face({ lid: 0.72 + 0.36 * after, brow: 0.3 + 0.4 * after, smile: 0.7 * after, mouth: u > 0.3 || full > 0.4 ? -1 : 0, gy: -0.6 * after })
  } else if (act === 'crouch' || act === 'draw') { // On its heels, light, nose close to what there is to see.
    r.hip = [-2.4, 0, 6.8 + br * 0.08]; r.lean = 0.5; r.bend = 0.12; r.neck = 0.16; r.head = [0.1 * slow, -0.2, 0.1 + 0.04 * slow]
    r.feet[0] = { ...foot(-1, 0.6, 2.4, 0.2), knee: [0.75, -0.42, 0.85] }; r.feet[1] = { ...tip(1, -2.6, 2.2, 0.62, 0.25), knee: [0.95, 0.36, 0.3] }
    r.hands[0] = { at: [6.2, -2.8, 9.4], el: [-0.3, -1, -0.2], dir: [0.7, 0.5, -0.5], palm: [0, 0, -1], open: 0.4 }; r.hands[1] = { at: [7.6 + 0.3 * slow, 2.8, 3.6], el: [-0.4, 1, 0.2], dir: [0.8, -0.2, -0.6], palm: [0, -0.4, -1], open: 0.55 }; r.face = face({ brow: 0.35, smile: 0.25, gy: 0.7 })
    if (act === 'draw') { const w = sin(t * 5.3), v = sin(t * 3.1 + 1); r.lean = 0.4; r.head[1] = -0.26; r.hands[0] = { at: [7.2, -1.8, 12.8], el: [-0.4, -1, -0.5], dir: [0.8, 0.6, 0], palm: [0, 0, 1], open: 0.5 }; r.hands[1] = { at: [7.4 + v * 0.3, 2.4 + w * 0.4, 14.2], el: [-0.4, 1, -0.4], dir: [0.75, -0.7, -0.1], palm: [0, -0.4, -1], open: 0.05 }; r.face.wry = 0.7 }
  } else if (act === 'reach') { // As long as it can make itself, and a little longer.
    const e = 0.5 + 0.5 * sin(t * 2.6), p = 0.62 + 0.14 * e; r.feet = [tip(-1, -0.9, 1.7, p), tip(1, 0.8, 1.7, p + 0.05)]; r.hip = [0.5, 0.5, 20.4 + 0.35 * e]; r.roll = 0.18; r.side = -0.27; r.lean = 0.02; r.neck = 0; r.head = [0.12, 0.36, -0.3]; r.shrug = 2.5
    r.hands[1] = { at: [-1.8, 5.4, 47 + 0.7 * e], el: [-0.6, 1, 0], dir: [0.1, 0.05, 1], palm: [1, 0, 0], open: 0.5 + 0.4 * e }; r.hands[0] = { at: [-2.4, -6.8, 18.6], el: [-0.6, -1, 0], dir: [-0.2, -0.8, -0.6], palm: [0, 0, -1], open: 0.8 }; r.face = face({ smile: 0.2, wry: 0.5, brow: 0.5, gy: -0.8 })
  } else if (act === 'sit') { // In the grass: one knee up for an arm to lie on, a hand behind it, the other leg let go.
    r.hip = [-2.8, 0, 2.7]; r.lean = -0.16 + br * 0.008; r.bend = 0.02; r.neck = 0.16; r.head = [0.25 * slow, 0.12, 0.05]; r.seat = 1
    r.feet[0] = { at: [6.2, -2.4, 1.9], pitch: 0, out: 0.12, knee: [0.5, -0.12, 1] }; r.feet[1] = { at: [11.4, 3.4, 1.7], pitch: 0.95 + 0.12 * sin(t * 2.2), out: 0.35, knee: [0.4, 0.5, 1] }
    r.hands[0] = { at: [3.8, -2.7, 11.6], el: [-0.4, -1, -0.2], dir: [0.8, 0.3, -0.5], palm: [0, 0, -1], open: 0.35 }; r.hands[1] = { at: [-7.6, 4.2, 1.4], el: [-1, 0.4, 0.3], dir: [-0.8, 0.5, -0.15], palm: [0, 0, -1], open: 0.8 }; r.face = face({ smile: 0.6, brow: 0.2, gy: -0.3 })
  } else if (act === 'kneel') { // One knee in the grass, an arm on the other: to be as low as he is.
    r.hip = [-1.6, 0, 9.7 + br * 0.06]; r.lean = 0.16; r.bend = 0.05; r.neck = 0.12; r.head = [0.12 * slow, 0.03, 0.06]
    r.feet[0] = { at: [4.6, -2.3, 1.9], pitch: 0, out: 0.15, knee: [1, -0.15, 0.6] }; r.feet[1] = { at: [-8.4, 2, 3.3], pitch: -1.25, out: 0.1, knee: [0.8, 0.12, -1] }
    r.hands[0] = { at: [6.2, -2.5, 12], el: [-0.4, -1, -0.2], dir: [0.8, 0.35, -0.4], palm: [0, 0, -1], open: 0.4 }; r.hands[1] = { at: [2.4, 5.4, 10.4], el: [-1, 0.8, 0], dir: [0.7, -0.2, -0.7], palm: [0, -0.4, -1], open: 0.4 }; r.face = face({ brow: 0.35, smile: 0.7, gy: 0.2 })
  } else if (act === 'take') { // Both hands go out for it, and the feet nearly forget to come along.
    const o = smooth(unit(t / 0.5)); r.hip = [0.6 * o, 0, 18.9]; r.lean = 0.04 + 0.1 * o; r.neck = 0.1; r.head = [0, 0.1, 0.08]; r.shrug = 0.3 * o; r.feet = [foot(-1, -1.6, 1.8, 0.2), foot(1, 1.6, 2.1, 0.2)]
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s), { at: [9.4 + 0.2 * br, s * 2.3 + 0.5, 22.4], el: [-0.5, s, -0.7], dir: [1, -s * 0.25, 0.15], palm: [0, -s * 0.35, 1], open: 0.75 } as Hand, o) } r.face = face({ lid: 1.06, brow: 0.7, smile: 0.9, mouth: 0.25 })
  } else if (act === 'gaze') { // Something high: the head goes far back, the hands are forgotten.
    ease(0.6); r.lean = -0.07; r.bend = -0.05; r.neck = -0.06; r.head = [0.2 * slow, 0.36 + 0.03 * slow, 0.05]; L.at = [-1.4, -5.8, 15.6]; r.hands[1] = { at: [-0.6, 6, 15.8], el: [-1, 0.6, 0], dir: [0.1, 0, -1], palm: [0.2, -1, 0], open: 0.55 }; r.face = face({ lid: 1.08, brow: 0.6, smile: 0.6, gy: -0.7 })
  } else if (act === 'wide') { // At a brink: it has stopped short, and holds itself up with both arms until it stands.
    const k = Math.exp(-t * 0.9), w = sin(t * 7) * k, v = cos(t * 7) * k; r.feet = [foot(-1, -1.2, 1.9, 0.3), tip(1, 0.7, 1.9, 0.16 + 0.14 * v, 0.24)]; r.hip = [-1.3 - 0.5 * v, 0.5 * w, 18.3]; r.roll = 0.05 * w; r.lean = -0.13 + 0.09 * v; r.side = -0.13 * w; r.neck = 0.14; r.head = [0, -0.1 - 0.04 * v, 0.06 * w]; r.shrug = 0.6
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [1.4 + 0.7 * v, s * 15.6, 27.6 + s * w * 3.6 + 0.8 * v], el: [-0.5, s * 0.3, -1], dir: [0.15, s, 0.12 + s * w * 0.3], palm: [0.1, 0, -1], open: 1 } } r.face = face({ lid: 1.08, brow: 0.75, smile: 0.15, mouth: 0.4, gy: 0.6 })
  } else if (act === 'start') { // Something has shot past the boots: one hop back, arms up, and then it sees what it was.
    const k = smooth(unit(t / 0.09)) * (1 - smooth(unit((t - 0.62) / 0.3))), h = Math.max(0, sin(Math.PI * unit(t / 0.3))); r.hip = [-2.4 * k, 0, 18.7 + 3.4 * h - 0.6 * k]; r.lean = -0.16 * k; r.neck = 0.12; r.head = [0, -0.16 * k, 0]; r.shrug = 1.1 * k; r.feet = [{ ...foot(-1, -2.2 * k, 2.2, 0.3), at: [-2.6 * k, -2.2 - 0.5 * k, 1.9 + 4 * h] }, { ...foot(1, 0, 2.2, 0.3), at: [-1.2 * k, 2.2 + 0.6 * k, 1.9 + 5.2 * h] }]
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s), { at: [1.2, s * 10.6, 26.5 + 2 * h], el: [-0.6, s, -0.6], dir: [0.4, s * 0.7, 0.7], palm: [0.9, 0, 0.2], open: 1 } as Hand, k) } r.face = face({ lid: 1.1, brow: 0.85, smile: 0.25 + 0.5 * (1 - k), mouth: 0.75 * k, gy: 0.7 })
  } else if (act === 'lean') { // What has it got there? Hands on the knees, nose forward.
    const o = smooth(unit(t / 0.4)); r.hip = [-1.8 * o, 0, 18.2]; r.lean = 0.5 * o; r.bend = 0.1 * o; r.neck = 0.18; r.head = [0.04 * slow, 0.16 * o, 0.12 * o]; r.feet = [foot(-1, -0.8, 2.3, 0.3), foot(1, 1, 2.3, 0.3)]
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s), { at: [4.6, s * 3.6, 12.6], el: [-0.6, s, 0], dir: [0.5, -s * 0.2, -0.8], palm: [-0.6, 0, -0.6], open: 0.6 } as Hand, o) } r.face = face({ lid: 1.08, brow: 0.7, smile: 0.7, mouth: 0.15, gy: 0.35 })
  } else if (act === 'hush') { // A hand before the mouth: it must not laugh now.
    const o = smooth(unit(t / 0.3)), h = Math.abs(sin(t * 8.5)) * o; ease(0.6 * o); r.lean = 0.03; r.shrug = 0.5 * h; r.hip[2] -= 0.35 * h; r.head = [0.05, -0.05 * o, 0.08 * o]; L.at = [1.5, -4.2, 18.4]; L.el = [-0.6, -1, 0]
    r.hands[1] = melt(hang(1), { at: [5.4, 1.9, 29.2 - 0.3 * h], el: [-0.2, 1, -0.9], dir: [-0.1, -0.85, 0.5], palm: [-1, 0, 0.1], open: 0.35 } as Hand, o); r.face = face({ lid: 0.62, brow: 0.75, smile: 1, mouth: 0 })
  } else if (act === 'down') { // Down at the hole; and up again, at the one who does not know.
    ease(); const u = smooth(unit((t - 0.95) / 0.3)); r.neck = mix(0.3, 0.1, u); r.head = [mix(0.12, 0.02, u), mix(-0.34, 0.08, u), mix(0.05, 0.16, u)]; r.lean = mix(0.12, 0.02, u); L.at = [-0.7, -6.1, 15.9]; L.el = [-1, -1, 0]; r.face = face({ lid: mix(0.8, 1.06, u), brow: mix(0.2, 0.75, u), smile: mix(0.3, 0.75, u), gy: mix(0.9, 0, u) })
  } else if (act === 'dip') { // One boot into the water, just so, and out again; it takes a second and a half.
    const o = smooth(unit(t / 0.38)) * (1 - smooth(unit((t - 0.95) / 0.42))), w = sin(t * 9) * o; r.hip = [-1.5 * o, -1.2 * o, 18.9 - 1.1 * o]; r.roll = -0.09 * o; r.lean = 0.02 - 0.1 * o; r.bend = 0.06 * o; r.neck = 0.14; r.head = [0.05 * w, -0.14 * o, 0.05]; r.feet = [foot(-1, -0.9, 1.7, 0.25), { at: [8.6 * o, 1.7, 1.9 - 1.2 * o + 3 * sin(Math.PI * o) * (t < 0.6 ? 0.7 : 0.9)], pitch: -0.3 * o, out: 0.1, knee: [1, 0.05, 0.4] }]
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(hang(s), { at: [-0.4, s * 10.8, 20.6 - s * w], el: [-0.7, s, -0.4], dir: [0.1, s, -0.35], palm: [0.1, 0, -1], open: 0.9 } as Hand, o) } r.face = face({ brow: 0.5, smile: 0.7, mouth: 0.15 * o, gy: 0.7 })
  } else if (act === 'perch') { // On a step or a stone (its top 8 px high), heels swinging.
    const w = sin(t * 3); r.hip = [-1.2, 0, 10.2]; r.lean = 0.06; r.bend = 0.06; r.neck = 0.12; r.head = [0.15 * slow, 0.05, 0.05]; r.seat = 1
    r.feet[0] = { at: [6.4 + w * 1.4, -1.8, 2.6 + 0.3 * w], pitch: 0.15 + 0.2 * w, out: 0.1, knee: [1, -0.1, 0.9] }; r.feet[1] = { at: [6.4 - w * 1.4, 1.8, 2.6 - 0.3 * w], pitch: 0.15 - 0.2 * w, out: 0.1, knee: [1, 0.1, 0.9] }
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [0.6, s * 4.6, 9.6], el: [-0.8, s, 0], dir: [0.8, s * 0.2, -0.5], palm: [0, 0, -1], open: 0.3 } } r.face = face({ smile: 0.6 })
  }
  return r
}

/** From one pose to another: every number goes its own straight way. */
export function melt<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return mix(a, b as any, t) as any
  if (Array.isArray(a)) return a.map((v, i) => melt(v, (b as any)[i], t)) as any
  const o: any = {}; for (const k in a) o[k] = melt((a as any)[k], (b as any)[k], t); return o
}

export interface Wish {
  act?: Act
  /** Where the game has put the child in this step. Its speed, its steps and its cloth follow from that. */ x: number; y: number
  /** In the air: how far along its leap, 0 to 1. */ air?: number
  /** The way it looks when it stands. */ yaw?: number; look?: { x: number; y: number } | null; wind?: number; hold?: Held
  /** What the right hand, or both of them, keep all the time: a stick with a ribbon, a hat. */ grip?: Grip
  /** The child is a body that forces move (sim/world.ts). Then its poses come from them. */ force?: Force
  /** What its hands do besides (sim/things.ts). */ arm?: Arm | null
}
/** `to`: the place that a hand holds, ground px from the child, and how high; `both` hands. `carry`: a light thing in the right hand: before the chest, high over the head, or a stalk before the face. `wind` 0 to 1: that arm is drawn back for a throw; `fling`: s since the finger let go, the arm comes forward (fastest after 0.05). `tug`: both hang on one thing; it looks there. `haul`: something heavy comes along in both hands, 0 to 1 how hard. */
export interface Arm { to?: [number, number, number]; both?: boolean; carry?: 'low' | 'high' | 'stalk' | null; fling?: number; wind?: number; tug?: number; haul?: number }
/** Speeds and pushes on the ground (px/s, px/s2), as the world reckons them. */
export interface Force { vx: number; vy: number; px: number; py: number; wx: number; wy: number; skid: number; stumble: number; hitX: number; hitY: number; brink: number; wade: number; sat?: number; stoop?: number }
const WEIGHT = 324, SLANT = 0.6
export type Grip = 'stick' | 'hat' | null
export interface Child { x: number; y: number; yaw: number; t: number; actT: number; phase: number; v: number; act: Act; from: Rig | null; blend: number; blink: number; head: number; sw: number[]; dip: number[]; rig: Rig; pose: Pose; dice: number; side: number; grip: Grip; has: number; /** 0 the left hand has it, 1 the right */ hand: number; /** what the legs do, forward and to its right, in its own weight */ pull: [number, number]; fell: number; /** how far its hands have gone over to what they hold, for each; where they hold; and the same for what is carried */ arms: [number, number]; armTo: [number, number, number]; lift: number; high: number }
export const newChild = (x = 0, y = 0, yaw = 1.2): Child => { const rig = childOf('stand'); return { x, y, yaw, t: 0, actT: 0, phase: 0, v: 0, act: 'stand', from: null, blend: 1, blink: 2, head: 0, sw: [0, 0, 0, 0], dip: [0, 0], rig, pose: { yaw, rig, t: 0, wind: 0.6 }, dice: 11, side: 1, grip: null, has: 0, hand: 1, pull: [0, 0], fell: 0, arms: [0, 0], armTo: [0, 0, 0], lift: 0, high: 0 } }
/** Ground that a step must cover when it goes to us or away: the camera looks down on it, so a px on the picture is more of it. */
export const DEEP = 0.47
/** How fast the picture of a child goes that way when it goes at `v`: up and down the picture a px is more ground than sideways, and there it hurries a little. */
export const pace = (v: number, dx: number, dy: number) => { const d = Math.hypot(dx, dy) || 1, y = Math.abs(dy) / d, g = Math.hypot(dx / d, dy / d / DEEP); return (v * (1 + (v > 70 ? 0.7 : 0.45) * y)) / g }
/** The same pose with its right and its left changed. */
const other = (r: Rig): Rig => { const h = (q: Hand): Hand => ({ ...q, at: [q.at[0], -q.at[1], q.at[2]], el: [q.el[0], -q.el[1], q.el[2]], dir: [q.dir[0], -q.dir[1], q.dir[2]], palm: [q.palm[0], -q.palm[1], q.palm[2]] }), f = (q: Foot): Foot => ({ ...q, at: [q.at[0], -q.at[1], q.at[2]], knee: [q.knee[0], -q.knee[1], q.knee[2]] }); return { ...r, hip: [r.hip[0], -r.hip[1], r.hip[2]], turn: -r.turn, roll: -r.roll, side: -r.side, twist: -r.twist, head: [-r.head[0], r.head[1], -r.head[2]], hands: [h(r.hands[1]), h(r.hands[0])], feet: [f(r.feet[1]), f(r.feet[0])], sway: [r.sway[0], -r.sway[1]] } }
/** Where the palm of a hand is on the picture, from the ground under the child. */
export const palmAt = (m: Child, i = m.grip === 'stick' ? -1 : 1): [number, number] => { if (i < 0) { const a = palmAt(m, 0), b = palmAt(m, 1); return [mix(a[0], b[0], m.hand), mix(a[1], b[1], m.hand)] } return onePalm(m, i) }
const onePalm = (m: Child, i: number): [number, number] => { const h = m.rig.hands[i], [f, l, u] = [0, 1, 2].map((k) => h.at[k] + h.dir[k] * 1.5), c = cos(m.yaw), s = sin(m.yaw); return [f * c - l * s, (f * s + l * c) * SP - u * CP] }
const TAKES: Partial<Record<Act, number>> = { go: 0.18, leap: 0.1, land: 0.05, crouch: 0.42, draw: 0.45, skid: 0.1, stumble: 0.07, sat: 0.1, tug: 0.16, haul: 0.2, sit: 0.6, perch: 0.55, reach: 0.4, laugh: 0.3, wave: 0.28, blow: 0.2, stand: 0.32, kneel: 0.4, take: 0.3, gaze: 0.7, wide: 0.16, dip: 0.12, start: 0.05, lean: 0.2, hush: 0.2, down: 0.25 }
/** The hands go to what they hold. The feet do not know of it: a child can run and haul, or wade and carry. */
function armed(m: Child, r: Rig, dt: number, a: Arm, low0 = 0) {
  const c = cos(m.yaw), s = sin(m.yaw), throws = a.fling !== undefined || (a.wind ?? 0) > 0, carry = !!a.carry || throws; m.lift = clamp(m.lift + (carry ? dt : -dt) * 5.5, 0, 1); m.high += ((a.carry === 'high' ? 1 : 0) - m.high) * Math.min(1, dt * 8)
  if (a.to) { const q = Math.min(1, dt * (a.both ? 40 : 22)), n = m.arms[0] + m.arms[1] < 0.05 ? 1 : q; for (const i of [0, 1, 2]) m.armTo[i] += (a.to[i] - m.armTo[i]) * n }
  // Ground of the world to ground of the child: up and down the picture they are measured differently.
  const X = m.armTo[0], Y = (m.armTo[1] * SLANT) / SP, f = X * c + Y * s, l = Y * c - X * s, right = carry ? 0 : m.arms[1] > 0.3 ? (l > -4 ? 1 : 0) : m.arms[0] > 0.3 ? (l < 4 ? 0 : 1) : l > 0 ? 1 : 0
  // Both hands on one thing: the body comes as near as the arms are short, so that nothing hangs in the air between them.
  if (a.to && a.both) { const x = r.hip[0] + 8.3 * sin(r.lean) * 0.8, z = r.hip[2] + 8.2 * cos(r.lean), D = Math.hypot(f - x, m.armTo[2] - z), short = D - 12.8; if (short > 0) r.hip = [r.hip[0] + Math.min(7, short * 1.1), r.hip[1], r.hip[2] - Math.min(2.5, short * 0.4)] }
  for (const i of [0, 1]) { const on = a.to && (a.both || i === right) ? 1 : 0; m.arms[i] = clamp(m.arms[i] + (on ? dt : -dt) * 7, 0, 1); if (m.arms[i] <= 0) continue; const S = i ? 1 : -1, o: [number, number, number] = [r.hip[0] + 3.7 * sin(r.lean / 2) + 4.6 * sin(r.lean) - 0.2, S * 3.35, r.hip[2] + 3.7 * cos(r.lean / 2) + 4.6 * cos(r.lean)], d = [f - o[0], l + (a.both ? S * (a.haul === undefined ? 1.4 : 2.6) : 0) - o[1], m.armTo[2] - o[2]], L = Math.hypot(...d) || 1, q = Math.min(1, 13.2 / L), at: [number, number, number] = [o[0] + d[0] * q, o[1] + d[1] * q, Math.max(2, o[2] + d[2] * q)], k = smooth(m.arms[i])
    r.hands[i] = melt(r.hands[i], { at, el: [f < 0 ? -0.2 : -0.6, S, -0.3], dir: [d[0] / L, d[1] / L, d[2] / L], palm: [0.1, -S, -0.4], open: 0.15 }, k); if (!a.both) { r.twist += k * S * (f < 0 ? 0.32 : -0.2); r.side -= k * S * 0.05; r.lean += f > 4 && m.act !== 'go' ? 0.16 * k : 0; r.shrug += 0.2 * k } }
  if (m.lift <= 0) return
  const k = smooth(m.lift) * (1 - 0.92 * low0), low: Hand = { at: [5.6, 3.6, r.hip[2] + 5.2], el: [-0.7, 1, -0.6], dir: [0.7, -0.2, 0.6], palm: [-0.2, -0.4, 0.9], open: 0.3 }, top: Hand = { at: [-0.8, 5.6, r.hip[2] + 23.6], el: [-0.4, 1, -0.2], dir: [0.06, -0.12, 1], palm: [0.6, -0.2, 0.5], open: 0.35 }, stalk: Hand = { at: [5.4, 3.2, r.hip[2] + 6.6], el: [-0.4, 1, -0.8], dir: [0.5, -0.5, 0.6], palm: [-0.6, -1, 0], open: 0.08 }
  r.shrug += 2.2 * m.high * k; r.side -= 0.1 * m.high * k
  let to = a.carry === 'stalk' ? stalk : melt(low, top, m.high)
  // The throw: far back over the shoulder, and then the whole child goes after its hand.
  if (throws) { const u = a.fling, b = u === undefined ? smooth(unit(a.wind!)) : 1, v = u === undefined ? 0 : smooth(unit(u / 0.1)), e = u === undefined ? 1 : 1 - smooth(unit((u - 0.2) / 0.16)); to = melt(to, melt({ at: [-6.6, 7.4, r.hip[2] + 14.5], el: [-0.4, 1, 0.2], dir: [-0.5, 0.2, 0.8], palm: [0.8, 0, 0.4], open: 0.3 } as Hand, { at: [12, 1.6, r.hip[2] + 9], el: [0.1, 1, 0.2], dir: [1, -0.2, 0], palm: [0.1, 0, -1], open: 1 } as Hand, v), b * e); r.twist += (-0.42 * b + 0.8 * v) * e * -1; r.lean += (-0.14 * b + 0.42 * v) * e; const L: Hand = { at: [7 - 9 * v, -7.6, r.hip[2] + 6], el: [-0.4, -1, 0], dir: [0.7 - v, -0.6, 0], palm: [0, 0, -1], open: 0.8 }; r.hands[0] = melt(r.hands[0], L, b * e) }
  r.hands[1] = melt(r.hands[1], to, k)
}
export function stepChild(m: Child, dt: number, w: Wish) {
  m.t += dt; m.actT += dt
  const dx = w.x - m.x, dy = w.y - m.y, way = Math.hypot(dx, dy), far = way > 60, v = far || dt <= 0 ? 0 : Math.hypot(dx, dy / DEEP) / dt; m.x = w.x; m.y = w.y
  const F = w.force, want = F ? Math.hypot(F.wx, F.wy) : 0, up = w.air !== undefined && w.air < 1, going = v > 5 || want > 8, skid = !!F && !up && F.skid > 0.35, fall = !!F && !up && F.stumble > 0 && (m.act === 'stumble' ? Math.hypot(F.vx, F.vy) < 85 : Math.hypot(F.vx, F.vy) < 60)
  // It looks where it wants to go, at once; while it slides it still looks where it slides.
  if (F) { const s = Math.hypot(F.vx, F.vy), T = (w.arm?.tug !== undefined || w.arm?.haul !== undefined) && w.arm.to ? w.arm.to : null, t = T ? [T[0], T[1]] : F.sat ? [-F.hitX, -F.hitY] : fall ? null : (skid || up || want <= 8) && s > 14 ? [F.vx, F.vy] : want > 8 ? [F.wx, F.wy] : null; if (t) m.yaw += clamp(wrap(Math.atan2((t[1] * SLANT) / DEEP, t[0]) - m.yaw), -15 * dt, 15 * dt); else if (!fall && w.yaw !== undefined) m.yaw += clamp(wrap(w.yaw - m.yaw), -5 * dt, 5 * dt) }
  else if (going && !up || (up && way > 0.01)) { const e = wrap(Math.atan2(dy / DEEP, dx) - m.yaw); m.yaw += clamp(e, -11 * dt, 11 * dt) } else if (w.yaw !== undefined) m.yaw += clamp(wrap(w.yaw - m.yaw), -5 * dt, 5 * dt)
  // On slippery ground the legs run faster than the child gets on.
  const legs = F ? Math.max(v, want * 0.42) : v; m.v = going ? (m.v < 5 ? legs : m.v + (legs - m.v) * Math.min(1, dt * (F ? 12 : 6))) : 0
  let act: Act = up ? 'leap' : F?.sat ? 'sat' : w.arm?.tug !== undefined ? 'tug' : fall ? 'stumble' : w.arm?.haul !== undefined ? 'haul' : skid ? 'skid' : F && F.brink > 0 && !going ? 'wide' : going ? 'go' : w.act && w.act !== 'go' ? w.act : 'stand'
  if (!up && m.act === 'leap') { m.dip[1] -= 62; if (!going && act === 'stand' && (!w.act || w.act === 'stand')) act = 'land' } else if (m.act === 'land' && act === 'stand' && !up && m.actT < 0.55 && (!w.act || w.act === 'stand')) act = 'land'
  if (act !== m.act) { m.from = m.rig; m.blend = 0; m.actT = 0; if (act === 'leap') m.side = -m.side; if (act === 'go') m.phase = m.act === 'leap' ? (m.side > 0 ? 0.52 : 0.02) : m.act === 'skid' ? 0.3 : 0.88; if (act === 'skid') m.side = m.phase % 1 > 0.5 ? 1 : -1; if (act === 'stumble') m.fell = F!.stumble; m.act = act }
  if (act === 'tug') m.phase += v * dt / 17
  if (act === 'haul') m.phase += (dx * cos(m.yaw) + (dy / DEEP) * sin(m.yaw) < 0 ? -1 : 1) * (v * dt) / (v > 60 ? 24 : 17)
  if (act === 'go') { const q = Math.max(Math.hypot(dx, dy / DEEP), F ? want * 0.42 * dt : 0); m.phase += q / strideOf(m.v) }
  let now: Rig
  if (act === 'stumble') { const c = cos(m.yaw), s = sin(m.yaw); now = stumbleRig(1 - F!.stumble / (m.fell || 0.4), F!.hitX * c + F!.hitY * s, F!.hitY * c - F!.hitX * s) } else now = act === 'sat' ? satRig(m.actT) : act === 'tug' ? tugRig(m.actT, m.phase, 0.6 + 0.4 * w.arm!.tug!) : act === 'haul' ? haulRig(m.actT, m.phase, w.arm!.haul!, w.arm!.to![2]) : act === 'go' ? goRig(m.phase, m.v) : act === 'leap' ? (m.side > 0 ? leapRig(w.air!) : other(leapRig(w.air!))) : act === 'skid' ? (m.side > 0 ? skidRig(m.actT, 0.55 + 0.45 * F!.skid) : other(skidRig(m.actT, 0.55 + 0.45 * F!.skid))) : childOf(act, act === 'blow' ? m.actT * 1.3 : m.actT)
  // What its legs do shows in the whole body, a little softened, for a body has weight.
  if (F) { const c = cos(m.yaw), s = sin(m.yaw), f = (F.px * c + F.py * s) / WEIGHT, l = (F.py * c - F.px * s) / WEIGHT, k = Math.min(1, dt * 16); m.pull = [m.pull[0] + (f - m.pull[0]) * k, m.pull[1] + (l - m.pull[1]) * k]; if (act === 'go') { forced(now, m.pull[0], m.pull[1], Math.max(clamp(F.wade / 9, 0, 1), Math.min(1, F.stumble * 3.5))); if (F.stumble > 0) { const q = Math.min(1, F.stumble * 3), h = F.hitX * c + F.hitY * s, z = F.hitY * c - F.hitX * s; now.lean += 0.28 * q * h; now.side -= 0.34 * q * z; now.head = [now.head[0], now.head[1] + 0.1 * q, now.head[2] - 0.15 * q * z] } } else if (F.wade > 2 && (act === 'stand' || act === 'land')) forced(now, 0, 0, 0.6 * clamp(F.wade / 9, 0, 1)) }
  // The farther up or down it has to go, the longer it takes.
  m.blend = Math.min(1, m.blend + dt / Math.max(F && act === 'go' ? 0.1 : TAKES[act] ?? 0.4, act !== 'leap' && act !== 'go' && act !== 'land' && act !== 'skid' && act !== 'stumble' && act !== 'sat' && act !== 'haul' && m.from ? Math.abs(m.from.hip[2] - now.hip[2]) * 0.021 : 0))
  const r = m.blend < 1 && m.from ? melt(m.from, now, smooth(m.blend)) : now
  // An arm that goes up goes round the face, not through it.
  if (m.blend < 1 && (act === 'wave' || act === 'reach' || act === 'peer' || m.from && m.from.hands[1].at[2] > 32)) { const k = sin(Math.PI * m.blend), h = r.hands[1]; r.hands[1] = { ...h, at: [h.at[0] - 1.5 * k, h.at[1] + 4 * k, h.at[2]] } }
  if (m.blend < 1 && act !== 'go' && act !== 'leap' && act !== 'land' && act !== 'skid' && act !== 'stumble') r.hip[2] -= sin(Math.PI * m.blend) * 0.5
  // The fall of a leap goes into the knees, also when it runs on.
  { const [p, q] = m.dip, a = -260 * p - 24 * q; m.dip = [p + q * dt, q + a * dt]; if (act === 'go') r.hip[2] += clamp(m.dip[0], -2.6, 0.6) }
  if (F?.stoop && !up) stooped(r, bow(F.stoop))
  // What it carries: that hand keeps still while the rest of the child goes on.
  if (w.grip) m.grip = w.grip; m.has = clamp(m.has + (w.grip ? dt : -dt) * 4, 0, 1); if (!m.has) m.grip = null
  if (m.has > 0) { const k = smooth(m.has), up = (act === 'sit' || act === 'crouch' || act === 'kneel' || act === 'draw' ? r.hip[2] + 7.4 : r.hip[2] + 4.6), hop = act === 'go' ? 0.5 * sin(m.phase * TAU * 2) : 0
    // The stick is on the side to which the wind blows, or the ribbon would lie over the face; when the child turns round it gives it from one hand to the other.
    const lee = sin(m.yaw) > 0.2 ? 0 : sin(m.yaw) < -0.2 ? 1 : Math.round(m.hand); m.hand += clamp(lee - m.hand, -4.5 * dt, 4.5 * dt)
    if (m.grip === 'stick') for (const i of [0, 1]) { const s = i ? 1 : -1, q = smooth(clamp((i ? m.hand : 1 - m.hand) * 1.6, 0, 1)); r.hands[i] = melt(r.hands[i], { at: [4.4, s * mix(1.4, 8.4, Math.abs(m.hand * 2 - 1)), up + 2 + hop], el: [-0.6, s, -0.8], dir: [0.6, s * 0.3, 0.75], palm: [0.3, -s, 0], open: 0.02 }, act === 'wave' && i ? 0 : k * q) }
    else for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = melt(r.hands[i], { at: [5.8, s * 3.4, r.hip[2] + 1.6 + hop], el: [-0.8, s, -0.3], dir: [0.9, -s * 0.2, 0], palm: [0, -s * 0.6, 0.8], open: 0.2 }, k) } }
  if (w.arm || m.arms[0] > 0 || m.arms[1] > 0 || m.lift > 0) armed(m, r, dt, w.arm ?? {}, F?.stoop && !up ? bow(F.stoop) : 0)
  // It looks: first the head, as far as a neck goes.
  let near = w.look ? wrap(Math.atan2(w.look.y - m.y, w.look.x - m.x) - m.yaw) : 0
  // Whoever stands turned to us keeps the face where we can see it.
  if (w.look && sin(m.yaw) > 0.3) { const a = wrap(m.yaw - Math.PI / 2 + near); near = Math.abs(near) > 2.2 ? 0 : clamp(a, -0.85, 0.85) - wrap(m.yaw - Math.PI / 2) }
  // And when it turns to run another way, the head is there before the body.
  const ahead = F && !w.look && going && act === 'go' && want > 8 ? wrap(Math.atan2((F.wy * SLANT) / DEEP, F.wx) - m.yaw) : 0; if (Math.abs(ahead) > 0.15) near = clamp(ahead, -1, 1)
  m.head += (clamp(Math.abs(near) > 2.2 ? 0 : near, -1, 1) - m.head) * Math.min(1, dt * (Math.abs(ahead) > 0.15 ? 32 : F && going ? 14 : 7)); r.head = [r.head[0] + m.head, r.head[1], r.head[2]]
  m.blink -= dt; if (m.blink < 0) { m.dice = (m.dice * 16807) % 2147483647; m.blink = 2 + (m.dice % 1000) / 280 } if (m.blink < 0.12 && r.face.lid > 0.3) r.face = { ...r.face, lid: 0.1, smile: Math.min(r.face.smile, 0.35) }
  // Cloth and hair on springs: they go on when the child stops.
  const [f, vf, l, vl] = m.sw, K = 85, C = 7.5, af = K * (r.sway[0] - f) - C * vf, al = K * (r.sway[1] - l) - C * vl; m.sw = [f + vf * dt, vf + af * dt, l + vl * dt, vl + al * dt]; r.sway = [m.sw[0], m.sw[2]]
  m.rig = r; m.pose = { yaw: m.yaw, rig: r, t: m.t, wind: w.wind ?? 0.6, hold: act === 'blow' ? (m.actT > 0.56 ? 'bare' : 'clock') : act === 'draw' ? 'book' : w.hold ?? null }
  return m
}
