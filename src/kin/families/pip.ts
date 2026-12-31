/**
 * Plants: a russet squirrel whose tail is a fern and whose ears are leaves. Fernip, and grown, Frondolin.
 *
 * What it shows:
 *  - Thirst: a leaf is held up by the water in it (src/physics/wilt.ts). When the roots cannot bring as much as the dry air
 *    and the Sun take, water sinks in the stem, and what is above it hangs. After rain the pale line of water climbs
 *    again and the leaflets rise one after the other as it reaches them. Hanging is the only sign of thirst: it never
 *    turns yellow.
 *  - Light: fern and ears lean to where the light comes from, on the map and not on the body. The small and the young one
 *    follow the Sun through the day. The grown one leans to where most light came from over many days: the south.
 *  - Growing: the fern is a tight coil in the small one and is unrolled in the grown one.
 *
 * Under the leaflets of the grown one are brown dots: a fern has spores and no seeds. The squirrel carries the seeds.
 */
import { CP, DT, SP, TAU, clamp, follow, mix, ramp01, roll, s0, smooth, type S } from '../math'
import { frame } from '../body'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Paper, Spot } from '../paper'
import { SIDES, squirrel, type Squirrel, type SquirrelBuild } from '../plans/squirrel'
import { limpHere, type KinSense } from '../sense'
import { place } from '../strand'
import { limpStep } from '../../physics/wilt'
import type { Design, Family, Kin, Stage, StrandDef } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    fur: p.ramp('#35181f', '#7a3029', '#a8472c', '#d06d36', '#ee9850', '#fcc886'),
    cream: p.ramp('#4a2b2c', '#b98260', '#deb184', '#f6d9ac', '#fff0d2', '#fffbee'),
    leaf: p.ramp('#0f2c2a', '#17573f', '#1f7f46', '#41a94c', '#7dd458', '#c4f08a'),
    under: p.ramp('#0f2c2a', '#14483a', '#1a6a43', '#2c8f48', '#55b850', '#93dc66'),
    stem: p.ramp('#28282a', '#1f6e42', '#34964a', '#5cbc4c', '#94de5e', '#d2f490'),
    nut: p.ramp('#3a2018', '#8a4a1c', '#bf7a24', '#e6a63c', '#fbd06a', '#fff0b4'),
    cap: p.ramp('#2e221e', '#4e3a26', '#705434', '#927246', '#b4935c', '#d4b982'),
    earth: p.ramp('#33202a', '#4c3030', '#6b4538', '#8a5f48', '#ab8060', '#cba684'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#2f6d2c'),
    glow2: p.color('#a4ea52', 0.35),
    white: p.color('#ead9c4'),
    blush: p.color('#f78f74'),
    nose: p.color('#5a2430'),
    mouth: p.color('#8a4038'),
    dark: p.color('#6a2432'),
    tongue: p.color('#f4857c'),
    tooth: p.color('#fffdf4'),
    water: p.color('#e2fbf6'),
    water2: p.color('#9fe3dc'),
    red: p.color('#e0402c'),
    red2: p.color('#ff7a52'),
    wing: p.color('#f4ecd8'),
    spore: p.color('#7a4a24'),
    spore0: p.color('#8fc46a'),
  }
}
type Ink = ReturnType<typeof pal>

type Way = readonly [number, number, number]
/** The numbers of one stage. */
interface Look {
  build: SquirrelBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up; its muzzle: where and how big; its cheeks: how far out and how big. */
  head: [number, number, number]
  muzzle: [number, number, number, number, number]
  cheek: [number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  /** An ear: how far out and how high its root is, how long and half how wide the leaf is. */
  ear: { l: number; u: number; long: number; wide: number }
  /** Haunch, foot and arm. */
  haunch: [number, number]
  foot: [number, number]
  arm: [number, number]
  nut: number
  /**
   * The fern: how long its stem is, how thick at root and tip, and how much of it is fur. Which way it grows at its root, a
   * third up and at its tip, as it sits and as it runs: 0 away from the body, PI / 2 up, PI over its own head.
   */
  fern: { long: number; r0: number; r1: number; fur: number; back: number; sit: Way; run: Way }
  /** The coil at its end: how big, how many turns; how many buds are on it. A small one is left when it is grown. */
  coil: { r: number; r1: number; turns: number; thick: number; thin: number; buds: number }
  /** Leaflets: how many pairs, how long, half how wide. */
  leaves?: { n: number; long: number; wide: number }
  /** Game minutes in which it comes most of the way to the light. */
  turns: number
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      rump: 4.9, chest: 4, spine: 5.6, standR: 5.9, standC: 5.9, upR: 4.6, upRf: -1, upC: 8.4, upCf: 0.2, hipL: 3, footF: 2.4,
      headF: 1, headU: 6.1, runF: 4.4, runU: 4.6, hands: [3.6, 2.7, -2.8], stride: 0.66, boundAt: 34,
    },
    size: { w: 28, h: 28 },
    head: [6, 7.2, 6],
    muzzle: [4.3, -1.3, 3, 3.4, 2.6],
    cheek: [4.3, -1.8, 3.1],
    eye: { at: [3.6, 3.7, 1.5], out: 0.55, w: 4, h: 6 },
    ear: { l: 3.7, u: 4.6, long: 7.4, wide: 2.5 },
    haunch: [3.1, 3],
    foot: [2.6, 1.3],
    arm: [1.3, 1.2],
    nut: 2.3,
    fern: { long: 19, r0: 2.1, r1: 1.7, fur: 0.32, back: 2.6, sit: [-0.1, 0.55, 1.75], run: [0.4, 1.2, 1.9] },
    coil: { r: 6.6, r1: 1.9, turns: 0.86, thick: 1.5, thin: 1, buds: 3 },
    turns: 22,
  },
  young: {
    build: {
      rump: 6.7, chest: 5.5, spine: 9, standR: 9.2, standC: 9.2, upR: 6.2, upRf: -1.6, upC: 12.6, upCf: 0.6, hipL: 4.2, footF: 3.4,
      headF: 1.6, headU: 8.8, runF: 6.4, runU: 6.6, hands: [5.2, 3.6, -4], stride: 1, boundAt: 44,
    },
    size: { w: 45, h: 40 },
    head: [7.6, 9.1, 7.4],
    muzzle: [5.9, -2, 3.7, 4.3, 3.2],
    cheek: [5.6, -2.5, 3.9],
    eye: { at: [4.2, 4.8, 2], out: 0.55, w: 5, h: 7 },
    ear: { l: 5, u: 5.6, long: 11, wide: 3.5 },
    haunch: [4.5, 4.4],
    foot: [3.6, 1.7],
    arm: [1.8, 1.6],
    nut: 3.3,
    fern: { long: 31, r0: 3, r1: 2.2, fur: 0.32, back: 4, sit: [-0.1, 0.45, 1.75], run: [0.45, 1.4, 2] },
    coil: { r: 10.6, r1: 2.5, turns: 1.04, thick: 2, thin: 1.1, buds: 7 },
    turns: 40,
  },
  grown: {
    build: {
      rump: 9, chest: 7.1, spine: 13, standR: 12.4, standC: 12.4, upR: 8.2, upRf: -3, upC: 16.6, upCf: 0.6, hipL: 5.4, footF: 4.6,
      headF: 2.2, headU: 11.6, runF: 8.6, runU: 8.4, hands: [6.8, 4.5, -5], stride: 1.34, boundAt: 50,
    },
    size: { w: 48, h: 52 },
    head: [8.8, 10.4, 8.6],
    muzzle: [6.9, -2.4, 4.3, 5, 3.7],
    cheek: [6.5, -3, 4.5],
    eye: { at: [4.8, 5.6, 2.2], out: 0.55, w: 6, h: 8 },
    ear: { l: 5.9, u: 6.4, long: 14.5, wide: 4.5 },
    haunch: [6.8, 6.4],
    foot: [4.8, 2.1],
    arm: [2.3, 2],
    nut: 4.1,
    fern: { long: 63, r0: 3.1, r1: 1.3, fur: 0.13, back: 5, sit: [-0.05, 1.42, 2.75], run: [1.1, 1.85, 2.75] },
    coil: { r: 3.3, r1: 1, turns: 0.95, thick: 1.3, thin: 1, buds: 0 },
    leaves: { n: 9, long: 13, wide: 2.3 },
    turns: 4320,
  },
}

/** Places along the stem that move by themselves. */
const NODES = { small: 4, young: 5, grown: 9 } as const

interface Living {
  /** 0 firm to 1 hanging, as the leaf is now, and how far up its stem the water stands, 0 to 1. */
  limp: number
  water: number
  /** Where the light comes from, on the map: east and south, each -1 to 1. It goes there slowly. */
  lx: number
  lz: number
  /** Which side of the picture its tail is on, eased: -1 left to 1 right. */
  side: number
  /** 1 when it comes straight at us on four feet. */
  front: number
  /** The coil opens a little when it is glad, and springs back: 0 rolled up to 1 straight. It stays a coil: only growing up unrolls it. */
  pop: S
  /** East or west of the Sun now, -1 to 1: leaflets turn with it. */
  sunX: number
  /** How much it holds its leaf over somebody in the rain, and where that is: -1 left to 1 right, 0 only itself. */
  roof: number
  over: number
  /** Drops that hang on it after rain, dew or a bath, 0 to 1. */
  wet: number
  /** How far a drop of water has climbed. */
  drop: number
  dropIn: number
  /**
   * A ladybird that comes to the leaf of a grown one on a mild day: 0 far away to 1 on it, where on the stem it walks, which
   * way, and how long it stays as it is.
   */
  guest: number
  gt: number
  gway: 1 | -1
  gwait: number
  /** Where its acorn is, and which way its point looks, radians on the paper. */
  nut: [number, number, number]
  turn: number
  seen: Seen[]
  q: Float64Array
  /** Where stem and ears are drawn while it stands: they follow only when they are left behind by more than PLAY. */
  held: Float64Array[]
}
/** How far up its stem the water stands: a little too little is seen at the tip at once. */
const waterAt = (limp: number) => 1 - 0.85 * Math.pow(limp, 0.65)
/** So a light wind moves the leaf, and does not make its edge flicker, px. */
const PLAY = 0.4

/**
 * Where the light comes from: along the ground, as long as the Sun is low. Under cloud the part of the sky where the Sun
 * stands is still a little brighter, so there is a weak answer. Nothing at night.
 */
export function lightFrom(sense: KinSense): [number, number] {
  const { sun } = sense
  if (sun.height <= 0) return [0, 0]
  const low = Math.cos((sun.height * Math.PI) / 180) * sun.day * mix(0.32, 1, ramp01(sun.lit, 0.02, 0.4))
  const a = (sun.bearing * Math.PI) / 180
  return [Math.sin(a) * low, -Math.cos(a) * low]
}
/** The mean of a whole day: from the south, for the mornings and the evenings make up for each other. */
const SOUTH = 0.5

const D = [0, 0, 0]
/** How far it has rolled itself up to sleep, 0 to 1. */
const asleepBy = (k: Kin) => (k.act !== 'sleep' ? 0 : k.intent.still ? 1 : ramp01(k.at, 0.45, 1.3))
/** Its leaf held over somebody: outside of it, on the side of its face, or over itself alone. */
const ROOF: readonly Way[] = [[0.5, 1.5, 0.1], [1.05, 1.95, 2.85], [0.55, 1.62, 3.05]]
const ROOF_YOUNG: readonly Way[] = [[0, 0.5, 1], [0.3, 1.1, 2.3], [0, 0.65, 2.1]]
/** One of three angles, a third up its stem in the middle. */
const bend = (w: Way, t: number) => (t < 0.35 ? mix(w[0], w[1], smooth(t / 0.35)) : mix(w[1], w[2], (t - 0.35) / 0.65))
/**
 * The way the stem grows at `t` (0 its root, 1 its tip): east, up and to the viewer. `side`: where the tail is, so that
 * it is seen beside the body from every heading.
 */
function grows(k: Kin<Squirrel, Living>, look: Look, t: number, go: number) {
  const o = k.o
  const { sit, run } = look.fern
  const side = o.side
  const deep = Math.sin(k.yaw)
  const young = !look.leaves
  // On an ordinary dry day a grown one sags, and it lies down only in a drought.
  const dry = clamp(o.limp - 0.02, 0, 1)
  const limp = young ? dry : Math.pow(dry, 1.3)
  const bow = ramp01(t, 0.1, 1) * (1 - limp * 0.75)
  let a = bend(sit, t)
  if (o.roof > 0.01) {
    // A roof in the rain: over its own head, and over the child beside it, on whichever side that is.
    const in_ = -o.over * side
    a = mix(a, bend((young ? ROOF_YOUNG : ROOF)[in_ < -0.3 ? 0 : in_ > 0.3 ? 1 : 2], t), o.roof)
  }
  if (go > 0.01) {
    // An S over its back, and one wave that runs up it, half a beat late. To us it bows lower over the head; away it leaves the head free.
    const wave = (k.p.bound * (young ? 0.5 : 0.36) + k.p.scurry * 0.24) * Math.sin(k.p.phase * TAU - 1.2 - t * 2.6) * (0.35 + t)
    const flat = Math.abs(deep)
    a = mix(a, bend(run, t) - wave - flat * (young ? 0.8 - t * 0.4 : mix(0.8 - t * 0.4, 1.15 - t * 2.1, ramp01(deep, -0.5, 0.4))), go)
  }
  // Without water it cannot hold itself up: the thirstier it is, the lower it hangs, and never higher.
  let x = Math.cos(a)
  let u = Math.sin(a)
  let fore = 0
  if (limp > 0 && young) {
    const w = 1 - Math.pow(1 - limp, 2)
    const b = mix(0.2, -0.4, ramp01(t, 0.1, 0.8)) - 0.25 * ramp01(limp, 0.4, 1)
    x = mix(x, Math.cos(b), w)
    u = mix(u, Math.min(u, Math.sin(b)), w)
  } else if (limp > 0) {
    // The water draws back from the tip downward, and what is above it sags on the way that it bends already.
    a = mix(a, 4.75, ramp01(limp, 0.5 * (1 - t) - 0.06, 0.62 * (1 - t) + 0.2) * ramp01(t, 0.26, 0.5))
    // With still less it falls over to the outside. In the plane of the picture it would first have to stand up straight for
    // that, so its middle comes down before us.
    const m = ramp01(limp, 0.15, 0.36)
    const b = mix(0.88 - 0.2 * ramp01(limp, 0.2, 0.5) - 0.1 * limp, -1.4, ramp01(t, mix(0.24, 0.12, limp), 0.66 + 0.15 * ramp01(limp, 0.25, 0.42) - 0.1 * limp))
    x = mix(Math.cos(a), Math.cos(b), m)
    u = mix(Math.sin(a), Math.sin(b), m)
    fore = 0.4 * Math.sqrt(Math.max(0, 1 - x * x - u * u))
  }
  // To the Sun; less when that is behind its head, where the leaf would be hidden.
  x = side * x + o.lx * bow * (young ? (o.lx * side < 0 ? 0.6 : 1.15) : 1.1)
  let z = -deep * 0.5 * (1 - ramp01(t, 0, 0.6)) * (1 - go * 0.6) + deep * bow * 0.2 + o.lz * bow * 0.45 + fore
  if (k.act === 'sleep' && young) {
    // Round behind its haunch and up, so that the coil lies on it like the house of a snail.
    const w = asleepBy(k)
    x = mix(x, side * mix(0.75, -0.35, ramp01(t, 0.1, 0.9)), w)
    z = mix(z, 0.2, w)
    u = mix(u, 0.8, w)
  }
  const n = Math.hypot(x, u, z) || 1
  D[0] = x / n
  D[1] = u / n
  D[2] = z / n
}

/**
 * Asleep the grown one has its own leaf for a blanket: over its back and its brow, down on the other side and round
 * before its chin. Drawn as it is seen, from the places of head and rump, so that its face is always free.
 */
function blanket(k: Kin<Squirrel, Living>, look: Look, rest: Float64Array, c: number, s: number, w: number) {
  if (w <= 0) return
  const { head, rump } = k.frames
  const n = rest.length / 3
  const dx = rump.o[0] - head.o[0]
  const side = k.o.side
  const cx = (head.o[0] + rump.o[0]) / 2
  const cy = -4
  const wide = Math.abs(dx) / 2 + look.head[1] + 1.5
  const top = Math.min(head.o[1] - look.head[2], rump.o[1] - look.build.rump) - 1.5
  for (let j = 1; j < n; j++) {
    const a = 0.5 + (3.1 * j) / (n - 1)
    const x = cx + Math.cos(a) * wide * (side < 0 ? -1 : 1)
    const y = cy - Math.sin(a) * (Math.sin(a) > 0 ? cy - top : 7)
    // From the picture to a place over the ground: what lies lower than its feet lies before it.
    const u0 = Math.max(1, -y / CP)
    const z = (y + u0 * CP) / SP
    const ex = x - rump.o[0]
    const ez = z - (rump.o[1] * SP + rump.o[2] * CP)
    const eu = u0 - (rump.o[2] * SP - rump.o[1] * CP)
    rest[j * 3] = mix(rest[j * 3], ex * c + ez * s, w)
    rest[j * 3 + 1] = mix(rest[j * 3 + 1], -ex * s + ez * c, w)
    rest[j * 3 + 2] = mix(rest[j * 3 + 2], eu, w)
  }
}

/** The leaf is a place for small life. A ladybird walks up and down on it as long as it is mild, dry and quiet. */
function guest(k: Kin<Squirrel, Living>) {
  const o = k.o
  const { sense } = k
  const mild = sense.airC > 14 && sense.rain < 0.02 && sense.sun.day > 0.5 && sense.wind(0.7).x ** 2 + sense.wind(0.7).y ** 2 < 49
  const calm = mild && k.speed < 4 && !k.air && o.limp < 0.6 && k.act !== 'glad' && k.act !== 'shake' && k.act !== 'sleep' && sense.water.depth < 0.02
  if (k.intent.still) {
    o.guest = calm ? 1 : 0
    return
  }
  if (!calm) {
    o.guest = Math.max(0, o.guest - DT * 1.1)
    o.gwait = 9 + roll(k.dice) * 9
    return
  }
  o.gwait -= DT
  if (o.guest < 1) {
    if (o.gwait < 0 || o.guest > 0) o.guest = Math.min(1, o.guest + DT * 0.6)
    if (o.guest >= 1) o.gwait = 2
    return
  }
  // It goes a little way and stands, and turns round at the ends.
  const on = o.gwait < 0
  if (on) o.gt += o.gway * DT * 0.035
  if (o.gt > 0.86) o.gway = -1
  if (o.gt < 0.3) o.gway = 1
  if (o.gwait < -2.5) {
    o.gwait = 1 + roll(k.dice) * 2.5
    if (roll(k.dice) < 0.2) o.gway = o.gway > 0 ? -1 : 1
  }
}

function step(look: Look, k: Kin<Squirrel, Living>) {
  const o = k.o
  const { sense } = k
  const still = k.intent.still
  const p = k.p
  // ---- water and light: they run on the clock of the valley ----
  // A jump of the clock is made up for by `stepKin`. Only a portrait shows at once where all this ends.
  const settle = k.intent.settle === true
  const minutes = DT * sense.rate
  const goal = limpHere(sense)
  const [lx, lz] = lightFrom(sense)
  if (settle) {
    o.limp = goal
    if (look.turns < 1000) {
      o.lx = lx
      o.lz = lz
    }
  } else {
    o.limp = limpStep(o.limp, goal, minutes)
    const go = 1 - Math.exp(-minutes / look.turns)
    // The grown one adds up the light of whole days; the young one follows where it is now, and grows straight at night.
    if (look.turns < 1000) {
      o.lx += (lx - o.lx) * go
      o.lz += (lz - o.lz) * go
    } else if (sense.sun.day > 0) {
      o.lx += (lx - o.lx) * go * 0.5
      o.lz += (lz - o.lz) * go * 0.5
    }
  }
  o.sunX = settle ? lx : o.sunX + (lx - o.sunX) * (1 - Math.exp(-minutes / 40))
  o.water = waterAt(o.limp)
  // Drops climb by day, quicker the more light there is, slowly under cloud. In the dark none is seen to.
  if (still || sense.sun.day < 0.05) o.drop = 0
  else if (o.drop > 0) {
    o.drop += DT * (0.16 + 0.34 * sense.sun.lit)
    if (o.drop > o.water) {
      o.drop = 0
      o.dropIn = 2.5 + roll(k.dice) * 2
    }
  } else {
    o.dropIn -= DT * (0.4 + sense.sun.lit)
    if (o.dropIn < 0) o.drop = 0.01
  }

  // ---- rain: a roof for whoever stands beside it ----
  const calmly = k.act === 'stand' || k.act === 'sit' || k.act === 'hold' || k.act === 'lie'
  const roof = calmly && k.speed < 4 && p.bury < 0 ? ramp01(sense.rain, 0.05, 0.6) * (1 - o.limp) : 0
  const child = k.intent.child
  const dx = child ? child.x - k.x : 0
  const beside = child && Math.abs(dx) < 48 && Math.abs(child.y - k.y) < 34 ? clamp(dx / 14, -1, 1) : 0
  o.roof += (roof - o.roof) * (still ? 1 : 0.05)
  o.over += (beside - o.over) * (still ? 1 : 0.08)
  // Drops stay on it for a while, and a good shake throws them off.
  const wet = Math.max(ramp01(sense.rain, 0.02, 0.3), ramp01(sense.dew, 0.15, 0.6), k.intent.soak ?? 0, sense.water.depth > 0.4 ? 1 : 0)
  o.wet = settle ? wet : k.act === 'shake' && k.at > 0.25 ? o.wet * 0.93 : o.wet + (wet - o.wet) * (wet > o.wet ? 0.03 : 0.004)
  if (o.wet < 0.01) o.wet = 0

  if (look.leaves) guest(k)

  const quiet = p.going < 0.05 && !k.air && !still
  k.strands.forEach(({ p: at }, i) => {
    const h = (o.held[i] ??= Float64Array.from(at))
    for (let j = 0; j < h.length; j++) h[j] = quiet ? clamp(h[j], at[j] - PLAY, at[j] + PLAY) : at[j]
  })

  // ---- how the stem would stand ----
  let to: number = -k.near
  const apart = k.frames.rump.o[0] - k.frames.head.o[0]
  if (k.act === 'sleep' && Math.abs(apart) > 2) to = Math.sign(apart)
  o.side += (to - o.side) * (still ? 1 : 0.11)
  const go = p.going * (1 - clamp(p.up.x, 0, 1) * 0.5)
  const s = k.strands[0]
  const tail = k.frames.tail
  if (s) {
    const c = tail.F[0]
    const z0 = tail.F[2] / CP
    const n = s.rest.length / 3
    const gone = asleepBy(k)
    // Rolled up, most of a young one's stem is out of sight under it.
    const seg = (look.fern.long / (n - 1)) * (look.leaves ? 1 : mix(1, 0.42, gone))
    // It grows from the back of its rump, on the side where it is seen.
    const deep = Math.sin(k.yaw)
    let x = o.side * look.build.rump * 0.7
    let u = -look.build.rump * 0.35
    let z = -deep * look.build.rump * 0.75
    if (k.act === 'sleep') {
      // It comes from behind its haunch, so that the haunch is seen.
      x = mix(x, o.side * look.build.rump * (look.leaves ? 0.45 : 0.85), gone)
      u = mix(u, look.build.rump * (look.leaves ? 0.62 : -0.1), gone)
    }
    const high = p.rumpU.x
    const quiver = !still && (p.dig > 0 || (k.act === 'glad' && !k.air)) ? Math.sin(k.t * 42) * 0.18 : !still && k.act === 'ask' ? Math.sin(k.t * 6) * 0.1 : 0
    for (let j = 0; j < n; j++) {
      s.rest[j * 3] = x * c + z * z0
      s.rest[j * 3 + 1] = -x * z0 + z * c
      s.rest[j * 3 + 2] = u
      grows(k, look, (j + 0.5) / (n - 1), go)
      const was = u
      x += (D[0] + quiver * (j / n)) * seg
      u += D[1] * seg
      z += D[2] * seg
      // The ground carries it.
      const low = (j >= n - 2 ? look.coil.r * 0.7 : 1.4) - high
      if (u < low) {
        // What reaches the ground lies along it, away from its body.
        const left = Math.max(0, seg * seg - Math.max(0, was - low) ** 2 - (D[2] * seg) ** 2)
        x += o.side * Math.sqrt(left) - D[0] * seg
        u = low
      }
    }
    if (look.leaves && k.act === 'sleep') blanket(k, look, s.rest, c, z0, gone)
  }
  // ---- ears: leaves too ----
  const head = k.frames.head
  // When it comes at us on four feet its head would hide all that carries it. So it holds it higher, and its chest is seen.
  const front = p.nut === 'mouth' && (go > 0.1 || k.air) ? (1 - clamp(p.up.x, 0, 1)) * smooth(clamp((Math.sin(k.yaw) - 0.55) / 0.3, 0, 1)) : 0
  o.front += (front - o.front) * (still ? 1 : 0.15)
  // Swimming it keeps its nose out of the water.
  const nose = k.swim * go * (1 - clamp(p.up.x, 0, 1)) * mix(0.45, 0, clamp(-Math.sin(k.yaw), 0, 1))
  head.o[1] -= Math.round(Math.max(o.front * 0.36, nose) * look.build.headU)
  const e = k.frames.ears
  const a = Math.atan2(head.F[1] * SP + head.F[2] * CP, head.F[0]) - Math.PI / 2
  // They turn less than the head does, so that from the side there are still two. One is always on the left of the picture.
  const b = 0.7 * Math.sin(a)
  const lift = (head.L[2] * SP - head.L[1] * CP) * (Math.cos(a) < 0 ? -1 : 1)
  e.o = head.o
  e.F = head.F
  e.U = head.U
  e.L = [-Math.cos(b), -Math.sin(b) * SP - lift * CP, -Math.sin(b) * CP + lift * SP]
  const lim = o.limp
  const long = look.ear.long
  const listen = k.act === 'listen' ? 1 : 0
  const back = k.intent.mood === 'shy' ? 1 : k.act === 'sleep' ? 0.85 : 0
  for (let i = 0; i < 2; i++) {
    const r = k.strands[i + 1]?.rest
    if (!r) continue
    const l = i ? 1 : -1
    // Out and up, turned to the light, and down when there is no water in them.
    const toward = o.lx * -0.5
    let out = 0.5 * l + toward - 0.2 * l * listen + 0.4 * l * back
    let up = 1
    // What lies farther off stands higher in the picture. So an ear on the far side that the light bends inward would rise as
    // it gets limp and falls outward. It never stands higher, as it is seen, than when it is firm.
    const firm = (CP - out * e.L[1]) / Math.hypot(out, up)
    const hang = lim * (look.eye.w < 5 ? 1.7 : 1.25) + back * 0.35
    out += l * hang * 0.7
    up -= hang * 1.25
    const n = Math.hypot(out, up)
    out /= n
    up = lim > 0 ? Math.min(up / n, (firm + out * e.L[1]) / CP) : up / n
    const root = [-0.6, look.ear.l * l, look.ear.u]
    r[0] = root[0]
    r[1] = root[1]
    r[2] = root[2]
    // The first half goes up, the second one falls more.
    const o1 = mix(out, 0.45 * l, 0.35 * lim)
    r[3] = root[0] - 0.4
    r[4] = root[1] + o1 * long * 0.5
    r[5] = root[2] + (up + 0.45 * lim) * long * 0.5
    r[6] = root[0] - 1 - back * 2
    r[7] = r[4] + out * long * 0.5
    r[8] = r[5] + (up - 0.35 * lim) * long * 0.5
  }
  follow(o.pop, k.act === 'glad' && !still ? (k.air ? 0.24 : 0.04) : 0, k.air ? 19 : 12, still ? 1 : 0.5)

  // ---- the acorn ----
  const nut = o.nut
  const h = p.feet[1]
  const g = p.feet[3]
  let nx: number
  let ny: number
  let nz: number
  // Its point looks down and a little away from its face, so that it is never a pot that stands on its foot.
  const ahead = Math.abs(head.F[0]) < 0.25 ? -k.near : Math.sign(head.F[0])
  let turn = Math.PI / 2 - ahead * 0.45
  if (p.nut === 'mouth') {
    // It hangs by its stalk under the chin, so that nose and smile stay free, and swings as it runs.
    place(head, look.muzzle[0] + look.muzzle[2] * 0.35, 0, look.muzzle[1] - look.muzzle[4] * 0.8, o.q)
    // Seen from the front it is held close, before its chest, so that it is never lower than the feet.
    const long = look.nut * mix(0.8, 0.62, o.front) * mix(1.5, 1.2, o.front)
    const lie = (1 - o.front) * clamp((long + look.nut - (o.q[2] * SP - o.q[1] * CP)) / look.nut, 0, 1)
    turn = Math.PI / 2 - ahead * (0.22 + 1.1 * lie) + (still ? 0 : 0.34 * p.going * Math.sin(p.phase * TAU - 0.8))
    ;[nx, ny, nz] = [o.q[0] + Math.cos(turn) * long, o.q[1] + Math.sin(turn) * long, o.q[2] + 3]
  } else if (p.nut === 'ground') {
    const f = p.hole < 0 ? p.chestF.x + look.build.chest + look.nut + 0.5 + (k.act === 'sleep' ? look.head[1] * 0.95 : 0) : p.spot
    const c = Math.cos(k.yaw)
    const s = Math.sin(k.yaw)
    const u = look.nut * (p.hole < 0 ? 0.8 : 0.9 - 1.4 * p.hole)
    ;[nx, ny, nz] = [f * c, f * s * SP - u * CP, f * s * CP + u * SP]
    if (p.hole < 0) turn = Math.PI / 2 - ahead * 1.2
  } else if (p.nut === 'leaf') {
    // It keeps one more under its leaf.
    place(head, -look.head[0], o.side * look.head[1] * 0.8, look.head[2] * 0.6, o.q)
    ;[nx, ny, nz] = [o.q[0], o.q[1], o.q[2]]
  } else if (p.nut === 'tossed') {
    // Well over its head, and higher the higher it leaps itself. It turns over once in the air.
    place(head, 0, 0, look.head[2] + look.nut * 1.6 + 4 + (k.h - k.floor) * 0.8, o.q)
    ;[nx, ny, nz] = [o.q[0], o.q[1], o.q[2]]
    turn += clamp(-k.vh / 110, -1, 1) * 1.4 * ahead
  } else {
    // Between its paws.
    const x = (h.x + g.x) / 2 - Math.round(k.x)
    const y = (h.y + g.y) / 2 - Math.round(k.y)
    const u = (h.h + g.h) / 2 + look.nut * 0.2
    const f = look.nut * 0.45
    ;[nx, ny, nz] = [x + f * Math.cos(k.yaw), y - u * CP + f * Math.sin(k.yaw) * SP, (y / SP) * CP + u * SP + 2]
    // It turns it round and round while it eats.
    if (k.act === 'eat' && !still && k.at % 3.4 < 2.5) turn += Math.sin(k.at * 2.6) * 0.8
  }
  o.turn += (turn - o.turn) * (still ? 1 : 0.3)
  const q = still || p.nut === 'hands' || p.nut === 'tossed' ? 0.7 : 0.45
  nut[0] += (nx - nut[0]) * q
  nut[1] += (ny - nut[1]) * q
  nut[2] += (nz - nut[2]) * q
}

/** A smooth line through the places of its stem: x, y, z for each, into `out`. */
/** Where a strand is. When less motion is wished for, in steps so small that nobody sees them, so that it comes to rest. */
const rested = [new Float64Array(3 * 10), new Float64Array(3 * 10), new Float64Array(3 * 10)]
function strand(k: Kin<Squirrel, Living>, i: number): Float64Array {
  const p = k.strands[i].p
  if (!k.intent.still) return k.p.going < 0.05 && !k.air ? (k.o.held[i] ?? p) : p
  const r = rested[i].subarray(0, p.length)
  for (let j = 0; j < p.length; j++) r[j] = Math.round(p[j] * 16) / 16
  return r
}

const line = new Float64Array(3 * 64)
function smoothLine(p: Float64Array, n: number, cuts: number) {
  let m = 0
  for (let i = 0; i + 1 < n; i++)
    for (let j = i ? 1 : 0; j <= cuts; j++) {
      const t = j / cuts
      for (let a = 0; a < 3; a++) {
        const p0 = p[(i ? i - 1 : 0) * 3 + a]
        const p1 = p[i * 3 + a]
        const p2 = p[(i + 1) * 3 + a]
        const p3 = p[Math.min(n - 1, i + 2) * 3 + a]
        line[m * 3 + a] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
      }
      m++
    }
  return m
}

const pts = new Float64Array(24)
/** A pointed leaf on the paper: from x, y in the direction dx, dy (one long), so long and half so wide. */
function leaf(paper: Paper, x: number, y: number, z: number, dx: number, dy: number, long: number, wide: number, round = 2) {
  const P = (i: number, a: number, b: number) => {
    pts[i * 2] = x + dx * a - dy * b
    pts[i * 2 + 1] = y + dy * a + dx * b
  }
  P(0, -0.4, -wide * 0.35)
  P(1, long * 0.32, -wide)
  P(2, long * 0.68, -wide * 0.72)
  P(3, long, 0)
  P(4, long * 0.68, wide * 0.72)
  P(5, long * 0.32, wide)
  P(6, -0.4, wide * 0.35)
  paper.flat(pts, 7, z, round)
}

function draw(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper) {
  const { head, mid, chest, rump, torso } = k.frames
  const o = k.o
  const p = k.p
  const { build } = look
  const q = o.q
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.7 : 0.4) * 8) / 8
  const up = clamp(p.up.x, 0, 1)
  const faces = torso.F[2]
  const bodyZ = mid.o[2]
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)

  fern(ink, look, k, paper, bodyZ)

  // ---- hind legs: a round haunch and a long flat foot ----
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  for (const i of [0, 2]) {
    const ft = p.feet[i]
    const l = SIDES[i]
    const near = l * torso.L[2]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const [fl, fr] = look.foot
    // Seen from behind the feet are under it.
    const behind = near < (faces < -0.3 ? 0.35 : -0.12)
    const z = bodyZ + (behind ? -9 : faces < -0.3 ? 1 : 5) + near * 2
    const away = behind ? -0.16 : 0
    paper.part({ z: z + (faces > 0.3 ? 1.5 : -0.4), ramp: ink.fur, bias: away + 0.06, shade: 1, floor: Math.round(fy) + 1 })
    const toe = ft.swing && !k.air ? -0.12 * ft.h : 0
    paper.limb(fx - c * fl * 0.5, fy - fr * 0.8 - s * SP * fl * 0.5, fz, fr, fx + c * fl * 0.7, fy - fr * 0.8 + s * SP * fl * 0.7 - toe, fz + 1, fr * 0.95)
    // The haunch lies beside the rump and follows the foot.
    place(rump, mix(1, build.rump * 0.1, up), build.hipL * l * mix(0.75, 1.24, up), -build.rump * mix(0.18, 0.2, up), q)
    const hx = mix(q[0], fx - c * fl * 0.2, up ? 0.22 : 0.3)
    const hy = mix(q[1], fy - look.haunch[1] * 0.9, up ? 0.45 : 0.3)
    if (faces < -0.3 && up > 0.5) continue
    paper.part({ z, ramp: ink.fur, bias: away, k: 2, shade: 1, soft: true })
    paper.limb(hx, hy, q[2], look.haunch[0] * 0.88, mix(hx, fx - c * fl * 0.3, mix(0.62, 0.25, up)), mix(hy, fy - fr, mix(0.62, 0.3, up)), fz, mix(fr * 1.35, look.haunch[1] * 0.7, up))
  }

  // ---- body ----
  const front = Math.round(o.front * 8) / 8
  paper.key(front)
  const belly = (sp: Spot) => {
    // Coming at us it shows a pale chest between its arms.
    if (front > 0.5 && sp.nf > 0.2 && Math.abs(sp.l) < build.chest * 0.62) {
      sp.ramp = ink.cream
      return
    }
    // Its belly is pale: what looks away from its back.
    if (sp.nu < -0.2 && Math.abs(sp.l) < build.chest * 0.86 && sp.nf > -0.5) {
      sp.ramp = ink.cream
      sp.t += 0.1
    } else if (sp.nu > 0.35 && Math.abs(sp.l) < build.chest * 0.26) sp.t -= 0.24
  }
  paper.part({ z: bodyZ, ramp: ink.fur, k: 4, grad: 0.24, frame: mid, tint: belly })
  paper.ball(rump, 0, 0, 0, build.rump * 0.98 + breath * 0.3, build.rump * mix(0.9, 1, up) + breath * 0.4, build.rump * 0.94 + breath * 0.3)
  paper.ball(chest, 0, 0, 0, build.chest + breath * 0.3, build.chest * 0.98 + breath * 0.5, build.chest * 0.94 + breath * 0.4)

  // Its waist: a stretched squirrel is long, and still in one piece.
  paper.limb(rump.o[0], rump.o[1], rump.o[2], build.chest * mix(0.93, 0.8, up), chest.o[0], chest.o[1], chest.o[2], build.chest * mix(0.93, 0.8, up))
  if (faces < -0.3 && up > 0.5) for (const l of [-1, 1]) paper.ball(rump, 0, build.hipL * l * 0.8, -build.rump * 0.16, look.haunch[0] * 0.95)

  const raised = up > 0.5 && p.hu.x > build.headU * 0.2 && p.hl.x < build.chest * 1.2 && head.F[2] > -0.3
  // ---- arms ----
  for (const i of [1, 3]) {
    const ft = p.feet[i]
    const l = SIDES[i]
    const near = l * torso.L[2]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    place(torso, build.chest * mix(0.3, 0.12, up), build.chest * 0.7 * l, build.chest * mix(-0.1, 0.1, up), q)
    const hand = ft.t < 0
    const behind = faces < -0.3 || near < -0.12
    const z = bodyZ + (raised ? 45 : behind ? -5 : 7) + near
    const [r0, r1] = look.arm
    const ty = hand ? fy : fy - r1
    // Elbows out and down.
    const ex = (q[0] + fx) / 2 + torso.L[0] * l * (hand ? 1.2 : 0) - c * (hand ? 0.6 : 1.2)
    const ey = (q[1] + ty) / 2 + (hand ? 1.3 : 0)
    paper.part({ z, ramp: ink.fur, bias: behind ? -0.14 : 0.07, k: 1.4, shade: 1, thin: true, ...(hand ? {} : { floor: Math.round(fy) + 1 }) })
    paper.limb(q[0], q[1], q[2], r0 * 1.15, ex, ey, (q[2] + fz) / 2, r0)
    paper.limb(ex, ey, (q[2] + fz) / 2, r0, fx + (hand ? 0 : c * 0.6), ty, fz, r1)
  }
  acorn(ink, look, k, paper, bodyZ, raised)

  // ---- head ----
  const hz = bodyZ + (head.F[2] > -0.45 || k.act === 'sleep' ? 40 : p.going > 0.4 || up < 0.5 ? -8 : 6)
  for (const e of [0, 1] as const) ear(ink, look, k, paper, e, hz)
  const [hf, hl, hu] = look.head
  const [mf, mu, mrf, mrl, mru] = look.muzzle
  const [cl, cu, cr] = look.cheek
  const blaze = hl * 0.2
  const mask = (sp: Spot) => {
    const a = Math.abs(sp.l)
    if (sp.nf < -0.05 && sp.f < hf * 0.25) {
      // A dark stripe runs over its neck and down its back.
      if (a < hl * 0.16) sp.t -= 0.2
      return
    }
    // A pale stripe between its eyes that grows wide at the muzzle, and pale cheeks.
    const low = sp.u < cu + cr * 0.55 - (a > mrl ? 0 : 0) && a > hl * 0.12
    if ((a < blaze * (sp.u > hu * 0.5 ? 0.75 : 1) && sp.u < hu * 0.92) || low || sp.f > mf + mrf * 0.2) {
      sp.ramp = ink.cream
      sp.t += 0.12
    }
  }
  paper.part({ z: hz, ramp: ink.fur, k: 2, grad: 0.12, shade: 3, frame: head, tint: mask, group: 1, bias: head.F[2] < -0.45 ? -0.06 : 0.02, after: (pp) => face(ink, look, k, pp) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl, mru)
  for (const l of [-1, 1]) paper.ball(head, hf * 0.2, cl * l, cu, cr, cr, cr * 0.9)
  tuft(ink, look, k, paper, hz)
}

/** Three small locks on its brow. */
function tuft(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, hz: number) {
  const { head } = k.frames
  const [hf, hl, hu] = look.head
  const q = k.o.q
  paper.part({ z: hz + 1, ramp: ink.fur, k: 0.5, bias: 0.16, shade: 0, thin: true, soft: true, group: 1, locks: true, bare: true })
  for (const [l, long] of [[-0.3, 0.42], [0.02, 0.62], [0.32, 0.4]] as const) {
    place(head, hf * 0.1, l * hl * 0.6, hu * 0.88, q)
    place(head, hf * 0.34, l * hl, hu * (1 + long * 0.62), q, 3)
    paper.limb(q[0], q[1], q[2], hl * 0.16, q[3], q[4], q[5], 0.4)
  }
}

function ear(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, e: 0 | 1, hz: number) {
  const s = strand(k, e + 1)
  const fr = k.frames.ears
  const near = fr.L[2] * (e ? 1 : -1)
  const away = k.frames.head.F[2] < -0.3
  const x0 = Math.round(s[0] * 2) / 2
  const y0 = Math.round(s[1] * 2) / 2
  const bx = s[3] - s[0]
  const by = s[4] - s[1]
  const tx = s[6] - s[0]
  const ty = s[7] - s[1]
  const w = look.ear.wide
  // Across its middle and across its tip.
  const d = Math.hypot(tx, ty) || 1
  const nx = -ty / d
  const ny = tx / d
  paper.part({ z: hz + (near > 0.12 && !away ? 0.5 : -1), ramp: ink.leaf, k: 0.6, bias: near > 0 ? 0.08 : 0, shade: 1, thin: true, after: (p) => {
    const c = ink.p.of(ink.leaf, 2)
    p.streak(x0 + bx * 0.5, y0 + by * 0.5, x0 + bx + (tx - bx) * 0.62, y0 + by + (ty - by) * 0.62, (x, y) => p.mine(x, y) && p.dot(x, y, c))
  } })
  const put = (i: number, x: number, y: number) => {
    pts[i * 2] = x
    pts[i * 2 + 1] = y
  }
  put(0, x0 - nx * w * 0.35, y0 - ny * w * 0.35)
  put(1, x0 + bx * 0.62 - nx * w * 0.92, y0 + by * 0.62 - ny * w * 0.92)
  put(2, x0 + bx * 1.12 - nx * w, y0 + by * 1.12 - ny * w)
  put(3, x0 + mix(bx, tx, 0.62) - nx * w * 0.55, y0 + mix(by, ty, 0.62) - ny * w * 0.55)
  put(4, x0 + tx, y0 + ty)
  put(5, x0 + mix(bx, tx, 0.62) + nx * w * 0.55, y0 + mix(by, ty, 0.62) + ny * w * 0.55)
  put(6, x0 + bx * 1.12 + nx * w, y0 + by * 1.12 + ny * w)
  put(7, x0 + bx * 0.62 + nx * w * 0.92, y0 + by * 0.62 + ny * w * 0.92)
  put(8, x0 + nx * w * 0.35, y0 + ny * w * 0.35)
  paper.flat(pts, 9, s[2], 2)
}

/** How many steps of the coil are drawn, at most. */
const COILS = 18

function fern(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, bodyZ: number) {
  const o = k.o
  const st = strand(k, 0)
  const n = st.length / 3
  const cuts = look.leaves ? 2 : 4
  const COIL = look.coil.buds ? COILS : 9
  const m = smoothLine(st, n, cuts)
  const L = line
  // Behind the body when it faces us, before it when it looks away. Asleep it lies over its back and behind its head.
  const away = k.frames.torso.F[2] < -0.2
  const asleep = k.act === 'sleep' && k.at > 0.7
  const z = away || asleep ? bodyZ + 14 : bodyZ - 16
  const water = Math.round(o.water * 40) / 40
  const drop = Math.round(o.drop * 40) / 40
  const wet = o.wet > 0.25
  paper.key(water)
  paper.key(drop)
  paper.key(+wet)
  if (look.leaves && o.guest > 0) {
    paper.key(Math.round(o.gt * 60))
    paper.key(o.gway)
    if (o.guest < 1) paper.key(Math.round(o.guest * 60))
  }
  const { fur, r0, r1 } = look.fern
  const lf = look.leaves
  const co = look.coil
  // Along the whole of it, coil and all, 0 to 1.
  const round = co.turns * TAU * (co.r + co.r1) * 0.5
  const stemShare = look.fern.long / (look.fern.long + round)

  // ---- the coil: it bends more and more to its end ----
  const ps = coilAt
  {
    const e = (n - 1) * 3
    const b = (m - 2) * 3
    let a = Math.atan2(st[e + 1] - L[b + 1], st[e] - L[b])
    // It rolls to the side of the head, seen flat even while the tail goes over from one side to the other.
    const wide = clamp(Math.abs(o.side) * 1.2, 0.35, 1)
    const turn = o.side > 0 ? -1 : 1
    const loose = 1 - clamp(o.pop.x, -0.15, 0.95)
    const ds = round / COIL
    let x = st[e]
    let y = st[e + 1]
    ps[0] = x
    ps[1] = y
    ps[2] = co.thick
    for (let i = 1; i <= COIL; i++) {
      const t = (i - 0.5) / COIL
      a += ((turn * ds) / mix(co.r, co.r1, Math.pow(t, 0.62))) * loose * 0.5
      x += Math.cos(a) * ds * wide
      y += Math.sin(a) * ds
      a += ((turn * ds) / mix(co.r, co.r1, Math.pow(t, 0.62))) * loose * 0.5
      ps[i * 3] = x
      ps[i * 3 + 1] = y
      ps[i * 3 + 2] = mix(co.thick, co.thin, i / COIL)
    }
  }

  drops = 0
  // ---- leaflets ----
  if (lf) {
    // Those of a grown one turn a little with the Sun, though its stem does not.
    const sun = o.sunX * 0.16
    for (const side of [-1, 1]) {
      const inner = side * o.side > 0
      paper.part({ z: z - (inner ? 1 : 0.5), ramp: inner ? ink.under : ink.leaf, k: 0.3, bias: inner ? 0.02 : 0.1, shade: 0, thin: true, after: inner ? (p) => spores(ink, k, p) : undefined })
      if (inner) dots = 0
      for (let i = 0; i < lf.n; i++) {
        const t = fur + 0.05 + ((0.985 - fur - 0.05) * i) / (lf.n - 1)
        const at = t * (m - 1)
        const a = Math.min(m - 2, at | 0)
        const f = at - a
        const x = mix(L[a * 3], L[a * 3 + 3], f)
        const y = mix(L[a * 3 + 1], L[a * 3 + 4], f)
        const b0 = Math.max(0, a - 1) * 3
        const b1 = Math.min(m - 1, a + 2) * 3
        let tx = L[b1] - L[b0]
        let ty = L[b1 + 1] - L[b0 + 1]
        const d = Math.hypot(tx, ty) || 1
        tx /= d
        ty /= d
        // Longest low down and shorter and shorter to the tip: that is what makes it a fern and not a feather.
        const j = i / (lf.n - 1)
        const long = lf.long * (j < 0.2 ? mix(0.72, 1, j / 0.2) : mix(1, 0.34, (j - 0.2) / 0.8)) * (inner ? 0.86 : 1) * (asleep ? (inner ? 1.15 : 0.6) : 1)
        // Out from the stem and a little to its tip.
        const open = 1.12
        const cs = Math.cos(open)
        const sn = Math.sin(open) * side
        let dx = tx * cs - ty * sn + sun
        let dy = tx * sn + ty * cs
        // Each hangs until the water has come as far as its place on the stem.
        const dry = ramp01(o.limp, 0.02, 0.3) * ramp01(t * stemShare, water - 0.22, water - 0.02)
        const hang = clamp((asleep ? 0.5 : 0) + o.limp * 0.3 + 0.65 * dry, 0, 0.82)
        // On the part of the stem that itself falls they stay a little apart from it, so that it is still a leaf.
        const free = hang * (1 - 0.6 * Math.max(0, ty))
        dx = mix(dx, 0, free)
        dy = mix(dy, 1, free)
        const e = Math.hypot(dx, dy) || 1
        dx /= e
        dy /= e
        leaf(paper, x, y, 0, dx, dy, long * (1 - 0.12 * hang), lf.wide * mix(1.08, 0.7, j) * (1 - 0.12 * hang), 1.4)
        if (inner && i > 1 && i < lf.n - 2) {
          dotAt[dots++] = Math.round(x + dx * long * 0.55)
          dotAt[dots++] = Math.round(y + dy * long * 0.55)
        }
        if (!inner && i & 1) {
          dropAt[drops++] = Math.round(x + dx * long)
          dropAt[drops++] = Math.round(y + dy * long) + 1
        }
      }
    }
  }

  // ---- the buds on the coil, and the coil ----
  if (co.buds) {
    paper.part({ z: z - 1, ramp: ink.leaf, k: 0.3, bias: 0.08, shade: 0, thin: true })
    // Unrolled for a moment, it shows the leaflets that are still folded up inside: what it will be when it is grown.
    const out = clamp(o.pop.x * 1.3 - 0.15, 0, 1)
    const folded = out > 0.05 ? co.buds * 2 : co.buds
    for (let i = 0; i < folded; i++) {
      const extra = i >= co.buds
      const t = extra ? 0.12 + (0.84 * (i - co.buds)) / co.buds : mix(((i + 0.2) / (co.buds + 0.2)) * (0.62 / co.turns), 0.02 + (0.9 * i) / co.buds, out)
      const at = t * COIL
      const j = Math.min(COIL - 1, at | 0)
      const f = at - j
      const x = mix(ps[j * 3], ps[j * 3 + 3], f)
      const y = mix(ps[j * 3 + 1], ps[j * 3 + 4], f)
      let tx = ps[j * 3 + 3] - ps[j * 3]
      let ty = ps[j * 3 + 4] - ps[j * 3 + 1]
      const d = Math.hypot(tx, ty) || 1
      tx /= d
      ty /= d
      // Outward, on the side away from the middle of the coil.
      const s = (o.side > 0 ? 1 : -1) * (extra ? -1 : 1)
      const ox = -ty * s
      const oy = tx * s
      const hang = clamp(o.limp * 1.1, 0, 1)
      const w = mix(co.thick, co.thin, t)
      let gx = mix(ox * 0.9 + tx * 0.42, 0, hang)
      let gy = mix(oy * 0.9 + ty * 0.42, 1, hang)
      const g = Math.hypot(gx, gy) || 1
      gx /= g
      gy /= g
      const long = look.build.rump * (extra ? (1.3 - 0.7 * t) * out : mix(0.72 - 0.05 * i, 1.35 - 0.75 * t, out))
      leaf(paper, x + ox * w * 0.6, y + oy * w * 0.6, 0, gx, gy, long, long * 0.4, 1.4)
      if (i & 1 && !extra) {
        dropAt[drops++] = Math.round(x + ox * w * 0.6 + gx * long)
        dropAt[drops++] = Math.round(y + oy * w * 0.6 + gy * long) + 1
      }
    }
  }
  // The inner turn first, so that the outer one is seen to lie round it.
  const cut = Math.round(COIL * 0.6)
  const roll_ = (from: number, to: number) => {
    for (let i = from; i < to; i++) paper.limb(ps[i * 3], ps[i * 3 + 1], 0, ps[i * 3 + 2], ps[i * 3 + 3], ps[i * 3 + 4], 0, ps[i * 3 + 5], 1, 1)
  }
  if (co.buds) {
    paper.part({ z: z + 0.2, ramp: ink.stem, k: 0.5, bias: -0.06, shade: 0, thin: true })
    roll_(cut - 1, COIL)
  }

  // ---- the stem, and the water in it ----
  // One smooth thing from the fur to the tip. The fur ends in points, and the green comes out between them.
  const last = Math.max(1, Math.round(fur * (m - 1)))
  const fx = L[last * 3] - L[last * 3 - 3]
  const fy = L[last * 3 + 1] - L[last * 3 - 2]
  const fd = Math.hypot(fx, fy) || 1
  const step1 = look.fern.long
  const skin = (sp: Spot) => {
    if (sp.along > fur * 1.6 || (asleep && lf)) return
    const across = (sp.x * -fy + sp.y * fx) / fd
    const tooth = Math.abs((((across / 3.4) % 1) + 1) % 1 - 0.5) * 2
    if (sp.along * step1 > fur * step1 - 2 + tooth * 5) return
    sp.ramp = ink.fur
    // A dark stripe above and a pale edge below, as on its body.
    if (sp.nu > 0.75) sp.t -= 0.12
    else if (sp.nu < -0.66) {
      sp.ramp = ink.cream
      sp.t += 0.06
    }
  }
  paper.part({ z: z + 0.6, ramp: ink.stem, k: 0.5, bias: 0.04, shade: 1, thin: true, frame: k.frames.tail, tint: skin, after: (p) => {
    const put = (x: number, y: number, t: number) => {
      const X = Math.round(x)
      const Y = Math.round(y)
      if (t > water || !p.on(X, Y)) return
      p.dot(X, Y, Math.abs(t - drop) < 0.03 && drop > 0 ? ink.shine : ink.water)
    }
    // The way of the water, one pixel after the other.
    let px = L[0]
    let py = L[1]
    for (let i = 1; i < m; i++) {
      const t0 = (i - 1) / (m - 1)
      const t1 = i / (m - 1)
      const x = L[i * 3]
      const y = L[i * 3 + 1]
      if (t1 > fur + 0.07) p.streak(px - 0.5, py - 0.5, x - 0.5, y - 0.5, (X, Y, f) => put(X, Y, mix(t0, t1, f) * stemShare))
      px = x
      py = y
    }
    // Only to where the coil gets narrow: further in there is no room for a line.
    for (let i = 1; i <= (co.buds ? cut : COIL); i++) p.streak(ps[i * 3 - 3] - 0.5, ps[i * 3 - 2] - 0.5, ps[i * 3] - 0.5, ps[i * 3 + 1] - 0.5, (X, Y, f) => put(X, Y, stemShare + ((1 - stemShare) * (i - 1 + f)) / COIL))
    if (lf && o.guest > 0) ladybird(ink, k, p, m)
    // Drops hang on the tips of the leaves.
    if (wet) for (let i = 0; i < drops; i += 2) {
      p.dot(dropAt[i], dropAt[i + 1], ink.water2, true)
      p.dot(dropAt[i], dropAt[i + 1] - 1, ink.shine, true)
    }
  } })
  roll_(0, co.buds ? cut : COIL)
  // Asleep only the leaf of a grown one is seen: its tail is behind its haunch.
  for (let i = asleep && lf ? last + 1 : 1; i < m; i++) piece(paper, m, i, r0, r1, fur)

}
/** Three pixels long and two high, with its head to the front; on its way through the air it shows its wings. */
function ladybird(ink: Ink, k: Kin<Squirrel, Living>, p: Paper, m: number) {
  const o = k.o
  const at = (Math.round(o.gt * 60) / 60) * (m - 1)
  const i = Math.min(m - 2, at | 0)
  const f = at - i
  const L = line
  const far = 1 - Math.round(o.guest * 60) / 60
  const out = o.side > 0 ? 1 : -1
  // It comes and goes in a wide bow.
  const x = Math.round(mix(L[i * 3], L[i * 3 + 3], f) - 0.5 + out * far * 34)
  const y = Math.round(mix(L[i * 3 + 1], L[i * 3 + 4], f) - 1 - Math.sin(far * 2.2) * 26)
  const dx = (L[i * 3 + 3] - L[i * 3]) * o.gway
  const dy = (L[i * 3 + 4] - L[i * 3 + 1]) * o.gway
  if (far > 0) {
    if (far > 0.96) return
    p.dot(x, y, ink.red, true, 40)
    p.dot(x + 1, y, ink.red, true, 40)
    const up = Math.round(o.guest * 60) & 1
    p.dot(x - 1, y - up, ink.wing, true, 40)
    p.dot(x + 2, y - up, ink.wing, true, 40)
    return
  }
  const flat = Math.abs(dx) > Math.abs(dy)
  const w = flat ? 3 : 2
  const h = flat ? 2 : 3
  for (let j = 0; j < h; j++) for (let a = 0; a < w; a++) p.dot(x + a, y + j, a + j === 0 ? ink.red2 : ink.red, true)
  // One spot, and its head.
  p.dot(x + 1, y + 1, ink.ink, true)
  if (flat) p.dot(dx > 0 ? x + 3 : x - 1, y + 1, ink.ink, true)
  else p.dot(x + (dx > 0 ? 1 : 0), dy > 0 ? y + 3 : y - 1, ink.ink, true)
}
/** A piece of the stem. Where it is still a tail it is thicker, the more so the nearer to its body. */
function piece(paper: Paper, m: number, i: number, r0: number, r1: number, fur: number) {
  const L = line
  const a = (i - 1) / (m - 1)
  const b = i / (m - 1)
  const r = (t: number) => mix(r0, r1, t) * (1 + 0.42 * (1 - ramp01(t, fur * 0.3, fur * 1.35)))
  paper.limb(L[i * 3 - 3], L[i * 3 - 2], 0, r(a), L[i * 3], L[i * 3 + 1], 0, r(b), a, b)
}
const coilAt = new Float64Array(3 * (COILS + 1))
const dotAt = new Float64Array(64)
let dots = 0
const dropAt = new Float64Array(64)
let drops = 0
/** Spore cases: pale in spring, brown when they are ripe. */
function spores(ink: Ink, k: Kin<Squirrel, Living>, p: Paper) {
  const ripe = k.sense.dayOfYear > 165 || k.sense.dayOfYear < 60
  for (let i = 0; i < dots; i += 2) if (p.mine(dotAt[i], dotAt[i + 1])) p.dot(dotAt[i], dotAt[i + 1], ripe ? ink.spore : ink.spore0)
}

function acorn(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, bodyZ: number, raised: boolean) {
  const o = k.o
  const p = k.p
  const { head, torso } = k.frames
  const r = look.nut
  const x = Math.round(o.nut[0])
  const y = Math.round(o.nut[1])
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  // The little heap of earth where it dug.
  if (p.heap > 0.05) {
    const h = Math.round(p.heap * 6) / 6
    const ex = p.spot * c
    const ey = p.spot * s * SP
    const front = s > -0.3
    const flying = p.dig > 0
    const n = Math.floor(k.t * 24)
    if (flying) paper.key(n)
    paper.part({ z: front ? bodyZ + 9 : bodyZ - 30, ramp: ink.earth, shade: 0, ghost: true, floor: Math.round(ey) + 2, k: 2, bias: 0.08, after: (pp) => {
      const X = Math.round(ex)
      const Y = Math.round(ey)
      for (const [a, b, t] of CRUMBS) pp.dot(X + Math.round(a * r * h), Y - Math.round(b * r * h), ink.p.of(ink.earth, t), pp.on(X, Y - 1) && b < 0)
      if (!flying) return
      // Earth flies back under it.
      for (let i = 0; i < 7; i++) {
        const a = ((n + i * 5) % 9) / 9
        const side = ((i * 7) % 5) - 2
        const X = ex - c * a * 15 * look.build.stride + side * a * 2
        const Y = ey - s * SP * a * 15 * look.build.stride - Math.sin(a * Math.PI) * (5 + (i % 3) * 3) * look.build.stride
        pp.dot(Math.round(X), Math.round(Y), ink.p.of(ink.earth, 2 + (i % 3)), true)
        if (i % 2) pp.dot(Math.round(X) + 1, Math.round(Y), ink.p.of(ink.earth, 1 + (i % 3)), true)
      }
    } })
    paper.limb(ex - r * 0.8 * h, ey - 0.6 * h, 0, r * 0.75 * h, ex + r * 0.8 * h, ey - 0.6 * h, 0, r * 0.75 * h)
    paper.limb(ex - r * 0.25, ey - r * 0.65 * h, 0, r * 0.7 * h, ex + r * 0.3, ey - r * 0.5 * h, 0, r * 0.75 * h)
  }
  if (p.nut === 'leaf' || (p.nut === 'ground' && p.hole > 0.7)) return
  const held = p.nut === 'hands'
  const mouth = p.nut === 'mouth'
  const z = raised && held ? bodyZ + 47 : p.nut === 'tossed' ? bodyZ + 60 : mouth ? bodyZ + (head.F[2] > -0.3 ? 44 : -10) : held ? bodyZ + (torso.F[2] < -0.3 ? -6 : 9) : p.nut === 'ground' && s < -0.3 ? bodyZ - 20 : bodyZ + 6.5
  // In its mouth it is a smaller thing, or nothing would be left of its face.
  const R = r * (mouth ? mix(0.8, 0.62, o.front) : 1)
  const a = Math.round(o.turn * 8) / 8
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const X = x + 0.5
  const Y = y + 0.5
  paper.part({ z, ramp: ink.nut, bias: 0.14, shade: 1, thin: true, k: 0.6, after: (pp) => {
    const at = R * 1.6
    pp.dot(Math.round(X + dx * at - 0.5), Math.round(Y + dy * at - 0.5), ink.p.of(ink.nut, 1), true)
  } })
  paper.limb(X + dx * R * 0.12, Y + dy * R * 0.12, 0, R * 0.95, X + dx * R * 0.62, Y + dy * R * 0.62, 0, R * 0.76)
  // Its cup: wider than the nut and low, rough with scales, and a short stalk.
  const cup = (sp: Spot) => {
    if ((sp.x + sp.y) & 1) sp.t -= 0.2
  }
  paper.part({ z: z + 0.1, ramp: ink.cap, bias: 0.16, shade: 1, thin: true, soft: true, k: 0.8, tint: R > 2.4 ? cup : undefined, after: (pp) => {
    for (const d of R > 2.4 ? [1.4, 1.8] : [1.4]) pp.dot(Math.round(X - dx * R * d - 0.5), Math.round(Y - dy * R * d - 0.5), ink.p.of(ink.cap, 1), true)
  } })
  const w = R * 0.78
  paper.limb(X - dx * R * 0.6 - dy * w, Y - dy * R * 0.6 + dx * w, 0, R * 0.34, X - dx * R * 0.6 + dy * w, Y - dy * R * 0.6 - dx * w, 0, R * 0.34)
  paper.limb(X - dx * R * 0.85, Y - dy * R * 0.85, 0, R * 0.46, X - dx * R * 0.65, Y - dy * R * 0.65, 0, R * 0.46)
}

/** Crumbs of earth on the heap, and two beside it: right, up (sizes of the acorn), tone. */
const CRUMBS = [[-0.7, 0.2, 1], [0.1, 0.9, 3], [0.7, 0.4, 1], [-0.2, 0.4, 3], [-2, -0.1, 2], [2, -0.2, 2]] as const
const NOSE = ['nnn', '.n.']
const NOSE_BIG = ['nnnn', '.nn.']
const SMILE = ['m..m..m', '.mm.mm.']
const SMILE_S = ['m.m.m', '.m.m.']
const OPEN = ['m.....m', '.mwwwm.', '..ddd..', '..ttt..']
const OPEN_S = ['m...m', '.mwm.', '..t..']
const FLAT_ = ['.mmm.']
const OH = ['.dd.', '.dd.']
const CHEW = ['..mmm', '.m...']
const SIDE_ = ['m...', '.mmm']
const SIDE_OPEN = ['mmmm', '.dww', '..tt']

function face(ink: Ink, look: Look, k: Kin<Squirrel, Living>, p: Paper) {
  const head = k.frames.head
  const spec = specs.get(ink)!
  const seen = eyes(p, k, head, { ...spec, at: look.eye.at, out: look.eye.out, w: look.eye.w, h: look.eye.h }, k.o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 4 ? 2 : 1)
  const { view, right } = faceView(head)
  if (view === 3) return
  const [mf, mu, mrf, , mru] = look.muzzle
  const letters = { n: ink.nose, m: ink.mouth, d: ink.dark, t: ink.tongue, w: ink.tooth }
  place(head, mf + mrf * 0.8, 0, mu + mru * 0.5, scratch)
  const x = Math.round(scratch[0])
  const y = Math.round(scratch[1])
  const big = look.eye.w > 5
  const mouth = k.face.mouth
  if (view < 2) {
    const nose = big ? NOSE_BIG : NOSE
    stamp(p, x - (nose[0].length >> 1), y, nose, letters)
    const tiny = look.eye.w < 5
    const m = mouth === 'open' ? (tiny ? OPEN_S : OPEN) : mouth === 'flat' ? FLAT_ : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : tiny ? SMILE_S : SMILE
    if (mouth === 'smile') !tiny && p.mine(x, y + 2) && p.dot(x, y + 2, ink.mouth)
    stamp(p, x - (m[0].length >> 1), y + (tiny ? 2 : 3), m, letters, view > 0 && !right)
  } else {
    const d = right ? -1 : 1
    for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) if (p.mine(x + i * d, y + j)) p.dot(x + i * d, y + j, ink.nose)
    const m = mouth === 'open' ? SIDE_OPEN : SIDE_
    stamp(p, right ? x - m[0].length : x + 1, y + (look.eye.w > 4 ? 3 : 2), m, letters, !right)
  }
}
const scratch = [0, 0, 0]
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink' | 'nape'>>()

/** What a page keeps for this one, and what it writes into by itself, oldest first and PLANTED at most: the acorns it buried and forgot. Places on the map, and the game minute. */
export interface PipOwn {
  planted: { x: number; y: number; minute: number }[]
}
/** More than these it does not remember; the oldest goes first. */
export const PLANTED = 12

function design(stage: Stage, _seed = 0, own?: unknown): Design<Squirrel, Living> {
  const diary = (own as PipOwn | undefined)?.planted
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { nape: true, ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.fur, 3) } })
  const n = NODES[stage]
  const seg = look.fern.long / (n - 1)
  const stem: number[] = []
  for (let i = 0; i < n; i++) stem.push(-look.fern.back, 0, i * seg)
  const { l, u, long } = look.ear
  const leaf = (side: number): StrandDef => ({
    on: 'ears', rest: [0, l * side, u, 0, (l + 1) * side, u + long / 2, 0, (l + 2) * side, u + long], k0: 520, k1: 300, damp: 8, drag: 6, weight: 0, flap: 0.5,
  })
  return {
    pal: ink.p,
    size: look.size,
    plan: squirrel(look.build),
    strands: [{ on: 'tail', rest: stem, k0: 460, k1: stage === 'grown' ? 95 : 190, damp: 7, drag: 2.6, weight: 0, flap: 0.5 }, leaf(-1), leaf(1)],
    make: (k) => {
      k.frames.ears = frame()
      const [lx, lz] = lightFrom(k.sense)
      const limp = limpHere(k.sense)
      return {
        limp, water: waterAt(limp), lx: stage === 'grown' ? 0 : lx, lz: stage === 'grown' ? SOUTH : lz, side: -k.near, front: 0, pop: s0(),
        drop: 0, dropIn: 2, guest: 0, gt: 0.5, gway: 1, gwait: 14, sunX: lx, roof: 0, over: 0, wet: 0, nut: [0, -10, 0], turn: 1.4, seen: [], q: new Float64Array(12), held: [],
      }
    },
    step: (k, sense) => {
      step(look, k)
      // The moment it gives up looking, that acorn is an oak tree to be.
      if (k.p.forgot && diary && !k.placing) {
        const c = Math.cos(k.yaw)
        const s = Math.sin(k.yaw)
        diary.push({ x: Math.round(k.x + k.p.spot * c), y: Math.round(k.y + k.p.spot * s * SP), minute: Math.floor(sense.minute) })
        if (diary.length > PLANTED) diary.shift()
      }
    },
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const pip: Family = {
  subject: 'Plants',
  small: 'Fernip',
  young: 'Fernip',
  grown: 'Frondolin',
  reading: 'Its fern leans to the light, and hangs when its leaves get too little water.',
  late: [
    'A pale line of water climbs in the stem. Leaflets stand up one after another as it reaches them.',
    'It is the water inside that holds a soft leaf up. A leaf that hangs can stand again after rain.',
    'The young fern leans to the Sun from morning to evening. The grown one takes many days, so it leans to the south, where most light comes from. Only its leaflets turn a little each day.',
    'A new fern leaf is rolled up like a snail shell and takes days to unroll. When Fernip is glad its coil opens a little and springs back.',
    'Ferns have no seeds. The brown dots under the leaves hold spores, which are as fine as dust.',
    'Squirrels bury more acorns than they find again. Some of those grow into oak trees.',
    'A ladybird may walk on the leaf of Frondolin on a mild, quiet day. It is looking for smaller insects to eat.',
  ],
  design,
}
