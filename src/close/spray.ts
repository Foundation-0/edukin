// The bow in the spray at the foot of a waterfall, for somebody who walks about there. Unlike a shower, spray is only in
// one place. So there is a bow only from where that place lies on the ring round one's own shadow, with the Sun behind
// one. While the Sun is low the bow is seen from afar too. When it is higher than the ring is wide (41 degrees) one has
// to be close by, and look down. From the side where the Sun stands behind the water there is none, but for a Sun almost
// overhead (over 49 degrees), when the ring goes round one's own feet. Numbers only: nothing is drawn here.
//
// Points are [x, h, y]: `x` and `y` on the ground, `h` up from it, all in one measure. Directions are as in bow.ts.
import { BOW, type Vec3 } from './bow'

const RAD = Math.PI / 180
/** The outer and the inner edge of the bow, in degrees from one's shadow. Between them lie all the other colours. */
export const RED = 42.4,
  VIOLET = 40.5

/** Fine drops over one place on the ground: thickest at the foot, in the middle, and thinner to nothing at `r` and `high`. */
export interface Spray {
  x: number
  y: number
  r: number
  high: number
}
/** A place in the spray whose drops send the bow to the eye. `strength` is 0 to 1. */
export interface Drop {
  at: Vec3
  strength: number
}
export interface SprayBow {
  /** Of its strongest place, 0 to 1. It changes little by little as the eye moves. */
  strength: number
  /** Its strongest place, or null if there is no bow. It moves along with whoever looks, and may change ends. */
  at: Vec3 | null
  /**
   * The whole bow through the spray, clockwise as the eye sees it: over the top that is from left to right. Mostly it is
   * one piece. Where no drops are it is broken, and each piece is a list of its own. For somebody in the spray it may go
   * all the way round, and then its ends meet. Empty if there is none.
   */
  arcs: Drop[][]
}

const soft = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** The direction to the Sun, from how far a thing that is one high throws its shadow on the ground. */
export const sunOf = (shadow: { x: number; y: number }): Vec3 => unit([-shadow.x, 1, -shadow.y])

/** How thick the drops are at a place, 0 to 1. */
function thick(s: Spray, x: number, h: number, y: number): number {
  const q = ((x - s.x) ** 2 + (y - s.y) ** 2) / s.r ** 2
  return q >= 1 || h < 0 || h >= s.high ? 0 : (1 - q) ** 2 * (1 - (h / s.high) ** 2) ** 2
}

/** Steps along a look through the spray, and looks along the part of the ring where the spray can be. */
const STEPS = 16,
  LOOKS = 180
/** What the drops along the whole way through the middle add up to. A look that meets as many shows the bow in full. */
const FULL = 16 / 15

/** What one look meets: how many drops, and the middle of them. */
function through(s: Spray, eye: Vec3, d: Vec3): Drop | null {
  // Where the look goes into the round of the spray, and where it comes out again or reaches the ground.
  const ox = eye[0] - s.x,
    oy = eye[2] - s.y,
    a = d[0] ** 2 + d[2] ** 2,
    b = ox * d[0] + oy * d[2],
    c = ox * ox + oy * oy - s.r ** 2,
    under = b * b - a * c
  if (a < 1e-9 || under <= 0) return null
  const from = Math.max(0, (-b - Math.sqrt(under)) / a)
  let to = (-b + Math.sqrt(under)) / a
  if (d[1] < 0) to = Math.min(to, eye[1] / -d[1])
  if (to <= from) return null
  const step = (to - from) / STEPS
  let sum = 0,
    way = 0
  for (let i = 0; i < STEPS; i++) {
    const t = from + (i + 0.5) * step,
      k = thick(s, eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t)
    sum += k
    way += k * t
  }
  if (sum <= 0) return null
  const t = way / sum
  return {
    at: [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t],
    // The more drops the less each one more adds. `expm1` is exact for very few.
    strength: Math.min(1, Math.expm1((-3 * sum * step) / (FULL * s.r)) / Math.expm1(-3)),
  }
}

/**
 * The bow that `eye` sees in the spray. `sun` is the direction to the Sun, `sunShow` how strongly it shines on the spray,
 * 0 to 1. For the colours ask again with `ring` from RED to VIOLET: each has an arc of its own.
 */
export function bowInSpray(spray: Spray, eye: Vec3, sun: Vec3, sunShow = 1, ring = BOW): SprayBow {
  const none: SprayBow = { strength: 0, at: null, arcs: [] },
    // Sunlight that only skims the ground is weak, and from below it there is none.
    light = Math.min(1, Math.max(0, sunShow)) * soft(sun[1] / 0.08)
  if (light <= 0) return none
  // Round the point opposite the Sun: `up` leads from there to the top of the bow, `right` to its right end.
  const s = unit(sun),
    level = Math.hypot(s[0], s[2]),
    away: Vec3 = [-s[0], -s[1], -s[2]],
    right: Vec3 = level < 1e-6 ? [1, 0, 0] : [s[2] / level, 0, -s[0] / level],
    up = cross(right, away),
    near = Math.cos(ring * RAD),
    out = Math.sin(ring * RAD)
  // Which part of the ring can meet the spray: all that is no farther from the middle of a ball round it than the ball
  // looks wide. `mid` is the place on the ring nearest to it, and `half` how far the part goes to either side, clockwise
  // from the top. From afar that is a small part, and it is looked at all the more finely.
  const m: Vec3 = [spray.x - eye[0], spray.high / 2 - eye[1], spray.y - eye[2]],
    far = Math.hypot(...m),
    ball = Math.hypot(spray.r, spray.high / 2),
    dot = (v: Vec3) => m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    mid = Math.atan2(dot(right), dot(up))
  let half = Math.PI
  if (far > ball) {
    const c = (Math.sqrt(far * far - ball * ball) - near * dot(away)) / (out * Math.hypot(dot(right), dot(up)))
    if (c >= 1) return none
    half = c <= -1 ? Math.PI : Math.acos(c)
  }
  const arcs: Drop[][] = []
  let best: Drop | null = null,
    piece: Drop[] | null = null
  for (let i = 0; i < LOOKS; i++) {
    const f = mid + (((i + 0.5) / LOOKS) * 2 - 1) * half,
      r = Math.sin(f) * out,
      u = Math.cos(f) * out,
      d: Vec3 = [away[0] * near + right[0] * r + up[0] * u, away[1] * near + right[1] * r + up[1] * u, away[2] * near + right[2] * r + up[2] * u],
      drop = through(spray, eye, d)
    if (!drop) {
      piece = null
      continue
    }
    drop.strength *= light
    if (!piece) arcs.push((piece = []))
    piece.push(drop)
    if (!best || drop.strength > best.strength) best = drop
  }
  return best ? { strength: best.strength, at: best.at, arcs } : none
}
