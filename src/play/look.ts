/**
 * How a kin looks: its eyes, its ears and the way it holds its head.
 *
 * Nothing here is a mood that has to be kept up. A face answers something that is there: a seed overhead, a hand on
 * its back, no breath left. The ears are a small thing on a spring in the real air at the head of the kin, so they
 * stream in a gust, hang still behind a tree, flap as it lands, and go back as it gallops. Somebody who watches them
 * reads the wind.
 *
 * All pure: `lookStep` moves a state on by one step and says what to draw. The dice of the blinks are its own, so how
 * often a kin blinks changes nothing else in the valley.
 */
import type { Face, Look } from '../art/creatures'
import { clamp, relax, springStep, type Spring } from '../physics/num'
import { staticLean } from '../physics/sway'
import { BODY } from '../physics/units'
import { BREATH_CYCLE, type Pose } from './kinlife'

export interface LookState {
  /** Seconds it is still glad for. */
  glad: number
  /** How far the wind has its ears over, east of upright, and how fast they are going. */
  ear: Spring
  /** Which of five ways they are drawn, on the ground and not in the picture: -2 west to 2 east. */
  lean: number
  /** Seconds to the next blink, and how far into one it is. */
  wait: number
  blink?: { kind: 'once' | 'twice' | 'slow'; t: number }
  /** It has blinked slowly at the child who sits here. Once is enough: whoever saw it, saw it. */
  slowed: boolean
  /** Seconds it has watched a seed of the wind's, and how long it has no eyes for the next one. */
  watched: number
  bored: number
  /** The side its head is on while it wonders. */
  tilt: -1 | 0 | 1
  side: -1 | 1
  /** Seconds it has been asleep. */
  nap: number
  dice: number
}

export interface LookIn {
  /** It sleeps. */
  asleep: boolean
  /** How the picture of it is to be held (see `stanceOf`). */
  stance: Look['stance']
  /** Something made it glad in this step: for how many seconds. */
  glad: number
  /** It wonders, or asks something of the child. */
  wonders: boolean
  /** A seed is in the air close by: one that the child sent, or one of the wind's. */
  seed?: 'sent' | 'wild'
  /** A loose thing is on the move near its feet. */
  low: boolean
  /** It stands against a gust: with its eyes half shut, or quite shut. */
  gust?: 'squints' | 'shuts'
  /** 1 rested to 0 out of breath, and whether it is about to sleep or has only just woken. */
  breath: number
  drowsy: boolean
  /** Seconds the child has kept still beside it. */
  beside: number
  /** The wind at its head, m/s, and how fast it is running through it, units a second. */
  wind: { x: number; y: number }
  vel: { vx: number; vy: number }
  /** Looking east (1) or west (-1). */
  face: 1 | -1
  /** It came down from a hop in this step, this fast, units a second. */
  landed: number
  /** The page asks for less motion: nothing swings, streams to and fro or breathes. Faces change all the same. */
  reduced: boolean
}

/** How long it is glad after a catch, after a stroke, and after something the child told it came true. */
export const GLAD = { catch: 1.2, stroke: 1.6, right: 2 } as const
/** Seconds between two blinks, and how long the eyes are shut. One in five is a double one. */
export const BLINK_FROM = 3
export const BLINK_TO = 6
export const BLINK = 0.12
export const TWICE_IN = 5
/** The slow blink, which a small animal gives to somebody it feels safe with, and when: the child has sat this long. */
export const SLOW_BLINK = 0.5
export const SLOW_AFTER = 8
/** Under this much breath the eyelids hang. */
export const TIRED = 0.4
/** Seconds it follows a wild seed with its eyes, and then lets the others go by. A seed the child sent it always follows. */
const WATCH = 2.6
const BORED = 7

/** The height of the air the ears are in, metres. */
export const EAR_Z = 0.4
export const EAR_HZ = 3
export const EAR_ZETA = 0.25
/** How limber they are, beside a flower (1) in the same wind (src/physics/sway.ts). */
export const EAR_LIMBER = 2
/** The furthest they go, in the units of `staticLean`, and how much of that is one drawn step. */
const EAR_MAX = 3
const EAR_STEP = 1.2
/** They have to be this far past the middle between two steps to be drawn the other way, so they do not shiver there. */
const EAR_HOLD = 0.6
/** A landing gives them this much of the speed it came down with, toward the tail. */
const EAR_KICK = 0.35

export function freshLook(seed: number): LookState {
  return {
    glad: 0,
    ear: { x: 0, v: 0 },
    lean: 0,
    wait: BLINK_FROM,
    slowed: false,
    watched: 0,
    bored: 0,
    tilt: 0,
    side: 1,
    nap: 0,
    dice: seed | 0 || 1,
  }
}

/** A throw of its own dice, 0 to 1. */
function roll(s: LookState): number {
  let n = s.dice
  n ^= n << 13
  n ^= n >>> 17
  n ^= n << 5
  s.dice = n
  return (n >>> 0) / 4294967296
}

/**
 * Where the wind would hold the ears, east of upright. It is the air as it goes past the head that counts: in still
 * air the ears of a kin at a gallop stream back all the same.
 */
export function earTarget(wind: { x: number; y: number }, vel: { vx: number; vy: number } = { vx: 0, vy: 0 }): number {
  const x = wind.x - vel.vx / BODY,
    y = wind.y - vel.vy / BODY,
    lean = staticLean(x, Math.hypot(x, y), EAR_LIMBER)
  return Number.isFinite(lean) ? lean : 0
}

/** The lids through a blink that is `t` seconds old. Undefined once it is over. */
function lids(b: NonNullable<LookState['blink']>): Face | undefined {
  if (b.kind === 'slow') return b.t >= SLOW_BLINK ? undefined : b.t < 0.11 || b.t >= SLOW_BLINK - 0.11 ? 'sleepy' : 'shut'
  if (b.t < BLINK) return 'shut'
  if (b.kind === 'twice' && b.t < 3 * BLINK) return b.t < 2 * BLINK ? 'open' : 'shut'
  return undefined
}

/** One fixed step. What it returns is what there is to draw. */
export function lookStep(s: LookState, i: LookIn, h: number): Look {
  // ---- the ears
  const eq = earTarget(i.wind, i.vel)
  if (i.reduced) {
    // They hang the way the air holds them, and swing no more.
    s.ear.x = relax(s.ear.x, eq, 0.25, h)
    s.ear.v = 0
  } else {
    if (i.landed > 0) s.ear.v -= i.face * i.landed * EAR_KICK
    springStep(s.ear, eq, 2 * Math.PI * EAR_HZ, EAR_ZETA, h)
    if (Math.abs(s.ear.x) > EAR_MAX) {
      s.ear.x = clamp(s.ear.x, -EAR_MAX, EAR_MAX)
      s.ear.v = 0
    }
  }
  const to = s.ear.x / EAR_STEP
  if (Math.abs(to - s.lean) > EAR_HOLD) s.lean = clamp(Math.round(to), -2, 2)
  // The picture looks west. Turned round for a kin that looks east, what blows east in it blows west.
  const ear = (s.lean === 0 ? 0 : i.face > 0 ? -s.lean : s.lean) as Look['ear']

  // ---- the eyes, the first that holds
  s.glad = Math.max(0, s.glad - h, i.glad)
  s.bored = Math.max(0, s.bored - h)
  if (i.beside <= 0) s.slowed = false
  if (i.wonders && !s.tilt) s.tilt = s.side = -s.side as -1 | 1
  else if (!i.wonders) s.tilt = 0
  const look = (face: Face, tilt: Look['tilt'] = 0, breath: 0 | 1 = 0): Look => ({ face, ear, tilt, stance: i.stance, breath })

  if (i.asleep) {
    s.nap += h
    s.glad = 0
    s.blink = undefined
    return look('shut', 0, !i.reduced && s.nap % BREATH_CYCLE < BREATH_CYCLE * 0.45 ? 1 : 0)
  }
  s.nap = 0
  // One it has begun it ends, whatever comes, and then the eyes are open for a while.
  if (s.blink) {
    s.blink.t += h
    if (!lids(s.blink)) {
      s.blink = undefined
      s.wait = BLINK_FROM + (BLINK_TO - BLINK_FROM) * roll(s)
    }
  } else s.wait -= h
  const other = busyEyes(s, i, h)
  if (other) {
    // The eyes are at something else: no blink begins meanwhile, nor right after.
    s.blink = undefined
    s.wait = Math.max(s.wait, 0.5)
    return look(other)
  }
  if (!s.blink) {
    if (i.beside >= SLOW_AFTER && !s.slowed && !i.wonders) {
      s.slowed = true
      s.blink = { kind: 'slow', t: 0 }
    } else if (s.wait <= 0) s.blink = { kind: roll(s) < 1 / TWICE_IN ? 'twice' : 'once', t: 0 }
  }
  return look((s.blink && lids(s.blink)) ?? 'open', s.tilt)
}

/** What the eyes are at, but for looking about: nothing, and they are open. */
function busyEyes(s: LookState, i: LookIn, h: number): Face | undefined {
  if (s.glad > 0) return 'glad'
  // With its head on one side it looks at the child, and blinks like anybody.
  if (i.wonders) return undefined
  if (i.seed === 'sent') return 'up'
  if (i.seed === 'wild' && s.bored <= 0) {
    if ((s.watched += h) < WATCH) return 'up'
    s.watched = 0
    s.bored = BORED
  } else if (!i.seed) s.watched = 0
  if (i.low) return 'down'
  if (i.gust) return i.gust === 'shuts' ? 'shut' : 'sleepy'
  if (i.breath < TIRED || i.drowsy) return 'sleepy'
  return undefined
}

/** How tall the poses in which it sits and lies are drawn. The pictures of it sitting and lying are that low already. */
const SITS = 0.9
const LIES = 0.7

/**
 * Which picture a pose on its way to another calls for. There are pictures of a kin that stands, that sits and that
 * lies, and a squashed one is changed for the next as it has come down to about that height, so it goes down without
 * a jump. It gets up from the ground as it always did: on its feet at once, and drawn up from there.
 */
export function stanceOf(pose: Pose, aim: Pose): Look['stance'] {
  const low = aim.lie && aim.sy <= 0.75
  if (low && pose.sy <= 0.82) return 'asleep'
  return (aim.sits || (aim.lie && !low)) && pose.sy <= 0.96 ? 'sit' : 'stand'
}
/**
 * How to hold that picture. One of a kin that sits or lies is that low already: what is left to squash is only what is
 * over, a chest that heaves. Undefined when it is to be drawn just as it is.
 */
export function held(stance: Look['stance'], pose: Pose): Pose | undefined {
  let { sy, rot } = pose
  if (stance !== 'stand') {
    sy /= stance === 'sit' ? SITS : LIES
    if (Math.abs(sy - 1) < 0.06) sy = 1
    // Flat on the ground, a turn as small as this is only a ragged edge.
    if (stance === 'asleep' && Math.abs(rot) < 0.08) rot = 0
  }
  return sy === 1 && rot === 0 && !pose.dx && !pose.dip ? undefined : { ...pose, sy, rot }
}
