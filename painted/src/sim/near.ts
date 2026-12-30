/**
 * How near the eye is. The wide glass (glass.ts) lies on the world as it always did, and every rule of the story asks that one: what is wanted, who stands where, where something comes down.
 * This eye looks through a smaller window inside it. So whatever it does, nothing in the world happens otherwise; it only decides how large one sees it.
 *
 *   const near = makeNear(eye); near.fit(zoom)                    zoom: css px of the glass for a px of the world, seen from afar
 *   near.step(dt, child, see, { calm, steers })                   once in every step, after eye.step
 *   near.z, near.x, near.y, near.VW, near.VH                      so many times nearer; the corner at the upper left; so much of the world one sees
 *   near.look                                                     the player's own hand on the distance (look.ts)
 *   regard(story, play, prof, child, who)                         who and what belongs together just now, and how near one would like to be. `who`: speaks, or has just spoken
 *
 * ITS LAWS
 *   - It has weight: it starts softly, comes softly to rest and never swings back. In calm mode it takes longer.
 *   - It draws about the child: whoever stands still stays where it is on the glass while the eye comes nearer. So the ground does not slip away under a finger.
 *   - While a hand is at something, or was a moment ago, the picture lies still: it comes no nearer and puts nobody into the middle (`holds`). A finger that taps twice hits the same thing twice.
 *   - Nearer only while no finger steers and the child has nearly come to rest. Out it may go at any moment, and it does so when the child runs.
 *   - WHOSE DISTANCE IS IT? The player's. As long as they hold the picture or look at something (`look.on`) this eye does nothing. When the child walks on the picture goes with it and stays as near, or as far, as it was laid: `own`.
 *     It gives way a little only while the child runs, or while somebody speaks who would not be on it, and comes back by itself. It ends with the player's own fingers or 0, when the child comes into another place, and when something great begins (GREAT).
 *   - While a finger lies on the glass that does not steer, nothing moves the picture by itself. And what lay under a finger a moment ago counts too: `past`.
 *     `look.taste` is what they like: everything here is so many times nearer. Below the wide glass (z under 1) one sees more than the story reckons with, and that is all.
 *   - THE GLANCE (glance.ts says when and at what) lies on top of all that and is a little window in the same wide glass: `See.glance`. It goes some way nearer, and lays the picture so that what is wanted comes towards the middle and the child stays on it.
 *     If both have no room, it goes a little farther off instead; and if that does not help either it only leans that way, with the child at the rim. It has its own weight, it comes back when it is over, and it is nothing while somebody looks. Under a hand it stops where it is.
 *   - Whoever belongs to it is on the glass, with room for a bubble over the head of the one who speaks. What is wanted always belongs to it. If they stand too far from each other the eye stays farther away.
 */
import { SQUASH } from './ground'
import { clamp } from '../lib'
import { CAVE, whereIs } from '../regions'
import type { Eye } from './glass'
import { FIRST, type Glancing } from './glance'
import { LOOK, farthest, makeLook, within, type Look } from './look'
import { SPOT } from './cave'
import { DEEP } from './pool'
import { SAYS } from './friend'
import { FLOOR } from '../gems'
import type { Keeper } from './wish'
import type { Man } from './man'
import type { Play } from './things'
/** `day`: how near it is when the child stands or walks and nobody else is there; `run`: when it runs; `meet`: somebody stands beside it; `talk`: somebody speaks, gives or pulls. `soon`: s of rest before it comes nearer. */
export const NEAR = { run: 1, day: 1.16, meet: 1.4, talk: 1.6, soon: 0.3, slow: 62, fast: 112, come: 2.5, goes: 3.5, /** back from a look */ home: 2.7, side: 14, foot: 22, head: 16, bubble: 92 }
/** Somebody or something: the foot in the picture, how wide to each side, how high over the foot, how far below it. */
export type Part = [x: number, y: number, r: number, up: number, low: number]
/** The glance. `comes`, `goes`: how fast it is there and back, 1/s; `far`: so far off it may go to have both on the glass; `rim`: css px that the child keeps to every side; `over`: over its head; `leans`: so much of the way from the child to the thing the middle of the picture goes. */
export const LEAN = { comes: 3.1, goes: 2.6, far: 0.78, rim: 22, over: 34, leans: 0.8 }
/** The rows with which something great begins, of which one has to see the whole: then the player's own distance is over. All others go on in the middle of what is there. */
export const GREAT = ['hat', 'acorn', 'away', 'find', 'friend', 'after', 'pool', 'won', 'dry', 'behind', 'wakes', 'home', 'tied', 'evening']
/** `on`: 0 only for the check: it goes back as soon as the child walks; `runs`: no nearer than this while it runs; `close`: from here on one finger that pulls moves the picture and not the feet; `past`: so many s ago what lay under a finger still counts; `finds`: the picture does not turn from what one has found to the way out; 0 only for the check. */
export const OWN = { on: 1, runs: 2.2, close: 1.62, past: 0.4, finds: 1 }
/** What lay under the finger a moment ago counts only if it lies there also for a finger that is so far off to each side, css px; and longer ago than .2 s only what is wanted: in the wake of a picture that runs there is always something, and whoever touches the grass means the grass. */
export const WELL: [number, number][] = [[10, 0], [-10, 0], [0, 10], [0, -10]]
export interface See { /** the row of the story */ row?: string; /** what the eye glances at just now, if at anything */ glance?: Glancing | null; z: number; parts: Part[]; /** Somebody speaks: over the highest head there is a bubble. */ says: boolean; /** They are looked at together, and stand in the middle; otherwise the child stays where it was, and they only have to be on it. */ whole: boolean }
export interface Near { /** the player's own hand on it */ look: Look; /** so near, or so far, the player has laid it, and so it goes with the child; 0: the eye goes by itself */ own: number; /** The player has come close by hand: one finger that pulls moves the picture. */ readonly hers: boolean; /** What lay at this place of the glass `s` seconds ago: where it lies now. null: the same place still. */ past(x: number, y: number, s: number): [number, number] | null; z: number; x: number; y: number; VW: number; VH: number; /** where it is going to */ to: number; fit(zoom: number): void; /** At once where it belongs; `first`: and a new day begins. */ snap(first?: boolean): void; /** Softly back to the ordinary distance from wherever one looks, and the ordinary one is again what it was at first. */ home(): void; /** For the checks: so near, whatever is going on. */ pin?: number; step(dt: number, me: { x: number; y: number; v: number }, see: See, how?: { calm?: boolean; steers?: boolean; /** a hand is at something */ holds?: boolean; /** the child goes by its own wish */ walks?: boolean }): void; sees(x: number, y: number, spare?: number): boolean }
export function makeNear(eye: Eye): Near {
  /** What still lies between the picture that is shown and the one this eye would show: from a look it goes to nothing, once. `keeps`: it waits until the child goes on. */
  const back = { z: 0, x: 0, y: 0, vz: 0, vx: 0, vy: 0, keeps: false, aim: 1 }, look = makeLook(), gl = { z: 0, x: 0, y: 0, vz: 0, vx: 0, vy: 0 }
  let zoom = 1.5, snap = true, was = 0, lz = Math.log(NEAR.day), vz = 0, ox = 0, oy = 0, vx = 0, vy = 0, rest = 9, aim = NEAR.day, wasX = 0, wasY = 0, homes = false, /** the row it was in, and whether something great has begun while somebody looked */ row = '', great = false, runs = false; const old: [number, number, number][] = []
  const n: Near = { look, own: 0, get hers() { return (look.on || n.own > 0) && n.z > OWN.close * look.taste }, past(x, y, s) { const q = old[Math.max(0, old.length - 1 - Math.round(s * 60))]; if (!q) return null; const X = (q[0] + x / zoom / q[2] - n.x) * zoom * n.z, Y = (q[1] + y / zoom / q[2] - n.y) * zoom * n.z; return Math.hypot(X - x, Y - y) < 5 ? null : [X, Y] }, z: NEAR.day, x: 0, y: 0, VW: 1, VH: 1, to: NEAR.day, fit(z) { if (z !== zoom) snap = true; zoom = z; look.fit(z, eye.VW, eye.VH) }, snap(first = false) { snap = true; if (first) { rest = 9; row = ''; great = runs = homes = false } },
    step(dt, me, see, how = {}) {
      const at = whereIs(me.x); old.push([n.x, n.y, n.z]); if (old.length > 40) old.shift(); if (at !== was) { was = at; snap = true } if (see.row !== undefined && see.row !== row) { row = see.row; if (GREAT.includes(row)) { n.own = 0; great = look.on } } if (!look.on) great = false; else n.own = 0
      if (snap) { n.own = 0; old.length = 0; look.off(); back.z = back.x = back.y = back.vz = back.vx = back.vy = 0; back.keeps = false; gl.z = gl.x = gl.y = gl.vz = gl.vx = gl.vy = 0 } const ends = homes && look.on; if (homes) { homes = false; n.own = 0; look.home() } const W = eye.VW, H = eye.VH, q = look.taste, m = { ...NEAR, day: NEAR.day * q, run: NEAR.run * q }, last = farthest(at, W, H), far = Math.max(last, Math.min(1, m.run)), side = m.side / zoom, foot = m.foot / zoom, top = (see.says ? m.bubble : m.head) / zoom
      // What does not lie on the wide glass at all cannot be shown by coming out either.
      const L = see.parts.filter(([x, y], i) => !i || (x > eye.x && x < eye.x + W && y > eye.y && y < eye.y + H)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, r, up, low] of L) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - up); y1 = Math.max(y1, y + low) }
      const fits = Math.min((W - 2 * side) / Math.max(1, x1 - x0), (H - top - foot) / Math.max(1, y1 - y0)), u = clamp((me.v - m.slow) / (m.fast - m.slow)), most = m.day + (m.run - m.day) * u
      rest = how.steers || me.v > m.slow ? 0 : rest + dt; const want = clamp(Math.min(rest > 0 ? see.z * q : Math.min(see.z * q, most), Math.max(fits, far)), far, 2 * Math.max(1, q))
      if (snap) aim = want; else if (want < aim * 0.985) aim = want; else if (want > aim * 1.03 && (rest > m.soon || (see.z * q <= m.day && !how.steers))) aim = want
      if ((how.steers || how.holds) && aim > Math.max(n.z, far)) aim = Math.max(n.z, far) // under a finger that steers it comes no nearer than one runs; from farther off (a look) it does come back
      if (n.pin) aim = n.pin
      // As near as the player has laid it. Only for whoever speaks it opens so far that both are on it, and for a child that runs so far that one sees where to.
      runs = me.v > m.fast || (runs && rest < 0.4); const P = see.says ? see.parts.slice(0, 2) : see.parts.slice(0, 1); let near1 = aim, last1 = far; if (n.own && !n.pin) { x0 = Math.min(...P.map((q) => q[0] - q[2])); x1 = Math.max(...P.map((q) => q[0] + q[2])); y0 = Math.min(...P.map((q) => q[1] - q[3])); y1 = Math.max(...P.map((q) => q[1] + q[4])); near1 = n.own; if (runs) near1 = Math.min(near1, OWN.runs); if (P.length > 1) near1 = Math.min(near1, Math.max(1, Math.min((W - 2 * side) / (x1 - x0), (H - top - foot) / (y1 - y0)))); last1 = Math.max(last, Math.min(far, near1)) }
      n.to = near1; const to = Math.log(near1)
      // Where the window lies: the child stays at its place on the glass, and the window is pushed so far that everybody is on it.
      const w1 = W / near1, h1 = H / near1, fx = clamp((me.x - eye.x) / W), fy = clamp((me.y - eye.y) / H); let cx = me.x - fx * w1, cy = me.y - fy * h1
      if (near1 > 1.02) { if (how.holds) { cx = eye.x + W * clamp(fx + ox) - w1 * clamp(fx + ox); cy = eye.y + H * clamp(fy + oy) - h1 * clamp(fy + oy) } else if (see.whole && (!n.own || P.length > 1)) { cx = (x0 + x1) / 2 - w1 / 2; const mid = (y0 + y1) / 2 - h1 * 0.56; cy += (mid - cy) * 0.6 }
        const sx = side / near1, sy = foot / near1, sy0 = top / near1; cx = Math.min(x0 - sx, Math.max(x1 + sx - w1, cx)); cy = Math.min(y0 - sy0, Math.max(y1 + sy - h1, cy)) }
      const gx = W - w1, gy = H - h1, tx = near1 > 1.02 ? clamp((cx - eye.x) / gx) - fx : 0, ty = near1 > 1.02 ? clamp((cy - eye.y) / gy) - fy : 0
      if (snap) { lz = to; ox = tx; oy = ty; vz = vx = vy = 0; snap = false } else { const K = (to > lz ? m.come : m.goes) * (how.calm ? 0.7 : 1), Q = (tx || ty ? m.come * 1.15 : m.goes) * (how.calm ? 0.7 : 1); vz += ((to - lz) * K * K - 2 * K * vz) * dt; lz += vz * dt; vx += ((tx - ox) * Q * Q - 2 * Q * vx) * dt; vy += ((ty - oy) * Q * Q - 2 * Q * vy) * dt; ox += vx * dt; oy += vy * dt }
      const z = Math.max(last1, Math.exp(lz)); let vw = W / z, vh = H / z, x = eye.x + (W - vw) * clamp(fx + ox), y = eye.y + (H - vh) * clamp(fy + oy); if (z < 1) [x, y] = within(at, x, y, vw, vh)
      // The player's hand. While it has the picture everything above goes on unseen, so that one comes back to where the eye would be by then.
      if (look.on || ends) { gl.z = gl.x = gl.y = gl.vz = gl.vx = gl.vy = 0; const walks = how.walks ? Math.hypot(me.x - wasX, me.y - wasY) : 0, near = look.taste; if (look.on && look.step(dt, me, walks < 40 ? walks : 0, aim)) { wasX = me.x; wasY = me.y; n.z = n.to = look.z; n.x = look.x; n.y = look.y; n.VW = W / n.z; n.VH = H / n.z; return }
        // It was the ordinary distance after all, a little changed: then it stays where it is, and only what was pushed aside comes back when the child goes on.
        if (look.taste !== near) { lz += Math.log(look.taste / near); aim *= look.taste / near } else if (OWN.on && how.walks && !ends && !great && (look.z > aim * LOOK.high || look.z < aim * LOOK.low || (look.z > LOOK.most * look.taste && look.z > aim * 1.04))) { n.own = look.z; last1 = Math.min(last1, look.z); lz = Math.log(look.z); vz = 0 } const k = Math.exp(lz); vw = W / k; vh = H / k; back.keeps = !how.walks && !ends; back.aim = aim; back.z = Math.log(look.z) - lz; back.x = look.x + W / look.z / 2 - (eye.x + (W - vw) * clamp(fx + ox) + vw / 2); back.y = look.y + H / look.z / 2 - (eye.y + (H - vh) * clamp(fy + oy) + vh / 2); back.vz = back.vx = back.vy = 0; x = eye.x + (W - vw) * clamp(fx + ox); y = eye.y + (H - vh) * clamp(fy + oy) }
      wasX = me.x; wasY = me.y
      if (back.z || back.x || back.y) { if (back.keeps && (how.walks || Math.abs(aim / back.aim - 1) > 0.03 || !n.sees(me.x, me.y - 10, -8))) back.keeps = false // also when the water has carried the child off the glass
        if (!back.keeps && !how.holds) { const K = m.home * (how.calm ? 0.7 : 1); for (const i of ['z', 'x', 'y'] as const) { const v = `v${i}` as 'vz'; back[v] += (-back[i] * K * K - 2 * K * back[v]) * dt; back[i] += back[v] * dt } if (Math.abs(back.z) < 0.0004 && Math.hypot(back.x, back.y) < 0.05) back.z = back.x = back.y = 0 }
        const k = clamp(Math.exp(lz + back.z), last, LOOK.near), a = W / k, b = H / k; [x, y] = within(at, x + vw / 2 + back.x - a / 2, y + vh / 2 + back.y - b / 2, a, b); n.z = k } else n.z = Math.max(last1, Math.exp(lz))
      // The glance: how far its window lies from the one above, and how much nearer.
      { const s = n.pin ? null : see.glance, a = W / n.z, b = H / n.z, mx = x + a / 2, my = y + b / 2; let gz = 0, px = 0, py = 0
        if (s?.parts.length && !(s.first && Math.hypot(s.parts.reduce((q, e) => q + e[0], 0) / s.parts.length - mx, (s.parts.reduce((q, e) => q + e[1] - e[3] / 2, 0) / s.parts.length - my) * (a / b)) < a * FIRST.mid)) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [X, Y, r, up, low] of s.parts) { u0 = Math.min(u0, X - r); u1 = Math.max(u1, X + r); v0 = Math.min(v0, Y - up); v1 = Math.max(v1, Y + low) }
          const r = LEAN.rim / zoom, o = LEAN.over / zoom, [, , , tall] = see.parts[0], k0 = Math.min((W - 2 * r) / (Math.max(u1, me.x + 12) - Math.min(u0, me.x - 12)), (H - r - o) / (Math.max(v1, me.y + 6) - Math.min(v0, me.y - tall))), more = n.own > 1 ? 1 : s.k, z = k0 >= n.z * more ? n.z * more : k0 >= n.z * LEAN.far ? Math.max(k0, last) : /* From close by it opens so far that both are on it. */ n.own > 1 ? Math.max(k0, Math.min(n.z, m.day)) : n.z, A = W / z, B = H / z, R = r / z, O = o / z
          let cx = me.x + ((u0 + u1) / 2 - me.x) * LEAN.leans, cy = me.y - 18 + ((v0 + v1) / 2 - me.y + 18) * LEAN.leans; const inside = (v: number, lo: number, hi: number) => (lo > hi ? v : clamp(v, lo, hi))
          // The thing wants to be on it whole, and the child even more.
          cx = inside(cx, u1 + R - A / 2, u0 - R + A / 2); cy = inside(cy, v1 + R - B / 2, v0 - O + B / 2); cx = inside(cx, me.x + 12 + R - A / 2, me.x - 12 - R + A / 2); cy = inside(cy, me.y + 6 + R - B / 2, me.y - tall - O + B / 2)
          const [X, Y] = within(at, cx - A / 2, cy - B / 2, A, B); gz = Math.log(z / n.z); px = X + A / 2 - mx; py = Y + B / 2 - my; n.to = Math.max(n.to, aim * (z / n.z)) }
        if (s || gl.z || gl.x || gl.y || gl.vz) { if (how.holds) { const e = Math.exp(-dt * 28); gl.vz *= e; gl.vx *= e; gl.vy *= e } else { const K = (s ? LEAN.comes : LEAN.goes) * (how.calm ? 0.7 : 1); gl.vz += ((gz - gl.z) * K * K - 2 * K * gl.vz) * dt; gl.vx += ((px - gl.x) * K * K - 2 * K * gl.vx) * dt; gl.vy += ((py - gl.y) * K * K - 2 * K * gl.vy) * dt } gl.z += gl.vz * dt; gl.x += gl.vx * dt; gl.y += gl.vy * dt; if (!s && Math.abs(gl.z) < 0.0005 && Math.hypot(gl.x, gl.y) < 0.06 && Math.hypot(gl.vx, gl.vy) < 0.3) gl.z = gl.x = gl.y = gl.vz = gl.vx = gl.vy = 0
          const k = clamp(n.z * Math.exp(gl.z), last, LOOK.near), A = W / k, B = H / k; [x, y] = within(at, mx + gl.x - A / 2, my + gl.y - B / 2, A, B); n.z = k } }
      n.VW = W / n.z; n.VH = H / n.z; n.x = x; n.y = y },
    home() { if (look.on || n.own || look.taste !== 1) homes = true },
    sees: (x, y, s = 0) => x > n.x + s && x < n.x + n.VW - s && y > n.y + s && y < n.y + n.VH - s }
  return n }

const HIM = (p: Man): Part => [p.X, p.Y * SQUASH, 13, 62, 4]
/** Who belongs together just now. Only what one could see for oneself: who stands near whom, who speaks, what both have a hand on. */
export function regard(k: Keeper | null, p: Play, prof: Man, c: { X: number; Y: number; Z: number; vx: number; vy: number; sat: number }, who: string | null): See {
  const F = p.fernip, f = k?.friend, S = SQUASH, L: Part[] = [[c.X, c.Y * S, 14, 43 + c.Z, 5]], d = (b: { X: number; Y: number }) => Math.hypot(b.X - c.X, b.Y - c.Y); let z = NEAR.day, whole = false
  const add = (q: Part | null, v: number) => { if (q) L.push(q); z = Math.max(z, v); whole = true }, pip = (): Part => [F.X, F.Y * S, 25, 30, 7], lies = (q: { X: number; Y: number } | null | undefined, r = 14, up = 16): Part | null => (q ? [q.X, q.Y * S, r, up, 9] : null), slow = Math.hypot(F.vx, F.vy) < 60 && F.tumble <= 0
  const says = who === 'prof' ? d(prof) < 210 : who === 'fernip' ? F.here && d(F) < 170 : who === 'cobblet' ? !!k?.cave && d(k.cave.cob) < 260 : false
  const cob = (): Part => { const C = k!.cave.cob; return [C.X, C.Y * S, 24, 40, 6] }
  if (says) add(who === 'prof' ? HIM(prof) : who === 'cobblet' ? cob() : pip(), NEAR.talk)
  if (k && k.cave?.inside) { const V = k.cave, q = k.wanted(); if (V.peep >= 0) add([SPOT.heap[0], SPOT.heap[1] * S, 26, 56, 4], NEAR.talk); /* The way out has time: it is shown when somebody looks for it (glance.ts), and never while one looks at what one has just found. */ if (q && !(OWN.finds && (q.id === 'out' || q.id === 'up') && (V.finds > 0 || !DEEP.includes(k.row)))) L.push(q.id === 'heap' || q.id === 'cobblet' ? [q.X, q.Y * S, 22, q.id === 'heap' ? 62 : 36, 6] : lies(q, 12, q.id === 'arch' ? 56 : 16)!)
    if (k.row === 'snore' || k.row === 'wakes') { if (k.row === 'wakes') add([SPOT.heap[0], SPOT.heap[1] * S, 26, 62, 4], NEAR.talk); else if (V.knock || V.stir > 0.2) L.push([SPOT.heap[0], SPOT.heap[1] * S, 26, 62, 4]); /* The painted hand has been touched: the crystal it means is on the glass too. */ if (V.drawn > 0) L.push([CAVE + FLOOR[0].x, FLOOR[0].y, 12, 60, 4]) } if (V.inside === 2 && (k.row === 'quiet' || k.row === 'gives' || k.row === 'home') && d(V.cob) < 120) add(cob(), k.row === 'gives' || k.row === 'quiet' || d(V.cob) < 60 ? NEAR.talk : NEAR.meet) }
  else if (k && f) { const r = k.row, a = k.at
    // Professor A: whoever goes up to him, holds the hat out to him, or gets thanks.
    if (r === 'free' || r === 'bring') { if (d(prof) < 86) add(HIM(prof), r === 'bring' ? NEAR.talk : NEAR.meet) }
    if (r === 'bring' && F.here && d(F) < 90) add(pip(), NEAR.talk)
    if (r === 'hat' && p.hat.by === 'feet' && d(p.hat) < 90 && slow) add(lies(p.hat, 15, 20), NEAR.meet)
    if (r === 'acorn') { if (a === 'pass' || a === 'don') add(HIM(prof), NEAR.talk); else if (F.here && d(F) < 130 && slow) { add(pip(), NEAR.talk); if (p.acorn.here && !p.acorn.by) L.push(lies(p.acorn, 8, 10)!) } }
    if (r === 'earth' && F.here && d(F) < 130) { add(pip(), a === 'walk' ? NEAR.meet : NEAR.talk); const q = lies(f.plot), o = lies(f.hole); if (q) L.push(q); if (o) L.push(o) }
    if (r === 'find') { if (a === 'hid' || a === 'dare' || a === 'dive') { for (const q of f.curls) L.push([q.X, q.Y * S, 9, 26, 3]); if (a === 'dare' && F.here) L.push(pip()) } else if (a === 'tight' || a === 'stretch') { const q = f.curls[f.own]; add([q.X, q.Y * S, 12, 30, 5], NEAR.talk) } else if (F.here && d(F) < 130) add(pip(), NEAR.talk) }
    if (r === 'leaves' || r === 'tree') { const q = lies(f.leaf, 14, 22) ?? (f.tree && f.tree.by !== 'root' ? lies(f.tree, 14, 34) : lies(f.tree, 16, 30)); if (F.here && d(F) < 130 && a !== 'carry') { add(pip(), NEAR.talk); if (q) L.push(q) } else if (q) L.push(q); if (a === 'carry' && d(F) < 60) add(pip(), NEAR.meet); /* A place that is open already is the first answer. */ if (r === 'tree' && a === 'carry') for (const o of [f.hole, f.plot]) if (o?.open && d(o) < 150) L.push(lies(o, 14, 8)!) }
    if (r === 'friend' && F.here && slow && d(F) < 74) { add(pip(), /proud|has|please|there|pats/.test(f.play) ? NEAR.talk : NEAR.meet); if (f.play === 'proud' && f.tree) L.push(lies(f.tree, 16, 30)!); if (p.toy.here && !p.toy.by && d(p.toy) < 80) L.push(lies(p.toy, 8, 10)!) }
    // He comes with his hat, and lays it down: that he is there wants to be seen, as a whole.
    if (r === 'friend' && k.pool?.camp.st && (!k.pool.ready || k.t < 22) && d(prof) < 260) { L.push(HIM(prof)); if (F.here && d(F) < 130) L.push(pip()); whole = true }
    // The hat again. He sits there with it; the ring gets up; somebody holds a dripping hat out to him.
    const o = k.pool; if (o) { const W = o.wheel, wh = (): Part => [W.X, W.Y * S, 24, 88, 6]; if (r === 'stone' || (r === 'friend' && o.ready)) { if (d(prof) < 118) { add(HIM(prof), NEAR.talk); L.push(lies(p.things.find((t) => t.id === 'stoneh'), 12, 14)!) } }
      else if (o.stage > 0 && d(W) < 200) add(wh(), NEAR.talk); else if (r === 'won' && d(prof) < 90) add(HIM(prof), NEAR.talk); else if (r === 'behind' && o.ended && d(W) < 120) add(wh(), NEAR.meet); /* Beside the child it is an ordinary day. Only when the two have to do with each other does the eye come. */ else if (W.met && r !== 'friend' && d(W) < 60 && (W.pose === 'wave' || W.pose === 'spin' || p.fetch === 'wheelie')) add(wh(), NEAR.meet) }
    if (r === 'tied' && k.at !== 'goes' && d(prof) < 90) add(HIM(prof), NEAR.talk); /* They sit round the little tree, all of them, and as long as the child sits so does the eye. */ if (r === 'evening' && f.tree && d(f.tree) < (k.cave.sits ? 92 : 70) && (!k.cave.over || k.cave.sits)) { const W = k.pool.wheel, by = (b: { X: number; Y: number }) => Math.hypot(b.X - f.tree!.X, b.Y - f.tree!.Y) < 110; add([f.tree.X, f.tree.Y * S, 12, 32, 4], NEAR.talk); if (by(prof)) L.push([prof.X, prof.Y * S, 13, prof.act === 'step' ? 46 : 62, 4]); if (F.here && by(F)) L.push([F.X, F.Y * S, 20, 30, 5]); if (W.met && by(W)) L.push([W.X, W.Y * S, 21, W.pose === 'rest' ? 46 : 84, 5]) }
    /* The hat behind the falling water, and on its way there. */ if (o && ((r === 'behind' && !o.ended) || (r === 'dry' && a === 'blown'))) L.push([326, 396, 30, 18, 6])
    const q = k.wanted(); if (q) L.push(q.id === 'prof' ? HIM(prof) : q.id === 'fernip' ? pip() : lies(q, 12, q.id.startsWith('curl') ? 26 : 16)!)
  } else if (F.here && slow && d(F) < 60) add(pip(), NEAR.meet)
  /* The oak has a place to look for, and there is more to see of the meadow; and where somebody points one looks from no nearer than on an ordinary day. */ if (k && f && k.row === 'tree' && k.at === 'carry' && k.spoken === SAYS.where && !says) z = NEAR.run; if (k?.points) { L.push([...k.points, 22, 26, 16]); z = Math.min(z, NEAR.day); whole = false }
  return { row: k?.row ?? '', z, parts: L, says, whole, glance: k?.glance.see() ?? null }
}
