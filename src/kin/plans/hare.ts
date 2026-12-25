/**
 * A hare: how such a body sits, sits up tall, hops, bounds, flops down, curls up and leaps for joy.
 *
 * It never walks. Both hind feet push together, it flies, the fore feet touch one after the other, and the hind feet
 * swing past them. At rest it folds up over its long hind feet. A foot that stands is on whole pixels of the ground and
 * stays there until it is lifted.
 *
 * Frames it fills: 'chest' (always nearly upright), 'mid' (forward runs along the spine, from the rump to the chest, so
 * its back is up on a hare that runs and behind on one that sits up), 'rump' and 'head'.
 */
import { DT, SP, TAU, TURN, clamp, follow, mix, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

/** One way to hold the body: where the middle of the rump and of the chest are, and the head from the chest. */
export interface HarePose {
  rf: number
  ru: number
  cf: number
  cu: number
  hf: number
  hu: number
}
export interface HareBuild {
  /** Sitting on all four feet, sitting up, and on the run. */
  low: HarePose
  tall: HarePose
  run: HarePose
  /** How a grown one sits when nobody asks for anything: its chest high on two long straight fore legs. */
  sit?: HarePose
  rump: number
  chest: number
  /** Where the feet stand: the fore and hind feet from the middle, and half as wide apart as they are. */
  fore: number
  hind: number
  foreL: number
  hindL: number
  /** Where the paws are held when it sits up: from the chest forward, out, and over the ground. */
  paw: { f: number; l: number; u: number }
  /** Behind a rail: how far the middle of its head goes below the rail and above it. */
  peek: number
  /** How long its hops are (1 for a young one). */
  stride: number
}
export interface Hare {
  build: HareBuild
  feet: Foot[]
  /** Where in its hop it is, 0 to 1; how fast a hop it is, 0 to 1; whether it goes at all; how far it sits up. */
  phase: number
  run: number
  moving: number
  up: S
  /** How far it sits high on its fore legs (`HareBuild.sit`), 0 to 1. */
  high: S
  /** Behind a rail: how much of it has come up, 0 (only its ears) to 1. NaN in the open. */
  peek: S
  hidden: boolean
  rumpF: S
  rumpU: S
  chestF: S
  chestU: S
  side: S
  twist: S
  wag: S
  /** Asleep: which side its head lies on and how far it is turned. */
  curl: 1 | -1
  turn: number
  /** How far along the hind legs are kicked out behind it, 0 to 1. */
  flop: S
  /** In the air from a leap of its own: which one. */
  leap: number
  /** How hard it leans into the wind, px forward and to its right. */
  leanF: number
  leanL: number
  /** Air that rises near by, 0 to 1, and which way that is on the map. */
  lift: number
  liftX: number
  liftY: number
}

/** Feet: left hind, left fore, right hind, right fore. */
export const SIDES = [-1, -1, 1, 1] as const
export const FORES = [0, 1, 0, 1] as const

export const hare = (build: HareBuild): Plan<Hare> => ({
  make(k) {
    const t = build.sit ?? build.low
    const p: Hare = {
      build, feet: [], phase: 0, run: 0, moving: 0, up: s0(), high: s0(build.sit ? 1 : 0), peek: s0(k.intent.peek?.up ?? 0), hidden: false, rumpF: s0(t.rf), rumpU: s0(t.ru), chestF: s0(t.cf), chestU: s0(t.cu),
      side: s0(), twist: s0(), wag: s0(), curl: 1, turn: 2, flop: s0(), leap: 0, leanF: 0, leanL: 0, lift: 0, liftX: 0, liftY: 0,
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = home(k, FORES[i] ? build.fore : build.hind, (FORES[i] ? build.foreL : build.hindL) * SIDES[i])
      p.feet.push({ x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, t: 0, dur: 0.12, lift: 2, swing: false })
    }
    k.frames.chest = frame()
    k.frames.mid = frame()
    k.frames.rump = frame()
    return p
  },
  step,
  feet: (k) => k.p.feet,
})

function home(k: Kin, f: number, l: number): [number, number] {
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  return [k.x + f * c - l * s, k.y + (f * s + l * c) * SP]
}

function step(k: Kin<Hare>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air
  if (moving && p.moving < 0.05) p.phase = 0.2

  // ---- the hop ----
  p.run += (clamp((speed - 40) / 80, 0, 1) - p.run) * 0.1
  p.moving += ((moving ? clamp(speed / 14, 0, 1) : 0) - p.moving) * 0.24
  const upDown = Math.abs(k.vy) / (speed || 1)
  const stride = (12 + speed * 0.23) * b.stride * (1 - 0.45 * upDown)
  const rate = speed / stride
  const hindDuty = mix(0.54, 0.32, p.run)
  const foreDuty = mix(0.5, 0.27, p.run)
  const foreAt = mix(0.46, 0.54, p.run)
  const off = [0, foreAt, 0.05 * p.run, foreAt + mix(0.03, 0.1, p.run)]
  if (moving) p.phase = (p.phase + rate * DT) % 1

  // ---- how it sits up ----
  const rests = !moving && !k.air
  follow(p.up, rests && (act === 'ask' || act === 'listen' || act === 'hold') ? 1 : 0, 12, calm ? 1 : 0.62)
  follow(p.high, rests && b.sit && act === 'stand' ? 1 : 0, 12, calm ? 1 : 0.7)
  const up = p.up.x
  const go = p.moving
  const a = mix2(b.sit ? mix2(b.low, b.sit, p.high.x) : b.low, b.tall, up)
  const pose = mix2(a, b.run, go * (0.45 + 0.55 * p.run))
  let { rf, ru, cf, cu, hf, hu } = pose
  let hl = 0
  let yaw = 0
  let pitch = 0
  let tilt = 0
  let side = 0
  let twist = 0
  let wag = 0
  let flop = 0
  let w = 15
  let free = 1
  let ff = mix(b.sit ? mix(b.fore, b.sit.cf + 1.4 * b.stride, p.high.x) : b.fore, b.run.cf + 0.6, go)
  let fr = mix(b.hind, b.run.rf + 1.2, go)
  let paws = 0
  if (go > 0.01 && !calm) {
    const ph = p.phase * TAU
    const big = go * (1.7 + 2.7 * p.run) * Math.sqrt(b.stride)
    // The chest rises as the hind feet push, and comes down over the fore feet while the rump comes up behind it.
    cu += big * (Math.cos(ph - TAU * 0.3) + 0.25)
    ru += big * 0.95 * (Math.cos(ph - TAU * 0.57) + 0.2)
    // Long in the air, and gathered as the hind feet swing past the fore feet.
    const long = Math.cos(ph - TAU * 0.42)
    const s = go * (1.3 + 1.9 * p.run) * b.stride
    cf += s * long
    rf -= s * long
    hf += go * p.run * (0.8 + 0.8 * long)
    hu += go * (-0.8 * Math.cos(ph - TAU * 0.36) - 0.9 * p.run)
    pitch += go * (0.1 * Math.cos(ph - TAU * 0.25) - 0.05)
    w = mix(w, 38, go)
  } else if (act === 'stand' && !calm) side = 0.5 * Math.sin(k.t * 0.6 + k.seed)

  switch (act) {
    case 'sit':
      cu -= b.chest * 0.3
      cf -= 0.6
      ru -= 0.5
      ff -= 1
      hu -= 0.6
      w = 11
      break
    case 'lie':
      // Down on its belly, with its hind legs kicked out behind it.
      ru = b.rump * 0.74
      cu = b.chest * 1.0
      rf -= b.stride * 1.2
      cf += b.stride * 1.4
      hu += 0.6
      ff += b.stride * 2.6
      flop = 1
      w = 9
      break
    case 'sleep': {
      if (at < 0.05) {
        const to = wrap(Math.PI / 2 + 0.3 * k.near - k.bed)
        p.curl = to < 0 ? -1 : 1
        p.turn = clamp(Math.abs(to), 0, 2.3)
      }
      const c = p.curl
      const down = smooth((at - 0.3) / 0.9)
      const round = clamp(p.turn / 2, 0, 1)
      ru = b.rump * 1.02
      cu = b.chest * 1.02
      cf -= 1
      hf = mix(b.low.hf, mix(b.low.hf + 1.5, -1.5, round), down)
      hl = c * down * round * (b.chest + 3.2 * Math.sqrt(b.stride))
      hu = mix(b.low.hu, mix(2.2, 0.6, round), down) + (calm ? 0 : k.chest * 0.35)
      yaw = p.turn * c * down
      free = 0
      ff -= 0.5
      w = 7
      break
    }
    case 'crouch':
      cu -= b.chest * 0.42
      ru -= 1
      cf += 1.4
      hf += 0.8
      hu -= 1
      pitch = 0.12
      break
    case 'glad': {
      const g = joy(k, p)
      ru += g[0]
      cu += g[1]
      hu += g[2]
      pitch += g[3]
      wag = g[4]
      tilt = g[5]
      twist = g[6]
      free = 0.3
      w = 24
      break
    }
    case 'ask': {
      const s = Math.floor(at / 1.6) % 2 ? -1 : 1
      tilt = 0.24 * s
      pitch = 0.1
      paws = at % 3.2 < 2.3 && at > 0.3 ? 1 : 0
      break
    }
    case 'shake': {
      const go = Math.max(0, 1 - at / 1.25) * (calm ? 0 : 1)
      twist = 0.24 * go * Math.sin(at * 44)
      side = 1.2 * go * Math.sin(at * 44 - 1.1)
      tilt = 0.42 * go * Math.sin(at * 44 + 0.9)
      cu -= 0.6 * go
      w = 42
      break
    }
    case 'eat': {
      // Down to the grass for a few bites, then up again to nibble very fast.
      const c = at % 4.2
      const chew = c > 1.9
      const bite = !chew && at > 0.45 && !calm ? Math.sin(at * 14) : 0
      if (!chew) {
        cu -= b.chest * 0.45
        cf += 1.4
        hf = b.low.hf + 3.2 * b.stride + bite * 0.4
        hu = -b.low.cu * 0.1 + bite * 0.6
        pitch = -0.4
        ff += 1.2
      } else hu += calm ? 0 : 0.35 * Math.sin(at * 34)
      free = 0.2
      k.face.mouth = chew && !calm && Math.sin(at * 34) > 0 ? 'chew' : 'smile'
      w = 12
      break
    }
    case 'sniff':
      cu -= b.chest * 0.2
      cf += 1.6
      hf += 2.2 * b.stride
      hu -= b.low.hu * 0.42 - (calm ? 0 : 0.7 * Math.max(0, Math.sin(at * 17)) * (at % 1.4 < 0.8 ? 1 : 0))
      pitch = -0.12
      free = 0.4
      break
    case 'listen':
      hu += 0.8
      tilt = 0.12 * (Math.floor(at / 2.2) % 2 ? -1 : 1)
      // Seen aslant, it does not lay its far eye down behind its own nose.
      if (tilt * Math.cos(k.yaw) < -0.03) tilt = 0
      break
    case 'stretch': {
      const one = at % 3.4 < 1.8
      if (one) {
        cu = b.chest * 1.05
        cf += b.stride * 2
        ru = b.run.ru + 1.5
        hu *= 0.72
        hf += 2
        pitch = 0.26
        ff += b.stride * 5
      } else {
        const r = b.run
        ru = r.ru
        cu = r.cu + 2
        cf = r.cf + b.stride
        rf = r.rf + 0.5
        fr -= b.stride * 5
        ff = r.cf + 1
        pitch = 0.3
        flop = 0.55
      }
      k.open.x = Math.min(k.open.x, 0.2)
      w = 9
      break
    }
    case 'hold':
      hu += 1
      pitch = 0.1
      break
  }
  if (k.air) {
    // Off with its chest first and its hind legs long behind it, down with the fore feet first.
    const q = clamp(k.vh / 190, -1, 1)
    const r = b.run
    rf = r.rf - 1.4 * Math.max(0, q) * b.stride
    cf = r.cf + 1.4 * Math.max(0, q) * b.stride
    ru = r.ru - 2.2 * q * b.stride + 1
    cu = r.cu + 2.8 * q * b.stride + 1
    if (act !== 'glad') {
      hf = r.hf
      hu = r.hu - q
      pitch = 0.16 * q
    }
    w = 26
  }
  if (!calm) {
    cu += k.chest * 0.25 * (1 - go)
    hu += k.chest * 0.3 * (1 - go)
  }
  // Its weight goes back as it pushes off and forward as it stops.
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!k.air && !calm) {
    cu += along * 1.6 - Math.max(0, -along) * 1.4
    ru -= along * 1.4
    hf -= along * 2
  }
  // In a strong wind it leans into it.
  const wind = k.sense.wind(0.5)
  const hard = clamp((Math.hypot(wind.x, wind.y) - 4) / 5, 0, 1) * (act === 'stand' || act === 'sit' || act === 'hold' ? 1 : 0) * (1 - go) * (k.intent.tuck ? 0 : 1)
  const n = Math.hypot(wind.x, wind.y) || 1
  const lean = 2.2 * b.stride
  let toF = -((wind.x * c + wind.y * s) / n) * hard * lean
  let toL = -((-wind.x * s + wind.y * c) / n) * hard * lean
  // Air that rises near by: it feels it with its ears on both sides, and leans that way with its nose up.
  p.lift += ((act === 'stand' || act === 'sit' ? liftNear(k, p) : 0) - p.lift) * (calm ? 1 : 0.05)
  if (p.lift > 0.02 && !k.intent.tuck) {
    toF += (p.liftX * c + p.liftY * s) * p.lift * lean * 1.3
    toL += (-p.liftX * s + p.liftY * c) * p.lift * lean * 1.3
    pitch += 0.22 * p.lift
    if (!k.intent.gaze) yaw += clamp(wrap(Math.atan2(p.liftY, p.liftX) - k.yaw), -0.9, 0.9) * p.lift * 0.8
  }
  const quick = calm ? 1 : k.intent.tuck ? 0.2 : 0.05
  p.leanF += (toF - p.leanF) * quick
  p.leanL += (toL - p.leanL) * quick
  cf += p.leanF
  hf += p.leanF * 0.7
  side += p.leanL
  hl += p.leanL * 0.5
  tilt += p.leanL * 0.06

  // ---- behind a rail ----
  const q = k.intent.peek
  p.hidden = !!q && !k.air
  if (q && p.hidden) {
    // Down goes quicker than up. How high the middle of its head is over its feet: hidden, eyes over the rail, all of it.
    const to = clamp(q.up, 0, 1)
    follow(p.peek, to, to < p.peek.x ? 26 : 11, calm ? 1 : to < p.peek.x ? 1 : 0.7)
    const x = p.peek.x
    const head = q.rail + (x < 0.5 ? mix(-b.peek - 4 * b.stride, b.peek * 0.62, x * 2) : mix(b.peek * 0.62, b.peek * 1.15, x * 2 - 1))
    hu = b.low.hu
    cu = head - hu
    ru = Math.max(b.rump, cu - b.chest)
    cf = b.low.cf * 0.6
    ff = cf + b.paw.f
    w = 40
    free = Math.min(free, p.peek.x > 0.3 ? 1 : 0)
    if (hard > 0.7) k.face.open = Math.min(k.face.open, 0.45)
  }

  const z = calm ? 1 : 0.62
  follow(p.rumpU, ru, w, z)
  follow(p.chestU, cu, w, z)
  follow(p.rumpF, rf, w, 0.75)
  follow(p.chestF, cf, w, 0.75)
  follow(p.side, side, Math.max(24, w), 0.75)
  follow(p.twist, twist, Math.max(20, w), 0.75)
  follow(p.wag, wag, 22, 0.7)
  follow(p.flop, flop, 10, 0.8)
  aim.f = hf
  aim.l = hl
  aim.u = hu
  aim.yaw = yaw
  aim.pitch = pitch
  aim.roll = tilt
  aim.w = Math.max(8, w * 0.9)
  aim.free = free

  stepFeet(k, p, { ff, fr, moving, stride, rate, hindDuty, foreDuty, off, paws })
  frames(k, p)
}

/** How far away it feels rising air, px on the map, and how much more it must rise there than elsewhere, m/s. */
const FEELS = 40
function liftNear(k: Kin<Hare>, p: Hare): number {
  const at = (x: number, y: number) => k.sense.rise(0.7, x, y)
  const x = at(FEELS, 0) - at(-FEELS, 0)
  const y = at(0, FEELS) - at(0, -FEELS)
  const much = Math.hypot(x, y)
  if (much > 0.05) {
    p.liftX = x / much
    p.liftY = y / much
  }
  return clamp((much - 0.15) / 0.5, 0, 1)
}

/** Between two ways to hold the body. */
const mix2 = (a: HarePose, b: HarePose, t: number): HarePose => ({
  rf: mix(a.rf, b.rf, t), ru: mix(a.ru, b.ru, t), cf: mix(a.cf, b.cf, t), cu: mix(a.cu, b.cu, t), hf: mix(a.hf, b.hf, t), hu: mix(a.hu, b.hu, t),
})

/**
 * Glad with its whole body: two quick hops that throw its rump from side to side, then one great leap in which it turns
 * once round, kicks out and shakes its head; it lands, wiggles, and begins again.
 */
function joy(k: Kin<Hare>, p: Hare): number[] {
  const b = p.build
  const t = k.at
  if (k.intent.still) return [0, 1.5, 1, 0.14, 0, 0, 0]
  const size = b.stride
  if (!k.air) {
    if (k.step < 3) {
      if (t > 0.14 + k.step * 0.46) {
        p.leap = k.step
        hop(k, (k.step === 2 ? 19 : 8) * Math.sqrt(size))
      }
    } else if (t > 3.2) {
      k.at = 0
      k.step = 0
    }
  }
  if (k.air) {
    const one = p.leap % 2 ? -1 : 1
    if (p.leap === 2) {
      const all = (2 * Math.sqrt(2 * 588.6 * 19 * Math.sqrt(size))) / 588.6
      k.yaw += (TAU / all) * DT
      return [2.6 * size, 0.6, 0.6, 0.16, 0.25 * Math.sin(t * 30), 0.3 * Math.sin(t * 24), 0.3]
    }
    return [2.8 * size, -0.4, 0, 0.06, 0.34 * one, -0.2 * one, 0.16 * one]
  }
  if (k.step < 3) return [-1.2, -2, -0.6, 0.12, 0, 0, 0]
  const fade = clamp((3.2 - t) * 1.6, 0, 1)
  return [0, b.low.cu * 0.14, 0.6, 0.14, 0.14 * fade * Math.sin(t * 20), 0.14 * Math.sin(t * 8), 0]
}

interface Going {
  ff: number
  fr: number
  moving: boolean
  stride: number
  rate: number
  hindDuty: number
  foreDuty: number
  off: number[]
  paws: number
}

function stepFeet(k: Kin<Hare>, p: Hare, g: Going) {
  const b = p.build
  const { speed } = k
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw) * SP
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  let ups = 0
  // The paws that hang at its chest are no feet in the air: with them counted, its hind feet could never be set right.
  for (let i = 0; i < 4; i++) if (p.feet[i].swing && !(FORES[i] && !g.moving && (p.up.x > 0.3 || p.hidden))) ups++
  const flop = p.flop.x
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const fore = FORES[i]
    const [hx, hy] = home(k, fore ? g.ff : g.fr - flop * b.stride * 6.5, (fore ? b.foreL : b.hindL * (1 + 0.1 * flop)) * SIDES[i])
    if (k.air) {
      const q = clamp(k.vh / 190, -1, 1)
      const reach = (fore ? mix(6, 0.5, (q + 1) / 2) : mix(4.5, -9, (q + 1) / 2)) * b.stride
      const kick = k.act === 'glad' && !fore ? 2.4 * b.stride : 0
      const lift = (fore ? mix(0.5, 5, clamp((q + 0.7) / 1.4, 0, 1)) : mix(0.5, 2.4, clamp(1 - Math.abs(q), 0, 1)) + kick) * b.stride
      f.x += (hx + reach * c - f.x) * 0.45
      f.y += (hy + reach * s - f.y) * 0.45
      f.h += (lift - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (fore && p.hidden) {
      // Both paws hold on to the rail as soon as its eyes are over it.
      const on = p.peek.x > 0.36
      const [px, py] = home(k, g.ff, b.paw.l * 1.9 * SIDES[i])
      f.x += (px - f.x) * 0.5
      f.y += (py - f.y) * 0.5
      f.h += (k.intent.peek!.rail - (on ? 0 : 9) - f.h) * (on ? 0.35 : 0.6)
      f.swing = true
      f.t = 0
      f.dur = 0.1
      continue
    }
    if (fore && !g.moving && p.up.x > 0.3) {
      // Its paws hang at its chest. One of them asks.
      const ask = g.paws && i === (k.near > 0 ? 3 : 1) ? 1 : 0
      const [px, py] = home(k, p.chestF.x + b.paw.f + ask * 2.6 * b.stride, b.paw.l * SIDES[i])
      const high = p.chestU.x + b.paw.u + ask * (1.5 + (k.intent.still ? 0 : Math.sin(k.at * 9) * 0.8)) * b.stride
      f.x += (px - f.x) * 0.35
      f.y += (py - f.y) * 0.35
      f.h += (high - f.h) * 0.3
      f.swing = true
      f.t = 0
      f.dur = 0.1
      continue
    }
    if (f.swing && f.t === 0) {
      // It was in the air or at its chest: down it comes.
      if (f.h < 1.5 || !fore) {
        f.swing = false
        f.h = 0
        f.x = Math.round(f.x)
        f.y = Math.round(f.y)
      } else {
        f.x += (hx + k.vx * 0.05 - f.x) * 0.4
        f.y += (hy + k.vy * 0.05 - f.y) * 0.4
        f.h *= 0.72
        continue
      }
    }
    const duty = fore ? g.foreDuty : g.hindDuty
    const ph = g.moving ? (p.phase - g.off[i] + 1) % 1 : 0
    const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
    if (!f.swing) {
      let go = false
      if (g.moving) {
        const over = (f.x - hx) * ux + (f.y - hy) * uy
        if (ph >= duty && over < 4) {
          go = true
          f.dur = Math.max(0.06, (1 - ph) / g.rate)
          f.lift = (fore ? mix(3, 5.5, p.run) : mix(3, 4.6, p.run)) * b.stride
        } else if (far > 17 * b.stride) {
          go = true
          f.dur = 0.09
          f.lift = 3
        }
      } else if (far > 1.7 && ups < 2) {
        // Both hind feet shuffle one after the other.
        go = true
        f.dur = 0.12
        f.lift = 2
      }
      if (go) {
        ups++
        f.swing = true
        f.t = 0.0001
        f.fx = f.x
        f.fy = f.y
      }
    }
    if (f.swing) {
      f.t = Math.min(1, f.t + DT / f.dur)
      const left = (1 - f.t) * f.dur
      const half = g.moving ? (duty * g.stride) / 2 : 0
      const tx = hx + k.vx * left + ux * half
      const ty = hy + k.vy * left + uy * half
      const e = smooth(f.t)
      f.x = mix(f.fx, tx, e)
      f.y = mix(f.fy, ty, e)
      f.h = f.lift * Math.sin(Math.PI * Math.pow(f.t, 0.8))
      if (f.t >= 1) {
        f.swing = false
        f.h = 0
        f.x = Math.round(tx)
        f.y = Math.round(ty)
      }
    }
  }
}

function frames(k: Kin<Hare>, p: Hare) {
  const sy = 1 + k.squash.x
  const sx = 1 / Math.sqrt(sy)
  const yaw = snap(k.yaw + p.wag.x, TURN)
  const cf = p.chestF.x * sx
  const rf = p.rumpF.x * sx
  const cu = p.chestU.x * sy
  const ru = p.rumpU.x * sy
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const tw = snap(p.twist.x, 0.04)
  const lean = snap(Math.atan2(cu - ru, cf - rf), 0.06)
  const { chest, mid, rump } = k.frames
  const l = p.side.x
  aimFrame(mid, yaw, lean, tw * 0.3)
  aimFrame(chest, yaw, 0, tw)
  aimFrame(rump, yaw - snap(p.wag.x * 0.5, TURN), 0, -tw)
  setFrame(mid, ((cf + rf) / 2) * c - l * 0.5 * s, (cu + ru) / 2, ((cf + rf) / 2) * s + l * 0.5 * c)
  wholeFrame(mid)
  const ox = mid.o[0]
  const oz = mid.o[1] * SP + mid.o[2] * Math.sqrt(1 - SP * SP)
  const h = (cf - rf) / 2
  setFrame(chest, ox + h * c - l * 0.5 * s, cu, oz + h * s + l * 0.5 * c)
  setFrame(rump, ox - h * c + l * 0.5 * s, ru, oz - h * s - l * 0.5 * c)
}
