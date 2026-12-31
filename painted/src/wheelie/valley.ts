/** Wheelie in the valley: where it may go, for whom it makes way, how it lies in the grass, and its shadow. What it does and when is said in stage.ts; how it moves and looks stands in wheelie.ts.
 *
 *   const w = makeWheel({ x, y, ring: true, folk: () => [child, kin, him] })
 *   w.roll([{ x, y }, ...])     // a way or a place: it finds its own way round everybody, waits if there is none, and w.home() is true when it is there
 *   w.act('wave', child)  w.steps(6, to)  w.peek()  w.wake()
 *   w.step(1 / 60)              // then w.news: up, there, step, bowed ...
 *   await w.load([sheet 0, sheet 1])   // until then everything goes on, only without its picture
 */
import { blocks, free, wet } from '../place'
import { plants } from '../growth'
import { TAU, canvas, clamp, tuft, type G, type Pic, layer } from '../lib'
import { SLICES } from '../shadow'
import { REACH, FORE } from '../cast'
import { type Act, type Light, type Place, type Spot, frames, loadWheelie, makeWheelie } from './wheelie'
export interface One { x: number; y: number; vx?: number; vy?: number; here?: number }
// ---------- ways round everybody
const C = 5, NX = 128, NY = 200
/** Whoever stands somewhere needs so much room round the feet: half as wide, half as high. */
export const ROOM = [24, 14]
const trees = plants.filter(([k]) => /old|oak|lime|warm|pine|bent|birch|spruce|may/.test(k))
let net: Float32Array | null = null
/** What each cell of the meadow costs: 1 on free grass; more at the water, close to stones and trunks, and where a crown would hide it; 0 where nobody can go. */
const grid = () => {
  if (net) return net; net = new Float32Array(NX * NY)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i + 0.5) * C, y = (j + 0.5) * C; if (y < 480 || !free(x, y)) continue
    let c = 1; if (wet(x, y) > -9) c += 5; for (const [a, b, p, q] of blocks) { const m = Math.hypot((x - a) / (p + 10), (y - b) / (q + 5)); if (m < 1) c += 14 * (1.15 - m) }
    if (trees.some(([k, a, b]) => b > y && b < y + 100 && Math.abs(a - x) < (k === 'old' ? 80 : 40))) c += 2.5; net[j * NX + i] = c }
  return net
}
/** How near somebody is, in bodies: under 1 the two would stand in one another. */
export const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) / 17, (a.y - b.y) / 9)
const crowd = (x: number, y: number, folk: One[]) => { let c = 0; for (const f of folk) { const m = Math.hypot((x - f.x) / ROOM[0], (y - f.y) / ROOM[1]); if (m < 1) c += 60 * (1.1 - m); else if (m < 1.8) c += 4 * (1.8 - m) } return c }
/** From here to there, past everybody. None if there is no way that would not lead through somebody. */
export function around(x0: number, y0: number, x1: number, y1: number, folk: One[]): Place[] | null {
  const n = grid(), at = (x: number, y: number) => clamp((y / C) | 0, 0, NY - 1) * NX + clamp((x / C) | 0, 0, NX - 1), P = (q: number) => ({ x: ((q % NX) + 0.5) * C, y: (((q / NX) | 0) + 0.5) * C })
  const cost = new Float32Array(NX * NY), price = (q: number) => { if (!cost[q]) { const p = P(q); cost[q] = n[q] ? n[q] + crowd(p.x, p.y, folk) : 1e9 } return cost[q] }
  const land = (q: number) => { if (n[q]) return q; const X = q % NX, Y = (q / NX) | 0; let b = -1, d = 1e9; for (let r = 1; r < 14 && b < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = X + i, v = Y + j; if (u < 0 || v < 0 || u >= NX || v >= NY || !n[v * NX + u] || i * i + j * j >= d) continue; d = i * i + j * j; b = v * NX + u } return b }
  const s = land(at(x0, y0)), e = land(at(x1, y1)); if (s < 0 || e < 0) return null; if (s === e) return [{ x: x1, y: y1 }]
  const g = new Float32Array(NX * NY).fill(1e9), from = new Int32Array(NX * NY).fill(-1), shut = new Uint8Array(NX * NY), H: number[] = [], K: number[] = [], ex = e % NX, ey = (e / NX) | 0
  const push = (v: number, q: number) => { let i = H.length; H.push(q); K.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= v) break; H[i] = H[p]; K[i] = K[p]; i = p } H[i] = q; K[i] = v }
  const pop = () => { const t = H[0], q = H.pop()!, v = K.pop()!; if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && K[c + 1] < K[c]) c++; if (K[c] >= v) break; H[i] = H[c]; K[i] = K[c]; i = c } H[i] = q; K[i] = v } return t }
  g[s] = 0; push(0, s)
  while (H.length) { const q = pop(); if (q === e) break; if (shut[q]) continue; shut[q] = 1; const X = q % NX, Y = (q / NX) | 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const u = X + i, v = Y + j; if (u < 0 || v < 0 || u >= NX || v >= NY) continue; const p = v * NX + u; if (shut[p] || !n[p] || (i && j && (!n[Y * NX + u] || !n[v * NX + X]))) continue; const d = g[q] + (i && j ? 1.414 : 1) * price(p); if (d < g[p]) { g[p] = d; from[p] = q; push(d + Math.hypot(u - ex, v - ey), p) } } }
  if (from[e] < 0) return null
  const cells: number[] = []; for (let q = e; q >= 0; q = from[q]) cells.push(q); cells.reverse()
  // Whoever already stands too near to somebody may go away from there; but nobody goes through somebody.
  let out0 = false; for (const q of cells.slice(1)) { const p = P(q), near = folk.some((f) => apart(p, f) < 1); if (!near) out0 = true; else if (out0 && q !== e) return null }
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => { const l = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.ceil(l / 3)); let c = 0; for (let i = 1; i <= m; i++) c += price(at(a.x + ((b.x - a.x) * i) / m, a.y + ((b.y - a.y) * i) / m)); return (c / m) * (l / C) }
  const out: Place[] = []; let a = { x: x0, y: y0 }, i = 0
  while (i < cells.length - 1) { let k = i + 1; for (let j = i + 2; j < cells.length; j++) if (line(a, P(cells[j])) <= (g[cells[j]] - g[cells[i]]) * 1.04 + 1.2) k = j; else if (j > k + 8) break; a = P(cells[k]); out.push(a); i = k }
  const l = out[out.length - 1]; if (l && Math.hypot(l.x - x1, l.y - y1) < 12) out[out.length - 1] = { x: x1, y: y1 }; return out
}
/** Whoever would walk into it slides past it instead. */
export const slide = (b: { x: number; y: number }, w: { x: number; y: number }, can: (x: number, y: number) => boolean) => {
  const m = apart(b, w); if (m >= 1) return false; let dx = b.x - w.x, dy = b.y - w.y; if (m < 0.05) { dx = 1; dy = 0.3 }
  const l = Math.hypot(dx / 17, dy / 9), far = Math.min(1, l + 0.12) / l, x = w.x + dx * far, y = w.y + dy * far; if (can(x, y)) { b.x = x; b.y = y } else if (can(x, b.y)) b.x = x; else if (can(b.x, y)) b.y = y; return true
}
/** The same for somebody who is on its way: a goal inside it is given up, and a corner inside it is left out. */
export const pass = (b: { x: number; y: number; path: { x: number; y: number; hop?: boolean }[] }, w: { x: number; y: number }, can: (x: number, y: number) => boolean) => {
  // Straight on, it would only push against it for ever.
  if (b.path.length && apart(b, w) < 1.02) { const gx = b.path[0].x - b.x, gy = b.path[0].y - b.y, dy = b.y - w.y, s = dy < 0 ? -0.7 : 0.7; if (Math.abs(gx) > 2 * Math.abs(gy) && gx * (w.x - b.x) > 0 && Math.abs(dy) < 4 && can(b.x, b.y + s)) b.y += s }
  if (!slide(b, w, can) || !b.path.length || b.path[0].hop) return; if (apart(b.path[b.path.length - 1], w) < 1.1) b.path = []; else if (b.path.length > 1 && apart(b.path[0], w) < 1) b.path.shift() }
// ---------- Wheelie itself
export interface Seeds { a: number; r: number }
export function makeWheel(o: { x: number; y: number; ring?: boolean; doze?: boolean; folk: () => One[] }) {
  const cut: CanvasImageSource[] = []; { const none = canvas(1, 1); for (let i = 0; i < frames.length; i++) cut.push(none) }
  const w = makeWheelie(cut, { x: o.x, y: o.y, seed: 11, ring: o.ring, doze: o.doze }); let seen = false, asked: Parameters<typeof w.update>[1] = null, goal: Spot | null = null, via: Spot[] = [], wait = 0, t = 0, look = 0, catches: number[] = []
  const me = { w, get x() { return w.x }, get y() { return w.y }, get z() { return w.z }, get ring() { return w.ring }, /** its pictures are there */ get seen() { return seen }, get news() { return w.news }, roll, home: () => !goal, act, steps, bow: (at?: One) => act('bow', at), stop, wake: () => w.wake(), peek: () => w.peek(), hit: (x: number, y: number) => w.hit(x, y), step, load, put, body, shine, shadow, dark, press, sit, beyond, /** it leaves a line of light on the ground where it rolls, as long as this is said */ light: (v: boolean) => { bright = v }, way, /** The gust has left some seeds on the ring. */ caught: () => { catches = [0.5, 1.15, 1.7, 2.5, 3.1] }, /** the way it wants to go, for tests */ goal: () => goal, moving: () => ['wheel', 'fold', 'walk', 'steps', 'leap'].includes(w.mode), at: () => ({ x: w.x, y: w.y, mode: w.mode, face: w.face }) }
  /** Everybody else, but only where they are; and a little ahead, if they go. */
  const others = (s = 0) => o.folk().filter((f) => !f.here).map((f) => ({ x: f.x + (f.vx ?? 0) * s, y: f.y + (f.vy ?? 0) * s }))
  let out = false, bright = false; const line: { x: number; y: number; t: number }[] = []
  function put(x: number, y: number) { w.x = w.wheel.x = x; w.y = w.wheel.y = y; goal = null; via = []; out = false }
  /** Free grass near a place, if somebody stands there. */
  const spot = (p: Spot, folk: One[]): Spot => { if (free(p.x, p.y) && folk.every((f) => apart(f, p) > 1.35)) return p; let b = p, d = 1e9; for (let r = 12; r < 90; r += 9) for (let i = 0; i < 14; i++) { const x = p.x + Math.cos((i / 14) * TAU) * r, y = p.y + Math.sin((i / 14) * TAU) * r * 0.7, c = r + (y > p.y ? 4 : 0); if (c < d && free(x, y) && folk.every((f) => apart(f, { x, y }) > 1.35)) { d = c; b = { x, y } } } return b }
  /** The whole way, past everybody as they stand now. */
  const plan = (s: number): Place[] | null => { const folk = others(s), L: Place[] = [], end = spot(goal!, folk); let a: Spot = w; for (const p of [...via.map((v) => spot(v, folk)), end]) { const r = around(a.x, a.y, p.x, p.y, folk); if (!r) { if (p === end) return null; continue } L.push(...r); a = r[r.length - 1] } goal = { x: a.x, y: a.y }; return L }
  function roll(to: Spot | Spot[]) { const L = Array.isArray(to) ? to : [to]; goal = { ...L[L.length - 1] }; via = L.slice(0, -1).map((p) => ({ ...p })); wait = 0; go(0) }
  const go = (s: number) => { const L = goal && plan(s); if (!L || !L.length) { wait = 0.6; return false } asked = { go: L, ...(L.length > 1 ? { by: 'roll' as const } : {}) }; return true }
  function act(a: Act, at?: One) { goal = null; via = []; asked = { act: a, at: at && { x: at.x, y: at.y } } }
  function steps(n: number, at: One) { goal = null; via = []; asked = { act: 'steps', at: { x: at.x, y: at.y }, n } }
  /** Over the edge of the picture and back in again, where nobody else goes. */
  function beyond(p: Spot) { goal = { ...p }; via = []; out = true; asked = { go: [{ ...p }] } }
  function stop() { goal = null; via = []; asked = { act: 'stop' } }
  /** Somebody is, or will be, where it is about to be. */
  const danger = () => { const v = Math.max(24, w.speed()); for (const f of o.folk()) { if (f.here) continue; const onFoot = w.mode === 'walk' && goal, far = onFoot ? Math.hypot(goal!.x - w.x, goal!.y - w.y) || 1 : 1; for (let s = 0.08; s < 1; s += 0.12) { const k = Math.min(1, (v * 1.6 * s) / far), p = onFoot ? { x: w.x + (goal!.x - w.x) * k, y: w.y + (goal!.y - w.y) * k } : w.ahead(v * s), q = { x: f.x + (f.vx ?? 0) * s, y: f.y + (f.vy ?? 0) * s }; if (apart(p, q) < 1.2 && apart(p, q) < apart(w, f)) return true } } return false }
  function step(dt: number) {
    t += dt; if (bright && w.mode === 'wheel' && (!line.length || Math.hypot(line[line.length - 1].x - w.x, line[line.length - 1].y - w.y) > 4)) line.push({ x: w.x, y: w.y, t }); while (line.length && t - line[0].t > 3.4) line.shift(); if (w.mode === 'steps') { const s = w.face > 8 ? -1 : 1; const L = o.folk().filter((f) => !f.here && (f.x - w.x) * s > -8 && Math.abs(f.y - w.y) < 10); w.hold = L.some((f) => (f.x - w.x) * s < 42); w.close = L.some((f) => (f.x - w.x) * s < 21) } else w.hold = w.close = false
    w.update(dt, asked); asked = null; if (w.ring) return; if (out) { if (w.news.includes('there')) { out = false; goal = null } return }
    if (goal) {
      if (via.length && Math.hypot(via[0].x - w.x, via[0].y - w.y) < 26) via.shift()
      if (w.news.includes('there') && Math.hypot(goal.x - w.x, goal.y - w.y) < 9) { goal = null; via = []; return }
      const moving = w.mode === 'wheel' || w.mode === 'fold' || w.mode === 'walk'
      if (wait > 0) { wait -= dt; if (wait <= 0 && !w.busy) go(0); else if (wait <= 0) wait = 0.2; return }
      if (moving && Math.hypot(goal.x - w.x, goal.y - w.y) > 14 && (look -= dt) <= 0 && danger()) { look = 0.2; if (!go(0.45)) { asked = { act: 'stop' }; wait = 0.7 } } else if (!moving && !w.busy) go(0)
    }
  }
  // ---------- how it looks
  /** The pictures come out of the page itself, when there is time for it. */
  async function load(from: string[]) { const c = await loadWheelie(from); c.forEach((p, i) => { cut[i] = p }); seen = true }
  function body(g: G, light: Light, puff?: Pic, X = w.x, Y = w.y) {
    if (!seen) return; w.body(g, X, Y, { ...light, bare: true })
    // Seeds hang on the ring until it gets up.
    if (w.ring && puff) for (const a of catches) { const f = frames[w.f].ring, u = Math.cos(a - w.wheel.s / 0.8642) * 36, v = Math.sin(a - w.wheel.s / 0.8642) * 36, x = w.x + ((w.mir ? -1 : 1) * (f[0] + f[4] * u + f[6] * v)) / 2, y = w.y + (f[1] + f[5] * u + f[7] * v) / 2; g.drawImage(puff.c, x + puff.x * 0.36, y + puff.y * 0.36, puff.w * 0.36, puff.h * 0.36) }
  }
  function shine(g: G, light: Light, X = w.x, Y = w.y) { if (seen && !(w.ring && !w.peeking() && !w.rise)) w.shine(g, X, Y, light) }
  /** The line of light, after the evening glass. */
  function way(g: G) {
    if (line.length < 3 || !seen) return; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'
    for (const [k, col, a] of [[9, '#ff9a2e', 0.13], [4.2, '#ffc566', 0.3], [1.5, '#fff0c0', 0.8]] as const) { g.strokeStyle = col; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], u = clamp(1 - (t - q.t) / 3.4) * clamp(i / 6); g.globalAlpha = a * u; g.lineWidth = k * (0.4 + 0.6 * u); g.beginPath(); g.moveTo(p.x, p.y - 1); g.lineTo(q.x, q.y - 1); g.stroke() } }
    g.restore()
  }
  function shadow(g: G, eve: number, X = w.x, Y = w.y) { if (seen && !w.ring) w.shadow(g, X, Y, { eve }) }
  /** Its long shadow: the picture of now, laid on the ground as the low Sun lays it, in the slices of shadow.ts. */
  let pic: Pic | null = null, of = -1, flat: HTMLCanvasElement | null = null
  function dark(): Pic | null {
    if (!seen || w.ring) return null; const key = w.f * 2 + (w.mir ? 1 : 0); if (key === of) return pic; of = key
    const f = frames[w.f], top = -f.y / 2, W = Math.ceil(56 + top * REACH + 30), H = Math.ceil(top * FORE + 26), OX = 40, OY = 12; flat ??= canvas(320, 120); const q = flat.getContext('2d')!
    // A place in the picture that is u to the right and h high falls to (u + REACH h, FORE h).
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, 320, 120); const m = (w.mir ? -1 : 1) / 2; q.setTransform(m, 0, -REACH / 2, -FORE / 2, OX, OY); q.drawImage(cut[w.f], f.x, f.y)
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; const l = q.createLinearGradient(OX, 0, W, 0); l.addColorStop(0, 'rgba(10,48,66,.66)'); l.addColorStop(1, 'rgba(10,48,66,.46)'); q.fillStyle = l; q.fillRect(0, 0, 320, 120)
    const SOFT = 7, one = W / SLICES, sw = Math.ceil(one) + SOFT; if (!pic || pic.c.width < sw * SLICES || pic.c.height < H) { const c = canvas(Math.max(pic?.c.width ?? 0, sw * SLICES + 40), Math.max(pic?.c.height ?? 0, H + 12)); pic = { c, x: 0, y: 0, w: 0, h: 0 } }
    const p = pic.c.getContext('2d')!; p.globalCompositeOperation = 'source-over'; p.clearRect(0, 0, pic.c.width, pic.c.height)
    for (let i = 0; i < SLICES; i++) { const from = Math.round(one * i) - SOFT, to = Math.round(one * (i + 1)); p.globalCompositeOperation = 'source-over'; p.drawImage(flat, Math.max(0, from), 0, to - Math.max(0, from), H, sw * i + Math.max(0, from) - from, 0, to - Math.max(0, from), H); p.globalCompositeOperation = 'destination-out'; if (i) for (let k = 0; k < SOFT; k++) { p.fillStyle = `rgba(0,0,0,${1 - (k + 0.5) / SOFT})`; p.fillRect(sw * i + k, 0, 1, H) } if (i < SLICES - 1) for (let k = 0; k < SOFT; k++) { p.fillStyle = `rgba(0,0,0,${1 - (k + 0.5) / SOFT})`; p.fillRect(sw * i + to - from - 1 - k, 0, 1, H) } }
    pic = { c: pic.c, x: -OX, y: -OY, w: W, h: H }; return pic
  }
  /** How high the grass at a place may stand, so that its feet and its rim are seen. 99: as it likes. */
  function press(x: number, y: number) { if (w.ring || !seen || w.z > 16) return 99; const dx = Math.abs(x - w.x), dy = y - w.y; if (dy < -5 || dy > 30) return 99; const wide = w.mode === 'sail' ? 44 : w.mode === 'wheel' || w.dozing ? 14 + 20 * Math.abs(Math.sin(w.wheel.head)) : 24; return dx > wide + 14 ? 99 : Math.max(2, dy + 4 + Math.max(0, dx - wide) * 1.4) }
  /** The Sun on it, from the left by day and from the right in the evening. */
  function sit(sunny: number, side: number, breeze: number) { w.sunny = sunny; w.sunAt = side; w.breeze = breeze }
  return me
}
export type Wheel = ReturnType<typeof makeWheel>
/** Where it has lain for a long time the grass has grown up in front of it; when it has got up that lies down. */
let old: Pic | null = null
const GREEN = ['#1f5a3a', '#2a6f3e', '#3f8f3f', '#6fb244', '#a5d352']
export const bed = (g: G, x: number, y: number) => { old ??= layer(-40, -34, 80, 42, (q) => { for (const [dx, dy, h, n] of [[-24, -1, 17, 8], [-11, 2, 23, 9], [3, 3, 18, 9], [14, 2, 25, 9], [26, 0, 16, 8], [-3, 5, 14, 9], [-18, 4, 13, 8], [20, 5, 12, 8]]) tuft(q, dx, dy, h, n, dx + 70, GREEN, 0.05, 1.3) }); g.drawImage(old.c, x + old.x, y + old.y, old.w, old.h) }
