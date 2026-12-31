/**
 * Children who do not know where to touch. They have no idea of any wish: they see what is on the glass, and how large, and how near the middle, and what moves; and they touch that. For t-glance.ts.
 *   big     touches what is large and in the middle. What it has touched already draws it less, more so when nothing came of it.
 *   wrong   is drawn by everything else first, and hardly ever by what is wanted
 *   waits   stands there and looks on. Only when the picture itself moves to something, or somebody points at something, does it touch that; or, after a long while, anything at all
 * When the picture moves by itself while nobody does anything, one looks into the middle of it. That is all they know of the eye, and they do not know whether it was a glance.
 */
import { plants } from './growth'
import { CAVE, whereIs } from './regions'
import { FLOOR, HANG } from './gems'
import { SQUASH } from './sim/ground'
import type { Play } from './t-play'
export type Lost = 'big' | 'wrong' | 'waits'
export const LOST: Lost[] = ['big', 'wrong', 'waits']
/** So wide and so high it is in the picture, px, and so far over its foot one touches it. */
const LARGE: Record<string, [number, number, number]> = { prof: [26, 62, 26], fernip: [46, 30, 10], wheelie: [44, 86, 32], cobblet: [44, 38, 16], heap: [44, 62, 30], arch: [32, 56, 20], mouth: [48, 52, 26], out: [32, 40, 22], up: [32, 40, 14], gate: [50, 120, 50], art: [60, 40, 0], oak: [30, 40, 14], tree: [28, 34, 12], leaves: [28, 22, 8], stoneh: [30, 18, 5], hat: [28, 14, 6], acorn: [14, 12, 5], earth: [28, 10, 3], hole: [26, 9, 3], sown: [20, 8, 4], branch: [40, 26, 24], hollow: [40, 50, 20], mirror: [50, 20, 0], stand: [32, 38, 34], snails: [75, 29, 0], pond: [50, 20, 0] }
const GROWS: Record<string, [number, number]> = { old: [150, 150], oak: [100, 110], oak2: [100, 100], bent: [96, 88], pine: [84, 112], birch: [70, 108], lime: [80, 92], lime2: [72, 100], warm: [80, 92], spruce: [66, 106], spruce2: [54, 82], may: [56, 72], bush: [46, 27], bush2: [40, 23], rock: [46, 27], rock2: [36, 20], fern: [40, 19], reed: [20, 26], fox: [22, 36] }
interface Sight { id: string; x: number; y: number; w: number; h: number; ground: boolean }
export function lost(g: Play, kind: Lost, seed: number) {
  const { w, c, p, k, f, near, pip, prof } = g; let s = (seed * 48271 + 977) % 2147483647; for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const plan: { t: number; do: () => void }[] = [], had = new Map<string, number>(), at = (t: number, d: () => void) => plan.push({ t: w.t + t, do: d }), Z = 1.5, W = g.VW * Z, H = g.VH * Z, trail: [number, number, number, number, number][] = [], was = new Map<string, [number, number]>(); let next = w.t + 1 + r() * 1.5, n = 1, drawn = -99, told = -99, told1: [number, number] = [0, 0], idle = 0, quiet = 0, last = '', lastT = -9, bored = 26 + r() * 14
  /** What is on the glass, wherever a finger could go. */
  const sights = (): Sight[] => { const L: Sight[] = [], k1 = Z * near.z, put = (id: string, X: number, Y: number, Z0 = 0, q?: [number, number, number], ground = false) => { const [a, b, up] = q ?? LARGE[id.replace(/\d$/, '')] ?? [16, 14, 5], x = (X - near.x) * k1, y = (Y * SQUASH - Z0 - up - near.y) * k1; if (x > 6 && x < W - 6 && y > 6 && y < H - 6) L.push({ id, x, y, w: a * k1, h: b * k1, ground }) }
    for (const t of p.things) if (t.here && t.what !== 'clock' && (!t.by || t.by === 'feet')) put(t.id, t.X, t.Y, t.Z, t.id === 'hat' || t.id === 'acorn' || t.id === 'stoneh' ? undefined : [t.r * 2 + 4, t.r * 2, 4])
    for (const [id, [X, Y]] of p.extra) { if (id === 'word') continue; const m = id.startsWith('gem') ? FLOOR[+id[3]] : id.startsWith('hang') ? HANG[+id[4]] : null; put(id, X, Y, 0, m ? [18, m.length, m.length * 0.5] : id.startsWith('curl') ? [18, 26, 15] : undefined) }
    put('prof', prof.X, prof.Y); if (pip.here && p.hat.by !== 'feet') put('fernip', pip.X, pip.Y); if (!whereIs(c.X)) plants.forEach(([a, x, y], i) => { const q = GROWS[a]; if (q) put('plant' + i, x, y / SQUASH, 0, [q[0], q[1], 0], true) }); void CAVE; return L }
  const touch = (q: Sight) => { const m = Math.min(16, q.h * 0.3), x = Math.min(W - 5, Math.max(5, q.x + (r() + r() - 1) * m)), y = Math.min(H - 5, Math.max(5, q.y + (r() + r() - 1) * m)), i = n++, long = r() < 0.3; f.down(i, x, y, w.t); if (long) { const [mx, my] = g.look(c.X, c.Y, 9), l = Math.hypot(mx - x, my - y) || 1; for (let j = 1; j <= 12; j++) at(0.35 + j * 0.03, () => f.move(i, x + ((mx - x) / l) * j * 4, y + ((my - y) / l) * j * 4, w.t)); at(1 + r(), () => f.up(i, 0, 0, w.t)) } else at(0.08 + r() * 0.15, () => f.up(i, x, y, w.t)); last = q.id; lastT = w.t; had.set(q.id, (had.get(q.id) ?? 0) + 1) }
  /** What the world does is seen: an answer keeps it going, and whoever points at something is understood three times of four. */
  const sees = (E: readonly { k: string; X: number; Y: number; v: number; who?: string }[]) => { for (const e of E) { if (e.who === last && w.t - lastT < 3 && last) { had.set(last, (had.get(last) ?? 0) - 0.45); lastT = -9 } if (e.k === 'call' && r() < 0.6) { told = w.t; told1 = [e.X, e.Y] } } }
  return { sees, step: () => {
    for (const q of [...plan]) if (w.t >= q.t - 1e-9) { plan.splice(plan.indexOf(q), 1); q.do() }
    const v = Math.hypot(c.vx, c.vy); quiet = v < 14 && !plan.length && !f.touches.size ? quiet + 1 / 60 : 0; if (quiet) idle += 1 / 60
    // Does the picture move, although nobody has done anything?
    if (quiet > 0.2) { trail.push([w.t, Math.log(near.z), (c.X - near.x) / near.VW, (c.Y * SQUASH - near.y) / near.VH, 0]); if (trail.length > 50) trail.shift(); const a = trail[0], b = trail[trail.length - 1]; /* It catches the eye, and one waits a moment to see where it goes: three times of four. */ if (trail.length > 24 && Math.abs(b[1] - a[1]) + Math.hypot(b[2] - a[2], b[3] - a[3]) > 0.06) { trail.length = 0; if (r() < 0.75) { drawn = w.t; next = Math.max(next, w.t + 0.7 + r() * 0.8) } } } else trail.length = 0
    if (w.t < next || plan.length) return; next = w.t + 1.3 + r() * 2
    const L = sights(), want = k.wanted()?.id ?? '', looks = w.t - drawn < 4.5, shown = w.t - told < 4.5, marks = k as unknown as { breath?: { t: number } | null }, old = marks.breath !== undefined, V = k.cave as unknown as { hint: number; gleam?: unknown }
    if (kind === 'waits' && !looks && !shown && !(marks.breath && w.t - marks.breath.t < 4) && idle < bored) return; if (!L.length || (kind !== 'waits' && r() < 0.12)) { const a = r() * 6.283, i = n++; f.down(i, W * 0.5, H * 0.75, w.t, true); at(0.05, () => f.move(i, W * 0.5 + 60 * Math.cos(a), H * 0.75 + 60 * Math.sin(a), w.t)); at(0.8 + r(), () => f.up(i, 0, 0, w.t)); return }
    let best: Sight | null = null, bs = -1; for (const q of L) { const d = Math.hypot((q.x - W / 2) / W, (q.y - H * 0.48) / H), z0 = was.get(q.id), moves = z0 && Math.hypot(q.x - z0[0], q.y - z0[1]) > 22 && v < 14 && !looks; was.set(q.id, [q.x, q.y])
      let a = (Math.min(q.w, 90) * Math.min(q.h, 160)) ** 0.42 * (1.15 - Math.min(1, d * 1.7)) * 0.5 ** Math.max(0, had.get(q.id) ?? 0) * (0.45 + r()) * (q.ground ? 0.45 : 1) * (moves ? 1.6 : 1)
      { const e = q.id.startsWith('curl') ? k.friend.curls.find((z1) => z1.id === q.id) : null; if (e && w.t - e.shook < 1) a *= 2.5 /* one of them trembles */ }
      if (looks) a *= 0.15 + 5 * Math.exp(-((d / 0.17) ** 2)); if (shown) { const [x, y] = g.look(told1[0], told1[1], 8); a *= 0.4 + 5 * Math.exp(-((Math.hypot(q.x - x, q.y - y) / 45) ** 2)) }
      // What lay on the glass before this: a glow, a line of light, a star. Only the old page has them.
      if (old) { if (marks.breath && w.t - marks.breath.t < 4 && q.id === want) a *= 4; if (q.id === want && /^(hat|stoneh|oak)$/.test(q.id)) a *= 1.7; if (q.id === 'gem' + V.hint) a *= 2.5; if (q.id === 'gleam') a *= 2.5; if (q.id === 'cobblet' && k.row === 'quiet') a *= 1.5 } else if (q.id === 'gem' + V.hint) a *= 2.5
      if (kind === 'wrong' && q.id === want && !looks && !shown) a *= 0.12; if (a > bs) { bs = a; best = q } }
    if (best) { touch(best); idle = 0; bored = 8 + r() * 10; if (looks) drawn = r() < 0.5 ? drawn : -99 } } }
}
