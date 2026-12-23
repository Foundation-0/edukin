/**
 * Magnets and electricity: a shaggy calf. Tuggle, and grown, Lodehorn.
 *
 * What it shows, and nothing here is made up:
 *  - Electricity: its wool, and only its wool. The drier the air, the more locks stand up, one after the other, and the
 *    tuft of its tail opens from a limp tassel to a ball (src/physics/charge.ts). A hand that strokes it charges it more:
 *    in dry air that stays for a while, in damp air it leaks away at once. When it is charged very strongly, a small
 *    spark jumps in the wool of its back and it is a little less charged after. Never between the horns: magnets do not
 *    spark. Before a thunderstorm the wool stands up too. That is a sign of danger, so then it is worried and never glad,
 *    and it is another shape: flat on the ground, ears down, tail tucked in, and its hairs point up to the cloud. On a dry
 *    day it stands tall, with its hairs out to all sides.
 *  - Where a warm friend lies against it (`Intent.touch`), the air in its wool gets warmer and so drier, and slowly the wool
 *    rises on that side only. It likes that. Never while a storm is near.
 *  - Under the wool it has a warm belly of about 34 degrees, for it is an animal that makes its own heat. When it lies down
 *    beside a friend the wool parts there, and the friend is warmed.
 *  - Magnetism: black sand on the two tips of its horns, grains of the same mineral as the lodestone. Far from the stone
 *    a few grains hold on. Near it they grow to a beard, by the 3 / r^3 of src/physics/compass.ts. The two tips are
 *    opposite poles, so one beard leans to the stone and the other leans away from it.
 *
 * It carries no compass: beside a magnet that would only find the magnet.
 */
import { CP, DT, SP, TAU, clamp, follow, mix, ramp01, roll, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop } from '../body'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { FORE, SIDE, quad, type Quad, type QuadBuild } from '../plans/quad'
import type { KinSense } from '../sense'
import { GUST, place } from '../strand'
import { isRock, leansOn, sideOf } from '../touch'
import { newHeat, type HeatBody } from '../../physics/bodyheat'
import { dryCharge, sideCharge } from '../../physics/charge'
import { PULL_AT_1M } from '../../physics/compass'
import type { Contact, Design, Family, Kin, Plan, Stage, StrandDef, Touch } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    wool: p.ramp('#3d1c18', '#74401f', '#ad6c2e', '#d99a48', '#f2c270', '#ffe5a8'),
    fringe: p.ramp('#4a231a', '#96541f', '#d18c36', '#f0b95c', '#ffdb8c', '#fff2c4'),
    skin: p.ramp('#4a2030', '#a8585c', '#dc8c80', '#f6bca4', '#ffdcc4', '#fff0e0'),
    red: p.ramp('#380e20', '#7c1830', '#b8243a', '#e23e42', '#f9705a', '#ffb49c'),
    steel: p.ramp('#262840', '#5c6480', '#949eb4', '#c8d0dc', '#eef3f8', '#ffffff'),
    hoof: p.ramp('#241a20', '#3a2a30', '#543e42', '#745a58', '#987c72', '#c0a494'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#9a4a10'),
    glow2: p.color('#ffc53c', 0.35),
    white: p.color('#ead9c4'),
    blush: p.color('#ff9a78'),
    mouth: p.color('#8a4048'),
    dark: p.color('#6a2c3c'),
    tongue: p.color('#f2606c'),
    tongueLo: p.color('#b93a52'),
    sand: p.color('#1d1a28'),
    sandLit: p.color('#5b5a72'),
    spark: p.color('#ffffff', 1),
    spark2: p.color('#5fa8f0', 1),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: QuadBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up; and its muzzle: where and how big. */
  head: [number, number, number]
  muzzle: [number, number, number, number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  /** The coat: how low it hangs under the middle of the body, how many locks and how long. */
  hem: { at: number; n: number; long: number; wide: number }
  /** The rows of locks on the coat over the hem: how high round the body (radians), how many, and how long. */
  rows: [number, number, number][]
  /** Horns: half the width of the U, how high, how thick, and how much of each end is steel. */
  horn: { w: number; h: number; r: number; tip: number; up: number }
  /** How long the bristles of sand on a tip can get, px. */
  sand: number
  ear: number[]
  earR: [number, number, number]
  /** The tail as it hangs, and as it is held when it is glad or runs. */
  tail: number[]
  flag: number[]
  tailR: [number, number]
  /** Its tuft: how long it hangs, and how big a ball it is with all its hairs apart. */
  tuft: [number, number]
  leg: [number, number]
  hoof: [number, number]
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      spine: 5.6, rump: 5.4, chest: 5.4, stand: 8.7, hipF: 3.4, hipR: 3.6, hipL: 3.2, headF: 5.2, headU: 2.4, stride: 0.72, trotAt: 32, runAt: 92,
      low: 5.6, curl: { f: -1, l: 6.6, u: -1.6, yaw: 2.2 }, graze: { f: 6.6, u: -3 },
    },
    size: { w: 33, h: 28 },
    head: [6.1, 7.1, 6.5],
    muzzle: [4.6, 0, -3.1, 3.8, 5, 3.3],
    eye: { at: [4.1, 4.4, 0.8], out: 0.6, w: 4, h: 6 },
    hem: { at: -2.2, n: 11, long: 3.4, wide: 1.9 },
    rows: [[1.2, 4, 3], [0.45, 8, 3]],
    horn: { w: 5.1, h: 4.1, r: 1.6, tip: 0.13, up: 1.3 },
    sand: 2.6,
    ear: [-0.6, 6, 1.6, -1, 9.2, 1, -1.2, 12, -0.2],
    earR: [1.3, 2.1, 0.8],
    tail: [-4.6, 0, 2, -6.6, 0, 1.6, -7.2, 0, -1.4],
    flag: [-4.6, 0, 2, -7, 0, 4.4, -8, 0, 7.6],
    tailR: [1.3, 1],
    tuft: [3.6, 3],
    leg: [2.2, 1.9],
    hoof: [2.1, 1.5],
  },
  young: {
    build: {
      spine: 9, rump: 7.4, chest: 7.6, stand: 12.8, hipF: 6.8, hipR: 7, hipL: 4.8, headF: 7.6, headU: 5, stride: 1, trotAt: 44, runAt: 118,
      low: 7.8, curl: { f: -1.5, l: 9, u: -2.2, yaw: 2.2 }, graze: { f: 10.5, u: -5.6 },
    },
    size: { w: 46, h: 41 },
    head: [7.8, 9, 8],
    muzzle: [6.4, 0, -3.8, 4.8, 6.4, 4.4],
    eye: { at: [6.4, 4.9, 1.5], out: 0.6, w: 5, h: 7 },
    hem: { at: -3, n: 15, long: 4.8, wide: 2.3 },
    rows: [[1.25, 5, 4], [0.75, 9, 4.4], [0.15, 11, 4.4]],
    horn: { w: 7.7, h: 8, r: 2.3, tip: 0.12, up: 1.1 },
    sand: 4.2,
    ear: [-0.8, 7.6, 2.4, -1.4, 12, 1.8, -1.8, 16.2, -0.2],
    earR: [1.6, 2.8, 0.9],
    tail: [-6.4, 0, 3, -9.6, 0, 2.8, -10.8, 0, -1, -10.8, 0, -5],
    flag: [-6.4, 0, 3, -9.6, 0, 5.4, -11.2, 0, 9, -11.4, 0, 12.6],
    tailR: [1.7, 1.2],
    tuft: [5.4, 4.2],
    leg: [2.8, 2.4],
    hoof: [2.8, 1.9],
  },
  grown: {
    build: {
      spine: 12.6, rump: 9.6, chest: 10.2, stand: 17.8, hipF: 9.2, hipR: 9, hipL: 6.2, headF: 9.8, headU: 6.2, stride: 1.3, trotAt: 50, runAt: 128,
      low: 9.8, curl: { f: -2, l: 11.4, u: -2.6, yaw: 2.2 }, graze: { f: 13.5, u: -8 },
    },
    size: { w: 55, h: 55 },
    head: [9.6, 11, 10],
    muzzle: [7.8, 0, -5.4, 5.6, 7.6, 5.2],
    eye: { at: [7.6, 5.7, 0.9], out: 0.6, w: 6, h: 8 },
    hem: { at: -4, n: 18, long: 6.6, wide: 2.8 },
    rows: [[1.25, 6, 5], [0.8, 10, 5.6], [0.2, 12, 5.6]],
    horn: { w: 10.4, h: 10, r: 2.9, tip: 0.12, up: 1.45 },
    sand: 6,
    ear: [-1, 9.4, 2.8, -1.6, 14.6, 2, -2.2, 19.6, -0.6],
    earR: [1.9, 3.3, 1],
    tail: [-8.6, 0, 4, -12.8, 0, 4, -14.4, 0, -1, -14.4, 0, -6.6],
    flag: [-8.6, 0, 4, -12.6, 0, 7, -14.6, 0, 11.6, -14.6, 0, 16.4],
    tailR: [2.1, 1.4],
    tuft: [7.4, 5.4],
    leg: [3.9, 3.3],
    hoof: [3.8, 2.4],
  },
}

/**
 * How much of its wool stands up at a charge, 0 to 1. The first lock moves on an ordinary day, the last when it is about
 * to crackle: over the year the charge at noon lies about 0.25, and the driest air of all gives 0.85.
 */
export const woolUp = (charge: number) => Math.pow(clamp((charge - 0.05) / 0.75, 0, 1), 0.65)
/** From this charge on it crackles, and by how much a spark empties it. */
export const CRACKLE = 0.8
const EMPTIES = 0.55
/** How much faster a hand charges the wool than its own moving about does. */
const HAND = 7
/** Seconds that a charge stays in wool in which it leaks away as fast as it comes. */
const KEEPS = 6

/** How much sand the tips hold where the pull of the lodestone is k times that of the Earth, 0 to 1: it fills up. */
export const sandOf = (metres: number) => {
  const k = PULL_AT_1M / Math.max(0.25, metres) ** 3
  return k / (k + 0.5)
}

/** How long it swishes its tail, seconds: twice to and fro. */
const SWISH = 2.3

interface Lock {
  /** Its root on the coat (forward, right, up from the middle), which way the coat looks there, and how long it is. */
  f: number
  l: number
  u: number
  nf: number
  nl: number
  nu: number
  long: number
  /** Which of all it is to stand up, 0 the first to 1 the last. */
  own: number
}

/** The skin of its belly, C. Game minutes in which its own warmth brings it back there after it gave some away. */
export const BELLY_C = 34
const REFILLS = 4
/** Its flank that lies against a friend, m^2, in a young one; and how little of the heat goes through closed wool. */
const PRESSED = 0.034
const THROUGH_WOOL = 0.12
/** Game minutes in which wool dries, or takes up damp again. */
const DRIES = 5

interface Living {
  /** The charge of its wool, a little behind that of the air, and what a hand has added to it. */
  charge: number
  rubbed: number
  /**
   * What the wool holds more on the side where something warm lies: how strongly it is charged there, and which way that is
   * from its middle (forward and right). `parts`: how far the wool of its belly is open there, 0 to 1.
   */
  side: { charge: number; f: number; l: number; parts: number }
  /** The warmth of its belly, and all the heat it has made itself to keep it, J. */
  hide: HeatBody
  made: number
  /** How far it is rolled up asleep, 0 to 1. */
  round: number
  /** The wool swings after the body, px on the paper. */
  sx: S
  sy: S
  /** The same in halves of a px, each kept until it is well past. */
  wx: number
  wy: number
  /** Which side its tail is held to, how high (0 hangs, 1 like a flag), and its swish. */
  tail: number
  flag: number
  swish: number
  swishIn: number
  /** The whole pixels its tail goes through, and the way its tuft hangs, radians: kept until they are well past, so that nothing trembles. */
  line: Float64Array
  way: number
  /** The sand on its horns, 0 to 1, and how much there is to come (above 0) or to fall. */
  sand: number
  due: number
  /** Worried by a storm, 0 to 1. Hurt pride after a spark, seconds. */
  fear: number
  start: number
  spark: { t: number; next: number; at: number; seed: number; dry: boolean }
  /** Its small habits: seconds left of a lick over its nose, of a puff that blows the hair from its eyes, of a flick of an ear. */
  lick: number
  puff: number
  flick: number
  which: 0 | 1
  idle: number
  locks: Lock[]
  horn: Frame
  /** The two tips of the horns on the paper, and which way they point. */
  tips: Float64Array
  seen: Seen[]
  p: Float64Array
}

/** The locks of its coat, in rows like tiles, each row under the one above. */
function coat(look: Look): Lock[] {
  const { build } = look
  const long = build.spine / 2 + build.chest * 0.84
  const across = build.chest * 1.0
  const high = build.chest * 0.98
  const out: Lock[] = []
  look.rows.forEach(([tilt, n, len], r) => {
    const c = Math.cos(tilt)
    const s = Math.sin(tilt)
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2 ? 0.5 : 0.18)) / n) * TAU
      // More of them along the flanks than at the ends.
      const f = Math.cos(a)
      const l = Math.sin(a)
      out.push({ f: f * c * long, l: l * c * across, u: s * high, nf: f * c, nl: l * c, nu: s, long: len * (0.9 + 0.1 * ((i * 5 + r) % 3)), own: 0 })
    }
  })
  // Those along its back go first: there the first one is seen against the sky.
  const rank = out.map((lock, i) => ((i * 7 + 2) % out.length) / out.length - lock.nu * 0.6)
  const order = [...rank].sort((a, b) => a - b)
  out.forEach((lock, i) => (lock.own = order.indexOf(rank[i]) / out.length))
  return out
}

/** Feels its wool: how strongly it is charged now. The hours of the valley change the air, a hand works in real seconds. */
function feel(k: Kin<Quad, Living>, sense: KinSense, still: boolean) {
  const o = k.o
  // Wet wool leaks. The field under a thundercloud lifts it, wet or dry.
  const own = sense.storm >= sense.charge ? sense.charge : sense.charge * (1 - clamp(k.intent.soak ?? 0, 0, 1))
  // How fast the charge leaks from it here, against how fast its own moving about brings more (see charge.ts).
  const leak = 1 / Math.max(1e-4, dryCharge(sense.humidity) * (1 - 0.9 * clamp(k.intent.soak ?? 0, 0, 1))) - 1
  const hand = clamp(k.intent.stroke ?? 0, 0, 1) + (k.act === 'shake' && k.at < 1.2 && !still ? 0.6 : 0)
  const gain = HAND * hand
  // dq/dt = gain (1 - q) - leak q
  const rate = (gain + leak) / KEEPS
  o.rubbed += (gain / (gain + leak) - o.rubbed) * (1 - Math.exp(-rate * DT * 3))
  const to = Math.max(own, o.rubbed)
  if (still || k.placing) o.charge = to
  else o.charge += (to - o.charge) * DT * (o.start > 0 ? 0 : to > o.charge ? 1.6 : 2.4)
}

/** How warm a thing is where it lies against this kin, C. Of some it is not known. */
function warmthOf(k: Kin, t: Touch): number | undefined {
  if (isRock(t.on)) return t.on.heat.t[0]
  const there = t.on.design.warmth?.(t.on, { on: k, way: t.way + Math.PI, press: t.press })
  return there?.heat.t[there.part]
}

/** What lies against it: the wool of that side, and its belly. */
function beside(k: Kin<Quad, Living>, sense: KinSense) {
  const o = k.o
  const { side, hide } = o
  const minutes = k.placing ? 0 : DT * sense.rate
  const settle = k.intent.settle === true
  const t = k.air ? undefined : leansOn(k)
  const c = t && warmthOf(k, t)
  let to = 0
  // Under a cloud all of its wool stands up, and none of that is for joy.
  if (t && c !== undefined && sense.storm < 0.02) {
    const q = sideCharge(sense.humidity, sense.airC, c, t.press) * (1 - clamp(k.intent.soak ?? 0, 0, 1))
    if (q > o.charge) to = q
  }
  side.charge += (to - side.charge) * (settle ? 1 : 1 - Math.exp(-minutes / DRIES))
  if (!to && side.charge < 0.004) side.charge = 0
  if (t) {
    const { ahead, right } = sideOf(k, t)
    // It does not jump over to the other side: the wool there has to rise first.
    if (ahead * side.f + right * side.l < 0.3) side.charge = settle ? side.charge : 0
    side.f = ahead
    side.l = right
  }
  const lies = k.act === 'lie' || k.act === 'sleep' || k.act === 'sit'
  const open = t && !isRock(t.on) && lies && Math.abs(side.l) > 0.4 && o.fear < 0.1 ? 1 : 0
  side.parts += (open - side.parts) * (settle ? 1 : 1 - Math.exp(-DT * 2.5))
  if (!open && side.parts < 0.01) side.parts = 0
  // It makes its own heat, as calves do, and children.
  const back = (BELLY_C - hide.t[0]) * -Math.expm1(-minutes / REFILLS)
  hide.t[0] += back
  o.made += back * hide.plan.parts[0].holds
}

const step = (look: Look) => (k: Kin<Quad, Living>, sense: KinSense) => {
  const o = k.o
  const still = k.intent.still === true
  feel(k, sense, still)
  beside(k, sense)
  const rolled = k.act === 'sleep' ? 1 : 0
  o.round = k.placing || k.intent.settle ? rolled : o.round + (rolled - o.round) * 0.05
  const quiet = k.speed < 5 && !k.air && !still

  // Sand comes to the horns near the lodestone and falls from them again as it goes away.
  const want = sandOf(sense.compass.metres)
  o.due = want - o.sand
  if (still || k.placing) {
    o.sand = want
    o.due = 0
  } else o.sand += clamp(want - o.sand, -0.9, 0.9) * DT * 1.5

  // ---- its small habits ----
  const fearing = ramp01(sense.storm, 0.02, 0.3)
  o.fear = still || k.placing ? fearing : o.fear + (fearing - o.fear) * DT * 3
  o.lick = Math.max(0, o.lick - DT)
  o.puff = Math.max(0, o.puff - DT)
  o.flick = Math.max(0, o.flick - DT)
  o.start = Math.max(0, o.start - DT)
  o.idle -= DT
  const rests = k.act === 'stand' || k.act === 'sit' || k.act === 'lie'
  if (o.idle < 0) {
    const d = roll(k.dice)
    o.which = roll(k.dice) < 0.5 ? 0 : 1
    if (rests && quiet && (k.intent.mood ?? 'open') === 'open' && o.fear < 0.1) {
      if (d < 0.4) o.lick = 0.95
      else if (d < 0.68) o.puff = 0.55
      else o.flick = 0.3
    } else if (!still) o.flick = 0.3
    o.idle = 3 + roll(k.dice) * 4
  }

  // ---- wool in the wind, and in the wind of its own way. Wet wool hangs. ----
  const w = sense.wind(0.25)
  const soak = 1 - 0.6 * (k.intent.soak ?? 0)
  const wx = still ? w.x * GUST : w.x * GUST - k.vx
  const wy = still ? w.y * GUST : w.y * GUST - k.vy
  const flutter = still ? 0 : Math.sin(k.t * 11 + k.seed) * Math.min(0.6, Math.hypot(wx, wy) * 0.004)
  follow(o.sx, clamp(wx * 0.032 - k.ax * 0.004, -look.hem.long * 0.95, look.hem.long * 0.95) * soak + flutter, 15, still ? 1 : 0.28)
  follow(o.sy, clamp(-k.vh * 0.012 + Math.abs(wx) * -0.004, -2, 2.5) * soak, 17, still ? 1 : 0.3)

  if (Math.abs(o.sx.x - o.wx) > 0.42) o.wx = Math.round(o.sx.x * 2) / 2
  if (Math.abs(o.sy.x - o.wy) > 0.42) o.wy = Math.round(o.sy.x * 2) / 2

  // ---- ears: back and low when it is worried ----
  for (let e = 0; e < 2; e++) {
    const rest = k.strands[e]?.rest
    if (!rest) continue
    const side = e ? 1 : -1
    // Worried, they lie flat down along its neck.
    const flat = o.fear * (k.act === 'sleep' ? 0 : 1)
    const up = (o.flick > 0 && o.which === e ? look.head[2] * 0.6 : 0) + (o.start > 0 ? look.head[2] * 0.7 : 0) + (k.act === 'listen' ? look.head[2] * 0.45 : 0) - flat * look.head[2] * 0.75
    for (let j = 1; j < 3; j++) {
      rest[j * 3] = look.ear[j * 3] - flat * look.head[0] * 0.5 * j
      rest[j * 3 + 1] = (look.ear[j * 3 + 1] - flat * 0.2 * look.head[1] * j) * side
      rest[j * 3 + 2] = look.ear[j * 3 + 2] + up * (j / 2)
    }
  }

  // ---- tail ----
  const s = Math.sin(k.yaw)
  const low = k.act === 'sleep' || k.act === 'lie' ? 1 : 0
  const lift = low || o.fear > 0.5 ? 0 : k.act === 'glad' || k.air ? 1 : k.act === 'hold' ? 0.8 : Math.max(k.p.run, k.p.trot * 0.7)
  o.flag += (lift - o.flag) * (still ? 1 : 0.1)
  // Coming to us its horns stand before its back. A tail held high would sit on one of them and look like a part of it: so
  // there it streams out low at its side.
  const front = smooth((s - 0.05) / 0.4)
  const flag = o.flag * (1 - 0.95 * front)
  // A cow swishes its tail once or twice, and then leaves it alone.
  o.swishIn -= DT
  if (o.swishIn < 0) {
    o.swishIn = 5 + roll(k.dice) * 5
    if (quiet && !low) o.swish = SWISH
  }
  o.swish = Math.max(0, o.swish - DT)
  const wag = still ? 0 : k.act === 'glad' ? Math.sin(k.t * 17) * 2.6 : k.act === 'ask' ? Math.sin(k.t * 7) * 1.4 : o.swish > 0 ? Math.sin((SWISH - o.swish) * (TAU / 1.15)) * 3.2 * Math.min(1, o.swish) : 0
  // Seen from the front its tuft looks out beside the legs. From behind it hangs down the middle.
  const to = s > 0 ? s * k.near * (1.25 + 0.25 * o.flag * front) : 0
  o.tail += (to - o.tail) * (still ? 1 : 0.09)
  const rest = k.strands[2]?.rest
  if (rest) {
    const a = look.tail
    const b = look.flag
    const n = a.length / 3
    // It may not hang lower than the ground is.
    const floor = -(k.p.rumpU.x - look.tuft[0] * 0.7)
    const { rump } = look.build
    const tuck = o.fear * (1 - o.round)
    for (let j = 1; j < n; j++) {
      const t = j / (n - 1)
      let f = mix(a[j * 3], b[j * 3], flag)
      let l = o.tail * look.head[1] * Math.pow(t, 0.8) + wag * Math.pow(t, 1.5) * (look.head[1] / 8.8)
      let u = Math.max(floor, mix(a[j * 3 + 2], b[j * 3 + 2], flag))
      u = Math.max(floor, u - o.flag * front * rump * 0.75 * t)
      // Worried: down close behind its legs and in under its belly.
      f = mix(f, rump * (t < 0.6 ? -1 : mix(-0.6, 0.1, (t - 0.6) / 0.4)), tuck)
      l = mix(l, 0, tuck)
      u = mix(u, Math.max(floor, -rump * 1.3 * t), tuck)
      // Asleep: round its side toward its nose, flat on the ground.
      const w = Math.PI - 0.5 - 1.35 * t
      f = mix(f, rump * 1.12 * Math.cos(w), o.round)
      l = mix(l, k.p.curl * rump * 1.16 * Math.sin(w), o.round)
      u = mix(u, Math.max(floor, -rump * 0.7), o.round)
      rest[j * 3] = f
      rest[j * 3 + 1] = l
      rest[j * 3 + 2] = u
    }
  }

  const tip = k.strands[2].p
  const last = tip.length
  // Its root goes with the rump and is held there already.
  for (let i = 0; i < last; i++) if (i < 3) o.line[i] = tip[i]
    else if (Math.abs(tip[i] - o.line[i]) > (i % 3 === 2 ? 1.6 : 0.8)) o.line[i] = Math.round(tip[i])
  const way = Math.atan2(tip[last - 2] - tip[last - 5], tip[last - 3] - tip[last - 6])
  if (Math.abs(wrap(way - o.way)) > 0.24) o.way = snap(way, TAU / 16)

  // ---- sparks in the wool ----
  const sp = o.spark
  sp.t -= DT
  if (!k.placing) sp.next -= DT
  const strong = o.charge > CRACKLE - 0.02
  if (strong && !still && !k.placing && sp.t < 0 && sp.next < 0) {
    sp.t = 0.14
    sp.at = roll(k.dice)
    sp.seed = roll(k.dice)
    sp.dry = sense.storm < 0.3
    sp.next = sp.dry ? 2.6 + roll(k.dice) * 2.4 : 0.12 + roll(k.dice) * 0.5
  }
  if (sp.dry && sp.t < 0.02) {
    // The spark carries much of the charge away: the wool falls, and rises again. It had not expected that.
    sp.dry = false
    o.charge *= EMPTIES
    o.rubbed *= EMPTIES
    o.start = 0.55
    if (k.act === 'stand' && quiet) hop(k, 3 * look.build.stride)
  }

  // ---- its face ----
  if (o.fear > 0.4) {
    k.face.glad = 0
    if (k.face.mouth !== 'chew') k.face.mouth = 'flat'
    // It looks up at the sky, to one side and to the other.
    if (k.face.open > 0.5 && !k.intent.gaze) {
      k.gazeY = -1
      k.gazeX = still ? 0 : Math.floor(k.t / 1.3) % 2 ? 1 : -1
    }
  } else if (o.start > 0) {
    k.face.glad = 0
    k.face.mouth = 'o'
  } else if ((k.intent.stroke ?? 0) > 0.2 && k.act !== 'sleep') k.face.glad = 1
  // Somebody warm lies there. It shuts its eyes for a while, and says nothing about it.
  else if (woolUp(o.side.charge) > 0.35 && rests && quietly(k) && (still || Math.sin(k.t * 0.7 + k.seed) > -0.4)) k.face.glad = 1
  if (o.lick > 0 || o.puff > 0) k.gazeY = o.lick > 0 ? 1 : -1
}

/** Nobody wants anything of it, and it looks at nothing. */
const quietly = (k: Kin) => !k.intent.gaze && (k.intent.mood ?? 'open') === 'open' && k.speed < 5

/**
 * The body of a four-legged one. Worried it is flat over the ground, its feet apart, its chin low and its face to the sky, and
 * nothing makes it leap for joy. Asleep it is a round ball of wool.
 */
const wary = (build: QuadBuild): Plan<Quad> => {
  const plan = quad(build)
  return {
    ...plan,
    step(k) {
      const o = k.o as Living | undefined
      const fear = o && k.act !== 'sleep' ? Math.round(o.fear * 50) / 50 : 0
      const { act } = k
      if (fear > 0.02) {
        const low = mix(build.stand, Math.max(build.low * 0.98, build.stand * 0.6), fear)
        k.p.build = { ...build, stand: low, hipL: build.hipL * (1 + 0.3 * fear), hipF: build.hipF * (1 + 0.12 * fear), hipR: build.hipR * (1 + 0.12 * fear), headU: mix(build.headU, build.headU * 0.05, fear), headF: build.headF * (1 + 0.06 * fear) }
        if (act === 'glad' && fear > 0.4) k.act = 'stand'
      }
      plan.step(k)
      k.act = act
      k.p.build = build
      if (fear > 0.02) k.aim.pitch += fear * 0.2
      if (act === 'sleep') {
        // Its face is turned up a little, so that its shut eyes are seen.
        const down = smooth((k.at - 0.35) / 0.9)
        k.aim.pitch += 0.26 * down
        k.aim.u += 1.3 * build.stride * down
      }
    },
  }
}

/** How far a lock that is number `own` (0 to 1) of all stands up, when so much of the wool is up. */
const lifted = (up: number, own: number) => ramp01(up, own * 0.8, own * 0.8 + 0.2)

function draw(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper) {
  const { head, mid, chest, rump } = k.frames
  const o = k.o
  // The balls are painted by exactly what the key is told of them, and no finer.
  const [head_, mid_, chest_, rump_] = [head, mid, chest, rump].map((f, i) => told(f, SNAPPED[i], paper))
  const { build } = look
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.6 : 0.35) * 8) / 8
  const up = Math.round(woolUp(o.charge) * 30) / 30
  const swx = o.wx
  const swy = o.wy
  const q = o.p
  // Under a thundercloud hairs do not stand off to all sides: they point up at it.
  const sky = Math.round(o.fear * 10) / 10
  const round = Math.round(o.round * 16) / 16
  // The wool of the side where something warm lies.
  const upSide = Math.round(woolUp(o.side.charge) * 30) / 30
  const beside = (c: number, s: number) => (upSide > 0 ? ramp01(c * o.side.f + s * o.side.l, 0.05, 0.45) : 0)
  const parts = Math.round(o.side.parts * 12) / 12

  // ---- legs: always under the coat ----
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  for (let i = 0; i < 4; i++) {
    const ft = k.p.feet[i]
    const fore = FORE[i]
    const fr = fore ? chest : rump
    place(fr, fore ? build.hipF - build.spine / 2 : build.spine / 2 - build.hipR, build.hipL * SIDE[i] * 0.95, -(fore ? build.chest : build.rump) * 0.35, q)
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const [r0, r1] = look.leg
    const ankle = fy - look.hoof[1] * 1.6
    // Knees of the fore legs bend forward and hocks back, the more the shorter the way from hip to foot is.
    const far = Math.hypot(q[0] - fx, q[1] - ankle)
    const bend = clamp((build.stand * 0.62 - far) * 0.6, 0, 3.4) * (fore ? 1 : -1)
    const kx = (q[0] + fx) / 2 + bend * Math.cos(k.yaw)
    const ky = (q[1] + ankle) / 2 + bend * Math.sin(k.yaw) * SP * 0.4
    const z = -300 + fz + (ft.y - ry) * 0.01
    const away = SIDE[i] * fr.L[2] < -0.1 ? -0.17 : 0
    paper.part({ z, ramp: ink.wool, bias: away - 0.08, k: 2, shade: 1 })
    paper.limb(q[0], q[1], q[2], r0, kx, ky, (q[2] + fz) / 2, mix(r0, r1, 0.6))
    paper.limb(kx, ky, (q[2] + fz) / 2, mix(r0, r1, 0.6), fx, ankle, fz, r1)
    // The hoof stands flat on the ground.
    const c = Math.cos(k.yaw)
    const s = Math.sin(k.yaw)
    const hx = fx + c * 0.7
    const hy = fy - look.hoof[1] * 0.75 + s * 0.4
    paper.part({ z: z + 0.5, ramp: ink.hoof, bias: away + 0.04, shade: 0, floor: Math.round(fy) + 1 })
    paper.limb(hx - c * 0.6, hy, fz + 1, look.hoof[0] * 0.86, hx + c * 0.6, hy + 0.5, fz + 1, look.hoof[0] * 0.86)
  }

  // ---- the coat ----
  const hem = look.hem
  // Charged wool stands off all over: the whole of it is a little bigger.
  const puff = up * build.chest * 0.07
  const long = (build.spine / 2 + build.chest * 0.86) * (1 - 0.1 * round) + puff
  const tall = 1 + 0.14 * round
  const across = build.chest * 1.02 + puff
  const bodyZ = Math.round(mid.o[2] * 2) / 2
  paper.key(up)
  paper.key(sky)
  paper.key(round)
  paper.key(upSide)
  paper.key(parts)
  // What the face shows and no shape tells.
  paper.key(o.fear > 0.4 ? 1 : 0)
  paper.key(Math.round(licks(o) * 12))
  paper.part({ z: bodyZ, ramp: ink.wool, k: 5, grad: 0.36, locks: true, frame: mid_ })
  paper.ball(rump_, 0, 0, 0, build.rump + breath * 0.4 + puff, build.rump * 1.06 + breath * 0.5 + puff, (build.rump + breath * 0.4 + puff) * tall)
  paper.ball(chest_, 0, 0, 0, build.chest + breath * 0.6 + puff, build.chest * 1.04 + breath + puff, (build.chest + breath * 0.6 + puff) * tall)
  paper.ball(mid_, 0, 0, build.chest * 0.06, long * 0.9, across * 0.9, build.chest * 0.93 * tall)
  paper.ball(mid_, 0, 0, -build.chest * 0.3, long, across + breath * 0.6, build.chest * 0.8)
  // In a strong wind every second lock streams far and the others little, so that there is still a gap between them.
  const blown = Math.min(1, Math.abs(swx) / (hem.long * 0.9))
  for (let i = 0; i < hem.n; i++) {
    const a = (i / hem.n) * TAU + 0.16
    const c = Math.cos(a)
    const s = Math.sin(a)
    // Those on the far side are hidden by the body.
    if (c * mid.F[2] + s * mid.L[2] < -0.5) continue
    const own = ((i * 7 + 3) % hem.n) / hem.n
    const mine = Math.max(lifted(up, own) * (1 - sky), lifted(upSide, own) * beside(c, s))
    // The wool is parted over its belly: these are combed to both sides.
    const comb = parts > 0 && s * Math.sign(o.side.l) > 0.55 ? parts : 0
    const len = hem.long * (0.82 + 0.16 * ((i * 5) % 3))
    const f0 = c * (long - 1.6) + comb * (c < 0 ? -1 : 1) * build.chest * 0.42
    const l0 = s * (across - 1)
    place(mid, f0, l0, hem.at, q)
    const out = mine * len * 0.85
    place(mid, f0 + c * (0.8 + out), l0 + s * (0.6 + out), hem.at - len * (1 - mine * 0.8), q, 3)
    paper.limb(q[0], q[1], q[2], hem.wide * (1 - 0.22 * blown), q[3] + swx * (i % 2 ? 1 : 0.55) * (1 - mine * 0.7), q[4] + swy + (i % 2 ? 1.4 : 0) * blown, q[5] - 1, 0.5)
  }
  if (parts > 0 && Math.sign(o.side.l) * mid.L[2] > 0.15) {
    // Bare warm skin where the wool is parted.
    const l = Math.sign(o.side.l)
    paper.part({ z: bodyZ + 0.2, ramp: ink.skin, k: 1, frame: mid_, soft: true, ghost: true, shade: 0, bias: -0.02 })
    paper.ball(mid_, 0, l * across * 0.8, hem.at * 0.9 - build.chest * 0.05, build.chest * 0.62 * parts, across * 0.3, build.chest * 0.42 * parts)
  }
  // Locks over all of it, combed back and down while they lie, straight out from the skin when they stand.
  paper.part({ z: bodyZ + 0.3, ramp: ink.wool, k: 0.7, grad: 0.4, thin: true, ghost: true, bare: true, shade: 1, dark: 0.24, broad: 0.1 })
  for (const lock of o.locks) {
    const { nf, nl, nu } = lock
    if (nf * mid.F[2] + nl * mid.L[2] + nu * mid.U[2] < -0.12) continue
    // Asleep, none stands up between its horns: there it would look like a third one.
    const mine = Math.max(lifted(up, lock.own), lifted(upSide, lock.own) * beside(nf, nl)) * (1 - round * (nu > 0.6 ? 1 : 0.3))
    if (parts > 0.5 && nl * Math.sign(o.side.l) > 0.75 && nu < 0.6 && Math.abs(nf) < 0.6) continue
    const f0 = lock.f + nf * (puff - 1)
    const l0 = lock.l + nl * (puff - 1)
    const u0 = lock.u + nu * (puff - 1)
    place(mid, f0, l0, u0, q)
    // The first few that rise are the longest: on an ordinary day they are all there is to see.
    const len = lock.long * (lock.own < 0.2 ? 1.3 : 1)
    const off = mix(1.5, len * 1.25 + 1, mine)
    const lie = len * (1 - mine)
    const out = off * (1 - 0.7 * sky * mine)
    place(mid, f0 + nf * out - lie * (0.1 + 0.75 * nu * nu), l0 + nl * out + (nu > 0.9 ? 0 : nl * lie * 0.2), u0 + nu * out + sky * mine * len * 1.05 - lie * (0.95 - 0.55 * nu), q, 3)
    paper.limb(q[0], q[1], q[2], hem.wide * 0.8, q[3] + swx * 0.45 * (1 - mine * 0.6), q[4] + swy * 0.4, q[5] + 0.5, 0.45)
  }

  // ---- tail ----
  const tail = o.line
  const n = tail.length / 3
  const tailZ = round > 0.5 ? bodyZ + 6 : rump.F[2] < 0 ? bodyZ + 1.5 : bodyZ - 6
  paper.part({ z: tailZ, ramp: ink.wool, k: 1.5, bias: 0.04, shade: 1, thin: true })
  U.length = 0
  for (let j = 0; j < n; j++) U.push(tail[j * 3], tail[j * 3 + 1], tail[j * 3 + 2], mix(look.tailR[0], look.tailR[1], j / (n - 1)))
  paper.tube(U, n, 3)
  tuft(ink, look, k, paper, up, tailZ + 0.2, swx)

  // ---- head ----
  const hz = Math.max(Math.round(head.o[2] * 2) / 2, bodyZ - 30) + (head.F[2] > -0.45 || k.act === 'sleep' ? 40 : -8)
  horns(ink, look, k, paper, hz)
  for (let e = 0; e < 2; e++) ear(ink, look, k, paper, e as 0 | 1, hz)
  const [hf, hl, hu] = look.head
  const [mf, , mu, mrf, mrl, mru] = look.muzzle
  const pink = (s: Spot) => {
    const a = (s.f - mf) / (mrf * 1.03)
    const b = s.l / (mrl * 0.98)
    const c = (s.u - mu + 0.4) / (mru * 0.98)
    if (a * a + b * b + c * c < 1.42 && s.f > mf - mrf * 0.3) {
      s.ramp = ink.skin
      s.t += 0.13
    } else if (s.f > 0) s.t -= 0.2
  }
  paper.part({ z: hz, ramp: ink.wool, k: 2.4, grad: 0.14, shade: 3, frame: head_, tint: pink, group: 1, bias: head.F[2] < -0.45 ? -0.1 : 0 })
  paper.ball(head_, 0, 0, 0, hf, hl, hu)
  paper.ball(head_, mf, 0, mu, mrf, mrl, mru)
  fringe(ink, look, k, paper, hz, up, swx)
  crackle(ink, look, k, paper)
}
const scratch = [0, 0, 0]
const SNAPPED = [frame(), frame(), frame(), frame()]
/** The same frame with its directions in 64ths and its place in halves. */
function told(f: Frame, to: Frame, paper: Paper): Frame {
  for (const d of ['F', 'L', 'U'] as const) for (let i = 0; i < 3; i++) paper.key((to[d][i] = Math.round(f[d][i] * 64) / 64))
  for (let i = 0; i < 3; i++) paper.key((to.o[i] = Math.round(f.o[i] * 2) / 2))
  return to
}
const U: number[] = []

/** The tuft of its tail: a limp tassel, or a ball of hairs that keep as far from each other as they can. */
function tuft(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper, up: number, z: number, swx: number) {
  const p = k.o.line
  const n = p.length
  const x = p[n - 3]
  const y = p[n - 2]
  const d = p[n - 1]
  const { way } = k.o
  const dx = Math.cos(way)
  const dy = Math.sin(way)
  const [long, big] = look.tuft
  const ball = ramp01(up, 0, 0.85) * (1 - 0.65 * k.o.fear)
  paper.part({ z, ramp: ink.fringe, k: 0.9, bias: 0.02, shade: 1, thin: true, locks: true })
  // It hangs from the end of the tail, however that is held.
  const hang = mix(long * 0.42, big * 0.35, ball)
  const hx = Math.round(x + dx * hang)
  const hy = Math.round(y + dy * hang * (dy < 0 ? 0.5 : 1))
  paper.limb(x, y, d, look.tailR[1] * 1.15, hx, hy, d + 1, mix(look.tailR[1] * 1.7, big * 0.74, ball))
  const m = 11
  for (let i = 0; i < m; i++) {
    const t = (i / m) * TAU + 0.3
    const rx = Math.cos(t) * big * (1.2 + 0.22 * (i % 2))
    const ry = Math.sin(t) * big * (1.2 + 0.22 * (i % 2))
    // Limp: three loose locks, a long one and two short.
    const lock = (i % 3) - 1
    const lx = lock * look.tailR[1] * 1.25 + swx * 0.5
    const ly = long * (lock ? 0.42 : 0.66)
    paper.limb(hx, hy, d + 1, mix(look.tailR[1], big * 0.34, ball), hx + mix(lx, rx, ball), hy + mix(ly, ry, ball), d + 1, 0.45)
  }
}

/** One red horseshoe with steel ends. It turns less than the head, so that the U is seen from every side. */
function horns(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper, hz: number) {
  const head = k.frames.head
  const h = k.o.horn
  const a = Math.atan2((head.F[1] * SP + head.F[2] * CP), head.F[0]) - Math.PI / 2
  aimFrame(h, Math.PI / 2 + 0.55 * Math.sin(a), 0, 0)
  // It leans to us and away less than the head does: its two ends are always seen to be cut flat.
  const lie = Math.hypot(head.U[0], head.U[1], head.U[2] * 0.3)
  h.U = [head.U[0] / lie, head.U[1] / lie, (head.U[2] * 0.3) / lie]
  const { w, h: high, r, tip, up } = look.horn
  // The bow of the U lies on top of the hair, all of it to be seen.
  place(head, -look.head[0] * 0.16, 0, look.head[2] + r * up, h.o)
  h.o[0] = Math.round(h.o[0])
  h.o[1] = Math.round(h.o[1])
  // Tilted with the head.
  const tilt = head.L[1] - head.L[2] * (SP / CP)
  const lean = h.L[0] >= 0 === head.L[0] >= 0 ? tilt : -tilt
  const P = (l: number, u: number, rr: number) => {
    place(h, 0, l, u, k.o.p, 0)
    U.push(k.o.p[0], k.o.p[1] + lean * l, k.o.p[2], rr)
  }
  U.length = 0
  const bow = Math.min(high * 0.62, w * 0.7)
  P(-w, high, r * 0.84)
  P(-w * 1.02, mix(bow, high, 0.4), r * 0.98)
  P(-w * 0.8, bow * 0.26, r * 1.04)
  P(0, 0, r * 1.08)
  P(w * 0.8, bow * 0.26, r * 1.04)
  P(w * 1.02, mix(bow, high, 0.4), r * 0.98)
  P(w, high, r * 0.84)
  // Its bow comes out of the hair: the topmost locks lie over its lower edge.
  const z = hz + (head.F[2] < 0.32 ? 1.5 : 0.5)
  // Which end of the drawing is the north pole of the horns: its left one.
  const flip = h.L[0] * head.L[0] + h.L[2] * head.L[2] < 0 ? -1 : 1
  paper.part({ z, ramp: ink.red, k: 0.4, shade: 2, bias: 0.02, tint: (s) => {
    const e = Math.min(s.along, 1 - s.along)
    if (e < tip) s.ramp = ink.steel
    else if (e < tip + 0.03) s.t -= 0.25
  }, after: (p) => beards(ink, look, k, p, flip) })
  paper.tube(U, 7, 2)
  for (const [a, b] of [[0, 1], [6, 5]]) {
    const x = U[a * 4]
    const y = U[a * 4 + 1]
    const d = Math.hypot(x - U[b * 4], y - U[b * 4 + 1]) || 1
    let dx = (x - U[b * 4]) / d
    let dy = (y - U[b * 4 + 1]) / d
    // A nearly upright end is quite upright, so that its corners are clean.
    if (Math.abs(dx) < 0.45) {
      dx = 0
      dy = Math.sign(dy)
    }
    const at = a ? 5 : 0
    const T = k.o.tips
    T[at] = x + dx * r * 0.84
    T[at + 1] = y + dy * r * 0.84
    T[at + 2] = dx
    T[at + 3] = dy
    T[at + 4] = U[a * 4 + 2] + r
    for (let i = at; i < at + 5; i++) paper.key((T[i] = Math.round(T[i] * 8) / 8))
    dx *= r * 0.84
    dy *= r * 0.84
    const bx = x - dx * 0.7
    const by = y - dy * 0.7
    paper.flat([bx - dy, by + dx, x + dx - dy, y + dy + dx, x + dx + dy, y + dy - dx, bx + dy, by - dx], 4, U[a * 4 + 2] + r * 0.6, 1)
  }
  const { sand, due } = k.o
  paper.key(Math.round(sand * 16))
  const { bearing, metres } = k.sense.compass
  paper.key(Math.round(bearing / 10))
  paper.key(Math.round(sandOf(metres) * 10))
  if (Math.abs(due) > 0.05) paper.key(Math.round(k.t * 30) + 7)
}

/** Grains that never leave it: where across the end of a horn (-1 to 1), and how many stand on each other there. */
const GRAINS = [[-0.35, 2], [0.15, 1]]
/** The black sand on the two tips. */
function beards(ink: Ink, look: Look, k: Kin<Quad, Living>, p: Paper, flip: number) {
  const o = k.o
  const T = o.tips
  const share = Math.round(o.sand * 16) / 16
  const { bearing, metres } = k.sense.compass
  // The way to the lodestone on the paper: the pull of the stone is what is left of the whole pull without the Earth's.
  const c = k.sense.compass
  const b = (bearing * Math.PI) / 180
  const ex = Math.sin(b) * c.pull
  const ny = Math.cos(b) * c.pull - 1
  const size = Math.hypot(ex, ny) || 1
  const pull = metres < 20 ? sandOf(metres) : 0
  const sx = (ex / size) * pull
  const sy = (-ny / size) * pull * SP
  const long = look.sand
  const r = look.horn.r * 0.84
  for (let e = 0; e < 2; e++) {
    const at = e * 5
    const x = T[at]
    const y = T[at + 1]
    const dx = T[at + 2]
    const dy = T[at + 3]
    const z = T[at + 4]
    const pole = (e ? 1 : -1) * flip
    // A few grains always hold on: the same few on both ends, a small tuft on the edge.
    if (share < 0.06) {
      for (const [t, n] of GRAINS) {
        let X = x - 0.5 - dy * t * r
        let Y = y - 0.5 + dx * t * r
        // From inside the horn out over its edge and the line round it.
        for (let i = 0; i < 4 && p.on(Math.round(X), Math.round(Y)); i++) (X += dx || 0), (Y += dy)
        // The first lies in the line itself.
        for (let i = 0; i < (r > 1.5 ? n : 1); i++) p.dot(Math.round(X + dx * i), Math.round(Y + dy * i), ink.sand, true, z)
      }
      continue
    }
    // Near the stone they stand on each other in bristles: few and thick, so that it is seen which way they lean.
    const wide = look.sand > 5 ? 5 : look.sand > 3 ? 4 : 3
    for (let i = 0; i < wide; i++) {
      const t = (i / (wide - 1)) * 2 - 1
      const len = 0.6 + (long - 0.6) * Math.pow(share, 0.8) * (i % 2 ? 0.62 : 1 - 0.2 * t * t)
      const fan = t * 0.6 * share
      let vx = dx - dy * fan
      let vy = dy + dx * fan
      vx += pole * sx * 1.3
      vy += pole * sy * 1.3
      const v = Math.hypot(vx, vy) || 1
      const x0 = x - 0.5 - dy * t * r + dx * 0.5
      const y0 = y - 0.5 + dx * t * r + dy * 0.5
      p.streak(x0, y0, x0 + (vx / v) * len, y0 + (vy / v) * len, (X, Y, q) => {
        p.dot(X, Y, ink.sand, true, z)
        // Thick at its foot, and a grain with light on it.
        if (share > 0.25 && q < 0.6 && r > 1.5) p.dot(X + (t > 0 ? -1 : 1), Y, q === 0 && i % 2 ? ink.sandLit : ink.sand, true, z)
      })
      // Near the stone they cover the end of the horn as well.
      if (share > 0.3 && i % 2 === 0) p.dot(Math.round(x0 - dx), Math.round(y0 - dy), ink.sand)
    }
  }
  // Grains on their way: up from the ground in a leap, or down as they lose their hold.
  if (Math.abs(o.due) < 0.05) return
  const come = o.due > 0
  for (let i = 0; i < 12; i++) {
    const t = ((Math.round(k.t * 30) / 30) * (come ? 1.5 : 1.9) + i * 0.377) % 1
    const e = (i & 1) * 5
    const from = ((i * 37) % 17) / 17 - 0.5
    // From both sides of it, in a bow round its body.
    const gx = T[e] + Math.sign(T[e]) * look.build.chest * (0.9 + from)
    const gy = 2 + ((i * 5) % 4)
    const X = come ? mix(gx, T[e], t * t) : T[e] + from * 5 * t
    const Y = come ? mix(gy, T[e + 1], t * (1.7 - 0.7 * t)) : mix(T[e + 1], gy, t * t)
    p.dot(Math.round(X), Math.round(Y), ink.sand, true, T[e + 4])
    if (i % 3) p.dot(Math.round(X), Math.round(Y) + (come ? 1 : -1), ink.sand, true, T[e + 4])
  }
}

function ear(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper, e: 0 | 1, hz: number) {
  const s = Array.from(k.strands[e].p, (v) => Math.round(v * 2) / 2)
  const head = k.frames.head
  const side = e ? 1 : -1
  const near = head.L[2] * side
  const [r0, r1, r2] = look.earR
  paper.part({ z: hz + (near > 0.3 ? 2.5 : -0.6), ramp: ink.wool, k: 1.2, bias: near > 0.3 ? 0.06 : -0.02, shade: 2, thin: true, after: (p) => {
    // Its pale inside, seen from the front.
    if (head.F[2] < -0.2) return
    p.streak(s[3], s[4] + 0.6, mix(s[3], s[6], 0.55), mix(s[4], s[7], 0.55) + 0.6, (x, y) => p.mine(x, y) && p.dot(x, y, ink.p.of(ink.skin, 2)))
  } })
  paper.limb(s[0], s[1], s[2], r0, s[3], s[4], s[5], r1)
  paper.limb(s[3], s[4], s[5], r1, s[6], s[7], s[8], r2)
}

/** Hair over its brow. It parts, swings, and stands on end. */
function fringe(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper, hz: number, up: number, swx: number) {
  const head = k.frames.head
  const [hf, hl, hu] = look.head
  const q = k.o.p
  const away = head.F[2] < -0.3
  const round = Math.round(k.o.round * 16) / 16
  // Blown up from below, for a moment.
  const puff = k.o.puff > 0 ? Math.round(Math.sin(Math.min(1, k.o.puff / 0.45) * Math.PI) * 4) / 4 : 0
  // Asleep, shaking or stretching it shows its shut eyes: then the hair falls to both sides of them.
  const bare = k.act === 'sleep' ? Math.round(k.o.round * 8) / 8 : k.act === 'shake' || k.act === 'stretch' ? 0.8 : 0
  paper.part({ z: hz + 1, ramp: ink.fringe, k: 0.6, bias: -0.03, shade: 3, dark: 0.36, thin: true, locks: true, soft: true, group: 1, after: (p) => {
    if (!away) strands(look, SNAPPED[0], p, Math.max(up, bare))
    face(ink, look, k, p)
  } })
  paper.ball(SNAPPED[0], hf * 0.1, 0, hu * 0.7, hf * 0.72, hl * 0.76, hu * 0.36)
  for (let i = 0; i < LOCKS.length; i++) {
    const [t, hangs, turn] = LOCKS[i]
    const long = hangs * (1 - (Math.abs(t) < 1.2 ? 0.62 : 0.2) * bare)
    const mine = (1 - 0.8 * round) * lifted(up, ((i * 3 + 1) % LOCKS.length) / LOCKS.length)
    // From behind only what stands up is seen.
    // From behind only what stands out to the sides is seen: nothing stands up inside the U.
    if (away && (mine < 0.3 || Math.abs(t) < 0.9)) continue
    const l0 = t * hl * 0.5
    place(head, hf * 0.42, l0, hu * 0.78, q)
    // Lying, it falls forward over the brow, parted for the eyes. Standing, each lock keeps far from the next.
    const blow = puff * (Math.abs(t) < 0.9 ? 1 : 0.4)
    // Seen half from behind, a long one would look like a beak.
    const fore = away ? 0.55 : 1
    place(head, fore * mix(hf * (1.06 - 0.2 * t * t), hf * (1.2 - 1.1 * (((i * 3 + 2) % LOCKS.length) / LOCKS.length)), mine) + blow * hf * 0.45, mix(l0 * 1.45 + turn * hl, t * hl * 0.92, mine), hu * mix(0.78 - long + blow * 0.95, 1.62 - 0.42 * t * t, mine), q, 3)
    paper.limb(q[0], q[1], q[2], hl * 0.2, q[3] + swx * 0.6 * (1 - mine), q[4], q[5], 0.45)
  }
}
/** Dark lines between the locks, from the crown to the brow. */
function strands(look: Look, head: Frame, p: Paper, up: number) {
  const [hf, hl, hu] = look.head
  for (const [t, long, turn] of LOCKS) {
    place(head, hf * 0.3, (t + 0.2) * hl * 0.4, hu * 1.02, scratch)
    const x = scratch[0]
    const y = scratch[1]
    const low = mix(0.78 - long * 0.7, 0.7, up)
    place(head, hf * 0.98, (t + 0.2) * hl * 0.62 + turn * hl, hu * low, scratch)
    p.streak(x, y, scratch[0], scratch[1], (X, Y, q) => q > 0.3 && p.mine(X, Y) && p.bump(X, Y, -0.23))
  }
}
/** The locks of its fringe: where across the brow, how long, and how far they are combed aside. */
const LOCKS = [
  [-1.45, 0.98, -0.04], [1.45, 0.9, 0.04], [-1.02, 0.5, -0.02], [1.06, 0.42, 0.03], [-0.6, 0.42, 0.02], [0.64, 0.5, 0], [-0.22, 0.6, 0.03], [0.2, 0.92, 0.0],
] as const

const NOSTRILS = ['n..n']
const NOSTRILS_WIDE = ['n...n']
const SMILE = ['m....m', '.mmmm.']
const SMILE_BIG = ['m.....m', '.mmmmm.']
const OPEN = ['mmmmmm', '.dttd.', '..dd..']
const FLAT_ = ['.mmmm.']
const WORRY = ['.mmmm.', 'm....m']
const OH = ['..dd..', '..dd..']
const CHEW = ['..mmmm', '.mm...']
const SIDE_ = ['m...', '.mmm']
const SIDE_OPEN = ['mmmm', '.dtt', '..dd']
const SIDE_WORRY = ['.mmm', 'm...']

function face(ink: Ink, look: Look, k: Kin<Quad, Living>, p: Paper) {
  const o = k.o
  const head = SNAPPED[0]
  const spec = specs.get(ink)!
  // Worried, its eyes are wide and all its colour is gone from its cheeks.
  const worried = o.fear > 0.4
  const seen = eyes(p, k, head, { ...spec, at: look.eye.at, out: look.eye.out, w: look.eye.w, h: Math.min(8, look.eye.h + (worried ? 1 : 0)), up: 0.3, nape: true }, o.seen)
  if (!worried) cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
  const { view, right } = faceView(head)
  if (view === 3) return
  if (worried && k.face.open > 0.5)
    // Brows that rise to the middle.
    for (const s of seen) {
      const n = Math.min(4, s.w)
      for (let i = 0; i < n; i++) {
        const x = s.right ? s.x + i : s.x + s.w - 1 - i
        const y = s.y - 3 + (i >> 1)
        p.mine(x, y) && p.dot(x, y, ink.p.of(ink.wool, 0))
      }
    }
  const [mf, , mu, mrf, , mru] = look.muzzle
  const letters = { n: ink.dark, m: ink.mouth, d: ink.dark, t: ink.tongue }
  place(head, mf + mrf * 0.62, 0, mu + mru * 0.56, scratch)
  const x = Math.round(scratch[0])
  const y = Math.round(scratch[1])
  const big = look.eye.w > 5
  const mouth = k.face.mouth
  const drop = big ? 3 : 2
  const lick = o.lick > 0 && mouth === 'smile' ? licks(o) : 0
  if (view < 2) {
    const shift = view ? (right ? -1 : 1) : 0
    const nose = big ? NOSTRILS_WIDE : NOSTRILS
    stamp(p, x - (nose[0].length >> 1) + shift, y, nose, letters)
    const m = mouth === 'open' ? OPEN : mouth === 'flat' ? (worried ? WORRY : FLAT_) : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : big ? SMILE_BIG : SMILE
    stamp(p, x - (m[0].length >> 1) + shift * 2, y + drop, m, letters, view > 0 && !right)
    if (lick > 0) tongue(ink, p, x + shift + (big ? 0 : -1), y + drop + 1, Math.round(lick * (drop + 3)), big ? 3 : 2)
  } else {
    p.mine(x - (right ? 1 : 0), y) && p.dot(x - (right ? 1 : 0), y, ink.dark)
    const m = mouth === 'open' ? SIDE_OPEN : worried ? SIDE_WORRY : SIDE_
    stamp(p, right ? x - m[0].length : x + 1, y + drop - 1, m, letters, false)
    if (lick > 0) tongue(ink, p, right ? x - 1 : x, y + drop, Math.round(lick * (drop + 2)), 2)
  }
}
/** How far its tongue is out, 0 to 1. */
const licks = (o: Living) => (o.lick > 0 ? Math.round(Math.sin((1 - o.lick / 0.95) * Math.PI) * 12) / 12 : 0)
/** Its tongue, up over its nose, as every cow does it. From the mouth at (x, y) so many px up. */
function tongue(ink: Ink, p: Paper, x: number, y: number, up: number, wide: number) {
  const a = x - (wide >> 1)
  for (let j = 0; j <= up; j++)
    for (let i = -1; i <= wide; i++) {
      const edge = i < 0 || i === wide
      if (j === up && (edge || (wide > 2 && i !== 1))) continue
      if (p.mine(a + i, y - j)) p.dot(a + i, y - j, edge ? ink.mouth : i === wide - 1 && j < up ? ink.tongueLo : ink.tongue)
    }
}
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

/** A small crackle between two locks of wool. */
function crackle(ink: Ink, look: Look, k: Kin<Quad, Living>, paper: Paper) {
  const s = k.o.spark
  if (s.t <= 0) return
  const mid = k.frames.mid
  const { build } = look
  // On the wool of its back and its sides, never near the horns or the face.
  const f = mix(-0.95, 0, s.at) * (build.spine / 2 + build.chest)
  // Seen from the front or from behind its back lies behind the horns: then on its flank.
  const end = smooth((Math.abs(mid.F[2]) - 0.45) / 0.3)
  const l = (s.seed < 0.5 ? -1 : 1) * build.chest * mix(0.7, 1.15, end)
  place(mid, f * (1 - end), end < 0.5 && mid.L[2] * l < 0 ? -l : l, build.chest * mix(0.85, 0, end), scratch)
  const x = Math.round(scratch[0])
  const y = Math.round(scratch[1])
  const d = (s.seed * 4) % 1 < 0.5 ? 1 : -1
  paper.key(x)
  paper.key(y)
  paper.key(d)
  const zig = look.eye.w > 4 ? ZIG : ZIG_SMALL
  paper.part({ z: mid.o[2] + 20, ramp: ink.wool, after: (p) => {
    for (const [i, j] of zig) p.dot(x + i * d, y + j + 1, ink.spark2, true)
    for (const [i, j] of zig) if (i % 3 === 0) p.dot(x + i * d, y + j - 1, ink.spark2, true)
    for (const [i, j] of zig) p.dot(x + i * d, y + j, ink.spark, true)
  } })
}
const ZIG_SMALL = [[-3, 1], [-2, 0], [-1, -1], [0, 0], [1, 1], [2, 0], [3, -1]]
const ZIG = [[-6, 1], [-5, 0], [-4, -1], [-3, -2], [-2, -1], [-1, 0], [0, 1], [1, 2], [2, 1], [3, 0], [4, -1], [5, -2], [6, -1]]

/** The warm skin of its belly. A larger one has more of it by the square of its size, and more flesh under it by the cube. */
const sizeOf = (look: Look) => look.build.chest / LOOKS.young.build.chest
const belly = (look: Look) => newHeat({ parts: [{ name: 'belly', holds: 1400 * sizeOf(look) ** 3, skin: PRESSED * sizeOf(look) ** 2, sole: 0, bask: 0 }], joins: [] }, BELLY_C)
/** What a friend feels that leans on it: closed wool lets little heat through, the bare belly all of it. */
const givesWarmth = (look: Look) => (k: Kin<Quad, Living>): Contact => ({ heat: k.o.hide, part: 0, area: PRESSED * sizeOf(look) ** 2 * mix(THROUGH_WOOL, 1, k.o.side.parts) })

/** For the code that says where it goes: which way the ground falls here, a unit on the map, or nothing on level ground. */
export function lowGround(k: Kin): { x: number; y: number } | undefined {
  const { x, y } = k.sense.ground.slope
  const d = Math.hypot(x, y)
  return d > 0.01 ? { x: -x / d, y: -y / d } : undefined
}

function design(stage: Stage): Design<Quad, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.wool, 3) } })
  const ears = [-1, 1].map((side): StrandDef => ({
    on: 'head', rest: look.ear.map((v, i) => (i % 3 === 1 ? v * side : v)), k0: 420, k1: 260, damp: 8, drag: 8, weight: 60, flap: 0.6,
  }))
  return {
    pal: ink.p,
    size: look.size,
    plan: wary(look.build),
    strands: [...ears, { on: 'tail', rest: look.tail, k0: 420, k1: 150, damp: 7, drag: 3.4, weight: 40, flap: 0.3 }],
    make: (k) => ({
      charge: k.sense.charge, rubbed: 0, side: { charge: 0, f: 0, l: 1, parts: 0 }, hide: belly(look), made: 0, round: 0, sx: s0(), sy: s0(), wx: 0, wy: 0, tail: 0, flag: 0, swish: 0, line: new Float64Array(look.tail.length), way: 0, swishIn: 1 + (k.seed % 5) * 0.7, sand: sandOf(k.sense.compass.metres), due: 0,
      fear: 0, start: 0, spark: { t: 0, next: 0.8, at: 0, seed: 0, dry: false }, lick: 0, puff: 0, flick: 0, which: 0, idle: 2 + (k.seed % 7) * 0.4, locks: coat(look),
      horn: frame(), tips: new Float64Array(10), seen: [], p: new Float64Array(12),
    }),
    step: step(look),
    warmth: givesWarmth(look),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const volt: Family = {
  subject: 'Magnets and electricity',
  small: 'Tuggle',
  young: 'Tuggle',
  grown: 'Lodehorn',
  reading: 'The drier the air, the more its wool stands up, and near the lodestone black sand gathers on the tips of its horns.',
  late: [
    'Dry air lets wool keep its charge, and hairs with the same charge push each other apart. In damp air the charge leaks away.',
    'Stroke it on a dry day and its wool stands up. On a damp day it stays flat, except where a warm friend leans on it: warmed air is drier.',
    'The black sand is the same mineral as the lodestone. A magnet holds it and leaves other sand alone.',
    'Go twice as near to the lodestone, and its magnetism is eight times as strong.',
    'The two ends of a magnet are opposites. One beard of sand leans to the lodestone, the other leans away.',
    'A magnet does not make sparks. The small crackle is in the wool.',
    'The horns are drawn as a sign of a magnet. No real animal has horns like these.',
    'Some scientists saw that resting cows often stand along the line from north to south. Others looked and did not find it. Nobody is sure yet.',
    'If your own hair stands up outdoors, go inside at once. Lightning is near, and it is dangerous.',
  ],
  design,
}
