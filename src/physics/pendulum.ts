/**
 * A weight on a thread. The thread cannot stretch, but it can go slack. The point it hangs from may be moved about.
 *
 * Nothing here is an animation: the weight falls, and the thread only stops it from going farther off than its length.
 * So it hangs straight down on any slope, swings at its own pace (2 pi sqrt(L / g) for small swings, whatever it
 * weighs), is left behind when its owner starts and swings on when its owner stops, and in a jump, when both fall
 * alike, the thread pulls at nothing and the weight floats.
 *
 * Metres, seconds, z up. Turn drawn units into metres with BODY (60 to the metre).
 */
import { G } from './units'

export interface Pendulum {
  /** Length of the thread, metres. */
  L: number
  /** The weight, and how fast it goes, in the world. */
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Where the thread hangs from. */
  px: number
  py: number
  pz: number
  /** The pull in the thread against the weight's own weight: 1 hanging still, 0 slack. */
  pull: number
}

export interface PendulumAir {
  /** Air going by at the weight, m/s. */
  x: number
  y: number
  z?: number
  /** Air drag: the push of 1 m/s of wind in m/s^2. 0.02 for a hanging ball of stone or wood. */
  k: number
}

/** Hangs still under its point. */
export const newPendulum = (L: number, px = 0, py = 0, pz = L): Pendulum => ({
  L, x: px, y: py, z: pz - L, vx: 0, vy: 0, vz: 0, px, py, pz, pull: 1,
})

/** There and back for a small swing, seconds. */
export const pendulumPeriod = (L: number, g = G): number => 2 * Math.PI * Math.sqrt(L / g)

/** There and back for a swing of `a` radians to either side: a little longer, by Gauss's mean. */
export function widePeriod(L: number, a: number, g = G): number {
  let p = 1,
    q = Math.cos(a / 2)
  for (let i = 0; i < 6; i++) [p, q] = [(p + q) / 2, Math.sqrt(p * q)]
  return pendulumPeriod(L, g) / p
}

/** Steps inside one step of 1/60 s. */
const SUB = 4

/**
 * One step. (px, py, pz) is where the thread hangs from at the end of it. `loss` is the rate a swing dies away, per
 * second (0.12 loses a third of a swing in some 7 s). `limit` (radians) is a game choice for a weight that must not
 * fly wild: past that angle the swing outward is braked softly. The way back is always free.
 */
export function pendulumStep(
  b: Pendulum,
  px: number,
  py: number,
  pz: number,
  h: number,
  o: { loss?: number; air?: PendulumAir; limit?: number } = {},
): void {
  const dt = h / SUB,
    keep = Math.exp(-(o.loss ?? 0.12) * dt * 2),
    ux = (px - b.px) / h,
    uy = (py - b.py) / h,
    uz = (pz - b.pz) / h
  // A jump of more than a few lengths is no movement: it was put somewhere else.
  if (Math.hypot(px - b.px, py - b.py, pz - b.pz) > 4 * b.L + 0.5) {
    Object.assign(b, newPendulum(b.L, px, py, pz))
    return
  }
  let pull = 0
  for (let i = 0; i < SUB; i++) {
    let ax = 0,
      ay = 0,
      az = -G
    if (o.air) {
      const wx = o.air.x - b.vx,
        wy = o.air.y - b.vy,
        wz = (o.air.z ?? 0) - b.vz,
        q = o.air.k * Math.hypot(wx, wy, wz)
      ax += q * wx
      ay += q * wy
      az += q * wz
    }
    const kx = b.vx + (ax * dt) / 2,
      ky = b.vy + (ay * dt) / 2,
      kz = b.vz + (az * dt) / 2
    let x = b.x + kx * dt,
      y = b.y + ky * dt,
      z = b.z + kz * dt
    b.px += ux * dt
    b.py += uy * dt
    b.pz += uz * dt
    // The thread as it was at the start of the step gives the way it pulls.
    const ox = b.x - (b.px - ux * dt),
      oy = b.y - (b.py - uy * dt),
      oz = b.z - (b.pz - uz * dt)
    const far = Math.hypot(x - b.px, y - b.py, z - b.pz),
      taut = far > b.L
    if (taut) {
      // Pull along the old line of the thread until the weight is exactly its length away.
      const rx = x - b.px,
        ry = y - b.py,
        rz = z - b.pz,
        oo = ox * ox + oy * oy + oz * oz,
        ro = rx * ox + ry * oy + rz * oz,
        disc = ro * ro - oo * (rx * rx + ry * ry + rz * rz - b.L * b.L)
      if (disc >= 0 && ro > 0 && oo > 1e-12) {
        const s = (ro - Math.sqrt(disc)) / oo
        x -= ox * s
        y -= oy * s
        z -= oz * s
      } else {
        // Snapped tight from slack: straight toward the point.
        x = b.px + (rx / far) * b.L
        y = b.py + (ry / far) * b.L
        z = b.pz + (rz / far) * b.L
      }
    }
    let vx = (x - b.x) / dt + (ax * dt) / 2,
      vy = (y - b.y) / dt + (ay * dt) / 2,
      vz = (z - b.z) / dt + (az * dt) / 2
    if (taut) {
      // The thread stops all movement away from its point.
      const nx = (x - b.px) / b.L,
        ny = (y - b.py) / b.L,
        nz = (z - b.pz) / b.L,
        out = (vx - ux) * nx + (vy - uy) * ny + (vz - uz) * nz
      vx -= out * nx
      vy -= out * ny
      vz -= out * nz
      // What the thread did to the speed, next to what the weight's own weight would have done.
      pull += Math.hypot(vx - b.vx - ax * dt, vy - b.vy - ay * dt, vz - b.vz - az * dt) / (dt * G)
      // The swing against the point it hangs from dies away, and faster outward past the limit.
      let k = keep
      if (o.limit !== undefined && nz > -Math.cos(o.limit) && vz > uz) {
        const over = Math.acos(Math.max(-1, Math.min(1, -nz))) - o.limit
        k *= Math.exp(-(40 + 400 * over) * dt)
      }
      vx = ux + (vx - ux) * k
      vy = uy + (vy - uy) * k
      vz = uz + (vz - uz) * k
    }
    b.x = x
    b.y = y
    b.z = z
    b.vx = vx
    b.vy = vy
    b.vz = vz
  }
  b.px = px
  b.py = py
  b.pz = pz
  b.pull = pull / SUB
}

/** How far the thread is from straight down, radians. */
export const pendulumAngle = (b: Pendulum): number => Math.atan2(Math.hypot(b.x - b.px, b.y - b.py), b.pz - b.z)
/** How slack the thread is: 0 taut, 1 the weight is at the point it hangs from. Bow the drawn thread by this. */
export const pendulumSlack = (b: Pendulum): number =>
  Math.max(0, 1 - Math.hypot(b.x - b.px, b.y - b.py, b.z - b.pz) / b.L)
/** Energy for each kilogram, J, against hanging still. For the checks. */
export const pendulumEnergy = (b: Pendulum): number =>
  (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) / 2 + G * (b.z - b.pz + b.L)
