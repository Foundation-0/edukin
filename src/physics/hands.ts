/**
 * Hands: what a press on the valley means, how long a breath lasts, and how a throw leaves the hand.
 *
 * The one rule a child can say: "Tap to go and to touch. Pull from yourself to use what is in your hand.
 * Pull a thing to carry it. Pull anywhere else and I follow your finger."
 *
 * Everything here is pure. Times are seconds handed in by the caller, and nothing touches the page or a timer.
 * The caller turns pointer events into `down`, `move`, `up` and one `tick` a frame, and acts on the gestures that
 * come back.
 *
 * A finger is handed in as a place on the screen, in CSS pixels, because that is where it moves. The view slides
 * under a still finger while the hero walks, so travel measured on the map would read every tap made on the walk
 * as a pull. Gestures come out in world units, through `toWorld`.
 *
 * One pointer at a time. While one is down every other pointer is ignored: a palm or a second finger neither ends
 * a pull nor sends the hero anywhere. The caller hands `pointercancel` and a lost capture to `cancel`.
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
  /** The id of a loose thing whose picture is under the point and within the hero's reach. */
  looseAt(p: Vec): number | undefined
  /** CSS pixels per world unit. */
  scale: number
  /** The map point now under a place on the screen (CSS pixels). It changes as the view moves. */
  toWorld(px: Vec): Vec
  /** Gestures are off: a panel, a film or a battle has the screen. A pull in progress ends at the next call. */
  off: boolean
}

/** A pull is recognised after this many CSS pixels of travel. */
export const SLOP_PX = 10
/** A quick press that slid less far than this, in CSS pixels, is still a tap: small fingers slide as they tap. */
export const TAP_PX = 24
/** Seconds a press may last and still be such a tap. */
export const TAP_S = 0.25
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
  /**
   * `px` is where the pointer is on the screen, in CSS pixels, and `id` its pointer id. Gives something back only
   * when the last press of this same pointer never came up: the end of its pull.
   */
  down(px: Vec, t: number, w: HandsWorld, id?: number): Gesture | null
  move(px: Vec, t: number, w: HandsWorld, id?: number): Gesture | null
  up(px: Vec, t: number, w: HandsWorld, id?: number): Gesture | null
  /**
   * Call once per frame. Fires the long press, ends a pull when gestures are switched off, and gives a pull's
   * `move` again when the hero or the view has moved under a finger that is still.
   */
  tick(t: number, w: HandsWorld): Gesture | null
  /** Ends whatever is going on. With an `id`, only if that is the pointer being followed. */
  cancel(id?: number): Gesture | null
  active(): Gesture['kind'] | null
  /** True once after a gesture that was not a tap; the click handler returns early when it is. */
  swallowClick(): boolean
}

type Under = 'self' | 'loose' | 'open'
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
  /** The pointer being followed. */
  let who = 0
  /** Where the press began: on the screen, and on the map as it lay then. */
  let startPx: Vec = { x: 0, y: 0 }
  let start: Vec = { x: 0, y: 0 }
  let startT = 0
  /** Where the finger is on the screen now, and the farthest it has been from the start, CSS pixels. */
  let nowPx: Vec = { x: 0, y: 0 }
  let slid = 0
  let under: Under = 'open'
  /** The press is on the companion, so holding still gives kin sight. */
  let onKin = false
  /** The hero and the finger on the map when the last gesture was built. */
  let builtAt = [0, 0, 0, 0]
  let looseId = 0
  let fixed: Pull | null = null
  let sighted = false
  let last: Gesture | null = null
  let swallow = false
  let samples: Sample[] = []

  const sample = (p: Vec, t: number): void => {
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
   * pointer events arrive. It is the hand's own speed over the screen: a view that slides adds nothing to it.
   */
  const velocity = (w: HandsWorld): Vec => {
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
    const k = dt * (w.scale > 0 ? w.scale : 1)
    return { x: (b.x - ax) / k, y: (b.y - ay) / k }
  }

  const build = (kind: Pull, phase: Phase, w: HandsWorld): Gesture => {
    const p = w.toWorld(nowPx)
    builtAt = [w.hero.x, w.hero.y, p.x, p.y]
    if (kind === 'carry') return { kind, phase, id: looseId, at: { x: p.x, y: p.y }, vel: velocity(w) }
    if (kind === 'lead') return { kind, phase, at: { x: p.x, y: p.y } }
    const c = chestOf(w)
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    const dir = d > 1e-9 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 }
    const pull = clamp(d / PULL_FULL, 0, 1)
    if (kind === 'windup') return { kind, phase, dir, pull, flick: velocity(w) }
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

  /** Starts the pull once the finger has gone far enough, or not quite so far but for longer than a tap lasts. */
  const begin = (t: number, w: HandsWorld): Gesture | null => {
    if (slid < SLOP_PX || (slid < TAP_PX && t - startT < TAP_S)) return null
    if (under === 'self') fixed = w.held === 'loose' ? 'windup' : 'breath'
    else if (under === 'loose') fixed = 'carry'
    else fixed = 'lead'
    return (last = build(fixed, 'start', w))
  }

  /** Ends the press where it is. Nothing more comes from it until the pointer lifts. */
  const stop = (): Gesture | null => {
    if (!pressed) return null
    let out: Gesture | null = null
    if (!dead) {
      if (fixed && last && last.kind !== 'tap' && last.kind !== 'sight') out = { ...last, phase: 'end' }
      swallow = true
    }
    reset()
    pressed = true
    dead = true
    return out
  }

  return {
    down(px, t, w, id = 0) {
      // Another finger or the palm: the press being followed goes on as if nothing had happened.
      if (pressed && id !== who) return null
      const lost = stop()
      reset()
      // A new press starts clean: a swallow armed by a press that never produced a click must not eat this one.
      swallow = false
      pressed = true
      who = id
      if (w.off) {
        dead = true
        return lost
      }
      const p = w.toWorld(px)
      startPx = nowPx = { x: px.x, y: px.y }
      start = { x: p.x, y: p.y }
      startT = t
      slid = 0
      sample(px, t)
      const c = chestOf(w)
      const chest = Math.hypot(p.x - c.x, p.y - c.y)
      const self = chest <= SELF_R
      // A thing at the hero's feet lies inside the self zone. Empty hands pick it up; full hands are used first.
      const thing = self && w.held !== 'none' ? undefined : w.looseAt(p)
      if (thing !== undefined) {
        under = 'loose'
        looseId = thing
      } else under = self ? 'self' : 'open'
      // The companion may stand right against the hero: the nearer of the two is the one being held.
      const kin = w.kin ? Math.hypot(p.x - w.kin.x, p.y - w.kin.y) : Infinity
      onKin = under !== 'loose' && kin <= KIN_R && (!self || kin < chest)
      return lost
    },

    move(px, t, w, id = 0) {
      if (!pressed || dead || id !== who) return null
      if (w.off) return stop()
      nowPx = { x: px.x, y: px.y }
      slid = Math.max(slid, Math.hypot(px.x - startPx.x, px.y - startPx.y))
      sample(px, t)
      if (fixed) return (last = build(fixed, 'move', w))
      return begin(t, w)
    },

    up(px, t, w, id = 0) {
      if (!pressed || id !== who) return null
      if (dead) {
        // A press that began while gestures were off gives nothing and leaves the click alone. A press used up
        // by kin sight or a cancel has already armed the swallow.
        reset()
        return null
      }
      if (w.off) {
        const cut = stop()
        reset()
        return cut
      }
      let out: Gesture | null
      if (fixed) {
        nowPx = { x: px.x, y: px.y }
        sample(px, t)
        out = build(fixed, 'end', w)
        swallow = true
      } else {
        // The place that was under the finger when it came down, wherever the view has gone since.
        out = { kind: 'tap', at: { x: start.x, y: start.y } }
        swallow = false
      }
      reset()
      return out
    },

    tick(t, w) {
      if (!pressed || dead) return null
      if (w.off) return stop()
      if (fixed) {
        const p = w.toWorld(nowPx)
        const moved = [w.hero.x, w.hero.y, p.x, p.y].some((v, i) => Math.abs(v - builtAt[i]) > 1e-6)
        return moved ? (last = build(fixed, 'move', w)) : null
      }
      const pull = begin(t, w)
      if (pull) return pull
      if (sighted || !onKin || t - startT < LONG_PRESS) return null
      // The press is used up: no pull and no tap can come from it, and the click that follows is swallowed.
      sighted = true
      dead = true
      swallow = true
      return { kind: 'sight' }
    },

    cancel(id) {
      return id !== undefined && id !== who ? null : stop()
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
/** Release height of a throw that is meant to skip, m: the hand almost brushes the water. */
export const SKIM_H = 0.1

/** A lob leaves the hand at this angle, degrees. */
const LOB_LOFT = 35
/** A throw meant to skip leaves the hand a little downward, degrees. */
const SKIM_LOFT = -4
/** Over water, throws from this speed up begin to leave flat and low, and are quite flat 1 m/s later, m/s. */
const SKIM_FROM = 3.6

/** Velocities are in units per second at `BODY` scale; `speed` is m/s and `loft` is degrees. */
export interface Throw {
  vx: number
  vy: number
  vz: number
  speed: number
  loft: number
  /** The height it leaves the hand at, m. */
  h: number
}

function launch(dir: Vec, speed: number, loft: number, h: number): Throw {
  const d = Math.hypot(dir.x, dir.y)
  const ux = d > 1e-9 ? dir.x / d : 0
  const uy = d > 1e-9 ? dir.y / d : 0
  const a = (loft * Math.PI) / 180
  const flat = speed * Math.cos(a) * BODY
  return { vx: ux * flat, vy: uy * flat, vz: speed * Math.sin(a) * BODY, speed, loft, h }
}

/**
 * A throw. `pull` runs 0..1 along `dir`, and `flick` is the hand velocity in units per second.
 *
 * A thing let go keeps going the way the hand was moving, so the two pushes add as arrows. A still hand throws
 * along the pull. A swing throws the way it swings, also when it lets go before it has passed the chest. A pull
 * brought back to the body and let go there is only put down.
 *
 * `water` says the throw is out over water (see `overWater`). A hard throw there is the one that skips a stone:
 * low, flat and a little downward, so that it first touches the water a few steps out.
 */
export function throwOf(dir: Vec, pull: number, flick: Vec, water = false): Throw {
  const d = Math.hypot(dir.x, dir.y)
  const k = (pull > 0 ? clamp(pull, 0, 1) : 0) * (d > 1e-9 ? 5 / d : 0)
  const hand = Number.isFinite(flick.x) && Number.isFinite(flick.y) ? flick : { x: 0, y: 0 }
  const push = { x: k * dir.x + (0.9 * hand.x) / BODY, y: k * dir.y + (0.9 * hand.y) / BODY }
  const speed = Math.min(THROW_MAX, Math.hypot(push.x, push.y))
  if (water && speed > SKIM_FROM) {
    const flat = clamp(speed - SKIM_FROM, 0, 1)
    return launch(push, speed, LOB_LOFT + (SKIM_LOFT - LOB_LOFT) * flat, THROW_H + (SKIM_H - THROW_H) * flat)
  }
  return launch(push, speed, 35 - 25 * clamp((speed - 4) / 4, 0, 1), THROW_H)
}

/** Whether a hard throw along `dir` goes out over water: there is water where a skipping stone first touches. */
export function overWater(from: Vec, dir: Vec, water: (x: number, y: number) => boolean): boolean {
  const d = Math.hypot(dir.x, dir.y)
  if (!(d > 1e-9)) return false
  for (const far of [26, 34, 42])
    if (!water(from.x + (dir.x / d) * far, from.y + (dir.y / d) * far)) return false
  return true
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
  return launch({ x: dx, y: dy }, Math.min(THROW_MAX, v), LOB_LOFT, THROW_H)
}
