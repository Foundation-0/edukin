/**
 * The finer brush: what lies on the glass while the eye rests near is painted once more, finer, a small square at a time, and laid softly over the coarse picture.
 * Nothing in the painting is an enlarged picture then: every plant, tuft and stone is made of strokes, and the strokes are drawn anew (`fn` in lib.ts, `landPixels` in tile.ts).
 *
 *   const fine = makeCloser(post)              post: gives a job to the helper beside the page; false: there is none, and the page paints it itself, one square in a turn
 *   fine.at(f)                                 a canvas with f points to a step of the world is painted now: how fine the squares have to be (0: the coarse picture is fine enough)
 *   fine.land(g, x0, y0, x1, y1)               lays the finer ground over a piece of the picture
 *   brushes.lay                                every picture that is laid with put() or lay() asks here by itself
 *   fine.work(x, y, quiet)                     once in every turn: sends for what was missing, nearest to (x, y) first
 *   fine.got(message)                          what the helper sends back
 *
 *   fine.g, fine.view                          the canvas that is seen and the piece of it that is painted now
 *
 * ITS BOUND: `CLOSER.most` points in all, 4 bytes each; whoever was not looked at the longest goes first. Whoever has left the near sheets gives everything back after `CLOSER.keeps` s.
 */
import { brushes, canvas, clamp, type G, type Pic } from './lib'
import { closeBelow } from './belowpaint'
import { waterPic } from './water'
import { wheelPiece } from './wheelie/near/piece'
import { landHands, landPixels, makeBrush, makeStamps } from './tile'
import { design, grassPic } from './flora'
import { caveHands, cavePixels } from './inside'
import type { Kind } from './growth'
/** `side`: points of a square; `rim`: so many more on each side, so that no seam is seen; `most`: points kept in all (24 MB); `soft`: s in which a finer square comes; `keeps`: s for which they are kept when nobody looks closely any more; `out`: so many jobs are with the helper at once. */
export const CLOSER = { side: 256, rim: 1, most: 6.3e6, soft: 0.28, keeps: 4, out: 2 }
type Shown = ImageBitmap | HTMLCanvasElement
interface Cell { key: string; c: Shown | null; /** its corner in the space of its picture, and how wide and high it is there */ x: number; y: number; w: number; h: number; /** its side in points */ pw: number; ph: number; a: number; /** when it came, when it was last on the glass */ t: number; used: number; asked: boolean; p: Pic | null; /** another picture of the same round is there already */ late?: boolean; /** where on the picture it is wanted */ X: number; Y: number; from: string }
type Place = 'land' | 'cave' | 'dome' | 'mirror'
export interface Job { k: 'fine'; key: string; from: string; a: number; x: number; y: number; pw: number; ph: number }
const all = (it: Generator<unknown>) => { while (!it.next().done); }
let brushed = false, stamped = false
const strokes = () => { if (!brushed) { all(makeBrush()); brushed = true } }
/** The page has made its brush and its stamps by itself already. */
export const madeAlready = (brush: boolean) => { brushed = brush; stamped = true }
/** One square, painted by its strokes. `from`: 'land', 'cave', or the name of a plant and its lean. It runs beside the page as well as in it. */
export function paintCell(q: Omit<Job, 'k' | 'key'>, p: Pic | null = null): HTMLCanvasElement {
  const was = { dry: brushes.dry, at: brushes.at }, [k, m, i] = q.from.split(':'); brushes.dry = true; brushes.at = q.a; const c = canvas(q.pw, q.ph), g = c.getContext('2d') as unknown as G
  try {
    if (q.from === 'land' || q.from === 'cave') { strokes(); if (!stamped) { all(makeStamps()); stamped = true } const px = new Uint32Array(q.pw * q.pw); if (q.from === 'land') { all(landPixels(q.x, q.y, q.a, q.pw, px)); all(landHands(q.x, q.y, q.a, q.pw, c, px)) } else { all(cavePixels(q.x, q.y, q.a, q.pw, px)); all(caveHands(q.x, q.y, q.a, q.pw, c, px)) } }
    else if (k === 'dome' || k === 'patch' || k === 'mirror') { strokes(); closeBelow(k, q.x, q.y, q.a, q.pw, q.ph, c) }
    else if (k === 'wheel') g.putImageData(new ImageData(wheelPiece(+m, q.x, q.y, q.a, q.pw, q.ph) as Uint8ClampedArray<ArrayBuffer>, q.pw, q.ph), 0, 0)
    else { p ??= k === 'flora' ? design(m as Kind).pics[+i] : k === 'water' ? waterPic(m, +i) : grassPic(m as 'w', +i, +q.from.split(':')[3]); g.setTransform(q.a, 0, 0, q.a, -q.x * q.a, -q.y * q.a); g.lineCap = g.lineJoin = 'round'; p.fn!(g) }
  } finally { Object.assign(brushes, was) }
  return c
}
export function makeCloser(o: { post: (j: Job) => boolean; now: () => number }) {
  const cells = new Map<string, Cell>(), ids = new WeakMap<Pic, string>(), firsts = new WeakMap<Pic, number>(); let names = 0, level = 0, kept = 0, out = 0, since = 0, want: Cell[] = [], seenAt = -99
  const T = () => o.now() / 1000
  const drop = (q: Cell) => { cells.delete(q.key); if (q.c) { kept -= q.pw * q.ph; if ('close' in q.c) q.c.close(); q.c = null } }
  const ask = (key: string, make: () => Cell, X: number, Y: number): Cell => { let q = cells.get(key); if (!q) cells.set(key, (q = make())); q.used = T(); q.X = X; q.Y = Y; if (!q.c && !q.asked && !want.includes(q)) want.push(q); return q }
  /** How much of the finer square is there already, 0 to 1. */
  const here = (q: Cell): number => (q.c ? clamp((T() - q.t) / CLOSER.soft) : 0)
  const S = CLOSER.side, R = CLOSER.rim
  /** The point of the canvas where a corner of a cell lies, and whether any of it is on the piece that is painted now. */
  const sees = (g: G, x: number, y: number, w: number, h: number) => { const m = g.getTransform(), hx = (Math.abs(m.a * w) + Math.abs(m.c * h)) / 2, hy = (Math.abs(m.b * w) + Math.abs(m.d * h)) / 2, cx = m.a * (x + w / 2) + m.c * (y + h / 2) + m.e, cy = m.b * (x + w / 2) + m.d * (y + h / 2) + m.f, v = f.view; return cx + hx > v[0] && cx - hx < v[2] && cy + hy > v[1] && cy - hy < v[3] }
  const name = (p: Pic) => { let id = p.id ?? ids.get(p); if (!id) { ids.set(p, (id = 'p' + names++)); firsts.set(p, T()) } return id }
  const one = (p: Pic, a: number, X: number, Y: number) => { const m = R / a, key = `${name(p)}@${a}`; return ask(key, () => ({ key, c: null, x: p.x - m, y: p.y - m, w: Math.ceil((p.w + 2 * m) * a) / a, h: Math.ceil((p.h + 2 * m) * a) / a, pw: Math.ceil((p.w + 2 * m) * a), ph: Math.ceil((p.h + 2 * m) * a), a, t: 0, used: 0, asked: false, p, X, Y, from: p.id ?? '' }), X, Y) }
  const f = {
    /** the canvas that is seen, and the piece of it that is painted now, in its points: what lies beyond asks for nothing */ g: null as G | null, view: [0, 0, 1e9, 1e9] as [number, number, number, number],
    /** Lays a finer picture of something that the page itself has only as a piece of a sheet; how much of it is there already, 0 to 1: the rest is for the coarse one, and that has to lie there first (`under`). */
    lone(g: G, p: Pic, x: number, y: number, kx: number, ky: number, under: () => void, lean = 0) { if (g !== f.g || !sees(g, x + p.x * kx - 8, y + p.y * ky - 4, p.w * kx + 16, p.h * ky + 8)) { under(); return } const q = one(p, level, x, y), u = here(q); if (u < 1) under(); if (u > 0) { const o = g.globalAlpha; g.save(); g.globalAlpha = o * u; if (lean) g.transform(1, 0, -lean, 1, lean * y, 0); g.drawImage(q.c!, x + q.x * kx, y + q.y * ky, q.w * kx, q.h * ky); g.restore() } },
    at(points: number) { level = points >= 6.5 ? 8 : points >= 3.4 ? 4 : 0; brushes.at = level; if (level) seenAt = T() },
    get level() { return level }, stat: () => ({ level, cells: cells.size, MB: +((kept * 4) / 1048576).toFixed(1), open: want.length + out }), /** squares that are still to come */ open: () => want.length + out,
    /** The finer ground. The coarse one lies there already. */
    land(g: G, x0: number, y0: number, x1: number, y1: number, from: Place = 'land', [X0, Y0, X1, Y1] = [0, 0, 640, 1000]) { if (!level) return; const a = level, s = S / a, m = R / a; g.save()
      for (let j = Math.floor(Math.max(y0, Y0) / s); j * s < Math.min(y1, Y1); j++) for (let i = Math.floor(Math.max(x0, X0) / s); i * s < Math.min(x1, X1); i++) { const q = ask(`${from}${a}/${i}/${j}`, () => ({ key: `${from}${a}/${i}/${j}`, c: null, x: i * s - m, y: j * s - m, w: s + 2 * m, h: s + 2 * m, pw: S + 2 * R, ph: S + 2 * R, a, t: 0, used: 0, asked: false, p: null, X: 0, Y: 0, from }), (i + 0.5) * s, (j + 0.5) * s), u = here(q); if (u > 0) { g.globalAlpha = u; g.drawImage(q.c!, q.x, q.y, q.w, q.h) } }
      g.restore() },
    /** What goes to the helper or is painted here, and what is given back. */
    work(x: number, y: number, quiet: boolean) { const t = T(); if (!level && cells.size && t - seenAt > CLOSER.keeps) { for (const q of [...cells.values()]) if (!q.asked) drop(q); want = [] }
      if (!want.length) return; want = want.filter((q) => cells.get(q.key) === q && t - q.used < 0.5); const near = (q: Cell) => (/* Whoever is looked at comes before the grass round him, and the rest of his pictures after it. */ q.p?.round ? (q.late ? 999 : 0) : Math.hypot(q.X - x, q.Y - y) + (q.p ? 14 : 0)); want.sort((p, q) => near(p) - near(q))
      for (const q of kept > CLOSER.most ? [...cells.values()].filter((e) => e.c && t - e.used > 0.8).sort((p, e) => p.used - e.used) : []) { if (kept <= CLOSER.most) break; drop(q) }
      /* All that there is room for is on the glass: then it is fine enough. */ if (kept > CLOSER.most) { want = []; return }
      let helps = true; while (want.length && out < CLOSER.out) { const i = want.findIndex((q) => !q.p || q.p.id); if (i < 0) break; const q = want[i]; if (!o.post({ k: 'fine', key: q.key, from: q.from, a: q.a, x: q.x, y: q.y, pw: q.pw, ph: q.ph })) { helps = false; break } want.splice(i, 1); q.asked = true; out++; since = t }
      // What only the page knows how to paint is small: one or two of them in a turn, and none while a finger is busy.
      if (quiet) { const end = o.now() + 3; while (want.length && o.now() < end) { const i = helps ? want.findIndex((q) => q.p && !q.p.id) : 0; if (i < 0) break; const q = want.splice(i, 1)[0]; put1(q, paintCell(q, q.p)) } }
      if (out && t - since > 8) { out = 0; for (const q of cells.values()) q.asked = false } },
    got(m: { key: string; c: ImageBitmap }) { out = Math.max(0, out - 1); const q = cells.get(m.key); if (!q || q.c) { m.c.close(); return } q.asked = false; put1(q, m.c) },
    /** The helper has fallen: what it had to do is asked for once more. */ alone() { out = 0; for (const q of cells.values()) q.asked = false }, clear() { for (const q of [...cells.values()]) drop(q); want = [] },
  }
  const put1 = (q: Cell, c: Shown) => { q.c = c; q.t = T(); kept += q.pw * q.ph; if (kept > CLOSER.most * 1.15) for (const e of [...cells.values()].filter((e) => e.c && e !== q).sort((a, b) => a.used - b.used)) { drop(e); if (kept <= CLOSER.most) break } }
  /** What goes round is as fine as the glass only if all of it has room beside everything else that lies there: half of it would be worth nothing. */
  const room = (L: Pic[], a: number) => { let more = 0; for (const o of L) if (!cells.get(`${name(o)}@${a}`)?.c) more += o.w * o.h * a * a; return !more || kept + more < CLOSER.most * 0.85 }
  const tier = (p: Pic, L: Pic[]) => (level > 4 && p.best && room(L, p.best) ? p.best : Math.min(level, p.most ?? 99))
  brushes.round = (L) => { if (!level) return -1; const a = tier(L[0], L); let k = -1, t = 1e9, all = true; const Q = L.map((p) => one(p, a, 0, 0)); Q.forEach((q, i) => { if (!q.c || here(q) < 1) all = false; else if (q.t < t) { t = q.t; k = i } }); for (const q of Q) q.late = k >= 0; return all ? -1 : k }
  brushes.lay = (g, p, x, y, kx, ky) => { if (g !== f.g || !p.fn || (p.s ?? 2) >= Math.min(level, p.most ?? 99) * 0.75 || (p.s ?? 2) < 1.5) return false; const a = Math.min(level, p.most ?? 99), id = name(p); /* What is only there for a moment is not worth it. */ if (!p.id && T() - firsts.get(p)! < 0.3) return false; const whole = p.w * a <= 330 && p.h * a <= 330, s = S / a, m = R / a, nx = whole ? 1 : Math.ceil(p.w / s), ny = whole ? 1 : Math.ceil(p.h / s), X0 = x + p.x * kx, Y0 = y + p.y * ky, k = p.c.width / p.w, alpha = g.globalAlpha
    if (p.round) { const L = p.round(); if (!L || !sees(g, X0, Y0, p.w * kx, p.h * ky)) return false; const a = tier(p, L); let u = 1; for (const o of L) u = Math.min(u, here(one(o, a, x, y))); if (u <= 0) return false; const q = one(p, a, x, y); if (u < 1) g.drawImage(p.c, X0, Y0, p.w * kx, p.h * ky); g.globalAlpha = alpha * u; g.drawImage(q.c!, x + q.x * kx, y + q.y * ky, q.w * kx, q.h * ky); g.globalAlpha = alpha; return true }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const w = whole ? p.w : Math.min(s, p.w - i * s), h = whole ? p.h : Math.min(s, p.h - j * s), cx = X0 + i * s * kx, cy = Y0 + j * s * ky; if (!sees(g, cx, cy, w * kx, h * ky)) continue
      const key = `${id}@${a}/${i}/${j}`, q = ask(key, () => ({ key, c: null, x: p.x + i * s - m, y: p.y + j * s - m, w: Math.ceil((w + 2 * m) * a) / a, h: Math.ceil((h + 2 * m) * a) / a, pw: Math.ceil((w + 2 * m) * a), ph: Math.ceil((h + 2 * m) * a), a, t: 0, used: 0, asked: false, p, X: 0, Y: 0, from: p.id ?? '' }), cx + (w * kx) / 2, cy + (h * ky) / 2), u = here(q)
      // What one can see through must not lie on itself where two squares meet: they meet on whole points of the canvas. In a tree that leans they lie over each other a little.
      const t = g.getTransform(), sq = !whole && !t.b, X = (v: number) => (sq && !t.c ? (Math.round(v * t.a + t.e) - t.e) / t.a : v), Y = (v: number) => (sq ? (Math.round(v * t.d + t.f) - t.f) / t.d : v), ax = X(cx), ay = Y(cy), bx = X(cx + w * kx) + (sq && t.c && i < nx - 1 ? m * kx : 0), by = Y(cy + h * ky), lays = (c: Shown, s: number, x0: number, y0: number) => g.drawImage(c, ((ax - x) / kx - x0) * s, ((ay - y) / ky - y0) * s, ((bx - ax) / kx) * s, ((by - ay) / ky) * s, ax, ay, bx - ax, by - ay)
      if (u < 1) lays(p.c, k, p.x, p.y); if (u > 0) { g.globalAlpha = alpha * u; lays(q.c!, a, q.x, q.y); g.globalAlpha = alpha } }
    return true }
  brushes.whole = (p, most, asks = true) => { if (!level || !p.id) return null; const a = Math.min(most, level), q = asks ? one(p, a, 0, 0) : cells.get(`${name(p)}@${a}`); return q?.c && here(q) >= 1 ? { c: q.c, a: q.a } : null }
  return f
}
