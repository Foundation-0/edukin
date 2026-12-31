/**
 * A squirrel: at rest it sits up on its haunches and has two hands. It goes on four feet: slowly in quick little dashes
 * with a stop between them, fast in bounds, both hind feet pushing together.
 *
 * Frames it fills: 'rump', 'chest' and 'mid' lie along the spine (F to the head, U to the back). 'tail' (at the rump) and
 * 'torso' (at the chest) are always upright.
 *
 * Its joke: left alone for a while it buries its acorn with great care, cannot remember where, and is amazed to find one.
 */
import { DT, SP, TAU, TURN, clamp, follow, mix, ramp01, roll, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

export interface SquirrelBuild {
  /** How big its two halves are, and how far apart they are when it goes on four feet. */
  rump: number
  chest: number
  spine: number
  /** How high rump and chest are on four feet. */
  standR: number
  standC: number
  /** Sitting up: how high and how far forward each of them is. */
  upR: number
  upRf: number
  upC: number
  upCf: number
  /** Half the way between left and right feet; how far forward the hind feet are when it sits up. */
  hipL: number
  footF: number
  /** The head from the chest: sitting up, and on four feet. */
  headF: number
  headU: number
  runF: number
  runU: number
  /** Its hands when it holds something before its chest, from the chest: forward, apart (half), up. */
  hands: [number, number, number]
  /** How long its steps are (1 for a young one). From this speed on it bounds, px/s. */
  stride: number
  boundAt: number
}
export interface Paw extends Foot {
  /** How high it was when it was let go. */
  fh: number
}
/** Where its acorn is. */
export type Nut = 'hands' | 'mouth' | 'ground' | 'tossed'

export interface Squirrel {
  build: SquirrelBuild
  /** Left hind, left fore, right hind, right fore. */
  feet: Paw[]
  phase: number
  /** Where in its dash and stop it is, 0 to 1, and how much of its way of going is that, or bounds. */
  beat: number
  scurry: number
  bound: number
  going: number
  /** How far its body is ahead of the place it was asked to be, px on the map. */
  offX: number
  offY: number
  /** 1 sitting up, 0 on four feet. */
  up: S
  rumpF: S
  rumpU: S
  chestF: S
  chestU: S
  side: S
  bend: S
  hf: S
  hl: S
  hu: S
  wag: S
  curl: 1 | -1
  turn: number
  /** Seconds it has been at rest, when it will bury its acorn, and how far it is with that (less than 0: it does not). */
  rest: number
  buryAt: number
  bury: number
  nut: Nut
  /** Where it digs, px before it, and how deep in the ground the acorn is, 0 to 1. */
  spot: number
  hole: number
  /** How high a little heap of earth is there, 0 to 1, and how hard it digs just now. */
  heap: number
  dig: number
  /** What one of its two paws does besides (from where the other one is, turned over): forward, out, up; and which one, -1 or 1. */
  oneF: S
  oneL: S
  oneU: S
  one: 1 | -1
  /** How large its paws are to be seen: 1 as ever. They must hide an eye. */
  paw: S
  /** Its tail is somewhere else (it sticks out of the grass, and the page paints it). */
  docked?: boolean
  /** Something is in its cheek. */
  full?: boolean
}

export const SIDES = [-1, -1, 1, 1] as const
export const FORES = [0, 1, 0, 1] as const
const PATTER = [0, 0.5, 0.5, 0]
const BOUND = [0, 0.47, 0.07, 0.54]
/** How much of a dash and stop is the dash, and how long both take, s. */
const DASH = 0.6
const BEAT = 0.74

export const squirrel = (build: SquirrelBuild): Plan<Squirrel> => ({
  make(k) {
    const p: Squirrel = {
      build, feet: [], phase: 0, beat: 0, scurry: 0, bound: 0, going: 0, offX: 0, offY: 0, up: s0(1), rumpF: s0(build.upRf), rumpU: s0(build.upR),
      chestF: s0(build.upCf), chestU: s0(build.upC), side: s0(), bend: s0(), hf: s0(build.hands[0]), hl: s0(build.hands[1]), hu: s0(build.hands[2]), wag: s0(),
      curl: 1, turn: 2, rest: 1, buryAt: 9 + roll(k.dice) * 6, bury: -1, nut: 'hands', spot: build.spine + build.chest * 0.5, hole: 0, heap: 0, dig: 0,
      oneF: s0(), oneL: s0(), oneU: s0(), one: 1, paw: s0(1),
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = home(k, p, build.footF, build.hipL * SIDES[i])
      p.feet.push({ x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, fh: 0, t: 0, dur: 0.15, lift: 2, swing: !!FORES[i] })
    }
    for (const n of ['chest', 'mid', 'rump', 'tail', 'torso']) k.frames[n] = frame()
    return p
  },
  step,
  feet: (k) => k.p.feet,
})

function home(k: Kin, p: Squirrel, f: number, l: number): [number, number] {
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  return [k.x + p.offX + f * c - l * s, k.y + p.offY + (f * s + l * c) * SP]
}

/** The acts in which it sits up. */
const UPRIGHT = { stand: 1, sit: 1, glad: 1, ask: 1, eat: 1, listen: 1, hold: 1, aloft: 1, mine: 1, proud: 1, peek: 1, shrug: 1, scold: 1, hug: 1, give: 1, feel: 1 } as Record<string, 1 | undefined>

function step(k: Kin<Squirrel>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air
  p.rest = moving || k.air ? 0 : p.rest + DT

  // ---- how it goes ----
  const fast = speed > b.boundAt * (p.bound > 0.5 ? 0.85 : 1)
  p.bound += ((moving && fast ? 1 : 0) - p.bound) * 0.18
  p.scurry += ((moving && !fast ? 1 : 0) - p.scurry) * 0.16
  p.going += ((moving ? 1 : 0) - p.going) * 0.22
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  const upDown = Math.abs(uy)
  let pace = speed
  let ahead = 0
  if (moving && !fast) {
    // Quick, stop, quick: the body runs ahead of its place and then waits for it.
    p.beat = (p.beat + DT / BEAT) % 1
    const q = p.beat
    ahead = speed * BEAT * ((q < DASH ? (q * (1 - DASH)) / DASH : 1 - q) - (1 - DASH) / 2) * (calm ? 0 : 1)
    if (!calm) pace = q < DASH ? speed / DASH : 0
  } else p.beat = 0
  const lead = p.scurry
  p.offX += (ahead * ux * lead - p.offX) * (moving && !fast ? 0.6 : 0.12)
  p.offY += (ahead * uy * lead - p.offY) * (moving && !fast ? 0.6 : 0.12)
  if (Math.abs(p.offX) + Math.abs(p.offY) < 0.02) p.offX = p.offY = 0
  const stride = fast ? (15 + speed * 0.17) * b.stride * (1 - 0.45 * upDown) : (6 + speed * 0.16) * b.stride * (1 - 0.35 * upDown)
  const rate = pace / stride
  const steps = pace > 1 && moving
  if (steps) p.phase = (p.phase + rate * DT) % 1

  // ---- the joke ----
  const free0 = act === 'stand' && !moving && (!k.air || p.bury > 9) && !calm && (k.intent.mood ?? 'open') === 'open' && k.sense.water.depth < 0.02
  if (!free0) {
    if (p.bury >= 0) p.buryAt = p.rest + 10 + roll(k.dice) * 10
    p.bury = -1
    if (moving) p.buryAt = 8 + roll(k.dice) * 8
  } else if (p.bury < 0 && p.rest > p.buryAt) p.bury = 0
  if (p.bury >= 0) {
    p.bury += DT
    if (p.bury > END) {
      p.bury = -1
      p.rest = 1
      p.buryAt = 23 + roll(k.dice) * 20
    }
  }
  const joke = p.bury

  // ---- how the body is held ----
  let up = moving || k.air ? (act === 'glad' ? 1 : 0) : UPRIGHT[act] ? 1 : 0
  // It stands up a moment after it has stopped.
  if (up && p.rest < 0.1 && act === 'stand') up = 0
  const ph = p.phase * TAU
  const w0 = 17
  let w = w0
  let free = 1
  let yaw = 0
  let pitch = 0
  let tilt = 0
  let side = 0
  let bend = 0
  let wag = 0
  let hands: 'hold' | 'free' = up ? 'hold' : 'free'
  let [hf, hl, hu] = b.hands
  let dig = 0
  let nut: Nut = up || calm ? 'hands' : 'mouth'
  let hole = 0
  let heap = 0
  // What is added to the pose that `up` gives.
  let ru = 0
  let cu = 0
  let rf = 0
  let cf = 0
  let nf = 0
  let nu = 0
  let nl = 0
  let feetF = 0
  let feetL = 1
  let handGap = 0
  let paw = 1
  // One paw does something of its own.
  let oneF = 0
  let oneL = 0
  let oneU = 0

  if (p.going > 0.01 && !calm) {
    const run = p.bound * p.going
    const trot = p.scurry * p.going
    // Bounds: thrown up by both hind feet, long in the air, caught in front, and gathered.
    const nose = Math.sin(ph - 0.5)
    const long = Math.cos(ph - TAU * 0.42)
    const fly = Math.pow(Math.max(0, long), 1.4)
    ru += run * (-2.2 * nose + 5 * fly - 1.4 + 1.6 * Math.max(0, -long)) * b.stride
    cu += run * (3 * nose + 5 * fly - 1.4) * b.stride
    rf -= run * 1.9 * long * b.stride
    cf += run * 1.8 * long * b.stride
    nf += run * (1.6 + 1.3 * long) * b.stride
    nu += run * (-0.8 - 1.8 * nose) * b.stride
    pitch += run * (-0.02 + 0.2 * nose)
    // Dashes: it hurries low, and in each stop it puts its head up.
    const stop = trot * ramp01(p.beat, DASH - 0.04, DASH + 0.1) * (1 - ramp01(p.beat, 0.94, 1))
    ru += trot * 0.8 * Math.cos(2 * ph) - stop * 0.8
    cu += trot * 0.8 * Math.cos(2 * ph + 1) + stop * 2.6 * b.stride
    nu += stop * 2 * b.stride - (trot - stop) * 1.4 * b.stride
    nf += (trot - stop) * 1 * b.stride - stop * 1.4 * b.stride
    cf -= stop * 1.6 * b.stride
    pitch += stop * 0.12
    w = mix(w, 34, Math.max(run, trot))
  } else if (act === 'stand' && !calm && joke < 0) side = 0.5 * Math.sin(k.t * 0.8 + k.seed)

  switch (act) {
    case 'sit':
      // Slumped, both feet before it, the acorn in its lap.
      ru -= b.rump * 0.12
      cu -= b.chest * 0.42
      nu -= b.chest * 0.08
      rf -= 0.8
      feetF = b.chest * 0.55
      feetL = 1.35
      hu -= b.chest * 0.45
      hf += 0.5
      w = 10
      break
    case 'lie':
    case 'sleep': {
      up = 0
      hands = 'free'
      nut = 'ground'
      hole = -1
      ru = b.rump * 0.86 - b.standR
      cu = b.chest * 0.95 - b.standC
      rf += 1
      nu += b.chest * 0.25
      w = 9
      if (act === 'lie') {
        feetF = 1
        break
      }
      if (at < 0.05) {
        const to = wrap(Math.PI / 2 + 0.25 * k.near - k.bed)
        p.curl = to < 0 ? -1 : 1
        p.turn = clamp(Math.abs(to), 0.7, 2.2)
      }
      const c = p.curl
      const whole = clamp((p.turn - 0.7) / 1.5, 0, 1)
      const down = calm ? 1 : smooth((at - 0.3) / 0.8)
      nf = mix(0, mix(b.runF * 0.45, -b.chest * 0.5, whole) - b.runF, down)
      nl = b.chest * mix(0.7, 1.35, whole) * c * down
      nu = mix(0, -b.runU + b.chest * 0.18, down) + (calm ? 0 : k.chest * 0.35)
      // Off the middle between two pixels, where it could not make up its mind.
      cf += 0.3
      yaw = p.turn * c * down
      bend = 0.6 * c * down
      free = 0
      w = 7
      break
    }
    case 'crouch':
      up = 0
      ru -= 2 * b.stride
      cu -= 3.2 * b.stride
      nu -= 0.6
      pitch = 0.1
      break
    case 'glad': {
      const g = joy(k, p)
      cu += g.cu
      ru += g.ru
      tilt = g.tilt
      side = g.side
      wag = g.wag
      pitch = 0.14
      // Both arms wide in the air, and the acorn is thrown up and caught.
      hu = mix(hu, b.chest * 0.7, g.arms)
      hf = mix(hf, b.chest * 0.3, g.arms)
      hl = mix(hl, b.chest * 2.1, g.arms)
      if (g.arms > 0.9) nut = 'tossed'
      w = 24
      free = 0.4
      break
    }
    case 'ask': {
      // Its head on one side, and it holds its acorn out: is this one good?
      const s = !calm && Math.floor(at / 1.6) % 2 ? -1 : 1
      tilt = 0.26 * s
      pitch = 0.08
      const give = calm ? 1 : ramp01(at, 0.2, 0.6)
      hf += give * b.chest * 0.75
      hu += give * (b.chest * 0.2 + (calm ? 0 : 0.5 * Math.sin(at * 6)))
      cf += give * 1
      break
    }
    case 'shake': {
      up = 0
      const go = Math.max(0, 1 - at / 1.25) * (calm ? 0 : 1)
      side = 1.6 * go * Math.sin(at * 46 - 1.2)
      tilt = 0.4 * go * Math.sin(at * 46 + 1)
      wag = 0.2 * go * Math.sin(at * 46 + 2)
      cu -= 0.8 * go
      w = 44
      if (go > 0.15) k.face.open = 0
      break
    }
    case 'eat': {
      // It turns the acorn between its paws and nibbles very fast, with a look round between two mouthfuls.
      const c = at % 3.4
      const look = c > 2.5 && !calm ? 1 : 0
      hu = b.headU * 0.32 - (look ? b.chest * 0.2 : 0) + (calm || look ? 0 : 0.45 * Math.sin(at * 34))
      hf = b.headF + b.chest * 1.25
      hl *= 0.86
      nu -= look ? 0 : 0.8
      pitch = look ? 0.08 : -0.12
      yaw = look ? 0.4 * (Math.floor(at / 3.4) % 2 ? 1 : -1) : 0
      k.face.mouth = !calm && Math.sin(at * 34) > 0 ? 'chew' : 'smile'
      if (look) k.face.mouth = !calm && Math.sin(at * 22) > 0 ? 'chew' : 'flat'
      cu -= 0.6
      free = 0.2
      w = 13
      break
    }
    case 'sniff':
      up = 0
      nut = 'mouth'
      nu = -b.runU * 0.9 + b.chest * 0.1 + (calm ? 0 : 0.8 * Math.max(0, Math.sin(at * 17)) * (at % 1.5 < 0.9 ? 1 : 0))
      nf = b.chest * 0.4
      cu -= b.stride * 1.4
      pitch = -0.4
      free = 0.3
      break
    case 'listen':
      // Quite upright, one ear before the other.
      cu += b.chest * 0.28
      ru += b.rump * 0.12
      nu += 0.7
      hu -= 0.8
      tilt = 0.13 * (!calm && Math.floor(at / 2.4) % 2 ? -1 : 1)
      break
    case 'stretch': {
      // First bowed over its fore feet, then up on its toes with both arms high.
      const one = at % 3.6 < 1.8 && !calm
      if (one) {
        up = 0
        cu = b.chest * 0.92 - b.standC
        ru += 2.4 * b.stride
        nu -= b.runU * 0.45
        nf += 1.4
        pitch = 0.34
      } else {
        up = 1
        hands = 'hold'
        nut = 'hands'
        cu += b.chest * 0.45
        ru += b.rump * 0.3
        nu += 0.8
        hu = b.headU + b.chest * 2
        hf = b.headF * 0.5
        hl = b.chest * 1.15
        pitch = 0.3
      }
      k.face.open = 0
      w = 10
      break
    }
    case 'hold':
      // Its acorn held up for all to see.
      cu += b.chest * 0.16
      hu += b.chest * 0.55
      hf += b.chest * 0.25
      pitch = 0.1
      break
    case 'aloft': {
      // Up it goes: first a dip, then on its toes with both arms high, and it sways a little under so much glory.
      const go = calm ? 1 : ramp01(at, 0.1, 0.32)
      const dip = calm ? 0 : ramp01(at, 0, 0.09) * (1 - go)
      cu += b.chest * (0.42 * go - 0.5 * dip)
      ru += b.rump * 0.24 * go
      hu = mix(b.hands[2], b.headU + b.chest * 2.45, go)
      hf = mix(b.hands[0], b.headF + b.chest * 0.2, go)
      hl = mix(hl, b.chest * 0.36, go)
      nu += 0.5 * go
      pitch = 0.34 * go
      side = calm ? 0 : 0.5 * go * Math.sin(at * 3.1)
      w = 26
      free = 0.35
      break
    }
    case 'mine': {
      // Whipped behind its back; it leans away over it and makes itself tall.
      const go = calm ? 1 : ramp01(at, 0, 0.16)
      const puff = calm ? 0 : Math.exp(-at * 5) * Math.sin(at * 17)
      hf = mix(b.hands[0], -b.chest * 1.15, go)
      hl = mix(hl, b.chest * 0.72, go)
      hu = mix(b.hands[2], -b.chest * 0.35, go)
      cu += b.chest * (0.2 + 0.16 * puff) * go
      cf -= 1.3 * go
      nf -= 0.9 * go
      pitch = 0.24 * go
      free = 0.5
      w = 26
      k.face.mouth = at > 0.12 && at < 0.85 ? 'open' : 'flat'
      if (at > 0.95) k.face.open = Math.min(k.face.open, 0.7)
      break
    }
    case 'proud': {
      // One paw on its chest, the other in its side; and then thrown wide: everything!
      const all = calm ? 0 : ramp01(at, 1.7, 1.86) * (1 - ramp01(at, 2.75, 3))
      p.one = k.near > 0 ? -1 : 1
      cu += b.chest * (0.26 + 0.12 * all)
      ru += b.rump * 0.1
      cf += 0.8
      nf -= 1.5
      nu += 0.3 + 0.4 * all
      pitch = 0.34 + 0.06 * all
      hf = b.hands[0] + 0.6
      hl = 1.1
      hu = -b.chest * 0.12
      oneF = mix(-3.4, -2.2, all)
      oneL = mix(b.chest * 1.0, b.chest * 2, all)
      oneU = mix(-b.chest * 0.62, b.chest * 1.15, all)
      side = calm ? 0 : 0.25 * Math.sin(at * 2.2)
      free = 0.45
      w = 20
      if (all < 0.5) k.face.open = Math.min(k.face.open, 0.62)
      if (all > 0.5) k.face.mouth = 'open'
      break
    }
    case 'peek': {
      // Both paws flat on its own eyes. It cannot see you, so you cannot see it. Then one eye looks out, whether you play too.
      const c = at % 4.2
      const go = calm ? 1 : ramp01(at, 0.04, 0.24)
      const out = calm ? 1 : ramp01(c, 1.35, 1.52) * (1 - ramp01(c, 2.5, 2.66))
      p.one = k.near > 0 ? 1 : -1
      paw = mix(1, 2, go)
      hf = mix(b.hands[0], b.headF + b.chest * 1.3, go)
      hl = mix(hl, b.chest * 0.9, go)
      hu = mix(b.hands[2], b.headU + b.chest * 0.52, go)
      oneL = b.chest * 0.5 * out
      oneU = -b.chest * 1.25 * out
      oneF = -0.6 * out
      cu += b.chest * (0.06 + 0.1 * out)
      nf += 0.6
      tilt = 0.2 * out * (k.near > 0 ? -1 : 1)
      pitch = 0.04
      // It can hardly wait.
      side = calm || out > 0.5 ? 0 : 0.7 * go * Math.sin(at * 15)
      wag = calm ? 0 : 0.05 * go * Math.sin(at * 15 + 1)
      if (out < 0.35) k.face.open = 0
      k.face.mouth = 'open'
      free = 0
      w = 22
      break
    }
    case 'feel': {
      // One ear, the other ear. Both there.
      const go = calm ? 1 : ramp01(at, 0.02, 0.18)
      p.one = k.near > 0 ? 1 : -1
      hf = mix(b.hands[0], b.headF + 0.6, go)
      hl = mix(hl, b.chest * 1.7, go)
      hu = mix(b.hands[2], b.headU + b.chest * 1.95, go)
      oneU = calm ? 0 : 2.2 * go * Math.sin(at * 13)
      cu += b.chest * 0.16 * go
      tilt = calm ? 0 : 0.14 * go * Math.sin(at * 6.5)
      free = 0.3
      w = 24
      k.face.mouth = 'o'
      break
    }
    case 'shrug': {
      // It looks at its empty paws, then shows them.
      const show = calm ? 1 : ramp01(at, 0.55, 0.72)
      hf = mix(b.hands[0] + 1.4, b.hands[0] - 0.4, show)
      hl = mix(b.chest * 0.7, b.chest * 1.85, show)
      hu = mix(-1.6, 0.8 + (calm ? 0 : 1.2 * Math.max(0, Math.sin((at - 0.55) * 7)) * Math.exp(-(at - 0.55) * 1.6)), show)
      cu += b.chest * 0.12 * show
      nu -= b.chest * 0.22 * show
      pitch = mix(-0.34, 0.06, show)
      tilt = 0.24 * show * (k.near > 0 ? 1 : -1)
      free = show
      w = 22
      k.face.mouth = show > 0.5 ? 'flat' : 'o'
      break
    }
    case 'scold': {
      // Round to its own tail, that stands there and is happy; and a paw that shakes at it.
      const go = calm ? 1 : ramp01(at, 0, 0.16)
      p.one = k.near > 0 ? 1 : -1
      yaw = 0.98 * k.near * go
      pitch = 0.24 * go
      cu += b.chest * 0.2 * go
      nf -= 0.6
      hf = b.hands[0] - 1.6
      hl = b.chest * 0.62
      hu = -b.chest * 0.5
      oneF = -1.8 * go
      oneL = b.chest * 1.35 * go
      oneU = b.chest * (1.05 + (calm ? 0 : 0.3 * Math.sin(at * 19))) * go
      side = calm ? 0 : 0.4 * Math.sin(at * 19)
      free = 0
      w = 24
      k.face.mouth = 'open'
      break
    }
    case 'hug': {
      // Tight, with its cheek on it, from one foot to the other.
      const go = calm ? 1 : ramp01(at, 0, 0.3)
      hf = mix(b.hands[0], b.hands[0] - 0.4, go)
      hl = mix(hl, b.chest * 0.3, go)
      hu = mix(b.hands[2], -b.chest * 0.2, go)
      cu += b.chest * 0.1 * go
      cf -= 0.4
      nu -= b.chest * 0.2 * go
      tilt = 0.3 * go * (k.near > 0 ? 1 : -1)
      pitch = -0.1 * go
      side = calm ? 0 : 1.1 * go * Math.sin(at * 3.6)
      free = 0
      w = 16
      break
    }
    case 'give': {
      // Pushed over to somebody with both arms, slowly, and a little against its own will.
      const go = calm ? 1 : smooth(at / 0.9)
      hf += b.chest * 1.35 * go
      hu += b.chest * 0.1 * go
      cf += 1.7 * go
      nf -= 0.8 * go
      cu -= b.chest * 0.1 * go
      pitch = 0.12 * go
      tilt = 0.12 * go * (k.near > 0 ? 1 : -1)
      w = 15
      break
    }
    case 'poise': {
      // Flat, and its rear end takes aim.
      up = 0
      const wig = calm ? 0 : ramp01(at, 0.08, 0.2)
      ru -= 1 * b.stride
      cu -= 3.9 * b.stride
      nu -= 1.4
      rf -= 0.8
      pitch = 0.14
      side = 1.2 * wig * Math.sin(at * 30)
      wag = 0.16 * wig * Math.sin(at * 30 + 0.5)
      w = 34
      free = 0.4
      break
    }
  }

  if (joke >= 0) {
    const j = bury(k, joke)
    if (j.up !== undefined) up = j.up
    hands = up ? 'hold' : 'free'
    hf += j.hf * b.chest
    hu += j.hu * b.chest
    hl *= j.hl
    handGap = j.gap * b.chest
    dig = j.dig
    nut = j.nut
    hole = j.hole
    heap = j.heap
    pitch = j.pitch
    yaw = j.yaw
    nu += j.nu * b.chest
    nf += j.nf * b.chest
    tilt = j.tilt
    free = 0
    if (!up) {
      cu -= 2.2 * b.stride
      ru += 1.2 * b.stride + dig * 0.6 * Math.sin(k.t * 40)
      wag = dig * 0.14 * Math.sin(k.t * 40)
    }
    if (joke > 1 && joke < 4.2) w = 20
  }
  p.nut = nut
  p.dig = dig
  p.hole = hole
  p.heap += (heap - p.heap) * 0.2
  if (p.heap < 0.02 && !heap) p.heap = 0

  // Not a leap but a hop for joy.
  const joyful = act === 'glad' || joke >= 0
  if (k.air && !joyful) {
    // A leap: long, both arms ahead, and down with the fore feet first.
    const q = clamp(k.vh / 190, -1, 1)
    cu += 3 * q * b.stride
    ru -= 2.2 * q * b.stride
    rf -= 2 * b.stride
    cf += 1.6 * b.stride
    pitch += 0.16 * q
    w = 24
  }
  if (!calm) {
    cu += k.chest * 0.25 * (1 - p.going)
    nu += k.chest * 0.2 * (1 - p.going)
  }
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!k.air && !calm) {
    // It throws its weight back when it stops, and forward when it sets off.
    cu += along * 2
    ru -= along * 1.6
    nf -= along * 2
  }
  const z = calm ? 1 : 0.6
  if (calm) w = Math.max(w, 15)
  follow(p.up, up, calm ? 30 : 15, calm ? 1 : 0.68)
  const u = p.up.x
  follow(p.rumpU, mix(b.standR, b.upR, u) + ru, w, z)
  follow(p.chestU, mix(b.standC, b.upC, u) + cu, w, z)
  follow(p.rumpF, mix(-b.spine / 2, b.upRf, u) + rf, w, 0.75)
  follow(p.chestF, mix(b.spine / 2, b.upCf, u) + cf, w, 0.75)
  follow(p.side, side, Math.max(24, w), 0.75)
  follow(p.bend, bend, 7, 0.9)
  follow(p.wag, wag, 22, 0.7)
  follow(p.hf, hf, 20, calm ? 1 : 0.62)
  follow(p.hl, hl, 20, calm ? 1 : 0.7)
  follow(p.hu, hu, 20, calm ? 1 : 0.6)
  follow(p.oneF, oneF, 24, calm ? 1 : 0.62)
  follow(p.oneL, oneL, 24, calm ? 1 : 0.62)
  follow(p.oneU, oneU, 24, calm ? 1 : 0.62)
  follow(p.paw, paw, 26, 1)
  if (calm)
    for (const [q, to] of [[p.up, up], [p.bend, bend], [p.side, side], [p.wag, wag], [p.rumpF, mix(-b.spine / 2, b.upRf, up) + rf], [p.chestF, mix(b.spine / 2, b.upCf, up) + cf], [p.rumpU, mix(b.standR, b.upR, up) + ru], [p.chestU, mix(b.standC, b.upC, up) + cu]] as const)
      if (Math.abs(q.x - to) < 0.03) {
        // Quite there, and quite still.
        q.x = to
        q.v = 0
      }
  aim.f = mix(b.runF, b.headF, clamp(u, 0, 1)) + nf
  aim.l = nl
  aim.u = mix(b.runU, b.headU, clamp(u, 0, 1.1)) + nu
  aim.yaw = yaw
  aim.pitch = pitch
  aim.roll = tilt
  aim.w = Math.max(9, w * 0.9)
  aim.free = free

  feet(k, p, { hands: hands === 'hold' && !(k.air && !joyful), joyful, feetF, feetL, moving: steps, pace, fast, stride, rate, dig, gap: handGap, ux, uy })
  frames(k, p)
}

/** Its joke takes this long, s. */
export const END = 11.6
interface Bury {
  up?: number
  hf: number
  hu: number
  hl: number
  gap: number
  dig: number
  nut: Nut
  hole: number
  heap: number
  pitch: number
  yaw: number
  nu: number
  nf: number
  tilt: number
}
/** What it does at this moment of its joke. Lengths in sizes of its chest. */
function bury(k: Kin<Squirrel>, t: number): Bury {
  const o: Bury = { up: 1, hf: 0, hu: 0, hl: 1, gap: 0, dig: 0, nut: 'hands', hole: 0, heap: 0, pitch: 0, yaw: 0, nu: 0, nf: 0, tilt: 0 }
  const { face } = k
  const down = () => {
    o.up = 0
    o.pitch = -0.42
    o.nu = -0.9
    o.nf = -0.15
  }
  if (t < 1.1) {
    // A splendid acorn. It is held up and looked at.
    o.hu = 1.15
    o.hf = 0.6
    o.pitch = 0.12
    face.mouth = 'open'
  } else if (t < 1.5) {
    down()
    o.nut = 'mouth'
  } else if (t < 2.7) {
    down()
    o.dig = 1
    o.nut = 'mouth'
    o.heap = 0.6
  } else if (t < 3) {
    down()
    o.nut = 'ground'
    o.hole = 0.45
    o.heap = 0.8
  } else if (t < 4.2) {
    // Pat, pat, pat.
    down()
    o.nut = 'ground'
    o.hole = 1
    o.heap = 1
    o.dig = -1
    o.nu += 0.25
  } else {
    o.nut = 'ground'
    o.hole = 1
    o.heap = 1
    if (t < 5.4) {
      // Very well done.
      o.hu = -0.3
      o.hl = 0.7
      o.pitch = 0.2
      face.glad = 1
      face.mouth = 'smile'
    } else if (t < 6.3) {
      // Its hands are empty.
      o.gap = 0.5
      o.hu = 0.35
      o.hf = 0.5
      o.pitch = -0.32
      face.mouth = 'o'
    } else if (t < 7.6) {
      // Not here. Not there.
      o.gap = 0.5
      o.yaw = t < 6.95 ? -0.95 : 0.95
      o.pitch = 0.05
      face.mouth = 'o'
    } else if (t < 8.5) {
      // Has anybody seen it?
      o.gap = 1.1
      o.hu = 0.3
      o.hl = 1.2
      o.yaw = clamp(wrap(Math.PI / 2 - k.yaw), -0.8, 0.8)
      o.tilt = 0.26 * k.near
      face.mouth = 'flat'
    } else if (t < 8.9) down()
    else if (t < 9.7) {
      down()
      o.dig = 1
      o.heap = 0.7
      o.hole = 0.8
    } else {
      // An acorn! What luck.
      o.nut = 'hands'
      o.heap = t < 10.6 ? 0.25 : 0
      o.hu = t < 10.7 ? 1.4 : 0.5
      o.hf = 0.6
      o.pitch = 0.18
      if (t < 10.7) face.mouth = 'open'
      else face.glad = 1
      if (t < 10.7 && !k.air && t > 9.95) {
        if (Math.abs(t - 10.02) < DT * 0.6 || Math.abs(t - 10.4) < DT * 0.6) hop(k, 5 * k.p.build.stride)
      }
    }
  }
  return o
}

/** Glad with its whole body: two hops with its arms up, once round in the air, and a wiggle. */
function joy(k: Kin<Squirrel>, p: Squirrel) {
  const b = p.build
  const t = k.at
  const o = { cu: 0, ru: 0, tilt: 0, side: 0, wag: 0, arms: 1 }
  if (k.intent.still) return o
  // k.step counts landings.
  if (!k.air) {
    if (k.step < 3) {
      if (t > 0.16 + k.step * 0.5) hop(k, (k.step === 2 ? 17 : 10) * b.stride)
    } else if (t > 3.2) {
      k.at = 0
      k.step = 0
    }
  }
  const s = k.step
  if (k.air) {
    if (s === 2) k.yaw += (TAU / ((2 * Math.sqrt(2 * 588.6 * 17 * b.stride)) / 588.6)) * DT
    else o.tilt = (s % 2 ? -1 : 1) * 0.18
    o.cu = 1.4
    return o
  }
  if (s < 3) {
    o.cu = -2 * b.stride
    o.ru = -0.6 * b.stride
    o.arms = 0.45
    return o
  }
  // It hugs its acorn and wiggles.
  const fade = clamp((3.2 - t) * 1.6, 0, 1)
  o.arms = 0
  o.side = 1.9 * fade * Math.sin(t * 20)
  o.wag = 0.2 * fade * Math.sin(t * 20 + 0.6)
  o.tilt = 0.16 * Math.sin(t * 10)
  return o
}

interface Going {
  joyful: boolean
  hands: boolean
  feetF: number
  feetL: number
  moving: boolean
  pace: number
  fast: boolean
  stride: number
  rate: number
  dig: number
  gap: number
  ux: number
  uy: number
}

function feet(k: Kin<Squirrel>, p: Squirrel, g: Going) {
  const b = p.build
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const u = clamp(p.up.x, 0, 1)
  const calm = k.intent.still
  const duty = g.fast ? 0.3 : 0.52
  const off = g.fast ? BOUND : PATTER
  let up = 0
  for (const f of p.feet) if (f.swing && f.t >= 0) up++
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const fore = FORES[i]
    const l = SIDES[i]
    const flying = k.air
    if (fore && (g.hands || g.dig)) {
      // A hand: held to the chest, or at work on the ground.
      const own = l === p.one ? 1 : 0
      let hf = p.chestF.x + p.hf.x + p.oneF.x * own
      let hl = (p.hl.x + g.gap + p.oneL.x * own) * l
      let hu = p.chestU.x + p.hu.x + p.oneU.x * own
      if (g.dig > 0) {
        // One after the other, very fast.
        const a = k.t * 44 + (l > 0 ? Math.PI : 0)
        hf = p.spot - b.chest * 0.2 + Math.cos(a) * 2.2 * b.stride
        hl = b.chest * 0.34 * l
        hu = 0.6 + Math.max(0, Math.sin(a)) * 2.6 * b.stride
      } else if (g.dig < 0) {
        const a = Math.abs(Math.sin(k.t * 8.5))
        hf = p.spot - 0.5
        hl = b.chest * 0.3 * l
        hu = 1.6 + a * 3.4 * b.stride
      }
      hl += p.side.x
      const x = k.x + p.offX + hf * c - hl * s
      const y = k.y + p.offY + (hf * s + hl * c) * SP
      const q = calm ? 1 : g.dig ? 0.6 : 0.5
      f.x += (x - f.x) * q
      f.y += (y - f.y) * q
      f.h += (hu - f.h) * q
      f.swing = true
      f.t = -1
      continue
    }
    const hx0 = fore ? b.spine / 2 + 1 : mix(-b.spine / 2 - 0.5, b.footF + g.feetF, u)
    const wide = b.hipL * (fore ? 0.72 : mix(1, 1.2 * g.feetL, u))
    // In a bound the hind feet come down ahead of the fore feet, and outside of them.
    const [hx, hy] = home(k, p, hx0 + (g.fast && g.moving ? (fore ? 1.5 : 0) * b.stride : 0), wide * l)
    if (flying) {
      const q = clamp(k.vh / 190, -1, 1)
      const glad = g.joyful
      const reach = (glad ? 0 : fore ? mix(6, 2, (q + 1) / 2) : mix(2, -7.5, (q + 1) / 2)) * b.stride
      const lift = glad ? -0.6 * b.stride : fore ? mix(0.6, 5, clamp((q + 0.6) / 1.4, 0, 1)) * b.stride : mix(0.4, 3, clamp(1 - Math.abs(q) * 1.2, 0, 1)) * b.stride
      f.x += (hx + reach * c - f.x) * 0.4
      f.y += (hy + reach * s * SP - f.y) * 0.4
      f.h += (lift - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (f.swing && f.t === 0) {
      // Just landed.
      f.swing = false
      f.h = 0
      f.x = Math.round(f.x)
      f.y = Math.round(f.y)
    }
    if (f.swing && f.t < 0) {
      // A hand that becomes a foot again.
      f.t = 0.0001
      f.dur = g.moving ? 0.08 : 0.13
      f.lift = 0.6
      f.fx = f.x
      f.fy = f.y
      f.fh = f.h
    }
    const ph = g.moving ? (p.phase - off[i] + 1) % 1 : 0
    const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
    if (!f.swing) {
      let go = false
      if (g.moving) {
        const over = (f.x - hx) * g.ux + (f.y - hy) * g.uy
        if (ph >= duty && over < 3) {
          go = true
          f.dur = clamp((1 - ph) / g.rate, 0.05, 0.4)
          f.lift = (g.fast ? 5 : 2.6) * b.stride
        } else if (far > 13 * b.stride) {
          go = true
          f.dur = 0.08
          f.lift = 3
        }
      } else if (far > 1.6 && (up < 2 || k.p.going > 0.3)) {
        go = true
        f.dur = 0.11
        f.lift = 2.2
      }
      if (go) {
        up++
        f.swing = true
        f.t = 0.0001
        f.fx = f.x
        f.fy = f.y
        f.fh = 0
      }
    }
    if (f.swing) {
      f.t = Math.min(1, f.t + DT / f.dur)
      const left = (1 - f.t) * f.dur
      const half = g.moving ? (duty * g.stride) / 2 : 0
      const go = g.moving ? g.pace : 0
      const tx = hx + g.ux * go * left + g.ux * half
      const ty = hy + g.uy * go * left + g.uy * half
      const e = smooth(f.t)
      f.x = mix(f.fx, tx, e)
      f.y = mix(f.fy, ty, e)
      f.h = f.fh * (1 - e) + f.lift * Math.sin(Math.PI * Math.pow(f.t, 0.8))
      if (f.t >= 1) {
        f.swing = false
        f.h = 0
        f.x = Math.round(tx)
        f.y = Math.round(ty)
      }
    }
  }
}

function frames(k: Kin<Squirrel>, p: Squirrel) {
  const sy = 1 + k.squash.x
  const sx = 1 / Math.sqrt(sy)
  const yaw = snap(k.yaw + p.wag.x, TURN)
  const cf = p.chestF.x * sx
  const rf = p.rumpF.x * sx
  const cu = p.chestU.x * sy
  const ru = p.rumpU.x * sy
  const pitch = snap(Math.atan2(cu - ru, cf - rf), 0.05)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const bend = snap(p.bend.x, TURN / 2)
  const { chest, mid, rump, tail, torso } = k.frames
  const l = p.side.x
  aimFrame(mid, yaw, pitch)
  aimFrame(chest, yaw + bend, pitch)
  aimFrame(rump, yaw - bend, pitch)
  aimFrame(tail, yaw - bend)
  aimFrame(torso, yaw)
  const arc = Math.sin(bend) * 0.5
  const near = Math.cos(bend * 0.7)
  const ox = p.offX
  const oz = p.offY / SP
  const mf = (cf + rf) / 2
  setFrame(mid, ox + mf * c - l * 0.6 * s, (cu + ru) / 2, oz + mf * s + l * 0.6 * c)
  wholeFrame(mid)
  const X = mid.o[0]
  const Z = mid.o[1] * SP + mid.o[2] * Math.sqrt(1 - SP * SP)
  const half = (cf - rf) / 2
  const du = (cu - ru) / 2
  const cl = half * arc
  setFrame(chest, X + half * near * c - cl * s - l * 0.4 * s, (cu + ru) / 2 + du, Z + half * near * s + cl * c + l * 0.4 * c)
  setFrame(rump, X - half * near * c - (cl - l * 0.6) * s, (cu + ru) / 2 - du, Z - half * near * s + (cl - l * 0.6) * c)
  tail.o = rump.o
  torso.o = chest.o
}
