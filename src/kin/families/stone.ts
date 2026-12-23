/**
 * Rocks: a furry digger that carries a hill of rock beds. Cobblet, and grown, Boulderby.
 *
 * What it shows:
 *  - Its shell is its own diary (src/kin/beds.ts): the oldest bed at the bottom, each new one on top, each made of what
 *    the weather of its week really brought. Hard beds stand as cliffs and soft ones are worn back to slopes, as in any
 *    real hill, so the plain outline goes up in steps. One crack cuts every bed that was there when the shell slipped,
 *    and none that was laid later.
 *  - What lies loose on its back is what the next bed would be made of today: read from the rain of the last seven days.
 *  - The shell is as warm as the rocks of the valley are, by the same numbers and the same law (`shellHeat` and `stepShell`
 *    of src/kin/touch.ts): it takes long to warm and long to cool. At dusk, when rock is warmer than the air, a moth comes
 *    and sits on it. A river cools it as far as it stands in it. Dew and rain darken it until it dries; on a freezing
 *    morning dew settles as white frost on the ledges.
 *  - Water has left crystals in the crack. They grow larger as it grows up, and it only opens the crack when it is glad.
 *
 * Its cap is a chip of its own two oldest rocks: a flat slab of the first bed, with corners of the granite under it. It is
 * cracked as well, and what lies beyond the cracks has slipped down.
 */
import { CP, DT, SP, clamp, follow, mix, ramp01, roll, s0, type S } from '../math'
import { ROOM, bedOf, type BedKind, type StoneBed, type StoneOwn } from '../beds'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { Hill, lay, type Bit, type Block } from '../rock'
import { frame } from '../body'
import { FORES, SIDES, shell as shellPlan, type Shell, type ShellBuild } from '../plans/shell'
import { GUST, place } from '../strand'
import { aroundOf } from '../sense'
import { shellHeat, stepShell } from '../touch'
import { stepHeat, type HeatBody, type Lie } from '../../physics/bodyheat'
import { waterK } from '../../physics/surface'
import type { Design, Family, Kin, Plan, Stage } from '../types'

const colours = () => {
  const p = new Palette()
  return {
    p,
    fur: p.ramp('#301b1e', '#623f35', '#8f5f48', '#b98560', '#dcb084', '#f3d8ae'),
    muzzle: p.ramp('#44302c', '#a3836a', '#c9a88a', '#e6cfb0', '#f6e8cf', '#fdf4e2'),
    paw: p.ramp('#2a181c', '#4e322f', '#73503f', '#966b50', '#bb8f69', '#d9b48c'),
    rock: {
      floor: p.ramp('#292330', '#50475c', '#756b80', '#988d9f', '#bcb1be', '#dad2d8'),
      red: p.ramp('#38161a', '#762d28', '#a54633', '#cb6847', '#e69468', '#f3bc90'),
      sand: p.ramp('#3e260c', '#875822', '#bd8430', '#e2ae4c', '#f5cf78', '#fde6a6'),
      lime: p.ramp('#3c302c', '#8c7c6c', '#b8a88e', '#ddceac', '#f1e5c8', '#fbf4e0'),
      mud: p.ramp('#15252e', '#294856', '#3c6873', '#568a8f', '#80aca9', '#adcabf'),
      leaf: p.ramp('#1d1417', '#372724', '#50392f', '#6c5141', '#8c705a', '#ae947a'),
    } satisfies Record<BedKind, number>,
    frost: p.ramp('#4a5a70', '#8aa2b8', '#b4cada', '#d8e8f0', '#f0f8fc', '#ffffff'),
    grass: p.ramp('#1b4a34', '#2c7a3c', '#3f8f3c', '#5cae42', '#88cc50', '#bce878'),
    crystal: p.ramp('#2a1848', '#573a94', '#8a62cc', '#b890f0', '#dfc8ff', '#ffffff'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#5a3a98'),
    glow2: p.color('#b48cf4', 0.35),
    white: p.color('#ead9c4'),
    blush: p.color('#f08a70'),
    mouth: p.color('#7c4440'),
    dark: p.color('#5a2834'),
    tongue: p.color('#f08078'),
    nose: p.color('#4a2f3a'),
    noseHi: p.color('#9a7684'),
    noseLo: p.color('#33202a'),
    claw: p.color('#f6e6c8'),
    ear: p.color('#d98a78'),
    coil: p.ramp('#3a2320', '#5e3a30', '#84543e', '#ab7450', '#cf9a68', '#ecc48e'),
    moth: p.color('#f08aa4'),
    mothLow: p.color('#c04e78'),
    mothBody: p.color('#5c5a2c'),
    petal: p.color('#fff6ec'),
    heart: p.color('#ffc53c'),
  }
}
type Ink = ReturnType<typeof colours>

interface Look {
  build: ShellBuild
  size: { w: number; h: number }
  /** The shell: half its length and width at the rim, how much of a full bed its beds are, how far in it may close, and how high it is. */
  a: number
  b: number
  thick: number
  least: number
  high: number
  /** How far the slope of a soft bed goes in, px. */
  step: number
  /** How far it slipped, and where the crack is. */
  slip: number
  crack: number
  /** How far the crack opens when it is glad, half, px. */
  gape: number
  /** How thick what lies loose on top is, px. */
  loose: number
  head: [number, number, number]
  muzzle: [number, number, number, number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  cap: { f: number; u: number; rf: number; rl: number; t: number }
  ear: { f: number; l: number; u: number; r: number }
  paw: [number, number]
  leg: number
  tail: [number, number]
  /** Grass on top: 0 none, 1 a sprig, 2 a small meadow with one flower. */
  turf: number
  /** Its diary, if it has none of its own yet. */
  own: StoneOwn
}

const DIARY: StoneBed[] = [{ kind: 'red' }, { kind: 'lime', buried: 'shell' }, { kind: 'mud' }, { kind: 'sand' }, { kind: 'leaf' }]

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      rise: 4.4, sit: 3, lie: 1.4, run: 3.4, hipF: 5.6, hipL: 5.4, chest: 5, headF: 6, headU: 3.6, inF: -5.5, inU: 1.6, napF: 7.4, napU: 3.4, digF: 8, digU: -0.5,
      stride: 0.75, trotAt: 32, bored: 11,
    },
    size: { w: 32, h: 28 },
    a: 10, b: 9, thick: 0.8, least: 4.6, high: 21, step: 2.2, slip: 0, crack: -1, gape: 0, loose: 1.2,
    head: [6.2, 7.2, 5.8], muzzle: [4.4, 0, -2.4, 3.2, 4.8, 2.8],
    eye: { at: [5, 3.9, 1.3], out: 0.6, w: 4, h: 6 },
    cap: { f: -0.4, u: 4.3, rf: 4.8, rl: 5.4, t: 4.4 },
    ear: { f: -2, l: 7.4, u: 3.6, r: 2.2 },
    paw: [2.4, 1.5], leg: 2.2, tail: [4, 1.7], turf: 0,
    own: { beds: DIARY.slice(0, 3) },
  },
  young: {
    build: {
      rise: 7.4, sit: 5.2, lie: 2.2, run: 5, hipF: 9, hipL: 8.6, chest: 8, headF: 8.6, headU: 4.4, inF: -9.5, inU: 1.8, napF: 9.6, napU: 4.8, digF: 12, digU: -1.4,
      stride: 1, trotAt: 44, bored: 12,
    },
    size: { w: 47, h: 38 },
    a: 15.4, b: 13.2, thick: 0.9, least: 5.4, high: 32, step: 3, slip: 3.4, crack: -4.6, gape: 2.8, loose: 1.8,
    head: [8.2, 9.4, 7.6], muzzle: [5.9, 0, -3.3, 4.3, 6.4, 3.7],
    eye: { at: [6.6, 5.1, 1.5], out: 0.6, w: 5, h: 7 },
    cap: { f: -0.4, u: 5.4, rf: 6.4, rl: 7.2, t: 6 },
    ear: { f: -2.6, l: 10.2, u: 4.6, r: 3 },
    paw: [3.4, 2], leg: 3.1, tail: [5, 2.4], turf: 1,
    own: { beds: DIARY.slice(0, 4), slip: 4 },
  },
  grown: {
    build: {
      rise: 9.4, sit: 6.6, lie: 3, run: 7, hipF: 11.6, hipL: 11.4, chest: 10, headF: 9, headU: 5.8, inF: -13, inU: 2, napF: 11.6, napU: 6, digF: 14, digU: -2.4,
      stride: 1.35, trotAt: 50, bored: 14,
    },
    size: { w: 56, h: 53 },
    a: 18.6, b: 16.8, thick: 0.96, least: 6, high: 42, step: 3.4, slip: 3.9, crack: -5, gape: 5.2, loose: 2,
    head: [10, 11.4, 9.2], muzzle: [7, 0, -4.2, 5.2, 7.8, 4.6],
    eye: { at: [8, 6.1, 1.9], out: 0.6, w: 6, h: 8 },
    cap: { f: -0.4, u: 6.6, rf: 7.8, rl: 8.8, t: 7.6 },
    ear: { f: -3.2, l: 12.4, u: 5.8, r: 3.7 },
    paw: [4.4, 2.5], leg: 4, tail: [5.4, 3], turf: 2,
    own: { beds: DIARY.slice(0, 5), slip: 4 },
  },
}

/** How thick a bed is, px, and whether it is hard (a cliff that stands out) or soft (worn back to a slope), and how far that leans. */
const BEDS: Record<BedKind, { t: number; hard: boolean; lean: number }> = {
  floor: { t: 5, hard: true, lean: 0 }, red: { t: 4.6, hard: false, lean: 1 }, lime: { t: 6.6, hard: true, lean: 0 }, mud: { t: 4.8, hard: false, lean: 1 }, sand: { t: 4.8, hard: true, lean: 0 }, leaf: { t: 4, hard: false, lean: 0.45 },
}

/** One piece of one bed: on one side of the crack or whole. */
interface Piece extends Block {
  kind: BedKind
  /** 1 before the crack, -1 behind it, 0 whole. */
  side: number
  /** It only fills the step on the low side, so no line is drawn between it and the bed above, which is the same. */
  fill: boolean
  buried?: StoneBed['buried']
  /** Nothing lies on it but what is loose. */
  top: boolean
  /** The bed over it stands out farther, and shades it. */
  under: boolean
  hard: boolean
  seed: number
  /** Half its length and width at half its height, and how far back its middle is. */
  rf: number
  rl: number
  back: number
}

const hash = (a: number, b: number) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const CORNERS = 10
/** The f of the crack at height u: it leans, so that the side that slipped down lies over it, as in the hills. */
const crackAt = (look: Look, u: number) => look.crack + 0.19 * (u - 8)

/**
 * Where the corners of a bed are, `less` px in from the rim and at a height, seen from above. Rock breaks at corners, and
 * each bed at corners of its own. The front of the hill goes up in stairs, its back is steep.
 */
function corners(look: Look, seed: number, u: number, less: number): Float64Array {
  const out = new Float64Array(CORNERS * 2)
  for (let i = 0; i < CORNERS; i++) {
    const a = ((i + 0.5 + (hash(i, seed + 40) - 0.5) * 0.5) / CORNERS) * Math.PI * 2
    const c = 1.02 + (hash(i, seed + 7) - 0.5) * 0.09
    out[i * 2] = Math.cos(a) * (look.a - less) * c + backAt(look, u)
    out[i * 2 + 1] = Math.sin(a) * (look.b - less) * c
  }
  return out
}
/** How far back the middle of the hill is at a height. */
const backAt = (look: Look, u: number) => -(u / look.high) * look.a * 0.2

/**
 * How far in from the rim each bed begins and ends. A hard bed stands as a cliff, with a narrow ledge if another cliff is on
 * it. A soft one is worn back to a slope, and the cliff over it hangs out by a little. It only depends on what lies below.
 */
function insets(look: Look, list: readonly StoneBed[]): [number, number][] {
  const most = look.b - look.least
  let d = 0
  return list.map((bed, i) => {
    const { hard, lean } = BEDS[bed.kind]
    if (hard) {
      if (i && BEDS[list[i - 1].kind].hard) d += look.step * 0.6
      d = Math.min(d, most)
      return [d, d + 0.2]
    }
    const from = d + look.step * 0.76 * lean
    d = Math.min(d + look.step * lean, most)
    return [Math.min(from, d + 0.6), d + 0.6]
  })
}

/** What is left of a block on one side of the crack. */
function half(look: Look, foot: Float64Array, at: Float64Array, u0: number, u1: number, side: number): [Float64Array, Float64Array] {
  if (!side) return [foot, at]
  const c0 = crackAt(look, u0)
  const c1 = crackAt(look, u1)
  const a: number[] = []
  const b: number[] = []
  const mid = (i: number) => (foot[i * 2] + at[i * 2] - c0 - c1) * side
  for (let i = 0; i < CORNERS; i++) {
    const p = (i + CORNERS - 1) % CORNERS
    const was = mid(p)
    const is = mid(i)
    if (was >= 0 !== is >= 0) {
      const t = was / (was - is)
      a.push(c0, mix(foot[p * 2 + 1], foot[i * 2 + 1], t))
      b.push(c1, mix(at[p * 2 + 1], at[i * 2 + 1], t))
    }
    if (is >= 0) {
      a.push(side > 0 ? Math.max(c0, foot[i * 2]) : Math.min(c0, foot[i * 2]), foot[i * 2 + 1])
      b.push(side > 0 ? Math.max(c1, at[i * 2]) : Math.min(c1, at[i * 2]), at[i * 2 + 1])
    }
  }
  return [Float64Array.from(a), Float64Array.from(b)]
}

function pieces(look: Look, own: StoneOwn, room: number): Piece[] {
  const list: StoneBed[] = [{ kind: 'floor' }, ...own.beds.slice(0, room)]
  const cut = look.slip > 0 && own.slip ? Math.min(own.slip, own.beds.length) + 1 : 0
  const ins = insets(look, list)
  const out: Piece[] = []
  let u = 0
  const add = (bed: StoneBed, i: number, u0: number, u1: number, side: number, fill = false) => {
    const { hard } = BEDS[bed.kind]
    const next = list[i + 1]
    // How high it was when it was laid: a piece that has slipped keeps its shape.
    const up = side < 0 ? look.slip : 0
    const [d0, d1] = ins[i]
    const [foot, at] = half(look, corners(look, i, u0 + up, d0), corners(look, i, u1 + up, d1), u0, u1, side)
    const d = (d0 + d1) / 2
    out.push({ kind: bed.kind, u0, u1, foot, at, n: at.length / 2, side, fill, hard, buried: bed.buried, top: i === list.length - 1 && !fill, under: !hard && !!next && BEDS[next.kind].hard, seed: i, rf: look.a - d, rl: look.b - d, back: backAt(look, (u0 + u1) / 2 + up) })
  }
  list.forEach((bed, i) => {
    const t = BEDS[bed.kind].t * look.thick
    if (i < cut) {
      add(bed, i, u, u + t, -1)
      // The side that stands higher shows more of the old floor.
      add(bed, i, i ? u + look.slip : 0, u + t + look.slip, 1)
    } else {
      // The first bed after the slip fills the step first, and then lies level over both sides.
      if (i === cut && cut) {
        add(bed, i, u, u + look.slip, -1, true)
        u += look.slip
      }
      add(bed, i, u, u + t, 0)
    }
    u += t
  })
  return out
}

/** The pieces of the shell of this stage with this diary, from the oldest up; for the tests and the field book. */
export const shellOf = (stage: Stage, own: StoneOwn = LOOKS[stage].own): Piece[] => pieces(LOOKS[stage], own, ROOM[stage])

/** What lies loose on a highest piece: a thin heap that runs out to its edge. */
function cover(look: Look, r: Piece): Block {
  const foot = r.at.slice()
  const at = r.at.slice()
  const cut = r.side ? crackAt(look, r.u1) : 0
  for (let i = 0; i < r.n; i++) {
    // At the crack it breaks off with the bed that it lies on.
    if (r.side && Math.abs(at[i * 2] - cut) < 0.01) {
      at[i * 2 + 1] *= 0.92
      continue
    }
    at[i * 2] = r.back + (at[i * 2] - r.back) * 0.88
    at[i * 2 + 1] *= 0.88
    foot[i * 2] = r.back + (foot[i * 2] - r.back) * 0.97
    foot[i * 2 + 1] *= 0.97
  }
  return { u0: r.u1, u1: r.u1 + look.loose, foot, at, n: r.n }
}

/** How much rock each of them carries in the open, m^2. */
const BARE: Record<Stage, number> = { small: 0.02, young: 0.045, grown: 0.08 }
/** How much warmer than the air the rock is for a moth to come, C, and how little of that is enough for it to stay. */
const LURE = 1.3
const STAY = 0.9

interface Grain {
  x: number
  y: number
  h: number
  vx: number
  vy: number
  vh: number
  t: number
  kind: number
}
interface Living {
  heat: HeatBody
  /** The same crust once more, only for the water that lies on it: its warmth is always that of `heat`. */
  skin: HeatBody
  lie: Lie
  /** Seconds that its highest bed still rattles after a thump. */
  rattle: number
  /** Loose on its back: what this week brought. */
  loose: BedKind
  /** Wet rock is darker; frost is white. Both 0 to 1. */
  wet: number
  frost: number
  beat: number
  grains: Grain[]
  /** The flower and the grass lean with the wind, px. */
  lean: S
  tail: S
  seen: Seen[]
  /** How far the crack stands open, 0 to 1. */
  gape: S
  /** The moth that likes warm rock: how near it is, 0 away to 1 sitting. */
  moth: number
  q: Float64Array
  hill: Frame
  capF: Frame
}

const step = (look: Look) => (k: Kin<Shell, Living>) => {
  const o = k.o
  const { sense, p } = k
  const still = k.intent.still
  // ---- warmth, dew and frost of the rock ----
  o.beat++
  if (o.beat % 6 === 0) {
    const minutes = DT * 6 * sense.rate
    warmth(k, minutes)
    // Rain, dew and the drying of both go by what is round the shell. How warm it is itself is known already.
    o.skin.t[0] = o.heat.t[0]
    stepHeat(o.skin, aroundOf(sense, 0.4), o.lie, minutes)
    const film = (o.heat.film[0] = o.skin.film[0])
    const cold = o.heat.t[0] < 0
    const soak = k.intent.soak ?? 0
    o.wet = cold ? 0 : Math.max(ramp01(film, 0.01, 0.12), soak)
    o.frost = cold ? ramp01(film, 0.004, 0.05) : 0
  }
  o.loose = bedOf(sense)
  // ---- what grows on it, and its tail ----
  const w = sense.wind(0.7)
  follow(o.lean, still ? clamp(w.x * 0.5, -3, 3) : clamp((w.x * GUST - k.vx) * 0.02 + Math.sin(k.t * 5 + k.seed) * Math.min(0.5, Math.abs(w.x) * 0.06), -3.4, 3.4), 13, still ? 1 : 0.35)
  follow(o.tail, p.wag, 20, still ? 1 : 0.6)
  // ---- its crack, and who comes to the warm rock ----
  follow(o.gape, p.gape, 13, still ? 1 : 0.5)
  if (still && Math.abs(p.gape - o.gape.x) < 0.02) o.gape = { x: p.gape, v: 0 }
  const warm = warmer(k) > (o.moth > 0.5 ? STAY : LURE) && o.wet < 0.4 && sense.sun.day < 0.75 && sense.airC > 6
  o.moth = still ? (warm ? 1 : 0) : clamp(o.moth + (warm && k.speed < 6 && !k.air && k.act !== 'glad' && k.act !== 'shake' && p.thump < 2 ? DT / 3.2 : -DT / 1.1), 0, 1)
  o.rattle = p.thump > 0 && !still ? RATTLES : Math.max(0, o.rattle - DT)
  // ---- grains and dust ----
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const kind = INKS.indexOf(o.loose)
  const top = look.high * 0.76
  const throwUp = (n: number, up: number, wide: number, high: number, col: number, r: number) => {
    for (let i = 0; i < n && o.grains.length < 26; i++) {
      const a = roll(k.dice) * 6.283
      const d = r * (0.5 + 0.5 * roll(k.dice))
      o.grains.push({ x: k.x + Math.cos(a) * d, y: k.y + Math.sin(a) * d * SP, h: high, vx: Math.cos(a) * wide * (0.4 + roll(k.dice)), vy: Math.sin(a) * wide * SP * (0.4 + roll(k.dice)), vh: up * (0.5 + roll(k.dice)), t: 0.35 + 0.3 * roll(k.dice), kind: col })
    }
  }
  if (!still) {
    if (p.thump >= 2) throwUp(14, 120, 46, top, kind, look.a * 0.4)
    else if (p.thump > 0) throwUp(8, 26, 60, 0.5, 6, look.a * 0.95)
    // Asleep, it blows a little dust away with each breath.
    if (k.act === 'sleep' && p.nap.x > 0.9 && k.breath > 0.52 && k.breath < 0.72 && o.beat % 5 === 0) {
      const f = look.a + look.head[0]
      o.grains.push({ x: k.x + f * c, y: k.y + f * s * SP + 1, h: 1, vx: c * (18 + 10 * roll(k.dice)), vy: 0, vh: 14 + 10 * roll(k.dice), t: 0.45, kind: 6 })
    }
    if (p.digs && o.beat % 7 === 0) {
      const l = p.digs * look.build.hipL
      const f = look.build.hipF + 3
      o.grains.push({ x: k.x + f * c - l * s, y: k.y + (f * s + l * c) * SP, h: 1, vx: -c * 60 + (roll(k.dice) - 0.5) * 30, vy: -s * 60 * SP + (roll(k.dice) - 0.5) * 20, vh: 70 + 50 * roll(k.dice), t: 0.5, kind: 6 })
    }
  }
  for (let i = o.grains.length - 1; i >= 0; i--) {
    const g = o.grains[i]
    g.vh -= 420 * DT
    g.x += g.vx * DT
    g.y += g.vy * DT
    g.h += g.vh * DT
    g.t -= DT
    if (g.h < 0) {
      g.h = 0
      g.vh = 0
      g.vx *= 0.8
      g.vy *= 0.8
    }
    if (g.t <= 0) o.grains.splice(i, 1)
  }
}
const INKS: BedKind[] = ['floor', 'red', 'sand', 'lime', 'mud', 'leaf']
/** How much warmer the outside of its shell is than the air, C. */
const warmer = (k: Kin<Shell, Living>) => k.o.heat.t[0] - k.sense.airC
/** How long a bed rattles, s. */
const RATTLES = 0.28

/** The shell goes along with the rocks of the valley; as far as it stands in the river, the river has it. */
function warmth(k: Kin<Shell, Living>, minutes: number) {
  const { heat } = k.o
  const { sense } = k
  if (k.intent.settle && !k.placing) {
    // A portrait: it has been here for a long time.
    heat.t[0] = sense.ground.rockC
    return
  }
  const under = clamp((k.wade - Math.max(0, k.p.rise.x)) / k.design.size.h, 0, 1)
  stepShell(heat, sense, minutes * (1 - under))
  if (!under) return
  const { holds, skin } = heat.plan.parts[0]
  const { flow, tempC } = sense.water
  const watts = waterK(Math.hypot(flow.x, flow.y)) * skin * under
  const to = (tempC - heat.t[0]) * -Math.expm1((-watts * minutes * 60) / holds)
  heat.t[0] += to
  heat.flows.water += to * holds
}

/** Where grass has taken root on the highest bed: on the back of it. In front lies what this week brought, where it can be read. */
const grows = (f: number, l: number) => Math.sin(f * 0.34 + 2.4) + Math.sin(l * 0.4 + 0.8) * 0.8 > 0.1 + 0.2 * Math.max(0, f + 2)

/**
 * The shell as it is drawn: seen a little more from the side than the ground is. Seen from as high as the ground, the
 * ledge of each bed would fill the step over it, and the outline would show no beds.
 */
const LOW = 0.52
function lower(from: Frame, to: Frame): Frame {
  to.o = from.o
  for (const d of ['F', 'L', 'U'] as const) {
    const [x, y, z] = from[d]
    to[d][0] = x
    to[d][1] = y - (1 - LOW) * SP * (y * SP + z * CP)
    to[d][2] = z
  }
  return to
}

/** The grain of each kind of rock: joints, bedding lines, crystals. `q`: px round the shell, so it turns with it. */
function grain(kind: BedKind, q: number, row: number, deep: number): number {
  switch (kind) {
    case 'floor': {
      // Granite: crystals of three colours, packed, and wide joints.
      if (((q % 13) + 13) % 13 === 0) return -0.3
      const h = hash(q >> 1, row >> 1)
      return h < 0.16 ? 0.24 : h > 0.8 ? -0.24 : 0
    }
    case 'red':
      // Thin beds in the slope, and what has rolled down it.
      return (row & 1 && hash(q >> 2, row) < 0.6 ? -0.2 : 0) + (hash(q, row + 9) < 0.07 ? 0.3 : 0)
    case 'sand':
      // Big blocks, and the slant of old dunes in them.
      if (((q % 9) + 9) % 9 === 0) return -0.3
      return (((q + row * 2) % 5) + 5) % 5 === 0 && row > 0 && row < deep - 1 ? -0.13 : 0
    case 'lime': {
      // Two courses of clean blocks. The joints of one are not over those of the other.
      const low = row >= deep >> 1
      if (row === deep >> 1 && deep > 3) return -0.2
      return (((q + (low ? 6 : 0)) % 12) + 12) % 12 === 0 ? -0.3 : 0
    }
    case 'mud':
      return row & 1 && hash(q >> 2, row) < 0.7 ? -0.17 : 0
    case 'leaf':
      return hash(q >> 1, row) < 0.16 ? 0.3 : 0
  }
}

/** A block that is moved to one side. */
function shaken(b: Block, by: number): Block {
  if (!by) return b
  const move = (a: Float64Array) => a.map((v, i) => (i % 2 ? v + by : v))
  return { ...b, foot: move(b.foot), at: move(b.at) }
}

/** All that the picture of the shell depends on, besides the shell itself. */
interface Air {
  loose: BedKind
  wet: number
  frost: number
  gape: number
  /** How far the highest bed is shaken to one side just now, px. */
  shift: number
}

/** The whole hill, from the far side to the near one and from the oldest bed up. */
function paintHill(ink: Ink, look: Look, rocks: Piece[], h: Hill, fr: Frame, lit: Frame, air: Air) {
  const near = fr.F[2] >= 0 ? 1 : -1
  const dull = -0.24 * air.wet
  const last = rocks[rocks.length - 1].seed
  const put = (r: Piece, heap: boolean) => {
    const own = ink.rock[heap ? air.loose : r.kind]
    const kind = heap ? air.loose : r.kind
    const b = shaken(heap ? cover(look, r) : r, r.seed === last ? air.shift : 0)
    const f0 = r.side ? crackAt(look, r.u1) : 0
    h.block(b, fr, lit, own, (s: Bit) => {
      if (s.row < 0) {
        // The ledge: it looks up to the light. Frost lies here first.
        if (r.top) {
          if (heap) {
            if (look.turf > 1 && grows(s.f - r.back, s.l)) {
              s.ramp = ink.grass
              s.t = hash(s.x - s.y, s.y) < 0.24 ? 0.5 : 0.82
            } else if (hash(Math.floor(s.f / 2), Math.floor(s.l / 1.5)) < 0.24) s.t -= 0.26
          }
        }
        // Pale rock is not snow.
        if (kind === 'lime') s.t = Math.min(s.t, 0.86)
        s.t += dull
        if (air.frost > 0 && hash(s.x, s.y) < 0.35 + air.frost) {
          s.ramp = ink.frost
          s.t = 0.8
        }
        return
      }
      const q = Math.round(s.s)
      const { row, deep } = s
      if (heap) {
        // Its edge is ragged: here and there the bed under it looks out.
        if (row > 0 && hash(q >> 1, 77) < 0.45) {
          s.ramp = ink.rock[r.kind]
          s.t -= 0.06
        } else if (hash(q, row) < 0.2) s.t -= 0.2
        if (look.turf > 1 && s.ramp === own && grows(b.foot[s.side * 2] - r.back, b.foot[s.side * 2 + 1])) {
          s.ramp = ink.grass
          s.t -= row ? 0.2 : 0
        }
        s.t += dull
        return
      }
      const face = r.side && Math.abs(b.at[s.side * 2] - f0) < 0.01 && Math.abs(b.at[((s.side + 1) % b.n) * 2] - f0) < 0.01
      // No two sides of a block are quite alike.
      let t = s.t + (hash(s.side, r.seed * 5 + 3) - 0.5) * 0.12 + dull
      if (face) t -= 0.12
      if (r.hard) {
        if (row === 0) t += 0.15
        else if (row === deep - 1 && deep > 2) t -= 0.18
        // Rock breaks at its corners.
        if (row === 0 && !face && (s.along < 0.08 || s.along > 0.92) && hash(s.side + (s.along > 0.5 ? 1 : 0), r.seed) < 0.6) t -= 0.3
      } else if (row === 0 && r.under) t -= 0.26
      t += grain(kind, q, row, deep)
      s.t = t
      if (air.frost > 0.6 && row === 0 && r.hard && hash(s.x, 3) < air.frost * 0.7) {
        s.ramp = ink.frost
        s.t = 0.7
      }
    })
    if (!heap && r.buried) bury(ink, look, h, fr, r)
  }
  for (const side of [-near, near, 0])
    for (const r of rocks) {
      if (r.side !== side) continue
      put(r, false)
      if (r.top) put(r, true)
    }
  crack(ink, look, rocks, h, fr, air)
}

function draw(ink: Ink, look: Look, rocks: Piece[], hills: Hill, hats: Chip[], caps: Hill, k: Kin<Shell, Living>, paper: Paper) {
  const { head } = k.frames
  const o = k.o
  const hill = lower(k.frames.shell, o.hill)
  const p = k.p
  const q = o.q
  const { build } = look
  const tuck = clamp(p.tuck.x, 0, 1)
  const wet = Math.round(o.wet * 6) / 6
  const frost = Math.round(o.frost * 6) / 6
  paper.key(wet + 2)
  paper.key(frost + 4)
  paper.key(INKS.indexOf(o.loose))
  const gape = Math.round(clamp(o.gape.x, 0, 1.15) * 6) / 6
  paper.key(gape + 8)
  const shift = o.rattle > 0 ? (Math.floor(o.rattle * 15) % 2 ? 1 : -1) : 0
  paper.key(shift + 12)
  const breath = Math.round(k.chest * (tuck > 0.5 ? 0 : 0.5) * 4) / 4
  const hillZ = hill.o[2]
  const rise = Math.max(0, p.rise.x)

  // ---- legs: short posts, and broad flat paws with claws ----
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const drawn = tuck > 0.75
  const nap = p.nap.x > 0.4
  for (let i = 0; i < 4 && !drawn; i++) {
    const ft = p.feet[i]
    const fore = FORES[i]
    // Rearing up in front of us it shows its paws beside its cheeks, before all else.
    const shows = fore && ft.h > look.paw[0] * 1.6 && hill.F[2] > 0.3
    const fx = ft.x - rx - (shows ? s * SIDES[i] * look.paw[0] * 0.55 : 0)
    const fy = ft.y - ry - ft.h * CP
    const fz = shows ? 0 : ((ft.y - k.y) / SP) * CP + ft.h * SP
    place(hill, build.hipF * (fore ? 1 : -1) * 0.8, build.hipL * SIDES[i] * 0.8, 0.4, q)
    const z = shows ? hillZ + 12 : -300 + fz
    const [pr, ph] = look.paw
    const big = fore ? 1.1 : 1
    const away = SIDES[i] * hill.L[2] < -0.2 ? -0.16 : 0
    paper.part({ z, ramp: ink.paw, bias: away, k: 1.4, shade: 1 })
    paper.limb(q[0], q[1], q[2], look.leg * 1.12, fx, fy - ph, fz, look.leg)
    const hx = fx + c * pr * 0.4
    const hy = fy + s * SP * pr * 0.4
    paper.part({ z: shows ? hillZ + 90 : z + 0.5, ramp: ink.paw, bias: away + 0.1, shade: 0, k: 1, floor: Math.round(hy) + 1, after: (pp) => {
      // Three pale claws at the tip of each paw, where one can see them.
      if (s < -0.5) return
      const y = Math.round(hy)
      const n = look.eye.w > 4 ? 3 : 2
      for (let j = 0; j < n; j++) {
        const across = (j - (n - 1) / 2) * 2
        const x = Math.round(hx + c * pr * 0.95 - s * across - 0.5 + (Math.abs(c) > 0.8 ? -Math.sign(c) * j * 1.6 : 0))
        if (pp.mine(x, y)) pp.dot(x, y, ink.claw)
      }
    } })
    paper.limb(hx - c * pr * 0.45, hy - ph, fz + 1, pr * 0.72 * big, hx + c * pr * 0.35, hy - ph * 0.55, fz + 1, pr * 0.72 * big)
    paper.limb(hx + s * pr * 0.4, hy - ph * 0.6, fz + 1, pr * 0.6, hx - s * pr * 0.4, hy - ph * 0.6, fz + 1, pr * 0.6)
  }

  // ---- fur under the shell ----
  const belly = Math.min(build.rise * 0.75, rise + 1)
  paper.part({ z: hillZ - 60, ramp: ink.fur, k: 2, bias: 0.02, shade: 2, soft: true })
  const under = 1 - 0.55 * tuck
  if (drawn) {
    // A rock that lies on the ground: nothing hangs out below it, and all of it throws its shadow.
    paper.ball(hill, 0, 0, 3.6, look.a * 0.94, look.b * 0.74, 2.4)
  } else paper.ball(hill, 0, 0, 0.6 + 2 * tuck, (look.a * 0.93 + breath * 0.5) * under, (look.b * 0.95 + breath) * under, Math.max(0.6, belly))
  // The heart of the hill. It is hidden by the beds; the shadow on the ground is its shadow.
  paper.part({ z: hillZ - 59, ramp: ink.fur, k: 0.4, bare: true, shade: 0, thin: true })
  paper.ball(hill, -look.a * 0.05, 0, look.high * 0.26, look.a * 0.8, look.b * 0.8, look.high * 0.46)
  if (tuck < 0.7) {
    const n = 12
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2
      const f = Math.cos(a)
      const l = Math.sin(a)
      if (f * hill.F[2] + l * hill.L[2] < -0.2) continue
      const long = Math.min(rise * 0.8, build.rise * (i % 2 ? 0.24 : 0.36))
      place(hill, f * look.a * 0.95, l * look.b * 0.95, 0.4, q)
      place(hill, f * look.a * 0.95, l * look.b * 0.95, -long, q, 3)
      paper.limb(q[0], q[1], q[2], look.leg, q[3], q[4], q[5], 0.8)
    }
  }

  // ---- tail ----
  const [tl, tr] = look.tail
  const out = 1 - tuck
  if (out > 0.3) {
    const wag = Math.round(o.tail.x * 8) / 8
    const base = -look.a * 0.86
    place(hill, base, 0, 0, q)
    place(hill, base - tl * out * Math.cos(wag), tl * Math.sin(wag), 0.4, q, 3)
    paper.part({ z: hill.F[2] < -0.1 ? hillZ + 30 : hillZ - 70, ramp: ink.fur, k: 1.5, shade: 1, bias: 0.06, thin: true })
    paper.limb(q[0], q[1], q[2], tr, q[3], q[4], q[5], tr * 0.55)
  }

  // ---- the beds ----
  const lit = k.frames.shell
  const sheet = hills.sheet([lit.F[0], lit.F[1], lit.L[0], lit.L[1], lit.U[0]].map((v) => Math.round(v * 200)).join() + o.loose + wet + ',' + frost + ',' + gape + ',' + shift, (h) => paintHill(ink, look, rocks, h, hill, lit, { loose: o.loose, wet, frost, gape, shift }))
  paper.key(lit.U[0] * 9 + lit.U[1])
  paper.key(lit.F[0] * 9 + lit.F[1])
  lay(paper, sheet, hill.o, Math.hypot(look.a * s, look.b * c) * LOW, { z: hillZ + 8, ramp: ink.rock.floor, shade: 2, after: (pp) => twinkle(ink, look, rocks, k, pp, gape) })
  if (look.turf) turf(ink, look, rocks, k, paper, hillZ + 9.5)
  moth(ink, look, rocks, k, paper)

  // ---- head ----
  if (tuck > 0.88 && !nap) {
    // All in. Only the tip of its nose looks out from under the rim, and that is what gives it away.
    if (hill.F[2] > -0.35) tip(ink, look, k, paper, hill.F[2] > 0.3 ? hillZ + 20 : hillZ - 20)
    dust(ink, k, paper)
    return
  }
  // Pulled in, it is under the rim: the shell is painted over it.
  const inside = tuck > 0.34
  const hz = inside ? hillZ - 20 : head.F[2] > -0.45 ? Math.max(head.o[2], hillZ) + 60 : hillZ - 30
  ears(ink, look, k, paper, hz, inside)
  const [hf, hl, hu] = look.head
  const [mf, , mu, mrf, mrl, mru] = look.muzzle
  const pale = (sp: Spot) => {
    const a = (sp.f - mf) / (mrf * 1.05)
    const b = sp.l / (mrl * 1.02)
    const d = (sp.u - mu + 0.3) / (mru * 1.02)
    if (a * a + b * b + d * d < 1.14 && sp.f > mf - mrf * 0.35) {
      sp.ramp = ink.muzzle
      sp.t += 0.1
    }
  }
  paper.part({ z: hz, ramp: ink.fur, k: 2.4, grad: nap ? 0 : 0.16, shade: 3, frame: head, tint: pale, group: 1, bias: (nap ? 0.18 : inside ? 0.04 : 0.02) + (nap || inside ? 0.1 * Math.max(0, head.F[0]) : 0), after: (pp) => face(ink, look, k, pp) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl, mru)
  if (!inside || nap) cap(ink, look, hats, rocks.find((q) => q.seed === 1)?.kind ?? 'floor', caps, k, paper, hz + 1)
  dust(ink, k, paper)
}

/** Something that was buried in its bed, on the flank that is turned to us. It stays there for good. */
const COIL: Record<number, string[]> = {
  5: ['.kkk.', 'kllmk', 'klkmk', 'kmmkk', '.kk..'],
  6: ['.kkkk.', 'klllmk', 'klkkmk', 'klklmk', 'kmmkk.', '.kkk..'],
  7: ['.kkkk..', 'klllmk.', 'klkkmmk', 'klklkmk', 'klkmmmk', 'kmmkkk.', '.kkk...'],
}
const PRINT = ['k.k.k', '.kkk.', '.kkk.', '..k..']
function bury(ink: Ink, look: Look, h: Hill, fr: Frame, r: Piece) {
  if (r.side < 0) return
  // One on each flank, not quite opposite each other, before the crack.
  for (const side of [-1, 1]) {
    const a = side > 0 ? 1.02 : -1.2
    const f = Math.cos(a) * r.rf + r.back
    const l = Math.sin(a) * r.rl
    if (Math.cos(a) * fr.F[2] + Math.sin(a) * fr.L[2] < 0.5) continue
    const u = (r.u0 + r.u1) / 2
    const rows = r.buried === 'print' ? PRINT : COIL[look.eye.w > 5 ? 7 : look.eye.w > 4 ? 6 : 5]
    const x = Math.round(f * fr.F[0] + l * fr.L[0] + u * fr.U[0] - rows[0].length / 2)
    const y = Math.round(f * fr.F[1] + l * fr.L[1] + u * fr.U[1] - rows.length / 2)
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        const c = 'kml'.indexOf(rows[j][side * fr.F[0] > 0 ? rows[j].length - 1 - i : i])
        if (c >= 0) h.dot(x + i, y + j, ink.coil, 0.5, ink.p.of(ink.coil, [1, 3, 5][c]))
      }
  }
}

/** Where the crack comes out on a flank at height `u`, on the picture of the hill. `cut`: the pieces before it. */
function crackPlace(look: Look, cut: Piece[], fr: Frame, side: number, u: number): [number, number] {
  const r = cut.find((q) => u <= q.u1) ?? cut[cut.length - 1]
  const f = crackAt(look, u)
  const g = (f - r.back) / r.rf
  const l = side * r.rl * Math.sqrt(Math.max(0, 1 - g * g)) * 1.0
  return [f * fr.F[0] + l * fr.L[0] + u * fr.U[0], f * fr.F[1] + l * fr.L[1] + u * fr.U[1]]
}
/** The crystals fill the crack between these heights, as a share of the cut beds. */
const VUG = [0.2, 0.93]

/**
 * The crack, on the flank that is turned to us. Water has left crystals in it: a thin glint as a rule. When it is glad
 * the crack opens, and there is a small cave full of them.
 */
function crack(ink: Ink, look: Look, rocks: Piece[], h: Hill, fr: Frame, air: Air) {
  const side = fr.L[2] > 0 ? 1 : -1
  if (Math.abs(fr.L[2]) < 0.3) return
  const cut = rocks.filter((r) => r.side > 0)
  if (!cut.length) return
  const top = cut[cut.length - 1].u1
  for (const r of cut) {
    const [x0, y0] = crackPlace(look, cut, fr, side, r.u0)
    const [x1, y1] = crackPlace(look, cut, fr, side, r.u1)
    const n = Math.max(1, Math.ceil(Math.abs(y1 - y0)))
    for (let i = 0; i <= n; i++) h.dot(Math.round(mix(x0, x1, i / n) - 0.5), Math.round(mix(y0, y1, i / n) - 0.5), ink.rock[r.kind], 0, ink.p.of(ink.rock[r.kind], 0))
  }
  if (!look.gape) return
  const [, y1] = crackPlace(look, cut, fr, side, top * VUG[0])
  const [, y0] = crackPlace(look, cut, fr, side, top * VUG[1])
  const ya = Math.round(y0)
  const yb = Math.round(y1)
  for (let y = ya; y <= yb; y++) {
    const t = (y + 0.5 - y0) / (y1 - y0)
    const [cx] = crackPlace(look, cut, fr, side, top * mix(VUG[1], VUG[0], clamp(t, 0, 1)))
    const round = Math.sin(Math.PI * clamp(t, 0.02, 0.98))
    const w = (0.55 + look.gape * air.gape * Math.abs(fr.L[2])) * Math.pow(round, air.gape < 0.12 ? 0.7 : 0.5) + 0.05
    const x0 = Math.round(cx - w)
    const x1 = Math.max(x0 + 1, Math.round(cx + w))
    if (air.gape < 0.12) {
      // Shut, there is only one small place where something shines in it.
      if (t < 0.5 || t > 0.5 + 0.09 * look.gape) continue
      const mid = Math.abs(t - 0.5 - 0.045 * look.gape) < 0.5 / (y1 - y0)
      h.dot(x0, y, ink.crystal, mid ? 0.98 : 0.8)
      h.dot(x0 + 1, y, ink.crystal, mid ? 0.55 : 0.2)
      continue
    }
    for (let x = x0 - 1; x <= x1; x++) {
      const edge = Math.min(x - x0, x1 - 1 - x)
      if (edge < 0) {
        h.dot(x, y, ink.crystal, 0, ink.p.of(ink.crystal, 0))
        continue
      }
      // Points of crystal from both walls, long and short in turn, and the dark hollow between them.
      const long = 0.7 + ((y - ya + (x < cx ? 0 : 1)) % 3 === 1 ? 1.7 : (y - ya) % 3 === 2 ? 0.8 : 0) * Math.min(1.7, w / 3)
      const deep = edge - long
      if (deep > 1.2 && w > 4) h.dot(x, y, ink.crystal, 0, ink.p.of(ink.crystal, 0))
      else h.dot(x, y, ink.crystal, deep > 0.4 ? 0.1 : deep > -0.6 ? 0.98 : (x < cx ? 0.62 : 0.8) - ((y - ya) % 3 === 0 ? 0.25 : 0))
    }
  }
}

/** Now one crystal catches the light and now another, as long as the crack is open. */
function twinkle(ink: Ink, look: Look, rocks: Piece[], k: Kin<Shell, Living>, p: Paper, gape: number) {
  const fr = k.o.hill
  if (gape < 0.6 || !look.gape || k.intent.still || Math.abs(fr.L[2]) < 0.3) return
  const cut = rocks.filter((r) => r.side > 0)
  if (!cut.length) return
  const top = cut[cut.length - 1].u1
  for (let i = 0; i < 2; i++) {
    const n = Math.floor(k.t * 5 + i * 0.5)
    const [x, y] = crackPlace(look, cut, fr, fr.L[2] > 0 ? 1 : -1, top * mix(0.35, 0.85, hash(n, i)))
    const X = Math.round(fr.o[0] + x + (hash(n, i + 5) - 0.5) * look.gape * 1.6)
    const Y = Math.round(fr.o[1] + y)
    const white = ink.p.of(ink.crystal, 5)
    const t = (k.t * 5 + i * 0.5) % 1
    if (t > 0.6) continue
    p.dot(X, Y, white)
    if (t > 0.15 && t < 0.45) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(X + a, Y + b, ink.p.of(ink.crystal, 4))
  }
}

/** A moth that sits on the warm rock in the evening. It flutters off when the hill walks away, and comes back. */
function moth(ink: Ink, look: Look, rocks: Piece[], k: Kin<Shell, Living>, paper: Paper) {
  const near = k.o.moth
  if (near <= 0) return
  const fr = k.o.hill
  // On the front of the highest hard bed that has room, where it is seen.
  const r = rocks[rocks.length - 1]
  const at = k.o.q
  place(fr, r.back + r.rf * 0.45, 0, r.u1 + look.loose, at)
  const away = 1 - Math.min(1, near * 1.15)
  const t = k.t
  const x = Math.round(at[0] + away * (26 * Math.sin(t * 1.9) + 5 * Math.sin(t * 7.3)))
  const y = Math.round(at[1] - 1 - away * (22 + 7 * Math.sin(t * 3.1) + 3 * Math.sin(t * 9.7)))
  const sits = away < 0.02
  // Sitting it opens and shuts its wings now and then, slowly. It has long time.
  const beat = sits ? (k.intent.still || t % 5.2 < 3.6 ? 1 : Math.sin(t * 5) > 0 ? 1 : 0) : Math.sin(t * 46) > 0 ? 1 : 0
  paper.key(x + 300)
  paper.key(y + 300)
  paper.key(beat + 11)
  paper.part({ z: 880, ramp: ink.rock.leaf, after: (p) => {
    p.dot(x, y, ink.mothBody, true)
    p.dot(x, y - 1, ink.mothBody, true)
    for (const s of [-1, 1]) {
      p.dot(x + s, y - 1, ink.moth, true)
      if (beat) {
        p.dot(x + s, y, ink.mothLow, true)
        p.dot(x + s * 2, y - 1, ink.moth, true)
        p.dot(x + s * 2, y - 2, ink.moth, true)
      } else p.dot(x + s, y - 2, ink.moth, true)
    }
  } })
}

/** A little grass has taken root on the highest bed, and one daisy. */
function turf(ink: Ink, look: Look, rocks: Piece[], k: Kin<Shell, Living>, paper: Paper, z: number) {
  const fr = k.o.hill
  const top = rocks[rocks.length - 1]
  const q = k.o.q
  const lean = Math.round(k.o.lean.x * 2) / 2
  // Where the highest bed is cut, its rear half lies lower.
  const level = (f: number) => (top.side > 0 && f < crackAt(look, top.u1) ? top.u1 - look.slip : top.u1)
  if (look.turf < 2) {
    // The young one has one seedling. It is a meadow by the time that it is grown.
    const f = top.back - top.rf * 0.5
    place(fr, f, -top.rl * 0.3, level(f) + look.loose * 0.8, q)
    const x = Math.round(q[0])
    const y = Math.round(q[1])
    const dx = Math.round(lean * 0.6)
    paper.key(dx + 40)
    paper.key(x + 200)
    paper.key(y + 200)
    paper.part({ z, ramp: ink.grass, after: (p) => {
      const g = (t: number) => ink.p.of(ink.grass, t)
      p.dot(x, y - 1, g(1), true)
      p.dot(x, y - 2, g(2), true)
      for (const [a, b, t] of [[0, -3, 2], [0, -4, 3], [-1, -4, 3], [-1, -5, 4], [-2, -5, 5], [1, -4, 2], [1, -5, 4], [2, -5, 3]]) p.dot(x + dx + a, y + b, g(t), true)
    } })
    return
  }
  paper.part({ z, ramp: ink.grass, k: 0.4, thin: true, soft: true, ghost: true, shade: 0 })
  for (let i = 0; i < TUFTS.length; i++) {
    const [f, l, h] = TUFTS[i]
    place(fr, top.back + f * top.rf * 0.8, l * top.rl * 0.8, level(top.back + f * top.rf * 0.8) + 0.4, q)
    paper.limb(q[0], q[1], q[2], 0.8, q[0] + lean * h * 0.22 + l * 0.8, q[1] - h, q[2], 0.5)
  }
  place(fr, top.back - top.rf * 0.4, -top.rl * 0.25, level(top.back - top.rf * 0.4) + 0.5, q)
  const x = Math.round(q[0])
  const y = Math.round(q[1])
  const dx = Math.round(lean)
  paper.key(dx)
  const fz = q[2]
  paper.part({ z: z + 0.1, ramp: ink.grass, k: 0.2, bare: true, ghost: true, after: (p) => {
    const stem = ink.p.of(ink.grass, 1)
    p.streak(x, y - 1, x + dx, y - 5, (a, b) => p.dot(a, b, stem, true))
    for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) p.dot(x + dx + a, y - 6 + b, ink.petal, true)
    p.dot(x + dx, y - 6, ink.heart, true)
  } })
  paper.limb(x + 0.5, y - 1, fz, 0.5, x + dx + 0.5, y - 4, fz, 0.5)
  paper.limb(x + dx + 0.5, y - 5.9, fz, 0.9, x + dx + 0.5, y - 5.1, fz, 0.9)
}
const TUFTS = [[-0.95, -0.3, 2.2], [-0.6, 0.8, 1.8], [-0.3, -0.9, 1.8]]

function ears(ink: Ink, look: Look, k: Kin<Shell, Living>, paper: Paper, hz: number, inside: boolean) {
  if (inside) return
  const { head } = k.frames
  const { f, l, u, r } = look.ear
  const back = Math.round(k.p.ears.x * 4) / 4
  for (const side of [-1, 1]) {
    const near = head.L[2] * side
    // From the side the farther ear would stand on the cap like a knob.
    if (near < -0.7) continue
    paper.part({ z: hz + (near > 0.3 ? 2 : -0.5), ramp: ink.fur, bias: near > 0.3 ? 0.06 : -0.04, shade: 1, thin: true, soft: true, after: (p) => {
      if (head.F[2] < -0.2) return
      place(head, f - back * r * 0.7 + r * 0.6, l * side, u - Math.max(0, back) * r * 0.5, k.o.q)
      const x = Math.round(k.o.q[0] - 0.5)
      const y = Math.round(k.o.q[1])
      for (let j = 0; j < (r > 2.5 ? 2 : 1); j++) for (let i = 0; i < 2; i++) if (p.mine(x + i, y + j)) p.dot(x + i, y + j, ink.ear)
    } })
    paper.ball(head, f - back * r * 0.7, l * side, u - Math.max(0, back) * r * 0.5, r * 0.7, r, r)
  }
}

/**
 * A chip of its two oldest rocks, worn as a cap: a slab of the first bed with a flat top and sharp corners. Two cracks go
 * through it, and what lies beyond them has slipped down, so that its outline has a step from every side. Of the granite it
 * once lay on only single corners are left under its edge.
 */
interface Chip extends Block {
  /** It is of the first bed, not of the floor. */
  bed: boolean
  /** Where its middle is, for what lies before what. */
  f: number
  l: number
  /** For each side: how long it is, and whether it begins and ends in a crack. Both: it is the wall of one. */
  sides: { long: number; from: boolean; to: boolean }[]
}
/** The corners of the slab, forward and to its right, in halves of it, and which of them still have granite under them. */
const SLAB = [[1, -0.6], [0.92, 0.68], [0.02, 1.04], [-0.96, 0.6], [-0.88, -0.74], [0.14, -1.04]]
const GRANITE = [0, 2, 4]
/** The cracks, as `f * [0] + l * [1] - [2]`: over 0 is beyond it. One goes from front to back, the other one across. */
const CRACKS = [[-0.1, 1, 0], [-1, -0.4, 0.1]]
const beyond = (c: number[], f: number, l: number) => f * c[0] + l * c[1] - c[2]
/** The part of a piece that is on one side of a crack. */
function broken(p: number[][], c: number[], side: number): number[][] {
  const out: number[][] = []
  p.forEach((b, i) => {
    const a = p[(i + p.length - 1) % p.length]
    const [was, is] = [beyond(c, a[0], a[1]) * side, beyond(c, b[0], b[1]) * side]
    if (was >= 0 !== is >= 0) out.push([0, 1].map((j) => mix(a[j], b[j], was / (was - is))))
    if (is >= 0) out.push(b)
  })
  return out
}
const slipOf = (look: Look) => Math.max(2.6, look.cap.t * 0.5)
function capOf(look: Look): Chip[] {
  const { f, rf, rl, u, t } = look.cap
  const out: Chip[] = []
  const add = (bed: boolean, p: number[][], lean: number, u0: number, u1: number) => {
    const at = (k: number) => Float64Array.from(p.flatMap(([a, b]) => [a * rf * k + f, b * rl * k]))
    const mid = (j: number) => p.reduce((sum, q) => sum + q[j] / p.length, 0)
    const cut = p.map(([a, b]) => bed && CRACKS.some((c) => Math.abs(beyond(c, a, b)) < 1e-6))
    const sides = p.map(([a, b], i) => {
      const j = (i + 1) % p.length
      return { long: Math.hypot((p[j][0] - a) * rf, (p[j][1] - b) * rl), from: cut[i], to: cut[j] }
    })
    out.push({ bed, u0, u1, foot: at(1), at: at(lean), n: p.length, f: mid(0) * rf, l: mid(1) * rl, sides })
  }
  const slip = slipOf(look)
  const [along, across] = CRACKS
  const left = broken(SLAB, along, -1)
  add(true, broken(left, across, -1), 0.95, u, u + t)
  add(true, broken(left, across, 1), 0.95, u - t * 0.14, u + t - slip * 1.4)
  add(true, broken(SLAB, along, 1), 0.95, u - t * 0.3, u + t - slip * 1.3)
  for (const i of GRANITE) {
    const [a, b, c] = [5, 6, 7].map((d) => SLAB[(i + d) % 6])
    const near = (q: number[]) => [mix(b[0], q[0], 0.34) * 1.07, mix(b[1], q[1], 0.34) * 1.07]
    add(false, [near(a), [b[0] * 1.09, b[1] * 1.09], near(c), [b[0] * 0.5, b[1] * 0.5]], 0.97, u - t * 0.36, u + t * 0.26)
  }
  return out
}
function cap(ink: Ink, look: Look, blocks: Chip[], first: BedKind, caps: Hill, k: Kin<Shell, Living>, paper: Paper, z: number) {
  const { head } = k.frames
  const fr = lower(head, k.o.capF)
  const key = [head.F[0], head.F[1], head.L[0], head.L[1], head.U[0]].map((v) => Math.round(v * 200))
  const sheet = caps.sheet(key.join(), (h) => {
    // What lies farther from us first.
    const near = (b: Chip) => b.f * head.F[2] + b.l * head.L[2]
    const { f, rf, rl } = look.cap
    for (const b of [...blocks].sort((p, q) => near(p) - near(q)))
      h.block(b, fr, head, b.bed ? ink.rock[first] : ink.rock.floor, (s) => {
        if (s.row < 0) {
          // On its flat top the cracks are dark lines.
          const [p, q] = [(s.f - f) / rf, s.l / rl]
          const [along, across] = CRACKS.map((c) => beyond(c, p, q))
          if (b.bed && (Math.abs(along) * rl < 0.75 || (along < 0 && Math.abs(across) * rf < 0.75))) s.t = -0.1
          return
        }
        // Where it broke it is dark: the edge along a crack, and the foot of its wall, where the lower piece begins.
        const { long, from, to } = b.sides[s.side]
        if (from && to ? s.row >= Math.round(slipOf(look) * CP) - 1 : (from && s.along * long < 0.9) || (to && (1 - s.along) * long < 0.9)) {
          s.t = -0.1
          return
        }
        s.t += (hash(s.side, b.bed ? 32 : 31) - 0.5) * 0.12 + (s.row === 0 ? 0.12 : s.row === s.deep - 1 ? -0.12 : 0) + grain(b.bed ? first : 'floor', Math.round(s.s), s.row, s.deep) * 0.8
      })
  })
  for (const v of key) paper.key(v)
  lay(paper, sheet, head.o, 0, { z, ramp: ink.rock.floor, shade: 2, group: 1 })
}

const NOSE = ['nhn', 'onn', '.o.']
const NOSE_BIG = ['nhhn', 'nnnn', '.oo.']
const NOSE_HUGE = ['nhhnn', 'nnnnn', '.ooo.']
const NOSE_SIDE = ['hnn', 'nno', '.o.']
const SMILE = ['m...m', '.mmm.']
const SMILE_BIG = ['m....m', '.mmmm.']
const OPEN = ['mmmmm', 'dtttd', '.ddd.']
const FLAT_ = ['.mmm.']
const OH = ['.dd.', 'dddd', '.dd.']
const CHEW = ['..mmm', '.mm..']
const SIDE_ = ['m...', '.mmm']
const SIDE_OPEN = ['mmmm', '.dtt', '..dd']

/** The tip of the nose of one that is all pulled in. */
function tip(ink: Ink, look: Look, k: Kin<Shell, Living>, paper: Paper, z: number) {
  const fr = k.o.hill
  const [, , , , rl, ru] = look.muzzle
  const f = look.a + look.step * 0.6
  paper.part({ z, ramp: ink.muzzle, shade: 2, bias: -0.06, after: (p) => {
    place(fr, f + rl * 0.42, 0, ru * 0.6, k.o.q)
    const x = Math.round(k.o.q[0] - 0.5)
    const y = Math.round(k.o.q[1])
    const { view, right } = faceView(fr)
    const letters = { n: ink.nose, h: ink.noseHi, o: ink.noseLo }
    stamp(p, x - 1, y - 1, view === 2 ? ['hn', 'nn'] : ['nhn', '.n.'], letters, view === 2 && !right)
  } })
  paper.ball(fr, f, 0, ru * 0.35, rl * 0.6, rl * 0.72, ru * 0.62)
}

function face(ink: Ink, look: Look, k: Kin<Shell, Living>, p: Paper) {
  const head = k.frames.head
  const seen = eyes(p, k, head, { ...specs.get(ink)!, at: look.eye.at, out: look.eye.out, w: look.eye.w, h: look.eye.h }, k.o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
  const { view, right } = faceView(head)
  if (view === 3) return
  const [mf, , mu, mrf, , mru] = look.muzzle
  const big = look.eye.w > 4
  const letters = { n: ink.nose, h: ink.noseHi, o: ink.noseLo, m: ink.mouth, d: ink.dark, t: ink.tongue }
  place(head, mf + mrf * (view === 2 ? 0.92 : 0.8), 0, mu + mru * (view === 2 ? 0.45 : 0.62), k.o.q)
  const x = Math.round(k.o.q[0])
  const y = Math.round(k.o.q[1]) - (big ? 1 : 0)
  const mouth = k.face.mouth
  const nose = look.eye.w > 5 ? NOSE_HUGE : big ? NOSE_BIG : NOSE
  if (view < 2) {
    const shift = view ? (right ? 1 : -1) : 0
    stamp(p, x - (nose[0].length >> 1), y - 1, nose, letters, false)
    const m = mouth === 'open' ? OPEN : mouth === 'flat' ? FLAT_ : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : look.eye.w > 5 ? SMILE_BIG : SMILE
    stamp(p, x - (m[0].length >> 1) - shift, y + (big ? 3 : 2), m, letters)
  } else {
    stamp(p, right ? x - 1 : x - 1, y - (big ? 0 : 1), NOSE_SIDE, letters)
    const m = mouth === 'open' || mouth === 'o' ? SIDE_OPEN : SIDE_
    stamp(p, right ? x - m[0].length - 1 : x + 2, y + (big ? 3 : 2), m, letters, right)
  }
}
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

function dust(ink: Ink, k: Kin<Shell, Living>, paper: Paper) {
  const { grains } = k.o
  if (!grains.length) return
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const at = grains.map((g) => [Math.round(g.x - rx), Math.round(g.y - ry - g.h * CP), g.kind < 6 ? ink.p.of(ink.rock[INKS[g.kind]], g.t > 0.3 ? 4 : 3) : ink.p.of(ink.rock.leaf, g.t > 0.3 ? 5 : 4), g.t > 0.22 ? 1 : 0])
  for (const g of at) paper.key(g[0] + g[1] * 131 + g[2] * 7 + g[3])
  paper.part({ z: 900, ramp: ink.fur, after: (p) => {
    for (const [x, y, c, big] of at) {
      p.dot(x, y, c, true)
      if (big) p.dot(x + 1, y, c, true)
    }
  } })
}

/**
 * How it is held in the moments that its plan does not know. Rearing up for joy it sits back on its haunches with its hind
 * feet under it, so that from the front too one sees its paws leave the ground, and the heavy shell comes down a moment
 * after them. Peeping out it looks over the rim with all of its eyes. In deep water it holds its chin up.
 */
function plays(look: Look): Plan<Shell> {
  const own = look.build
  const { stride } = own
  const rears: ShellBuild = { ...own, hipF: own.hipF * 0.36, hipL: own.hipL * 1.12, rise: own.rise * 1.36, chest: own.chest * 1.2 }
  const peeps: ShellBuild = { ...own, inF: own.inF + (own.napF - own.inF) * 0.75 }
  const swims: ShellBuild = { ...own, headU: own.headU + 5.6 * stride, headF: own.headF + 0.6 * stride }
  const plan = shellPlan(own)
  const late = new WeakMap<Shell, number>()
  return {
    ...plan,
    step(k) {
      const p = k.p
      const g = k.at % 5.4
      const glad = k.act === 'glad' && !k.intent.still
      p.build = glad && g < 1.5 && g % 0.75 < 0.46 ? rears : p.joke > 3.6 && p.joke < 5.25 ? peeps : k.swim > 0.5 ? swims : own
      const was = p.bob.v
      if (p.build === rears && g % 0.75 < DT * 1.5)
        // One step with both hind feet, in under it.
        for (const i of [0, 2]) {
          const f = p.feet[i]
          if (f.swing) continue
          Object.assign(f, { swing: true, t: 0.0001, fx: f.x, fy: f.y, dur: 0.1, lift: 1.5 })
        }
      plan.step(k)
      // It looks left and right, but never so far away from us that only a brown lump is left.
      if (p.build === peeps && Math.sin(k.yaw) > -0.2 && Math.sin(k.yaw + k.aim.yaw) < 0.2) k.aim.yaw *= -0.35
      if (p.build === rears) for (const i of [1, 3]) p.feet[i].h += stride * 1.7 * (g < 0.75 ? 0.8 : 1)
      // The shell is heavy: its feet are down, and it comes after.
      const left = late.get(p)
      if (glad && p.thump === 1 && g < 1.5 && !k.air) {
        late.set(p, LATE)
        p.bob.v = was
      } else if (left !== undefined) {
        if (left > 1) late.set(p, left - 1)
        else {
          late.delete(p)
          p.bob.v -= 46
        }
      }
    },
  }
}
/** So many steps after its paws the shell comes down. */
const LATE = 3

function design(stage: Stage, _seed: number, own?: unknown): Design<Shell, Living> {
  const ink = colours()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.fur, 3) } })
  const diary = own as StoneOwn | undefined
  const rocks = pieces(look, diary?.beds ? diary : look.own, ROOM[stage])
  // What was painted once is kept: a hill that stands is one picture, one that walks a few.
  const hills = new Hill(14)
  const caps = new Hill(14)
  const hats = capOf(look)
  return {
    pal: ink.p,
    size: look.size,
    plan: plays(look),
    // Rock is heavy: it lies so deep that the foot of the lowest bed is under water.
    float: { small: 7, young: 10, grown: 13 }[stage],
    make: (k) => {
      const a = k.sense
      // From a save it is as warm as it was, else as the rocks round it are.
      const was = Number(diary?.warm?.[0] ?? NaN)
      const at = Number.isFinite(was) ? was : a.ground.rockC
      return {
        heat: shellHeat(BARE[stage], at), skin: shellHeat(BARE[stage], at), lie: { ground: [0], sunny: [0] }, rattle: 0, loose: bedOf(a), wet: 0, frost: 0, beat: 0, grains: [], lean: s0(), tail: s0(), seen: [],
        gape: s0(), moth: 0, hill: frame(), capF: frame(), q: new Float64Array(12),
      }
    },
    step: step(look),
    draw: (paper, k) => draw(ink, look, rocks, hills, hats, caps, k, paper),
  }
}

export const stone: Family = {
  subject: 'Rocks',
  small: 'Cobblet',
  young: 'Cobblet',
  grown: 'Boulderby',
  reading: 'Each bed in its shell is one chapter of its life, with the oldest at the bottom and the newest on top.',
  late: [
    'The lowest bed is granite. It was not laid down like the others. It was there first, and they came to lie on it.',
    'The crack cuts every bed that was there when the shell slipped. A bed that runs over the crack in one piece is younger than the slip.',
    'What lies loose on its back is from the last seven days: sand if they were dry, mud if they were very wet. In between it is pale lime, or leaf soil in autumn.',
    'The spiral is a snail shell. It is as old as the bed it lies in, and it never leaves it.',
    'Hard beds stand as cliffs and soft ones are worn back to slopes. You can see this in real hills. There are crystals in the crack: water left them there, and they grew as slowly as it did.',
    'Its cap is a chip of its own two oldest rocks. Look for the same two at the foot of the shell.',
    'A real bed can be laid in one day. Turning into rock takes it thousands of years or more. This shell is only a diary drawn like rock.',
    'In real hills the oldest bed is at the bottom only if nothing has turned the hill over.',
    'Rock is slow to warm and slow to cool. At dusk the rocks of the valley are often still warmer than the air, and so is its shell. Then a moth comes and sits on it.',
  ],
  design,
}
