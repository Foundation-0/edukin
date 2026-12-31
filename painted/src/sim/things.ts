/**
 * The things of the meadow: bodies with a weight that roll, fly, float and are held. It joins the world as a Part (world.ts).
 *
 *   const p = addThings(w)          stones of 9, 20 and 38 kg, one acorn, one log, the reeds, the dandelions; and Fernip (fernip.ts)
 *   p.hands                         what the child holds just now: at most two grips
 *   p.at(thing)                     where somebody would take hold of it
 *
 * All in ground px (ground.ts). A grip is a spring between two bodies: both feel the same pull, so weight is felt without a word.
 */
import { HIGH } from './leap'
import { GRAVITY, GROUND, SQUASH, STEP, STONES, cliff, depth, isWater, kind, open, outward, rise, shoal, store, toGround } from './ground'
import { RUN, WALK } from './legs'
import { kick, type Body, type Event, type Wish, type World } from './world'
import { current, height, slope, throwIn, turnRings, type Ring } from './waves'
import { way } from './way'
import { plants } from '../growth'
import { wayD } from '../place'
import { clocksAt } from './meadow'
import { makeFernip, type Fernip } from './fernip'
import { flutter } from './hat'

export type What = 'acorn' | 'stone' | 'log' | 'clock' | 'hat' | 'button'
/** `prof`: on his head or in his hands. `feet`: it walks, and nobody knows on whose. */
/** `cobblet`: it wears it, or holds it out. `stone`: a stone lies on its brim. `branch`: it hangs on one. */
export type Holder = 'child' | 'fernip' | 'both' | 'prof' | 'feet' | 'stone' | 'branch' | 'cobblet' | null
export interface Thing extends Body {
  what: What; /** a tap takes it, and it stays in the hand */ light: boolean; /** it gives back so much of a fall */ bounce: number; floats: boolean
  by: Holder; /** s since nobody holds it */ loose: number; /** it is in the water */ wet: boolean
  /** The log: the way it lies, how fast it turns, half its length. */ a: number; w: number; half: number
  /** The dandelion in the hand: seeds left, and which one of the meadow it was. */ seeds: number; from: number
  /** It is there. */ here: boolean; /** A gust that has it just now: the speed of the air round it, px/s, the third one up. Only the hat and the acorn know it. */ air: [number, number, number] | null; /** How the water goes under it, ground px/s, where a story knows it better than the brook does (pool.ts). */ drift?: [number, number] | null
}
/** A hand on something. (ox, oy): where it was, seen from the child, when it was taken; (X, Y): how far the finger has gone since. */
export interface Grip { thing: string; ox: number; oy: number; X: number; Y: number; finger: boolean; key: boolean; t: number; /** along the log */ u: number; /** the pull, kg px/s2, on the child */ fx: number; fy: number; /** px from child to the place it holds */ far: number; /** s that it has pulled as hard as it can and nothing came */ strain: number; /** how far it has leaned into the pull, 0 to 1 */ lean: number }
/** A reed: a spring that stands. `b`: how far it leans to the right, radians. */
export interface Reed { id: string; X: number; Y: number; tall: number; b: number; v: number; held: boolean }
export interface Clock { X: number; Y: number; /** 0 full, 1 half, 2 bare */ full: number; back: number; gone: boolean }
export interface Play {
  things: Thing[]; hands: Grip[]; rings: Ring[]; reeds: Reed[]; clocks: Clock[]; fernip: Fernip; acorn: Thing; /** Professor A's hat. It is only here when a story has brought it (wish.ts). */ hat: Thing; /** A red button from his treasures, and what he brings to play with just now: the acorn or the button. */ button: Thing; toy: Thing; say: Event[]
  /** What a story has put there for a hand, in this step: where it is. It is no body; the story says what comes of the hand (`ask`). */ extra: Map<string, [number, number, number]>
  /** A hand is at the hat while somebody else still has it, or at Professor A: the story says what comes of that. */ ask: ((id: string, finger: boolean) => boolean) | null
  /** The child has what Fernip would like, and the story says that a hand on him gives it to him. Then nobody pulls his tail. */ begs: (() => boolean) | null
  /** The way the child has gone or wished to go at last, one long. */ face: [number, number]
  /** A thing that it goes to and will take. */ fetch: string | null; /** Until this hour the wind has his hat: no hand holds it. */ blown: number; step: number
  /** The arm goes back for a throw (0 to 1), and the throw that is on its way: the hand opens where it is fastest. */ cock: number; cast: { thing: string; vx: number; vy: number; t: number } | null
  /** It has put the acorn down on purpose, and does not pick it up again before it has gone away from it. */ left: boolean; /** On which side of it the child stands when it works there: -1 to the left, 1 to the right. Whoever helps it is on the other side, and nobody covers the thing between them. */ side: Record<string, number>
  of(id: string): Thing | undefined; grip(id: string): Grip | undefined; carried(): Thing | null; at(id: string): [number, number]; pullable(id: string): boolean; drop(id: string): void; tear(id: string): void; /** A finger that pulled at the tail has done its work: it has to be lifted before it can do so again. */ spent(): void; /** What two pulled at has come loose: every finger that is on the glass has done its work. */ loosed(): void; take(id: string, finger: boolean, key?: boolean): boolean; /** The hand stays on something of the story. */ hold(id: string, finger: boolean): void; reset(): void
}
/** A spring of the arm, kg/s2; its damping; the most it holds, kg px/s2 (260 N); from how far one takes hold, px. Then from the child to the rim of the thing: an arm that is bent, and where the hand slips off. */
export const ARM = { k: 900, z: 0.6, most: 8500, reach: 30, bent: 11, open: 28, hand: 0.5 }
/** Whoever hauls goes no faster than the weight lets him: 100 px/s with 9 kg, 62 with 20, 42 with 38, 53 with the log. */
export const HAUL = { pace: (m: number) => 100 * (9 / m) ** 0.6, /** what is pulled is lifted a little too, and so the ground holds it less */ lift: 0.5, /** heels in: so much more its legs hold on any ground */ brace: 3.4 }
/** s from the lifted finger to the open hand; how near a loose acorn is scooped up in the stride, px. */
export const THROW = { open: 0.05 }, SCOOP = 14, STOOP = 0.36
const PLACES: [string, What, number, number, number, number][] = [['stone9', 'stone', 459, 806, 9, 4.4], ['stone20', 'stone', 390, 664, 20, 5.6], ['stone38', 'stone', 453, 495, 38, 7], ['acorn', 'acorn', 463, 779, 0.02, 3], ['log', 'log', 353, 664, 26, 3.6]]
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const thing = (id: string, what: What, x: number, y: number, m: number, r: number): Thing => { const [X, Y] = toGround(x, y); return { id, what, X, Y, Z: 0, vx: 0, vy: 0, vz: 0, m, r, fx: 0, fy: 0, light: m < 1, bounce: what === 'acorn' ? 0.35 : 0.2, floats: what === 'acorn' || what === 'log' || what === 'hat' || what === 'button', by: null, loose: 9, wet: false, a: what === 'log' ? 1.33 : 0, w: 0, half: what === 'log' ? 27.5 : 0, seeds: 0, from: -1, here: what !== 'clock' && what !== 'hat' && what !== 'button', air: null } }
/** The place of a log that is nearest to a point: how far along it from its middle. */
export const along = (t: Thing, X: number, Y: number) => clamp((X - t.X) * Math.cos(t.a) + (Y - t.Y) * Math.sin(t.a), -t.half + t.r, t.half - t.r)
const spot = (t: Thing, u: number): [number, number] => [t.X + Math.cos(t.a) * u, t.Y + Math.sin(t.a) * u]
/** How hard it is to turn, kg px2. */
const inert = (t: Thing) => (t.half ? (t.m * (2 * t.half) ** 2) / 12 : 1e12)
/** A push at a place of a thing: (rx, ry) from its middle. */
const push = (t: Thing, jx: number, jy: number, rx: number, ry: number) => { t.vx += jx / t.m; t.vy += jy / t.m; if (t.half) t.w += (rx * jy - ry * jx) / inert(t) }

/**
 * One push along the line between two bodies, equal and opposite. `e`: how much of the speed comes back. Gives how fast they met, or 0.
 * A log is a capsule: the push has a lever there and turns it.
 */
export function bump(w: World, a: Body, b: Body, e: number, E?: Event[]): number {
  const A = a as Thing, B = b as Thing, ua = A.half ? along(A, b.X, b.Y) : 0, ub = B.half ? along(B, a.X, a.Y) : 0, p = A.half ? spot(A, ua) : [a.X, a.Y], q = B.half ? spot(B, ub) : [b.X, b.Y]
  let dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy); const R = a.r + b.r; if (d >= R) return 0; if (d < 1e-6) { dx = 1; dy = 0; d = 1 }
  const nx = dx / d, ny = dy / d, ra = [p[0] - a.X, p[1] - a.Y], rb = [q[0] - b.X, q[1] - b.Y], wa = A.half ? A.w : 0, wb = B.half ? B.w : 0
  const vn = (b.vx - wb * rb[1] - (a.vx - wa * ra[1])) * nx + (b.vy + wb * rb[0] - (a.vy + wa * ra[0])) * ny
  if (vn < 0) { const ca = A.half ? (ra[0] * ny - ra[1] * nx) ** 2 / inert(A) : 0, cb = B.half ? (rb[0] * ny - rb[1] * nx) ** 2 / inert(B) : 0, j = (-(1 + (vn < -12 ? e : 0)) * vn) / (1 / a.m + 1 / b.m + ca + cb)
    kick(w, a, -j * nx, -j * ny, E); kick(w, b, j * nx, j * ny, E); if (A.half) A.w -= (ra[0] * ny - ra[1] * nx) * j / inert(A); if (B.half) B.w += (rb[0] * ny - rb[1] * nx) * j / inert(B) }
  // Then they are moved apart, the lighter one more.
  const o = R - d + 0.01, k = 1 / a.m + 1 / b.m; a.X -= (nx * o) / a.m / k; a.Y -= (ny * o) / a.m / k; b.X += (nx * o) / b.m / k; b.Y += (ny * o) / b.m / k
  return vn < 0 ? -vn : 0
}
/** What rolls loses this much, px/s2: nearly the same at every speed, and a little more when it is fast. */
const loses = (roll: number, v: number) => roll * GRAVITY + (0.25 / 33) * v * v
const slow = (t: Body, a: number) => { const v = Math.hypot(t.vx, t.vy); if (v < 1e-9) return; const k = Math.max(0, 1 - (a * STEP) / v); t.vx *= k; t.vy *= k }

/** The log along its own length: it does not roll there, it scrapes. */
export const LOG = { slide: 0.5 }
/** Deep water pushes it back towards the bank: what it wins in speed it loses in height, to the last bit. */
const shoved = (t: Body) => { const h = store(t.X, t.Y), q = shoal(t.X, t.Y); if (!q[0] && !q[1] && !h && !store(t.X + t.vx * STEP, t.Y + t.vy * STEP)) return; const e = t.vx * t.vx + t.vy * t.vy + 2 * h; t.vx += q[0] * STEP; t.vy += q[1] * STEP; for (let i = 0; i < 6; i++) { const v = t.vx * t.vx + t.vy * t.vy, x = e - 2 * store(t.X + t.vx * STEP, t.Y + t.vy * STEP); if (v <= x || v < 1e-12) break; const k = Math.sqrt(Math.max(0, x) / v); t.vx *= k; t.vy *= k } }
/** One step of a thing that nobody holds: rolls, floats, flies. Its speed is written here, the world moves it. */
export function freely(t: Thing, rings: readonly Ring[], flows = true, held = false) {
  if (t.air) { const k = 6 * STEP; t.vx += (t.air[0] - t.vx) * k; t.vy += (t.air[1] - t.vy) * k; if (t.air[2] > 0 && t.Z < 12) t.vz = Math.max(t.vz, t.air[2] * 0.5) }
  const on = kind(t.X, t.Y), deep = depth(t.X, t.Y), less1 = held ? HAUL.lift : 1
  if (t.Z > 0 || t.vz > 0) { t.vz -= GRAVITY * STEP; if (t.what === 'clock') { t.vz = Math.max(-46, t.vz); slow(t, 240) } return }
  if (t.floats && deep > (t.half ? 3.5 : 0.8)) {
    const n = t.half ? 0.62 * t.half : 0, c = Math.cos(t.a), s = Math.sin(t.a), k = (t.half ? 1.1 : 2.6) * STEP, u = t.drift ?? (flows ? current(t.X, t.Y) : [t.vx, t.vy]), g = slope(rings, t.X, t.Y)
    t.vx += (u[0] - t.vx) * k - GRAVITY * 0.7 * g[0] * STEP; t.vy += (u[1] - t.vy) * k - GRAVITY * 0.7 * g[1] * STEP; if (!t.drift) shoved(t)
    if (t.half) { if (flows) { const a = current(t.X + c * n, t.Y + s * n), b = current(t.X - c * n, t.Y - s * n), to = ((a[0] - b[0]) * -s + (a[1] - b[1]) * c) / (2 * n); t.w += (to - t.w) * k } else t.w *= 1 - k
      // The banks are higher than the water: an end that comes to land is held.
      for (const e of [t.half, -t.half]) if (depth(t.X + c * e, t.Y + s * e) <= 0) { slow(t, 26); t.w *= 1 - 1.2 * STEP } }
    return }
  const [gx, gy] = rise(t.X, t.Y), G = GROUND[on]
  // Many feet have worn the path hollow on the slope: what rolls there finds its way down along it.
  if (flows && gy < -0.05 && !t.half) { const y = t.Y * SQUASH, d = wayD(t.X, y); if (d < 15) { const e = 3; t.vx -= 9 * d * ((wayD(t.X + e, y) - wayD(t.X - e, y)) / (2 * e)) * STEP; const s = Math.exp(-2.2 * STEP), n = wayD(t.X + e, y) - wayD(t.X - e, y); if (Math.abs(n) > 2 && Math.abs(t.vx) > 30) t.vx *= s } }
  if (!t.half) { t.vx += (-GRAVITY * gx * 5 / 7) * STEP; t.vy += (-GRAVITY * gy * 5 / 7) * STEP; slow(t, less1 * loses(on === 'wet' ? 0.1 : G.roll * (t.what === 'clock' ? 6 : 1), Math.hypot(t.vx, t.vy))); shoved(t); return }
  // The log rolls across its length and slides along it; and it is slow to turn.
  const c = Math.cos(t.a), s = Math.sin(t.a), L = t.vx * c + t.vy * s, S = -t.vx * s + t.vy * c, ga = -GRAVITY * (gx * c + gy * s), gs = -GRAVITY * (-gx * s + gy * c) * 2 / 3, less = (v: number, a: number) => Math.sign(v) * Math.max(0, Math.abs(v) - a * STEP)
  const l = less(L + ga * STEP, LOG.slide * less1 * GRAVITY), r = less(S + gs * STEP, less1 * loses(G.roll * 0.75, S)); t.vx = l * c - r * s; t.vy = l * s + r * c; t.w = less(t.w, 5.2); shoved(t)
}

/** What a story may put there for a hand. If it is not there, no hand finds it. */
/** s for which a hand stays shut that has just got hold of it; 0 only for the check. */
export const SHUT = { hat: 1.1 }
/** `gems`: so many s one crystal rings before the hand goes on to the next one that was touched meanwhile; 0 only for the check: the second touch swallows the first. `beside`: so far to the side of a crystal the child stands, never behind it: so one sees both. */
export const NEXT = { gems: 0.45, beside: 19 }
const GEM = /^gem\d$/
export const STORY = /^(earth|hole|sown|hollow|curl\d|leaves|tree|wheelie|branch|mouth|oak|gem\d|hang\d|art|gate|mirror|out|up|arch|heap|cobblet|gift|word|bed\d|stand\d|snails|pond)$/, SIDE = /^(earth|hole|sown|hollow|curl\d|leaves|gem\d)$/
/** What is touched from afar and answers at once: no hand reaches it. */
export const AFAR = /^(hang\d|art|gate|mirror|word|stand\d|snails|pond)$/
export function addThings(w: World): Play {
  const c = w.child, say: Event[] = []
  const things = PLACES.map((p) => thing(...p)), clock = thing('clock', 'clock', 0, 0, 0.01, 2), hat = thing('hat', 'hat', 0, 0, 0.1, 5), button = thing('button', 'button', 0, 0, 0.02, 3), /** The round stone that keeps his hat (pool.ts). */ keeps = (): Thing => ({ ...thing('stoneh', 'stone', 0, 0, 9, 5), here: false }), stone = keeps(); things.push(clock, hat, button, stone); w.bodies.push(...things)
  const reeds: Reed[] = plants.filter(([k, , y]) => k.startsWith('reed') && y > 480).map(([k, x, y], i) => { const [X, Y] = toGround(x, y); return { id: 'reed' + i, X, Y, tall: k === 'reed' ? 25 : 17, b: 0, v: 0, held: false } })
  const of = (id: string) => things.find((t) => t.id === id && t.here), acorn = things[3]
  const p: Play = {
    things, hands: [], rings: [], reeds, clocks: clocksAt().map(([x, y]) => { const [X, Y] = toGround(x, y); return { X, Y, full: 0, back: 0, gone: false } }), fernip: null!, acorn, hat, button, toy: acorn, extra: new Map(), ask: null, begs: null, say, face: [0, 1], fetch: null, blown: -1, step: 0, cock: 0, cast: null, left: false, side: {}, of,
    grip: (id) => p.hands.find((h) => h.thing === id),
    carried: () => { const h = p.hands.find((q) => of(q.thing)?.light); return h ? of(h.thing)! : null },
    at: (id) => { const e = p.extra.get(id); if (e) return [e[0], e[1]]; if (id === 'fernip') return p.fernip.tail(); if (id === 'prof') { const m = w.bodies.find((b) => b.id === 'prof'); return m ? [m.X, m.Y] : [-999, -999] } const r = reeds.find((q) => q.id === id); if (r) return [r.X, r.Y]; if (id.startsWith('dand')) { const d = p.clocks[+id.slice(4)]; return [d.X, d.Y] } const t = of(id); if (!t) return [c.X, c.Y]; return t.half ? spot(t, along(t, c.X, c.Y)) : [t.X, t.Y] },
    pullable: (id) => { if (STORY.test(id) && !p.extra.has(id)) return false; if (AFAR.test(id)) return true; const [X, Y] = p.at(id); return Math.hypot(X - c.X, Y - c.Y) < ARM.reach + (id === 'log' ? 2 : 0) },
    drop: (id) => { const i = p.hands.findIndex((h) => h.thing === id); if (i < 0) return; p.hands.splice(i, 1); const t = of(id), r = reeds.find((q) => q.id === id); if (r) { r.held = false; if (Math.abs(r.b) > 0.3) say.push({ k: 'whip', X: r.X, Y: r.Y, v: Math.abs(r.b) * 100, who: r.id }) } if (t) { if (t.by === 'both') t.by = 'fernip'; else if (t.by === 'child') { t.by = null; t.loose = 0; /* A hand reaches over a wall, but nothing is let go of in there. */ if (t.light && open(t.X, t.Y) < 1) { t.X = c.X; t.Y = c.Y } } } if (id === 'fernip') p.fernip.held = false },
    hold: (id, finger) => { const [X, Y] = p.at(id); if (p.grip(id)) return; p.hands.push({ thing: id, ox: X - c.X, oy: Y - c.Y, X: 0, Y: 0, finger, key: keyed, t: 0, strain: 0, lean: 0, u: 0, fx: 0, fy: 0, far: Math.hypot(X - c.X, Y - c.Y) }) },
    take: (id, finger, key = false) => {
      // A thing of the story, and he himself while the story has him: it says what comes of it. The same finger does not get it a second time.
      if (STORY.test(id) || (id === 'fernip' && (p.fernip.led || p.begs?.()))) { if (p.grip(id) || (id !== 'fernip' && !p.extra.has(id))) return false; const [X, Y] = p.at(id); keyed = key; const ok = !!p.ask?.(id, finger); keyed = false; if (ok) { lost.add(id); say.push({ k: 'took', X, Y, v: 20, who: id }) } return ok }
      if ((p.grip('tree') && of(id)) || (id === 'hat' && w.t < p.blown)) return false
      if (p.hands.length > 1 || p.grip(id)) return false; if (id === 'prof' || (id === 'hat' && (hat.by || !hat.here))) { const ok = !!p.ask?.(id, finger); /* Cobblet wears it still: one touch is one touch, however long the finger lies there. */ if (ok && finger && hat.by === 'cobblet') lost.add(id); return ok } if (id === 'acorn' || id === 'hat') { const q = id === 'hat' ? hat : acorn; p.left = false; if (q.Z < 7 && !q.by && !c.air && c.stoop <= 0) c.stoop = STOOP * 0.78 }
      if (id.startsWith('dand')) { const d = p.clocks[+id.slice(4)], t = clock; if (!d || d.gone || t.by) return false; d.gone = true; d.back = w.t + 40; t.here = true; t.X = d.X; t.Y = d.Y; t.Z = 14; t.vx = t.vy = t.vz = 0; t.seeds = [18, 8, 0][d.full]; t.from = +id.slice(4); id = 'clock' }
      const t = of(id), at = p.at(id); if (t && t.light) for (const h of [...p.hands]) if (of(h.thing)?.light) p.drop(h.thing)
      if (t) { if (t.by === 'fernip') { p.fernip.tugs('nut'); say.push({ k: 'took', X: at[0], Y: at[1], v: 20, who: id }); return true } t.by = 'child'; t.wet = false } const r = reeds.find((q) => q.id === id); if (r) r.held = true; const pull = id === 'fernip' && p.acorn.by === 'fernip'; if (id === 'fernip') p.fernip.grabbed()
      if (!pull) p.hands.push({ thing: id, ox: at[0] - c.X, oy: at[1] - c.Y, X: 0, Y: 0, finger, key, t: 0, strain: 0, lean: 0, u: t?.half ? along(t, c.X, c.Y) : 0, fx: 0, fy: 0, far: Math.hypot(at[0] - c.X, at[1] - c.Y) }); say.push({ k: 'took', X: at[0], Y: at[1], v: t ? Math.min(60, t.m * 3) : 20, who: id }); return true },
    tear: (id) => tear(id),
    loosed: () => { say.push({ k: 'spent', X: c.X, Y: c.Y, v: 0, who: 'child' }) },
    spent: () => { if (wants.has('fernip')) { lost.add('fernip'); say.push({ k: 'slip', X: c.X, Y: c.Y, v: 40, who: 'fernip' }) } },
    reset: () => { PLACES.forEach((q, i) => Object.assign(things[i], thing(...q))); Object.assign(clock, thing('clock', 'clock', 0, 0, 0.01, 2)); Object.assign(hat, thing('hat', 'hat', 0, 0, 0.1, 5)); Object.assign(button, thing('button', 'button', 0, 0, 0.02, 3)); Object.assign(stone, keeps()); hat.drift = null; p.toy = acorn; p.extra.clear(); p.hands.length = p.rings.length = 0; p.fetch = null; p.cast = null; p.cock = p.step = 0; p.left = false; p.side = {}; after1 = ''; p.face = [0, 1]; lost.clear(); wants.clear(); for (const t of things) { t.asleep = false; t.held = false } for (const r of reeds) { r.b = r.v = 0; r.held = false } for (const d of p.clocks) { d.full = 0; d.gone = false } p.fernip.reset() },
  }
  p.fernip = makeFernip(w, p); w.bodies.push(p.fernip)
  const wants = new Set<string>(), lost = new Set<string>(); let keyed = false
  /** Torn out of the hand: the same finger does not get it again before it has been lifted. */
  const tear = (id: string) => { p.drop(id); lost.add(id); if (id === 'acorn') p.spent() }

  const throwIt = (id: string, vx: number, vy: number) => { const t = of(id); if (!t || !t.light || !p.grip(id) || t.by === 'both') return; p.drop(id)
    let X = 0.9 * vx + c.vx, Y = 0.9 * vy + c.vy; const l = Math.hypot(X, Y) || 1, v = Math.min(264, l), a = ((35 - 25 * clamp((v / 33 - 4) / 4)) * Math.PI) / 180; X = (X / l) * v * Math.cos(a); Y = (Y / l) * v * Math.cos(a); t.vx = X; t.vy = Y; t.vz = v * Math.sin(a); t.Z = 23; t.X = c.X + (X / l) * 9; t.Y = c.Y + (Y / l) * 9; if (open(t.X, t.Y) < 1) { t.X = c.X; t.Y = c.Y } say.push({ k: 'throw', X: t.X, Y: t.Y, v, who: id }) }

  /** The finger is up: the arm comes forward, and in its fastest moment the hand opens. */
  const fling = (id: string, vx: number, vy: number) => { const t = of(id); if (!t || !t.light || !p.grip(id) || t.by === 'both' || p.cast) return; const l = Math.hypot(vx, vy) || 1; p.cast = { thing: id, vx, vy, t: 0 }; p.face = [vx / l, vy / l]; say.push({ k: 'cast', X: c.X, Y: c.Y, v: l, who: id }) }

  const mind = (_: World, wish: Wish) => {
    p.step++; const l = Math.hypot(wish.way[0], wish.way[1]); if (l > 8) p.face = [wish.way[0] / l, wish.way[1] / l]; else if (Math.hypot(c.vx, c.vy) > 20) { const v = Math.hypot(c.vx, c.vy); p.face = [c.vx / v, c.vy / v] }
    /* It is on its way to a crystal, and a quick finger is at the next one already: first the one rings, and then it goes on to the other. No touch is lost. */ if (wish.goal && NEXT.gems && p.fetch && GEM.test(p.fetch) && c.goal?.thing && wish.goal.thing !== p.fetch && GEM.test(wish.goal.thing ?? '') && p.extra.has(p.fetch)) { after1 = wish.goal.thing!; const [X, Y] = p.at(p.fetch); c.goal = { path: way(c.X, c.Y, X, Y), stop: 12, top: RUN, stuck: 0, best: 1e9, thing: p.fetch, t: 0, over: false }; wish.goal = { X, Y, stop: 12, thing: p.fetch } } else if (wish.goal || l > 8) after1 = ''
    else if (after1 && !p.fetch && !c.goal && (rung += STEP) > NEXT.gems) { const id = after1; after1 = ''; if (p.extra.has(id)) { const [X, Y] = p.at(id); c.goal = { path: way(c.X, c.Y, X, Y), stop: 12, top: RUN, stuck: 0, best: 1e9, thing: id, t: 0, over: false }; wish.goal = { X, Y, stop: 12, thing: id } } } if (p.fetch || !after1) rung = 0
    if (wish.goal) { p.fetch = wish.goal.thing ?? null; shoves = more = 0; seenAt = null; if (p.fetch && GEM.test(p.fetch) && c.goal && p.extra.has(p.fetch)) aside(p.fetch, NEXT.beside); else if (p.fetch && SIDE.test(p.fetch) && c.goal && p.extra.has(p.fetch)) aside(p.fetch); else if (p.fetch === 'prof' && c.goal) aside('prof', 27, 7); else if (p.fetch === 'oak' && c.goal && p.extra.has('oak')) aside('oak', 24, 12); else if (p.fetch === 'wheelie' && c.goal && NEXT.beside > 15) /* It is tall: whoever stands behind it is not seen. */ aside('wheelie', 34, 4); else if (p.fetch === 'hat' && hat.by === 'stone' && c.goal) { /* Before his hat it stands beside it, on the side where he does not sit: so one sees the hat, and the hand that goes to it. */ const m = w.bodies.find((b) => b.id === 'prof'); aside('hat', 21, 4, m && m.X > hat.X ? -1 : 1) } else if (p.fetch === 'fernip' && c.goal && p.fernip.led) round1() } else if (l > 0.5) p.fetch = null
    // ---- what the fingers want
    wants.clear(); for (const h of wish.hold ?? []) wants.add(h.thing); for (const id of lost) if (!wants.has(id)) lost.delete(id)
    for (const h of [...p.hands]) { const f = wish.hold?.find((q) => q.thing === h.thing || (h.thing === 'clock' && q.thing.startsWith('dand')) || (h.thing === 'acorn' && q.thing === 'fernip' && p.acorn.by === 'both')), light = of(h.thing)?.light || STORY.test(h.thing); if (h.key && !wish.grab && STORY.test(h.thing)) h.key = false; h.finger = !!f; if (f) { h.X = f.X; h.Y = f.Y } else if (!h.key) { h.X *= 0.86; h.Y *= 0.86 } if (h.key && !wish.grab && !light) p.drop(h.thing); else if (!f && !h.key && !light) p.drop(h.thing) }
    if (wish.flick) { const id = wish.flick.thing.startsWith('dand') ? 'clock' : wish.flick.thing; fling(id, wish.flick.vx, wish.flick.vy) }
    p.cock = clamp(p.cock + (wish.wind || p.cast ? STEP / 0.07 : -STEP / 0.12)); if (wish.wind && !p.cast) { const q = Math.hypot(wish.wind.vx, wish.wind.vy) || 1; p.face = [wish.wind.vx / q, wish.wind.vy / q] }
    /* A hand that has just closed round the hat does not open for the next touch of the same row of touches: that one was meant to have it. It is felt, and later a touch lets it go as ever. */ const fresh = wish.drop === 'hat' ? p.grip('hat') : null
    if (fresh && fresh.t < SHUT.hat) say.push({ k: 'tugs', X: c.X, Y: c.Y, v: 60, who: 'hat' }); else if (wish.drop) { p.drop(wish.drop); p.left = true } if (p.left && Math.hypot(acorn.X - c.X, acorn.Y - c.Y) > 26) p.left = false
    if (wish.press) { const t = p.carried(); if (p.grip('tree')) p.drop('tree'); else if (t) { const v = Math.hypot(c.vx, c.vy); if (v > 90) fling(t.id, p.face[0] * 190, p.face[1] * 190); else { p.drop(t.id); p.left = true } } else { let best = '', b = ARM.reach; for (const id of [...[...p.extra.keys()].filter((e) => !AFAR.test(e)), 'hat', 'acorn', 'button', 'stone9', 'stone20', 'stone38', 'stoneh', 'log', 'fernip']) { const q = of(id); if ((id === 'hat' || id === 'acorn' || id === 'button' || id === 'stoneh') && !q || id === 'fernip' && !p.fernip.here) continue; const [X, Y] = p.at(id), d = Math.hypot(X - c.X, Y - c.Y) - (id === 'acorn' || id === 'hat' || id === 'button' ? 12 : p.extra.has(id) ? 16 + 2 * Math.min(0, p.extra.get(id)![2]) : 0) + (id === 'fernip' && p.fernip.led ? 14 : 0); if (d < b) { b = d; best = id } } if (best) p.take(best, false, true) } }
    // ---- to a thing, and there the hand goes out for it. If it has rolled on, one goes after it.
    for (const id of wants) if (!lost.has(id) && !(id === 'fernip' && p.acorn.by === 'both') && !p.hands.some((h) => h.thing === id || (h.thing === 'clock' && id.startsWith('dand'))) && c.sat <= 0 && p.pullable(id) && (p.fetch !== id || arrived(id) || !c.goal)) { /* It comes past this one on the way to another one that was touched before: this one rings first, and then that one. */ const other = NEXT.gems && GEM.test(id) && p.fetch && GEM.test(p.fetch) && p.fetch !== id && c.goal?.thing === p.fetch ? p.fetch : ''; p.take(id, true); if (p.fetch === id) { p.fetch = null; c.goal = null } else if (other) { p.fetch = null; c.goal = null; after1 = other; rung = 0 } }
    if (p.fetch && !p.hands.some((h) => h.thing === p.fetch)) { const id = p.fetch, t = of(id), light = t?.light || id.startsWith('dand') || STORY.test(id) || id === 'prof' || (id === 'fernip' && p.fernip.led); if (STORY.test(id) && !p.extra.has(id)) { p.fetch = null; c.goal = null }
      if (!p.fetch || (t && t.by && t.by !== 'child' && t !== hat)) p.fetch = null
      else if (light && arrived(id) && (!t || t.Z < 20 || t.by)) { if (p.take(id, false)) { p.fetch = null; c.goal = null } }
      // A stone or the log is run into and pushed for a while. Whoever ran after what it pushes itself would never come to rest.
      else if (t && !light && Math.hypot(p.at(id)[0] - c.X, p.at(id)[1] - c.Y) < c.r + (t.half ? 5 : t.r) + 8 && (shoves += STEP) > 1.5) { p.fetch = null; c.goal = null }
      else if ((t || id === 'fernip') && c.goal && p.step % 8 === 0) { const e = seenAt ?? c.goal.path[c.goal.path.length - 1]; const [X, Y] = p.at(id); if (Math.hypot(e[0] - X, e[1] - Y) > 5) { c.goal.path = way(c.X, c.Y, X, Y); c.goal.best = 1e9; c.goal.stuck = 0; c.goal.top = RUN; seenAt = [X, Y]; if (id === 'fernip' && p.fernip.led) round1() } }
      else if (light && !c.goal) { const [X, Y] = p.at(id), d = Math.hypot(X - c.X, Y - c.Y); /* It has rolled on while the hand was on its way: a few steps more, and it has it. */ if (t && !t.by && d < 90 && more < 3) { more++; c.goal = { path: way(c.X, c.Y, X, Y), stop: 8, top: RUN, stuck: 0, best: 1e9, thing: id, t: 0, over: false } } else if (d > 24) p.fetch = null } }
    hops(); p.fernip.mind(wish)
  }
  /** On its way to something else the log or a stone lies before its boots, and it does not get on: then it jumps over that. */
  const hops = () => { const g = c.goal; if (!g || c.air || g.stuck < 0.2 || c.stumble > 0 || c.sat > 0 || p.hands.some((h) => !of(h.thing)?.light)) return
    const l = Math.hypot(c.wx, c.wy); if (l < 5) return; const wx = c.wx / l, wy = c.wy / l
    for (const t of things) { if (!t.here || t.light || t.by || g.thing === t.id) continue; const q = t.half ? spot(t, along(t, c.X, c.Y)) : [t.X, t.Y], x = q[0] - c.X, y = q[1] - c.Y, d = Math.hypot(x, y) || 1, R = c.r + t.r, to = (x * wx + y * wy) / d; if (d > R + 3 || to < 0.4) continue
      const far = Math.min(64, (d + R + 3) / to); if (open(c.X + wx * far, c.Y + wy * far) <= 1) continue; const T = 2 * Math.sqrt((2 * HIGH) / GRAVITY); c.vx = (wx * far) / T; c.vy = (wy * far) / T; c.air = { t: 0, T, far, over: t.id }; say.push({ k: 'leap', X: c.X, Y: c.Y, v: far / T }); return } }
  /** It works on what stands in the earth from the side, never from before it: so one sees both, the hands and what they do. */
  const aside = (id: string, far = 15, low = 1, s1 = 0) => { const [X, Y] = p.at(id), s = s1 || p.side[id] || (c.X < X ? -1 : 1); for (const k of [s, -s]) { const x = X + k * far; if (open(x, Y + low) < 4 || depth(x, Y + low) > 0) continue; c.goal!.path = way(c.X, c.Y, x, Y + low); c.goal!.stop = 1; return } }
  /** To him it comes from the side, too: whoever stands above him would stand behind his head. */
  const round1 = () => { const F = p.fernip, e = c.goal!.path[c.goal!.path.length - 1]; if (c.Y > F.Y - 5) return; const s = c.X < F.X ? -1 : 1; for (const k of [s, -s]) { const X = F.X + k * 20, Y = F.Y + 1; if (open(X, Y) < 4 || depth(X, Y) > 0) continue; e[0] = X; e[1] = Y; c.goal!.stop = Math.min(c.goal!.stop, 5); return } }
  const arrived = (id: string) => { const [X, Y] = p.at(id), t = of(id); if (AFAR.test(id)) return true; /* What stands in the cave has a foot of stones round it: whoever stands at that is there. */ if (GEM.test(id) && c.goal && NEXT.beside > 15 && c.Y < Y + 2 && Math.abs(c.X - X) < 16) return false; if (/^(gem\d|heap|cobblet|bed\d|oak)$/.test(id) || (id === 'hat' && t?.by === 'cobblet')) return Math.hypot(X - c.X, Y - c.Y) < (c.goal ? 22 : 30) && Math.hypot(c.vx, c.vy) < 80; if (id === 'wheelie' && c.goal && NEXT.beside > 15) return Math.hypot(X - c.X, Y - c.Y) < 42 && (Math.abs(c.X - X) > 30 || c.Y > Y) && Math.hypot(c.vx, c.vy) < 110; if (id === 'prof' && c.goal && c.Y < Y - 7 && Math.abs(c.X - X) < 16) return false; if (SIDE.test(id) && p.extra.has(id)) { const d = Math.hypot(X - c.X, Y - c.Y); return c.goal ? d < 19 && Math.abs(X - c.X) > 10 && Math.hypot(c.vx, c.vy) < 70 : d < 25 } if (id === 'hat' && t?.by === 'stone' && c.goal) return Math.abs(X - c.X) > 15 && Math.hypot(X - c.X, Y - c.Y) < 26; return Math.hypot(X - c.X, Y - c.Y) < 17 + (t && !t.light ? t.r : 0) + (t?.by === 'prof' || id === 'prof' ? 13 : 0) }

  let after1 = '', rung = 0, shoves = 0, more = 0, /** where the running thing was when the way to it was looked for */ seenAt: [number, number] | null = null
  let after = 0
  const unit = (h: Grip) => { const l = Math.hypot(h.ox, h.oy) || 1; h.ox /= l; h.oy /= l }
  const arm = (_: World, wish: Wish) => {
    const l = Math.hypot(wish.way[0], wish.way[1]), go = clamp((c.goal ? WALK : l) / WALK)
    for (const h of [...p.hands]) {
      h.t += STEP; const f = h.thing === 'fernip' ? p.fernip : null, r = reeds.find((q) => q.id === h.thing), t = of(h.thing); h.fx = h.fy = 0; { const e = p.extra.get(h.thing); if (e) { h.far = Math.hypot(e[0] - c.X, e[1] - c.Y); continue } }
      if (r) { h.far = Math.hypot(r.X - c.X, r.Y - c.Y); if (h.far > ARM.open + 8) p.drop(h.thing); else r.b += (clamp(h.X / r.tall, -1.25, 1.25) + clamp((c.X - r.X - (-h.ox)) / r.tall, -0.8, 0.8) - r.b) * 0.3; r.v = 0; continue }
      if (!t?.light) unit(h)
      const b: Body | undefined = f ?? t; if (!b) { p.hands.splice(p.hands.indexOf(h), 1); continue } if (t?.by === 'both') continue
      const at = f ? f.tail() : t!.half ? spot(t!, h.u) : [t!.X, t!.Y], dx = at[0] - c.X, dy = at[1] - c.Y, d = Math.hypot(dx, dy) || 1e-6; h.far = d
      const light = !!t?.light, D = Math.hypot(h.X, h.Y), q = D > 26 ? 26 / D : 1
      // Where the hand wants it. Something light: before the child, and on with the finger. Something heavy: at the end of a bent arm, its rim in both hands, and as far on as the finger has gone.
      let X: number, Y: number; const R = b.r, bent = ARM.bent + R; if (light) { const e = 1 - sm(4, 20, D); X = p.face[0] * 8 * e + h.X * q; Y = p.face[1] * 8 * e + h.Y * q } else { const k = (1 - go) * q; if (go > 0.3) { h.ox = dx / d; h.oy = dy / d } X = h.ox * bent + h.X * k * 0.6; Y = h.oy * bent + h.Y * k * 0.6; const g = Math.hypot(X, Y) || 1, u = Math.min(1, (bent + 5) / g); X *= u; Y *= u }
      if (!light && d > ARM.open + R + (h.t > 0.5 ? 0 : 8)) { tear(h.thing); say.push({ k: 'slip', X: at[0], Y: at[1], v: 40, who: h.thing }); if (c.stumble < 0.25) { c.stumble = 0.3; c.hitX = -dx / d; c.hitY = -dy / d } continue }
      const lever = t?.half ? 1 + (t.m * h.u * h.u) / inert(t) : 1, m = (light ? ARM.hand : b.m + ARM.hand) / lever, C = 2 * ARM.z * Math.sqrt(ARM.k * m), vx = b.vx - (t?.half ? t.w * (at[1] - b.Y) : 0), vy = b.vy + (t?.half ? t.w * (at[0] - b.X) : 0)
      let fx = ARM.k * (X - dx) + C * (c.vx - vx), fy = ARM.k * (Y - dy) + C * (c.vy - vy); const F = Math.hypot(fx, fy), most = light ? 1200 : ARM.most; if (F > most) { fx *= most / F; fy *= most / F }
      if (light) { t!.vx += (fx / ARM.hand) * STEP; t!.vy += (fy / ARM.hand) * STEP; t!.Z += ((p.fernip.near() ? 25 : 15) - t!.Z) * 0.2; t!.vz = 0; c.fx -= fx * 0.04; c.fy -= fy * 0.04 }
      else {
        // It has taken hold from a step away: it steps up to the thing first, so that the hands are really on it.
        if (d > bent + 2.5 && h.t < 0.8 && !go) { const s = Math.min(60, (d - bent) * 9); c.tow = [(dx / d) * s, (dy / d) * s]; if (h.t < 0.5) { fx *= 0.2; fy *= 0.2 } }
        if (t) push(t, fx * STEP, fy * STEP, at[0] - t.X, at[1] - t.Y); else { b.fx += fx; b.fy += fy } c.fx -= fx; c.fy -= fy
        c.cap = Math.min(c.cap, HAUL.pace(b.m)); h.lean = clamp(h.lean + (go > 0.3 ? STEP / 0.7 : -STEP * 3)); c.brace = 1 + HAUL.brace * h.lean; const away = l > 1 ? -(wish.way[0] * dx + wish.way[1] * dy) / (l * d) : 0; if (away > -0.2) c.ease = Math.min(c.ease, Math.max(0.12, clamp((ARM.open - 2 + R - d) / 5)))
        // It pulls with all it has and nothing comes: after a while the hands slip off.
        h.strain = go > 0.5 && Math.hypot(b.vx, b.vy) < 3 && Math.hypot(c.vx, c.vy) < 8 ? h.strain + STEP : Math.max(0, h.strain - 2 * STEP); if (h.strain > 1.4) { tear(h.thing); say.push({ k: 'slip', X: at[0], Y: at[1], v: 60, who: h.thing }); c.stumble = 0.45; c.hitX = -dx / d; c.hitY = -dy / d; continue } }
      h.fx = -fx; h.fy = -fy
    }
    p.fernip.arm(wish)
    if (p.cast) { const q = p.cast; if (!p.grip(q.thing) || of(q.thing)?.by === 'both') p.cast = null; else if ((q.t += STEP) >= THROW.open - 1e-9) { p.cast = null; after = 0.2; throwIt(q.thing, q.vx, q.vy) } }
    // After the throw the whole child goes a step after its hand.
    if (after > 0) { after -= STEP; if (!c.goal) c.tow = [p.face[0] * 74, p.face[1] * 74] }
  }

  const field = () => {
    for (const t of things) { if (!t.here) continue; if (t.by) { t.loose = 0; t.w *= 0.9; if (t.by === 'child' && !t.light) { t.loose = 0; freely(t, p.rings, true, true) } continue } t.loose += STEP; if (t === hat) flutter(t, p.rings, w.t); else freely(t, p.rings) }
    // The dandelion: above 130 px/s the air takes the seeds, one after the other.
    const d = clock; if (d.here) { const v = Math.hypot(d.vx, d.vy); if (d.seeds > 0 && v > 118 && p.step % 4 === 0) { d.seeds--; say.push({ k: 'seed', X: d.X, Y: d.Y, v, who: 'clock' }) } if (!d.by && d.loose > 5) { d.here = false; d.X = d.Y = -999 } }
    for (const q of p.clocks) if (q.gone && w.t > q.back) { q.gone = false; q.full = 0 }
    // Reeds are springs: whoever goes through pushes them aside, and let go they whip.
    const L: Body[] = [c, ...(p.fernip.here ? [p.fernip] : []), things[0], things[1], things[2], things[4], ...(stone.here ? [stone] : [])]
    for (const r of reeds) { if (r.held) continue; let to = 0; for (const b of L) { const dx = r.X - b.X, dy = r.Y - b.Y, R = 11 + b.r; if (b.Z < 14 && Math.abs(dx) < R && Math.abs(dy) < R) { const k = 1 - Math.hypot(dx, dy) / R; if (k > 0) to += (dx > 0 ? 1 : -1) * k * (b === c ? 1.1 : 0.8) } } if (to) { const was = r.b; r.b += (clamp(to, -1.1, 1.1) - r.b) * 0.22; r.v = (r.b - was) / STEP; if (Math.abs(was) < 0.08 && Math.abs(r.b) >= 0.08) say.push({ k: 'rustle', X: r.X, Y: r.Y, v: Math.min(150, Math.abs(r.v) * 30), who: r.id }) } else if (r.b || r.v) { r.v += (-110 * r.b - 2.6 * r.v) * STEP; r.b += r.v * STEP; if (Math.abs(r.b) < 0.004 && Math.abs(r.v) < 0.05) r.b = r.v = 0 } }
  }

  const touch = (E: Event[]) => {
    // Whoever runs with empty hands over a loose acorn scoops it up in the stride.
    const F = p.fernip, fast = Math.hypot(c.vx, c.vy), dA = Math.hypot(acorn.X - c.X, acorn.Y - c.Y); if (acorn.here && !acorn.by && !p.hands.length && !p.left && c.sat <= 0 && !c.air && acorn.Z < 14 && acorn.loose > 0.3 && fast > 30 && dA < SCOOP + fast * 0.08) { const to = (acorn.X - c.X) * c.vx + (acorn.Y - c.Y) * c.vy; if (dA >= SCOOP) { if (to > 0.75 * dA * fast && c.stoop <= 0) c.stoop = STOOP } else { p.take('acorn', false); if (p.fetch === 'acorn') { p.fetch = null; c.goal = null } F.woke() } }
    const B: Body[] = [c, ...(F.here ? [F] : []), ...things.filter((t) => t.here && t.what !== 'clock')]
    for (let k = 0; k < 2; k++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], A = a as Thing, T = b as Thing
      if (T.light && (T.by || a === F)) continue; if (Math.abs(a.X - b.X) > 48 || Math.abs(a.Y - b.Y) > 48) continue
      // Who flies over it does not touch it.
      if (a === c && c.air?.over && c.air.over === b.id) continue
      const ha = a === c ? 34 : a === F ? 16 : 2 * a.r, hb = b === F ? 16 : 2 * b.r; if (a.Z > b.Z + hb || b.Z > a.Z + ha) continue; if (T.light && T.loose < 0.25 && a === c) continue
      const e = a === F || b === F ? 0.3 : T.light ? 0.35 : 0.2, wood = A.what === 'log' || T.what === 'log', v = bump(w, a, b, e, E)
      if (v > 14 && k === 0) { E.push({ k: a === c || a === F ? 'bump' : 'knock', X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2, v, who: b.id, by: a.id, of: b === F || T === hat ? 'fur' : wood ? 'wood' : T.light ? 'nut' : 'stone' }); if (a === c && b === F) { if (fast > 30) F.hit(v) } else if (b.id !== 'acorn' && a === F && v > 110) F.hit(v) }
      if (v > 0 && b === acorn && a === c && fast > 20) F.woke() }
  }
  const walls = (E: Event[]) => { for (const t of [...things, ...(p.fernip.here ? [p.fernip] : [])] as Body[]) { const T = t as Thing; if (T.here === false || (T.light && T.by)) continue
    for (const u of T.half ? [T.half, 0, -T.half] : [0]) for (let k = 0; k < 2; k++) { const [x, y] = u ? spot(T, u) : [t.X, t.Y], over = t.Z > 24, o = (over ? cliff : open)(x, y) - (t === p.fernip ? 0 : 1); if (o >= 0) break; const n = outward(x, y, over ? cliff : open), rx = x - t.X, ry = y - t.Y, tw = T.half ? T.w : 0, into = (t.vx - tw * ry) * n[0] + (t.vy + tw * rx) * n[1]; const out = T.light ? Math.min(3, 0.05 - o) : 0.05 - o; t.X += n[0] * out; t.Y += n[1] * out; if (into < 0) { const lv = T.half ? (rx * n[1] - ry * n[0]) ** 2 / inert(T) : 0, j = (-into * (into < -20 ? 1.3 : 1)) / (1 / t.m + lv); t.vx += (j * n[0]) / t.m; t.vy += (j * n[1]) / t.m; if (T.half) T.w += ((rx * n[1] - ry * n[0]) * j) / inert(T); if (into < -25) E.push({ k: 'knock', X: x, Y: y, v: -into, who: t.id, of: T.half ? 'wood' : T.light ? 'nut' : t === p.fernip ? 'fur' : 'stone' }) } }
    // Stepping stones stand in the way of what floats; an acorn slips through between them.
    if (T.floats && T.wet) for (const s of STONES) { const u = T.half ? along(T, s[0], s[1]) : 0, [x, y] = T.half ? spot(T, u) : [t.X, t.Y], dx = x - s[0], dy = y - s[1], d = Math.hypot(dx, dy) || 1, R = T.half ? s[2] + T.r - 1.5 : s[2] - 2.4; if (d >= R) continue; const nx = dx / d, ny = dy / d, rx = x - t.X, ry = y - t.Y, tw = T.half ? T.w : 0, into = (t.vx - tw * ry) * nx + (t.vy + tw * rx) * ny; t.X += nx * (R - d); t.Y += ny * (R - d); if (into < 0) { const lv = T.half ? (rx * ny - ry * nx) ** 2 / inert(T) : 0, j = (-into * 1.2) / (1 / t.m + lv); t.vx += (j * nx) / t.m; t.vy += (j * ny) / t.m; if (T.half) T.w += ((rx * ny - ry * nx) * j) / inert(T); if (into < -14) E.push({ k: 'knock', X: x, Y: y, v: -into, who: t.id, of: T.half ? 'wood' : 'nut' }) } } } }

  const land = (E: Event[]) => { for (const t of things) { if (!t.here) continue; t.a += t.w * STEP; if (t.by && t.light) continue
    if (t.Z > 0 || t.vz > 0) { t.Z += t.vz * STEP; if (t.Z <= 0) { const v = -t.vz; t.Z = 0; const d = depth(t.X, t.Y); if (d > 0.8) { t.vz = 0; t.vx *= 0.35; t.vy *= 0.35 } else { t.vz = v > 24 && t.what !== 'clock' ? v * t.bounce : 0; t.vx *= 0.72; t.vy *= 0.72; if (v > 20) E.push({ k: 'drop', X: t.X, Y: t.Y, v, who: t.id, of: t === hat ? 'fur' : t.light ? 'nut' : 'stone' }) } } }
    const d = t.Z > 0 ? 0 : depth(t.X, t.Y), wet = d > 0.8; if (wet && !t.wet) { const v = Math.hypot(t.vx, t.vy); throwIn(p.rings, t.X, t.Y, 0.7 + Math.min(4, Math.sqrt(t.m + 0.3) * (0.3 + v / 90))); E.push({ k: 'plop', X: t.X, Y: t.Y, v: 20 + v, who: t.id, m: t.m }) } t.wet = wet }
    const F = p.fernip; F.Z = 0 }
  const wave = (_: World, E: Event[]) => { turnRings(p.rings); for (const e of E) if (e.k === 'splash' || e.k === 'step in') throwIn(p.rings, e.X, e.Y, 0.8 + e.v / 50)
    const v = Math.hypot(c.vx, c.vy); if (c.deep > 2 && v > 14 && p.step % 17 === 0) throwIn(p.rings, c.X, c.Y, 0.35 + v / 120); for (const t of things) if (t.wet && !t.floats && p.step % 14 === 0 && Math.hypot(t.vx, t.vy) > 20) throwIn(p.rings, t.X, t.Y, 0.6) }

  w.parts.push({ mind, arm, field, bump: (_, E) => { E.push(...say.splice(0)); touch(E); land(E); walls(E); E.push(...say.splice(0)) }, wave }); void SQUASH; void isWater; void height
  return p
}
