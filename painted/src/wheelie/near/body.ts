/** The machine that a wheel runs through: its bones, its plates, its poses. One unit is about a hundredth of its height.
 *  The wheel threads the hips. A turntable in the saddle holds it at one place only, on one upright axis. Two struts, one before and to the right,
 *  one behind and to the left, lead past the rim to the hips: so the wheel has a free quarter turn between them, from standing across the body to standing along it. */
import { type F, type V, add, aim, cross, dir, dot, knee, len, mul, move, norm, pitch, pt, roll, sub, world, yaw } from './m3'
import { type Mesh, type P2, type Row, along, ball, band, hoop, loft, mirror, spline, strip, tube, turned } from './mesh'
import { DARK, GOLD, INK, IVORY, type Item, LINE, METAL, SEAM, SOLAR, VISOR, GILT } from './render'
/** Wheel: middle of the rim, its outer edge. */
export const RM = 33, RO = 35.6, THIGH = 15, SHANK = 16.5, UPPER = 12, FORE = 14.5, DROP = 10, NLEAF = 40
/** Where the blade touches the ground, seen from the hock. */
const TOE: V = [8.6 * 0.8, 0, 24.4 * 0.8]
type Part = { m: Mesh; b: string }
export interface Arm { swing: number; out: number; twist: number; elbow: number; wrist: number; roll: number; grip: number }
/** toe: where the blade touches (from the pelvis, in the directions of the root). blade: how the blade is pitched. knee: how far the knee looks outward. */
export interface Leg { toe: V; blade: number; knee: number; up?: number }
/** Every angle that can move. Lengths in units, angles in radians. */
export interface Pose {
  at: V; turn: number; tilt: number; bank: number
  waist: number; twist: number; side: number
  /** the neck slid down into the body, 0..1 */ duck: number
  neck: number; nod: number; look: number; cock: number; ears: number
  eye: [number, number]; lid: number
  arm: [Arm, Arm]; leg: [Leg, Leg]
  /** the wheel: turned on its upright axis (0 across the body, -quarter turn along it), rolled, sunk between the hips (0..1); its leaves open (0..1) */
  slew: number; spin: number; drop: number; leaves: number
  /** swung about the middle of the wheel (plus: the body swings forward, as a weight does when the wheel brakes) */ sway?: number
  /** the whole machine leans about the line on which the rim stands (plus: to its right) */ lean?: number
}
const sym = (h: P2[]): P2[] => [...h, ...h.slice().reverse().filter((q) => q[1] !== 0).map((q): P2 => [q[0], -q[1], q[2] ?? 0])]
const up = (L: number[][], f: (r: number[]) => P2[]): Row[] => L.map((r): Row => ({ o: [r[1], r[2], r[0]], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], pts: f(r) }))
/** A joint about Y: a dark drum with a thin ring of metal at its outer face. */
const drum = (o: V, r: number, w: number): Mesh[] => [turned(o, [0, 1, 0], [[0, 0], [0, r * 0.92], [0.3, r], [w - 0.3, r], [w, r * 0.92]], DARK, 34), turned(o, [0, 1, 0], [[w, r * 0.92], [w + 0.15, r * 0.86], [w + 0.15, r * 0.7], [w - 0.3, r * 0.66]], METAL, 34), turned(o, [0, 1, 0], [[w - 0.3, r * 0.66], [w - 0.3, r * 0.3], [w, r * 0.26], [w, 0]], DARK, 34)]
/** The two printed ribs of a leaf, as they lie on it: from its hinge to its outer edge. */
export const ribs: V[][] = []
const made: Record<string, Part[]> = {}
/** Sizes of a piece along its own axes. */
const big = (m: Mesh, x: number, y = x, z = x): Mesh => ({ ...m, p: m.p.map((q, i) => q * [x, y, z][i % 3]), n: m.n.map((q, i) => q / [x, y, z][i % 3]) })
export const HAND = 1.3, BL = 0.8, OUT = RO + 1.1
function build(solid: boolean): Part[] {
  const P: Part[] = [], put = (b: string, ...m: Mesh[]) => { for (const q of m) P.push({ m: q, b }) }
  const two = (b: string, ...m: Mesh[]) => { const r = m.map(mirror), one = b === 'chest' || b === 'head'; put(one ? b : b + 'L', ...m); put(one ? b : b + 'R', ...r) }
  // ---------- the saddle: one broad plate that rides on the rim
  { const S: Row[] = ([[-9.6, 5.2, 0.5, 2.6], [-7.4, 5.8, 1.9, 5.4], [-4, 6.3, 2.7, 7.0], [0, 6.6, 3.0, 7.8], [4, 6.3, 2.7, 7.0], [7.4, 5.8, 1.9, 5.4], [9.6, 5.2, 0.5, 2.6]]).map(([y, z, h, d]): Row => ({ o: [0, y, z], X: [1, 0, 0], Y: [0, 0, 1], Z: [0, 1, 0], pts: [[d, -h * 0.5], [d * 0.72, h * 0.62], [-d * 0.72, h * 0.7], [-d * 1.08, -h * 0.1], [-d * 0.6, -h], [d * 0.6, -h]] }))
    put('pelvis', ...loft(S, { mat: IVORY, round: 0.2, steps: 8, lip: 0.2 })) }
  put('pelvis', turned([0, 0, 2.2], [0, 0, 1], [[0, 0], [0, 5.0], [0.4, 5.5], [1.9, 5.7], [2.4, 5.2]], DARK, 40))
  // struts past the rim: right one before it, left one behind it
  for (const s of [1, -1]) { const y = -s, m = loft(along([[-1 * s, 4 * y, 8.2], [3.6 * s, 6.8 * y, 6.8], [7.4 * s, 9.8 * y, 1.6], [8.8 * s, 12.0 * y, -5.4], [7.8 * s, 13.4 * y, -14]], [[0.5, 0.5], [1.5, 2.8], [1.7, 3.3], [1.6, 3.4], [0.4, 1.4]].map(([a, b]) => [[a, 0], [a * 0.3, b], [-a, b * 0.8], [-a, -b * 0.8], [a * 0.3, -b]] as P2[]), [0, -0.5, 0.2]), { mat: IVORY, round: 0.16, steps: 8, lip: 0.2 }); put('pelvis', ...m); put('pelvis', ball([7.5 * s, 11.6 * y, -11.6], [3.4, 2.6, 3.4], DARK, 14)) }
  // the truck: holds the rim from inside with rollers, sinks with it
  put('truck', turned([0, 0, 0], [0, 0, 1], [[0, 0], [0, 3], [12.5, 3], [12.5, 0]], METAL, 26)); { const m = loft(([[-7.4, 1.5], [-3.5, 2.3], [3.5, 2.3], [7.4, 1.5]]).map(([y, h]): Row => ({ o: [0, y, -0.4 + y * y * 0.022], X: [1, 0, 0], Y: [0, 0, 1], Z: [0, 1, 0], pts: [[2.7, -h], [2.7, h * 0.4], [1.4, h], [-1.4, h], [-2.7, h * 0.4], [-2.7, -h]] })), { mat: DARK, round: 0.2 }); put('shoe', ...m) }
  // ---------- waist: one ball in a cup, so the body can bow, lean and turn
  put('waist', ball([0, 0, 0.6], [4.8, 5.2, 4.4], DARK, 18), turned([0, 0, -2.2], [0, 0, 1], [[0, 5.6], [0.8, 7], [1.8, 6.6], [2.4, 5.2]], DARK, 40))
  // ---------- body: a pod that is slim at the waist and broad at the shoulders. Dark inside; two plates open upwards as a V, and between them lies the seed of light.
  put('chest', ...loft(up([[-16, 0.6, 0, 2.2, 2.4], [-11, 0, 0, 4.4, 5.0], [-4, -1, 0, 5.4, 7.4], [3, -1.8, 0, 5.6, 10], [8.5, -2.6, 0, 4.8, 12], [12, -3, 0, 2.6, 8]], (r) => sym([[r[3] * 0.72, r[4] * 0.42], [r[3] * 0.2, r[4]], [-r[3] * 0.8, r[4] * 0.72], [-r[3], r[4] * 0.2]])), { mat: DARK, round: 0.3 }))
  const slice = (C: V[], W: number[], D: number[], mat: number, lean = 0.35, rd = 0.14) => { const n = C.length - 1, rows: Row[] = C.map((o, i) => { const Z = norm(sub(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)])), out = norm(sub(o, [-4, 0, o[2] * lean])), Y = norm(cross(Z, out)), X = cross(Y, Z), w = W[i], d = D[i]; return { o, X, Y, Z, pts: [[d * 0.55, -w], [d * 1.25, -w * 0.1], [d * 0.2, w], [-d, w * 0.8], [-d, -w * 0.8]] } }); return loft(rows, { mat, round: rd, steps: 9, lip: 0.3 }) }
  // each plate rises from the saddle, past the seed, and runs out over its shoulder in one line
  { const m = slice([[3.6, 1.6, -17.4], [7.4, 5.0, -12.6], [9.6, 9.0, -5.6], [8.6, 13.0, 1.8], [4.6, 17.0, 8.2], [-2.0, 20.2, 10.4], [-8.4, 21.2, 8.6]], [0.4, 3.2, 5.2, 6.4, 6.0, 4.4, 1.0], [0.4, 1.3, 1.8, 2.1, 1.9, 1.5, 0.6], IVORY, 0.35, 0.2)
    two('chest', ...m, band(m[0], 5, [[0.06, 0.2], [0.3, 0.16], [0.6, 0.16], [0.9, 0.2]], 1.3, SEAM, 0.05))
    // the back: two dark shells and between them the spine
    two('chest', ...slice([[-1, 2, -15.6], [-4.6, 6, -10], [-7, 9.4, -3], [-8, 12.4, 4], [-7.6, 12.4, 9.6], [-5, 7, 13]], [0.3, 3.4, 5.2, 6, 4.4, 0.6], [0.3, 0.9, 1.3, 1.3, 1, 0.3], INK, 0.6)) }
  // the seed of light: it stores the power, and here it decides
  { const S: Row[] = ([[-14.4, 0.1, 0.1], [-9.6, 3.0, 2.6], [-3.4, 5.6, 3.8], [3.4, 5.2, 3.3], [8.2, 2.9, 2.0], [12, 0.1, 0.1]]).map(([z, w, d]): Row => ({ o: [6.4 - (z + 2) * (z + 2) * 0.026, 0, z], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], pts: sym([[d, 0], [d * 0.2, w], [-d, 0]]) })), b = loft(S, { mat: GOLD, round: 0.3, steps: 8, lip: 0.05 })[0]; b.wire = 'core'; b.t = Array.from({ length: b.p.length / 3 }, (_, i) => (b.p[i * 3 + 2] + 14.4) / 26.4); put('chest', b) }
  // the channel: from the shoe on the rim up the front of the saddle and the waist into the seed, and another one up the spine. Dark, till something runs through it.
  { const run = (L: V[], n: V, w = 1.9) => strip(Array.from({ length: 13 }, (_, i) => ({ p: spline(L, i / 12), n })), w, LINE, 0.25, 'way'); put('pelvis', run([[7.9, 0, 5.0], [7.0, 0, 7.0], [5.4, 0, 9.0]], [0.8, 0, 0.6])); put('waist', run([[5.9, 0, -2.0], [7.3, 0, -1.0], [5.7, 0, 1.6], [4.6, 0, 3]], [1, 0, 0])); put('pelvis', run([[-8.5, 0, 6.2], [-7.2, 0, 7.8], [-5.6, 0, 9.0]], [-0.8, 0, 0.6])); put('chest', run([[-6.2, 0, -13], [-7.4, 0, -5], [-8.6, 0, 3], [-7.2, 0, 10]], [-1, 0, 0])) }
  // ---------- neck: one smooth stem
  { const path: V[] = [[-1.6, 0, -5], [0.4, 0, 1.5], [0.4, 0, 8.5]]; put('neck', ...tube(path, (t) => 3.7 - 1.0 * t, DARK, 16)); put('neck', turned([0.3, 0, 1.4], [0.1, 0, 1], [[0, 3.0], [0.3, 3.7], [1.1, 3.7], [1.4, 3.0]], METAL, 30)) }
  // ---------- head: a round smooth forehead, a band of dark glass right across the face from ear to ear, a slim chin. Nothing on it is pointed.
  { const K: Row[] = Array.from({ length: 11 }, (_, i) => { const u = -1 + (i / 10) * 2, r = Math.sqrt(Math.max(0.0004, 1 - Math.abs(u) ** 2.4)); return { o: [-0.9 - u * 11.6, 0, 1.6] as V, X: [0, 0, 1] as V, Y: [0, 1, 0] as V, Z: [-1, 0, 0] as V, pts: sym([[7.0 * r, 0], [5.6 * r, 6.4 * r], [0.6 * r, 9.9 * r], [-3.2 * r, 8.6 * r], [-6.0 * r, 3.8 * r]]) } })
    put('head', ...loft(K, { mat: IVORY, round: 0.34, steps: 3, lip: 0.05 }))
    // the band of glass: it lies on the head, tallest before, slim at the ears
    const F: Row[] = Array.from({ length: 13 }, (_, i) => { const a = -1.86 + (i / 12) * 3.72, c = Math.cos(a), s = Math.sin(a), k = 1 / (Math.abs(c) ** 2.5 + Math.abs(s) ** 2.5) ** 0.4, h = 1.5 + 3.4 * Math.cos(a * 0.8) ** 1.5; return { o: [-0.9 + 11.3 * c * k, 9.7 * s * k, 0.9 - 0.5 * c] as V, X: [c, s, 0] as V, Y: [0, 0, 1] as V, Z: [-s, c, 0] as V, pts: [[0.7, -h * 0.75], [1.3, 0], [0.55, h * 0.8], [-0.4, h], [-3, h * 0.6], [-3, -h * 0.6], [-0.4, -h]] as P2[] } }); put('head', ...loft(F, { mat: VISOR, round: 0.2, steps: 3, lip: 0.05 })) }
  { const wire = (m: Mesh, w = 'eye') => { m.t = Array(m.p.length / 3).fill(0.5); m.wire = w; return m }; put('eye', turned([-1.4, 0, 0], [1, 0, 0], [[0, 0], [0, 6.2], [1.2, 6.0], [1.5, 5.3], [0.8, 0]], SEAM, 36), wire(hoop(4.1, [[0.95, -0.2], [0.95, 0.5], [-0.95, 0.5], [-0.95, -0.2]], LINE)[0]), wire(turned([-0.4, 0, 0], [1, 0, 0], [[0, 1.6], [0.5, 1.5], [0.6, 0]], LINE, 18), 'pupil')) }
  // two vanes: they lie swept back along the head, hear, and show how it feels
  { const m = loft(along([[4.6, 0, -1.2], [1.2, 0.9, -0.2], [-4.5, 1.0, 0.8], [-9.4, 0.0, 1.4], [-13.6, -1.4, 2.0]], [[0.7, 0.4], [2.8, 1.2], [3.4, 1.3], [2.8, 1.0], [0.9, 0.4]].map(([w, d]) => [[w, -d * 0.6], [w * 0.4, d], [-w * 0.6, d * 0.8], [-w, -d * 0.4], [0, -d]] as P2[])), { mat: IVORY, round: 0.28, steps: 8, lip: 0.15 }); two('ear', ...m, ...drum([0, 0.6, 0], 2.0, 1.5)) }
  // ---------- arms: slim and dark above, a light shield on the forearm, a large quiet hand
  two('arm', ball([0, 0, 0], [3.6, 3.4, 3.6], DARK, 16), ...tube([[0, 0, 0], [0.3, 0, UPPER * 0.5], [0, 0, UPPER]], (t) => 2.6 - 0.5 * t, DARK, 10), ...loft(along([[0, 1.6, -4.6], [0.2, 2.8, -2.4], [0.2, 3.3, 1.6], [-0.3, 2.9, 6.2], [-1.0, 2.0, 10.6]], [[0.6, 0.4], [3.6, 1.2], [4.3, 1.6], [3.2, 1.3], [0.7, 0.4]].map(([w, d]) => [[w, -d], [w * 0.6, d], [-w * 0.6, d], [-w, -d]] as P2[])), { mat: IVORY, round: 0.22, steps: 7 }))
  two('fore', ...drum([0, -2.3, 0], 2.7, 4.6), ...tube([[0, 0, 0], [0, 0, FORE * 0.6], [0, 0, FORE]], (t) => 2.0 - 0.4 * t, DARK, 8))
  two('fore', ...loft(along([[-3.4, 1.0, -5.4], [-2.2, 1.6, -1.6], [-0.6, 1.2, 3.6], [0, 0.6, 9.5], [0.2, 0.2, 14.2]], [[0.6, 0.4], [2.7, 1.8], [3.9, 3.3], [3.3, 2.8], [1.9, 1.5]].map(([w, d]) => [[w, -d], [w * 0.5, d], [-w * 0.6, d], [-w, -d * 0.7], [0, -d]] as P2[])), { mat: IVORY, round: 0.2, steps: 8, lip: 0.35 }))
  const H = HAND; two('hand', ...loft(along([[0, 0, -0.8], [0, 0, 2], [0, 0, 4.6]], [[1.4, 1.0], [2.2, 1.0], [2.1, 0.8]].map(([w, d]) => [[w, -d], [w, d], [-w, d], [-w, -d]] as P2[])), { mat: IVORY, round: 0.3 }).map((m) => big(m, H)))
  for (const f of [0, 1, 2, 3]) { two('f' + f, ...tube([[0, 0, 0], [0, 0, 1.5], [0, 0, 3.0]], 1.0, IVORY, 6).map((m) => big(m, H))); two('g' + f, ...tube([[0, 0, 0], [0, 0, 1.3], [0, 0, 2.6]], (t) => 0.98 - 0.2 * t, IVORY, 6).map((m) => big(m, H))) }
  // ---------- legs: a strong thigh, a slim shank that runs back to the hock, a flat spring to stand on
  const kt = THIGH / 18.5, ks = SHANK / 22
  two('thigh', ...tube([[0, 0, 0], [-0.4, 0, THIGH * 0.5], [0, 0, THIGH]], (t) => 3.1 - 0.8 * t, DARK, 12))
  two('thigh', ...loft(([[-4.6, -1.6, 1.0, 0.8], [-2.6, -1.4, 4.4, 2.0], [2.6, -0.6, 6.4, 3.0], [8.6, 0.6, 5.7, 3.0], [15, 2.0, 4.0, 2.4], [21.4, 3.6, 1.0, 0.7]]).map(([z, x, w, d]): Row => ({ o: [x, 1.6, z * kt], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], pts: [[w, -d * 0.7], [w * 0.4, d * 1.05], [-w * 0.55, d * 0.85], [-w, -d * 0.3], [-w * 0.7, -d]] })), { mat: IVORY, round: 0.18, steps: 9, lip: 0.4 }))
  two('shank', ...drum([0, -2.9, 0], 3.2, 5.8), ...tube([[0, 0, 0], [-0.4, 0, SHANK * 0.5], [0, 0, SHANK]], (t) => 2.2 - 0.5 * t, DARK, 10))
  two('shank', ...loft(([[-1.4, 3.6, 0.8, 0.8], [2.6, 2.8, 3.2, 2.5], [8.0, 1.6, 4.3, 3.1], [14, 0.7, 3.2, 2.5], [20, 0.3, 2.1, 1.8], [23, 0, 0.7, 0.7]]).map(([z, x, w, d]): Row => ({ o: [x, 0.3, z * ks], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], pts: [[w, 0], [w * 0.1, d], [-w * 0.9, d * 0.6], [-w * 0.9, -d * 0.6], [w * 0.1, -d]] })), { mat: IVORY, round: 0.2, steps: 8, lip: 0.3 }))
  // the blade: a flat leaf of spring; the toe lies on the ground
  { const path: V[] = [[1.6, 0, -2.6], [0.2, 0, 2.6], [-2.8, 0, 9], [-3.4, 0, 15.6], [0.2, 0, 21.2], [6.0, 0, 23.6], [11.0, 0, 23.7], [13.6, 0, 23.0]], m = loft(along(path, [[2.0, 2.2], [2.0, 2.8], [1.8, 3.2], [1.5, 3.4], [1.3, 3.6], [1.1, 3.7], [1.0, 3.4], [0.7, 2.4]].map(([d, w]) => [[d, -w], [d, w], [-d, w], [-d, -w]] as P2[])), { mat: DARK, round: 0.16, steps: 8, lip: 0.1 }); two('blade', ...m.map((q) => big(q, BL)), ...drum([0, -2.4, 0], 2.6, 4.8)) }
  // ---------- the wheel: a dark band with a gold groove inside, three pale shells of one even breadth. Its joints and its bright point are painted live.
  put('ring', ...hoop(RM, [[2.0, -2.2], [2.0, 2.2], [-2.0, 2.3], [-2.5, 1.3], [-1.6, 0], [-2.5, -1.3], [-2.0, -2.3]], DARK, 0, Math.PI * 2, { round: 0.12 }, 120))
  { const g = Array.from({ length: 181 }, (_, i) => { const a = (i / 180) * 6.28318, r = RM - 2.2; return { p: [0, Math.cos(a) * r, Math.sin(a) * r] as V, n: [0, -Math.cos(a), -Math.sin(a)] as V } }); put('ring', strip(g, 2.4, LINE, 0.1, 'ring')) }
  { const sec: P2[] = [[1.1, -2.3], [1.1, 2.3], [0, 3.3], [-3.3, 3.3], [-3.6, 2.9], [-3.6, -2.9], [-3.3, -3.3], [0, -3.3]]
    if (solid) put('ring', ...hoop(RO, sec, IVORY, 0, Math.PI * 2, { round: 0.2 }, 150)); else for (let i = 0; i < 3; i++) put('ring', ...hoop(RO, sec, IVORY, i * 2.0944 + 0.05, (i + 1) * 2.0944 - 0.05, { round: 0.2, lip: 0.3 }, 120)) }
  // ---------- leaves of dark cells: they lie along the back of the rim, one over the other, and swing out like the petals of a flower
  { const L = 0.86, n = 8, rows: Row[] = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * L, w = [2.2, 2.5, 2.8, 3.1, 3.4, 3.7, 4.0, 4.2, 4.3][i], d: V = [0, Math.cos(a), Math.sin(a)]; return { o: [-0.9 * Math.sin((Math.PI * i) / n), Math.cos(a) * RM - RM, Math.sin(a) * RM], X: d, Y: [1, 0, 0], Z: [0, -Math.sin(a), Math.cos(a)], pts: [[Math.min(2.2, w * 0.7), -0.13], [Math.min(2.2, w * 0.7), 0.13], [Math.min(2.2, w * 0.7) - w * 2, 0.13, i === n ? 3.2 : 0], [Math.min(2.2, w * 0.7) - w * 2, -0.13, i === n ? 3.2 : 0]] } }), m = loft(rows, { mat: SOLAR, round: 0.08, steps: 3, lip: 0.03, hollow: 0.03 }), u = [1.34, 1.4, 1.55, 1.66], v = [3.66, 3.6, 3.45, 3.34], rails = [u, v].map((u) => band(m[0], 4, [[0.05, u[0]], [0.4, u[1]], [0.7, u[2]], [0.985, u[3]]], 0.62, GILT, 0.05, undefined, 20)), tips = [[1.2, 1.8], [3.2, 3.8]].map(([a, b]) => band(m[0], 4, [[0.965, a], [0.965, b]], 0.9, GILT, 0.05, undefined, 6))
    ribs.length = 0; for (const r of rails) ribs.push(Array.from({ length: r.p.length / 9 }, (_, i): V => [r.p[i * 9 + 3], r.p[i * 9 + 4], r.p[i * 9 + 5]]))
    for (let k = 0; k < NLEAF; k++) put('leaf' + k, ...m, ...rails, ...tips) }
  return P
}
export function bones(p: Pose): Record<string, F> {
  const B: Record<string, F> = {}, root = yaw({ ...world(p.at) }, p.turn), pel = roll(pitch(root, p.tilt), p.bank); B.root = root; B.pelvis = pel
  const wa = roll(pitch(move(pel, [0, 0, 9.6]), p.waist * 0.5), p.side * 0.5); B.waist = wa
  const ch = roll(yaw(pitch(move(pel, [0, 0, 10]), p.waist), p.twist), p.side), c = move(ch, [0, 0, 16]); B.chest = c
  const nk = pitch(move(c, [-1, 0, 16 - p.duck * 9.5]), p.neck); B.neck = nk; const hd = roll(pitch(yaw(move(nk, [1.4, 0, 11]), p.look), p.nod - p.neck), p.cock); B.head = hd
  { const a = p.eye[0], e = p.eye[1], f = pitch(yaw(move(hd, [11.9 - 1.2 * Math.abs(a) - 0.8 * Math.abs(e), a * 3.2, 0.3 + e * 2.4]), a * 0.35), -e * 0.3); B.eye = { ...f, Z: mul(f.Z, Math.max(0.12, p.lid)) } }
  const down = (f: F): F => ({ o: f.o, X: f.X, Y: f.Y, Z: mul(f.Z, -1) })
  for (const s of [0, 1]) { const S = s ? -1 : 1, k = s ? 'R' : 'L', A = p.arm[s], G = p.leg[s]
    B['ear' + k] = pitch(yaw(move(hd, [-1.6, S * 9.7, 1.8]), S * 0.1), p.ears)
    let a = pitch(move(c, [-1.4, S * 17.2, 5.4]), -A.swing); a = roll(a, S * A.out); a = yaw(a, -S * A.twist); B['arm' + k] = down(a)
    let e = pitch(move(a, [0, 0, -UPPER]), -A.elbow); B['fore' + k] = down(e); e = yaw(move(e, [0, 0, -FORE]), S * A.roll); const h = pitch(e, -A.wrist); B['hand' + k] = down(h)
    for (const f of [0, 1, 2, 3]) { const th = f === 3, b = th ? pitch(move(h, [1.9 * HAND, 0, -1]), -0.9 + A.grip * 0.4) : pitch(move(h, [(f - 1) * 1.45 * HAND, 0, -4.2 * HAND]), (f - 1) * -0.05), q = th ? b : roll(b, S * -A.grip * 0.7); B['f' + f + k] = down(q); const r = move(q, [0, 0, -2.9 * HAND]); B['g' + f + k] = down(th ? pitch(r, 0.5) : roll(r, S * -A.grip * 0.9)) }
    // The right hip lies before the rim, the left one behind it.
    const hip = pt(pel, [s ? 7.5 : -7.5, S * 12, -10.4]), bf0 = pitch(root, G.blade), bf: F = { o: [0, 0, 0], X: bf0.X, Y: bf0.Y, Z: mul(bf0.Z, -1) }, toe = pt(root, G.toe), O = sub(toe, dir(bf, TOE)), front = dir(root, [Math.cos(G.knee), S * Math.sin(G.knee), G.up ?? 0.1]), kn = knee(hip, O, THIGH, SHANK, front)
    B['blade' + k] = { ...bf, o: O }; B['toe' + k] = { ...bf, o: toe }; B['thigh' + k] = aim(hip, kn, front); B['shank' + k] = aim(kn, O, front); B['reach' + k] = { ...bf, o: [len(sub(O, hip)), 0, 0] }
  }
  // the wheel: it stands on its turntable in the saddle
  const tr = yaw(move(pel, [0, 0, -1.7 - p.drop * DROP]), p.slew); B.truck = move(tr, [0, 0, 2.4]); B.shoe = move(tr, [0, 0, 4.4])
  const hub = move(tr, [0, 0, RM]); B.hub = hub; B.ring = roll(hub, p.spin)
  // Leaves have their own band at the back of the rim, so they stay where they are while the wheel rolls. None is hinged near the saddle.
  for (let k = 0; k < NLEAF; k++) { const u = k / (NLEAF - 1), a = Math.PI / 2 - 0.02 + (u - 0.5) * 4.36, raw = Math.min(1, Math.max(0, p.leaves * 2.2 - 1.2 * (1 - u))), op = raw * raw * (3 - 2 * raw), h = move(roll(hub, a), [-3.55 - (k % 7) * 0.26 * (1 - op), RM, 0]); B['leaf' + k] = yaw(roll(h, -op * 1.95), op * 0.06) }
  const all = (f: (v: V) => V, o: V) => { for (const n in B) { const F = B[n]; B[n] = { o: add(o, f(sub(F.o, o))), X: f(F.X), Y: f(F.Y), Z: f(F.Z) } } }, turnBy = (ax: V, t: number) => (q: V): V => { const c = Math.cos(t), s = Math.sin(t), k = dot(ax, q) * (1 - c); return add(add(mul(q, c), cross(ax, q), s), ax, k) }
  if (p.sway) all(turnBy([-Math.sin(p.turn), Math.cos(p.turn), 0], -p.sway), hub.o)
  if (p.lean) all(turnBy([Math.cos(p.turn), Math.sin(p.turn), 0], p.lean), [0, 0, 0])
  return B
}
/** The pieces of one pose. solid: the rim without its joints, which are then painted live. */
export function items(p: Pose, solid = false, hide: (b: string) => boolean = () => false): Item[] { const B = bones(p); return (made[String(solid)] ??= build(solid)).filter((q) => !hide(q.b) && !(p.leaves < 0.03 && q.b.startsWith('leaf') && q.m.soft)).map((q, i) => ({ b: q.b, m: q.m, f: B[q.b], id: i + 1 })) }
/** What its own light falls on. */
export const lamps = (p: Pose, core = 1, eye = 1, rim = 0) => { const B = bones(p); return [{ at: pt(B.chest, [10, 0, -3]), r: 17, c: '#ffb65a', k: 0.7 * core }, { at: pt(B.eye, [2, 0, 0]), r: 9, c: '#7ff0ea', k: 0.35 * eye }, ...(rim > 0 ? Array.from({ length: 9 }, (_, i) => ({ at: pt(B.hub, [0, Math.cos(i * 0.698) * (RM - 3.4), Math.sin(i * 0.698) * (RM - 3.4)]), r: 11, c: '#ffb65a', k: 0.4 * rim })) : [])] }
export const melt = <T>(a: T, b: T, t: number): T => (typeof a === 'number' ? a + ((b as any) - a) * t : Array.isArray(a) ? a.map((q, i) => melt(q, (b as any)[i], t)) : Object.fromEntries(Object.entries(a as any).map(([k, q]) => [k, melt(q, (b as any)[k], t)]))) as T
