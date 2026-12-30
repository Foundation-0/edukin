/**
 * Water: a frog with a belly you can see into. Plipkin, and grown, Brimbelly.
 *
 * What it shows: its belly is a rain gauge. The water in it stands as high as the rain of the last seven days, and what
 * it has drunk by sitting in the river or in the rain. The surface is a true one (src/physics/slosh.ts): level against
 * the world however the frog leans, left behind when it starts, late when it lands. There is always enough for the fish.
 *
 * Found later: beads of dew on its skin on mornings with dew, and a small cloud of its breath when the air is cold or
 * damp enough (`breathCloud`). The cloud rains back on it.
 */
import { CP, DT, SP, clamp, follow, mix, roll, s0, smooth, sq, type S } from '../math'
import { frame, hop } from '../body'
import { eyes, faceView, turned, mouthBy, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { frog, type Frog, type FrogBuild } from '../plans/frog'
import { GUST, place } from '../strand'
import { newSlosh, sloshStep, type Slosh, type Tank } from '../../physics/slosh'
import type { KinSense } from '../sense'
import type { Design, Family, Kin, Stage, StrandDef } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    skin: p.ramp('#0c2e3a', '#14565c', '#1c8580', '#30b39a', '#74e0b4', '#ccf9d2'),
    mint: p.ramp('#1c4a4c', '#5aa394', '#96d2ae', '#cdeebf', '#f0fbd6', '#ffffee'),
    glass: p.ramp('#17506a', '#3f8fa4', '#7cc4cc', '#bfe9e4', '#e8fbf4', '#ffffff'),
    mist: p.ramp('#5b6f94', '#93a8c8', '#bccee2', '#dde9f3', '#f6fbff', '#ffffff'),
    pink: p.ramp('#6a2438', '#b04a5c', '#e06f78', '#f79a94', '#ffc2b2', '#ffe2d4'),
    // The water, from the bottom up, and its surface seen from above.
    deep: ['#17418c', '#1c55a8', '#226cc4', '#2b86dc', '#43a3ec'].map((h) => p.color(h)),
    line: p.color('#f4ffff', 0.3),
    under: p.color('#7fd8f6'),
    top: p.color('#8fe0f2'),
    top2: p.color('#b4eef6'),
    rim: p.color('#4fb4de'),
    // Air in the belly: the far wall, its edge, and the skin of its back seen through it.
    air: p.color('#f2fbe8'),
    air2: p.color('#cdeed8'),
    back: p.color('#a9ddc8'),
    shine: p.color('#ffffff'),
    glint: p.color('#a8e2fa'),
    seam: p.color('#135048'),
    spot: p.color('#d8f9c6'),
    spot2: p.color('#a5ecb4'),
    ink: p.color('#241c2c'),
    eye: p.color('#fffaf0', 0.85),
    glow1: p.color('#1c6fa8'),
    glow2: p.color('#5fd8f0', 0.35),
    white: p.color('#dff0e6'),
    blush: p.color('#ff9e9a'),
    mouth: p.color('#14484c'),
    throat: p.color('#5c1f38'),
    tongue: p.color('#f4858a'),
    fish: p.color('#f07a24'),
    fish1: p.color('#ffb648'),
    fish2: p.color('#c8501c'),
    fishEye: p.color('#2a1a28'),
    weed: p.color('#2f9a5c'),
    weed1: p.color('#74d86a'),
    dew: p.color('#ffffff', 0.3),
    dew1: p.color('#1f7f9c'),
    drop: p.color('#e2fbff', 0.2),
    drop1: p.color('#4aa6ea'),
    gnat: p.color('#3a2a30'),
    wing: p.color('#f4f8ff'),
  }
}
type Ink = ReturnType<typeof pal>

interface Look {
  build: FrogBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up. The two bumps its eyes sit on: forward, out, up, how big. */
  head: readonly [number, number, number]
  bump: readonly [number, number, number, number]
  eye: { at: readonly [number, number, number]; w: number; h: number }
  /** The mouth: how low at its middle, how far it curves up, and how far round the head it goes (radians). */
  mouth: readonly [number, number, number]
  /** How thick: thigh, knee, shin, ankle; shoulder, wrist, hand. */
  legR: readonly [number, number, number, number]
  armR: readonly [number, number, number]
  /** How long a bent limb is at the least: leg, arm. */
  fold: readonly [number, number]
  /** Toes: how long, how thick, their pads; fingers. */
  toe: readonly [number, number, number]
  /** The level of the water over the lowest point of the belly, px: at the least and at the most. */
  level: readonly [number, number]
  fish: readonly string[]
  weed: number
  /** How big a cloud its breath makes. */
  cloud: number
  tail?: number[]
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      belly: [6.2, 6.8, 6.3], stand: 7, neck: 7.8, headF: 1.4, foot: [1.4, 6.2], leg: 6.4, reach: 3.4, size: 0.62, walkTop: 40, swimAt: 13, sink: 5,
    },
    size: { w: 27, h: 28 },
    head: [7.8, 9.8, 5],
    bump: [0.8, 6.5, 5, 3.8],
    eye: { at: [3.4, 6.7, 5.3], w: 4, h: 6 },
    mouth: [-1.2, 2.2, 1.15],
    legR: [2.9, 2.2, 1.7, 1.3],
    armR: [1.4, 1.1, 1.4],
    fold: [4.2, 8],
    toe: [3.7, 0.75, 1.1],
    level: [5.6, 8.7],
    fish: ['oo.t', 'KOot'],
    weed: 0,
    cloud: 0.4,
    tail: [-5, 0, -3.4, -8, 0, -4.4, -10.6, 0, -4.2, -12.6, 0, -2.8],
  },
  young: {
    build: {
      belly: [9.3, 10.2, 9.5], stand: 10.7, neck: 11.2, headF: 2, foot: [2, 9.2], leg: 9.8, reach: 5, size: 1, walkTop: 46, swimAt: 18, sink: 8,
    },
    size: { w: 43, h: 41 },
    head: [9.6, 12.4, 6],
    bump: [0.8, 8.5, 7, 4.9],
    eye: { at: [4.2, 8.8, 7.3], w: 5, h: 7 },
    mouth: [-1.2, 3, 1.2],
    legR: [4, 3, 2.2, 1.7],
    armR: [1.65, 1.35, 1.9],
    fold: [6.2, 13],
    toe: [5.8, 0.9, 1.5],
    level: [7.8, 14.6],
    fish: ['.oo.t', 'oKOot', '.OOot', '..o.t'],
    weed: 0,
    cloud: 0.62,
  },
  grown: {
    build: {
      belly: [13.6, 14.8, 13.8], stand: 15.6, neck: 16.4, headF: 3, foot: [2.8, 11.6], leg: 14.4, reach: 7.4, size: 1.4, walkTop: 50, swimAt: 26, sink: 12,
    },
    size: { w: 55, h: 56 },
    head: [12.6, 17, 8.1],
    bump: [1, 11.8, 9.3, 6.3],
    eye: { at: [5.4, 12.1, 9.8], w: 6, h: 8 },
    mouth: [-1.6, 4.4, 1.22],
    legR: [5.4, 4.1, 3, 2.3],
    armR: [2.2, 1.8, 2.6],
    fold: [8.8, 16.6],
    toe: [8, 1.2, 1.9],
    level: [9.4, 22.4],
    fish: ['..oo..t', '.oOOott', 'oKOOoot', '.ooootT', '..oo..t'],
    weed: 1,
    cloud: 1,
  },
}

/** So much rain in seven days fills it to the brim, mm. */
export const FULL_MM = 36
/** How long it takes to drink itself full in the river, s, and to lose that again on a dry day, game minutes. */
const DRINK = 14
const DRY = 300

/** The share of its belly that the week's rain fills, 0 to 1. */
export const rainShare = (mm: number) => clamp(mm / FULL_MM, 0, 1)

const vapour = (c: number) => 6.1094 * Math.exp((17.625 * c) / (243.04 + c))
/** How warm the damp breath of a kin is, C. */
const BREATH_C = 24
/**
 * How much of a cloud its breath makes in this air, 0 (none) to 1. Warm damp breath mixes with the air round it. Where
 * some mixture of the two holds more vapour than air of that warmth can (the line between two points lies over the
 * curve), the rest turns to droplets.
 */
export function breathCloud(airC: number, dewPointC: number): number {
  const a = vapour(dewPointC)
  const b = vapour(BREATH_C)
  let most = 0
  for (let i = 1; i < 10; i++) {
    const t = i / 10
    most = Math.max(most, mix(a, b, t) - vapour(mix(airC, BREATH_C, t)))
  }
  return clamp(most / 2.2, 0, 1)
}

interface Living {
  /** What it has drunk besides the rain of the week, a share of a whole belly. */
  drunk: number
  /** The share its belly is full now, eased. */
  share: number
  water: Slosh
  tank: Tank
  /** Its fish: how far from the middle of the belly, px on the picture, which way it looks, where it wants to be. */
  fx: S
  fu: S
  fway: 1 | -1
  fto: number
  fup: number
  fin: number
  /** The whole pixel it is on. */
  fpx: number
  fpy: number
  bubble: { x: number; u: number }[]
  /** Its cloud: how much there is of it, where it floats from over its head, how long it has rained. */
  cloud: number
  cx: S
  cy: S
  rain: number
  dew: number
  /** The hiccup: seconds until the next, how far into one it is (below 0: none), how many are to come. */
  hicIn: number
  hic: number
  hics: number
  puff: number
  lid: number
  /** A bubble it has let out of its mouth: seconds, and where. */
  pop: { t: number; x: number; y: number; dx: number }
  /** What is left of a splash: drops that jump in its belly. */
  splash: number
  /** Where its eyes sit: the head, but its two sides are nearly as high as each other when it is seen from the side. */
  brow: Frame
  seen: Seen[]
  q: Float64Array
  r: Float64Array
}

const make = (look: Look, own?: unknown) => (k: Kin): Living => {
  const drunk = clamp(Number((own as { drunk?: number } | undefined)?.drunk) || 0, 0, 1)
  const [bf, bl] = look.build.belly
  return {
    drunk, share: clamp(rainShare(k.sense.rainWeek) + drunk, 0, 1), water: newSlosh(), tank: { wx: (bl * 1.7) / 60, wy: (bf * 1.7) / 60, deep: 0.1, zeta: 0.09, steep: 0.4 },
    fx: s0(0.2 * bl * Math.cos(k.yaw)), fu: s0(), fway: -1, fto: 0.2 * bl * Math.cos(k.yaw), fup: 0, fin: 1, fpx: 0, fpy: 0, bubble: [{ x: 0.3, u: 0 }, { x: -0.2, u: 4 }, { x: 0.05, u: 9 }],
    cloud: 0, cx: s0(), cy: s0(), rain: 0, dew: k.sense.dew, hicIn: 9 + roll(k.dice) * 9, hic: -1, hics: 0, puff: 0, lid: 0, pop: { t: -1, x: 0, y: 0, dx: 0 }, splash: 0,
    brow: frame(), seen: [], q: new Float64Array(12), r: new Float64Array(12),
  }
}

/** The belly as it is now: its three radii, squashed and pressed flat. */
const bellyOf = (look: Look, k: Kin<Frog>, out: Float64Array) => {
  const [bf, bl, bu] = look.build.belly
  const flat = k.p.flat.x
  const s = 1 + k.squash.x * 0.8
  const w = 1 / Math.sqrt(s)
  const b = k.chest * 0.25 * (look.build.size + 0.3)
  out[0] = bf * w * (1 + flat * 0.1) + b
  out[1] = bl * w * (1 + flat * 0.13) + b * 0.6
  out[2] = bu * s * (1 - flat * 0.26)
}
const R = new Float64Array(3)

/** How high the water stands over the lowest point of its belly, px, when it is as full as this. */
export const levelOf = (stage: Stage, share: number) => mix(LOOKS[stage].level[0], LOOKS[stage].level[1], clamp(share, 0, 1))
/** What a picture of it shows, for tests and for the page: the level in px, and the slope of the surface. */
export function readBelly(k: Kin): { level: number; east: number; south: number; cloud: number; dew: number; fish: [number, number] } {
  const o = k.o as Living
  return { level: levelOf(k.stage, o.share), east: o.water.x.x, south: o.water.y.x, cloud: o.cloud, dew: o.dew, fish: [o.fpx, o.fpy] }
}

const step = (look: Look) => (k: Kin<Frog, Living>, sense: KinSense) => {
  const o = k.o
  const p = k.p
  const still = k.intent.still === true
  const { size } = look.build

  // ---- how full it is ----
  const wet = sense.water.depth * 60 - k.h > 1.5
  if (wet) o.drunk += DT / DRINK
  else if (sense.rain > 0) o.drunk += (DT * Math.min(1, sense.rain)) / (DRINK * 3)
  else o.drunk -= (DT * sense.rate) / DRY
  const rain = rainShare(sense.rainWeek)
  o.drunk = clamp(o.drunk, 0, 1 - rain)
  const share = rain + o.drunk
  o.share = still ? share : o.share + (share - o.share) * DT * 1.5
  o.dew = still ? sense.dew : o.dew + (sense.dew - o.dew) * DT * 1.5

  // ---- the water, carried about ----
  const level = mix(look.level[0], look.level[1], o.share)
  if (still) {
    o.water.x.x = o.water.x.v = o.water.y.x = o.water.y.v = 0
  } else {
    o.tank.deep = level / 60
    const g = p.pull
    sloshStep(o.water, o.tank, clamp(g.x, -7, 7), clamp(g.y, -7, 7), g.z, DT)
  }

  // ---- the fish ----
  bellyOf(look, k, R)
  const tall = look.fish.length
  // Under the line that the water draws on the near wall.
  const top = level - R[2] - tall * 0.5 - 0.6 - (R[0] * SP) / CP * Math.sqrt(Math.max(0.1, 1 - sq((level - R[2]) / R[2])))
  const low = -R[2] + tall * 0.5 + 1.4
  o.fin -= DT
  if (!still && o.fin < 0) {
    // It comes to the side of the belly that you see into, looks about, and swims on.
    const away = Math.sin(k.yaw + p.turn.x) < -0.35
    const wide = R[1] * (away ? 0.72 : size < 0.8 ? 0.22 : 0.5)
    o.fto = away ? (o.fto > 0 ? -1 : 1) * wide * (0.9 + 0.15 * roll(k.dice)) : (roll(k.dice) * 2 - 1) * wide * 0.8 + 0.26 * R[1] * Math.cos(k.yaw)
    o.fup = roll(k.dice)
    o.fin = 1.6 + roll(k.dice) * 3
  }
  const goU = mix(low, Math.max(low, top), k.act === 'sleep' ? 0.05 : 0.25 + 0.7 * o.fup)
  if (still) {
    o.fx = s0(0.3 * R[1] * Math.cos(k.yaw))
    o.fu = s0(goU)
  } else {
    // Loose in the water: when the belly stops, it goes on for a moment.
    o.fx.v -= clamp(p.pull.x, -10, 10) * 60 * 0.3 * DT
    const busy = o.hic >= 0 || k.speed > 5
    follow(o.fx, o.fto, busy ? 5 : 1.7, 0.95)
    if (o.fu.x > Math.max(top, low) + 1.4) {
      // Over the water it falls like anything else.
      o.fu.v = Math.max(-90, o.fu.v - 300 * DT)
      o.fu.x += o.fu.v * DT
    }
    else follow(o.fu, goU, busy ? 5 : 1.7, 0.95)
    o.fx.x = clamp(o.fx.x, -R[1] * 0.8, R[1] * 0.8)
    o.fu.x = Math.max(low, o.fu.x)
    if (Math.abs(o.fx.v) > 1.6) o.fway = o.fx.v > 0 ? 1 : -1
  }
  if (Math.abs(o.fx.x - o.fpx) > 0.8) o.fpx = Math.round(o.fx.x)
  const fy = -o.fu.x * CP
  if (Math.abs(fy - o.fpy) > 0.8) o.fpy = Math.round(fy)
  if (!still)
    for (const b of o.bubble) {
      b.u += DT * (5 + b.x * 4) * size
      if (b.u > level + 6 * size) {
        b.u = 0
        b.x = roll(k.dice) * 1.2 - 0.6
      }
    }

  // ---- its cloud ----
  const fog = breathCloud(sense.airC, sense.dewPointC)
  const more = fog < 0.12 || k.speed > 90 ? 0 : 0.45 + 0.55 * fog
  if (still) {
    o.cloud = more
    o.cx = s0(0)
    o.cy = s0(0)
  } else {
    // A breath at a time.
    o.cloud += clamp(more - o.cloud, -DT * 0.5, k.chest > 0 ? DT * 0.35 : 0)
    const w = sense.wind(0.9)
    follow(o.cx, clamp((w.x * GUST - k.vx) * 0.09, -11, 11) * size * 0.7, 2.6, 0.7)
    follow(o.cy, clamp((w.y * GUST - k.vy) * 0.05 + k.vh * -0.02, -5, 5), 2.6, 0.7)
    o.rain = o.cloud > 0.62 ? o.rain + DT : 0
  }

  // ---- the hiccup: a joke of its own ----
  const idle = (k.act === 'stand' || k.act === 'sit') && k.speed < 1 && p.gait === 'rest'
  if (still || (!idle && !k.air)) {
    o.hic = -1
    o.hics = 0
  } else if (o.hic < 0) {
    o.hicIn -= DT
    if (o.hicIn < 0 && !k.air) {
      o.hic = 0
      o.hics = 2
      o.hicIn = 16 + roll(k.dice) * 16
    }
  }
  o.puff = 0
  if (o.hic >= 0) {
    o.hic += DT
    const t = o.hic
    const first = o.hics === 2
    const at = first ? 0.75 : 0.28
    if (t < at) {
      // It feels one coming.
      o.puff = smooth(t / 0.3)
      k.face.mouth = 'flat'
      if (first) k.gazeY = 1
    } else if (t - DT < at) {
      hop(k, (first ? 5.5 : 3) * mix(0.8, 1.15, clamp(size - 0.6, 0, 1)))
      o.water.x.v += (roll(k.dice) < 0.5 ? -1 : 1) * 5
      o.fu.v += first ? 95 * size : 50 * size
      o.pop = { t: 0, x: 0, y: 0, dx: roll(k.dice) < 0.5 ? -1 : 1 }
      o.splash = 0.5
      k.face.mouth = 'o'
    } else if (t < at + 0.32) k.face.mouth = 'o'
    else if (t < at + 1.7) {
      // Very dignified, it waits for its own belly to stop moving, and looks whether anybody saw.
      k.face.mouth = 'flat'
      k.gazeY = t < at + 0.7 ? 1 : 0
      k.gazeX = t < at + 0.7 ? 0 : t < at + 1.2 ? -1 : 1
    } else if (first) {
      // All is well. And then the second one.
      k.face.glad = t < at + 2.2 ? 1 : 0
      if (t > at + 2.3) {
        o.hic = 0
        o.hics = 1
      }
    } else {
      k.face.glad = 1
      if (t > at + 2.8) o.hic = -1
    }
  }
  // It keeps an eye on the gnat.
  if (k.act === 'eat' && p.gait === 'rest' && k.at % 3.4 < 1.1) {
    const F0 = k.frames.head.F[0]
    k.gazeX = F0 > 0.25 ? 1 : F0 < -0.25 ? -1 : 0
    k.gazeY = k.frames.head.F[2] > 0.8 ? 1 : 0
  }
  if (o.pop.t >= 0) {
    if (o.pop.t === 0) {
      place(k.frames.head, look.head[0] * 0.9, 0, look.mouth[0], o.q)
      o.pop.x = o.q[0]
      o.pop.y = o.q[1]
    }
    o.pop.t += DT
    if (o.pop.t > 1.3) o.pop.t = -1
  }
  o.splash = Math.max(0, o.splash - DT)
  // After any great jump its mouth stays shut until the water is quiet.
  if (idle && o.hic < 0 && !still && Math.abs(o.water.x.x) + Math.abs(o.water.y.x) > 0.24 && k.step > 0 && k.at < 3) k.face.mouth = 'flat'

  const { o: at, F, L, U: up } = k.frames.head
  o.brow.o = at
  o.brow.F = F
  // The bumps stand level, as its eyes do: only the tilt of its head is seen in them, and not how far away one is.
  o.brow.L = [L[0], (L[1] - L[2] * (SP / CP)) * CP * CP, L[2]]
  o.brow.U = up
  // Shut by itself: as it swallows, yawns, and shakes.
  if (!still) o.lid += (p.lids - o.lid) * 0.35
  k.open.x = Math.min(k.open.x, 1 - (still ? 0 : o.lid))

  // The tail of the smallest one: it paddles behind it.
  const rest = k.strands[0]?.rest
  if (rest && look.tail) {
    const n = rest.length / 3
    const w = still ? 0 : p.gait === 'swim' ? 3.4 * Math.sin(k.t * 13) : k.act === 'glad' ? 2.6 * Math.sin(k.t * 19) : k.speed > 5 ? 1.6 * Math.sin(k.t * 12) : 0.8 * Math.sin(k.t * 2.1)
    for (let j = 1; j < n; j++) rest[j * 3 + 1] = w * sq(j / (n - 1)) + (Math.sin(k.yaw) > 0.7 ? k.near * j * 1.7 : 0)
  }
}

// ---- drawing --------------------------------------------------------------------------------------------------------
const U: number[] = []
/** A joint between a and b (places in q at 0 and 3), out along (px, py, pz), into q at 6. */
function joint(q: Float64Array, half: number, px: number, py: number, pz: number) {
  let dx = q[3] - q[0]
  let dy = q[4] - q[1]
  let dz = q[5] - q[2]
  const d = Math.hypot(dx, dy, dz) || 1
  dx /= d
  dy /= d
  dz /= d
  const a = px * dx + py * dy + pz * dz
  px -= a * dx
  py -= a * dy
  pz -= a * dz
  const l = Math.hypot(px, py, pz) || 1
  const h = Math.sqrt(Math.max(0, half * half - (d * d) / 4)) / l
  q[6] = (q[0] + q[3]) / 2 + px * h
  q[7] = (q[1] + q[4]) / 2 + py * h
  q[8] = (q[2] + q[5]) / 2 + pz * h
}

function draw(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper) {
  const { chest, head } = k.frames
  const o = k.o
  bellyOf(look, k, R)
  const [bf, bl, bu] = R
  const z = chest.o[2]
  for (let i = 0; i < 2; i++) leg(ink, look, k, paper, i as 0 | 1, z)
  belly(ink, look, k, paper, bf, bl, bu, z)
  // Its shoulders, where head and belly meet.
  paper.part({ z: z + (chest.F[2] < 0 ? 0.4 : 0.2), ramp: ink.skin, k: 3, shade: 1, soft: true, bias: 0.02 })
  paper.ball(chest, -bf * 0.12, 0, bu * 0.84, bf * 0.62, bl * 0.72, bu * 0.36)
  const away = head.F[2] < -0.4
  const hz = Math.max(head.o[2], z - 20) + (away ? -14 : 40)
  for (let i = 0; i < 2; i++) arm(ink, look, k, paper, i as 0 | 1, z, hz)
  if (look.tail) tail(ink, k, paper, z)
  face(ink, look, k, paper, hz, away)
  if (o.cloud > 0.05) cloud(ink, look, k, paper, hz + 30)
  loose(ink, look, k, paper, hz + 40)
}

function leg(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, i: 0 | 1, z: number) {
  const { chest } = k.frames
  const p = k.p
  const { build } = look
  const q = k.o.q
  const side = i ? 1 : -1
  const ft = p.feet[i * 2]
  const [bf, bl, bu] = build.belly
  const [r0, r1, r2, r3] = look.legR
  // Hip, and ankle.
  place(chest, -bf * 0.42, bl * 0.66 * side, -bu * (0.6 - 0.3 * p.flat.x), q)
  const e = ft.x - Math.round(k.x)
  const s = (ft.y - Math.round(k.y)) / SP
  const h = ft.h + r3 * 0.9
  q[3] = e
  q[4] = s * SP - h * CP
  q[5] = s * CP + h * SP
  const far = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2])
  const half = clamp(far * 0.52 + 1, look.fold[0], build.leg)
  // The knee goes out and up.
  const { L, F } = chest
  const wide = p.gait === 'swim' || k.air ? 0.35 : 0.2
  joint(q, half, L[0] * side + F[0] * 0.1, L[1] * side * 1 + F[1] * 0.1 - CP * wide, L[2] * side + F[2] * 0.1 + SP * wide)
  const near = L[2] * side
  const dim = near < -0.35 ? -0.14 : 0
  const thighZ = (q[2] + q[8]) / 2 + (chest.F[2] < -0.3 ? 4 : 0) + near * 3
  const footZ = z + (s > 0 ? 9 : -9) + s * 0.3 + near * 3
  paper.part({ z: Math.min(footZ, thighZ) - 0.4, ramp: ink.skin, k: 1.4, bias: dim - 0.06, shade: 1, soft: true })
  paper.limb(q[6], q[7], q[8], r2 * 1.05, q[3], q[4], q[5], r3)
  paper.part({ z: thighZ, ramp: ink.skin, k: 2.5, bias: dim + 0.02, grad: 0.24, shade: 2, after: (pp) => {
    if (dim) return
    const x = Math.round(mix(q0[0], q0[3], 0.55))
    const y = Math.round(mix(q0[1], q0[4], 0.55) - r1 * 0.45)
    if (build.size > 0.8) for (const [a, b] of SPOTS) pp.oval(x + a + 0.5, y + b + 0.5, 0.75, 0.6, ink.spot2, 0.75, 1, 0, 0.5)
  } })
  const q0 = [q[0], q[1], q[2], q[6], q[7], q[8]]
  paper.limb(q[0], q[1], q[2], r0, q[6], q[7], q[8], r1)

  // The foot: three long toes with round pads, spread out flat.
  const hang = clamp(p.hang.x, 0, 1)
  const [tl, tr, pad] = look.toe
  const lx = q[3] - q[6]
  const ly = q[4] - q[7]
  const lz = q[5] - q[8]
  const ll = Math.hypot(lx, ly, lz) || 1
  const down = ft.h < 0.5 ? Math.round(ft.y) - Math.round(k.y) + 1 : undefined
  paper.part({ z: footZ, ramp: ink.skin, k: 0.4, bias: dim + 0.12, shade: 0, thin: true, floor: down === undefined ? undefined : down + Math.round(tl * 0.75) })
  for (let j = -1; j <= 1; j++) {
    const a = p.dir[i] + j * mix(0.72, 0.4, hang)
    const long = tl * (j ? 0.92 : 1.12)
    const c = Math.cos(a)
    const d = Math.sin(a)
    const fx = mix(c, lx / ll + 0.55 * j * Math.abs(L[0]) , hang)
    const fy = mix(d * SP, ly / ll + 0.5 * j * L[1], hang)
    const fz = mix(d * CP, lz / ll, hang)
    const y0 = q[4] + (1 - hang) * r3 * 0.5
    const x1 = q[3] + fx * long
    const y1 = y0 + fy * long + (1 - hang) * 0.6
    const z1 = q[5] + fz * long
    paper.limb(q[3], y0, q[5], tr * 1.3, x1, y1, z1, tr)
    paper.limb(x1, y1, z1 + 0.5, pad, x1 + fx * 0.3, y1, z1 + 0.5, pad)
  }
}
const SPOTS = [[-2, 0], [-1, 0], [1, 1], [0, -2]] as const

const ARM = new Float64Array(20)
function arm(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, i: 0 | 1, z: number, hz: number) {
  const { chest } = k.frames
  const { L, F, U: Up } = chest
  const q = k.o.q
  const side = i ? 1 : -1
  const h = k.p.hand[i]
  const [r0, r1, r2] = look.armR
  // Raised, the arm starts at the outside of the shoulder, clear of its mouth.
  const up = clamp((h[2].x / R[2] - 0.4) / 0.8, 0, 1)
  place(chest, R[0] * 0.02, R[1] * (0.62 + 0.3 * up) * side, R[2] * 0.7, q)
  place(chest, h[0].x, h[1].x, h[2].x, q, 3)
  const far = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2])
  // Elbows out as it stands. Closer to it as it swims, flies and lies.
  const { gait } = k.p
  const bent = k.air || gait === 'swim' || gait === 'hop' ? 0.72 : gait === 'walk' ? 0.7 : 0.72 - 0.2 * clamp(k.p.flat.x, 0, 1)
  const half = Math.max(far * 0.53, look.fold[1] * bent * (1 - 0.2 * up))
  // The elbow goes out, a little back and down.
  joint(q, half, L[0] * side - F[0] * 0.35 - Up[0] * 0.1, L[1] * side - F[1] * 0.35 - Up[1] * 0.1, L[2] * side - F[2] * 0.35 - Up[2] * 0.1)
  const near = L[2] * side
  const dim = near < -0.35 ? -0.12 : 0
  const at = Math.max(q[5], q[8]) + near * 4 + (near < -0.4 ? -14 : F[2] > -0.2 ? 5 : 0)
  // A hand held up on the near side is before the head. Seen from behind, the arms are on the far side of the belly.
  const high = near > 0.25 && h[2].x > R[2] * 0.8
  paper.part({ z: high ? hz + 3 : F[2] < -0.55 ? z - 3 : Math.max(at, near < -0.4 ? -999 : z + 1), ramp: ink.skin, k: 0.1, bias: dim + 0.07, shade: 1 })
  // One soft bow from the shoulder over the elbow to the hand, a little fuller above the elbow: no pipe and no corner.
  const c = ARM
  const ex = q[6] * 0.86 + (q[0] + q[3]) * 0.07, ey = q[7] * 0.86 + (q[1] + q[4]) * 0.07, ez = q[8] * 0.86 + (q[2] + q[5]) * 0.07
  for (let j = 0; j <= 4; j++) {
    const s = j / 4, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), d = s * s
    c[j * 4] = a * q[0] + b * (ex * 1.5 - (q[0] + q[3]) * 0.25) + d * q[3]
    c[j * 4 + 1] = a * q[1] + b * (ey * 1.5 - (q[1] + q[4]) * 0.25) + d * q[4]
    c[j * 4 + 2] = a * q[2] + b * (ez * 1.5 - (q[2] + q[5]) * 0.25) + d * q[5]
    c[j * 4 + 3] = mix(r0 * 1.34, r1 * 1.06, s) + 0.32 * r0 * Math.sin(Math.PI * s) * (1 - s)
  }
  paper.tube(c, 5, 1)
  // Three fingers, each with its pad: spread flat on the ground, or a small round hand.
  const [tl, , pad] = look.toe
  const ground = k.p.down > 0 && !k.p.feet[i * 2 + 1].swing
  const gx = ground ? F[0] : F[0] * 0.5 - L[0] * side * 0.7
  const gy = ground ? F[1] + 0.12 : F[1] * 0.5 - L[1] * side * 0.7 + 0.35
  const long = ground ? tl * 0.62 : r2 * 0.75
  for (let j = -1; j <= 1; j++) {
    const a = Math.atan2(gy, gx) + j * (ground ? 0.8 : 0.9)
    const ax = Math.cos(a) * long
    const ay = Math.sin(a) * long * (ground ? 0.6 : 1)
    paper.limb(q[3] + ax * 0.3, q[4] + ay * 0.3, q[5] + 1, r1 * 0.8, q[3] + ax, q[4] + ay, q[5] + 1.5, pad * 0.86)
  }
}

/** Looks into the belly: what is at a place of its wall. 0 skin, 1 air, 2 the surface from above, 3 water, 4 the line. */
interface See {
  what: number
  /** How far under the surface, px, and how far the far wall is behind it. */
  down: number
}
const see: See = { what: 0, down: 0 }
const eyeIn: { chest: Frame; bf: number; bl: number; bu: number; level: number; sx: number; sy: number; cx: number; cs: number } = {} as never
function lookIn(x: number, y: number, z: number, f: number, l: number, u: number) {
  const g = eyeIn
  const a = f / g.bf
  const b = Math.abs(l) / g.bl
  const c = u / g.bu
  // Its skin: a band down its back, wider at the shoulders, that closes over the top.
  const round = Math.hypot(a, b) || 1
  const back = Math.acos(clamp(-a / round, -1, 1))
  const wide = 0.19 + (c > 0.3 ? 3 * sq((c - 0.3) / 0.46) : 0) + 0.7 * sq(Math.max(0, -c - 0.35))
  const edge = (back - wide) * round * g.bl
  if (edge < 0) {
    see.what = 0
    see.down = -edge
    return
  }
  const { F, L, U: Up } = g.chest
  // The other end of the line of sight through the belly.
  const df = F[2] / g.bf
  const dl = L[2] / g.bl
  const du = Up[2] / g.bu
  const t = (2 * (a * df + (l / g.bl) * dl + c * du)) / (df * df + dl * dl + du * du)
  const south = y * SP + z * CP
  const up = -y * CP + z * SP
  const surf = g.level + g.sx * (x - g.cx) + g.sy * (south - g.cs)
  const front = up - surf
  const far = up - t * SP - (g.level + g.sx * (x - g.cx) + g.sy * (south - t * CP - g.cs))
  see.down = -front
  if (front <= 0) see.what = front > -1.05 ? 4 : 3
  else if (far < 0) {
    see.what = 2
    see.down = -far
  } else {
    see.what = 1
    const fb = f - t * F[2]
    see.down = fb < -g.bf * 0.62 ? 1 : 0
  }
}

function belly(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, bf: number, bl: number, bu: number, z: number) {
  const { chest } = k.frames
  const o = k.o
  const { size } = look.build
  const { F, L, U: Up } = chest
  // How low the belly reaches, and from there the level. Rounded to steps that are seen.
  const up = -chest.o[1] * CP + chest.o[2] * SP
  const lean = Math.sqrt(sq(bf * (F[1] * -CP + F[2] * SP)) + sq(bl * (L[1] * -CP + L[2] * SP)) + sq(bu * (Up[1] * -CP + Up[2] * SP)))
  const raw = mix(look.level[0], look.level[1], o.share) * (lean / look.build.belly[2])
  const calm = (v: number) => (Math.abs(v) < 0.035 ? 0 : Math.round(v * 24) / 24)
  const g = eyeIn
  g.chest = chest
  g.bf = bf
  g.bl = bl
  g.bu = bu
  g.level = Math.round((up - lean + raw) * 2) / 2
  g.sx = calm(o.water.x.x)
  g.sy = calm(o.water.y.x)
  g.cx = chest.o[0]
  g.cs = chest.o[1] * SP + chest.o[2] * CP
  const { level, sx, sy, cx, cs } = g
  paper.key(level)
  paper.key(sx + 9)
  paper.key(sy + 5)
  const deep = Math.max(4, raw)
  paper.part({ z, ramp: ink.glass, frame: chest, shade: 2, tint: (s: Spot) => {
    Object.assign(g, { chest, bf, bl, bu, level, sx, sy, cx, cs })
    lookIn(s.x + 0.5, s.y + 0.5, s.z, s.f, s.l, s.u)
    if (see.what === 0) {
      s.ramp = ink.skin
      if (see.down < 0.9) s.fix = ink.seam
      return
    }
    const nz = s.nf * F[2] + s.nl * L[2] + s.nu * Up[2]
    const nx = s.nf * F[0] + s.nl * L[0] + s.nu * Up[0]
    const ny = s.nf * F[1] + s.nl * L[1] + s.nu * Up[1]
    const { what, down } = see
    // A bright bow at its upper left is what says glass.
    const bow = -nx * 0.62 - ny * 0.62
    if (nz > 0.42 && nz < 0.62 && bow > 0.6 && what !== 4) {
      s.fix = what === 3 ? ink.glint : ink.shine
      return
    }
    if (what === 4) s.fix = ink.line
    else if (what === 3) {
      let v = 4.6 - (down / deep) * 4.4 + (nx * 0.5 + ny * 0.4) * -0.7
      if (down < 2.2) v = 9
      // Light that gathers at the far lower wall.
      if (nx > 0.3 && ny > 0.35 && nz < 0.6 && nz > 0.32) v += 1.7
      s.fix = v > 8 ? ink.under : ink.deep[clamp(Math.round(v), 0, 4)]
    } else if (what === 2) s.fix = down < 1.1 ? ink.rim : down < 2.6 * size ? ink.top : ink.top2
    else s.fix = nz < 0.36 ? ink.air2 : down ? ink.back : ink.air
  }, after: (pp) => inside(ink, look, k, pp) })
  paper.ball(chest, 0, 0, 0, bf, bl, bu)
}

/** The fish, the weed and the bubbles: only where water is seen. */
function inside(ink: Ink, look: Look, k: Kin<Frog, Living>, p: Paper) {
  const { chest } = k.frames
  const { o: c, F, L, U: Up } = chest
  const o = k.o
  const at = (x: number, y: number, over = false) => {
    if (!p.mine(x, y)) return false
    const z = p.depthAt(x, y)
    const dx = x + 0.5 - c[0]
    const dy = y + 0.5 - c[1]
    const dz = z - c[2]
    lookIn(x + 0.5, y + 0.5, z, dx * F[0] + dy * F[1] + dz * F[2], dx * L[0] + dy * L[1] + dz * L[2], dx * Up[0] + dy * Up[1] + dz * Up[2])
    return see.what === 3 || (over && see.what > 0)
  }
  const X = Math.round(c[0])
  const Y = Math.round(c[1])
  if (look.weed) {
    // Rooted at the bottom behind the middle, it sways with the water.
    const lean = clamp(eyeIn.sx * 5, -3, 3)
    place(chest, -R[0] * 0.2, R[1] * 0.34 * (L[0] >= 0 ? 1 : -1), -R[2] * 0.86, scratch)
    for (const [dx, high, b] of WEED) {
      const x0 = Math.round(scratch[0]) + dx
      const y0 = Math.round(scratch[1]) + 3
      const wp: number[] = []
      for (let j = 0; j < high; j++) {
        const x = scratch[0] + dx + Math.sin(j * 0.55) * 1.2 * b + lean * (j / high) + 0.5
        const y = scratch[1] + 3.5 - j
        if (at(x - 0.5, y - 0.5)) wp.push(x, y)
      }
      if (wp.length > 3) p.pen(wp, wp.length / 2, 0.55, ink.weed, 1, 0.5)
      if (wp.length > 7) for (let j = 1; j < wp.length / 2 - 1; j += 2) p.oval(wp[j * 2] + b * (j % 4 === 1 ? 0.8 : -0.8), wp[j * 2 + 1], 0.8, 0.42, ink.weed1)
      for (let j = 0; j < 0; j++) {
        const x = x0 + Math.round(Math.sin(j * 0.55) * 1.2 * b + lean * (j / high))
        if (at(x, y0 - j)) p.dot(x, y0 - j, j % 3 === 0 ? ink.weed1 : ink.weed)
        if (j % 3 === 1 && j > 1 && at(x + b, y0 - j)) p.dot(x + b, y0 - j, ink.weed1)
      }
    }
  }
  for (const b of o.bubble) {
    const x = c[0] + b.x * R[1]
    const y = c[1] + (R[2] - 2 - b.u) * CP
    p.key(b.u)
    if (at(x, y)) { p.oval(x + 0.5, y + 0.5, 0.55, 0.55, ink.glint, 0.9); p.oval(x + 0.6, y + 0.6, 0.3, 0.3, ink.top, 1) }
  }
  const rows = look.fish
  const n = rows[0].length
  const fx = X + o.fpx - (n >> 1)
  const fy = Y + o.fpy - (rows.length >> 1) + 1
  const letters: Record<string, number> = { o: ink.fish, O: ink.fish1, t: ink.fish2, T: ink.fish2, K: ink.fishEye }
  {
    // A little round fish with a fan of a tail that waves.
    const d = o.fway > 0 ? 1 : -1
    const s = n / 6
    const x = X + o.fx.x + 0.5
    const y = Y + o.fpy + 0.5 + Math.sin(k.t * 2.1) * 0.25
    const wag = k.intent.still ? 0 : Math.sin(k.t * 9) * 0.35
    if (at(x - 0.5, y - 0.5, o.splash > 0)) {
      const col = (c: number) => c
      p.shapeBy(x - 4.4 * s, y - 2.5 * s, x + 4.4 * s, y + 2.5 * s, col(ink.fish2), 1, 1, (Xx, Yy) => {
        const u = -(Xx - x) * d
        const v = Yy - y - wag * Math.max(0, u - 1.4 * s) * 0.5
        const len = (u - 1.2 * s) / (2 * s)
        return len < 0 || len > 1 ? -1 : Math.min((0.35 + 1.25 * len) * s - Math.abs(v), (1 - len) * 2 * s + (Math.abs(v) - 0.5 * s) * 0.8)
      })
      p.oval(x + 0.35 * s * d, y - 1.35 * s, 0.9 * s, 0.55 * s, ink.fish2)
      p.oval(x + 0.2 * s * d, y, 1.95 * s, 1.42 * s, ink.fish)
      p.oval(x - 0.1 * s * d, y - 0.45 * s, 1.25 * s, 0.6 * s, ink.fish1, 0.9, 1, 0, 0.6)
      p.oval(x + 1.05 * s * d, y - 0.25 * s, 0.42 * s, 0.46 * s, ink.fishEye)
      p.oval(x + 0.95 * s * d, y - 0.42 * s, 0.15 * s, 0.15 * s, ink.glint)
    }
  }
  if (rows.length < 0) for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < n; i++) {
      const c = letters[rows[j][o.fway > 0 ? n - 1 - i : i]]
      if (c && at(fx + i, fy + j, o.splash > 0)) p.dot(fx + i, fy + j, c)
    }
}
const scratch = [0, 0, 0]
const WEED = [[0, 13, 1], [3, 9, -1], [-3, 8, -1]] as const

function tail(ink: Ink, k: Kin<Frog, Living>, paper: Paper, z: number) {
  const s = k.strands[0].p
  const n = s.length / 3
  paper.part({ z: z + (k.frames.chest.F[2] < 0 ? 3 : -8), ramp: ink.skin, k: 1, thin: true, shade: 1 })
  U.length = 0
  for (let j = 0; j < n; j++) U.push(s[j * 3], s[j * 3 + 1], s[j * 3 + 2], [1.5, 2, 1.7, 0.5][j])
  paper.tube(U, n, 2)
}

/** How high its mouth is, `a` radians round the head from the front. */
const lips = (look: Look, bend: number, a: number) => look.mouth[0] + look.mouth[1] * bend * (1 - Math.cos(a)) * 1.5

function face(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, hz: number, away: boolean) {
  const { head } = k.frames
  const o = k.o
  const [hf, hl, hu] = look.head
  const [ef, el, eu, er] = look.bump
  const sink = Math.round(clamp(k.p.eyes.x, 0, 1) * 8) / 8
  const puff = Math.round(o.puff * 4) / 4
  const mood = k.face.mouth
  // How wide its mouth is open, and how far down.
  const gape = Math.round(Math.max(k.p.gape, mood === 'open' ? 0.55 : mood === 'o' ? 0.55 : 0) * 8) / 8
  const round = mood === 'o' ? 0.21 : mix(0.75, 0.95, k.p.gape)
  const bend = mood === 'flat' ? 0.1 : mood === 'o' ? 0.55 : k.face.glad ? 1.25 : 1
  const throat = Math.round((k.intent.still ? 0 : 0.5 + 0.5 * k.chest) * 4) / 4
  const dew = Math.round(o.dew * 9)
  paper.key(gape)
  paper.key(bend)
  paper.key(round)
  paper.key(dew)
  paper.part({ z: hz, ramp: ink.skin, k: 2.4, grad: 0.14, shade: 3, frame: head, group: 1, bias: away ? -0.02 : 0.03, tint: (s) => {
    const a = Math.atan2(s.l / hl, s.f / hf)
    const m = lips(look, bend, a)
    const w = Math.abs(a) / round
    if (gape > 0 && w < 1 && s.f > 0) {
      const drop = gape * hu * (mood === 'o' ? 0.62 : 0.78) * Math.sqrt(1 - w * w)
      const lift_ = mood === 'o' ? drop * 1.3 : k.p.gape * hu * 0.3 * Math.sqrt(1 - w * w)
      if (s.u < m + lift_ && s.u > m - drop) {
        s.fix = s.u < m - drop * 0.45 && w < 0.72 ? ink.tongue : ink.throat
        return
      }
    }
    if (s.u < m - Math.max(0, Math.abs(a) - look.mouth[2] * 0.92) * hu * 1.5) {
      s.ramp = ink.mint
      s.t += 0.16
    }
  }, after: (p) => features(ink, look, k, p, away, bend, gape, round, dew) })
  paper.ball(head, 0, 0, 0, hf, hl + puff * 0.8, hu)
  paper.ball(head, hf * 0.42, 0, -hu * 0.2, hf * 0.78, hl * 0.74, hu * 0.7)
  paper.ball(head, hf * 0.18, 0, -hu * (0.5 + 0.06 * throat), hf * 0.72, hl * 0.78, hu * (0.5 + 0.1 * throat + 0.12 * puff))
  for (const side of [-1, 1]) {
    // The far one stands as near to us as the middle of its head: so all of it is seen, and the eye on it, not only its
    // top. When that eye has gone out of sight it goes behind the near one: no bump is blind.
    const { L } = o.brow
    const near = L[2]
    const far = near * side < 0
    if (far) L[2] = 0
    paper.ball(o.brow, ef, el * side * (far ? 1 - 1.4 * goes(head) : 1), eu - sink * er * 0.55, er, er, er)
    L[2] = near
  }
}

/** How far its farther bump has gone behind the near one, 0 to 1, as its head turns to the side. */
const goes = (head: Frame) => smooth((turned(head).c - 0.86) / 0.1)

function features(ink: Ink, look: Look, k: Kin<Frog, Living>, p: Paper, away: boolean, bend: number, gape: number, round: number, dew: number) {
  const { head } = k.frames
  const o = k.o
  const [hf, hl, hu] = look.head
  const spec = specs.get(ink)!
  const { size } = look.build
  const sink = Math.round(clamp(k.p.eyes.x, 0, 1) * 8) / 8
  const [af, al, au] = look.eye.at
  const at = (a: number, u: number, out = 1) => {
    const c = Math.sqrt(Math.max(0, 1 - sq(u / (hu * 1.1)))) * out
    place(head, Math.cos(a) * hf * c, Math.sin(a) * hl * c, u, scratch)
    return Math.cos(a) * 0.9 * head.F[2] + Math.sin(a) * head.L[2] + (u / hu) * 0.4 * head.U[2]
  }
  // Where its eyes are gone its mouth and cheek are gone as well: else there would be a face without eyes at the rim.
  away ||= faceView(head).view === 3
  // The mouth: one wide line round the front of its head.
  if (!away) {
    const wide = look.mouth[2] * (k.face.mouth === 'o' ? 0 : k.face.mouth === 'flat' ? 0.6 : 1)
    let run: number[] = []
    const flush = () => {
      if (run.length > 3) p.pen(run, run.length / 2, 0.3 * Math.min(1.25, 0.75 + size * 0.3), ink.mouth, 1, 0.35)
      run = []
    }
    for (let i = -24; i <= 24; i++) {
      const a = (i / 24) * wide
      if ((gape > 0 && Math.abs(a) < round * 0.96) || at(a, lips(look, bend, a), 1.02) < 0.16) {
        flush()
        continue
      }
      run.push(scratch[0], scratch[1])
    }
    flush()
    // The corners of the smile go up a little into the cheek.
    if (gape === 0) for (const s of [-1, 1]) {
      const a = wide * s
      if (at(a, lips(look, bend, a), 1.02) < 0.2) continue
      const [x, y] = scratch
      p.pen([x - s * 0.2, y + 0.5, x + s * 0.35, y - 0.2, x + s * 0.4, y - 1.1], 3, 0.3, ink.mouth, 1, 0.2)
    }
    // Two small nostrils.
    const gap = 0.13 + 0.02 / size
    for (const s of [-1, 1]) if (at(gap * s, hu * 0.24) > 0.25) p.oval(scratch[0], scratch[1], 0.42, 0.34, ink.mouth, 0.8)
  }
  if (!away) {
    // Warm cheeks over the corners of its mouth.
    const w = size > 1.2 ? 4 : size > 0.8 ? 3 : 2
    for (const s of [-1, 1]) {
      const a = 0.86 * s
      // The far one goes away little by little, as the eye over it does.
      const v = smooth((at(a, lips(look, bend, a) + 1.6 * size + 0.5) - 0.2) / 0.25)
      if (v > 0.15) p.oval(scratch[0], scratch[1], w * 0.62 * mix(0.3, 1, v), w * 0.4 * mix(0.6, 1, v), ink.blush, 0.75 * Math.min(1, 0.45 + v), 1, 0, 1)
    }
  }
  const [bf, bl, bu, br] = look.bump
  const low = sink * br * 0.55
  eyes(p, k, { ...o.brow, L: head.L }, { ...spec, at: [af, al, au - low], w: look.eye.w, h: look.eye.h, side: 1.1, bump: [bf, bl, bu - low, br] }, o.seen)
  // The round skin it hears with, behind each eye.
  for (const s of [-1, 1]) {
    if (at(1.75 * s, hu * 0.3) < 0.5 || size < 0.8) continue
    p.oval(scratch[0], scratch[1], 1.5, 1.6, p.pal.of(ink.skin, 2))
    p.oval(scratch[0] - 0.2, scratch[1] - 0.25, 0.95, 1, p.pal.of(ink.skin, 3))
  }
  // Pale spots like drops of rain, and drops that are really there on a morning with dew.
  for (const [a, u] of SPOTTED) {
    const c = Math.sqrt(1 - u * u)
    place(head, Math.cos(a) * hf * c, Math.sin(a) * hl * c * 0.8, u * hu, scratch)
    if (Math.cos(a) * c * head.F[2] + Math.sin(a) * c * head.L[2] + u * head.U[2] < 0.35) continue
    const x = Math.round(scratch[0] - 0.5)
    const y = Math.round(scratch[1] - 0.5)
    // None on an eye.
    if (o.seen.some((e) => x >= e.x - 2 && x <= e.x + e.w + 1 && y >= e.y - 2 && y <= e.y + e.h + 1)) continue
    p.oval(scratch[0], scratch[1], 0.95 * size, 0.7 * size, ink.spot2, 0.75, 1, 0, 0.5)
  }
  if (dew) {
    for (let i = 0; i < Math.min(dew, BEADS.length); i++) {
      const [a, u] = BEADS[i]
      const c = Math.sqrt(1 - u * u)
      place(head, Math.cos(a) * hf * c, Math.sin(a) * hl * c, u * hu, scratch)
      if (Math.cos(a) * c * head.F[2] + Math.sin(a) * c * head.L[2] + u * head.U[2] < 0.2) continue
      const x = Math.round(scratch[0] - 0.5)
      const y = Math.round(scratch[1] - 0.5)
      if (o.seen.some((e) => x >= e.x - 2 && x <= e.x + e.w && y >= e.y - 2 && y <= e.y + e.h)) continue
      p.oval(x + 1, y + 1.1, 1, 1.25, ink.dew1); p.oval(x + 1, y + 0.9, 0.75, 0.95, ink.dew); p.oval(x + 0.75, y + 0.6, 0.28, 0.32, ink.glint)
      if (size < 0) for (const [dx, dy, c] of [[0, 0, ink.dew], [1, 0, ink.dew], [0, 1, size > 1.2 ? ink.dew : ink.dew1], [1, 1, size > 1.2 ? ink.glint : ink.dew1], [0, 2, ink.dew1], [1, 2, ink.dew1]].slice(0, size > 1.2 ? 6 : 4)) p.mine(x + dx, y + dy) && p.dot(x + dx, y + dy, c)
    }
  }
}
/** Where on its head: radians round from the front, and how high. */
const SPOTTED = [[Math.PI, 0.55], [2.5, 0.35], [-2.6, 0.2], [2.2, 0.75], [-2.2, 0.62], [Math.PI, 0.05]] as const
const BEADS = [[0.35, 0.72], [-0.7, 0.6], [1.5, 0.45], [-1.6, 0.5], [2.4, 0.5], [-2.5, 0.42], [3.1, 0.72], [0.9, 0.35], [-0.2, 0.9]] as const
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

/** A small cloud of its own breath, that rains back on it. */
function cloud(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, z: number) {
  const { head } = k.frames
  const o = k.o
  const g = look.cloud * (0.35 + 0.65 * Math.round(o.cloud * 8) / 8)
  const x = head.o[0] + Math.round(o.cx.x)
  const y = head.o[1] - Math.round((look.head[2] * 0.2 + look.bump[2]) * 1.02 + look.bump[3] * 0.3 + 5 * look.cloud + 2) + Math.round(o.cy.x)
  const big = o.cloud > 0.62 && look.cloud > 0.5
  const t = Math.floor(o.rain * 9)
  paper.key(big ? t : -1)
  paper.part({ z, ramp: ink.mist, k: 2.5, bias: 0.1, grad: 0.34, shade: 0, ghost: true, after: (p) => {
    if (!big) return
    for (let i = 0; i < 4; i++) {
      const dx = Math.round((i - 1.5) * 4.4 * g)
      const fall = (t + i * 5) % 13
      const yy = y + Math.round(3.4 * g) + 1 + fall
      if (fall > 9 * look.cloud) continue
      p.dot(x + dx, yy, ink.drop, true)
      p.dot(x + dx, yy + 1, ink.drop1, true)
    }
  } })
  paper.limb(x - 6.5 * g, y + 1.6 * g, 0, 2.4 * g, x + 6.5 * g, y + 1.6 * g, 0, 2.2 * g)
  paper.limb(x - 3 * g, y - 1.2 * g, 0, 3.6 * g, x - 2.6 * g, y - 1.2 * g, 0, 3.6 * g)
  paper.limb(x + 3.4 * g, y - 0.2 * g, 0, 2.9 * g, x + 3.8 * g, y - 0.2 * g, 0, 2.9 * g)
}

/** What is loose for a moment: its tongue, a gnat, the bubble of a hiccup. */
function loose(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, z: number) {
  const { head } = k.frames
  const o = k.o
  const { size } = look.build
  if (k.act === 'eat' && k.p.gait === 'rest') {
    const c = k.at % 3.4
    const still = k.intent.still
    const far = 15 * size
    const t = k.p.tongue
    const wob = still ? 0 : 1
    // The gnat flies loops in front of its nose, until it does not.
    const gone = c > 1.12 && !still
    place(head, look.head[0] * 0.8 + far + Math.sin(k.at * 7) * 1.6 * wob, Math.sin(k.at * 5) * 2.4 * wob, 1.5 + Math.sin(k.at * 11) * 1.6 * wob, o.r)
    const gx = Math.round(o.r[0])
    const gy = Math.round(o.r[1])
    place(head, look.head[0] * 0.88, 0, look.mouth[0] - 0.8, o.r, 3)
    if (t > 0.05) {
      const x = mix(o.r[3], gx, t)
      const y = mix(o.r[4], gy, t)
      paper.part({ z, ramp: ink.pink, thin: true, shade: 0, k: 1 })
      paper.limb(o.r[3], o.r[4], 0, 0.8 * size, x, y + 0.5, 0, 0.7 * size)
      paper.limb(x, y, 1, 1.5 * size, x + 0.2, y, 1, 1.5 * size)
    }
    if (!gone) {
      const flap = still ? 0 : Math.floor(k.at * 20) % 2
      paper.key(flap + 40)
      paper.key(gx)
      paper.key(gy)
      paper.part({ z: z + 1, ramp: ink.pink, after: (p) => {
        p.dot(gx, gy, ink.gnat, true)
        p.dot(gx + 1, gy, ink.gnat, true)
        p.dot(gx - (flap ? 1 : 0), gy - 1, ink.wing, true)
        p.dot(gx + (flap ? 2 : 1), gy - 1, ink.wing, true)
      } })
    }
  }
  const t = o.pop.t
  if (t > 0) {
    const r = t < 0.12 ? 1 : size > 0.8 ? 2 : 1
    const x = Math.round(o.pop.x + (head.F[0] < -0.2 ? -1 : head.F[0] > 0.2 ? 1 : o.pop.dx) * (Math.min(1, t * 3.4) * (Math.abs(head.F[0]) > 0.2 ? 9 : 15) * size + 2 * Math.sin(t * 6)) + head.F[0] * 3)
    const y = Math.round(o.pop.y - 17 * t * (0.6 + 0.4 * size) + 1)
    const burst = t > 1.16
    paper.key(x + 300)
    paper.key(y + 300)
    paper.key(burst ? 7 : r)
    paper.part({ z: z + 2, ramp: ink.mist, after: (p) => {
      if (burst) for (const [a, b] of [[-3, -1], [3, -1], [0, -3], [-2, 2], [2, 2]]) p.dot(x + a, y + b, ink.drop, true)
      else if (r === 1) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.dot(x + a, y + b, a + b ? ink.drop1 : ink.drop, true)
      else {
        for (const [a, b] of RING) p.dot(x + a, y + b, a + b > 0 ? ink.glow1 : ink.drop1, true)
        for (const [a, b] of DISC) p.dot(x + a, y + b, a + b < -0.5 ? ink.shine : ink.under, true)
      }
    } })
  }
}
const DISC = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const
const RING = [[-1, -2], [0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1]] as const

function design(stage: Stage, _seed: number, own?: unknown): Design<Frog, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.eye, w: ink.eye, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.skin, 3) } })
  const strands: StrandDef[] | undefined = look.tail ? [{ on: 'chest', rest: look.tail, k0: 420, k1: 200, damp: 9, drag: 2.4, weight: 0, flap: 0.3 }] : undefined
  return {
    pal: ink.p,
    size: look.size,
    plan: frog(look.build),
    ...(strands ? { strands } : {}),
    make: make(look, own),
    step: step(look),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const dew: Family = {
  subject: 'Water',
  small: 'Plipkin',
  young: 'Plipkin',
  grown: 'Brimbelly',
  reading: 'The water in its belly stands as high as the rain of the last seven days, and it always lies level.',
  late: [
    'Frogs do not drink with their mouths. They sit in the wet, and the water goes in through the skin of the belly and the thighs.',
    'Lean the frog and the water does not lean. A still surface is level wherever it is.',
    'When the frog stops, its water goes on for a moment. That is why it stands so still after a big jump.',
    'A big bowl of water swings to and fro more slowly than a small one. Compare Plipkin and Brimbelly.',
    'On some mornings beads stand on its skin. Nobody poured them. In the night the air cooled and let go of its water: that is dew.',
    'Damp breath makes a small cloud when the air is cold or damp enough, and the cloud rains back. A real frog is only as warm as the air, so its breath makes none.',
    'Frogs push their eyes down into the head to help them swallow.',
    'A young frog still has a bit of the tail it had when it lived in the water.',
    'There are real frogs with a belly you can see through. They have no fish in them.',
  ],
  design,
}
