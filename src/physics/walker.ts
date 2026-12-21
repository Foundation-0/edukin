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
 * GAME CHOICE, not physics: the share of a drawn slope that the legs feel. The map is drawn far smaller than the
 * hero, so its hills are packed close: half of the ground north of the meadow is steeper than 0.3, and at full
 * strength every way across it was the same slog. At a quarter a hill is felt as a hill and never as glue.
 */
export const HILL_FELT = 0.25
/** The slowest a hill makes the hero, and the quickest. */
const HILL_MIN = 0.8,
  HILL_MAX = 1.12

/**
 * Tobler's hiking function (Tobler 1993), as a share of the flat-ground speed. `grade` is the drawn rise per run
 * along the heading, of which the legs feel `HILL_FELT`. Fastest on a gentle downhill, slower up or steeply down.
 */
export function slopePace(grade: number): number {
  return clamp(Math.exp(-3.5 * Math.abs(grade * HILL_FELT + 0.05)) / TOBLER_FLAT, HILL_MIN, HILL_MAX)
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
 * What the legs of a follower should ask for to keep `gap` units behind `lead`, which is moving at `leadVel`.
 * Returns the `want` for `stepWalker` (given the same tune and grip, and a pace of 1).
 *
 * It asks for the leader's own speed away from it, plus what closes the gap. Asking only for what closes the gap
 * would leave it running far enough behind for that alone to make up a walking pace. It never backs away: a
 * leader that comes toward it is let come.
 */
export function followWant(pos: Vec, lead: Vec, leadVel: Vel, gap: number, tune: WalkTune, grip: number): Vec {
  const dx = lead.x - pos.x
  const dy = lead.y - pos.y
  const d = Math.hypot(dx, dy)
  if (!(d > 1e-9)) return { x: 0, y: 0 }
  const over = d - gap
  const away = (leadVel.vx * dx + leadVel.vy * dy) / d
  // Inside the gap it eases off along the same line that `arriveSpeed` follows close in, so nothing jumps at the gap.
  const close = over > 0 ? arriveSpeed(over, tune, grip) : tune.tau > 0 ? over / (4 * tune.tau) : 0
  const ask = Math.min(tune.top, Math.max(0, away) + close)
  if (!(ask > 0)) return { x: 0, y: 0 }
  return { x: (dx / d) * (ask / tune.top), y: (dy / d) * (ask / tune.top) }
}

/** How close a walker must pass to a point on its route for the point to count as reached, in units. */
const ROUTE_REACH = 3
/** A route point this close that the walker has already gone past counts as reached too. */
const ROUTE_PASS = 7
/** The stretch of route either side of a point that is read to find how sharply the route bends there. */
const ROUTE_ARM = 12
/** A walker this close to the last point of its route, and this slow, stops on it. */
const ARRIVE_DIST = 1.5
const ARRIVE_SPEED = 20

/**
 * What the legs should ask for to follow `route`, a list of points a few units apart that ends where the
 * walker means to stop. Returns the `want` for `stepWalker` (given the same tune, pace and grip).
 *
 * - Points the walker has reached or gone past are taken off the front of `route`.
 * - On the last point and slow enough, the walker stops: the route is emptied, `vel` is zeroed and the want
 *   is zero.
 * - Otherwise the walker heads for the next point, at a speed it can hold through the bends ahead and shed
 *   before the end.
 *
 * A body turning on a circle of radius R needs a sideways push of v^2 / R, and the ground gives grip * a0 at
 * most. So a bend of radius R is taken at sqrt(grip * a0 * R) or slower, and the walker brakes to that speed
 * before it gets there. The radius is that of the circle through the bend's corner and the points one arm
 * (12 units) either side of it, with the walker itself standing in for route already walked. On dry ground only a sharp corner slows the hero; on frost every bend does.
 */
export function routeWant(pos: Vec, vel: Vel, route: Vec[], tune: WalkTune, pace: number, grip: number): Vec {
  while (route.length > 1) {
    const a = route[0]
    const b = route[1]
    const gap = Math.hypot(a.x - pos.x, a.y - pos.y)
    const behind = (a.x - pos.x) * (b.x - a.x) + (a.y - pos.y) * (b.y - a.y) <= 0
    if (gap <= ROUTE_REACH || (behind && gap <= ROUTE_PASS)) route.shift()
    else break
  }
  if (!route.length) return { x: 0, y: 0 }
  const dx = route[0].x - pos.x
  const dy = route[0].y - pos.y
  const d = Math.hypot(dx, dy)
  if (route.length === 1 && d <= ARRIVE_DIST && Math.hypot(vel.vx, vel.vy) < ARRIVE_SPEED) {
    route.length = 0
    vel.vx = 0
    vel.vy = 0
    return { x: 0, y: 0 }
  }
  if (!(d > 1e-9)) return { x: 0, y: 0 }
  const a = Math.max(0, grip) * tune.a0
  // Nothing farther off than this can ask for less than top speed now.
  const horizon = a > 0 ? (tune.top * tune.top) / (2 * a) + 4 * a * tune.tau * tune.tau + ROUTE_ARM : Infinity
  let cap = tune.top
  // How far along the route each point is from the walker, as far as the horizon.
  const far: number[] = [d]
  for (let i = 1; i < route.length && far[i - 1] < horizon + ROUTE_ARM; i++)
    far.push(far[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y))
  const n = far.length
  for (let i = 0; i < n - 1 && far[i] < horizon; i++) {
    // The points one arm back and one arm on along the route. Back stops at the walker, on at the route's end.
    let j = i - 1
    while (j >= 0 && far[i] - far[j] < ROUTE_ARM) j--
    let k = i + 1
    while (k < n - 1 && far[k] - far[i] < ROUTE_ARM) k++
    const back = j < 0 ? pos : route[j]
    const ix = route[i].x - back.x
    const iy = route[i].y - back.y
    const ox = route[k].x - route[i].x
    const oy = route[k].y - route[i].y
    const il = Math.hypot(ix, iy)
    const ol = Math.hypot(ox, oy)
    if (!(il > 0 && ol > 0)) continue
    // sin of half the turn, from the cosine of the turn.
    const half = Math.sqrt(Math.max(0, (1 - (ix * ox + iy * oy) / (il * ol)) / 2))
    if (half < 0.05) continue
    const bend = Math.sqrt((a * ROUTE_ARM) / (2 * half))
    // The bend begins a little before its corner.
    cap = Math.min(cap, Math.hypot(bend, arriveSpeed(far[i] - ROUTE_ARM / 2, tune, grip)))
  }
  if (n === route.length) cap = Math.min(cap, arriveSpeed(far[n - 1], tune, grip))
  const full = tune.top * Math.max(0, pace)
  const share = full > 0 ? Math.min(1, cap / full) : 0
  return { x: (dx / d) * share, y: (dy / d) * share }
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
