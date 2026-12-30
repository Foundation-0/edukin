/**
 * The still room, scene 2: a golden room whose floor seems to be missing.
 *
 * It holds what is alive in it: the water (ripple.ts), the first drop, the finger on the water, the dust at the boots,
 * the quiet floor and Cobblet (cobroom.ts, story.ts), Fernip's part. What does not move is painted once (belowpaint.ts).
 *
 * The page asks: `zoom` and `eye` for the window, `work` to have it painted, `enter` when somebody comes down, `down`,
 * `move` and `up` for the finger, `turn` for time, `mind` for a kin, `draw` for the picture. See `Cellar`.
 */
import { A, G, Pic, TAU, cell, clamp, curve, glow, layer, lerp, lin, mix, poly, ribbon, sm, trace } from './lib'
import { ARCH, ARCHED, CRACK, FALLS_ON, FOOT, HEAP, LEFT, PATCH, RIGHT, ROOF, SHELL, STAIR, calm, day, edge, far, makeBelow, onSand, onStair, room } from './belowpaint'
import { makePool, type Pool } from './ripple'
import { makeCobRoom } from './cobroom'
import type { Saved } from './story'
import { recall, keep } from './memory'
import { knock, plink } from './sound'
import type { Who } from './band'
import { here } from './go'
import { makeBrush } from './tile'

/** Whoever walks here: the page's own bodies are this and more. */
export interface Walker { id: string; x: number; y: number; z: number; here: number; glad: number; vx: number; vy: number; path: { x: number; y: number }[]; hop: unknown; act: string; mood: string; face: number; mind: number; look: any; yaw: number; wait: number; stay: number; to: string }
export interface Hooks<B extends Walker> {
  hero: B
  kin: B[]
  /** Leads somebody somewhere; false when there is no way. */
  send(b: B, x: number, y: number, speed: number): boolean
  /** One short true sentence at the bottom of the picture. */
  say(text: string, who?: Who): void
  /** The child looks there. */
  regard(x: number, y: number): void
}
interface Drop { x: number; y: number; t: number; from: number; first: boolean }
/** Somebody or something that stands there, and how high. */
interface Stands { x: number; y: number; z: number; h: number; draw(): void }
interface Puff { x: number; y: number; t: number; s: number; w: number }
const FALL = 150

/** Counts the steps of somebody who walks: one for every 13 units of way. */
export const makeFeet = (pace = 13) => { let a = 0, n = 0; return (way: number): number => { a += way; if (a < pace) return 0; a -= pace; return ++n } }
export type Cellar = ReturnType<typeof makeCellar>
export function makeCellar<B extends Walker>(o: Hooks<B>) {
  let pool: Pool | null = null, job: Generator<void> | null = null, wantX = 0, wantW = 0, T = 0, since = 0, gasp = 0, drops: Drop[] = [], dear = 0, puffs: Puff[] = [], crown: { x: number; y: number; t: number; n: number }[] = [], tracks: { x: number; y: number; t: number; s: number }[] = [], finger: { x: number; y: number; way: number } | null = null, hopIn = 0, thumped = 0, waves: { x: number; y: number; t: number }[] = [], snail = 0, light = 0, seenAt = 0, brink = -1, dip = 0, jolt = 9, words = 0, beat = 0, kinSaid: unknown = null
  let line: B[] = [], lined = 0
  const feet = makeFeet(), hero = o.hero, near = (b: Walker, x: number, y: number) => Math.hypot(b.x - x, (b.y - y) * 1.4)
  /** What is remembered of Cobblet, and what of it changes. */
  const m = recall(), old: Saved = { met: m.cobblet > 1, friend: m.cobblet > 2, stone: m.stone, wrongs: m.wrongs, found: m.found, asked: m.asked }
  const cob = makeCobRoom({ heap: HEAP, sand: onSand, road: [[72, 306], [82, 337], [174, 340]], print: [172, 339], before: [HEAP[0] - 29, 321], stone: SHELL, beds: [220, 299, 96, 61], free: (x, y) => x > 60 && x < 236 && y > 310 && y < 350, shade: { col: '#7a3f3a', a: 0.1 } }, old, (s) => keep({ cobblet: s.friend ? 3 : s.met ? 2 : 0, stone: !!s.stone, wrongs: s.wrongs, found: !!s.found, asked: !!s.asked }))
  const inWater = (x: number, y: number) => y > edge(x) + 1.5
  /** Each step on stone: dust hops at the boots, the water shivers. On sand it only leaves a mark. */
  const step = (x: number, y: number, n: number, who: 'child' | 'pip') => {
    const on = onSand(x, y) ? 'sand' : 'stone', s = n & 1 ? 1 : -1
    if (on === 'sand') { tracks.push({ x: x + s * 2.4, y: y + 0.4 - (s > 0 ? 1 : 0), t: 0, s: who === 'pip' ? 0.7 : 1 }); if (tracks.length > 60) tracks.shift() }
    else { for (const k of [-1, 1]) puffs.push({ x: x + s * 2.6 + k * 4.2, y: y + 1, t: 0, s: k, w: who === 'pip' ? 0.8 : 1 }); if (pool && y > 290 && gasp > 1) { const X = clamp(x, 58, 226); pool.touch(X, edge(X) + 6, 'step'); thumped = 1 } }
    if (on === 'stone' && Math.abs(x - HEAP[0]) < 110) jolt = 0; cob.tread(who, on); if (on === 'stone') knock(0.42, who === 'pip' ? 210 : 150)
  }
  /** A drop lets go of a straw and falls. In the depth another one comes up to meet it. */
  const fallFrom = (x: number, y: number, first = false) => { if (drops.length > 3) return; const Y = clamp(y, edge(x) + 14, 540), top = 2 * FOOT - Y; drops.push({ x, y: Y, t: 0, from: top, first }) }
  const reveal = (x: number, y: number) => { gasp = 2; since = 0; pool?.show(x, y) }
  const C = {
    /** The water is asleep, or there is none yet. For tests. */
    get pool() { return pool }, get gasp() { return gasp }, /** The child puts a boot into the water, just so, and takes it back: how far that is, 0 to 1. */ get dip() { return dip > 0 ? 1 - dip / 1.5 : 0 }, brim: edge, /** Seconds since the child stopped short at the brink; it sways and holds out its arms for a moment. */ get teeter() { return brink > 0 && brink < 2.6 ? brink : 0 }, cob, get painted() { return room.seen }, get ready() { return !!pool }, room,
    /** Dome, shore and gulf stand in one picture, whatever the window is like. */
    zoom: (w: number, h: number) => Math.max(Math.min(w / 243, h / 526), h < 480 ? h / 442 : 0),
    eye: (vw: number, vh: number): [number, number] => [121.5 - vw / 2, 263 - vh / 2 - (vh < 460 ? 40 : 0)],
    /** Has it painted, for so many ms; true when it is done. */
    work(ms: number): boolean {
      const vw = innerWidth / C.zoom(innerWidth, innerHeight)
      const a = Math.max(LEFT, Math.floor(121.5 - vw / 2) - 2), b = Math.min(RIGHT, Math.ceil(121.5 + vw / 2) + 3)
      if (!job && (!wantW || a < wantX || b > wantX + wantW)) { wantX = a; wantW = b - a; pool = null; far.got.clear(); far.wait = false; job = painting(a, b - a) }
      if (job) { const end = performance.now() + ms; while (performance.now() < end) { if (job.next().done) { job = null; const r = room; pool = makePool(r.px0, r.y0, r.mw, r.mh, r.mirror!, r.bottom!, (x, y) => y > edge(x), FOOT, thrown, [r.px0 > r.x0 + 1, r.px0 + r.mw / A < r.x0 + r.w - 1]); r.mirror = r.bottom = null; break } if (far.wait) break } }
      return !job && !!pool
    },
    /** Somebody comes down the stair, one after the other: whoever follows waits in the arch until the stair is free. The first time the child goes on, to the very brink. */
    enter(friends: B[], later = false, withCob = false) {
      const [x, y] = STAIR[7]; here.room = 2; if (!later) { hero.x = x; hero.y = y; if (room.seen) seenAt = 1; const first = gasp < 2; brink = first ? 0 : -1; hero.path = [{ x: STAIR[0][0] + 1, y: STAIR[0][1] }, { x: 88, y: 320 }, ...(first ? [{ x: BRINK[0], y: BRINK[1] }] : [])]; (hero as any).speed = 46; since = 0; if (first) { gasp = 0; light = 0 } if (withCob) cob.follow(STAIR[6][0], STAIR[6][1]) }
      friends.forEach((b, i) => { b.x = x - 1 - i * 5; b.y = y - 1 - i * 3; const p = b.id === 'pip'; b.path = []; b.look = hero; b.face = 1.1; b.mind = 1e3; b.to = ''; b.act = 'stand'; (b as any).speed = p ? 52 : 40; line = later ? line.concat(b) : i ? line.concat(b) : [b] }); lined = 0
    },
    leave() { here.room = 1; line = []; if (brink >= 0) brink = -1; finger = null; cob.leave() },
    /** True when the way up is reached. */
    out: () => hero.y < STAIR[7][1] + 3 && hero.x < STAIR[7][0] + 8 && hero.vy < 0,
    /** Every touch gives something. True: the finger has met something and leads nobody. */
    down(x: number, y: number): boolean {
      if (!pool && inWater(x, y)) return true
      if (pool && inWater(x, y)) { finger = { x, y, way: 0 }; pool.touch(x, y, 'finger'); o.regard(x, y); plink(0.5, 760 + 260 * cell(Math.round(x), Math.round(y), 5)); if (gasp < 2) { reveal(x, y); words = 1.6 } else if (recall().deep && dip <= 0 && !hero.path.length && !hero.hop && y - edge(x) < 60 && Math.abs(x - hero.x) < 46 && edge(hero.x) - hero.y < 44 && cob.story.phase !== 'shut') { const X = clamp(hero.x + clamp(x - hero.x, -20, 20), 74, 222); hero.path = [{ x: X, y: edge(X) - 8 }]; (hero as any).speed = 40; dip = -1 } return true }
      for (const b of o.kin) if (b.here === 2 && Math.hypot(b.x - x, b.y - 13 - b.z - y) < 22) { if (b.id === 'pip' && cob.tapPip()) return true; if (!b.path.length && !b.hop) { b.look = hero; b.glad = 1.6; b.mind = 2; b.face = Math.PI / 2 + (hero.x > b.x ? -0.5 : 0.5) } return true }
      // Where the child and Cobblet stand close together, whoever is nearer to the finger is meant.
      if (near(hero, x, y + 15) < 14 && near(hero, x, y + 15) < Math.hypot(x - cob.cob.x, y + 13 - cob.cob.y)) return false
      { const w = cob.tap(x, y); if (w) { o.regard(x, y); if (w.walk) C.lead(w.walk[0], w.walk[1], !!w.sand); else if (!hero.hop) hero.path = []; return true } }
      if (Math.abs(x - ARCH[0]) < 24 && y > ARCH[1] - 58 && y < ARCH[1] + 8) { C.lead(STAIR[7][0], STAIR[7][1] - 3); return true }
      // High up a straw answers: it lets a drop fall.
      if (y < 236) { fallFrom(x, 2 * FOOT - Math.max(56, y)); return true }
      return false
    },
    move(x: number, y: number) { if (!finger || !pool) return; const d = Math.hypot(x - finger.x, y - finger.y); if (d < 5 || !inWater(x, y)) return; finger.way += d; const n = Math.min(4, Math.ceil(d / 9)); for (let i = 1; i <= n; i++) pool.touch(lerp(finger.x, x, i / n), lerp(finger.y, y, i / n), 'quick'); finger.x = x; finger.y = y; if (finger.way > 26) { finger.way = 0; plink(0.22, 900 + 500 * cell(Math.round(x), Math.round(y), 6)) } },
    up() { finger = null },
    /** Whether the finger is on the water: then it leads nobody. */
    get held() { return !!finger },
    /** Where one may point: into the wall means to its foot. A tap on the sand leads by the sand. */
    lead(x: number, y: number, sand = onSand(x, y)): boolean { [x, y] = C.aim(x, y); here.sand = sand; const v = Math.hypot(x - hero.x, y - hero.y) > 130 ? 96 : 52, r = o.send(hero, x, y, v); here.sand = false; return r },
    aim: (x: number, y: number): [number, number] => [x, x > 92 && y < 312 ? 312 : y],
    turn(dt: number, still: boolean) {
      // One boot in and out again. It is only water.
      if (dip < 0 && !hero.path.length) { dip = edge(hero.x) - hero.y < 12 ? 1.5 : 0; if (dip) o.regard(hero.x, hero.y + 40) } if (dip > 0) { const a = dip; dip = Math.max(0, dip - dt); if (hero.path.length) dip = 0; for (const t of [1.12, 0.5]) if (a > t && dip <= t) { pool?.touch(clamp(hero.x + 3, 60, 230), edge(hero.x) + 5, 'quick'); plink(0.3, t > 1 ? 520 : 680) } }
      jolt += dt; T += dt; since += dt; if (gasp > 1) light = Math.min(1, light + dt / (still ? 1.6 : 1.1))
      // The next one comes when whoever went before has left the last step.
      if (line.length && (lined -= dt) <= 0) { const b = line[0], up = (q: Walker) => q.here === 2 && q !== b && (onStair(q.x, q.y) || q.y < 311) && q.x < 92 && !line.includes(q as B); if (![hero, ...o.kin].some(up)) { line.shift(); lined = 0.5; const p = b.id === 'pip'; b.path = [{ x: STAIR[0][0] + 1, y: STAIR[0][1] }, ...(p ? [{ x: 100, y: 316 }, { x: 137, y: 327 }] : [{ x: 70, y: 336 }])]; b.mind = p ? 0 : 5; b.act = 'stand' } }
      // At the brink: it stops short, arms out, and a pebble that its boot has kicked rolls to the very lip, and just stays.
      if (!brink && !gasp && Math.hypot(hero.x - BRINK[0], hero.y - BRINK[1]) < 3) { brink = 0.001; hero.path = []; o.regard(BRINK[0] + 6, 400); knock(0.35, 230); since = 0; for (const b of o.kin) if (b.here === 2 && !line.includes(b) && !b.hop && Math.hypot(b.x - hero.x, b.y - hero.y) < 60) { b.path = []; b.look = { x: hero.x, y: 420, h: 0 }; b.mind = 3; if (b.id === 'pip') b.hop = { x0: b.x, y0: b.y, x1: b.x + (b.x > hero.x ? 7 : -7), y1: Math.max(314, b.y - 4), u: 0, d: 0.34, h: 7 } } } else if (brink > 0 && brink < 9) brink += dt
      const v = Math.hypot(hero.vx, hero.vy)
      { const n = feet(v < 200 ? v * dt : 0); if (n) step(hero.x, hero.y, n, 'child') }
      const pip = o.kin.find((b) => b.id === 'pip' && b.here === 2); cob.step(dt, { child: hero, pip, still }); const road = cob.lead; if (road) { hero.path = road.map(([x, y]) => ({ x, y })); (hero as any).speed = 52 }
      if (cob.story.phase === 'shut' && cob.story.stone === 'hand' && cob.story.at < 4 && !cob.story.view && !hero.path.length) o.regard(cob.cob.x, hero.y)
      if (cob.say !== kinSaid) { kinSaid = cob.say; if (cob.say) o.say(cob.say.text, cob.say.who === 'pip' ? 'pip' : 'stone') }
      for (const n of cob.news) { const k = ({ sink: [0.35, 74], rise: [0.16, 118], grit: [0.3, 190], cough: [0.55, 132], fit: [0.7, 96], turned: [0.3, 88], slip: [0.25, 220], why: [0.5, 150], print: [0.14, 160], nudge: [0.3, 150], poke: [0.22, 240], pat: [0.6, 62] } as Record<string, [number, number]>)[n]; if (k) knock(...k); if (n === 'click') { knock(1, 170); plink(0.9, 1480) } if (n === 'why') for (let i = 0; i < 4; i++) waves.push({ x: hero.x, y: hero.y + 1, t: -i * 0.17 }) }
      for (let i = waves.length - 1; i >= 0; i--) if ((waves[i].t += dt / 1.15) >= 1) waves.splice(i, 1)
      // Its paw is on the boot, and the water shows what it feels: a small drum, two and two.
      if (cob.story.phase === 'paw' && cob.story.at > 0.5) { const was = beat; beat += dt; for (const t0 of [0, 0.28]) if (Math.floor((beat - t0) / 1.05) > Math.floor((was - t0) / 1.05)) { const X = clamp(hero.x, 58, 226); pool?.touch(X, edge(X) + 5, 'heart'); knock(t0 ? 0.35 : 0.55, t0 ? 62 : 54) } } else beat = 1.04
      thumped = Math.max(0, thumped - dt * 2)
      // The gasp: three seconds of nothing, and then one drop. If the child goes to the edge first, it falls at once.
      if (!gasp && pool && ((!hero.path.length && !onStair(hero.x, hero.y) && since > 3.2) || (brink < 0 && hero.y > 336 && !onStair(hero.x, hero.y)))) { gasp = 1; fallFrom(FALL, 446, true) }
      if (!gasp && (hero.path.length || onStair(hero.x, hero.y))) since = 0
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; if (d.t >= 1.05) { drops.splice(i, 1); pool?.touch(d.x, d.y, 'drop'); plink(1); crown.push({ x: d.x, y: d.y, t: 0, n: 0 }); if (d.first && gasp < 2) { reveal(d.x, d.y); words = still ? 0.9 : 2.2 } } }
      // What it throws up falls back in a crown of small drops, and their rings run through the great one.
      for (let i = crown.length - 1; i >= 0; i--) { const c = crown[i]; c.t += dt; while (c.n < 3 && c.t > 0.5 + c.n * 0.16) { const a = c.n * 2.4 + 0.7, k = 15 + 26 * cell(c.n, 3, 12); c.n++; const x = c.x + Math.cos(a) * k, y = c.y + Math.sin(a) * k * 0.5; if (inWater(x, y)) pool?.touch(x, y, 'quick') } if (c.n >= 3) crown.splice(i, 1) }
      if (words > 0 && (words -= dt) <= 0 && !recall().deep) { keep({ deep: true }); if (!hero.path.length) o.regard(hero.x + 2, hero.y + 30); o.say('As deep as your boot.', 'child') }
      for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt / 0.7) >= 1) puffs.splice(i, 1)
      for (let i = tracks.length - 1; i >= 0; i--) if ((tracks[i].t += dt / 26) >= 1) tracks.splice(i, 1)
      if (!still) snail += dt; if (pool) { pool.rest = still; pool.turn(dt) }
    },
    /** What a kin does here. Fernip follows over the stone and hops to see better; the others lie on the stair. */
    mind(b: B, dt: number, die: () => number) {
      b.mind -= dt; const still = !b.path.length && !b.hop; if (b.id !== 'pip') { if (still && b.mind < 0) { b.mind = 5 + die() * 4; b.act = 'sit'; b.look = die() < 0.5 ? hero : null; b.face = 1.2 } return }
      const w = cob.pip, sand = onSand(hero.x, hero.y), calm = Math.hypot(hero.vx, hero.vy) < 8, turnTo = (x: number, y: number) => { b.look = { x, y, h: 10 }; b.face = clamp(Math.atan2((y - b.y) / 0.8, x - b.x), 0.3, Math.PI - 0.3) }
      if (w?.do === 'hop') { b.look = hero; b.face = Math.PI / 2 + (hero.x > b.x ? -0.5 : 0.5); if (still && b.wait <= 0 && (hopIn -= dt) <= 0) { hopIn = 0.1; b.act = 'stand'; b.hop = { x0: b.x, y0: b.y, x1: b.x, y1: b.y, u: 0, d: 0.36, h: 8 }; (b as any).clack = true } return }
      if ((b as any).clack && !b.hop) { (b as any).clack = false; if (w) { hopIn = 0.02 } }
      if (w?.do === 'sole') { b.act = 'ask'; b.look = null; b.mood = 'open'; return }
      if (w?.do === 'walk') { if (!still || b.mind > 0) return; const e = w.road[w.road.length - 1], X = w.road.length > 1 ? e[0] - 18 : e[0]; if (Math.hypot(b.x - X, b.y - e[1]) > 7) { here.sand = onSand(X, e[1]); if (!o.send(b, X, e[1], 62)) b.mind = 1.5; here.sand = false; b.act = 'stand' } else { b.mind = 1.2; if (w.road.length > 1) { b.act = 'listen'; turnTo(HEAP[0], HEAP[1]) } else { b.act = 'sit'; turnTo(cob.cob.x, cob.cob.y) } } return }
      if (w?.do === 'stare') { if (!still || b.mind > 0) return; const [ax, ay] = w.at!, X = clamp(ax - 34, 66, 228), Y = clamp(ay + 2, 316, 344); if (Math.hypot(b.x - X, b.y - Y) > 9) { if (!o.send(b, X, Y, 58)) b.mind = 1.5; b.act = 'stand' } else { b.mind = 1.2; b.act = 'ask'; turnTo(ax, ay) } return }
      if (!still || b.mind > 0) return
      const far = near(b, hero.x, hero.y); if (far > 46 && calm || far > 80) { const s = hero.x > 110 ? -1 : 1, X = clamp(hero.x + s * 33, 66, 228), Y = sand ? (cob.story.met || onSand(b.x, b.y) ? 339 : 322) : clamp(hero.y - 3, 316, 344); if (onStair(hero.x, hero.y)) o.send(b, 78, 318, 58); else o.send(b, X, Y, far > 100 ? 90 : 56); b.act = 'stand'; b.look = hero; b.mind = 0.5; return }
      b.mind = 2.6 + die() * 3; b.look = die() < 0.5 ? hero : null; b.face = Math.PI / 2 + (hero.x > b.x ? -0.5 : 0.5); b.act = (['sit', 'sit', 'sniff', 'ask', 'stand'] as const)[(die() * 5) | 0]
    },
    /** The whole picture. `body` draws one of those who are here, `shade` its shadow. */
    draw(g: G, q: { bodies: B[]; body(b: B): void; shade(b: B): void; still: boolean; eve: number; x: number; y: number; w: number; h: number; soft: number; frame: number }) {
      const r = room; g.fillStyle = '#23133c'; g.fillRect(q.x, q.y, q.w + 2, q.h + 2)
      // While it is not painted yet: the arch, and the steps that its light falls on. Somebody goes down there already.
      if (!r.seen || seenAt < 0.5) { if (r.seen) seenAt += 1 / 40; ahead ??= layer(-110, 110, 400, 290, dusk); g.drawImage(ahead.c, ahead.x, ahead.y, ahead.w, ahead.h); g.save(); trace(g, ARCHED); g.clip(); day(g, q.still ? 0 : T); g.restore(); if (!r.seen) { for (const b of [...q.bodies].sort((a, b) => a.y - b.y)) { q.shade(b); q.body(b) } return } }
      if (!r.dome) return; const fadeIn = clamp(seenAt * 2)
      if (fadeIn < 1) g.globalAlpha = fadeIn; g.drawImage(r.still!, r.x0, r.y0, r.w, r.still!.height / A); g.globalAlpha = 1
      // Where the mirror costs much it is painted anew for every second or third picture only. The water itself goes on as ever.
      if (pool && !pool.still) { const k = dear > 7 ? 5 : dear > 4 ? 3 : dear > 2 ? 2 : 1, t0 = performance.now(); pool.paint(k); dear += ((performance.now() - t0) * k - dear) * 0.06; pool.put(g) } else if (pool) pool.paint()
      if (q.eve > 0.01) { g.save(); trace(g, ARCHED.map(([x, y]) => [x, 2 * FOOT - y])); g.clip(); g.globalAlpha = 0.6 * q.eve * (pool ? pool.calmness(ARCH[0] + 4, 2 * FOOT - ARCH[1] + 24) : 1); g.fillStyle = lin(g, 0, 2 * FOOT - ARCH[1], 0, 2 * FOOT - ARCH[1] + 47, [[0, '#e39a86'], [0.4, '#a0608e'], [1, '#5a4390']]); g.fillRect(ARCH[0] - 20, Math.max(2 * FOOT - ARCH[1], edge(ARCH[0]) + 3), 40, 60); g.restore() }
      // Before the first ring the water has no floor: its far end goes down into the dark.
      if (light < 1) { g.globalAlpha = 1 - sm(0, 1, light); g.fillStyle = lin(g, 0, 400, 0, 560, [[0, '#2a123800'], [0.32, '#2a123890'], [0.62, '#241036e0'], [1, '#1c0a2cfc']]); g.fillRect(q.x, 400, q.w + 2, 200); g.globalAlpha = 1 }
      const calmer = pool ? pool.calmness(PATCH.x, 2 * FOOT - PATCH.y) : 1, resting = !pool || pool.still, B: Stands[] = [...q.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, h: 42, draw: () => q.body(b) })), ...cob.things().map((c) => ({ x: c.x, y: c.y, z: 0, h: c.h, draw: () => c.draw(g) }))].sort((a, b) => a.y - b.y)
      // Those who stand at the edge stand on their heads in it, row by row, as the water leans.
      // Not before the first ring: whoever sees himself there knows that it is water.
      const row = dear > 3 ? 7 : 4; if (light > 0) for (const b of B) { if (!b.h || b.y + b.h - 2 < edge(b.x) || onStair(b.x, b.y)) continue; const e = Math.max(b.y, edge(b.x)); for (let i = 0; i < 64 && e + i < b.y + b.z + b.h; i += resting ? 64 : row) { g.save(); g.beginPath(); g.rect(b.x - 40, e + i, 80, resting ? 66 : row + 0.02); g.clip(); g.globalAlpha = 0.86 * light * (resting ? 1 : 1 - pool!.clearSeen(b.x, e + i)); g.translate(resting ? 0 : pool!.lean(b.x, e + i) * -34, b.y * 2); g.scale(1, -1); b.draw(); g.restore() } }
      // The one who lives down there. Always there; but only a broken mirror lets one see it.
      if (pool && !resting) { const u = (snail * 0.75) % 150, x = 74 + u, y = 392 + 7 * Math.sin(u / 21), a = sm(0.25, 0.7, pool.clearSeen(x, y)); if (a > 0.02) { g.globalAlpha = a; snailPic ??= layer(-9, -9, 18, 14, creep); const z = 1; g.drawImage(snailPic.c, x + snailPic.x * z + pool.lean(x, y) * 8, y + snailPic.y * z, snailPic.w * z, snailPic.h * z); g.globalAlpha = 1 } }
      if (fadeIn < 1) g.globalAlpha = fadeIn; g.drawImage(r.dome, r.x0, ROOF, r.w, r.dome.height / A); g.globalAlpha = 1
      { g.save(); trace(g, ARCHED); g.clip(); day(g, q.still ? 0 : T); if (q.eve > 0.01) { g.globalAlpha = 0.82 * q.eve; g.fillStyle = lin(g, 0, ARCH[1] - 47, 0, ARCH[1] + 4, [[0, '#6b4fa0'], [0.5, '#c0719c'], [0.85, '#f5a878'], [1, '#ffd49a']]); g.fillRect(ARCH[0] - 20, ARCH[1] - 50, 40, 58) } g.restore() }
      const day1 = 1 - 0.7 * q.eve; if (r.patch) { g.globalAlpha = calmer * day1 * fadeIn; g.drawImage(r.patch.c, r.patch.x, r.patch.y, r.patch.w, r.patch.h); g.globalAlpha = 1 }
      if (pool && !resting) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w + 2, FOOT - q.y); ARCHED.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip('evenodd'); pool.nets(g, 0.8 * day1); g.restore() }
      // In the evening the whole room is cooler: the day that comes in at the top is nearly gone.
      if (q.eve > 0.01) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.55 * q.eve; g.fillStyle = '#9a86cc'; g.fillRect(q.x, q.y, q.w + 2, q.h + 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
      // In a wide window the painting ends somewhere: there it goes into the dark softly.
      for (const [a, b] of [[r.x0, r.x0 + 70], [r.x0 + r.w, r.x0 + r.w - 70]]) if (q.w > 420) { g.fillStyle = lin(g, a, 0, b, 0, [[0, '#23133c'], [0.12, '#23133c'], [1, '#23133c00']]); g.fillRect(Math.min(a, b) - 1, q.y, 71, q.h + 2) }
      for (const t of tracks) { g.globalAlpha = 0.5 * Math.min(1, (1 - t.t) * 2); g.fillStyle = '#b48a64'; g.beginPath(); g.ellipse(t.x, t.y, 2.1 * t.s, 1.15 * t.s, 0, 0, TAU); g.fill(); g.fillStyle = '#fff3cf'; g.beginPath(); g.ellipse(t.x + 0.3, t.y + 1, 1.8 * t.s, 0.5, 0, 0, TAU); g.fill() } g.globalAlpha = 1
      // What a boot does to the floor: rings run from it to the heap, broken as on a drum skin. And the one print that glows shows where it is quiet.
      for (const w of waves) { if (w.t < 0) continue; const R = 12 + (q.still ? 0.55 : w.t) * 62, a = (1 - w.t) ** 0.7; for (const [b, c] of [[-0.42, 0.2], [0.26, 0.46], [0.6, 0.95], [1.1, 1.46]]) { const P = Array.from({ length: 9 }, (_, i) => { const u = (b + ((c - b) * i) / 8) * Math.PI; return [w.x + Math.cos(u) * R, w.y + Math.sin(u) * R * 0.36] }).filter(([x, y]) => y > 306 && y < edge(x) - 1); if (P.length < 3) continue; ribbon(g, P, (v) => 3.4 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), `rgba(120,58,40,${0.4 * a})`); ribbon(g, P, (v) => 1.5 * Math.sin(Math.PI * clamp(v * 0.9 + 0.05)), `rgba(255,238,196,${0.95 * a})`) } }
      if (cob.print) { const [x, y] = cob.print, b = q.still ? 0.8 : 0.72 + 0.28 * Math.sin(T * 2.4); glow(g, x, y + 1, 21, 9, '#c9853a', 0.6 * b); glow(g, x, y, 15, 6.5, '#fff0a8', b, 'screen'); for (const [d, e] of [[-3, 0.6], [3.2, -1.2]]) { g.fillStyle = '#8a5a30'; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x + d * 1.15, y + e, 3.9, 2.1, 0, 0, TAU); g.fill(); g.globalAlpha = b; g.fillStyle = '#fff6cf'; g.beginPath(); g.ellipse(x + d * 1.15 + 0.2, y + e + 0.5, 3.1, 1.4, 0, 0, TAU); g.fill() } g.globalAlpha = 1 }
      if (brink > 0) { const u = clamp(brink / 1.1), [x, y] = [lerp(BRINK[0] + 7, BRINK[0] + 15, 1 - (1 - u) ** 2), 0], Y = lerp(BRINK[1] + 1, edge(x) - 0.6, 1 - (1 - u) ** 2) - (q.still ? 0 : Math.abs(Math.sin(u * 9)) * 3 * (1 - u)) + y, w = q.still ? 0 : Math.sin(brink * 7) * 0.5 * Math.exp(-Math.max(0, brink - 1) * 1.3) * (u >= 1 ? 1 : 0); g.fillStyle = '#4a2440'; g.beginPath(); g.ellipse(x + 0.4, Y + 1.1, 2.5, 1.1, 0, 0, TAU); g.fill(); g.fillStyle = '#a9785a'; g.beginPath(); g.ellipse(x + w, Y - 0.7, 2.2, 1.75, u * 7 + w * 0.3, 0, TAU); g.fill(); g.fillStyle = '#eec48c'; g.beginPath(); g.ellipse(x + w - 0.6, Y - 1.3, 1.1, 0.75, 0, 0, TAU); g.fill() }
      // Three pebbles beside the heap hop with every step on stone.
      PEBBLES.forEach(([x, y, r], i) => { const z = q.still ? (jolt < 0.4 ? 1.4 : 0) : jolt < 0.55 ? 4.2 * Math.abs(Math.sin((jolt / 0.55) * Math.PI * (i === 1 ? 1 : 2))) * (1 - jolt / 0.55) : 0; g.globalAlpha = 0.5; g.fillStyle = '#4a2440'; g.beginPath(); g.ellipse(x + 0.3, y + r * 0.6, r * 1.1, r * 0.42, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.fillStyle = '#9a7468'; g.beginPath(); g.ellipse(x, y - z, r, r * 0.78, 0, 0, TAU); g.fill(); g.fillStyle = '#e0bd98'; g.beginPath(); g.ellipse(x - r * 0.25, y - z - r * 0.28, r * 0.55, r * 0.34, 0, 0, TAU); g.fill() })
      for (const b of q.bodies) q.shade(b)
      for (const b of B) b.draw()
      // Dust at the boots, on stone only.
      for (const p of puffs) { const u = p.t, k = q.still ? 0.5 : u, x = p.x + p.s * 8 * Math.sqrt(k), y = p.y - 11 * k * (2 - k) * 0.8; g.globalAlpha = 0.95 * (1 - u) ** 0.8; for (const [a, b, s, c] of [[0.5, 0.9, 4.7, '#8a4f3c'], [0, 0, 4, '#e8bb7e'], [p.s * 2.2, -1.9, 3.1, '#ffedc6'], [p.s * -2.6, -1.3, 2.2, '#ffedc6'], [p.s * 4.4, -0.2, 1.5, '#fff6dc']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x + a, y + b, s * p.w * (0.55 + 0.7 * k), s * p.w * 0.72 * (0.55 + 0.7 * k), 0, 0, TAU); g.fill() } } g.globalAlpha = 1
      // The light, and what floats in it.
      g.globalCompositeOperation = 'screen'; g.globalAlpha = (q.still ? 0.9 : 0.88 + 0.07 * Math.sin(T * 0.5)) * day1; if (r.beam) g.drawImage(r.beam.c, r.beam.x, r.beam.y, r.beam.w, r.beam.h)
      if (q.soft > 0) for (let i = 0; i < 16; i++) { const u = (cell(i, 1, 9) + (q.still ? 0 : T) * (0.006 + 0.007 * cell(i, 2, 9))) % 1, y = 40 + u * 330, w = 3 + u * 13, x = lerp(CRACK[0], FALLS_ON[0], (y - 2) / 416) + w * Math.sin(i * 2.4 + (q.still ? 0 : T) * (0.16 + 0.1 * cell(i, 3, 9))), a = Math.sin(Math.PI * u) * (0.45 + 0.4 * Math.sin(i + (q.still ? 0 : T) * 0.6)); if (a > 0.04) { g.globalAlpha = a * day1; g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(x, y, 0.55 + 0.45 * cell(i, 4, 9), 0, TAU); g.fill() } }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
      // The falling drop, and the one that comes up to meet it.
      for (const d of drops) { if (q.still) { g.globalAlpha = 0.8 * Math.sin(Math.PI * clamp(d.t / 1.05)); for (const s of [1, -1]) ribbon(g, [[d.x, d.y - s * 60], [d.x, d.y - s * 20], [d.x, d.y]], (t) => 0.3 + 1.6 * t, '#fffbe8'); continue } const u = Math.min(1, Math.max(0, d.t - 0.12) / 0.93), f = u * u, l = 1.5 + 13 * u, a = clamp(d.t * 6); for (const s of [1, -1]) { const y = s > 0 ? d.from + (d.y - d.from) * f : 2 * d.y - (d.from + (d.y - d.from) * f); if (s < 0 && y > q.y + q.h + 20) continue; g.globalAlpha = a * (s > 0 ? 1 : 0.75); ribbon(g, [[d.x, y - s * l], [d.x, y - s * l * 0.4], [d.x, y]], (t) => 0.4 + 2.2 * t, '#fffbe8'); g.beginPath(); g.fillStyle = s > 0 ? '#ffffff' : '#ffe9c0'; g.arc(d.x, y, 1.7, 0, TAU); g.fill() } } g.globalAlpha = 1
    },
  }
  return C
}
/** Where the beam comes back from the water: brightest in the middle, and soft to nowhere. */
const thrown = (x: number, y: number) => (y > FOOT - 14 ? 0 : sm(1.62, 0.25, Math.hypot((x - PATCH.x + 6) / (PATCH.rx * 1.15), (y - PATCH.y - 6) / (PATCH.ry * 1.35))))
/** The very edge, three paces from the stair. */
const BRINK = [106, Math.floor(edge(106) - 8)] as const
const PEBBLES = [[182, 329, 1.9], [187.5, 332, 1.4], [229, 327, 1.7]] as const
let ahead: Pic | null = null
/** What is seen before the room is painted: steps in blue light that go down into the dusk. */
const dusk = (g: G) => {
  glow(g, ARCH[0], ARCH[1] - 14, 92, 84, '#3f78ba', 0.55); glow(g, 70, 300, 120, 60, '#6d3d5e', 0.5); poly(g, ARCHED.map(([x, y]) => [ARCH[0] + (x - ARCH[0]) * 1.16, y < ARCH[1] ? ARCH[1] - 18 + (y - ARCH[1] + 18) * 1.13 : y]), '#1b2f66')
  for (let k = 7; k >= 0; k--) { const [x, y] = STAIR[k], u = k / 7, C = (a: string, b: string) => mix(a, b, u); poly(g, curve([[x - 17, y - 4], [x + 15, y - 5], [x + 17, y], [x + 15, y + 9], [x - 18, y + 9]], true, 3), C('#5a3450', '#1d2f66')); poly(g, curve([[x - 16, y - 4.6], [x + 14, y - 5], [x + 16, y], [x - 16, y + 0.6]], true, 3), C('#c08a62', '#8cc9d8')) }
}
/** The strokes are laid out first, if nobody has done it yet. */
function* painting(x: number, w: number): Generator<void> { yield* makeBrush(); yield* makeBelow(x, w) }
let snailPic: Pic | null = null
/** A tiny white snail. */
const creep = (g: G) => {
  glow(g, 0.5, 2.4, 7.5, 2, '#5f6a50', 0.5); poly(g, curve([[-7, 1.9], [-3, 0.5], [3, 0.2], [6.2, -0.4], [7.6, -1.6], [7.8, 0.8], [5.8, 2.4], [-3, 2.5]], true, 5), '#c98d62'); poly(g, curve([[-5, 1.4], [3, 0.5], [7.2, -1], [6, 1], [0, 1.6]], true, 4), '#e7b98a'); ribbon(g, [[7, -1], [8.4, -4.2]], 0.9, '#c98d62'); ribbon(g, [[6, -0.6], [6.2, -3.8]], 0.9, '#c98d62')
  g.fillStyle = '#d8c2ae'; g.beginPath(); g.arc(-0.6, -2, 4.4, 0, TAU); g.fill(); g.fillStyle = '#fffefa'; g.beginPath(); g.arc(-0.9, -2.3, 3.9, 0, TAU); g.fill(); g.strokeStyle = '#c79a72'; g.lineWidth = 0.8; g.beginPath(); for (let j = 0; j <= 26; j++) { const a = j * 0.42 + 0.6, k = 0.3 + j * 0.125, x = -0.6 + Math.cos(a) * k, y = -2 + Math.sin(a) * k; j ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke()
}
