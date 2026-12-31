/**
 * Sound: a small lyrebird, rose with a pale face. Harklet, and grown, Harkaway.
 *
 * What it shows: its tail is a lyre of two golden feathers, with strings between a bent quill and a shell of small
 * feathers, long strings for low notes and short ones for high (src/physics/strings.ts). A sound that is really heard at
 * its place sets the string of its own note swinging, and no other: wide for a loud sound, in two or three loops for one
 * that is an octave or more higher. The drawn swing is 80 times slower than the true one. The feathers that hold the
 * strings shake with them.
 *
 * It makes sounds itself: it sings back what it heard, sings as it dances, and plucks its own tail. These swing its
 * strings as well. A page with sound plays `noteOf` and, each time `struck` goes up, `pluckOf` (plans/bird.ts).
 *
 * It grows strings with each stage: two, three, four. Everything is there to see with the sound turned off.
 */
import { CP, DT, SP, clamp, follow, joint, mix, ramp01, s0, wrap, type S } from '../math'
import { aimFrame, frame, paddle } from '../body'
import { cheeks, eyes, faceView, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { LEGS, bird, noteOf, type Bird, type BirdBuild } from '../plans/bird'
import { GUST, place } from '../strand'
import { blurAt, newString, ringing, shapeAt, stringLengths, stringStep, type Strung } from '../../physics/strings'
import { tonesOf } from '../../physics/sound'
import type { Design, Family, Kin, Plan, Stage } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    coat: p.ramp('#42122a', '#7e2646', '#a93a54', '#cf5862', '#e98078', '#ffb898'),
    wing: p.ramp('#3a1228', '#5e2240', '#823450', '#a64c60', '#c96c74', '#e8968e'),
    cream: p.ramp('#5c2a38', '#d09684', '#eebd9c', '#fddcb8', '#ffefd6', '#fffaf0'),
    plume: p.ramp('#54240f', '#a4541a', '#d8861c', '#f7b62c', '#ffd858', '#fff2a6'),
    beak: p.ramp('#5a2412', '#b45616', '#e47c1c', '#fb9f30', '#ffc25a', '#ffe29a'),
    leg: p.ramp('#46221a', '#98521e', '#c87628', '#ea9c3c', '#fac066', '#ffdc96'),
    string: p.color('#fffbe2', 0.3),
    stringLo: p.color('#6a2a2c'),
    blur: p.color('#ffc4d2', 0.3),
    edge: p.color('#d62f68', 0.2),
    bar: p.color('#a4541a'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#8a2458'),
    glow2: p.color('#ff7fae', 0.35),
    white: p.color('#ecd8c4'),
    blush: p.color('#fb9a86'),
    gape: p.color('#8c2c3c'),
    tongue: p.color('#f07c80'),
    beakLo: p.color('#a85a1c'),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: BirdBuild
  size: { w: number; h: number }
  /** Half the body and half the head: forward, across, up. */
  body: [number, number, number]
  head: [number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  beak: { f: number; u: number; long: number; r: number }
  crest: { n: number; long: number; r: number }
  wing: { f: number; u: number; long: number; r: number }
  leg: number
  toe: number
  /**
   * The lyre: where it grows (forward, up from the middle of the body), how high it is, half its width at the widest,
   * and how thick its feathers are.
   */
  lyre: { f: number; u: number; h: number; w: number; r: number }
  /**
   * Its strings from left to right: the note, and how far from the middle, px. Its head can hide an outer one, so G, which
   * the music of the valley plays most, is always one of the inner ones.
   */
  strings: { hz: number; at: number }[]
}

/** The notes that the music of the valley plays most, Hz. */
const C4 = 261.63
const D4 = 293.66
const G4 = 392
const A4 = 440

const LOOKS: Record<Stage, Look> = {
  small: {
    build: { stand: 6.6, low: 4.8, hipL: 2.4, hipF: 0.6, headF: 1.4, headU: 5.4, peck: { f: 6.4, u: 0.4, tip: 0.4 }, nest: { f: -0.6, u: 4.2 }, back: { f: -1.4, u: 6.8 }, stride: 0.72, runAt: 30, flyAt: 88, lean: 0.06, song: [G4, D4, G4, G4, D4] },
    size: { w: 32, h: 28 },
    body: [5.6, 6, 5],
    head: [6.2, 7, 5.8],
    eye: { at: [4.4, 3.8, 0.9], out: 0.6, w: 4, h: 6 },
    beak: { f: 5.3, u: -2.6, long: 1.5, r: 1.3 },
    crest: { n: 3, long: 4.4, r: 1.1 },
    wing: { f: 0.8, u: 0.4, long: 5, r: 2 },
    leg: 0.75,
    toe: 2.6,
    lyre: { f: -5.6, u: 0.8, h: 15.6, w: 8.4, r: 1 },
    strings: [{ hz: D4, at: -2.5 }, { hz: G4, at: 2.5 }],
  },
  young: {
    build: { stand: 11.8, low: 6.8, hipL: 3.2, hipF: 0.8, headF: 2.4, headU: 8, peck: { f: 10.6, u: -1.6, tip: 0.5 }, nest: { f: -1.2, u: 5.6 }, back: { f: -2, u: 11 }, stride: 1, runAt: 42, flyAt: 116, lean: 0.06, song: [G4, D4, A4, G4, D4] },
    size: { w: 44, h: 42 },
    body: [8, 8.2, 7],
    head: [8.3, 9.2, 7.8],
    eye: { at: [5.8, 4.9, 1.1], out: 0.6, w: 5, h: 7 },
    beak: { f: 7.3, u: -3.4, long: 2, r: 1.55 },
    crest: { n: 3, long: 7.4, r: 1.6 },
    wing: { f: 1.2, u: 0.4, long: 7.8, r: 2.8 },
    leg: 0.85,
    toe: 3.5,
    lyre: { f: -8.4, u: 0, h: 25.6, w: 11.4, r: 1.5 },
    strings: [{ hz: D4, at: -5 }, { hz: G4, at: 0 }, { hz: A4, at: 5 }],
  },
  grown: {
    build: { stand: 15.8, low: 9, hipL: 4, hipF: 1, headF: 3.8, headU: 11, peck: { f: 15, u: -4.6, tip: 0.6 }, nest: { f: -2, u: 7.6 }, back: { f: -3, u: 15.6 }, stride: 1.35, runAt: 48, flyAt: 126, lean: 0.06, song: [G4, C4, A4, D4, C4] },
    size: { w: 54, h: 57 },
    body: [10.4, 10.2, 9],
    head: [9.4, 10.3, 8.8],
    eye: { at: [6.8, 5.7, 1.3], out: 0.6, w: 6, h: 8 },
    beak: { f: 8.3, u: -3.9, long: 2.6, r: 1.9 },
    crest: { n: 4, long: 9.6, r: 1.8 },
    wing: { f: 1.8, u: 0.8, long: 11, r: 3.6 },
    leg: 1,
    toe: 4.5,
    lyre: { f: -10.8, u: 1, h: 33.8, w: 14.6, r: 1.9 },
    strings: [{ hz: C4, at: -7.5 }, { hz: G4, at: -2.5 }, { hz: D4, at: 2.5 }, { hz: A4, at: 7.5 }],
  },
}

/**
 * One feather of the lyre, from its root to its curled tip: how far out (1: the widest), how high (1: the top), how
 * thick.
 */
const FEATHER = [
  [0.12, 0.0, 0.6], [0.66, 0.04, 0.75], [1.0, 0.18, 0.85], [1.02, 0.38, 0.9], [0.88, 0.6, 0.95], [0.83, 0.77, 0.95], [0.96, 0.92, 0.95], [1.2, 0.99, 1], [1.46, 0.94, 1.05], [1.52, 0.83, 1.05], [1.37, 0.77, 0.8],
] as const
/** The quill that is bent between the two feathers and holds the strings: its height at the middle, and how it falls. */
const BAR = 0.87
const barAt = (x: number) => BAR - 0.2 * x * x
/** The longest string, in parts of the height of the lyre. */
const LONGEST = 0.64

interface Living {
  strings: Strung[]
  long: number[]
  /** The lyre sways, px at its top. */
  sx: S
  sy: S
  /** What its feathers feel of the strings, px, now. */
  shake: number
  /** How many of its own strings it has plucked, as far as the strings know. */
  struck: number
  /** Which way it looks aside when it has its back to us, eased as that changes over: 1 to the right of the picture. */
  way: S
  lyre: Frame
  up: Frame
  /** The crest in the wind. */
  cx: S
  cy: S
  seen: Seen[]
  p: Float64Array
}

/** How much it has its back to us, 0 to 1. */
const backOf = (yaw: number, from = 0.3, to = 0.9) => ramp01(-Math.sin(yaw), from, to)

/**
 * The bird, but one that goes away holds its head up and to one side, and its lyre to the other: a bird looks ahead with
 * one eye at a time. So there is a cheek and a beak beside the lyre, and not only a lyre on two legs. What it is asked to
 * look at, what it hears and what it does with its beak come first.
 */
const plan = (build: BirdBuild): Plan<Bird> => {
  const base = bird(build)
  return {
    make: base.make,
    feet: base.feet,
    step(k) {
      base.step(k)
      const { aim, p } = k
      // Out of its depth it paddles with both feet in turn, as a duck does.
      if (k.swim > 0.01) {
        const c = Math.cos(k.yaw)
        const s = Math.sin(k.yaw)
        for (const n of [0, 1] as const) {
          const l = build.hipL * LEGS[n]
          paddle(k, p.feet[n], n * 2, k.x + build.hipF * c - l * s, k.y + (build.hipF * s + l * c) * SP, 4.4 * build.stride, build.stand * 0.3)
        }
      }
      if (k.act === 'sleep' || k.act === 'eat') return
      // It holds one ear to what it hears, and the side of its head that it turns to us is the one with its face.
      if (k.act === 'listen') aim.yaw += 1.1 * k.near * ramp01(-Math.sin(k.yaw), -0.5, 0)
      const b = backOf(k.yaw, 0.1, 0.6)
      if (!b) return
      aim.u += b * 2.6 * build.stride
      aim.l += b * k.near * 4 * build.stride
      if (k.intent.gaze || p.joke >= 0 || (k.act === 'glad' && turning(k.at))) return
      const to = clamp(wrap((k.near > 0 ? 0 : Math.PI) - ASIDE * k.near - k.yaw), -1.95, 1.95)
      aim.yaw += (to - aim.yaw) * b * (1 - ramp01(p.earFor, 0, 0.3))
    },
  }
}
/** How far it looks past quite side on, toward us, radians. */
const ASIDE = -0.2

/** Whether its dance has come to the turn on one spot (`dance` of the plan). */
const turning = (at: number) => at % 3.6 > 1.3 && at % 3.6 < 2.3

/** How much of a sound that is nowhere in particular is its own: nearer than this, metres. */
const OWN = 0.4

const step = (look: Look) => (k: Kin<Bird, Living>) => {
  const o = k.o
  const { sense, p } = k
  const still = k.intent.still === true
  const tones = tonesOf(sense.sounds)
  // What it sings itself is a sound as well, and its own strings are the nearest that can answer. If the page sounds it
  // and tells it back, it is not counted twice.
  const own = noteOf(p)
  if (own && !sense.sounds.some((s) => s.metres < OWN && s.on && s.hz !== undefined && Math.abs(s.hz - own.hz) < 1)) tones.push({ hz: own.hz, loud: own.loud, age: p.ownAge })
  // A string that it pulls aside with its beak and lets go swings by itself, mostly in one loop.
  if (p.struck !== o.struck) {
    o.struck = p.struck
    const s = o.strings[p.string % o.strings.length]
    s.re[0] = 0.95
    s.re[1] = 0.2
    s.im[0] = s.im[1] = 0
    s.phase = 0
  }
  let push = 0
  for (const s of o.strings) {
    stringStep(s, tones, DT)
    // Both ends of a string pull at what holds it, in time with its swing.
    push += shapeAt(s, 0.5) + 0.7 * shapeAt(s, 0.25)
  }
  o.shake = still ? 0 : clamp(push * 1.8, -1.3, 1.3)
  // The lyre is light and stiff. The wind and its own way move it a little.
  const w = sense.wind((k.h + look.build.stand + look.lyre.h * 0.7) / 60)
  const wx = w.x * GUST - (still ? 0 : k.vx)
  const wy = w.y * GUST - (still ? 0 : k.vy)
  const flap = still ? 0 : Math.sin(k.t * 10 + k.seed) * Math.min(0.5, Math.hypot(wx, wy) * 0.0022)
  const soft = look.lyre.h / 30
  follow(o.way, k.near, 9, 1)
  follow(o.sx, clamp((wx * 0.013 - k.ax * 0.006 - p.side.v * 0.05) * soft, -4 * soft, 4 * soft) + flap, 15, still ? 1 : 0.2)
  // It comes a little after the body, up and down, as all that is long and light does.
  follow(o.sy, clamp((wy * SP * 0.01 + (still ? 0 : (k.vh + p.u.v) * 0.014) - k.ay * 0.003) * soft, -3 * soft, 3 * soft), 17, still ? 1 : 0.24)
  const c = look.crest.long
  follow(o.cx, clamp(wx * 0.02, -c * 0.6, c * 0.6) + flap, 16, still ? 1 : 0.25)
  follow(o.cy, clamp(wy * SP * 0.018 + k.vh * 0.014, -c * 0.4, c * 0.4), 18, still ? 1 : 0.25)
}

/** The two directions of the lyre. It turns less than the body does, so that it is seen open from every side. */
function hang(look: Look, k: Kin<Bird, Living>) {
  const { chest } = k.frames
  const { lyre, up } = k.o
  const yaw = Math.atan2(chest.F[1] * SP + chest.F[2] * CP, chest.F[0])
  const a = yaw - Math.PI / 2
  aimFrame(lyre, Math.PI / 2 + 0.6 * Math.sin(a), 0, 0)
  // One that goes away has it laid back a little, toward us, so that its head is seen over it. It runs with it no lower,
  // or its strings would be too short to read.
  const s = Math.max(0, Math.sin(yaw))
  const b = Math.max(0, -Math.sin(yaw))
  const away = backOf(yaw)
  const off = b * Math.abs(Math.cos(yaw))
  const back = away * (1 - off) ** 2
  const lean = k.p.lean.x
  aimFrame(up, yaw, Math.round(mix(lean, 0.3 + lean * 0.15, back) / 0.05) * 0.05, 0)
  lyre.U = [...up.U]
  // It leans back as one stiff thing: its two sides stay square to its height.
  const { L, U: H } = lyre
  const d = L[0] * H[0] + L[1] * H[1] + L[2] * H[2]
  for (let n = 0; n < 3; n++) L[n] -= d * H[n]
  const m = Math.hypot(L[0], L[1], L[2]) || 1
  for (let n = 0; n < 3; n++) L[n] /= m
  // Facing us it holds it higher, so that the strings are seen over its head.
  // Aslant it holds it out to the side that is free, so that its head hides as few of them as can be.
  // Seen from behind it hangs lower, so that there is a head above it and not only a lyre on legs.
  // Turned half away it holds it farther off, or its own tail would hide its face.
  // Laid back for sleep it lies close.
  const laid = clamp((k.p.lean.x - 0.35) / 0.6, 0, 1)
  place(chest, look.lyre.f * (1 - 0.45 * laid + 0.3 * off), Math.cos(yaw) * (Math.min(1, s * 1.6) * 0.8 - 0.5 * b) * look.head[1], look.lyre.u + (s * 0.1 - b * 0.09 - back * 0.12) * look.lyre.h, lyre.o)
  lyre.o[0] = Math.round(lyre.o[0] - k.o.way.x * back * 1.35 * look.head[1])
  lyre.o[1] = Math.round(lyre.o[1])
}

function draw(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper) {
  const { head, chest } = k.frames
  const p = k.p
  const q = k.o.p
  hang(look, k)
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.6 : 0.35) * 8) / 8
  const puff = Math.round(p.fluff.x * 4) / 4
  const sq = 1 + k.squash.x
  const wide = 1 / Math.sqrt(sq)
  const [bf, bl, bu] = look.body
  // Depth goes by steps that the painter can tell apart.
  const z = Math.round(chest.o[2] * 8) / 8
  const away = chest.F[2] < -0.2

  // ---- legs ----
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  for (let i = 0; i < 2; i++) {
    const ft = p.feet[i]
    const fx = ft.x - rx + 0.5
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const lz = -300 + Math.round(fz * 8) / 8
    const dim = LEGS[i] * chest.L[2] < -0.1 ? -0.16 : 0
    place(chest, -0.4, look.build.hipL * LEGS[i] * 0.9, -bu * 0.55, q)
    const drop = fy - q[1]
    // What bends backward is its ankle: a bird walks on its toes. Toward us it bends a little outward too.
    const bone = (look.build.stand - bu * 0.55) * 0.54
    for (let n = 0; n < 3; n++) to[n] = -chest.F[n] + LEGS[i] * chest.L[n] * 0.45
    q[3] = fx
    q[4] = fy - 0.5
    q[5] = fz
    joint(q, [q[3], q[4], q[5]], bone, bone, to, q, 6)
    paper.part({ z: lz, ramp: ink.leg, thin: true, shade: 0, bias: dim + 0.06, k: 0.6, floor: Math.round(fy) + 1 })
    if (drop > 2) {
      paper.limb(q[0], q[1], q[2], look.leg * 1.2, q[6], q[7], q[8], look.leg)
      paper.limb(q[6], q[7], q[8], look.leg, fx, fy - 0.5, fz, look.leg * 0.95)
    }
    const slack = ft.swing && ft.h > 1 ? 0.7 : 1
    for (const [a, long] of TOES) {
      const c = Math.cos(k.yaw + a * slack)
      const s = Math.sin(k.yaw + a * slack) * 0.62
      paper.limb(fx, fy - 0.5, fz + 1, 0.55, fx + c * look.toe * long, fy - 0.5 + s * look.toe * long + (slack < 1 ? 1 : 0), fz + 1, 0.5)
    }
    // Its feather trousers.
    if (drop > 4) {
      paper.part({ z: z - 6 + Math.round(LEGS[i] * chest.L[2] * 24) / 8, ramp: ink.coat, shade: 1, bias: dim - 0.1, k: 1, thin: true })
      paper.limb(q[0], q[1], q[2], look.build.hipL * 0.95, mix(q[0], q[6], 0.7), mix(q[1], q[7], 0.7), mix(q[2], q[8], 0.7), look.leg * 1.9)
    }
  }

  // ---- body ----
  const breast = (s: Spot) => {
    if ((s.f / bf) * 0.9 - s.u * 0.02 + s.nf * 0.25 > 0.5) {
      s.ramp = ink.cream
      s.t += 0.06
    }
  }
  paper.part({ z, ramp: ink.coat, k: 4, grad: 0.2, frame: chest, tint: breast })
  paper.ball(chest, 0, 0, 0, (bf + puff * 0.7) * wide, (bl + breath * 0.5 + puff) * wide, (bu + breath * 0.5 + puff * 0.7) * sq)
  paper.ball(chest, bf * 0.24, 0, bu * 0.14, (bf * 0.8 + breath) * wide, (bl * 0.92 + breath * 0.6 + puff * 0.8) * wide, bu * 0.98 * sq)
  // Its rump runs out to the root of the tail.
  place(chest, -bf * 0.6, 0, 0, q)
  place(chest, look.lyre.f, 0, look.lyre.u * 0.8, q, 3)
  paper.limb(q[0], q[1], q[2], bu * 0.56, q[3], q[4], q[5], look.lyre.r * 1.6)

  lyre(ink, look, k, paper, z + (away ? 24 : -14))
  wing(ink, look, k, paper, 0, z)
  wing(ink, look, k, paper, 1, z)

  // ---- head ----
  const back = head.F[2] < -0.45
  // It is held beside the lyre and over it, so from every side it is before the lyre.
  const hz = Math.max(Math.round(head.o[2] * 8) / 8, z - 30) + (k.act === 'sleep' || (!back && !away) ? 40 : away ? 32 : 8)
  const [hf, hl, hu] = look.head
  crest(ink, look, k, paper, hz)
  const mask = (s: Spot) => {
    // Pale cheeks and chin under a rose cap, that comes to a small point between its eyes.
    const f = s.f / hf
    const l = Math.abs(s.l) / hl
    const u = s.u / hu
    const brow = 0.62 - 0.62 * Math.max(0, 1 - l * 2.6) - 0.24 * l * l
    if (f > 0.04 + 0.3 * Math.max(0, u) && u < brow) {
      s.ramp = ink.cream
      s.t += 0.1
    }
  }
  paper.part({ z: hz, ramp: ink.coat, k: 2.4, grad: 0.1, shade: 2, soft: true, frame: head, tint: mask, group: 1, bias: back ? 0 : 0.05, after: (n) => face(ink, look, k, n) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, hf * 0.12, 0, -hu * 0.24, hf * 0.94, hl * 1.0, hu * 0.8)
  beak(ink, look, k, paper, hz)
}
const to: [number, number, number] = [0, 0, 0]
const scratch = [0, 0, 0]
const U: number[] = []
/** A place that only a line drawn on top needs: whole, and the painter knows of it. */
const told = (paper: Paper, v: number) => {
  const r = Math.round(v)
  paper.key(r)
  return r
}

/** Its toes: three to the front and one to the back. */
const TOES = [[-0.75, 1], [0, 1.2], [0.75, 1], [Math.PI, 0.55]] as const

/** The feathers of a wing: how far back, and how long, folded; how far spread, open. */
const QUILLS = [0, 1, 2, 3] as const
function wing(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper, i: 0 | 1, z: number) {
  const { chest, head } = k.frames
  const p = k.p
  const side = LEGS[i]
  const q = k.o.p
  const bl = look.body[1]
  const w = look.wing
  const hush = p.hushSide === side ? clamp(p.hush.x, 0, 1) : 0
  const open = clamp(p.open[i].x, 0, 1.15)
  const near = side * chest.L[2]
  if (near < (open > 0.35 ? -0.3 : -0.55) && hush < 0.1) return
  const beat = p.beat
  // Whether its feathers have light edges is no shape: the painter has to be told.
  paper.key(open > 0.4 && hush < 0.1 ? 1 : 0)
  // Its own list: the lines are drawn when the whole kin has been asked for.
  const rows: number[] = []
  const zz = z + (near > -0.1 ? 6 : -7) + Math.round((open > 0.4 ? near * 8 : 0) + hush * 70)
  paper.part({ z: zz, ramp: ink.wing, k: 1, shade: 2, thin: true, bias: near > 0 ? 0.04 : -0.08, frame: chest, after: (n) => {
    if (open > 0.4 && hush < 0.1) return
    // The light edge of each feather.
    for (const j of QUILLS) {
      if (!j) continue
      n.streak(rows[j * 4], rows[j * 4 + 1], rows[j * 4 + 2], rows[j * 4 + 3], (x, y, t) => t > 0.25 && t < 0.95 && n.mine(x, y) && n.bump(x, y, 0.2))
    }
  } })
  // Its arm: from the shoulder to the wrist. Open, the wrist goes ahead of the feathers, up and down.
  place(chest, w.f, side * bl * 0.86, w.u, q)
  place(chest, w.f + w.long * 0.16, side * (bl * 0.86 + w.long * 0.5), w.u + w.long * (0.34 * beat + 0.16), q, 9)
  if (open > 0.35 && hush < 0.1) paper.limb(q[0], q[1], q[2], w.r * 0.85, mix(q[0], q[9], open), mix(q[1], q[10], open), mix(q[2], q[11], open), w.r * 0.75)
  for (const j of QUILLS) {
    const t = j / 3
    // Folded it lies along its side; open it stands out from the wrist, and its tips come after the beat.
    const ff = mix(w.f - w.long * (0.56 + 0.5 * (1 - t)), w.f + w.long * (0.02 - 0.44 * t), open)
    const fl = side * mix(bl * (0.98 - 0.14 * (1 - t)), bl * 0.86 + w.long * (1.16 - 0.62 * t * t), open)
    const fu = mix(w.u + w.long * (-0.06 - 0.32 * t), w.u + w.long * ((0.5 * beat + 0.02) * (1 - 0.3 * t) - 0.62 * t), open)
    const root = open * (1 - t * 0.8)
    place(chest, ff, fl, fu, q, 3)
    if (hush > 0.02) {
      // Its feathers spread like fingers over its beak, the first one the highest.
      place(head, look.beak.f + look.beak.long + 1, side * look.head[1] * (0.42 - 0.5 * t), look.beak.u + look.head[2] * (0.5 - 0.6 * t), q, 6)
      for (let n = 3; n < 6; n++) q[n] = mix(q[n], q[n + 3], hush)
    }
    const rx = mix(q[0], q[9], root)
    const ry = mix(q[1], q[10], root)
    paper.limb(rx, ry, mix(q[2], q[11], root), w.r * mix(1, 0.85, open), q[3], q[4], q[5], w.r * mix(0.42, 0.36, open))
    rows.push(told(paper, rx), told(paper, ry - w.r * 0.4 + t * w.r * 0.8), told(paper, q[3]), told(paper, q[4] - 0.5))
  }
}

/** Ragged feathers on its crown, swept back. They rise when it listens and lie flat when it is shy. */
function crest(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper, hz: number) {
  const { head } = k.frames
  const o = k.o
  const q = o.p
  const [hf, hl, hu] = look.head
  const c = look.crest
  const up = clamp(k.p.crest.x + 0.4 * k.p.voice, -1, 1.4)
  paper.part({ z: hz + (head.F[2] < -0.2 ? 1 : -0.8), ramp: ink.coat, k: 0.4, bias: 0.02, shade: 1, thin: true, group: 1 })
  for (let i = 0; i < c.n; i++) {
    const t = c.n > 1 ? i / (c.n - 1) : 0.5
    const a = 1.5 + (up > 0 ? 0.3 : 0.75) * up - 0.95 * t
    const long = c.long * (1 - 0.3 * t) * (1 + 0.14 * up)
    // From the front they stand like a small crown: one to the left, one to the right.
    const l = ((i % 2 ? 1 : -1) * (i ? 1 : 0.1) * (0.45 + 0.1 * t)) * hl
    const f0 = hf * (0.3 - 0.7 * t)
    const u0 = hu * (0.84 - 0.16 * t)
    place(head, f0, l * 0.5, u0, q)
    const f1 = f0 - Math.cos(a) * long * 0.6
    const u1 = u0 + Math.sin(a) * long * 0.6
    place(head, f1, l * 0.9, u1, q, 3)
    place(head, f1 - Math.cos(a - 0.5) * long * 0.45, l * 1.35, u1 + Math.sin(a - 0.5) * long * 0.45, q, 6)
    U.length = 0
    U.push(q[0], q[1], q[2], c.r * 0.8, q[3] + o.cx.x * 0.4, q[4] + o.cy.x * 0.4, q[5], c.r, q[6] + o.cx.x, q[7] + o.cy.x, q[8], 0.5)
    paper.tube(U, 3, 2)
  }
}

/** A clean golden beak: one cone when it is shut, two when it sings. */
function beak(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper, hz: number) {
  const { head } = k.frames
  if (head.F[2] < -0.42) return
  const b = look.beak
  const q = k.o.p
  const m = k.face.mouth
  const gape = m === 'open' ? (k.p.voice > 0.4 ? 1.4 : 1) : m === 'o' || m === 'chew' ? 0.55 : 0
  paper.key(gape + 5)
  place(head, b.f, 0, b.u, q)
  place(head, b.f + b.long, 0, b.u - 0.5 + gape * 0.9, q, 3)
  place(head, b.f + b.long * 0.55, 0, b.u - 0.8 - gape * b.r * 1.15, q, 6)
  if (gape) {
    paper.part({ z: hz + 1.5, ramp: ink.beak, thin: true, k: 0.4, shade: 1, bias: -0.2, frame: head, after: (n) => {
      // Inside it is red.
      place(head, b.f + b.long * 0.34, 0, b.u - b.r * 0.55 * gape - 0.4, scratch)
      const x = Math.round(scratch[0] - 0.5)
      const y = Math.round(scratch[1])
      n.dot(x, y, ink.gape)
      n.dot(x + 1, y, ink.gape)
      if (b.r > 1.6) {
        n.dot(x, y + 1, ink.tongue)
        n.dot(x + 1, y + 1, ink.tongue)
      }
    } })
    paper.limb(q[0], q[1] + b.r * 0.5 * gape, q[2], b.r * 0.92, q[6], q[7], q[8], b.r * 0.42)
  }
  paper.part({ z: hz + 2, ramp: ink.beak, thin: true, k: 0.4, shade: gape ? 0 : 1, bias: 0.12, frame: head, after: (n) => {
    if (gape) return
    // Where its two halves meet: it turns up a little at the back, which is a bird's smile.
    const { view, right } = faceView(head)
    const x = Math.round(q[0])
    const y = Math.round(q[1])
    if (view === 2) {
      const d = right ? 1 : -1
      n.mine(x + d, y + 1) && n.dot(x + d, y + 1, ink.beakLo)
      n.mine(x + d * 2, y + 1) && n.dot(x + d * 2, y + 1, ink.beakLo)
    }
  } })
  paper.limb(q[0], q[1], q[2], b.r, q[3], q[4], q[5], b.r * 0.4)
}

function face(ink: Ink, look: Look, k: Kin<Bird, Living>, p: Paper) {
  const head = k.frames.head
  const spec = specs.get(ink)!
  const seen = eyes(p, k, head, { ...spec, at: look.eye.at, out: look.eye.out, w: look.eye.w, h: look.eye.h }, k.o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
}
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

// ---- the lyre ------------------------------------------------------------------------------------------------------
/** A place of the lyre on the paper: `x` across in half widths, `y` up in parts of its height. */
function at(look: Look, k: Kin<Bird, Living>, x: number, y: number, out: number[], n = 0) {
  const o = k.o
  const { h, w } = look.lyre
  const fan = 1 + 0.1 * k.p.fan.x * y
  place(o.lyre, 0, -x * w * fan, y * h, out, n)
  const bend = y * y
  // The strings pull its two feathers together and let them go.
  const sh = Math.round(o.shake)
  out[n] += o.sx.x * bend + sh * Math.sign(x) * (Math.abs(x) > 0.7 && y > 0.5 ? 1 : 0)
  out[n + 1] += o.sy.x * bend
}

/** How wide a string is shown to swing: up to this many px to each side of its rest. */
const WIDE = { small: 2, young: 2.4, grown: 2.4 } as const
const GAIN = 1.4
/** The same for a swing of `v` (-1 to 1): a soft one is made larger than a loud one, so that it is small and yet seen. */
const shown = (v: number) => Math.sign(v) * Math.min(1, Math.abs(v) ** 0.7 * GAIN)

function lyre(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper, z: number) {
  const o = k.o
  const L = look.lyre
  const q = [0, 0, 0, 0, 0, 0]
  // Where each string ends below.
  const under = (L.r * 0.62 + 0.8) / L.h
  const foot = look.strings.map((s, i) => barAt(s.at / L.w) - under - o.long[i])
  // Its sounding board: small feathers that lie over one another like a shell. Every string is tied to its edge.
  const n = look.strings.length
  const rim: number[] = []
  const put = (x: number, y: number) => {
    at(look, k, x, y, q)
    rim.push(told(paper, q[0]), told(paper, q[1]))
  }
  put(-0.92, foot[0] + 0.1)
  look.strings.forEach((s, i) => put(s.at / L.w, foot[i]))
  put(0.92, foot[n - 1] + 0.1)
  put(0.9, 0.14)
  put(0.5, 0)
  put(-0.5, 0)
  put(-0.9, 0.14)
  at(look, k, 0, -0.02, q)
  const bx = told(paper, q[0])
  const by = told(paper, q[1])
  paper.part({ z: z - 0.2, ramp: ink.plume, k: 0.4, shade: 1, bias: -0.18, thin: true, after: (p) => {
    // The seams between its feathers go out from the root like the ribs of a shell.
    for (let i = 1; i <= n; i++) {
      const j = i * 2
      p.streak(bx, by, (rim[j] + rim[j + 2 * (i < n ? 1 : 0)]) / 2, rim[j + 1], (x, y, t) => t > 0.3 && p.mine(x, y) && p.dot(x, y, ink.bar))
    }
  } })
  paper.flat(rim, rim.length / 2, z - 0.2, 2)
  // The quill between the feathers.
  paper.part({ z: z + 0.2, ramp: ink.plume, k: 0.4, thin: true, shade: 1, bias: 0.05 })
  U.length = 0
  for (const x of [-0.86, -0.4, 0, 0.4, 0.86]) {
    at(look, k, x, barAt(x), q)
    U.push(q[0], q[1], q[2], L.r * 0.62)
  }
  paper.tube(U, 5, 1)
  strings(ink, look, k, paper, z, foot, under)
  // The far feather first.
  const first = o.lyre.L[2] > 0 ? -1 : 1
  for (const side of [first, -first]) {
    const c: number[] = []
    paper.part({ z: z + (side === first ? 0.4 : 0.6), ramp: ink.plume, k: 0.8, thin: true, shade: 1, bias: side === first ? 0 : 0.06, tint: (s) => {
      if (s.along > 0.86) s.ramp = ink.wing
    }, after: (p) => barbs(ink, look, p, c) })
    U.length = 0
    for (const [x, y, r] of FEATHER) {
      at(look, k, x * side, y, q)
      U.push(q[0], q[1], q[2], L.r * r)
      c.push(told(paper, q[0]), told(paper, q[1]))
    }
    paper.tube(U, FEATHER.length, 2)
  }
}

/** What makes it a feather: rust notches in its inner side, as on the tail of a real lyrebird. */
function barbs(ink: Ink, look: Look, p: Paper, c: number[]) {
  const every = look.eye.w > 4 ? 6 : 5
  const inward = c[4] > c[0] ? -1 : 1
  let n = 2
  for (let i = 2; i < 7; i++)
    p.streak(c[i * 2], c[i * 2 + 1], c[i * 2 + 2], c[i * 2 + 3], (x, y, t) => {
      if (t === 0 || ++n % every > 1) return
      // Two rows for each notch, the lower one shorter, so that they point up along the feather.
      for (let j = n % every ? 1 : 0; j <= 3; j++) if (p.mine(x + j * inward, y)) p.dot(x + j * inward, y, ink.bar)
    })
}

/**
 * The strings, row by row on whole pixels: a bright line with a dark one beside it, so that it is seen on grass, on sand
 * and at night. A string that swings is shown as a slim spindle: two edges as far apart as it swings, pale between them,
 * and the string itself now here, now there.
 */
function strings(ink: Ink, look: Look, k: Kin<Bird, Living>, paper: Paper, z: number, foot: number[], under: number) {
  const o = k.o
  const still = k.intent.still === true
  const wide = WIDE[k.stage]
  const q = [0, 0, 0, 0, 0, 0]
  look.strings.forEach((def, i) => {
    const s = o.strings[i]
    const x = def.at / look.lyre.w
    at(look, k, x, barAt(x) - under, q)
    at(look, k, x, foot[i], q, 3)
    // A string that stands nearly upright stands quite upright, so that it is one clean line.
    if (Math.abs(q[0] - q[3]) < 2) q[0] = q[3] = (q[0] + q[3]) / 2
    // It begins under the quill, that is painted over it, so that there is never air between the two.
    const y0 = Math.round(q[1]) - 1
    const y1 = Math.max(y0 + 3, Math.round(q[4]))
    const on = ringing(s) > 0.07
    // Held in its beak it is pulled aside to a corner.
    const pull = k.p.string % look.strings.length === i ? k.p.pull : 0
    // To the side where its head is.
    const way = k.frames.head.o[0] < q[0] ? -3 : 3
    const rows: number[] = []
    // In each row the string runs from here to there: never a gap, however far it leans.
    const from: number[] = []
    const to: number[] = []
    const mids: number[] = []
    const nows: number[] = []
    const wides: number[] = []
    const pts: number[] = []
    for (let y = y0; y < y1; y++) {
      const t = (y + 0.5 - y0) / (y1 - y0)
      const mid = mix(q[0], q[3], t) + pull * way * (t < 0.6 ? t / 0.6 : (1 - t) / 0.4)
      const c = Math.round(mid - 0.5)
      const e = on ? Math.round(shown(blurAt(s, t)) * wide) : 0
      // It stays between the two edges where there is room for that, so that both are always seen.
      const most = e > 1 ? e - 1 : e
      mids.push(c)
      nows.push(c + (on && !still ? clamp(Math.round(shown(shapeAt(s, t)) * wide), -most, most) : 0))
      wides.push(e)
      paper.key(nows[y - y0])
      paper.key(e)
    }
    for (let y = 0; y < mids.length; y++) {
      const e = wides[y]
      const [a, b] = reach(mids, y)
      // At rest it has its dark side line beside it, on every row.
      rows.push(a - e, b + e + (e ? 1 : 2))
      const [c, d] = reach(nows, y)
      from.push(c)
      to.push(d)
    }
    // Its outline, with a corner only where a row is another one than the last.
    const n = mids.length
    for (let y = 0; y < n; y++) {
      if (!y || rows[y * 2] !== rows[y * 2 - 2]) pts.push(rows[y * 2], y0 + y)
      if (y === n - 1 || rows[y * 2] !== rows[y * 2 + 2]) pts.push(rows[y * 2], y0 + y + 1)
    }
    for (let y = n - 1; y >= 0; y--) {
      if (y === n - 1 || rows[y * 2 + 1] !== rows[y * 2 + 3]) pts.push(rows[y * 2 + 1], y0 + y + 1)
      if (!y || rows[y * 2 + 1] !== rows[y * 2 - 1]) pts.push(rows[y * 2 + 1], y0 + y)
    }
    paper.key(still ? 1 : 0)
    // What swings is in front of what rests.
    paper.part({ z: z + i * 0.01 + (on ? 0.1 : 0), ramp: ink.plume, thin: true, shade: 0, bare: true, open: true, ghost: true, tint: (s) => {
      const y = s.y - y0
      const a = rows[y * 2]
      const b = rows[y * 2 + 1] - 1
      const slim = !wides[y]
      s.fix = s.x >= from[y] && s.x <= to[y] && !(still && !slim) ? ink.string : slim ? ink.stringLo : s.x === a || s.x === b ? ink.edge : ink.blur
    } })
    paper.flat(pts, pts.length / 2, z, 1)
  })
}

/** From where to where a line goes in row `y`, so that it meets the next row at a corner at least. */
const reach = (x: number[], y: number): [number, number] => {
  const a = x[y]
  const b = y + 1 < x.length ? x[y + 1] : a
  return b > a + 1 ? [a, b - 1] : b < a - 1 ? [b + 1, a] : [a, a]
}

function design(stage: Stage): Design<Bird, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.cream, 2) } })
  return {
    pal: ink.p,
    size: look.size,
    plan: plan(look.build),
    make: (k) => ({
      way: s0(k.near),
      strings: look.strings.map((s) => newString(s.hz)),
      long: stringLengths(look.strings.map((s) => s.hz), LONGEST),
      sx: s0(), sy: s0(), shake: 0, struck: 0, lyre: frame(), up: frame(), cx: s0(), cy: s0(), seen: [], p: new Float64Array(12),
    }),
    step: step(look),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const hark: Family = {
  subject: 'Sound',
  small: 'Harklet',
  young: 'Harklet',
  grown: 'Harkaway',
  reading: 'Each string on its tail swings to its own note, wide for a loud sound and in two loops for the same note one octave higher.',
  late: [
    'Long strings have low notes and short strings have high ones. That is so for all strings that are equally thick and equally tight.',
    'If nothing moves, try another note, such as G or D. Each string knows only its own: any other note pushes it out of step, and it stays nearly still.',
    'It plucks its own strings with its beak and sings as it dances. Its strings swing to its own voice too.',
    'When a string swings in two halves, it sounds one octave higher.',
    'Sound takes time. It goes 343 metres in a second. If a rock is about 170 metres away, your call is back after one second.',
    'Real strings swing hundreds of times in a second. Here you see them 80 times slower.',
    'Lyrebirds are real and live in the forests of Australia. They copy the songs of other birds, and some have even copied the click of a camera.',
    'The tail of a real lyrebird has the shape of a lyre, but no strings. The strings are drawn so that you can see sound.',
  ],
  design,
}
