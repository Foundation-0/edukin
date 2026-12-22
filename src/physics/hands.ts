/**
 * Hands: what a press on the valley means, how long a breath lasts, and how a throw leaves the hand.
 *
 * The one rule a child can say: "Tap to go and to touch. Pull from yourself to use what is in your hand.
 * Pull a thing to carry it. Pull anywhere else and I follow your finger."
 *
 * Everything here is pure. Points are world units, times are seconds handed in by the caller, and nothing
 * touches the page or a timer. The caller turns pointer events into `down`, `move`, `up` and one `tick` a
 * frame, and acts on the gestures that come back.
 */

import { clamp, type Vec } from './num'
import { BODY, G } from './units'

export type Phase = 'start' | 'move' | 'end'

export type Gesture =
  | { kind: 'tap'; at: Vec }
  | { kind: 'sight' }
  /** `pull` runs 0..1. */
  | { kind: 'breath'; phase: Phase; dir: Vec; pull: number }
  | { kind: 'windup'; phase: Phase; dir: Vec; pull: number; flick: Vec }
  | { kind: 'carry'; phase: Phase; id: number; at: Vec; vel: Vec }
  | { kind: 'lead'; phase: Phase; at: Vec }

export interface HandsWorld {
  hero: Vec
  held: 'none' | 'clock' | 'loose'
  kin?: Vec
  /** The id of a loose thing under the point and within the hero's reach. */
  looseAt(p: Vec): number | undefined
  /** CSS pixels per world unit. */
  scale: number
  /**
   * The world point at the corner of the view. The view slides over the world as the hero walks, so a finger that
   * keeps still on the glass moves over the ground. Pulls and flicks are measured on the glass, or a tap made on
   * the way somewhere would count as a pull. Leave it out when the view stands still.
   */
  view?: Vec
  off: boolean
}

/** A pull is recognised after this many CSS pixels of travel. */
export const SLOP_PX = 10
/** Seconds of still press on the companion before kin sight fires. */
export const LONG_PRESS = 0.5
/** A pull that starts within this many units of the hero's chest uses the hands. */
export const SELF_R = 22
/** How far the hand may reach from the hero while leading, in units. */
export const HAND_REACH = 30
/** The pull length, in units, that counts as a full pull. */
export const PULL_FULL = 70

/** The chest sits this far above the hero's feet, in units. */
const CHEST_UP = 12
/** A press within this many units of the companion starts on the companion. */
const KIN_R = 18
/** Hand velocity is the mean over this many seconds. */
const VEL_WINDOW = 0.08

export interface Recogniser {
  down(p: Vec, t: number, w: HandsWorld): void
  move(p: Vec, t: number, w: HandsWorld): Gesture | null
  up(p: Vec, t: number, w: HandsWorld): Gesture | null
  /** Call once per frame: fires the long press. */
  tick(t: number, w: HandsWorld): Gesture | null
  cancel(): Gesture | null
  active(): Gesture['kind'] | null
  /** True once after a gesture that was not a tap; the click handler returns early when it is. */
  swallowClick(): boolean
}

type Under = 'self' | 'loose' | 'kin' | 'open'
type Pull = 'breath' | 'windup' | 'carry' | 'lead'
interface Sample {
  x: number
  y: number
  t: number
}

const chestOf = (w: HandsWorld): Vec => ({ x: w.hero.x, y: w.hero.y - CHEST_UP })

export function recogniser(): Recogniser {
  /** A pointer is down and this press is being followed. */
  let pressed = false
  /** The press began while gestures were off, or was used up; nothing more comes from it until `up`. */
  let dead = false
  /** Where the press began: in the world, and on the glass. */
  let start: Vec = { x: 0, y: 0 }
  let touched: Vec = { x: 0, y: 0 }
  let startT = 0
  let under: Under = 'open'
  let looseId = 0
  let fixed: Pull | null = null
  let sighted = false
  /** The press came down on the companion, whatever else lies there too. */
  let onKin = false
  let last: Gesture | null = null
  let swallow = false
  let samples: Sample[] = []

  /** A world point as a place on the glass, still in world units. */
  const onGlass = (p: Vec, w: HandsWorld): Vec => ({ x: p.x - (w.view?.x ?? 0), y: p.y - (w.view?.y ?? 0) })

  const sample = (at: Vec, t: number, w: HandsWorld): void => {
    const p = onGlass(at, w)
    samples.push({ x: p.x, y: p.y, t })
    // Keep the window and the one sample just before it, so the place of the hand 80 ms ago can be read
    // even when pointer events come slowly.
    let drop = 0
    while (drop < samples.length - 2 && samples[drop + 1].t < t - VEL_WINDOW) drop++
    if (drop > 0) samples = samples.slice(drop)
  }

  /**
   * Mean pointer velocity over the last 80 ms, in units per second: where the hand is now minus where it was
   * 80 ms ago (read off the straight line between the two samples either side of that moment), over 80 ms.
   * Early in a press the window is as long as the press so far. The answer does not depend on how often
   * pointer events arrive.
   */
  const velocity = (): Vec => {
    if (samples.length < 2) return { x: 0, y: 0 }
    const b = samples[samples.length - 1]
    const t0 = b.t - VEL_WINDOW
    let i = 0
    while (i < samples.length - 1 && samples[i].t < t0) i++
    let ax = samples[i].x
    let ay = samples[i].y
    let at = samples[i].t
    if (i > 0) {
      const o = samples[i - 1]
      const span = at - o.t
      const f = span > 1e-9 ? (t0 - o.t) / span : 1
      ax = o.x + (ax - o.x) * f
      ay = o.y + (ay - o.y) * f
      at = t0
    }
    const dt = b.t - at
    if (!(dt > 1e-6)) return { x: 0, y: 0 }
    return { x: (b.x - ax) / dt, y: (b.y - ay) / dt }
  }

  const build = (kind: Pull, phase: Phase, p: Vec, w: HandsWorld): Gesture => {
    if (kind === 'carry') return { kind, phase, id: looseId, at: { x: p.x, y: p.y }, vel: velocity() }
    if (kind === 'lead') return { kind, phase, at: { x: p.x, y: p.y } }
    const c = chestOf(w)
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    const dir = d > 1e-9 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }
    const pull = clamp(d / PULL_FULL, 0, 1)
    if (kind === 'windup') return { kind, phase, dir, pull, flick: velocity() }
    return { kind, phase, dir, pull }
  }

  const reset = (): void => {
    pressed = false
    dead = false
    fixed = null
    sighted = false
    last = null
    samples = []
  }

  return {
    down(p, t, w) {
      reset()
      // A new press starts clean: a swallow armed by a press that never produced a click must not eat this one.
      swallow = false
      pressed = true
      if (w.off) {
        dead = true
        return
      }
      start = { x: p.x, y: p.y }
      touched = onGlass(p, w)
      startT = t
      sample(p, t, w)
      const c = chestOf(w)
      const id = Math.hypot(p.x - c.x, p.y - c.y) <= SELF_R ? undefined : w.looseAt(p)
      // A companion that sits on a cone is still a companion: held still, the press is for it, and pulled, for the cone.
      onKin = !!w.kin && Math.hypot(p.x - w.kin.x, p.y - w.kin.y) <= KIN_R
      if (Math.hypot(p.x - c.x, p.y - c.y) <= SELF_R) under = 'self'
      else if (id !== undefined) {
        under = 'loose'
        looseId = id
      } else if (onKin) under = 'kin'
      else under = 'open'
    },

    move(p, t, w) {
      if (!pressed || dead) return null
      sample(p, t, w)
      if (fixed) {
        last = build(fixed, 'move', p, w)
        return last
      }
      const slop = SLOP_PX / (w.scale > 0 ? w.scale : 1)
      const now = onGlass(p, w)
      if (Math.hypot(now.x - touched.x, now.y - touched.y) < slop) return null
      if (under === 'self') fixed = w.held === 'loose' ? 'windup' : 'breath'
      else if (under === 'loose') fixed = 'carry'
      else fixed = 'lead'
      last = build(fixed, 'start', p, w)
      return last
    },

    up(p, t, w) {
      if (!pressed) return null
      if (dead) {
        // A press that began while gestures were off gives nothing and leaves the click alone. A press used up
        // by kin sight or a cancel has already armed the swallow.
        reset()
        return null
      }
      let out: Gesture | null
      if (fixed) {
        sample(p, t, w)
        out = build(fixed, 'end', p, w)
        swallow = true
      } else {
        out = { kind: 'tap', at: { x: start.x, y: start.y } }
        swallow = false
      }
      reset()
      return out
    },

    tick(t, w) {
      if (!pressed || dead || fixed || sighted || w.off) return null
      if (!onKin || under === 'self' || t - startT < LONG_PRESS) return null
      // The press is used up: no pull and no tap can come from it, and the click that follows is swallowed.
      sighted = true
      dead = true
      swallow = true
      return { kind: 'sight' }
    },

    cancel() {
      if (!pressed) return null
      let out: Gesture | null = null
      if (!dead) {
        if (fixed && last && last.kind !== 'tap' && last.kind !== 'sight') out = { ...last, phase: 'end' }
        swallow = true
      }
      reset()
      // The pointer may still be down. Nothing more comes from this press until it lifts.
      pressed = true
      dead = true
      return out
    },

    active() {
      return pressed && !dead ? fixed : null
    },

    swallowClick() {
      const s = swallow
      swallow = false
      return s
    },
  }
}

// Lungs. A breath is air leaving a fixed store through the lips (flow = area times speed).

/** Exit speed of a full pull on full lungs, m/s. */
export const BREATH_U0 = 10
/** Usable breath, m^3 (2 litres: a guess for a nine year old, not measured). */
export const LUNG_V = 2.0e-3
/** Lip opening, m^2 (about 16 mm across). */
export const LIP_A = 2.0e-4
/** Seconds to breathe back in from empty. */
export const LUNG_FILL = 1.2

export interface Lungs {
  /** How full, 0..1. */
  air: number
}

/** Advances the lungs one step and returns the exit speed in m/s (0 when not blowing or empty). */
export function breathe(l: Lungs, blowing: boolean, pull: number, h: number): number {
  // A broken reading (not a number) must not poison the store for good.
  if (!(l.air >= 0)) l.air = 0
  const dt = h > 0 ? h : 0
  if (!blowing) {
    l.air = Math.min(1, l.air + dt / LUNG_FILL)
    return 0
  }
  const k = pull > 0 ? clamp(pull, 0, 1) : 0
  const u = l.air > 0 ? BREATH_U0 * k * (0.4 + 0.6 * Math.min(1, l.air)) : 0
  l.air = Math.max(0, l.air - ((LIP_A * u) / LUNG_V) * dt)
  return u
}

// Throwing. A sidearm throw from a low hand.

/** The fastest throw, m/s. */
export const THROW_MAX = 8
/** Release height, m. */
export const THROW_H = 0.2

/** A lob leaves the hand at this angle, degrees. */
const LOB_LOFT = 35

/** Velocities are in units per second at `BODY` scale; `speed` is m/s and `loft` is degrees. */
export interface Throw {
  vx: number
  vy: number
  vz: number
  speed: number
  loft: number
}

function launch(dir: Vec, speed: number, loft: number): Throw {
  const d = Math.hypot(dir.x, dir.y)
  const ux = d > 1e-9 ? dir.x / d : 0
  const uy = d > 1e-9 ? dir.y / d : 0
  const a = (loft * Math.PI) / 180
  const flat = speed * Math.cos(a) * BODY
  return { vx: ux * flat, vy: uy * flat, vz: speed * Math.sin(a) * BODY, speed, loft }
}

/** A throw along `dir`. `pull` runs 0..1 and `flick` is the hand velocity in units per second. */
export function throwOf(dir: Vec, pull: number, flick: Vec): Throw {
  const f = Math.hypot(flick.x, flick.y)
  const k = pull > 0 ? clamp(pull, 0, 1) : 0
  const speed = Math.min(THROW_MAX, (0.9 * (f > 0 ? f : 0)) / BODY + 5 * k)
  const loft = 35 - 25 * clamp((speed - 4) / 4, 0, 1)
  return launch(dir, speed, loft)
}

/**
 * A 35 degree lob from `from` that comes down on `to`, with no air drag, released `THROW_H` above the ground.
 * The speed is capped at `THROW_MAX`, so a far target is missed short along the same line.
 */
export function lobTo(from: Vec, to: Vec): Throw {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const r = Math.hypot(dx, dy) / BODY
  const a = (LOB_LOFT * Math.PI) / 180
  const c = Math.cos(a)
  // From 0 = THROW_H + r tan(a) - G r^2 / (2 v^2 cos^2(a)).
  const v = r > 0 ? Math.sqrt((G * r * r) / (2 * c * c * (THROW_H + r * Math.tan(a)))) : 0
  return launch({ x: dx, y: dy }, Math.min(THROW_MAX, v), LOB_LOFT)
}
