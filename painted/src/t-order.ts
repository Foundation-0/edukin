/** Who comes first. Professor A's side of the valley (stage.ts) played without a picture, by children who do quite different things.
 *  - No breath, no match and no hat makes a friend.
 *  - He neither asks nor gives as long as a kin has something with the child, before the first is a friend, and until twenty seconds after that.
 *  - The hat handed over in the middle of a meeting brings a nod and no word.
 *  - Whoever walks off in his opening loses nothing: he and the ring wait in the grass, and go on where they were when it comes back. Fernip's story may begin all the same.
 *  - As long as nobody is a friend, Wheelie sleeps in the shade of the old tree (DOZE); its place beside the bench (HOME) it takes when somebody is.
 *  - Both stories together, the real one of Fernip (fernip.ts) and his: whatever the child does, he says nothing while it is Fernip's turn, it says nothing while it is his, and in the end there is one friend and one match.
 *  - And Wheelie never goes through the child, a kin, him or the table, walks just so many steps as the knob says, and is home when it is said to be. */
import { LINES } from './lines'
import { fernip, AT_BOOTS, GLADE, LEAVES, PATCH, type News } from './fernip'
import { sunAt } from './sun'
import { rng } from './lib'
import { newMan, stepMan } from './acts'
import { makeStage, DOZE, HOME, PLACES, SEAT, START, type Someone } from './stage'
import { HAT, LINE } from './match'
import { air } from './wind'
import { blocks, free } from './place'
import { long } from './band'
import { can, route } from './go'
import { pass } from './wheelie/valley'
import './growth'
const ok = (t: string, yes: boolean, more: any = '') => console.log((yes ? 'ok   ' : 'WRONG ') + t, more)
// The rule of the few words.
for (const [k, v] of Object.entries(LINES)) for (const b of v.split(' | ')) if (b.split(/\s+/).length > 8 || /[–—]/.test(b)) ok('at most eight words: ' + k, false, b)
// A page that only holds pictures and never shows one.
const old = (globalThis as any).document, none: any = new Proxy(() => none, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : none), set: () => true, apply: () => none }); (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => none }) }
const DT = 1 / 60
class Day {
  wx = 0; wy = 0; T = 0; friend = false; busy = false; words: { t: number; s: string }[] = []; board = false; called = 0; friendAt = 0; far = 0; worst = 9; worstAt = ''; steps: { x: number; y: number }[] = []; man = newMan(458, 703, 0.2)
  one = (x: number, y: number): Someone => ({ x, y, z: 0, vx: 0, vy: 0, yaw: 0, path: [], hop: null, act: 'stand', mood: 'open', look: null, mind: 0, face: 0, stay: 0, glad: 0, to: '', speed: 0, here: 0 })
  hero = this.one(411, 741); pip = this.one(512, 690); wheel = this.one(0, 0)
  st = makeStage({ man: this.man, hero: this.hero, pip: this.pip, wheel: this.wheel, sunny: () => 1, side: () => -1, T: () => this.T, Tw: () => 7.3 + this.T, dt: () => DT, rest: () => false, walk: (b, x, y, v) => this.go(b, x, y, v), say: (s) => { if (s) { this.words.push({ t: this.T, s }); return long(s) / 1000 } return 0 }, friend: () => this.friend, busy: () => this.busy, board: (on) => { this.board = on }, boardOn: () => this.board, near: () => { this.called++; this.board = true }, seedPic: () => [], clockPic: () => [], ring: () => {}, palm: () => ({ x: this.hero.x + 8, y: this.hero.y, up: 14, away: false }) })
  go(b: Someone, x: number, y: number, v = 52) { const p = route(0, b.x, b.y, x, y); b.path = p ?? []; b.speed = v; return !!p }
  move(b: Someone) { const x0 = b.x, y0 = b.y; let m = b.speed * DT; while (m > 0 && b.path.length) { const q = b.path[0], d = Math.hypot(q.x - b.x, q.y - b.y); if (d <= m) { b.x = q.x; b.y = q.y; b.path.shift(); m -= d } else { b.x += ((q.x - b.x) / d) * m; b.y += ((q.y - b.y) / d) * m; m = 0 } } b.vx = (b.x - x0) / DT; b.vy = (b.y - y0) / DT }
  step() {
    this.T += DT; this.move(this.hero); this.move(this.pip); if (!this.st.S.away) for (const b of [this.hero, this.pip]) pass(b, this.st.wheel, (x, y) => can(0, x, y)); stepMan(this.man, DT, this.st.tick(DT) as any)
    const w = this.st.wheel; if (this.st.S.away || w.ring) return
    // While it moves nobody may stand in it. Whoever walks against it slides past it, as in the page.
    const go = Math.hypot(w.x - this.wx, w.y - this.wy) > 0.01; this.wx = w.x; this.wy = w.y; if (go) { for (const [n, b] of [['the child', this.hero], ['Fernip', this.pip], ['him', this.man]] as [string, { x: number; y: number }][]) { const d = Math.hypot((b.x - w.x) / 17, (b.y - w.y) / 9); if (d < this.worst) { this.worst = d; this.worstAt = `${n} at ${this.T.toFixed(1)} s, ${w.w.mode}, ${w.x.toFixed(0)},${w.y.toFixed(0)} by ${b.x.toFixed(0)},${b.y.toFixed(0)}` } } for (const [a, b, p, q] of blocks) if (Math.hypot((w.x - a) / p, (w.y - b) / q) < 0.95) this.worst = -1, this.worstAt = 'in a block ' + [a, b]; if (w.y < 985 && w.w.z < 1 && !free(w.x, w.y) && w.goal() && w.goal()!.y < 980) this.far++ }
  }
  run(s: number, each?: () => void) { const e = this.T + s; while (this.T < e) { this.step(); each?.() } return this }
  until(f: () => boolean, most: number) { const e = this.T + most; while (this.T < e && !f()) this.step(); return f() }
  said(l: keyof typeof LINES) { const b = LINES[l].split(' | ')[0]; return this.words.some((w) => w.s === b) }
  blow(x = 425, y = 741) { this.hero.path = []; this.hero.x = x; this.hero.y = y; return this.st.blow() }
  open() { this.st.start(); return this }
  met(friend = true) { this.friend = friend; this.st.skip(); return this }
  sleeps() { const w = this.st.wheel; return Math.hypot(w.x - DOZE.x, w.y - DOZE.y) < 2 && w.w.dozing }
  sits() { return this.man.act === 'sit' && Math.hypot(this.man.x - SEAT.x, this.man.y - SEAT.y) < 4 }
}
const asks = (d: Day) => d.said('ask') || d.said('wind-ask'), gives = (d: Day) => d.said('gift-ribbon-first') || d.st.S.gift !== 'none'
{ // 1. The whole opening, and a child that only looks.
  const d = new Day().open(); const S = d.st.S; ok('it is a ring in the grass', d.st.wheel.ring); d.until(() => S.done, 90); const T = d.T; ok('the opening ends by itself', S.done, T.toFixed(1) + ' s'); console.log(d.words.map((w) => w.t.toFixed(1) + ' ' + w.s).join('\n')); ok('nobody asked about the ring', !d.said('open-ring')); ok('it takes no longer than forty seconds', T <= 40, T.toFixed(1)); ok('every line of it was said, once', ['open-shh', 'open-wrong', 'open-kin', 'open-name', 'open-wheelie', 'open-mill'].every((k) => LINES[k as keyof typeof LINES].split(' | ').every((b) => d.words.filter((w) => w.s === b).length === 1))); ok('he sits', d.sits(), d.man.act); d.until(() => d.sleeps(), 12); ok('and it sleeps in the shade of the tree', d.sleeps(), [(d.T - T).toFixed(1), JSON.stringify(d.st.wheel.at())]); const n = d.words.length
  d.run(180); ok('then both are quiet, for three minutes', d.words.length === n && !asks(d) && !gives(d) && d.st.wheel.home()); ok('nobody is a friend of his making', !d.friend); ok('no walking through anybody', d.worst >= 0.99, d.worst.toFixed(2) + ' ' + d.worstAt); ok('and only over grass', !d.far, d.far)
}
{ // 2. A child that touches the ring again and again.
  const d = new Day().open(); let eyes = 0, was = false; d.run(3); d.st.touch(); d.run(60, () => { const p = d.st.wheel.w.peeking(); if (p && !was) eyes++; was = p; if (Math.round(d.T * 60) % 240 === 0) d.st.touch() }); ok('it opens its eye when touched', eyes > 2, eyes); ok('he says it once', d.words.filter((w) => w.s === "That's not a cart wheel.").length === 1); d.until(() => d.st.S.done, 40); ok('and the opening ends', d.st.S.done)
}
{ // 3. It blows all the time, and nobody becomes a friend; he does not ask.
  const d = new Day().open(); d.run(150, () => { if (d.st.S.button && Math.round(d.T * 60) % 100 === 0) d.st.blow() }); ok('a hundred breaths make no friend and no match', !d.friend && !asks(d) && !gives(d), d.st.S.blows); ok('Fernip stays where it is', d.pip.to !== 'partner'); ok('the page can ask for the last seed', !!d.st.ownSeed())
}
{ // 4. The hat, in the middle of a meeting.
  const d = new Day().open(); d.until(() => d.st.S.done, 90); d.busy = true; d.run(1); const n = d.words.length; d.go(d.hero, HAT.x, HAT.y); d.run(8); ok('running over it takes nothing up', d.st.hat.on === 'ground', d.st.hat.on); d.go(d.hero, HAT.x - 30, HAT.y); d.run(3); d.st.S.hatWanted = true; d.go(d.hero, HAT.x, HAT.y); d.until(() => d.st.hat.on === 'child', 12); ok('the hat is in its hands', d.st.hat.on === 'child', d.st.hat.on); d.go(d.hero, SEAT.x + 24, SEAT.y + 12); d.until(() => d.st.hat.on === 'head', 12); d.run(6); ok('he has it back, without a word', d.st.hat.on === 'head' && d.words.length === n && !d.friend, d.words.slice(n).map((w) => w.s)); d.st.call(); d.run(30); ok('called in the middle, he waits', d.words.length === n && !asks(d)); d.st.S.yours = true; d.friend = true; d.run(20); ok('the yes itself has the word first', d.words.length === n); d.busy = false; const t = d.T; d.st.call(); d.until(() => d.words.length > n, 30); ok('it came out for yours, once', d.words[n]?.s === LINES['open-yours'], d.words.slice(n).map((w) => w.s)); d.until(() => asks(d), 60); ok('then, not sooner than twenty seconds after the yes, he asks', asks(d) && d.T - t > 0, (d.T - t).toFixed(1))
}
{ // 4b. The same, only the yes comes just now.
  const d = new Day().met(false); d.run(5); d.go(d.hero, SEAT.x - 34, SEAT.y + 9); d.run(4); d.st.call(); d.busy = true; d.run(20); d.friend = true; d.busy = false; const t = d.T; d.st.call(); d.until(() => asks(d), 60); ok('twenty quiet seconds', asks(d) && d.T - t >= 19.9 && d.T - t < 40, (d.T - t).toFixed(1))
}
{ // 5. Off, in the middle of it.
  const lines = ['open-shh', 'open-wrong', 'open-kin', 'open-name', 'open-wheelie', 'open-mill'].flatMap((k) => LINES[k as keyof typeof LINES].split(' | ')), all = (d: Day) => lines.filter((b) => !d.words.some((w) => w.s === b))
  // As soon as the page lets it go at all (after his first words), and later.
  for (const at of [2, 5, 12, 18, 22]) for (const back of [8, 45]) {
    const d = new Day().open(); d.until(() => d.st.S.led && d.T >= at, 9); d.go(d.hero, 404, 540); d.until(() => d.st.S.left, 12); ok(`off after ${at} s: he lets it go`, d.st.S.left && !d.st.S.done); const n = d.words.length, t = d.T; d.run(back); ok('  he and the ring wait in the grass, without a word', d.words.length === n && d.st.wheel.ring && !d.st.S.done); ok(back > 12 ? '  Fernip may begin meanwhile' : '  too short for Fernip', d.st.S.loose === back > 12)
    d.go(d.hero, 411, 741); d.until(() => d.st.S.done, 75); ok('  back again: it hears all the rest', d.st.S.done && !all(d).length, [(d.T - t).toFixed(1) + ' s', all(d).join(' / ')]); ok('  at most the part it left is said again', d.words.length <= lines.length + 4, d.words.length); d.until(() => d.sleeps(), 12); ok('  he sits, and it sleeps', d.sits() && d.sleeps(), JSON.stringify(d.st.wheel.at()))
  }
  { const d = new Day().open(); d.until(() => d.st.S.led, 9); d.go(d.hero, 404, 540); d.until(() => d.st.S.loose, 40); d.busy = true; d.go(d.hero, 411, 741); const n = d.words.length; d.run(60); ok('back in the middle of Fernip\'s story: not a word of his', d.words.length === n && d.st.wheel.ring); d.friend = true; d.busy = false; const t = d.T; d.run(19.5); ok('  and twenty quiet seconds after it', d.words.length === n); d.until(() => d.st.S.done, 75); ok('  then his own beginning', d.st.S.done && !all(d).length, (d.T - t).toFixed(1) + ' s'); d.until(() => d.st.wheel.home() && !d.st.wheel.w.dozing, 12); ok('  and Wheelie stands beside the bench', Math.hypot(d.st.wheel.x - HOME.x, d.st.wheel.y - HOME.y) < 2, JSON.stringify(d.st.wheel.at())) }
  // Once he has said his name, nothing waits any more.
  for (const at of [27, 34, 38]) { const d = new Day().open(); d.run(at); d.go(d.hero, 404, 540); d.until(() => d.st.S.done, 40); const n = d.words.length, t = d.T; d.run(40); ok('walked off after ' + at + ' s: he does the rest for himself, and Fernip may begin', d.st.S.done && !d.st.wheel.ring && d.words.length === n && !asks(d), (t - at).toFixed(1) + ' s'); ok('  he sits, and it sleeps', d.sits() && d.sleeps(), JSON.stringify(d.st.wheel.at())) }
}
{ // 6. The match as a friend: the first go lost, the second won, the light pushed to every place.
  const d = new Day().met(); d.run(2); d.go(d.hero, SEAT.x - 34, SEAT.y + 9); d.run(4); d.st.call(); d.until(() => d.st.S.mode === 'match', 40); ok('he asks a friend', d.st.S.mode === 'match'); const n = d.st.S.round; d.until(() => d.st.wheel.home() && d.man.act === 'kneel', 15); d.go(d.hero, 420, 741); d.until(() => !d.hero.path.length, 9); d.run(1); ok('from here one may blow', d.st.inLane()); d.st.blow(); d.until(() => d.st.S.mode === 'his turn', 9); let x = 0; d.until(() => { x = d.st.wheel.x; return d.man.act === 'puff' }, 30); ok('it walks out as far as he has reckoned', Math.abs(x - (START.x - d.st.S.reach)) < 0.1, [x, d.st.S.reach]); void n
  let k = 0; while (d.st.S.mode !== 'pins' && k++ < 6) { d.until(() => d.st.S.mode === 'match' && d.st.wheel.home() && d.man.act === 'kneel' || d.st.S.mode === 'pins', 60); if ((d.st.S.mode as string) === 'pins') break; d.go(d.hero, LINE - 1, 741); d.until(() => !d.hero.path.length, 9); d.run(0.5); d.st.blow(); d.run(1) } ok('the child wins it from the string', d.st.S.mode === 'pins', d.st.S.wins + ' won, ' + d.st.S.losses + ' lost')
  const land: string[] = []; for (const s of [9, 8, 7, 1, 2, 3, 6]) { if (d.st.S.pegs) break; if (!d.until(() => d.st.S.wantPins && d.board, 60)) { ok('the sheet is there', false, s); break } d.st.S.knob = s; const w = d.words.length; d.st.go(); d.until(() => d.st.S.mode === 'his turn', 4); let far = 0; d.until(() => { far = Math.max(far, START.x - d.st.wheel.x); return d.st.S.mode !== 'his turn' }, 40); land.push(`${s}: ${(far / 22).toFixed(2)} steps ${d.words.slice(w).map((q) => q.s).join(' / ')}`); ok(s + ' on the knob', Math.abs(far - 22 * Math.min(s, 8)) < 0.2, (far / 22).toFixed(2)) } console.log(land.join('\n'))
  if (!d.st.S.pegs) { d.until(() => d.st.S.wantPins && d.board, 60); d.st.S.knob = 4; d.st.go(); d.until(() => d.st.S.pegs > 0, 40) } ok('four steps, and the card stays with Wheelie', d.st.S.pegs === 1, d.st.S.card); d.run(3); d.board = false; ok('nothing of it makes a friend: that is asked of the page', d.friend)
  d.until(() => d.st.S.gift === 'child' || d.st.S.gift === 'planted', 60); ok('then he gives', gives(d) && d.st.S.gift !== 'none'); d.until(() => d.st.S.away, 90); ok('and off they go', d.st.S.away && d.said('wheelie-off')); d.run(220); ok('later they are at the bench again', !d.st.S.away && d.man.act === 'sit' && Math.hypot(d.st.wheel.x - HOME.x, d.st.wheel.y - HOME.y) < 3, JSON.stringify(d.st.wheel.at())); ok('no walking through anybody', d.worst >= 0.8, d.worst.toFixed(2) + ' ' + d.worstAt); ok('and only over grass', !d.far, d.far)
}
{ // 7. The knob just for looking, when Fernip is a friend; and somebody stands in the way.
  const d = new Day().met(); d.run(1); ok('touched, it shows its sheet', d.st.touch() === 'sheet'); d.st.S.knob = 5; d.st.go(); let far = 0; d.run(5, () => { if (d.st.wheel.w.mode === 'steps') far = Math.max(far, START.x - d.st.wheel.x) }); d.go(d.hero, 440, START.y, 90); d.run(12, () => { if (d.st.wheel.w.mode === 'steps') far = Math.max(far, START.x - d.st.wheel.x) }); ok('five steps, though the child stood there', Math.abs(far - 110) < 0.2, (far / 22).toFixed(2)); d.until(() => d.st.wheel.home() && d.st.wheel.x > 510, 20); ok('and home', Math.abs(d.st.wheel.x - HOME.x) < 2); ok('no walking through anybody', d.worst >= 0.8, d.worst.toFixed(2) + ' ' + d.worstAt); const e = new Day().met(false); e.run(1); ok('before that it only looks', e.st.touch() === 'look')
}
{ // 8. Twice the same: nothing here is left to chance.
  const go = () => { const d = new Day().open(); d.run(20, () => { if (d.st.S.button && Math.round(d.T * 60) % 200 === 0) d.st.blow() }); return JSON.stringify([d.st.state(), d.words, JSON.stringify(d.st.wheel.at())]) }; air.puff = -99; air.even = 0; const a = go(); air.puff = -99; air.even = 0; ok('the same day twice', a === go())
}
// ---------- 9. Both stories, as main.ts puts them together: first his opening, then Fernip's meeting, then twenty quiet seconds, then his match.
class Both extends Day {
  f = fernip({}); begun = false; its: { t: number; s: string; long: number }[] = []; first = -1; yes = -1; jump: { a: number; b: number; x: number; y: number; u: number; d: number } | null = null; breaths = 0; kept = { fernip: 0, dared: false, pulls: 0, told: 0, yours: false, oak: false }
  constructor() { super(); this.busy = true; this.st.start() }
  tick(does?: (d: Both) => void) {
    this.step(); does?.(this); const f = this.f
    if (!this.begun && (this.st.S.done || this.st.S.loose)) { this.begun = true; this.first = this.T; this.pip.x = f.body.to[0]; this.pip.y = f.body.to[1]; this.pip.path = [] }
    if (!this.begun) return
    if (this.friend) return
    const p = this.pip, j = this.jump; p.path = []; let moves = !!j; if (j) { j.u = Math.min(1, j.u + DT / j.d); p.x = j.a + (j.x - j.a) * j.u; p.y = j.b + (j.y - j.b) * j.u; if (j.u >= 1) this.jump = null } else { const [x, y] = f.body.to, d = Math.hypot(x - p.x, y - p.y), s = Math.min(d, f.body.v * DT); if (d > 1) { p.x += ((x - p.x) / d) * s; p.y += ((y - p.y) / d) * s; moves = true } }
    f.step({ hero: this.hero, at: { x: p.x, y: p.y, busy: moves }, sun: sunAt(0), breaths: this.breaths, can: (x, y) => can(0, x, y), soil: () => [527, 867] })
    for (const n of f.news() as News[]) { if (n.k === 'say') this.its.push({ t: this.T, s: n.text, long: long(n.text) / 1000 }); if (n.k === 'go') this.go(this.hero, n.x, n.y); if (n.k === 'leap') this.jump = { a: p.x, b: p.y, x: n.x, y: n.y, u: 0, d: n.secs }; if (n.k === 'save') { const k = this.kept; k.fernip = Math.max(k.fernip, n.step ?? 0); k.told |= n.told ?? 0 } if (n.k === 'oak') this.kept.oak = true }
    if (f.friend) { this.friend = true; this.busy = false; this.yes = this.T }
  }
  far2(x: number, y: number) { return Math.hypot(this.hero.x - x, this.hero.y - y) }
  /** What somebody does who has understood where Fernip's story is now. */
  right() {
    const s = this.f.step_(), h = this.hero; if (h.path.length) return; if (s === 'wait' || s === 'back') { if (this.far2(489, 722) > 95) this.go(h, 430, 745); return } if (this.f.early) return
    if (this.far2(...GLADE) > 100) { this.go(h, ...AT_BOOTS); return } if (s === 'hide' && !this.jump) { const u = sunAt(0); this.go(h, this.pip.x - u.kx * 20, this.pip.y - u.ky * 20) } if (s === 'ask') this.f.tap(...PATCH); if (s === 'leaves') this.f.tap(...LEAVES); if (s === 'choose') this.f.tap(527, 867)
  }
}
{
  const every = (d: Both, secs: number, at = 0) => Math.round(d.T * 60) % Math.round(secs * 60) === at, dice = rng(11)
  const kids: [string, (d: Both) => void, number][] = [
    ['knows it all', (d) => { if (every(d, 1)) d.right() }, 260],
    ['blows without end', (d) => { if (every(d, 1.3) && d.st.S.button) { d.st.blow(); d.breaths++ } if (every(d, 1, 7)) d.right() }, 300],
    ['calls him and touches Wheelie again and again', (d) => { if (every(d, 3)) d.st.call(); if (every(d, 2, 9)) d.st.touch(); if (every(d, 1, 7)) d.right() }, 300],
    ['brings him his hat in the middle of it', (() => { let k = 0; return (d: Both) => { if (d.f.step_() === 'name' && !k) { k = 1; d.st.S.hatWanted = true; d.go(d.hero, HAT.x, HAT.y) } if (k === 1 && d.st.hat.on === 'child') { k = 2; d.go(d.hero, SEAT.x + 24, SEAT.y + 12) } if (k === 2 && d.st.hat.on === 'head') k = 3; if (k !== 1 && k !== 2 && every(d, 1)) d.right() } })(), 300],
    ['walks off in his opening, and again and again after it', (() => { let gone = 0; return (d: Both) => { if (d.T > 30 && !gone) { gone = 1; d.go(d.hero, 404, 540) } if (d.begun && every(d, 23)) d.go(d.hero, 400, 600, 90); else if (d.begun && every(d, 1, 7)) d.right() } })(), 420],
    ['cannot keep still', (d) => { if (every(d, 0.6)) { const x = 380 + dice() * 200, y = 640 + dice() * 220, k = dice(); if (k < 0.6) { if (!d.begun || !d.f.tap(x, y)) if (can(0, x, y)) d.go(d.hero, x, y) } else if (k < 0.75) { if (d.st.S.button) { d.st.blow(); d.breaths++ } } else if (k < 0.85) d.st.call(); else d.st.touch() } if (d.T > 200 && every(d, 1, 7)) d.right() }, 460],
  ]
  for (const [name, does, most] of kids) {
    const d = new Both(), end = d.T + most; let into = 0, moved = 0, was = ''; while (d.T < end && !(d.friend && d.T - d.yes > 40)) { const n = d.words.length; d.tick(does); if (d.begun && !d.friend) { if (d.words.length > n) into++; const m = d.st.S.mode; if (m !== 'free' && m !== was) moved++; was = m } }
    const F = d.its, i = F.findIndex((w) => w.s === 'OURS.'), last = d.words.filter((w) => w.t <= d.first + 0.02).pop(), between = d.words.filter((w) => w.t > d.yes && w.t - d.yes < 19.9)
    ok('both, ' + name + ': there is a friend', d.friend, d.yes.toFixed(0) + ' s'); ok('  he says nothing into Fernip\'s story, and begins nothing', !into && !moved, into + ' ' + moved); ok('  Fernip says nothing before he has done', !F.some((w) => w.t < d.first) && F.length > 0 && F[0].t >= (last?.t ?? 0), last?.s); ok('  OURS. once, at most seven bubbles before it', F.filter((w) => w.s === 'OURS.').length === 1 && i <= 7, i); ok('  twenty quiet seconds, whatever the child wants', between.length === 0, between.map((w) => w.s).join(' / ')); ok('  no walking through anybody', d.worst >= 0.8, d.worst.toFixed(2) + ' ' + d.worstAt)
  }
}
void PLACES
;(globalThis as any).document = old; if (old === undefined) delete (globalThis as any).document
