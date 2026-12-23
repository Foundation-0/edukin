/**
 * Four short legs under a heavy shell: how such a body waddles, trundles, sits by simply stopping, digs, and pulls in.
 *
 * The shell is one stiff thing that hangs on its legs by a soft spring. Each foot that comes down makes it settle a
 * little, and when the body stops the shell goes on rocking for a moment. Feet that stand are on whole pixels of the
 * ground and stay there until they are lifted.
 *
 * Frames it fills: 'shell' (the middle of its rim, tilted with it), 'chest' (under its front rim, upright), 'head'.
 */
import { DT, SP, TAU, TURN, clamp, follow, mix, ramp01, s0, smooth, snap, type S } from '../math'
import { aimFrame, frame, hop, paddle, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

export interface ShellBuild {
  /** How high the rim is over the ground as it stands, sits, lies; and how high at a run. */
  rise: number
  sit: number
  lie: number
  run: number
  /** The feet from the middle, forward and aside (half). */
  hipF: number
  hipL: number
  /** The chest from the middle, forward. */
  chest: number
  /** Where the head is held, from the chest. And where it is when it is pulled in. */
  headF: number
  headU: number
  inF: number
  inU: number
  /** Where it is asleep: its chin on the ground, its brow under the rim. */
  napF: number
  napU: number
  /** The head with its nose on the ground. */
  digF: number
  digU: number
  stride: number
  trotAt: number
  /** Seconds it stands about before it plays its joke. */
  bored: number
}
export interface Shell {
  build: ShellBuild
  feet: Foot[]
  phase: number
  run: number
  moving: number
  rise: S
  bob: S
  pitch: S
  roll: S
  side: S
  /** How far head and legs are pulled in, 0 out to 1. */
  tuck: S
  /** How far it has gone to sleep, 0 to 1: then the head is not pulled in all the way. */
  nap: S
  /** How far its shell opens along the crack, 0 to 1: only when it is very glad. */
  gape: number
  /** Seconds it has stood with nothing to do, and where in its joke it is (0: not in it). */
  idle: number
  joke: number
  /** The heading at which a spin on its belly began, and how far round it is. */
  from: number
  spin: number
  wasAir: boolean
  /** How strongly it came down in this step: 0 not. A sneeze is 2 or more. */
  thump: number
  /** Which paw digs, -1 left, 1 right, 0 none; for the clods. */
  digs: number
  /** Its ears: 0 up, 1 laid back. */
  ears: S
  /** How far its tail wags, radians. */
  wag: number
}

/** Feet: left hind, left fore, right hind, right fore. */
export const SIDES = [-1, -1, 1, 1] as const
export const FORES = [0, 1, 0, 1] as const
/** Waddling, both legs of one side go nearly together, so it rolls from side to side. Running, the crossed pairs do. */
const WADDLE = [0, 0.16, 0.5, 0.66]
const TRUNDLE = [0, 0.5, 0.5, 0]

/** The joke, seconds: it looks round, drops, is a rock, peeps out, is a rock again, sneezes, is found out. */
const J = { drop: 1.3, peep: 3.7, in: 5.3, tickle: 6.4, sneeze: 7.1, laugh: 8, end: 9.6 }

export const shell = (build: ShellBuild): Plan<Shell> => ({
  make(k) {
    const p: Shell = {
      build, feet: [], phase: 0, run: 0, moving: 0, rise: s0(build.rise), bob: s0(), pitch: s0(), roll: s0(), side: s0(), tuck: s0(), nap: s0(), gape: 0,
      idle: 0, joke: 0, from: k.yaw, spin: 0, wasAir: false, thump: 0, digs: 0, ears: s0(), wag: 0,
    }
    for (let i = 0; i < 4; i++) {
      const [x, y] = home(k, build.hipF * (FORES[i] ? 1 : -1), build.hipL * SIDES[i])
      p.feet.push({ x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, t: 0, dur: 0.15, lift: 2, swing: false })
    }
    k.frames.shell = frame()
    k.frames.chest = frame()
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

function step(k: Kin<Shell>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air
  p.thump = 0
  p.digs = 0
  p.gape = 0

  // ---- gait ----
  const fast = speed > b.trotAt * (p.run > 0.5 ? 0.88 : 1)
  p.run += ((fast ? 1 : 0) - p.run) * 0.13
  p.moving += ((moving ? clamp(speed / 16, 0, 1) : 0) - p.moving) * 0.2
  const upDown = Math.abs(k.vy) / (speed || 1)
  const stride = (fast ? 15 + speed * 0.15 : 9 + speed * 0.3) * b.stride * (1 - 0.5 * upDown)
  const rate = speed / stride
  const duty = (fast ? 0.44 : 0.66) * (1 - 0.22 * upDown)
  const off = fast ? TRUNDLE : WADDLE
  if (moving) p.phase = (p.phase + rate * DT) % 1
  const ph = p.phase * TAU
  const walk = (1 - p.run) * p.moving
  const run = p.run * p.moving

  // ---- how it is held ----
  let rise = b.rise
  let pitch = 0
  let roll = 0
  let side = 0
  let tuck = 0
  let hf = b.headF
  let hu = b.headU
  let yaw = 0
  let nose = 0
  let tilt = 0
  let w = 13
  let quick = 15
  let free = 1
  let ears = 0
  let paw = 0
  // Both front feet off the ground, and how high, px.
  let up = 0
  // Where the feet stand.
  let ff = b.hipF
  let fr = -b.hipF
  let fl = b.hipL
  let rl = b.hipL
  p.wag = 0

  if (!calm && p.moving > 0.01) {
    // It rolls over the two feet that stand, and its head goes the other way, to keep level.
    roll += walk * 0.13 * Math.sin(ph + 0.9)
    side += walk * 1.5 * Math.sin(ph + 0.9)
    rise += walk * 0.7 * Math.cos(2 * ph + 0.6)
    tilt -= walk * 0.09 * Math.sin(ph + 0.5)
    hu += walk * 0.9 * Math.cos(2 * ph - 0.7)
    hf += walk * 0.7 * Math.sin(2 * ph)
    // At a run it is low and quite level, like a tray that is carried, and only its legs whirl.
    rise += run * (b.run - b.rise + 0.5 * Math.cos(2 * ph))
    roll += run * 0.03 * Math.sin(ph)
    pitch -= run * 0.05
    hf += run * 1.8
    hu -= run * (1.2 + 0.4 * Math.cos(2 * ph))
    ears = run
    p.wag = run * 0.3 * Math.sin(ph)
  }

  // ---- its joke, when it stands about ----
  const bored = act === 'stand' && !moving && (!k.air || p.joke > J.sneeze) && !calm && (k.intent.mood ?? 'open') === 'open'
  if (!bored) p.idle = p.joke = 0
  else {
    p.idle += DT
    if (p.idle > b.bored) {
      p.joke = 1e-6
      p.idle = -26
    }
    if (p.joke > 0) p.joke += DT
    // Left to itself it soon turns its flank to the light and to you: there its beds can be read.
    if (typeof k.intent.facing !== 'number' && p.joke === 0 && Math.abs(p.idle) > 3) {
      const to = k.near > 0 ? 0.4 : Math.PI - 0.4
      const off = Math.atan2(Math.sin(to - k.yaw), Math.cos(to - k.yaw))
      if (Math.abs(off) > 0.05) k.yaw += clamp(off, -1, 1) * 0.9 * DT
    }
    if (p.joke > J.end) p.joke = 0
  }
  const j = p.joke

  switch (act) {
    case 'sit':
      // It simply stops, and its back end finds the ground.
      rise = b.sit + b.chest * 0.2
      pitch = 0.4
      hf = b.headF * 0.9
      hu = b.headU + 0.4
      fr = -b.hipF * 0.3
      rl = b.hipL * 1.25
      ff = b.hipF * 0.96
      w = 10
      break
    case 'lie':
      rise = b.lie
      hu = b.headU - b.rise * 0.2
      hf = b.headF + 1
      ff = b.hipF * 1.35
      fl = b.hipL * 0.95
      fr = -b.hipF * 1.15
      rl = b.hipL * 1.15
      w = 9
      break
    case 'sleep': {
      // First it lies down, then its legs go in, and there is a rock. Its chin rests on the ground under the front rim,
      // and with every breath the whole shell goes up a little, like the lid of a pot.
      const down = ramp01(at, 0.1, 0.5)
      tuck = ramp01(at, 0.5, 1)
      rise = mix(b.lie, 0, tuck) * down + b.rise * (1 - down)
      if (tuck > 0.95) rise += calm ? 0.4 : 0.7 + 0.8 * k.chest
      free = 0
      w = 11
      break
    }
    case 'crouch':
      rise = b.rise * 0.55
      hu -= 1.5
      nose = 0.12
      ears = 0.7
      break
    case 'glad': {
      const g = at % 5.4
      free = 0.4
      p.wag = 0.7 * Math.sin(at * 19)
      if (calm) {
        // Without motion it only stands there, proud, with its shell open.
        hu += 1
        nose = 0.12
        p.gape = 1
        p.wag = 0
      } else if (g < 1.5) {
        // It rears up with both paws in the air, and stamps. Twice, and the second time the ground feels it.
        const one = g % 0.75
        const big = g < 0.75 ? 0.75 : 1
        w = 20
        quick = 22
        if (one < 0.46) {
          pitch = 0.62 * big
          rise = b.rise * 0.9 + b.chest * 0.5 * big
          up = (b.chest * 0.62 + 3 * b.stride) * big
          nose = 0.2
          hu += 1
        } else {
          pitch = -0.06
          rise = b.rise * 0.72
          nose = -0.12
          w = 34
          if (one - DT < 0.6 && one >= 0.6) {
            p.thump = 1
            p.bob.v -= 34 * big
            p.roll.v += 1.6 * k.near
            if (g > 0.75) hop(k, 2.6)
          }
        }
      } else if (g < 3.1) {
        // Then it shows what it has in there. It turns its flank to you, and the crack opens.
        const t = g - 1.5
        if (t < DT * 1.5) p.from = k.yaw
        const to = k.near > 0 ? 0.26 : Math.PI - 0.26
        const off = Math.atan2(Math.sin(to - p.from), Math.cos(to - p.from))
        k.yaw = p.from + off * smooth(t / 0.3)
        k.vyaw = 0
        p.gape = t > 0.2 && t < 1.4 ? 1 : 0
        nose = 0.24
        hu += 1.2
        tilt = 0.1 * Math.sin(t * 9)
        rise = b.rise + 1
      } else if (g < 4.7) {
        // It drops on its belly and spins like a top.
        const t = (g - 3.1) / 1.6
        if (g - DT < 3.1) {
          p.from = k.yaw
          p.spin = 0
          p.thump = 1
        }
        rise = 1.2
        w = 24
        tuck = 0.3
        const go = clamp((t - 0.06) / 0.8, 0, 1)
        const was = p.spin
        p.spin = 2 * TAU * (1 - (1 - go) * (1 - go))
        k.yaw = p.from + p.spin
        k.vyaw = 0
        yaw = ((p.spin - was) / DT) * 0.11
        nose = 0.15
      } else {
        nose = 0.12
        hu += 0.8
        tilt = 0.16 * Math.sin(g * 9)
        roll = 0.07 * Math.sin(g * 18)
      }
      break
    }
    case 'ask': {
      const s = Math.floor(at / 1.5) % 2 ? -1 : 1
      tilt = 0.28 * s
      hu += 0.9
      nose = 0.1
      paw = at % 3 < 2.2 && at > 0.25 ? 1 : 0
      roll = paw * 0.05 * k.near
      break
    }
    case 'shake': {
      // Its head and fur shake at once. The shell is heavy: it comes late, and rattles.
      const go = Math.max(0, 1 - at / 1.1) * (calm ? 0 : 1)
      const late = ramp01(at, 0.15, 0.4) * Math.max(0, 1 - at / 1.7) * (calm ? 0 : 1)
      tilt = 0.4 * go * Math.sin(at * 44)
      yaw = 0.3 * go * Math.sin(at * 44 + 1)
      roll = 0.22 * late * Math.sin(at * 34)
      side = 1.4 * late * Math.sin(at * 34 - 1)
      hu -= go
      w = 34
      quick = 34
      if (go > 0.15) k.face.open = 0
      break
    }
    case 'eat': {
      // Dig, dig, dig; nose in the hole; up to chew.
      const c = at % 4.2
      const digging = c > 0.4 && c < 2
      const up = c > 3
      hf = up ? b.headF : b.digF
      hu = up ? b.headU - 0.6 : b.digU + (digging ? 1.2 : 0) + (calm ? 0 : 0.5 * Math.sin(at * 14))
      nose = up ? 0.05 : -0.42
      pitch = up ? 0 : -0.07
      free = 0.2
      if (digging && !calm) {
        const s = Math.sin(at * 17)
        p.digs = s > 0 ? 1 : -1
        roll = 0.05 * s
      }
      k.face.mouth = c > 2 && !calm && Math.sin(at * 11) > 0 ? 'chew' : 'smile'
      break
    }
    case 'sniff':
      hf = mix(b.headF, b.digF, 0.9)
      hu = mix(b.headU, b.digU, 0.8) + (calm ? 0 : 0.8 * Math.max(0, Math.sin(at * 15)) * (at % 1.6 < 0.9 ? 1 : 0))
      yaw = calm ? 0 : 0.3 * Math.sin(at * 1.7)
      nose = -0.3
      pitch = -0.05
      free = 0.3
      break
    case 'listen':
      // Its ear to the ground: rock carries a sound farther than air does.
      hu = b.digU + b.rise * 0.1
      hf = b.headF * 1.12
      tilt = 0.42 * k.near
      pitch = -0.1
      rise = b.rise * 0.86
      ears = -0.4
      break
    case 'stretch': {
      // It turns out to have legs. First up on the tips of all four, then long in the neck.
      const up = at % 3.6 < 2.1
      rise = up ? b.rise * 1.62 : b.rise * 0.8
      hu += up ? 1.5 : 0.4
      hf += up ? -0.5 : 3
      nose = up ? 0.3 : 0.12
      if (!calm && up) roll = 0.02 * Math.sin(at * 40)
      k.face.open = 0
      w = 8
      break
    }
    case 'hold':
      // Up on its haunches, both paws before its belly, to show itself.
      rise = b.rise * 0.8 + b.chest * 0.42
      pitch = 0.5
      up = b.chest * 0.5 + 2.4 * b.stride
      hf = b.headF * 0.9
      fr = -b.hipF * 0.5
      rl = b.hipL * 1.15
      nose = 0.04
      w = 11
      break
  }

  if (j > 0) {
    free = 0
    if (j < J.drop) {
      // Is anybody looking?
      yaw = j < 0.62 ? -0.7 : 0.7
      k.face.mouth = 'flat'
    } else if (j < J.peep) {
      tuck = 1
      rise = 0
      w = 26
      if (j - DT < J.drop) p.thump = 0.01
    } else if (j < J.in) {
      // The shell goes up like a lid, and two eyes look out.
      tuck = 0.4
      rise = b.rise * 0.6
      hu -= b.rise * 0.6
      yaw = j < J.peep + 0.75 ? -0.55 : j < J.peep + 1.2 ? 0.55 : 0
    } else if (j < J.tickle) {
      tuck = 1
      rise = 0
      w = 20
    } else if (j < J.sneeze) {
      // It comes, it comes.
      tuck = 1
      rise = 1.6 * ramp01(j, J.tickle, J.sneeze - 0.1) + (Math.sin(j * 40) > 0 ? 0.6 : 0)
      w = 20
    } else {
      if (j - DT < J.sneeze) {
        p.thump = 2
        hop(k, 5)
        p.tuck.x = 0.2
        p.tuck.v = -4
      }
      k.face.mouth = 'o'
      hu += 1.2
      if (j > J.laugh) {
        k.face.glad = 1
        k.face.mouth = 'open'
        tilt = 0.18 * Math.sin((j - J.laugh) * 8)
        p.wag = 0.7 * Math.sin(j * 19)
      }
    }
  }

  if (k.air) {
    // It leaves the ground as a stone does: hardly, and all at once.
    hu += clamp(-k.vh / 160, -1, 1) * 1.2
    ears = clamp(-k.vh / 160, -1, 1)
    w = 24
  }
  if (p.wasAir && !k.air) {
    p.thump = Math.max(p.thump, 1)
    p.bob.v -= 46
  }
  p.wasAir = k.air
  if (k.swim > 0.02 && !k.air) {
    // Its chin out of the water, and it rocks with each pull of its legs.
    hu += k.swim * 1.6 * (1 - tuck)
    nose += k.swim * 0.12
    if (!calm) pitch += k.swim * 0.035 * Math.cos(k.stroke * TAU * 2)
  }
  if (!calm) hu += k.chest * 0.4 * (1 - p.run) * (1 - tuck)
  // The weight of the shell goes on when the feet stop.
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!calm && !k.air) pitch += along * 0.12

  const z = calm ? 1 : 0.6
  follow(p.rise, rise, w, tuck > 0.5 || calm ? 1 : z)
  follow(p.pitch, pitch, Math.max(11, w * 0.8), calm ? 1 : 0.42)
  follow(p.roll, roll, Math.max(15, w), calm ? 1 : 0.4)
  follow(p.side, side, Math.max(20, w), calm ? 1 : 0.6)
  follow(p.tuck, tuck, 17, 1)
  follow(p.nap, act === 'sleep' ? 1 : 0, 14, 1)
  follow(p.bob, 0, 21, calm ? 1 : 0.32)
  p.bob.x = clamp(p.bob.x, -2, 1.6)
  follow(p.ears, ears, 18, calm ? 1 : 0.45)

  const t = clamp(p.tuck.x, 0, 1)
  const nap = clamp(p.nap.x, 0, 1)
  aim.f = mix(hf, mix(b.inF, b.napF, nap), t)
  aim.l = 0
  // Asleep its chin stays on the ground while the shell goes up and down.
  aim.u = mix(hu, mix(b.inU - (j >= J.peep && j < J.in ? b.rise * 0.6 : 0), b.napU - p.rise.x, nap), smooth(t * 1.6))
  aim.yaw = yaw
  aim.pitch = nose * (1 - t)
  aim.roll = tilt * (1 - t)
  aim.w = quick
  aim.free = free * (1 - t)

  frames(k, p)
  stepFeet(k, p, { ff, fr, fl, rl, moving, fast, stride, rate, duty, off, paw, up, t })
}

interface Going {
  ff: number
  fr: number
  fl: number
  rl: number
  moving: boolean
  fast: boolean
  stride: number
  rate: number
  duty: number
  off: readonly number[]
  paw: number
  up: number
  t: number
}

function stepFeet(k: Kin<Shell>, p: Shell, g: Going) {
  const b = p.build
  const { speed } = k
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw) * SP
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  let up = 0
  for (const f of p.feet) if (f.swing) up++
  for (let i = 0; i < 4; i++) {
    const f = p.feet[i]
    const fore = FORES[i]
    const [hx, hy] = home(k, fore ? g.ff : g.fr, (fore ? g.fl : g.rl) * SIDES[i])
    if (k.air || g.t > 0.24) {
      // Legs drawn in under the shell, or dangling as it leaves the ground.
      const q = k.air ? 0.12 : smooth((g.t - 0.2) * 2)
      f.x += (mix(hx, k.x, q * 0.6) - f.x) * 0.4
      f.y += (mix(hy, k.y, q * 0.6) - f.y) * 0.4
      f.h += ((k.air ? 0.4 : 0) - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (k.swim > 0.5) {
      paddle(k, f, i, hx, hy, (fore ? 4.6 : 3.8) * b.stride, (fore ? 3.4 : 2.8) * b.stride)
      continue
    }
    if (f.swing && f.t === 0) {
      // Out again, or down again.
      if (Math.hypot(f.x - hx, f.y - hy) > 2.5) {
        f.t = 0.0001
        f.dur = 0.12
        f.lift = 1.5
        f.fx = f.x
        f.fy = f.y
      } else {
        f.swing = false
        f.h = 0
        f.x = Math.round(f.x)
        f.y = Math.round(f.y)
      }
    }
    const digs = fore && p.digs !== 0
    const rears = fore && g.up > 0
    const asks = g.paw > 0 && i === (k.near > 0 ? 3 : 1)
    if (digs || asks || rears) {
      const w = digs ? k.at * 17 + (SIDES[i] > 0 ? 0 : Math.PI) : 0
      const to = digs ? 3 + 3 * Math.cos(w) : rears ? 1.5 : 3.5
      const high = digs ? Math.max(0, 2.6 * Math.sin(w)) : rears ? g.up / b.stride + (k.intent.still ? 0 : Math.sin(k.at * 13 + i) * 0.8) : 4.5 + (k.intent.still ? 0 : Math.sin(k.at * 9) * 0.8)
      f.x += (hx + to * b.stride * c - f.x) * 0.45
      f.y += (hy + to * b.stride * s - f.y) * 0.45
      f.h += (high * b.stride - f.h) * 0.45
      f.swing = true
      f.t = 0.5
      f.fx = f.x
      f.fy = f.y
      f.dur = 0.14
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
          f.dur = Math.max(0.05, (1 - ph) / g.rate)
          f.lift = (g.fast ? 3.4 : 2.8) * b.stride
        } else if (far > 13 * b.stride) {
          go = true
          f.dur = 0.08
          f.lift = 2.5
        }
      } else if (far > 1.6 && up < 2 && !(up === 1 && !p.feet[3 - i].swing && far < 6)) {
        go = true
        f.dur = 0.13
        f.lift = 2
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
      f.h = f.lift * Math.sin(Math.PI * Math.pow(f.t, 0.7))
      if (f.t >= 1) {
        f.swing = false
        f.h = 0
        f.x = Math.round(tx)
        f.y = Math.round(ty)
        // Put down flat, and the shell settles on it.
        if (g.moving && !k.intent.still) p.bob.v -= g.fast ? 5 : 12
      }
    }
  }
}

function frames(k: Kin<Shell>, p: Shell) {
  const b = p.build
  const yaw = snap(k.yaw, TURN)
  const pitch = snap(p.pitch.x, 0.05)
  const roll = snap(p.roll.x, 0.05)
  const { shell, chest } = k.frames
  const l = p.side.x
  const u = Math.max(0, p.rise.x * (1 + k.squash.x) + p.bob.x)
  aimFrame(shell, yaw, pitch, roll)
  setFrame(shell, -l * Math.sin(yaw), u, l * Math.cos(yaw))
  wholeFrame(shell)
  aimFrame(chest, yaw, 0, 0)
  setFrame(chest, b.chest * Math.cos(yaw) - l * 0.6 * Math.sin(yaw), u + b.chest * Math.sin(pitch), b.chest * Math.sin(yaw) + l * 0.6 * Math.cos(yaw))
}
