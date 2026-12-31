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
import { CP, DT, SP, clamp, follow, mix, roll, s0, smooth, sq, wrap, type S } from '../math'
import { aimFrame, frame, hop } from '../body'
import { eyes, type EyeSpec, type Seen } from '../faces'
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
    skin: p.ramp('#0c2c3c', '#12525f', '#17827f', '#2bb0a0', '#6cddbf', '#c8f8dc'),
    mint: p.ramp('#1c4a4c', '#5aa394', '#96d2ae', '#cdeebf', '#f0fbd6', '#ffffee'),
    glass: p.ramp('#0f4560', '#3f8fa4', '#7cc4cc', '#bfe9e4', '#e8fbf4', '#ffffff'),
    mist: p.ramp('#5b6f94', '#93a8c8', '#bccee2', '#dde9f3', '#f6fbff', '#ffffff'),
    pink: p.ramp('#6a2438', '#b04a5c', '#e06f78', '#f79a94', '#ffc2b2', '#ffe2d4'),
    // The water, from the bottom up, and its surface seen from above.
    deep: ['#17418c', '#1c55a8', '#226cc4', '#2b86dc', '#43a3ec'].map((h) => p.color(h)),
    line: p.color('#f4ffff', 0.3),
    under: p.color('#7fd8f6'),
    top: p.color('#58bdea'),
    top2: p.color('#7cd3f2'),
    rim: p.color('#3a9bd6'),
    // Air in the belly: the far wall, its edge, and the skin of its back seen through it.
    air: p.color('#c3ecdf'),
    air2: p.color('#93d2cb'),
    back: p.color('#7cc4b8'),
    lip: p.color('#a9f0d2'),
    sand: p.color('#e2c690'),
    sand1: p.color('#b8935e'),
    pad: p.color('#3fae58'),
    pad1: p.color('#8fdc72'),
    pad2: p.color('#1f7a4a'),
    petal: p.color('#ffd3e2'),
    petal1: p.color('#fff6f4'),
    heart: p.color('#ffc94a'),
    mark: p.color('#fff0b0'),
    shine: p.color('#ffffff'),
    glint: p.color('#a8e2fa'),
    seam: p.color('#135048'),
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
    // The bow, from its inside to its outside.
    bow: ['#a77bff', '#5aa2ff', '#4fe0c0', '#c8f25a', '#ffd84a', '#ff9a4a', '#ff6a6e'].map((h) => p.color(h, 0.25)),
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
  eye: { at: readonly [number, number, number]; out: number; w: number; h: number }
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
  /** How deep the sand lies in it, px over its lowest point. What floats on its water: a leaf, later a water lily. */
  sand: number
  pad: readonly string[]
  weed: number
  /** How far round the bag of air under its chin gets as it sings, px. The small ones only try. */
  sac: number
  /** How big a cloud its breath makes. */
  cloud: number
  tail?: number[]
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      belly: [7.4, 7.5, 7], stand: 7, neck: 8.3, headF: 1.8, foot: [2, 5.5], leg: 6.6, reach: 3.4, size: 0.62, walkTop: 40, swimAt: 13, sink: 5,
    },
    size: { w: 28, h: 28 },
    head: [8.7, 11.8, 4.4],
    bump: [0.2, 7.3, 5.4, 3.7],
    eye: { at: [2.6, 7.5, 6.1], out: 0.4, w: 4, h: 6 },
    mouth: [-1.2, 2.2, 1.15],
    legR: [3.1, 2.5, 1.7, 1.3],
    armR: [1.55, 1.3, 1.5],
    fold: [4.8, 5.4],
    toe: [4.2, 0.75, 1.1],
    level: [5.2, 9.1],
    fish: ['oo.t', 'KOot'],
    sand: 0,
    pad: ['AP'],
    weed: 0,
    sac: 0,
    cloud: 0.4,
    tail: [-6, 0, -3.6, -9, 0, -4.8, -11.6, 0, -4.8, -13.6, 0, -3.4],
  },
  young: {
    build: {
      belly: [11.4, 11.2, 10.4], stand: 11.4, neck: 12.8, headF: 3, foot: [2.8, 10.4], leg: 10, reach: 5, size: 1, walkTop: 46, swimAt: 18, sink: 8,
    },
    size: { w: 40, h: 41 },
    head: [11.4, 15.2, 5.8],
    bump: [0.2, 9, 7.8, 4.9],
    eye: { at: [3.2, 9.2, 8.6], out: 0.4, w: 5, h: 7 },
    mouth: [-1.2, 3, 1.2],
    legR: [4.6, 3.6, 2.4, 1.8],
    armR: [2.1, 1.8, 2.1],
    fold: [6.4, 8],
    toe: [6.4, 0.9, 1.5],
    level: [8.4, 16],
    fish: ['.oo.t', 'oKOot', '.OOot', '..o.t'],
    sand: 2.9,
    pad: ['.AAPP.', 'AAPP.D', '.PPDD.'],
    weed: 0,
    sac: 6,
    cloud: 0.62,
  },
  grown: {
    build: {
      belly: [17, 17, 15], stand: 16.2, neck: 16.6, headF: 4, foot: [4, 14], leg: 14.6, reach: 7.4, size: 1.4, walkTop: 50, swimAt: 26, sink: 12,
    },
    size: { w: 52, h: 55 },
    head: [14.6, 20.4, 7.8],
    bump: [0.2, 12, 10, 6.2],
    eye: { at: [4, 12, 11.1], out: 0.4, w: 6, h: 8 },
    mouth: [-1.6, 4.4, 1.22],
    legR: [6, 5, 3.3, 2.4],
    armR: [2.9, 2.4, 2.9],
    fold: [9, 11.6],
    toe: [9, 1.2, 1.9],
    level: [12, 22.6],
    fish: ['..oo..t', '.oOOott', 'oKOOoot', '.ooootT', '..oo..t'],
    sand: 4,
    pad: ['...W......', '..WwW.....', '.WwHwWPP..', 'AAwwwPPP.D', 'APPPPP..DD', '..PPPDDD..'],
    weed: 1,
    sac: 9.4,
    cloud: 1,
  },
}

/** So much rain in seven days fills it to the brim, mm. */
export const FULL_MM = 36
/** How long it takes to drink itself full in the river, s, and to lose that again on an ordinary dry day, game minutes. */
const DRINK = 14
const DRY = 300

/** The share of its belly that the week's rain fills, 0 to 1. */
export const rainShare = (mm: number) => clamp(mm / FULL_MM, 0, 1)

const vapour = (c: number) => 6.1094 * Math.exp((17.625 * c) / (243.04 + c))
/**
 * How quickly what it drank dries off, against an ordinary dry day (17 C, dew point 8.5 C, a light wind): 1 as quickly.
 * Water goes into air as long as the air can hold more than it does, and wind carries the damp air away (Penman, 1948). In
 * air that is full nothing dries.
 */
export const dries = (airC: number, dewPointC: number, wind: number): number =>
  (Math.max(0, vapour(airC) - vapour(Math.min(airC, dewPointC))) * (1 + 0.54 * wind)) / ((vapour(17) - vapour(8.5)) * (1 + 0.54 * 1.6))
/** How warm the damp breath of a kin is, C. */
const BREATH_C = 24
/** So much vapour too much, hPa, makes droplets too few to be seen; and so much more makes a cloud as thick as they come. */
const THIN = 1.7
const THICK = 2.2
/**
 * How much of a cloud its breath makes in this air, 0 (none) to 1. Warm damp breath mixes with the air round it. Where
 * some mixture of the two holds more vapour than air of that warmth can (the line between two points lies over the
 * curve), the rest turns to droplets. Only cold or damp hours have enough of them for a cloud: one morning in three.
 */
export function breathCloud(airC: number, dewPointC: number): number {
  const a = vapour(dewPointC)
  const b = vapour(BREATH_C)
  let most = 0
  for (let i = 1; i < 10; i++) {
    const t = i / 10
    most = Math.max(most, mix(a, b, t) - vapour(mix(airC, BREATH_C, t)))
  }
  return clamp((most - THIN) / THICK, 0, 1)
}

interface Living {
  /** What it has drunk besides the rain of the week, a share of a whole belly. */
  drunk: number
  /** The share of the week's rain in the last step: what leaves the week while it rains is made up by the rain on its skin. */
  week: number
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
  /** What floats on it: from the middle of the belly, px east and south, and the whole pixel it is on. */
  lx: S
  ly: S
  lpx: number
  lpy: number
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
  /** Its fountain: seconds since it began and since it ended (below 0: none), and what has gone up and not come back. */
  jet: number
  jetEnd: number
  /** How far it has laid its head back for it, 0 to 1. */
  back: number
  spent: number
  /** Its song in the rain: the bag of air under its chin, 0 to 1. */
  sac: number
  sing: number
  /** A very small fish that goes where the big one was. */
  fry: { x: number; y: number }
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
    drunk, week: rainShare(k.sense.rainWeek), share: clamp(rainShare(k.sense.rainWeek) + drunk, 0, 1), water: newSlosh(), tank: { wx: (bl * 1.7) / 60, wy: (bf * 1.7) / 60, deep: 0.1, zeta: 0.09, steep: 0.4 },
    fx: s0(0.2 * bl * Math.cos(k.yaw)), fu: s0(), fway: -1, fto: 0.2 * bl * Math.cos(k.yaw), fup: 0, fin: 1, fpx: 0, fpy: 0, bubble: [{ x: 0.3, u: 0 }, { x: -0.2, u: 4 }, { x: 0.05, u: 9 }],
    lx: s0(-0.24 * bl), ly: s0(0.2 * bf), lpx: 0, lpy: 99,
    cloud: 0, cx: s0(), cy: s0(), rain: 0, dew: k.sense.dew, hicIn: 9 + roll(k.dice) * 9, hic: -1, hics: 0, puff: 0, lid: 0, pop: { t: -1, x: 0, y: 0, dx: 0 }, splash: 0, jet: -1, jetEnd: 0, back: 0, spent: 0, sac: 0, sing: 0, fry: { x: 0, y: 0 },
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

/** The share of its belly that is full as it is drawn. */
const full = (o: Living) => Math.max(0, o.share - o.spent)

const step = (look: Look) => (k: Kin<Frog, Living>, sense: KinSense) => {
  const o = k.o
  const p = k.p
  const still = k.intent.still === true
  const { size } = look.build

  // ---- how full it is ----
  const wet = sense.water.depth * 60 - k.h > 1.5
  const rain = rainShare(sense.rainWeek)
  if (wet) o.drunk += DT / DRINK
  // In the rain it dries no more than a puddle does.
  else if (sense.rain > 0) o.drunk += Math.max(0, o.week - rain)
  else {
    const w = sense.wind(0.25)
    o.drunk -= ((DT * sense.rate) / DRY) * dries(sense.airC, sense.dewPointC, Math.hypot(w.x, w.y))
  }
  o.week = rain
  o.drunk = clamp(o.drunk, 0, 1 - rain)
  const share = rain + o.drunk
  o.share = still ? share : o.share + (share - o.share) * DT * 1.5
  o.dew = still ? sense.dew : o.dew + (sense.dew - o.dew) * DT * 1.5

  // ---- the water, carried about ----
  // Its fountain takes a little, and the little comes down on it again.
  o.spent = still ? 0 : o.spent + ((p.spout > 0 ? 0.16 : 0) - o.spent) * DT * 2
  const level = mix(look.level[0], look.level[1], full(o))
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
  const top = level - R[2] - tall * 0.5 - 0.6 - (R[0] * (SP / CP - LOW)) * Math.sqrt(Math.max(0.1, 1 - sq((level - R[2]) / R[2])))
  const low = -R[2] + tall * 0.5 + 1.4
  o.fin -= DT
  if (!still && o.fin < 0) {
    // It comes to the side of the belly that you see into, looks about, and swims on.
    const away = Math.sin(k.yaw + p.turn.x) < -0.35
    const wide = R[1] * (away ? 0.72 : size < 0.8 ? 0.22 : 0.5)
    o.fto = away ? (o.fto > 0 ? -1 : 1) * wide * (0.9 + 0.15 * roll(k.dice)) : (roll(k.dice) * 2 - 1) * wide * 0.8 + 0.34 * R[1] * Math.cos(k.yaw)
    o.fup = roll(k.dice)
    // It comes to look at the child.
    const child = k.intent.child
    if (child && !away && Math.hypot(child.x - k.x, child.y - k.y) < 90 && roll(k.dice) < 0.7) o.fto = clamp((child.x - k.x) / 40, -1, 1) * wide * 0.8
    o.fin = 1.6 + roll(k.dice) * 3
  }
  const goU = mix(low, Math.max(low, top), k.act === 'sleep' ? 0.05 : 0.25 + 0.7 * o.fup)
  if (still) {
    o.fx = s0((Math.sin(k.yaw) < -0.35 ? -0.6 : 0.3) * R[1] * Math.cos(k.yaw))
    o.fu = s0(goU)
  } else {
    // Loose in the water: when the belly stops, it goes on for a moment.
    o.fx.v -= clamp(p.pull.x, -10, 10) * 60 * 0.3 * DT
    const busy = o.hic >= 0 || k.speed > 5
    // As it goes away from us its thighs close in from both sides: the fish stays between them.
    const goes = Math.sin(k.yaw) < -0.35 && k.speed > 5
    const open = goes ? -0.6 * R[1] * Math.cos(k.yaw) : 0
    const gap = goes ? R[1] * 0.12 : R[1]
    follow(o.fx, clamp(o.fto, open - gap, open + gap), busy ? 5 : 1.7, 0.95)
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
  // ---- the leaf on its water ----
  const room = 0.5 * R[1] * Math.sqrt(Math.max(0.1, 1 - sq((level - R[2]) / R[2])))
  const lx = -0.24 * R[1]
  const ly = 0.2 * R[0]
  if (still) {
    o.lx = s0(lx)
    o.ly = s0(ly)
  } else {
    // It floats: the belly may turn or stop, the leaf goes on for a while.
    o.lx.v -= clamp(p.pull.x, -10, 10) * 60 * 0.4 * DT
    o.ly.v -= clamp(p.pull.y, -10, 10) * 60 * 0.4 * DT
    follow(o.lx, lx, 1.5, 0.5)
    follow(o.ly, ly, 1.5, 0.5)
    const far = Math.hypot(o.lx.x, o.ly.x)
    if (far > room) {
      o.lx.x *= room / far
      o.ly.x *= room / far
      o.lx.v *= -0.3
      o.ly.v *= -0.3
    }
  }
  const lift = level - R[2] + o.water.x.x * o.lx.x + (o.water.y.x + LOW) * o.ly.x
  if (Math.abs(o.lx.x - o.lpx) > 0.8) o.lpx = Math.round(o.lx.x)
  const wy = o.ly.x * SP - lift * CP
  if (Math.abs(wy - o.lpy) > 0.8) o.lpy = Math.round(wy)
  // The little one is always a moment late.
  const late = still ? 1 : DT * 2.6
  o.fry.x += (o.fpx - o.fway * (look.fish[0].length * 0.5 + 3) - o.fry.x) * late
  o.fry.y += (o.fpy - 2 - o.fry.y) * late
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
  const more = fog < 0.08 || k.speed > 90 ? 0 : 0.45 + 0.55 * fog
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

  // ---- its fountain ----
  // It lays its head right back, so that the water leaves its mouth between its eyes and goes past none of them. When it
  // stands aslant it turns its head to us or to the side for that. With its back to us it lays it back only so far that the
  // two bumps of its eyes stay in its outline: else it would be a green ball.
  o.back += ((p.spout > 0 ? 1 : 0) - o.back) * (still ? 1 : 0.2)
  if (o.back > 0.02) {
    const fr = k.frames.head
    const yaw = k.head.yaw.x
    const to = Math.sin(yaw) > 0.5 ? Math.PI / 2 : Math.sin(yaw) < -0.9 ? -Math.PI / 2 : Math.cos(yaw) > 0 ? 0 : Math.PI
    const b = Math.round(smooth(clamp(o.back, 0, 1)) * 8) / 8
    aimFrame(fr, yaw + wrap(to - yaw) * b, mix(fr.tip?.[0] ?? 0, to < 0 ? 0.3 : 1.05, b), (fr.tip?.[1] ?? 0) * (1 - b))
  }
  if (p.spout > 0) {
    o.jet = o.jet < 0 ? 0 : o.jet + DT
    o.jetEnd = 0
  } else if (o.jet >= 0) {
    o.jet += DT
    o.jetEnd += DT
    if (o.jetEnd > 1 || still) o.jet = -1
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
  // ---- its song: frogs sing when it rains ----
  let bag = 0
  if (idle && o.hic < 0 && sense.rain > 0.1 && k.at > 0.6) {
    if (still) bag = 0.6
    else {
      o.sing = (o.sing + DT) % 4.6
      // Three calls and a rest. The bag fills quickly and stays round for a moment.
      const c = o.sing % 0.9
      if (o.sing < 2.7) bag = smooth(c / 0.16) * (1 - smooth((c - 0.5) / 0.24))
    }
    k.face.mouth = bag > 0.1 ? 'flat' : k.face.mouth
  } else o.sing = 3.2
  o.sac = still ? bag : o.sac + (bag - o.sac) * 0.4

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
  // Seen from the side the two bumps are one, and it sits lower: an eye on a head, not a cap on it.
  const aside = Math.abs(F[0])
  o.brow.o = [at[0], at[1] + Math.round(sq(aside) * 2 * size), at[2]]
  o.brow.F = F
  o.brow.L = [L[0], L[1] * 0.3, L[2]]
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
  place(chest, -bf * 0.36, bl * 0.84 * side, -bu * (0.56 - 0.25 * p.flat.x), q)
  const e = ft.x - Math.round(k.x)
  // Gliding in a gallop (with less motion) its feet are far apart. They stay on the paper, toes and all.
  const south = Math.min(ft.y - Math.round(k.y), 23 - look.toe[0] * 1.12 * SP - look.toe[2])
  const s = south / SP
  const h = ft.h + r3 * 0.9
  q[3] = e
  q[4] = s * SP - h * CP
  q[5] = s * CP + h * SP
  const far = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2])
  const half = clamp(far * 0.52 + 1, look.fold[0], build.leg)
  // Folded, the knee comes forward and up beside the belly. As it swims and leaps it goes out.
  const { L, F } = chest
  const free = p.gait === 'swim' || k.air
  const wide = free ? 0.35 : 0.5
  const out = free ? 1 : 0.95
  const fore = free ? 0.1 : 0.55
  joint(q, half, L[0] * side * out + F[0] * fore, L[1] * side * out + F[1] * fore - CP * wide, L[2] * side * out + F[2] * fore + SP * wide)
  const near = L[2] * side
  const dim = near < -0.35 ? -0.14 : 0
  const thighZ = z + near * 10 + (Math.abs(near) < 0.75 || near > 0 ? 3.5 : 0)
  const footZ = z + (s > 0 ? 9 : -9) + s * 0.3 + near * 3
  paper.part({ z: Math.min(footZ, thighZ) - 0.4, ramp: ink.skin, k: 1.4, bias: dim - 0.06, shade: 1, soft: true })
  paper.limb(q[6], q[7], q[8], r2 * 1.05, q[3], q[4], q[5], r3)
  paper.part({ z: thighZ, ramp: ink.skin, k: 2.5, bias: dim + 0.02, grad: 0.3, shade: 2, after: (pp) => {
    if (dim) return
    const x = Math.round(mix(q0[0], q0[3], 0.55))
    const y = Math.round(mix(q0[1], q0[4], 0.55) - r1 * 0.45)
    if (build.size > 0.8) for (const [a, b] of SPOTS) if (pp.mine(x + a, y + b)) pp.dot(x + a, y + b, ink.spot2)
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
  const down = ft.h < 0.5 ? Math.round(south) + 1 : undefined
  paper.part({ z: footZ, ramp: ink.skin, k: 0.4, bias: dim + 0.12, shade: 0, thin: true, floor: down === undefined ? undefined : down + Math.round(tl * 0.75) })
  for (let j = -1; j <= 1; j++) {
    const a = p.dir[i] + j * mix(0.7, 0.4, hang)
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

function arm(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, i: 0 | 1, z: number, hz: number) {
  const { chest } = k.frames
  const { L, F, U: Up } = chest
  const q = k.o.q
  const side = i ? 1 : -1
  const h = k.p.hand[i]
  const [r0, r1, r2] = look.armR
  // Raised, the arm starts at the outside of the shoulder, clear of its mouth.
  const up = clamp((h[2].x / R[2] - 0.4) / 0.8, 0, 1)
  place(chest, R[0] * 0.28, R[1] * (0.66 + 0.24 * up) * side, R[2] * 0.72, q)
  place(chest, h[0].x, h[1].x, h[2].x, q, 3)
  // On the paper, as its feet are.
  q[4] = Math.min(q[4], 22.6 - look.toe[0] * 0.38 - look.toe[2])
  const far = Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2])
  // Elbows out as it stands. Closer to it as it swims, flies and lies.
  const { gait } = k.p
  const bent = k.air || gait === 'swim' || gait === 'hop' ? 0.72 : gait === 'walk' ? 0.88 : 1 - 0.3 * clamp(k.p.flat.x, 0, 1)
  const half = Math.max(far * 0.52, look.fold[1] * bent * (1 - 0.2 * up))
  // The elbow goes out, a little back, and hangs.
  const slack = 0.9 * (1 - up)
  joint(q, half, L[0] * side - F[0] * 0.5 - Up[0] * slack, L[1] * side - F[1] * 0.5 - Up[1] * slack, L[2] * side - F[2] * 0.5 - Up[2] * slack)
  const near = L[2] * side
  const dim = near < -0.35 ? -0.12 : 0
  const at = Math.max(q[5], q[8]) + near * 4 + (near < -0.4 ? -14 : F[2] > -0.2 ? 5 : 0)
  // A hand held up on the near side is before the head. Seen from behind, the arms are on the far side of the belly.
  const high = h[2].x > R[2] * 0.8 && (near > 0.25 || (F[2] > 0.1 && Math.abs(h[1].x) < R[1] * 0.95))
  paper.part({ z: high ? hz + 3 : F[2] < -0.55 ? z - 3 : Math.max(at, near < -0.4 ? -999 : z + 1), ramp: ink.skin, k: 1, bias: dim + 0.07, shade: 1 })
  paper.limb(q[0], q[1], q[2], r0, q[6], q[7], q[8], mix(r0, r1, 0.5))
  paper.limb(q[6], q[7], q[8], mix(r0, r1, 0.5), q[3], q[4], q[5], r1)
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
/** How high on the belly the skin ends, -1 to 1: over the front, and like a saddle on the back. */
const hem = (a: number, b: number) => {
  const c = a / (Math.hypot(a, b) || 1)
  return 0.57 + 0.05 * c - eyeIn.dip * smooth((-c - 0.55) / 0.4)
}
const eyeIn: { chest: Frame; bf: number; bl: number; bu: number; level: number; sx: number; sy: number; cx: number; cs: number; dip: number } = {} as never
/**
 * The water is drawn as if we looked at it from a little lower than at the rest: so its side, where the fish is, fills
 * the picture, and not its top. Across the picture it stays quite level. Rise toward us, px for each px.
 */
const LOW = 0.26
function lookIn(x: number, y: number, z: number, f: number, l: number, u: number) {
  const g = eyeIn
  const a = f / g.bf
  const b = Math.abs(l) / g.bl
  const c = u / g.bu
  // Its skin comes down over the shoulders like a cape. Under its hem the belly is one clear bowl all the way round.
  const over = (c - hem(a, b)) * g.bu
  if (over > 0) {
    see.what = 0
    see.down = over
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
  const sy = g.sy + LOW
  const surf = g.level + g.sx * (x - g.cx) + sy * (south - g.cs)
  const front = up - surf
  const far = up - t * SP - (g.level + g.sx * (x - g.cx) + sy * (south - t * CP - g.cs))
  see.down = -front
  if (front <= 0) see.what = front > -1.05 ? 4 : 3
  else if (far < 0) {
    see.what = 2
    see.down = -far
  } else {
    see.what = 1
    // Through the clear wall behind, or on the inside of its back.
    see.down = (u - t * Up[2]) / g.bu > hem((f - t * F[2]) / g.bf, (l - t * L[2]) / g.bl) ? 1 : 0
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
  const raw = mix(look.level[0], look.level[1], full(o)) * (lean / look.build.belly[2])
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
  // The more it leans forward, the more of what we see of it from above is its back.
  g.dip = 0.34 + 0.8 * clamp(-k.p.pitch.x - 0.45, 0, 0.6)
  g.cs = chest.o[1] * SP + chest.o[2] * CP
  g.dip = Math.round(g.dip * 25) / 25
  const { level, sx, sy, cx, cs, dip } = g
  paper.key(level)
  paper.key(sx + 9)
  paper.key(sy + 5)
  paper.key(dip)
  const deep = Math.max(4, raw)
  const floor = Math.round((up - lean + look.sand) * 2) / 2
  paper.part({ z, ramp: ink.glass, frame: chest, shade: 2, k: 3, soft: true, lineRamp: ink.skin, tint: (s: Spot) => {
    Object.assign(g, { chest, bf, bl, bu, level, sx, sy, cx, cs, dip })
    lookIn(s.x + 0.5, s.y + 0.5, s.z, s.f, s.l, s.u)
    if (see.what === 0) {
      s.ramp = ink.skin
      if (see.down < 0.9) s.fix = ink.seam
      else if (see.down < 1.9) s.t += 0.1
      else s.t -= 0.06 + blot(CAPE, s.f / bf, s.l / bl, s.u / bu) * 0.24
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
      const bed = s.y * -CP + s.z * SP - floor
      if (bed < 0) s.fix = (Math.round(s.x - cx) * 7 + Math.round(s.y) * 5) % 9 === 0 || bed < -look.sand * 0.42 ? ink.sand1 : ink.sand
      else s.fix = v > 8 ? ink.under : ink.deep[clamp(Math.round(v), 0, 4)]
    } else if (what === 2) s.fix = down < 1.1 ? ink.rim : down < 2.6 * size ? ink.top : ink.top2
    else s.fix = nz < 0.36 ? ink.air2 : down ? ink.back : ink.air
  }, after: (pp) => inside(ink, look, k, pp) })
  paper.ball(chest, 0, 0, 0, bf, bl, bu)
  // Its shoulders: they run up into the head.
  paper.ball(chest, bf * 0.12, 0, bu * 0.8, bf * 0.56, bl * 0.72, bu * 0.34)
}

/** The fish, the weed and the bubbles: only where water is seen. */
function inside(ink: Ink, look: Look, k: Kin<Frog, Living>, p: Paper) {
  const { chest } = k.frames
  const { o: c, F, L, U: Up } = chest
  const o = k.o
  const at = (x: number, y: number, over = false, air = false) => {
    if (!p.mine(x, y)) return false
    const z = p.depth[(y + p.oy) * p.w + x + p.ox]
    const dx = x + 0.5 - c[0]
    const dy = y + 0.5 - c[1]
    const dz = z - c[2]
    lookIn(x + 0.5, y + 0.5, z, dx * F[0] + dy * F[1] + dz * F[2], dx * L[0] + dy * L[1] + dz * L[2], dx * Up[0] + dy * Up[1] + dz * Up[2])
    return see.what === 3 || (over && (see.what > 1 || see.what === 1 && air))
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
      for (let j = 0; j < high; j++) {
        const x = x0 + Math.round(Math.sin(j * 0.55) * 1.2 * b + lean * (j / high))
        if (at(x, y0 - j)) p.dot(x, y0 - j, j % 3 === 0 ? ink.weed1 : ink.weed)
        if (j % 3 === 1 && j > 1 && at(x + b, y0 - j)) p.dot(x + b, y0 - j, ink.weed1)
      }
    }
  }
  for (const b of o.bubble) {
    const x = X + Math.round(b.x * R[1])
    const y = Y + Math.round((R[2] - 2 - b.u) * CP)
    p.key(b.u)
    if (at(x, y)) p.dot(x, y, ink.glint)
  }
  const rows = look.fish
  const n = rows[0].length
  const fx = X + o.fpx - (n >> 1)
  const fy = Y + o.fpy - (rows.length >> 1) + 1
  const letters: Record<string, number> = { o: ink.fish, O: ink.fish1, t: ink.fish2, T: ink.fish2, K: ink.fishEye }
  const put: [number, number, number, number][] = []
  const small: typeof put = []
  // What lies before it: the leaf on the water and the marks on the skin.
  const over = new Set<number>()
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < n; i++) {
      const c = letters[rows[j][o.fway > 0 ? n - 1 - i : i]]
      if (c && at(fx + i, fy + j, true, o.splash > 0)) put.push([fx + i, fy + j, c, p.depthAt(fx + i, fy + j)])
    }
  // Legs and arms may hide it. When so little of it is left that nobody would know it for a fish, it is behind them. The
  // fish of the small one is two rows high: one row alone is a scratch. And as that one goes away from us its thighs meet:
  // what comes and goes between them would only flicker.
  const all = rows.join('').replace(/\./g, '').length
  const share = rows.length > 2 ? 0.45 : Math.sin(k.yaw) < -0.35 && k.speed > 5 ? 2 : 0.8
  p.atLast(() => {
    const free = put.filter(([x, y, , z]) => p.depthAt(x, y) === z && !over.has(y * 999 + x))
    let wide = 0
    for (let j = 0; j < rows.length; j++) {
      const xs = free.filter((a) => a[1] === fy + j).map((a) => a[0])
      if (xs.length) wide = Math.max(wide, Math.max(...xs) - Math.min(...xs) + 1)
    }
    if (wide < 4 || free.length < all * share) return
    for (const [x, y, c] of free) p.dot(x, y, c)
    for (const [x, y, c, z] of small) if (p.depthAt(x, y) === z && !over.has(y * 999 + x)) p.dot(x, y, c)
  })
  if (look.weed) {
    const x = X + Math.round(o.fry.x)
    const y = Y + Math.round(o.fry.y)
    p.key(x)
    p.key(y)
    const e = o.fway > 0 ? 1 : -1
    if (at(x, y, true) && at(x + 1, y, true) && at(x - 1, y, true)) {
      for (const [i, c] of [[e, ink.fishEye], [0, ink.fish1], [-e, ink.fish]]) small.push([x + i, y, c, p.depthAt(x + i, y)])
    }
  }
  // The leaf and its flower, on top of the water.
  const pad = look.pad
  const px = X + o.lpx - (pad[0].length >> 1)
  const py = Y + o.lpy - pad.length + 2
  p.key(o.lpx)
  p.key(o.lpy)
  const green: Record<string, number> = { A: ink.pad1, P: ink.pad, D: ink.pad2, W: ink.petal, w: ink.petal1, H: ink.heart }
  for (let j = 0; j < pad.length; j++)
    for (let i = 0; i < pad[j].length; i++) {
      const c = green[pad[j][i]]
      if (!c || !at(px + i, py + j, true, true)) continue
      p.dot(px + i, py + j, c)
      over.add((py + j) * 999 + px + i)
    }
  // Marks on its skin, one for each 12 mm of rain, and a long one where the counting begins. They lean with the frog, the
  // water does not.
  if (look.weed)
    for (const m of [0, 1, 2, 3])
      for (const side of [1, -1]) {
        let c = 0
        for (let i = 0; i < 6; i++) c = (mix(look.level[0], look.level[1], m / 3) + side * F[2] * LOW * R[0] * Math.sqrt(1 - c * c)) / look.build.belly[2] - 1
        // In a leap its belly is seen from below, and there the long one would only be in the way.
        if (Math.abs(c) > 0.9 || (!m && Up[1] > -0.6)) continue
        place(chest, side * R[0] * Math.sqrt(1 - c * c), 0, c * R[2], scratch)
        if (F[2] * side < 0.1) continue
        const x = Math.round(scratch[0] - 0.5)
        const y = Math.round(scratch[1] - 0.5)
        for (let i = m ? -2 : -4; i <= (m ? 2 : 4); i++) if (at(x + i, y, true, true)) (p.dot(x + i, y, ink.mark), over.add(y * 999 + x + i))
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

/** Darker rings and spots, like the bottom of a brook: places on a ball of radius 1 (forward, across, up) and how big. */
const CAPE = [[-0.5, 0.05, 0.8, 0.2], [-0.62, -0.42, 0.62, 0.15], [-0.5, 0.5, 0.68, 0.17], [-0.1, -0.5, 0.9, 0.16], [0, 0.55, 0.85, 0.13]] as const
const CROWN = [[-0.86, 0.12, 0.55, 0.24], [-0.7, -0.5, 0.35, 0.18], [-0.75, 0.62, 0.2, 0.17], [-0.95, -0.2, 0.05, 0.15], [-0.25, -0.1, 1, 0.2]] as const
const blot = (list: readonly (readonly [number, number, number, number])[], f: number, l: number, u: number) => {
  for (const [a, b, c, r] of list) {
    const d = sq(f - a) + sq(l - b) + sq(u - c)
    if (d < r * r) return 1
  }
  return 0
}

function face(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, hz: number, away: boolean) {
  const { head } = k.frames
  const o = k.o
  const [hf, hl, hu] = look.head
  const [ef, el, eu, er] = look.bump
  const sink = Math.round(clamp(k.p.eyes.x, 0, 1) * 8) / 8
  const puff = Math.round(o.puff * 4) / 4
  const mood = k.face.mouth
  const { size } = look.build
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
  // The bag of air it sings with: a pale round balloon under its chin.
  const sac = (Math.round(o.sac * 6) / 6) * look.sac
  if (sac > 0) {
    paper.part({ z: hz - 0.5, ramp: ink.mint, bias: 0.3, shade: 2 })
    paper.ball(head, hf * 0.62, 0, -hu * 0.55 - sac * 0.72, sac, sac * 1.35, sac)
  }
  const calm = size > 0.8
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
    } else if (calm && s.f < hf * 0.1) s.t -= blot(CROWN, s.f / hf, s.l / hl, s.u / hu) * 0.24
  }, after: (p) => features(ink, look, k, p, away, bend, gape, round, dew) })
  paper.ball(head, 0, 0, 0, hf, hl + puff * 0.8, hu)
  paper.ball(head, hf * 0.42, 0, -hu * 0.2, hf * 0.78, hl * 0.74, hu * 0.7)
  paper.ball(head, hf * 0.18, 0, -hu * (0.5 + 0.06 * throat), hf * 0.72, hl * 0.78, hu * (0.5 + 0.1 * throat + 0.12 * puff))
  for (const side of [-1, 1]) paper.ball(o.brow, ef, el * side, eu - sink * er * 0.55, er, er, er)
}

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
  // The mouth: one wide line round the front of its head.
  if (!away) {
    const wide = look.mouth[2] * (k.face.mouth === 'o' ? 0 : k.face.mouth === 'flat' ? 0.6 : 1)
    let x0 = 999
    let y0 = 0
    for (let i = -24; i <= 24; i++) {
      const a = (i / 24) * wide
      if (gape > 0 && Math.abs(a) < round * 0.96) {
        x0 = 999
        continue
      }
      if (at(a, lips(look, bend, a), 1.02) < 0.16) {
        x0 = 999
        continue
      }
      const x = Math.round(scratch[0] - 0.5)
      const y = Math.round(scratch[1] - 0.5)
      if (x0 === 999) p.mine(x, y) && p.dot(x, y, ink.mouth)
      else if (Math.abs(x - x0) + Math.abs(y - y0) > 1 || Math.abs(x - x0) === 1) p.streak(x0, y0, x, y, (a, b) => p.mine(a, b) && p.dot(a, b, ink.mouth))
      else if (Math.abs(y - y0) !== 1) continue
      else p.mine(x, y) && p.dot(x, y, ink.mouth)
      x0 = x
      y0 = y
    }
    // Two small nostrils.
    const gap = 0.13 + 0.02 / size
    for (const s of [-1, 1]) if (at(gap * s, hu * 0.24) > 0.25) p.mine(Math.round(scratch[0] - 0.5), Math.round(scratch[1] - 0.5)) && p.dot(Math.round(scratch[0] - 0.5), Math.round(scratch[1] - 0.5), ink.mouth)
  }
  if (!away) {
    // Warm cheeks over the corners of its mouth.
    const w = size > 1.2 ? 4 : size > 0.8 ? 3 : 2
    const h = size > 0.8 ? 2 : 1
    for (const s of [-1, 1]) {
      const a = 0.86 * s
      if (at(a, lips(look, bend, a) + 1.6 * size + 0.5) < 0.3) continue
      const x = Math.round(scratch[0] - w / 2)
      const y = Math.round(scratch[1] - h / 2)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.mine(x + i, y + j) && p.dot(x + i, y + j, ink.blush)
    }
  }
  eyes(p, k, o.brow, { ...spec, at: [af, al, au - sink * look.bump[3] * 0.55], out: look.eye.out + 0.55 * smooth((Math.abs(head.F[0]) - 0.6) / 0.35), w: look.eye.w, h: look.eye.h }, o.seen)
  // The round skin it hears with, behind each eye.
  for (const s of [-1, 1]) {
    if (at(1.75 * s, hu * 0.3) < 0.5 || size < 0.8) continue
    const x = Math.round(scratch[0] - 1)
    const y = Math.round(scratch[1] - 1)
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.mine(x + a, y + b) && p.dot(x + a, y + b, a + b ? p.pal.of(ink.skin, 2) : p.pal.of(ink.skin, 4))
  }
  // Drops that are really there on a morning with dew.
  if (dew) {
    for (let i = 0; i < Math.min(dew, BEADS.length); i++) {
      const [a, u] = BEADS[i]
      const c = Math.sqrt(1 - u * u)
      place(head, Math.cos(a) * hf * c, Math.sin(a) * hl * c, u * hu, scratch)
      if (Math.cos(a) * c * head.F[2] + Math.sin(a) * c * head.L[2] + u * head.U[2] < 0.2) continue
      const x = Math.round(scratch[0] - 0.5)
      const y = Math.round(scratch[1] - 0.5)
      if (o.seen.some((e) => x >= e.x - 2 && x <= e.x + e.w && y >= e.y - 2 && y <= e.y + e.h)) continue
      for (const [dx, dy, c] of [[0, 0, ink.dew], [1, 0, ink.dew], [0, 1, size > 1.2 ? ink.dew : ink.dew1], [1, 1, size > 1.2 ? ink.glint : ink.dew1], [0, 2, ink.dew1], [1, 2, ink.dew1]].slice(0, size > 1.2 ? 6 : 4)) p.mine(x + dx, y + dy) && p.dot(x + dx, y + dy, c)
    }
  }
}
/** Where on its head: radians round from the front, and how high. */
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
  if (o.jet >= 0) fountain(ink, look, k, paper, z)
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
/** Where a drop of the fountain is `age` seconds after it left: across and up, px. */
const RISE = 31
const noise = (i: number) => {
  const v = Math.sin(i * 127.1 + 3.7) * 43758.5453
  return v - Math.floor(v)
}
/**
 * It squirts the water of its belly up in the air, and the water falls back on it: up and down again, as water goes.
 *
 * If the Sun stands behind the one who looks, the drops send its light back in colours. This is the true bow: it stands
 * round the place where the shadow of the looker's head falls, and each colour has its own angle from there (violet 40.4
 * degrees, red 42.4, outside). It is drawn a little wider than that, or there would be no room for its colours. The one who looks is
 * a child that stands half a metre before the fountain, with its back to the Sun, and has found the height from which
 * the bow stands in the drops. That is why it is as small as a hoop. It is there only as long as we look the same way as that child, more or less, and
 * not with a Sun so high that the child would have to look down on it.
 */
function fountain(ink: Ink, look: Look, k: Kin<Frog, Living>, paper: Paper, z: number) {
  const { head } = k.frames
  const o = k.o
  const { size } = look.build
  const T = o.jet
  const on = T - o.jetEnd
  const high = RISE * mix(0.75, 1.15, clamp((size - 0.6) / 0.8, 0, 1))
  const vu = Math.sqrt(2 * 588.6 * high)
  place(head, look.head[0], 0, look.mouth[0] - 0.5, o.r)
  const x0 = Math.round(o.r[0]) - 1
  const y0 = Math.round(o.r[1])
  paper.key(Math.round(T * 60))
  paper.key(x0)
  paper.key(y0)
  const { sun } = k.sense
  const wind = k.sense.wind(1).x * GUST * 0.05
  // How far the Sun is from behind us, and how high.
  const turn = wrap(((sun.bearing - 180) * Math.PI) / 180)
  const e = (sun.height * Math.PI) / 180
  const bow = Math.abs(turn) < 0.96 && sun.height > 1 && sun.height < 52 && sun.lit > 0.3 && sun.beam > 120
  paper.key(bow ? sun.bearing + sun.height * 400 : 0)
  // Seen from behind it, the water rises on the far side of its head.
  if (head.F[2] < 0) z = head.o[2] - 60
  paper.part({ z, ramp: ink.mist, after: (p) => {
    const many = Math.round(52 * size)
    const life = (2 * vu) / 588.6 + 0.09
    if (bow) {
      // Fine mist hangs round the fountain, in a sheet across the light. It is seen only where it is coloured.
      const D = EYE * mix(0.62, 1, clamp((size - 0.6) / 0.8, 0, 1))
      const thick = clamp(on * 1.6, 0, 1) * clamp(1 - o.jetEnd * 1.6, 0, 1)
      const crown = Math.max(TOP, y0 - high * 1.12 * CP)
      // From the eye the crown of the bow stands so much higher than level.
      const eye = crown + D * Math.tan(OUTER - e) * CP
      const across = Math.cos(turn)
      const aslant = Math.sin(turn) * SP
      const r = Math.ceil(D * 1.1)
      for (let y = Math.floor(crown); y <= crown + r * 1.4; y++)
        for (let x = x0 - r; x <= x0 + r; x++) {
          const wide = (x + 0.5 - x0) / across
          const up = (eye - y - 0.5 - wide * aslant) / CP
          const n = Math.hypot(wide, up, D)
          const a = Math.acos(clamp((D * Math.cos(e) - up * Math.sin(e)) / n, -1, 1))
          const c = Math.floor(((a - OUTER) / BAND + 1) * ink.bow.length)
          if (c < 0 || c >= ink.bow.length) continue
          // How far round from its crown: the mist is thinner at its feet.
          const round = Math.abs(Math.atan2(wide, up * Math.cos(e) + D * Math.sin(e)))
          if (noise(x * 31 + y * 17 + Math.floor(T * 12) * 7) < 0.95 * thick * clamp((1.25 - round) * 3, 0, 1)) p.dot(x, y, ink.bow[c], true, z - 1)
        }
    }
    // The jet itself is whole as far as it is fast.
    if (o.jetEnd === 0 && T > 0.32)
      for (let j = 0; j < high * 0.62 * CP; j++) {
        const w = size > 0.8 ? 2 : 1
        for (let i = 0; i < w; i++) p.dot(x0 + i, y0 - j, (j + Math.floor(T * 60) + i) % 4 === 0 ? ink.under : ink.drop, true, z)
        p.dot(x0 + w, y0 - j, ink.drop1, true, z)
      }
    for (let i = 0; i < many; i++) {
      const born = T - ((T * 1 + i * 0.6180339) % life)
      // A little cough before it runs.
      if (born < 0 || born > on || (born > 0.16 && born < 0.3)) continue
      const t = T - born
      const h = noise(i + Math.round(born * 40))
      const far = (h - 0.5) * (born < 0.16 ? 20 : 38) * size
      const x = Math.round(x0 + far * t + wind * t * t * 14)
      const up = vu * (born < 0.16 ? 0.55 : 0.86 + 0.14 * noise(i * 3 + 1)) * t - 294.3 * t * t
      if (up < -7 * size) continue
      const y = Math.round(y0 - up * CP + (noise(i * 7) - 0.5) * far * t * 0.5)
      p.dot(x, y, ink.drop, true, z)
      if (t < 0.1 || size > 0.8) p.dot(x, y + 1, i % 3 ? ink.drop1 : ink.drop, true, z)
      if (size > 1.2 && i % 2) p.dot(x + 1, y + 1, ink.drop1, true, z)
    }
  } })
}
/** How far from the fountain the eye is that sees the bow, px: half a metre. */
const EYE = 31
/** Where the red of the bow ends, and how wide it is drawn, radians from the shadow of the eye. */
const OUTER = (42.6 * Math.PI) / 180
const BAND = (7.4 * Math.PI) / 180
/** The upper rim of the picture. */
const TOP = -84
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
  reading: 'The water in its belly stands as high as the rain of the last seven days, and higher if it has just sat in the river.',
  late: [
    'Lean the frog and the water does not lean. A still surface is level wherever it is.',
    'When the frog stops, its water goes on for a moment. A big bowl swings more slowly than a small one: compare Plipkin and Brimbelly.',
    'The lowest water always stays, for the fish. Rain is counted from the long mark up on Brimbelly, and each mark is 12 millimetres. Rain that fell eight days ago is not counted any more, so the water can also go down in one night.',
    'Frogs do not drink with their mouths. They sit in the wet, and the water goes in through the skin of the belly and the thighs.',
    'When it is glad it squirts a fountain, and the water comes down on it again. All the water on Earth goes round like that: up into the air, and back as rain.',
    'Look at its fountain in the middle of the morning or of the afternoon, with the Sun behind you. Each drop sends back one colour, and together they are a rainbow.',
    'On some mornings beads stand on its skin. Nobody poured them. In the night the air cooled and let go of its water: that is dew.',
    'On cold or damp mornings its breath makes a small cloud. A real frog is only as warm as the air, so its breath makes none.',
    'There are real frogs with a belly you can see through. They have no fish in them. This fish lives there, and comes to look at you.',
  ],
  design,
}
