/**
 * How Fernip becomes a friend, as rules only: no picture, no clock, no chance. Steps of 1/60 s. It dares you, you find it, you give back what is its own, and it gives you half.
 *
 * WHO I AM: it shoots out from behind the stone, past the child's boots, for a seed. "MINE." It remembers everything, and has already forgotten where.
 * MY CHALLENGE: it hides best. But its tail is a fern and goes to the Sun: when the long shadow of the child lies on the tip, the tip stretches
 * into the light and drags Fernip along. Three pulls, and it is out. It buries its acorn, forgets where, and the child still knows.
 * MY YES: half of the little oak that somebody has put into its acorn is pushed over to the child. "OURS."
 *
 *   const f = fernip(saved)           // what the valley remembers of it (memory.ts): fernip 0 new, 1 has come out, 2 has its acorn back, 3 it has said yes
 *   f.tap(x, y)                       // true: the tap was for Fernip's story
 *   f.step(world)                     // once for each 1/60 s
 *   f.body                            // what it does now, for the one who moves and paints it
 *   f.news()                          // what has happened since the last call: words, a beetle, something to be saved
 */
import { shade, type Sun } from './sun'
export type Spot = [number, number]
export type Step =
  /** Who it is. */ | 'wait' | 'race' | 'sun' | 'mine0' | 'plant0' | 'name' | 'seek0' | 'back'
  /** What it dares. */ | 'dare' | 'hide' | 'out'
  | 'rest' | 'bury' | 'seen' | 'forgot' | 'wrong' | 'ask' | 'mine' | 'again' | 'bump' | 'leaves' | 'pull' | 'tree'
  /** Its yes, and the first thing together. */ | 'ours' | 'choose' | 'carry' | 'plant' | 'glad' | 'friend'
/** How far the whole place lies from where it was first drawn: Professor A's table stands there now. All numbers of the glade are of the old place. */
export const BY: Spot = [97, 177]
const at = (x: number, y: number): Spot => [x + BY[0], y + BY[1]]
/** Behind the big stone in the meadow, where his gust has left it. */
export const BEHIND: Spot = [489, 722]
/** Six real ferns; the seventh curl is Fernip. */
export const FERNS: Spot[] = [at(442, 612), at(487, 617), at(494, 638), at(462, 677), at(425, 664), at(408, 641)]
/** Where it hides when there is no shadow near. The second one stands by the path, where the shadow falls anyway. */
export const TUFTS: Spot[] = [at(465, 609), at(421, 621), at(444, 672), at(496, 662)]
/** The two bright leaves; the fresh patch; the wrong one; and where Fernip stands to dig at each. */
export const LEAVES = at(477, 646), PATCH = at(436, 640), WRONG = at(472, 624), AT_PATCH = at(444.7, 636.4), AT_WRONG = at(463.4, 620.4), AT_LEAVES = at(460, 639)
/** Where the child stands when the acorn is buried between its boots and Fernip's. */
export const AT_BOOTS = at(412, 641.5)
export const GLADE = at(453, 638)
/** The open grass between the curls: there one sees best what comes out. */
const MIDDLE = at(449, 640)
/** Which way it looks when it digs there: the earth lies `DIG` before it. */
const TO_PATCH = Math.PI - 0.74, TO_WRONG = 0.74
/** All that it says, letter by letter as in told.json, each once in a whole life. */
export const WORDS = {
  mine: 'MINE.', name: 'I\'m Fernip. I remember EVERYTHING.', dare: 'I hide best. Find me!', tail: 'TAIL! You told!', seen: 'You didn\'t see that.', mine2: 'MINE.', tree: 'Somebody put a TREE in it!', ours: 'OURS.', where: 'Where shall it live? You say.', oaks: 'Some forgotten acorns become oaks.',
} as const
type Word = keyof typeof WORDS
const BIT = Object.keys(WORDS) as Word[]
/** What is remembered of it. `told`: which of its lines have been read; `yours`: the first seed was blown by the child itself. */
export interface Saved { fernip: number; dared: boolean; pulls: number; told: number; yours: boolean; oak: boolean }
export type News =
  | { k: 'say'; text: string; /** Quietly. */ soft?: boolean } | { k: 'save'; step?: 0 | 1 | 2 | 3; dared?: boolean; pulls?: number; told?: number; yours?: boolean } | { k: 'oak'; x: number; y: number }
  /** One leap of its own, in so many seconds and so high. */
  | { k: 'leap'; x: number; y: number; secs: number; high: number }
  /** `wag`: the curl wiggles, though no wind blows. `drag`: the curl has pulled, and Fernip slides after it. `tug`: Fernip pulls at the two leaves itself. */
  | { k: 'beetle'; i: number } | { k: 'swing' } | { k: 'wag' } | { k: 'drag'; n: number; x: number; y: number } | { k: 'tug' } | { k: 'rustle' } | { k: 'sneeze' } | { k: 'soil'; x: number; y: number } | { k: 'grass'; x: number; y: number } | { k: 'thing'; what?: Thing; x: number; y: number }
  /** The child answers with its body: it jumps back, leans forward, holds a hand over its mouth, looks down. */ | { k: 'child'; act: 'start' | 'lean' | 'hush' | 'down'; secs: number }
  /** Fernip is somewhere else at once, where nobody sees it. A creak, as of a green stem; the breath that a pull drives out of it; two leaves that are no ears. */ | { k: 'place'; x: number; y: number } | { k: 'creak' } | { k: 'oof'; n: number } | { k: 'decoy'; x: number; y: number }
  /** The child itself: it looks at something, goes somewhere, bows down and pats, or holds both hands out. */
  | { k: 'look'; x: number; y: number } | { k: 'go'; x: number; y: number } | { k: 'pat'; secs: number } | { k: 'take'; secs: number }
export type Thing = 'button' | 'spoon' | 'bell' | 'cork'
const FOUND: Thing[] = ['spoon', 'bell', 'cork']
export interface World {
  hero: { x: number; y: number }
  /** Fernip as it really stands, and whether it is still on its way. */
  at: { x: number; y: number; busy: boolean }
  sun: Sun
  /** The child is not here, but in the cave, say. */
  away?: boolean
  /** The child is in the cave or below it: not only out of the picture. */
  cave?: boolean
  /** For how many seconds this line has really stood there to be read; without it the clock is asked. */
  stood?: (text: string) => number
  /** Grass on which one can dig, and not a path. A place just outside the picture, from which one runs in toward this one. */
  green?: (x: number, y: number) => boolean; edge?: (x: number, y: number) => Spot | null
  /** How often the child has blown seeds into the wind. */
  breaths?: number
  /** The finger is still down, and there. */
  finger?: Spot | null
  /** Whether one can stand there. */
  can?: (x: number, y: number) => boolean
  /** The nearest place to this one where something can grow and both can stand. */
  soil: (x: number, y: number) => Spot
}
export interface Body {
  /** Where it wants to be, and how fast it goes there. */
  to: Spot; v: number; act: string; mood: string; face: number
  /** What it looks at. */
  gaze: 'child' | 'boots' | 'seed' | 'sky' | 'under' | 'patch' | 'wrong' | 'leaves' | 'tree' | 'tail' | 'spot' | 'none'
  /** Seconds in its own dance of burying (plans/squirrel.ts), or none. */
  bury?: number
  /** Its hands are empty; or what is in them. `behind`: the seed, behind its back. */
  hold: 'nut' | 'none' | 'seed' | 'behind' | 'stone' | Thing | 'tree'
}
const near = (a: Spot | { x: number; y: number }, x: number, y: number) => { const p = Array.isArray(a) ? a : [a.x, a.y]; return Math.hypot(p[0] - x, p[1] - y) }
const DT = 1 / 60, soft = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v) }
/** So far away the child sees what happens; farther, and Fernip waits for it. */
const SEES = 175
/** So near to the stone one is noticed. */
const COMES = 110
/** The shadow has to lie on the tip for so long, all in all, and so dark, for one pull; and a pull is so long. */
export const PULL = { secs: 0.8, deep: 0.75, way: 15, lasts: 1.2, /** So long the curl only stretches, before the body comes after it. */ first: 0.42 }
/** So long it waits behind its stone for a child that is somewhere else. Then it goes there. */
const COMES_AFTER = 15
/** The tree is only given a place near the child; a finger farther away bids it walk. */
export const NEAR = 130
const GAP = 42
const fresh: Saved = { fernip: 0, dared: false, pulls: 0, told: 0, yours: false, oak: false }

export function fernip(known: Partial<Saved> = {}) {
  const was0: Saved = { ...fresh, ...known }, saved = was0.fernip
  let step: Step = saved >= 3 ? (was0.oak ? 'friend' : 'choose') : saved === 2 ? 'leaves' : saved === 1 ? 'rest' : was0.dared ? 'hide' : 'wait', t = 0, out: News[] = []
  /** Which lines have been read; which one stands there now, and since when. */
  let told = was0.told; const open: { w: Word; t: number }[] = [], since: Partial<Record<Word, number>> = {}
  /** The seed: from where to where it falls, and when it began. */
  let seed: { from: [number, number, number]; to: Spot; t: number; secs: number; down: boolean; own: boolean } | null = null, breaths = -1, lost = 0, own = was0.yours, heardT = 0
  /** What comes next when the child is back, after it had left in the middle. Leaps that are still to be made. */
  const read = (w: Word) => !!(told & (1 << BIT.indexOf(w)))
  let next: Step = read('name') ? 'dare' : read('mine') ? 'name' : 'race', leaps: [number, number, number, number][] = [], first: Spot | null = null, stone: Spot | null = null, waited = 0
  let pulls = Math.min(2, was0.pulls), dark = 0, pulling = 0, pullTo: Spot | null = null, flit = 0, since2 = 0, easy = false, touched = false, alone = 0, came = 0, outside = 0, coming = false, spot: Spot = [0, 0], yesAt = -1, feel = 0, sneezed = -9, led = 0, felt = 0, clock = 0
  let idle = 0, was: Spot = [0, 0], knew = false, dim = 0, tries = 0, dug = 0, pulled = 0, grip: Spot | null = null, said = '', place: Spot = [0, 0], junk: Thing = 'button', digAt: Spot = WRONG, seen: World | null = null, still0 = 0, found = false, peek = 0, aim: Spot | null = null
  const body: Body = { to: step === 'wait' ? BEHIND : step === 'choose' ? AT_LEAVES : saved ? AT_PATCH : TUFTS[was0.pulls ? 1 : 0], v: 60, act: 'sit', mood: 'open', face: 1.9, gaze: 'child', hold: 'none' }
  const go = (s: Step) => { step = s; t = 0; said = '' }
  const tell = (n: News) => { out.push(n) }
  const once = (key: string, after: number) => { if (t < after || said.includes('|' + key)) return false; said += '|' + key; return true }
  /** A line is said once in a life. If the page was closed before it could be read, it is said again. */
  const say = (w: Word, after = 0, low = false) => { if (!once(w, after) || (read(w) && w !== 'where')) return; if (!open.some((l) => l.w === w)) open.push({ w, t: 0 }); since[w] = 0; tell({ k: 'say', text: WORDS[w], ...(low ? { soft: true } : {}) }) }
  /** For how long a line has stood there. */
  const stood = (w: Word) => (seen?.stood ? seen.stood(WORDS[w]) : since[w] ?? 0)
  const act = (a: string, mood = 'open') => { body.act = a; body.mood = mood }
  /** Round to the child, but never quite away from the one who looks at the page. */
  const toward = (w: World) => { const d = w.hero.x - w.at.x; return Math.PI / 2 - Math.max(-0.95, Math.min(0.95, d / 46)) }
  const can = (w: World, x: number, y: number) => !w.can || w.can(x, y)
  const leap = (x: number, y: number, secs: number, high: number) => tell({ k: 'leap', x, y, secs, high })
  /** Beyond the child, seen from the stone, and rather before it than behind it: there the seed comes down. */
  const beyond = (w: World): Spot => {
    const h = w.hero, a = Math.atan2(h.y - BEHIND[1], h.x - BEHIND[0]), green = w.green ?? (() => true); let b: Spot = [h.x - 34, h.y + 8], bs = 1e9
    for (const r of [36, 42, 52]) for (let i = -5; i <= 5; i++) { const x = h.x + Math.cos(a + i * 0.3) * r, y = h.y + Math.sin(a + i * 0.3) * r * 0.62, c = Math.abs(i) * 2 + (y < h.y + 5 ? (h.y + 5 - y) * 1.1 : 0) + (Math.abs(x - h.x) < 27 ? 14 : 0) + (r - 36) * 0.6 + (green(x, y) ? 0 : 60); if (c < bs && can(w, x, y) && can(w, x - 9, y + 2)) { b = [x, y]; bs = c } } return b
  }
  /** Before the child, on this side of it, so near. */
  const before = (w: World, d = 31): Spot => { let b: Spot = [w.at.x, w.at.y], bs = 1e9; const s = Math.sign(w.at.x - w.hero.x) || -1; for (const [k, dy] of [[s, 9], [s, 5], [s, -3], [-s, 9], [-s, 4]]) { const x = w.hero.x + k * d, y = w.hero.y + dy, c = near(w.at, x, y) * 0.7 + (k === s ? 0 : 30) + (dy < 0 ? 12 : 0); if (c < bs && can(w, x, y)) { b = [x, y]; bs = c } } return b }
  /** Comes up to the child first, if that has gone on a little; the time stands still for as long, but not for ever. */
  const close = (w: World, d: number) => { if (w.at.busy) { t = Math.min(t, 0.02); return false } if (near(w.hero, w.at.x, w.at.y) < d + 20 || waited > 2) return true; waited++; const p = before(w, d); body.to = p; body.v = 112; tell({ k: 'leap', x: p[0], y: p[1], secs: 0.2 + near(w.at, ...p) / 200, high: 10 }); t = 0; return false }
  /** The darkest place in the long shadow of the child that is free; if there is none, the farthest tuft. */
  const hideout = (w: World): Spot => {
    let best: Spot | null = null, b = -1
    for (let h = 9; h <= 35; h += 2) { const x = w.hero.x + w.sun.kx * h, y = w.hero.y + w.sun.ky * h; if (Math.hypot((x - GLADE[0]) / 52, (y - GLADE[1]) / 34) > 1 || FERNS.some((f) => near(f, x, y) < 15) || near(LEAVES, x, y) < 17) continue; const d = near(w.at, x, y); if (d > 22 && d > b) { b = d; best = [x, y] } }
    if (!best) for (const [x, y] of TUFTS) { const d = near(w.at, x, y); if (d > b) { b = d; best = [x, y] } }
    return best!
  }
  /** Where the child has to stand so that its shadow lies on the tip. */
  const throwAt = (w: World, h = 20): Spot => [w.at.x - w.sun.kx * h, w.at.y - w.sun.ky * h]
  /** Sideways out of the shadow, rather to the side on which it lies already and into the open, and never upon a real fern. */
  const aside = (w: World): Spot => {
    const k = Math.hypot(w.sun.kx, w.sun.ky) || 1, ux = w.sun.kx / k, uy = w.sun.ky / k, side = -(w.at.x - w.hero.x) * uy + (w.at.y - w.hero.y) * ux >= 0 ? 1 : -1; let b: Spot = [w.at.x, w.at.y], bs = 1e9
    for (const s of [side, -side]) for (const q of [0, 0.5, -0.5]) { const a = Math.atan2(ux * s, -uy * s) + q * s, x = w.at.x + Math.cos(a) * PULL.way, y = w.at.y + Math.sin(a) * PULL.way, c = (s === side ? 0 : 4) + Math.abs(q) * 5 + 26 * shade(w.hero, w.sun, x, y, 4) + near(MIDDLE, x, y) * 0.5 + (FERNS.some((f) => near(f, x, y) < 12) ? 20 : 0) + (near(LEAVES, x, y) < 21 ? 20 : 0) + Math.max(0, Math.hypot((x - GLADE[0]) / 56, (y - GLADE[1]) / 38) - 1) * 90; if (c < bs && can(w, x, y)) { b = [x, y]; bs = c } }
    return b
  }
  /** Where the long shadow of the child falls: there it stands when it boasts, so that one sees what the shade does to its tail. */
  const shaded = (w: World): Spot => { for (const h of [13, 11, 15, 17]) { const x = w.hero.x + w.sun.kx * h, y = w.hero.y + w.sun.ky * h; if (Math.abs(w.sun.kx) > 0.6 && can(w, x, y)) return [x, y] } return before(w, 27) }
  /** After each pull it hides better, as it thinks: beside a clump, and then right behind the child, or behind the big stone. Never where the shade lies already. */
  const nextPlace = (w: World): Spot => {
    const free = (x: number, y: number, r = 34) => can(w, x, y) && near(w.at, x, y) > r && !FERNS.some((f) => near(f, x, y) < 12) && near(LEAVES, x, y) > 20 && shade(w.hero, w.sun, x, y, 4) < 0.2 && Math.hypot((x - GLADE[0]) / 60, (y - GLADE[1]) / 46) < 1
    const k = Math.hypot(w.sun.kx, w.sun.ky) || 1, ux = w.sun.kx / k, uy = w.sun.ky / k, reached = (x: number, y: number) => { const tx = x - w.sun.kx * 20, ty = y - w.sun.ky * 20; return can(w, tx, ty) && Math.hypot((tx - GLADE[0]) / 62, (ty - GLADE[1]) / 48) < 1 && !FERNS.some((f) => near(f, tx, ty + 14) < 9) }
    if (pulls >= 2) { for (const [a, b] of [[-24, 0], [-22, 9], [-22, -9], [-30, 0], [-14, 20], [-14, -20]]) { const x = w.hero.x + ux * a - uy * b, y = w.hero.y + uy * a + ux * b; if (free(x, y, 26) && reached(x, y)) return [x, y] } }
    let best: Spot | null = null, bs = 1e9; for (const [i, f] of FERNS.entries()) for (const [a, b] of [[14, 4], [-14, 4], [12, -7], [-12, -7]]) { const x = f[0] + a, y = f[1] + b; /* The child has to stand on the glade too, to reach it with its shade. */ if (!free(x, y) || !reached(x, y)) continue; const c = -near(w.at, x, y) + (near(w.hero, x, y) < 24 ? 40 : 0) + i * 0.1; if (c < bs) { bs = c; best = [x, y] } }
    return best ?? hideout(w)
  }
  /** Two leaves come up somewhere else, and are no ears. */
  const decoy = (w: World, to: Spot) => { let b: Spot | null = null, d = -1; for (const p of TUFTS) { const e = Math.min(near(p, ...to), near(p, w.at.x, w.at.y), near(p, w.hero.x, w.hero.y)); if (e > d) { d = e; b = p } } if (b && d > 20) tell({ k: 'decoy', x: b[0], y: b[1] }) }
  /** It must go somewhere else: a face comes up out of the grass, and then it runs, and all can see where. */
  const startle = (w: World, to?: Spot) => { if (w.at.busy || peek || pulling || flit) return; if (pulls) { tell({ k: 'rustle' }); tell({ k: 'wag' }); return } found = true; peek = 0.45; flee = to ?? null; tell({ k: 'rustle' }) }
  let flee: Spot | null = null, look = 0
  /** Whoever has tried for long needs less of it. */
  const need = () => (tries >= 8 ? PULL.secs * 0.55 : PULL.secs)
  const f = {
    body,
    /** Where the story is. */
    step_: () => step, get t() { return t }, get friend() { return step === 'friend' }, get hidden() { return step === 'hide' },
    /** It has not yet run down to its ferns: it sits behind the stone, or is with the child. */
    get early() { return ['wait', 'race', 'sun', 'mine0', 'plant0', 'name', 'seek0', 'back', 'dare'].includes(step) },
    get tries() { return tries }, get pulls() { return pulls }, get told() { return told }, get yours() { return own },
    /** 0 at ease to 1: how far the curl leans out of the shade. How near it is to the next pull. And that pull itself, 0 to 1. */
    get crane() { return dim }, get strain() { return Math.min(1, dark / need()) }, get drag() { return pulling > 0 ? 1 - pulling / PULL.lasts : 0 },
    /** The shade has just met the tip: it shivers at once. While it boasts its own tail does the same: how far it is drawn, 0 to 1; and where the finger has pointed. */
    get shiver() { return touched ? 1 : 0 }, get demo() { return step === 'dare' && !said.includes('off') ? soft((t - 1.15) / 0.9) * (1 - soft((t - 2.6) / 0.22)) : 0 }, get spot() { return spot }, get boast() { return step === 'dare' && !said.includes('off') },
    /** The seed in the air or on the ground: x, y, how high, how old. Where the first one was buried. The pebble that lies on nothing. */
    get seed() { if (!seed || ['mine0', 'plant0'].includes(step) || (step === 'sun' && t > 0.2)) return null; const s = seed, u = Math.min(1, s.t / s.secs), k = soft(u) * 0.55 + u * 0.45, h = s.from[2] * (1 - u) ** 1.15; return { x: s.from[0] + (s.to[0] - s.from[0]) * k + Math.sin(u * 9) * 5 * (1 - u), y: s.from[1] + (s.to[1] - s.from[1]) * k, h, t: s.t, down: s.down, to: s.to } },
    get first() { return first }, get stone() { return step === 'seek0' && t > 1.5 && t < 2.35 ? null : stone },
    /** How many wrong tries ago the clue was needed: 0 none, 1 it shows itself, 2 Fernip stares at it. */
    get help() { return tries >= 4 ? 2 : tries >= 2 ? 1 : 0 },
    /** The curl creeps out into the light by itself. */
    get creep() { return step === 'hide' && tries >= 4 },
    /** Fresh earth lies on the patch; the wrong hole is open; the two leaves still stand in the grass; how far they are drawn out. */
    get fresh() { return (step === 'bury' && t > 3.4) || (step === 'rest' && read('seen')) || ['seen', 'forgot', 'wrong', 'ask', 'mine', 'again', 'bump', 'leaves', 'pull', 'tree', 'ours', 'choose', 'carry', 'plant', 'glad'].includes(step) },
    get open() { return step === 'mine' && t > 0.9 ? 1 : 0 }, get rooted() { return !['tree', 'ours', 'choose', 'carry', 'plant', 'glad', 'friend'].includes(step) }, get pulled() { return pulled }, get grip() { return !!grip || !!aim }, get place() { return place },
    /** Half of the tree is pushed over to the child, 0 to 1. */
    get share() { return step === 'ours' ? soft((t - 3.05) / 0.7) : step === 'choose' ? 1 : 0 },
    /** It has said it, and it has been read. */ get agreed() { return yesAt >= 0 },
    /** Its face is up out of the grass, for less than half a second; it feels for its ears. Where the tree would stand if the finger went up now. */
    get peek() { return peek }, get feel() { return feel }, get aim() { return aim }, get coming() { return coming }, /** The child has been without it for so long already. */ lonely(s: number) { alone = Math.max(alone, s) },
    news() { const o = out; out = []; return o },
    /** The finger has touched the ground at x, y (`reach`: half as wide as a finger). */
    tap(x: number, y: number, reach = 17): boolean {
      const w = seen; if (step === 'friend' || !w || w.away) return false
      const me = Math.hypot(w.at.x - x, w.at.y - 15 - y) < reach + 5, glade = Math.hypot((x - GLADE[0]) / 60, (y - GLADE[1] + 8) / 46) < 1, far = near(w.hero, ...GLADE) > SEES * 0.75
      // Behind the stone it only turns its ears; and while it shows who it is one looks on, or walks as always.
      if (f.early) return me && step !== 'wait'
      if (step === 'hide') {
        let i = -2, b = reach + 3
        for (const [k, s] of [...FERNS, [w.at.x, w.at.y] as Spot].entries()) { const d = Math.hypot(s[0] - x, Math.max(0, Math.abs(s[1] - 14 - y) - 9)) - (k === FERNS.length ? 2 : 0); if (d < b) { b = d; i = k === FERNS.length ? -1 : k } }
        const leaves = Math.hypot(LEAVES[0] - x, LEAVES[1] - 7 - y); if (leaves < reach && leaves < b) i = -3
        // Beside a fern, and not on it: whoever wants to stand there goes there.
        if (i >= 0 && b > reach * 0.62) return false
        if (i === -2) return false
        // From far away one goes there first.
        if (far) return false
        tries++; since2++
        // Too clever? Then its own tail does not let it sit there: it goes to where the shade falls anyway.
        if (pulls && since2 > 9 && !pulling && !flit && !w.at.busy) { since2 = 0; flit = 0.5; easy = true }
        if (i >= 0) { tell({ k: 'beetle', i }); tell({ k: 'look', x: FERNS[i][0], y: FERNS[i][1] }); if (can(w, x, y)) tell({ k: 'go', x, y }) }
        // Its ears! They sit fast. And somewhere else a head comes up and makes sure of its own.
        else if (i === -3) { tell({ k: 'tug' }); if (!peek && !pulling && clock > felt) { feel = 1.5; felt = clock + 7 } } else if (tries < 8) startle(w)
        // Help counts tries, never seconds. First it goes to where the shadow falls anyway; then its tip creeps out by itself; then it must sneeze; and at last the child takes the few steps.
        if (tries === 2 && !pulls && i !== -1 && near(TUFTS[1], w.at.x, w.at.y) > 16 && !flit) startle(w, TUFTS[1])
        if (tries === 6) { sneezed = clock + 0.7 }
        if (tries >= 8 && clock > led) { led = clock + 2.4; const p = [20, 15, 26].map((h) => throwAt(w, h)).find((q) => can(w, ...q)); if (p) tell({ k: 'go', x: p[0], y: p[1] }) }
        return true
      }
      if (!me && !glade && step !== 'choose') return false
      if (step === 'ask') {
        if (w.at.busy || digAt !== WRONG) return true
        if (near(PATCH, x, y) < reach + 2 || (tries >= 4 && me) || tries >= 6) { tell({ k: 'look', x: PATCH[0], y: PATCH[1] }); tries = 0; go('mine'); return true }
        tries++; if (me) { t = Math.floor(t / 5) * 5 + 5; return true }
        digAt = [Math.max(420 + BY[0], Math.min(488 + BY[0], x)), Math.max(618 + BY[1], Math.min(662 + BY[1], y))]; junk = FOUND[dug++ % FOUND.length]; go('wrong'); return true
      }
      if (step === 'leaves') {
        if (near([LEAVES[0], LEAVES[1] - 6], x, y) < reach + 2 || (tries >= 4 && me) || tries >= 6) { tries = 0; grip = [x, y]; go('pull'); tell({ k: 'look', x: LEAVES[0], y: LEAVES[1] }); return true }
        tries++; if (!me) return false; t = Math.max(t, 2.5); return true
      }
      // Whoever points at the fresh earth too early has understood already; it is not forgotten.
      if (['seen', 'forgot', 'wrong'].includes(step) && near(PATCH, x, y) < reach) { knew = true; tell({ k: 'look', x: PATCH[0], y: PATCH[1] }); return true }
      // The finger shows the place, and may still move; the tree is set when it goes up.
      // Before the question has been read a tap only makes both look there. And far away is not here: then one walks.
      if (step === 'choose') {
        if (me) return true
        if (near(w.hero, x, y) > NEAR || near(w.hero, w.at.x, w.at.y) > NEAR) return false
        if (t < 0.5 || (since.where !== undefined && stood('where') < 1.8) || since.where === undefined) { spot = [x, y]; look = 1.4; tell({ k: 'look', x, y }); return true }
        const p = w.soil(x, y); if (near(w.hero, ...p) > NEAR + 45) return false; aim = p; return true
      }
      // In between, it is busy, and one looks on. On the way one may go as always.
      return me
    },
    step(w: World) {
      seen = w; clock += DT; look = Math.max(0, look - DT); for (const k in since) since[k as Word]! += DT
      for (let i = open.length - 1; i >= 0; i--) { const l = open[i]; l.t += DT; if ((w.stood ? w.stood(WORDS[l.w]) : l.t) > 1.2) { told |= 1 << BIT.indexOf(l.w); open.splice(i, 1); tell({ k: 'save', told }) } }
      const gap = near(w.hero, w.at.x, w.at.y), here = !w.away && gap < SEES, still = !w.at.busy; body.bury = undefined; if (step === 'friend') return
      const s = shade(w.hero, w.sun, w.at.x, w.at.y, 4), want = step !== 'hide' || w.away ? 0 : tries >= 4 ? Math.max(s, 0.85) : s; dim += (want - dim) * (want > dim ? 0.11 : 0.05)
      if (breaths < 0) breaths = w.breaths ?? 0
      if (seed && !seed.down && (seed.t += DT) >= seed.secs) { seed.down = true }
      if (step === 'hide') { hide(w, s, still); return }
      t += DT
      // Nobody stands on what is to be dug up: the child goes a few steps aside.
      idle = near(w.hero, ...was) < 0.05 ? idle + DT : 0; was = [w.hero.x, w.hero.y]
      if (idle > 0.5 && !w.away && !f.early && !['out', 'ours', 'choose', 'carry', 'plant', 'glad'].includes(step) && [PATCH, WRONG, LEAVES, AT_PATCH].some(([x, y]) => Math.abs(w.hero.x - x) < 17 && Math.abs(w.hero.y - y) < 12)) { idle = -2; tell({ k: 'go', x: AT_BOOTS[0], y: AT_BOOTS[1] }) }
      const home = (p: Spot, v = 60) => { body.to = p; body.v = v; return still && near(p, w.at.x, w.at.y) < 5 }
      // Whoever walks off in the middle walks off. It goes back behind its stone, and says no word about it.
      if (['sun', 'mine0', 'name', 'seek0', 'dare'].includes(step) && still && gap > COMES + 30 && !(step === 'dare' && t > 3.05)) { next = step === 'sun' ? 'mine0' : step; if (step === 'mine0' && read('mine')) next = 'plant0'; if (step === 'name' && read('name')) next = 'seek0'; body.hold = 'none'; go('back') }
      switch (step) {
        case 'wait': { // Two leaves over a stone, that turn like ears.
          body.hold = 'none'; body.to = BEHIND; body.v = 90; body.gaze = seed ? 'seed' : 'child'; const near1 = !w.away && near(w.hero, ...BEHIND) < COMES
          if (!still) { body.face = 2; act('stand'); break }
          // The child is somewhere else, and stays there. Then the seed comes down at its boots, wherever that is, and Fernip after it. In the cave it is let alone; as soon as it steps out it is found.
          outside = w.cave ? 0 : outside + DT; if (!near1) alone += DT; else if (idle > 3) alone = 0
          if (!near1 && !seed && outside > 0.7 && alone > (came > 2 ? 60 : COMES_AFTER) && (idle > 0.4 || alone > COMES_AFTER + 4)) {
            alone = 0; came++; coming = true; waited = 0; if (next === 'race') { const to = beyond(w), soon = outside < 6; /* Whoever has just stepped out of the cave may be in it again in a moment: then the seed is nearly down already. */ seed = { from: [to[0] - Math.sign(w.sun.kx || 1) * (soon ? 22 : 34), to[1] - 6, soon ? 44 : 84], to, t: 0, secs: soon ? 1.2 : 2.5, down: false, own: false }; heardT = 0; tell({ k: 'look', x: to[0], y: to[1] }); break }
            go('race'); leaps = []; break
          }
          if (seed?.down) heardT += DT; const e = heardT
          if (e > 0.75) { heardT = 0; waited = 0; if (near(w.hero, ...seed!.to) > 64 && lost < 2) { lost++; if (coming) { alone = COMES_AFTER - 2; came-- } coming = false; seed = null; t = 3; break } if (coming) { leaps = []; go('race'); break } const b: Spot = [w.hero.x + (BEHIND[0] > w.hero.x ? 6 : -6), w.hero.y + 11], a = seed!.to; leaps = near(w.hero, ...a) > 64 ? [[(BEHIND[0] + a[0]) / 2, (BEHIND[1] + a[1]) / 2 + 6, 0.36, 17], [a[0], a[1], 0.34, 13]] : [[(BEHIND[0] * 0.42 + b[0] * 0.58), (BEHIND[1] * 0.42 + b[1] * 0.58) + 2, 0.33, 17], [b[0], b[1], 0.27, 11], [a[0], a[1], 0.29, 10]]; go('race'); break }
          // It has seen it come down. Down with the head, and its rear end takes aim.
          if (e > 0.3) { act('poise'); body.face = 2.9; break } if (seed) { act(seed.t > 0.35 ? 'listen' : 'crouch', 'wonder'); body.face = seed.to[0] < BEHIND[0] ? 2.1 : 1; break }
          act('listen'); { const q = clock % 5.2; body.face = q < 1.5 ? toward(w) : q < 2.6 ? 0.75 : q < 3.9 ? 2.4 : 1.6 }
          if (!near1) { if (t > 3) t = 3; break }
          if (next !== 'race') { if (t > 1.4) { waited = 0; const p = before(w); leap((BEHIND[0] + p[0]) / 2, (BEHIND[1] + p[1]) / 2 + 5, 0.36, 16); leaps = [[p[0], p[1], 0.34, 12]]; go('race') } break }
          const blown = (w.breaths ?? 0) > breaths; breaths = w.breaths ?? 0
          if ((blown && t > 0.6) || t > 6) { if (blown && !own) { own = true; tell({ k: 'save', yours: true }) } const to = beyond(w); seed = { from: blown ? [w.hero.x + 8, w.hero.y, 26] : [to[0] - 34, to[1] - 6, 84], to, t: 0, secs: blown ? 2 : 2.7, down: false, own: blown }; if (w.sun.kx < 0 && !blown) seed.from[0] = to[0] + 34; heardT = 0; tell({ k: 'look', x: to[0], y: to[1] }) }
          break }
        case 'race': { // Past the boots, a hand's width, without a look at them.
          act('stand'); body.gaze = 'seed'
          // Into the cave it does not run after it. It is at the door when it comes out.
          if (coming && w.cave) { coming = false; seed = null; came--; alone = COMES_AFTER; leaps = []; go('wait'); break }
          if (coming) { // From outside the picture, as fast as it can, to the boots and past them.
            const a = seed?.to, p = before(w, 26), side = Math.sign(w.hero.x - (a ? a[0] : p[0])) || 1; if (once('in', 0)) { const e = w.edge?.(a ? a[0] + side * 40 : p[0], a ? a[1] + 8 : p[1]); if (e) tell({ k: 'place', x: e[0], y: e[1] }); body.to = a ? [w.hero.x + side * 9, w.hero.y + 11] : p; if (!can(w, ...body.to)) body.to = a ?? p; body.v = 150; break }
            if (t < 0.1 || (!still && t < 6)) break; coming = false; leaps = a ? [[a[0], a[1], 0.3, 11]] : [[p[0], p[1], 0.2, 7]]
          }
          if (!still) break; const l = leaps.shift(); if (l) { if (!leaps.length && next === 'race') tell({ k: 'child', act: 'start', secs: 0.95 }); body.to = [l[0], l[1]]; leap(...l); tell({ k: 'grass', x: w.at.x, y: w.at.y }); break }
          tell({ k: 'grass', x: w.at.x, y: w.at.y }); waited = 0; /* The first hole is somewhere quite different now: it does not run there and back for ever, but goes on. */ const s: Step = next === 'race' ? 'sun' : next === 'seek0' && first && near(w.hero, ...first) > COMES ? 'dare' : next; go(s); if (s === 'mine0') { body.hold = 'seed'; seed ??= { from: [0, 0, 0], to: [w.at.x, w.at.y], t: 9, secs: 1, down: true, own } } break }
        case 'sun': // Got it! Up with it, to the light. Its tail goes there too, by itself.
          if (once('lean', 0.45)) tell({ k: 'child', act: 'lean', secs: 1.7 }); body.face = w.sun.kx > 0 ? 2.25 : 0.9; body.gaze = t < 0.26 ? 'seed' : 'sky'; body.hold = t < 0.2 ? 'none' : 'seed'; if (t < 0.26) act('crouch'); else act('aloft', 'glad'); if (t > 1.75) go('mine0'); break
        case 'mine0': // Boots. Whose boots? The eyes go up. Oh. And away with it, behind its back.
          body.face = t < 0.3 ? body.face : toward(w); body.gaze = t < 0.72 ? 'boots' : 'child'; body.hold = t < 1.12 ? 'seed' : 'behind'; act(t < 1.12 ? 'aloft' : 'mine', t < 0.3 ? 'open' : t < 1.12 ? 'wonder' : 'shy'); if (t > 0.9 && !read('mine') && (w.cave || gap > 95)) t = 0.9; say('mine', 1.2); if (t > 3) { next = 'plant0'; go('plant0') } break
        case 'plant0': { // Hole, seed, pat pat pat. All of it at double speed, so that nobody sees it.
          act('stand'); body.hold = 'none'; body.gaze = 'none'; body.face = w.hero.x > w.at.x ? 2.35 : 0.8; const d: Spot = [w.at.x + Math.cos(body.face) * 11.7, w.at.y + Math.sin(body.face) * 5.3]
          body.bury = t < 0.12 ? 1.2 : t < 0.75 ? 1.52 + (t - 0.12) * 1.8 : t < 0.9 ? 2.72 : Math.min(4.19, 3.02 + (t - 0.9)); if (once('soil', 0.2) || once('soil2', 0.5)) tell({ k: 'soil', x: d[0], y: d[1] }); if (t > 0.85) first = d
          if (t > 2.05) { waited = 0; next = 'name'; go('name') } break }
        case 'name': // Right up to you, chin high.
          body.hold = 'none'; body.gaze = 'child'; body.face = toward(w); if (once('up', 0)) { const p = before(w, 31); body.to = p; body.v = 100; leap(p[0], p[1], 0.24 + near(w.at, ...p) / 220, 9); break } if (!still) { t = 0.01; break } if (!close(w, 31)) break
          if (t < 0.12) act('crouch'); else act('proud'); say('name', 0.42); if (t > 4.1) { waited = 0; next = 'seek0'; go('seek0') } break
        case 'seek0': { // And now a look at the seed. It was here. Or here.
          const q = first ?? (first = [w.at.x - 14, w.at.y + 3] as Spot), side = q[0] > w.at.x ? 1 : -1; body.hold = 'none'; body.gaze = 'none'
          if (once('up', 0.3)) { let p: Spot = [q[0] - 20, q[1] + 8]; for (const e of [[-20, 9], [18, 10], [-14, -8], [20, -6]]) if (can(w, q[0] + e[0], q[1] + e[1]) && near(w.hero, q[0] + e[0], q[1] + e[1]) > 20) { p = [q[0] + e[0], q[1] + e[1]]; break } body.to = p; body.v = 90; leap(p[0], p[1], 0.32, 9); break }
          if (t < 0.32) { act('listen'); body.face = side > 0 ? 0.7 : 2.4; break } if (!still) { t = 0.33; break } const s1 = w.at.x < w.hero.x ? 1 : -1; if (!stone) stone = [w.at.x + s1 * 13, w.at.y + 5]
          if (t < 1.25) { act('stand'); body.face = s1 > 0 ? 2.45 : 0.7; body.bury = 8.72 + Math.min(0.93, t - 0.33); if (once('soil', 0.45) || once('soil2', 0.85)) tell({ k: 'soil', x: w.at.x + Math.cos(body.face) * 11.7, y: w.at.y + Math.sin(body.face) * 5.3 }); if (once('kid', 0.6)) tell({ k: 'child', act: 'down', secs: 2.6 }); if (once('hole', 1.1)) tell({ k: 'thing', x: w.at.x + Math.cos(body.face) * 11.7 + 7, y: w.at.y + Math.sin(body.face) * 5.3 }) }
          // Not there. Under the pebble, then. Not there either.
          else { body.face = s1 > 0 ? 0.75 : 2.4; if (t < 1.5) act('crouch', 'wonder'); else if (t < 2.4) { act('aloft', 'wonder'); body.hold = 'stone'; body.gaze = 'under' } else { act('shrug', 'wonder'); body.gaze = t < 2.95 ? 'under' : 'child' } }
          if (once('drop', 2.4)) tell({ k: 'grass', x: stone[0], y: stone[1] }); if (t > 3.5) { waited = 0; next = 'dare'; go('dare') } break }
        case 'dare': // Nobody has seen that. It has something much better anyway.
          body.hold = 'none'; body.gaze = 'child'; if (!said.includes('off')) { // It stands in the child's own shade and does not mind. Its tail does: that goes to the Sun, and has to be fetched back.
            if (once('up', 0)) { const p = shaded(w); if (near(w.at, ...p) > 6) { body.to = p; body.v = 100; leap(p[0], p[1], 0.24 + near(w.at, ...p) / 220, 9) } break } if (!still) { t = Math.min(t, 0.02); break } if (!close(w, 27)) break
            body.face = toward(w); if (t < 0.32) act('listen'); else if (t < 2.25) act('peek'); else if (t < 2.62) { act('listen', 'wonder'); body.gaze = 'tail' } else if (t < 3.05) { act('crouch', 'shut'); body.gaze = 'tail' } else act('proud'); say('dare', 0.55); if (once('creak', 1.5)) tell({ k: 'creak' }); if (once('tug', 2.62)) tell({ k: 'wag' }); if (once('kid', 1.1)) tell({ k: 'child', act: 'hush', secs: 1.9 }) }
          if (t > 3.6 && t < 3.9) { act('poise'); body.face = GLADE[0] > w.at.x ? 0.5 : 2.6 }
          if (once('off', 3.9)) { tell({ k: 'save', dared: true }); tell({ k: 'grass', x: w.at.x, y: w.at.y }); body.to = TUFTS[0]; body.v = 122; break }
          if (said.includes('off')) { act('stand'); body.gaze = 'none'; if (still && near(TUFTS[0], w.at.x, w.at.y) < 5) { still0 = 2; tell({ k: 'rustle' }); go('hide') } else if (t > 12) { go('hide') } } break
        case 'back': act('stand'); body.gaze = 'none'; if (home(BEHIND, 96) || t > 9) { seed = null; lost = 0; alone = 0; go('wait') } break
        case 'out': { // On its belly in the bright Sun. Who was that? You!
          body.hold = 'none'; const face = w.sun.kx > 0 ? 1.78 : 1.36
          if (t < 0.5) { act('lie', 'shut'); body.gaze = 'none'; body.face = w.sun.kx > 0 ? 2.5 : 0.7 } else if (t < 1) { act('shake'); body.face = face } else if (t < 1.35) { act('listen', 'wonder'); body.gaze = 'none'; body.face = face }
          else if (t < 3.1) { act('scold'); body.gaze = 'none'; body.face = face } else { act(t < 3.5 ? 'listen' : 'sit', 'open'); body.face = toward(w); body.gaze = 'child' }
          if (t > 1.4 && !read('tail') && !here) t = 1.4; say('tail', 1.45); if (once('saved', 0.1)) tell({ k: 'save', step: 1 }); if (t > 5) go('rest'); break }
        case 'rest': // You find things. So it wants you close by.
          act(t < 0.8 ? 'listen' : 'sit'); body.gaze = 'child'; body.face = toward(w); if (!here) { t = 0; said = ''; break }
          if (once('come', 0.3) && near(w.hero, ...AT_BOOTS) > 12) tell({ k: 'go', x: AT_BOOTS[0], y: AT_BOOTS[1] }); if (t > 0.5 && home(AT_PATCH) && (near(w.hero, ...AT_BOOTS) < 16 || t > 5)) go(read('mine2') ? 'again' : read('seen') ? 'forgot' : 'bury'); break
        case 'bury': body.hold = 'nut'; act('stand'); body.face = TO_PATCH; body.gaze = 'none'; body.bury = 0.1 + t * 1.65; if (once('soil', 1.05) || once('soil2', 1.35)) tell({ k: 'soil', x: PATCH[0], y: PATCH[1] })
          if (t > 3.15) go('seen'); break
        case 'seen': // It looks left and right, and there you are.
          body.hold = 'none'; body.face = t < 0.55 ? 2.7 : t < 1.1 ? 0.5 : toward(w); body.gaze = t < 1.1 ? 'none' : 'child'; act(t < 1.1 ? 'listen' : 'mine', t < 1.1 ? 'open' : 'shy'); if (t > 1.3 && !read('seen') && !here) t = 1.3; say('seen', 1.35)
          if (t > 4.5 && here) go('forgot'); break
        case 'forgot': // Its hands are empty. Not here, not there.
          act('stand'); body.hold = 'none'; body.face = toward(w); body.gaze = 'none'; body.bury = Math.min(8.45, 5.42 + t * 1.75); if (t > 1.75) { digAt = WRONG; junk = 'button'; go('wrong') } break
        case 'wrong': { // It digs, with all its heart, in the wrong place.
          const side = digAt[0] > GLADE[0] - 4 ? 1 : -1, p: Spot = [digAt[0] - side * 8.6, digAt[1] - 3.6]; body.hold = 'none'; body.face = side > 0 ? TO_WRONG : TO_PATCH; body.gaze = 'none'; act('stand')
          if (!home(p, 74)) { t = Math.min(t, 0.05); break }
          if (once('kid', 0.3)) tell({ k: 'child', act: 'down', secs: 2.2 }); if (t < 0.75) { body.bury = 8.7 + Math.min(0.95, t * 1.35); if (once('soil', 0.2) || once('soil2', 0.5)) tell({ k: 'soil', x: digAt[0], y: digAt[1] }); break }
          // Held up. Looked at. Shown to you. Is this one good?
          body.hold = junk; body.face = Math.PI / 2 + side * -0.25; act(t < 1.4 ? 'hold' : 'give', 'wonder'); body.gaze = t < 1.3 ? 'none' : 'child'; if (t > 1.35) body.face = toward(w)
          if (t > 2.4) { tell({ k: 'thing', what: junk, x: digAt[0] + side * 7, y: digAt[1] + 1 }); digAt = WRONG; go('ask') } break }
        case 'ask': { // It has forgotten. You have not.
          body.hold = 'none'; const stare = tries >= 4; if (stare && !home([PATCH[0] + 14, PATCH[1] - 5])) { act('stand'); break }
          const look = stare && t % 3 < 1.6, q = t % 5; body.gaze = look ? 'patch' : 'child'; body.face = look ? TO_PATCH : toward(w); act(look ? 'sniff' : q < 3 ? 'shrug' : 'sit', 'wonder')
          if (knew && t > 1.3 && still) { knew = false; tries = 0; go('mine') } break }
        case 'mine':
          body.hold = t > 0.95 ? 'nut' : 'none'; body.face = TO_PATCH; body.gaze = 'none'; act('stand'); if (!home(AT_PATCH, 80)) { t = Math.min(t, 0.05); break }
          if (once('soil', 0.2)) tell({ k: 'soil', x: PATCH[0], y: PATCH[1] }); if (t < 1.75) body.bury = t < 1 ? 8.72 + Math.min(0.93, t) : 8.7 + t; if (t > 1.15) body.face = 2
          // The same word, and quite another one.
          if (t >= 1.75) { act('hug', t < 2.5 ? 'glad' : 'shy'); if (t > 2.5) { body.gaze = 'child'; body.face = toward(w) } } if (t > 1.9 && !read('mine2') && !here) t = 1.9; say('mine2', 1.95, true); if (t > 4) go('again'); break
        case 'again': // Into the ground with it once more, and patted down hard. Much too hard.
          body.hold = 'nut'; body.face = TO_PATCH; body.gaze = 'none'; act('stand'); if (!home(AT_PATCH)) { t = Math.min(t, 0.05); break } body.bury = t < 1.2 ? 1.15 + t * 2.4 : 3.1 + ((t - 1.2) % 1); if (t > 2.4) { body.hold = 'none'; go('bump') } break
        case 'bump': // It shuffles back, and its elbow has met something. What is that?
          body.hold = 'none'; home(AT_LEAVES, 34); act(t < 0.7 ? 'crouch' : 'listen', 'wonder'); body.face = t < 0.5 ? TO_PATCH : 0.55; body.gaze = 'leaves'; if (t > 1.9) { tell({ k: 'save', step: 2 }); go('leaves') } break
        case 'leaves': { // It looks at them, tugs at them, and looks at you.
          body.hold = 'none'; if (!home(tries >= 4 ? [LEAVES[0] - 12, LEAVES[1] - 5] : AT_LEAVES)) break; const at = t % 6; body.gaze = at < 3 ? 'leaves' : 'child'; body.face = at < 3 ? 0.55 : toward(w); act(at < 1.2 ? 'sniff' : at < 2.3 ? 'listen' : at < 3 ? 'crouch' : 'shrug', 'wonder')
          if (at > 2.4 && at < 2.4 + DT && here) tell({ k: 'tug' }); break }
        case 'pull': { // Drawn out by the finger; a tap is enough, then it comes by itself.
          act('crouch', 'wonder'); body.gaze = 'leaves'; body.face = 0.55; const up = w.finger && grip ? Math.max(0, grip[1] - w.finger[1]) / 22 : 0; if (!w.finger) grip = null
          pulled = Math.max(pulled, Math.min(1, Math.max(up, grip ? 0.35 * Math.min(1, t * 2) : pulled + DT * 2.4))); if (t > 2.6) pulled = Math.min(1, pulled + DT * 2.4); if (pulled >= 1) { tell({ k: 'soil', x: LEAVES[0], y: LEAVES[1] }); grip = null; go('tree') } break }
        case 'tree': // At arm's length, as one holds something that may bite.
          body.hold = 'tree'; body.gaze = t < 2.8 ? 'none' : 'child'; body.face = t < 0.4 ? 1.05 : t < 2.8 ? 2.2 : toward(w); act(t < 0.4 ? 'crouch' : 'give', 'wonder'); if (t > 0.85 && !read('tree') && !here) t = 0.85; say('tree', 0.9); if (t > 4.4 && here) { waited = 0; go('ours') } break
        case 'ours': { // Tight in both arms. Its mouth is already saying MINE. It stops. It looks at you.
          body.hold = 'tree'; if (once('come', 0)) { const q = [[-33, 3], [-33, -3], [33, 4]].map(([x, y]) => [w.at.x + x, w.at.y + y] as Spot).filter((p) => can(w, ...p)).sort((a, b) => near(w.hero, ...a) - near(w.hero, ...b))[0]; if (q && gap > 37 || gap < 27) tell({ k: 'go', x: (q ?? [w.at.x - 33, 0])[0], y: (q ?? [0, w.at.y + 4])[1] }) }
          // It is said to somebody. As long as nobody is there it stands and holds it; and when the child stands about a little farther off, it comes with it.
          const with1 = gap < GAP && !w.away && !w.cave; if (yesAt < 0 && t > 1.1 && !with1) { t = 1.1; said = '|come'; if (here && idle > 1.2 && still && gap > GAP) { const p = before(w, 33); body.to = p; body.v = 60 } if (!still) { act('stand'); body.gaze = 'child'; break } }
          // The mouth is open for the old word already. It looks at the tree. It looks at you. And then its arms go out by themselves.
          body.face = t < 1.5 ? 2.1 : toward(w); body.gaze = t < 1.5 ? 'none' : t < 2.05 ? 'child' : t < 2.55 ? 'tree' : 'child'; if (t < 1.5) act('hug', 'glad'); else if (t < 3.05) act('hug', 'wonder'); else act('give', t < 4 ? 'open' : 'glad')
          if (once('take', 3.05)) { tell({ k: 'look', x: w.at.x, y: w.at.y - 8 }); tell({ k: 'take', secs: 7 }) } if (once('yes', 3.95)) say('ours', 3.95)
          // It counts when it has stood there. Then nobody says anything for a while.
          if (yesAt < 0 && t > 4 && (stood('ours') > 1.2 || read('ours'))) { yesAt = t; tell({ k: 'save', step: 3 }) }
          if (yesAt < 0 && t > 9) t = 2.6, said = '|come'
          if (yesAt >= 0 && t > yesAt + 2.6) go('choose'); break }
        case 'choose': // Both hold it, for as long as the child stays with it.
          body.hold = 'tree'; body.gaze = look > 0 ? 'spot' : 'child'; body.face = toward(w); if (gap < 42) { act('give', t % 7 < 4 ? 'glad' : 'open'); if (t % 2 < DT) tell({ k: 'take', secs: 2.2 }) } else act(t % 7 < 4 ? 'hug' : 'give', t % 7 < 4 ? 'glad' : 'open')
          // It is a friend now: when the child stands somewhere else with its question, it comes there with the tree.
          if (!w.away && idle > 0.9 && still && gap > GAP + 12 && gap < 270 && !aim) { const p = before(w, 33); body.to = p; body.v = 84 } if (!still) act('stand'); { const hears = !w.away && gap < NEAR; if (hears) say('where', 0.3); if (since.where === undefined && !hears) said = ''; if (w.stood && since.where !== undefined && since.where > 5 && stood('where') < 1.2 && hears) { said = ''; delete since.where } }
          if (aim) { if (w.finger) { if (near(aim, ...w.finger) > 5) aim = w.soil(...w.finger) } else { place = aim; aim = null; tell({ k: 'go', x: place[0] - 24, y: place[1] + 3 }); go('carry') } } break
        case 'carry': { body.hold = 'tree'; act('stand'); body.gaze = 'none'; const ok = home([place[0] + 21, place[1] + 2.4], 84); body.face = TO_PATCH; if (ok && (near(w.hero, ...place) < 32 || t > 6)) go('plant'); break }
        case 'plant': // Fernip digs, both pat.
          // First it pats the place: here. Then a hole, and in with it, upright.
          body.face = Math.PI - 0.3; act('stand'); body.gaze = 'none'; body.hold = t < 1.5 ? 'tree' : 'none'; body.bury = t < 0.6 ? 3.1 + t : t < 1.6 ? 8.75 + (t - 0.6) * 0.9 : 3.1 + ((t - 1.6) % 1.05)
          if (once('soil', 0.8) || once('soil2', 1.2)) tell({ k: 'soil', x: place[0], y: place[1] }); if (once('oak', 1.6)) { tell({ k: 'oak', x: place[0], y: place[1] }); tell({ k: 'look', x: place[0], y: place[1] - 5 }); tell({ k: 'pat', secs: 2.3 }) } if (t > 4.1) go('glad'); break
        case 'glad': // Both step back, so that it stands there by itself.
          if (once('back', 0)) tell({ k: 'go', x: place[0] - 29, y: place[1] + 4 }); home([place[0] + 28, place[1] - 3], 46); body.hold = 'none'; body.gaze = 'child'; body.face = toward(w); act('glad', 'glad'); if (t > 1.35 && !read('oaks') && (w.away || gap > SEES)) t = 1.35; say('oaks', 1.4); if (t > 3.6) { body.hold = 'nut'; go('friend') } break
      }
    },
  }
  /** In the ferns. The tip in the child's shadow: it reaches for the light, trembles, and pulls. */
  const hide = (w: World, s: number, still: boolean) => {
    body.hold = 'none'; body.v = Math.max(60, body.v); body.act = 'stand'; body.mood = 'open'; body.gaze = 'child'; body.face = w.sun.kx > 0 ? 1.9 : 1.24; if (w.away) return
    // It sits on two bright leaves' word: are they there? One, two.
    if (feel > 0) { feel = Math.max(0, feel - DT); body.act = 'feel'; body.mood = 'wonder'; return }
    if (pulling > 0) { // First the curl alone; then everything that hangs on it; then a breath, and a look back.
      pulling = Math.max(0, pulling - DT); const u = PULL.lasts - pulling; body.act = u < 0.95 ? 'lie' : 'listen'; body.mood = u < 0.95 ? 'shut' : 'wonder'
      if (pullTo && u >= PULL.first) { body.to = pullTo; body.v = 42; tell({ k: 'drag', n: pulls, x: pullTo[0], y: pullTo[1] }); pullTo = null } if (u >= 0.9 && !said.includes('|puff' + pulls)) { said += '|puff' + pulls; tell({ k: 'oof', n: pulls }) }
      if (!pulling) { if (pulls >= 3) { body.v = 60; go('out') } else flit = 0.5 } return }
    // Found! So this was not good enough yet. Under the ferns, and somewhere else; and all can see where the grass shakes.
    if (flit > 0) { flit = Math.max(0, flit - DT); body.act = 'listen'; body.mood = 'wonder'; if (!flit) { const p = easy ? TUFTS.slice(0, 3).sort((a, b) => near(b, w.at.x, w.at.y) - near(a, w.at.x, w.at.y))[since2 % 2] : nextPlace(w); easy = false; since2 = 0; decoy(w, p); body.to = p; body.v = 112; dark = 0; touched = false; still0 = 0; tell({ k: 'rustle' }) } return }
    // Startled: ears and eyes come up, and then it runs, and all can see where.
    if (peek > 0) { peek = Math.max(0, peek - DT); body.act = 'listen'; body.mood = 'wonder'; if (!peek) { body.to = flee ?? hideout(w); flee = null; body.v = 105; dark = 0 } return }
    // As long as nobody has found it, the curl gives itself away every six seconds.
    if (!found && (still0 += DT) > 6) { still0 = 0; tell({ k: 'wag' }) }
    if (!still) return
    if (sneezed > 0 && clock > sneezed) { sneezed = -9; tell({ k: 'sneeze' }); peek = 0.3; flee = [w.at.x, w.at.y]; return }
    if (pulls === 1) body.act = 'crouch'; if (pulls === 2) { body.act = 'lie'; body.face = w.sun.kx > 0 ? 0.35 : 2.8; body.gaze = 'none' }
    // At the first touch of the shade it shivers and leans, long before it pulls: this one, and no other.
    if (s > 0.25 !== touched) { touched = s > 0.25; if (touched) { tell({ k: 'swing' }); tell({ k: 'creak' }) } }
    if (s > (tries >= 8 ? 0.45 : PULL.deep)) {
      if (dark < 0.05) { tell({ k: 'look', x: w.at.x, y: w.at.y - 10 }); found = true } dark += DT
      if (dark >= need()) { dark = 0; pulls++; pullTo = aside(w); touched = false; pulling = PULL.lasts; tell({ k: 'save', pulls: Math.min(2, pulls) }) }
    } else dark = Math.max(0, dark - DT / 2)
  }
  return f
}
export type Tale = ReturnType<typeof fernip>
