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
}
export const newCamera = (): Camera => ({ yaw: 0, pitch: 0.24, dist: 150, idle: 9 })

/**
 * The camera drifts round behind the hero while they walk, unless the player has just turned it, and unless the
 * hero is walking towards it (then swinging round would turn the controls about).
 */
export function followHero(c: Camera, h: Hero, dt: number) {
  c.idle += dt
  const off = turn(c.yaw, h.heading)
  if (c.idle > 1.2 && h.pace > 0.3 && Math.abs(off) < 2.5) c.yaw += off * Math.min(1, dt * 0.9)
  const dist = h.gliding ? 200 : 150
  c.dist += (dist - c.dist) * Math.min(1, dt * 2)
}

/** Where the camera is and what it looks at. It never goes under the ground. */
export function viewOf(
  c: Camera,
  h: Hero,
  footing: (x: number, z: number) => number,
): { eye: Vec3; target: Vec3 } {
  const target: Vec3 = [h.x, h.y + 27, h.z],
    flat = Math.cos(c.pitch) * c.dist,
    x = h.x - Math.sin(c.yaw) * flat,
    z = h.z + Math.cos(c.yaw) * flat
  return { eye: [x, Math.max(h.y + 27 + Math.sin(c.pitch) * c.dist, footing(x, z) + 7), z], target }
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
  /** True while it is moving left across the screen. */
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
