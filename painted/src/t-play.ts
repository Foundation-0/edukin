/**
 * A child that is not there: it looks at the glass (which has no picture here), wants what is wanted, and moves a finger over it.
 * It uses the same finger.ts as the page. For t-wish.ts. Its own chance comes from its own die, never from that of the world.
 */
import { SQUASH, STEP, toGround } from './sim/ground'
import { addMan } from './sim/man'
import { addThings } from './sim/things'
import { makeEye } from './sim/glass'
import { OWN, WELL, makeNear, regard } from './sim/near'
import { addWish, ashore, type Saved } from './sim/wish'
import { GRASP, LATE, lying, reaches } from './sim/friend'
import { LAST } from './sim/pool'
import { artAt, doorAt, rodOf, watery } from './sim/cave'
import { tallOf } from './sim/wheelie'
import { FLOOR } from './gems'
import { newWorld, put, step, type Event } from './sim/world'
import { makeFinger, type Found } from './finger'
export type Kind = 'quick' | 'slow' | 'clumsy' | 'wrong' | 'nothing' | 'keeps' | 'throws' | 'wins'
export const KINDS: Kind[] = ['quick', 'slow', 'clumsy', 'wrong', 'nothing', 'keeps', 'throws', 'wins']
const Z = 1.5
export const world = (seed = 1, from?: Saved | null, vw = 256, vh = 549) => {
  const w = newWorld(432, 775, seed), c = w.child, p = addThings(w), prof = addMan(w, 492, 665, -1.35), eye = makeEye(); eye.fit(vw, vh); if (from) put(w, ...ashore(from.x, from.y)); eye.step(STEP, c.X, c.Y * SQUASH, 0, 0); const k = addWish(w, p, prof, eye); if (from) k.reset(from)
  // The eye comes nearer and goes farther as it does on the page; the finger lands where that child sees a thing now.
  const near = makeNear(eye); let who: string | null = null, whoT = -9; near.fit(Z); const nears = () => { /* A new day has begun: nobody speaks yet. */ if (w.t < whoT) { who = null; whoT = -9 } near.step(STEP, { x: c.X, y: c.Y * SQUASH, v: Math.hypot(c.vx, c.vy) }, regard(k, p, prof, c, w.t - whoT < 4.2 ? who : null), { walks: Math.hypot(c.wx, c.wy) > 8 && c.sat <= 0, steers: f.steers(), holds: f.aims(w.t) || !!k.cave.knock || p.hands.some((h) => h.thing === 'leaves' || h.thing.startsWith('curl')) }) }
  let rodT = 0; const eyeZ = () => near.z, pip = p.fernip, look = (X: number, Y: number, up = 0): [number, number] => [(X - near.x) * Z * near.z, (Y * SQUASH - up - near.y) * Z * near.z]
  const there = (id: string): Found | null => { const t = p.of(id); if (t ? (t.by === 'feet' && !p.pullable(id)) || (t.by === 'prof' && k.row !== 'free') || (t.by === 'fernip' && !p.pullable('acorn')) : id === 'fernip' ? !pip.here || p.hat.by === 'feet' || pip.tumble > 0 || !(p.pullable('fernip') || k.hears()) : id !== 'prof' && !p.extra.has(id)) return null; const [X, Y] = p.at(id), held = !!p.grip(id) && (id === 'tree' || !!t?.light); if (rodOf(id)) k.cave.aim(X, Y, rodT); return { id, X, Y, light: !!t?.light || id === 'prof' || p.extra.has(id), close: held || p.pullable(id), held } }
  const near2 = (x: number, y: number): [number, number] => [near.x + x / Z / near.z, near.y + y / Z / near.z], pick = (x: number, y: number): Found | null => { let best: Found | null = null, b = 1; const near = (id: string, X: number, Y: number, up: number, reach: number, held = false) => { const [a, e] = look(X, Y, up), d = Math.hypot(a - x, e - y) / reach / reaches(id, lying(p, k.wanted()?.id), 1, 1)[0]; if (d < b) { b = d; const [gx, gy] = p.at(id); best = { id, X: gx, Y: gy, light: id === 'hat' || id === 'acorn' || id === 'button' || id === 'prof' || p.extra.has(id), close: held || p.pullable(id), held } } }
    for (const t of p.things) { if (!t.here || t.what === 'clock') continue; if (t.by === 'child' && t.light) { near(t.id, c.X, c.Y, 18, 26, true); continue } if (t.by === 'fernip' || t.by === 'both') { if (p.pullable('acorn')) near('acorn', pip.X, pip.Y, 9, 20); continue } if (t.by === 'feet') { if (p.pullable('hat')) near('hat', t.X, t.Y, 12, 27); continue } if (t.by === 'prof') { if (k.row === 'free') near('hat', prof.X, prof.Y, 60, 24); continue } near(t.id, t.X, t.Y, t.Z + 5, 26) }
    for (const [id, [X, Y, R]] of p.extra) { const rod = rodOf(id); if (rod) { const u = Math.min(rod[1], Math.max(rod[0], (look(X, Y)[1] - y) / Z / eyeZ())); const b0 = b; near(id, X, Y, u, 24); if (b < b0) k.cave.aim(X, Y, (rodT = u)); continue } if (id === 'mirror' || id === 'word' || id === 'pond') continue; { const q = id === 'wheelie' ? tallOf(k.pool.wheel) : null; if (q) { near(id, X, Y, Math.min(q[1], Math.max(q[0], (look(X, Y)[1] - y) / Z / eyeZ())), 28); continue } } { const u = near2(x, y), d = doorAt(id, ...u, R, Z * eyeZ()); if (d !== null && d < b) { b = d; const [gx, gy] = p.at(id); k.cave.aim(u[0], u[1] / SQUASH, 0); best = { id, X: gx, Y: gy, light: true, close: p.pullable(id), held: false } } } if (id === 'art') { const u = near2(x, y), q = artAt(...u), b0 = b; near(id, q[0], q[1] / SQUASH, 0, GRASP(id)[1]); if (b < b0) k.cave.aim(u[0], u[1] / SQUASH, 0); continue } if (id === 'tree' && p.grip('tree')) near('tree', c.X, c.Y, 16, 26, true); near(id, X, Y, GRASP(id)[0], GRASP(id)[1] + R, id === 'tree' && !!p.grip('tree')) }
    near('prof', prof.X, prof.Y, 26, 34); if (pip.here && p.hat.by !== 'feet' && !p.grip('fernip') && pip.tumble <= 0 && (p.pullable('fernip') || k.hears())) near('fernip', pip.X, pip.Y, 10, 27); { const u = near2(x, y); if (!best && p.extra.has('pond') && watery(...u)) { k.cave.aim(u[0], u[1] / SQUASH, 0); best = { id: 'pond', X: c.X, Y: c.Y, light: true, close: true, held: false } } } return best }
  const prey = () => { const hat = p.hat.by === 'feet'; if (!hat && !pip.here) return null; const [x, y] = look(pip.X, pip.Y, 10); return { x, y, X: pip.X, Y: pip.Y, hat, calm: hat ? false : k.row === 'acorn' && k.at === 'sit' ? false : pip.st === 'flop' || (p.acorn.by !== 'fernip' && pip.st !== 'race' && Math.hypot(pip.vx, pip.vy) < 40) } }
  const f = makeFinger(() => ({ me: look(c.X, c.Y, 9 + c.Z), self: [c.X, c.Y], v: [c.vx, c.vy], zoom: Z, scale: near.z, near: near.hers, at: (x, y) => toGround(near.x + x / Z / near.z, near.y + y / Z / near.z), prey: prey() }), { pick, slid: (x, y) => { for (const s of [0.12, 0.25, OWN.past]) { const q = OWN.past ? near.past(x, y, s) : null, e = q && pick(...q); /* Whoever aims beside a thing does not mean it: it has to have lain well under the finger. */ if (q && e && (s < 0.2 || e.id === k.wanted()?.id) && WELL.every(([a, b]) => pick(q[0] + a, q[1] + b)?.id === e.id)) return e } return null }, there, carry: () => p.carried()?.id ?? null })
  const tick = (): Event[] => { const wish = f.wish(w.t); k.finger = f.touches.size > 0; k.look = near.look.on ? near : null; k.glass = near; const E = step(w, wish); for (const e of E) { if (e.k === 'took') f.took(e.who!); if (e.k === 'slip') f.slipped(e.who!); if (e.k === 'spent') f.spend() } eye.step(STEP, c.X, c.Y * SQUASH, c.vx, c.vy * SQUASH); for (const e of E) if (e.k === 'words') { who = e.who!; whoT = w.t } nears(); return E }
  nears()
  return { w, c, p, prof, eye, near, k, f, tick, look, pip, VW: vw, VH: vh }
}
export type Play = ReturnType<typeof world>
/** Its hand: what it does next. Gives the function that is asked once in every step. */
export function child(g: Play, kind: Kind, seed: number) {
  const { w, c, p, k, f, look, pip } = g; let s = (seed * 48271 + 11) % 2147483647; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  let plan: { t: number; do: () => void }[] = [], next = 0.4 + r(), id = 1, row = k.row, since = 0, own = 0, away = 0, sits = 0; const at = (t: number, d: () => void) => plan.push({ t: w.t + t, do: d }), edge = (v: number, m: number) => Math.min(m - 6, Math.max(6, v)), W = g.VW * Z, H = g.VH * Z
  const press = (x: number, y: number, long: number) => { x = edge(x, W); y = edge(y, H); const n = id++; f.down(n, x, y, w.t); at(long, () => f.up(n, x, y, w.t)) }
  const push = (a: number, len: number, long: number) => { const n = id++, x = W * 0.5, y = H * 0.72; f.down(n, x, y, w.t, true); for (let i = 1; i <= 5; i++) at(i * 0.02, () => f.move(n, x + (Math.cos(a) * len * i) / 5, y + (Math.sin(a) * len * i) / 5, w.t)); at(long, () => f.up(n, 0, 0, w.t)) }
  const flick = (a: number) => { const n = id++, x = W * 0.5, y = H * 0.6; f.down(n, x, y, w.t, true); for (let i = 1; i <= 5; i++) at(i / 60, () => f.move(n, x + Math.cos(a) * i * 15, y + Math.sin(a) * i * 15, w.t)); at(0.1, () => f.up(n, x + Math.cos(a) * 75, y + Math.sin(a) * 75, w.t)) }
  const err: Record<Kind, number> = { quick: 5, slow: 8, clumsy: 24, wrong: 8, nothing: 8, keeps: 6, throws: 6, wins: 6 }, wait: Record<Kind, number> = { quick: 0.3, slow: 1.5, clumsy: 0.75, wrong: 0.6, nothing: 1.4, keeps: 0.5, throws: 0.5, wins: 0.4 }
  return () => {
    for (const q of [...plan]) if (w.t >= q.t - 1e-9) { plan.splice(plan.indexOf(q), 1); q.do() } if (k.row !== row) { row = k.row; since = w.t; away = kind === 'wrong' ? 3 + r() * 6 : 0; sits = 0 } if (w.t < next || plan.length) return
    const q = k.wanted(); next = w.t + wait[kind] * (0.6 + 0.8 * r()); if (!q || (kind === 'nothing' && w.t < 120)) return
    const [x, y] = look(q.X, q.Y, q.id === 'prof' ? 26 : 8), e = () => (r() + r() - 1) * err[kind] * Z, [mx, my] = look(c.X, c.Y, 9), to = Math.atan2(y - my, x - mx)
    const late = (LATE.includes(k.row) && k.row !== 'away') || LAST.includes(k.row)
    if (away > 0) { away -= 1.2; push(to + Math.PI + (r() - 0.5), 60, 1.1); next = w.t + 1.15; return } if (kind === 'wrong' && sits < 1) { sits = 1; next = w.t + 2.6; return }
    if (kind === 'clumsy' && r() < 0.3) { push(r() * 6.283, 20 + r() * 40, 0.4 + r()); return }
    const has = p.carried()?.id
    // It has run in behind the water while the story is outside: it looks about, and then it takes the way out.
    if (k.cave.inside && q.id === 'out') { press(...((g) => [g[0] + e(), g[1] + e()] as [number, number])(look(q.X, q.Y, 22)), 0.15); next = w.t + 1.6; return }
    // ---- from 1:15 on
    if (late) { const up = (id: string) => (id === 'stoneh' ? 4 : id === 'hat' ? p.hat.Z + 5 : id === 'prof' ? 26 : GRASP(id)[0]), [u, v] = look(q.X, q.Y, up(q.id))
      if (kind === 'keeps' && k.row === 'tree' && k.at === 'carry' && w.t - since < 25) { push(r() * 6.283, 30 + r() * 30, 0.8 + r()); return } if (kind === 'throws' && k.at !== 'carry' && own++ % 5 < 2) { flick(r() * 6.283); next = w.t + 1; return }
      // It does not know which curl it is; it sees one that sways wrongly, and now and then takes another. And whoever looks for the wrong hole finds a cork.
      if (k.row === 'find' && k.at === 'hid') { const miss = (kind === 'quick' ? 0.15 : 0.45) * Math.max(0, 1 - k.friend.tries * 0.3), L = k.friend.curls, z = r() < miss ? L[(r() * L.length) | 0] : L[k.friend.own], [a, b] = look(z.X, z.Y, 20); if (kind === 'wins' && w.t - since < 40) { /* It only runs about, and its shadow with it. */ press(a - 40 + e(), b + 6 + e(), 0.2); next = w.t + 1.4; return } press(a + e(), b + e(), 0.12 + r() * 0.3); next = w.t + 1.4; return }
      if (k.row === 'earth' && k.friend.hole?.open && !k.friend.hole.cork && r() < 0.25) { const [a, b] = look(k.friend.hole.X, k.friend.hole.Y, 3); press(a + e(), b + e(), 0.15); next = w.t + 1.2; return }
      if (k.row === 'leaves' && (kind === 'wins' || kind === 'quick' || kind === 'throws') && Math.hypot(q.X - c.X, q.Y - c.Y) < 40) { if (p.grip('leaves')) return; const n = id++, x = edge(u + e(), W), y = edge(v + e(), H), d = mx < u ? -1 : 1; f.down(n, x, y, w.t); for (let i = 1; i <= 30; i++) at(0.7 + i * 0.02, () => f.move(n, x + d * i * 1.6, y + i * 0.3, w.t)); at(2.6, () => f.up(n, 0, 0, w.t)); return }
      if (k.row === 'tree' && k.at === 'carry') { if (w.t - since < 4 + (seed % 5) * 2) { push(r() * 6.283, 55, 0.7 + r()); return } const [a, b] = look(c.X, c.Y, 16); if (seed & 1) { press(a, b, 0.12); next = w.t + 1.5 } else { const n = id++; f.down(n, a, b, w.t); for (let i = 1; i <= 12; i++) at(0.1 + i * 0.03, () => f.move(n, a, b + i * 3, w.t)); at(0.8, () => f.up(n, 0, 0, w.t)) } return }
      // The heap is too high. It tries this and that: the heap again, a crystal, now and then one that hangs; what glints is tried sooner.
      if (k.row === 'snore' && q.id === 'heap' && Math.hypot(q.X - c.X, q.Y - c.Y) < 150) { const V = k.cave, n = own++; if (n % 6 === 0 && kind !== 'quick') { press(u + e(), v + e(), 0.15); next = w.t + 1.5; return } const i = V.hint >= 0 && r() < 0.75 ? V.hint : (r() * 3) | 0, m = FLOOR[i], h = i === 0 && V.mark ? 36 : 6 + r() * (m.length - 12), [a, b] = look(2000 + m.x, m.y / SQUASH, h); press(a + e() * 0.6, b + e() * 0.6, r() < 0.3 ? 0.5 + r() * 2 : 0.12); next = w.t + (kind === 'quick' ? 1.8 : 2.6) * (0.7 + 0.8 * r()); return }
      press(u + e(), v + e(), kind === 'slow' ? 0.12 : 0.1 + r() * 0.4); next = w.t + 1.1 * (0.7 + r()); return }
    if (kind === 'keeps' && has === 'hat' && w.t - since < 25) { push(r() * 6.283, 30 + r() * 30, 0.8 + r()); return }
    if (kind === 'throws' && has && own++ % 5 < 3) { flick(r() * 6.283); next = w.t + 1; return }
    if (p.acorn.by === 'both') { if (kind === 'wins' && w.t - since < 60) push(Math.atan2((c.Y - pip.Y) * SQUASH, c.X - pip.X), 60, 0.5); else if (r() < 0.3) push(Math.atan2((c.Y - pip.Y) * SQUASH, c.X - pip.X), 40, 0.3); return }
    // Nobody comes to it into the brook. After a while it goes ashore, to where he sits and looks.
    if (has === 'acorn' && c.deep > 0 && !(kind === 'wins' && w.t - since < 60)) { const [a, b] = look(pip.X, pip.Y); press(a, b, 0.2); next = w.t + 2; return }
    if (has === 'acorn') { if (kind === 'wins' && w.t - since < 60) { push(r() * 6.283, 60, 1); return } if (pip.st === 'hope') { flick(r() * 6.283); next = w.t + 1 } else next = w.t + 1.5; return }
    if (q.id === 'prof' && k.row === 'free' && r() < 0.5) { press(x + 30 + e(), y + 60 + e(), 0.1 + r() * 0.5); next = w.t + 1; return }
    press(x + e(), y + e(), kind === 'slow' ? 0.12 : 0.1 + r() * (q.id === 'hat' ? 1.2 : 0.4)) }
}
