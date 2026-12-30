/**
 * The world of the first page: bodies that are moved by forces, in steps of 1/60 s. No page, no clock, one seeded die.
 *
 *   const w = newWorld(x, y, seed)        (x, y) in the picture
 *   const events = step(w, wish)          one step; `wish` comes from finger.ts
 *
 * ORDER OF A STEP: wish, minds, legs, arms, fields, move, bumps, walls, waves.
 *
 * THE SEAM FOR THINGS, HANDS AND FERNIP. This file knows the child and its feet and nothing else. All others are Parts:
 *
 *   w.parts.push({ mind(w, wish), arm(w, wish), field(w), bump(w, events), wave(w, events) })     each of them may be left out
 *
 *   - A thing is a Body in `w.bodies` (the child is there too, always as bodies[0]). `move()` below carries every body that
 *     is not `held`, `own` or asleep; what rolls, floats or flies writes its speed in `field`.
 *   - A pull on somebody: add newtons in this scale (kg px/s2) to `body.fx, fy` in `arm` or `field`. They count in the
 *     same step for the child's legs (which work against it) and are cleared at the end of the step. Pull both ends equally.
 *   - A blow: `kick(body, jx, jy)` changes the speed at once by impulse / mass, and says so to the child (it may stumble).
 *   - What a held thing takes from the wish to run: write `w.child.ease` (1 free, 0 it stands) in `arm`; it is 1 again next step.
 *   - `w.child.cap`: no faster than this, `w.child.tow`: how somebody else moves its feet. Both are written anew in every step, like `ease`.
 *   - The hand that is wanted: `wish.hold` (which thing, and where the finger is); the thing that shall be gone to: `wish.goal.thing`.
 *   - Pictures: feel.ts, `things.push({ y, draw })`. Which thing lies under a finger: the `pick` given to makeFinger().
 */
import { GRAVITY, SQUASH, STEP, depth, ends, isWater, kind, open, outward, rise, shoal, stoneAt, toGround, type Kind } from './ground'
import { RUN, WALK, legs } from './legs'
import { landing } from './leap'
import { near, onward, way, type Point } from './way'

export interface Body { id: string; X: number; Y: number; Z: number; vx: number; vy: number; vz: number; /** kg */ m: number; /** px */ r: number; fx: number; fy: number; held?: boolean; asleep?: boolean; /** Its part moves it itself. */ own?: boolean }
export interface Child extends Body {
  on: Kind; /** px of water about its legs, and the same grown soft */ deep: number; wade: number
  /** What its legs do just now, px/s2. */ px: number; py: number; /** What it wishes, px/s. */ wx: number; wy: number
  /** 0 to 1: how hard it brakes with its heels. */ skid: number; /** s left of being off its balance, and the way it was thrown. */ stumble: number; hitX: number; hitY: number
  /** s left of holding itself up at a brink. */ brink: number; /** s left of sitting on the ground. */ sat: number; /** s left of bending down for something in its stride. */ stoop: number
  air: { t: number; T: number; far: number; /** what it jumps over: that does not get in the way of its boots */ over?: string } | null; /** see the seam */ ease: number; /** The hand holds something heavy: no faster than this, px/s. */ cap: number; /** Its heels are dug in: the ground holds it so much better. */ brace: number; /** Somebody or something moves its feet while no finger does, px/s: it is pulled along, or steps after its throw. */ tow: [number, number] | null
  goal: { path: Point[]; /** px before the last corner at which it stops */ stop: number; top: number; stuck: number; best: number; thing?: string; /** s it has gone */ t: number; /** It is too fast to stop there: it brakes, and does not turn back for the last few px. */ over: boolean; /** It is in the air, or has just come down: then the way is looked at again, but not where it leads. */ leapt?: boolean } | null
}
/** `way`: the wished speed in ground px/s. `goal`: a place that was tapped, or a thing that is locked; it is given once, when it is new. */
export interface Wish { way: [number, number]; goal?: { X: number; Y: number; stop?: number; thing?: string; /** a heavy one that is run into */ through?: boolean } | null; /** One hand per finger: the thing, and how far the finger has moved since it took hold, ground px. */ hold?: { thing: string; X: number; Y: number }[]; flick?: { thing: string; vx: number; vy: number }; /** A quick stroke is being drawn with something light in the hand: the arm goes back for the throw. */ wind?: { vx: number; vy: number }; /** A tap on what is in the hand: it falls. */ drop?: string; /** The space bar: gone down just now, and still down. */ press?: boolean; grab?: boolean }
export const STILL: Wish = { way: [0, 0] }
export interface Event { k: 'step in' | 'step out' | 'leap' | 'land' | 'splash' | 'wall' | 'skid' | 'stumble' | 'there' | string; X: number; Y: number; /** how much, px/s */ v: number; who?: string; /** who ran into it, what it is made of, its weight */ by?: string; of?: 'stone' | 'wood' | 'nut' | 'fur'; m?: number; /** k is 'words': what `who` says; feel.ts puts it into a bubble. */ text?: string }
export interface Part { mind?(w: World, wish: Wish): void; arm?(w: World, wish: Wish): void; field?(w: World): void; bump?(w: World, e: Event[]): void; wave?(w: World, e: Event[]): void }
export interface World { first: number; n: number; t: number; seed: number; child: Child; bodies: Body[]; parts: Part[] }
export const newWorld = (x: number, y: number, seed = 1): World => {
  const [X, Y] = toGround(x, y), child: Child = { id: 'child', X, Y, Z: 0, vx: 0, vy: 0, vz: 0, m: 30, r: 7, fx: 0, fy: 0, own: true, on: kind(X, Y), deep: 0, wade: 0, px: 0, py: 0, wx: 0, wy: 0, skid: 0, stumble: 0, hitX: 0, hitY: 0, brink: 0, sat: 0, stoop: 0, air: null, ease: 1, cap: 1e9, brace: 1, tow: null, goal: null }
  return { first: (seed * 7919 + 17) % 2147483647, n: 0, t: 0, seed: (seed * 7919 + 17) % 2147483647, child, bodies: [child], parts: [] }
}
/** From the beginning: the same die, the same clock. */
export const renew = (w: World) => { w.n = w.t = 0; w.seed = w.first; Object.assign(w.child, { vx: 0, vy: 0, px: 0, py: 0, wx: 0, wy: 0, wade: 0, ease: 1 }) }
/** The one die of the world, 0 to 1. */
export const die = (w: World) => ((w.seed = (w.seed * 16807) % 2147483647) / 2147483647)
/** A blow, kg px/s. Whoever stands on two legs and gets a hard one loses its balance for a moment. */
export const kick = (w: World, b: Body, jx: number, jy: number, e?: Event[]) => {
  b.vx += jx / b.m; b.vy += jy / b.m; b.asleep = false; const v = Math.hypot(jx, jy) / b.m
  if (b === w.child && v > 45) { const c = w.child; c.stumble = Math.max(c.stumble, Math.min(0.55, 0.2 + v / 260)); c.hitX = jx / b.m / v; c.hitY = jy / b.m / v; e?.push({ k: 'stumble', X: c.X, Y: c.Y, v }) }
}

/** To a place on the other bank: whether the way is looked at again after a leap, and how nearly a leap has to go where the way goes (1: just there). */
export const LEAPS = { onward: true, ahead: 0.85 }
/** The child goes to a tapped place: along the corners of the way, and it begins to brake in time. */
function follow(c: Child, e: Event[]): [number, number] {
  const g = c.goal!, P = g.path; while (P.length > 1 && Math.hypot(P[0][0] - c.X, P[0][1] - c.Y) < 9) P.shift()
  // Whoever leapt past a corner does not go back to it, and whoever has come over the water stays over it.
  if (c.air) g.leapt = true; else if (g.leapt) { g.leapt = false; if (P.length > 1 && LEAPS.onward) { P.splice(0, P.length, ...onward(c.X, c.Y, P)); g.best = 1e9; g.stuck = 0 } }
  if (P.length > 1) { const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1]; if ((c.X - P[0][0]) * ax + (c.Y - P[0][1]) * ay > 0 && Math.hypot(P[0][0] - c.X, P[0][1] - c.Y) < 26) P.shift() }
  let d = Math.hypot(P[0][0] - c.X, P[0][1] - c.Y), rest = d - g.stop; for (let i = 1; i < P.length; i++) rest += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])
  g.t += STEP; if (rest < g.best - 0.5) { g.best = rest; g.stuck = 0 } else if (!c.air && /* it ran too far and is on its way back */ (P[0][0] - c.X) * c.vx + (P[0][1] - c.Y) * c.vy < 12 * d) g.stuck += STEP
  const v = Math.hypot(c.vx, c.vy); if ((rest < 1.2 && v < 12) || g.stuck > 0.8 || rest < -20 || (g.over && ((P[0][0] - c.X) * c.vx + (P[0][1] - c.Y) * c.vy <= 0 || v < 14))) { c.goal = null; e.push({ k: 'there', X: c.X, Y: c.Y, v, who: g.thing }); return [0, 0] }
  // As fast as it can still stop: the brakes of the slipperiest ground on the way count.
  let b = 1e9; for (const u of [0, 0.4, 0.8, 1]) b = Math.min(b, BRAKE[kind(c.X + (P[0][0] - c.X) * u, c.Y + (P[0][1] - c.Y) * u)]); const s = Math.max(0, rest), top = Math.min(g.top, s * 6.5, Math.sqrt(2 * 0.72 * b * Math.max(0, s - v * 0.05))), k = Math.max(top, s > 1.5 ? 8 : 0) / (d || 1)
  return [(P[0][0] - c.X) * k, (P[0][1] - c.Y) * k]
}
const BRAKE: Record<Kind, number> = { path: 340, grass: 340, tall: 340, gravel: 230, wet: 100, ankle: 250, knee: 220, rock: 330, sand: 340 }

export function step(w: World, wish: Wish): Event[] {
  const c = w.child, E: Event[] = [], call = (k: 'mind' | 'arm') => { for (const p of w.parts) p[k]?.(w, wish) }
  // ---- wish
  if (wish.goal) { const G = wish.goal, P = way(c.X, c.Y, G.X, G.Y); const v = Math.hypot(c.vx, c.vy); let l = 0, x = c.X, y = c.Y; for (const p of P) { l += Math.hypot(p[0] - x, p[1] - y); [x, y] = p }; c.goal = { path: P, stop: G.stop ?? 0, top: G.through ? RUN : WALK + (RUN - WALK) * Math.min(1, Math.max(0, (l - 45) / 45)), stuck: 0, best: 1e9, thing: G.thing, t: 0, over: P.length === 1 && !G.thing && (P[0][0] - c.X) * c.vx + (P[0][1] - c.Y) * c.vy > 0.7 * l * v && l < (v * v) / (2 * 0.72 * BRAKE[c.on]) + v * 0.05 } }
  const asked = Math.hypot(wish.way[0], wish.way[1]) > 0.5; if (asked && !wish.goal) c.goal = null
  c.ease = 1; c.cap = 1e9; c.brace = 1; c.tow = null; call('mind')
  // ---- arms and fields come before the legs, so that legs feel in the same step what pulls at the child
  call('arm'); for (const p of w.parts) p.field?.(w)
  // ---- legs
  if (c.air) { c.px = c.py = 0; c.vx += (c.fx / c.m) * STEP; c.vy += (c.fy / c.m) * STEP; if (c.goal) follow(c, E); c.wx = wish.way[0]; c.wy = wish.way[1]; c.skid = 0 } else {
    let W = c.goal ? follow(c, E) : [wish.way[0], wish.way[1]] as [number, number]; if (c.tow && !asked && !c.goal) W = [c.tow[0], c.tow[1]]; { const l = Math.hypot(W[0], W[1]), k = c.ease * Math.min(1, c.cap / (l || 1)); W = c.sat > 0 ? [0, 0] : [W[0] * k, W[1] * k] } W = shore(c, W); c.on = kind(c.X, c.Y); const v0 = Math.hypot(c.vx, c.vy), s = shoal(c.X, c.Y), r = legs([c.vx, c.vy], W, c.on, rise(c.X, c.Y), [c.fx / c.m + s[0], c.fy / c.m + s[1]], undefined, c.stumble > 0 ? 0.45 : c.brace)
    ;[c.vx, c.vy] = r.v;[c.px, c.py] = r.push; [c.wx, c.wy] = W
    // Heels in: they brake with (nearly) all the ground gives, and it is fast.
    const against = v0 > 1 ? -(c.px * c.vx + c.py * c.vy) / v0 / BRAKE[c.on] : 0, hard = against > 0.55 ? Math.min(1, Math.max(0, (v0 - 38) / 50)) : 0; if (hard > 0.3 && c.skid <= 0.3) E.push({ k: 'skid', X: c.X, Y: c.Y, v: v0 }); c.skid += (hard - c.skid) * (hard > c.skid ? 0.45 : 0.2)
  }
  c.stumble = Math.max(0, c.stumble - STEP); c.brink = Math.max(0, c.brink - STEP); c.sat = Math.max(0, c.sat - STEP); c.stoop = Math.max(0, c.stoop - STEP)
  // ---- move
  edge(w, wish, E)
  for (const b of w.bodies) { if (b.held || b.asleep || (b.own && b !== c)) continue; b.X += b.vx * STEP; b.Y += b.vy * STEP }
  if (c.air) { const a = c.air; a.t += STEP; if (a.t >= a.T - 1e-9) { c.air = null; c.Z = c.vz = 0; c.on = kind(c.X, c.Y); E.push({ k: isWater(c.on) ? 'splash' : 'land', X: c.X, Y: c.Y, v: (GRAVITY * a.T) / 2 }) } else { c.Z = (GRAVITY / 2) * a.t * (a.T - a.t); c.vz = GRAVITY * (a.T / 2 - a.t) } }
  // ---- bumps, walls, waves
  for (const p of w.parts) p.bump?.(w, E)
  walls(w, E)
  const d = c.air ? 0 : depth(c.X, c.Y); if (d > 1 && c.deep <= 1 && !c.air) E.push({ k: 'step in', X: c.X, Y: c.Y, v: Math.hypot(c.vx, c.vy) }); if (d <= 1 && c.deep > 1 && !c.air) E.push({ k: 'step out', X: c.X, Y: c.Y, v: Math.hypot(c.vx, c.vy) }); c.deep = d; c.wade += (d - c.wade) * 0.22; if (c.wade < 0.05) c.wade = 0
  for (const p of w.parts) p.wave?.(w, E)
  for (const b of w.bodies) b.fx = b.fy = 0
  w.n++; w.t = w.n * STEP; return E
}
/** Where the page ends there is only open grass: the legs brake by themselves over the last px, and nobody runs into nothing. */
const shore = (c: Child, [x, y]: [number, number]): [number, number] => { const [l, r, b] = ends(c.X, c.Y), most = (d: number) => Math.sqrt(560 * Math.max(0, d - 1)); return [Math.max(-most(l), Math.min(most(r), x)), Math.min(most(b), y)] }
/** So far it goes on straight ahead: to the place itself, or to the first corner where the way really turns. Nobody leaps past that one. */
const turns = (c: Child, P: Point[]) => { let x = P[0][0] - c.X, y = P[0][1] - c.Y, l = Math.hypot(x, y); for (let i = 1; i < P.length; i++) { const a = P[i][0] - P[i - 1][0], b = P[i][1] - P[i - 1][1], q = Math.hypot(a, b); if (x * a + y * b < 0.8 * Math.hypot(x, y) * q) break; l += q; x = a; y = b } return l }
/** At the edge of the water: a leap, if one can land; whoever is slow and wants nothing holds itself up on the stone; else in it goes. */
function edge(w: World, wish: Wish, E: Event[]) {
  const c = w.child; if (c.air || isWater(c.on) || c.stumble > 0) return; const v = Math.hypot(c.vx, c.vy); if (v < 3) return
  const q = 2.5 + v * 0.03, X = c.X + (c.vx / v) * q, Y = c.Y + (c.vy / v) * q; if (depth(X, Y) <= 0) return
  const wants = c.goal || Math.hypot(wish.way[0], wish.way[1]) > 0.5, last = c.goal && c.goal.path[c.goal.path.length - 1], most = last ? turns(c, c.goal!.path) + 3 : 1e9
  /* To a place that is known nobody leaps aside: just after a corner the legs still carry it the old way, and there it would come down wrong. */ const to = c.wx * c.vx + c.wy * c.vy, fits = c.goal ? to > LEAPS.ahead * v * Math.hypot(c.wx, c.wy) : to > 0; if (wants && to > 0) { if (!fits) return; const l = landing(c.X, c.Y, c.vx, c.vy, most); if (l) { c.vx = l.way[0] * v; c.vy = l.way[1] * v; c.air = { t: 0, T: l.T, far: l.far }; E.push({ k: 'leap', X: c.X, Y: c.Y, v }) } return }
  if (stoneAt(c.X, c.Y) >= 0 && v < 60) { c.vx = c.vy = 0; if (c.brink <= 0) E.push({ k: 'brink', X: c.X, Y: c.Y, v }); c.brink = 0.75 }
}
/** Nobody goes through trunks and walls: out again, and what was the speed into it is gone. */
function walls(w: World, E: Event[]) {
  const c = w.child; for (let i = 0; i < 3; i++) { const o = open(c.X, c.Y); if (o >= 0) break; const n = outward(c.X, c.Y), into = c.vx * n[0] + c.vy * n[1]; c.X += n[0] * (0.02 - o); c.Y += n[1] * (0.02 - o); if (into < 0) { if (into < -70) { kick(w, c, -into * 1.18 * n[0] * c.m, -into * 1.18 * n[1] * c.m, E); E.push({ k: 'wall', X: c.X - n[0] * 5, Y: c.Y - n[1] * 5, v: -into }) } else { c.vx -= into * n[0]; c.vy -= into * n[1] } } }
}
/** A place to stand for whoever comes from outside: into the open, on the ground. */
export const put = (w: World, x: number, y: number) => { const c = w.child, [X, Y] = near(...toGround(x, y)); c.X = X; c.Y = Y; c.Z = c.vx = c.vy = c.vz = 0; c.air = c.goal = null; c.stumble = c.skid = c.brink = c.sat = c.stoop = 0; c.tow = null; c.deep = c.wade = depth(X, Y); c.on = kind(X, Y) }
void SQUASH
