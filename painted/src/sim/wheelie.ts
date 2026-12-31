/**
 * Wheelie as a body of the same world: a wheel that Professor A has built, with somebody in it who has two legs.
 *
 *   const wheel = addWheelie(w, p)        after addMan(); at first it is an old ring in the grass at RING, overgrown, and nobody knows what it is
 *   wheel.wakes()                         it lifts itself out of the grass, unfolds two legs and looks
 *   wheel.along()  wheel.goes(X, Y, look) wheel.stays()       what it is about, until something else is said: with the child, to a place, where it is
 *   wheel.pushed(finger)                  a hand on it
 *
 * WHY IT STAYS UPRIGHT. Nothing holds it but its own speed. A wheel that leans to one side turns to that side by itself, and the turn lifts it up again:
 * the push of the turn is speed times turn, and below UP.steady it is less than what the lean pulls down. So fast it leans into its bends and comes back out of every push;
 * slowly it wobbles, more and more; and before it falls it puts its feet down. How the rim rolls and brakes, and how the body hangs in it, is reckoned in ../wheelie/wheel.ts.
 *
 * It has no words, and a temper: whoever is slow is waited for with a foot that taps; whoever pushes it three times is pushed back.
 * It never goes into the water. Over a narrow one it leaps when it is fast enough; else it waits, or has gone round where nobody saw it.
 */
import type { Man } from './man'
import { GRAVITY, SQUASH, STEP, depth, open, outward, toGround } from './ground'
import { bump, type Play } from './things'
import { way, type Point } from './way'
import { die, kick, type Body, type Event, type Part, type World } from './world'
import { M, STEP as FINE, near as turnOf, newWheel, step as rolls, type Wheel } from '../wheelie/wheel'

/** Where the ring lies, in the picture: in the grass beside the way to the pool. */
export const RING: Point = [446, 588]
/** m/s: `steady` is as slow as it stays up by itself, the root of g r / 3 as for any hoop; `down`: slower than this the feet come out; `top`: as fast as it goes; `falls`: rad, it leans too far. `shift`: rad/s2, how much the body can do against a lean by shifting itself. */
export const UP = { steady: 1.7, down: 0.85, top: 7.2, falls: 0.74, shift: 7, tall: 0.86, /** s that it stands before somebody and finds no step to the side, until it leaps */ waits: 0.45 }
/** s: out of the grass, onto the legs for the first time, down into the wheel, up onto the legs. */
export const TIMES = { rise: 1.35, first: 0.95, looks: 1, fold: 0.26, out: 0.36 }
/** So far from the child it stands, and rolls beside it, ground px. */
const SIDE = 40
/** So wide and so high is its picture: whoever stands there behind it is not seen, X and Y on the ground. */
/** From how high over its foot to how high a finger touches it, px of the picture: along the whole of it, from the boots to the rim. */
export const TALL = { /** 0 only for the check: only its knees and its head count */ whole: 1 }
export const tallOf = (W: { pose: string; met: boolean }): [number, number] | null => (!W.met || !TALL.whole ? null : W.pose === 'rest' ? [8, 46] : [8, 80])
export const covers = (X: number, Y: number, x: number, y: number) => Math.abs(x - X) < 29 && (Y - y) * SQUASH > 1 && (Y - y) * SQUASH < 78
export type Pose = 'ring' | 'rise' | 'out' | 'stand' | 'look' | 'wave' | 'point' | 'walk' | 'tap' | 'fold' | 'roll' | 'spin' | 'leap' | /** folded up, low in the grass, awake */ 'rest'
export interface Wheelie extends Body, Part {
  /** It has been met: it is no ring any more. */ met: boolean; pose: Pose; /** s in this pose */ t: number; /** The wheel, its way, its lean, the body that hangs in it. */ q: Wheel
  /** Where it looks when it stands, in sixteenths of a turn: 0 to us, 4 to the right. */ face: number; /** px it has walked */ gait: number; /** s that its eye is open while it is a ring; below 0: shut */ eye: number; /** rad/s: how fast the lean changes, and how fast it turns */ tilt: number; turn: number
  /** The first meeting: from the first move of the ring until it has looked at the child. */ meets: boolean; /** Its light shows the way: it stands at the mouth. */ lamp: boolean; /** what it is about */ task: 'child' | 'place' | 'stay'; at: Point | null; /** It has time: when it has come to its place it folds up and rests there. */ rests: boolean
  here: boolean; wakes(): void; along(): void; goes(X: number, Y: number, look?: Point | null): void; stays(): void; pushed(): void; looks(X: number, Y: number): void; /** It stands there already, awake. */ set(X: number, Y: number): void; reset(): void
  /** Unseen it may go round: how it knows. */ sees: ((X: number, Y: number, s?: number) => boolean) | null; comes: ((goal: Point) => Point | null) | null; /** What the child looks for, and whoever else shall be seen just now: it does not stand before those either. */ shows: (() => Point[]) | null; /** Who sits there and is driven round. */ round: (() => Point[]) | null
}
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
/**
 * One small step of the lean, h s long. `v` m/s, `want` the turn it would like, rad/s, `can` what of its strength the body uses to help. Gives lean, tilt and turn anew.
 * The turn follows the lean, as a rolling hoop's does: that is all that keeps it up.
 */
const GRIP = 6
export const balance = (lean: number, tilt: number, turn: number, v: number, want: number, can: number, h: number, push = 0): [number, number, number] => {
  const g = GRAVITY / 33, s = Math.max(0.05, v), to = clamp(Math.atan((s * want) / g), -0.52, 0.52), help = clamp((to - lean) * 60 - tilt * 11, -UP.shift, UP.shift) * can
  const own = (g * Math.tan(clamp(lean, -1.2, 1.2))) / Math.max(s, UP.steady); turn += (own - turn) * Math.min(1, GRIP * h) + ((2.4 * s) / UP.tall) * tilt * h
  tilt += ((g * Math.sin(lean) - s * turn * Math.cos(lean)) / UP.tall + help - 0.6 * tilt + push) * h; lean += tilt * h; return [lean, tilt, turn] }

export function addWheelie(w: World, p: Play): Wheelie {
  const c = w.child, out: Event[] = [], say = (k: string, v = 40) => out.push({ k, X: W.X, Y: W.Y, v, who: 'wheelie' })
  let /** px that it stays behind its place beside a running child */ falls1 = 0, road: Point[] | null = null, roadT = -9, side = 1, sideT = -9, quick = 0, mood = 2.5, pushes = 0, pushT = -9, loop: Point | null = null, loopT = 0, back = false, lone = 0, stuck = 0, rim = 0, look: Point | null = null, hush = 0, turned = false, bank: Point = [0, 0], round1 = 1, nook: Point | null = null, nookT = -9, /** Places to which it found no way, and when. */ none: [number, number, number][] = []
  const far = (X: number, Y: number) => Math.hypot(X - W.X, Y - W.Y), cv = () => Math.hypot(c.vx, c.vy), go = (q: Pose) => { W.pose = q; W.t = 0 }
  /** Dry, open ground, with room for a wheel. */
  const good = (X: number, Y: number, room = 9) => open(X, Y) >= room && depth(X, Y) <= 0 && depth(X + 6, Y) <= 0 && depth(X - 6, Y) <= 0
  const dry = (X: number, Y: number) => { const l = far(X, Y), n = Math.max(1, Math.ceil(l / 6)); for (let i = 1; i <= n; i++) { const x = W.X + ((X - W.X) * i) / n, y = W.Y + ((Y - W.Y) * i) / n; if (depth(x, y) > 0 || open(x, y) < (i < n ? 3 : 2)) return false } return true }
  const sixteenth = (X: number, Y: number) => ((Math.round((Math.atan2(X - W.X, (Y - W.Y) * SQUASH) / (2 * Math.PI)) * 16) % 16) + 16) % 16
  /** Standing it shows its face: half to the right, or half to the left. */
  const toward = (X: number) => (X >= W.X ? 2 : 14)
  const turns = (to: number) => { if (W.face === to) return true; if ((hush -= STEP) > 0) return false; hush = 0.028; const d = ((to - W.face + 24) % 16) - 8; W.face = (W.face + Math.sign(d) + 16) % 16; return W.face === to }
  /** Whoever stands here stands before somebody whom one wants to see. */
  const stands = (X: number, Y: number) => (W.shows?.() ?? []).some((q) => covers(X, Y, ...q))
  /** Where it wants to be beside the child: on the side where there is room, a little ahead. */
  const beside = (): Point => { const v = cv(), a = v > 25 ? Math.atan2(c.vy, c.vx) : W.X < c.X ? -Math.PI / 2 : Math.PI / 2, at = (s: number): Point => v > 25 ? [c.X + c.vx * 0.3 - Math.sin(a) * s * SIDE, c.Y + c.vy * 0.3 + Math.cos(a) * s * SIDE] : [c.X + s * SIDE, c.Y + 9]
    if (w.t - sideT > 0.5) { sideT = w.t; const own = v > 25 ? ((W.X - c.X) * -Math.sin(a) + (W.Y - c.Y) * Math.cos(a) >= 0 ? 1 : -1) : W.X < c.X ? -1 : 1; const fits = (s: number) => good(...at(s)) && !stands(...at(s)); side = fits(own) || !fits(-own) ? own : -own } if (v > 25) { const a1 = at(side), on = (u: number): Point => [a1[0] + (c.vx / v) * u, a1[1] + (c.vy / v) * u]; /* On both sides somebody would be hidden: it stays a little behind. A wheel comes there by and by, and does not swerve. */ const u = stands(...a1) ? ([-24, -48, 34].find((u) => good(...on(u)) && !stands(...on(u))) ?? 0) : 0; falls1 += clamp(u - falls1, -STEP * 40, STEP * 40); return falls1 && good(...on(falls1)) ? on(falls1) : a1 } falls1 = 0
    // Whoever stands is seen, and what it looks for too: if it stands before one of them, or has no place there, it looks for another one.
    const Q = W.shows?.() ?? [], hides = (X: number, Y: number) => [-6, 6].some((d) => covers(X + d, Y - 4, c.X, c.Y) || covers(X + d, Y + 8, c.X, c.Y) || Q.some((q) => covers(X + d * 2, Y - 4, ...q) || covers(X + d * 2, Y + 8, ...q))), a1 = at(side), shut = (X: number, Y: number) => none.some((n) => w.t - n[2] < 4 && Math.hypot(n[0] - X, n[1] - Y) < 12); if (!hides(...a1) && good(...a1) && !shut(...a1)) { nook = null; return a1 } if (nook && w.t - nookT < 1.5 && !hides(...nook) && Math.hypot(nook[0] - c.X, nook[1] - c.Y) < 190) return nook
    let b = a1, bs = 1e9; for (const r of [44, 60, 80, 104, 132]) for (let i = 0; i < 12; i++) { const X = c.X + Math.cos(i * 0.5236) * r, Y = c.Y + (Math.sin(i * 0.5236) * r) / SQUASH; if (!good(X, Y) || hides(X, Y) || shut(X, Y)) continue; const s = r + far(X, Y) * 0.35 + (dry(X, Y) ? 0 : 90); if (s < bs) { bs = s; b = [X, Y] } } nook = b; nookT = w.t; return b }
  /** The next corner on a dry way there. Null: there is none. */
  const next = (X: number, Y: number): Point | null => { if (dry(X, Y)) { road = null; return [X, Y] } if (!road || w.t - roadT > 0.7) { road = way(W.X, W.Y, X, Y); roadT = w.t } while (road.length > 1 && far(...road[0]) < 16) road.shift(); return dry(...road[0]) ? road[0] : null }
  /** It stands before somebody who wants to be seen. */
  const before = () => covers(W.X, W.Y, c.X, c.Y) || stands(W.X, W.Y)
  const feet = () => { go('out'); W.face = (((Math.round((Math.atan2(Math.sin(W.q.head), Math.cos(W.q.head) * SQUASH) / (2 * Math.PI)) * 8) * 2) % 16) + 16) % 16; W.q.v = 0; loop = null; say('feet', 40) }
  let mark = [0, 0, -9], gives = -9, hides1 = 0
  /** A rock holds it, or it steps to and fro in a corner: it gives that place up for a while. */
  const stalls = () => { if (w.t < gives) return true; if (W.pose === 'walk' && w.t - mark[2] > 0.5) { if (w.t - mark[2] < 0.6 && Math.hypot(W.X - mark[0], W.Y - mark[1]) < 6) { gives = w.t + 0.6; mark[2] = -9; return true } mark = [W.X, W.Y, w.t] } return false }
  const ways = (X: number, Y: number, v: number) => { const l = far(X, Y); if (l < 4) return true; const n = next(X, Y); if (!n || stalls()) return true; if (!turns(sixteenth(...n) & 14)) return false; const d = far(...n) || 1, s = Math.min(v, l * 5); W.X += ((n[0] - W.X) / d) * s * STEP; W.Y += ((n[1] - W.Y) / d) * s * STEP; W.gait += s * STEP; if (W.pose !== 'walk') go('walk'); return false }

  /** In the wheel: which way, how fast. */
  const drive = () => {
    const q = W.q; let X: number, Y: number, v: number, stop = false
    if (loop) { [X, Y] = loop; v = 4; loopT += STEP; if (far(X, Y) < 40 || loopT > 1.6) { loop = null; back = true } }
    else if (W.task === 'child' || back) { [X, Y] = beside(); const l = far(c.X, c.Y), s = cv(); quick = s > 48 ? 0 : quick + STEP; if (l < 90) back = false; const h = Math.sin(q.head) * (X - W.X) + Math.cos(q.head) * (Y - W.Y); v = clamp(s / M + (h / M) * 1.5, 2.2, UP.top); if (quick > 0.6 && l < 80 && (/* it does not come to rest before anybody */ quick > 1.8 || s > 10 || !before())) stop = true; else if (l > 130) v = UP.top }
    else if (W.task === 'place' && W.at) { [X, Y] = W.at; v = 4.4; if (far(X, Y) < 46 && (far(X, Y) < 22 || cv() > 80 || !before())) stop = true } else { X = W.X; Y = W.Y; v = 0; stop = true }
    const n = [...(next(X, Y) ?? [X, Y])] as Point; /* Round whoever sits in its way: Fernip, and his little tree. */ for (const o of W.round?.() ?? []) { const l = far(...n) || 1, ux = (n[0] - W.X) / l, uy = (n[1] - W.Y) / l, ax = o[0] - W.X, ay = o[1] - W.Y, a = ax * ux + ay * uy, b = ux * ay - uy * ax; if (a < -4 || a > 84 || a > l + 10 || Math.abs(b) > 25) continue; const s = b > 0 ? 1 : -1, x = o[0] + uy * s * 34, y = o[1] - ux * s * 34; if (good(x, y, 6)) { n[0] = x; n[1] = y } }
    const off = turnOf(Math.atan2(n[0] - W.X, n[1] - W.Y) - q.head), a = Math.abs(off); /* The child has turned round: no wheel does that. It brakes, puts its feet down, turns and starts anew. */ if (a > 2.1 && W.task === 'child' && !loop && q.v < 5.5) turned = true; else if (a < 1.2) turned = false; if (turned) stop = true; if (stop) v = 0; else v = Math.min(v, Math.max(2.1, 5.8 / (2 * a + 1e-6))) /* round a bend it goes only as fast as it can lean */
    // Water lies before it: over it goes, if it can land; else it brakes.
    const s = q.v * M, fx = Math.sin(q.head), fy = Math.cos(q.head); let wet = 0; if (W.Z <= 0) { for (const d of [9, 14 + s * 0.12, 26 + s * 0.25]) if (depth(W.X + fx * d, W.Y + fy * d) > 0) { wet = d; break } if (wet === 9 && s > 88 && !stop) for (let d = 24; d < 104; d += 8) if (good(W.X + fx * d, W.Y + fy * d, 8) && Math.hypot(W.X + fx * d - X, W.Y + fy * d - Y) < far(X, Y) - 20) { W.vz = (GRAVITY * (d + 6)) / s / 2; W.Z = 0.01; say('hop', 60); break } if (wet && W.Z <= 0) v = 0 }
    if (open(W.X + fx * 16, W.Y + fy * 16) < 4) v = Math.min(v, 1.4)
    const want = W.Z > 0 || stop ? 0 : clamp(off * 3.6, -5.6 / Math.max(1.4, q.v), 5.6 / Math.max(1.4, q.v))
    for (let i = 0; i < 4; i++) { const lean = q.lean, head = q.head; if (W.Z <= 0) { rolls(q, { v, turn: 0, push: v > q.v + 0.6 ? 4 : 0 }); /* A heel in the grass helps it brake. */ if (turned) q.v = Math.max(0, q.v - 6 * FINE) } else { q.s += q.v * FINE; q.x += fx * q.v * M * FINE; q.y += fy * q.v * M * FINE } q.lean = lean; q.head = head; q.tilt = 0; if (W.Z <= 0) { const slow = clamp((UP.steady * 1.35 - q.v) / UP.steady); /* The ground is never quite even. */ [q.lean, W.tilt, W.turn] = balance(q.lean, W.tilt, W.turn, q.v, want, 1 - 0.75 * slow, FINE, slow * 26 * (die(w) - 0.5)); q.head += W.turn * FINE } }
    W.X = q.x; W.Y = q.y; W.vx = Math.sin(q.head) * q.v * M; W.vy = Math.cos(q.head) * q.v * M; rim += Math.abs(q.v) * M * STEP; if (rim > 40) { rim = 0; say('hum', q.v * 14) }
    if (W.Z > 0) { W.Z += W.vz * STEP; W.vz -= GRAVITY * STEP; if (W.Z <= 0) { W.Z = W.vz = 0; say('lands', 60); W.tilt += (die(w) - 0.5) * 1.2 } return }
    stuck = q.v < 0.5 && !stop ? stuck + STEP : 0; if (Math.abs(q.lean) > UP.falls || (q.v < UP.down && W.t > 0.5) || stuck > 0.4) { if (Math.abs(q.lean) > 0.3) say('wobble', 50); feet() } }
  /** Water lies between: from the bank it leaps over it, on its two legs, if there is a bank on the other side. True when it is off. */
  const springs = (g: Point): boolean => { const a0 = Math.atan2(g[1] - W.Y, g[0] - W.X); let b: Point | null = null, bd = 1e9; for (const a of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) { const x = Math.cos(a0 + a), y = Math.sin(a0 + a); let wet = false; for (let d = 8; d < 112; d += 6) { const X = W.X + x * d, Y = W.Y + y * d; if (depth(X, Y) > 0) { if (!wet && d > 26) break; wet = true } else if (open(X, Y) < 4) break; else if (wet && good(X, Y, 6) && !(cv() < 30 && W.task === 'child' && covers(X, Y, c.X, c.Y))) { const s = d + Math.abs(a) * 30; if (s < bd) { bd = s; b = [X, Y] } break } } } if (!b) return false
    const l = far(...b), T = 0.36 + l / 260; W.vx = (b[0] - W.X) / T; W.vy = (b[1] - W.Y) / T; W.vz = (GRAVITY * T) / 2; W.Z = 0.01; W.face = sixteenth(...b) & 14; road = null; go('leap'); say('hop', 60); return true }
  /** Where the way goes through water: to the bank, and over. */
  const crosses = (X: number, Y: number) => { if (stalls()) return false; const g = road?.[0] ?? [X, Y] as Point; if (springs(g)) return true; const l = far(...g) || 1, a0 = Math.atan2(g[1] - W.Y, g[0] - W.X), free = (a: number) => depth(W.X + Math.cos(a) * 9, W.Y + Math.sin(a) * 9) <= 0 && open(W.X + Math.cos(a) * 9, W.Y + Math.sin(a) * 9) >= 4; /* Close to a rock it goes along it until the way is free. */ const a1 = [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9].map((d) => a0 + (d && round1 < 0 ? -d : d)).find(free); if (a1 === undefined || l < 4) return false; if (a1 !== a0) round1 = Math.sin(a1 - a0) > 0 ? 1 : -1; const x = Math.cos(a1), y = Math.sin(a1); W.X += x * 62 * STEP; W.Y += y * 62 * STEP; W.gait += 62 * STEP; turns(sixteenth(...g) & 14); if (W.pose !== 'walk') go('walk'); return true }
  const rolling = (v = 1.6) => { const q = W.q; q.x = W.X; q.y = W.Y; q.v = v; q.w = q.a = q.lean = q.tilt = q.z = q.vz = 0; q.air = false; W.tilt = W.turn = 0; W.Z = 0; go('roll'); quick = stuck = 0; turned = false }

  const W: Wheelie = { id: 'wheelie', m: 31, r: 7, X: 0, Y: 0, Z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, own: true, here: false, met: false, pose: 'ring', t: 0, q: newWheel(), face: 14, gait: 0, eye: -1, tilt: 0, turn: 0, meets: false, lamp: false, task: 'stay', at: null, rests: false, sees: null, comes: null, shows: null, round: null,
    wakes() { if (W.met) return; W.met = W.meets = W.here = true; W.eye = -1; go('rise'); say('wakes', 70) },
    along() { W.task = 'child'; W.at = null; W.lamp = W.rests = false }, goes(X, Y, l = null) { W.task = 'place'; W.at = [X, Y]; look = l; W.rests = false }, stays() { W.task = 'stay'; W.at = null }, looks(X, Y) { look = [X, Y] },
    set(X, Y) { W.met = W.here = true; W.meets = false; W.X = X; W.Y = Y; W.q = newWheel(X, Y); W.face = toward(c.X); go('stand') },
    pushed() { if (W.pose === 'ring') { if (W.eye < 0) W.eye = 0; say('ting', 60); return } if (W.meets || W.pose === 'rise') return; say('rings', 90); if (W.pose === 'rest') { W.tilt = 0; W.q.lean *= -0.8; return } if (w.t - pushT > 14) pushes = 0; if (W.pose !== 'roll') pushes++; pushT = w.t
      const x = W.X - c.X, y = W.Y - c.Y, l = Math.hypot(x, y) || 1; if (W.pose === 'roll') { W.tilt += (die(w) < 0.5 ? -1 : 1) * 1.6; W.q.v = Math.min(UP.top, W.q.v + 0.7); return }
      // The third time it has had enough: it turns once round, comes, and pushes back.
      if (pushes % 3 === 0) { go('spin'); say('whirl', 60); return }
      let b: Point = [W.X + (x / l) * 110, W.Y + (y / l) * 110]; for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const X = W.X + ((x * Math.cos(a) - y * Math.sin(a)) / l) * 110, Y = W.Y + ((x * Math.sin(a) + y * Math.cos(a)) / l) * 110; if (good(X, Y) && dry(X, Y)) { b = [X, Y]; break } } loop = b; loopT = 0; W.q.head = Math.atan2(b[0] - W.X, b[1] - W.Y); W.face = sixteenth(...b) & 14; go('fold') },
    reset() { const [X, Y] = toGround(...RING); Object.assign(W, { X, Y, Z: 0, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, here: false, met: false, pose: 'ring', t: 0, q: newWheel(X, Y, (14 / 16) * 2 * Math.PI), face: 14, gait: 0, eye: -1, tilt: 0, turn: 0, meets: false, lamp: false, task: 'stay', at: null, rests: false }); road = loop = look = nook = null; none = []; mark = [0, 0, -9]; gives = -9; hides1 = 0; roadT = sideT = pushT = -9; quick = pushes = loopT = lone = stuck = rim = hush = 0; mood = 2.5; back = false; side = 1; out.length = 0 },
    mind() {
      W.t += STEP; const l = far(c.X, c.Y), /* Whoever comes to touch it finds it there. */ mine = p.fetch === 'wheelie' && !loop && !W.meets, v = mine ? 0 : cv(); if (W.pose === 'ring') { if (W.eye >= 0 && (W.eye += STEP) > 2.3) W.eye = -1; /* the wind and the grass rock it a little */ const q = W.q; q.w += (-34 * q.lean - 1.7 * q.w + 2.6 * Math.sin(w.t * 0.9) * Math.sin(w.t * 0.37)) * STEP; q.lean += q.w * STEP; return }
      if (W.pose === 'rise') { W.q.lean *= 0.94; if (W.t >= TIMES.rise) { go('out'); W.face = 14; say('stands', 60) } return }
      if (W.pose === 'out') { if (W.t >= (W.meets ? TIMES.first : TIMES.out)) { W.q.lean = 0; W.vx = W.vy = 0; W.face = W.face & 14; go(W.meets ? 'look' : 'stand') } else W.q.lean *= 0.88; return }
      if (W.pose === 'fold') { if (W.t >= TIMES.fold) rolling(loop ? 3.2 : W.task === 'child' ? 3.6 : 2.4); return }
      if (W.pose === 'leap') { W.X += W.vx * STEP; W.Y += W.vy * STEP; W.Z += W.vz * STEP; W.vz -= GRAVITY * STEP; if (W.Z <= 0) { W.Z = W.vz = W.vx = W.vy = 0; say('lands', 60); go('stand') } return }
      if (W.pose === 'rest') { W.vx = W.vy = 0; const q = W.q; q.v = q.a = 0; q.x = W.X; q.y = W.Y; q.lean += ((W.X > (look?.[0] ?? c.X) ? 0.3 : -0.3) * (1 + 0.05 * Math.sin(w.t * 1.1)) - q.lean) * STEP * 4; if (!W.rests || W.task !== 'place' || !W.at || far(...W.at) > 24) go('out'); return }
      if (W.pose === 'roll') { drive() } else W.vx = W.vy = 0
      if (W.pose === 'spin') { if (W.t > 1.05) { const x = c.X - W.X, y = c.Y - W.Y, d = Math.hypot(x, y) || 1; go('stand'); if (d < 46) { kick(w, c, (x / d) * c.m * 26, (y / d) * c.m * 26); say('nudge', 50) } } return }
      // Left behind on the other side of the water, or far away: when nobody looks it has gone round.
      const there: Point = W.task === 'place' && W.at ? W.at : [c.X, c.Y]; lone = far(...there) > 120 && W.sees && !W.sees(W.X, W.Y - 40, -44) ? lone + STEP : 0; if (lone > 1.1 && W.comes) { lone = 0; const e = W.comes(there); if (e && good(...e, 7)) { W.X = e[0]; W.Y = e[1]; W.q.x = e[0]; W.q.y = e[1]; W.Z = 0; road = null; W.q.head = Math.atan2(there[0] - e[0], there[1] - e[1]); W.face = sixteenth(...there) & 14; rolling(4) } }
      if (W.pose === 'roll') return
      if (W.meets) { turns(toward(c.X)); if (W.pose === 'look' && W.t > TIMES.looks) { W.meets = false; go('wave'); say('beeps', 50) } return }
      if (W.pose === 'wave') { if (v > 70 || W.t > 1.1) go('stand'); else return }
      if (mine) { if (W.pose === 'walk') go('stand'); turns(toward(c.X)); return }
      // He comes along with the hat in his hands: it makes room for him.
      const P = w.bodies.find((b) => b.id === 'prof') as Man | undefined; if (P?.to && far(P.X, P.Y) < 36 && !before()) { const tx = P.to.X - P.X, ty = P.to.Y - P.Y, tl = Math.hypot(tx, ty) || 1, dx = W.X - P.X, dy = W.Y - P.Y; if (dx * tx + dy * ty > -6 * tl) { const s = -ty * dx + tx * dy >= 0 ? 1 : -1; for (const [ax, ay] of [[(-ty / tl) * s, (tx / tl) * s], [(ty / tl) * s, (-tx / tl) * s], [tx / tl, ty / tl]]) if (good(W.X + ax * 9, W.Y + ay * 9, 6) && depth(W.X + ax * 9, W.Y + ay * 9) <= 0) { W.X += ax * 96 * STEP; W.Y += ay * 96 * STEP; W.gait += 96 * STEP; if (W.pose !== 'walk') go('walk'); turns(sixteenth(W.X + ax * 40, W.Y + ay * 40) & 14); return } } }
      // On its legs. Whoever runs has it beside him at once; whoever walks is walked with.
      const [bx, by] = W.task === 'child' ? beside() : W.at ?? [W.X, W.Y], d = far(bx, by), start = () => { const n = next(bx, by) ?? [bx, by]; W.q.head = Math.atan2(n[0] - W.X, n[1] - W.Y); W.face = sixteenth(...n) & 14; go('fold') }
      // Whoever has just stopped stands for a moment, and does not trip on the spot. Only a child that runs has it off at once.
      if ((W.pose === 'stand' || W.pose === 'look') && W.t < (before() ? 0.12 : 0.6) && v < 66 && l < 130) { turns(toward(c.X)); return }
      const wide = W.task === 'child' ? l > 90 : W.task === 'place' && d > 30; if (wide && !next(bx, by) && crosses(bx, by)) return
      // In a narrow corner there is no step to the side: then it leaps out of the way, over water if need be.
      hides1 = W.task === 'child' && v < 30 && before() ? hides1 + STEP : 0; if (hides1 > UP.waits) { hides1 = 0; const Q = W.shows?.() ?? []; let b: Point | null = null, bs = 170; /* On the narrowest shelf there is none so near: then a long leap. */ const near2 = [40, 56, 74, 96, 120], far2 = [150, 180, 210]; for (const r of [...near2, ...far2] as number[]) { if (r === far2[0]) { if (b) break; bs = 330 } for (let i = 0; i < 16; i++) { const X = c.X + Math.cos(i * 0.3927) * r, Y = c.Y + (Math.sin(i * 0.3927) * r) / SQUASH; if (!good(X, Y, 8) || /* not through a rock */ [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].some((e) => open(W.X + (X - W.X) * e, W.Y + (Y - W.Y) * e) < -0.9) || [-6, 0, 6].some((e) => covers(X + e, Y + 4, c.X, c.Y) || Q.some((q) => covers(X + e, Y + 4, ...q)))) continue; const s = far(X, Y) + r * 0.2; if (s < bs) { bs = s; b = [X, Y] } } } if (b) { const l = far(...b), T = 0.36 + l / 260; W.vx = (b[0] - W.X) / T; W.vy = (b[1] - W.Y) / T; W.vz = (GRAVITY * T) / 2; W.Z = 0.01; W.face = sixteenth(...b) & 14; road = nook = null; go('leap'); say('hop', 60); return } }
      if (W.task === 'child') { if (((v > 66 && l > 34) || l > 130) && dry(...(next(bx, by) ?? [bx, by]))) { start(); return } if (d > (W.pose === 'walk' || before() ? 5 : 26) && (before() || (l > 30 && !(v < 20 && l < 60))) && !ways(bx, by, before() ? 92 : 52)) return; if (d > 5 && before()) { none = none.filter((n) => w.t - n[2] < 4); none.push([bx, by, w.t]); nook = null } }
      else if (W.task === 'place') { if (d > 110) { start(); return } if (d > 5 && !ways(bx, by, /* past the child it hurries */ before() ? 92 : 48)) return }
      if (W.pose === 'walk') go('stand'); const [lx] = W.task === 'place' && look ? look : [c.X]; if (!turns(toward(lx))) return
      if (W.rests && W.task === 'place' && W.t > 0.5) { W.q.lean = 0; W.q.head = ((W.face / 16) * 2) * Math.PI; go('rest'); say('hop', 40); return }
      // It has no patience: it looks about, and then a foot taps.
      if (W.pose === 'stand') { if (W.t > mood) { mood = 3.5 + die(w) * 4; const taps = die(w) < 0.55; go(taps ? 'tap' : 'look'); if (taps) say('tap', 30) } } else if (W.pose === 'point') { if (W.t > 1.4) go('stand') } else if (W.t > (W.pose === 'tap' ? 0.95 : 1.8)) go('stand') },
    bump(_, E) { if (W.here && W.pose !== 'rise' && W.pose !== 'spin') {
        const vx = W.vx, vy = W.vy; for (const b of w.bodies) { const t = b as Body & { here?: boolean; by?: string | null; light?: boolean }; if (b === W || /* Whoever has a way to go gets past it. */ (b.id === 'prof' && (b as Man).to) || t.here === false || t.light || t.by || b.Z > 24 || W.Z > 16 || Math.abs(b.X - W.X) > 40 || Math.abs(b.Y - W.Y) > 40) continue; const v = bump(w, b, W, 0.15, E); if (v > 14) { E.push({ k: 'bump', X: (b.X + W.X) / 2, Y: (b.Y + W.Y) / 2, v, who: 'wheelie', by: b.id, of: 'stone', m: W.m }); if (v > 40) E.push({ k: 'rings', X: W.X, Y: W.Y, v, who: 'wheelie' }) } }
        const dx = W.vx - vx, dy = W.vy - vy, q = W.q; if (W.pose === 'roll') { const s = Math.sin(q.head), k = Math.cos(q.head); q.v = Math.max(0, q.v + clamp((dx * s + dy * k) / M, -2, 1)); W.tilt += clamp((dx * k - dy * s) / M, -2, 2) * 0.7 }
        else if (dx || dy) { W.vx = W.vy = 0; if (Math.hypot(dx, dy) > 60 && W.pose === 'stand' && W.task === 'child') { const X = W.X + dx, Y = W.Y + dy; if (good(X, Y)) { loop = [W.X + dx * 1.2, W.Y + dy * 1.2]; loopT = 0; q.head = Math.atan2(dx, dy); W.face = sixteenth(W.X + dx, W.Y + dy) & 14; go('fold') } } }
        for (let i = 0; i < 3; i++) { const o = open(W.X, W.Y) - 4; if (o >= 0) break; const n = outward(W.X, W.Y); W.X += n[0] * (0.05 - o); W.Y += n[1] * (0.05 - o); if (W.pose === 'roll') q.v *= 0.94 } q.x = W.X; q.y = W.Y }
      // Water is no ground for it: at the edge it stops and puts its feet down, and whatever has pushed it in, out it leaps again.
      if (W.Z <= 0 && W.pose !== 'ring' && W.pose !== 'leap') { if (depth(W.X, W.Y) <= 0) bank = [W.X, W.Y]; else { const d = far(...bank); if (d < 7) { W.X = bank[0]; W.Y = bank[1]; W.q.x = W.X; W.q.y = W.Y; W.vx = W.vy = 0; if (W.pose === 'roll') { if (W.q.v > 1.2) say('wobble', 50); W.q.v = 0; feet() } } else { const T = 0.3 + d / 260; W.vx = (bank[0] - W.X) / T; W.vy = (bank[1] - W.Y) / T; W.vz = (GRAVITY * T) / 2; W.Z = 0.01; road = null; go('leap'); say('hop', 60) } } }
      if (out.length) E.push(...out.splice(0)); } }
  W.reset(); w.bodies.push(W); w.parts.push(W); return W
}
