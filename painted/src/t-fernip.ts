/** Plays Fernip's whole meeting without a picture, from the stone to the oak, as different children would. Every one of them must end with a friend. */
import { fernip, AT_LEAVES, BEHIND, BY, FERNS, GLADE, LEAVES, PATCH, WORDS, type News, type Saved, type Spot } from './fernip'
import { sunAt } from './sun'
import { can } from './go'
import { rng } from './lib'
import told from '../told.json'
const DT = 1 / 60
/** All places of the glade here are as it was first drawn; it has moved as a whole. HOME: where the child stands when Professor A has told his name. */
const at = (x: number, y: number): Spot => [x + BY[0], y + BY[1]], HOME: Spot = [411, 741]
type Does = Spot | 'home' | 'far' | 'close' | 'blow' | null
interface Kid { name: string; hour?: number; every: () => number; does: (q: Game) => Does; most: number; /** Looked at in every single step. */ each?: (q: Game) => void }
const nothing = (): Saved => ({ fernip: 0, dared: false, pulls: 0, told: 0, yours: false, oak: false })
class Game {
  hero = { x: HOME[0], y: HOME[1], to: HOME }; at = { x: 0, y: 0, busy: false }; T = 0; kept = nothing(); oak: Spot | null = null; breaths = 0; finger: Spot | null = null; cave = false; places = 0
  /** Every bubble, how long it could be read, and in which visit. */
  words: { text: string; secs: number; visit: number }[] = []; steps: string[] = []; when: number[] = []; beetles = 0; f = fernip(this.kept); reloads = 0; since = 0; jump: { x0: number; y0: number; x1: number; y1: number; u: number; d: number } | null = null
  constructor(public hour: number) { this.at.x = this.f.body.to[0]; this.at.y = this.f.body.to[1] }
  reload() { this.reloads++; this.f = fernip({ ...this.kept, oak: !!this.oak }); this.at = { x: this.f.body.to[0], y: this.f.body.to[1], busy: false }; this.jump = null }
  walk(q: { x: number; y: number }, to: Spot, v: number) { const d = Math.hypot(to[0] - q.x, to[1] - q.y); if (d < 1) return false; const s = Math.min(d, v * DT); q.x += ((to[0] - q.x) / d) * s; q.y += ((to[1] - q.y) / d) * s; return true }
  step() {
    this.T += DT; this.since += DT; const f = this.f, w = { hero: this.hero, at: this.at, sun: sunAt(this.hour), finger: this.finger, breaths: this.breaths, cave: this.cave, away: this.cave, edge: (x: number, y: number): Spot => [x + 90, y + 20], can: (x: number, y: number) => can(0, x, y), soil: (x: number, y: number): Spot => [Math.max(410 + BY[0], Math.min(500 + BY[0], x)), Math.max(560 + BY[1], Math.min(700 + BY[1], y))] }
    this.walk(this.hero, this.hero.to, 52)
    if (this.jump) { const j = this.jump; j.u = Math.min(1, j.u + DT / j.d); this.at.x = j.x0 + (j.x1 - j.x0) * j.u; this.at.y = j.y0 + (j.y1 - j.y0) * j.u; this.at.busy = true; if (j.u >= 1) this.jump = null } else this.at.busy = this.walk(this.at, f.body.to, f.body.v)
    f.step(w); const l = this.words[this.words.length - 1]; if (l && l.visit === this.reloads) l.secs += DT
    if (this.steps[this.steps.length - 1] !== f.step_()) { this.steps.push(f.step_()); this.when.push(+this.T.toFixed(0)); this.since = 0 }
    for (const n of f.news() as News[]) { if (n.k === 'say') this.words.push({ text: n.text, secs: 0, visit: this.reloads }); if (n.k === 'save') { const k = this.kept; k.fernip = Math.max(k.fernip, n.step ?? 0); k.pulls = Math.max(k.pulls, n.pulls ?? 0); k.told |= n.told ?? 0; k.dared ||= !!n.dared; k.yours ||= !!n.yours } if (n.k === 'oak') this.oak = [n.x, n.y]; if (n.k === 'go') this.hero.to = [n.x, n.y]; if (n.k === 'beetle') this.beetles++; if (n.k === 'place') { this.places++; this.at.x = n.x; this.at.y = n.y; this.jump = null } if (n.k === 'leap') this.jump = { x0: this.at.x, y0: this.at.y, x1: n.x, y1: n.y, u: 0, d: n.secs } }
  }
}
const dice = rng(5), N = () => (dice() + dice() + dice() - 1.5) * 2
/** Walks so that the shadow lies on the tip, and not very exactly. */
const aim = (q: Game): Spot => { const s = sunAt(q.hour), h = 15 + dice() * 10; return [q.at.x - s.kx * h + 4 * N(), q.at.y - s.ky * h + 3 * N()] }
const right = (q: Game): Does => { const s = q.f.step_(); return s === 'hide' ? (q.at.busy ? null : aim(q)) : s === 'ask' ? PATCH : s === 'leaves' ? LEAVES : s === 'choose' ? at(430, 690) : null }
const stroll = (): Spot => [GLADE[0] - 75 + dice() * 140, GLADE[1] - 50 + dice() * 85]
const STEPS = ['race', 'sun', 'mine0', 'plant0', 'name', 'seek0', 'dare', 'hide', 'out', 'rest', 'bury', 'seen', 'forgot', 'wrong', 'ask', 'mine', 'again', 'bump', 'leaves', 'pull', 'tree', 'ours']
const kids: Kid[] = [
  { name: 'understands at once', every: () => 1.5, does: right, most: 110 },
  { name: 'only taps wrong things', every: () => 1.4, does: (q) => { const s = q.f.step_(); return s === 'hide' ? FERNS[(dice() * 6) | 0] : s === 'ask' ? at(482, 655) : s === 'leaves' ? [q.at.x, q.at.y - 15] : s === 'choose' ? at(300, 600) : [q.at.x, q.at.y - 15] }, most: 200 },
  { name: 'taps only the curl and Fernip', every: () => 1.2, does: (q) => (q.f.step_() === 'choose' ? at(450, 700) : [q.at.x, q.at.y - 15]), most: 200 },
  { name: 'walks away at the worst moments, and shuts the page', every: () => 1.1, does: (() => { const done = new Set<string>(); return (q: Game) => { const s = q.f.step_(); if (['mine0', 'name', 'dare', 'bury', 'forgot', 'ask', 'again', 'leaves', 'choose'].includes(s) && !done.has(s)) { done.add(s); return 'far' } const early = q.f.early, h = early ? HOME : at(410, 590); if (Math.hypot(q.hero.x - h[0], q.hero.y - h[1]) > 120) { if (dice() < 0.4) q.reload(); return early ? 'home' : h } return right(q) } })(), most: 260 },
  { name: 'points at the earth too early, and stands on it', every: () => 1, does: (q) => { const s = q.f.step_(); return s === 'hide' || s === 'choose' || s === 'leaves' ? right(q) : s === 'ask' || q.f.early ? null : PATCH }, most: 110 },
  { name: 'cannot keep still: a tap somewhere five times a second', every: () => 0.1 + dice() * 0.2, does: () => at(380 + dice() * 130, 560 + dice() * 130), most: 200 },
  { name: 'comes first in the evening', hour: 2, every: () => 1.5, does: right, most: 110 },
  { name: 'strolls about and knows nothing', every: () => 1.6 + dice(), does: (q) => (q.f.early && q.T < 45 ? null : stroll()), most: 200 },
  { name: 'only taps the two leaves', every: () => 1.4, does: (q) => (q.f.early ? null : LEAVES), most: 200 },
  { name: 'blows and blows', every: () => 0.9, does: (() => { let n = 0; return (q: Game) => (n++ % 2 ? right(q) : 'blow') })(), most: 200 },
  // Once at the start of each step, once in the middle, once near its end: three children.
  ...[0.05, 1.3, 2.4].map((when): Kid => { const done = new Set<string>(); return { name: 'shuts the page in every step, ' + when + ' s after it has begun', every: () => 1.5, does: right, most: 330, each: (q) => { const s = q.f.step_(); if (STEPS.includes(s) && !done.has(s) && q.since >= when) { done.add(s); q.reload() } } } }),
]
let bad = 0; const known = new Set(told['Fernip, when it becomes a friend']), OURS = WORDS.ours
for (const k of kids) {
  const q = new Game(k.hour ?? 0); let next = 1
  while (!q.f.friend && q.T < 600) {
    q.step(); k.each?.(q); if (q.T < next) continue; next = q.T + k.every(); const p = k.does(q); if (!p) continue
    if (p === 'far') q.hero.to = at(398, 900); else if (p === 'home') q.hero.to = HOME; else if (p === 'blow') q.breaths++; else if (p === 'close') q.reload(); else if (!q.f.tap(p[0], p[1]) && can(0, p[0], p[1])) q.hero.to = p
  }
  const all = q.words.map((w) => w.text), yes = all.indexOf(OURS), before = q.words.slice(0, yes), wrong: string[] = []
  // A line that stood there for less than 1.2 s before the page was shut has not been read, and is said again. All others are said once in a life.
  const read = before.filter((w) => w.secs > 1.2), most = Math.max(0, ...[...new Set(before.map((w) => w.visit))].map((v) => before.filter((w) => w.visit === v).length)), twice = read.map((w) => w.text).filter((t, i, l) => t !== 'MINE.' && l.indexOf(t) !== i)
  if (!q.f.friend || !q.oak || q.kept.fernip !== 3) wrong.push('no friend'); if (q.T > k.most) wrong.push('longer than ' + k.most); if (all.filter((t) => t === OURS).length !== 1) wrong.push('OURS ' + all.filter((t) => t === OURS).length + ' times'); if (read.length > 7) wrong.push(read.length + ' bubbles read before the yes'); if (most > 7) wrong.push(most + ' bubbles in one visit'); if (!q.reloads && before.length > 7) wrong.push(before.length + ' bubbles'); if (twice.length) wrong.push('twice: ' + twice.join()); for (const t of all) if (!known.has(t)) wrong.push('not in told.json: ' + t)
  if (wrong.length) bad++; console.log((wrong.length ? 'BAD  ' : 'ok   ') + k.name + ': friend ' + q.f.friend + ' after ' + q.T.toFixed(0) + ' s, beetles ' + q.beetles + ', opened again ' + q.reloads + ' ' + wrong.join('; ') + '\n       ' + q.steps.map((s, i) => s + q.when[i]).join(' ') + '\n       ' + all.join(' / '))
}
// Every line of told.json that is Fernip's own is really said, letter by letter.
{ const own = told['Fernip, when it becomes a friend'], mine = Object.values(WORDS) as string[], ok = own.length === mine.length && own.every((t, i) => t === mine[i]); if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'its words are those of told.json, in their order') }
// Whoever stays far away is found: a seed comes down at its boots, and Fernip after it. It says who it is there, and what it dares; and then it is in its ferns and waits.
for (const [x, y] of [[200, 741], [262, 520], [214, 860], [408, 409]] as Spot[]) { const q = new Game(0); q.hero = { x, y, to: [x, y] }; let mine = 0; for (let i = 0; i < 60 * 300; i++) { q.step(); if (!mine && q.words.length) mine = q.T } const ok = mine > 14 && mine < 30 && q.f.step_() === 'hide' && q.words.map((w) => w.text).join('/') === [WORDS.mine, WORDS.name, WORDS.dare].join('/'); if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'far away at ' + x + ',' + y + ': MINE. there after ' + mine.toFixed(0) + ' s, then it waits in its ferns: ' + q.f.step_() + ' ' + q.steps.join(' ')) }
// In the cave it is let alone, and found when it steps out.
{ const q = new Game(0); q.hero = { x: 408, y: 409, to: [408, 409] }; q.cave = true; for (let i = 0; i < 60 * 100; i++) q.step(); const quiet = !q.words.length && q.f.step_() === 'wait'; q.cave = false; let n = 0; while (!q.words.length && n++ < 60 * 30) q.step(); const ok = quiet && n < 60 * 12; if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'a hundred seconds in the cave: nothing; then MINE. after ' + (n / 60).toFixed(1) + ' s') }
// The yes is said to somebody. Whoever walks off before it has all the time there is; nothing is saved, and it is said when the child is back.
{ const q = new Game(0); q.kept = { fernip: 2, dared: true, pulls: 2, told: 127, yours: false, oak: false }; q.reload(); q.hero = { x: 520, y: 815, to: [520, 815] }; let n = 0; while (q.f.step_() !== 'ours' && n++ < 60 * 60) { q.step(); if (n % 90 === 0) { const p = right(q); if (Array.isArray(p)) q.f.tap(p[0], p[1]) } } for (let i = 0; i < 60; i++) q.step(); q.hero.to = [380, 700]; for (let i = 0; i < 60 * 120; i++) q.step(); const held = q.f.step_() === 'ours' && !q.words.some((w) => w.text === OURS) && q.kept.fernip === 2; q.hero.to = [545, 818]; n = 0; while (q.f.step_() === 'ours' && n++ < 60 * 60) q.step(); const ok = held && q.kept.fernip === 3 && q.words.filter((w) => w.text === OURS).length === 1; if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'gone for two minutes in the middle of the yes: it is said when the child is back, once', held, q.kept.fernip) }
{ const q = new Game(0); q.kept.dared = true; q.reload(); q.hero.x = 200; q.hero.y = 741; q.hero.to = [200, 741]; for (let i = 0; i < 60 * 300; i++) q.step(); const ok = q.f.step_() === 'hide' && !q.words.length; if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'and it sits in its ferns as long as it must') }
// The yes was said, and the page closed before the tree was set: it stands there with the tree in its arms.
{ const q = new Game(0); q.kept = { fernip: 3, dared: true, pulls: 2, told: 255, yours: true, oak: false }; q.reload(); const ok = q.f.step_() === 'choose' && Math.hypot(q.at.x - AT_LEAVES[0], q.at.y - AT_LEAVES[1]) < 2; if (!ok) bad++; console.log((ok ? 'ok   ' : 'BAD  ') + 'opened again after the yes: the tree still wants a place'); q.oak = [500, 800]; q.reload(); if (!q.f.friend) { bad++; console.log('BAD  an old friend stays one') } }
if (bad) { console.log(bad + ' stories went wrong'); throw new Error('bad') }
