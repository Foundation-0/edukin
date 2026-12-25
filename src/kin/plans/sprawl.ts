/**
 * Four legs held out to the sides: how a low, plump lizard stands, creeps, runs, basks, lies flat and plays.
 *
 * Such a body walks with its back. The shoulders swing one way while the hips swing the other, so that each step grows
 * longer, and the wave runs on down the tail: an S. Diagonal feet go together. How lively it is comes from its warmth
 * (`pep`, set by the family): cold it creeps with its chin low, warm it skitters with its belly off the ground.
 *
 * Feet that stand are on whole pixels of the ground and stay there until they are lifted.
 * Frames it fills: 'chest', 'mid', 'rump', 'tail' (at the rump, always upright) and 'head'.
 */
import { CP, DT, SP, TAU, TURN, clamp, follow, mix, roll, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, paddle, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

export interface SprawlBuild {
  /** From the middle of the rump to the middle of the chest; how big each is; how high their middles stand. */
  spine: number
  rump: number
  chest: number
  stand: number
  /** Where the feet stand: the fore ones forward, the hind ones back, and how far out to each side. */
  hipF: number
  hipR: number
  hipL: number
  /** Where the head is held, from the middle of the chest, and how high its middle is when its chin is on the ground. */
  headF: number
  headU: number
  chin: number
  /** How long its steps are (1 for a young one), and how fast it goes before it trots and gallops, px/s. */
  stride: number
  trotAt: number
  runAt: number
  /** How high the middle of the body is when it lies flat. */
  low: number
}
/** Small scenes it plays when nobody asks for anything. */
export type Scene = 'none' | 'doze' | 'hello' | 'dance'
export interface Sprawl {
  build: SprawlBuild
  feet: Foot[]
  phase: number
  trot: number
  run: number
  moving: number
  rumpU: S
  chestU: S
  /** Radians its shoulders and its hips are turned from the way it goes. */
  chestY: S
  rumpY: S
  side: S
  twist: S
  curl: 1 | -1
  turn: number
  /** 0 stiff with cold to 1 warm and quick. The family sets it at each step. */
  pep: number
  /** The ground is so hot that it lifts its feet in turns. */
  hot: boolean
  /** How far its sail is folded, 0 open to 1 shut like a fan, and how quick it goes there. */
  fold: number
  foldW: number
  /** Its tongue is out. */
  blep: boolean
  /** The most its eyes are open now, 0 to 1. */
  lid: number
  /** It blinks slowly, as when it is cold. */
  drowsy: boolean
  scene: Scene
  /** When it left the ground for its belly flop, in the act. */
  leapt: number
  /** Seconds in the scene, and how long until the next. */
  st: number
  next: number
}

/** Feet: left hind, left fore, right hind, right fore. */
export const SIDE = [-1, -1, 1, 1] as const
export const FORE = [0, 1, 0, 1] as const
const WALK = [0, 0.4, 0.5, 0.9]
const TROT = [0, 0.5, 0.5, 0]
const RUN = [0, 0.56, 0.4, 0.96]
/** Nobody has asked for anything for this long, s: a scene may begin. */
const BORED = 8.5

export const sprawl = (build: SprawlBuild): Plan<Sprawl> => ({
  make(k) {
    const q: Sprawl = {
      build, feet: [], phase: 0, trot: 0, run: 0, moving: 0, rumpU: s0(build.stand), chestU: s0(build.stand), chestY: s0(), rumpY: s0(), side: s0(), twist: s0(),
      curl: 1, turn: 1.4, pep: 0.6, hot: false, fold: 0, foldW: 9, blep: false, lid: 1, drowsy: false, scene: 'none', leapt: 0, st: 0, next: BORED + (k.seed % 5) * 0.7,
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = home(k, FORE[i] ? build.hipF : -build.hipR, build.hipL * SIDE[i])
      q.feet.push({ x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, t: 0, dur: 0.15, lift: 2, swing: false })
    }
    for (const name of ['chest', 'mid', 'rump', 'tail']) k.frames[name] = frame()
    return q
  },
  step,
  feet: (k) => k.p.feet,
})

function home(k: Kin, f: number, l: number, yaw = k.yaw): [number, number] {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return [k.x + f * c - l * s, k.y + (f * s + l * c) * SP]
}

interface Want {
  ff: number
  fr: number
  fl: number
  rl: number
  /** How high each foot is held off the ground, px. */
  up: [number, number, number, number]
  /** How far forward a raised fore foot is held, and how much farther out to the side. */
  wave: number
  out: number
}

function step(k: Kin<Sprawl>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air
  const cold = 1 - p.pep

  // ---- which gait, and where in the stride ----
  const gait = speed > b.runAt * (p.run > 0.5 ? 0.9 : 1) ? 2 : speed > b.trotAt * (p.trot + p.run > 0.5 ? 0.88 : 1) ? 1 : 0
  p.run += ((gait === 2 ? 1 : 0) - p.run) * 0.13
  p.trot += ((gait === 1 ? 1 : 0) - p.trot) * 0.16
  const upDown = Math.abs(k.vy) / (speed || 1)
  // Short quick steps: many small legs under a big smile.
  const stride = (gait === 2 ? 18 + speed * 0.14 : gait === 1 ? 14 + speed * 0.17 : 11 + speed * 0.22) * b.stride * (1 - 0.52 * upDown)
  const rate = speed / stride
  const duty = (gait === 2 ? 0.36 : gait === 1 ? 0.5 : 0.7) * (1 - 0.22 * upDown)
  const off = gait === 2 ? RUN : gait === 1 ? TROT : WALK
  if (moving) p.phase = (p.phase + rate * DT) % 1
  p.moving += ((moving ? clamp(speed / 16, 0, 1) : 0) - p.moving) * 0.2

  const ph = p.phase * TAU
  let ru = b.stand - 0.7 * cold
  let cu = b.stand - 0.9 * cold
  let hf = b.headF
  let hl = 0
  let hu = b.headU - 1.6 * cold * cold
  let yaw = 0
  let pitch = 0
  let tilt = 0
  let side = 0
  let twist = 0
  let cy = 0
  let ry = 0
  let w = mix(9, 16, p.pep)
  let free = 1
  const go: Want = { ff: b.hipF, fr: -b.hipR, fl: b.hipL, rl: b.hipL, up: [0, 0, 0, 0], wave: 0, out: 0 }
  p.fold = 0
  p.foldW = 9
  p.blep = false
  p.lid = 1
  p.drowsy = false
  const m = p.moving
  if (m > 0.01 && !calm) {
    const slow = (1 - p.run - p.trot) * m
    const trot = p.trot * m
    const run = p.run * m
    // The wave of its back: shoulders one way, hips the other. The colder it is the more it has to swing itself along.
    const swing = Math.sin(ph + 0.5)
    const wide = slow * mix(0.4, 0.33, p.pep) + trot * 0.3 + run * 0.24
    cy += swing * wide
    ry -= swing * wide
    side += (slow * 1 + trot * 0.7) * Math.sin(ph - 0.6)
    twist += (slow * 0.05 + trot * 0.05) * Math.cos(ph)
    // Each pair of feet takes its weight and pushes it on.
    const beat = Math.cos(2 * ph - 1.2)
    ru += slow * 0.5 * beat + trot * (0.8 * beat + 1) + run * (1.3 * beat + 1.2 * b.stride)
    cu += slow * 0.5 * Math.cos(2 * ph + 0.4) + trot * (0.9 * beat + 1.3) + run * (1.3 * Math.cos(2 * ph - 0.5) + 1.7 * b.stride)
    hu += slow * 0.5 * Math.cos(2 * ph - 0.3) - trot * 0.6 * beat - run * (0.8 * beat - 0.4)
    hf += run * 1.6
    pitch += run * 0.1
    p.fold = 0.05 * trot + 0.09 * run
    // The faster it runs the more its feet come in under it.
    go.fl *= 1 - 0.34 * run - 0.1 * trot
    go.rl *= 1 - 0.34 * run - 0.1 * trot
    w = mix(w, 30, Math.max(run, trot))
  } else if (act === 'stand' && !calm) side = 0.5 * Math.sin(k.t * 0.6 + k.seed)

  const flat = () => {
    ru = cu = b.low
    go.fl = b.hipL * 1.24
    go.rl = b.hipL * 1.2
    go.ff = b.hipF + 3 * b.stride
    go.fr = -b.hipR - 2.4 * b.stride
  }
  switch (act) {
    case 'sit':
      // Propped up on its fore legs, to look round.
      ru = b.low + 0.4
      cu = b.stand + b.chest * 0.62
      hf = b.headF * 0.72
      hu = b.headU + 1
      go.fr = -b.hipR + 1.5
      go.rl = b.hipL * 1.1
      go.ff = b.hipF - b.stride
      go.fl = b.hipL * 0.9
      w = 11
      break
    case 'lie':
      flat()
      // Its hands lie under its chin.
      go.ff = b.hipF + b.headF * 0.55
      go.fl = b.hipL * 0.72
      go.fr = -b.hipR - 0.6
      go.rl = b.hipL * 1.08
      hu = mix(b.headU * 0.7, b.chin - cu + 1.2, smooth((at - 0.8) / 1.4))
      p.fold = at > 0.25 ? 1 : 0
      p.foldW = 7
      p.drowsy = at > 1.6
      w = 8
      break
    case 'sleep': {
      if (at < 0.05) {
        const to = wrap(Math.PI / 2 + 0.3 * k.near - k.bed)
        p.curl = to < 0 ? -1 : 1
        p.turn = clamp(Math.abs(to), 0.35, 2.25)
      }
      const c = p.curl
      flat()
      const down = smooth((at - 0.3) / 0.9)
      // How far round its head has to go for its face to be seen.
      const far = clamp((p.turn - 0.9) / 1.35, 0, 1)
      // Its legs go in under it.
      go.fl = b.hipL * 0.4
      go.rl = b.hipL * 0.45
      go.ff = b.hipF * 0.5
      go.fr = -b.hipR * 0.6
      hu = mix(b.headU, b.chin - b.low, down) + (calm ? 0 : k.chest * 0.35)
      hf = mix(b.headF, mix(b.headF * 0.94, b.headF * -0.1, far), down)
      hl = c * down * mix(b.headF * 0.35, b.chest + b.headF * 0.62, far)
      yaw = p.turn * c * down
      cy = 0.42 * c * down
      ry = -0.3 * c * down
      p.fold = at > 0.15 ? 1 : 0
      p.foldW = 7
      free = 0
      w = 7
      break
    }
    case 'crouch':
      ru = b.low + 0.5
      cu = b.low + 0.2
      hu = b.headU - 1.2
      hf = b.headF + 1
      pitch = 0.12
      p.fold = 0.2
      break
    case 'glad': {
      const g = play(k, p)
      ru += g.ru
      cu += g.cu
      hu += g.hu
      pitch = g.pitch
      tilt = g.tilt
      cy = g.wag
      ry = -g.wag
      side = g.side
      if (g.flop) {
        flat()
        hu = b.headU * 0.55
        go.fl *= 1.12
        go.rl *= 1.12
      }
      w = 26
      free = 0.4
      break
    }
    case 'ask': {
      const s = Math.floor(at / 1.5) % 2 ? -1 : 1
      tilt = 0.27 * s
      hu += 1
      pitch = 0.08
      if (at % 3 < 2.2 && at > 0.25) {
        // The one on the far side: it comes up beside its face, over its head, and not in front of its belly.
        go.up[k.near > 0 ? 1 : 3] = 18 * b.stride + (calm ? 0 : 1.6 * Math.sin(at * 9))
        go.wave = 3 * b.stride
        go.out = 9 * b.stride
        cu += 0.8
      }
      break
    }
    case 'shake': {
      const g = Math.max(0, 1 - at / 1.25) * (calm ? 0 : 1)
      const o = Math.sin(at * 44)
      twist = 0.26 * g * o
      side = 1.2 * g * Math.sin(at * 44 - 1.2)
      tilt = 0.4 * g * Math.sin(at * 44 + 1)
      cy = 0.2 * g * Math.sin(at * 44 + 0.6)
      ry = -cy
      // It snaps its sail shut and open to throw the water off.
      p.fold = g > 0.05 ? 0.35 + 0.3 * Math.sin(at * 22) : 0
      p.foldW = 40
      w = 44
      if (g > 0.15) p.lid = 0
      break
    }
    case 'eat': {
      const c = at % 4.6
      const up = c > 3.2 ? 1 : 0
      const bite = !up && at > 0.5 && !calm ? Math.sin(at * 13) : 0
      hf = up ? b.headF + 0.6 : b.headF + 1.6 + bite * 0.4
      hu = up ? b.headU - 0.6 : b.chin - cu + 1 + bite * 0.6
      pitch = up ? 0.05 : -0.24
      cu -= up ? 0 : 1
      free = 0.25
      k.face.mouth = (up || bite > 0) && !calm && Math.sin(at * 11) > 0 ? 'chew' : 'smile'
      w = 12
      break
    }
    case 'sniff':
      // A lizard smells with its tongue.
      hf = b.headF + 1.4
      hu = b.chin - cu + 2 + (calm ? 0 : 0.6 * Math.sin(at * 9))
      pitch = -0.16
      yaw = calm ? 0 : 0.3 * Math.sin(at * 2.2)
      p.blep = at > 0.3 && at % 0.9 < 0.42
      free = 0.4
      break
    case 'listen':
      hu += 1.8
      hf -= 0.4
      cu += 0.8
      tilt = 0.2 * (Math.floor(at / 2.4) % 2 ? -1 : 1)
      side = 0
      break
    case 'stretch': {
      // Push-ups, as lizards really do, and then a long yawn.
      const c = at % 4.2
      if (c < 2.2) {
        const up = calm ? 0 : 0.5 - 0.5 * Math.cos((c / 2.2) * TAU * 3)
        cu = mix(b.low, b.stand + b.chest * 0.62, up)
        ru = mix(b.low + 0.6, b.stand + 0.8, up)
        hu = b.headU + 0.4
        w = 24
      } else {
        cu += 1.4
        ru -= 1
        hu += 2
        hf += 1.4
        pitch = 0.34
        p.lid = 0
        k.face.mouth = 'open'
        p.fold = calm ? 0 : 0.4 * Math.sin(((c - 2.2) / 2) * Math.PI)
        w = 9
      }
      break
    }
    case 'hold':
      // Proud: up on its fore feet, chin high.
      cu += 2.4
      hu += 3
      ru -= 0.6
      pitch = 0.16
      side = 0
      break
    case 'stand':
      if (!moving && !k.air && !calm) {
        const e = scene(k, p, go)
        hu = mix(hu, e.hu, e.on)
        cu += e.cu
        ru += e.ru
        yaw += e.yaw
        pitch += e.pitch
        tilt += e.tilt
        cy += e.wag
        ry -= e.wag
        if (e.on) {
          free = 0.15
          w = e.w
          side = 0
        }
      }
      break
  }
  if (act !== 'stand' || moving || k.air || calm) {
    p.scene = 'none'
    p.st = 0
    p.next = Math.max(p.next, 2.5)
  }
  // Going away from us it would be a sail and a rump: so it holds its head higher and to one side, and looks back at us
  // over its shoulder. If it looks at something, that comes first.
  const away = -Math.sin(k.yaw)
  if (away > 0.2 && free > 0.5) {
    const v = smooth((away - 0.2) / 0.5) * k.near
    const far = smooth((away - 0.72) / 0.26)
    let to = mix(0.95, 1.46, far)
    const look = k.intent.gaze
    if (look) {
      const off = clamp(wrap(Math.atan2((look.y - k.y) / 0.8, look.x - k.x) - k.yaw), -1.25, 1.25) * free * k.near
      to = off > 0.6 ? 0 : Math.max(0, 0.7 - Math.max(0, off))
    }
    hl += v * b.headF * mix(0.2, 0.85, far)
    hu += Math.abs(v) * 1.6 * b.stride
    yaw += v * to
  }
  if (k.air) {
    // All four stretched out, belly first.
    const q = clamp(k.vh / 190, -1, 1)
    cu += 1.6 * q * b.stride
    ru -= 1.2 * q * b.stride
    pitch += 0.12 * q
    p.fold = act === 'glad' ? 0 : clamp(q * 0.5, 0, 0.5)
    p.foldW = 16
    w = 24
  }
  if (k.swim > 0.02 && !k.air) {
    // It lies flat in the water, its chin up, and the wave of its back drives it.
    const s = k.swim
    const on = clamp(speed / 40, 0, 1)
    ru -= s * 1 * on * b.stride
    cu += s * 0.3 * on
    hu += s * (0.9 + 0.5 * on)
    pitch += s * 0.14
    if (!calm) {
      const wave = Math.sin(k.stroke * TAU)
      cy = mix(cy, 0.16 * wave, s)
      ry = mix(ry, -0.34 * (0.4 + 0.6 * on) * Math.sin(k.stroke * TAU - 0.9), s)
    }
  }
  if (!calm) hu += k.chest * 0.35 * (1 - p.run)
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!k.air && !calm) {
    cu += along * 1.2
    ru -= along
    hf -= along * 1.6
  }
  const z = calm ? 1 : 0.6
  follow(p.rumpU, ru, w, z)
  follow(p.chestU, cu, w, z)
  follow(p.chestY, cy, Math.max(12, w), 0.75)
  follow(p.rumpY, ry, Math.max(12, w), 0.75)
  follow(p.side, side, Math.max(24, w), 0.75)
  follow(p.twist, twist, Math.max(20, w), 0.75)
  aim.f = hf
  aim.l = hl
  aim.u = hu
  aim.yaw = yaw
  aim.pitch = pitch
  aim.roll = tilt
  aim.w = Math.max(8, w * 0.85)
  aim.free = free
  stepFeet(k, p, go, moving, gait, stride, rate, duty, off)
  frames(k, p)
}

/**
 * Glad: two small hops, a big one that ends in a belly flop with all four feet stuck out, up again as if it had been
 * meant like that, and a wiggle down to the tip of its tail.
 */
function play(k: Kin<Sprawl>, p: Sprawl) {
  const b = p.build
  const e = { ru: 0, cu: 0, hu: 0.6, pitch: 0.12, tilt: 0, wag: 0, side: 0, flop: false }
  if (k.intent.still) return e
  const t = k.at
  if (!k.air) {
    if (k.step < 3) {
      if (t > 0.16 + k.step * 0.5) {
        hop(k, (k.step === 2 ? 17 : 7) * b.stride)
        if (k.step === 2) p.leapt = t
      }
    } else if (t > 4.3) {
      k.at = 0
      k.step = 0
    }
  }
  if (k.step < 3) {
    e.pitch = 0.18
    e.tilt = (k.step % 2 ? -1 : 1) * 0.2 * (k.air ? 1 : 0)
    e.wag = (k.step % 2 ? -1 : 1) * 0.24 * (k.air ? 1 : 0)
    if (k.step === 2 && k.air) e.flop = k.vh < -40
    return e
  }
  // Landed. Flat for a moment.
  const since = t - p.leapt - (2 * Math.sqrt(2 * 588.6 * 17 * b.stride)) / 588.6
  if (since < 0.62) {
    e.flop = true
    p.fold = since < 0.5 ? 0.85 : 0
    p.foldW = 26
    return e
  }
  const fade = clamp((4.3 - t) * 1.6, 0, 1)
  e.wag = 0.3 * fade * Math.sin(t * 17)
  e.side = 1.4 * fade * Math.sin(t * 17 + 0.8)
  e.tilt = 0.14 * Math.sin(t * 8.5)
  e.cu = 1.4
  e.hu = 1
  return e
}

/** What it does when it is left to itself. It depends on how warm it is. */
function scene(k: Kin<Sprawl>, p: Sprawl, go: Want) {
  const b = p.build
  const e = { on: 0, hu: b.headU, cu: 0, ru: 0, yaw: 0, pitch: 0, tilt: 0, wag: 0, w: 14 }
  p.st += DT
  if (p.scene === 'none') {
    // In water it does not nod off: its face would go under.
    p.next = k.wade > 0 ? Math.max(p.next, 2) : p.next - DT
    if (p.hot && p.st > 0.8) start(p, 'dance')
    else if (p.next <= 0) start(p, p.pep < 0.22 ? 'hello' : 'doze')
    return e
  }
  const t = p.st
  const over = (wait: number) => {
    p.scene = 'none'
    p.st = 0
    p.next = wait + roll(k.dice) * 9
  }
  if (p.scene === 'dance') {
    // On ground that is too hot, two feet cool in the air while two stand, and then the others. Real desert lizards do.
    if (!p.hot) {
      over(6)
      return e
    }
    const one = Math.floor(t / 0.8) % 2
    const u = 3.6 * b.stride
    go.up = one ? [u, 0, 0, u] : [0, u, u, 0]
    go.wave = 1.2 * b.stride
    e.on = 1
    e.cu = 1.6
    e.ru = 1.6
    e.hu = b.headU + 0.8
    e.tilt = one ? 0.12 : -0.12
    e.wag = one ? 0.12 : -0.12
    e.w = 16
    return e
  }
  if (p.scene === 'hello') {
    // It lifts a foot to say hello, and half way through there is no warmth left to go on with.
    const up = smooth(t / 1.6)
    const i = k.near > 0 ? 1 : 3
    if (p.pep > 0.36 && t > 2) {
      // Then the warmth comes, and it goes on as if nothing had been.
      go.up[i] = 18 * b.stride + Math.sin(k.t * 15) * 2.4 * b.stride
      go.wave = 2 * b.stride
      go.out = 9 * b.stride
      e.on = 1
      e.hu = b.headU + 1
      k.face.mouth = 'open'
      p.next -= DT
      if (p.next < -1.6) over(12)
      return e
    }
    if (t > 9) {
      const down = smooth((t - 9) / 1.8)
      go.up[i] = down < 0.9 ? mix(18 * b.stride, 0.5, down) : 0
      go.wave = 2 * b.stride * (1 - down)
      go.out = 9 * b.stride * (1 - down)
      e.on = 1 - down
      e.hu = b.headU + 0.6
      p.drowsy = true
      if (t > 11) over(14)
      return e
    }
    go.up[i] = Math.max(0.6, 18 * b.stride * up + (t > 1.6 && t < 2.5 ? Math.sin((t - 1.6) * 7) * 2 * b.stride : 0))
    go.wave = 2 * b.stride * up
    go.out = 9 * b.stride * up
    e.on = 1
    e.hu = b.headU + 0.6 * up
    e.cu = 0.8 * up
    e.tilt = 0.16 * up * k.near
    e.w = 6
    if (t > 0.9) k.face.mouth = 'open'
    p.drowsy = t > 2.5
    p.blep = t > 4
    return e
  }
  // So warm and well that it nods off on its feet. Its chin hits the ground, its sail claps shut, and nobody saw a thing.
  const DOWN = 3.1
  const floor = b.chin - b.stand
  e.on = 1
  if (t < DOWN) {
    const sink = clamp(t / DOWN, 0, 1)
    // It catches itself once.
    const back = t > 1.5 && t < 2 ? 1.6 * Math.sin(((t - 1.5) / 0.5) * Math.PI) : 0
    e.hu = mix(b.headU, floor + 2.6, sink * sink) + back
    e.pitch = -0.1 * sink
    p.lid = (t > 0.9 && t < 1.55) || t > 1.95 ? 0 : 1
    p.fold = 0.35 * sink
    p.foldW = 4
    e.w = 9
    if (t + DT >= DOWN) {
      k.squash.v -= 2.4
      k.head.u.v -= 60
    }
  } else if (t < DOWN + 0.75) {
    e.hu = floor
    e.cu = e.ru = b.low - b.stand
    p.lid = t < DOWN + 0.4 ? 0 : 1
    p.fold = 1
    p.foldW = 34
    e.w = 26
  } else if (t < DOWN + 2.35) {
    // It looks to one side and to the other: did anyone see that?
    const u = t - DOWN - 0.75
    e.hu = b.headU + 1
    e.cu = 0.8
    e.yaw = (u < 0.75 ? -0.75 : 0.75) * k.near
    p.fold = 1
    k.face.mouth = 'o'
    e.w = 20
  } else {
    e.hu = b.headU + 0.6
    p.foldW = 24
    p.blep = t < DOWN + 3.9
    e.tilt = 0.12 * k.near
    k.face.mouth = 'smile'
    if (t > DOWN + 4.2) over(17)
  }
  return e
}
const start = (p: Sprawl, s: Scene) => {
  p.scene = s
  p.st = 0
  p.next = 0
}

function stepFeet(k: Kin<Sprawl>, p: Sprawl, g: Want, moving: boolean, gait: number, stride: number, rate: number, duty: number, off: readonly number[]) {
  const b = p.build
  const { speed } = k
  let up = 0
  for (const f of p.feet) if (f.swing) up++
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw) * SP
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const fore = FORE[i]
    // The feet go with the swing of the shoulders and hips.
    const [hx, hy] = home(k, fore ? g.ff : g.fr, ((fore ? g.fl : g.rl) + (g.up[i] > 0 ? g.out : 0)) * SIDE[i], k.yaw + (moving ? 0.5 : 0) * (fore ? p.chestY.x : p.rumpY.x))
    if (k.air) {
      const q = clamp(k.vh / 190, -1, 1)
      const reach = (fore ? mix(4, 1, (q + 1) / 2) : mix(-1, -4.5, (q + 1) / 2)) * b.stride
      f.x += (hx + reach * c - f.x) * 0.4
      f.y += (hy + reach * s - f.y) * 0.4
      f.h += ((fore ? 1.6 : 1) * b.stride - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (k.swim > 0.5) {
      paddle(k, f, i, hx, hy, (fore ? 4 : 4.4) * b.stride, (fore ? 3.6 : 3) * b.stride)
      continue
    }
    if (f.swing && f.t === 0 && f.h > 0) {
      f.swing = false
      f.h = 0
      f.x = Math.round(f.x)
      f.y = Math.round(f.y)
    }
    if (g.up[i] > 0) {
      f.x += (hx + (fore ? g.wave : 0) * c - f.x) * 0.2
      f.y += (hy + (fore ? g.wave : 0) * s - f.y) * 0.2
      f.h += (g.up[i] - f.h) * 0.2
      f.swing = true
      f.t = 0.5
      f.fx = f.x
      f.fy = f.y
      f.dur = 0.16
      f.lift = f.h
      continue
    }
    const at = moving ? (p.phase - off[i] + 1) % 1 : 0
    const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
    if (!f.swing) {
      let lift = false
      if (moving) {
        const over = (f.x - hx) * ux + (f.y - hy) * uy
        if (at >= duty && over < 4) {
          lift = true
          f.dur = Math.max(0.05, (1 - at) / rate)
          f.lift = (gait === 2 ? 3.8 : gait === 1 ? 3.2 : mix(1.6, 2.6, p.pep)) * b.stride
        } else if (far > 13 * b.stride) {
          lift = true
          f.dur = 0.08
          f.lift = 2.4
        }
      } else if (far > 1.6 && up < 2 && !(up === 1 && !p.feet[3 - i].swing && far < 6)) {
        lift = true
        f.dur = 0.13
        f.lift = 2
      }
      if (lift) {
        up++
        f.swing = true
        f.t = 0.0001
        f.fx = f.x
        f.fy = f.y
      }
    }
    if (f.swing) {
      f.t = Math.min(1, f.t + DT / f.dur)
      const left = (1 - f.t) * f.dur
      const half = moving ? (duty * stride) / 2 : 0
      const tx = hx + k.vx * left + ux * half
      const ty = hy + k.vy * left + uy * half
      const e = smooth(f.t)
      f.x = mix(f.fx, tx, e)
      f.y = mix(f.fy, ty, e)
      f.h = f.lift * Math.sin(Math.PI * Math.pow(f.t, 0.75))
      if (f.t >= 1) {
        f.swing = false
        f.h = 0
        f.x = Math.round(tx)
        f.y = Math.round(ty)
      }
    }
  }
}

function frames(k: Kin<Sprawl>, p: Sprawl) {
  const b = p.build
  const sy = 1 + k.squash.x
  const sx = 1 / Math.sqrt(sy)
  const yaw = snap(k.yaw, TURN)
  const half = (b.spine / 2) * sx
  const cu = p.chestU.x * sy
  const ru = p.rumpU.x * sy
  const pitch = snap(Math.atan2(cu - ru, half * 2), 0.05)
  const cy = snap(p.chestY.x, TURN / 2)
  const ry = snap(p.rumpY.x, TURN / 2)
  const tw = snap(p.twist.x, 0.04)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const { chest, mid, rump, tail } = k.frames
  aimFrame(mid, yaw, pitch, tw * 0.3)
  aimFrame(chest, yaw + cy, pitch, tw)
  aimFrame(rump, yaw + ry, pitch, -tw)
  const l = p.side.x * 0.6
  setFrame(mid, -l * s, (cu + ru) / 2, l * c)
  wholeFrame(mid)
  const ox = mid.o[0]
  const oz = mid.o[1] * SP + mid.o[2] * CP
  // A bent spine is an arc: both ends come round to the side it bends to.
  const bow = Math.sin((cy - ry) / 2)
  const cl = half * bow * 0.9
  setFrame(chest, ox + half * c - cl * s, cu, oz + half * s + cl * c)
  setFrame(rump, ox - half * c - cl * s, ru, oz - half * s + cl * c)
  aimFrame(tail, yaw + ry, 0, 0)
  tail.o = rump.o
}
