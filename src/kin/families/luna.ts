/**
 * Time and gravity: a dusk-blue marten. Tickory, and grown, Tocturne.
 *
 * What it shows: a Moon hangs on a thread from the tip of its arched tail, and it is a real pendulum
 * (src/physics/pendulum.ts).
 *  - It hangs straight down, also on a slope. It is left behind when its owner starts, swings on when its owner stops,
 *    and in a jump the thread goes slack and it floats, for all things fall alike.
 *  - A long thread swings slowly and a short one quickly: 12 px take 0.9 s there and back, 24 px take 1.3 s.
 *  - It wears tonight's real phase, lit on the same side as the Moon in the sky. It stays the same for a whole night.
 * While its owner stands, the tail keeps the swing going with tiny nudges, as the works of a clock do. The pace is not
 * set by the nudges but by the thread alone.
 *
 * Where it may sit, it sits, and then it holds its tail in an arch over its head, so that the Moon hangs free before it.
 *
 * Its jokes, when nobody asks for anything:
 *  - It holds its Moon to its nose and lets go. The Moon always comes back just short of the nose, unless one leans
 *    forward. It always leans forward.
 *  - Tick, tock: it looks at its own Moon until its lids get heavy. It nods off, and wakes with such a start that the Moon
 *    flies up. Then it looks about whether anybody saw that.
 *  - In a night of full Moon it lifts its nose and sings.
 *
 * The arch of the tail is shown broad from every side: seen from the front it hangs down behind the hip and curls up
 * beside the body, seen from behind it leaves from the middle of the rump.
 */
import { CP, DT, SP, TAU, TURN, clamp, follow, mix, ramp01, roll, s0, smooth, snap, type S } from '../math'
import { cheeks, eyes, faceView, stamp, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { aimFrame, frame } from '../body'
import { FORE, SIDE, quad, type Quad, type QuadBuild } from '../plans/quad'
import { place } from '../strand'
import { newPendulum, pendulumStep, type Pendulum } from '../../physics/pendulum'
import type { KinSense } from '../sense'
import type { Design, Family, Kin, Plan, Stage } from '../types'

/** A ramp that keeps its strength at night. */
const shining = (p: Palette, glow: number, ink: string, ...tones: string[]) => {
  p.ramps.push(p.color(ink), ...tones.map((c) => p.color(c, glow)))
  return p.ramps.length / 6 - 1
}
const pal = () => {
  const p = new Palette()
  return {
    p,
    fur: p.ramp('#1e1b42', '#38397c', '#4c51a0', '#6671bf', '#8b9cdf', '#bccaf6'),
    // Its legs are darker than its coat, as a marten's are.
    boot: p.ramp('#1a1738', '#2c2c66', '#3a3c84', '#4b509e', '#5f69b6', '#7f8cd0'),
    cream: p.ramp('#3c3050', '#9c86a0', '#cdb8b8', '#f0e0cc', '#fff3dc', '#fffaf0'),
    pink: p.ramp('#3a2450', '#a0587c', '#cc7c94', '#f0a4a8', '#fcc4bc', '#ffe0d4'),
    // Its unlit side is lighter than the fur, so that it is never lost.
    dim: p.ramp('#232048', '#7a7ca8', '#8c90ba', '#9ca2c8', '#aeb4d6', '#c0c6e2'),
    // Its lit side: the gold of a clock's weight.
    gold: shining(p, 0.75, '#3a2a40', '#dcb868', '#f0d288', '#fce8a8', '#fff5cc', '#fffdee'),
    crater: p.color('#e2c078', 0.7),
    sea: p.color('#7f83ae'),
    brass: p.ramp('#3a2030', '#8c5a2c', '#c08838', '#e8b850', '#fbdc84', '#fff4c4'),
    thread: p.color('#fbd25e', 0.4),
    cord: p.color('#5a4a78'),
    star: p.color('#eef2ff', 0.35),
    ink: p.color('#1a1734'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#a8641c'),
    glow2: p.color('#ffcf4e', 0.35),
    white: p.color('#dfe2f4'),
    blush: p.color('#f08ca0'),
    mouth: p.color('#6e4460'),
    dark: p.color('#40284c'),
    tongue: p.color('#f4858c'),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: QuadBuild
  size: { w: number; h: number }
  head: [number, number, number]
  muzzle: [number, number, number, number, number, number]
  eye: { at: [number, number, number]; out: number; w: number; h: number }
  /** Round ears: forward, out, up on the head, and how big. */
  ear: [number, number, number, number]
  leg: [number, number]
  paw: number
  /** The tail as it stands seen from the side, for one that looks right: east of the kin and up, px. Root left out. */
  side: number[]
  /**
   * The same seen from the front, and from behind: east, up and toward the viewer. From the front it hangs down behind
   * the hip and comes round, so that it is no arm; from behind it leaves from the middle of the rump.
   */
  front: number[]
  back: number[]
  /** How thick it is from root to tip. */
  thick: number[]
  bands: number
  /** The thread, px, and the Moon, px across. */
  thread: number
  moon: number
  /** How many of the seven stars it has. */
  stars: number
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      spine: 5.8, rump: 4.3, chest: 4.2, stand: 7.2, hipF: 3.7, hipR: 3.8, hipL: 2.7, headF: 4.6, headU: 5.5, stride: 0.72, trotAt: 46, runAt: 46,
      low: 3.7, curl: { f: 5.4, l: 5, u: 1, yaw: 2.2 }, graze: { f: 6.4, u: -1.6 },
    },
    size: { w: 34, h: 26 },
    head: [6, 6.8, 5.7],
    muzzle: [4, 0, -2, 3.2, 3.9, 2.8],
    eye: { at: [4.9, 3.7, 1.1], out: 0.6, w: 4, h: 6 },
    ear: [-0.6, 5.1, 4.8, 2.3],
    leg: [1.9, 1.7],
    paw: 1.8,
    side: [-10.2, 6.8, -15.6, 11.2, -17.6, 19.4, -14.2, 26.6, -6.4, 27.8],
    front: [-5, 3, 3, -13.5, 3.2, 7, -21.7, 10.9, 6, -22.4, 21, 4, -15.8, 26.2, 3],
    back: [-4, 7.4, 0, -11.5, 6.6, -1, -21, 12, -3, -22, 22.6, -4, -14.6, 27.6, -4],
    thick: [1.7, 1.8, 1.8, 1.7, 1.4, 1],
    bands: 4,
    thread: 11,
    moon: 7,
    stars: 0,
  },
  young: {
    build: {
      spine: 11, rump: 5.7, chest: 5.7, stand: 10.6, hipF: 6.8, hipR: 7, hipL: 3.7, headF: 7, headU: 8.4, stride: 0.95, trotAt: 58, runAt: 58,
      low: 4.8, curl: { f: 8.6, l: 7, u: 1, yaw: 2.2 }, graze: { f: 9.5, u: -3.4 },
    },
    size: { w: 48, h: 38 },
    head: [7.6, 8.7, 7.2],
    muzzle: [5.4, 0, -2.6, 4, 5, 3.5],
    eye: { at: [6.4, 4.8, 1.5], out: 0.6, w: 5, h: 7 },
    ear: [-0.8, 6.6, 6, 3],
    leg: [2.4, 2.1],
    paw: 2.3,
    side: [-14.4, 9.6, -21.6, 16, -23.6, 27, -18.4, 36.4, -7.2, 37.8],
    front: [-7, 4.6, 4, -18.5, 5, 9, -30, 15.4, 8, -30.4, 29.6, 5, -18.8, 35.4, 4],
    back: [-6, 10, 0, -16.5, 9, -2, -28.4, 17.4, -4, -29.4, 31, -6, -18.8, 37, -6],
    thick: [2.5, 2.8, 3, 2.8, 2.2, 1.4],
    bands: 6,
    thread: 12,
    moon: 9,
    stars: 0,
  },
  grown: {
    build: {
      spine: 14.6, rump: 6.9, chest: 7, stand: 13.4, hipF: 8.8, hipR: 9, hipL: 4.8, headF: 8.4, headU: 11.6, stride: 1.25, trotAt: 64, runAt: 64,
      low: 6, curl: { f: 11, l: 9, u: 1, yaw: 2.2 }, graze: { f: 13, u: -6 },
    },
    size: { w: 58, h: 53 },
    head: [9, 10.2, 8.6],
    muzzle: [6.6, 0, -3.2, 4.8, 6, 4.2],
    eye: { at: [7.6, 5.6, 1.7], out: 0.6, w: 6, h: 8 },
    ear: [-1, 7.7, 7.2, 3.6],
    leg: [3.3, 2.8],
    paw: 3,
    side: [-18, 12, -24, 22, -24.4, 38, -19.6, 50.6, -8.4, 53.4],
    front: [-9, 6.4, 6, -23, 7.2, 12, -35, 20.4, 10, -34.6, 41, 7, -21.8, 48.6, 6],
    back: [-7.6, 13, 0, -21, 12, -2, -33.6, 23.6, -5, -33.8, 43, -7, -20.4, 50.4, -8],
    thick: [3.1, 3.5, 3.7, 3.5, 2.7, 1.7],
    bands: 8,
    thread: 24,
    moon: 11,
    stars: 7,
  },
}

/** Places of the tail that move, without its root. */
const N = 5

/** What it is up to with its Moon when nobody asks anything. */
interface Joke {
  /** 0: Moon to the nose. 1: it looks at its own Moon until it falls asleep over it. 2: at full Moon, by night, it sings. */
  kind: number
  /** How many there have been. */
  n: number
  /** Seconds until the next, and seconds into the one at hand; less than 0: none. */
  wait: number
  t: number
  /** Seconds since the Moon touched its nose, less than 0: not yet. */
  boop: number
  /** Where its nose was when it let go, on the paper. */
  nose: number
  noseY: number
  /** 0 to 1: how far the tail is reached out in front, how far its head has sunk forward, how cross its eyes are. */
  reach: number
  lean: number
  cross: number
  paw: number
}

interface Living {
  bob: Pendulum
  /** 1: its tail is held to the left of the picture, -1 to the right. Eased as it changes over. */
  way: number
  over: S
  /** The places of the tail on the paper, from the root of the kin: x, y, depth, thickness. */
  tail: Float64Array
  /** How far the arch leans after the body and in the wind, px, and how high its hips carry it. */
  sway: S
  lift: S
  /** How far the tail gives way as it lands, px, and how fast it fell just before. */
  give: S
  fell: number
  /** How far its arch is opened to leave room for its Moon, px. */
  room: number
  /** Whether it is on its way or in a leap, 0 to 1. It dies away only after the swing that comes of it. */
  stir: number
  /** How far it is laid down on the ground for sleep, 0 to 1. */
  down: number
  /** How much its back is arched, px. */
  arch: number
  /** The middle of the Moon on whole pixels, and its depth; the end of the tail. */
  age: number
  mx: number
  my: number
  mz: number
  /** How far the thread is bowed, px. */
  bow: number
  /** Seconds that it has stood with nothing to do, and whether it has sat down of itself. */
  idle: number
  sits: boolean
  /** How far its tail is held in an arch over its head, 0 to 1; how far the face reaches there, its height, its depth. */
  crook: number
  crookX: number
  crookU: number
  crookS: number
  /** The chest, held upright: for its pale bib. */
  front: Frame
  phase: number
  ears: S
  perk: number
  /** Seconds until it looks round at its Moon; less than 0: it does. */
  peek: number
  /** The side its Moon has swung to, for its eyes. */
  tick: number
  joke: Joke
  seen: Seen[]
  p: Float64Array
}
type Me = Kin<Quad, Living>

// ---- the Moon ----------------------------------------------------------------------------------------------------
const SYNODIC = 29.530588
/** The phase it wears: that of the midnight between this noon and the next, so that it never changes within one night. */
export const tonight = (s: KinSense): number => {
  const past = (s.hour + 12) % 24
  return (((s.moon.phase + (12 - past) / 24 / SYNODIC) % 1) + 1) % 1
}
/** Whether a place on the ball (x right, y down, both -1 to 1) is lit: the sky's own shape, growing on the right. */
export const litAt = (phase: number, x: number, y: number) => {
  // A pixel of the rim may lie a little outside: then it counts as the rim.
  const out = Math.max(1, Math.hypot(x, y) * 1.01)
  const edge = Math.cos(phase * TAU) * Math.sqrt(Math.max(0, 1 - (y / out) ** 2))
  return phase < 0.5 ? x / out > edge : x / out < -edge
}

// ---- how it lives ------------------------------------------------------------------------------------------------
/** Four legs that lope, a spine that pours round a turn, and a head that watches its own Moon. */
const plan = (build: QuadBuild): Plan<Quad> => {
  const base = quad(build)
  return {
    make: base.make,
    feet: base.feet,
    step(k) {
      const p = k.p
      const calm = k.intent.still
      // It turns by bending round its own middle: a push on the spring that the plan holds straight.
      if (!calm && k.act !== 'sleep') p.bend.v += 49 * clamp(k.vyaw * 0.13, -0.6, 0.6) * DT
      // On a slope the end that is uphill stands higher.
      const g = k.sense.ground.slope
      const up = clamp((g.x * Math.cos(k.yaw) + g.y * Math.sin(k.yaw)) * 0.5, -0.2, 0.2) * build.spine
      const steep = k.act === 'sleep' || k.act === 'lie' ? 0 : 289 * up * DT
      p.chestU.v += steep
      p.rumpU.v -= steep
      // For its joke it sits down, whatever it is asked to stand for.
      const j = (k.o as Living | undefined)?.joke
      const act = k.act
      if (j && (j.t >= 0 || (k.o as Living).sits)) k.act = 'sit'
      base.step(k)
      k.act = act
      const { aim } = k
      // A lope is low: the head is carried forward and quietly.
      aim.f += p.run * 1.4 * build.stride
      aim.u -= p.run * 1.2 * build.stride
      if (!j) return
      if (j.t < 0) {
        // Now and then it looks round at its Moon.
        const o = k.o as Living
        if (o.peek < 0) {
          const to = o.way > 0 ? Math.PI - 0.7 : 0.7
          aim.yaw += clamp(Math.atan2(Math.sin(to - k.yaw), Math.cos(to - k.yaw)), -1.15, 1.15)
          aim.pitch += 0.16
          aim.roll += 0.1 * o.way
          aim.free = 0
        }
        return
      }
      const o = k.o as Living
      const size = build.stride
      if (j.kind === 1) {
        // Tick, tock. Its head goes with its Moon, its lids get heavy, it sinks, and wakes with a start.
        const t = j.t
        const heavy = ramp01(t, 2, NOD) * (t < WAKE ? 1 : 0)
        const gone = ramp01(t, NOD - 0.4, NOD + 1.2) * (t < WAKE ? 1 : 0)
        aim.free = 0
        aim.roll += clamp((o.bob.x - o.bob.px) * 60 * 0.05, -0.2, 0.2) * ramp01(t, 0.6, 2) * (1 - gone) * (t < WAKE ? 1 : 0)
        aim.u -= (heavy * 1.2 + gone * 4.4) * size
        aim.f += gone * 1.6 * size
        aim.pitch -= heavy * 0.08 + gone * 0.24
        aim.w = t < WAKE ? 7 : 20
        k.face.open = t < 2 || t > WAKE ? 1 : t < NOD ? (heavy > 0.35 ? 0.45 : 1) : 0
        if (t > WAKE) {
          aim.u += t < WAKE + 0.5 ? 1.6 * size : 0
          aim.yaw += t < WAKE + 0.5 ? 0 : t < WAKE + 1 ? -0.4 : t < WAKE + 1.5 ? 0.4 : 0
          k.face.mouth = t < WAKE + 0.5 ? 'o' : t < WAKE + 1.5 ? 'flat' : 'smile'
        }
        return
      }
      if (j.kind === 2) {
        // Its nose to the sky, its eyes shut for joy, and its body goes with the swing.
        const up = ramp01(j.t, 0.3, 1.2) * (1 - ramp01(j.t, SONG - 0.8, SONG - 0.1))
        aim.free = 0
        aim.pitch += 0.34 * up
        aim.u += 1.6 * size * up
        aim.roll += clamp((o.bob.x - o.bob.px) * 60 * 0.045, -0.2, 0.2) * up
        if (up > 0.5) {
          k.face.open = 0
          k.face.mouth = (j.t * 1.1) % 1 < 0.72 ? 'o' : 'smile'
        }
        return
      }
      // Turned to its Moon, and to us.
      const to = o.way > 0 ? 0.95 : Math.PI - 0.95
      aim.yaw = clamp(Math.atan2(Math.sin(to - k.yaw), Math.cos(to - k.yaw)), -1.2, 1.2) * j.reach
      aim.free *= 1 - j.reach
      aim.f += j.lean * 4.4 * build.stride
      aim.u -= j.lean * 1.6 * build.stride
      aim.pitch -= j.lean * 0.12
      if (j.boop >= 0) {
        const s = Math.max(0, 1 - j.boop / 0.5)
        aim.f -= s * 2.4 * build.stride
        aim.u += s * 1.6
        aim.pitch += s * 0.22
        if (j.boop > 1 && j.boop < 1.55) aim.roll += 0.3 * Math.sin((j.boop - 1) * 40)
        k.face.mouth = j.boop < 0.9 ? 'o' : 'smile'
        if (j.boop > 1.6) {
          k.face.glad = 1
          k.face.mouth = 'open'
        }
      } else if (j.cross > 0.5) k.face.mouth = 'flat'
    },
  }
}

const QUIET = { stand: true, sit: true } as Record<string, boolean>
const q3 = [0, 0, 0]

const step = (look: Look) => (k: Me, sense: KinSense) => {
  const o = k.o
  const { build } = look
  const calm = k.intent.still === true
  const { rump, chest } = k.frames
  const j = o.joke
  const r = look.moon / 2

  // ---- it never stands for long where it may sit ----
  const mood0 = k.intent.mood ?? 'open'
  const free = k.act === 'stand' && k.speed < 1 && !k.air && !k.intent.brace && k.wade < 1 && mood0 !== 'wonder' && mood0 !== 'shy'
  o.idle = free && !k.placing ? o.idle + DT : 0
  o.sits = free && (calm || o.idle > 6)

  // ---- the joke: when nothing has been asked for a while ----
  const idle = QUIET[k.act] && !calm && k.speed < 1 && !k.air && !k.intent.gaze && (k.intent.mood ?? 'open') === 'open' && Math.sin(k.yaw) > -0.5
  if (!idle && j.t >= 0 && k.act !== 'stand' && k.act !== 'sit') j.t = -1
  if (j.t >= 0 && (k.speed > 1 || k.air || calm || k.intent.gaze)) j.t = -1
  if (j.t < 0) {
    j.wait = idle ? j.wait - DT : Math.max(j.wait, 5)
    j.boop = -1
    if (j.wait < 0) {
      j.t = 0
      j.wait = 16 + roll(k.dice) * 14
      const full = Math.abs(o.phase - 0.5) < 0.034 && (sense.hour >= 20 || sense.hour < 5)
      j.kind = full && j.n % 2 === 0 ? 2 : j.n % 2
      j.n++
    }
    o.peek = idle ? o.peek - DT : Math.max(o.peek, 2)
    if (o.peek < -2.6) o.peek = 5 + roll(k.dice) * 6
  } else {
    o.peek = Math.max(o.peek, 3)
    j.t += DT
    if (j.boop >= 0) j.boop += DT
    if (j.boop > 2.7 || j.t > (j.kind === 0 ? 16 : j.kind === 1 ? DOZE : SONG)) j.t = -1
  }
  // From here on: the one with its nose.
  const on = j.t >= 0 && j.kind === 0
  const ease = (x: number, to: number, w: number) => (calm ? to : x + (to - x) * w * DT)
  j.reach = ease(j.reach, on && j.boop < 1.9 ? 1 : 0, 5)
  const dozy = on && j.boop < 0
  j.cross = ease(j.cross, dozy && j.t > 4.4 ? 1 : 0, dozy ? 2.4 : 40)
  j.lean = ease(j.lean, dozy ? ramp01(j.t, 5.2, 7.8) : 0, dozy ? 6 : 14)
  j.paw = ease(j.paw, on && j.t > 0.5 && j.t < HOLD ? 1 : 0, 12)

  // ---- the tail ----
  const s = Math.abs(Math.sin(k.yaw))
  // It sets off and arrives softly, or the Moon would fly.
  follow(o.over, k.near, 6, calm ? 1 : 0.9)
  if (calm && k.t < 0.2) o.over.x = k.near
  o.way = clamp(o.over.x, -1, 1)
  const side = k.near
  // It swings round behind on a circle, so its tip goes evenly.
  const wayX = Math.sin((o.way * Math.PI) / 2)
  const wayS = Math.cos((o.way * Math.PI) / 2)
  o.down = ease(o.down, k.act === 'sleep' && k.at > 0.35 ? 1 : 0, k.act === 'sleep' ? 2.6 : 7)
  const down = smooth(o.down)
  const wind = sense.wind(0.7 + k.h / 60)
  const blow = calm ? 0 : clamp(wind.x * 0.35, -4, 4)
  const wag = calm ? 0 : k.act === 'glad' ? Math.sin(k.t * 9) * 3 : k.act === 'ask' ? Math.sin(k.t * 4) * 1.4 : k.act === 'shake' ? Math.sin(k.t * 38) * 1.6 * Math.max(0, 1 - k.at) : 0
  follow(o.sway, clamp(-k.ax * 0.008 - k.vx * 0.012, -5, 5) + blow + wag, 11, calm ? 1 : 0.5)
  // Its hips go up and down as it goes; the arch is held steady over them.
  const hips = k.p.rumpU.x
  follow(o.lift, clamp((hips - build.stand) * 0.7, -7, 3) + (k.act === 'hold' ? 1 : 0) + (k.air ? clamp(-k.vh * 0.02, -2, 2) : 0), 7, 1)
  // As it lands its tail goes on down a little and springs back, so that there is no jerk at the thread.
  if (k.air) o.fell = k.vh
  else if (o.fell) {
    if (!calm) o.give.v = clamp(o.fell, -220, 0)
    o.fell = 0
  } else if (o.give.v < -1 && o.give.x > -9) {
    // It is slowed down evenly, by the muscles in it.
    o.give.x += o.give.v * DT
    o.give.v = Math.min(0, o.give.v + (look.thread > 20 ? BRAKE : BRAKE * 1.4) * DT)
  } else follow(o.give, 0, 9, 1)
  // The ground may lean: then body and tail lean with it, and only the thread does not.
  const lean = clamp(sense.ground.slope.x * 0.8, -0.3, 0.3)
  const leanS = clamp(sense.ground.slope.y * 0.8, -0.3, 0.3)
  // Where the hips are, in the world: from the kin's own place.
  const rx = rump.o[0]
  const rs = rump.o[1] * SP + rump.o[2] * CP
  const ru = -rump.o[1] * CP + rump.o[2] * SP
  const T = o.tail
  // It grows from the upper back of the hips.
  const c = Math.cos(k.yaw)
  const z = Math.sin(k.yaw)
  const ox = rx - c * build.rump * 0.6
  const os = rs - z * build.rump * 0.6
  const ou = ru + build.rump * 0.32 * (1 - down)
  put(T, 0, ox, ou, os, look.thick[0])
  const w = s * s
  const broad = z > 0 ? look.front : look.back
  // Asleep it lies in a ring on the grass before its hips, with its far side up against them, and its Moon in the middle.
  const headX = k.frames.head.o[0]
  const inner = r * 1.3 + 3.2
  const ringR = inner + look.thick[3] * SLIM
  const bedX = Math.round(headX - side * (Math.max(look.head[1], look.head[0]) + look.thick[4] + ringR - 1))
  /** The middle of the ring on the paper, which is that of its Moon: the ring lies a little farther to the front than its chin. */
  const bedY = Math.round(k.frames.head.o[1] + look.head[2] - ringR + look.thick[3] * 0.9)
  const bedS = (bedY + r * CP) / SP
  // Sitting, it holds its tail in an arch over its head, and the Moon hangs before it.
  const head = k.frames.head
  const sits = k.act === 'sit' || o.sits
  o.crook = ease(o.crook, sits ? 1 : 0, sits ? 4 : 7)
  const e = smooth(Math.max(o.crook, j.reach))
  // How far its face can reach to that side, whichever way it looks, and how high it is. That is taken from its body and
  // not from the head, which looks about: a tail that went along would spoil the pace of the swing.
  const wideHead = look.ear[1] + look.ear[3] * 0.8
  const face = o.way * (chest.o[0] + c * build.headF * 0.86) + Math.max(Math.hypot(look.head[0] * c, wideHead * z), Math.abs(c) * (look.muzzle[0] + look.muzzle[3]), wideHead * 0.94)
  const nose = noseX(k, look)
  const noseU = (os * SP - q3[1]) / CP
  const chestU = -chest.o[1] * CP + chest.o[2] * SP
  const faceS = chest.o[1] * SP + chest.o[2] * CP + z * build.headF * 0.86
  const faceU = (os * SP - (faceS * SP - (chestU + build.headU + look.muzzle[2]) * CP)) / CP
  const born = k.t < 0.02
  o.crookX = born || (calm && k.at < 0.1) ? face : ease(o.crookX, face, 3)
  o.crookU = born || (calm && k.at < 0.1) ? faceU : ease(o.crookU, j.t >= 0 && j.kind === 1 ? noseU : faceU, 3)
  o.crookS = ease(o.crookS, os + 6 * z, 5)
  if (j.t < HOLD) {
    j.nose = nose
    j.noseY = noseU
  }
  const reach = smooth(j.reach)
  const tip = mix(o.way * (o.crookX + r + 5), j.nose + o.way * (r + look.thread * Math.sin(FAR) + 0.8), reach)
  const over = o.crookU - look.muzzle[2] + look.head[2] + look.ear[3] + (look.moon > 9 ? 5 : 7)
  // A short thread has its Moon beside the ears, a long one beside the chin.
  const high = mix(Math.max(o.crookU - look.head[2] * 0.4 + look.thread, over - 3 * build.stride), j.noseY + look.thread * Math.cos(FAR), reach)
  const top = Math.max(high * 1.1, over)
  for (let i = 0; i < N; i++) {
    const t = (i + 1) / N
    const thick = look.thick[i + 1]
    const x = mix(look.side[i * 2], broad[i * 3], w)
    let u = mix(look.side[i * 2 + 1], broad[i * 3 + 1], w) + o.lift.x * (0.4 + 0.6 * t) + o.give.x * t
    // As it changes over from one side to the other it swings round behind.
    let X = x * wayX
    let S = os + broad[i * 3 + 2] * w - wayS * Math.abs(x) * 0.9 * clamp(z * 1.6, -1, 1)
    X += o.sway.x * t * t
    if (e > 0.001) {
      const X0 = [ox - o.way * build.rump * (0.8 + 0.7 * w), ox - o.way * build.rump * (1.25 + 1.15 * w), mix(ox + (tip - ox) * 0.12, ox - o.way * build.rump * 1.1, w), ox + (tip - ox) * mix(0.58, 0.44, w), tip][i]
      // Over its ears and down again.
      const U0 = [high * 0.3, high * mix(0.62, 0.68, w), mix(high, top, 0.8) + 2 * w, top + 1.5 * w, high][i]
      X = mix(X, X0 + o.sway.x * t * t * 0.5, e)
      u = mix(u, U0, e)
      S = mix(S, mix(os, o.crookS, t), e)
    }
    // What stands on a slope leans downhill with its top.
    // Held over its head it hardly does, or its Moon would come before its face.
    const tips = u * (1 - down) * (1 - 0.8 * e)
    X -= tips * Math.sin(lean)
    S -= tips * Math.sin(leanS)
    if (down > 0.001) {
      // From its hips over the top, round outside and back before it: seen from here it is a round ring.
      const a = 1.35 + i * 1.22
      const y = bedY + 0.5 - Math.sin(a) * ringR
      const low = thick * 0.9
      const s0 = (bedY + low * CP) / SP
      const front = Math.max(s0, (y + low * CP) / SP)
      X = mix(X, bedX + 0.5 + side * Math.cos(a) * ringR, down)
      S = mix(S, front, down)
      u = mix(u, (front * SP - y) / CP, down)
    }
    put(T, i + 1, X, u, S, thick * mix(1, SLIM, down))
  }

  // ---- the Moon on its thread ----
  const b = o.bob
  const at = N * 4
  const X = T[at]
  const S = T[at + 1] * SP + T[at + 2] * CP
  const U = -T[at + 1] * CP + T[at + 2] * SP
  let px = (k.x + X) / 60
  const py = (k.y + S) / 60
  const pz = (k.h + U) / 60
  const L = look.thread / 60
  if (o.age < 48) {
    // A new one hangs still at first, and begins its ticking at a moment of its own.
    o.age++
    Object.assign(b, newPendulum(L, px, py, pz))
    if (o.age === 48 && !calm) b.vx = (roll(k.dice) < 0.5 ? -1 : 1) * TICK * roll(k.dice) * Math.sqrt(9.81 * L)
  } else if (calm) {
    const low = Math.max(pz - L, (k.floor + r) / 60)
    const lies = pz - L < low
    Object.assign(b, { px, py, pz, x: lies ? (k.x + bedX) / 60 : px, y: lies ? (k.y + bedS) / 60 : py, z: low, vx: 0, vy: 0, vz: 0, pull: 1 })
  } else {
    const held = on && j.t < HOLD && j.t > 0.55 && j.reach > 0.5
    if (held) {
      // Its paw brings the Moon to its nose.
      const a = -o.way * FAR * smooth((j.t - 0.55) / 0.7)
      const v = 1 - Math.exp(-14 * DT)
      b.px = px
      b.py = py
      b.pz = pz
      b.x += (px + L * Math.sin(a) - b.x) * v
      b.y += (py - b.y) * v
      b.z += (pz - L * Math.cos(a) - b.z) * v
      b.vx = b.vy = b.vz = 0
    } else {
      const ticks = !on && down < 0.05 && k.speed < 4 && !k.air && k.act !== 'eat'
      if (ticks) {
        // As in a clock: a nudge of less than a pixel each time, in the way that it already goes.
        const e = Math.hypot(b.vx, b.vy) / Math.sqrt(9.81 * L)
        const a = Math.hypot(e, Math.hypot(b.x - px, b.y - py) / L)
        if (e > 0.004 || k.t > 0.5) px += clamp((TICK - a) * 9, 0, 1) * clamp((b.vx - 0) * 40, -1, 1) * (0.5 / 60)
        if (a < 0.02) px += 0.6 / 60
      }
      // Its tail gives way a little, and so it soon takes a swing out of it that would bring its Moon before its face.
      const wide = !on && o.crook > 0.3 && Math.hypot(b.x - px, b.y - py) / L > TICK * 1.25
      pendulumStep(b, px, py, pz, DT, { limit: 0.35, loss: on ? 0.015 : wide ? 2.2 : k.speed > 4 ? 0.7 : 0.2, air: { x: wind.x, y: wind.y, k: on ? 0.004 : 0.02 } })
    }
    // In a leap the thread hangs loose and the Moon floats. It may come near the tip of the tail, but not before or behind it
    // as we see it, for then it would look as if it were stuck to it.
    if (k.air) {
      // The nearest place of the last piece of its tail.
      const q = N * 4
      const lx = (T[q - 4] - T[q]) / 60
      const ly = (T[q - 3] - T[q + 1]) / 60
      const mx = b.x - px
      const my = (b.y - py) * SP - (b.z - pz) * CP
      const t = clamp((mx * lx + my * ly) / (lx * lx + ly * ly + 1e-9), 0, 1)
      const near = Math.min(L * 0.85, (r + mix(look.thick[N], look.thick[N - 1], t) + 2.6) / 60)
      const dx = mx - lx * t
      const dy = my - ly * t
      const far = Math.hypot(dx, dy)
      if (far < near && far > 1e-6) {
        const ux = dx / far
        const uy = dy / far
        b.x += ux * (near - far)
        b.z -= (uy * (near - far)) / CP
        // What it had of speed toward the tip is gone.
        const into = Math.min(0, (b.vx - k.vx / 60) * ux + ((b.vy - k.vy / 60) * SP - (b.vz - k.vh / 60) * CP) * uy)
        b.vx -= into * ux
        b.vz += (into * uy) / CP
      }
    }
    // On the ground it lies and rolls to where the tail lays it.
    const low = (k.floor + r) / 60
    if (b.z < low) {
      b.z = low
      b.vz = Math.max(0, b.vz)
      const wx = (k.x + bedX) / 60
      const wy = (k.y + bedS) / 60
      b.vx += ((wx - b.x) * 40 - b.vx * 9) * DT
      b.vy += ((wy - b.y) * 40 - b.vy * 9) * DT
    }
    if (on && j.boop < 0 && j.lean > 0.2) {
      // Boop.
      const gap = o.way * ((b.x * 60 - k.x) - noseX(k, look))
      if (gap < r + 0.3) {
        j.boop = 0
        b.vx = o.way * 0.35
        k.head.f.v -= 60 * build.stride
        o.perk = 1
      }
    }
  }
  const ex = b.x * 60 - k.x
  const es = b.y * 60 - k.y
  const eu = b.z * 60 - k.h
  // On the way and after a leap its Moon swings far. The tail bends out of its way: only its tip stays, for that would move
  // the Moon as well.
  const swing = Math.hypot(b.x - b.px, b.y - b.py) / L + Math.hypot(b.vx, b.vy) / Math.sqrt(9.81 * L)
  o.stir = k.speed > 4 || k.air ? Math.min(1, o.stir + 12 * DT) : swing > 0.2 ? o.stir : Math.max(0, o.stir - 0.5 * DT)
  const air = mix(0.6, 5, Math.sqrt(o.stir))
  if (calm || down > 0.05 || e > 0.05) o.room = 0
  else {
    let wide = o.room * (1 - 6 * DT)
    const y = es * SP - eu * CP
    for (let n = 0; n < 7; n++) {
      let gap = 99
      for (let i = 1; i < N - 1; i++)
        for (let j = 0; j < 4; j++) {
          const t = j / 4
          const p = i * 4
          const x = mix(T[p] - wide * ROOM[i - 1] * wayX, T[p + 4] - wide * ROOM[i] * wayX, t)
          gap = Math.min(gap, Math.hypot(x - ex, mix(T[p + 1] + wide * SINK[i - 1], T[p + 5] + wide * SINK[i], t) - y) - mix(T[p + 3], T[p + 7], t) - r)
        }
      if (gap >= air) break
      wide += air - gap
    }
    o.room = Math.min(wide, look.moon + 2)
    for (let i = 0; i < N; i++) {
      T[(i + 1) * 4] -= o.room * ROOM[i] * wayX
      T[(i + 1) * 4 + 1] += o.room * SINK[i]
    }
  }
  const nx = ex
  const ny = es * SP - eu * CP
  // It keeps its whole pixel until it is well past half of one, so that it does not tremble.
  if (Math.abs(nx - o.mx) > 0.62) o.mx = Math.round(nx)
  if (Math.abs(ny - o.my) > 0.62) o.my = Math.round(ny)
  o.mz = es * CP + eu * SP
  const len = Math.hypot(b.x - b.px, b.y - b.py, b.z - b.pz) / L
  o.bow = down > 0.5 ? 0 : Math.round(Math.sqrt(Math.max(0, 1 - len * len)) * look.thread * 0.42)

  // ---- small things ----
  aimFrame(o.front, snap(k.yaw, TURN))
  o.front.o = chest.o
  const gather = -Math.cos(k.p.phase * TAU - TAU * 0.45)
  o.arch = ease(o.arch, k.p.run * (0.8 + 2.6 * gather) * build.stride + (k.act === 'glad' ? 1.4 : 0.5), 22)
  o.phase = tonight(sense)
  o.perk = Math.max(0, o.perk - DT * 0.7)
  const mood = k.intent.mood
  const up = o.perk > 0 ? 1.4 : k.act === 'listen' || mood === 'wonder' ? 1 : k.act === 'sleep' || mood === 'sleepy' ? -1 : mood === 'shy' ? -1.4 : 0
  follow(o.ears, up - (calm ? 0 : clamp(k.vh * 0.008, -1.4, 1.4)) - k.p.run * 0.8, 19, calm ? 1 : 0.4)
  if (o.peek < 0 && !on) {
    k.gazeX = -Math.sign(o.way)
    k.gazeY = -1
  }
  // Tick, tock: now and then its eyes go with its Moon.
  const watch = !on && !calm && o.crook > 0.95 && !k.intent.gaze && k.act !== 'sleep' && (j.t >= 0 ? j.kind === 1 : (k.t + k.seed) % 9 < 4)
  const off = (b.x - b.px) * 60
  if (watch) o.tick = off > 1 ? 1 : off < -1 ? -1 : o.tick
  if (watch && (j.t < 0 || j.t < NOD)) {
    // It is a little to one side of its nose already, so it looks there and ahead by turns.
    k.gazeX = o.tick
    k.gazeY = 0
  }
  if (j.t >= 0 && j.kind === 1) {
    if (j.t > NOD - 0.6 && j.t < WAKE) k.blink = 0
    if (j.t > WAKE) {
      // Wide awake! Did anybody see that?
      if (j.t < WAKE + DT * 1.5) {
        k.head.u.v += 70 * build.stride
        k.head.f.v -= 30 * build.stride
        o.perk = 1
      }
      k.blink = 0
      k.gazeX = j.t < WAKE + 0.5 ? 0 : j.t < WAKE + 1 ? -1 : j.t < WAKE + 1.5 ? 1 : 0
      k.gazeY = 0
    }
  }
  if (on) {
    if (dozy) {
      // First its eyes go with the Moon. Then they give up and look at the nose.
      const far = o.mx - noseX(k, look)
      if (j.cross < 0.4) k.gazeX = j.t < HOLD ? 0 : clamp(Math.round((Math.abs(far) - r - look.thread * 0.36) * 0.4), -1, 1) * Math.sign(o.way)
      else {
        k.gazeX = 0
        k.gazeY = 1
      }
      if (j.cross > 0.5) k.blink = 0
    } else {
      k.gazeX = 0
      k.gazeY = 0
      if (j.boop < 0.9) k.blink = 0
    }
  }
}
/** Seconds that it holds its Moon before it lets go, and how far aside it does, radians. */
const HOLD = 1.9
const FAR = 0.36
/** When it nods off over its Moon, when it wakes with a start, and how long that is in all; how long it sings. */
const NOD = 5
const WAKE = 7.4
const DOZE = 9.6
const SONG = 6.5
/** How hard the falling tail is braked, px/s2: some six times the weight of what hangs on it. */
const BRAKE = 3700
/** How thick its tail looks as it lies in a ring. */
const SLIM = 0.86
/** How much each place of the tail moves outward and down to make room for the Moon. */
const ROOM = [0.3, 0.85, 1, 0.7, 0]
const SINK = [0.3, 0.45, 0, -0.4, 0]
/** How far the Moon swings to either side as it ticks, radians. */
const TICK = 0.17

/** Where the tip of its nose is on the paper. */
const noseX = (k: Me, look: Look) => {
  place(k.frames.head, look.muzzle[0] + look.muzzle[3] * 0.85, 0, look.muzzle[2], q3)
  return q3[0]
}
/** Puts a place of the tail (east, up, south) on the paper. */
function put(t: Float64Array, i: number, x: number, u: number, s: number, r: number) {
  t[i * 4] = x
  t[i * 4 + 1] = s * SP - u * CP
  t[i * 4 + 2] = s * CP + u * SP
  t[i * 4 + 3] = r
}

// ---- how it is drawn ---------------------------------------------------------------------------------------------
function draw(ink: Ink, look: Look, plain: boolean, k: Me, paper: Paper) {
  const { head, mid, chest, rump } = k.frames
  const o = k.o
  const { build } = look
  const j = o.joke
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.6 : 0.3) * 8) / 8
  const arch = Math.round(o.arch * 2) / 2
  const q = o.p
  const bodyZ = mid.o[2]
  // Looking away its head still lies over its neck: else its back would run up into it like a tube.
  const hz = head.F[2] > -0.45 || k.act === 'sleep' ? Math.max(head.o[2], bodyZ - 30) + 40 : bodyZ + 2

  // What the face shows, for the painter to know.
  paper.key(j.cross > 0.5 ? 1 : 0)
  paper.key(k.blink > 0.02 ? 9 : Math.round(k.open.x * 6))
  paper.key(k.gazeX * 3 + k.gazeY)
  paper.key(k.face.glad + ['smile', 'open', 'flat', 'o', 'chew'].indexOf(k.face.mouth) * 2)

  // ---- legs ----
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const cy = Math.cos(k.yaw)
  const sy = Math.sin(k.yaw)
  // The paw that holds its Moon: the one that is nearer to it.
  const mine = j.paw > 0.02 ? (o.way * sy > 0.2 ? 1 : o.way * sy < -0.2 ? 3 : k.near > 0 ? 3 : 1) : -1
  for (let i = 0; i < 4; i++) {
    const ft = k.p.feet[i]
    const fore = FORE[i]
    const fr = fore ? chest : rump
    place(fr, fore ? build.hipF - build.spine / 2 : build.spine / 2 - build.hipR, build.hipL * SIDE[i] * 0.95, -(fore ? build.chest : build.rump) * 0.2, q)
    let fx = ft.x - rx
    let fy = ft.y - ry - ft.h * CP
    let fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const up = i === mine
    if (up) {
      const e = smooth(j.paw)
      fx = mix(fx, o.mx - o.way * look.moon * 0.3, e)
      fy = mix(fy, o.my + look.moon * 0.62, e)
      fz = mix(fz, o.mz + 4, e)
    }
    // A leg that reaches toward us or away is seen from its end: it looks thicker.
    const fat = 1 + 0.3 * Math.abs(sy) * k.p.run
    const r0 = look.leg[0] * fat
    const r1 = look.leg[1] * fat
    const ankle = fy - look.paw * 0.8
    const far = Math.hypot(q[0] - fx, q[1] - ankle)
    const bend = clamp((build.stand * 0.6 - far) * 0.6, 0, 3) * (fore ? 1 : -1)
    const kx = (q[0] + fx) / 2 + bend * cy
    const ky = (q[1] + ankle) / 2 + bend * sy * SP * 0.4 + (up ? 2 * j.paw : 0)
    const zz = up ? hz - 2 : -300 + fz + (ft.y - ry) * 0.01
    const away = SIDE[i] * fr.L[2] < -0.1 ? -0.17 : 0
    paper.part({ z: zz, ramp: ink.boot, bias: away + 0.04, k: 2, shade: 1 })
    if (!fore) paper.limb(q[0], q[1] + 1, q[2], r0 * 1.25, kx, ky, (q[2] + fz) / 2, r0)
    else paper.limb(q[0], q[1], q[2], r0, kx, ky, (q[2] + fz) / 2, mix(r0, r1, 0.6))
    paper.limb(kx, ky, (q[2] + fz) / 2, mix(r0, r1, 0.6), fx, ankle, fz, r1)
    const hx = fx + cy * 0.8
    const hy = fy - look.paw * 0.7 + sy * 0.4
    paper.part({ z: zz + 0.5, ramp: ink.cream, bias: away - 0.02, shade: 0, soft: true, ...(up ? {} : { floor: Math.round(fy) + 1 }) })
    paper.limb(hx - cy * 0.5, hy, fz + 1, look.paw * 0.86, hx + cy * 0.7, hy + 0.4, fz + 1, look.paw * 0.86)
  }

  // ---- body: hips, a back that arches, chest, neck ----
  const bib = (s: Spot) => {
    // Pale throat and chest.
    const w = build.chest * 0.62 * (1.1 - clamp((s.u - build.chest * 0.2) / (build.chest * 3), -0.35, 0.4))
    if (s.f > build.chest * 0.2 && s.nf > 0.15 && s.nu < 0.42 && Math.abs(s.l) < w && s.u > -build.chest * 0.8) {
      s.ramp = ink.cream
      s.t += 0.3
    } else if (s.nu > 0.3 && s.f < build.chest * 0.8 && Math.abs(s.l) < stripe) {
      // A dark line along its back.
      s.t -= 0.22
    }
  }
  const away = rump.F[2] < -0.45
  const stripe = build.chest * 0.24
  const starry = look.stars ? (p: Paper) => stars(p, ink, look, mid) : undefined
  paper.part({ z: bodyZ, ramp: ink.fur, k: 4, grad: 0.24, frame: o.front, tint: bib, bias: 0.02, ...(starry ? { after: starry } : {}) })
  paper.ball(rump, 0, 0, 0, build.rump * 1.04 + breath * 0.3, build.rump + breath * 0.5, build.rump * 1.03 + breath * 0.3)
  // Its haunches are wider than its waist.
  if (away || k.act === 'sit' || o.sits) for (const i of [-1, 1]) if (away || rump.L[2] * i > 0.3) paper.ball(rump, build.rump * 0.12, i * build.rump * 0.52, -build.rump * 0.3, build.rump * 0.9, build.rump * 0.74, build.rump * 0.86)
  paper.ball(chest, 0, 0, 0, build.chest + breath * 0.5, build.chest * 0.94 + breath, build.chest + breath * 0.6)
  paper.ball(mid, 0, 0, arch, build.spine * 0.56, build.chest * (away ? 0.76 : 0.84) + breath * 0.4, build.chest * 0.82)
  place(chest, build.chest * 0.25, 0, build.chest * 0.35, q)
  place(head, -look.head[0] * 0.15, 0, -look.head[2] * 0.35, q, 3)
  paper.limb(q[0], q[1], q[2], build.chest * 0.74, q[3], q[4], q[5], build.chest * 0.66)
  // The root of its tail is one with its rump.
  if (o.down < 0.5) paper.limb(rump.o[0], rump.o[1], rump.o[2], look.thick[0] * 1.3, mix(o.tail[0], o.tail[4], 0.5), mix(o.tail[1], o.tail[5], 0.5), mix(o.tail[2], o.tail[6], 0.5), look.thick[0] * 0.8)

  // ---- tail ----
  const T = o.tail
  const down = o.down > 0.5
  const behind = rump.F[2] >= -0.4
  const tailZ = down ? hz - 1 : behind ? bodyZ - 8 : bodyZ + 6
  const n = N + 1
  // Bands: a pattern, no more.
  const tint = (s: Spot) => {
    if (s.along > 0.93) {
      s.ramp = ink.cream
      s.t += 0.08
      return
    }
    const a = s.along * (look.bands + 0.4)
    if (s.along > 0.16 && a - Math.floor(a) > 0.7) {
      s.ramp = ink.cream
      s.t += 0.02
    }
  }
  // High in the air it throws no shadow: a bar of shade far from its owner is a riddle and no help.
  paper.part({ z: tailZ, ramp: ink.fur, k: 1.4, shade: 2, bias: 0.05, tint, ghost: o.down < 0.5, soft: !behind })
  if (behind || down) paper.tube(T, n, 3)
  else {
    // From behind it grows out of the rump without a seam: its first piece is painted with the body.
    q.set(T)
    for (let i = 0; i < 3; i++) q[i] = mix(T[i], T[i + 4], 0.42)
    paper.tube(q, n, 3)
  }

  // ---- thread and Moon ----
  // Before the body it hangs before the body. But it never covers the face.
  const tipX = T[N * 4]
  const tipY = T[N * 4 + 1]
  const moonZ = j.reach > 0.5 ? hz + 2 : down ? hz + 1 : !behind ? Math.max(tailZ, hz) + 2 : Math.abs(head.F[0]) < 0.9 ? Math.min(hz - 1, bodyZ + 7) : hz + 4
  paper.key(o.bow)
  // Asleep it lies loose somewhere under its chin.
  if (!down) paper.part({ z: moonZ - 0.1, ramp: ink.fur, after: (p) => {
    const x1 = o.mx
    const y1 = o.my - (look.moon >> 1)
    // Hanging still it is one straight line, without a step in it.
    const x0 = !o.bow && Math.abs(x1 - tipX) < 1.6 && Math.hypot(o.bob.vx, o.bob.vy) < 0.006 ? x1 : tipX
    const side = x1 >= tipX ? 1 : -1
    const n = o.bow ? 6 : 1
    const line = (dx: number, c: number) => {
      let x = x0
      let y = tipY + 0.6
      for (let i = 1; i <= n; i++) {
        const t = i / n
        const bow = o.bow * 4 * t * (1 - t)
        const X = mix(x0, x1, t) + bow * side
        // Nothing pulls at it in a leap, so it curls as it likes, and over its Moon where it is seen.
        const Y = mix(tipY + 0.6, y1, t) - bow * 0.7
        p.streak(x, y, X, Y, (a, b) => {
          p.dot(a + dx, b, c, true)
          // So that it is not taken for something under water.
          p.depth[(b + p.oy) * p.w + a + dx + p.ox] = o.mz
        })
        x = X
        y = Y
      }
    }
    line(-1, ink.cord)
    line(1, ink.cord)
    line(0, ink.thread)
  } })
  paper.key(tipX)
  paper.key(tipY)
  // In low light its shadow would lie far off, a bar that belongs to nobody.
  moon(ink, look, plain, o, paper, moonZ, k.sense.sun.height < 40 && !down)

  // ---- head ----
  for (let e = 0; e < 2; e++) ear(ink, look, k, paper, e ? 1 : -1, hz)
  const [hf, hl, hu] = look.head
  const [mf, , mu, mrf, mrl, mru] = look.muzzle
  const nape = head.F[2] < -0.3
  const pale = (s: Spot) => {
    if (nape && s.nf < -0.3) {
      // From behind: a pale mark on its nape, wide below and pointed above.
      const a = Math.abs(s.l) / (hl * 0.3)
      const b = (s.u + hu * 0.1) / (hu * 0.5)
      if (b > -1 && b < 1 && a < (1 - b) * 0.5) {
        s.ramp = ink.cream
        s.t += 0.16
        return
      }
    }
    // Muzzle and cheeks are pale, up to a soft line under the eyes.
    const a = (s.f - mf) / (mrf * 1.2)
    const b = s.l / (mrl * 1.12)
    const c = (s.u - mu + 0.6) / (mru * 1.06)
    if (s.f > mf - mrf * 0.8 && a * a * 0.6 + b * b + c * c < 1.1) {
      s.ramp = ink.cream
      s.t += 0.07
    }
  }
  paper.part({ z: hz, ramp: ink.fur, k: 2.2, grad: 0.12, shade: 3, frame: head, tint: pale, group: 1, bias: head.F[2] < -0.45 ? -0.04 : 0.03, after: (p) => {
    face(ink, look, k, p)
    if (plain) badge(p, ink, look, o, head)
  } })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl, mru)
}

/** The Moon itself, or a plain weight of brass. */
function moon(ink: Ink, look: Look, plain: boolean, o: Living, paper: Paper, z: number, low: boolean) {
  const d = look.moon
  const r = d / 2
  const phase = Math.round(o.phase * 120) / 120
  paper.key(phase)
  const cx = o.mx + 0.5
  const cy = o.my + 0.5
  const tint = (s: Spot) => {
    const x = (s.x + 0.5 - cx) / r
    const y = (s.y + 0.5 - cy) / r
    if (!litAt(phase, x, y)) return
    s.ramp = ink.gold
    s.t += 0.2
  }
  paper.part({ z, ramp: plain ? ink.brass : ink.dim, shade: 1, thin: true, ghost: low, ...(plain ? {} : { tint, after: (p: Paper) => {
    // Its dark seas.
    for (const [x, y] of d > 9 ? SEAS : d > 7 ? SEAS_YOUNG : []) if (p.mine(o.mx + x, o.my + y)) p.dot(o.mx + x, o.my + y, litAt(phase, x / r, y / r) ? ink.crater : ink.sea)
  } }) })
  disc.o[0] = cx
  disc.o[1] = cy
  disc.o[2] = 0
  paper.ball(disc, 0, 0, 0, r, r, r)
  // The eye it hangs by.
  paper.part({ z: z + 0.1, ramp: ink.brass, thin: true, after: (p) => p.dot(o.mx, o.my - (d >> 1) - 1, ink.p.of(ink.brass, 4), true, o.mz) })
}
const disc: Frame = { o: [0, 0, 0], F: [1, 0, 0], L: [0, 1, 0], U: [0, 0, 1] }
const SEAS = [[-2, -2], [-1, -2], [-3, -1], [-2, -1], [2, -1], [3, 0], [2, 0], [-2, 2], [1, 3], [0, 3], [1, 2]]
const SEAS_YOUNG = [[-2, -1], [-1, -1], [2, 0], [2, 1], [-1, 2], [0, 2]]

/** The Plough, as it is in the sky: how far right and up of its middle, degrees. */
const PLOUGH = [[11.5, 6.4], [11.8, 1.1], [4.3, -1.6], [1.2, 1.7], [-4.3, 0.7], [-8.6, -0.4], [-12, -6]]
function stars(p: Paper, ink: Ink, look: Look, mid: Frame) {
  const { build } = look
  if (mid.F[2] < -0.45) {
    // From behind they lie across the small of its back.
    place(mid, -build.spine * 0.12, 0, build.chest * 0.9, q3)
    for (let i = 0; i < look.stars; i++) {
      const x = Math.round(q3[0] + PLOUGH[i][0] * 0.5)
      const y = Math.round(q3[1] - PLOUGH[i][1] * 0.62)
      if (p.mine(x, y)) p.dot(x, y, ink.star)
    }
    return
  }
  const side = mid.L[2] > 0 ? 1 : -1
  if (Math.abs(mid.L[2]) < 0.5) return
  place(mid, -build.spine * 0.2, side * build.chest * 0.8, build.chest * 0.32, q3)
  const w = 0.56 * Math.abs(mid.F[0])
  for (let i = 0; i < look.stars; i++) {
    const x = Math.round(q3[0] + PLOUGH[i][0] * w)
    const y = Math.round(q3[1] - PLOUGH[i][1] * 0.5)
    if (p.mine(x, y)) p.dot(x, y, ink.star)
  }
}

/** The version with a plain weight wears the Moon's phase as a mark on its forehead. */
function badge(p: Paper, ink: Ink, look: Look, o: Living, head: Frame) {
  if (head.F[2] < 0.2) return
  const r = look.moon > 9 ? 2.5 : 2
  place(head, look.head[0] * 0.72, 0, look.head[2] * 0.66, q3)
  const x0 = r > 2 ? Math.floor(q3[0]) + 0.5 : Math.round(q3[0])
  const y0 = Math.round(q3[1])
  for (let y = -2; y <= 2; y++) for (let x = -r; x <= r; x++) if (x * x + y * y < 6.6 && p.mine(x0 + x, y0 + y)) p.dot(x0 + x, y0 + y, litAt(o.phase, x / (r + 0.5), y / 2.5) ? ink.p.of(ink.gold, 4) : ink.p.of(ink.dim, 2))
}

function ear(ink: Ink, look: Look, k: Me, paper: Paper, side: number, hz: number) {
  const head = k.frames.head
  const [f, l, u, r] = look.ear
  const e = Math.round(k.o.ears.x * 2) / 2
  const near = head.L[2] * side
  // The far one is hardly higher than the near one, or from the side it would sit on its head like a knot of hair.
  const aside = clamp((Math.abs(near) - 0.55) * 3, 0, 1)
  const L = side * (l - e * 0.35) * (1 - 0.5 * aside)
  const U = u + e * 0.5 + aside * r * (near > 0 ? 0.5 : 0.1)
  const front = head.F[2] > -0.25
  paper.part({ z: hz + (near > 0.3 ? 1 : -0.6), ramp: ink.fur, k: 1, shade: 2, bias: near > 0.3 ? 0.04 : -0.02, frame: head, thin: true, tint: (s) => {
    const a = s.l - L - side * 0.1
    const b = s.u - U + r * 0.2
    if (!front) {
      // A pale spot on the back of each ear, as many cats have.
      if (a * a + b * b < r * r * 0.22 && s.nf < 0.1) s.ramp = ink.cream
      return
    }
    if (a * a + b * b < r * r * 0.42 && s.nf > -0.2) s.ramp = ink.pink
  } })
  paper.ball(head, f, L, U, r * 0.8, r, r)
  paper.ball(head, f - 0.3, L * 0.86, U - r * 0.7, r * 0.7, r * 0.9, r * 0.8)
}

const NOSE = ['nnn', '.n.']
const NOSE_BIG = ['nnnn', '.nn.']
const SMILE = ['m....m', '.mmmm.']
const SMILE_BIG = ['m..mm..m', '.mm..mm.']
const OPEN = ['mmmmmm', '.dttd.', '..dd..']
const FLAT_ = ['.mmmm.']
const OH = ['.dd.', '.dd.']
const CHEW = ['..mmmm', '.mm...']
const SIDE_ = ['m...', '.mmm']
const SIDE_OPEN = ['mmmm', '.dtt', '..dd']

function face(ink: Ink, look: Look, k: Me, p: Paper) {
  const head = k.frames.head
  const o = k.o
  const spec = specs.get(ink)!
  const seen = eyes(p, k, head, { ...spec, at: look.eye.at, out: look.eye.out, w: look.eye.w, h: look.eye.h }, o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
  if (o.joke.cross > 0.5 && k.open.x > 0.3)
    for (const s of seen) {
      // Cross-eyed: each eye looks at the nose, so its outer edge is white.
      const x = s.right ? s.x + s.w - 1 : s.x
      const x2 = s.right ? x - 1 : x + 1
      for (let j = 1; j < s.h - 1; j++) p.dot(x, s.y + j, ink.white)
      if (s.w > 4) for (let j = 2; j < s.h - 1; j++) p.dot(x2, s.y + j, ink.white)
    }
  const { view, right } = faceView(head)
  if (view === 3) return
  // Pale brow marks over the eyes.
  for (const s of seen) {
    const x = s.right ? s.x + 1 : s.x + s.w - 3
    for (let i = 0; i < 2; i++) if (p.mine(x + i, s.y - 2)) p.dot(x + i, s.y - 2, ink.p.of(ink.cream, 3))
  }
  const [mf, , mu, mrf, , mru] = look.muzzle
  const letters = { n: ink.dark, m: ink.mouth, d: ink.dark, t: ink.tongue }
  place(head, mf + mrf * 0.72, 0, mu + mru * 0.5, q3)
  const x = Math.round(q3[0])
  const y = Math.round(q3[1])
  const big = look.eye.w > 5
  const mouth = k.face.mouth
  if (view < 2) {
    const shift = view ? (right ? -1 : 1) : 0
    const nose = big ? NOSE_BIG : NOSE
    stamp(p, x - (nose[0].length >> 1), y, nose, letters)
    const m = mouth === 'open' ? OPEN : mouth === 'flat' ? FLAT_ : mouth === 'o' ? OH : mouth === 'chew' ? CHEW : big ? SMILE_BIG : SMILE
    stamp(p, x - (m[0].length >> 1) + shift, y + 2, m, letters, view > 0 && !right)
  } else {
    const nx = right ? x - 1 : x
    for (let i = 0; i < 2; i++) if (p.mine(nx + i, y)) p.dot(nx + i, y, ink.dark)
    const m = mouth === 'open' ? SIDE_OPEN : SIDE_
    stamp(p, right ? x - m[0].length : x + 1, y + 2, m, letters, false)
  }
}
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

function design(stage: Stage, _seed: number, own?: unknown): Design<Quad, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  const plain = !!(own as { plain?: boolean } | undefined)?.plain
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.fur, 5) } })
  return {
    pal: ink.p,
    size: look.size,
    plan: plan(look.build),
    make: (k) => ({
      bob: newPendulum(look.thread / 60, k.x / 60, k.y / 60, look.side[N * 2 - 1] / 60), way: k.near, over: { x: k.near, v: 0 }, tail: new Float64Array((N + 1) * 4), sway: s0(), lift: s0(), give: s0(), fell: 0, room: 0, stir: 0,
      down: 0, idle: 0, sits: false, crook: 0, crookX: 0, crookU: 0, crookS: 0, arch: 0.5, age: 0, mx: 0, my: 0, mz: 0, bow: 0, front: frame(), phase: tonight(k.sense), ears: s0(), perk: 0, peek: 3 + roll(k.dice) * 3, tick: 0,
      joke: { kind: 0, n: 0, wait: 13 + roll(k.dice) * 4, t: -1, boop: -1, nose: 0, noseY: 0, reach: 0, lean: 0, cross: 0, paw: 0 }, seen: [], p: new Float64Array((N + 1) * 4),
    }),
    step: step(look),
    draw: (paper, k) => draw(ink, look, plain, k, paper),
  }
}

export const luna: Family = {
  subject: 'Time and gravity',
  small: 'Tickory',
  young: 'Tickory',
  grown: 'Tocturne',
  reading: 'The Moon on its thread hangs straight down, swings in even time and wears the same shape as the Moon tonight.',
  late: [
    'A long thread swings slowly and a short one quickly. How heavy the weight is makes no difference.',
    'A wide swing and a small swing take almost the same time. That is why pendulums could keep time in clocks.',
    'In a jump the thread goes slack. The Moon and the marten fall together, so neither pulls on the other.',
    'On a slope the thread still hangs straight down. Builders use a weight on a string in the same way, to see if a wall is upright.',
    'Hold a hanging ball to your nose, let go without a push and stand quite still. It comes back and stops just short of your nose. Tickory always leans forward.',
    'A strong wind pushes the Moon a little to one side. In still air it hangs straight down again.',
    'The Sun lights one half of the Moon. Each night we see a little more or a little less of that half.',
    'The real Moon hangs on no thread and keeps no clock. Any small weight on a thread as long as this one would swing just as slowly.',
    'The seven stars on the side of Tocturne are the Plough. Two of them point to the North Star.',
  ],
  design,
}
