/** The helper beside the page: it moves and paints the living, and reckons the ground, so that the page never waits. */
import { newKin, stepKin, calmSense, type Kin } from './kin/index'
import './growth'
import { insidePixels } from './inside'
import { Paper, snug, type Box as Snug } from './kin/paper'
import { FINE } from './kin/fine'
import { CP, SP } from './kin/math'
import { makeChild, type Box, type Look } from './child'
import { cast } from './cast'
import { tint, type Dyed } from './shadow'
import { makeHat, makeProfessor } from './man'
import { air, speed } from './wind'
import './match'
import { makeBrush, PX, tilePixels } from './tile'
import { strip, type Strip } from './belowpaint'
import { brushes } from './lib'
import { paintCell } from './closer'
export interface Wish { air?: number; x: number; y: number; z: number; vz: number; facing: number | 'free'; act: string; mood: string; gx?: number; gy?: number; gh?: number; deep: number; dt: number; wt?: number; even?: number; puff?: number; child?: [number, number]; bury?: number; bare?: boolean; sun?: number; /** Fernip without its tail: the page paints that. */ docked?: boolean; /** His acorn is in his cheek. */ full?: boolean; /** The eye is near: so many pixels for a step of the world instead of two; true: FINER. */ fine?: boolean | number }
/** A picture; `sh`: its long shadow on the ground (cast.ts); `hand`: where Fernip's paws are. */
export interface Shot { /** So many pixels of it are one step of the world. */ a: number; w: number; h: number; ox: number; oy: number; x: number; y: number; lift: number; sink: number; px: ArrayBuffer; sh?: Dyed; hand?: [number, number] }
FINE.art = 2; FINE.ss = 1; FINE.snap = 2
const kin = new Map<string, Kin>(), DT = 1 / 60
/** So fine they are painted while the eye is near. */
export const FINER = 4
const finely = <T,>(yes: boolean | number | undefined, f: () => T): T => { if (!yes) return f(); const l = FINE.line; FINE.art = FINE.snap = yes === true ? FINER : yes; /* A line stays a line, and does not become a rim. */ FINE.line = Math.min(l, 4.2 / FINE.art); try { return f() } finally { FINE.art = FINE.snap = 2; FINE.line = l } }
let ex: ReturnType<typeof makeChild> | null = null, ex3 = new Map<string, ReturnType<typeof makeChild>>()
/** Whoever is painted finer gets a sheet that is no larger than the figure: so it takes no more memory than before. Who reaches over its edge is painted on a large one, and not quite so fine. */
const CHILD: Snug = [84, 78, 42, 62], MAN: Snug = [92, 98, 46, 84], PIP: Snug = [108, 84, 54, 66], HAT: Snug = [52, 50, 26, 32], LOOSE = 7
/** Only a few sheets of the finest kind are kept. */
const last1 = <T,>(m: Map<string, T>, key: string, make: () => T): T => { let v = m.get(key); if (v) m.delete(key); else { v = make(); if (m.size > 3) m.delete(m.keys().next().value!) } m.set(key, v); return v }
const roomy = <T,>(fine: boolean | number | undefined, f: (snug: boolean) => { p: any; v: T }): T => finely(fine, () => { if (!fine) return f(false).v; const o = f(true); if (!o.p.spills()) return o.v; const a = FINE.art, l = FINE.line; FINE.art = FINE.snap = Math.min(a, LOOSE); FINE.line = Math.max(l, Math.min(0.62, 4.2 / FINE.art)); return f(false).v })
const shadowOf = (p: Paper) => { const s = cast(p); return s && tint(s) }
/** The box that has something in it, as numbers of its own. */
function cut(p: any, x: number, y: number, lift: number, level = 0, shade = true): Shot {
  const W = p.W0, H = p.H0, a: Uint32Array = p.art; let x0 = Math.max(0, p.x0 - 1), y0 = Math.max(0, p.y0 - 1), x1 = Math.min(W, p.x1 + 1), y1 = Math.min(H, p.y1 + 1)
  if (x1 <= x0 || y1 <= y0) { x0 = y0 = 0; x1 = y1 = 1 }
  const w = x1 - x0, h = y1 - y0, o = new Uint32Array(w * h)
  for (let j = 0; j < h; j++) { const s = (j + y0) * W + x0; o.set(a.subarray(s, s + w), j * w)
    // What is under water is seen through it, with a bright line where it goes in.
    if (level > 0) for (let i = 0; i < w; i++) { const c = o[j * w + i]; if (!c) continue; const e = (-(j + y0 - p.oy + 0.5) * CP + p.depth[s + i] * SP) / FINE.art; if (e < level - 0.9) { const r = (c & 255) * 0.38 + 0x35 * 0.62, g = ((c >> 8) & 255) * 0.38 + 0x9a * 0.62, b = ((c >> 16) & 255) * 0.38 + 0xc0 * 0.62, al = Math.max(0, 1 - Math.max(0, level - e - 5) / 9) * ((c >>> 24) / 255); o[j * w + i] = ((Math.round(230 * al) << 24) | (b << 16) | (g << 8) | r) >>> 0 } else if (e < level) o[j * w + i] = ((c & 0xff000000) | 0xf6fbe4) >>> 0 } }
  return { a: FINE.art, w, h, ox: p.ox - x0, oy: p.oy - y0, x, y, lift, sink: level, px: o.buffer as ArrayBuffer, sh: level > 0 || !shade ? undefined : shadowOf(p) }
}
export function paintOne(id: string, q: Wish, t: number): Shot {
  if (q.even !== undefined) { air.even = q.even; air.puff = q.puff ?? -99 }
  const at = { x: q.x, y: q.y }, sense = calmSense({ t, minute: 135 * 1440 + 720 + t, wind: (z: number, dx = 0, dy = 0) => ({ x: speed(at.x + dx, at.y + dy, q.wt ?? t) * (0.62 + z * 0.55) * (q.air ?? 1), y: 0.2 * (q.air ?? 1) }), water: { depth: q.deep }, ground: { soil: 0.6 }, ...(q.sun === undefined ? {} : { sun: { bearing: 180 - 90 * q.sun, height: 56 - 34 * Math.abs(q.sun) } }) } as any)
  let k = kin.get(id)
  const it: any = { x: q.x, y: q.y, vx: 0, vy: 0, z: q.z, vz: q.vz, facing: q.facing, act: q.act, mood: q.mood, ...(q.gx !== undefined ? { gaze: { x: q.gx, y: q.gy, h: q.gh } } : {}), ...(q.child ? { child: { x: q.child[0], y: q.child[1] } } : {}) }
  if (!k) kin.set(id, (k = newKin(id as any, 'young', id === 'pip' ? 3 : id === 'dew' ? 5 : 8, undefined, it, sense)))
  const n = Math.max(1, Math.min(9, Math.round(q.dt / DT))), x = k.x, y = k.y, z = k.z, far = Math.hypot(q.x - x, q.y - y) > 60
  for (let i = 1; i <= n; i++) { const u = far ? 1 : i / n; if (id === 'pip' && (q.bury !== undefined || q.bare !== undefined)) { k.p.bury = q.bury === undefined ? -1 : q.bury - ((n - i) * DT) - DT; k.p.buryAt = 1e9 } stepKin(k, DT, { ...it, x: x + (q.x - x) * u, y: y + (q.y - y) * u, z: z + (q.z - z) * u, vx: far ? 0 : (q.x - x) / (n * DT), vy: far ? 0 : (q.y - y) / (n * DT) }, sense) }
  if (q.bare) { k.p.nut = 'ground'; k.p.hole = 1; if (q.bury === undefined) k.p.heap = 0 } if (id === 'pip') { k.p.docked = !!q.docked; k.p.full = !!q.full }
  return roomy(q.fine, (tight) => { const kk = k as any, p: any = q.fine ? last1((kk.papers ??= new Map()), FINE.art + (tight ? 't' : ''), () => snug(k!.design.pal, tight ? PIP : undefined)) : (kk.paper ??= new Paper(k!.design.pal)); p.begin(); kk.design.draw(p, kk); p.finish(true); if (tight && p.spills()) return { p, v: null as unknown as Shot }
  const s = cut(p, kk.x, kk.y, kk.h, kk.wade > 1 ? kk.wade - (kk.h - kk.z) : 0); if (id === 'pip') { const [a, b] = [kk.p.feet[1], kk.p.feet[3]]; s.hand = [(a.x + b.x) / 2 - kk.x, (a.y + b.y) / 2 - kk.y - ((a.h + b.h) / 2) * CP] } return { p, v: s } })
}
const him = new Map<string, ReturnType<typeof makeProfessor>>()
/** `level`: how deep he stands in the water, px. */
export const paintMan = (pose: any, level = 0, fine?: number): Shot => roomy(fine, (tight) => { const p = last1(him, FINE.art + (tight ? 't' : ''), () => makeProfessor(undefined, tight ? MAN : undefined))(pose); return { p, v: tight && p.spills() ? (null as unknown as Shot) : cut(p, 0, 0, 0, level) } })
/** His hat by itself, seen from any side. */
const felts = new Map<string, ReturnType<typeof makeHat>>()
export const paintHat = (yaw: number, tip: number, roll: number, fine = 0): Shot => roomy(fine, (tight) => { const p = last1(felts, FINE.art + (tight ? 't' : ''), () => makeHat(tight ? HAT : undefined))(yaw, tip, roll); return { p, v: tight && p.spills() ? (null as unknown as Shot) : cut(p, 0, 0, 0, 0, false) } })
/** The child: every picture is its own, painted from the pose that the page has reckoned. */
let worn: Look | undefined
let ex1: ReturnType<typeof makeChild> | null = null
/** The same child from fewer points, for a phone that is slow: `SMALL.art` instead of 2. */
export const SMALL = { art: 1.5 }
export const paintSmall = (pose: any, level = 0, shade = true): Shot => { FINE.art = FINE.snap = SMALL.art; try { return cut((ex1 ??= makeChild(worn))(pose), 0, 0, 0, level, shade) } finally { FINE.art = FINE.snap = 2 } }
export const paintChild = (pose: any, fine?: boolean | number, level = 0, shade = true): Shot => roomy(fine, (tight) => { const p = (fine ? last1(ex3, FINE.art + (tight ? 't' : ''), () => makeChild(worn, tight ? CHILD : undefined)) : (ex ??= makeChild(worn)))(pose); return { p, v: tight && p.spills() ? (null as unknown as Shot) : cut(p, 0, 0, 0, level, shade) } })
/** Other skin, hair and clothes for the same child. A whole look: see child.ts. */
export const wearChild = (look: Look) => { worn = look; if (ex) ex.wear(look); else ex = makeChild(look); ex3.clear(); ex1 = null }
/** The child as large as one likes, for the place where it is chosen: `art` pixels to one step of the world. It throws no shadow here. The last few painters are kept. */
const large = new Map<string, ReturnType<typeof makeChild>>()
/** Only the head and the shoulders: so a face can be painted as fine as it is seen, and no more. */
const HEAD: Box = [34, 43, 17, 47]
export const paintBig = (look: Look, pose: any, art: number, head = false): Shot => { const a = FINE.art, s = FINE.snap, l = FINE.line, key = art + (head ? 'h' : '') + JSON.stringify(look); FINE.art = FINE.snap = art; /* A line stays a line, and does not become a rim, however near one is. */ FINE.line = Math.min(l, 4.2 / art); try { let k = large.get(key); if (!k) { if (large.size > 2) large.delete(large.keys().next().value!); large.set(key, (k = makeChild(look, head ? HEAD : undefined))) } return cut(k(pose), 0, 0, 0, 0, false) } finally { FINE.art = a; FINE.snap = s; FINE.line = l } }
let brushed = false
const all = (it: Generator<any>) => { while (!it.next().done); }
export const groundOf = (s: number, x: number, y: number) => { if (!brushed) { all(makeBrush()); brushed = true } const px = new Uint32Array(PX * PX); all((s ? insidePixels : tilePixels)(x, y, px)); return px }
/** One strip of the still room. */
const stripOf = (s: Strip) => { if (!brushed) { all(makeBrush()); brushed = true } const it = strip(s); for (;;) { const e = it.next(); if (e.done) return e.value } }
export function listen() {
  const me = self as any; brushes.bare = true
  me.onmessage = (e: MessageEvent) => { const m = e.data, t0 = performance.now()
    // Everybody's picture goes over with the shadow that belongs to it, and with the time it has cost: so the page knows how fine the next one may be.
    const give = (o: any, s: Shot) => me.postMessage({ ...o, s, ms: performance.now() - t0 }, s.sh ? [s.px, s.sh.px] : [s.px])
    if (m.k === 'kin') give({ k: 'kin', id: m.id }, paintOne(m.id, m.q, m.t)); else if (m.k === 'child') give({ k: 'child' }, m.small ? paintSmall(m.pose, m.level, m.shade) : paintChild(m.pose, m.fine, m.level, m.shade)); else if (m.k === 'man') give({ k: 'man' }, paintMan(m.pose, m.level, m.fine)); else if (m.k === 'wear') wearChild(m.look); else if (m.k === 'big') { const s = paintBig(m.look, m.pose, m.art, m.head); me.postMessage({ k: 'big', n: m.n, s }, [s.px]) }
    else if (m.k === 'tile') { const px = groundOf(m.s, m.x, m.y); me.postMessage({ k: 'tile', s: m.s, x: m.x, y: m.y, px: px.buffer }, [px.buffer]) } else if (m.k === 'strip') { const px = stripOf(m.s); me.postMessage({ k: 'strip', key: m.key, px: px.buffer }, [px.buffer]) }
    else if (m.k === 'fine') { const c = (paintCell(m) as unknown as OffscreenCanvas).transferToImageBitmap(); me.postMessage({ k: 'fine', key: m.key, c }, [c]) }
  }
  me.postMessage({ k: 'ready' })
}
