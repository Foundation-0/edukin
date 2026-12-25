/**
 * Where a compass needle points at a spot, and how it swings there.
 *
 * The law is the one the child reads at the lodestone (`compass-swing` in src/living/investigations.ts): beside the
 * stone the pull across the needle is 3 / r^3 times the Earth's pull along it, r in metres, so tan(swing) = 3 / r^3:
 * 72 degrees at 1 m, 21 at 2 m, 6 at 3 m, under 3 at 4 m. That reading is taken due east or west of the stone, where
 * the two pulls are at right angles. Everywhere else the needle lies along the sum of the two.
 *
 * Which way the stone pulls: toward itself, from every side. The boulder has lain in one place while the Earth's field
 * magnetised it. In the north that field points steeply down, so the top of such a stone draws the north end of a
 * needle, whichever side the needle is on (it is the same with the top of an iron post). Simplification: the pull is
 * taken as flat and as the cube law of the reading.
 *
 * Metres are the metres of bodies (BODY, 60 units), not of the map. The stone is drawn as big as the child, and at the
 * scale of the map 1 m would lie inside it.
 */
import { LANDMARKS } from '../curiosity/geography'
import type { Vec } from './num'
import { BODY, STEP_UNITS } from './units'

const RAD = Math.PI / 180
/** Tangent of the swing 1 m from the stone. The same as LODESTONE_TAN_AT_1M in the investigations. */
export const PULL_AT_1M = 3
/** Nobody can hold a needle nearer to the middle of the boulder than this, metres. */
const NEAREST = 0.25

export const LODESTONE: Readonly<Vec> = LANDMARKS.lodestone

export interface Compass {
  /** Where the north end of a needle at rest points, degrees clockwise from north, 0 to 360. */
  bearing: number
  /** How far that is from north, degrees, -180 to 180, plus to the east. */
  swing: number
  /** How hard the needle is held there, against the Earth's own field (1 far from the stone). */
  pull: number
  /** How far the stone is, metres of bodies. For the law and never for words: see `steps`. */
  metres: number
  /**
   * The same in steps of the child (36 units), for all that is said or written. The map has a metre of its own (2 units),
   * so two texts about one stone that speak of metres would not agree. Everybody can count steps.
   */
  steps: number
}

/** The swing 3 / r^3 gives, degrees, with the stone due east or west. */
export const swingAt = (metres: number): number => Math.atan(PULL_AT_1M / metres ** 3) / RAD

/** The needle at a map point. */
export function compassAt(x: number, y: number, stone: Readonly<Vec> = LODESTONE): Compass {
  const dx = (stone.x - x) / BODY,
    dy = (stone.y - y) / BODY,
    d = Math.hypot(dx, dy),
    r = Math.max(NEAREST, d),
    k = PULL_AT_1M / r ** 3,
    // Right on top of the stone there is no way toward it.
    east = d > 0 ? (dx / d) * k : 0,
    north = 1 + (d > 0 ? (-dy / d) * k : 0),
    swing = Math.atan2(east, north) / RAD
  return { bearing: (swing + 360) % 360, swing, pull: Math.hypot(east, north), metres: d, steps: (d * BODY) / STEP_UNITS }
}

export interface Needle {
  /** Where its north end points, radians clockwise from north. It is not wrapped, so turns can be counted. */
  a: number
  /** Radians a second. */
  v: number
}
export const newNeedle = (bearing = 0): Needle => ({ a: bearing * RAD, v: 0 })

/** Swings a second of the needle in the Earth's field alone. A pocket compass does about one. */
export const NEEDLE_HZ = 1.1
/** Damping ratio in the Earth's field: it swings past and back two or three times before it is still. */
export const NEEDLE_ZETA = 0.16

/**
 * One step of the needle. The body it sits on may turn as it likes: the needle does not know. The pull that turns it
 * goes with the sine of how far it is out, and a stronger field swings it faster (as the square root of the pull).
 */
export function needleStep(n: Needle, c: Pick<Compass, 'bearing' | 'pull'>, h: number): void {
  const w = 2 * Math.PI * NEEDLE_HZ,
    k = w * w * Math.min(60, c.pull),
    damp = 2 * NEEDLE_ZETA * w,
    steps = Math.max(1, Math.ceil(h * Math.sqrt(k) * 10)),
    dt = h / steps,
    turn = (a: number) => -k * Math.sin(a - c.bearing * RAD),
    keep = Math.exp((-damp * dt) / 2)
  // Half the drag, a whole swing without drag, half the drag: the free swing keeps its energy.
  for (let i = 0; i < steps; i++) {
    n.v = n.v * keep + (turn(n.a) * dt) / 2
    n.a += n.v * dt
    n.v = (n.v + (turn(n.a) * dt) / 2) * keep
  }
}

/** How far the needle still is from where it will rest, degrees, 0 to 180. */
export const needleOff = (n: Needle, c: Pick<Compass, 'bearing'>): number =>
  Math.abs(((((n.a / RAD - c.bearing + 180) % 360) + 360) % 360) - 180)
