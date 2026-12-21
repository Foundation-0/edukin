// How the hero moves over the land and how the camera follows: rules only, no drawing and no input devices.
import { clamp, mix, turn, type Vec3 } from './gl/math'

export interface Hero {
  x: number
  /** Height of the feet. */
  y: number
  z: number
  /** Speed upward, units a second. */
  vy: number
  /** The way the hero faces, radians clockwise from north. */
  heading: number
  grounded: boolean
  gliding: boolean
  /** Distance walked, for the stride. */
  stride: number
  /** 0 standing to 1 at full pace. */
  pace: number
}

export interface Steer {
  /** -1 (left) to 1 (right) and -1 (back) to 1 (forward), as the camera sees it. */
  across: number
  along: number
  /** Held: a press on the ground jumps, and holding on in the air opens the kite. */
  up: boolean
}

export interface Terrain {
  /** Height of what feet stand on at (x, z). */
  footing(x: number, z: number): number
  /** Height of the water's surface over (x, z), if there is water there. */
  waterOver(x: number, z: number): number | undefined
  /** True where something solid stands. */
  blocked(x: number, z: number): boolean
  /** How fast the air is rising at a point, units a second. */
  lift(x: number, y: number, z: number): number
  /** The furthest the hero may go from the middle of the map, each way. */
  edge: { x: number; z: number }
}

export const PACE = 64,
  JUMP = 86,
  GRAVITY = 235,
  /** A kite sinks this fast in still air, and carries the hero forward faster than walking. */
  SINK = 9,
  KITE_PACE = 1.45,
  /** The steepest slope that can be walked up (rise over run), and the depth of water that turns the hero back. */
  STEEP = 0.9,
  DEEP = 12

export const newHero = (x: number, z: number, y: number): Hero => ({
  x,
  y,
  z,
  vy: 0,
  heading: Math.PI,
  grounded: true,
  gliding: false,
  stride: 0,
  pace: 0,
})

/** Moves the hero for `dt` seconds. `yaw` is the way the camera looks (radians clockwise from north). */
export function stepHero(h: Hero, steer: Steer, yaw: number, dt: number, land: Terrain, jumpNow: boolean) {
  const push = Math.min(1, Math.hypot(steer.across, steer.along))
  let depth = 0
  const water = land.waterOver(h.x, h.z)
  if (water !== undefined) depth = Math.max(0, water - land.footing(h.x, h.z))
  if (push > 0.05) {
    // Forward on the stick is away from the camera.
    const want = yaw + Math.atan2(steer.across, steer.along)
    h.heading += turn(h.heading, want) * Math.min(1, dt * 12)
    let speed = PACE * push * (h.gliding ? KITE_PACE : 1)
    if (h.grounded && depth > 1) speed *= mix(1, 0.5, clamp(depth / 6))
    const dx = Math.sin(h.heading) * speed * dt,
      dz = -Math.cos(h.heading) * speed * dt
    const open = (x: number, z: number) => {
      if (Math.abs(x) > land.edge.x || Math.abs(z) > land.edge.z || land.blocked(x, z)) return false
      const run = Math.hypot(x - h.x, z - h.z),
        foot = land.footing(x, z),
        over = land.waterOver(x, z)
      if (over !== undefined && over - foot > DEEP && h.grounded) return false
      // In the air only a wall of ground stops the hero; on foot, any slope too steep to climb.
      return h.grounded ? foot - h.y <= STEEP * run + 0.5 : foot - h.y <= 6
    }
    // Blocked straight on: slide along whichever way is open.
    if (open(h.x + dx, h.z + dz)) {
      h.x += dx
      h.z += dz
    } else if (open(h.x + dx, h.z)) h.x += dx
    else if (open(h.x, h.z + dz)) h.z += dz
    h.stride += speed * dt
  }
  h.pace += (push - h.pace) * Math.min(1, dt * 10)
  const foot = land.footing(h.x, h.z)
  if (h.grounded) {
    if (jumpNow) {
      h.vy = JUMP
      h.grounded = false
    } else if (h.y - foot > 5) {
      // Walked off an edge.
      h.grounded = false
      h.vy = 0
    } else h.y = foot
  }
  if (!h.grounded) {
    // The kite opens on the way down, and stays open for as long as it is held, even when the air carries it up.
    h.gliding = steer.up && (h.gliding || h.vy <= 0)
    if (h.gliding) {
      // Under a kite the hero soon moves with the air they are in, less the kite's own steady sink.
      const settle = land.lift(h.x, h.y, h.z) - SINK
      h.vy += (settle - h.vy) * Math.min(1, dt * 5)
    } else h.vy -= GRAVITY * dt
    h.y += h.vy * dt
    if (h.y <= foot) {
      h.y = foot
      h.vy = 0
      h.grounded = true
      h.gliding = false
    }
  } else h.gliding = false
  return { depth }
}

export interface Camera {
  /** The way it looks, radians clockwise from north, and how far it looks down. */
  yaw: number
  pitch: number
  dist: number
  /** Seconds since the player last turned it by hand. */
  idle: number
  /** 0 to 1: how far it has eased to a view that holds the kin and what it is touching together. */
  frame: number
  /** The middle of the two of them on the ground, while a hug or pour is held. */
  mid: [number, number]
  /** How fast it is turning for a hug (radians a second), how long the hug has been held, and the way it looked before. */
  spin: number
  held: number
  back?: number
  /** The height it looks at. It trails the hero's own, so that a jump is seen to go up. */
  look?: number
  /** Units it looks below the hero, which lifts them up the picture, clear of a talk along the foot of the screen. */
  low: number
}
export const newCamera = (): Camera => ({
  yaw: 0,
  pitch: 0.24,
  dist: 150,
  idle: 9,
  frame: 0,
  mid: [0, 0],
  spin: 0,
  held: 0,
  low: 0,
})

/** How far off the line between the two things the camera looks: a side three-quarter view, about 69 degrees. */
export const SIDE = 1.2,
  /** Already this far off the line (35 degrees), the two are clear of one another and the view is left alone. */
  CLEAR = 0.61,
  /** A press shorter than this does not turn the camera at all, seconds. */
  SETTLE = 0.3,
  /** The most it turns in a second, and how fast it gets up to that. */
  SPIN = 1.4,
  SPIN_UP = 5

/** Turns the camera toward `want` from rest and back to rest, never with a jerk. True once it is there. */
function turnTo(c: Camera, want: number, dt: number) {
  const off = turn(c.yaw, want),
    speed = clamp(off * 3.5, -SPIN, SPIN)
  c.spin += clamp(speed - c.spin, -SPIN_UP * dt, SPIN_UP * dt)
  c.yaw += c.spin * dt
  return Math.abs(off) < 0.01 && Math.abs(c.spin) < 0.05
}

/**
 * The view that shows two things side by side: it looks across the line between them, not along it, so neither
 * hides the other. Of the two sides it takes the one nearer the way the camera already looks, unless the hero (`from`)
 * would then stand between the camera and the pair: then it takes the side where the hero is out of the way.
 */
export function framing(
  a: { x: number; z: number },
  b: { x: number; z: number },
  yaw: number,
  from?: { x: number; z: number },
) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    span = Math.hypot(dx, dz),
    mid: [number, number] = [(a.x + b.x) / 2, (a.z + b.z) / 2]
  // On top of one another there is no line to look across: keep the view as it is.
  if (span < 0.5) return { yaw, mid, span }
  const line = Math.atan2(dx, -dz),
    left = line - SIDE,
    right = line + SIDE,
    near = Math.abs(turn(yaw, left)) <= Math.abs(turn(yaw, right)) ? left : right,
    far = near === left ? right : left
  if (!from) return { yaw: near, mid, span }
  // How far round from the hero the camera would sit, seen from the middle of the pair.
  const clear = (v: number) => Math.abs(turn(v + Math.PI, Math.atan2(from.x - mid[0], mid[1] - from.z)))
  return { yaw: clear(near) >= 1 || clear(near) >= clear(far) ? near : far, mid, span }
}

/** True when both things can already be seen side by side, and the hero is not standing in front of them. */
function clearView(
  pair: { a: { x: number; z: number }; b: { x: number; z: number }; from?: { x: number; z: number } },
  yaw: number,
) {
  const line = Math.atan2(pair.b.x - pair.a.x, pair.a.z - pair.b.z),
    off = Math.abs(turn(yaw, line)),
    f = framing(pair.a, pair.b, yaw)
  if (Math.min(off, Math.PI - off) < CLEAR) return false
  if (!pair.from) return true
  const hero = Math.atan2(pair.from.x - f.mid[0], f.mid[1] - pair.from.z)
  return Math.abs(turn(yaw + Math.PI, hero)) >= CLEAR
}

/**
 * While a hug or pour is held (`pair` is the kin and what it is touching, and `from` the hero) the camera looks at the
 * middle of the two, and turns round to that side view if they are not already clear of one another. When it is let
 * go, the view goes back to the hero and turns back to the way it looked before, so "up" still leads where it did. A
 * camera the player has just turned by hand, or a hero who is walking, is left alone. `quiet` (reduced motion) never
 * turns the view. `glance` is a way to look with nothing held, as when a kin is curious about something over there.
 */
export function holdFrame(
  c: Camera,
  pair:
    { a: { x: number; z: number }; b: { x: number; z: number }; from?: { x: number; z: number } } | undefined,
  walking: boolean,
  dt: number,
  quiet = false,
  glance?: number,
) {
  const byHand = c.idle <= 1.2
  if (pair && !walking) {
    const f = framing(pair.a, pair.b, c.yaw, pair.from),
      before = c.held
    c.held += dt
    c.mid = f.mid
    // Whether to turn is settled once, as the kin has got up against the thing, and then kept to.
    if (before < SETTLE && c.held >= SETTLE && !quiet && !byHand && !clearView(pair, c.yaw)) c.back ??= c.yaw
    if (byHand) c.back = undefined
    if (c.back !== undefined && c.held >= SETTLE) turnTo(c, f.yaw, dt)
    else c.spin = 0
    c.frame += (1 - c.frame) * Math.min(1, dt * 3)
  } else {
    c.held = 0
    if (walking || byHand) c.back = undefined
    if (glance !== undefined) {
      c.back = undefined
      turnTo(c, glance, dt)
    } else if (c.back === undefined) {
      // Let a turn that was under way run out rather than stop dead, unless a hand has taken over.
      c.spin = byHand ? 0 : c.spin * Math.exp(-8 * dt)
      c.yaw += c.spin * dt
    } else if (turnTo(c, c.back, dt)) c.back = undefined
    c.frame += (0 - c.frame) * Math.min(1, dt * 2)
  }
}

/**
 * Where the kin stand when they are not busy: beside the hero and a little ahead, one on each side, so none of them
 * is ever directly behind and hidden by the hero.
 */
export function kinSlot(h: { x: number; z: number; heading: number }, n: number) {
  const side = n % 2 === 0 ? 1 : -1,
    out = 24 + 9 * Math.floor(n / 2),
    ahead = 9
  return {
    x: h.x + Math.sin(h.heading) * ahead + Math.cos(h.heading) * side * out,
    z: h.z - Math.cos(h.heading) * ahead + Math.sin(h.heading) * side * out,
  }
}

/**
 * The camera drifts round behind the hero while they walk, unless the player has just turned it, and unless the
 * hero is walking towards it (then swinging round would turn the controls about).
 */
export function followHero(c: Camera, h: Hero, dt: number) {
  c.idle += dt
  const off = turn(c.yaw, h.heading)
  if (c.idle > 1.2 && h.pace > 0.3 && c.frame < 0.05 && Math.abs(off) < 2.5)
    c.yaw += off * Math.min(1, dt * 0.9)
  // On the ground the view keeps up with the feet. In a jump it lags, so the hero visibly goes up and comes down.
  const want = h.y + 27,
    rate = h.gliding ? 5 : h.grounded ? 14 : h.vy > 0 ? 4 : 9
  c.look =
    c.look === undefined || Math.abs(want - c.look) > 90
      ? want
      : c.look + (want - c.look) * Math.min(1, dt * rate)
  const dist = h.gliding ? 200 : 150
  c.dist += (dist - c.dist) * Math.min(1, dt * 2)
}

/** Where the camera is and what it looks at. It never goes under the ground. */
export function viewOf(
  c: Camera,
  h: Hero,
  footing: (x: number, z: number) => number,
): { eye: Vec3; target: Vec3 } {
  // While two things are framed, the camera looks part of the way from the hero to the middle of them.
  const k = c.frame * 0.75,
    look = c.look ?? h.y + 27,
    target: Vec3 = [mix(h.x, c.mid[0], k), look - c.low, mix(h.z, c.mid[1], k)],
    flat = Math.cos(c.pitch) * c.dist,
    x = target[0] - Math.sin(c.yaw) * flat,
    z = target[2] + Math.cos(c.yaw) * flat
  return { eye: [x, Math.max(look + Math.sin(c.pitch) * c.dist, footing(x, z) + 7), z], target }
}

/** Which of the hero's four pictures to show: seen from behind when walking away from the camera, and so on. */
export function facing(heading: number, yaw: number): 'up' | 'down' | 'left' | 'right' {
  const off = turn(yaw, heading)
  if (Math.abs(off) < Math.PI / 4) return 'up'
  if (Math.abs(off) > (Math.PI * 3) / 4) return 'down'
  return off > 0 ? 'right' : 'left'
}

export interface Follower {
  x: number
  y: number
  z: number
  /** Distance travelled, for its hop. */
  hop: number
  /** True while it faces left across the screen. (The pictures are drawn facing left: see where they are stood up.) */
  flip: boolean
}

/** A kin keeps `gap` behind whoever it follows, hurrying when it falls behind. */
export function follow(
  f: Follower,
  lead: { x: number; z: number },
  gap: number,
  dt: number,
  footing: (x: number, z: number) => number,
  right: Vec3,
) {
  const dx = lead.x - f.x,
    dz = lead.z - f.z,
    d = Math.hypot(dx, dz)
  if (d > gap) {
    const step = Math.min(d - gap, (PACE * 1.25 + (d - gap) * 2) * dt)
    f.x += (dx / d) * step
    f.z += (dz / d) * step
    f.hop += step
    const side = dx * right[0] + dz * right[2]
    if (Math.abs(side) > 0.2 * d) f.flip = side < 0
  }
  f.y = footing(f.x, f.z)
}
