/**
 * The legs of a kin that goes somewhere by itself: a show (`show.ts`) and something it does of its own accord
 * (`life.ts`) walk the same body, by the same walker as the hero and on the same ground.
 */
import { home, onBridge, type Point } from '../land'
import { KIN_FOLLOW, hopStart, hopStep, routeWant, slideMove, stepWalker, type Hop, type Vel } from '../physics/walker'
import type { PlayEnv } from './view'

export interface Legs extends Point {
  vel: Vel
  leap: Hop
  face: 1 | -1
  route: Point[] | undefined
  stuck: number
}

/** How high it bounces at a trot. */
export const TROT_HOP = 4

/** A body that goes on from where the companion is, at the speed it has, and as high off the ground. */
export const legsFrom = (env: PlayEnv, face: 1 | -1, leap: Hop): Legs => ({
  x: env.partner.x,
  y: env.partner.y,
  vel: { vx: env.partnerVel?.vx ?? 0, vy: env.partnerVel?.vy ?? 0 },
  leap: { z: leap.z, vz: leap.vz },
  face,
  route: undefined,
  stuck: 0,
})

export const hopUp = (b: Legs, high: number) => {
  if (b.leap.z <= 0) b.leap.vz = hopStart(high)
}

/** One step of the legs. `to` is where it is going; without one it stands. True once it is there, or cannot get nearer. */
export function walk(b: Legs, to: Point | undefined, env: PlayEnv, dt: number): boolean {
  const grip = env.fields.ground(b.x, b.y).grip
  let there = true
  if (to) {
    // The way ends on the spot itself when feet can stand on it, else as near as they can get.
    if (!b.route) {
      const way = env.ground?.route(b, to) ?? []
      if (env.open(to.x, to.y) || !way.length) way.push({ x: to.x, y: to.y })
      b.route = way
      b.stuck = 0
    }
    const want = routeWant(b, b.vel, b.route, KIN_FOLLOW, 1, grip)
    there = b.route.length === 0
    stepWalker(b.vel, want, KIN_FOLLOW, 1, grip, dt)
  } else stepWalker(b.vel, { x: 0, y: 0 }, KIN_FOLLOW, 1, grip, dt)
  const speed = Math.hypot(b.vel.vx, b.vel.vy)
  if (speed > 0.5) {
    // Open ground, and the bridges the hero goes over. Led somewhere that is neither, it may walk off it.
    const free = (x: number, y: number) => env.open(x, y) || onBridge(x, y),
      stray = !free(b.x, b.y)
    slideMove(b, b.vel, dt, (x, y) => stray || free(x, y))
    if (Math.abs(b.vel.vx) > 4) b.face = b.vel.vx > 0 ? 1 : -1
    if (!there && speed > 30) hopUp(b, TROT_HOP)
  } else b.vel.vx = b.vel.vy = 0
  if (to && !there) {
    b.stuck = Math.hypot(b.vel.vx, b.vel.vy) < 6 ? b.stuck + dt : 0
    if (b.stuck > 0.6) there = true
  }
  if (b.leap.vz !== 0 || b.leap.z > 0) hopStep(b.leap, dt)
  return there
}

export const lookAt = (b: Legs, p: Point) => {
  if (Math.abs(p.x - b.x) > 3) b.face = p.x > b.x ? 1 : -1
}

/** The step before the cottage door: the nearest open ground to it. */
export function doorStep(open: (x: number, y: number) => boolean): Point | undefined {
  for (let y = home.y + 6; y < home.y + 40; y += 4) if (open(home.x - 16, y)) return { x: home.x - 16, y }
  return undefined
}
