/**
 * Four legs: how such a body stands, walks, trots, gallops, sits, lies, curls up and plays. Only numbers differ from one
 * four-legged kin to another (`QuadBuild`).
 *
 * The spine has two ends, rump and chest, that move by themselves, so it bows, gathers and stretches. Feet that stand
 * are on whole pixels of the ground and stay there until they are lifted.
 *
 * Frames it fills: 'chest', 'mid', 'rump', 'tail' (at the rump, but always upright) and 'head'.
 */
import { DT, SP, TAU, TURN, clamp, follow, mix, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, paddle, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

export interface QuadBuild {
  /** From the middle of the rump to the middle of the chest; how big each is; how high their middles stand. */
  spine: number
  rump: number
  chest: number
  stand: number
  /** The hips from the middle of the body: the fore legs forward, the hind legs back, and how wide apart (half). */
  hipF: number
  hipR: number
  hipL: number
  /** Where the head is held, from the middle of the chest. */
  headF: number
  headU: number
  /** How long its steps are (1 for a young one), and how fast it goes before it trots and gallops, px/s. */
  stride: number
  trotAt: number
  runAt: number
  /** How high the middle of the body is over the ground when it lies. */
  low: number
  /** Where the head goes when it lies asleep, from the chest: forward (less than 0: back along its flank), out, up. */
  curl: { f: number; l: number; u: number; yaw: number }
  /** Where the head is when it grazes. */
  graze: { f: number; u: number }
}
export interface Quad {
  build: QuadBuild
  feet: Foot[]
  /** Where in its stride it is, 0 to 1, and which gait: how much of a trot and of a gallop. */
  phase: number
  trot: number
  run: number
  rumpF: S
  rumpU: S
  chestF: S
  chestU: S
  side: S
  twist: S
  /** How far the spine is curled up, radians, to its right. */
  bend: S
  curl: 1 | -1
  /** How far its head is turned as it sleeps, radians: so that its face is seen from every side. */
  turn: number
  /** Radians the trunk is turned from `yaw`, for a wiggle. */
  wag: S
  moving: number
}

/** Feet: left hind, left fore, right hind, right fore. */
export const SIDE = [-1, -1, 1, 1] as const
export const FORE = [0, 1, 0, 1] as const
/** When each comes down in one stride, and how much of the stride it stands. */
const WALK = [0, 0.22, 0.5, 0.72]
const TROT = [0, 0.5, 0.5, 0]
const RUN = [0, 0.5, 0.11, 0.61]

export const quad = (build: QuadBuild): Plan<Quad> => ({
  make(k) {
    const q: Quad = {
      build, feet: [], phase: 0, trot: 0, run: 0, rumpF: s0(-build.spine / 2), rumpU: s0(build.stand), chestF: s0(build.spine / 2),
      chestU: s0(build.stand), side: s0(), twist: s0(), bend: s0(), curl: 1, turn: build.curl.yaw, wag: s0(), moving: 0,
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = home(k, FORE[i] ? build.hipF : -build.hipR, build.hipL * SIDE[i])
      q.feet.push({ x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, t: 0, dur: 0.15, lift: 2, swing: false })
    }
    k.frames.chest = frame()
    k.frames.mid = frame()
    k.frames.rump = frame()
    k.frames.tail = frame()
    return q
  },
  step,
  feet: (k) => k.p.feet,
})

function home(k: Kin, f: number, l: number): [number, number] {
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  return [k.x + f * c - l * s, k.y + (f * s + l * c) * SP]
}

function step(k: Kin<Quad>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air

  // ---- which gait, and where in the stride ----
  const gait = speed > b.runAt * (p.run > 0.5 ? 0.9 : 1) ? 2 : speed > b.trotAt * (p.trot + p.run > 0.5 ? 0.88 : 1) ? 1 : 0
  p.run += ((gait === 2 ? 1 : 0) - p.run) * 0.13
  p.trot += ((gait === 1 ? 1 : 0) - p.trot) * 0.16
  const upDown = Math.abs(k.vy) / (speed || 1)
  // The map is not drawn flat as the body is, so on the way up or down the screen it takes shorter steps, and its feet
  // are on the ground for less of each: else its legs would be long poles that hang out under it.
  const stride = (gait === 2 ? 30 + speed * 0.19 : gait === 1 ? 20 + speed * 0.2 : 12 + speed * 0.3) * b.stride * (1 - (gait === 2 ? 0.6 : 0.5) * upDown)
  const rate = speed / stride
  const duty = (gait === 2 ? 0.3 : gait === 1 ? 0.46 : 0.64) * (1 - 0.24 * upDown)
  const off = gait === 2 ? RUN : gait === 1 ? TROT : WALK
  if (moving) p.phase = (p.phase + rate * DT) % 1
  p.moving += ((moving ? clamp(speed / 16, 0, 1) : 0) - p.moving) * 0.2

  // ---- how the body is held ----
  const ph = p.phase * TAU
  let ru = b.stand
  let cu = b.stand
  let rf = -b.spine / 2
  let cf = b.spine / 2
  let hf = b.headF
  let hl = 0
  let hu = b.headU
  let yaw = 0
  let pitch = 0
  let tilt = 0
  let side = 0
  let twist = 0
  let bend = 0
  let wag = 0
  let w = 17
  let free = 1
  // Where the feet stand: how far forward and apart.
  let ff = b.hipF
  let fr = -b.hipR
  let fl = b.hipL
  let rl = b.hipL
  let paw = 0
  const go = p.moving * (1 - k.swim)
  // Straight to us the head lies over all that is under and behind it, so there it is carried higher, and the feet are
  // lifted less: else a head would float over its shadow, with no feet.
  const front = smooth((Math.sin(k.yaw) - 0.5) / 0.35)
  if (go > 0.01 && !calm) {
    const walk = (1 - p.run - p.trot) * go
    const trot = p.trot * go
    const run = p.run * go
    // Walking: each end is lowest just after a foot of that end has come down, and it leans on that foot.
    ru += walk * -0.9 * Math.cos(2 * ph - 0.9)
    cu += walk * -0.9 * Math.cos(2 * ph - 0.9 - Math.PI)
    side += walk * 1.1 * Math.sin(ph + 0.6)
    twist += walk * 0.08 * Math.sin(ph)
    hu += walk * 1 * Math.cos(2 * ph - 0.4)
    hf += walk * 0.7 * Math.cos(2 * ph + 0.9)
    // Trotting: a spring from one pair of legs to the other. Head up.
    const up = Math.cos(2 * ph - 2.7)
    ru += trot * (1.7 * up + 0.5)
    cu += trot * (1.7 * up + 0.9)
    hu += trot * (0.8 - 1.1 * Math.cos(2 * ph - 1.9))
    twist += trot * 0.05 * Math.sin(ph)
    // Galloping: thrown up from behind, long in the air, caught in front, gathered.
    const nose = Math.sin(ph - 0.5)
    const long = Math.cos(ph - TAU * 0.45)
    const high = 0.5 + 0.5 * Math.cos(2 * (ph - TAU * 0.45))
    ru += run * (-2.8 * nose + 3.4 * high - 1.4) * b.stride
    cu += run * (2.8 * nose + 3.4 * high - 1.4) * b.stride
    rf -= run * 1.9 * long * b.stride
    cf += run * 1.9 * long * b.stride
    hf += run * (2.2 + 1.2 * long)
    hu += run * (-2 - 1.6 * nose)
    pitch += run * (-0.06 + 0.14 * nose)
    hf -= front * run * (2.6 + 1.2 * long) * b.stride
    hu += front * (run * (3.4 + 1.6 * nose) + trot * 0.8 + walk * 0.6)
    cu += front * run * 1.6 * b.stride
    w = mix(w, 32, Math.max(run, trot))
  } else if (act === 'stand' && !calm) {
    // Standing is never quite still: now and then its weight goes over to the other side.
    side = 0.7 * Math.sin(k.t * 0.7 + k.seed)
  }

  const r = b.chest
  switch (act) {
    case 'sit':
      ru = b.rump * 0.82
      rf = -b.spine / 2 + 1
      cu = b.stand + r * 0.42
      cf = b.spine / 2 - b.spine * 0.3
      hf = b.headF * 0.86
      hu = b.headU + 0.5
      // The hind feet come out before the haunches, and lie at their sides.
      ff = b.hipF - 0.5
      fr = Math.min(rf + b.rump * 0.86, ff - 1.8)
      rl = Math.max(b.hipL * 1.45, b.rump * 0.92)
      w = 12
      break
    case 'lie':
      ru = b.low
      cu = b.low + 0.6
      hu = b.headU + 0.5
      ff = b.hipF + 3.5
      fr = -b.hipR + 4
      fl = b.hipL * 0.9
      rl = b.hipL * 1.5
      w = 9
      break
    case 'sleep': {
      if (at < 0.05) {
        const to = wrap(Math.PI / 2 + 0.3 * k.near - k.bed)
        p.curl = to < 0 ? -1 : 1
        p.turn = clamp(Math.abs(to), 0.95, b.curl.yaw)
      }
      const c = p.curl
      const whole = (p.turn - 0.95) / (b.curl.yaw - 0.95)
      ru = b.low - 0.4
      cu = b.low - 0.4
      const down = smooth((at - 0.35) / 0.9)
      // It lies side on: the head beside the shoulder, so that its back and haunch are seen behind it.
      hf = mix(b.headF, mix(b.headF * 0.55, b.curl.f, whole * 0.5), down)
      hl = b.curl.l * mix(0.75, 0.86, whole) * c * down
      hu = mix(b.headU, b.curl.u, down) + (calm ? 0 : k.chest * 0.4)
      yaw = p.turn * c * down
      bend = 0.62 * c * down
      ff = b.hipF + 1
      fr = -b.hipR + 4
      fl = b.hipL * 0.8
      rl = b.hipL * 1.3
      free = 0
      w = 7
      break
    }
    case 'crouch':
      ru = b.stand - 2.6 * b.stride
      cu = b.stand - 3.4 * b.stride
      hu = b.headU - 1.4
      hf = b.headF + 1
      pitch = 0.1
      break
    case 'glad':
      ;[ru, cu, hu, pitch, tilt, side, wag, yaw] = play(k, p, ru, cu, hu)
      w = 24
      free = 0.4
      break
    case 'ask': {
      // Its head on one side, then on the other, and a fore foot off the ground.
      const s = Math.floor(at / 1.5) % 2 ? -1 : 1
      tilt = 0.27 * s
      hu += 0.8
      pitch = 0.1
      paw = at % 3 < 2.2 && at > 0.25 ? 1 : 0
      cu += paw * 0.7
      side = paw * -0.9 * k.near
      break
    }
    case 'shake': {
      const go = Math.max(0, 1 - at / 1.25) * (calm ? 0 : 1)
      const o = Math.sin(at * 46)
      twist = 0.26 * go * o
      side = 1.5 * go * Math.sin(at * 46 - 1.2)
      tilt = 0.4 * go * Math.sin(at * 46 + 1)
      cu -= 0.8 * go
      hu -= 1.2 * go
      w = 44
      if (go > 0.15) k.face.open = 0
      break
    }
    case 'eat': {
      // Down to the grass, a few bites, up to chew, and down again.
      const c = at % 4.6
      const up = c > 3.2 ? 1 : 0
      const bite = !up && at > 0.5 && !calm ? Math.sin(at * 13) : 0
      hf = up ? b.headF + 0.6 : b.graze.f + bite * 0.5
      hu = up ? b.headU - 1 : b.graze.u + bite * 0.6
      pitch = up ? 0.05 : -0.5
      cu -= up ? 0.4 : 1.6
      ff += up ? 0 : 2
      free = 0.25
      k.face.mouth = (up || bite > 0) && !calm && Math.sin(at * 11) > 0 ? 'chew' : 'smile'
      w = 10
      break
    }
    case 'sniff':
      hf = mix(b.headF, b.graze.f, 0.72)
      hu = mix(b.headU, b.graze.u, 0.72) + (calm ? 0 : 0.8 * Math.max(0, Math.sin(at * 15)) * (at % 1.6 < 0.9 ? 1 : 0))
      pitch = -0.32
      cu -= 1
      free = 0.4
      break
    case 'listen':
      hu += 1.6
      hf -= 0.5
      tilt = 0.12 * (Math.floor(at / 2.4) % 2 ? -1 : 1)
      cu += 0.5
      side = 0
      break
    case 'stretch': {
      // First bowing, with its rump high, then up on its toes and long.
      const one = at % 3.4 < 1.8
      if (one) {
        cu = b.chest * 0.95
        ru = b.stand + 1.6
        hu = b.headU * 0.55
        hf = b.headF + 1.5
        pitch = 0.28
        ff += b.stride * 7
      } else {
        cu += 1.6
        rf -= 1.4
        hu += 1.4
        hf += 1.6
        pitch = 0.3
        fr -= b.stride * 3.5
      }
      k.face.open = 0
      w = 9
      break
    }
    case 'hold':
      cu += 1.1
      hu += 1.4
      hf -= 0.4
      pitch = 0.06
      side = 0
      break
  }
  if (k.air) {
    // Up with its chest first, down with its fore feet first.
    const q = clamp(k.vh / 190, -1, 1)
    cu += 2.2 * q * b.stride
    ru -= 1.8 * q * b.stride
    hu += -1.2 * q
    pitch += 0.14 * q
    w = 24
  }
  if (k.swim > 0.02 && !k.air) {
    // Long and flat in the water with the chin up. Each pull of a pair of legs lifts it a little.
    const s = k.swim
    const on = clamp(speed / 40, 0, 1)
    const pull = calm ? 0 : Math.cos(k.stroke * TAU * 2)
    ru += s * (-1.6 * on * b.stride + 0.35 * pull)
    cu += s * (0.4 * on - 0.35 * pull)
    hu += s * (1.1 + 0.5 * on)
    hf += s * 0.8 * on
    pitch += s * 0.16
    twist += s * (calm ? 0 : 0.05 * Math.sin(k.stroke * TAU))
  }
  if (!calm) hu += k.chest * 0.45 * (1 - p.run)
  // Its weight goes back as it pushes off, and forward as it stops.
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!k.air && !calm) {
    cu += along * 1.5
    ru -= along * 1.5
    hf -= along * 2
  }
  const z = calm ? 1 : 0.62
  follow(p.rumpU, ru, w, z)
  follow(p.chestU, cu, w, z)
  follow(p.rumpF, rf, w, 0.75)
  follow(p.chestF, cf, w, 0.75)
  follow(p.side, side, Math.max(26, w), 0.75)
  follow(p.twist, twist, Math.max(20, w), 0.75)
  follow(p.bend, bend, 7, 0.9)
  follow(p.wag, wag, 20, 0.7)
  aim.f = hf
  aim.l = hl
  aim.u = hu
  aim.yaw = yaw
  aim.pitch = pitch
  aim.roll = tilt
  aim.w = Math.max(8, w * 0.85)
  aim.free = free

  stepFeet(k, p, { ff, fr, fl, rl, moving, gait, stride, rate, duty, off, paw, low: 1 - 0.6 * front })
  frames(k, p)
}

/** Glad with its whole body: a bow, two bounces that swing its tail end, one turn in the air, and a wiggle. */
function play(k: Kin<Quad>, p: Quad, ru: number, cu: number, hu: number): [number, number, number, number, number, number, number, number] {
  const b = p.build
  const calm = k.intent.still
  const t = k.at
  if (calm) return [ru, cu + 0.8, hu + 1, 0.12, 0, 0, 0, 0]
  // k.step counts landings.
  if (!k.air) {
    if (k.step < 3) {
      if (t > 0.18 + k.step * 0.56) hop(k, (k.step === 2 ? 15 : 9) * b.stride)
    } else if (t > 3.4) {
      k.at = 0
      k.step = 0
    }
  }
  const s = k.step
  if (k.air && s === 2) {
    // Once round. It lands as it left.
    const all = (2 * Math.sqrt(2 * 588.6 * 15 * b.stride)) / 588.6
    k.yaw += (TAU / all) * DT
    return [ru + 1, cu + 1, hu + 0.6, 0.2, 0, 0, 0, 0]
  }
  if (s < 3) {
    const kick = k.air ? 1 : 0
    // A buck: its hind end goes up as it comes down.
    return [ru + kick * (3.2 * b.stride) - (k.air ? 0 : 1.6), cu - (k.air ? 0.5 : 1.6), hu - 0.4, 0.16 - kick * 0.1, (s % 2 ? -1 : 1) * 0.2, 0, (s % 2 ? -1 : 1) * 0.3 * kick, 0]
  }
  const fade = clamp((3.4 - t) * 1.4, 0, 1)
  return [ru, cu - 0.6 * fade, hu, 0.14, 0.16 * Math.sin(t * 9), 1.8 * fade * Math.sin(t * 21), 0.16 * fade * Math.sin(t * 21), 0]
}

interface Going {
  ff: number
  fr: number
  fl: number
  rl: number
  moving: boolean
  gait: number
  stride: number
  rate: number
  duty: number
  off: readonly number[]
  paw: number
  /** So much of its lift a foot has. */
  low: number
}

function stepFeet(k: Kin<Quad>, p: Quad, g: Going) {
  const b = p.build
  const { speed } = k
  let up = 0
  for (const f of p.feet) if (f.swing) up++
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  const low = k.act === 'lie' || k.act === 'sleep'
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const fore = FORE[i]
    const [hx, hy] = home(k, fore ? g.ff : g.fr, (fore ? g.fl : g.rl) * SIDE[i])
    if (k.air) {
      // Hind feet trail as it leaves the ground and swing under it to land; fore feet tuck, then reach.
      const q = clamp(k.vh / 190, -1, 1)
      const c = Math.cos(k.yaw)
      const s = Math.sin(k.yaw) * SP
      const reach = (fore ? mix(4.5, -1.5, (q + 1) / 2) : mix(1.5, -6, (q + 1) / 2)) * b.stride
      const lift = fore ? mix(0.4, 4.5, clamp((q + 0.6) / 1.4, 0, 1)) : mix(0.4, 3, clamp(1 - Math.abs(q) * 1.2, 0, 1))
      f.x += (hx + reach * c - f.x) * 0.4
      f.y += (hy + reach * s - f.y) * 0.4
      f.h += (lift - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (k.swim > 0.5) {
      paddle(k, f, i, hx, hy, (fore ? 5.4 : 4.6) * b.stride, (fore ? 5.6 : 4.4) * b.stride)
      continue
    }
    if (f.swing && f.t === 0 && f.h > 0) {
      // It has just come down: the feet that were in the air stand where they are.
      f.swing = false
      f.h = 0
      f.x = Math.round(f.x)
      f.y = Math.round(f.y)
    }
    const raised = g.paw > 0 && i === (k.near > 0 ? 3 : 1)
    if (raised) {
      // The paw it asks with.
      const c = Math.cos(k.yaw)
      const s = Math.sin(k.yaw) * SP
      f.x += (hx + 5 * b.stride * c - f.x) * 0.2
      f.y += (hy + 5 * b.stride * s - f.y) * 0.2
      f.h += ((6.5 + (k.intent.still ? 0 : Math.sin(k.at * 9) * 0.8)) * b.stride - f.h) * 0.2
      f.swing = true
      f.t = 0.5
      f.fx = f.x
      f.fy = f.y
      f.dur = 0.16
      f.lift = f.h
      continue
    }
    const ph = g.moving ? (p.phase - g.off[i] + 1) % 1 : 0
    const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
    if (!f.swing) {
      let go = false
      if (g.moving) {
        const over = (f.x - hx) * ux + (f.y - hy) * uy
        if (ph >= g.duty && over < 4) {
          go = true
          f.dur = Math.max(0.06, (1 - ph) / g.rate)
          f.lift = (g.gait === 2 ? 6 : g.gait === 1 ? 4.6 : 3.4) * b.stride * g.low
        } else if (far > 15 * b.stride) {
          go = true
          f.dur = 0.09
          f.lift = 3
        }
      } else if (far > (low ? 0.9 : 1.6) && up < 2 && !(up === 1 && !p.feet[3 - i].swing && far < 6)) {
        go = true
        f.dur = 0.13
        f.lift = 2.4
      }
      if (go) {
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
      const half = g.moving ? (g.duty * g.stride) / 2 : 0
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

/** Rump, middle and chest as they are drawn: turned in steps of 15 degrees, the middle on a whole pixel. */
function frames(k: Kin<Quad>, p: Quad) {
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
  const tw = snap(p.twist.x, 0.04)
  const { chest, mid, rump, tail } = k.frames
  const l = p.side.x
  aimFrame(mid, yaw, pitch, tw * 0.3)
  aimFrame(chest, yaw + bend, pitch, tw)
  aimFrame(rump, yaw - bend, pitch, -tw)
  // A curled spine is an arc: both ends come round to the side it curls to, and nearer to each other.
  const arc = Math.sin(bend) * 0.5
  const near = Math.cos(bend * 0.7)
  setFrame(mid, ((cf + rf) / 2) * c - l * 0.6 * s, (cu + ru) / 2, ((cf + rf) / 2) * s + l * 0.6 * c)
  // The ends go on smoothly: a thread may hang from one of them.
  const deep = mid.o[2]
  wholeFrame(mid)
  const ox = mid.o[0]
  const oz = mid.o[1] * SP + deep * Math.sqrt(1 - SP * SP)
  const half = (cf - rf) / 2
  const du = (cu - ru) / 2
  const cl = half * arc
  setFrame(chest, ox + half * near * c - cl * s, (cu + ru) / 2 + du, oz + half * near * s + cl * c)
  setFrame(rump, ox - half * near * c - (cl + l * 0.4) * s, (cu + ru) / 2 - du, oz - half * near * s + (cl + l * 0.4) * c)
  // A tail is held by muscles: it goes with the rump but does not tip over with it.
  aimFrame(tail, yaw - bend, 0, 0)
  tail.o = rump.o
}
