/**
 * What every kin does in the same way, whatever its body: it goes where it is asked, turns, leaves the ground and lands,
 * breathes, blinks, looks at things and holds its head. The plan of its body (src/kin/plans) does the rest.
 */
import { TAU, CP, DT, SP, TURN, clamp, follow, followAngle, mix, roll, s0, snap, wrap } from './math'
import type { Frame } from './paper'
import { makeStrand, stepStrand } from './strand'
import type { KinSense } from './sense'
import { stepTouch } from './touch'
import type { Act, Design, Foot, Intent, Kin, Stage } from './types'

/** Drawn px/s2: the same as the hops of the game. */
export const GRAVITY = 588.6

export const frame = (): Frame => ({ o: [0, 0, 0], F: [1, 0, 0], L: [0, SP, CP], U: [0, -CP, SP] })

/** Turns a frame: which way it faces, its nose up, and its right side down. Radians. */
export function aimFrame(fr: Frame, yaw: number, pitch = 0, tilt = 0) {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const cr = Math.cos(tilt)
  const sr = Math.sin(tilt)
  // In the world: x east, u up, z to the viewer.
  const ux = -c * sp
  const uz = -s * sp
  const lx = -s * cr - ux * sr
  const lu = -cp * sr
  const lz = c * cr - uz * sr
  const vx = ux * cr - s * sr
  const vu = cp * cr
  const vz = uz * cr + c * sr
  fr.F[0] = c * cp
  fr.F[1] = s * cp * SP - sp * CP
  fr.F[2] = s * cp * CP + sp * SP
  fr.L[0] = lx
  fr.L[1] = lz * SP - lu * CP
  fr.L[2] = lz * CP + lu * SP
  fr.U[0] = vx
  fr.U[1] = vz * SP - vu * CP
  fr.U[2] = vz * CP + vu * SP
}
/** Puts a frame at a place of the world, from the root of the kin: east, up, to the viewer. */
export function setFrame(fr: Frame, x: number, u: number, z: number) {
  fr.o[0] = x
  fr.o[1] = z * SP - u * CP
  fr.o[2] = z * CP + u * SP
}
/** How far a thing must be from its pixel before it goes to the next, px. Over 0.5, so that nothing trembles between two. */
const HOLDS = 0.72
/**
 * Puts it on whole pixels, so that what is drawn in it stays one drawing. It remembers where it was: a body that
 * breathes about the middle between two pixels does not flicker. For frames that are set in every step.
 */
export function wholeFrame(fr: Frame) {
  const at = (fr.at ??= [Math.round(fr.o[0]), Math.round(fr.o[1]), Math.round(fr.o[2])])
  // How near it is counts as well: where two things meet, the seam between them runs by it.
  for (let i = 0; i < 3; i++) {
    if (Math.abs(fr.o[i] - at[i]) > HOLDS) at[i] = Math.round(fr.o[i])
    fr.o[i] = at[i]
  }
}

let births = 0
const nowhere: Intent = { x: 0, y: 0, vx: 0, vy: 0 }

/** A copy that stays as it is, whatever the caller does with his own. */
export const wish = (q: Intent): Intent => {
  const out = { ...q }
  if (q.gaze) out.gaze = { ...q.gaze }
  if (q.peek) out.peek = { ...q.peek }
  if (q.child) out.child = { ...q.child }
  if (q.touch) out.touch = q.touch.map((t) => ({ ...t }))
  return out
}

export function makeKin(id: string, stage: Stage, seed: number, design: Design, sense: KinSense, at: Partial<Intent> = {}, own?: unknown): Kin {
  const intent: Intent = wish({ ...nowhere, ...at })
  const yaw = typeof intent.facing === 'number' ? intent.facing : 0
  const k: Kin = {
    id, stage, seed, born: births++, design, dice: { n: (Math.imul(seed | 0, 7919) + 12345) >>> 0 }, own, t: 0, over: 0, lost: 0, intent: { ...intent, settle: true }, sense,
    x: intent.x, y: intent.y, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, speed: 0, h: 0, floor: 0, vh: 0, air: false, yaw, vyaw: 0,
    act: 'stand', at: 0, step: 0,
    aim: { f: 0, l: 0, u: 0, yaw: 0, pitch: 0, roll: 0, w: 14, free: 1 },
    face: { open: 1, glad: 0, mouth: 'smile' },
    head: { f: s0(), l: s0(), u: s0(), yaw: s0(yaw), pitch: s0(), roll: s0() },
    squash: s0(), breath: 0, breathRate: s0(1), chest: 0, open: s0(1), blink: 0, blinkIn: 2.2, gazeX: 0, gazeY: 0,
    near: Math.cos(yaw) >= -0.01 ? 1 : -1, frames: { head: frame() }, strands: [], p: undefined, o: undefined,
    minute: sense.minute, owed: 0, placing: true, trail: new Float64Array(TRAIL * 2), trailT: new Float64Array(TRAIL), trailAt: 0, astray: 0, wade: 0, swim: 0, stroke: 0, bed: 0, float: design.float ?? 0,
  }
  for (let i = 0; i < TRAIL; i++) {
    k.trail[i * 2] = k.x
    k.trail[i * 2 + 1] = k.y
    k.trailT[i] = (i - TRAIL) * DT
  }
  k.blinkIn = 1.4 + roll(k.dice) * 2
  k.breath = roll(k.dice)
  k.p = design.plan.make(k)
  k.o = design.make?.(k)
  // Everything springs into place, and only then does what hangs begin to hang.
  for (let i = 0; i < 40; i++) {
    common(k)
    design.plan.step(k)
    lids(k)
    if (i === 0) {
      k.head.f = s0(k.aim.f)
      k.head.l = s0(k.aim.l)
      k.head.u = s0(k.aim.u)
    }
    holdHead(k)
  }
  k.strands = (design.strands ?? []).map(makeStrand)
  for (let i = 0; i < 50; i++) {
    common(k)
    design.plan.step(k)
    lids(k)
    holdHead(k)
    design.step?.(k, k.sense)
    k.strands.forEach((s, j) => stepStrand(k, design.strands![j], s, j, i === 0))
  }
  // It floats with its face out: the water comes a little higher than half way up to the middle of its head.
  if (!k.float) {
    const { o } = k.frames.head
    k.float = Math.max(5, Math.round((o[2] * SP - o[1] * CP) * 0.62))
  }
  for (let i = 0; i < TRAIL; i++) k.trailT[i] -= k.t
  k.t = 0
  k.at = 0
  k.placing = false
  k.intent = intent
  // From here on each frame holds on to the pixel nearest to where it came to rest, not to one it fell past.
  for (const name in k.frames) k.frames[name].at = undefined
  return k
}

/** One step of 1/60 s. */
export function stepOnce(k: Kin) {
  common(k)
  k.design.plan.step(k)
  lids(k)
  holdHead(k)
  k.design.step?.(k, k.sense)
  stepTouch(k)
  const d = k.design.strands
  if (d) for (let i = 0; i < d.length; i++) stepStrand(k, d[i], k.strands[i], i)
}

/** How far a sleeper is turned to us from quite side on, radians. */
const BED = 0.14

/** Those that hold it to one place. */
const HELD: Partial<Record<Act, true>> = { sit: true, lie: true, sleep: true, glad: true, eat: true, stretch: true, hold: true, crouch: true, shake: true }

/** It walks down from less than this, px. From more it falls. */
const STEP_DOWN = 5
/** Over how many steps its own way is measured, and how far off the told speed may be before that is believed instead. */
const TRAIL = 9
const FITS = 14
/** Farther than this in one step (and more than its speed explains) it was put there, and did not walk, px. */
const PUT = 16

/**
 * Where it is and how fast it goes. The callers say both, but the feet must follow the ground that really goes by: if
 * the told speed does not fit the way it made, the way is right (it is led by the hand, or walks against a wall). If it
 * is put somewhere else, its feet come along.
 */
function travel(k: Kin, q: Intent): boolean {
  // A broken number is no place: it stays where it is.
  const x = Number.isFinite(q.x) ? q.x : k.x
  const y = Number.isFinite(q.y) ? q.y : k.y
  const dx = x - k.x
  const dy = y - k.y
  const { trail } = k
  let vx = Number.isFinite(q.vx) ? q.vx : 0
  let vy = Number.isFinite(q.vy) ? q.vy : 0
  const put = Math.hypot(dx, dy) > PUT + Math.hypot(vx, vy) * Math.max(DT * 6, (k.t + k.lost - k.trailT[(k.trailAt + TRAIL - 1) % TRAIL]) * 1.5)
  if (put) {
    // By whole pixels, so that a foot that stands still stands on one.
    const X = Math.round(x) - Math.round(k.x)
    const Y = Math.round(y) - Math.round(k.y)
    for (const f of k.design.plan.feet(k) as readonly Foot[]) {
      f.x += X
      f.y += Y
      f.fx += X
      f.fy += Y
    }
    for (let i = 0; i < TRAIL; i++) {
      trail[i * 2] += dx
      trail[i * 2 + 1] += dy
    }
  }
  k.x = x
  k.y = y
  // How long that took: on a slow machine there were fewer steps than there was time.
  const now = k.t + k.lost
  // The way it made in the last steps. Told that it stands, only the last few: a stop is no riddle.
  const back = vx || vy ? TRAIL : 4
  const at = ((k.trailAt + TRAIL - back) % TRAIL) * 2
  const long = Math.max(back * DT, now - k.trailT[at / 2])
  const mx = (k.x - trail[at]) / long
  const my = (k.y - trail[at + 1]) / long
  k.trailT[k.trailAt] = now
  trail[k.trailAt * 2] = k.x
  trail[k.trailAt * 2 + 1] = k.y
  k.trailAt = (k.trailAt + 1) % TRAIL
  if (Math.hypot(mx - vx, my - vy) > Math.max(FITS, Math.hypot(vx, vy) * 0.4)) k.astray++
  else k.astray = 0
  // A start or a stop does not fit for as long as that takes.
  if (k.astray > back + 1) {
    vx = mx
    vy = my
  }
  k.vx = vx
  k.vy = vy
  return put
}

/** The eyelids go where the plan and the mood want them, and they do it after both have spoken. */
const lids = (k: Kin) => follow(k.open, k.face.open, k.act === 'sleep' ? 5 : 20, 1)

function common(k: Kin) {
  const q = k.intent
  k.t += DT
  const act = q.act ?? 'stand'
  if (act !== k.act) {
    k.act = act
    k.at = 0
    k.step = 0
  }
  k.at += DT
  const ox = k.vx
  const oy = k.vy
  const put = travel(k, q)
  k.speed = Math.hypot(k.vx, k.vy)
  k.ax = mix(k.ax, (k.vx - ox) / DT, 0.25)
  k.ay = mix(k.ay, (k.vy - oy) / DT, 0.25)

  // Turning. It has weight, so it does not stop at once.
  let face = k.yaw
  // Before it lies down to sleep it turns round on its place, as all animals do that sleep on the ground. It always
  // comes to lie side on: so its back is seen, and its face beside it. A plan curls it up from there.
  k.bed = k.near > 0 ? BED : Math.PI - BED
  if (k.act === 'sleep') face = k.bed
  else if (typeof q.facing === 'number') face = q.facing
  else if (k.speed > 6 && !HELD[k.act]) face = Math.atan2(k.vy, k.vx)
  k.vyaw = clamp(k.vyaw + (wrap(face - k.yaw) * 120 - k.vyaw * 18) * DT, -7.5, 7.5)
  k.yaw = wrap(k.yaw + k.vyaw * DT)
  const c = Math.cos(k.yaw)
  if (c > 0.12) k.near = 1
  else if (c < -0.12) k.near = -1

  // Off its feet: lifted by the behaviour code, or by a small hop of its own (`hop`). It stands on the ground or on top
  // of something, and flies only while it is higher than that.
  const floor = Math.max(0, q.floor || 0)
  const z = Math.max(floor, q.z || 0)
  // In deep water it floats: the water never comes higher than that. Less than 0 is a dive, by so many px more.
  const deep = k.sense.water.depth * 60 - z
  k.wade = deep > 0.5 ? Math.min(deep, k.float + Math.max(0, -(q.z ?? 0))) : 0
  // Where it is deeper than that no foot reaches the ground: it swims.
  const carried = !q.floor && z === 0 && k.float > 0 && k.sense.water.depth * 60 > k.float + (k.swim > 0.5 ? 0.5 : 2.5)
  k.swim += ((carried ? 1 : 0) - k.swim) * 0.12
  if (k.swim < 0.01) k.swim = 0
  else if (!q.still) k.stroke = (k.stroke + (0.75 + clamp(k.speed / 60, 0, 1) * 0.95) * DT) % 1
  const was = k.air
  const lifted = k.air && k.z > k.floor + 0.4
  if (z > floor + 0.4) {
    k.h = z
    k.vh = q.vz ?? (z - k.z) / DT
    k.air = true
  } else if (lifted) {
    k.air = false
    k.h = floor
  } else {
    // What it stood on is not there any more: it falls.
    if (!k.air && k.h > floor + STEP_DOWN && !k.placing && !put) {
      k.air = true
      k.vh = 0
    }
    if (k.air) {
      k.vh -= GRAVITY * DT
      k.h += k.vh * DT
    }
    if (!k.air || k.h <= floor) {
      k.h = floor
      k.air = false
    }
  }
  k.z = z
  k.floor = floor
  if (k.air && !was) k.squash.v += 2.4
  if (was && !k.air) {
    // It comes down with the speed it had, and its legs take that up.
    k.squash.v -= clamp(Math.abs(k.vh) * 0.022, 0.6, 5)
    k.head.u.v -= clamp(Math.abs(k.vh) * 0.3, 0, 70)
    k.vh = 0
    k.step++
  }
  const push = 190
  follow(k.squash, k.air ? clamp(Math.abs(k.vh) / push, 0, 1) * 0.13 : tall(q, k.act, k.speed > 6), 22, q.still ? 1 : 0.42)
  k.squash.x = clamp(k.squash.x, -0.3, 0.24)

  // Breath and eyes.
  const breath = q.breath ?? 1
  follow(k.breathRate, (k.act === 'sleep' ? 0.55 : 1) + (1 - breath) * 2.2 + clamp(k.speed / 160, 0, 1) * 1.2 + (k.act === 'glad' ? 0.6 : 0), 1.2, 1)
  k.breath = (k.breath + k.breathRate.x * 0.36 * DT) % 1
  // In a little faster than out, and a rest before the next.
  const b = k.breath
  k.chest = q.still ? 0 : (b < 0.4 ? 0.5 - 0.5 * Math.cos((b / 0.4) * Math.PI) : b < 0.9 ? 0.5 + 0.5 * Math.cos(((b - 0.4) / 0.5) * Math.PI) : 0) * 2 - 1
  // Nobody blinks in a leap or in the middle of a turn: then the face is needed.
  if (k.blinkIn > 0.05 || !(k.air || Math.abs(k.vyaw) > 1.2)) k.blinkIn -= DT
  if (k.blinkIn < 0) {
    k.blink = 0.1
    k.blinkIn = roll(k.dice) < 0.2 ? 0.26 : 2.6 + roll(k.dice) * 3.2
  }
  k.blink = Math.max(0, k.blink - DT)
  const mood = q.mood ?? 'open'
  k.face.open = k.act === 'sleep' || mood === 'shut' ? 0 : mood === 'sleepy' ? 0.45 : 1
  k.face.glad = mood === 'glad' || k.act === 'glad' ? 1 : 0
  k.face.mouth = k.act === 'glad' || mood === 'glad' ? 'open' : mood === 'wonder' ? 'o' : mood === 'shy' ? 'flat' : 'smile'
}

/** Leaves the ground by itself: as high as this, px. */
export function hop(k: Kin, high: number) {
  if (k.air || k.intent.still) return
  k.vh = Math.sqrt(2 * GRAVITY * high)
  k.h = k.floor + 0.01
  k.air = true
  k.squash.v += 2.4
}

/**
 * How far the drawn head is turned more to us or away than the true one. A face seen a little from the side is worth
 * more than one seen a little from the front, so headings near the front are drawn nearer to it. At the four sides
 * nothing changes.
 */
const CHEAT = 0.24
export const drawnYaw = (yaw: number) => {
  const a = wrap(yaw - Math.PI / 2)
  return snap(a - CHEAT * Math.sin(2 * a), TURN) + Math.PI / 2
}

/**
 * One leg of a swimmer: drawn back low and wide, pushing the water behind it, and brought forward high and close. Slowly
 * and small while it only keeps afloat. `i`: left hind, left fore, right hind, right fore. `hx`, `hy`: where the foot would stand,
 * `far` and `high` how far it swings to and fro and up, px.
 */
export function paddle(k: Kin, f: Foot, i: number, hx: number, hy: number, far: number, high: number) {
  // One fore leg goes with the hind leg of the other side, which is a little later.
  const a = (k.stroke + (i === 0 || i === 3 ? 0 : 0.5) + (i % 2 ? 0 : 0.12)) * TAU
  const on = 0.45 + 0.55 * clamp(k.speed / 40, 0, 1)
  const go = Math.cos(a) * far * on
  f.x += (hx + go * Math.cos(k.yaw) - f.x) * 0.45
  f.y += (hy + go * Math.sin(k.yaw) * SP - f.y) * 0.45
  // Going forward (the sine is less than 0) it is lifted; pushing it hangs down, and never quite straight.
  f.h += (Math.max(0.5, high * (0.42 - 0.58 * Math.sin(a) * on)) - f.h) * 0.45
  f.swing = true
  f.t = 0
}

/** How large the signs are that it gives with its head, px, and how much longer or shorter a feeling makes it. */
const BY_STAGE: Record<Stage, number> = { small: 0.8, young: 1.1, grown: 1.5 }
const tall = (q: Intent, act: Act, goes: boolean) => {
  if (act === 'crouch') return -0.2
  const mood = goes ? 0 : act === 'hold' ? 0.08 : act === 'listen' ? 0.05 : act !== 'stand' ? 0 : q.mood === 'shy' ? -0.13 : q.mood === 'wonder' ? 0.05 : 0
  return mood || -0.1 * clamp(q.brace ?? 0, 0, 1)
}

const eyeAt: [number, number, number] = [0, 0, 0]

/** Looking. The eyes go first, the head comes after, and only as far as a neck turns. */
export function holdHead(k: Kin) {
  const { aim, head, intent } = k
  const chest = k.frames.chest ?? k.frames.head
  let yaw = 0
  let pitch = 0
  let gx = 0
  let gy = 0
  const look = intent.gaze
  if (look && aim.free > 0 && k.act !== 'sleep') {
    eyeAt[0] = k.x + chest.o[0] + Math.cos(k.yaw) * aim.f
    eyeAt[1] = k.y + (chest.o[1] * SP + chest.o[2] * CP) * SP + Math.sin(k.yaw) * aim.f * SP
    const dx = look.x - eyeAt[0]
    const dz = (look.y - eyeAt[1]) / 0.8
    const flat = Math.hypot(dx, dz)
    const up = Math.atan2(look.h - (k.h - chest.o[1] * CP + chest.o[2] * SP + aim.u), Math.max(9, flat))
    const to = Math.atan2(dz, dx)
    const off = wrap(to - k.yaw)
    // What is behind it, it looks back at over the shoulder that is nearer.
    yaw = clamp(off, -1.25, 1.25) * aim.free
    pitch = clamp(up * 0.7, -0.3, 0.5) * aim.free
    const h = head.yaw.x
    if (Math.cos(wrap(to - h)) > -0.2) {
      gx = (Math.cos(to) - Math.cos(h)) * Math.cos(up)
      gy = (Math.sin(to) - Math.sin(h)) * SP - (Math.sin(up) - Math.sin(head.pitch.x)) * CP
    }
  }
  const still = intent.still
  // What it feels, in the way it holds its head, for every kin alike.
  // These are changes of its outline and not only of its face: they must be seen on a phone, from any side.
  const much = BY_STAGE[k.stage]
  if (k.act === 'listen') {
    // Tall and stiff, one ear held to it.
    aim.roll += 0.24 * (aim.roll < -0.01 ? -1 : aim.roll > 0.01 ? 1 : k.near)
    aim.u += 1.3 * much
    aim.f -= 0.8 * much
  } else if (k.act === 'ask') aim.roll *= 1.35
  else if (k.act === 'hold') {
    // Its chin up.
    pitch += 0.2
    aim.u += 1.5 * much
  } else if (k.act === 'stand' || k.act === 'sit' || k.act === 'lie') {
    if (intent.mood === 'wonder') {
      aim.roll += 0.34 * k.near
      aim.u += 1.4 * much
      aim.f += 0.7 * much
    } else if (intent.mood === 'shy') {
      // Its head down and away; its eyes stay with you.
      yaw -= 0.5 * k.near
      pitch -= 0.24
      aim.u -= 2.2 * much
      gx = k.near
      gy = -1
    } else if (intent.mood === 'sleepy') {
      pitch -= 0.12
      aim.u -= 0.6 + (still ? 0 : 0.6 * Math.sin(k.t * 0.9))
    }
  }
  if (intent.brace && k.act === 'stand' && !k.air) {
    // Into the wind, and small.
    const b = clamp(intent.brace, 0, 1)
    const w = k.sense.wind(0.5)
    if (Math.hypot(w.x, w.y) > 0.5) yaw += clamp(wrap(Math.atan2(-w.y, -w.x) - k.yaw), -0.7, 0.7) * 0.6 * b * (1 - Math.min(1, Math.abs(yaw)))
    pitch -= 0.14 * b
    aim.u -= 1.4 * b
  }
  followAngle(head.yaw, k.yaw + aim.yaw + yaw + k.vyaw * 0.09, 13, still ? 1 : 0.78)
  follow(head.pitch, aim.pitch + pitch, 14, still ? 1 : 0.62)
  follow(head.roll, aim.roll, 13, still ? 1 : 0.5)
  follow(head.f, aim.f, aim.w, still ? 1 : 0.55)
  follow(head.l, aim.l, aim.w, still ? 1 : 0.6)
  follow(head.u, aim.u, aim.w, still ? 1 : 0.5)
  if (still) for (const s of [head.yaw, head.pitch, head.roll, head.f, head.l, head.u]) if (Math.abs(s.v) < 0.02) s.v = 0
  k.gazeX = clamp(Math.round(gx * 2.6), -1, 1)
  k.gazeY = clamp(Math.round(gy * 2.6), -1, 1)

  const fr = k.frames.head
  // The nod and the tilt go by steps that hold on a little, so that a slow turn is not broken up by drawings that only
  // nod and nod back.
  const tip = (fr.tip ??= [snap(head.pitch.x, 0.1), snap(head.roll.x, 0.1)])
  if (Math.abs(head.pitch.x - tip[0]) > 0.1 * HOLDS) tip[0] = snap(head.pitch.x, 0.1)
  if (Math.abs(head.roll.x - tip[1]) > 0.1 * HOLDS) tip[1] = snap(head.roll.x, 0.1)
  aimFrame(fr, drawnYaw(head.yaw.x), tip[0], tip[1])
  // From the chest, along the way the chest faces, and straight up.
  const cy = Math.cos(k.yaw)
  const sy = Math.sin(k.yaw)
  const f = head.f.x
  const l = head.l.x
  // Seen from above, a head held forward sinks before its chest when it faces us and rises when it looks away. A little
  // of that is taken back, so that there is always a body under the face.
  const u = head.u.x + sy * f * 0.24
  const x = f * cy - l * sy
  const z = f * sy + l * cy
  fr.o[0] = chest.o[0] + x
  fr.o[1] = chest.o[1] + z * SP - u * CP
  fr.o[2] = chest.o[2] + z * CP + u * SP
  wholeFrame(fr)
}
