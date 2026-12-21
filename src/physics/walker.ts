/**
 * Walkers: the hero, the companion and the shy kin all walk the same way. The legs push toward a wanted
 * velocity, and the ground limits how hard they can push.
 *
 *   a = clampMag((v_want - v) / tau, grip * a0)
 *
 * This is a velocity servo with a Coulomb limit on the push. The limit is the same for speeding up and for
 * braking, so the ground lost while starting is won back while stopping: a want held for T seconds and then
 * let go still covers top * T units.
 *
 * Slope and wind change the wanted speed (the pace), not the forces inside the servo. Hops are ballistic
 * under `G_BODY`. All speeds are in drawn units per second at `BODY` scale.
 */
import { G_BODY, RHO_AIR } from './units'
import { clamp, relax, type Vec } from './num'

export interface Vel {
  vx: number
  vy: number
}

/** How one kind of walker moves: top speed (u/s), hardest push on dry ground (u/s^2), and servo time (s). */
export interface WalkTune {
  top: number
  a0: number
  tau: number
}

/** The hero: 104 u/s is a brisk 1.73 m/s walk. */
export const HERO: WalkTune = { top: 104, a0: 700, tau: 0.06 }
/** A kin catching up with the hero. */
export const KIN_FOLLOW: WalkTune = { top: 170, a0: 1100, tau: 0.06 }

/** Tobler's flat-ground value, exp(-3.5 * 0.05), so that a grade of zero gives a pace of exactly 1. */
const TOBLER_FLAT = Math.exp(-0.175)

/**
 * Tobler's hiking function (Tobler 1993), as a share of the flat-ground speed. `grade` is the rise per run
 * along the heading. Fastest on a gentle downhill (grade -0.05), slower up or steeply down.
 */
export function slopePace(grade: number): number {
  return clamp(Math.exp(-3.5 * Math.abs(grade + 0.05)) / TOBLER_FLAT, 0.6, 1.08)
}

/** Drag coefficient of a walking body, its front area in m^2, and the push of the legs in newtons. */
const WALK_CD = 0.9
const WALK_AREA = 0.3
const WALK_DRIVE = 100

/**
 * Headwind drag F = 0.5 * rho * Cd * A * w |w| set against a 100 N drive. `headwind` is the wind in m/s
 * against the heading (positive slows the walker, negative is a tail wind and helps a little).
 */
export function windPace(headwind: number): number {
  const drag = 0.5 * RHO_AIR * WALK_CD * WALK_AREA * headwind * Math.abs(headwind)
  return clamp(1 - drag / WALK_DRIVE, 0.8, 1.05)
}

/**
 * One step of the legs. The wanted velocity is want * tune.top * pace, where `want` is no longer than 1
 * (a shorter vector asks for less speed; a longer one is shortened to 1). Changes `vel` only.
 *
 * While the servo asks for more than the ground can give, the push is held at the limit, straight toward the
 * wanted velocity. Once the ask fits under the limit the step is the exact relaxation. A step that crosses
 * from one to the other is split at the crossing, so the result never passes the wanted velocity.
 */
export function stepWalker(vel: Vel, want: Vec, tune: WalkTune, pace: number, grip: number, h: number): void {
  if (!(h > 0)) return
  const wm = Math.hypot(want.x, want.y)
  const k = (wm > 1 ? 1 / wm : 1) * tune.top * Math.max(0, pace)
  const tx = want.x * k
  const ty = want.y * k
  // A want or pace that is not a number must never poison the velocity.
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return
  const dx = tx - vel.vx
  const dy = ty - vel.vy
  const d = Math.hypot(dx, dy)
  if (d === 0) return
  const amax = Math.max(0, grip) * tune.a0
  if (!(tune.tau > 0)) {
    // No servo lag: the push is the limit until the wanted velocity is reached.
    if (amax * h >= d) {
      vel.vx = tx
      vel.vy = ty
    } else {
      vel.vx += (dx / d) * amax * h
      vel.vy += (dy / d) * amax * h
    }
    return
  }
  // The gap at which the servo's ask, gap / tau, equals the limit.
  const edge = amax * tune.tau
  let left = h
  let vx = vel.vx
  let vy = vel.vy
  if (d > edge) {
    if (!(amax > 0)) return
    // Push at the limit until the gap shrinks to the edge, or the step runs out.
    const t = Math.min(left, (d - edge) / amax)
    vx += (dx / d) * amax * t
    vy += (dy / d) * amax * t
    left -= t
  }
  if (left > 0) {
    vx = relax(vx, tx, tune.tau, left)
    vy = relax(vy, ty, tune.tau, left)
  }
  vel.vx = vx
  vel.vy = vy
}

/**
 * The speed to ask for `dist` units from where the walker means to stop, so that it brakes to a stop on the
 * spot. Never more than the top speed.
 *
 * The plain braking curve, v = sqrt(2 a d), is the speed a body could shed at the ground's limit a. But the
 * legs answer a wanted speed late (by tau), so asking for that curve would run past the spot. So the ask
 * allows for the lag, in two parts that meet (same speed, no jump) at d = 4 a tau^2:
 *
 * - Far out, the ask is sqrt(2 a (d - 2 a tau^2)) - a tau. The body then runs a tau above the ask, which is
 *   just the gap at which the servo pushes at the limit, and so it follows a true limit braking curve.
 * - Close in, the ask is d / (4 tau). With the servo this makes a critically damped approach, which settles
 *   onto the spot without swinging past it.
 *
 * This is a speed, not a share of top speed, and it already is the speed to hold. `stepWalker` multiplies its
 * want by top * pace, so a caller passes want = dir * min(1, arriveSpeed(d) / (tune.top * pace)). Leaving the
 * pace out of that division asks for more than the curve on a fast downhill and runs a little past the spot
 * on frost.
 * Because the cap is the flat top speed, a walk to a spot gets no extra speed from a downhill.
 */
export function arriveSpeed(dist: number, tune: WalkTune, grip: number): number {
  const d = Math.max(0, dist)
  const a = Math.max(0, grip) * tune.a0
  const tau = tune.tau
  if (!(tau > 0)) return Math.min(tune.top, Math.sqrt(2 * a * d))
  const near = 4 * a * tau * tau
  if (d <= near) return Math.min(tune.top, d / (4 * tau))
  return Math.min(tune.top, Math.sqrt(2 * a * (d - 0.5 * near)) - a * tau)
}

/**
 * Move `pos` by vel * h where `free` allows. Tries the full move, then x only, then y only. A blocked part of
 * the velocity is set to zero, so the body slides along a wall instead of pushing into it. Returns true when
 * the body could not move at all.
 */
export function slideMove(pos: Vec, vel: Vel, h: number, free: (x: number, y: number) => boolean): boolean {
  const nx = pos.x + vel.vx * h
  const ny = pos.y + vel.vy * h
  if (free(nx, ny)) {
    pos.x = nx
    pos.y = ny
    return false
  }
  if (vel.vx !== 0 && free(nx, pos.y)) {
    pos.x = nx
    vel.vy = 0
    return false
  }
  if (vel.vy !== 0 && free(pos.x, ny)) {
    pos.y = ny
    vel.vx = 0
    return false
  }
  vel.vx = 0
  vel.vy = 0
  return true
}

/** A hop: height above the ground and upward speed, in `BODY` units. */
export interface Hop {
  z: number
  vz: number
}

/** The take-off speed that carries a hop to `apex` units high. */
export function hopStart(apex: number): number {
  return Math.sqrt(2 * G_BODY * Math.max(0, apex))
}

/** How long a hop to `apex` units stays in the air, in seconds. */
export function hopTime(apex: number): number {
  return 2 * Math.sqrt((2 * Math.max(0, apex)) / G_BODY)
}

/**
 * One step of a hop under gravity. The height moves by the mean of the old and new speeds, which is exact
 * for constant gravity, so the hop peaks at its apex and lasts `hopTime` whatever the step. Returns true on
 * landing, with the height and speed set to zero.
 */
export function hopStep(hp: Hop, h: number): boolean {
  const v0 = hp.vz
  hp.vz = v0 - G_BODY * h
  hp.z += 0.5 * (v0 + hp.vz) * h
  if (hp.z <= 0) {
    hp.z = 0
    hp.vz = 0
    return true
  }
  return false
}
