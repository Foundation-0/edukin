/** Wheelie rolling: a rim, a body that hangs in it as a weight on a rod, a motor between the two, and a store of power. Metres, kilograms, seconds, joules.
 *  The motor can only push the body and the rim against each other. To go faster the body climbs up the front of the rim and its weight pulls the wheel along;
 *  to brake it swings to the back, the motor is turned by the wheel and becomes a dynamo, and what the wheel had in it runs into the store (less what turns into warmth).
 *  Steps are fixed, there are no dice and no clock. */
export const M = 31 /* world px to a metre */, STEP = 1 / 240, G = 9.81
export const R = (36.7 * 0.73) / M, RIM = 5, BODY = 36, ROD = 0.6, J = 2.6, I = RIM * R * R * 0.94, FULL = 9000
/** Of what it takes out of the store this much moves it; of what comes back this much is kept. */
export const DRIVE = 0.86, BACK = 0.72, LIGHTS = 3, SUN = 60
const ROLL = 0.012, AIR = 0.35, BEAR = 0.25, SWING = 0.52, PULL = 260, m0 = RIM + BODY + I / (R * R)
/** What one can gain in speed when the body hangs straight before the hub, m/s2, and how far it ever climbs in the rim. */
const REACH = (BODY * G * ROD) / (R * m0 - BODY * ROD), HANG = 0.66
export interface Wheel {
  /** way rolled, speed */ s: number; v: number
  /** the body's swing (plus: forward) and how fast it swings */ a: number; w: number
  /** height above the ground and its speed, while it leaps */ z: number; vz: number; air: boolean
  /** what is stored; what has turned into warmth; what the Sun gave; height climbed */ store: number; heat: number; sun: number; high: number
  /** where it is on the map (px), where it heads (0: to us, a quarter: to our right), lean and its speed */ x: number; y: number; head: number; lean: number; tilt: number
  /** now: motor torque, power into the store (plus) or out of it (minus), W */ torque: number; power: number
}
export const newWheel = (x = 0, y = 0, head = 0, store = FULL * 0.7): Wheel => ({ s: 0, v: 0, a: 0, w: 0, z: 0, vz: 0, air: false, store, heat: 0, sun: 0, high: 0, x, y, head, lean: 0, tilt: 0, torque: 0, power: 0 })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const near = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI }
/** Everything there is: motion of rim and body, height, store, warmth, less what the Sun gave. It must always be the same. */
export const energy = (q: Wheel) => { const mm = RIM + BODY + I / (R * R); return 0.5 * mm * q.v * q.v + BODY * ROD * q.v * q.w * Math.cos(q.a) + 0.5 * (BODY * ROD * ROD + J) * q.w * q.w + BODY * G * ROD * (1 - Math.cos(q.a)) + (RIM + BODY) * (G * (q.high + q.z) + 0.5 * q.vz * q.vz) + q.store + q.heat - q.sun }
type S = [number, number, number, number, number, number, number]
/** How all of it changes: way, speed, swing, its speed, store, warmth, height. */
const rate = (q: S, tm: number, hill: number, sun: number): S => {
  const [, v, a, w] = q, e = Math.atan(hill), rel = v / R + w, sl = Math.tanh(v * 40), roll = ROLL * (RIM + BODY) * G * sl, air = AIR * v * Math.abs(v), bear = BEAR * Math.tanh(rel * 20) + 0.02 * rel, t = tm - bear, c = BODY * ROD * Math.cos(a - e), m1 = RIM + BODY + I / (R * R), m2 = BODY * ROD * ROD + J
  const f1 = t / R - roll - air - (RIM + BODY) * G * Math.sin(e) + BODY * ROD * Math.sin(a - e) * w * w, f2 = t - BODY * G * ROD * Math.sin(a), d = m1 * m2 - c * c, dv = (f1 * m2 - f2 * c) / d, dw = (m1 * f2 - c * f1) / d
  const P = tm * rel, out = P > 0 ? P / DRIVE : P * BACK, full = q[4] >= FULL && P < 0, lamp = q[4] > 0 ? LIGHTS : 0, store = (full ? 0 : -out) - lamp + (q[4] >= FULL ? 0 : sun), warm = (P > 0 ? P / DRIVE - P : full ? -P : -P * (1 - BACK)) + lamp + roll * v + air * v + bear * rel
  return [v, dv, w, dw, store, warm, v * Math.sin(e)]
}
export interface Will { /** speed it wants, m/s */ v: number; /** how fast it wants to turn, 1/s */ turn: number; /** rise of the ground, m per m */ hill?: number; /** W from the Sun */ sun?: number; /** how fast its speed is to change, m/s2. Given, it counts instead of v */ acc?: number; /** how fast that speed is meant to change, m/s2: then it leans into the brake in time */ push?: number }
/** One fixed step. */
export function step(q: Wheel, will: Will) {
  const dt = STEP, hill = will.hill ?? 0
  if (q.air) { // Nothing holds the wheel, so nothing changes its speed; it turns on, and flies on a true throw.
    q.s += q.v * dt; const z = q.z + q.vz * dt - 0.5 * G * dt * dt; q.vz -= G * dt; q.z = z; q.power = -LIGHTS; const l = Math.min(q.store, LIGHTS * dt); q.store -= l; q.heat += l; q.torque = 0
    if (q.z <= 0) { q.heat += (RIM + BODY) * (0.5 * q.vz * q.vz + G * q.z); q.z = q.vz = 0; q.air = false }
  } else {
    // The speed it lacks tells how far the body has to climb in the rim; the motor brings it there softly.
    const e = Math.atan(hill), haul = clamp((will.v - q.v) * 3 + (will.push ?? 0), -5.2, 5.2) + G * Math.sin(e) * 0.9, want = will.acc === undefined ? Math.asin(clamp(haul / 10.6, -SWING, SWING)) : Math.asin(clamp((will.acc + ROLL * G * Math.tanh(q.v * 40) + (AIR * q.v * Math.abs(q.v)) / m0 + (G * Math.sin(e) * (RIM + BODY)) / m0) / REACH, -HANG, HANG)), c = BODY * ROD * Math.cos(q.a - e), m1 = RIM + BODY + I / (R * R), m2 = BODY * ROD * ROD + J
    let tm = (((want - q.a) * (will.acc === undefined ? 95 : 150) - q.w * (will.acc === undefined ? 17 : 21)) * (m1 * m2 - c * c) + m1 * BODY * G * ROD * Math.sin(q.a) - c * (RIM + BODY) * G * Math.sin(e)) / (m1 - c / R); tm = clamp(tm, -PULL, PULL); const rel = q.v / R + q.w; if (q.store <= 0 && tm * rel > -1e-6) tm = 0
    const a: S = [q.s, q.v, q.a, q.w, q.store, q.heat, q.high], mix = (k: S, h: number) => a.map((v, i) => v + k[i] * h) as S, sun = will.sun ?? 0, k1 = rate(a, tm, hill, sun), k2 = rate(mix(k1, dt / 2), tm, hill, sun), k3 = rate(mix(k2, dt / 2), tm, hill, sun), k4 = rate(mix(k3, dt), tm, hill, sun), b = a.map((v, i) => v + ((k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) * dt) / 6) as S
    q.sun += q.store >= FULL ? 0 : sun * dt; q.torque = tm; q.power = (b[4] - q.store) / dt; [q.s, q.v, q.a, q.w, q.store, q.heat, q.high] = b; if (q.store > FULL) { q.heat += q.store - FULL; q.store = FULL } if (q.store < 0) { q.heat += q.store; q.store = 0 }
  }
  steer(q, will.turn, dt)
  q.x += Math.sin(q.head) * q.v * M * dt; q.y += Math.cos(q.head) * q.v * M * dt
}
/** To turn it first leans, and the lean turns it. Nearly at rest it simply turns on the spot. */
function steer(q: Wheel, turn: number, dt: number) {
  const v = Math.abs(q.v), slow = clamp((1.7 - v) / 0.9, 0, 1), to = q.air ? q.lean : clamp(Math.atan((v * turn) / G) * (1 - 0.75 * slow), -0.4, 0.4); q.tilt += ((to - q.lean) * 120 - q.tilt * 21) * dt; q.lean += q.tilt * dt
  if (!q.air) q.head += (slow * turn + (1 - slow) * (G * Math.tan(q.lean)) / Math.max(0.8, v)) * dt
}
/** Its feet throw it up: h m high it leaves the ground with vz m/s. The springs were wound up from the store. */
export function leap(q: Wheel, h: number, vz: number) { const b = energy(q); q.w = 0; q.heat += b - energy(q); const e = (RIM + BODY) * (G * h + 0.5 * vz * vz), k = Math.min(1, q.store / (e / DRIVE)); q.store -= (e * k) / DRIVE; q.heat += (e * k) / DRIVE - e * k; q.z = h * k; q.vz = vz * Math.sqrt(k); q.air = true }
/** Standing still, walking, holding out a hand: small sums. took: joules used for moving. */
export function rest(q: Wheel, dt: number, took = 0, sun = 0) { const got = Math.min(sun * dt, FULL - q.store); q.store += got; q.sun += got; const l = Math.min(q.store, LIGHTS * dt + took); q.store -= l; q.heat += l; q.power = got / dt }
/** What it wants on its way to a place. d: how far still, px (minus: it lies behind). Near the end it no longer turns; it rolls the last little bit forth or back. */
export function pilot(q: Wheel, x: number, y: number, last: boolean, top: number): Will & { d: number } {
  const dx = x - q.x, dy = y - q.y, far = Math.hypot(dx, dy), off = near(Math.atan2(dx, dy) - q.head), v = Math.abs(q.v), most = v > 0.9 ? Math.min(6, (G * 0.42) / v) : 6
  const d = dx * Math.sin(q.head) + dy * Math.cos(q.head), beside = Math.abs(dx * Math.cos(q.head) - dy * Math.sin(q.head)), D = 3.1, K = 2.8, L = D / (K * K), curve = (m: number) => (m > L ? Math.sqrt(2 * D * (m - L / 2)) : K * m)
  if (last && (far < 5 || (far < 34 && beside < 4))) { const m = Math.abs(d) / M, r = curve(m), s = Math.sign(d); return { d, v: clamp(s * r, -1.2, top), push: q.v * s > 0 && r < q.v * s + 0.25 ? -s * (m > L ? (D * Math.abs(q.v)) / Math.max(r, 0.3) : K * Math.abs(q.v)) : 0, turn: 0 } }
  const stop = last ? curve(far / M) : top, bend = Math.abs(off) > 0.35 ? Math.max(0.5, 2.6 * (1.2 - Math.min(1, Math.abs(off) / 2.4))) : top, vv = Math.min(top, stop, bend)
  return { d: far, v: vv, turn: clamp(off * 5, -most, most), push: vv === stop && last && q.v > stop - 0.25 ? -D * Math.min(1.2, q.v / Math.max(stop, 0.3)) : 0 }
}
/** A way over the ground, one smooth line: corners are rounded (by no more than `keep` px). For every place on it stands how fast the wheel is to be there:
 *  it speeds up once, goes on evenly and brakes once. Only the lean decides how fast a bend may be taken, and between two bends that lie close together it does not hurry. */
export interface Track { x: number[]; y: number[]; /** speed, m/s, and how it changes, m/s2 */ v: number[]; a: number[]; i: number; /** px from place to place, and how long all of it is */ d: number; all: number }
export const GAIN = 4.2, BRAKE = 3.8, LEAN = 3.5 /* m/s2 to the side: that is a lean of 0.34 */
export function track(points: { x: number; y: number }[], o: { from?: number; to?: number; top?: number; keep?: number } = {}): Track {
  const keep = o.keep ?? 9, top = o.top ?? 6.4, Q = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.5), L: number[][] = [[Q[0].x, Q[0].y]]
  // Each corner becomes a part of a circle: as large a one as fits between its two neighbours and stays near enough to the corner.
  for (let k = 1; k < Q.length - 1; k++) { const [p, c, z] = [Q[k - 1], Q[k], Q[k + 1]], l1 = Math.hypot(c.x - p.x, c.y - p.y), l2 = Math.hypot(z.x - c.x, z.y - c.y), ux = (c.x - p.x) / l1, uy = (c.y - p.y) / l1, vx = (z.x - c.x) / l2, vy = (z.y - c.y) / l2, f = Math.acos(clamp(ux * vx + uy * vy, -1, 1)), h = Math.min(f / 2, 1.35), t = Math.min((keep / (1 / Math.cos(h) - 1 + 1e-6)) * Math.tan(h), l1 * (k === 1 ? 0.9 : 0.5), l2 * (k === Q.length - 2 ? 0.9 : 0.5)); if (f < 0.02) { L.push([c.x, c.y]); continue }
    const ax = c.x - ux * t, ay = c.y - uy * t, bx = c.x + vx * t, by = c.y + vy * t, m = Math.max(2, Math.ceil((t * 2) / 3)), S = Math.sin(f) || 1; for (let i = 0; i <= m; i++) { const a = (i / m) * f, r = t / Math.tan(f / 2), g = r * Math.sin(a), e = r * (1 - Math.cos(a)), nx = (vx - ux * Math.cos(f)) / S, ny = (vy - uy * Math.cos(f)) / S; L.push(f > 3 ? [ax + ((bx - ax) * i) / m, ay + ((by - ay) * i) / m] : [ax + ux * g + nx * e, ay + uy * g + ny * e]) } }
  L.push([Q[Q.length - 1].x, Q[Q.length - 1].y]); let all = 0; const C = L.map((p, i) => (i ? (all += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1])) : 0)), n = Math.max(3, Math.ceil(all / 3) + 1), x: number[] = [], y: number[] = []; for (let i = 0, k = 1; i < n; i++) { const u = (all * i) / (n - 1); while (k < L.length - 1 && C[k] < u) k++; const w = clamp((u - C[k - 1]) / (C[k] - C[k - 1] || 1), 0, 1); x.push(L[k - 1][0] + (L[k][0] - L[k - 1][0]) * w); y.push(L[k - 1][1] + (L[k][1] - L[k - 1][1]) * w) }
  // It cannot lean in no time: into and out of a bend the line goes over softly.
  for (let r = 0; r < 14; r++) { const u = x.slice(), v = y.slice(); for (let i = 1; i < n - 1; i++) { x[i] = (u[i - 1] + 2 * u[i] + u[i + 1]) / 4; y[i] = (v[i - 1] + 2 * v[i] + v[i + 1]) / 4 } }
  all = 0; for (let i = 1; i < n; i++) all += Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]); const d = all / (n - 1), W = Math.max(2, Math.round(9 / d))
  const cap = x.map((_, i) => { const a = Math.max(0, i - W), b = Math.min(n - 1, i + W); if (i - a < 2 || b - i < 2) return top; const t = near(Math.atan2(x[b] - x[i], y[b] - y[i]) - Math.atan2(x[i] - x[a], y[i] - y[a])), s = ((b - a) * d) / 2 / M; return Math.max(0.5, Math.min(top, Math.sqrt((LEAN * s) / Math.max(1e-3, Math.abs(t))))) })
  // A quick straight between two bends is not worth it when it is short; and one speed for a whole round looks calmer than many.
  const win = (L: number[], far: number, f: (a: number, b: number) => number) => L.map((_, i) => { let m = L[i]; for (let j = Math.max(0, i - far); j <= Math.min(n - 1, i + far); j++) m = f(m, L[j]); return m }), open = (px: number) => { const k = Math.round(px / d); return win(win(cap, k, Math.min), k, Math.max) }, v0 = open(56), v1 = open(170), v = v0.map((q, i) => Math.min(cap[i], q < v1[i] * 1.4 ? v1[i] : q)), ds = d / M
  v[0] = Math.min(Math.max(o.from ?? 0, 0.5), Math.max(v[0], o.from ?? 0)); if (o.to !== undefined) v[n - 1] = Math.min(v[n - 1], o.to)
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * GAIN * ds)); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * ds))
  const a = v.map((_, i) => { const p = Math.max(0, i - 2), q = Math.min(n - 1, i + 2); return (v[q] ** 2 - v[p] ** 2) / (2 * (q - p) * ds) }); return { x, y, v, a, i: 0, d, all }
}
/** What it wants now, on this way. d: how far still, px. */
export function follow(q: Wheel, t: Track): Will & { d: number } {
  const n = t.x.length, dist = (i: number) => (t.x[i] - q.x) ** 2 + (t.y[i] - q.y) ** 2; for (let j = t.i + 1; j < Math.min(n, t.i + 14); j++) if (dist(j) <= dist(t.i)) t.i = j
  // Between two places: how far along it really is.
  const i = t.i, k = Math.min(i, n - 2), ex = (t.x[k + 1] - t.x[k]) / t.d, ey = (t.y[k + 1] - t.y[k]) / t.d, s = k + ((q.x - t.x[k]) * ex + (q.y - t.y[k]) * ey) / t.d, at = (L: number[], u: number) => { u = clamp(u, 0, n - 1.001); const j = Math.floor(u); return L[j] + (L[j + 1] - L[j]) * (u - j) }
  const v = Math.abs(q.v), one = M / t.d, far = 12 + v * 5.2, g = s + far / t.d, over = Math.max(0, g - (n - 1)) * t.d, dx = at(t.x, g) + ex * over - q.x, dy = at(t.y, g) + ey * over - q.y, d = Math.max(6, Math.hypot(dx, dy)), off = near(Math.atan2(dx, dy) - q.head), most = v > 0.9 ? Math.min(7, (G * 0.42) / v) : 7, turn = v < 1 ? off * 6 : (2 * v * M * Math.sin(clamp(off, -1.5, 1.5))) / d + off * 0.6
  // The body needs a moment to swing, so it looks a little ahead. A small lack of speed is nobody's business: the motor stays as it is.
  const lead = s + v * 0.13 * one, lack = at(t.v, s + v * 0.02 * one) - q.v, slow = Math.abs(off) > 0.7 ? -1.5 : 0, e = Math.abs(lack) < 0.06 ? 0 : lack - Math.sign(lack) * 0.06, plan = at(t.a, lead)
  return { d: (n - 1 - s) * t.d, v: at(t.v, s), acc: clamp(plan + e * 2.4 + slow, -5.4, 5.4), turn: clamp(turn, -most, most) }
}
/** The feet come down and take what speed is left: a part of it winds into the store, the rest is warmth. */
export function brake(q: Wheel, v: number, a = q.a) { const e0 = energy(q); q.v = v; q.w = 0; q.a = a; const e = Math.max(0, e0 - energy(q)), k = Math.min(e * BACK, FULL - q.store); q.store += k; q.heat += e0 - energy(q); q.power = 0; q.torque = 0 }
/** The springs of the feet push it off: v m/s, paid from the store. */
export function push(q: Wheel, v: number) { const e0 = energy(q); q.v = v; const e = Math.max(0, energy(q) - e0); q.store -= Math.min(q.store, e / DRIVE); q.heat -= energy(q) - e0 }
