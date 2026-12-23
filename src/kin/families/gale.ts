/**
 * Wind and moving air: a long-legged hare whose two ears are windsocks. Whifflet, and grown, Galelop.
 *
 * What it shows: each ear is a real windsock (src/physics/sock.ts). Its mouth is held open and lets the air in, and it
 * feels the wind at the height and the place of its own mouth. Every 3 knots of wind lift one band more. The bands point
 * the way the air goes; over warm rock, where air rises, they tip up. Behind a rock one ear can hang while the other
 * streams.
 *
 * Growing up: the small one can count to 3 bands, the young one to 4, the grown one to 5, and it sits up into the faster
 * air. While it runs its ears feel its own speed too; they tell the wind only when it stands. When it asks something, or
 * with `tuck`, it folds them down its back like a scarf, so that they give no answer away. Asleep they lie on its back.
 *
 * Bits of its down come loose when it shakes itself, and now and then in a wind. They fly as the air does.
 *
 * Its joke, rare and only in air that lifts no band: an ear flops over its nose. It looks at it, puffs its cheeks and
 * blows it out of its face. The breath is wind as well, and fills the ear as wind does.
 *
 * It is met first as a stowaway behind the rail of an airship: `Intent.peek`. Then its ears hang over the rail.
 */
import { CP, DT, SP, clamp, mix, ramp01, roll, smooth } from '../math'
import { paddle } from '../body'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, PartOpts } from '../paper'
import { FORES, SIDES, hare, type Hare, type HareBuild, type HarePose } from '../plans/hare'
import { GUST, place } from '../strand'
import { BAND, bandsFor, newSock, sockStep, type Sock } from '../../physics/sock'
import type { KinSense } from '../sense'
import type { Design, Family, Kin, Plan, Stage } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    sky: p.ramp('#34375c', '#6b7db0', '#93aedb', '#b8d3ef', '#d9ecf9', '#f8fdff'),
    oat: p.ramp('#5a4048', '#c39c78', '#e6c79c', '#f8e4c0', '#fff5df', '#fffdf6'),
    honey: p.ramp('#54301f', '#b4671c', '#d98a24', '#f0a92f', '#fbc245', '#ffdb74'),
    cream: p.ramp('#5a4048', '#d0b390', '#efdcb6', '#fff4d8', '#fffcee', '#ffffff'),
    hole: p.color('#c4737c'),
    hole2: p.color('#eda9a0'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#1f7488'),
    glow2: p.color('#6fe0ec', 0.35),
    white: p.color('#dfe9f2'),
    blush: p.color('#ffab98'),
    brow: p.color('#fff5df'),
    nose: p.color('#e2766e'),
    noseHi: p.color('#ffa898'),
    mouth: p.color('#7c4a48'),
    dark: p.color('#6a2c3c'),
    tongue: p.color('#f4857c'),
    tooth: p.color('#ffffff'),
    grass: p.color('#4f8a35'),
    grass2: p.color('#8fc84e'),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: HareBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up. The muzzle: forward, up, its size. */
  head: [number, number, number]
  muzzle: [number, number, number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  /** The mouth of an ear, on the head: back, out, up; how wide it is and the tip; how many bands, how long; its stem. */
  ear: { f: number; l: number; u: number; r: number; tip: number; n: number; band: number; stem: number }
  /**
   * Folded away: how far back, out and up its stalks reach, in halves of the head, how far apart they lean if it stands side on, how
   * far down and out the ends hang from its chest and how high over it they come out from behind its head, how much more
   * the first band is drawn out than the middle one, how long a band hangs at most, and how wide, half.
   */
  fold: { f: number; l: number; u: number; apart: number; down: number; out: number; from: number; drawn: number; band: number; r: number }
  /** Half as thick: thigh, shin, fore leg; how long the hind foot is, and how thick. */
  leg: { thigh: number; shin: number; fore: number; foot: number; sole: number }
  tail: number
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      low: { rf: -2.4, ru: 4.8, cf: 1.6, cu: 6.4, hf: 1.4, hu: 5.4 }, tall: { rf: -1, ru: 5, cf: 0, cu: 8.6, hf: 0.8, hu: 5.6 },
      run: { rf: -3.4, ru: 6.2, cf: 2.8, cu: 6.8, hf: 2, hu: 4.8 },
      rump: 4.9, chest: 4.3, fore: 3.4, hind: -0.8, foreL: 2, hindL: 3.6, paw: { f: 3, l: 1.6, u: -2.6 }, stride: 0.7, peek: 9,
    },
    size: { w: 28, h: 26 },
    head: [5.8, 6.5, 5.6],
    muzzle: [4.6, -2.3, 2.6, 3.4, 2.6],
    eye: { at: [4.4, 3.5, 1.1], out: 0.6, w: 4, h: 6 },
    ear: { f: -2.6, l: 6.8, u: 8.8, r: 2.9, tip: 1.4, n: 3, band: 4.4, stem: 2.1 },
    fold: { f: -0.28, l: 0.68, u: 2.08, apart: 2.6, down: 4.4, out: 9.4, from: 2.4, drawn: 0.9, band: 9, r: 1.5 },
    leg: { thigh: 3.2, shin: 1.5, fore: 1.4, foot: 5, sole: 1.4 },
    tail: 2.3,
  },
  young: {
    build: {
      low: { rf: -4, ru: 6.6, cf: 2.6, cu: 10.4, hf: 1.6, hu: 7.6 }, tall: { rf: -1.6, ru: 7, cf: 0.2, cu: 14.6, hf: 1.2, hu: 7.8 },
      run: { rf: -5.6, ru: 10, cf: 5, cu: 11, hf: 3.2, hu: 6.6 },
      rump: 6.6, chest: 5.4, fore: 5, hind: -1.6, foreL: 2.5, hindL: 4.8, paw: { f: 4.2, l: 2, u: -3.6 }, stride: 1, peek: 11,
    },
    size: { w: 36, h: 37 },
    head: [7.2, 8.1, 7],
    muzzle: [5.9, -3, 3, 4.2, 3.2],
    eye: { at: [5.7, 4.4, 1.4], out: 0.6, w: 5, h: 7 },
    ear: { f: -3.4, l: 9.4, u: 12, r: 3.6, tip: 1.7, n: 4, band: 5, stem: 2.6 },
    fold: { f: -0.28, l: 0.69, u: 2.02, apart: 3.4, down: 7, out: 10.4, from: 1.1, drawn: 0.45, band: 8.4, r: 1.9 },
    leg: { thigh: 4.4, shin: 1.9, fore: 1.8, foot: 7.4, sole: 1.7 },
    tail: 3,
  },
  grown: {
    build: {
      low: { rf: -5.4, ru: 8.6, cf: 3.6, cu: 14.4, hf: 2.4, hu: 9 }, tall: { rf: -1.8, ru: 9, cf: 0.4, cu: 21.4, hf: 1.6, hu: 9.8 },
      run: { rf: -7.6, ru: 13.6, cf: 7, cu: 14.2, hf: 4.6, hu: 8 },
      sit: { rf: -5.2, ru: 8.6, cf: 2.4, cu: 20, hf: 2.4, hu: 10 },
      rump: 8.2, chest: 6, fore: 6.6, hind: -1.4, foreL: 2.9, hindL: 7, paw: { f: 5.2, l: 2.4, u: -4.6 }, stride: 1.36, peek: 12.5,
    },
    size: { w: 45, h: 54 },
    head: [8.2, 9.1, 7.9],
    muzzle: [6.8, -3.6, 3.4, 4.8, 3.7],
    eye: { at: [6.5, 5, 1.7], out: 0.6, w: 6, h: 8 },
    ear: { f: -4.2, l: 11.4, u: 14.2, r: 4.4, tip: 2, n: 5, band: 5.5, stem: 3.1 },
    fold: { f: -0.29, l: 0.7, u: 2.02, apart: 4, down: 10, out: 11.8, from: 1.2, drawn: 0.25, band: 8.4, r: 2.2 },
    leg: { thigh: 5.8, shin: 2.3, fore: 2.1, foot: 10, sole: 2 },
    tail: 3.6,
  },
}

/**
 * How much of its length an ear shows that points away from us or to us. The ground shows 0.45 of it. An ear is seen a
 * little more from above, so that each full band stands clear of the one before it: else the commonest wind is unreadable.
 */
const SEEN = 0.525
/** How many pieces a band is bent in: cloth has no corners. */
const FINE = 3
/** px on the paper from the root: x, y, z. */
interface Ear {
  sock: Sock
  /** Its mouth, on the paper. */
  hoop: number[]
  /** From the mouth to the tip, a place for the end of each band, and the same line in finer pieces. */
  line: Float64Array
  fine: Float64Array
  /** The wind it feels, m/s, for the test. */
  felt: { x: number; y: number }
  /** How far it is held aside, px, so that it hangs clear of the eyes. */
  aside: number
  /** Where that is going. It changes its mind only if that is clearly better, so that it does not fidget. */
  to: number
  /** How often it has changed its mind lately: each time makes the next less likely. */
  fuss: number
}
/** A bit of down in the air: its place on the map and its height, px, and how old it is. */
interface Down {
  x: number
  y: number
  h: number
  age: number
}
interface Living {
  ears: [Ear, Ear]
  /** 0 free, 1 folded down its back. */
  tuck: number
  /** The joke: which ear flops, how far over its nose, how hard it blows, how round its cheeks are. */
  joke: { ear: 0 | 1; over: number; blow: number; puff: number }
  /** A flick of one ear: which, how much of it is left, s, and how long until the next. */
  flick: { ear: 0 | 1; left: number; next: number }
  /** Which ear is held higher (1 its left, -1 its right), so that one does not stream into the other, and how much, px. */
  high: 1 | -1
  lift: number
  /** Its down leans with the wind: px to the right and down the paper. */
  sx: number
  sy: number
  downs: Down[]
  nextDown: number
  seen: Seen[]
  q: number[]
}

/** The joke begins after so many seconds of standing about, and comes again after so many. */
const JOKE_AT = 9
const JOKE_AGAIN = 90
const JOKE_LONG = 5.2
/** Only in air that does not fill one band: then there is nothing to read that it could hide, m/s. */
const JOKE_WIND = BAND * 0.9
/** How fast its breath goes, m/s. */
const PUFF = 9

/** Where the bands of an ear are when a steady wind has blown for a while: for a page that asks for less motion. */
function settle(s: Sock, x: number, y: number, z: number) {
  const speed = Math.hypot(x, y, z)
  const up = bandsFor(speed, s.bands.length)
  let before = 1
  for (let i = 0; i < s.bands.length; i++) {
    const b = s.bands[i]
    b.full = clamp(up - i, 0, 1) * clamp(before / 0.85, 0, 1)
    before = b.full
    const c = Math.cos((b.full * Math.PI) / 2)
    const q = Math.sin((b.full * Math.PI) / 2) / (speed || 1)
    const bx = x * q
    const by = y * q
    const bz = z * q - c
    const m = Math.hypot(bx, by, bz) || 1
    b.x = bx / m
    b.y = by / m
    b.z = bz / m
    b.vx = b.vy = b.vz = 0
  }
  s.fresh = true
}

/** Whether its ears are to be folded away: when it is told so, when it asks, and in its sleep. */
const tied = (k: Kin) => k.intent.tuck === true || k.act === 'ask' || k.act === 'sleep'

function step(look: Look, k: Kin<Hare, Living>, sense: KinSense) {
  const o = k.o
  const { head } = k.frames
  const still = k.intent.still === true
  const e = look.ear
  const rail = k.p.hidden ? (k.intent.peek?.rail ?? 0) : 0
  const w0 = sense.wind(0.6)
  const blow = Math.hypot(w0.x, w0.y)

  // ---- the joke ----
  const j = o.joke
  const idle = k.act === 'stand' && k.speed < 4 && !k.air && !still && !k.intent.tuck
  const c = idle && !k.p.hidden && k.at > JOKE_AT ? (k.at - JOKE_AT) % JOKE_AGAIN : 99
  if (c < DT * 1.5) j.ear = head.L[2] > 0 ? 1 : 0
  const on = c < JOKE_LONG && blow < JOKE_WIND
  const over = on ? ramp01(c, 0.1, 0.5) * (1 - ramp01(c, 3.9, 4.2)) : 0
  j.over += (over - j.over) * 0.3
  if (j.over < 0.005) j.over = 0
  // Two puffs. The first is not enough.
  const at = (from: number, to: number) => on && c > from && c < to
  j.puff += ((at(1.5, 2) || at(2.8, 3.5) ? 1 : 0) - j.puff) * (at(2, 2.4) || at(3.5, 4) ? 0.4 : 0.1)
  j.blow = at(2, 2.3) ? 0.7 : at(3.5, 4) ? 1.25 : 0
  if (on) {
    // It squints up at the thing on its nose.
    if (c > 0.6 && c < 4) {
      k.gazeY = c < 1.4 ? 1 : -1
      k.gazeX = 0
    }
    k.face.mouth = j.puff > 0.4 || j.blow ? 'o' : c > 4.1 ? 'open' : 'flat'
    k.face.glad = c > 4.25 ? 1 : 0
  }

  // ---- a flick of one ear, by itself, when no air moves it ----
  const fl = o.flick
  fl.left = Math.max(0, fl.left - DT)
  if (idle && !on && !k.placing && blow < BAND) {
    fl.next -= DT
    if (fl.next < 0) {
      fl.ear = roll(k.dice) < 0.5 ? 0 : 1
      fl.left = FLICK
      fl.next = (k.p.hidden ? 3 : 6) + roll(k.dice) * 6
    }
  }

  // ---- tied away, or free ----
  const hide = tied(k) ? 1 : 0
  o.tuck = still ? hide : clamp(o.tuck + clamp(hide - o.tuck, -DT * 3.2, DT * 3.2), 0, 1)
  // Its down keeps still as well while it hides the answer.
  const calm = k.intent.tuck || k.act === 'ask'
  const stir = still || calm ? 0 : Math.sin(k.t * 7) * Math.min(0.6, blow * 0.07)
  const sx = calm ? 0 : clamp(w0.x * 0.55 - k.vx * 0.014, -3.4, 3.4) + stir
  const sy = calm ? 0 : clamp((w0.y * 0.55 - k.vy * 0.014) * 0.6, -1.6, 1.6)
  o.sx += (sx - o.sx) * (still ? 1 : 0.12)
  o.sy += (sy - o.sy) * (still ? 1 : 0.12)
  loose(k, o, sense, blow, still, calm)

  // It holds one ear higher than the other in a wind: the one farther from us, or the one to windward. So the two do
  // not lie on one another, and the higher one streams over its head and not through it.
  const cos = Math.cos(k.yaw)
  const sin = Math.sin(k.yaw)
  const across = (-w0.x * sin + w0.y * cos) / (blow || 1)
  const who = head.L[2] + across * 0.2
  if (who > 0.12) o.high = 1
  else if (who < -0.12) o.high = -1
  const lift = o.high * ramp01(blow, 1.9, 3.6) * e.r * (1 - ramp01(Math.abs(w0.y) / (blow || 1), 0.75, 0.95))
  o.lift += (lift - o.lift) * (still ? 1 : 0.07)

  for (let i = 0; i < 2; i++) {
    const ear = o.ears[i]
    const side = i ? 1 : -1
    const nose = j.ear === i ? smooth(j.over) : 0
    const flick = fl.ear === i && fl.left > 0 ? Math.sin((1 - fl.left / FLICK) * Math.PI) : 0
    // It throws its ears up at the top of a glad leap, wide and high.
    const glee = k.act === 'glad' && !still ? smooth(clamp((k.h - k.floor) / 7, 0, 1)) : 0
    // A hare turns its ears: back as it runs, forward for the joke, down its back to fold them.
    const back = clamp(k.speed / 140, 0, 1) * (1 - nose)
    const t = smooth(o.tuck)
    // Seen from the side, the near one leans back and the far one forward, so that there are always two.
    const near = Math.max(0, side * head.L[2] - 0.3)
    // The near one leans back more yet when the air blows its way: what still hangs then hangs behind its eye.
    const ahead = ((w0.x * cos + w0.y * sin) / (blow || 1)) * ramp01(blow, 0.8, 1.8) * (1 - ramp01(blow, 6, 8))
    // And when a strong wind blows slantwise to us across its face, the near one is held higher, so that it streams over the brow.
    const slant = Math.max(0, (w0.x * Math.sign(cos)) / (blow || 1)) * ramp01(w0.y / (blow || 1), 0.2, 0.6) * ramp01(blow, 3.5, 7) * ramp01(side * head.L[2], -0.2, 0.3) * ramp01(sin, -0.4, -0.1)
    const apart = -side * head.L[2] * e.l * 0.32 - near * e.r * (0.6 + 1.5 * Math.max(0, ahead))
    const bed = k.act === 'sleep'
    // Folded away, the stalks stand up tall and the ears fall over behind: side on the near one leans back and the far one
    // forward, so that there are two of them from every side.
    const fold = k.p.hidden ? RAILED : look.fold
    const f = mix(mix(e.f + apart - back * e.l * 0.42, look.head[0] * 0.82, nose), bed ? -look.head[0] * 0.72 : look.head[0] * fold.f - side * head.L[2] * fold.apart, t)
    const l = mix(mix(e.l * (1 - 0.12 * back) + (flick * 0.5 + glee * 0.7) * e.r, look.head[1] * 0.2, nose), bed ? look.head[1] * (flank(k, side) ? 0.6 : 0.02) : look.head[1] * fold.l, t) * side
    const higher = Math.max(0, -side * o.lift) * (1.45 - 0.9 * Math.abs(head.L[2])) + Math.min(0, -side * o.lift) * 0.4 * (1 - Math.abs(head.L[2]))
    // With its head aslant, as it asks, it stretches the lower stalk by what the tilt takes from it.
    const dip = bed || k.p.hidden ? 0 : Math.max(0, side * k.head.roll.x) * look.head[1] * LIFTS
    const u = mix(mix(e.u - back * e.u * 0.12 + higher + (flick * 0.45 + glee * 0.9) * e.r + near * (0.5 + ramp01(blow, 1.8, 3.4) * 1.1) * e.r + slant * e.r * 2.5, look.head[2] * 1.18, nose), look.head[2] * (bed ? 0.7 : fold.u) + dip, t)
    place(head, f, l, u, ear.hoop)
    aside(look, k, ear, side, t > 0.2 || nose > 0, still)
    // A stem is no post: it bows the way the wind goes, and most of all in a strong one.
    const bow = ramp01(blow, 3, 9) * e.r * 2.1 * (1 - t) * (1 - nose) * (tied(k) ? 0 : 1)
    ear.hoop[0] += ear.aside * (1 - t) + (w0.x / (blow || 1)) * bow
    ear.hoop[1] += ((w0.y / (blow || 1)) * SP + 0.3) * bow
    // Behind a rail they always lie over it.
    if (rail) {
      ear.hoop[1] = Math.min(ear.hoop[1], -rail * CP - e.r * 0.4)
      ear.hoop[2] = Math.max(ear.hoop[2], 6)
    }
    const [X, Y, Z] = ear.hoop
    // Where it is in the world: the wind is asked for there.
    const high = -Y * CP + Z * SP + k.h
    const south = Y * SP + Z * CP
    const metres = Math.max(0.05, high / 60)
    const w = sense.wind(metres, X, south * SP)
    const rise = sense.rise(metres, X, south * SP)
    ear.felt.x = w.x
    ear.felt.y = w.y
    if (still) {
      settle(ear.sock, hide ? 0 : w.x, hide ? 0 : w.y, hide ? 0 : rise)
    } else {
      // Its own way through the air: running, leaping, turning, shaking its head.
      const spin = k.vyaw
      const own = {
        x: (k.vx - south * spin * (1 - t)) / 60,
        y: (k.vy + X * spin * (1 - t)) / 60,
        z: ((k.air ? k.vh : 0) + k.p.chestU.v * 0.5 + k.head.u.v * 0.4 + k.head.roll.v * l * -0.5) / 60,
      }
      // Its breath goes up under the ear that lies on its nose, and a little forward.
      const puff = nose * j.blow * PUFF
      const free = 1 - t
      sockStep(ear.sock, { x: w.x * free + puff * 0.3 * cos, y: w.y * free + puff * 0.3 * sin, z: rise * free + puff }, own, DT)
      // The flick runs down it like the crack of a whip.
      if (flick) for (const b of ear.sock.bands) b.vx += side * head.L[0] * flick * 1.1
    }
    line(look, k, ear, side, t, nose, still)
  }
}

/** How much of its tilt it makes good with the lower stalk; a little more than all of it, for from aslant that one is also nearer to us. */
const LIFTS = 1.35
/** Behind a rail its stalks stay short and the cloth hangs down over the rail: there is no back to be seen that it could lie on. */
const RAILED = { f: -0.42, l: 0.66, u: 1.14, apart: 0 }
/** How long a flick takes, s. */
const FLICK = 0.24

const at0 = [0, 0, 0]
/** How thick an ear is at a piece of its line, half, px. */
const thick = (e: Look['ear'], j: number) => mix(e.r, e.tip, Math.pow(j / (e.n * FINE), 0.85))

/**
 * An ear that hangs down past its face is held a little to one side, so that it covers no eye and, if there is room,
 * hangs clear of the head. A hare moves its ears about like this all the time.
 */
function aside(look: Look, k: Kin, ear: Ear, side: number, off: boolean, still: boolean) {
  const { head } = k.frames
  const [hf, hl, hu] = look.head
  const e = look.ear
  const { fine } = ear
  let to = 0
  if (!off) {
    const half = Math.hypot(hf * head.F[0], hl * head.L[0]) + 1.2
    const front = k.p.hidden || e.f * head.F[2] + e.l * side * head.L[2] > -1.5
    // Seen from the side it may hang beside its cheek: there is no room then to hold it clear of the head.
    const room = 1 - ramp01(Math.abs(head.L[2]), 0.45, 0.8)
    const most = Math.round(e.r * mix(1.8, 2.7, room))
    // How far to the left and right of the face the part of it reaches that hangs before the head, and before an eye.
    const reach = (from: number, down: number, out: [number, number]) => {
      out[0] = 1e3
      out[1] = -1e3
      for (let j = 2, i = 6; i < fine.length; i += 3, j++) {
        const r = thick(e, j)
        const y = fine[i + 1] - fine[1] + ear.hoop[1]
        if (y + r < from || y - r > down) continue
        const x = fine[i] - fine[0] + ear.hoop[0]
        if (x - r < out[0]) out[0] = x - r
        if (x + r > out[1]) out[1] = x + r
      }
    }
    reach(head.o[1] - hu * 0.5, head.o[1] + hu, A)
    let first = 0
    let last = -1
    if (front)
      for (const eye of [-1, 1]) {
        if (Math.cos(look.eye.out) * head.F[2] + Math.sin(look.eye.out) * eye * head.L[2] < 0.2) continue
        place(head, look.eye.at[0], look.eye.at[1] * eye, look.eye.at[2], at0)
        const x = at0[0]
        if (last < first || x < first) first = x
        if (last < first || x > last) last = x
        reach(at0[1] - look.eye.h / 2 - 0.5, at0[1] + look.eye.h / 2, B)
      }
    const wide = look.eye.w / 2 + 1.4
    // Outward rather than across the face.
    const outward = side * head.L[0]
    let best = 1e9
    let now = 1e9
    for (let s = -most; s <= most; s++) {
      let cost = Math.abs(s) * (s * outward < -0.3 ? 2.6 : 0.45)
      if (A[0] < A[1]) {
        const l = Math.min(A[1] + s - (head.o[0] - half), head.o[0] + half - (A[0] + s))
        if (l > 0) cost += (12 + l * 0.15) * room
      }
      if (last >= first && B[0] < B[1]) {
        const l = Math.min(B[1] + s - (first - wide), last + wide - (B[0] + s))
        if (l > 0) cost += 9 + l * 3
      }
      if (s === ear.to) now = cost
      if (cost < best) {
        best = cost
        to = s
      }
    }
    // With less motion wished for it chooses at once, so that no ear moves on its own seconds later.
    if (now < best + 2 + (still ? 0 : ear.fuss)) to = ear.to
  }
  ear.fuss = Math.max(0, ear.fuss - DT * 0.4)
  if (to !== ear.to) ear.fuss += 3
  ear.to = to
  ear.aside += (to - ear.aside) * (still ? 0.3 : 0.07)
  if (Math.abs(to - ear.aside) < 0.02) ear.aside = to
}
const A: [number, number] = [0, 0]
const B: [number, number] = [0, 0]

/** Bits of down that come off and fly with the air, at the same scale as its fur and its strands feel it. */
function loose(k: Kin<Hare, Living>, o: Living, sense: KinSense, blow: number, still: boolean, calm: boolean) {
  const { downs } = o
  if (still || calm || k.placing) {
    downs.length = 0
    return
  }
  o.nextDown -= DT * (k.act === 'shake' && k.at < 1 ? 60 : blow > BAND * 1.5 && k.act !== 'sleep' ? 1 : 0)
  if (o.nextDown < 0 && downs.length < 12) {
    o.nextDown = 6 + roll(k.dice) * 5
    const { mid } = k.frames
    const up = -mid.o[1] * CP + mid.o[2] * SP + k.h
    downs.push({ x: k.x + mid.o[0] + (roll(k.dice) - 0.5) * 14, y: k.y + (roll(k.dice) - 0.5) * 6, h: up + 4 + roll(k.dice) * 8, age: 0 })
  }
  for (let i = downs.length - 1; i >= 0; i--) {
    const d = downs[i]
    const X = d.x - k.x
    const Y = d.y - k.y
    const m = Math.max(0.05, d.h / 60)
    const w = sense.wind(m, X, Y)
    d.age += DT
    d.x += w.x * GUST * DT
    d.y += w.y * GUST * SP * DT
    d.h += (sense.rise(m, X, Y) * GUST - 5 + 9 * Math.exp(-d.age * 3) + 5 * Math.sin(d.age * 5 + i)) * DT
    if (d.h < 1 || d.age > 5 || Math.abs(d.x - k.x) > 80 || Math.abs(d.y - k.y) > 18 || d.h > 74) downs.splice(i, 1)
  }
}

/** The places along an ear on the paper: free in the wind, or folded down its back. */
function line(look: Look, k: Kin<Hare, Living>, ear: Ear, side: number, t: number, nose: number, still: boolean) {
  const { n, band } = look.ear
  const { fine, sock } = ear
  const { head } = k.frames
  const [hx, hy, hz] = ear.hoop
  const { bands } = sock
  const m = n * FINE
  // The mouth is held open by the ear itself: in still air it looks up and out, and the cloth falls over its lip. The
  // more wind goes in, the more it turns into the wind.
  const { L, F } = head
  const f0 = nose > 0.5 ? 1 : k.p.hidden ? 0.9 : -0.35
  const s0 = nose > 0.5 || k.p.hidden ? 0.2 : 1
  let ax = L[0] * side * s0 + F[0] * f0
  let ay = (L[1] * SP + L[2] * CP) * side * s0 + (F[1] * SP + F[2] * CP) * f0
  let az = 0.15
  const full = bands[0].full
  ax = mix(ax, bands[0].x, full)
  ay = mix(ay, bands[0].y, full)
  az = mix(az, bands[0].z, full)
  // Cloth bends over about a band and a half: each piece takes its way from the bands near it. Where the air blows away
  // from us or to us the bend is sharper: else what hangs would pull the last full band down behind the one before it.
  const wide = mix(0.8, 0.05, ramp01(Math.abs(bands[0].y), 0.3, 0.95) * full)
  let up = 0
  for (const b of bands) up += b.full
  const flap = still ? 0 : Math.min(1, up) * (up > n - 0.05 ? 0.75 : 1.15)
  let x = 0
  let y = 0
  let z = 0
  fine[0] = hx
  fine[1] = hy
  fine[2] = hz
  for (let j = 0; j < m; j++) {
    const c = (j + 0.5) / FINE
    let dx = 0
    let dy = 0
    let dz = 0
    const before = Math.max(0, wide - c)
    dx += ax * before
    dy += ay * before
    dz += az * before
    for (let i = 0; i < n; i++) {
      const part = Math.min(c + wide, i + 1) - Math.max(c - wide, i)
      if (part <= 0) continue
      dx += bands[i].x * part
      dy += bands[i].y * part
      dz += bands[i].z * part
    }
    const d = Math.hypot(dx, dy, dz) || 1
    x += (dx / d) * (band / FINE)
    y += (dy / d) * (band / FINE)
    z += (dz / d) * (band / FINE)
    // A wave runs down it, wider toward the tip. It goes up and down where the ear lies in the wind.
    const lies = Math.hypot(dx, dy) / d
    const wave = flap * lies * ((j + 1) / m) * Math.sin(sock.phase - j * 0.62)
    const at = j * 3 + 3
    fine[at] = hx + x
    fine[at + 1] = hy + y * SEEN - (z + wave) * CP
    fine[at + 2] = hz + y * CP + (z + wave) * SP
  }
  if (t > 0.01) tie(look, k, ear, side, t)
  for (let i = 0; i <= n; i++) for (let a = 0; a < 3; a++) ear.line[i * 3 + a] = fine[i * FINE * 3 + a]
}

/** Asleep it lies curled: the ear on the side of its tail lies over its flank, the other one along its back. */
const flank = (k: Kin, side: number) => side * k.frames.head.L[0] * k.frames.mid.F[0] < 0

/**
 * Folded over at half their height and down its back, like a scarf that is worn the wrong way round. The stalks still stand
 * up tall, so it is a hare from every side. Behind its head the cloth is out of sight from the front, so that it is no
 * headphones; under its cheeks both ends come out beside its body, with at least one band of honey and one of cream.
 * It hangs longer than it lies in the wind: what no air holds open is thin and long, and the upper bands, which carry the
 * lower ones, are drawn out the most. Nothing can be read from it now.
 */
function tie(look: Look, k: Kin<Hare, Living>, ear: Ear, side: number, t: number) {
  const { n, band } = look.ear
  const { fine, hoop } = ear
  const { chest, head, mid, rump } = k.frames
  const [hf, hl, hu] = look.head
  const b = look.build
  const way = k.o.q
  way.length = 0
  way.push(hoop[0], hoop[1], hoop[2])
  const add = (fr: Frame, f: number, l: number, u: number) => {
    place(fr, f, l, u, at0)
    way.push(at0[0], at0[1], at0[2])
  }
  if (k.act === 'sleep') {
    // Asleep they are laid back over its body like a blanket: one along its back, one down over its flank on our side.
    // Which is which goes by the side on which its tail lies.
    const near = mid.L[2] < 0 ? -1 : 1
    if (flank(k, side)) {
      add(rump, -b.rump * 0.5, near * b.rump * 0.3, b.rump * 0.12)
      add(rump, -b.rump * 1.02, near * b.rump * 0.3, -b.rump * 0.5)
      add(rump, -b.rump * 1.1, near * b.rump * 0.3, -b.rump * 1.6)
    } else {
      add(rump, b.rump * 0.1, 0, b.rump * 0.92)
      add(rump, -b.rump * 0.78, 0, b.rump * 0.74)
      add(rump, -b.rump * 1.7, 0, -b.rump * 0.4)
    }
  } else if (k.p.hidden) {
    add(head, -hf * 0.86, side * hl * 0.78, hu * 0.7)
    add(head, -hf * 0.86, side * hl * 0.94, -hu * 0.5)
    add(chest, -b.chest * 0.7, side * b.chest * 1.6, b.chest * 0.1)
    add(chest, -b.chest * 0.7, side * b.chest * 2.3, -b.chest * 2.2)
  } else {
    const { fold } = look
    // It runs low, and then the ends stream back a little and stay off the ground.
    const run = clamp(k.speed / 140, 0, 1) * b.chest
    const down = Math.min(fold.down, k.p.chestU.x - 2.4 * b.stride)
    // Side on the far end hangs a little farther back, so that both are seen.
    const back = -b.chest * (0.7 + 0.5 * Math.max(0, -side * chest.L[2]))
    add(head, -hf * 0.95, side * hl * 0.72, hu * 0.7)
    add(head, -hf * 0.95, side * hl * 0.8, -hu * 0.5)
    add(chest, back - run * 0.5, side * fold.out * 0.94, fold.from)
    add(chest, back - run * 1.8, side * fold.out, -down)
  }
  const last = way.length / 3 - 1
  const bed = k.act === 'sleep' || k.p.hidden
  // It ends where its way ends: no end drags on the ground because its way is short from this side.
  // Folded, its length is measured as it is seen, so that each band is.
  const deep = bed ? 1 : 0.2
  let whole = 0
  for (let i = 0; i < last * 3; i += 3) whole += Math.hypot(way[i + 3] - way[i], way[i + 4] - way[i + 1], (way[i + 5] - way[i + 2]) * deep)
  const tight = bed ? band : Math.min(look.fold.band, whole / n)
  let at = 0
  let x = hoop[0]
  let y = hoop[1]
  let z = hoop[2]
  for (let i = 1; i <= n * FINE; i++) {
    let left = (tight / FINE) * (bed ? 1 : 1 + look.fold.drawn * (1 - (2 * i - 1) / (n * FINE)))
    while (left > 0 && at < last) {
      const dx = way[at * 3 + 3] - x
      const dy = way[at * 3 + 4] - y
      const dz = way[at * 3 + 5] - z
      const d = Math.hypot(dx, dy, dz * deep)
      if (d > left) {
        x += (dx / d) * left
        y += (dy / d) * left
        z += (dz / d) * left
        left = 0
      } else {
        left -= d
        x += dx
        y += dy
        z += dz
        at++
      }
    }
    fine[i * 3] = mix(fine[i * 3], x, t)
    fine[i * 3 + 1] = mix(fine[i * 3 + 1], y, t)
    fine[i * 3 + 2] = mix(fine[i * 3 + 2], z, t)
  }
}

function draw(ink: Ink, look: Look, k: Kin<Hare, Living>, paper: Paper) {
  const { head, mid, chest, rump } = k.frames
  const o = k.o
  const { build, leg } = look
  const breath = k.act === 'sleep' ? Math.round(k.chest * 3) / 6 : Math.round(k.chest * 2) / 8
  const q = o.q
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const bodyZ = mid.o[2]
  const toUs = head.F[2]
  const size = build.stride
  const sx = Math.round(o.sx * 2) / 2
  const sy = Math.round(o.sy * 2) / 2
  const hz = Math.max(head.o[2], bodyZ - 30) + (toUs > -0.45 || k.act === 'sleep' ? 40 : 14)
  // Behind a rail nothing of it is seen below the rail but its ears and its paws.
  const { hidden } = k.p
  const rail = hidden ? -Math.round((k.intent.peek?.rail ?? 0) * CP) : undefined
  const part = (p: PartOpts) => paper.part(rail === undefined ? p : { ...p, floor: rail })

  if (!hidden) {
    // ---- the tail: a puff of down ----
    const tr = look.tail
    paper.part({ z: rump.F[2] > 0 ? bodyZ - 8 : bodyZ + 6, ramp: ink.cream, k: 1.4, bias: 0.02, locks: true, thin: true })
    const tf = -build.rump * 1.02
    const tu = build.rump * 0.1
    paper.ball(rump, tf - tr * 0.35, 0, tu + tr * 0.5, tr * 1.05, tr * 1.1, tr * 1.1)
    for (let i = -1; i <= 1; i++) {
      place(rump, tf - tr * 0.4, i * tr * 0.5, tu + tr * 0.6, q)
      place(rump, tf - tr * (1.3 - 0.3 * Math.abs(i)), i * tr * 1.1, tu + tr * (0.5 - 0.5 * i), q, 3)
      paper.limb(q[0], q[1], q[2], tr * 0.5, q[3] + sx * 0.7, q[4] + sy * 0.7, q[5], 0.5)
    }
    hindLegs(ink, look, k, paper)
  }

  // ---- fore legs, in socks as striped as its ears ----
  for (let i = 0; i < 4; i++) {
    if (!FORES[i]) continue
    if (hidden && k.p.peek.x < 0.3) continue
    const ft = k.p.feet[i]
    const side = SIDES[i]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    if (hidden) {
      // A paw on the rail, its toes over the edge.
      paper.part({ z: hz + 30, ramp: ink.honey, k: 1, shade: 1, thin: true, bias: 0.06 })
      const y = rail! + 0.5
      paper.limb(fx - 0.6 * size, y, 40, leg.fore * 1.1, fx + 0.6 * size, y, 40, leg.fore * 1.1)
      paper.limb(fx, y, 40, leg.fore, fx, y + leg.fore * 0.9, 41, leg.fore * 0.9)
      continue
    }
    place(chest, build.chest * 0.3, build.foreL * side * 1.1, -build.chest * 0.35, q)
    const held = k.p.up.x > 0.35 && ft.h > build.chest
    const near = side * chest.L[2]
    const front = held && chest.F[2] > -0.25 && !(near < -0.3 && chest.F[2] < 0.3)
    const z = held ? (front ? bodyZ + 9 + near : bodyZ - 9) : (chest.F[2] > 0.5 || near > 0.2 ? bodyZ + 3 + near : bodyZ - 12)
    const away = near < -0.2 && !held ? -0.16 : held ? 0.06 : 0
    paper.part({ z, ramp: ink.sky, bias: away, k: 1.4, shade: held ? 2 : 1, floor: ft.h < 0.5 ? Math.round(fy) + 1 : undefined, soft: true, frame: chest, tint: (p) => {
      if (p.along > 0.8) p.ramp = ink.honey
      else if (p.along > 0.62) p.ramp = ink.cream
    } })
    // The elbow is behind, the paw in front.
    const ex = (q[0] + fx) / 2 - c * (held ? 1.6 : 0.8) * size - (held ? side * s * 1.3 * size : 0)
    const ey = (q[1] + fy) / 2 + (held ? 1.4 * size : 0) - s * SP * 0.8
    const ez = (q[2] + fz) / 2
    paper.limb(q[0], q[1], q[2], leg.fore * 1.2, ex, ey, ez, leg.fore, 0, 0.45)
    paper.limb(ex, ey, ez, leg.fore, fx, fy - leg.fore * 0.8, fz, leg.fore * 0.95, 0.45, 0.88)
    if (!held) paper.limb(fx, fy - leg.fore * 0.7, fz, leg.fore * 1.05, fx + c * 1.3 * size, fy - leg.fore * 0.62 + s * 0.6 * size, fz + 1, leg.fore, 0.88, 1)
  }

  // ---- the body ----
  const len = Math.hypot(k.p.chestF.x - k.p.rumpF.x, k.p.chestU.x - k.p.rumpU.x)
  part({ z: bodyZ, ramp: ink.sky, k: 4, grad: 0.2, frame: mid, locks: true, tint: (p) => {
    // Oat below and in front, as far round as a bib goes.
    if (p.nu < -0.42 - 0.2 * Math.abs(p.nl)) p.ramp = ink.oat
  }, after: (p) => flecks(p, look, k) })
  paper.ball(rump, 0, 0, 0, build.rump + breath * 0.4, build.rump * 0.98 + breath * 0.4, build.rump + breath * 0.3)
  paper.ball(chest, 0, 0, 0, build.chest + breath * 0.6, build.chest * 0.98 + breath * 0.6, build.chest + breath * 0.6)
  // A waist: the middle is thinner the taller it sits.
  const slim = 1 - 0.18 * k.p.high.x - 0.1 * k.p.up.x
  paper.ball(mid, 0, 0, 0, len * 0.5 + build.chest * 0.6, build.chest * 0.96 * slim, build.chest * 0.96 * slim)

  // ---- the ruff of down at its chest: three soft locks that lean with the wind ----
  if (chest.F[2] > -0.45) {
    part({ z: bodyZ + 5, ramp: ink.oat, k: 1.6, bias: 0.08, shade: 1, thin: true, locks: true, soft: true })
    const r = build.chest
    paper.ball(chest, r * 0.42, 0, r * 0.3, r * 0.72, r * 0.82, r * 0.52)
    for (let i = -1; i <= 1; i++) {
      const a = i * 0.72
      place(chest, r * 0.42 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.72, r * 0.06, q)
      place(chest, r * 0.42 + Math.cos(a) * r * 0.8, Math.sin(a) * r * 1.12, -r * (i ? 0.62 : 0.98), q, 3)
      paper.limb(q[0], q[1], q[2], r * 0.42, q[3] + sx * 0.7, q[4] + sy, q[5], 0.6)
    }
  }

  // ---- head and ears ----
  for (let i = 0; i < 2; i++) earOf(ink, look, k, paper, i as 0 | 1, hz, part)
  const [hf, hl, hu] = look.head
  const [mf, mu, mrf, mrl, mru] = look.muzzle
  const puff = Math.round(o.joke.puff * 4) / 4
  paper.key(puff)
  if (k.act === 'eat') paper.key(Math.round((k.at % 4.2) * 10) + 1)
  part({ z: hz, ramp: ink.sky, k: 2.2, grad: 0.08, shade: 3, frame: head, group: 1, locks: true, thin: true, tint: (p) => {
    // The lower half of its face is the colour of oats, up to a point between the eyes.
    const a = Math.abs(p.l) / hl
    if (p.f > -hf * 0.25 && p.u < hu * (a < 0.24 ? 0.62 - a * 1.6 : 0.06 - 0.36 * a)) {
      p.ramp = ink.oat
      p.t += 0.12
    }
  }, after: (p) => face(ink, look, k, p) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl + puff * 1.2, mru + puff * 0.5)
  // Cheeks of down, ragged at the edge.
  for (const side of [-1, 1]) {
    paper.ball(head, hf * 0.26, side * hl * (0.56 + puff * 0.12), -hu * 0.42, hf * 0.56, hl * (0.42 + puff * 0.1), hu * 0.46)
    // The far cheek has one tuft only, or it would sit beside the eye.
    for (let i = side * head.L[2] < -0.25 && toUs > 0 ? 1 : 0; i < 2; i++) {
      place(head, hf * 0.1, side * hl * 0.74, -hu * (0.3 + i * 0.3), q)
      place(head, -hf * 0.12, side * hl * (1.2 - i * 0.12), -hu * (0.52 + i * 0.42), q, 3)
      paper.limb(q[0], q[1], q[2], hl * 0.26, q[3] + sx * 0.5, q[4] + sy * 0.4, q[5], 0.7)
    }
  }
  // A forelock of down: it stirs in the lightest air and lies flat over in a wind.
  part({ z: hz + 0.6, ramp: ink.sky, k: 1.6, bias: 0.14, shade: 0, thin: true, soft: true, bare: true, group: 1, ghost: true })
  for (let i = k.act === 'sleep' ? 2 : 0; i < 2; i++) {
    place(head, -hf * 0.05, 0, hu * 0.9, q)
    place(head, hf * (i ? 0.1 : 0.34), 0, hu * (i ? 1.42 : 1.2), q, 3)
    paper.limb(q[0], q[1], q[2], hl * 0.2, q[3] + sx * (i ? 1.1 : 0.8), q[4] + sy + Math.abs(sx) * 0.35, q[5], 0.6)
  }

  // ---- down in the air ----
  if (o.downs.length)
    paper.part({ z: hz + 90, ramp: ink.cream, ghost: true, after: (p) => {
      for (const d of o.downs) {
        const x = Math.round(d.x) - rx
        const y = Math.round(d.y - ry - d.h * CP)
        p.dot(x, y, ink.shine, true, 999)
        p.dot(x + (d.age * 3 & 1 ? 1 : -1), y - 1, ink.white, true, 999)
        p.dot(x + 1, y, ink.white, true, 999)
      }
    } })
  for (const d of o.downs) {
    paper.key(Math.round(d.x) - rx)
    paper.key(Math.round(d.y - ry - d.h * CP) + (d.age * 3 & 1) * 0.5)
  }
}

/** Hind legs: a thigh as round as a bun, a shin, and the long foot of a hare. */
function hindLegs(ink: Ink, look: Look, k: Kin<Hare, Living>, paper: Paper) {
  const { mid, rump } = k.frames
  const { build, leg } = look
  const q = k.o.q
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const bodyZ = mid.o[2]
  const size = build.stride
  for (let i = 0; i < 4; i += 2) {
    const ft = k.p.feet[i]
    const side = SIDES[i]
    const fx = ft.x - Math.round(k.x)
    const fy = ft.y - Math.round(k.y) - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const near = side * rump.L[2]
    const away = near < -0.2 ? -0.14 : 0
    // How far the foot is behind its hip tips its heel up.
    const dx = (ft.x - k.x) * c + ((ft.y - k.y) / SP) * s
    const behind = clamp((build.run.rf - dx) / (6 * size), 0, 1) * (1 - k.p.flop.x)
    const heel = clamp(behind + (ft.swing && !k.air ? 0.35 : 0) + (k.air ? clamp(k.vh / 200, 0, 1) * 0.8 : 0), 0, 1)
    const long = leg.foot
    // It stands on its toes when it pushes, else on the whole foot.
    const tx = fx + c * long * mix(0.52, 0.3, heel)
    const ty = fy + s * SP * long * mix(0.52, 0.3, heel)
    const tz = fz + s * CP * long * 0.4
    const hx = fx - c * long * mix(0.42, 0.5, heel)
    const hy = fy - s * SP * long * mix(0.42, 0.5, heel) - heel * long * 0.62
    const hz = fz - s * CP * long * 0.4
    const z = near > 0.2 ? bodyZ + 2.5 + near * 3 : near < -0.2 ? bodyZ - 14 : rump.F[2] > 0 ? bodyZ + 2 : bodyZ + 3
    place(rump, build.rump * 0.16, build.hindL * side * 0.86, -build.rump * 0.12, q)
    paper.part({ z: z - 0.4, ramp: ink.honey, bias: away + 0.02, k: 1, shade: 1, floor: ft.h < 0.5 && heel < 0.1 ? Math.round(fy + Math.max(0, s) * SP * long * 0.5) + 1 : undefined, tint: (p) => {
      if (p.along < 0.34) p.ramp = ink.cream
    } })
    paper.limb(hx, hy - leg.sole * 0.8, hz, leg.sole * 0.95, tx, ty - leg.sole * 0.8, tz, leg.sole * 1.1)
    // The thigh swings with the foot.
    const reach = clamp((dx - build.run.rf) * 0.22, -2.4, 2.4) * size
    place(rump, build.rump * 0.1 + reach, build.hindL * side * 0.84, -build.rump * 0.16 + Math.abs(reach) * 0.2, q, 3)
    paper.part({ z, ramp: ink.sky, bias: away, k: 2, shade: 1, soft: true, frame: rump })
    paper.limb(q[3], q[4], q[5], leg.shin * 1.2, hx, hy - leg.sole, hz, leg.shin)
    paper.ball(rump, build.rump * 0.1 + reach * 0.7, build.hindL * side * 0.9, -build.rump * 0.14, leg.thigh, leg.thigh * 0.5, leg.thigh)
  }
}

/** Small light flecks along its back and haunch, like a sky of small clouds. Always at the same places of the body. */
const FLECKS = [[-0.5, 0.5, 0.75], [-0.1, 0.62, 0.7], [0.3, 0.5, 0.8], [-0.75, 0.3, 0.7], [0.62, 0.4, 0.72], [-0.3, 0.2, 0.95], [0.12, 0.16, 0.98]] as const
const at3 = [0, 0, 0]
function flecks(p: Paper, look: Look, k: Kin<Hare, Living>) {
  const { mid } = k.frames
  const long = Math.hypot(k.p.chestF.x - k.p.rumpF.x, k.p.chestU.x - k.p.rumpU.x) / 2 + look.build.chest * 0.6
  for (const side of [-1, 1])
    for (const [f, l, u] of FLECKS) {
      if (l * side * mid.L[2] + u * mid.U[2] < 0.35) continue
      place(mid, f * long, l * side * look.build.rump * 0.95, u * look.build.rump * 0.95, at3)
      const x = Math.round(at3[0])
      const y = Math.round(at3[1])
      for (let i = 0; i < 2; i++) if (p.mine(x + i, y)) p.bump(x + i, y, 0.26)
    }
}

/** Scratch, filled and used at once. */
const U: number[] = []
function earOf(ink: Ink, look: Look, k: Kin<Hare, Living>, paper: Paper, i: 0 | 1, hz: number, part: (p: PartOpts) => void) {
  const { head } = k.frames
  const o = k.o
  const ear = o.ears[i]
  const e = look.ear
  const [hx, hy, h3] = ear.hoop
  const side = i ? 1 : -1
  const t = smooth(o.tuck)
  const nose = o.joke.ear === i ? smooth(o.joke.over) : 0
  // Whether it is before the head or behind it: its height does not count.
  const [hf, hl, hu] = look.head
  const deep = nose > 0.5 || k.p.hidden ? 9 : mix(e.f * head.F[2] + e.l * side * head.L[2], -hf * head.F[2] + hl * 0.3 * side * head.L[2], t)
  // Folded away it lies behind all of its body, if that is turned to us; the farther one also if it stands side on.
  const { chest, mid } = k.frames
  const behind = t > 0.5 && k.act !== 'sleep' && !k.p.hidden && chest.F[2] * 1.4 - side * chest.L[2] > 0.3
  const z0 = hz + (k.act === 'sleep' && t > 0.5 ? -3 : deep > 0.6 ? 3 : -3) + side * head.L[2] * 0.5
  const z = behind ? mid.o[2] - 16 : z0
  const l = ear.fine
  const { bands } = ear.sock
  const flat = mix(1, k.act === 'sleep' ? 0.84 : 0.66, t)
  const n = e.n
  const m = n * FINE
  // Folded away it is not a sock but the tall ear of a hare, bent over at its tip.
  const folded = t > 0.5 && k.act !== 'sleep' && !k.p.hidden

  // The way its mouth looks is the way its first piece goes, the other way round.
  let ax = l[6] - l[0]
  let ay = l[7] - l[1]
  let az = l[8] - l[2]
  const d = Math.hypot(ax, ay, az) || 1
  ax /= d
  ay /= d
  az /= d

  // The ear as every hare has it: it grows out of the head and widens to the mouth, in one curve.
  const q = [0, 0, 0]
  if (folded) {
    place(head, -hf * 0.16, side * hl * 0.42, hu * 0.62, q)
    const [x0, y0] = q
    const long = Math.hypot(hx - x0, hy - y0) || 1
    const vx = (hx - x0) / long
    const vy = (hy - y0) / long
    const front = head.F[2] > -0.25
    part({ z: z0 - 0.4, ramp: ink.sky, k: 1.2, shade: 1, thin: true, soft: true, bias: 0.04, tint: (p) => {
      // The soft inside, as long as the ear.
      const X = p.x + 0.5 - x0
      const Y = p.y + 0.5 - y0
      const a = (X * vx + Y * vy) / long
      if (front && a > 0.3 && a < 0.92 && Math.abs(X * vy - Y * vx) < e.stem * 0.46) p.fix = a > 0.55 ? ink.hole : ink.hole2
    } })
    paper.limb(x0, y0, q[2], e.stem * 0.95, mix(x0, hx, 0.55), mix(y0, hy, 0.55), h3, e.stem * 1.12)
    paper.limb(mix(x0, hx, 0.55), mix(y0, hy, 0.55), h3, e.stem * 1.12, hx, hy, h3, e.stem * 0.72)
  } else if (!(k.p.hidden && k.p.peek.x < 0.25)) {
    place(head, mix(-hf * 0.2, hf * 0.3, nose), side * hl * (k.act === 'sleep' && !flank(k, side) ? 0.02 : mix(0.5, 0.3, nose)), hu * 0.66, q)
    part({ z: z0 - 0.4, ramp: ink.sky, k: 1, shade: 1, thin: true, soft: true, bias: 0.04 })
    // It bends as a stem does: first up, then over.
    const mx = mix(q[0], hx, 0.42) - ax * 0.6
    const my = mix(q[1], hy, 0.58) - Math.max(0, 1 - Math.abs(ay)) * 0.4
    paper.limb(q[0], q[1], q[2], e.stem * 1.12, mx, my, h3, e.stem * 0.9 * flat)
    paper.limb(mx, my, h3, e.stem * 0.9 * flat, hx + ax * 1.2, hy + ay * 1.2, h3, e.r * 0.86 * flat)
  }

  // The cloth, in bands of honey and cream, narrower toward the tip.
  const r = (j: number) => {
    // Empty and folded it is as wide at its end as higher up: a soft flat strip.
    if (folded) return look.fold.r * (j < FINE ? 0.86 : 1)
    const c = j / FINE
    const full = Math.round(bands[Math.min(n - 1, c | 0)].full * 4) / 4
    return thick(e, j) * mix(0.68, 1.1, full) * flat
  }
  paper.part({ z, ramp: ink.honey, k: 0.3, shade: 2, thin: true, bias: 0.1, gain: 0.85, tint: (p) => {
    const at = p.along * n * 0.999
    if ((at | 0) % 2) p.ramp = ink.cream
    else p.t -= 0.03
  } })
  U.length = 0
  for (let j = 0; j <= m; j++) U.push(l[j * 3], l[j * 3 + 1], l[j * 3 + 2], r(j))
  // Its round end would stick out of the mouth: it begins a little farther in.
  for (let j = 0; j < 3 && !folded; j++) {
    U[j] = l[6 + j]
    U[4 + j] = mix(l[6 + j], l[9 + j], 0.5)
    U[8 + j] = mix(l[6 + j], l[9 + j], 0.8)
  }
  U[3] *= 0.93
  paper.tube(U, m + 1, 1)

  // The tip: the last band ends round, in its own colour, so that nobody counts it as one more.
  const at = m * 3
  const tx = l[at] - l[at - 6]
  const ty = l[at + 1] - l[at - 5]
  const long = Math.hypot(tx, ty) || 1
  const far = Math.min(1, long / ((2 * e.band) / FINE)) * e.tip * 0.7
  paper.part({ z: z + (l[at + 2] > l[at - 1] ? 0.2 : -0.2), ramp: n % 2 ? ink.honey : ink.cream, k: 0.6, shade: 0, thin: true, bias: 0.1, bare: true, ghost: true })
  paper.limb(l[at], l[at + 1], l[at + 2], r(m), l[at] + (tx / long) * far, l[at + 1] + (ty / long) * far, l[at + 2], r(m) * 0.8)

  // Laid flat in its sleep, or folded, the ear is shut.
  if (folded || (k.act === 'sleep' && t > 0.5)) return
  // The lip, with the soft inside of the ear. We look into it when the air blows away from us, and from above.
  const p2 = Math.hypot(ax, ay) || 1
  const ux = ax / p2
  const uy = ay / p2
  const open = az < 0.3
  const R = (e.r + 0.75) * flat
  // It is cut aslant, as the ear of a hare is. When the air blows away from us it lies low, and the full bands rise over it.
  const away = ramp01(-az, 0.4, 0.8) * bands[0].full * (1 - t)
  const thin = Math.max(open ? 0.4 : 0.28, mix(Math.abs(az), 0.5, away)) * R
  const cx = hx - ux * thin * 0.8 * away
  const cy = hy - uy * thin * 0.8 * away
  const pts: number[] = []
  for (let j = 0; j < 12; j++) {
    const a = (j / 12) * Math.PI * 2
    const u = Math.cos(a) * thin
    const v = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.85) * R
    pts.push(cx + ux * u - uy * v, cy + uy * u + ux * v)
  }
  // The rim is seen on the side the air comes in; on the other side the cloth begins at once.
  const inner = (x: number, y: number) => {
    const X = x + 0.5 - cx - ux * 0.7
    const Y = y + 0.5 - cy - uy * 0.7
    const u = (X * ux + Y * uy) / Math.max(0.7, thin - 0.4)
    const v = (-X * uy + Y * ux) / (R - 1)
    return u * u + v * v
  }
  paper.part({ z: open ? z + 0.3 : z - 0.2, ramp: ink.sky, k: 0.3, shade: 0, bias: 0.2, bare: open, soft: true, tint: (p) => {
    const d = open ? inner(p.x, p.y) : 2
    if (d < 1) p.fix = d < 0.45 || p.y + 0.5 < cy ? ink.hole : ink.hole2
  } })
  paper.flat(pts, 12, h3 + 1, 1.2)
}

const SMILE = ['m.m.m', '.mTm.']
const SMILE_BIG = ['m..m..m', '.mmTmm.']
const OPEN = ['mmmmm', 'mdTdm', '.ttt.']
const FLAT_ = ['.mmm.']
const OH = ['.mm.', 'mddm', '.mm.']
const CHEW = ['.mm..', 'm..m.']
const SIDE_ = ['m...', '.mm.', '..T.']
const SIDE_OPEN = ['mmm', '.Td', '..t']
const NOSE = ['nNn', '.n.']
const NOSE_BIG = ['nNNn', '.nn.']

const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()
function face(ink: Ink, look: Look, k: Kin<Hare, Living>, p: Paper) {
  const head = k.frames.head
  const { view, right } = faceView(head)
  // The eyes of a hare sit at the sides: in profile the eye is wide, and well behind the nose.
  const [ef, el, eu] = look.eye.at
  const seen = eyes(p, k, head, { ...specs.get(ink)!, at: view === 2 ? [ef * 0.62, el, eu] : look.eye.at, out: view === 2 ? 0.95 : look.eye.out, w: look.eye.w, h: look.eye.h }, k.o.seen)
  // When it holds its head aslant its eyes can meet: a line of fur is kept between them, or they are one dark bar.
  if (seen.length > 1 && !k.face.glad) {
    const [far, near] = seen
    const at = far.x > near.x ? near.x + near.w : near.x - 1
    const deep = far.x > near.x ? at - far.x : far.x + far.w - 1 - at
    if (deep >= 0 && Math.abs(far.y - near.y) < far.h) for (let j = -1; j <= far.h; j++) if (p.mine(at, far.y + j)) p.dot(at, far.y + j, ink.brow)
  }
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
  if (view === 3) return
  const [mf, mu, mrf, , mru] = look.muzzle
  const letters = { n: ink.nose, N: ink.noseHi, m: ink.mouth, d: ink.dark, t: ink.tongue, T: ink.tooth }
  const big = look.eye.w > 5
  place(head, mf + mrf * 0.8, 0, mu + mru * 0.78, at3)
  const x = Math.round(at3[0])
  const y = Math.round(at3[1]) + (view === 2 ? 1 : 0)
  const mouth = k.face.mouth
  // A blade of grass goes in at its mouth, a little at each bite.
  if (k.act === 'eat' && k.at % 4.2 > 1.9) {
    const left = Math.round((1 - ((k.at % 4.2) - 1.9) / 2) * look.head[0] * 0.8)
    const way = view === 2 ? (right ? 1 : -1) : right ? 1 : -1
    for (let i = 1; i <= left; i++) p.dot(x + way * (i + (view < 2 ? 1 : 0)), y + 2 + (i > 3 ? 1 : 0), i % 2 ? ink.grass2 : ink.grass, true)
  }
  if (view < 2) {
    const nose = big ? NOSE_BIG : NOSE
    stamp(p, x - (nose[0].length >> 1), y - 1, nose, letters)
    const m = mouth === 'open' ? OPEN : mouth === 'flat' ? FLAT_ : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : big ? SMILE_BIG : SMILE
    stamp(p, x - (m[0].length >> 1) + (view ? (right ? -1 : 1) : 0), y + 1, m, letters, view > 0 && !right)
  } else {
    const nx = right ? x - 1 : x
    p.dot(nx, y - 1, ink.nose)
    p.dot(nx, y, ink.nose)
    p.mine(nx + (right ? -1 : 1), y - 1) && p.dot(nx + (right ? -1 : 1), y - 1, ink.noseHi)
    const m = mouth === 'open' ? SIDE_OPEN : mouth === 'o' ? OH : SIDE_
    stamp(p, right ? x - m[0].length : x + 1, y + 1, m, letters, right)
  }
}

/**
 * Out of its depth a hare lies long in the water, its head up and its ears dry, and goes with all four feet, one after the
 * other. The plan has only its ways on the ground, so it is given another build for as long as it swims.
 */
function swims(look: Look): Plan<Hare> {
  const dry = look.build
  const { low, run, stride } = dry
  const long: HarePose = { rf: mix(low.rf, run.rf, 0.8), ru: low.ru + 1.2 * stride, cf: mix(low.cf, run.cf, 0.7), cu: low.cu + 0.6 * stride, hf: low.hf + stride, hu: low.hu + 0.4 }
  const wet: HareBuild = { ...dry, low: long, run: long, sit: dry.sit && long }
  const plan = hare(dry)
  return {
    ...plan,
    step(k) {
      const p = k.p
      const on = k.swim > 0.5 && !p.hidden
      p.build = on ? wet : dry
      // It does not hop in the water.
      if (on) p.moving = p.phase = 0
      plan.step(k)
      if (!on || k.air) return
      const c = Math.cos(k.yaw)
      const s = Math.sin(k.yaw)
      for (let i = 0; i < 4; i++) {
        const f = FORES[i] ? long.cf + stride : long.rf - 2 * stride
        const l = (FORES[i] ? dry.foreL : dry.hindL) * SIDES[i]
        paddle(k, p.feet[i], i, k.x + f * c - l * s, k.y + (f * s + l * c) * SP, (FORES[i] ? 5 : 4.4) * stride, (FORES[i] ? 4.4 : 3.2) * stride)
      }
    },
  }
}

function design(stage: Stage): Design<Hare, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.sky, 3) } })
  const { n, band } = look.ear
  const ear = (): Ear => ({ sock: newSock(n, (n * band) / 60), hoop: [0, 0, 0], line: new Float64Array(n * 3 + 3), fine: new Float64Array(n * FINE * 3 + 3), felt: { x: 0, y: 0 }, aside: 0, to: 0, fuss: 0 })
  return {
    pal: ink.p,
    size: look.size,
    plan: swims(look),
    // The grown one sits up tall on the ground, but it lies in the water: that must not come up to where it held its chin.
    float: stage === 'grown' ? 15 : undefined,
    make: (k) => {
      const o: Living = {
        ears: [ear(), ear()], tuck: tied(k) ? 1 : 0, joke: { ear: 0, over: 0, blow: 0, puff: 0 }, flick: { ear: 0, left: 0, next: 4 },
        high: 1, lift: 0, sx: 0, sy: 0, downs: [], nextDown: 5, seen: [], q: [],
      }
      const w = k.sense.wind(0.6)
      for (const e of o.ears) settle(e.sock, w.x, w.y, 0)
      return o
    },
    step: (k, sense) => step(look, k, sense),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const gale: Family = {
  subject: 'Wind and moving air',
  small: 'Whifflet',
  young: 'Whifflet',
  grown: 'Galelop',
  reading: 'Its ears fill with the wind: each band that stands out is 3 knots more, and they point where the air is going.',
  late: [
    'The ears show where the wind is going, not where it comes from. Ears that hang straight down mean still air.',
    'One band is 3 knots, about 5 and a half kilometres an hour. Windsocks at airfields are read the same way: at 15 knots they stand straight out.',
    'When the wind blows straight towards you or away from you, the ears look short. Look at how fat the bands are: a full band is fat, an empty one is thin.',
    'Near the ground the wind is slower, because grass and stones hold it back. That is why Galelop sits up tall.',
    'While it runs, its ears feel its own speed too. To read the wind, wait until it stands still.',
    'Behind a big rock the air is nearly still. At the edge of the shelter one ear can hang while the other one flies.',
    'Over warm ground the air goes up, and most of all over warm rock. The ears tip up with it.',
    'When it asks where a seed will land, it folds its ears down its back. Otherwise they would tell you the answer.',
    'No real hare has ears like these. Real hares listen with their long ears, and lose heat through them when they are hot.',
  ],
  design,
}
