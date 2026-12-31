/**
 * The glance. Nothing is written on the glass and nothing points: when a player does not go on, the eye goes a little nearer to what the open wish is about, rests there, and comes back, as a friend's glance would.
 * Here stands WHEN, HOW OFTEN and AT WHAT. How the picture moves then stands in near.ts, and there the laws of the eye that comes near are kept.
 *
 *   k.glance.waits(wish)     the keeper asks once in every step: so much of this step has been waited for nothing, s (`k.waited` is the sum of it)
 *   k.glance.due()           it is time: the eye looks. Before the calls: one thing guides at a time, first the eye, then somebody's body
 *   k.glance.on              it looks there now, or is on its way back
 *   k.glance.see()           for near.ts: what it looks at, and how much nearer; null: at nothing
 *   k.finger, k.calm         the page says whether a finger is on the glass, and whether less movement is wanted
 *
 * ITS LAWS
 *   - Everybody can find it alone first. Seconds alone do not count: only those in which somebody stands, wanders to and fro, or touches the same wrong things again and again.
 *     Whoever runs somewhere, comes nearer to it, has something in the hand, looks closely at something or tries out something new is not lost.
 *   - While something is shown or said the wait stands still.
 *   - A finger on the glass ends it at once, and it comes back softly. It asks for nothing and it holds nobody.
 *   - It looks at the next step only. Where there is a riddle it looks at the place of it and never at the answer: at all the ferns, at the crystals together.
 *   - Three times for one wish, each time a little nearer and longer, and then no more. Only when the child has gone into another place meanwhile it looks once more, at the way back.
 */
import { DEEP } from './pool'
import { CAVE, whereIs } from '../regions'
import { FLOOR } from '../gems'
import { SQUASH, STEP, kind, open as room } from './ground'
import type { Part } from './near'
import type { Play } from './things'
import type { Keeper, Row } from './wish'
import type { Wish, World } from './world'
/**
 * `early`, `middle`, `late`: s of waiting until the first, the second and the third glance of one wish. In between lie the calls (TALE.calls, and in the cave TALE.deep): eye, body, eye, body, eye, body.
 * `nearer`: so many times nearer than the eye is just then; `part`: how much of that in the middle of the day and in the cave; `rests`: s that it stays there; `comes`, `goes`: s until it is there, and until it is back; `quiet`: with less movement so much of it, and so much slower.
 * `try`: s in which a new touch is no waiting; `again`: so many touches of one wrong thing, or `many` wrong ones, and each of them counts for `each` s, as does every walk to somewhere on the ground after the first `walks` of them.
 * `still`: so long nobody must have done anything , and `seen` since the last touch: what that has set going is seen first; and so much lies between two of them, or between one and somebody's call.
 * `purpose`: whoever has got ahead by so much of the way of its last six seconds is running somewhere; with less than that it counts by half, and to and fro it counts whole.
 */
export const GLANCE = { early: [5.5, 21, 46], middle: [5.5, 19, 44], late: [9, 27, 56], nearer: [1.17, 1.21, 1.25], part: [1, 0.92, 0.85], rests: [1.8, 2.1, 2.4], comes: 1.5, goes: 1.5, quiet: 0.6, slower: 1.4, try: 2, again: 3, many: 3, each: 2, walks: 3, purpose: 0.72, still: 0.35, seen: 0.9, apart: 5, /** 0 only for the check: nobody guides with the eye */ on: 1, /** 0 only for the check: seconds alone count */ mind: 1, /** 0 only for the check: it looks at the answer */ riddle: 1, /** 0 only for the check: the way out is shown as soon as anything else */ finds: 1, /** 0 only for the check: it looks at the one who has drawn in, and not at the sand */ sand: 1, /** The hat hangs on its branch, small and quiet, and everybody only stands there: the eye goes so much nearer to it than elsewhere, and the wind plays with it in just that moment. 0..1 only for the check. */ hangs: 2.3 }
/** THE FIRST LOOK. When a new wish opens the eye goes along with what happens: it follows the hat to where that comes down, it looks at whoever begins to matter. That is no help and does not count: it comes no nearer, and only whoever does nothing just then sees it.
 * `s`: s that it stays there; `comes`: s until it is there; `ends`: so long after the beginning it is too late for it; `seen`: so long after a touch it does not set off: that finger may come again; `mid`: what lies so near the middle of the glass already (parts of it) needs none. 0 of `on` only for the check. */
export const FIRST = { on: 1, s: 1.3, comes: 1.1, ends: 5, seen: 0.7, mid: 0.17, /** 0 only for the check: it waits until the hat lies there */ flies: 1, /** 0 only for the check: whoever goes ahead is out of the picture before it looks */ leads: 1 }
const EARLY: Row[] = ['free', 'hat', 'bring', 'acorn', 'away'], DEEP1: Row[] = ['snore', 'wakes', 'quiet', 'gives']
/** 0 in the first minutes, 1 in the middle of the day, 2 in the cave. */
export const hour = (r: Row): 0 | 1 | 2 => (EARLY.includes(r) ? 0 : DEEP1.includes(r) ? 2 : 1)
/** What the eye looks at: one thing, or all that belongs to a riddle. */
export interface Aim { id: string; parts: Part[] }
export interface Glancing { /** so many times nearer */ k: number; parts: Part[]; /** only the first look at a new wish: what lies in the middle already needs none */ first?: boolean }
export interface Glance { on: boolean; /** The first look at a new wish: what it is at, and s since it began. */ first: { id: string; t: number; /** so many times nearer; none: it only goes along */ k?: number } | null; /** Somebody has shown once more what it is about: the eye goes there once, so many times nearer. */ again(k: number): void; /** the wish that this look was for last: nobody has to turn the picture there a second time */ saw: string; /** so many for this wish, and in the whole day */ n: number; all: number; /** s since it began */ t: number; /** at what */ id: string; waits(wish: Wish): number; due(): boolean; aim(): Aim | null; see(): Glancing | null; ends(): void; /** somebody has called: from here on it is waited anew */ called(): void; /** since the last of them or the last call it is long enough for the next one */ free(): boolean; reset(): void }
/** How wide, how high and how low the things are that are wanted, px of the picture. */
const SIZE: Record<string, [number, number, number]> = { prof: [13, 62, 4], fernip: [24, 30, 6], wheelie: [22, 86, 5], cobblet: [22, 38, 6], heap: [22, 62, 6], arch: [16, 56, 4], mouth: [24, 52, 6], out: [16, 40, 6], up: [16, 40, 6], oak: [12, 34, 4], tree: [15, 34, 5], leaves: [14, 22, 6], stoneh: [15, 18, 6], hat: [14, 12, 6], acorn: [9, 10, 5], earth: [14, 8, 6] }
export function makeGlance(w: World, p: Play, k: Keeper, shown: () => boolean): Glance {
  const c = w.child, H = p.hat; let trail: [number, number, number][] = [], hits = new Map<string, number>(), wrong = 0, calm = 0, /** what has been waited when the last of them was, or somebody called; and the one before that */ base = 0, before = 0, had = '', been = new Set<string>(), /** where it is: in the valley, in the cave, in the golden room */ place = whereIs(c.X), /** so often it was sent somewhere on the ground */ goes = 0, step = 0, /** a hand or a foot does something in this step; and so long nobody has done anything */ acts = false, still = 0, since = 0, looked = false, held = '', /** the wish that has been looked at, and how long it is open without that */ told = '', open = 0, /** it has been shown once more: so many times nearer */ asked = 0
  const thing = (id: string, X: number, Y: number, Z = 0): Part => { const [r, up, low] = SIZE[id] ?? [14, 20, 6]; return [X, Y * SQUASH - Z, r, up, low] }
  const g: Glance = { on: false, first: null, saw: '', n: 0, all: 0, t: 0, id: '',
    aim() { const q = k.wanted(); if (!q) return null; const F = k.friend
      if (GLANCE.riddle && q.id.startsWith('curl')) return { id: 'ferns', parts: F.curls.filter((e) => e.up > 0.3).map((e): Part => [e.X, e.Y * SQUASH, 9, 26, 3]) }
      if (GLANCE.riddle && q.id === 'heap' && k.row === 'snore') return { id: 'crystals', parts: FLOOR.map((m): Part => [CAVE + m.x, m.y, 9, m.length, 4]) }
      /* It has the little tree in its arms, and what is wanted now is a place for it: an open hole, if there is one to be seen. */ if (q.id === 'tree' && k.at === 'carry') { const o = F.hole?.open ? F.hole : F.plot?.open ? F.plot : null; if (o && Math.hypot(o.X - c.X, o.Y - c.Y) < 190) return { id: 'hole', parts: [thing('earth', o.X, o.Y)] } }
      /* It draws in, for the ground shouts. What helps is the soft sand between the two, and that is what one looks at. */ if (GLANCE.sand && k.row === 'quiet' && q.id === 'cobblet' && k.cave.tries > 0 && k.cave.trust < 2 && whereIs(c.X) === 2) { let b: [number, number] | null = null, m = 1e9; for (let X = -48; X <= 48; X += 12) for (let Y = -30; Y <= 42; Y += 12) { const x = c.X + X, y = c.Y + Y, e = Math.hypot(X, Y) + Math.hypot(x - q.X, y - q.Y) * 0.5; if (Math.hypot(X, Y) > 14 && kind(x, y) === 'sand' && room(x, y) > 6 && e < m) { m = e; b = [x, y] } } if (b) return { id: 'sand', parts: [[b[0], b[1] * SQUASH, 24, 8, 7], thing('cobblet', q.X, q.Y)] } }
      /* He stands there and points at something far away. Then the eye goes where he points, and not to him (`points` in wish.ts). */ if (q.id === 'prof' && k.pool.guides && !k.cave.inside && k.aims()) return { id: 'way', parts: [thing('prof', q.X, q.Y)] }
      return { id: q.id, parts: [thing(q.id, q.X, q.Y, q.id === 'hat' && H.by !== 'child' ? H.Z : 0)] } },
    see() { if (g.first) return { k: g.first.k ?? 1, parts: g.aim()?.parts ?? [], first: !g.first.k }; return g.on && g.t < length() && g.id !== 'way' ? { k: 1 + (GLANCE.nearer[Math.max(0, g.n - 1)] - 1) * (k.row === 'dry' ? GLANCE.hangs : 1) * GLANCE.part[hour(k.row)] * (k.calm ? GLANCE.quiet : 1), parts: g.aim()?.parts ?? [] } : null },
    ends() { if (!g.on || g.t >= length()) return; /* Somebody was quicker than the eye: that one counts for nothing, and it may look again a little later. */ if (g.t < comes() * 0.6) { g.n--; g.all--; k.waited = Math.max(0, k.waited - 3); base = before } g.t = length() },
    again(n) { told = ''; open = STEP; asked = n },
    called() { base = k.waited },
    free: () => !base || k.waited >= base + GLANCE.apart,
    due() { if (firsts()) return true; if (g.on) { g.t += STEP; if (acts || looks() || shown() || g.id !== (g.aim()?.id ?? '')) g.ends(); if (g.t > length() + GLANCE.goes * slow()) g.on = false; return true }
      if (!GLANCE.on || g.n >= plan().length || k.waited < Math.max(plan()[g.n], base ? base + GLANCE.apart : 0) || still < GLANCE.still || since < GLANCE.seen || calm > 0 || shown()) return false; const a = g.aim(); if (!a?.parts.length) return false; before = base; base = k.waited; g.on = true; g.t = 0; g.id = a.id; g.n++; g.all++; return true },
    reset() { place = whereIs(c.X); trail = []; hits.clear(); been.clear(); wrong = goes = calm = base = before = step = still = since = 0; acts = false; had = held = ''; looked = false; told = ''; open = asked = 0; Object.assign(g, { first: null, saw: '', on: false, n: 0, t: 0, id: '' }) },
    /* While it has the acorn and he hops about for it the two play, and he says with his whole body what he wants: that has time. */
    waits: (wish) => idles(wish) * (k.at === 'play' ? 0.15 : /* Whoever has found the cave long before it is wanted, or has a hand on something there, is not lost: the way out has time. */ GLANCE.finds && k.cave.inside && (k.cave.finds > 0 || !DEEP.includes(k.row)) && /^(out|up)$/.test(k.wanted()?.id ?? '') ? 0.35 : 1) }
  const idles = (wish: Wish): number => {
      const q = k.wanted(); step++; acts = k.finger || Math.hypot(wish.way[0], wish.way[1]) > 8 || !!(wish.goal || wish.hold?.length || wish.press || wish.flick || wish.drop || wish.grab || wish.wind); since = acts ? 0 : since + STEP; still = acts || Math.hypot(c.vx, c.vy) > 25 ? 0 : still + STEP
      // It has got on: something has happened in the row, or one more crystal shines. That somebody else shows the way now, because it has run off, is nothing of that kind.
      const now = k.at + k.cave.lit.length + k.friend.pulls; if (now !== had) { had = now; if (g.on) g.ends(); /* Only what has not been before is a step on: he moves too when the child has only run about. But whoever is after the hat gets on with every hop of it. */ if (!been.has(now) || k.at === 'fly') { been.add(now); hits.clear(); wrong = goes = 0; again() } }
      /* It has gone into another place, and the wish lies outside: that is another step, and the eye may look once more, after as long a wait as the first time. */ const at = whereIs(c.X); if (at !== place) { place = at; if (g.n >= plan().length) { g.n = plan().length - 1; base = k.waited + plan()[0] - GLANCE.apart } }
      if (!q) return 0; if (looks()) { looked = true; return 0 } if (looked) { looked = false; again() }
      if (step % 10 === 0) { trail.push([c.X, c.Y, Math.hypot(q.X - c.X, q.Y - c.Y)]); if (trail.length > 36) trail.shift() }
      // A hand on something: the first times it finds out what that does. Always the same, or one wrong thing after the other: it does not know.
      const id = wish.goal?.thing ?? wish.hold?.[0]?.thing ?? ''; let more = 0; if (id && (wish.goal?.thing || id !== held)) { const right = (id === q.id && !(id === 'heap' && k.row === 'snore')) || (k.row === 'snore' && /* what hangs and what is painted there tell about the crystals */ /^(gem|hang|art)/.test(id)), m = (hits.get(id) ?? 0) + 1; hits.set(id, m); if (!right) wrong++; if (right ? m < 7 : m < GLANCE.again && wrong < GLANCE.many) calm = GLANCE.try; else { calm = 0; more = GLANCE.each } } held = wish.hold?.[0]?.thing ?? ''; /* Once there and once there is a walk; again and again somewhere else is looking for something. */ if (wish.goal && !wish.goal.thing && ++goes > GLANCE.walks) more = GLANCE.each
      if (!GLANCE.mind) return STEP
      /* That somebody answers a wrong touch does not make it a right one. */ if (more) return more; if (shown()) return 0; if (calm > 0) { calm -= STEP; return 0 }
      /* What it only carries does not keep it from looking round; what a finger or a key holds and pulls at does. */ if (p.hands.some((h) => h.finger || h.key) || wish.hold?.length) return 0
      const cv = Math.hypot(c.vx, c.vy), wants = Math.hypot(wish.way[0], wish.way[1]) > 8 || !!c.goal; if (cv < 10 && !wants) return k.finger ? 0 : STEP
      // It runs. Where to? Nearer to it, or somewhere with purpose: then it needs nobody. To and fro: it is looking for something.
      const n = trail.length; if (n < 9) return 0; const L = trail.slice(-18); let way = 0; for (let i = 1; i < n; i++) way += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]); const far = Math.hypot(trail[n - 1][0] - trail[0][0], trail[n - 1][1] - trail[0][1]), comes1 = L[0][2] - trail[n - 1][2]
      if (comes1 > Math.max(24, Math.hypot(trail[n - 1][0] - L[0][0], trail[n - 1][1] - L[0][1]) * 0.5)) return 0; return way > 40 && far > way * GLANCE.purpose ? 0 : far > way * GLANCE.purpose * 0.6 ? STEP / 2 : STEP }
  /** Is the first look at this wish due, or is it going on? */
  const firsts = (): boolean => { const a = g.aim(), id = a ? `${k.row} ${a.id}` : ''; if (g.first) { g.first.t = /* as long as it flies, and until it lies there */ flies() ? Math.min(g.first.t + STEP, FIRST.comes) : g.first.t + STEP; if (acts || looks() || (shown() && !flies() && !leads()) || g.first.id !== id || g.first.t > FIRST.s + FIRST.comes * slow()) g.first = null; return true }
    if (!a || id === told || !FIRST.on || g.on) return false; if (told.split(' ')[0] !== k.row && !open) open = STEP; if ((shown() && !flies() && !leads()) || looks()) return false; open += STEP; if (open > FIRST.ends || (!asked && acts && Math.hypot(c.vx, c.vy) > 25)) { told = id; open = asked = 0; return false } if (still < 0.12 || since < FIRST.seen) return false
    told = id; open = 0; if (hour(k.row) > 1) return false; g.first = asked ? { id, t: 0, k: asked } : { id, t: 0 }; asked = 0; g.saw = id; return true }
  /** The last way, and he goes ahead on it: there he does not come and point first, so the eye goes with him at once, before he has walked out of the picture. */ const leads = () => FIRST.leads > 0 && k.pool.guides && !k.cave.inside && k.wanted()?.id === 'prof' && k.row === 'behind' && !k.aims()
  /** His hat flies, and he calls: that is just what the eye goes after. */ const flies = () => FIRST.flies > 0 && !k.cave.inside && k.row === 'hat' && (k.at === 'fly' || (k.at === 'lie' && k.t < 1)), looks = () => !!k.look, slow = () => (k.calm ? GLANCE.slower : 1), comes = () => GLANCE.comes * slow(), length = () => comes() + GLANCE.rests[Math.max(0, g.n - 1)], plan = () => [GLANCE.early, GLANCE.middle, GLANCE.late][hour(k.row)], /** the wait begins anew, after what has been already */ again = () => { k.waited = Math.min(k.waited, base) }
  return g }
