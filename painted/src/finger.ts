/**
 * What a finger means. One rule: THE GROUND MOVES THE FEET, A THING IS A HAND, and where the finger lands decides until it lifts.
 * There is one way to run, and it needs no name:
 *   - Touch a place: the child sets off for it at once, and it gets there, however long or short the finger was down.
 *   - Go on with the finger, a thumb's width or less: the child runs the way it is pushed, seen from where the finger landed.
 *   - Let it lie for longer than a second: the child reaches the place and runs on towards the finger that it sees.
 *   - A pull that begins on the wall of a cave moves the picture (`wall`): no foot can go there. A touch there is a walk to the floor before it, as ever.
 *   - Touch Fernip: after him, as fast as the legs go, for as long as the finger is near him.
 * No page in here and no clock: the page says where and when (seconds), and asks once in every step what is wished.
 *
 *   down/move/up(id, x, y, t)   in css px on the glass
 *   wish(t)                     for world.step(); a goal is given once
 *   took(thing)                 the world says that the hand has got there
 *   down(…, wait)               so many s nobody hears of a hand on a thing: a second finger may still land, and then the picture was meant (two.ts). A finger lifted before that has touched it all the same.
 *   spend()                     it says that something has come loose: whatever finger pulled at it is done until it lifts
 *
 * A child taps twice, or six times, at one spot of the glass, and meanwhile the picture slides under its finger. What it meant is what the first touch hit: AGAIN.
 */
import { RUN, WALK } from './sim/legs'
import { SQUASH } from './sim/ground'
import type { Wish } from './sim/world'
/** How the glass lies on the world just now. */
export interface View { /** where the child is SEEN on the glass, css px */ me: [number, number]; /** and where it is, ground px */ self: [number, number]; /** its speed, ground px/s */ v: [number, number]; /** So many css px of a stroke are one step of the world for the hand. It stays the same however near the eye is: the same pull is as strong, the same throw goes as far. */ zoom: number; /** So many times nearer than `zoom` one sees everything just now. */ scale?: number; /** So much larger than a finger's reach grows with it does one see everything (1: just as large). */ large?: number; /** css px to a place in ground px */ at(x: number, y: number): [number, number]; /** The player has come close by hand: a finger that pulls moves the picture. */ near?: boolean; /** This place of the ground is a wall: a finger that pulls there moves the picture, too. */ wall?(X: number, Y: number): boolean; /** Fernip: on the glass and on the ground; `calm`: he rests, and nobody runs a resting fox over */ prey?: { x: number; y: number; X: number; Y: number; calm: boolean; /** The hat that has got feet: a finger that lies on it stays on it, wherever it runs. */ hat?: boolean } | null }
/** A thing under the finger: its name, where it lies (ground px), whether a tap takes it (light) or runs into it. */
export interface Found { id: string; X: number; Y: number; light: boolean; /** in arm's reach */ close: boolean; /** it is in the hand already */ held?: boolean }
const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The push, css px from the middle: under `still` it stands, up to `walk` it walks, from `run` it runs; a true circle on the glass. So far the middle lies behind the thumb at most: `trail`. */
export const PUSH = { still: 7, walk: 24, run: 50, trail: 56 }
/** A row of touches on one spot of the glass means one thing: `s` after a touch that hit a thing, a touch so `near` that one (css px) is on that thing too, wherever it is by then; and `row` s after the last finger that was really on it that is over. 0 only for the check. */
/** 0 only for the check: from close by the line runs ahead of the finger */
export const SLIDES = { under: 1 }
export const AGAIN = { s: 1, near: 44, row: 1.8 }
/** A finger that has gone less than this has only pointed at a place. */
export const MOVED = 12
/** s that a finger on the ground says nothing when one has come close by hand. */
export const CLOSE = 0.24
export const steer = (dx: number, dy: number): [number, number] => { const l = Math.hypot(dx, dy), x = dx, y = dy / SQUASH, d = Math.hypot(x, y) || 1, v = WALK * sm(PUSH.still, 12, l) + (RUN - WALK) * sm(PUSH.walk, PUSH.run, l); return [(x / d) * v, (y / d) * v] }
/** Towards a finger that lies still, seen from the child that one sees: it runs until it is nearly there. */
export const toward = (dx: number, dy: number): [number, number] => { const x = dx, y = dy / SQUASH, d = Math.hypot(x, y) || 1, v = RUN * sm(20, 52, d); return [(x / d) * v, (y / d) * v] }
/** A finger whose hand holds something: first only the arm goes with it; farther than the arm is long, the child walks that way and hauls it along. */
export const haul = (dx: number, dy: number): [number, number] => { const x = dx, y = dy / SQUASH, d = Math.hypot(x, y) || 1, v = WALK * sm(30, 44, d) + (RUN - WALK) * sm(54, 90, d); return [(x / d) * v, (y / d) * v] }
interface Touch { id: number; what: 'feet' | 'hand' | 'air' | 'spent'; x: number; y: number; x0: number; y0: number; t0: number; far: number; trace: [number, number, number][]
  /** It pushes, and from where. */ push: boolean; mx: number; my: number
  /** It points at a place: that place, whether the child has been told of it, when it shall be told, whether it runs on towards the finger, whether it has got there. */ place?: [number, number]; told: boolean; tell: number; on: boolean; past: boolean
  /** It is on Fernip. */ chase: boolean; found?: Found; /** where the finger was when the hand took hold */ gx?: number; gy?: number; /** the world has heard of it */ seen?: boolean; /** one more touch of a row of them */ again?: boolean; /** it has landed on a wall */ wall: boolean; /** before this moment the world does not hear of it, and what it will hear then */ wait: number; want?: Wish['goal'] }
export function makeFinger(view: () => View, o: { /** what lay under this place of the glass a moment ago, before the picture went on */ slid?: (x: number, y: number) => Found | null; /** this finger pulls at the picture, and from now on it is not one of these any more */ pull?: (id: number, x: number, y: number) => void; pick?: (x: number, y: number) => Found | null; /** a thing by its name, wherever it is now; null: there is nothing of it any more that a hand could want */ there?: (id: string) => Found | null; /** what light thing is in the hand */ carry?: () => string | null } = {}) {
  const on = new Map<number, Touch>(), keys = new Set<string>(); let goal: Wish['goal'] = null, flick: Wish['flick'], drop: string | undefined, press = false, grab = false, since = -1, pushed = -9, /** the thing that was touched last, and where on the glass and when */ hit: { id: string; x: number; y: number; t: number; t0: number; /** the ground that was under the finger then */ gx: number; gy: number } | null = null
  const feet = () => [...on.values()].find((t) => t.what === 'feet')
  /** How fast the finger goes just now, px/s, and how far it came in that time. */
  const speed = (f: Touch, t: number, ago: number): [number, number, number] => { const a = f.trace.find((q) => q[2] >= t - ago); if (!a || t <= a[2]) return [0, 0, 0]; return [(f.x - a[0]) / (t - a[2]), (f.y - a[1]) / (t - a[2]), Math.hypot(f.x - a[0], f.y - a[1])] }
  const thrown = (f: Touch, t: number): Wish['flick'] => { const id = f.what === 'hand' ? f.found!.id : o.carry?.(); if (!id) return undefined; const [vx, vy, d] = speed(f, t, 0.1), z = view().zoom; return d > 26 && Math.hypot(vx, vy) > (f.what === 'hand' ? 300 : 380) ? { thing: id, vx: vx / z, vy: vy / z / SQUASH } : undefined }
  /** From now on this finger pushes: the way (dx, dy) is what it says at this moment. */
  const pushes = (f: Touch, dx: number, dy: number) => { if (f.found) hit = null; f.what = 'feet'; f.push = true; f.chase = f.on = false; f.found = undefined; f.gx = f.gy = undefined; f.mx = f.x - dx; f.my = f.y - dy }
  /** The way the child runs just now, as a push on the glass. */
  const running = (): [number, number] => { const [a, b] = view().v, x = a, y = b * SQUASH, l = Math.hypot(x, y); return l < 40 ? [0, 0] : [(x / l) * PUSH.run, (y / l) * PUSH.run] }
  const point = (f: Touch) => { const [X, Y] = f.place!; f.told = true; goal = { X, Y } }
  const lift = (id: number, t: number, lost = false) => { const f = on.get(id); if (!f) return; on.delete(id); if (lost) return; if (f.want) { goal = f.want; f.want = null }
    if (f.what === 'hand') { const still = f.far < MOVED, q = f.found!; if (still && q.held) { /* The touch before this one wanted to have it: this one does not let it go. (The hat says so itself: SHUT in things.ts.) */ if (q.light && t - f.t0 < 0.8 && (!f.again || q.id === 'hat')) drop = q.id } else if (still && f.gx === undefined && !q.close && !q.light) goal = { X: q.X, Y: q.Y, thing: q.id, through: true }; /* So short a touch that no step of the world has seen it: it is meant all the same. */ else if (still && q.close && !f.seen && !lost) goal = { X: q.X, Y: q.Y, stop: 12, thing: q.id }; flick = thrown(f, t) ?? flick; return }
    if (f.what === 'air' || f.what === 'spent') return
    if (f.push) { flick = thrown(f, t) ?? flick; pushed = t } else if (f.chase) { const p = view().prey; if (p && t - f.t0 < 0.5) goal = { X: p.X, Y: p.Y, through: true } } else if (f.place && (!f.told || (f.on && !f.past))) point(f)
    // The other thumb is there already: it goes on with what this one did, and nobody stops.
    const g = [...on.values()].filter((q) => q.what === 'air').pop(); if (!g) return
    if (f.push) pushes(g, f.x - f.mx, f.y - f.my); else { const go = f.on || f.chase ? running() : null; if (go) pushes(g, ...go); else { g.what = 'feet'; g.told = true } } g.x0 = g.x; g.y0 = g.y; g.t0 = t; g.far = 0 }
  return {
    /** What is touched: for the picture (the two strokes round the thumb, the look of the child). */
    touches: on as ReadonlyMap<number, Touch>,
    /** `ground`: whatever lies there, the feet are meant (a finger that was down already when the page came back). */
    down(id: number, x: number, y: number, t: number, ground = false, wait = 0) { if ([...on.values()].filter((f) => f.what !== 'air' && f.what !== 'spent').length >= 2 || on.has(id)) return
      const V = view(), p = V.prey; let row = !ground && hit && t - hit.t < AGAIN.s && t - hit.t0 < AGAIN.row && Math.hypot(x - hit.x, y - hit.y) < AGAIN.near ? hit.id : null; let found = (!ground && (o.pick?.(x, y) || o.slid?.(x, y))) || null; const true1 = found?.id === row, t0 = hit?.t0 ?? t; if (row && !true1) { const q = o.there?.(row) ?? null, [ax, ay] = V.at(hit!.x, hit!.y)
        /* The finger has gone to something else that lies close by, and nothing has slid: then that is what it wants. */ if (q && found && Math.hypot(x - hit!.x, y - hit!.y) > 14 && Math.hypot(ax - hit!.gx, (ay - hit!.gy) * SQUASH) * V.zoom < 12) row = null; else found = q ?? found }
      /* It has got up and runs: then one is after it. Or it is there no more, and the hand has what it wanted: the last touches of the row send nobody away. */ const runs = !!row && !found && !!p && (row === 'hat' ? !!p.hat : row === 'fernip'), done = !!row && !found && !runs, what = found ? 'hand' : feet() ? 'air' : done ? 'spent' : 'feet', f: Touch = { id, what, x, y, x0: x, y0: y, t0: t, far: 0, trace: [[x, y, t]], push: false, mx: x, my: y, told: false, tell: t, on: false, past: false, chase: false, found: found ?? undefined, again: !!row, wall: !ground && !!o.pull && !!V.wall?.(...V.at(x, y)), wait: t + wait, ...(found?.held ? { gx: x, gy: y } : {}) }; /* A hand on the wall may be the beginning of a pull. */ if (f.wall && found && FIXED.test(found.id)) f.wait = Math.max(f.wait, t + CLOSE); on.set(id, f); if (row && hit && !true1) hit = { ...hit, t, t0 }; else if (found && !LOOSE.test(found.id)) { const [ax, ay] = V.at(x, y); hit = { id: found.id, x, y, t, t0: t, gx: ax, gy: ay } } else hit = null
      if (found) { if (!found.close) f.want = { X: found.X, Y: found.Y, stop: 12, thing: found.id }; if (t >= f.wait && f.want) { goal = f.want; f.want = null } return } if (what !== 'feet') return
      if (ground) { f.push = true; return } f.place = V.at(x, y); if (p && (runs || Math.hypot(p.x - x, p.y - y) / (V.large ?? 1) < 40)) { if (p.calm) { f.told = true; goal = { X: p.X, Y: p.Y, stop: 25 } } else f.chase = true }
      // Whoever pushed a moment ago has only lifted the thumb to push again: a tenth of a second to see which it is.
      if (t - pushed < 0.8) f.tell = t + 0.1
      // Close by it may be the picture that is meant: the child goes when the finger is lifted, or has lain there for a moment.
      if ((V.near || f.wall) && !f.told) f.tell = Math.max(f.tell, t + CLOSE) },
    move(id: number, x: number, y: number, t: number) { const f = on.get(id); if (!f) return; f.x = x; f.y = y; f.far = Math.max(f.far, Math.hypot(x - f.x0, y - f.y0)); f.trace.push([x, y, t]); if (f.trace.length > 24) f.trace.shift(); const gone = Math.hypot(x - f.x0, y - f.y0)
      // It touched a thing and goes on over the ground before the hand has got there: then the ground was meant. A far flower is let go sooner than a stone.
      if (f.what === 'hand' && f.gx === undefined && gone > (f.found!.id.startsWith('dand') && !f.found!.close ? MOVED : 34) && !feet()) { goal = null; f.want = null; if (f.wall) { o.pull!(id, x, y); return } pushes(f, x - f.x0, y - f.y0) }
      // What is painted or hangs on the wall has answered the touch already, and nobody can drag it about: whoever goes on pulling there wants to see more of the wall.
      if (f.what === 'hand' && f.wall && !f.seen && gone > 4 && FIXED.test(f.found!.id)) f.wait = Math.max(f.wait, t + CLOSE)
      if (f.what === 'hand' && f.wall && gone > 34 && FIXED.test(f.found!.id)) { goal = null; f.want = null; o.pull!(id, x, y); return }
      // However slowly it begins to pull, no step is taken before it is clear that it is the picture that is meant.
      if (f.what === 'feet' && !f.push && !f.told && gone > 2 && o.pull && (f.wall || view().near)) f.tell = Math.max(f.tell, t + CLOSE)
      // Close by, one finger that pulls moves the picture: whoever has come near wants to look. The ground still takes a tap, and a finger that lies there.
      if (f.what === 'feet' && !f.push && !f.on && gone > MOVED && o.pull && (f.wall || view().near)) { o.pull(id, x, y); return }
      // A push begins where the finger landed; but if the child is running to it already, a small turn of the finger is a small turn of the way.
      if (f.what === 'feet' && !f.push && !f.chase && gone > MOVED) { const [a, b] = t - f.t0 > 0.35 ? running() : [0, 0]; if (a || b) pushes(f, a + x - f.x0, b + y - f.y0); else pushes(f, x - f.x0, y - f.y0) }
      const dx = x - f.mx, dy = y - f.my, l = Math.hypot(dx, dy); if (f.push && l > PUSH.trail) { f.mx = x - (dx / l) * PUSH.trail; f.my = y - (dy / l) * PUSH.trail } },
    up(id: number, _x: number, _y: number, t: number) { lift(id, t) },
    /** The system has taken the finger away, or the page has lost the eye: nothing was meant by it. */
    lost(id?: number) { if (id !== undefined) lift(id, 0, true); else { on.clear(); hit = null; keys.clear(); goal = null; grab = press = false; flick = undefined; pushed = -9 } },
    /** The hand has closed round what this finger touches: from now on only the way of the finger counts. */
    took(thing: string) { for (const f of on.values()) if (f.found?.id === thing && f.gx === undefined) { f.gx = f.x; f.gy = f.y } },
    /** It was torn out of the hand: the finger moves the feet again. */
    slipped(thing: string) { for (const f of on.values()) if (f.what === 'hand' && f.found?.id === thing) { const busy = feet(); pushes(f, 0, 0); if (busy) f.what = 'air' } },
    /** Something has come loose that this hand pulled at. The finger that did it means nothing more until it has been lifted: its pull is not a run. */
    spend() { for (const f of on.values()) { f.what = 'spent'; f.push = f.chase = f.on = false; f.found = undefined; f.place = undefined } goal = null },
    /** A finger or a key moves the feet just now. A finger that only points at a place does not: that place is known already. */
    steers: () => keys.size > 0 || [...on.values()].some((f) => f.what === 'feet' && (f.push || f.on || f.chase)),
    /** A finger is on a thing, or was a moment ago: the picture lies as still under it as it can (near.ts). */
    aims: (t: number) => (!!hit && t - hit.t < AGAIN.s) || (AGAIN.s > 0 && [...on.values()].some((f) => f.what === 'hand' || (f.what === 'feet' && !f.push && !f.on && !f.chase))),
    key(k: string, isDown: boolean) { if (k === 'Space') { if (isDown) press = true; grab = isDown; return true } const d = KEYS[k]; if (!d) return false; if (isDown) keys.add(d); else keys.delete(d); return true },
    wish(t: number): Wish {
      const V = view()
      // It lay on the hat, and the hat has got up: now the finger is on something that runs.
      if (V.prey?.hat && !feet()) for (const q of on.values()) if (q.what === 'hand' && q.found?.id === 'hat' && q.gx === undefined && !q.found.close) { q.what = 'feet'; q.found = undefined; q.chase = true; break }
      const w: Wish = { way: [0, 0] }, f = feet(); for (const q of on.values()) if (q.want && t >= q.wait) { goal = q.want; q.want = null }
      if (f) {
        if (f.chase) { const p = V.prey; if (p && !p.calm && (Math.hypot(p.x - f.x, p.y - f.y) / (V.large ?? 1) < 64 || (p.hat && f.far < 20))) { const x = p.X - V.self[0], y = p.Y - V.self[1], l = Math.hypot(x, y) || 1; w.way = [(x / l) * RUN, (y / l) * RUN] } else { const [a, b] = running(); pushes(f, a, b) } }
        if (f.push) w.way = steer(f.x - f.mx, f.y - f.my)
        else if (!f.chase && f.place) { if (!f.told && t >= f.tell) point(f); const x = f.place[0] - V.self[0], y = f.place[1] - V.self[1], d = Math.hypot(x, y); if (d < 6 || (f.on && x * V.v[0] + y * V.v[1] < 0)) f.past = true; if (f.told && t - f.t0 > 1 && d < 34) f.on = true; if (f.on) w.way = toward(f.x - V.me[0], f.y - V.me[1]) } }
      else if (keys.size) { let x = 0, y = 0; for (const k of keys) { x += k === 'r' ? 1 : k === 'l' ? -1 : 0; y += k === 'd' ? 1 : k === 'u' ? -1 : 0 } const l = Math.hypot(x, y / SQUASH); if (since < 0) since = t; if (l) { const s = WALK + (RUN - WALK) * sm(0.1, 0.4, t - since); w.way = [(x / l) * s, (y / SQUASH / l) * s] } }
      else { const h = [...on.values()].find((q) => q.what === 'hand' && q.gx !== undefined); if (h) w.way = haul(h.x - h.gx!, h.y - h.gy!) }
      if (!keys.size) since = -1
      const z = V.zoom; for (const h of on.values()) if (h.what === 'hand' && t >= h.wait - 1e-6 && (h.seen = true)) { /* A hand that slides on a crystal: its bright line stays under the finger, however near one looks. */ const n = SLIDES.under && h.found!.id.startsWith('gem') ? V.scale ?? 1 : 1; (w.hold ??= []).push({ thing: h.found!.id, X: (h.x - (h.gx ?? h.x)) / z / n, Y: (h.y - (h.gy ?? h.y)) / z / n / SQUASH }) }
      // While a quick stroke is still being drawn the arm goes back already.
      const c = o.carry?.(); if (c) for (const h of on.values()) if ((h.what === 'feet' && h.push) || (h.what === 'hand' && h.found!.id === c)) { const [vx, vy, d] = speed(h, t, 0.07); if (d > 16 && Math.hypot(vx, vy) > 320) w.wind = { vx: vx / z, vy: vy / z / SQUASH } }
      if (press) { w.press = true; press = false } if (grab) w.grab = true; if (drop) { w.drop = drop; drop = undefined }
      if (goal) { w.goal = goal; goal = null } if (flick) { w.flick = flick; flick = undefined } return w
    },
  }
}
/** Flowers, reeds and what is touched only for the touch itself: each touch there is one by itself. */
const LOOSE = /^(dand|reed|mirror|word|art)/
/** What belongs to the wall of a cave. */
const FIXED = /^(art|hang|gate|out|up|heap|arch|stand|snails|mirror|bed)/
const KEYS: Record<string, string> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' }
