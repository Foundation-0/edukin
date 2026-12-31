/** The first meeting: who does what, and when. The page (main.ts) moves, paints and listens; here he, Wheelie, the hat, the seeds and the match have their order.
 *  He is one long story that goes on a little with every picture (a generator); the child may break it off at any moment by walking away.
 *  Nothing here makes a friend. As long as a kin has something with the child, and twenty seconds longer, he and Wheelie are quiet (t-order.ts). */
import { A, type G, type Pic, TAU, clamp, glow, layer, lerp, poly, put, ribbon, rng } from './lib'
import { can, route } from './go'
import { air, gust, speed } from './wind'
import { HAT, LINE, ROCK, breath, fly, off, reckon, type Seed } from './match'
import { type Act, type Man } from './acts'
import { makeHat, type Held } from './man'
import { BENCH, bench } from './bench'
import { LINES, type Line } from './lines'
import { PACE } from './wheelie/wheelie'
import { around, bed, makeWheel, type One, type Wheel } from './wheelie/valley'
export interface Someone { x: number; y: number; z: number; vx: number; vy: number; yaw: number; path: any[]; hop: any; act: string; mood: string; look: any; mind: number; face: number; stay: number; glad: number; to: string; speed: number; here: number }
export interface Api { man: Man; hero: Someone; pip: Someone; /** Wheelie, as the page moves and sorts it */ wheel: Someone; T: () => number; Tw: () => number; dt: () => number; rest: () => boolean; walk: (b: Someone, x: number, y: number, v: number) => boolean; /** He says something, or nothing more; how many seconds it is until it has been read. */ say: (s: string | null, whisper?: boolean) => number; /** Fernip is the child's friend. */ friend: () => boolean; /** A kin's meeting is going on: then he begins nothing. */ busy: () => boolean; /** So far his morning has come: 1 the gust, 2 what a kin is, 3 his name. It is kept, and nothing is said twice. */ heard?: (n: number) => void; /** How much of the Sun is at a place, 0 to 1, and from which side it comes: -1 left, 1 right. */ sunny: (x: number, y: number) => number; side: () => number; /** What else stands in the meadow and is not to be rolled over: the young oak. */ more?: () => { x: number; y: number }[]; board: (on: boolean) => void; boardOn: () => boolean; near: () => void; seedPic: () => Pic[]; clockPic: () => Pic[][]; ring: (x: number, y: number) => void; /** the child's hand, or the middle of both when it carries something in them */ palm: () => { x: number; y: number; up: number; away: boolean } }
type Story = Generator<void, void, void>
export const BENCH_AT = [449, 660], LIE = { x: 458, y: 703, yaw: 0.16 }, HIDE = { x: 489, y: 722 }
/** Beside his boots stands an old ring in the long grass. Later the two are quiet here: he on his stool at the end of the bench, Wheelie beside him. */
export const RING = { x: 424, y: 690 }, SEAT = { x: 490, y: 667 }, HOME = { x: 531, y: 704 }
/** As long as Fernip has its story it is a ring again, asleep in the shade, leaning at the old trunk behind him: nobody looks at it then. */
export const DOZE = { x: 549, y: 653 }
/** From behind the place where the hat lies Wheelie walks out, one step after the other. The knob on its sheet of light has nine places. */
export const START = { x: HAT.x, y: 700 }, PLACES = 9
const LANE = [712, 768], GATE = { x: 598, y: 972 }
type Throw = { who: 'child' | 'he'; s: Seed[]; x: number; best: number; at: Seed | null; age: number; match: boolean }
export function makeStage(api: Api, from = 0) {
  const { man, hero, pip } = api, T = api.T, die = rng(41), dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.2)
  const S = { mode: 'opening' as 'opening' | 'free' | 'ask' | 'match' | 'his turn' | 'pins' | 'give' | 'off', /** He has told his name, or was left alone in the middle of it: the meadow is free for others. */ done: false, get friend() { return api.friend() }, blows: 0, lastBlow: -99, losses: 0, wins: 0, gift: 'none' as 'none' | 'his' | 'child' | 'planted', flag: { x: 0, y: 0, yaw: 0 }, asked: false, hatBack: false, button: false, /** the rule cards that stay with Wheelie, and the number on it */ pegs: 0, card: 0, called: false, reach: 0, book: false, wantPins: false, /** The child has looked into something else meanwhile. */ turned: false, hid: true, go: false, focus: 0, focusX: 0, focusY: 0, round: 0, opened: 0, spotX: 0, held: 1e9, /** where the light on the sheet stands, 1 to 9 */ knob: 1, /** the places in the grass are to be seen */ marks: false, /** so many steps, just to look at it */ play: 0, /** Fernip came out for a seed of the child's own: to be said once, after the yes. */ yours: false, ringAsked: false, ringSaid: false, /** the two have gone off */ away: false, wasOff: false, /** so far his morning has come, see Api.heard */ part: from, /** His first words have been read: now the child may walk. Before that a tap only makes the eye hurry. */ led: from > 0, /** The child has walked off in the middle: he and the ring wait in the grass until it is back. */ left: false, /** and it is away for so long that Fernip need not wait for him any more */ loose: false, /** the child means the hat, and does not just stand on it */ hatWanted: false }
  // ---------- the hat
  const hat = { on: 'boots' as 'boots' | 'roll' | 'ground' | 'child' | 'head' | 'fly', x: 0, y: 0, z: 0, tip: 0, yaw: 0.6, u: 0, from: [0, 0, 0] }
  let hats: Pic[] = []
  let bedK = 1
  // ---------- Wheelie, and everybody it makes room for
  const folk = (): One[] => { const L: One[] = [hero]; if (!S.hid && !(pip as any).sly) L.push(pip); if (!S.away) L.push({ x: man.x, y: man.y, vx: pace[0], vy: pace[1] }); if (hat.on === 'ground') L.push({ x: hat.x, y: hat.y - 1 }); if (S.gift === 'planted') L.push(S.flag); if (api.more) L.push(...api.more()); return L }
  let pace = [0, 0], wheel: Wheel = makeWheel({ x: RING.x, y: RING.y, ring: true, folk }), friendAt: number | null = null
  // ---------- throws
  const throws: Throw[] = []; let puff: { who: 'child'; t: number } | null = null
  // ---------- his body: what he does now
  let act: Act = 'lie', yaw: number | undefined = LIE.yaw, steps: { x: number; y: number }[] = [], look: any = null, fluff = 0, hold: Held = null, fast = 46
  man.x = LIE.x; man.y = LIE.y; man.yaw = LIE.yaw; man.act = 'lie'; man.blend = 1
  const goTo = (x: number, y: number, v = 46) => { const p = around(man.x, man.y, x, y, wheel.ring || S.away ? [] : [wheel]) ?? route(0, man.x, man.y, x, y)?.filter((q) => !q.hop); steps = p ?? []; fast = v; return steps.length > 0 }
  const face = (p: { x: number; y: number }) => Math.atan2(p.y + 2 - man.y, p.x - man.x)
  /** A stroke in a line parts it in two breaths, so that there is never much to read at once. */
  const say = (l: Line, whisper = false, part = 0) => { const s = LINES[l].split(' | ')[part]; return api.say(s, whisper) }
  function* wait(s: number): Story { const e = T() + s; while (T() < e) yield }
  function* until(f: () => boolean, most = 1e9): Story { const e = T() + most; while (!f() && T() < e) yield }
  function* walk(x: number, y: number, v = 46): Story { if (Math.hypot(x - man.x, y - man.y) < 3) return; goTo(x, y, v); const e = T() + 14; while (steps.length && T() < e) yield }
  function* speak(l: Line, whisper = false, from = 0): Story { const n = LINES[l].split(' | ').length; for (let i = from; i < n; i++) yield* wait(say(l, whisper, i)) }
  const quietly = () => Math.hypot(hero.vx, hero.vy) < 8
  // ---------- the story
  const upTo = (n: number) => { if (n > S.part) { S.part = n; api.heard?.(n) } }
  const here = () => hero.here === 0 && dist(hero, man) < 170
  /** The first forty seconds, in three parts; whoever comes back goes on where it was. */
  function* opening(): Story {
    look = null; yield* until(() => S.opened > 0)
    if (S.part < 1) {
      yield* wait(0.3); air.puff = api.Tw(); yield* wait(0.45)
      // The gust: hat, seeds and the one with the leaves for ears.
      hat.on = 'roll'; hat.u = 0; hat.from = [hat.x, hat.y, hat.z]; yield* wait(0.2)
      leapAway(); yield* wait(0.45); act = 'crawl'; yield* wait(0.45); act = 'hush'; look = pip; yaw = 0.5; yield* wait(0.4); yaw = face(hero); look = hero; const e = T() + say('open-shh', true); yield* wait(2.4); S.led = true; upTo(1); yield* until(() => T() >= e)
    } else if (hat.on === 'boots') { hat.on = 'ground'; hat.x = HAT.x; hat.y = HAT.y; hat.z = hat.tip = 0 }
    if (S.part < 2) {
      S.button = true; wheel.caught(); const e = T() + say('open-shh', true, 1)
      // While that stands there he blows against the wind, and gets all of it back.
      yield* wait(0.8); look = null; yaw = Math.PI - 0.45; act = 'puff'; yield* wait(1.2); const L = breath(man.x - 12, man.y, die, 11); for (const s of L) { s.b.vx = -26; s.b.h = 13 } throws.push({ who: 'he', s: L, x: man.x, best: 0, at: null, age: 0, match: false }); yield* wait(0.7); fluff = 1; for (const s of L) if (die() < 0.75) s.done = true, s.b.h = -9
      yaw = Math.PI - 1; act = 'sneeze'; yield* until(() => T() >= e); yield* wait(0.1); act = 'step'; look = hero; yield* speak('open-wrong'); fluff = 0.5; yield* aboutRing()
      // For a moment it is quiet. Then he gets up while he says it, in three goes.
      look = null; yaw = LIE.yaw; act = 'crawl'; yield* wait(0.3); if (!S.friend) pip.act = 'listen'; fluff = 0.2; look = hero; const w = say('open-kin'); yield* wait(w * 0.6); act = 'lie'; yield* wait(w * 0.4); act = 'crawl'; const v = say('open-kin', false, 1); yield* wait(v * 0.55); act = 'mend'; yield* wait(v * 0.45); act = 'kneel'; yield* speak('open-kin', false, 2); upTo(2); yield* aboutRing()
    } else { S.button = true; look = hero; act = 'crawl'; yield* wait(0.6); act = 'kneel'; yield* wait(0.5) }
    // His name first. Then for two breaths nobody says anything: the ring gets up out of the grass, and opens.
    if (S.part < 3) { fluff = 0; act = 'stand'; yaw = face(hero); yield* wait(0.45); look = hero; const e = T() + say('open-name'); yield* wait(1.3); upTo(3); yield* until(() => T() >= e) }
    S.ringSaid = true; look = wheel; yaw = face(wheel); wheel.wake(); yield* until(() => !wheel.ring, 5); yield* until(() => wheel.news.includes('up'), 5); yield* wait(0.15)
    // It looks after a seed, and shakes the last blade of grass from its rim, while he speaks of it.
    if (here()) { look = hero; yaw = face(hero); wheel.act('look', { x: wheel.x - 60, y: wheel.y }); yield* wait(say('open-wheelie')); wheel.act('bow', hero); yield* wait(say('open-wheelie', false, 1)) }
    // One curve round the rock, and to sleep in the shade of the tree. He says where he lives, and sits down.
    wheel.roll(curve()); look = null; const e = T() + (here() ? say('open-mill') : 0); yield* sit(); yield* until(() => T() >= e - 1.4); look = null; S.done = true
  }
  /** Only if the child has touched the ring. */
  function* aboutRing(): Story { if (!S.ringAsked || S.ringSaid) return; S.ringSaid = true; const was = look; look = wheel; yield* speak('open-ring'); look = was }
  /** Below the rock or above it: on the side where nobody stands. */
  const curve = () => { const L = [{ x: 434, y: 734 }, { x: 446, y: 764 }, { x: 486, y: 779 }, { x: 532, y: 770 }, { x: 562, y: 742 }, { x: 556, y: 700 }, S.friend ? HOME : DOZE]; return dist(hero, L[0]) < 34 || dist(hero, L[1]) < 34 ? L.slice(1) : L }
  function* sit(): Story { act = 'stand'; if (Math.hypot(man.x - SEAT.x, man.y - SEAT.y) > 3) yield* walk(SEAT.x, SEAT.y); yaw = 1.36; act = 'sit' }
  /** So near to the end of the bench that it needs no more. */
  const seated = () => act === 'sit' && Math.hypot(man.x - SEAT.x, man.y - SEAT.y) < 8
  /** He has things to do. The child comes, or does not. As long as a kin has something with the child, until the first is a friend, and twenty seconds after that, he neither asks nor gives: he sits there and looks on. */
  function* free(first = 0): Story {
    S.mode = 'free'; S.turned = false; S.marks = false; S.play = 0; look = null; air.even = 0; hold = null; const blows = S.blows; let idle = T() + first, still = true, oil = T() + 26, oiled = 0
    for (;;) {
      const calm = S.friend && !api.busy(), may = calm && T() - (friendAt ?? T()) > 20; if (!quietly()) still = false
      if (S.yours && calm && T() - (friendAt ?? T()) > 2) { S.yours = false; if (dist(hero, man) < 260) { look = hero; yield* speak('open-yours'); look = null } }
      if (may && S.gift === 'none' && ((S.round > 0 && (S.pegs > 0 || S.blows > 1)) || S.blows > 3) && T() - S.lastBlow > 9 && quietly() && !api.boardOn() && hero.here === 0) { yield* give(); S.mode = 'free'; idle = T() + 2 }
      if (may && !S.wasOff && S.round > 0 && (S.gift === 'child' || S.gift === 'planted') && T() - Math.max(S.lastBlow, S.held) > 26 && !S.called && hat.on !== 'child' && quietly() && !api.boardOn() && hero.here === 0 && dist(hero, man) < 230) { yield* leave(); idle = T(); oil = T() + 26 }
      if (S.play && calm) { yield* show(); continue }
      if (T() > idle || !S.friend) {
        // While a kin has something with the child Wheelie is a ring and sleeps; afterwards it stands beside him.
        const bed = S.friend ? HOME : DOZE; if (!api.boardOn() && wheel.home() && !wheel.w.dozing && Math.hypot(wheel.x - bed.x, wheel.y - bed.y) > 14) wheel.roll(bed); else if (S.friend ? wheel.w.dozing && calm : wheel.home() && !wheel.w.dozing && !wheel.w.busy) { if (S.friend) wheel.roll(HOME); else wheel.act('doze') }
        // The wind brings the hat back to where it lay, if somebody has laid it down elsewhere.
        if (S.friend && calm && hat.on === 'ground' && Math.hypot(hat.x - HAT.x, hat.y - HAT.y) > 9) { air.puff = api.Tw(); hat.on = 'fly'; hat.u = 0; hat.from = [hat.x, hat.y, 6] }
        // To Wheelie with the oil can now and then, down on one knee; most of the time he just sits there.
        if (may && T() > oil && !api.boardOn() && wheel.home() && !oiled) { const x = wheel.x - 23, y = wheel.y + 2; if (can(0, x, y) && dist(hero, { x, y }) > 26) { yield* walk(x, y); yaw = face(wheel); act = 'mend'; hold = 'pin'; look = null; oiled = T() + 11 } else oil = T() + 9 }
        else if (oiled && T() > oiled) { oiled = 0; oil = T() + 34; hold = null }
        else if (!oiled && !seated()) { hold = null; yield* sit() }
      }
      const e = T() + 0.4; while (T() < e) { if (!quietly()) still = false; yield }
      if (hat.on === 'child' && dist(hero, man) < 38) { yield* thanks(); idle = T() + 1.5; oiled = 0; continue }
      // Whoever comes to him now is not sent away: he hears it when the other one has done.
      if (!may) { if (S.called) { look = hero; if (dist(hero, man) > 70) S.called = false; else calledAt = T() } else if (look === hero) look = null; continue }
      const by = quietly() && !api.boardOn() && hat.on !== 'child' && ((!still && !S.asked && dist(hero, man) < 66) || (S.blows > blows && T() - S.lastBlow > 1.8 && T() - S.lastBlow < 7 && dist(hero, man) < 210 && hero.here === 0)); if ((by && (!S.asked || (S.pegs === 0 && T() - askedAt > 25))) || (S.called && hat.on !== 'child' && dist(hero, man) < 60)) { S.called = false; S.asked = true; askedAt = T(); hold = null; yield* ask(); return }
      if (S.called && T() - calledAt > 9) S.called = false
      if (dist(hero, man) > 90) { if (S.asked && S.gift !== 'none') S.asked = false }
    }
  }
  let calledAt = 0, askedAt = -99
  /** Just to look at it: so many steps out and home again, and he goes on with his own things. */
  function* show(): Story { const n = S.play; S.play = 0; S.marks = true; yield* lineUp(false); yield* out(n, false); wheel.act('think', { x: START.x, y: START.y - 20 }); yield* until(() => wheel.w.news.includes('thought'), 5); yield* wait(0.4); S.marks = false; wheel.roll(HOME); yield* until(() => wheel.home() || S.play > 0, 9) }
  /** The end of the first meeting: away it rolls in one long curve, and he runs after it. Later they come home, and nobody makes a fuss of it. */
  function* leave(): Story {
    S.mode = 'off'; S.wasOff = true; hold = null; act = 'stand'; yaw = face(hero); look = hero; wheel.act('wave', hero); yield* wait(1.5); wheel.light(true); wheel.roll([{ x: 566, y: 742 }, { x: 540, y: 792 }, { x: 494, y: 838 }, { x: 512, y: 894 }, { x: 566, y: 934 }, GATE]); yield* wait(0.7); look = wheel; say('wheelie-off'); yaw = face(wheel); yield* wait(1.4); act = 'wave'; yield* wait(0.5); act = 'stand'; say('wheelie-off', false, 1)
    look = null; yield* run(GATE.x - 12, GATE.y, 104); yield* until(() => wheel.home(), 12); wheel.beyond({ x: 616, y: 1160 }); steps = [{ x: 588, y: 1085 }]; fast = 104; yield* until(() => !steps.length && wheel.home(), 6)
    S.away = true; wheel.light(false); S.mode = 'free'; yield* wait(150); yield* until(() => !api.busy(), 600); S.away = false; steps = []; man.x = 594; man.y = 1200; wheel.put(612, 1090); wheel.beyond(GATE); yield* wait(1.6); steps = [{ x: GATE.x - 16, y: GATE.y - 6 }]; fast = 58; yield* until(() => !steps.length && wheel.home(), 9); wheel.roll(HOME); yield* sit()
  }
  function* run(x: number, y: number, v: number): Story { goTo(x, y, v); const e = T() + 12; while (steps.length && T() < e) yield }
  /** Off to somewhere else, or looking into something else: then he lets it be. */
  const gone = () => S.turned || hero.here !== 0 || dist(hero, { x: 470, y: 735 }) > 200
  function* letBe(): Story { api.say(null); steps = []; S.marks = false; act = 'wave'; look = hero; yaw = face(hero); yield* wait(1.2); look = null; yield* free() }
  /** He gets his hat back. While a kin has something with the child he only nods. */
  function* thanks(): Story { const mute = api.busy(); act = 'stand'; hold = null; yaw = face(hero); look = hero; yield* wait(0.45); hat.on = 'head'; S.hatBack = true; if (mute) { act = 'listen'; yield* wait(1); act = 'stand'; yield* wait(0.3); look = null; return } hero.glad = 1; yield* speak('open-hat') }
  /** The match. He asks once; a child that does not want it just goes on with something else. */
  function* ask(): Story {
    S.mode = 'ask'; S.turned = S.called = false; act = 'stand'; yaw = face(hero); look = hero; if (!wheel.home() && !wheel.w.ring) wheel.stop(); yield* wait(0.4)
    if (hat.on === 'head') { yield* speak('ask'); if (gone()) { yield* letBe(); return } act = 'wave'; yield* wait(0.45); hat.on = 'fly'; hat.u = 0; hat.from = [man.x, man.y + 1, 52]; air.puff = api.Tw() + 0.2; yield* wait(1.5) }
    air.even = 1; const own = air.puff; air.puff = -99; S.reach = Math.ceil(reckon(speed(LINE - 50, 735, api.Tw())) / 22) * 22; air.puff = own
    yield* wait(say('wind-ask')); if (gone()) { yield* letBe(); return } act = 'feel'; yaw = Math.PI - 0.5; look = null; yield* wait(say('wind-ask', false, 1)); say('wind-ask', false, 2); yield* wait(1.2); if (gone()) { yield* letBe(); return } yield* match()
  }
  /** Wheelie goes back to where the hat lies and stands there with its face to the wind, and he goes along beside it. */
  function* lineUp(he = true): Story {
    S.marks = true; if (dist(hero, START) < 26) step1(hero, START); const there = () => wheel.home() && Math.hypot(wheel.x - START.x, wheel.y - START.y) < 1.5, e = T() + 14; if (!there()) wheel.roll(START); if (he) { act = 'stand'; yield* walk(START.x + 37, START.y + 14, 58); act = 'kneel'; yaw = Math.PI + 0.2 }
    // Somebody stands on its place: they are asked, politely, to make a little room.
    while (!there() && T() < e) { if (wheel.home()) { if (dist(hero, START) < 30) step1(hero, START); wheel.roll(START); yield* wait(0.5) } yield } wheel.put(START.x, START.y); yield* wait(0.15)
  }
  /** One step aside, for a child that stands in the way. */
  const step1 = (b: Someone, at: { x: number; y: number }) => { if (b.path.length || b.hop) return; const q = [[at.x - 8, at.y + 38], [at.x + 36, at.y + 26], [at.x - 38, at.y + 24], [at.x + 38, at.y - 14], [at.x - 38, at.y - 16]].filter(([x, y]) => can(0, x, y)).sort((a, c) => Math.hypot(a[0] - b.x, a[1] - b.y) - Math.hypot(c[0] - b.x, c[1] - b.y))[0]; if (q) api.walk(b, q[0], q[1], 62) }
  /** So many steps, each as long as one of his, and at each it stands for a moment: one can count along. At the water it stays on the bank. */
  function* out(n: number, he = true): Story {
    let m = clamp(Math.round(n), 1, PLACES); while (m > 1 && !can(0, START.x - PACE * m, START.y)) m--; wheel.steps(m, { x: 0, y: START.y }); const e = T() + 24; let there = false, t0 = 0
    while (!there && T() < e) {
      yield; there = wheel.news.includes('there')
      if (wheel.w.hold) { t0 += api.dt(); if (t0 > 0.5) { t0 = -1.5; hero.path = []; step1(hero, { x: wheel.x - 20, y: wheel.y }) } } else t0 = 0
      if (he && Math.abs(man.x - wheel.x - 24) > 13 && !steps.length) goTo(clamp(wheel.x + 22, 20, 620), START.y + 15, 58)
    }
    steps = []; if (m < n) { wheel.act('point', { x: wheel.x - 60, y: wheel.y }); yield* wait(1.3) }
  }
  function* match(): Story {
    S.mode = 'match'; S.round++; const mine = Math.round(S.reach / PACE); throws.length = 0; partner(); let blows = S.blows
    yield* lineUp(); look = hero; yaw = Math.PI + 0.3
    // The child has the first go, whenever it likes. If it has gone off, he goes back to his oil can.
    let away = 0, told = false, point = T() + 8; const T0 = T()
    for (;;) { yield; if (throws.some((q) => q.match)) break; away = gone() ? away + api.dt() : 0; if (away > 2.5) { yield* letBe(); return } if (S.blows > blows) { blows = S.blows; told = true; say('wind-line') }
      /* If nothing comes for a while he shows the place behind the rock, without a word. */ if (T() > point && quietly() && !gone()) { point = T() + 15; look = { x: (LINE + ROCK.x) / 2, y: 741 }; yaw = Math.PI - 0.1; act = 'show'; yield* wait(1.7); act = 'kneel'; yaw = Math.PI + 0.3; look = hero }
      if (hat.on === 'child') { yield* thanks(); yield* free(); return } if (!told && T() - T0 > 5 && hero.x > LINE + 4 && hero.x < HAT.x + 60 && Math.abs(hero.y - 735) < 40 && quietly()) { told = true; say('wind-line') } }
    const c = throws.find((q) => q.match)!; yield* turn(mine); const h = throws.filter((q) => q.who === 'he').pop()!
    yield* until(() => !!c.at && !!h.at, 12); yield* wait(0.5); if (gone()) { yield* letBe(); return } S.mode = 'ask'; const knew = c.x >= HAT.x - S.reach * 0.85
    if (c.best < h.best) {
      S.losses = 0; S.wins++; wheel.bow(hero); pip.glad = 3; pip.act = 'glad'; act = 'laugh'; yaw = face(hero); look = hero; toss = 1.1; yield* wait(1.5)
      if (!knew) { act = 'stand'; yield* speak('won-luck'); yield* match(); return }
      yield* wait(0.5); act = 'show'; yield* speak(c.best < 13 ? 'wind-won' : 'wind-won-near'); if (gone()) { yield* letBe(); return } yield* pins(); return
    }
    // He crouches down to the seeds, and wonders. They stay where they are.
    S.losses++; const m = h.at!, short = m.b.x * 2 < HAT.x - 5; yield* walk(clamp(m.b.x * 2 - 14, ROCK.x + 22, 700), 752, 60); act = 'kneel'; yaw = -0.6; look = { x: m.b.x * 2, y: m.b.y * 2 }; yield* wait(0.6)
    // After the first time only the wondering: the clue, not the news that it was lost.
    if (short ? S.losses > 1 : c.best > h.best + 12) yield* speak('wind-lost', false, 1); else yield* speak(short ? 'wind-lost' : 'lost-other')
    yield* match()
  }
  /** Wheelie walks so many steps out, and he goes along. Where it stands he kneels down before it, so that his mouth is as high as the child's, and blows. False: he was not to blow there. */
  function* turn(n: number): Generator<void, boolean, void> {
    S.mode = 'his turn'; look = wheel; yaw = Math.PI; act = 'stand'; yield* out(n)
    // Nearer than the string nobody blows, he neither. It has walked there all the same.
    if (wheel.x > LINE + 2) { wheel.act('point', { x: LINE, y: 740 }); yaw = face({ x: LINE, y: 740 }); look = { x: LINE, y: 740 }; yield* wait(say('wind-line')); return false }
    yield* wait(0.3); const px = clamp(wheel.x, 330, 620), py = 738; if (dist(hero, { x: px, y: py }) < 34) { hero.path = []; const at = [[px - 33, py - 22], [px + 30, py - 24], [px - 36, py + 24], [px, py + 34]].find(([x, y]) => can(0, x, y) && Math.hypot(x - wheel.x, (y - wheel.y) * 1.6) > 26); if (at) api.walk(hero, at[0], at[1], 62) }
    if (Math.hypot(man.x - px, man.y - py) > 5) yield* walk(px, py, 64)
    look = null; yaw = -0.05; act = 'puff'; yield* wait(1.2); shoot('he', man.x, man.y, true); yield* wait(1.2); act = 'step'; look = { x: HAT.x, y: HAT.y }; return true
  }
  /** The child has worked it out. Wheelie opens a small sheet of light: one knob, nine places. It walks as many steps as the knob says, and there he blows. */
  function* pins(): Story {
    S.mode = 'pins'; const keep = throws.filter((q) => q.who === 'child').pop(); S.spotX = keep?.x ?? LINE; yield* lineUp(); yaw = face(hero); look = hero; yield* speak('peg'); wheel.act('look', hero); S.wantPins = true; api.near(); const T0 = T()
    for (;;) {
      S.go = false; let away = 0; while (!S.go) { yield; away = dist(hero, wheel) > 240 || hero.here ? away + api.dt() : 0; if (away > 2.5 || (T() - T0 > 240 && !api.boardOn())) { S.wantPins = false; S.spotX = 0; api.board(false); yield* free(); return } }
      api.board(false); S.wantPins = false; throws.length = 0; if (keep) throws.push(keep); act = 'stand'; const n = S.knob
      if (!(yield* turn(n))) { if (gone()) { S.spotX = 0; yield* letBe(); return } S.mode = 'pins'; yield* lineUp(); look = hero; yaw = face(hero); S.wantPins = true; api.near(); continue }
      const h = throws.filter((q) => q.who === 'he').pop()!; yield* until(() => !!h.at, 12); yield* wait(0.5); if (gone()) { S.spotX = 0; yield* letBe(); return }
      if (h.best < 15) { S.pegs = 1; S.card = n; wheel.act('joy'); pip.glad = 3; act = 'laugh'; yaw = face(hero); look = hero; yield* wait(1.7); act = 'show'; yield* speak('peg-after'); S.lastBlow = T(); S.spotX = 0; yield* free(1); return }
      act = 'think'; look = h.at ? { x: h.at.b.x * 2, y: h.at.b.y * 2 } : hero; yield* wait(1.2); say('again'); S.mode = 'pins'; yield* lineUp(); look = hero; yaw = face(hero); S.wantPins = true; api.near()
    }
  }
  /** Not for winning, and not said before. He comes over, goes down on one knee, and holds it out. */
  function* give(): Story {
    S.mode = 'give'; S.gift = 'his'; let to: number[] | null = null, best = 1e9; for (const s of [-1, 1]) for (const q of [27, 34]) { const x = hero.x + s * q, y = hero.y + 1, c = q + (s > 0 ? 12 : 0) + (dist(pip, { x, y }) < 26 ? 9 : 0) + (dist(wheel, { x, y }) < 30 ? 30 : 0); if (c < best && can(0, x, y)) { best = c; to = [x, y] } } if (!to) { S.gift = 'none'; return }
    hold = null; act = 'stand'; yield* walk(to[0], to[1], 52); yaw = face(hero); look = hero; act = 'give'; hold = null; S.held = T(); hero.path = []; hero.yaw = Math.atan2(man.y - hero.y, man.x - hero.x); yield* wait(0.9); yield* speak('gift-ribbon-first')
    // It is there to be taken: by touching it, or by just staying. If the child goes, he plants it here, and it is the child's all the same.
    yield* until(() => S.gift === 'child' || dist(hero, man) > 90, 3); if (dist(hero, man) > 90 && (S.gift as string) !== 'child') { S.gift = 'planted'; S.flag = { x: man.x + Math.cos(man.yaw) * 13, y: man.y + Math.sin(man.yaw) * 9 + 1, yaw: 0 } } else S.gift = 'child'
    hold = null; act = 'stand'; yield* wait(0.6)
  }
  let story: Story = opening()
  /** The one with the leaves on its ears: it bursts out of the grass, goes two leaps with the wind, and one back. */
  const leapAway = () => { if (!S.hid) return; S.hid = false; pip.act = 'stand'; pip.mood = 'open'; pip.path = [{ x: 545, y: 706, hop: true }, { x: 568, y: 728, hop: true }, { x: 524, y: 718, hop: true }, { x: HIDE.x, y: HIDE.y, hop: true }]; pip.speed = 90; pip.mind = 9; pip.look = hero }
  /** The child's own partner sits down behind the stone, where the hat is. What its ears do there is there to be seen. */
  const partner = () => { if (!S.friend) return; S.hid = false; pip.to = 'partner'; pip.act = 'stand'; api.walk(pip, HAT.x - 19, HAT.y + 14, 80); pip.mind = 1e6 }
  let toss = 0
  const shoot = (who: 'child' | 'he', x: number, y: number, match: boolean) => { throws.push({ who, s: breath(x, y, die, 10), x, best: 1e9, at: null, age: 0, match: match && who === 'child' }); if (throws.length > 5) throws.shift() }
  const inLane = () => hero.x < LINE + 2 && hero.x > 300 && hero.y > 684 && hero.y < 796 && hero.here === 0
  const blow = () => {
    if (puff || (S.mode === 'his turn' && inLane()) || (S.gift === 'his')) return false
    hero.path = []; hero.yaw = 0.25; puff = { who: 'child', t: 0 }; return true
  }
  let mx = man.x, my = man.y
  // ---------- every picture
  const tick = (dt: number) => {
    if (S.mode === 'opening' && S.opened) { S.opened += dt; if (S.led && S.part < 3 && !S.left && (dist(hero, LIE) > 150 || hero.here)) { api.say(null); S.button = S.left = true; story = left() } }
    if (S.friend && (friendAt === null || (T() - friendAt < 20 && friendAt > 0 && api.busy()))) friendAt = T() < 1 && !api.busy() ? -99 : T()
    pace = dt ? [(man.x - mx) / dt, (man.y - my) / dt] : [0, 0]; mx = man.x; my = man.y
    wheel.sit(api.sunny(wheel.x, wheel.y), api.side(), gust(wheel.x, wheel.y - 20, api.Tw())); if (!S.away) wheel.step(dt)
    if (story.next().done) { S.mode = 'free'; story = free() }
    // The hat: on his boots, on the wind, behind the stone, in the child's hands, on his head.
    if (hat.on === 'boots') { hat.x = man.x - 19.5; hat.y = man.y - 4; hat.z = 15 + 0.6 * Math.sin(T() * 0.9); hat.tip = -0.12 }
    else if (hat.on === 'roll' || hat.on === 'fly') { hat.u = Math.min(1, hat.u + dt / (hat.on === 'roll' ? 2.7 : 1.5)); const u = hat.u, q = 1 - (1 - u) ** 1.7, over = hat.on === 'roll' ? curveOf(hat.from, q) : [lerp(hat.from[0], HAT.x, q), lerp(hat.from[1], HAT.y, q)]; hat.x = over[0]; hat.y = over[1]; hat.z = hat.on === 'roll' ? Math.max(0, hat.from[2] * (1 - u * 3)) + Math.abs(Math.sin(u * 9.4)) * 15 * (1 - u) ** 0.8 : hat.from[2] * (1 - u ** 1.7) + 26 * Math.sin(Math.PI * u) * (1 - u * 0.4); hat.tip = (1 - u) * 1.15 * Math.sin(u * 15) + 0.12 * (1 - u); if (u >= 1) { hat.on = 'ground'; hat.z = 0; hat.tip = 0 } }
    else if (hat.on === 'child') { const p = api.palm(); hat.x = p.x; hat.y = p.y; hat.z = p.up - 1; hat.tip = 0.12 }
    toss = Math.max(0, toss - dt)
    if (hat.on === 'ground' && (S.mode === 'free' || S.mode === 'match') && (S.hatWanted || !api.busy()) && dist(hero, hat) < 11 && hero.here === 0) { hat.on = 'child'; S.hatWanted = false }
    if (!wheel.ring || wheel.w.rise > 0.15) bedK = Math.max(0, bedK - dt * 0.5)
    // Wheelie, for the page.
    { const b = api.wheel; b.vx = (wheel.x - b.x) / (dt || 1); b.vy = (wheel.y - b.y) / (dt || 1); if (Math.hypot(b.vx, b.vy) > 400) b.vx = b.vy = 0; b.x = wheel.x; b.y = wheel.y; b.z = wheel.z; b.here = S.away ? 9 : 0 }
    // A breath: first the cheeks, then the seeds.
    if (puff) { puff.t += dt; hero.path = []; if (puff.t > 0.5) { puff = null; if (S.mode === 'match') api.say(null); const m = S.mode === 'match' && inLane(); shoot('child', hero.x, hero.y, m); S.blows++; S.lastBlow = T() } }
    for (const q of throws) { q.age += dt; for (const s of q.s) { fly(s, dt, api.Tw()); if (s.done && s.b.h >= 0) { const d = off(s); if (d < q.best) q.best = d } } if (!q.at && q.s.every((s) => s.done)) { q.at = q.s.filter((s) => s.b.h >= 0).sort((a, b) => off(a) - off(b))[0] ?? null } }
    // Pip, while it is not yet the child's friend, stays in the grass; as a partner it stays behind the stone.
    if (S.friend && pip.to === 'partner') { if (S.mode === 'free' || S.mode === 'give') { pip.to = ''; pip.mind = 0.5 } else { pip.mind = 1e6; if (!pip.path.length && !pip.hop) { pip.act = pip.glad > 0 ? 'glad' : 'sit'; pip.face = Math.PI - 0.7; pip.look = S.mode === 'match' ? hero : wheel } } }
    // The way of his feet, and his body.
    if (steps.length && Math.hypot(steps[0].x - man.x, steps[0].y - man.y) < 1.6) steps.shift()
    const f = S.focus, to = S.mode === 'match' || S.mode === 'his turn' || S.mode === 'pins' || S.mode === 'ask' ? 1 : S.left ? 0 : S.mode === 'opening' || S.mode === 'off' ? 0.75 : dist(hero, man) < 150 && hero.here === 0 ? 0.6 : 0; S.focus = f + clamp(to * (dist(hero, { x: 470, y: 735 }) < 230 ? 1 : 0) - f, -dt * 0.8, dt * 0.8); S.focusX = S.mode === 'opening' ? 482 : S.mode === 'off' ? 520 : 488; S.focusY = S.mode === 'opening' ? 706 : 722
    return { act, yaw, to: steps[0] ?? null, speed: steps.length > 1 ? fast : fast * 0.92, look, wind: 0.4 + gust(man.x, man.y - 30, api.Tw()) * 1.3, hold, hat: hat.on === 'head', fluff }
  }
  let absent = 0
  /** The child has walked off. A hand goes up, and he lies down again beside the ring and looks at the grass. When it comes back he goes on where he was. */
  function* left(): Story {
    if (hat.on === 'boots') { air.puff = api.Tw(); hat.on = 'roll'; hat.u = 0; hat.from = [hat.x, hat.y, hat.z]; leapAway() } look = hero; steps = []; fluff = 0; act = man.rig.hip[2] > 20 ? 'wave' : 'hush'; yield* wait(1.3); if (act === 'wave') { act = 'kneel'; yield* wait(0.7) } act = 'crawl'; yaw = LIE.yaw; look = null; yield* wait(0.7); act = 'lie'
    let e = T() - 2.7; for (;;) { yield; const near = hero.here === 0 && dist(hero, LIE) < 136; const d = T() - e; e = T(); if (!near) absent += d; /* Away for eleven seconds altogether, or still after the time the whole of it would have taken. */ if (!near && (absent > 13 || (absent > 4 && S.opened > 45))) S.loose = true; if (near && !(S.loose && (api.busy() || (S.friend && T() - (friendAt ?? T()) < 20)))) break }
    S.left = false; look = hero; yield* wait(0.5); yield* opening()
  }
  const curveOf = (a: number[], u: number) => { const P = [[a[0], a[1]], [478, 703], [520, 706], [HAT.x + 9, 722], [HAT.x, HAT.y]], n = P.length - 1, k = Math.min(n - 1, Math.floor(u * n)), v = u * n - k, p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(n, k + 2)]; return [0, 1].map((i) => 0.5 * (2 * p1[i] + (p2[i] - p0[i]) * v + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * v * v + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * v ** 3)) }

  // ---------- what is painted of all this
  function* prepare(): Story { const H = makeHat(); for (let i = 0; i < 9; i++) { const p: any = H(0.6, (i - 4) * 0.32, (i - 4) * 0.12), w = p.x1 - p.x0 + 2, h = p.y1 - p.y0 + 2, c = document.createElement('canvas'); c.width = w; c.height = h; const o = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + p.x0 - 1, Y = y + p.y0 - 1; if (X >= 0 && Y >= 0 && X < p.W0 && Y < p.H0) o[y * w + x] = p.art[Y * p.W0 + X] } c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(o.buffer), w, h), 0, 0); hats.push({ c, x: -(p.ox - p.x0 + 1) / A, y: -(p.oy - p.y0 + 1) / A, w: w / A, h: h / A }); yield } }
  const shade = layer(-14, -7, 28, 14, (q) => glow(q, 0, 0, 13, 6, '#0c2c3c', 0.6))
  const theHat = (g: G) => { const p = hats[clamp(Math.round(hat.tip / 0.32) + 4, 0, 8)]; if (p) put(g, p, hat.x, hat.y - hat.z) }
  /** On the ground, under all that stands: the string, the places of the steps, the seeds that lie there. */
  const under = (g: G) => {
    // Where the child stood when it won is a ring of trodden grass, on the way of the steps.
    if (S.mode === 'pins' || (S.mode === 'his turn' && S.spotX)) { g.strokeStyle = 'rgba(255,250,226,.8)'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(S.spotX, START.y + 1, 13, 6.5, 0, 0, TAU); g.stroke() }
    if (hat.on !== 'head' && hat.on !== 'child' && hat.on !== 'boots') { const k = 1 - clamp(hat.z / 60); g.globalAlpha = 0.9 * k; g.drawImage(shade.c, hat.x - 14 * k + 1, hat.y - 6 * k, 28 * k, 14 * k); g.globalAlpha = 1 }
    string(g)
    if (S.gift === 'planted') { g.globalAlpha = 0.7; g.drawImage(shade.c, S.flag.x - 5, S.flag.y - 2.4, 10, 5); g.globalAlpha = 1 }
  }
  const ribbonAt = (g: G, x: number, y: number, z = 0) => {
    // A stick, and four hand lengths of ribbon on it. It shows the air as it is, just here.
    const v = speed(x, y, api.Tw()), k = clamp((v - 0.6) / 3.4), T1 = api.rest() ? 1 : T(), Y = y - z, top = Y - 25; ribbon(g, [[x, Y], [x + 0.5, Y - 13], [x + 0.2, top]], 1.7, '#6b4630'); ribbon(g, [[x - 0.4, Y - 1], [x + 0.1, Y - 13], [x - 0.2, top + 0.5]], 0.6, '#c08c5c')
    let px = x + 0.4, py = top + 1.6; const L: number[][] = [[px, py]]; for (let i = 1; i <= 12; i++) { const f = i / 12, a = lerp(1.45, 0.06, k) + (0.18 + 0.42 * k * (1 - 0.4 * k)) * Math.sin(T1 * (2.2 + 5.5 * k) - i * 0.85) * f; px += Math.cos(a) * 2; py += Math.sin(a) * 2; L.push([px, py]) }
    const w = (u: number) => 2.9 - 0.9 * u; ribbon(g, L.map(([a, b]) => [a + 0.3, b + 0.9]), w, '#8f3b38'); ribbon(g, L, w, '#d9604a'); ribbon(g, L.map(([a, b]) => [a - 0.1, b - 0.7]), (u) => 0.9 * (1 - u * 0.6), '#f6a27c'); ribbon(g, [[x - 1.3, top + 0.6], [x + 1.6, top + 0.4]], 2, '#a94a40')
  }
  const string = (g: G) => { if (S.mode === 'opening' || S.round === 0) return; const y0 = LANE[0] + 2, y1 = LANE[1] - 2; for (const y of [y0, y1]) { ribbon(g, [[LINE, y], [LINE + 0.3, y - 7]], 2, '#6b4630'); ribbon(g, [[LINE - 0.4, y - 1], [LINE, y - 7]], 0.7, '#d2a06c') } g.strokeStyle = 'rgba(30,60,50,.35)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(LINE + 0.8, y0 - 3); g.quadraticCurveTo(LINE + 1.6, (y0 + y1) / 2 + 2, LINE + 0.8, y1 - 3); g.stroke(); g.strokeStyle = '#fff6dc'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(LINE, y0 - 5.4); g.quadraticCurveTo(LINE + 0.6, (y0 + y1) / 2 - 2, LINE, y1 - 5.4); g.stroke() }
  const table = (g: G) => {
    // One of its front legs is too short. Something flat has been pushed under it, and has been there for a long time.
    const [x, y] = BENCH_AT; g.save(); g.translate(x + 26, y + BENCH.y); g.rotate(S.book ? -0.05 : 0); g.translate(-26, -BENCH.y); bench(g, BENCH.x, BENCH.y); g.restore()
  }
  const wedge = (g: G) => {
    const [x, y] = BENCH_AT; if (!S.book) { const a = x - 22.5, b = y + 8.6; poly(g, [[a - 7.4, b - 1.5], [a + 6.2, b - 2.4], [a + 8, b + 0.7], [a - 6, b + 1.9]], 'rgba(18,42,46,.45)'); poly(g, [[a - 7, b - 2.4], [a + 6, b - 3.3], [a + 7.6, b - 0.4], [a - 5.6, b + 0.7]], '#5f9294'); poly(g, [[a - 5.6, b + 0.7], [a + 7.6, b - 0.4], [a + 7.6, b + 1], [a - 5.6, b + 2.1]], '#f0dfb6'); poly(g, [[a - 7, b - 2.4], [a - 5, b - 2.55], [a - 3.7, b + 0.55], [a - 5.6, b + 0.7], [a - 5.6, b + 2.1], [a - 7.1, b - 0.9]], '#9a4a50'); ribbon(g, [[a - 5.4, b + 1.4], [a + 7.4, b + 0.3]], 0.4, '#a98f70'); poly(g, [[a - 2.2, b - 8], [a + 2, b - 8], [a + 1.9, b - 1.6], [a - 1.8, b - 1.4]], '#7a4e3a'); poly(g, [[a - 2.2, b - 8], [a - 0.7, b - 8], [a - 0.5, b - 1.5], [a - 1.8, b - 1.4]], '#a97049') }
  }
  /** His stool, as long as he does not sit on it. */
  const stool = (g: G) => { const x = SEAT.x + 0.5, y = SEAT.y - 1; g.globalAlpha = 0.7; g.drawImage(shade.c, x - 10, y - 5, 20, 10); g.globalAlpha = 1; for (const [a, b] of [[-5, -2.4], [5, -2], [0.6, 1.6]]) ribbon(g, [[x + a * 0.55, y - 12], [x + a, y + b]], 1.6, '#5e3d30'); for (const [dy, c] of [[1.3, '#6b4630'], [0, '#a9744a'], [-0.7, '#c89562']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y - 12.6 + dy, 5.4 - (dy < 0 ? 1 : 0), 2.7 - (dy < 0 ? 0.6 : 0), 0, 0, TAU); g.fill() } }
  /** Where one of its steps ends a small light stands low over the grass; the one of the knob is brighter. */
  const mark = (g: G, n: number) => { const x = START.x - PACE * n, y = START.y, on = n === S.knob && (S.mode === 'pins' || S.mode === 'free' || (S.mode === 'his turn' && S.spotX > 0)), h = on ? 9 : 5; g.save(); glow(g, x, y - h, on ? 11 : 5, on ? 11 : 5, '#6ff0ee', on ? 0.75 : 0.45); g.fillStyle = on ? '#ffffff' : '#d8fffa'; g.beginPath(); g.arc(x, y - h, on ? 2.7 : 1.4, 0, TAU); g.fill(); g.restore() }
  /** How high the grass may stand where it is measured out. */
  const tread = (x: number, y: number) => (S.marks && y > START.y - 3 && y < START.y + 13 && x < START.x - 8 && x > START.x - PACE * PLACES - 12 ? Math.max(3, (y - START.y) * 0.8 + 3) : 99)
  /** Things that stand among the others: how far down each stands, and how it is painted. */
  const items = (): { y: number; f: (g: G) => void }[] => {
    const L: { y: number; f: (g: G) => void }[] = [{ y: BENCH_AT[1] + BENCH.y, f: table }, { y: BENCH_AT[1] + 19, f: wedge }]; if (man.act !== 'sit') L.push({ y: SEAT.y - 1, f: stool }); if (bedK > 0.03) L.push({ y: RING.y + 1.5, f: (g) => { g.globalAlpha = Math.min(1, bedK * 2); bed(g, RING.x, RING.y + 3 * (1 - bedK)); g.globalAlpha = 1 } })
    if (hat.on !== 'head') L.push({ y: hat.on === 'boots' ? man.y + 0.4 : hat.on === 'child' ? hero.y + (api.palm().away ? -0.5 : 0.5) : hat.y + (hat.on === 'ground' ? 0 : 3), f: theHat })
    if (S.marks) for (let n = 1; n <= PLACES; n++) if (can(0, START.x - PACE * n, START.y)) L.push({ y: START.y + 0.5, f: (g) => mark(g, n) }); if (S.gift === 'planted') L.push({ y: S.flag.y, f: (g) => ribbonAt(g, S.flag.x, S.flag.y) }); if (S.gift === 'his' && T() > S.held + 0.35) L.push({ y: Math.min(man.y, hero.y) - 1.5, f: (g) => ribbonAt(g, man.x + Math.cos(man.yaw) * 13, man.y + 1.5, 21) }); if (S.gift === 'child') { const p = api.palm(); L.push({ y: hero.y + (p.away ? -0.6 : 0.6), f: (g) => ribbonAt(g, p.x, p.y, p.up - 2) }) }
    // The clock that is blown is in the child's own hand, and is painted with it.
    for (const q of throws) for (const s of q.s) if (s.done && s.b.h >= 0) L.push({ y: s.b.y * 2, f: (g) => { const x = s.b.x * 2, y = s.b.y * 2, p = api.seedPic()[2]; if (p) { const z = 0.42; g.drawImage(p.c, x + p.x * z, y - 2.4 + p.y * z, p.w * z, p.h * z) } if (q.at === s && (q.match || S.mode !== 'opening') && S.round > 0 && S.mode !== 'free' && S.mode !== 'give') { g.globalAlpha = clamp((q.age - 3) * 2); g.strokeStyle = q.who === 'child' ? '#ff8a5e' : '#a9f0e2'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 6.5, 3.6, 0, 0, TAU); g.stroke(); g.globalAlpha = 1 } } })
    return L
  }
  /** Over all: the seeds that fly. */
  const over = (g: G) => { const P = api.seedPic(); if (!P.length) return; for (const q of throws) for (const s of q.s) if (!s.done) { const p = P[clamp(1.6 + s.b.vx * 0.03 + Math.sin(T() * 2.4 + s.w * 40) * 0.7, 0, 3) | 0], z = 0.62, x = s.b.x * 2, up = clamp(s.t * 4), h = lerp(q.who === 'child' ? 25 : 19, s.b.h * 2, up); g.globalAlpha = 0.28; g.fillStyle = '#123a3c'; g.beginPath(); g.ellipse(x, s.b.y * 2, 2, 1, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.drawImage(p.c, x + p.x * z, s.b.y * 2 - h + p.y * z, p.w * z, p.h * z) } }
  /** Somebody touches Wheelie. As long as it is a ring it opens an eye; as long as a kin is at it, it only looks. */
  const touch = () => { if (wheel.ring) { wheel.peek(); if (S.mode === 'opening') S.ringAsked = true; return 'ring' as const } if (S.mode === 'pins') return 'sheet' as const; if (S.mode !== 'free' || !wheel.home()) return 'busy' as const; if (S.friend && !api.busy()) return 'sheet' as const; if (wheel.w.dozing) wheel.w.nod(1.2); else if (!wheel.w.busy) wheel.act('look', hero); return 'look' as const }
  /** The last seed of the child's own that has come down, and where. */
  const ownSeed = () => { const q = throws.filter((k) => k.who === 'child' && k.at).pop(); return q ? { x: q.at!.b.x * 2, y: q.at!.b.y * 2 } : null }
  return { S, tread, get wheel() { return wheel }, folk, touch, ownSeed, hat, throws, tick, under, items, over, prepare, blow, inLane, puffing: () => !!puff, call: () => { if (S.mode === 'free') { S.called = true; calledAt = T() } }, start: () => { if (!S.opened) S.opened = 0.001 }, /** OURS. It has heard that: one eye opens for a moment, and it nods. */ nod: () => { if (wheel.w.dozing) wheel.w.nod(2) }, /** The child needs both hands: it lays the hat beside it, and there it stays. */ lay: () => { if (hat.on !== 'child') return; const q = [[-19, 5], [19, 6], [-15, -8], [0, 13]].map(([a, b]) => [hero.x + a, hero.y + b]).find(([x, y]) => can(0, x, y) && Math.hypot(x - pip.x, y - pip.y) > 17) ?? [hero.x - 14, hero.y + 4]; hat.on = 'ground'; hat.x = q[0]; hat.y = q[1]; hat.z = 0; hat.tip = 0.12; S.hatWanted = false }, /** They have met before: he is up, and at his things. */ skip: () => { S.hid = false; S.done = S.led = true; S.part = 3; const at = S.friend ? HOME : DOZE; wheel = makeWheel({ x: at.x, y: at.y, folk, doze: !S.friend }); bedK = 0; man.x = SEAT.x; man.y = SEAT.y; man.yaw = 1.36; act = 'sit'; yaw = 1.36; man.act = 'sit'; man.blend = 1; hat.on = 'ground'; hat.x = HAT.x; hat.y = HAT.y; hat.z = hat.tip = 0; S.opened = 1; S.button = true; story = free() },
    /** The light has been pushed to its place, and off it goes. */ go: () => { if (S.mode === 'pins') S.go = true; else if (S.mode === 'free') S.play = S.knob }, take: () => { S.gift = 'child' }, /** For looking at it from outside: as if the child had just won from here. */ won: (x: number) => { S.round++; S.wins++; S.mode = 'pins'; air.even = 1; throws.length = 0; throws.push({ who: 'child', s: [], x, best: 5, at: null, age: 9, match: true }); story = pins() }, plant: () => { S.gift = 'planted'; S.flag = { x: hero.x + 12, y: hero.y + 2, yaw: 0 } }, state: () => ({ mode: S.mode, hat: hat.on, gift: S.gift, act, x: man.x, y: man.y, reach: S.reach, lost: S.losses, won: S.wins, pegs: S.pegs, friend: S.friend, knob: S.knob, card: S.card, wheel: [+wheel.x.toFixed(1), +wheel.y.toFixed(1), wheel.w.mode, wheel.home()], away: S.away, best: throws.map((q) => [q.who, +q.best.toFixed(1), Math.round(q.x)]) }) }
}
