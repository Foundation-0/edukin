/**
 * Skipping stones, so that everyone can. A pebble meant for the water leaves a low hand: the child crouches, and the
 * harder the throw, the flatter it goes. Three real things decide what happens then, and all three are in
 * `stepHeavy` (bodies.ts): how fast the stone still is, how steeply it comes down, and whether there is water left in
 * front of it. Nothing here counts, adds or smooths a skip.
 *
 * GAME RULE, not physics: people pick the angle by eye, and here the hand picks it. A slow throw goes up in a lob and
 * plops, a hard one goes level. So the way to more skips is the real one, faster and flatter, in one movement.
 *
 * Everything here is pure.
 */
import type { LooseKind } from './bodies'
import { THROW_MAX, lobTo, type Throw } from './hands'
import { clamp, type Vec } from './num'
import type { Fields } from './types'
import { BODY } from './units'

/** How high above the water a crouching child lets go, m, and the same in drawn units. */
export const SKIP_H = 0.08
export const SKIP_UP = SKIP_H * BODY
/** A stone is thrown for skipping when there is water within this many units along the throw. */
export const SKIP_NEAR = 40
/** A tap on water farther off than this many units is a hard, flat throw. A nearer one is a lob that lands on the tap. */
export const SKIP_TAP = 110

/** The slowest throw that leaves level, m/s, and over how many m/s below that the hand turns up into a lob. */
const LEVEL_AT = 6.5
const LEVEL_OVER = 3.5
const LOB = 35
/** How far apart the looks for water are, units. The narrowest water, the mill race, is 14 across. */
const LOOK = 2

/** The angle a stone leaves the hand at, degrees above level, for its speed in m/s. */
export const skipLoft = (speed: number): number => LOB * clamp((LEVEL_AT - speed) / LEVEL_OVER, 0, 1)

/** A throw along `dir` at `speed` m/s and `loft` degrees above level, let go at `SKIP_H`. */
export function skimAt(dir: Vec, speed: number, loft: number): Throw {
  const d = Math.hypot(dir.x, dir.y),
    ok = d > 1e-9 && Number.isFinite(d),
    a = (loft * Math.PI) / 180,
    flat = speed * Math.cos(a) * BODY
  return {
    vx: ok ? (dir.x / d) * flat : 0,
    vy: ok ? (dir.y / d) * flat : 0,
    vz: speed * Math.sin(a) * BODY,
    speed,
    loft,
  }
}

/**
 * A stone thrown at the water. `pull` runs 0..1 and `flick` is the speed of the hand in units per second, as in
 * `throwOf`. A full pull is a full throw, with or without a flick, so a key and a tap can skip a stone too.
 */
export function skipThrow(dir: Vec, pull: number, flick: Vec): Throw {
  const f = Math.hypot(flick.x, flick.y),
    k = pull > 0 ? clamp(pull, 0, 1) : 0,
    speed = Math.min(THROW_MAX, (0.9 * (f > 0 ? f : 0)) / BODY + 8 * k)
  return skimAt(dir, speed, skipLoft(speed))
}

/** Open water, and not the deck of a bridge over it, if the ground can tell the two apart. */
export const openWater = (f: Pick<Fields, 'ground'>, x: number, y: number): boolean => {
  const g = f.ground(x, y) as { kind: string; deck?: unknown }
  return g.kind === 'water' && !g.deck
}

/**
 * The sound of one touch, from the speed the log gives it (m/s): as the stone slows it knocks more softly and a little
 * higher. `gain` runs 0.3 to 1 and `rate` 1 to 1.6. When the touches come is up to the stone.
 */
export function tokOf(speed: number): { gain: number; rate: number } {
  const k = clamp(Number.isFinite(speed) ? speed / THROW_MAX : 0, 0, 1)
  return { gain: 0.3 + 0.7 * k, rate: 1.6 - 0.6 * k }
}

/** Whether a throw from here is one for skipping: a pebble, and water close by along the way with no wall before it. */
export function skips(kind: LooseKind | undefined, from: Vec, dir: Vec, f: Pick<Fields, 'ground'>): boolean {
  const d = Math.hypot(dir.x, dir.y)
  if (kind !== 'pebble' || !(d > 1e-9) || !Number.isFinite(d)) return false
  for (let r = 0; r <= SKIP_NEAR; r += LOOK) {
    const x = from.x + (dir.x / d) * r,
      y = from.y + (dir.y / d) * r
    if (openWater(f, x, y)) return true
    if (f.ground(x, y).kind === 'wall') return false
  }
  return false
}

/**
 * The throw for a tap at `to`. A pebble at water a good way off goes hard and flat. Everything else, and every nearer
 * tap, is the lob that comes down where the finger was. `skip` says which one it is: it leaves from `SKIP_UP`.
 */
export function tapThrow(kind: LooseKind | undefined, from: Vec, to: Vec, f: Pick<Fields, 'ground'>): Throw & { skip: boolean } {
  const dir = { x: to.x - from.x, y: to.y - from.y }
  if (Math.hypot(dir.x, dir.y) > SKIP_TAP && openWater(f, to.x, to.y) && skips(kind, from, dir, f))
    return { ...skipThrow(dir, 1, { x: 0, y: 0 }), skip: true }
  return { ...lobTo(from, to), skip: false }
}
