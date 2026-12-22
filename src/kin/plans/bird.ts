/**
 * A bird on two legs: it steps with its head thrust forward and then held still, runs low, and flutters when it is in a
 * hurry. It looks round to whatever sounds, it sings back what it has heard, and now and then it plays on its own tail
 * or gets the hiccups.
 *
 * Frames: 'chest' (the middle of the round body, tipped with it) and 'head'. What it carries on its back is drawn by the
 * family: the plan only says how it is held (`lean`), how proud its crest stands (`crest`) and what its wings do.
 */
import { DT, SP, TAU, TURN, clamp, follow, mix, ramp01, roll, s0, smooth, snap, wrap, type S } from '../math'
import { aimFrame, frame, hop, setFrame, wholeFrame } from '../body'
import type { Foot, Kin, Plan } from '../types'

export interface BirdBuild {
  /** The middle of the body over the ground, standing and sitting. */
  stand: number
  low: number
  /** How far apart its feet stand (half of it), and how far ahead of the middle of the body. */
  hipL: number
  hipF: number
  /** The head from the middle of the body. */
  headF: number
  headU: number
  /** Where the head goes to peck, and how far the body tips for it, radians. */
  peck: { f: number; u: number; tip: number }
  /** Where the head lies asleep: back along the body, and down. */
  nest: { f: number; u: number }
  /** Where the head goes to reach its own tail with its beak, looking back. */
  back: { f: number; u: number }
  /** The size of its steps, 1 for the young one. From which speeds on it runs and flutters, px a second. */
  stride: number
  runAt: number
  flyAt: number
  /** How the tail is held at rest, radians back from upright. */
  lean: number
  /** What it sings as it dances, Hz. */
  song: number[]
}

/** One note that it sings: Hz, seconds, and the pause before it. */
export interface Note {
  hz: number
  dur: number
  gap: number
  loud: number
}

export interface Bird {
  build: BirdBuild
  feet: Foot[]
  phase: number
  moving: number
  run: number
  fly: number
  u: S
  f: S
  side: S
  /** Nose up, and its right side down. */
  tip: S
  tilt: S
  /** Each wing: how far it is open, 0 to 1, and where it is in its beat, -1 (down) to 1 (up). */
  open: [S, S]
  beat: number
  /** A wing before its beak: which one, and how far. */
  hush: S
  hushSide: 1 | -1
  lean: S
  /** Tail spread wider than at rest, and its crest up (1) or flat (-1). */
  fan: S
  crest: S
  /** Fluffed up, px. */
  fluff: S
  /** Asleep: how far it has turned its head back. */
  turn: number
  /** The way to the last sound that had a place, radians on the map, and how long it goes on looking there. */
  ear: number
  earFor: number
  /** Its small joke: seconds since it began, or below 0 while it waits for the next. */
  joke: number
  jokeSide: 1 | -1
  /** Which one it is: its hiccups, or it plays on its own tail. */
  plays: boolean
  /** Playing: which string it has in its beak, how far it pulls it aside (0 to 1), how many it has let go so far. */
  string: number
  pull: number
  struck: number
  /** What it sings itself now, whatever for, and for how long this note has gone on. */
  own?: Note
  next?: Note
  song: Note[]
  ownAge: number
  /** What it has heard and will sing back, and how far it is. Below 0 it only listens. */
  heard: Note[]
  sung: number
  tune: Note[]
  rest: number
  lastOn: number
  /** 0 to 1 while a note comes out of its beak. */
  voice: number
}

export const LEGS = [-1, 1] as const

export const bird = (build: BirdBuild): Plan<Bird> => ({
  make(k) {
    k.frames.chest = frame()
    const foot = (l: number): Foot => {
      const [x, y] = home(k, build.hipF, l)
      return { x: Math.round(x), y: Math.round(y), h: 0, fx: x, fy: y, t: 0, dur: 0.12, lift: 3, swing: false }
    }
    return {
      build, feet: [foot(-build.hipL), foot(build.hipL)], phase: 0, moving: 0, run: 0, fly: 0, u: s0(build.stand), f: s0(), side: s0(), tip: s0(), tilt: s0(),
      open: [s0(), s0()], beat: 0, hush: s0(), hushSide: 1, lean: s0(build.lean), fan: s0(), crest: s0(), fluff: s0(), turn: 0, ear: 0, earFor: 0,
      joke: -6 - roll(k.dice) * 7, jokeSide: 1, plays: true, string: Math.floor(roll(k.dice) * 9), pull: 0, struck: 0, ownAge: 0, song: build.song.map((hz) => ({ hz, dur: 0.4, gap: 0, loud: 0.9 })), heard: [], sung: -1, tune: [], rest: 0, lastOn: 9, voice: 0,
    }
  },
  step,
  feet: (k) => k.p.feet,
})

function home(k: Kin, f: number, l: number): [number, number] {
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  return [k.x + f * c - l * s, k.y + (f * s + l * c) * SP]
}

const shut = (k: Kin) => {
  k.open.x = Math.max(0, k.open.x - 0.2)
  k.open.v = 0
}

/** How long its joke takes, seconds. */
export const JOKE = 4.9
/** Nearer than this, metres, a sound has no side it comes from: its own voice, or music that is everywhere. */
const HERE = 0.4

/** It listens: where does it come from, and what was it? What it has heard from somebody it sings back when all is quiet. */
function hear(k: Kin<Bird>, p: Bird) {
  const calm = k.intent.still === true
  p.earFor = Math.max(0, p.earFor - DT)
  p.rest = Math.max(0, p.rest - DT)
  let best = 0
  let on = false
  for (const s of k.sense.sounds) {
    if (s.metres < HERE) continue
    if (s.on) {
      on = true
      if (s.loud > best) {
        best = s.loud
        const b = (s.bearing * Math.PI) / 180
        p.ear = Math.atan2(-Math.cos(b), Math.sin(b))
        p.earFor = 1.5
      }
    }
    // A new note: it is counted once, in the step in which it arrives.
    if (s.on && s.hz !== undefined && s.age < DT && p.sung < 0) {
      if (p.lastOn > 1.2) p.heard.length = 0
      if (p.heard.length < 4) p.heard.push({ hz: s.hz, dur: 0, gap: p.heard.length ? Math.min(0.5, p.lastOn) : 0, loud: s.loud })
    }
    const last = p.heard[p.heard.length - 1]
    if (last && s.hz === last.hz && s.on) last.dur = Math.min(0.9, Math.max(last.dur, s.age))
  }
  p.lastOn = on ? 0 : Math.min(9, p.lastOn + DT)
  const free = (k.act === 'stand' || k.act === 'sit' || k.act === 'listen') && k.speed < 4 && !k.air && !calm
  if (p.sung < 0) {
    if (free && p.heard.length && p.rest === 0 && p.lastOn > 0.8 && p.lastOn < 3) {
      p.tune = p.heard.map((n) => ({ ...n, dur: Math.max(0.16, n.dur) }))
      p.heard.length = 0
      p.sung = 0
    }
  } else {
    p.sung += DT
    let all = 0
    for (const n of p.tune) all += n.gap + n.dur
    if (!free || p.sung > all + 0.5) {
      p.sung = -1
      p.rest = 5
      p.heard.length = 0
    }
  }
  const now = tuneAt(p)
  p.next = now
  p.voice += ((now ? 1 : 0) - p.voice) * 0.35
  if (p.voice < 0.02) p.voice = 0
}
/** What it sings itself in this step. */
function own(p: Bird, n: Note | undefined) {
  p.ownAge = n && n === p.own ? p.ownAge + DT : 0
  p.own = n
}
/**
 * The note that it sings now, if it sings: for a page that wants to sound it. Its own strings already swing to it, so a
 * page without sound shows it all the same.
 */
export const noteOf = (p: Bird): Note | undefined => p.own

/**
 * The string that it has just let go, in Hz of `strings` (the strings of its family from left to right). A page plays it
 * once, each time that `struck` has gone up.
 */
export const pluckOf = (p: Bird, strings: readonly { hz: number }[]): number => strings[p.string % strings.length].hz

/** Where it is in what it sings back. */
function tuneAt(p: Bird): Note | undefined {
  if (p.sung < 0) return undefined
  let t = p.sung
  for (const n of p.tune) {
    t -= n.gap
    if (t < 0) return undefined
    if (t < n.dur) return n
    t -= n.dur
  }
  return undefined
}

/** How long it plays on its own tail, and when it lets go of a string, seconds. */
export const PLAY = 6.2
const LETS_GO = [1.3, 2.9, 3.5, 4.1] as const

function step(k: Kin<Bird>) {
  const p = k.p
  const b = p.build
  const { act, at, aim, speed } = k
  const calm = k.intent.still === true
  const moving = speed > 4 && !k.air
  hear(k, p)
  p.pull = 0

  // ---- gait ----
  const gait = speed > b.flyAt * (p.fly > 0.5 ? 0.9 : 1) ? 2 : speed > b.runAt * (p.run + p.fly > 0.5 ? 0.88 : 1) ? 1 : 0
  p.run += ((gait === 1 ? 1 : 0) - p.run) * 0.16
  p.fly += ((gait === 2 ? 1 : 0) - p.fly) * 0.14
  p.moving += ((moving ? clamp(speed / 16, 0, 1) : 0) - p.moving) * 0.2
  const upDown = Math.abs(k.vy) / (speed || 1)
  const stride = (gait === 2 ? 34 + speed * 0.2 : gait === 1 ? 16 + speed * 0.2 : 11 + speed * 0.3) * b.stride * (1 - (gait === 2 ? 0.78 : gait === 1 ? 0.62 : 0.55) * upDown)
  const rate = speed / stride
  const duty = (gait === 2 ? 0.3 : gait === 1 ? 0.42 : 0.62) * (1 - 0.2 * upDown)
  if (moving) p.phase = (p.phase + rate * DT) % 1
  const ph = p.phase * TAU
  const go = p.moving

  // ---- how it is held ----
  let u = b.stand
  let f = 0
  let side = 0
  let tip = 0
  let tilt = 0
  let hf = b.headF
  let hl = 0
  let hu = b.headU
  let yaw = 0
  /** Its beak up, and its head on one side. */
  let nod = 0
  let cock = 0
  let w = 17
  let hw = 18
  let free = 1
  let lean = b.lean
  let fan = 0
  let crest = 0
  let fluff = 0
  let hush = 0
  let ff = b.hipF
  let fl = b.hipL
  /** A foot held up: 0 none, 1 or -1 its side; and how high. */
  let held = 0
  let heldU = 0
  let beats = 0
  const open: [number, number] = [0, 0]

  if (go > 0.01 && !calm) {
    const walk = (1 - p.run - p.fly) * go
    const run = p.run * go
    const fly = p.fly * go
    // Walking. Its body goes over the foot that stands, and its head is thrust ahead and then stays where it is in the
    // world while the body comes after: so a bird sees the world without a blur.
    u += walk * 0.8 * -Math.cos(2 * ph - 0.6) * b.stride
    side += walk * 0.9 * Math.sin(ph + 0.5) * b.stride
    // It sets one foot nearly before the other, as birds do.
    fl *= 1 - 0.5 * walk - 0.35 * run
    tilt += walk * 0.07 * Math.sin(ph + 0.5)
    const s = (p.phase * 2 + 0.15) % 1
    const back = Math.min(2.6 * b.stride, stride * 0.17)
    hf += walk * (s < 0.7 ? mix(back, -back, s / 0.7) : mix(-back, back, smooth((s - 0.7) / 0.3)))
    if (walk > 0.5) hw = 44
    lean += walk * 0.05 * Math.sin(2 * ph)
    // Running: low, neck out, its tail held back.
    const up = -Math.cos(2 * ph - 0.5)
    u += run * (1.5 * up - 0.4) * b.stride
    tip -= run * 0.2
    hf += run * 1.8 * b.stride
    hu += run * (-1.6 - 0.5 * up) * b.stride
    // Its tail goes back only a little, and it draws it in.
    lean += run * 0.16
    fan -= run * 1.2
    side += run * 0.7 * Math.sin(ph + 0.5) * b.stride
    crest -= run * 0.7
    open[0] += run * 0.12
    open[1] += run * 0.12
    // Fluttering: a run of long bounds, its wings beating.
    u += fly * (2.4 * up + 0.9) * b.stride
    tip -= fly * (0.16 + 0.1 * up)
    hf += fly * 2.4 * b.stride
    hu += fly * (-1.8 - 0.8 * up) * b.stride
    lean += fly * (0.16 + 0.04 * up)
    fan -= fly * 1.8
    crest -= fly
    open[0] += fly
    open[1] += fly
    beats = Math.max(beats, fly * 8)
    w = mix(w, 34, Math.max(run, fly))
  } else if (act === 'stand' && !calm) {
    side = 0.6 * Math.sin(k.t * 0.6 + k.seed)
    // Now and then it stands on one leg for a while, as birds do.
    const c = (k.t + k.seed * 1.7) % 23
    if (c > 14 && c < 20 && p.joke < 0 && at > 3) {
      held = -k.near
      heldU = 5.4 * b.stride
      side = 1.3 * b.stride * k.near
      fluff = 0.4
    }
  }

  // ---- what it does ----
  switch (act) {
    case 'sit':
      u = b.low + 0.8
      hu = b.headU - 0.6
      hf = b.headF * 0.9
      fluff = 0.8
      ff = b.hipF + 1.5
      w = 11
      break
    case 'lie':
      // In the grass with its wings a little open, to let the Sun in.
      u = b.low
      hu = b.headU - 1.4
      fluff = 0.5
      lean = b.lean + 0.04
      ff = b.hipF + 1.5
      open[k.near > 0 ? 1 : 0] = 0.42
      open[k.near > 0 ? 0 : 1] = 0.2
      w = 9
      break
    case 'sleep': {
      if (at < 0.05) p.turn = clamp(wrap(Math.PI / 2 + 0.25 * k.near - k.bed), -2.5, 2.5)
      const down = smooth((at - 0.35) / 1)
      u = b.low
      fluff = 1.3 * down + (calm ? 0 : k.chest * 0.25)
      hf = mix(b.headF, b.nest.f + (b.headF - b.nest.f) * (1 - Math.min(1, Math.abs(p.turn) / 2)), down)
      hl = down * Math.sin(p.turn) * b.headF * 0.55
      hu = mix(b.headU, b.nest.u, down) + (calm ? 0 : k.chest * 0.3)
      yaw = p.turn * down
      nod = -0.1 * down
      crest = -0.8 * down
      // Its tail laid back over the grass behind it, and its beak under a wing.
      lean = b.lean + 0.9 * down
      fan = -1.4 * down
      hush = smooth((at - 1) / 0.8)
      p.hushSide = p.turn > 0 ? 1 : -1
      ff = b.hipF + 1.5
      free = 0
      w = 8
      hw = 8
      break
    }
    case 'crouch':
      u = b.stand - 3.6 * b.stride
      tip = -0.16
      hu -= 1.2
      hf += 1
      open[0] = open[1] = 0.2
      break
    case 'glad': {
      const d = dance(k, p)
      u += d.u
      side = d.side
      tilt = d.tilt
      tip = d.tip
      hu += d.hu
      nod = d.nod
      lean = d.lean
      fan = d.fan
      open[0] = d.left
      open[1] = d.right
      crest = 1
      beats = d.beats
      held = d.held
      heldU = 4.4 * b.stride
      w = 26
      hw = 26
      free = 0.3
      break
    }
    case 'ask': {
      // First one eye, then the other: a bird looks at a thing with one eye at a time.
      const s = Math.floor(at / 1.4) % 2 ? -1 : 1
      nod = 0.08
      hu += 0.8
      hf += 1
      crest = 0.7
      yaw = 0.24 * s
      cock = 0.34 * s
      if (!calm && at > 0.3) {
        held = k.near
        heldU = 4 * b.stride
        side = -1.1 * k.near * b.stride
      }
      break
    }
    case 'shake': {
      const go = Math.max(0, 1 - at / 1.25) * (calm ? 0 : 1)
      tilt = 0.3 * go * Math.sin(at * 46)
      side = 1.3 * go * Math.sin(at * 46 - 1.2)
      cock = 0.4 * go * Math.sin(at * 46 + 1)
      fluff = 2.2 * go
      open[0] = open[1] = 0.34 * go
      crest = go
      w = 44
      hw = 40
      if (go > 0.15) shut(k)
      break
    }
    case 'eat': {
      // Three quick pecks, up to swallow, a step to the side of its eye, and down again.
      const c = at % 3.4
      const downward = c < 2 && at > 0.15
      const peck = downward && !calm ? Math.max(0, Math.sin(at * 14)) : 0
      if (downward) {
        tip = -b.peck.tip - peck * 0.1
        hf = b.peck.f + peck * 0.8
        hu = b.peck.u - peck * 2
        nod = -0.42
        u -= 0.8
        lean = b.lean - 0.1
      } else {
        hu += 1
        nod = 0.24
        yaw = 0.2 * k.near
      }
      k.face.mouth = (peck > 0.5 || (!downward && c < 2.7 && !calm && Math.sin(at * 20) > 0)) ? 'chew' : 'smile'
      free = 0.2
      hw = 30
      break
    }
    case 'sniff': {
      // It bends down and looks with one eye.
      tip = -b.peck.tip * 0.7
      hf = mix(b.headF, b.peck.f, 0.8)
      hu = mix(b.headU, b.peck.u, 0.66)
      nod = -0.2
      const s = Math.floor(at / 0.9) % 2 ? -1 : 1
      cock = 0.3 * s
      yaw = 0.3 * s
      crest = 0.5
      free = 0.3
      break
    }
    case 'listen':
      // Tall, quite still, its crest up and its tail opened wide to the sound.
      u += 0.8
      hu += 1.8 * b.stride
      hf -= 0.8
      cock = 0.24 * (Math.floor(at / 2.2) % 2 ? -1 : 1)
      // One side of its head to it: that is where its ears are.
      yaw = -0.55 * k.near
      crest = 1
      fan = 1
      lean = b.lean - 0.1
      side = 0
      break
    case 'stretch': {
      // One wing and the leg under it, long and slow; then the other side; then both wings up.
      const c = at % 5.1
      const s = c < 1.6 ? k.near : c < 3.2 ? -k.near : 0
      if (s) {
        open[s > 0 ? 1 : 0] = 1
        held = s
        heldU = 1.6
        ff = b.hipF - 6 * b.stride
        side = -1.2 * s * b.stride
        tilt = -0.12 * s
        tip = -0.1
      } else {
        open[0] = open[1] = 0.8
        u += 1
        hu += 1.6
        tip = 0.1
        fan = 1
      }
      p.beat = mix(p.beat, s ? -0.25 : 0.9, 0.1)
      shut(k)
      hu -= 0.5
      w = 10
      break
    }
    case 'hold':
      u += 0.8
      tip = 0.12
      hu += 1.5
      hf -= 0.8
      crest = 1
      fan = 1
      lean = b.lean - 0.14
      side = 0
      break
  }

  // ---- singing back ----
  if (p.voice > 0) {
    nod += 0.36 * p.voice
    hu += 1.3 * p.voice
    fluff = Math.max(fluff, 0.7 * p.voice)
    tip += 0.08 * p.voice
    crest = Math.max(crest, p.voice)
    if (p.voice > 0.4) k.face.mouth = 'open'
  } else if (p.lastOn < 0.8 && p.earFor > 0 && act === 'stand' && !moving) {
    // Its head on one side as it takes it in.
    cock += 0.2 * k.near
    crest = Math.max(crest, 0.6)
  }

  // ---- hiccups, or a tune on its own tail ----
  const idle = act === 'stand' && !moving && !k.air && !calm && at > 2 && k.intent.gaze === undefined && p.sung < 0 && p.lastOn > 2 && (k.intent.mood ?? 'open') === 'open'
  if (p.joke < 0) {
    if (idle) p.joke = Math.min(-1e-6, p.joke + DT)
    if (p.joke > -DT && idle) {
      p.joke = 0
      p.jokeSide = k.near
    }
  } else if (p.plays) {
    p.joke += DT
    if (act !== 'stand' || moving || p.joke > PLAY || k.intent.gaze) {
      p.joke = -9 - roll(k.dice) * 14
      p.plays = false
    } else {
      const j = p.joke
      const s = p.jokeSide
      // How long until it lets go of the next string, and since it let go of the last.
      let next = 9
      let last = 9
      for (const t of LETS_GO) {
        if (t > j) next = Math.min(next, t - j)
        else last = Math.min(last, j - t)
        if (t <= j && t > j - DT) p.struck++
      }
      if (j < 0.5) {
        // What is that behind me?
        yaw = 2.1 * s
        crest = 0.9
        hu += 0.8
      } else if (next < 0.62) {
        // It takes a string in its beak and pulls.
        if (next > 0.62 - DT) p.string++
        const q = ramp01(-next, -0.3, -0.02)
        yaw = 2.45 * s
        hf = b.back.f + 1.6 * b.stride * q
        hu = b.back.u
        nod = 0.1
        cock = 0.16 * s * q
        crest = 0.4
        side -= 0.8 * s * q
        p.pull = q
        k.face.mouth = q > 0.05 ? 'smile' : 'o'
        hw = 22
      } else if (last < 0.12 || j < 1.4) {
        // Twang.
        yaw = 1.9 * s
        crest = 1.4
        hf += 1
        hu += 1
        fluff = 0.8
        hw = 34
      } else {
        // How lovely that was.
        const q = Math.sin((j - 1.4) * 4.4)
        yaw = 0.5 * s
        cock = 0.3 * q
        side += 1.5 * q * b.stride
        tilt = 0.08 * q
        crest = 1
        fluff = 0.7
        fan = 0.6
        k.face.glad = 1
        if (j > 4.6) k.face.mouth = 'open'
        if (j > 5.3 && j - DT <= 5.3) hop(k, 5 * b.stride)
      }
    }
  } else {
    p.joke += DT
    if (act !== 'stand' || moving || p.joke > JOKE || k.intent.gaze) {
      p.joke = -9 - roll(k.dice) * 14
      p.plays = true
    } else {
      const j = p.joke
      const s = p.jokeSide
      if (j < 0.42) {
        // Something is coming up.
        const q = smooth(j / 0.42)
        u += 0.9 * q
        hu += 1.2 * q
        nod += 0.22 * q
        fluff = q
        k.face.mouth = 'o'
      } else if (j < 0.72) {
        if (j - DT < 0.42) hop(k, 7 * b.stride)
        open[0] = open[1] = 1
        p.beat = 0.6
        crest = 1.4
        k.face.mouth = 'open'
        w = 34
      } else if (j < 1.25) {
        // Who was that?
        crest = 1.2
        fluff = 0.5
        k.face.mouth = 'flat'
      } else if (j < 2.05) {
        // It looks back at its own tail.
        yaw = 2.1 * s
        crest = 0.8
        hu += 0.8
      } else if (j < 2.35) {
        // No. It was not the tail. Or was it?
        crest = 0.5
        k.face.mouth = 'flat'
      } else if (j < 2.85) {
        yaw = 2.1 * s
        nod += 0.1
        hf += 1
        crest = 1
      } else if (j < 3.05) {
        // A second one, small.
        if (j - DT < 2.85) hop(k, 2.6 * b.stride)
        crest = 1.4
        k.face.mouth = 'open'
        w = 34
      } else {
        // Oh. It was me.
        const q = ramp01(j, 3.1, 3.4) * (1 - ramp01(j, 4.45, 4.8))
        hush = q
        p.hushSide = s
        nod -= 0.16 * q
        hu -= 1.2 * q
        cock += 0.14 * s * q
        crest = -0.9
        k.face.glad = j > 3.5 && j < 4.6 ? 1 : 0
        side += (j > 3.5 && j < 4.4 ? 0.8 * Math.sin(j * 26) : 0)
      }
      if (j > 0.72) hw = 24
    }
  }

  // ---- in the air: a short flutter ----
  if (k.air) {
    const big = k.h > 3 || Math.abs(k.vh) > 90
    const q = clamp(k.vh / 190, -1, 1)
    if (big && act !== 'glad') {
      open[0] = open[1] = 1
      beats = 9
    }
    tip += 0.16 * q
    lean += act === 'glad' ? 0 : 0.08 * (1 + q) * (1 - p.fly)
    hu -= 0.6 * q
    w = 26
  }
  if (!calm) {
    if (beats > 0.5) p.beat = Math.sin(k.t * TAU * beats * 0.72 + 1)
    else if (act !== 'stretch' && p.joke < 0) p.beat += (0 - p.beat) * 0.15
  } else p.beat = 0
  if (calm && act !== 'stretch') open[0] = open[1] = act === 'lie' ? open[0] : 0

  // ---- turning to what it hears: a bird can look right over its shoulder ----
  if (p.earFor > 0 && !k.intent.gaze && free > 0 && k.act !== 'sleep' && p.sung < 0) {
    yaw += clamp(wrap(p.ear - k.yaw), -2.1, 2.1) * Math.min(1, free) * ramp01(p.earFor, 0, 0.3)
    p.joke = Math.min(p.joke, -3)
  }

  if (!calm) hu += k.chest * 0.35 * (1 - p.run - p.fly)
  // It leans back as it stops and forward as it sets off.
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const along = clamp((k.ax * c + k.ay * s) / 420, -1, 1)
  if (!k.air && !calm) {
    tip -= along * 0.16
    hf += along * 1.4
    lean += along * 0.06
  }

  own(p, p.next)
  const z = calm ? 1 : 0.6
  follow(p.u, u, w, z)
  follow(p.f, f, w, 0.75)
  follow(p.side, side, Math.max(20, w), 0.75)
  follow(p.tip, tip, Math.max(15, w * 0.8), calm ? 1 : 0.66)
  follow(p.tilt, tilt, Math.max(20, w), calm ? 1 : 0.75)
  follow(p.open[0], open[0], 24, calm ? 1 : 0.8)
  follow(p.open[1], open[1], 24, calm ? 1 : 0.8)
  follow(p.hush, hush, 14, 0.9)
  follow(p.lean, lean, 13, calm ? 1 : 0.42)
  follow(p.fan, fan, 11, calm ? 1 : 0.5)
  follow(p.crest, crest + (k.intent.mood === 'wonder' ? 0.8 : k.intent.mood === 'shy' ? -0.8 : 0), 17, calm ? 1 : 0.45)
  follow(p.fluff, fluff, act === 'shake' ? 26 : 10, 1)

  // The head sits on the front of the body: when the body tips, it goes along.
  const t = p.tip.x
  aim.f = hf * Math.cos(t) - hu * Math.sin(t) * 0.55
  aim.l = hl
  aim.u = hu + hf * Math.sin(t) * 0.55
  aim.yaw = yaw
  aim.pitch = nod
  aim.roll = cock + p.tilt.x * 0.5
  aim.w = hw
  aim.free = free

  stepFeet(k, p, { ff, fl, moving, gait, stride, rate, duty, held, heldU })

  const sy = 1 + k.squash.x
  const fr = k.frames.chest
  aimFrame(fr, snap(k.yaw, TURN), snap(t, 0.06), snap(p.tilt.x, 0.06))
  const l = p.side.x
  setFrame(fr, p.f.x * c - l * s, p.u.x * sy, (p.f.x * s + l * c))
  wholeFrame(fr)
}

interface Dancing {
  u: number
  side: number
  tilt: number
  tip: number
  hu: number
  nod: number
  lean: number
  fan: number
  left: number
  right: number
  beats: number
  held: number
}
/**
 * Glad: the dance of a real lyrebird, tail tipped forward over its head. Two hops from foot to foot, two more, a turn on
 * one spot with its wings open, and a bow. It sings to it, a note for each hop, as the real one does.
 */
function dance(k: Kin<Bird>, p: Bird): Dancing {
  const b = p.build
  const over = b.lean - 0.44
  if (k.intent.still) return { u: 0.6, side: 0, tilt: 0, tip: 0.1, hu: 0.6, nod: 0.1, lean: b.lean - 0.2, fan: 1, left: 0.5, right: 0.5, beats: 0, held: 0 }
  const T = 3.6
  const t = k.at % T
  const beat = 0.34
  if (t < beat * 4) {
    // From foot to foot, a wing out on the side it leans to.
    const n = Math.floor(t / beat)
    const s = n % 2 ? -1 : 1
    const q = (t % beat) / beat
    if (t % beat < DT) hop(k, 4 * b.stride)
    p.next = p.song[n]
    return { u: 0.6, side: s * 2.6 * b.stride, tilt: s * 0.2, tip: 0.08, hu: 0.6 - Math.sin(q * Math.PI) * 0.8, nod: 0.1, lean: b.lean - 0.2, fan: 1, left: s < 0 ? 0.9 : 0.25, right: s > 0 ? 0.9 : 0.25, beats: 0, held: -s }
  }
  const r = t - beat * 4
  if (r < 0.75) {
    // Round and round on one spot.
    k.yaw += (TAU / 0.75) * DT
    if (r < DT) hop(k, 11 * b.stride)
    return { u: 1.4, side: 0, tilt: 0, tip: 0.1, hu: 0.8, nod: 0.12, lean: b.lean - 0.1, fan: 1, left: 1, right: 1, beats: 9, held: 0 }
  }
  // The great bow: its tail comes over like a fan, and shivers.
  const e = smooth((r - 0.75) / 0.25) * (1 - smooth((r - 1.95) / 0.25))
  // And the last note, long and low.
  if (r > 0.85 && r < 1.85) p.next = p.song[4]
  return { u: -1.6 * e * b.stride, side: 0.7 * e * Math.sin(k.at * 24), tilt: 0, tip: -0.2 * e, hu: -1.6 * e, nod: -0.06 * e, lean: mix(b.lean, over, e), fan: 1, left: 0.55 * e, right: 0.55 * e, beats: 0, held: 0 }
}

interface Going {
  ff: number
  fl: number
  moving: boolean
  gait: number
  stride: number
  rate: number
  duty: number
  held: number
  heldU: number
}
function stepFeet(k: Kin<Bird>, p: Bird, g: Going) {
  const b = p.build
  const { speed } = k
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw) * SP
  const ux = speed > 0.1 ? k.vx / speed : 0
  const uy = speed > 0.1 ? k.vy / speed : 0
  for (let i = 0; i < 2; i++) {
    const f = p.feet[i]
    const [hx, hy] = home(k, g.ff, g.fl * LEGS[i])
    if (k.air) {
      // Drawn up under it, then stretched out to land.
      const q = clamp(k.vh / 190, -1, 1)
      const reach = mix(2.5, -4.5, (q + 1) / 2) * b.stride
      f.x += (hx + reach * c - f.x) * 0.4
      f.y += (hy + reach * s - f.y) * 0.4
      f.h += (clamp((q + 0.8) * 2.6, 0.2, 3.4) * b.stride - f.h) * 0.4
      f.swing = true
      f.t = 0
      continue
    }
    if (f.swing && f.t === 0 && f.h > 0) {
      f.swing = false
      f.h = 0
      f.x = Math.round(f.x)
      f.y = Math.round(f.y)
    }
    if (g.held === LEGS[i] && !g.moving) {
      const back = k.act === 'stretch' ? 0 : -1.5 * b.stride
      f.x += (hx + back * c - f.x) * 0.2
      f.y += (hy + back * s - f.y) * 0.2
      f.h += (g.heldU - f.h) * 0.2
      f.swing = true
      f.t = 0.5
      f.fx = f.x
      f.fy = f.y
      f.dur = 0.2
      f.lift = f.h
      continue
    }
    const ph = g.moving ? (p.phase - i * 0.5 + 1) % 1 : 0
    const far = Math.hypot(f.x - hx, (f.y - hy) / 0.7)
    if (!f.swing) {
      let go = false
      if (g.moving) {
        const over = (f.x - hx) * ux + (f.y - hy) * uy
        if (ph >= g.duty && over < 3) {
          go = true
          f.dur = Math.max(0.06, (1 - ph) / g.rate)
          f.lift = (g.gait === 2 ? 5 : g.gait === 1 ? 5 : 4.4) * b.stride
        } else if (far > 15 * b.stride) {
          go = true
          f.dur = 0.08
          f.lift = 3
        }
      } else if (far > 1.6 && !p.feet[1 - i].swing) {
        go = true
        f.dur = 0.11
        f.lift = 2.6
      }
      if (go) {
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
      }
    }
  }
}
