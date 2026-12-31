/** Wheelie, the wheel that thinks. Pictures come from two sheets (wheelie-0.webp, wheelie-1.webp); the wheel's joints, all light, the shadow and the evening edge are drawn live.
 *  makeWheelie(await loadWheelie([sheet 0, sheet 1]), {x, y}) -> update(dt, wish), draw(g, x, y, light). World px everywhere; x, y is where it stands or touches the ground. */
import { CLIPS, SAIL, SHEETS, SPOTS, TABLE, WIDE } from './table'
import { FULL, M, STEP, SUN, type Track, type Wheel, brake, follow, leap, near, newWheel, push, rest, step, track } from './wheel'
import { LEAN, SWAY } from './ways'
import { brushes, lay, tuft, type Pic } from '../lib'

export type Act = 'look' | 'think' | 'give' | 'take' | 'point' | 'wave' | 'sail' | 'joy' | 'leap' | 'walk' | 'stop' | 'bow' | 'steps' | 'doze'
/** One of its steps, when it walks something out: just as long as one of his. */
export const PACE = 22
export type Gift = 'parcel' | 'letter' | 'seed' | 'jar' | ((g: CanvasRenderingContext2D) => void)
export interface Place { x: number; y: number; /** over water or a stone: it springs to here from the place before */ hop?: boolean }
export interface Wish {
  /** a place or a whole way; near by it walks, farther it rolls */ go?: Place | Place[]; by?: 'walk' | 'roll'
  act?: Act; /** whom or what the act is meant for */ at?: { x: number; y: number }; gift?: Gift | null; /** with 'steps': so many, each PACE long, toward the side on which `at` is */ n?: number
}
export interface Light { /** 0 day, 1 evening */ eve?: number; /** for people who get ill from things that move: the lines of light stand still */ calm?: boolean; /** no shadow, the page draws its own */ bare?: boolean; /** what shines of it is laid on later, with `lit` */ later?: boolean; /** without the edge that the low Sun lights: for the slowest phones, where nobody has one */ plain?: boolean; /** how many points a step of the world has on the canvas, when that is fewer than usual */ fine?: number; /** for shine, that reaches over a piece of the picture: what paints, in world px, whoever stands before it there; null: nobody. Their shapes are cut out of its glow. */ front?: (at: [number, number, number, number]) => ((g: CanvasRenderingContext2D) => void) | null; /** the page itself paints the present while it goes from hand to hand (see handing) */ hands?: boolean }

const A = 2, TAU = Math.PI * 2, TICK = 1 / 120, PASS = 0.35, UNIT = 0.73, RO = 35.6, RM = 33, EDGE = 36.7, PITCH = 0.24, SP = Math.sin(PITCH), CP = Math.cos(PITCH), KICKPX = (26 * UNIT) / 3, UP = 12 * UNIT * CP
const NS = SPOTS.length, S1 = 8 + NS * 2 /* where the numbers after the places begin */
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
type G = CanvasRenderingContext2D
type P2 = [number, number]
/** a place on the picture, and whether one can see it there */ type P3 = [number, number, number]
export interface Spot { x: number; y: number }
interface Clip { at: number; ms: number[]; go: number }
export interface Frame { s: number; sx: number; sy: number; w: number; h: number; x: number; y: number; down: number; spots: Int16Array; seen: number; ring: number[]; eye: number[]; vis: Uint16Array }

// ---------- the table
const raw = (() => { const s = atob(TABLE), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Int16Array(b.buffer) })()
export const frames: Frame[] = Array.from({ length: raw.length / WIDE }, (_, i) => { const r = raw.subarray(i * WIDE, (i + 1) * WIDE), u = new Uint16Array(r.buffer, r.byteOffset, WIDE); return { s: r[0], sx: r[1], sy: r[2], w: r[3], h: r[4], x: r[5], y: r[6], down: r[7], spots: r.subarray(8, S1), seen: u[S1] | (u[S1 + 1] << 16), ring: Array.from(r.subarray(S1 + 2, S1 + 10), (v, j) => v / (j < 2 ? 64 : 4096)), eye: Array.from(r.subarray(S1 + 10, S1 + 14), (v) => v / 4096), vis: u.subarray(S1 + 14, S1 + 30) } })
const clips = new Map<string, Clip>(CLIPS.map(([n, w, at, ms, , go]) => [n + w, { at, ms, go }]))
export const clip = (n: string, way: number) => clips.get(n + (way <= 8 ? way : 16 - way))!
const ID: Record<string, number> = Object.fromEntries(SPOTS.map((k, i) => [k, i]))

// ---------- small pictures that are made once
const pic = (w: number, h: number, f: (g: G) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); return c }
const halo = (col: string) => pic(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, col + 'ff'); q.addColorStop(0.18, col + 'b0'); q.addColorStop(0.45, col + '40'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) })
const GIFTS: Record<string, (g: G) => void> = {
  // Each about 9 px, its foot at 0,0.
  parcel: (g) => { g.fillStyle = '#3d7f6b'; g.beginPath(); g.roundRect(-4.6, -7.4, 9.2, 7.4, 1.3); g.fill(); g.fillStyle = '#5fa889'; g.beginPath(); g.roundRect(-4.6, -7.4, 9.2, 3, 1.3); g.fill(); g.fillStyle = '#ffd27a'; g.fillRect(-0.7, -7.4, 1.5, 7.4); g.fillRect(-4.6, -4.7, 9.2, 1.3); g.strokeStyle = '#ffd27a'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(-1.9, -8.5, 1.8, 1.1, 0.5, 0, TAU); g.ellipse(2.1, -8.5, 1.8, 1.1, -0.5, 0, TAU); g.stroke() },
  letter: (g) => { g.fillStyle = '#fff6dc'; g.beginPath(); g.roundRect(-5.2, -7, 10.4, 7, 0.8); g.fill(); g.strokeStyle = '#b99b6c'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-5, -6.700); g.lineTo(0, -2.800); g.lineTo(5, -6.700); g.stroke(); g.fillStyle = '#e8a33c'; g.beginPath(); g.arc(0, -3, 1.4, 0, TAU); g.fill() },
  seed: (g) => { g.fillStyle = '#59617a'; g.beginPath(); g.moveTo(0, -10); g.bezierCurveTo(5.4, -5.6, 4, 0, 0, 0); g.bezierCurveTo(-4, 0, -5.4, -5.6, 0, -10); g.fill(); g.fillStyle = '#a9b4c6'; g.beginPath(); g.moveTo(-0.3, -9); g.bezierCurveTo(-3.8, -5, -3, -1.4, -1.3, -0.9); g.bezierCurveTo(-1.8, -4, -1, -6.600, -0.3, -9); g.fill() },
  jar: (g) => { g.fillStyle = 'rgba(190,232,236,.75)'; g.beginPath(); g.roundRect(-3.8, -8, 7.6, 8, 1.8); g.fill(); g.fillStyle = '#c98f5c'; g.fillRect(-3, -9.6, 6, 2); g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(0.4, -3.6, 1.7, 0, TAU); g.fill() },
}

/** Cuts the two sheets into single small pictures, once, a few at a time: a phone then never has to handle a whole sheet for one small figure. Give it both images (or their addresses). */
export async function loadWheelie(from: (string | CanvasImageSource)[], /** only these clips; the rest stays away */ only?: readonly string[]): Promise<CanvasImageSource[]> {
  if (from.length < SHEETS) throw new Error('Wheelie needs ' + SHEETS + ' sheets'); const S = await Promise.all(from.map(async (u) => { if (typeof u !== 'string') return u; const i = new Image(); i.src = u; await i.decode(); return i }))
  const want = only && new Set(only.flatMap((n) => CLIPS.filter((q) => q[0] === n).flatMap(([, , at, ms]) => ms.map((_: number, i: number) => at + i)))), none = document.createElement('canvas'), out: CanvasImageSource[] = []; none.width = none.height = 1
  for (const [i, f] of frames.entries()) { if (want && !want.has(i)) { out.push(none); continue } const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d')!.drawImage(S[f.s], f.sx, f.sy, f.w, f.h, 0, 0, f.w, f.h); out.push(c); if (out.length % 24 === 0) await new Promise((r) => setTimeout(r)) } return out
}
/** Up and forward in the plane of the wheel, and its axle, for a wheel that heads and leans so: art px for one unit, before mirroring. */
const planeOf = (h: number, l: number): [P2, P2, P2] => { const s = Math.sin(h), c = Math.cos(h), k = UNIT * A, cl = Math.cos(l), sl = Math.sin(l), see = (x: number, y: number, z: number): P2 => [y * k, -(z * CP - x * SP) * k]; // forward (c, s, 0) with x to us; to its right (s, -c, 0)
    return [see(c, s, 0), see(s * sl, -c * sl, cl), see(s * cl, -c * cl, -sl)] }
/** For the tests: how far, px, the rim painted in a picture lies from the one that is reckoned. */
export const checkRim = (way: number, k: number, i: number) => { const [Y, Z] = planeOf((way * TAU) / 16, k >= 5 ? LEAN[k - 5] : 0), b = frames[i].ring, S = k < 5 ? SWAY[k] : 0, c = Math.cos(S), s = Math.sin(S); return Math.max(Math.hypot(b[4] - Y[0] * c - Z[0] * s, b[5] - Y[1] * c - Z[1] * s), Math.hypot(b[6] - Z[0] * c + Y[0] * s, b[7] - Z[1] * c + Y[1] * s), Math.hypot(b[0] - Z[0] * EDGE, b[1] - Z[1] * EDGE) / EDGE) * EDGE / A }
export const paintGift = (g: CanvasRenderingContext2D, k: Gift) => (typeof k === 'function' ? k : GIFTS[k])(g)
export function makeWheelie(cut: CanvasImageSource[], o: { x?: number; y?: number; store?: number; seed?: number; /** looks about by itself now and then */ lively?: boolean; /** it lies in the grass and looks like an old ring, until wake() */ ring?: boolean; /** it begins as a ring that leans somewhere and sleeps */ doze?: boolean } = {}) {
  if (cut.length < frames.length) throw new Error('Wheelie: give it what loadWheelie made')
  const AQUA = halo('#6ff0ee'), GOLD = halo('#ffc566'), SHADE = pic(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(12,40,56,1)'); q.addColorStop(0.55, 'rgba(12,40,56,.62)'); q.addColorStop(1, 'rgba(12,40,56,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) }), rimC = pic(248, 284, () => {}), rimG = rimC.getContext('2d')!, LX = 176, LY = 268, litC = pic(LX * 2, 340, () => {}), lit = litC.getContext('2d')!
  const q: Wheel = newWheel(o.x ?? 0, o.y ?? 0, 0, (o.store ?? 0.7) * FULL); let seed = (o.seed ?? 7) | 0
  const dice = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const w = {
    x: q.x, y: q.y, /** height above the ground */ z: 0, /** stand, look, think, give, point, wave, sail, walk, leap, joy; on a trip fold, wheel, fold */ mode: 'stand', /** what has just happened: there, offer, taken, thought, open, landed, joy. Empty again after the next update. */ news: [] as string[],
    /** the picture of now, and whether it is mirrored */ f: 0, mir: false, /** where it looks, in sixteenths of a turn: 0 to us, 4 right, 8 away, 12 left */ face: 2, gift: (null as Gift | null), /** how strongly the Sun shines on it, 0 to 1: tell it in every picture (1 open noon, 0.15 evening, 0.1 to 0.3 in shade) */ sunny: 1, /** from which side the light comes: -1 left, 1 right. It turns its sail there */ sunAt: -1, /** if the ground is not flat: how much it rises at a place to the right and to us, m per m */ slope: null as null | ((x: number, y: number) => [number, number]), wheel: q, busy: false,
    /** still an old ring; how hard the wind pushes at it, 0 to 1 */ ring: !!o.ring, breeze: 0, /** somebody stands before it: it does not take the next step */ hold: false, /** so near that it stops in the middle of one */ close: false, /** the ring gets up */ wake: () => { up = true }, /** and opens an eye for two seconds */ peek: () => { if (w.ring && eyeT < 0) eyeT = 0 }, peeking: () => eyeT >= 0, /** the lid is down for a moment */ shut: () => blink < 0, /** how far the ring has come up out of the grass, 0 to 1 */ rise: 0, /** it is folded, leans, and sleeps with one eye nearly shut; nod(s): that eye opens for s seconds */ dozing: false, nod: (s: number) => { nodT = s },
    /** where it will be when it has gone on so many px; the last place if that is nearer */ ahead: (px: number) => { if (!live || !onWay) return { x: w.x + Math.sin(q.head) * Math.min(px, 6), y: w.y + Math.cos(q.head) * Math.min(px, 6) }; const i = Math.min(onWay.x.length - 1, onWay.i + Math.round(px / onWay.d)); return { x: onWay.x[i], y: onWay.y[i] } },
    update, /** somebody else moves it: see there */ pose, draw, body, shine, /** see `later` */ lit: lit1, shadow, /** the present was taken. to: where the hands are that take it (a place, or a function that knows it at any time) */ taken: (to?: Spot | (() => Spot)) => { took = true; goal = to ?? null }, /** while the present goes from its hand to the other: how far it is (0 to 1) and where */ handing,
    /** 0..1 */ charge: () => q.store / FULL, /** W into the seed (plus) or out of it; what only keeps its lamps on does not count */ power: () => (live || w.mode === 'sail' ? (Math.abs(q.power) < 12 && w.mode !== 'sail' ? 0 : Math.abs(q.power) < 3.2 ? 0 : q.power) : 0), speed: () => (live ? q.v * M : 0),
    /** the present alone, its foot at 0,0: for the one who has it now */ paintGift, /** how high its rim is painted now, px; how many dashes run in the sail (for tests) */ tall: () => { const f = frames[w.f].ring, m = warp() ?? [1, 0, 0, 1], y = m[1] * f[4] + m[3] * f[5], z = m[1] * f[6] + m[3] * f[7], x = m[1] * f[2] + m[3] * f[3]; return (2 * EDGE * Math.hypot(y, z) + 6 * Math.abs(x) * 0.6) / A }, dashes: () => dashes.length, trail: () => trail, eye: () => out('eye'), hand: () => out(carry()), core: () => out('core'), top: () => ({ x: w.x, y: w.y - w.z + frames[w.f].y / A }), hit,
  }
  let T = 0, over = 0, next: Wish | null = null, took = false, blink = 2.4, trail: { x: number; y: number; k: number }[] = [], flow = 0, gain = 0, spend = 0, think = -1, thing: { x: number; y: number } | null = null, sail = 0, thought: number[] = [], sway = 0, lean = 0, headNow = 0, /** the rim carries it, and the sums of wheel.ts say where it is */ live = false, then: Wish | null = null
  const LEANS = 0.36
  let goal: Spot | (() => Spot) | null = null, pass: { t: number; from: Spot; gift: Gift } | null = null, /** what is left of the swing while it already unfolds */ tip = 0, half = 2, dashes: { leaf: number; u: number }[] = [], due = 0.9, nth = 0
  let up = false, nodT = 0, /** how long its eye has been open while it is a ring */ eyeT = -1, onWay: Track | null = null
  // ---------- how one picture follows the next
  const show = (i: number, way = w.face) => { w.f = i; w.mir = way > 8 }
  function* wait(s: number) { for (let t = 0; t < s - 1e-6; t += TICK) yield }
  function* play(n: string, way: number, back = false, from = 0, to = 99, /** if something else is wanted it hurries */ quick = false) { const c = clip(n, way), L = c.ms.map((_, i) => i).slice(from, to + 1); if (back) L.reverse(); for (const i of L) { show(c.at + i, way); for (let u = 0; u < (quick && next ? Math.min(28, c.ms[i]) : c.ms[i]) / 1000 - 1e-6; u += TICK) yield } }
  const standing = (i: number) => (i === 2 || i === 14 ? clip('stand', 2).at : clip('turn', i).at)
  /** It turns with small springing steps: its feet are in the air while the body goes round. */
  function* turnTo(i: number) { let d = ((i - w.face + 24) % 16) - 8; if (d === 0) return; const n = Math.abs(d), s = Math.sign(d), all = 0.02 * n + 0.06; let t = 0; for (let k = 1; k <= n; k++) { w.face = (w.face + s + 16) % 16; show(standing(w.face)); for (let u = 0; u < all / n - 1e-6; u += TICK) { t += TICK; w.z = 5 * Math.sin(Math.PI * clamp(t / all)) * (0.5 + 0.1 * Math.min(5, n)); yield } } w.z = 0 }
  const side = (at?: { x: number }) => (at ? (at.x >= w.x ? 2 : 14) : w.face > 8 ? 14 : 2)
  const legs = (x: number, y: number) => { const dx = x - w.x, dy = y - w.y, d = Math.min(Math.abs(dx), Math.abs(dy)), L: [number, number][] = [], di = dx > 0 ? (dy > 0 ? 2 : 6) : dy > 0 ? 14 : 10; if (d > 1) L.push([di, d * Math.SQRT2]); const r = Math.abs(dx) - Math.abs(dy); if (Math.abs(r) > 1) L.push([r > 0 ? (dx > 0 ? 4 : 12) : dy > 0 ? 0 : 8, Math.abs(r)]); return L }
  /** It walks. Every picture stands on its foot: the body goes on only when the picture changes, and by just so much. */
  /** Where there is no room it lifts its feet, one and then the other, and stays where it is. */
  function* onSpot() { w.mode = 'walk'; const i = i0(w.face) === 2 ? w.face : 2, c = clip('walk', i); for (let n = 0; n < 2; n++) for (const k of [8, 3]) { show(clip('lift', i).at, i); yield* wait(0.06); show(c.at + k, i); yield* wait(0.17); show(standing(i), i); yield* wait(0.1) } }
  function* walk(x: number, y: number) { w.mode = 'walk'; for (const [i, far] of legs(x, y)) { const c = clip('walk', i), n = Math.max(far > 3.5 ? 5 : 0, Math.round(far / (c.go / c.ms.length) / 5) * 5); if (!n) continue; const one = far / n; /* so it ends where it was sent, with a step a little longer or shorter */ yield* turnTo(i); show(clip('lift', i).at, i); w.z = 2.4; yield* wait(0.055); w.z = 0; const a = (i * TAU) / 16
    for (let k = 0; k <= n; k++) { if (k) { w.x += Math.sin(a) * one; w.y += Math.cos(a) * one; q.store -= Math.min(q.store, 1.2); q.heat += 1.2 } show(c.at + (k % c.ms.length), i); yield* wait(c.ms[0] / 1000); if (next && k % 5 === 0) break } show(standing(i), i); w.z = 2.4; yield* wait(0.05); w.z = 0; if (next) return }
    if (Math.hypot(x - w.x, y - w.y) < 5) { w.x = x; w.y = y }
  }
  // ---------- the wheel
  /** Of the painted pictures the one that comes nearest. The one that is there has a small right to stay, so nothing flickers between two. */
  const sync = () => {
    w.x = q.x; w.y = q.y; w.z = q.z * M; sway = q.a; lean = q.lean; headNow = q.head; const h = ((q.head / TAU) * 16 + 160) % 16; if (Math.abs(((h - half + 24) % 16) - 8) > 0.29) half = (Math.round(h * 2) / 2) % 16
    const c = clip('roll', half), l = half > 8 ? -lean : lean, was = w.f - c.at; let k = 2, b = 9; for (let j = 0; j < 9; j++) { const e = (j < 5 ? Math.abs(sway - SWAY[j]) * 0.8 + Math.abs(l) * 0.75 : Math.abs(sway) * 0.8 + Math.abs(l - LEAN[j - 5]) * 0.75) - (j === was ? 0.035 : 0); if (e < b) { b = e; k = j } } w.face = half; show(c.at + k, half) }
  const even = (a: number) => (Math.round(((a / TAU) * 16 + 160) / 2) * 2) % 16
  /** Into the wheel. to: the way it will go; then its feet push it off while they come up. */
  function* fold(i: number, to?: number) { yield* turnTo(i); w.mode = 'fold'; const d0 = (i * TAU) / 16, a = to ?? d0; q.x = w.x; q.y = w.y; q.head = d0; q.v = q.w = q.a = q.lean = q.tilt = 0; yield* play('tuck', i); yield* play('fold', i, false, 0, 9); const c = clip('fold', i), off = to === undefined ? 0 : 1.3; let t = 0
    for (let k = 10; k < c.ms.length; k++) { show(c.at + k, i); for (let u = 0; u < c.ms[k] / 1000 - 1e-6; u += TICK) { t += TICK; const v = off * clamp(t / 0.1); q.x += Math.sin(a) * v * M * TICK; q.y += Math.cos(a) * v * M * TICK; q.s += v * TICK; w.x = q.x; w.y = q.y; yield } }
    q.head = a; push(q, off); w.mode = 'wheel'; half = i; live = true; sync() }
  /** Out of it again. The last px still roll while the feet already come down; what is left of the speed goes into the store. */
  function* unfold(to?: Spot, slow = 1) { const i = even(q.head), x0 = q.x, y0 = q.y, dx = to ? to.x - x0 : 0, dy = to ? to.y - y0 : 0, d = Math.hypot(dx, dy), v0 = Math.max(q.v, 0), T0 = d > 0.3 ? clamp((2 * d) / Math.max(0.6, v0) / M, 0.12, 0.42) : 0, a0 = q.a; live = false; if (w.mode !== 'joy') w.mode = 'fold'; w.face = i; tip = a0; let t = 0
    for (const [n, from, till, k] of [['fold', 12, 10, 1.75], ['fold', 9, 0, 1.14], ['tuck', 3, 0, 1.1]] as [string, number, number, number][]) { const c = clip(n, i); for (let j = from; j >= till; j--) { show(c.at + j, i); for (let u = 0; u < (c.ms[j] / 1000) * k * slow - 1e-6; u += TICK) { t += TICK; if (d > 0.3) { const e = clamp(t / T0), s = d * (1 - (1 - e) * (1 - e)); q.x = x0 + (dx / d) * s; q.y = y0 + (dy / d) * s; w.x = q.x; w.y = q.y; const v = ((2 * d) / T0) * (1 - e) / M; q.s += v * TICK; brake(q, Math.min(v0, v), tip) } else brake(q, 0, tip); tip = a0 * clamp(1 - t / 0.24) ** 2; yield } } }
    tip = 0; brake(q, 0, 0); q.lean = q.tilt = 0; if (to) { w.x = q.x = to.x; w.y = q.y = to.y } show(standing(i), i) }
  const hill = () => { if (!w.slope) return 0; const [a, b] = w.slope(q.x, q.y); return a * Math.sin(q.head) + b * Math.cos(q.head) }
  function* roll(way: Place[]) {
    let L = way.slice(), T0: Track | null = null, land: Place | null = null, cutOff = false, end: Spot | null = null, sharp = false, stuck = 0; const first = L.find((p) => Math.hypot(p.x - w.x, p.y - w.y) > 4) ?? L[0], a0 = Math.atan2(first.x - w.x, first.y - w.y); yield* fold(even(a0), a0)
    for (let n = 0; n < 7200; n++) {
      if (next && !q.air && !cutOff) { const go = next.go; const G = go ? (Array.isArray(go) ? go : [go]) : null, turned = G ? Math.abs(near(Math.atan2(G[0].x - q.x, G[0].y - q.y) - q.head)) : 0
        if (G && next.by !== 'walk' && turned < 1.7 && Math.hypot(G[G.length - 1].x - q.x, G[G.length - 1].y - q.y) > 24) { L = G.slice(); if (next.gift !== undefined) w.gift = next.gift; then = next.act ? { act: next.act, at: next.at } : null; next = null; T0 = null }
        else if (T0 && !land) { // It brakes on the way it is on, stands, and only then does the other thing.
          const s = 9 + Math.max(0, (q.v * q.v - 3.6) * M) / 6.6, e = Math.min(T0.x.length - 1, T0.i + Math.ceil(s / T0.d)), P: Place[] = []; for (let k = T0.i + 2; k < e; k += 4) P.push({ x: T0.x[k], y: T0.y[k] }); P.push({ x: T0.x[e], y: T0.y[e] }); L = P; T0 = null; cutOff = true; then = null } }
      if (!T0) { // As far as the next leap, or to the end.
        const k = L.findIndex((p) => p.hop), here: Place[] = [{ x: q.x, y: q.y }], ahead = 6 + q.v * M * 0.12; if (n > 0 && !cutOff && q.v > 1) here.push({ x: q.x + Math.sin(q.head) * ahead, y: q.y + Math.cos(q.head) * ahead }); land = null; end = null; sharp = false; stuck = 0
        // Where the way turns back on itself it nearly stops, turns on the spot, and goes on.
        const all = [...here, ...L], c = all.findIndex((p, i) => i > 0 && i < all.length - 1 && i >= here.length && !all[i + 1].hop && Math.abs(near(Math.atan2(all[i + 1].x - p.x, all[i + 1].y - p.y) - Math.atan2(p.x - all[i - 1].x, p.y - all[i - 1].y))) > 2.2 && Math.hypot(all[i + 1].x - p.x, all[i + 1].y - p.y) > 4), z0 = c > 0 && (k <= 0 || c < here.length + k) ? c - here.length : -1
        if (z0 >= 0) { land = null; end = { x: L[z0].x, y: L[z0].y }; T0 = track([...here, ...L.slice(0, z0 + 1).map((p) => ({ x: p.x, y: p.y }))], { from: q.v, to: 0.45 }); L = L.slice(z0 + 1); sharp = true }
        else if (k > 0) { let e = k; while (e + 1 < L.length && L[e + 1].hop) e++; land = L[e]; const o = L[k - 1], a = Math.atan2(land.x - o.x, land.y - o.y), run = { x: o.x - Math.sin(a) * 26, y: o.y - Math.cos(a) * 26 }; T0 = track([...here, ...L.slice(0, k - 1), run, { x: o.x, y: o.y }], { top: 4.2, from: q.v }); L = L.slice(e + 1); if (!L.length) L = [{ x: land.x + Math.sin(a) * 40, y: land.y + Math.cos(a) * 40 }] }
        else { const z = L[L.length - 1]; end = { x: z.x, y: z.y }; T0 = track([...here, ...L.map((p) => ({ x: p.x, y: p.y }))], { from: q.v, to: 1.9 }) } }
      const p = follow(q, T0); onWay = T0
      if (land && T0.i >= T0.x.length - 2) { yield* spring(land); T0 = null; continue }
      stuck = Math.abs(q.v) < 0.12 ? stuck + 1 : 0
      if (sharp && end && (p.d < 2.5 || q.v < 0.3 && p.d < 9 || stuck > 40)) { const to = Math.atan2(L[0].x - q.x, L[0].y - q.y); for (let i = 0; i < 150; i++) { const e = near(to - q.head); if (Math.abs(e) < 0.12) break; const o = { v: 0.2, acc: clamp((0.2 - q.v) * 5, -3, 3), turn: clamp(e * 9, -7, 7) }; step(q, o); step(q, o); sync(); yield } T0 = null; continue }
      if (stuck > 60) { T0 = null; continue }
      if (end && !sharp && (p.d <= Math.max(2, q.v * M * 0.17) || Math.hypot(end.x - q.x, end.y - q.y) < 3)) break
      p.hill = hill(); step(q, p); step(q, p); sync(); yield
    }
    yield* unfold(end ?? undefined); if (!next) w.news.push('there')
  }
  /** In full run it puts its feet down, they stand while the body goes over them, and it flies on a true throw to where it wants to land. */
  function* spring(to: Place) {
    const a = Math.atan2(to.x - q.x, to.y - q.y); q.head = q.head + near(a - q.head); const h0 = Math.round(((q.head / TAU) * 16 + 160) % 16) % 16, i = clamp(i0(h0), 2, 6), way = h0 <= 8 ? i : 16 - i, c = clip('kick', way), v = Math.max(2.6, q.v); w.face = way; live = false; w.mode = 'leap'
    const x0 = q.x, y0 = q.y, sx = Math.sin(a), sy = Math.cos(a); for (let k = 0; k < 4; k++) { w.x = x0 + sx * KICKPX * k; w.y = y0 + sy * KICKPX * k; w.z = 0; show(c.at + k, way); q.s += KICKPX / M; yield* wait(KICKPX / M / v) }
    q.x = w.x; q.y = w.y; q.v = v; q.head = a; q.lean = q.tilt = q.a = 0; const far = Math.hypot(to.x - q.x, to.y - q.y) / M, t = far / v, h = UP / M; leap(q, h, clamp((0.5 * 9.81 * t * t - h) / t, 0.5, 3.4)); w.mode = 'wheel'; live = true; let n = 0
    while (q.air) { step(q, { v, turn: 0 }); step(q, { v, turn: 0 }); sync(); if (n++ < 8) { live = false; show(c.at + 4, way) } else live = true; yield } live = true; w.news.push('landed')
  }
  function* joy() { yield* fold(side()); w.mode = 'joy'; const a = q.head, s = Math.sin(a) < 0 ? -1 : 1; w.news.push('joy'); for (let t = 0; t < 1.05; t += TICK) { const u = t / 1.05; q.head = a + s * TAU * sm(0, 1, u); q.tilt = 0; q.lean = 0; q.v = 0; rest(q, TICK, 0.3); sync(); w.z = 13 * Math.sin(Math.PI * clamp(u * 1.0)) ** 1; yield } q.head = a; w.z = 0; sync(); yield* wait(0.1); yield* unfold() }
  // ---------- what it does standing
  function* home(at?: { x: number }) { yield* turnTo(side(at)); show(standing(w.face)) }
  function* offer(at?: { x: number; y: number }) { yield* home(at); w.mode = 'give'; took = false; if (!w.gift) w.gift = 'parcel'; const c = clip('hold', 2); yield* play('give', w.face); w.news.push('offer'); for (let i = 0; !took && !next; i = (i + 1) % c.ms.length) { show(c.at + i); for (let t = 0; t < c.ms[i] / 1000 && !took && !next; t += TICK) yield }
    if (next?.act === 'take') { next = null; took = true } if (took) { took = false; pass = { t: 0, from: w.hand(), gift: w.gift! }; for (let k = 0; pass.t < PASS; k += TICK) { show(c.at + ((k / 0.3) | 0) % c.ms.length); pass.t += TICK; yield } pass = null; goal = null; w.gift = null; w.news.push('taken'); yield* play('nod', w.face) } else yield* play('give', w.face, true) }
  /** The present on its way, 0.35 s: for the first third both hold it, then it goes over in a small bow. */
  function handing() { if (!pass) return null; const u = clamp(pass.t / PASS), e = typeof goal === 'function' ? goal() : (goal ?? { x: pass.from.x + (w.face > 8 ? -9 : 9), y: pass.from.y }), v = sm(1 / 3, 1, u); return { u, x: pass.from.x + (e.x - pass.from.x) * v, y: pass.from.y + (e.y - pass.from.y) * v - 3 * Math.sin(Math.PI * v), gift: pass.gift } }
  function* muse(at?: { x: number; y: number }) { yield* home(at); w.mode = 'think'; thing = at ? { ...at } : null; const c = clip('think', 2); let t = 0; const S = c.ms.map((m) => (t += m / 1000)); thought = [S[2], S[4], S[8], S[13]]; think = 0; yield* play('think', w.face); think = -1; thing = null; w.news.push('thought') }
  function* drink(): Generator<void, void, void> { yield* home({ x: w.x + w.sunAt }); w.mode = 'sail'; yield* play('tuck', w.face); yield* play('open', w.face); w.news.push('open'); sail = 1; dashes = []; due = 0.9; const c = clip('drink', 2); const right = () => (w.face > 8) === (w.sunAt < 0); for (let i = 0; !next && right(); i = (i + 1) % c.ms.length) { show(c.at + i); for (let t = 0; t < c.ms[i] / 1000 && !next && right(); t += TICK) { rest(q, TICK, 0, SUN * clamp(w.sunny)); yield } } sail = 0; dashes = []; q.power = 0; yield* play('open', w.face, true); yield* play('tuck', w.face, true); if (next?.act === 'stop') next = null; else if (!next) yield* drink() /* the Sun has gone round to the other side */ }
  function* greet(at?: { x: number }) { yield* home(at); w.mode = 'wave'; yield* play('raise', w.face); for (let i = 0; i < 3 && !next; i++) yield* play('wave', w.face); yield* play('raise', w.face, true) }
  function* bow(at?: { x: number }) { yield* home(at); w.mode = 'bow'; yield* play('nod', w.face); w.news.push('bowed') }
  /** It walks something out: every step is PACE long and ends with both feet on the ground, so that one can count along. */
  function* steps(n: number, at?: { x: number }) {
    const s = !at || at.x >= w.x ? 1 : -1, i = s > 0 ? 4 : 12, c = clip('walk', i), one = PACE / 8, x0 = w.x; yield* turnTo(i); w.mode = 'steps'
    for (let k = 1; k <= n && !next; k++) { while (w.hold && !next) yield; if (next) break; show(clip('lift', i).at, i); w.z = 2.4; yield* wait(0.05); w.z = 0; for (let j = 1; j <= 8; j++) { while (w.close && !next) yield; w.x += s * one; q.store -= Math.min(q.store, 1.2); q.heat += 1.2; show(c.at + ((j + (k & 1) * 5) % c.ms.length), i); yield* wait(0.052) } w.x = x0 + s * PACE * k; show(standing(i), i); w.z = 1.6; yield* wait(0.04); w.z = 0; w.news.push('step'); yield* wait(0.17) }
    if (!next) w.news.push('there')
  }
  /** Before it gets up: a ring in the grass. The gust rolls it to and fro a little; the body hangs in it as it always does, and so its eye stays level. */
  function* ringing() {
    const x0 = w.x, y0 = w.y; let s = 0, v = 0; q.head = (14 / 16) * TAU; half = 14; live = true; w.mode = 'ring'
    while (!up || eyeT >= 0) { v += (w.breeze * 4.6 - 34 * s - 1.7 * v) * TICK; s += v * TICK; q.s = s; q.a = 0; q.lean = s * 0.8; q.x = x0 + Math.sin(q.head) * s * M; q.y = y0 + Math.cos(q.head) * s * M; sync(); if (eyeT >= 0 && (eyeT += TICK) > 2.3) eyeT = -1; yield }
    // It lifts itself out of the grass, a light runs once round its rim, what has grown on it falls off, and the eye opens. Only then does it stand up, one joint after the other.
    for (let t = 0; t < 1.35; t += TICK) { w.rise = t / 1.35; v += (-34 * s - 5 * v) * TICK; s += v * TICK; q.s = s; q.lean = s * 0.8; q.x = x0; q.y = y0; sync(); yield }
    w.ring = false; w.rise = 0; q.lean = 0; yield* unfold(undefined, 1.45); w.news.push('up')
  }
  /** Folded up it leans at something, and sleeps. It still hears. */
  function* doze(there = false) {
    if (!there) yield* fold(14); else { q.x = w.x; q.y = w.y; q.head = (14 / 16) * TAU; half = 14; live = true; q.lean = LEANS } w.mode = 'doze'; w.dozing = true; const s0 = q.s; let l = q.lean
    while (!next || next.act === 'doze') { next = null; w.busy = false; nodT = Math.max(0, nodT - TICK); l += (LEANS - l) * TICK * 4; q.v = q.a = 0; q.lean = l; q.s = s0 + (nodT > 0 ? 0.035 * Math.sin(Math.min(1, nodT) * Math.PI * 2) : 0); sync(); yield }
    w.dozing = false; w.busy = true; nodT = 0; q.lean = 0; yield* unfold()
  }
  function* point(at?: { x: number }) { yield* home(at); w.mode = 'point'; yield* play('point', w.face, false, 0, 6); yield* play('point', w.face, true, 0, 5) }
  function* hop(at?: { x: number; y: number }) {
    const d0 = at ? Math.hypot(at.x - w.x, at.y - w.y) : 0, dx = at ? ((at.x - w.x) / (d0 || 1)) * Math.min(d0, 78) : 0, dy = at ? ((at.y - w.y) / (d0 || 1)) * Math.min(d0, 78) : 0, i = dx > 1 || (Math.abs(dx) <= 1 && w.face <= 8) ? 4 : 12, s = i === 4 ? 1 : -1, c = clip('leap', 4), tx = w.x + dx, ty = w.y + dy; yield* turnTo(i); w.mode = 'leap'; yield* play('leap', i, false, 0, 2)
    // The feet stand: so the body goes forward over them.
    const go = d0 > 8 ? 1 : 0; w.x += go * s * 3.6 * UNIT; yield* play('leap', i, false, 3, 3); w.x += go * s * 2.4 * UNIT; yield* play('leap', i, false, 4, 4)
    const x0 = w.x, y0 = w.y, h = 9 + Math.hypot(dx, dy) * 0.17, t1 = 2 * Math.sqrt((2 * h) / (9.81 * M)), e = (41 * 9.81 * h) / M; q.store -= Math.min(q.store, e / 0.86); q.heat += e / 0.86
    for (let t = 0; t < t1; t += TICK) { const u = t / t1; show(c.at + (u < 0.3 ? 5 : u < 0.72 ? 6 : 7), i); w.x = x0 + (tx - x0) * u; w.y = y0 + (ty - y0) * u; w.z = 4 * h * u * (1 - u); yield } w.x = tx; w.y = ty; w.z = 0; w.news.push('landed'); yield* play('leap', i, false, 8); show(standing(i), i)
  }
  function* idle() { w.mode = 'stand'; if (w.face !== 2 && w.face !== 14) yield* home(); w.busy = !!next; const c = clip('stand', 2); let till = T + 7 + dice() * 6; for (let i = 0; !next; i = (i + 1) % c.ms.length) { show(c.at + i); for (let t = 0; t < c.ms[i] / 1000 && !next; t += TICK) yield; if (T > till && i === 9 && (o.lively ?? true) && !next) { yield* play('look', w.face, false, 0, 99, true); till = T + 9 + dice() * 8 } } w.busy = true }
  function* life(): Generator<void, void, void> { if (w.ring) yield* ringing(); if (o.doze) yield* doze(true); for (;;) { if (!next) { yield* idle(); continue } const n = next; next = null; w.busy = true; if (n.gift !== undefined) w.gift = n.gift
    if (n.go) { const L = Array.isArray(n.go) ? n.go : [n.go], e = L[L.length - 1], d = L.reduce((m, p, i) => m + Math.hypot(p.x - (i ? L[i - 1].x : w.x), p.y - (i ? L[i - 1].y : w.y)), 0); then = n.act ? { act: n.act, at: n.at } : null; if (d < 5) w.news.push('there'); else if (n.by === 'walk' || (!n.by && d < 46 && !L.some((p) => p.hop))) { yield* walk(e.x, e.y); if (!next) w.news.push('there') } else yield* roll(L); if (then && !next) next = then; then = null; continue }
    const a = n.act; if (a === 'look') { yield* home(n.at); w.mode = 'look'; yield* play('look', w.face) } else if (a === 'think') yield* muse(n.at); else if (a === 'give') yield* offer(n.at); else if (a === 'point') yield* point(n.at); else if (a === 'wave') yield* greet(n.at); else if (a === 'sail') yield* drink(); else if (a === 'joy') yield* joy(); else if (a === 'bow') yield* bow(n.at); else if (a === 'doze') yield* doze(); else if (a === 'steps') yield* steps(n.n ?? 1, n.at); else if (a === 'leap') yield* hop(n.at); else if (a === 'walk') { if (n.at) yield* walk(n.at.x, n.at.y); else { yield* home(); yield* onSpot() } } else if (a === 'take') { w.gift = null } yield } }
  const run = life(); show(standing(2), 2); if (w.ring) { half = 14; show(clip('roll', 14).at + 2, 14) }
  function update(dt: number, wish?: Wish | null) {
    if (wish) { next = { ...wish }; w.busy = true } w.news = []; over = Math.min(over + dt, 0.1)
    while (over >= TICK) { over -= TICK; T += TICK; if (think >= 0) think += TICK; blink -= TICK; if (blink < -0.13) blink = 2.2 + dice() * 3.4
      if (!live && !sail) rest(q, TICK); run.next(); if (!live) { sway = lean = 0; headNow = (w.face * TAU) / 16 } if (sail) stream(w.power() / SUN); else if (w.mode === 'joy') rest(q, 0)
      const P = live && w.mode === 'wheel' && !q.air ? w.power() : 0; gain += (clamp(P / 450) - gain) * 0.1; spend += (clamp(-P / 1100) - spend) * 0.1; flow += TICK * (0.45 + 1.1 * Math.max(gain, spend))
      if (w.mode === 'wheel' || (w.mode === 'leap' && live)) { const p = rimPoint(-q.s / 0.8642 + SPIN, 36.4); trail.push({ x: p[0], y: p[1], k: clamp((Math.abs(q.v) * M - 50) / 70) }); if (trail.length > 78) trail.shift() } else if (trail.length) trail.splice(0, 3) }
  }
  /**
   * Another world moves it (../sim/wheelie.ts), and here it is only shown: which picture belongs to what it does, and since when. `x`, `y`: its place in the picture; `z`: how high; `k`: how much of the depth one sees there.
   * dt only for what has no say in the world: the blinking, the run of the lights, the trace of the bright point.
   */
  function pose(b: { q: Wheel; pose: string; t: number; face: number; gait: number; eye: number; x: number; y: number; z: number; k: number; long: number }, dt: number) {
    const p = b.pose, i = b.face, flat = Math.atan2(Math.sin(b.q.head), Math.cos(b.q.head) * b.k), s0 = q.s, x0 = q.x, y0 = q.y, rolled = p === 'ring' || p === 'rise' || p === 'roll' || p === 'spin'
    T += dt; blink -= dt; if (blink < -0.13) blink = 2.2 + dice() * 3.4
    Object.assign(q, b.q); q.head = flat; q.x = b.x; q.y = b.y; q.z = b.z / M; q.air = b.z > 0 && p === 'roll'; w.ring = p === 'ring' || p === 'rise'; w.rise = p === 'rise' ? Math.max(0.001, clamp(b.t / b.long)) : 0; eyeT = p === 'ring' ? b.eye : -1; w.mode = p === 'roll' ? 'wheel' : p === 'spin' ? 'joy' : p === 'leap' ? 'leap' : p; live = rolled; if (!rolled) { w.x = b.x; w.y = b.y; w.z = b.z; sway = lean = 0; tip = 0; w.face = i; headNow = (i * TAU) / 16 }
    const upto = (n: string, way: number, u: number, back = false) => { const c = clip(n, way), all = c.ms.reduce((a, v) => a + v, 0); let s = clamp(back ? 1 - u : u, 0, 0.9999) * all, k = 0; while (k < c.ms.length - 1 && s >= c.ms[k]) s -= c.ms[k++]; show(c.at + k, way) }, loops = (n: string, way: number, t: number) => { const c = clip(n, way), all = c.ms.reduce((a, v) => a + v, 0) / 1000; upto(n, way, (t % all) / all) }
    if (w.ring) { if (p === 'ring') half = 14; q.a = 0; sync() } else if (p === 'roll') sync(); else if (p === 'spin') { const u = clamp(b.t / 1.05); q.head = flat + TAU * sm(0, 1, u); q.lean = 0; q.z = (13 * Math.sin(Math.PI * u)) / M; sync() }
    else { const e = Math.round(i / 2) * 2 % 16, front = i === 2 || i === 14
      if (p === 'out') { const u = clamp(b.t / b.long); if (u < 0.72) upto('fold', e, u / 0.72, true); else upto('tuck', e, (u - 0.72) / 0.28, true); w.face = e } else if (p === 'fold') { const u = clamp(b.t / b.long); if (u < 0.3) upto('tuck', e, u / 0.3); else upto('fold', e, (u - 0.3) / 0.7); w.face = e }
      else if (p === 'walk') { const c = clip('walk', e), n = c.ms.length; w.face = e; show(c.at + (Math.floor(b.gait / (c.go / n)) % n), e) } else if (p === 'leap') { const c = clip('leap', i > 8 ? 12 : 4), u = clamp(b.t / b.long); w.face = i > 8 ? 12 : 4; show(c.at + (u < 0.08 ? 4 : u < 0.34 ? 5 : u < 0.72 ? 6 : 7), w.face) }
      else if (!front) show(standing(i), i); else if (p === 'look') loops('look', i, b.t); else if (p === 'wave') { const u = b.t; if (u < 0.3) upto('raise', i, u / 0.3); else if (u < 0.82) upto('wave', i, (u - 0.3) / 0.52); else upto('raise', i, (u - 0.82) / 0.28, true) } else if (p === 'point') upto('point', i, b.t < 1 ? b.t / 0.5 : 1 - (b.t - 1) / 0.4)
      else if (p === 'tap') { if (b.t % 0.24 < 0.1) show(clip('lift', 2).at, i); else show(standing(i), i) } else loops('stand', i, b.t) }
    // Speeding up and braking: the lights run. And the bright point leaves its trace behind it.
    const P = p === 'roll' && !q.air ? q.power : 0, a = 1 - Math.exp(-dt * 12); gain += (clamp((Math.abs(P) < 12 ? 0 : P) / 450) - gain) * a; spend += (clamp(-(Math.abs(P) < 12 ? 0 : P) / 1100) - spend) * a; flow += dt * (0.45 + 1.1 * Math.max(gain, spend))
    if (p === 'roll' && dt > 0) { const s1 = q.s, x1 = w.x, y1 = w.y, n = 2, far = Math.hypot(x1 - x0, y1 - y0) < 30; for (let j = 1; j <= n && far; j++) { const u = j / n; q.s = s0 + (s1 - s0) * u; w.x = x0 + (x1 - x0) * u; w.y = y0 + (y1 - y0) * u; const r = rimPoint(-q.s / 0.8642 + SPIN, 36.4); trail.push({ x: r[0], y: r[1], k: clamp((Math.abs(q.v) * M - 50) / 70) }) } q.s = s1; w.x = x1; w.y = y1; while (trail.length > 78) trail.shift() } else if (trail.length) trail.splice(0, 5)
  }
  /** The Sun's gold runs only as the Sun gives it: at 60 W five or six dashes at a time, at 9 W one slow one now and then, below 3 W none. */
  const stream = (p: number) => { const v = 0.36 + 0.29 * p; for (const d of dashes) d.u += v * TICK; dashes = dashes.filter((d) => d.u < 1); if (p < 0.05) { due = 0.9; return } due += 3.55 * Math.pow(p, 1.4) * TICK; if (due >= 1) { due -= 1; dashes.push({ leaf: (nth++ * 5) % 13, u: 0 }) } }
  // ---------- the live wheel: where a place on the rim is
  const SPIN = 0.5
  const plane = planeOf
  /** World place of a point of the rim that stands at angle a (0 before, a quarter above). */
  const rimPoint = (a: number, r: number): P2 => { a -= live ? turned() : 0; const b = frames[w.f].ring, u = r * Math.cos(a), v = r * Math.sin(a), m = warp(); let x = b[0] + b[4] * u + b[6] * v, y = b[1] + b[5] * u + b[7] * v; if (m) [x, y] = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; return [w.x + (w.mir ? -x : x) / A, w.y - w.z + y / A] }
  /** How far a picture may be turned in the plane of its wheel. Seen from the side as one likes; the narrower the rim looks, the less, for there it would bend the body. */
  const turnable = (h: number) => { const k = Math.max(0.12, Math.abs(Math.sin(h))); return Math.min(0.5, 0.14 / (1 / k - k + 0.02)) }
  /** The swing that is painted in the picture of now, and what is still to be added. */
  const painted = () => { const k = w.f - clip('roll', half).at; return k >= 0 && k < 5 ? SWAY[k] : 0 }, extra = () => { const d = turnable(live ? headNow : (w.face * TAU) / 16); return live ? clamp(sway - painted(), -d, d) : clamp(tip, -d, d) }, turned = () => painted() + extra()
  /** What has to be done to the picture so that its rim lies where the true one is. Both rims are reckoned the same way, from where they head and how they lean; the swing of the body is no part of it, only a turn in the plane of the rim.
   *  A picture is never made larger or smaller than by a twelfth in any direction. */
  const warp = (): number[] | null => {
    const [ox, oy, xx, xy, yx, yy, zx, zy] = frames[w.f].ring; let Y0: P2, Z0: P2, X0: P2, Y1: P2, Z1: P2, X1: P2, d = extra()
    if (live) { const m = w.mir ? -1 : 1, k = w.f - clip('roll', half).at; [Y0, Z0, X0] = plane((i0(half) * TAU) / 16, k >= 5 && k < 9 ? LEAN[k - 5] : 0); [Y1, Z1, X1] = plane(headNow * m, lean * m) } else { if (Math.abs(d) < 0.004) return null; Y0 = Y1 = [yx, yy]; Z0 = Z1 = [zx, zy]; X0 = X1 = [xx, xy] }
    const co = Math.cos(d), si = Math.sin(d), B: P2[] = [[Y1[0] * co + Z1[0] * si, Y1[1] * co + Z1[1] * si], [Z1[0] * co - Y1[0] * si, Z1[1] * co - Y1[1] * si], X1], P = [Y0, Z0, X0]
    let p = 0, r = 0, t = 0, e = 0, f = 0, g = 0, h = 0; for (let i = 0; i < 3; i++) { const [a, b] = P[i], [u, v] = B[i]; p += a * a; r += a * b; t += b * b; e += u * a; f += u * b; g += v * a; h += v * b } const D = p * t - r * r; if (D < 1e-6) return null
    const [a, b, c, k] = tame((e * t - f * r) / D, (g * t - h * r) / D, (f * p - e * r) / D, (h * p - g * r) / D), hx = live ? Z1[0] * EDGE : ox, hy = live ? Z1[1] * EDGE : oy; return [a, b, c, k, hx - (a * ox + c * oy), hy - (b * ox + k * oy)]
  }
  /** Turns stay, sizes are kept between 0.92 and 1.08. */
  const tame = (a: number, b: number, c: number, d: number): number[] => { const E = (a + d) / 2, F = (a - d) / 2, G = (b + c) / 2, H = (b - c) / 2, Q = Math.hypot(E, H), R = Math.hypot(F, G), a1 = Math.atan2(G, F), a2 = Math.atan2(H, E), s1 = clamp(Q + R, 0.92, 1.08), s2 = clamp(Q - R, 0.92, 1.08), q1 = (s1 + s2) / 2, r1 = (s1 - s2) / 2, e = q1 * Math.cos(a2), h = q1 * Math.sin(a2), f = r1 * Math.cos(a1), g = r1 * Math.sin(a1); return [e + f, h + g, g - h, e - f] }
  const place = (g: G, x: number, y: number) => { g.translate(x, y - w.z); g.scale(w.mir ? -1 / A : 1 / A, 1 / A); const m = warp(); if (m) g.transform(m[0], m[1], m[2], m[3], m[4], m[5]) }
  const spot = (n: string): P2 => { const s = frames[w.f].spots, i = ID[n]; return [s[i * 2] / 4, s[i * 2 + 1] / 4] }, seen = (n: string) => ((frames[w.f].seen >> ID[n]) & 1) === 1
  const out = (n: string) => { let [x, y] = spot(n); const m = warp(); if (m) [x, y] = [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; return { x: w.x + (w.mir ? -x : x) / A, y: w.y - w.z + y / A } }
  function hit(x: number, y: number) { const f = frames[w.f], X = ((x - w.x) * A) * (w.mir ? -1 : 1), Y = (y - w.y + w.z) * A; if (X < f.x - 6 || X > f.x + f.w + 6 || Y < f.y - 6 || Y > f.y + f.h + 6) return false; return w.mode === 'sail' ? Math.abs(X) < 70 : true }
  // ---------- pictures
  function shadow(g: G, x: number, y: number, light: Light = {}) {
    const f = frames[w.f], e = light.eve ?? 0, up = clamp(w.z / 34), k = (1 - up * 0.55) * (1 + 0.25 * e), rolled = live || (w.mode === 'leap' && f.down === 3 && w.z === 0 && f.h < 140), s = Math.abs(Math.sin(headNow)), rx = (rolled ? 13 + 15 * s : 25) * k, ry = (rolled ? 8.500 - 2.500 * s : 8.500) * k
    g.save(); g.globalAlpha = 0.5 * (1 - 0.6 * up); g.drawImage(SHADE, x - rx - 7 * e, y - ry, rx * 2, ry * 2); g.globalAlpha = 0.72 * (1 - up)
    if (w.z < 12) { if (rolled) g.drawImage(SHADE, x - 5 - 7 * s, y - 3, 10 + 14 * s, 6); else for (const [n, b] of [['toeL', 1], ['toeR', 2]] as [string, number][]) if (f.down < 0 || f.down & b) { const p = spot(n); g.drawImage(SHADE, x + ((w.mir ? -1 : 1) * p[0]) / A - 8, y + p[1] / A - 3, 13, 5.6) } } g.restore()
  }
  /** One joint of the rim, or its bright point: seen on the side, on the tread and in the groove, wherever the body leaves it free. It is drawn as wide as it runs in one picture, so it never flickers. */
  function joints(g: G) {
    const f = frames[w.f], [ox, oy, xx, xy, yx, yy, zx, zy] = f.ring, toUs = yx * -zy - -yy * zx > 0 ? 1 : -1, blur = clamp((Math.abs(q.v) / 0.864 / 60) * (live && !q.air ? 1 : live ? 1 : 0), 0, 0.2), base = SPIN - q.s / 0.8642 - (live ? turned() : 0)
    const free = (n: number, a: number) => { const j = ((Math.round((a / TAU) * 64) % 64) + 64) % 64; return (f.vis[n * 4 + (j >> 4)] >> (j & 15)) & 1 }, at = (a: number, r: number, x: number): P2 => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return [ox + xx * x + yx * u + zx * v, oy + xy * x + yy * u + zy * v] }, quad = (p: P2[]) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 4; k++) g.lineTo(p[k][0], p[k][1]); g.closePath(); g.fill() }
    for (let k = 0; k < 3; k++) { const a = base + (k * TAU) / 3, wd = (k ? 0.052 : 0.075) + blur / 2, X = 3.32 * toUs; g.globalAlpha = (k ? 0.052 : 0.075) / wd * 0.4 + 0.6 * (1 - blur * 2.2); g.fillStyle = '#1c2438'
      if (free(0, a)) quad([at(a - wd, RO - 3.7, X), at(a + wd, RO - 3.7, X), at(a + wd, RO + 0.3, X), at(a - wd, RO + 0.3, X)]); if (free(1, a)) quad([at(a - wd, EDGE, -2.7), at(a + wd, EDGE, -2.7), at(a + wd, EDGE, 2.7), at(a - wd, EDGE, 2.7)])
      if (!k) { g.fillStyle = '#ffd37c'; const v = wd * 0.62; if (free(0, a)) quad([at(a - v, RO - 3.1, X), at(a + v, RO - 3.1, X), at(a + v, RO - 0.2, X), at(a - v, RO - 0.2, X)]); if (free(1, a)) quad([at(a - v, EDGE, -1.9), at(a + v, EDGE, -1.9), at(a + v, EDGE, 1.9), at(a - v, EDGE, 1.9)]); if (free(2, a)) quad([at(a - v, RM - 2.4, -1.4), at(a + v, RM - 2.4, -1.4), at(a + v, RM - 2.4, 1.4), at(a - v, RM - 2.4, 1.4)]) } } g.globalAlpha = 1
  }
  function ribbon(g: G, x: number, y: number, e: number) {
    // The way of the bright point on the rim: it is recorded, not drawn by hand, and so it is the true curve of a rolling wheel.
    if (trail.length > 6) { const m = trail.length; g.save(); g.translate(x - w.x, y - w.y); g.lineCap = 'round'; for (const [wd, col, al] of [[3.2, '#ffb64a', 0.2 + 0.12 * e], [1.1, '#fff0c0', 0.75]] as [number, string, number][]) { g.strokeStyle = col; for (let i = 3; i < m; i += 3) { const p = trail[i - 3], r = trail[i], u = i / m, a = al * r.k * u * u; if (a < 0.02 || Math.hypot(p.x - r.x, p.y - r.y) > 40) continue; g.globalAlpha = a; g.lineWidth = wd * (0.3 + 0.7 * u); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(r.x, r.y); g.stroke() } } g.restore(); g.globalAlpha = 1 }
  }
  /** The hand that carries: always the one that we can see beside or in the rim. Going away from us that is the right one, held out. */
  const carry = () => { const i = i0(w.face); return (live || w.mode === 'fold' || w.mode === 'leap' ? i < 2 || i > 3.6 : i > 4.6) ? 'haR' : 'haL' }
  const snap = (v: number) => (live ? v : Math.round(v * A) / A)
  let ringC: HTMLCanvasElement | null = null, ringOf = -1, ringK = 1
  /** The finer picture of it that is there already, and how fine it is. */
  const sharp = (asks: boolean) => { for (const a of asks ? [4] : [4, 2.4]) { const q = brushes.whole?.(finer(w.f), a, asks); if (q) return q } return null }
  const open = () => (eyeT < 0 ? 0 : sm(0, 0.16, eyeT) * (1 - sm(2, 2.18, eyeT)))
  const slit = () => (w.dozing && nodT <= 0) || (w.ring && w.rise > 0 && w.rise < 0.66)
  /** As long as nobody knows what it is: the rim, a little weathered; what hangs in it is only a dark place in the grass. */
  function asRing(g: G, x: number, y: number) {
    const f = frames[w.f], [ox, oy, , , yx, yy, zx, zy] = f.ring, W = f.w, H = f.h
    const fine = sharp(true), k = fine?.a ?? 1
    if (ringOf !== w.f || ringK !== k || !ringC) { ringOf = w.f; ringK = k; const RW = Math.max(248, Math.ceil(W * k)), RH = Math.max(284, Math.ceil(H * k)); if (!ringC || ringC.width !== RW || ringC.height !== RH) ringC = pic(RW, RH, () => {}); const c = ringC.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, RW, RH); if (fine) c.drawImage(fine.c, -1, -1); else c.drawImage(cut[w.f], 0, 0); c.setTransform(k, 0, 0, k, 0, 0)
      const round = (r: number) => { for (let k = 0; k <= 40; k++) { const a = (k / 40) * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r; c.lineTo(ox + yx * u + zx * v - f.x, oy + yy * u + zy * v - f.y) } c.closePath() }
      // What hangs in it is overgrown: blades from below, lighter at the top where the Sun is.
      c.globalCompositeOperation = 'source-atop'; const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(216,206,158,.45)'); v.addColorStop(0.55, 'rgba(160,170,112,.5)'); v.addColorStop(1, 'rgba(62,110,66,.75)'); c.fillStyle = v; c.fillRect(0, 0, W, H)
      c.save(); c.beginPath(); c.moveTo(ox + yx * RM * 0.955 - f.x, oy + yy * RM * 0.955 - f.y); round(RM * 0.955); c.clip(); const m = c.createLinearGradient(0, 0, 0, H); m.addColorStop(0, '#94c247'); m.addColorStop(0.5, '#4f9a45'); m.addColorStop(1, '#2a6f3e'); c.fillStyle = m; c.fillRect(0, 0, W, H)
      for (let k = 0; k < 11; k++) for (let n = 0; n < 5; n++) { const t = k / 10; tuft(c, (n + 0.5 + ((k * 7) % 5) * 0.18 - 0.3) * (W / 5), H * (0.16 + 0.92 * t), 30, 6, k * 9 + n, t < 0.45 ? ['#4f9340', '#83b944', '#cbe066'] : ['#1f5a3a', '#3f8f3f', '#8fc24b'], 0.12, 1.2) } c.restore() }
    const up = w.rise; g.save(); place(g, x, y + 5 * (1 - sm(0, 0.45, up)))
    if (up > 0) { // Under it is the thing itself. The green slides off from above, and falls.
      lay(g, finer(w.f), 0, 0); joints(g); lid(g); for (const l of lines({})) drop(g, l); const n = 8, u = sm(0.12, 0.8, up) * (n + 2); for (let i = 0; i < n; i++) { const a = clamp(i + 2 - u), y0 = Math.round((H * i) / n), h = Math.round((H * (i + 1)) / n) - y0; if (a > 0.01) { g.globalAlpha = a; g.drawImage(ringC, 0, y0 * k, W * k, h * k, f.x, f.y + y0, W, h) } } g.globalAlpha = 1
      for (let i = 0; i < 26; i++) { const b = 0.12 + 0.55 * ((i * 0.618) % 1), t = (up - b) * 1.5; if (t < 0 || t > 0.62) continue; const a = ((i * 0.37) % 1) * TAU, X = Math.cos(a) * W * 0.36, Y = f.y + H / 2 + Math.sin(a) * H * 0.42 + 520 * t * t; g.fillStyle = ['#4f9340', '#83b944', '#6d4a34', '#2f6a3a'][i % 4]; g.globalAlpha = clamp((0.62 - t) * 5); g.save(); g.translate(X, Math.min(Y, 2)); g.rotate(a + t * 9); g.fillRect(-3.4, -1.1, 6.8, 2.2); g.restore() } g.restore(); return }
    g.drawImage(ringC, 0, 0, W * k, H * k, f.x, f.y, W, H); const e = open()
    if (e > 0.02) { const [a, b, c, d] = f.eye, p = spot('eye'); g.save(); g.transform(a, b, c, d, p[0], p[1]); g.scale(1.3, 1.3); g.fillStyle = '#0f1a2c'; g.beginPath(); g.ellipse(0, 0, 6.2, 6.2 * Math.max(0.12, e), 0, 0, TAU); g.fill(); g.save(); g.clip(); g.fillStyle = '#49d6dc'; g.beginPath(); g.arc(0, 0, 4.8, 0, TAU); g.fill(); g.fillStyle = '#0f1a2c'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.fillStyle = '#d8ffff'; g.beginPath(); g.arc(0, 0, 1.6, 0, TAU); g.fill(); g.restore(); g.restore() }
    g.restore()
  }
  /** The picture of it as it is now. When the eye is near, the finer brush paints it once more, from the same plates (near/, closer.ts). */
  const LOOPS = CLIPS.map(([, , a, ms, loop]) => ({ a, b: a + ms.length, loop: !!loop, ms }))
  const nearer = new Map<number, Pic>(), finer = (n: number): Pic => { let p = nearer.get(n); if (!p) { const f = frames[n]; nearer.set(n, (p = { c: cut[n] as HTMLCanvasElement, x: f.x, y: f.y, w: f.w, h: f.h, s: 1.5, most: 2.4, best: 4, id: `wheel:${n}:0`, fn: () => undefined, /* What goes round and round is finer all together or not at all, or it would flicker; and what is only passed through is never looked at for so long. */ round: () => { const c = LOOPS.find((c) => n >= c.a && n < c.b); return !c || (n < c.b - 1 && c.ms[n - c.a] < 200 && stood < 40) ? null : c.loop && !held ? c.ms.map((_, i) => finer(c.a + i)) : [finer(n)] } })) } return p }
  /** An eye that is shut: a dark place, and a thin line of its colour. */
  const lid = (g: G) => { if (!((blink < 0 || slit()) && seen('eye') && think < 0)) return; const f = frames[w.f], [a, b, c, d] = f.eye, p = spot('eye'); g.save(); g.transform(a, b, c, d, p[0], p[1]); g.fillStyle = '#121a30'; g.beginPath(); g.arc(0, 0, 5.3, 0, TAU); g.fill(); g.fillStyle = '#7fe9ea'; g.beginPath(); g.ellipse(0, -0.6, 4.6, 0.8, 0, 0, TAU); g.fill(); g.restore() }
  function body(g: G, x: number, y: number, light: Light = {}) {
    if (w.ring) { asRing(g, snap(x), snap(y)); return }
    if (!light.bare) shadow(g, x, y, light); const e = clamp(light.eve ?? 0), f = frames[w.f]; ribbon(g, x, y, e); x = snap(x); y = snap(y)
    // What it holds lies behind it when its hand does, else before it.
    const has = !!w.gift && !pass, h = carry(), before = seen(h), gift = () => { const p = out(h), s = w.mode === 'give' ? 1 : 0.86; g.save(); g.translate(p.x + x - w.x, p.y + y - w.y + (w.mode === 'give' ? 0.5 : 4)); g.scale(s, s); paintGift(g, w.gift!); g.restore() }
    if (has && !before) gift()
    g.save(); g.imageSmoothingEnabled = true; place(g, x, y); lay(g, finer(w.f), 0, 0)
    if (e > 0.02 && !light.plain) edge(g, e); joints(g); for (const l of lines(light)) drop(g, l)
    lid(g)
    g.restore(); if (has && before) gift()
    const o = light.hands ? null : handing(); if (o) { g.save(); g.translate(o.x + x - w.x, o.y + y - w.y + 0.5); paintGift(g, o.gift); g.restore() }
  }
  let rimKey = '', drawnF = -1, stood = 0
  /** The low Sun, from the right, lights the edge of it that looks there. It is part of the body: grass that stands before it covers this too. */
  function edge(g: G, e: number) { const f = frames[w.f], fine = sharp(false), k = fine?.a ?? 1, key = `${w.f}${w.mir}${k}`, d = w.mir ? 2 : -2; if (key !== rimKey) { rimKey = key; const RW = Math.max(248, Math.ceil((f.w + 4) * k)), RH = Math.max(284, Math.ceil((f.h + 4) * k)), one = (x: number, y: number) => rimG.drawImage(fine?.c ?? cut[w.f], x * k - (fine ? 1 : 0), y * k - (fine ? 1 : 0)); if (rimC.width !== RW || rimC.height !== RH) { rimC.width = RW; rimC.height = RH } rimG.globalCompositeOperation = 'source-over'; rimG.clearRect(0, 0, RW, RH); one(2, 2); rimG.globalCompositeOperation = 'destination-out'; /* From near the light on his edge is thinner, and runs out softly toward him. */ if (fine) { rimG.globalAlpha = 0.45; for (const v of [0.3, 0.45, 0.6]) one(2 + d * v, 2 + 1.5 * v); rimG.globalAlpha = 1 } else one(2 + d, 3.5); rimG.globalCompositeOperation = 'source-in'; rimG.fillStyle = '#ffdb9c'; rimG.fillRect(0, 0, RW, RH) } g.globalAlpha = 0.9 * e; g.drawImage(rimC, 0, 0, (f.w + 4) * k, (f.h + 4) * k, f.x - 2, f.y - 2, f.w + 4, f.h + 4); g.globalAlpha = 1 }

  // ---------- the lines of light. They lie on the body: each knows its way in places of the picture, and where a head, an arm or a leaf covers it, it is not seen.
  interface Line { P: P3[]; /** how far, 0 to 1 */ u: number; len: number; wd: number; gold: boolean; a: number }
  const spot3 = (n: string): P3 => [...spot(n), seen(n) ? 1 : 0] as P3
  /** A place in the groove on the side of the rim that we see. */
  const onRim = (a: number): P3 => { const b = frames[w.f], [ox, oy, xx, xy, yx, yy, zx, zy] = b.ring, X = yx * -zy - -yy * zx > 0 ? 2.4 : -2.4, u = Math.cos(a) * 31, v = Math.sin(a) * 31, j = ((Math.round((a / TAU) * 64) % 64) + 64) % 64; return [ox + xx * X + yx * u + zx * v, oy + xy * X + yy * u + zy * v, (b.vis[12 + (j >> 4)] >> (j & 15)) & 1] }
  /** From the saddle up into the seed: seen from before through the channel under it, from behind along the spine. */
  const channel = (): P3[] => (i0(w.face) <= 4 ? [spot3('ch0'), spot3('ch1'), spot3('ch2'), spot3('coreB'), spot3('core')] : [spot3('bk0'), spot3('bk1'), spot3('bk2')])
  let waysOf = -1, ribWays: P3[][] = []
  /** The way of the light in the open sail: from the outer edge of a leaf along its printed rib to the rim, along the rim down to the saddle, and up into the seed. */
  const ribs = () => { if (waysOf === w.f) return ribWays; waysOf = w.f; const S = SAIL[clamp(w.f - clip('drink', 2).at, 0, SAIL.length - 1)], up = channel(); ribWays = Array.from({ length: 13 }, (_, i) => { const P: P3[] = Array.from({ length: 8 }, (_, k) => S.slice((i * 8 + k) * 3, (i * 8 + k) * 3 + 3) as P3), z = P[7]; let j = 0, b = 1e9; for (let k = 0; k < 64; k++) { const o = onRim((k / 64) * TAU), d = Math.hypot(o[0] - z[0], o[1] - z[1]); if (d < b) { b = d; j = k } } const way = ((48 - j + 96) % 64) - 32, s = Math.sign(way) || 1; for (let k = 0; k <= Math.abs(way); k += 2) P.push(onRim(((j + s * k) / 64) * TAU)); P.push(onRim(-TAU / 4)); return P.concat(up) }); return ribWays }
  /** All that runs now. */
  const lines = (light: Light): Line[] => {
    const L: Line[] = [], still = !!light.calm, add = (P: P3[], u: number, len: number, wd: number, gold: boolean, a: number) => { if (a > 0.02) L.push({ P, u, len, wd, gold, a }) }
    if (w.ring && w.rise > 0) { const P = Array.from({ length: 49 }, (_, i) => onRim(-TAU * 0.3 + (i / 48) * TAU)); add(P, sm(0.02, 0.72, w.rise), 70, 2, true, 1) }
    if (sail) { const R = ribs(), p = w.power() / SUN; if (still) { const n = p < 0.05 ? 0 : Math.max(1, Math.round(5.6 * Math.pow(p, 1.1))); for (let k = 0; k < n; k++) add(R[(k * 5) % 13], 0.2 + 0.09 * k, 34, 1, true, 0.95) } else for (const d of dashes) add(R[d.leaf], d.u, 30, 1, true, 0.95) }
    if (live && !q.air && (gain > 0.04 || spend > 0.08)) { // Braking: what the turning rim has in it runs down both its sides to the dynamo in the saddle, and up into the seed. Speeding up: a thinner line the other way.
      const back = gain > 0.04 && gain >= spend * 0.5, k = back ? gain : spend, up = channel(); for (const d of [1, -1]) { const P: P3[] = []; for (let i = 0; i <= 18; i++) P.push(onRim(TAU / 4 + d * (0.25 + (i / 18) * (Math.PI - 0.25)))); P.push(...up); if (!back) P.reverse(); for (let i = 0; i < 3; i++) add(P, (((still ? 0 : flow) + i / 3 + (d > 0 ? 0 : 0.16) + (still ? 0.5 : 0)) % 1 + 1) % 1, back ? 44 : 24, back ? 1 + 0.9 * k : 0.85, true, clamp(k * 3.4 - i * 0.8) * (back ? 1 : 0.7)) } }
    if (think >= 0) { const [a, b, c, d] = thought, eye = spot3('eye'); if (think < b) { if (thing) { const m = w.mir ? -1 : 1, q0: P2 = [(thing.x - w.x) * A * m, (thing.y - w.y) * A], mid: P2 = [(q0[0] + eye[0]) / 2, Math.min(q0[1], eye[1]) - 12], P: P3[] = Array.from({ length: 15 }, (_, i) => { const u = i / 14, v = 1 - u; return [v * v * q0[0] + 2 * u * v * mid[0] + u * u * eye[0], v * v * q0[1] + 2 * u * v * mid[1] + u * u * eye[1], 1] as P3 }); add(P, still ? 0.8 : clamp(think / a), 60, 1.1, false, 1) } add([eye, spot3('neck'), spot3('coreT'), spot3('core')], still ? 0.8 : sm(a, b, think), 30, 1.7, false, 1) } else if (think >= c && think < d) add([spot3('core'), spot3('coreT'), spot3('shL'), spot3('elL'), spot3('haL')], still ? 0.9 : sm(c, c + (d - c) * 0.95, think), 38, 1.7, false, 1) }
    return L
  }
  /** Where on its way it is, d px on; the last number says how well one sees it. */
  const along = (P: P3[]) => { let all = 0; const C = P.map((p, i) => (i ? (all += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0)); return { all, at: (d: number): P3 => { d = clamp(d, 0, all); let i = 1; while (i < P.length - 1 && C[i] < d) i++; const t = clamp((d - C[i - 1]) / (C[i] - C[i - 1] || 1)), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] } } }
  /** A dash of light with a thin tail, there where one can see it. */
  const drop = (g: G, { P, u, len, wd, gold, a }: Line) => { const { all, at } = along(P), h = u * (all + len), n = Math.max(6, Math.round(len / 4)); g.lineCap = 'round'
    for (const [k, col, al] of [[2.6, gold ? '#e58a1c' : '#12a9bd', 0.85], [1.15, gold ? '#fff0b8' : '#e2ffff', 1]] as [number, string, number][]) { g.strokeStyle = col; for (let i = 0; i < n; i++) { const d0 = h - len * (1 - i / n), d1 = h - len * (1 - (i + 1) / n); if (d1 <= 0 || d0 >= all) continue; const p = at(d0), r = at(d1), v = Math.min(p[2], r[2]); if (v < 0.5) continue; g.globalAlpha = a * al * (0.25 + (0.75 * (i + 1)) / n); g.lineWidth = wd * k * (0.4 + (0.6 * (i + 1)) / n); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(r[0], r[1]); g.stroke() } } g.globalAlpha = 1 }
  const glow = (g: G, c: HTMLCanvasElement, p: P2 | P3, r: number, a: number) => { if (a < 0.01) return; g.globalAlpha = Math.min(1, a); g.drawImage(c, p[0] - r, p[1] - r, r * 2, r * 2) }
  /** What shines by itself, after the evening has gone over all: the eye, the seed, the bright point of the rim, and a soft light round every dash. It is mixed on a small picture of its own; from that the shapes of all who stand before it are taken away. */
  function shine(g: G, x: number, y: number, light: Light = {}) {
    const f = frames[w.f], e = clamp(light.eve ?? 0), n = 0.3 + 0.7 * e, ch = q.store / FULL; x = snap(x); y = snap(y); const X0 = Math.floor(x) - LX / A, Y0 = Math.floor(y - w.z) - LY / A
    const L: [HTMLCanvasElement, P2 | P3, number, number][] = [], shines = (c: HTMLCanvasElement, p: P2 | P3, r: number, a: number) => { if (a >= 0.01) L.push([c, p, r, a]) }
    const eye = spot('eye'), core = spot('core'), waits = think >= thought[1] && think < thought[2] ? 0.5 + 0.5 * Math.sin((think - thought[1]) * 5.5) : 0
    if (w.ring && !w.rise) shines(AQUA, eye, 34, 0.85 * open()); else {
    if (seen('eye') && blink > 0 && !slit()) shines(AQUA, eye, 26, 0.55 * n * clamp(Math.abs(f.eye[0] * f.eye[3] - f.eye[1] * f.eye[2]) / 1.5, 0.3, 1) + (think >= 0 && think < thought[1] ? 0.35 : 0))
    if (seen('core') && !w.dozing) { const sun = sail * clamp(w.power() / SUN); shines(GOLD, core, 30 + 12 * gain, (0.16 + 0.3 * ch) * n + 0.45 * gain + 0.45 * waits + 0.3 * sun); shines(GOLD, core, 13, (0.12 + 0.26 * ch) * (0.6 + 0.4 * e) + 0.35 * gain + 0.4 * waits + 0.15 * sun) }
    { const b = f.ring, a = SPIN - q.s / 0.8642 - (live ? turned() : 0), u = Math.cos(a) * 34.4, v = Math.sin(a) * 34.4, j = ((Math.round((a / TAU) * 64) % 64) + 64) % 64; if ((f.vis[j >> 4] >> (j & 15)) & 1 || (f.vis[4 + (j >> 4)] >> (j & 15)) & 1) shines(GOLD, [b[0] + b[4] * u + b[6] * v, b[1] + b[5] * u + b[7] * v], 13, 0.5 * n + 0.2) }
    for (const l of lines(light)) { const { all, at } = along(l.P), h = l.u * (all + l.len); for (const [k, r, a] of [[0, 9, 0.75], [0.35, 7, 0.5], [0.7, 5, 0.3]]) { const d = h - l.len * k; if (d < 0 || d > all) continue; const p = at(d); if (p[2] > 0.5) shines(l.gold ? GOLD : AQUA, p, r, l.a * a * (0.25 + 0.75 * e)) } }
    }
    if (think >= thought[3]) shines(AQUA, spot('haL'), 16, 0.7 * (1 - clamp((think - thought[3]) / 0.7)))
    if (!L.length) return
    // Nobody stands before it: light on light, straight on the picture. Else it is mixed apart, no larger than it reaches.
    const all = (q: G) => { q.globalCompositeOperation = 'lighter'; for (const e of L) glow(q, ...e); q.globalAlpha = 1 }, K = light.front ? clamp(light.fine ?? A, 1, A) : A
    if (light.front) { lit.setTransform(1, 0, 0, 1, 0, 0); lit.save(); lit.setTransform(K, 0, 0, K, -X0 * K, -Y0 * K); place(lit, x, y); const m = lit.getTransform(), k = Math.hypot(m.a, m.b); let u0 = 1e9, v0 = 1e9, u1 = 0, v1 = 0; for (const [, p, r] of L) { const u = m.a * p[0] + m.c * p[1] + m.e, v = m.b * p[0] + m.d * p[1] + m.f; u0 = Math.min(u0, u - r * k - 1); v0 = Math.min(v0, v - r * k - 1); u1 = Math.max(u1, u + r * k + 1); v1 = Math.max(v1, v + r * k + 1) }
      u0 = Math.max(0, Math.floor(u0)); v0 = Math.max(0, Math.floor(v0)); u1 = Math.min(LX * 2, Math.ceil(u1)); v1 = Math.min(340, Math.ceil(v1)); const at: [number, number, number, number] = [X0 + u0 / K, Y0 + v0 / K, X0 + u1 / K, Y0 + v1 / K], front = u1 > u0 && v1 > v0 ? light.front(at) : null
      if (front) { const t = lit.getTransform(); lit.setTransform(1, 0, 0, 1, 0, 0); lit.beginPath(); lit.rect(u0, v0, u1 - u0, v1 - v0); lit.clip(); lit.globalAlpha = 1; lit.globalCompositeOperation = 'source-over'; lit.clearRect(u0, v0, u1 - u0, v1 - v0); lit.setTransform(t); all(lit); lit.setTransform(K, 0, 0, K, -X0 * K, -Y0 * K); lit.globalAlpha = 1; lit.globalCompositeOperation = 'destination-out'; front(lit); lit.restore(); g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.drawImage(litC, u0, v0, u1 - u0, v1 - v0, at[0], at[1], at[2] - at[0], at[3] - at[1]); g.restore(); return } lit.restore() }
    g.save(); place(g, x, y); all(g); g.restore()
  }
  const i0 = (i: number) => (i <= 8 ? i : 16 - i)
  /** Where it stops for a moment when it looks round or thinks: these pictures come beforehand. */
  let held = false; const stops = () => LOOPS.flatMap((c) => (c.loop ? [] : c.ms.flatMap((t, i) => (t > 400 ? [finer(c.a + i)] : []))))
  function draw(g: G, x = w.x, y = w.y, light: Light = {}) {
    if (drawnF === w.f) stood++; else { drawnF = w.f; stood = 0 }
    // It only breathes, and the eye is near: until all pictures of that breath have come as fine, it holds it. Nobody waits before a soft picture then.
    const n = w.f, c = LOOPS.find((c) => n >= c.a && n < c.b), k = c?.loop && c.ms[0] >= 200 && !w.ring ? (brushes.round?.(c.ms.map((_, i) => finer(c.a + i))) ?? -1) : -1; if (k >= 0) { w.f = c!.a + k; held = true } else if (n < 10 && !w.ring && sharp(false)) brushes.round?.(stops())
    body(g, x, y, light); if (light.later) litF = w.f; else shine(g, x, y, light); w.f = n; held = false
  }
  /** What shines of it, for whoever has painted it with `later`: it belongs over all that lies on the ground. */
  let litF = 0; function lit1(g: G, x: number, y: number, light: Light) { const n = w.f; w.f = litF; shine(g, x, y, light); w.f = n }
  return w
}
export type Wheelie = ReturnType<typeof makeWheelie>
