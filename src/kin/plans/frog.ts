/**
 * A frog: how it squats, hops, walks on all fours, swims, sits, lies down and plays. Only numbers differ from one stage to
 * another (`FrogBuild`).
 *
 * Its trunk is one round belly. Two long hind legs fold up beside it, and two arms rest on its hips or go to the ground.
 * It goes in hops: feet planted, legs thrown straight, arms in under it to land. Slowly, it walks on all fours. Where
 * the water is deep it swims with a full kick.
 *
 * Frames it fills: 'chest' (the middle of the belly) and 'head'.
 */
import { CP, DT, SP, TAU, TURN, clamp, follow, mix, ramp01, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, setFrame, wholeFrame } from '../body'
import { place } from '../strand'
import type { Foot, Kin, Plan } from '../types'

export interface FrogBuild {
  /** Half the belly: forward, across, up. */
  belly: readonly [number, number, number]
  /** How high the middle of the belly is as it squats, and how far over it the middle of the head is. */
  stand: number
  neck: number
  /** How far the head is held forward. */
  headF: number
  /** Where a hind foot stands: forward and out. How long the thigh and the shin are at the most. */
  foot: readonly [number, number]
  leg: number
  /** How far ahead a hand is put down as it walks. */
  reach: number
  /** 1 for a young one: how high it hops and how long its steps are. */
  size: number
  /** Up to this speed it walks, px/s. */
  walkTop: number
  /** From this depth on it swims, px, and how high over its middle the surface is then. */
  swimAt: number
  sink: number
}
export type Gait = 'rest' | 'walk' | 'hop' | 'swim'
export interface Frog {
  build: FrogBuild
  /** Left hind, left hand, right hind, right hand. */
  feet: Foot[]
  /** Which way each hind foot points, radians. How far its toes hang, 0 (flat) to 1. */
  dir: [number, number]
  hang: S
  /** The hands, measured in the frame of the belly. */
  hand: [S, S, S][]
  /** How much of its weight is on its hands. */
  down: number
  gait: Gait
  phase: number
  /** Seconds since it came down. */
  rest: number
  f: S
  u: S
  side: S
  pitch: S
  tilt: S
  /** How flat the belly is pressed, 0 to 1. */
  flat: S
  /** Radians the whole of it is turned from `yaw` (it shuffles round to sleep with its face to us). */
  turn: S
  wag: S
  /** Its eyes, 0 out to 1 drawn in: as it swallows, and asleep. */
  eyes: S
  /** Where the belly is in the world, m, for what moves in it: how it speeds up. */
  pull: { x: number; y: number; z: number; vx: number; vy: number }
  /** 0 to 1: how far the tongue is out; how wide the mouth is open. */
  tongue: number
  gape: number
  /** Above 0: it squirts water up out of its mouth. */
  spout: number
  /** How far it shuts its eyes by itself. */
  lids: number
}

const SIDES = [-1, 1] as const
const q = new Float64Array(3)

export const frog = (build: FrogBuild): Plan<Frog> => ({
  make(k) {
    k.frames.chest = frame()
    if (!k.float) k.float = build.swimAt + 2
    const foot = (x: number, y: number): Foot => ({ x, y, h: 0, fx: x, fy: y, t: 0, dur: 0.12, lift: 2, swing: false })
    const p: Frog = {
      build, feet: [], dir: [k.yaw, k.yaw], hang: s0(), hand: SIDES.map((s) => [s0(1), s0(s * build.belly[1]), s0(0)]), down: 0, gait: 'rest', phase: 0, rest: 1,
      f: s0(), u: s0(build.stand), side: s0(), pitch: s0(), tilt: s0(), flat: s0(), turn: s0(), wag: s0(), eyes: s0(), pull: { x: 0, y: 0, z: 0, vx: 0, vy: 0 }, tongue: 0, gape: 0, spout: 0, lids: 0,
    }
    SIDES.forEach((s, i) => {
      const [x, y] = home(k, k.yaw, build.foot[0], build.foot[1] * s)
      p.feet.push(foot(Math.round(x), Math.round(y)), foot(k.x, k.y))
      p.dir[i] = k.yaw + s * SPLAY
      p.feet[i * 2 + 1].swing = true
    })
    return p
  },
  step,
  feet: (k) => k.p.feet,
})
/** How far its feet point outward. */
export const SPLAY = 0.95

const home = (k: Kin, yaw: number, f: number, l: number): [number, number] => {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [k.x + f * c - l * s, k.y + (f * s + l * c) * SP]
}

/** When the feet come down in one stride of a walk: hind left, left hand, hind right, right hand. */
const WALK = [0, 0.56, 0.5, 0.06]
const DUTY = 0.68

function step(k: Kin<Frog>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const [bf, bl, bu] = b.belly
  // Over its root, px: in deep water it lies at the surface and not on the bed.
  const deep = k.wade ? k.wade + k.h : 0
  const swims = deep > b.swimAt - (p.gait === 'swim' ? 2 : 0) && k.h < deep - b.swimAt * 0.5
  const go = speed > 5
  p.gait = swims ? 'swim' : !go && !k.air ? 'rest' : speed < b.walkTop * (p.gait === 'walk' ? 1.12 : 1) || calm ? 'walk' : 'hop'
  if (k.air && p.gait === 'walk') p.gait = 'hop'
  p.rest = k.air ? 0 : p.rest + DT

  // ---- how the body is held ----
  let f = 0
  let u = b.stand
  let side = 0
  let pitch = 0
  let tilt = 0
  let flat = 0
  let wag = 0
  let turn = 0
  let shut = 0
  let w = 16
  let free = 1
  let headU = 0
  let headF = 0
  let nod = 0
  let roll = 0
  let head = 0
  // The feet: forward and out. The hands: where they rest on the belly, forward, out, up; or on the ground.
  let ff = b.foot[0]
  let fl = b.foot[1]
  let splay = SPLAY
  let hang = 0
  let down = 0
  // At rest they lie where belly and knees meet: the arms hold its water like a tub.
  const calmly: [number, number, number] = [bf * 0.5, bl * 1.02, -bu * 0.26]
  let hands = calmly
  // One hand that does something of its own: 0 left, 1 right.
  let one = -1
  let own: [number, number, number] = hands
  p.tongue = 0
  p.gape = 0
  p.spout = 0
  p.lids = 0
  const near = k.near > 0 ? 1 : 0

  if (p.gait === 'swim') {
    // As it dives the water rises over it.
    const top = Math.min(deep, k.float) - b.sink
    const rate = clamp(speed / (62 * b.size), 0.5, 1.5)
    if (!calm) p.phase = (p.phase + rate * DT) % 1
    u = top + (calm ? 0 : Math.sin(k.t * 1.9) * 0.6)
    if (go && !calm) {
      // Gather, kick, and a long glide with the legs behind it.
      const ph = p.phase
      const kick = ph < 0.3 ? 0 : smooth((ph - 0.3) / 0.16)
      const gather = ph < 0.3 ? smooth(ph / 0.3) : 1 - kick
      pitch = -1.02
      f = mix(-1.5, 1.5, kick) * b.size
      u = top - 1 + kick * 0.8
      hands = [bf * mix(0.75, 0.1, kick), bl * mix(0.95, 1.12, kick), bu * mix(0.95, -0.5, kick)]
      headF = kick * 1.2
      SWIM[0] = mix(-0.5, 0.05, gather) * bf
      SWIM[1] = bl * (ph < 0.3 ? mix(0.35, 1.2, gather) : mix(1.2, 0.35, smooth((ph - 0.36) / 0.3)) + 0.6 * Math.sin(Math.PI * clamp((ph - 0.3) / 0.24, 0, 1)))
      SWIM[2] = mix(-bu - b.leg * 1.35, -bu * 0.95, gather)
      hang = 1
      nod = 0.12
      w = 22
    } else {
      // It hangs in the water, eyes just over it, and paddles a little.
      const o = calm ? 0 : Math.sin(k.t * 2.3)
      pitch = -0.42
      hands = [bf * 0.7, bl * (1.3 + 0.06 * o), bu * (0.3 + 0.1 * o)]
      SWIM[0] = bf * (0.15 + 0.12 * o)
      SWIM[1] = bl * 1.45
      SWIM[2] = -bu - b.leg * 0.55
      hang = 0.75
    }
  } else if (p.gait === 'walk') {
    const stride = (13 + speed * 0.26) * b.size * (1 - 0.42 * (Math.abs(k.vy) / (speed || 1)))
    const rate = speed / stride
    p.phase = (p.phase + rate * DT) % 1
    const ph = p.phase * TAU
    const m = calm ? 0 : 1
    pitch = -0.74
    f = -2 * b.size
    u = bu + 2.6 * b.size + m * 0.7 * Math.cos(2 * ph - 0.6)
    side = m * 1.3 * b.size * Math.sin(ph + 0.5)
    tilt = m * 0.09 * Math.sin(ph + 0.5)
    wag = m * 0.1 * Math.sin(ph)
    headU = m * 0.8 * Math.cos(2 * ph + 0.4)
    headF = m * 0.6 * Math.sin(2 * ph)
    head = m * -0.12 * Math.sin(ph)
    nod = 0.1
    down = 1
    ff = -bf * 0.5
    fl = b.foot[1] * 0.95
    splay = 0.45
    w = 18
    stepWalk(k, p, stride, rate, ff, fl)
  } else if (p.gait === 'hop' && !k.air) {
    // On the ground between two hops: it takes up the landing, folds, and is off again.
    const fast = clamp(speed / 160, 0, 1)
    const still = mix(0.2, 0.13, fast)
    const t = clamp(p.rest / still, 0, 1)
    pitch = mix(-0.35, -0.72, t) - fast * 0.1
    u = b.stand - 2.4 * b.size + 1.6 * b.size * smooth((t - 0.6) / 0.4)
    f = -speed * 0.022
    headU = -1 * b.size
    hands = [bf * 0.9, bl * 0.9, -bu * 0.75]
    ff = b.foot[0]
    w = 26
    if (p.rest >= still - 1e-6) {
      const high = (2.6 + speed * 0.052) * mix(0.75, 1.1, clamp(b.size - 0.6, 0, 1))
      hop(k, high)
      k.vyaw *= 0.5
    }
  }

  if (k.air && p.gait !== 'swim') {
    // Thrown long, arms back; at the top all is folded; then arms and legs come forward for the ground.
    const all = Math.max(90, Math.abs(k.vh), p.gait === 'hop' && !(k.intent.z ?? 0) ? 0 : 150)
    const v = clamp(k.vh / all, -1, 1)
    const up = ramp01(v, -0.1, 0.65)
    const come = ramp01(-v, 0.05, 0.7)
    const far = clamp(speed / 70, 0, 1)
    pitch = mix(-0.5, mix(-0.5, -0.95, far), up) + come * 0.42
    u = b.stand + up * 4.2 * b.size + come * 0.5
    f = mix(0, speed * 0.03, far)
    hands = [bf * (up * -0.35 + come * 1.05 + 0.2), bl * mix(1.12, 1.3, come), bu * (up * -0.55 - come * 0.55)]
    AIR[0] = mix(mix(-1, b.foot[0] + 2.5 * b.size, come), -b.leg * mix(0.35, 1.15, far) - bf * 0.4, up)
    AIR[1] = mix(b.foot[1] * 0.95, bl * mix(1, 0.5, far), up)
    AIR[2] = mix(mix(2.2 * b.size, 0.3, come), mix(-2, 0, far), up)
    hang = up
    w = 30
    free = 0.5
    nod = up * 0.12
    if (act === 'glad') {
      // A star: upright, arms and legs flung wide.
      pitch = 0.06
      f = 0
      u = b.stand + 3.4 * b.size
      hang = 0.5
    }
  }

  const rest = p.gait === 'rest'
  if (rest) {
    const c = Math.cos(k.yaw)
    const s = Math.sin(k.yaw)
    // On a slope it leans with the ground. The water does not.
    const g = k.sense.ground.slope
    const lean = clamp(g.x * c + g.y * s, -0.3, 0.3)
    const over = clamp(-g.x * s + g.y * c, -0.3, 0.3)
    if (act === 'stand' && !calm) side = 0.5 * Math.sin(k.t * 0.7 + k.seed)
    switch (act) {
      case 'stand':
        pitch = lean
        tilt = -over
        // Shy, it hides its mouth. At a wonder it holds its cheeks.
        if (k.intent.mood === 'shy') hands = [bf * 0.95, bl * 0.34, bu * 1.02]
        else if (k.intent.mood === 'wonder') hands = [bf * 0.6, bl * 1.12, bu * 1.05]
        break
      case 'sit':
        // Leaning back like somebody after dinner, its feet out in front.
        u = bu * 0.93
        f = -1.4 * b.size
        pitch = 0.3
        flat = 0.25
        ff = b.foot[0] + 5.5 * b.size
        fl = b.foot[1] * 0.92
        splay = 0.5
        hands = [bf * 0.55, bl * 0.86, bu * 0.05]
        headF = 1.2 * b.size
        headU = -0.5
        w = 11
        break
      case 'lie':
        flat = 1
        u = bu * 0.7
        pitch = -0.3
        headU = -b.neck * 0.16
        headF = b.size
        down = 0
        hands = [bf * 0.9, bl * 0.6, -bu * 0.15]
        ff = b.foot[0] - 2 * b.size
        w = 9
        break
      case 'sleep': {
        // Chin down, eyes drawn in, and turned so that its face is seen.
        const to = wrap(Math.PI / 2 - k.yaw)
        turn = clamp(Math.sign(to) * Math.max(0, Math.abs(to) - 0.85), -2.4, 2.4) * (calm ? 1 : smooth((at - 0.2) / 1.1))
        flat = 1
        u = bu * 0.68 + (calm ? 0 : k.chest * 0.35)
        pitch = -0.32
        headU = -b.neck * 0.3
        headF = 2.4 * b.size
        hands = [bf * 0.92, bl * 0.62, -bu * 0.1]
        ff = b.foot[0] - 2 * b.size
        shut = 0.8
        free = 0
        w = 7
        break
      }
      case 'crouch':
        u = b.stand - 3.4 * b.size
        flat = 0.35
        pitch = -0.6
        headU = -1.4 * b.size
        hands = [bf * 0.9, bl * 0.9, -bu * 0.55]
        break
      case 'glad':
        ;[u, pitch, tilt, side, wag, hands, headU, nod] = play(k, p, hands)
        free = 0.4
        w = 22
        break
      case 'ask': {
        // It leans over to one side with a hand up: the water in it does not lean.
        const s = Math.floor(at / 1.7) % 2 ? -1 : 1
        tilt = 0.2 * s
        roll = 0.16 * s
        side = -0.8 * s * b.size
        one = near
        own = [bf * 0.1, bl * 2.4, bu * (1.75 + (calm ? 0 : 0.1 * Math.sin(at * 9)))]
        nod = 0.1
        break
      }
      case 'shake': {
        const o = Math.max(0, 1 - at / 1.2) * (calm ? 0 : 1)
        side = 2 * o * Math.sin(at * 38)
        tilt = 0.14 * o * Math.sin(at * 38 + 1)
        wag = 0.2 * o * Math.sin(at * 38 + 0.6)
        head = -0.3 * o * Math.sin(at * 38 + 0.4)
        hands = [bf * 0.2, bl * (1.05 + 0.4 * o), bu * 0.2]
        if (o > 0.15) p.lids = 1
        w = 34
        break
      }
      case 'eat': {
        // It watches a gnat, the tongue is out and back before you know it, and it swallows with its eyes.
        const c = at % 3.4
        nod = 0.16
        headU = 0.6
        if (c > 1 && c < 1.3 && !calm) {
          p.tongue = c < 1.07 ? (c - 1) / 0.07 : c < 1.12 ? 1 : 1 - (c - 1.12) / 0.18
          p.gape = 0.7
          headF = 2.4 * b.size
          pitch = -0.22
          k.face.mouth = 'flat'
          w = 30
        } else if (c >= 1.42 && c < 1.95) {
          shut = 1
          p.lids = 1
          headU = -0.9
          k.face.mouth = 'flat'
        } else if (c >= 1.95) k.face.glad = 1
        else k.face.mouth = 'flat'
        free = 0.2
        break
      }
      case 'sniff':
        pitch = -0.72
        u = b.stand - 0.6
        headU = -1.6 * b.size + (calm ? 0 : 0.8 * Math.max(0, Math.sin(at * 15)) * (at % 1.6 < 0.9 ? 1 : 0))
        headF = 1.5 * b.size
        nod = -0.28
        hands = [bf * 0.95, bl * 0.85, -bu * 0.35]
        free = 0.4
        break
      case 'listen':
        u = b.stand + 1.4 * b.size
        // A hand behind the round skin it hears with.
        one = near
        own = [bf * 0.1, bl * 1.42, bu * 1.5]
        headU = 0.4
        roll = 0.14 * (Math.floor(at / 2.4) % 2 ? -1 : 1)
        nod = 0.08
        break
      case 'stretch': {
        // Up on its toes, as long as it gets, and a yawn that shows the whole of its mouth.
        const t = ramp01(at % 3.6, 0.1, 0.7) * (1 - ramp01(at % 3.6, 2.6, 3.2))
        u = b.stand + 7.5 * b.size * t
        pitch = 0.12 * t
        nod = 0.24 * t
        hands = [0, bl * mix(1.02, 1.8, t), mix(-bu * 0.2, bu * 2.2, t)]
        ff = b.foot[0] - 1.5 * t
        p.lids = t > 0.3 ? 1 : 0
        p.gape = t
        w = 11
        break
      }
      case 'hold':
        u = b.stand + 1.1 * b.size
        pitch = 0.14
        nod = 0.13
        hands = [bf * 0.12, bl * 1.04, -bu * 0.05]
        break
    }
  }
  if (!calm) u += k.chest * 0.25
  const z = calm ? 1 : 0.6
  const quick = rest ? w : Math.max(w, 20)
  follow(p.u, u, quick, z)
  follow(p.f, f, p.gait === 'hop' ? 13 : quick, 0.75)
  follow(p.side, side, Math.max(18, w), 0.8)
  follow(p.pitch, pitch, quick, calm ? 1 : 0.72)
  follow(p.tilt, tilt, Math.max(14, w), calm ? 1 : 0.6)
  follow(p.flat, flat, 10, 0.9)
  follow(p.wag, wag, 24, 0.8)
  follow(p.turn, turn, calm ? 16 : 9, 1)
  follow(p.eyes, shut, shut || calm ? 26 : 12, calm ? 1 : 0.7)
  follow(p.hang, hang, 24, 0.9)

  // ---- the head, over the belly and leaning with it ----
  const lean = -p.pitch.x
  const sq = 1 + k.squash.x * 0.9
  const ty = p.turn.x
  const F = b.neck * Math.sin(lean) + b.headF * Math.cos(lean) + headF
  aim.f = F * Math.cos(ty)
  aim.l = F * Math.sin(ty)
  aim.u = (b.neck * Math.cos(lean) - b.headF * Math.sin(lean) * 0.6) * mix(1, 0.86, p.flat.x) * sq + headU
  aim.yaw = head + ty
  aim.pitch = nod
  aim.roll = roll + p.tilt.x * 0.5
  aim.w = Math.max(9, w)
  aim.free = free

  fill(k, p)
  if (p.gait !== 'walk') stepFeet(k, p, ff, fl, splay)
  stepHands(k, p, hands, one, own, down)
}
/** Where the hind feet are to be in the air (in the way it goes), and in the water (from the belly, as that leans). */
const AIR = [0, 0, 0]
const SWIM = [0, 0, 0]

/** When it leaves the ground, s. */
const HOPS = [0.24, 2.9, 3.52]
/** Glad with its whole body: star jumps, one with a turn, a fountain, and a dance that sets the water going. */
function play(k: Kin<Frog>, p: Frog, hands: [number, number, number]): [number, number, number, number, number, [number, number, number], number, number] {
  const b = p.build
  const [bf, bl, bu] = b.belly
  const t = k.at
  const up: [number, number, number] = [bf * 0.1, bl * 1.8, bu * 1.7]
  if (k.intent.still) return [b.stand + 1, 0.06, 0, 0, 0, up, 0.6, 0.12]
  // k.step counts landings. One jump for joy, a fountain, two more jumps, and a dance.
  if (k.step < 3 && t > HOPS[k.step]) hop(k, (k.step === 2 ? 15 : 9) * mix(0.8, 1.1, clamp(b.size - 0.6, 0, 1)))
  if (k.step >= 3 && t > 6.6) {
    k.at = 0
    k.step = 0
  }
  if (k.step === 1 && !k.air && t > 0.72 && t < 2.75) {
    // It presses its belly, its cheeks fill, and up it goes.
    const on = ramp01(t, 0.9, 1) * (1 - ramp01(t, 2.5, 2.7))
    p.spout = t > 1 && t < 2.55 ? 1 : 0
    k.face.mouth = p.spout ? 'o' : 'flat'
    const push = on * Math.sin(t * 21) * 0.5
    return [b.stand - on * 1.4 * b.size + push, 0.14 * on, 0, 0, 0, [bf * 0.7, bl * mix(1, 0.86, on), bu * 0.16], -0.6 + push, mix(-0.1, 0.42, on)]
  }
  if (k.step < 3) return [b.stand - 3.2 * b.size, -0.35, 0, 0, 0, hands, -1, 0]
  // The dance: from one foot to the other, belly out, one hand up and then the other.
  const fade = clamp((6.5 - t) * 1.6, 0, 1)
  const o = Math.sin(t * 8.4)
  return [b.stand + Math.abs(o) * 1.4 * fade, 0.1, 0.17 * o * fade, 2.4 * b.size * o * fade, 0.12 * o * fade, [bf * 0.2, bl * 1.65, bu * (0.4 + 0.9 * fade)], 0.4, 0.12]
}

/** The belly as it is drawn: turned in steps of 15 degrees, on whole pixels. And how it speeds up in the world. */
function fill(k: Kin<Frog>, p: Frog) {
  const air = k.air && p.gait !== 'swim'
  if (air && k.act === 'glad' && k.step === 2) {
    // Once round. It lands as it left.
    const all = (2 * Math.sqrt(2 * 588.6 * 15 * mix(0.8, 1.1, clamp(p.build.size - 0.6, 0, 1)))) / 588.6
    k.yaw += (TAU / all) * DT
  }
  const yaw = snap(k.yaw + p.turn.x + p.wag.x, TURN)
  const { chest } = k.frames
  aimFrame(chest, yaw, snap(p.pitch.x, 0.08), snap(p.tilt.x, 0.08))
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const f = p.f.x
  const l = p.side.x
  setFrame(chest, f * c - l * s, p.u.x * (1 + k.squash.x), f * s + l * c)
  wholeFrame(chest)
  // The true way of the belly, not the drawn one, in m/s.
  const C = Math.cos(k.yaw)
  const S_ = Math.sin(k.yaw)
  const vx = (k.vx + p.f.v * C - p.side.v * S_) / 60
  const vy = (k.vy + (p.f.v * S_ + p.side.v * C) * SP) / 60
  const g = p.pull
  g.x += ((vx - g.vx) / DT - g.x) * 0.28
  g.y += ((vy - g.vy) / DT - g.y) * 0.28
  g.vx = vx
  g.vy = vy
  // In the air nothing presses the water down. As it lands it weighs more for a moment.
  g.z = air ? -9.81 : clamp(-k.squash.x * 60, 0, 14)
}

function swing(f: Foot, tx: number, ty: number, lift = f.lift) {
  f.t = Math.min(1, f.t + DT / f.dur)
  const e = smooth(f.t)
  f.x = mix(f.fx, tx, e)
  f.y = mix(f.fy, ty, e)
  f.h = lift * Math.sin(Math.PI * Math.pow(f.t, 0.8))
  if (f.t >= 1) plant(f, tx, ty)
}
function plant(f: Foot, x: number, y: number) {
  f.swing = false
  f.t = 0
  f.h = 0
  f.x = Math.round(x)
  f.y = Math.round(y)
}
function lift(f: Foot, dur: number, high: number) {
  f.swing = true
  f.t = 0.0001
  f.fx = f.x
  f.fy = f.y
  f.dur = dur
  f.lift = high
}

/** A walk on all fours: feet and hands in turn, planted ahead of where the body will be. */
function stepWalk(k: Kin<Frog>, p: Frog, stride: number, rate: number, ff: number, fl: number) {
  const b = p.build
  const ux = k.vx / (k.speed || 1)
  const uy = k.vy / (k.speed || 1)
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const hand = i & 1
    const side = SIDES[i >> 1]
    const [hx, hy] = home(k, k.yaw, hand ? b.reach : ff, side * (hand ? b.belly[1] * 0.92 : fl))
    const ph = (p.phase - WALK[i] + 1) % 1
    if (!f.swing) {
      const over = (f.x - hx) * ux + (f.y - hy) * uy
      if ((ph >= DUTY && over < 3) || Math.hypot(f.x - hx, (f.y - hy) / 0.7) > stride * 0.9 + 4) lift(f, Math.max(0.07, (1 - Math.min(ph < DUTY ? DUTY : ph, 0.94)) / rate), (hand ? 3 : 3.4) * b.size)
    }
    if (f.swing) {
      if (f.t <= 0) lift(f, 0.09, 2)
      const left = (1 - f.t) * f.dur
      const half = (DUTY * stride) / 2
      swing(f, hx + k.vx * left + ux * half, hy + k.vy * left + uy * half)
      if (!hand) p.dir[i >> 1] += wrap(k.yaw + side * 0.45 - p.dir[i >> 1]) * 0.3
    }
  }
}

function stepFeet(k: Kin<Frog>, p: Frog, ff: number, fl: number, splay: number) {
  const b = p.build
  const yaw = k.yaw + p.turn.x
  const chest = k.frames.chest
  const low = k.act === 'lie' || k.act === 'sleep' || k.act === 'sit'
  for (let i = 0; i < 2; i++) {
    const f = p.feet[i * 2]
    const side = SIDES[i]
    const to = yaw + side * splay
    if (p.gait === 'swim') {
      place(chest, SWIM[0], SWIM[1] * side, SWIM[2], q)
      const c = f.swing ? 0.34 : 1
      f.x += (k.x + q[0] - f.x) * c
      f.y += (k.y + (q[1] * SP + q[2] * CP) * SP - f.y) * c
      f.h += (-q[1] * CP + q[2] * SP - f.h) * c
      f.swing = true
      f.t = 0
      p.dir[i] += wrap(yaw + side * 0.5 - p.dir[i]) * 0.3
      continue
    }
    if (k.air) {
      const star = k.act === 'glad'
      const [hx, hy] = home(k, yaw, star ? 0 : AIR[0], (star ? fl * 1.3 : AIR[1]) * side)
      const c = 0.36
      f.x += (hx - f.x) * c
      f.y += (hy - f.y) * c
      f.h += ((star ? 1 : AIR[2]) - f.h) * c
      f.swing = true
      f.t = 0
      p.dir[i] += wrap(yaw + side * (star ? 1 : 0.3) - p.dir[i]) * 0.3
      continue
    }
    const [hx, hy] = home(k, yaw, ff, fl * side)
    if (f.swing && f.t === 0) {
      // It has come down. On its way, the foot stands where the body will be over it.
      const on = p.gait === 'hop' ? 0.075 : 0
      plant(f, hx + k.vx * on, hy + k.vy * on)
      p.dir[i] = to
      continue
    }
    if (!f.swing) {
      const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
      const off = Math.abs(wrap(p.dir[i] - to))
      if (p.gait === 'rest' ? (far > (low ? 1 : 1.7) || off > 0.3) && !p.feet[2 - i * 2].swing : far > 26 * b.size) lift(f, p.gait === 'rest' ? 0.12 : 0.08, 2.2 * b.size)
    }
    if (f.swing) {
      swing(f, hx, hy)
      p.dir[i] += wrap(to - p.dir[i]) * 0.3
    }
  }
}

/** Hands: on its hips, in the air, or on the ground (then they stand like feet). Kept in the frame of the belly. */
function stepHands(k: Kin<Frog>, p: Frog, to: [number, number, number], one: number, own: [number, number, number], down: number) {
  const chest = k.frames.chest
  const { o, F, L, U } = chest
  p.down = down
  for (let i = 0; i < 2; i++) {
    const f = p.feet[i * 2 + 1]
    const h = p.hand[i]
    if (down > 0) {
      const e = f.x - Math.round(k.x) - o[0]
      const s = (f.y - Math.round(k.y)) / SP
      const y = s * SP - f.h * CP - o[1]
      const z = s * CP + f.h * SP - o[2]
      const w = [e * F[0] + y * F[1] + z * F[2], e * L[0] + y * L[1] + z * L[2], e * U[0] + y * U[1] + z * U[2]]
      for (let j = 0; j < 3; j++) {
        h[j].x = w[j]
        h[j].v = 0
      }
      continue
    }
    const side = SIDES[i]
    const t = i === one ? own : to
    const raise = k.act === 'glad' && k.step >= 3 && !k.intent.still ? Math.sin(k.at * 8.4) * side : 0
    const w = k.air || k.act === 'shake' ? 30 : 15
    if (k.act === 'glad' && k.air) {
      follow(h[0], p.build.belly[0] * 0.1, w, 0.8)
      follow(h[1], p.build.belly[1] * 2.1 * side, w, 0.8)
      follow(h[2], p.build.belly[2] * 1.9, w, 0.8)
    } else {
      follow(h[0], t[0], w, 0.8)
      follow(h[1], t[1] * side, w, 0.8)
      follow(h[2], t[2] * (raise ? 1 + raise * 0.7 : 1), w, 0.8)
    }
    // Where it would come down.
    place(chest, h[0].x, h[1].x, h[2].x, q)
    f.x = k.x + q[0]
    f.y = k.y + (q[1] * SP + q[2] * CP) * SP
    f.h = Math.max(0, -q[1] * CP + q[2] * SP)
    f.swing = true
    f.t = 0
  }
}
