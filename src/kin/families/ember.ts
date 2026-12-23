/**
 * Heat: a low, plump, smiling lizard with a sail. Baskling, and grown, Noonsail.
 *
 * What it shows: its own warmth, all over its body, worked out by src/physics/bodyheat.ts. It makes no heat of its own.
 * Heat comes in through its feet and belly from the ground, and through its sail from the Sun. It creeps from part to
 * part, and leaves by the skin to the air, faster in wind, and fastest of all in the river.
 * One colour is always one warmth: nineteen steps of 2 degrees, from under 0 C (indigo) through violet, rose, red and orange
 * to 34 C and more (pale straw). Each step is lighter than the one before, so that light and dark alone tell it. The scale
 * covers what the ground and air of the valley really do in a year, so a child sees most of it.
 *
 * How it behaves follows from the same numbers: stiff and heavy-lidded when cold, quick when warm. Cold and without Sun it
 * keeps its sail half shut, and spreads it when the Sun or a warm hand comes. A hand leaves a print (`Intent.hand`), and
 * cold rain leaves spots.
 * The sail is a thin sheet that stands along its back. Seen from the front it is held a little aslant, as a boat holds
 * its sail, so that it is never a mere line. The Sun warms it by the way it really stands.
 */
import { CP, DT, SP, TAU, clamp, follow, followAngle, mix, ramp01, roll, s0, smooth, snap, type S } from '../math'
import { aimFrame, frame } from '../body'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { FORE, SIDE, sprawl, type Sprawl, type SprawlBuild } from '../plans/sprawl'
import { GUST, place } from '../strand'
import { aroundOf, type KinSense } from '../sense'
import { newHeat, stepHeat, type HeatBody, type HeatPlan } from '../../physics/bodyheat'
import { sideOf } from '../touch'
import type { Contact, Design, Family, Kin, Plan, Stage, Touch } from '../types'

// ---- colours ------------------------------------------------------------------------------------------------------
/** Degrees for one step of colour, and how many steps there are: the first is all that is under 0 C, the last 34 C and more. */
export const STEP_C = 2
export const STEPS = 19
/**
 * Cold is indigo, then violet, rose, red, orange, gold and pale straw, each step lighter than the one before by about as
 * much, so that light and dark alone tell it. The valley's ground and air stay between -5 and 34 C all year.
 */
const SCALE = ['#22245a', '#333690', '#5840a2', '#8a48a2', '#b84c8a', '#da535e', '#ee643c', '#f88e30', '#fdba42', '#ffe488']
/** Which step of the scale a warmth has, 0 to 18. */
export const heatStep = (c: number) => clamp(Math.floor(c / STEP_C + 1e-6) + 1, 0, STEPS - 1)

const blend = (a: string, b: string, t: number) => {
  const x = parseInt(a.slice(1), 16)
  const y = parseInt(b.slice(1), 16)
  let out = 0
  for (const s of [16, 8, 0]) out |= Math.round(mix((x >> s) & 255, (y >> s) & 255, t)) << s
  return `#${out.toString(16).padStart(6, '0')}`
}
const DEEP = '#22102e'
const CREAM = '#fff4d8'

const pal = () => {
  const p = new Palette()
  // Warm skin is drawn as if it shone a little, so that it can be read at night. The field book says that it does not.
  const ramp = (hex: string, i: number, glow: number, pale: number) => {
    const v = i / (STEPS - 1)
    const base = blend(hex, blend('#aebcf6', CREAM, Math.min(1, v * 1.7)), pale)
    // The shade on hot skin is a warm brown, so that yellow never looks grey.
    const deep = blend(DEEP, '#a8401c', v)
    // The light on cold skin is a pale blue, so that it never looks grey.
    const light = blend('#aebcf6', CREAM, Math.min(1, v * 1.7))
    // Dark blue on dark blue shows no form: the colder, the farther apart are its light and its shade. The middle tone, by
    // which its warmth is read, stays.
    const c = clamp(1 - i / 7, 0, 1)
    const tones = [blend(hex, DEEP, 0.74), blend(base, deep, 0.48 + 0.14 * c), blend(base, deep, 0.25 + 0.13 * c), base, blend(base, light, 0.18 + 0.12 * c), blend(base, light, 0.4 + 0.14 * c)]
    // Cold and dark, it still has an edge at night.
    tones.forEach((t, j) => p.ramps.push(p.color(t, j ? glow : 0.05)))
    return p.ramps.length / 6 - 1
  }
  const steps = Array.from({ length: STEPS }, (_, i) => {
    const at = (i / (STEPS - 1)) * (SCALE.length - 1)
    const a = Math.min(SCALE.length - 2, Math.floor(at))
    return blend(SCALE[a], SCALE[a + 1], at - a)
  })
  const glows = steps.map((_, i) => 0.13 + 0.22 * (i / (STEPS - 1)) ** 1.4)
  return {
    p,
    skin: steps.map((h, i) => ramp(h, i, glows[i], 0)),
    /** Jaw and throat: the same warmth, paler. */
    jaw: steps.map((h, i) => ramp(h, i, glows[i], 0.4)),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#b8481c'),
    glow2: p.color('#ffb63c', 0.35),
    white: p.color('#f2dcc8'),
    blush: p.color('#ff8f78'),
    mouth: p.color('#6a2434'),
    dark: p.color('#4a1a2c'),
    tongue: p.color('#ff8a90'),
    nail: p.color('#fbdcb4'),
    haze: p.color('#fff6e4'),
  }
}
type Ink = ReturnType<typeof pal>

// ---- the numbers of the three stages --------------------------------------------------------------------------------
interface Look {
  build: SprawlBuild
  size: { w: number; h: number }
  head: [number, number, number]
  /** Its snout: where and how big. */
  snout: [number, number, number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  /** Soft spines round the back of its head: how many, how long, how thick. */
  crown: { n: number; long: number; r: number }
  tail: number[]
  tailR: [number, number]
  /** The sail: how many rays, how long they are at the top and at both ends, and where they spring from. */
  sail: { n: number; r: number; ends: number; f: number; u: number; from: number; to: number; web: number }
  leg: [number, number]
  foot: number
  /** How big its body is against the young one, for the way heat goes through it. */
  scale: number
}
const LOOKS: Record<Stage, Look> = {
  small: {
    build: { spine: 5, rump: 4.6, chest: 5, stand: 5.8, hipF: 4.2, hipR: 4.2, hipL: 5.6, headF: 5.4, headU: 4.4, chin: 5.4, stride: 0.72, trotAt: 30, runAt: 88, low: 4.6 },
    size: { w: 35, h: 28 },
    head: [6, 7.1, 5.3],
    snout: [3.8, -1.7, 4.6, 6.4, 3.5],
    eye: { at: [4.4, 4, 1.3], out: 0.6, w: 4, h: 6 },
    crown: { n: 4, long: 1.8, r: 1.6 },
    tail: [-3, 0, 0, -7, 0, -0.6, -11, 0, 0.4, -13.6, 0, 3.4],
    tailR: [3, 1.1],
    sail: { n: 6, r: 21.5, ends: 0.76, f: -2.8, u: -1, from: 0.78, to: 2.72, web: 0.83 },
    leg: [2, 1.7],
    foot: 2,
    scale: 0.72,
  },
  young: {
    build: { spine: 8, rump: 6.4, chest: 7, stand: 7.7, hipF: 6.8, hipR: 6.8, hipL: 7.9, headF: 7.6, headU: 5.8, chin: 7.2, stride: 1, trotAt: 42, runAt: 112, low: 6.3 },
    size: { w: 47, h: 39 },
    head: [7.8, 9, 6.6],
    snout: [5.2, -2.2, 5.8, 8, 4.4],
    eye: { at: [5.9, 5.1, 1.9], out: 0.6, w: 5, h: 7 },
    crown: { n: 4, long: 2.6, r: 2.1 },
    tail: [-4, 0, 0, -9.4, 0, -1.4, -14, 0, -0.8, -16.8, 0, 2.8, -16.2, 0, 7],
    tailR: [4.3, 1.4],
    sail: { n: 8, r: 31.5, ends: 0.72, f: -4, u: -1.6, from: 0.8, to: 2.72, web: 0.85 },
    leg: [2.8, 2.3],
    foot: 2.7,
    scale: 1,
  },
  grown: {
    build: { spine: 10.6, rump: 8.4, chest: 9.2, stand: 10.4, hipF: 9.2, hipR: 9.2, hipL: 10.2, headF: 7.9, headU: 8.4, chin: 9, stride: 1.3, trotAt: 48, runAt: 122, low: 8.4 },
    size: { w: 57, h: 52 },
    head: [9.8, 11.2, 8.2],
    snout: [6.6, -2.8, 7.2, 10, 5.4],
    eye: { at: [7.4, 6.4, 2.4], out: 0.6, w: 6, h: 8 },
    crown: { n: 5, long: 3.6, r: 2.6 },
    tail: [-5, 0, 0, -11.2, 0, -2.4, -14.8, 0, -2, -16.6, 0, 2.6, -15.6, 0, 8.4],
    tailR: [6, 1.8],
    sail: { n: 10, r: 42, ends: 0.64, f: -4.8, u: -2.2, from: 0.8, to: 2.7, web: 0.87 },
    leg: [3.9, 3.2],
    foot: 3.6,
    scale: 1.35,
  },
}

// ---- its warmth ---------------------------------------------------------------------------------------------------
/** Parts of its body, by number. */
export const PART = { foot: 0, belly: 4, chest: 5, rump: 6, back: 7, head: 8, tail: 9, tip: 10, low: 11, middle: 12, rim: 13 } as const

/**
 * Its body as something that holds and leads heat. The young one has the numbers of RANGES.md. A larger body has more
 * skin by the square of its size and more to warm by the cube, so it warms and cools more slowly, and heat needs longer
 * to climb its taller sail. The sail is a thin sheet: it gives heat off by both faces, and the Sun shines on one. The
 * Sun reaches less of the trunk than there, for a round body turns most of itself away.
 */
export function lizard(size: number): HeatPlan {
  const P = (name: string, holds: number, skin: number, sole: number, bask: number) => ({ name, holds: holds * size ** 3, skin: skin * size ** 2, sole: sole * size ** 2, bask: bask * size ** 2 })
  const joins: [number, number, number][] = [
    [0, 6, 0.4], [1, 5, 0.4], [2, 6, 0.4], [3, 5, 0.4], [4, 5, 1.1], [4, 6, 1.1], [4, 7, 0.4], [5, 7, 0.6], [6, 7, 0.6], [5, 8, 0.6], [6, 9, 0.5], [9, 10, 0.2], [7, 11, 0.6], [11, 12, 0.4], [12, 13, 0.25],
  ]
  return {
    parts: [
      ...['left hind foot', 'left fore foot', 'right hind foot', 'right fore foot'].map((n) => P(n, 120, 0.004, 0.005, 0)),
      P('belly', 1040, 0.012, 0.03, 0), P('chest', 880, 0.012, 0.008, 0.0016), P('rump', 880, 0.012, 0.008, 0.0016), P('back', 700, 0.012, 0, 0.0075), P('head', 640, 0.014, 0.004, 0.003),
      P('tail', 440, 0.01, 0.006, 0.0012), P('tail end', 200, 0.006, 0.003, 0.0003),
      P('sail low', 180, 0.012, 0, 0.006), P('sail middle', 140, 0.014, 0, 0.007), P('sail rim', 88, 0.013, 0, 0.0065),
    ],
    joins: joins.map(([a, b, w]) => [a, b, w * size]),
  }
}

/** What a kin keeps between two visits: the warmth of each part, C. */
export interface EmberOwn {
  warm?: readonly number[]
}
/** The skin of the hand of a child is about this warm, C, and its print fades in about this many game minutes. */
export const HAND_C = 32
const HAND_FADE = 9
interface Living {
  heat: HeatBody
  /**
   * How much warmer the right half of its chest and of its rump is than the mean of both halves (which is in `heat`), and
   * the left half colder, C. What it leans on takes heat from one side only.
   */
  skew: { chest: number; rump: number }
  /** The warmth that it is painted in, part by part, and then the two of `skew`, C. See `SEEN_AT_ONCE`. */
  shown: Float64Array
  /** Game minutes that are not worked out yet. */
  wait: number
  /** Steps in which its body falls into place, before its life begins (see `makeKin`). They do not change its warmth. */
  settling: number
  ground: Float64Array
  under: Float64Array
  sunny: Float64Array
  /** How far its sail is folded, and which way it really stands, radians. */
  fold: S
  stands: S
  /** The tips of its sail, px: blown aside, and lagging behind. */
  lean: S
  trail: S
  /** The side its tail lies to, eased. */
  tail: number
  /** Its own swing, 0 to 1, and where in its stride it was a step ago. */
  sway: { at: number; was: number }
  sail: Frame
  /** The share of the skin of each part that the air reaches: little of a folded sail. */
  bare: Float64Array
  /** Cold spots that drops of rain have left: where in the sail, how cold, how many game minutes ago. */
  drops: { v: number; e: number; c: number; age: number }[]
  dropIn: number
  /** The print of a hand on its sail: how much of the warmth of the hand is left in it, 1 to 0. */
  hand: { left: number }
  seen: Seen[]
  p: Float64Array
}
type K = Kin<Sprawl, Living>

/** The body of its warmth, for `lean` of src/physics/bodyheat.ts: with a rock, or with another kin. */
export const warmthOf = (k: Kin): HeatBody => (k.o as Living).heat
/** How lively its warmth lets it be, 0 to 1: nothing under 8 C, all of it from 26 C. */
export const pepAt = (c: number) => clamp((c - 8) / 18, 0, 1)
/** For the code that says where it goes: by how much to multiply its speed, 0.55 cold to 1.1 warm. */
export const paceOf = (k: Kin): number => mix(0.55, 1.1, (k.p as Sprawl).pep)

// ---- what it leans on ----------------------------------------------------------------------------------------------
/** W for each degree between the left and the right half of its chest, and of its rump, in a young one. */
const ACROSS = 0.3
/** Its skin that lies against a thing, m^2, in a young one: standing beside it, and lying pressed to it. */
const PRESSED = [0.026, 0.034] as const
/** The two halves come to one warmth again, along the closed form for two. */
function even(o: Living, look: Look, minutes: number) {
  const { parts } = o.heat.plan
  o.skew.chest *= Math.exp((-4 * ACROSS * look.scale * minutes * 60) / parts[PART.chest].holds)
  o.skew.rump *= Math.exp((-4 * ACROSS * look.scale * minutes * 60) / parts[PART.rump].holds)
}
/**
 * The part of its body that lies against that thing, for `lean`: one half of chest and rump and the two legs of that side
 * if it is beside it, chest and head if it is before it, rump and tail if it is behind. It is a window on `heat` and not a
 * second store: what goes out through it is gone from there, to the last joule.
 */
function touching(look: Look) {
  return (k: Kin<Sprawl, Living>, touch: Touch): Contact => {
    const { heat, skew } = k.o
    const { parts } = heat.plan
    const { ahead, right } = sideOf(k, touch)
    const half = Math.abs(right) > 0.5
    const side = half ? Math.sign(right) : 0
    const [a, b] = half ? [PART.chest, PART.rump] : ahead > 0 ? [PART.chest, PART.head] : [PART.rump, PART.tail]
    const [ca, cb] = [a, b].map((i) => parts[i].holds * (half ? 0.5 : 1))
    const { t } = heat
    // The two legs there lean on it as well.
    const legs = half ? [0, 1, 2, 3].filter((i) => SIDE[i] === side).map((i) => PART.foot + i) : []
    const all = ca + cb + legs.reduce((n, i) => n + parts[i].holds, 0)
    const now = () => ((t[a] + side * skew.chest) * ca + (t[b] + side * skew.rump) * cb + legs.reduce((n, i) => n + t[i] * parts[i].holds, 0)) / all
    const window = {
      get 0() {
        return now()
      },
      set 0(c: number) {
        const d = c - now()
        t[a] += half ? d / 2 : d
        t[b] += half ? d / 2 : d
        for (const i of legs) t[i] += d
        skew.chest += (side * d) / 2
        skew.rump += (side * d) / 2
      },
    } as unknown as Float64Array
    const area = PRESSED[k.act === 'lie' || k.act === 'sleep' ? 1 : 0] * look.scale ** 2
    return { heat: { plan: { parts: [{ name: 'side', holds: all, skin: area, sole: 0, bask: 0 }], joins: [] }, t: window, film: heat.film, flows: heat.flows }, part: 0, area }
  }
}

/** Which way the sail stands. Never nearer to edge-on than this, seen from here: the least width it shows. */
const LEAST = 0.88
function sailWay(k: Kin): number {
  const c = Math.cos(k.yaw)
  if (Math.abs(c) >= LEAST) return k.yaw
  return (Math.sin(k.yaw) < 0 ? -1 : 1) * Math.acos(LEAST * k.near)
}

/** How it lies in the world: what touches the ground, what is under water, what faces the Sun. */
function lies(k: K, sense: KinSense) {
  const { ground, under, sunny } = k.o
  const { build } = k.p
  const flat = clamp((build.stand - (k.p.chestU.x + k.p.rumpU.x) / 2) / (build.stand - build.low), 0, 1)
  const down = k.air ? 0 : 1
  for (let i = 0; i < 4; i++) ground[i] = k.p.feet[i].swing ? 0 : down
  ground[PART.belly] = down * mix(0.12, 1, flat)
  ground[PART.chest] = ground[PART.rump] = down * flat
  ground[PART.head] = down * (k.head.u.x < build.chin - k.p.chestU.x + 1.6 ? 1 : 0)
  ground[PART.tail] = down * mix(0.1, 1, flat)
  ground[PART.tip] = down * flat * 0.6
  // By how high the lowest and the highest place of each part is, px.
  // In deep water it floats, and its sail stands in the air.
  const deep = k.wade - (k.h - k.z)
  const wet = (i: number, lo: number, hi: number) => (under[i] = clamp((deep - lo) / (hi - lo), 0, 1))
  const u = k.p.chestU.x
  const { chest } = build
  for (let i = 0; i < 4; i++) wet(i, 0, 3)
  wet(PART.belly, u - chest, u)
  wet(PART.chest, u - chest * 0.6, u + chest * 0.7)
  wet(PART.rump, u - chest * 0.6, u + chest * 0.7)
  wet(PART.back, u, u + chest)
  wet(PART.head, u + k.head.u.x - chest, u + k.head.u.x + chest)
  wet(PART.tail, u - chest, u + 2)
  wet(PART.tip, u - chest * 0.5, u + chest)
  const r = LOOKS[k.stage].sail.r
  wet(PART.low, u + chest, u + r * 0.5)
  wet(PART.middle, u + r * 0.5, u + r * 0.75)
  wet(PART.rim, u + r * 0.75, u + r)
  // The Sun: east, up and south, for a face turned straight to it.
  const a = (sense.sun.bearing * Math.PI) / 180
  const h = (sense.sun.height * Math.PI) / 180
  const top = Math.max(0, Math.sin(h))
  const e = Math.sin(a) * Math.cos(h)
  const s = -Math.cos(a) * Math.cos(h)
  const round = 0.25 + 0.6 * top
  for (const i of [PART.chest, PART.rump, PART.head, PART.tail, PART.tip]) sunny[i] = round
  sunny[PART.back] = 0.15 + 0.7 * top
  const way = k.o.stands.x
  // Its two thin faces also take in the light that comes from the sky and off the ground, whichever way it stands.
  const shut = clamp(k.o.fold.x, 0, 1)
  const square = (0.3 + 0.7 * Math.abs(-Math.sin(way) * e + Math.cos(way) * s)) * (1 - 0.8 * shut)
  for (const i of [PART.low, PART.middle, PART.rim]) {
    sunny[i] = square
    k.o.bare[i] = 1 - 0.65 * shut
  }
}

/**
 * The body of a sprawling lizard, with two things of its own: it sits with its rump on the ground and its hind feet beside
 * it, propped up high in front; and glad it leaps higher than others, for it is the wild one.
 */
const lively = (build: SprawlBuild): Plan<Sprawl> => {
  const plan = sprawl(build)
  const sits: SprawlBuild = { ...build, low: build.rump * 0.8 - 0.4, stand: build.stand + 1.6 * build.stride, hipR: build.hipR * 0.5, hipL: build.hipL * 1.04 }
  const leaps: SprawlBuild = { ...build, stride: build.stride * 1.3 }
  return {
    ...plan,
    step(k) {
      k.p.build = k.act === 'sit' ? sits : k.act === 'glad' ? leaps : build
      plan.step(k)
      k.p.build = build
    },
  }
}

/** With less motion its painted warmth is never farther from the true one than this, C: a step and a half of its colours. */
const SEEN_AT_ONCE = 3
const step = (look: Look) => (k: K, sense: KinSense) => {
  const o = k.o
  const p = k.p
  const { t } = o.heat
  const still = k.intent.still === true
  // ---- heat ----
  const settling = o.settling > 0
  if (settling) o.settling--
  else o.wait += DT * sense.rate
  // Worked out ten times a second. Only a portrait is at once where the warmth belongs: with less motion wished for, it
  // warms and cools as slowly as ever.
  const settle = k.intent.settle === true
  if (o.wait >= 0.1 || (settle && !settling)) {
    lies(k, sense)
    const deep = k.act === 'shake' && k.at > 0.3
    stepHeat(o.heat, aroundOf(sense, 0.25, { x: k.vx / 60, y: k.vy / 60 }), o, settle ? 6 : o.wait)
    even(o, look, settle ? 6 : o.wait)
    if (deep) for (let i = 0; i < o.heat.film.length; i++) o.heat.film[i] = Math.min(o.heat.film[i], 0.05)
    o.wait = 0
  }
  // With less motion wished for, its colours do not creep all the time. They wait, and then all change together.
  const { shown, skew } = o
  const m = t.length
  let off = !still || settle || settling
  for (let i = 0; i < m && !off; i++) off = Math.abs(shown[i] - t[i]) > SEEN_AT_ONCE
  if (off || Math.abs(shown[m] - skew.chest) + Math.abs(shown[m + 1] - skew.rump) > SEEN_AT_ONCE) {
    shown.set(t)
    shown[m] = skew.chest
    shown[m + 1] = skew.rump
  }
  p.pep = pepAt((t[PART.back] + t[PART.chest] + t[PART.rump]) / 3)
  p.hot = p.hot ? sense.ground.surfaceC > 34 : sense.ground.surfaceC > 36
  // Cold, it blinks so slowly that its eyes are shut for half the time.
  const slow = (p.pep < 0.2 || p.drowsy) && !still && k.act !== 'glad' && Math.sin(k.t * 1.9 + k.seed) < -0.1
  const lid = slow ? 0 : p.lid
  if (k.open.x > lid) {
    k.open.x = lid
    k.open.v = 0
  }

  // ---- rain and a hand ----
  const minutes = settling ? 0 : DT * sense.rate
  if (still) o.drops.length = 0
  else {
    for (const d of o.drops) d.age += minutes
    o.dropIn -= minutes * Math.min(6, sense.rain * 2.2)
    if (o.dropIn < 0 && sense.rain > 0) {
      o.dropIn = 0.5 + roll(k.dice)
      // Falling rain is about as warm as a wet thing in that air.
      const d = { v: roll(k.dice), e: 0.15 + 0.85 * roll(k.dice), c: (sense.airC + 2 * sense.dewPointC) / 3 - 1, age: 0 }
      const old = o.drops.findIndex((q) => q.age > DROP_FADE)
      if (old >= 0) o.drops[old] = d
      else if (o.drops.length < 16) o.drops.push(d)
    }
  }
  // While the hand lies there the skin under it goes to its warmth, and afterwards back to that of the skin round it.
  if (k.intent.hand) o.hand.left += (1 - o.hand.left) * (settle ? 1 : 1 - Math.exp(-minutes / 0.8))
  else if (o.hand.left > 0) o.hand.left = o.hand.left < 0.02 ? 0 : o.hand.left * Math.exp(-minutes / HAND_FADE)

  // ---- the sail ----
  // Cold and with no Sun it keeps its sail half shut. When the Sun comes, or warmth, or a warm hand, it rises and opens.
  const cold = o.hand.left > 0.08 ? 0 : Math.min(1 - ramp01(t[PART.back], 5, 13), 1 - ramp01(sense.sun.lit * sense.sun.day, 0.15, 0.4)) * 0.32
  // Lying in the Sun it keeps its sail up until it is warm, and only then folds it.
  const bask = k.act === 'lie' && sense.sun.lit > 0.4 && t[PART.back] < 20
  if (still) {
    o.fold.x = bask ? 0 : Math.max(cold, p.fold)
    o.fold.v = 0
    o.stands.x = sailWay(k)
    o.stands.v = 0
  } else {
    follow(o.fold, bask ? 0 : Math.max(cold, p.fold), k.act === 'stand' && p.scene === 'none' ? 3.2 : p.foldW, p.foldW > 20 ? 0.42 : 0.62)
    o.fold.x = clamp(o.fold.x, -0.14, 1.04)
    followAngle(o.stands, sailWay(k), 15, 0.62)
  }
  const w = sense.wind(0.5)
  const n = still ? 0 : 1
  const wx = w.x * GUST - k.vx * n
  const wy = w.y * GUST - k.vy * n
  const c = Math.cos(o.stands.x)
  const s = Math.sin(o.stands.x)
  // Only the wind that comes from the side fills it.
  const push = -wx * s + wy * c
  const flap = still ? 0 : Math.sin(k.t * 10 + k.seed) * Math.min(0.5, Math.abs(push) * 0.004)
  const most = look.sail.r * 0.2
  follow(o.lean, clamp(push * 0.024 * look.scale + (still ? 0 : k.vyaw * -0.5), -most, most) + flap, 13, still ? 1 : 0.3)
  follow(o.trail, clamp(-(k.vx * c + k.vy * s) * 0.016 * n - (k.ax * c + k.ay * s) * 0.004 * n, -most, most), 14, still ? 1 : 0.35)

  // ---- the tail: the wave of its back runs on down it ----
  const sy = Math.sin(k.yaw)
  const asleep = k.act === 'sleep'
  // Lying beside the child it lays its tail round the feet of the child.
  const child = k.act === 'lie' ? k.intent.child : undefined
  let to = asleep ? p.curl : sy * k.near * (Math.abs(sy) > 0.8 ? 1 : 0.7)
  if (child) {
    const l = ((child.y - k.y) / SP) * Math.cos(k.yaw) - (child.x - k.x) * sy
    if (Math.abs(l) < 60 && Math.hypot(child.x - k.x, child.y - k.y) < 36) to = l < 0 ? -2.4 : 2.4
  }
  o.tail += (to - o.tail) * 0.08
  const rest = k.strands[0]?.rest
  if (rest) {
    const from = look.tail
    const m = from.length / 3
    const wag = still ? 0 : k.act === 'glad' ? 0.34 * Math.sin(k.t * 17 - 1) : k.act === 'ask' ? 0.2 * Math.sin(k.t * 6) : p.scene === 'dance' ? 0.2 * Math.sin(k.t * 8) : 0.05 * Math.sin(k.t * 1.1)
    // Going away from us it hangs over the middle of its rump, always, and swings from there to one side and the other.
    const away = asleep ? 0 : smooth((-sy - 0.55) / 0.35)
    const wave = still ? 0 : p.moving * mix(0.27, 0.2, p.run)
    // The faster it steps the less so heavy a tail can follow. From behind its swing is all that one sees of it: there it
    // swings on at its own pace.
    o.sway.at = (o.sway.at + Math.min((p.phase - o.sway.was + 1) % 1, 1.7 * DT)) % 1
    o.sway.was = p.phase
    const droop = clamp(1 - p.pep * 1.6, 0, 0.8) + (k.act === 'lie' || asleep ? 1 : 0)
    const lift = p.run * p.moving * 0.5
    // Coming to us it hangs low behind the body: raised at its side it would look like an arm.
    const front = asleep ? 0 : smooth((sy - 0.74) / 0.22)
    for (let j = 1; j < m; j++) {
      const q = j / (m - 1)
      // Held aside when it would be hidden, and curled round it in its sleep.
      const bend = (o.tail * 0.62 * q * (1 - away) + (wag + wave * mix(Math.sin(p.phase * TAU - 1.1 - q * 2.2), Math.sin(o.sway.at * TAU - 1.1 - q * 1.6), away)) * (0.5 + 1.2 * q)) * (1 - 0.55 * front)
      if (asleep) {
        // Round its side and up to its nose, flat on the ground.
        const a = Math.PI - 1.45 * q
        const wide = mix(p.build.spine / 2 + p.build.rump + 1.5, p.build.chest + p.build.headF * 1.35, q)
        rest[j * 3] = p.build.spine / 2 + wide * Math.cos(a)
        rest[j * 3 + 1] = p.curl * wide * Math.sin(a)
        rest[j * 3 + 2] = -p.rumpU.x + mix(look.tailR[0], look.tailR[1], q) + 0.4
        continue
      }
      const f = from[j * 3]
      rest[j * 3] = f * Math.cos(bend)
      rest[j * 3 + 1] = -f * Math.sin(bend)
      const ground = -p.build.stand + look.tailR[1] + 1.2
      rest[j * 3 + 2] = mix(from[j * 3 + 2] + lift * -f * 0.5, Math.max(ground, -p.rumpU.x + mix(look.tailR[0], look.tailR[1], q) + 0.4), Math.min(1, Math.max(droop, front * 0.85, away * 0.8)))
    }
  }
}

// ---- drawing ------------------------------------------------------------------------------------------------------
const poly: number[] = []
const tubeAt: number[] = []
const angles: number[] = []
const rays: number[] = []
const longs: number[] = []
const spot3 = [0, 0, 0]

function draw(ink: Ink, look: Look, k: K, paper: Paper) {
  const { head, mid, chest, rump } = k.frames
  const o = k.o
  const t = o.shown
  const { build } = look
  const q = o.p
  // A picture changes when a part is a quarter of a degree warmer.
  const T = (i: number) => Math.round(t[i] * 4) / 4
  for (let i = 0; i < t.length; i++) paper.key(T(i))
  paper.key(k.p.blep ? 1 : 0)
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.7 : 0.45) * 8) / 8
  const bodyZ = mid.o[2]
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const shoulder = T(PART.chest)
  const hip = T(PART.rump)
  const belly = T(PART.belly)
  const back = T(PART.back)
  // One side of it may be colder than the other: it leans on something there, or did.
  const skewC = Math.round(t[o.heat.t.length] * 4) / 4
  const skewR = Math.round(t[o.heat.t.length + 1] * 4) / 4
  paper.key(skewC)
  paper.key(skewR)

  // Going away, its head is beyond its shoulders, but always before the sail, or there would be no face to it.
  const headZ = mid.F[2] < -0.3 && k.act !== 'sleep' ? bodyZ - 0.5 : Math.max(head.o[2], bodyZ - 30) + 40

  // ---- the sail, behind its back ----
  sail(ink, look, k, paper, bodyZ - 3, T)

  // ---- legs, held out to the sides. Asleep they are under it ----
  const asleep = k.act === 'sleep' && (k.at > 0.95 || k.intent.still === true)
  for (let i = 0; i < 4 && !asleep; i++) {
    const ft = k.p.feet[i]
    const fore = FORE[i]
    const fr = fore ? chest : rump
    const r = fore ? build.chest : build.rump
    place(fr, fore ? build.hipF - build.spine / 2 : build.spine / 2 - build.hipR, r * 0.62 * SIDE[i], -r * 0.1, q)
    // A foot that waves is held up beside its face: a short arm of a lizard, no higher than its brow.
    const wave = ft.h > 5 * look.scale && !k.air && mid.F[2] > -0.45
    const high = ft.h > 5 * look.scale && !k.air ? 5 * look.scale + (ft.h - 5 * look.scale) * 0.46 : ft.h
    // Out at its own side. Seen from the side that is before its face, so there it is held behind its eye.
    const outward = -SIDE[i] * Math.sin(k.yaw)
    const fx = wave ? clearOfEyes(look, head, ft.x - rx, Math.sign(outward > 0.5 || outward < -0.5 ? outward : -Math.cos(k.yaw))) : ft.x - rx
    const fy = ft.y - ry - high * CP
    const fz = ((ft.y - k.y) / SP) * CP + high * SP
    const [r0, r1] = look.leg
    const ankle = fy - look.foot * 0.9
    // The elbow is out beside the body and as high as the foot lets it be. In a wave the arm is one soft bow.
    const kx = mix(q[0], fx, wave ? 0.62 : 0.72)
    const ky = wave ? Math.max(q[1], fy) + r0 * 0.7 : mix(q[1], ankle, 0.42)
    const near = (fore ? 1 : -1) * mid.F[2] * build.hipF * 0.8 + SIDE[i] * mid.L[2] * build.hipL > 0.5
    const z = wave ? headZ + (mid.F[2] < 0.3 ? 3 : -2) : near ? bodyZ + 3 + fz * 0.05 : bodyZ - 4 + fz * 0.05
    const away = near || wave ? 0 : -0.14
    const foot = T(PART.foot + i)
    const top = fore ? shoulder + SIDE[i] * skewC : hip + SIDE[i] * skewR
    const warm = (s: Spot) => {
      s.ramp = ink.skin[heatStep(mix(top, foot, clamp(s.along * 1.4 - 0.3, 0, 1)))]
      s.t += PALE
    }
    // From behind a dark line parts thighs, rump and tail.
    paper.part({ z, ramp: ink.skin[heatStep(top)], bias: wave ? 0.1 : away, k: 2, shade: wave ? 2 : 1, tint: warm, thin: true, soft: !wave && mid.F[2] > -0.5 })
    paper.limb(q[0], q[1], q[2], r0 * 1.15, kx, ky, (q[2] + fz) / 2, r0, 0, 0.5)
    paper.limb(kx, ky, (q[2] + fz) / 2, r0, fx, ankle, fz, r1, 0.5, 1)
    // A flat foot with three round toes.
    const c = Math.cos(k.yaw + SIDE[i] * 0.35)
    const s = Math.sin(k.yaw + SIDE[i] * 0.35)
    const R = look.foot
    const floor = Math.round(fy) + 1
    const nails = [-1, 0, 1].map((n) => wave ? [Math.round(fx + n * R * 1.15 - 0.5), Math.round(fy - R * (n ? 1.6 : 2.05))] : [Math.round(fx + c * R * 0.95 - s * n * R * 0.72 - 0.5), Math.min(floor - 1, Math.round(fy - R * 0.3 + (s * R * 0.95 + c * n * R * 0.72) * SP))])
    // The sole of a waving foot is seen, and it is paler.
    paper.part({ z: z + 0.4, ramp: (wave ? ink.jaw : ink.skin)[heatStep(foot)], bias: wave ? 0.06 : away + 0.05, shade: 0, k: wave ? 0.5 : 1, floor, thin: true, bare: !wave, after: (p) => {
      for (const [x, y] of nails) if (p.mine(x, y)) p.dot(x, y, ink.nail)
    } })
    if (wave) {
      // A round palm and three spread toes.
      paper.limb(fx, fy + R * 0.3, fz + 1, R * 0.8, fx, fy - R * 0.5, fz + 1, R)
      for (const n of [-1, 0, 1]) paper.limb(fx + n * R * 0.6, fy - R * 0.7, fz + 1.4, R * 0.4, fx + n * R * 1.15, fy - R * (n ? 1.5 : 1.95), fz + 1.4, R * 0.36)
    }
    else paper.limb(fx - c * 0.4, fy - R * 0.62, fz + 1, R * 0.86, fx + c * R * 0.7, fy - R * 0.5 + s * R * 0.7 * SP, fz + 1, R * 0.86)
  }

  // ---- the body ----
  const long = build.spine / 2 + build.chest * 0.85
  const skin = (s: Spot) => {
    const f = clamp(s.f / long, -1, 1)
    const u = clamp(s.u / build.chest, -1, 1)
    const flank = mix(hip, shoulder, (f + 1) / 2)
    const side = mix(skewR, skewC, (f + 1) / 2) * clamp((s.l / build.chest) * 1.8, -1, 1) * (1 - 0.8 * Math.max(0, u))
    const g = side + (u < 0 ? mix(flank, belly, Math.min(1, -u * 1.5)) : mix(flank, back, Math.min(1, u * 1.4)))
    // The same warmth everywhere, but a paler belly, and a back with four dark saddles.
    s.ramp = (u < -0.3 && f > -0.7 ? ink.jaw : ink.skin)[heatStep(g)]
    // In one even warmth, too, its back is a tone apart from what is under it.
    if (u > 0.25) s.t -= DUSK
    else if (u < -0.3) s.t += PALE
    if (u > 0.2) {
      const q = Math.abs((((f + 1) * 2) % 1) - 0.5)
      if (q < (u - 0.2) * 0.42) s.t -= 0.22
    }
  }
  paper.part({ z: bodyZ, ramp: ink.skin[heatStep(shoulder)], k: 5, grad: 0.24, bias: mid.F[2] < -0.5 ? -0.05 : 0, frame: mid, tint: skin, shade: 1, after: (p) => freckles(p, look, mid) })
  paper.ball(rump, 0, 0, 0, build.rump + breath * 0.3, build.rump * 1.1 + breath * 0.5, build.rump * 0.96 + breath * 0.3)
  paper.ball(mid, 0, 0, 0, long * 0.7, build.chest * 1.12 + breath * 0.8, build.chest * 0.96)
  paper.ball(chest, 0, 0, 0, build.chest * 0.98 + breath * 0.3, build.chest * 1.06 + breath * 0.5, build.chest + breath * 0.3)

  // ---- tail ----
  const tail = k.strands[0].p
  const n = tail.length / 3
  // Seen from behind it points at us. It is thinner there and soon comes to its tip, or it would look like a third leg.
  const slim = asleep ? 0 : smooth((-rump.F[2] - 0.3) / 0.4)
  tubeAt.length = 0
  for (let j = 0; j < n; j++) tubeAt.push(tail[j * 3], tail[j * 3 + 1], tail[j * 3 + 2], mix(look.tailR[0], look.tailR[1], Math.pow(j / (n - 1), mix(0.8, 0.62, slim))) * (1 - 0.2 * slim))
  const mids = T(PART.tail)
  const tip = T(PART.tip)
  paper.part({ z: asleep ? bodyZ + 6 : rump.F[2] < -0.6 ? bodyZ + 9 : rump.F[2] < -0.12 ? bodyZ + 1.5 : bodyZ - 6, ramp: ink.skin[heatStep(mids)], k: 1.5, shade: 1, bias: rump.F[2] < -0.6 ? 0.12 : 0, thin: true, tint: (s) => {
    s.ramp = ink.skin[heatStep(s.along < 0.45 ? mix(hip, mids, s.along / 0.45) : mix(mids, tip, (s.along - 0.45) / 0.55))]
  } })
  paper.tube(tubeAt, n, 3)

  // ---- head ----
  const hz = headZ
  const [hf, hl, hu] = look.head
  const [sf, su, srf, srl, sru] = look.snout
  const hot = T(PART.head)
  const face = ink.skin[heatStep(hot)]
  const jaw = ink.jaw[heatStep(hot)]
  // A crown of soft leaves round the back of its head, a pair above and a pair at the cheeks: seen from every side.
  // They are thin like the sail, so they go by Sun and air as it does.
  const { crown } = look
  const thinC = mix(hot, T(PART.rim), 0.75)
  const leaf = (s: Spot) => {
    s.ramp = ink.skin[heatStep(mix(hot, thinC, clamp(s.along * 1.3 - 0.1, 0, 1)))]
  }
  for (let i = 0; i < CROWN.length; i++) {
    const [cf, cl, cu, size] = CROWN[i]
    if (cl === 0 && crown.n < 5) continue
    place(head, cf * hf * 0.8, cl * hl * 0.8, cu * hu * 0.8, q)
    const reach = crown.long * size
    place(head, cf * (hf + reach) - reach * 0.3, cl * (hl + reach), cu * (hu + reach), q, 3)
    paper.part({ z: hz + (q[5] > head.o[2] + 2.5 ? 1.2 : -0.6) + i * 0.01, ramp: face, bias: 0.05, shade: 1, thin: true, soft: true, tint: leaf })
    paper.limb(q[0], q[1], q[2], crown.r * size, q[3], q[4], q[5], crown.r * 0.62 * size, 0, 1)
  }
  const neck = -hf * 0.35
  paper.part({ z: hz, ramp: face, k: 2.6, grad: 0.1, shade: 3, frame: head, group: 1, tint: (s) => {
    s.t += PALE
    // The top of its head is in the Sun as its back is.
    if (s.u > 0) s.ramp = ink.skin[heatStep(hot + (back - shoulder) * 0.8 * Math.min(1, s.u / hu))]
    // Under its long smile everything is paler.
    if (s.f > neck && s.u < su + 0.7 + Math.abs(s.l) * 0.1 - (s.f < sf ? (sf - s.f) * 0.12 : 0)) {
      s.ramp = jaw
      s.t += 0.1
    }
  }, after: (p) => faceOf(ink, look, k, p, heatStep(hot)) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, sf, 0, su, srf, srl, sru)

  haze(ink, look, k, paper, hz + 9)
}

/**
 * Where a waving hand is held so that both eyes are seen, with two px and more between them and it. `side`: 1 if it
 * goes to the right of them, -1 to the left.
 */
function clearOfEyes(look: Look, head: Frame, x: number, side: number): number {
  const { at, out, w } = look.eye
  const wide = w / 2 + look.foot * 1.55 + 4.4
  let to = x
  for (const e of [-1, 1]) {
    if (Math.cos(out) * head.F[2] + Math.sin(out) * e * head.L[2] + 0.1 * head.U[2] < 0.26) continue
    const eye = head.o[0] + at[0] * head.F[0] + at[1] * e * head.L[0] + at[2] * head.U[0]
    if ((to - eye) * side < wide) to = eye + side * wide
  }
  return to
}

/** By how much lighter its legs, belly and face are drawn than its flanks, and by how much darker its back, at every warmth. */
const PALE = 0.13
const DUSK = 0.16
/** The leaves of its crown: which way each points on the head, forward, right and up, and how long it is. */
const CROWN = [[-0.42, 0, 0.92, 1], [-0.3, -0.62, 0.74, 1], [-0.3, 0.62, 0.74, 1], [-0.52, -0.92, 0.12, 0.85], [-0.52, 0.92, 0.12, 0.85]]
/** A few lighter scales on its flanks and back, always at the same places. */
const SCALES = [[-0.7, 0.8, 0.45], [-0.32, 0.86, 0.62], [0.12, 0.9, 0.5], [-0.5, 0.98, 0.1], [-0.05, 1, 0.12], [-0.9, 0.4, 0.75], [-1.05, 0.2, 0.3]]
function freckles(p: Paper, look: Look, mid: Frame) {
  const { build } = look
  const long = build.spine / 2 + build.chest * 0.8
  const wide = look.scale > 0.9 ? 2 : 1
  for (const side of [-1, 1])
    for (const [f, l, u] of SCALES) {
      if (f * 0.7 * mid.F[2] + l * side * mid.L[2] + u * mid.U[2] < 0.5) continue
      place(mid, f * long, l * side * build.chest, u * build.chest, spot3)
      const x = Math.round(spot3[0])
      const y = Math.round(spot3[1])
      for (let i = 0; i < wide; i++) if (p.mine(x + i, y)) p.bump(x + i, y, 0.27)
    }
}

/** A half sun of thin skin on soft rays. Folded, the rays lie together along its back like a shut fan. */
function sail(ink: Ink, look: Look, k: K, paper: Paper, z: number, T: (i: number) => number) {
  const o = k.o
  const { mid } = k.frames
  const fr = o.sail
  const S_ = look.sail
  const way = snap(o.stands.x, TAU / 72)
  aimFrame(fr, way, 0, 0)
  // Just as it swings over from one side to the other it is thin, but it is there.
  if (Math.abs(fr.F[0]) < 0.32) fr.F[0] = fr.F[0] < 0 ? -0.32 : 0.32
  // Half shut (a cold morning) it is still a fan with points, about two thirds as wide as in the Sun: so the first part of
  // the way does little, and the last lays it down along the back.
  const drawn = o.fold.x > 0 ? Math.pow(Math.min(1, o.fold.x), 1.6) + Math.max(0, o.fold.x - 1) : o.fold.x
  const fold = Math.round(drawn * 32) / 32
  const shut = clamp(fold, 0, 1)
  // Shut, it lies on top of its back.
  const side = mid.L[2] >= 0 ? 1 : -1
  place(mid, mix(S_.f, look.build.spine * 0.42, shut), side * look.build.chest * 0.34 * shut, mix(S_.u, look.build.chest * 0.76, shut * shut), fr.o)
  fr.o[0] = Math.round(fr.o[0])
  fr.o[1] = Math.round(fr.o[1])
  // Blown aside, and trailing behind: how far the tips are moved on the paper.
  const lean = Math.round(o.lean.x * 2) / 2
  const back = Math.round(o.trail.x * 2) / 2
  const dx = -Math.sin(way) * lean + Math.cos(way) * back
  const dy = (Math.cos(way) * lean + Math.sin(way) * back) * SP
  const { n, r } = S_
  const breath = 1 + 0.012 * Math.round(k.chest * 2)
  angles.length = longs.length = 0
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1)
    // The front ray folds down first, and the others follow it.
    const own = clamp(fold * 1.5 - v * 0.5, -0.14, 1)
    const open = mix(S_.from, S_.to, v)
    const c = v * 2 - 1
    angles.push(mix(open, 2.94 + 0.5 * v, own))
    longs.push(r * mix((1 - (1 - S_.ends) * c * c) * (v > 0.5 ? 1 : 0.97), 0.52 - 0.06 * Math.abs(c), Math.max(0, own)) * breath)
  }
  const at = (a: number, l: number) => {
    const b = (l / r) * Math.sqrt(l / r)
    const f = Math.cos(a) * l
    const u = Math.sin(a) * l
    poly.push(fr.o[0] + f * fr.F[0] + u * fr.U[0] + dx * b, fr.o[1] + f * fr.F[1] + u * fr.U[1] + dy * b)
  }
  const wide = (S_.to - S_.from) / (n - 1)
  const pleat = shut > 0.7
  const heat = [T(PART.back), T(PART.low), T(PART.middle), T(PART.rim)]
  const from = look.build.chest * 0.8 / r
  /** Its warmth, from its root (0) to its rim (1). */
  const warmth = (e: number) => e < 0.25 ? mix(heat[0], heat[1], e / 0.25) : e < 0.58 ? mix(heat[1], heat[2], (e - 0.25) / 0.33) : mix(heat[2], heat[3], Math.min(1, (e - 0.58) / 0.34))
  // From a pixel back to its place in the sheet.
  const det = 1 / (fr.F[0] * fr.U[1] - fr.F[1] * fr.U[0] || 1e-3)
  const [F0, F1] = fr.F
  const [U0, U1] = fr.U
  const blown = dx !== 0 || dy !== 0
  const wideRay = r > 24 ? 0.8 : 0.62
  rays.length = 0
  for (const a of angles) rays.push(Math.cos(a), Math.sin(a))
  const thin = Math.abs(fr.F[0]) < 0.6 ? 1.5 : 1
  const tint = (s: Spot) => {
    let x = s.x + 0.5 - fr.o[0]
    let y = s.y + 0.5 - fr.o[1]
    // Once more is enough to take the lean away again.
    const X = x
    const Y = y
    let f = (x * U1 - y * U0) * det
    let u = (y * F0 - x * F1) * det
    let l = Math.sqrt(f * f + u * u)
    if (blown) {
      const b = (l / r) * Math.sqrt(l / r)
      x = X - dx * b
      y = Y - dy * b
      f = (x * U1 - y * U0) * det
      u = (y * F0 - x * F1) * det
      l = Math.sqrt(f * f + u * u)
    }
    // How far it is from the rays on both sides of it, px.
    let i = 0
    let d0 = u * rays[0] - f * rays[1]
    let d1 = f * rays[3] - u * rays[2]
    while (i < n - 2 && d1 < 0) {
      i++
      d0 = -d1
      d1 = f * rays[i * 2 + 3] - u * rays[i * 2 + 2]
    }
    const v = clamp(d0 / (d0 + d1 || 1), 0, 1)
    const far = mix(longs[i], longs[i + 1], v)
    const e = clamp((l / far - from) / (1 - from), 0, 1)
    s.ramp = ink.skin[heatStep(warmth(e))]
    // Rays are light, with a dark crease on the side away from the light. Near the root there is no room for them.
    s.t = 0.6
    if (d0 + d1 > 3.6 * thin) {
      if (Math.min(d0, d1) < wideRay * thin) s.t = 0.8
      else if ((F0 > 0 ? d1 : d0) < (wideRay + 1.1) * thin) s.t = 0.4
    }
    // Shut, only its folds are seen: light and dark by turns.
    if (pleat) s.t = i % 2 ? 0.8 : 0.4
    if (e < 0.05) s.t -= 0.2
  }
  /** Where a place in the sheet is on the paper: v from the front ray (0) to the last (1), e from its root to its rim. */
  const spotAt = (v: number, e: number, out: number[]) => {
    const q = clamp(v, 0, 1) * (n - 1)
    const i = Math.min(n - 2, Math.floor(q))
    poly.length = 0
    at(mix(angles[i], angles[i + 1], q - i), mix(longs[i], longs[i + 1], q - i) * S_.web * mix(from, 1, e))
    out[0] = Math.round(poly[0] - 0.5)
    out[1] = Math.round(poly[1] - 0.5)
  }
  paper.part({ z: shut > 0.75 ? z + 2 : z, ramp: ink.skin[heatStep(heat[3])], tint, thin: true, shade: 1, k: 0.4, after: (p) => {
    drops(ink, look, k, p, shut, warmth, spotAt)
    if (shut < 0.3) print(ink, look, k, p, warmth, spotAt)
  } })
  // One piece of skin with a point at the end of each ray. Nearly edge on, the points would only be rags.
  const deep = mix(1, S_.web, clamp((Math.abs(fr.F[0]) - 0.2) / 0.3, 0, 1))
  poly.length = 0
  at(angles[0] - 0.12, 2)
  for (let i = 0; i < n; i++) {
    const a = angles[i]
    at(a - 0.55 / r, longs[i] - 0.4)
    at(a + 0.55 / r, longs[i] - 0.4)
    if (i === n - 1) break
    const b = angles[i + 1]
    const gap = b - a
    const low = Math.min(longs[i], longs[i + 1])
    const l = low * mix(0.96, deep, clamp(((gap / wide) * r - 0.35 * r) / (0.3 * r), 0, 1))
    at(a + gap * 0.2, mix(l, longs[i], 0.36))
    at(a + gap * 0.5, l)
    at(a + gap * 0.8, mix(l, longs[i + 1], 0.36))
  }
  at(angles[n - 1] + 0.12, 2)
  paper.flat(poly, poly.length / 2, mid.o[2], 1)
}

/**
 * Rain on it. A drop is colder than the skin it hits, and leaves a dark spot that fades as the skin there warms again.
 * Where the skin is no warmer than the rain there is no spot.
 */
const DROP_FADE = 2.4
function drops(ink: Ink, look: Look, k: K, p: Paper, shut: number, warmth: (e: number) => number, spotAt: (v: number, e: number, out: number[]) => void) {
  if (shut > 0.5) return
  for (const d of k.o.drops) {
    if (d.age > DROP_FADE) continue
    const g = warmth(d.e)
    const cold = Math.min(g, mix(d.c, g, smooth(d.age / DROP_FADE)))
    const s = heatStep(cold)
    if (s >= heatStep(g)) continue
    spotAt(d.v, d.e, spot3)
    const [x, y] = spot3
    // It spreads and shrinks again.
    const big = look.scale > 0.9 && d.age < DROP_FADE * 0.6
    const c = ink.p.of(ink.skin[s], 3)
    if (p.mine(x, y)) p.dot(x, y, c)
    if (p.mine(x, y + 1)) p.dot(x, y + 1, c)
    if (big) {
      if (p.mine(x + 1, y)) p.dot(x + 1, y, c)
      if (p.mine(x + 1, y + 1)) p.dot(x + 1, y + 1, c)
      if (d.age < 0.2 && p.mine(x, y - 1)) p.dot(x, y - 1, ink.shine)
    }
  }
}

/** The print of the hand of a child: three fingers, one more, and a thumb. */
const HAND = ['..H.H...', 'H.H.H...', 'H.H.H..H', 'HHHHH.HH', '.HHHHHH.', '.HHHHH..', '..HHH...']
const HAND_SMALL = ['.H.H..', '.H.H.H', '.HHHHH', '.HHHH.', '..HH..']
function print(ink: Ink, look: Look, k: K, p: Paper, warmth: (e: number) => number, spotAt: (v: number, e: number, out: number[]) => void) {
  const { left } = k.o.hand
  if (left <= 0) return
  const rows = look.scale > 0.9 ? HAND : HAND_SMALL
  spotAt(0.6, 0.62, spot3)
  const x = spot3[0] - (rows[0].length >> 1)
  const y = spot3[1] - (rows.length >> 1)
  const flip = k.o.sail.F[0] < 0
  const g = warmth(0.62)
  const s = heatStep(mix(g, HAND_C, left))
  if (s === heatStep(g)) return
  // On a warmer sail it is dark in the folds too.
  const c = ink.p.of(ink.skin[s], s < heatStep(g) ? 2 : 3)
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const X = x + (flip ? rows[j].length - 1 - i : i)
      if (rows[j][i] === 'H' && p.mine(X, y + j)) p.dot(X, y + j, c)
    }
}

/** Air that is much warmer than the rest wavers as it rises. Only over the hottest part, and only when it is hot. */
const HAZE_C = 36
function haze(ink: Ink, look: Look, k: K, paper: Paper, z: number) {
  const t = k.o.shown
  const hot = Math.max(t[PART.rim], t[PART.back])
  if (hot < HAZE_C || k.act === 'sleep') return
  const time = k.intent.still ? 0 : Math.floor(k.t * 7)
  paper.key(time)
  paper.key(hot > HAZE_C ? 1 : 0)
  const fr = k.o.sail
  const r = look.sail.r
  const down = clamp(k.o.fold.x, 0, 1)
  paper.part({ z, ramp: ink.skin[7], ghost: true, after: (p) => {
    for (const i of [-1, 0, 1]) {
      const x = Math.round(fr.o[0] + fr.U[0] * r + i * look.scale * 7 - down * fr.F[0] * r * 0.5)
      const y = Math.round(fr.o[1] + fr.U[1] * r * mix(1, 0.35, down) - 3 + (i ? 3 : 0))
      const long = i ? 4 : 6
      for (let j = 0; j < long; j++) p.dot(x + Math.round(Math.sin((j + time + i * 2) * 0.9) * 0.9), y - j, ink.haze, true)
    }
  } })
}

// ---- its face -------------------------------------------------------------------------------------------------------
const NOSE = ['n.n']
const NOSE_WIDE = ['n..n']
const SMILE: Record<number, string[]> = {
  4: ['m......m', '.mmmmmm.'],
  5: ['m..........m', '.mm......mm.', '...mmmmmm...'],
  6: ['m.............m', '.mm.........mm.', '...mmmmmmmmm...'],
}
const OPEN: Record<number, string[]> = {
  4: ['mmmmmmmm', '.dttttd.', '..dddd..'],
  5: ['m..........m', '.mmmmmmmmmm.', '..ddttttdd..', '....dddd....'],
  6: ['m.............m', '.mmmmmmmmmmmmm.', '..dddtttttddd..', '...dtttttttd...', '.....ddddd.....'],
}
const FLAT_ = ['.mmmmm.']
const OH = ['.mm.', 'mddm', '.mm.']
const CHEW = ['..mmmmm', '.mm....']
/** Seen from the side: the smile runs back under the eye. */
const SIDE_: Record<number, string[]> = { 4: ['m....', '.mmmm'], 5: ['m......', '.mm....', '..mmmmm'], 6: ['m........', '.mm......', '...mmmmmm'] }
const SIDE_OPEN: Record<number, string[]> = { 4: ['mmmmm', '.dttt', '..ddd'], 5: ['m......', '.mmmmmm', '..dtttt', '...dddd'], 6: ['m........', '.mmmmmmmm', '..ddttttt', '...dttttt', '....ddddd'] }

function faceOf(ink: Ink, look: Look, k: K, p: Paper, warm: number) {
  const head = k.frames.head
  const spec: EyeSpec = {
    at: look.eye.at, out: look.eye.out, w: look.eye.w, h: look.eye.h,
    ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.jaw[warm], 3) },
  }
  const size = look.eye.w
  const seen = eyes(p, k, head, spec, k.o.seen)
  cheeks(p, seen, ink.blush, size > 4 ? 3 : 2, size > 5 ? 2 : 1)
  const { view, right } = faceView(head)
  if (view === 3) return
  const [sf, su, srf, , sru] = look.snout
  const letters = { n: ink.dark, m: ink.mouth, d: ink.dark, t: ink.tongue }
  place(head, sf + srf * 0.7, 0, su + sru * 0.5, spot3)
  const x = Math.round(spot3[0])
  const y = Math.round(spot3[1])
  const mouth = k.face.mouth
  const drop = size > 5 ? 3 : 2
  const blep = k.p.blep && mouth !== 'o'
  if (view < 2) {
    const shift = view ? (right ? 1 : -1) : 0
    const nose = size > 5 ? NOSE_WIDE : NOSE
    stamp(p, x - (nose[0].length >> 1) + shift, y - 1, nose, letters)
    const m = mouth === 'open' ? OPEN[size] : mouth === 'flat' ? FLAT_ : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : SMILE[size]
    const mx = x - (m[0].length >> 1) - shift * (size > 4 ? 2 : 1)
    stamp(p, mx, y + drop - 1, m, letters)
    if (blep) tongue(p, ink, x - shift, y + drop + m.length - 1, size)
  } else {
    p.mine(x - (right ? 1 : 0), y - 1) && p.dot(x - (right ? 1 : 0), y - 1, ink.dark)
    const m = mouth === 'open' ? SIDE_OPEN[size] : mouth === 'o' ? OH : SIDE_[size]
    // Written for a face that looks to the right.
    stamp(p, right ? x - m[0].length + 1 : x, y + drop - 1, m, letters, !right)
    if (blep) tongue(p, ink, right ? x - 1 : x, y + drop + m.length - 1, size)
  }
}
function tongue(p: Paper, ink: Ink, x: number, y: number, size: number) {
  const w = size > 4 ? 3 : 2
  for (let j = 0; j < (size > 5 ? 3 : 2); j++) for (let i = 0; i < w; i++) if (j < 2 || i === 1) p.dot(x - (w >> 1) + i, y + j, ink.tongue)
}

// ---- together -------------------------------------------------------------------------------------------------------
function design(stage: Stage, _seed: number, own?: unknown): Design<Sprawl, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  // Warm air is thin: most of what is behind it is seen.
  ink.p.words[ink.haze] = (ink.p.words[ink.haze] & 0xffffff) | (0x70 << 24)
  const kept = (own as EmberOwn | undefined)?.warm
  return {
    pal: ink.p,
    size: look.size,
    plan: lively(look.build),
    strands: [{ on: 'tail', rest: look.tail, k0: 620, k1: 300, damp: 11, drag: 1.4, weight: 14, flap: 0.12 }],
    make: (k) => {
      const plan = lizard(look.scale)
      const m = plan.parts.length
      const o: Living = {
        heat: newHeat(plan, k.sense.airC), skew: { chest: 0, rump: 0 }, shown: new Float64Array(m + 2), wait: 0, settling: 50, ground: new Float64Array(m), under: new Float64Array(m), sunny: new Float64Array(m),
        fold: s0(), stands: s0(sailWay(k)), lean: s0(), trail: s0(), tail: 0, sway: { at: 0, was: 0 }, sail: frame(), bare: new Float64Array(m).fill(1), drops: [], dropIn: 0.3, hand: { left: 0 }, seen: [], p: new Float64Array(12),
      }
      k.o = o
      if (kept && kept.length === m) o.heat.t.set(kept)
      else {
        // It has been here for a while already.
        lies(k, k.sense)
        o.ground[PART.belly] = 0.12
        o.ground[PART.tail] = 0.1
        for (const i of [PART.chest, PART.rump, PART.head, PART.tip]) o.ground[i] = 0
        stepHeat(o.heat, aroundOf(k.sense, 0.25), o, 240)
      }
      return o
    },
    step: step(look),
    warmth: touching(look),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const ember: Family = {
  subject: 'Heat',
  small: 'Baskling',
  young: 'Baskling',
  grown: 'Noonsail',
  reading: 'Its colours show how warm each part of it is, from dark blue when cold to bright yellow when hot.',
  late: [
    'It makes no heat of its own. Every bit came from the Sun, the air or something warm that touched it.',
    'On a warm rock in the shade its belly warms first. In the Sun its sail does, most of all when it stands side on to the Sun.',
    'Your hand is warm too. Lay it on a cold sail, and its print stays there for a while and slowly fades.',
    'The river takes warmth away much faster than air that is just as cold.',
    'If it leans on a cold rock, that side of it grows darker first, and the rock gets the very same heat.',
    'If it is all one colour, everything round it is equally warm. The grown one takes longer to change.',
    'A real lizard this warm does not shine. The glow is a picture of its warmth.',
    'Long ago there were animals with a sail on their back. Whether they warmed themselves with it is still argued about.',
    'Some real desert lizards lift their feet in turns when the sand is too hot. It does the same.',
  ],
  design,
}
