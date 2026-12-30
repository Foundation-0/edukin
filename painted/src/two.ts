/**
 * Two fingers hold the picture. This stands between the glass and finger.ts: it takes the fingers that mean the picture, and lets all others through.
 *   - When a second finger lands, whatever the first had begun is let go of, as if it had never been there (`lets`): a pinch moves nobody, throws nothing, and is no deed.
 *   - Only a thumb that has been steering for a while goes on: then the second one is the other thumb, which takes turns with it (finger.ts), until the two of them clearly pull at the picture.
 *   - From close by, where the player's own fingers have brought the picture, one finger that pulls moves the picture, too (`pull`): whoever has come near wants to look. A tap is a walk or a hand as ever.
 *   - When one of the two is lifted the other goes on holding the picture. It never becomes a walk. A third finger means nothing.
 * The mouse and the pen never pinch: they have the wheel. No clock in here: `t` in seconds.
 */
import type { Look, Spot } from './sim/look'
/** `thumb`: s of steering after which a second finger is the other thumb; `far`, `apart`: css px that finger has to go, and the two have to come nearer or farther, before it is a pinch after all; `wait`: s in which a finger on a thing says nothing yet, because a second one may be on its way; `undo`: s after the first touch in which the child is put back to where it stood. */
export const TWO = { thumb: 0.3, far: 10, apart: 20, wait: 0.07, undo: 0.2 }
interface One { id: number; x: number; y: number; x0: number; y0: number; t0: number }
export function makeTwo(look: Look, o: { /** the picture is about to be held: how it lies now */ begin(): void; /** a finger steers the child just now */ steers(): boolean; /** what the fingers have begun is let go of; `s`: how long ago the first one landed */ lets(s: number): void }) {
  const on = new Map<number, One>(); /** those that hold the picture */ let held: One[] = [], maybe: { d: number; from: number; id: number } | null = null
  const spot = (q: One): Spot => [q.x, q.y], gap = (a: One, b: One) => Math.hypot(a.x - b.x, a.y - b.y)
  const hold = () => look.grab(spot(held[0]), held[1] && spot(held[1])), take = (t: number) => { const [a, b] = [...on.values()].slice(-2); maybe = null; held = [a, b]; o.lets(t - Math.min(a.t0, b.t0)); o.begin(); hold() }
  return {
    /** A touch lands. True: it means the picture, and nobody else hears of it. */
    down(id: number, x: number, y: number, t: number): boolean { on.set(id, { id, x, y, x0: x, y0: y, t0: t }); if (held.length === 2) return true; if (held.length === 1) { held.push(on.get(id)!); hold(); return true }
      if (on.size < 2) return false; const [a, b] = [...on.values()].slice(-2); if (o.steers() && t - a.t0 > TWO.thumb) { maybe = { d: gap(a, b), from: t, id }; return false } take(t); return true },
    move(id: number, x: number, y: number, t: number): boolean { const q = on.get(id); if (!q) return false; q.x = x; q.y = y; if (maybe && on.size > 1) { const L = [...on.values()].slice(-2), b = on.get(maybe.id); if (b && Math.hypot(b.x - b.x0, b.y - b.y0) > TWO.far && Math.abs(gap(L[0], L[1]) - maybe.d) > TWO.apart) { take(t); return true } } if (!held.length) return false; if (held.includes(q)) look.pull(t, spot(held[0]), held[1] && spot(held[1])); return true },
    /** One finger alone pulls at the picture (finger.ts says when: from close by). It is let go of like the other two. */
    pull(id: number, x: number, y: number, t: number) { let q = on.get(id); if (!q) on.set(id, (q = { id, x, y, x0: x, y0: y, t0: t })); q.x = x; q.y = y; if (held.length) return; maybe = null; o.lets(t - q.t0); o.begin(); held = [q]; hold() },
    /** It is lifted, or the system has taken it away. */
    up(id: number, t: number): boolean { const q = on.get(id); if (!q) return false; on.delete(id); if (maybe && on.size < 2) maybe = null; if (!held.length) return false; if (!held.includes(q)) return true; if (held.length === 2) { look.free(t); held = held.filter((e) => e !== q); hold() } else { look.free(t); held = [] } return true },
    lost() { on.clear(); if (held.length) look.free(0); held = []; maybe = null },
    /** Fingers are on the glass. */ get size() { return on.size }, has: (id: number) => on.has(id) && held.length > 0 } }
/** So many times nearer for one turn of the wheel, or for one small part of a pinch on the pad of a computer. */
export const turned = (e: { deltaY: number; deltaMode: number; ctrlKey: boolean }): number => { const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), k = e.ctrlKey ? Math.max(-0.35, Math.min(0.35, d * 0.011)) : Math.max(-0.35, Math.min(0.35, d * 0.0019)); return Math.exp(-k) }
