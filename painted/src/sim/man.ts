/**
 * Professor A as a body of the same world as the child: he has a weight, legs that hold the ground, and nobody goes through him.
 *
 *   const him = addMan(w, x, y, yaw)      (x, y) in the picture; after addThings(), so that he feels what the things did in this step
 *
 * He walks when somebody sends him: `walk(X, Y, v)`, on the ground, and `rest()`. He goes round trunks, stones, the child and whatever lies there,
 * and stops before he would push anybody. With `yields` he also steps aside when somebody comes running at him. `wx, wy` is what his legs
 * wish just now, ground px/s; all else follows from it: he starts, brakes, is bumped and bumps by the same laws as the child.
 * The picture reads X, Y, `yaw` (his heading in the picture, as in acts.ts), `act` and `look`, and nothing else.
 */
import { STEP, kind, open, outward, rise, toGround } from './ground'
import { legs, type Legs } from './legs'
import { bump } from './things'
import { way, type Point } from './way'
import { type Body, type Event, type Part, type World } from './world'
export interface Man extends Body { yaw: number; wx: number; wy: number; /** What he does while he stands: a pose of acts.ts ('stand', 'show', 'kneel', 'wave', ...), and where he looks, on the ground. */ act: string; look: [number, number] | null; /** Where he goes, and how fast. */ to: { X: number; Y: number; v: number } | null; /** He makes room for whoever comes at him. */ yields: boolean; /** He sits on it: it does not push him, and he goes where it goes. */ on: Body | null; /** Somebody comes to HIM: then he stays where he is. */ meets: boolean; walk(X: number, Y: number, v: number): void; rest(): void; /** Again where he stood at the beginning. */ reset(): void }
/** He is heavier than the child and has more ground under his boots: whoever runs into him stumbles, and he gives a hand's breadth. */
export const HIM = { kg: 64, r: 8.5, planted: 4, tall: 60 }
const LEGS: Legs = { power: 1, top: 90, tau: 0.12 }
/** The child goes round him with so much room. */
const ROOM = 6
export function addMan(w: World, x: number, y: number, yaw: number): Man & Part {
  const [X0, Y0] = toGround(x, y), fresh = (): Pick<Man, 'X' | 'Y' | 'Z' | 'vx' | 'vy' | 'vz' | 'wx' | 'wy' | 'yaw' | 'act' | 'look' | 'to' | 'yields' | 'meets' | 'on'> => ({ X: X0, Y: Y0, Z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, yaw, act: 'stand', look: null, to: null, yields: false, meets: false, on: null }), c = w.child
  let path: Point[] = [], old = 0, side = 0, aside = 0, best = 1e9, held = 0 // s that he has come no nearer to where he goes
  const him: Man & Part = { id: 'prof', m: HIM.kg, r: HIM.r, fx: 0, fy: 0, own: true, ...fresh(), reset() { Object.assign(him, fresh()); path = []; old = side = aside = held = 0; best = 1e9 },
    walk(X, Y, v) { if (him.to && Math.hypot(him.to.X - X, him.to.Y - Y) < 6) { him.to.v = v; return } him.to = { X, Y, v }; old = 0; best = 1e9; held = 0 },
    rest() { him.to = null; him.wx = him.wy = 0 },
    // A place behind him was touched: the way goes round him, on the nearer side. A place where he stands himself: up to him.
    mind(_, wish) { feet(); if (!wish.goal || !c.goal) return; const P = c.goal.path; let ax = c.X, ay = c.Y; const R = him.r + c.r
      for (let i = 0; i < P.length; i++) { const [bx, by] = P[i], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, u = ((him.X - ax) * dx + (him.Y - ay) * dy) / l, off = ((him.X - ax) * dy - (him.Y - ay) * dx) / l
        if (Math.hypot(him.X - bx, him.Y - by) < R + 1) { if (i === P.length - 1) { // Whoever comes to him ends before him or beside him, and never behind his back.
          c.goal.stop = Math.max(c.goal.stop, R + 1); if (c.Y < him.Y - 5) { const s = c.X < him.X ? -1 : 1; for (const [x, y] of [[s, 0.2], [-s, 0.2], [s * 0.7, 0.75], [-s * 0.7, 0.75]]) { const X = him.X + x * (R + 12), Y = him.Y + y * (R + 12); if (open(X, Y) < 4) continue; P[i] = [X, Y]; c.goal.stop = 3; break } } } return }
        if (u > 0 && u < l && Math.abs(off) < R + 2) { const s = off < 0 ? -1 : 1, at = (k: number): [number, number] => [him.X - (dy / l) * k * (R + ROOM), him.Y + (dx / l) * k * (R + ROOM)]; const a = at(s), b = at(-s); P.splice(i, 0, open(...a) > 3 ? a : b); return } ax = bx; ay = by } },
    field() { const v = legs([him.vx, him.vy], [him.wx, him.wy], kind(him.X, him.Y), rise(him.X, him.Y), [him.fx / him.m, him.fy / him.m], LEGS, him.wx || him.wy ? 1 : HIM.planted).v; [him.vx, him.vy] = Math.hypot(...v) < 0.5 && !him.wx && !him.wy ? [0, 0] : v },
    bump(_, E: Event[]) { him.X += him.vx * STEP; him.Y += him.vy * STEP
      for (const b of w.bodies) { const t = b as Body & { here?: boolean; by?: string | null; light?: boolean }; if (b === him || b === him.on || (b.id === 'wheelie' && him.to) || t.here === false || (t.light && t.by) || Math.abs(b.X - him.X) > 48 || Math.abs(b.Y - him.Y) > 48 || b.Z > HIM.tall) continue
        const v = bump(w, b, him, 0.2, E); if (v > 14) E.push({ k: 'bump', X: (b.X + him.X) / 2, Y: (b.Y + him.Y) / 2, v, who: 'prof', by: b.id, of: 'fur', m: him.m }) }
      for (let i = 0; i < 3; i++) { const o = open(him.X, him.Y); if (o >= 0) break; const n = outward(him.X, him.Y), into = him.vx * n[0] + him.vy * n[1]; him.X += n[0] * (0.02 - o); him.Y += n[1] * (0.02 - o); if (into < 0) { him.vx -= into * n[0]; him.vy -= into * n[1] } } },
  }
  type Lying = Body & { here?: boolean; by?: string | null; light?: boolean; Z: number }
  /** What his legs wish: along the way, round everybody, and out of the way of whoever runs at him. */
  const feet = () => {
    const wants = him.to || him.yields; if (!wants) return; let x = 0, y = 0
    if (him.to) { const g = him.to; if (!old || (old % 40 === 0 && path.length > 1)) path = way(him.X, him.Y, g.X, g.Y); old++; while (path.length > 1 && Math.hypot(path[0][0] - him.X, path[0][1] - him.Y) < 8) path.shift()
      const [a, b] = path[0], d = Math.hypot(a - him.X, b - him.Y), v = path.length > 1 ? g.v : Math.min(g.v, d * 5); if (path.length === 1 && d < 3) { him.to = null; path = [] } else { x = ((a - him.X) / d) * v; y = ((b - him.Y) / d) * v } }
    // A stone in the narrow way, with the rock on the other side: he does not stand before it, his boot pushes it to where there is room.
    if (him.to) { const d = Math.hypot(him.to.X - him.X, him.to.Y - him.Y); if (d < best - 3) { best = d; held = 0 } else if ((held += STEP) > 1.2) { held = 0; best = d; const q = path[0], l = Math.hypot(q[0] - him.X, q[1] - him.Y) || 1, ux = (q[0] - him.X) / l, uy = (q[1] - him.Y) / l; let t: Lying | null = null, s = 34; for (const b of w.bodies as (Lying & { what?: string })[]) { if (!b.what || b.what === 'log' || b.here === false || b.by || b.Z > 0) continue; const x = b.X - him.X, y = b.Y - him.Y, e = Math.hypot(x, y); if (e < s && x * ux + y * uy > -4) { s = e; t = b } } if (t) { let n = [0, 0], o = -1e9; for (let i = 0; i < 12; i++) { const x = Math.cos(i * 0.5236), y = Math.sin(i * 0.5236), r = open(t.X + x * 20, t.Y + y * 20) - (x * ux + y * uy > 0.5 ? 12 : 0) - Math.max(0, 22 - Math.hypot(t.X + x * 20 - him.X, t.Y + y * 20 - him.Y)); if (r > o) { o = r; n = [x, y] } } t.vx = n[0] * 90; t.vy = n[1] * 90 } } }
    // Whoever comes running at him has the right of way: one step to the side on which he stands already.
    const dx = him.X - c.X, dy = him.Y - c.Y, d = Math.hypot(dx, dy) || 1, cv = Math.hypot(c.vx, c.vy), near = him.r + c.r
    if (him.yields && !him.meets && cv > 25 && d < 34 + cv * 0.45) { const on = (dx * c.vx + dy * c.vy) / (d * cv), off = (dx * c.vy - dy * c.vx) / cv; if (on > 0 && Math.abs(off) < near + 7) { const s = off < 0 ? -1 : 1, room = (k: number) => open(him.X + (c.vy / cv) * k * 14, him.Y - (c.vx / cv) * k * 14), k = room(s) > 6 || room(s) > room(-s) ? s : -s; aside = 0.25; side = k; x = (c.vy / cv) * k * 74; y = (-c.vx / cv) * k * 74 } }
    if (aside > 0) aside -= STEP
    let l = Math.hypot(x, y); if (l < 4) { him.wx = him.wy = 0; return }
    // Round whatever stands or lies before him, and never on anybody's toes.
    for (const b of w.bodies) { const t = b as Lying; if (b === him || t.here === false || (t.light && t.by) || t.Z > 30 || /* his own machine lets him by */ b.id === 'wheelie') continue; const ex = b.X - him.X, ey = b.Y - him.Y, e = Math.hypot(ex, ey) || 1, R = him.r + b.r + 3; if (e > R + 34) continue
      const on = (ex * x + ey * y) / (e * l), off = (ex * y - ey * x) / l; if (on < 0.15) continue; if (Math.abs(off) < R) { const s = off < 0 ? -1 : 1, k = Math.min(1, (R + 34 - e) / 30) * 1.4, nx = (-ey / e) * s, ny = (ex / e) * s; x += nx * l * k; y += ny * l * k; const q = Math.hypot(x, y) || 1; x *= l / q; y *= l / q }
      const into = (ex * x + ey * y) / e, most = Math.max(0, (e - R + 1.5) * 5); if (into > most) { x -= (ex / e) * (into - most); y -= (ey / e) * (into - most) } }
    l = Math.hypot(x, y); him.wx = x; him.wy = y; void side }
  w.bodies.push(him); w.parts.push(him); return him
}
