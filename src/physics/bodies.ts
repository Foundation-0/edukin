/**
 * Bodies that the fields move: light ones (seeds and leaves, which the air carries) and heavy loose ones
 * (pebbles, cones and sticks, which are thrown, bounce, roll, skip, sink or float).
 *
 * Every law here is worked out in SI units and turned into drawn units by one named scale at the boundary.
 * Light bodies use `AIR` for both ground axes and height. Heavy bodies keep their ground position in map
 * units and their height and all three velocities at `BODY` scale, because the child and what it throws are
 * drawn big.
 *
 * Nothing here reads a clock or rolls unseeded dice: the same body in the same fields always does the same.
 */
import type { EventLog, Fact, FactBy, FactKind } from './log'
import { quadDrag, relax } from './num'
import type { Vec } from './num'
import type { Fields } from './types'
import { AIR, BODY, G, RHO_AIR, WATER } from './units'

/** The wind at a place, m/s. A reading that is not a number counts as still air, so one bad reading cannot poison a body. */
function windAt(f: Fields, x: number, y: number, z: number): Vec {
  const w = f.wind(x, y, z)
  return Number.isFinite(w.x) && Number.isFinite(w.y) ? w : { x: 0, y: 0 }
}

// ---------------------------------------------------------------------------------------------------------
// Light bodies
// ---------------------------------------------------------------------------------------------------------

/** Steady fall speed of a dandelion seed, m/s (3.4 drawn units a second, about 0.49 m/s). */
export const SEED_FALL = 3.4 / AIR
/** Steady fall speed of a leaf, m/s. Unverified; real leaves range from about 0.8 to 2. */
export const LEAF_FALL = 1.2
/** Height in `AIR` units (12 m) above which a light body has left the meadow. */
export const AWAY_H = 84
/** Seconds after which a light body still in the air counts as gone. */
export const AWAY_AGE = 120

export interface Light {
  id: number
  kind: 'seed' | 'leaf'
  /** Map position. */
  x: number
  y: number
  /** Height above the ground, `AIR` units. */
  h: number
  /** Velocity in drawn units per second (m/s times `AIR`), ground axes and height. */
  vx: number
  vy: number
  vh: number
  /** Seconds since it was let go. */
  age: number
  /** A per-body number the play layer uses for its declared weave. Not read here. */
  n: number
  by: FactBy
  /** Where it was let go. */
  ox: number
  oy: number
  /** Lowest height of the flight so far, `AIR` units. */
  lo: number
  /** Most height gained above the lowest point so far, `AIR` units. */
  up: number
  /** Wind speed felt, m/s, summed over time. Divide by `age` for the mean over the flight. */
  windSum: number
  /** Set by the caller once it has logged that this body rose. Not changed here. */
  rose: boolean
}

export type LightEnd = 'air' | 'down' | 'away'

/**
 * One step of a light body. Linear drag pulls it toward the air around it: with steady fall speed `fall`
 * (m/s) the response time is `fall / G`, and each velocity part relaxes exactly toward its target for the
 * step. The side to side weave is not added here; the play layer adds it as declared decoration.
 */
export function stepLight(b: Light, h: number, f: Fields, fall: number): LightEnd {
  const x0 = b.x
  const y0 = b.y
  const h0 = b.h
  if (h > 0) {
    const tau = fall > 0 ? fall / G : 0
    const z = b.h / AIR
    const w = windAt(f, b.x, b.y, z)
    const up = f.rise(b.x, b.y, z)
    const lift = Number.isFinite(up) ? up : 0
    const tx = w.x * AIR
    const ty = w.y * AIR
    const th = (lift - fall) * AIR
    const vx = relax(b.vx, tx, tau, h)
    const vy = relax(b.vy, ty, tau, h)
    const vh = relax(b.vh, th, tau, h)
    // The place moves by the exact integral of that velocity over the step: the target speed for the whole
    // step, plus tau times the speed it had still to make up. So in a steady wind a seed lands in the same
    // place whatever the size of the step.
    b.x += tx * h + (b.vx - vx) * tau
    b.y += ty * h + (b.vy - vy) * tau
    b.h += th * h + (b.vh - vh) * tau
    b.vx = vx
    b.vy = vy
    b.vh = vh
    b.age += h
    b.windSum += Math.hypot(w.x, w.y) * h
  }
  if (b.h <= 0) {
    if (h > 0 && h0 > 0) {
      // It went a little under the ground inside this step. Wind back along the step to the moment it
      // touched, so the landing place does not depend on where the step happened to fall.
      const over = b.h / (b.h - h0)
      b.x -= (b.x - x0) * over
      b.y -= (b.y - y0) * over
      b.age -= h * over
    }
    b.h = 0
    if (b.lo > 0) b.lo = 0
    return 'down'
  }
  if (b.h < b.lo) b.lo = b.h
  if (b.h - b.lo > b.up) b.up = b.h - b.lo
  if (b.h > AWAY_H || b.age > AWAY_AGE) return 'away'
  return 'air'
}

// ---------------------------------------------------------------------------------------------------------
// Heavy loose things
// ---------------------------------------------------------------------------------------------------------

export type LooseKind = 'pebble' | 'cone' | 'stick' | 'leaf'

export interface LooseProps {
  /** kg */
  mass: number
  /** m */
  radius: number
  /** Drag coefficient. */
  cd: number
  /** Restitution: the share of speed kept through a bounce. Unverified. */
  e: number
  /** Sliding friction. Unverified. */
  mu: number
  /** Rolling resistance. Unverified. */
  crr: number
  floats: boolean
  rolls: boolean
}

export const LOOSE: Record<Exclude<LooseKind, 'leaf'>, LooseProps> = {
  pebble: { mass: 0.05, radius: 0.02, cd: 0.5, e: 0.35, mu: 0.6, crr: 0.08, floats: false, rolls: true },
  cone: { mass: 0.03, radius: 0.03, cd: 0.8, e: 0.25, mu: 0.6, crr: 0.15, floats: true, rolls: true },
  stick: { mass: 0.04, radius: 0.02, cd: 1.0, e: 0.2, mu: 0.5, crr: 1, floats: true, rolls: false },
}

export type HeavyState = 'rest' | 'held' | 'air' | 'roll' | 'float' | 'sunk'

export interface Heavy {
  id: number
  kind: Exclude<LooseKind, 'leaf'>
  state: HeavyState
  /** Map position. */
  x: number
  y: number
  /** Height above the ground, `BODY` units. */
  z: number
  /** Velocity, drawn units per second at `BODY` scale (while floating: at `WATER` scale). */
  vx: number
  vy: number
  vz: number
  /** Skips off the water so far. */
  skips: number
  /** Seconds moving since it was let go. Starts again from zero when it begins to float. */
  age: number
  by: FactBy
  /** Where it was let go. */
  ox: number
  oy: number
  /** Sim time it was let go. */
  t0: number
}

/** A pebble skips when its path meets the water at less than this many degrees... */
export const SKIP_ANGLE = 20
/** ...and its speed along the water is above this, m/s. */
export const SKIP_SPEED = 2.5
/** Share of the speed along the water kept through one skip. */
export const SKIP_KEEP = 0.8

/** Share of the downward speed a skip sends back up. */
const SKIP_UP = 0.5
/** Downward speed, m/s, above which a landing bounces. */
const BOUNCE_MIN = 0.5
/** Speed, m/s, below which a thing on the ground may come to rest. */
const REST_SPEED = 0.05
/** The longest move along the ground in one sub-step, units. Wall cells are 4 units thick. */
const SUB_MOVE = 3
/** The most sub-steps one step may take. Time left after that is dropped. */
const SUB_MAX = 256
/** Seconds for a floating thing to take up the speed of the water. */
const FLOAT_TAU = 0.3
/** Share of the wind just above the water that pushes a floating thing along. */
const FLOAT_WINDAGE = 0.03
/** Height, m, at which a floating thing feels the wind. */
const FLOAT_WIND_Z = 0.1

function note(log: EventLog, f: Fields, b: Heavy, kind: FactKind, extra?: Partial<Fact>): void {
  log.push({
    kind,
    t: f.t,
    id: b.id,
    what: b.kind,
    by: b.by,
    x: b.x,
    y: b.y,
    from: { x: b.ox, y: b.oy },
    aloft: b.age,
    far: Math.hypot(b.x - b.ox, b.y - b.oy),
    ...extra,
  })
}

/**
 * Move along the ground by (dx, dy), which must be at most about `SUB_MOVE` units long.
 * A wall cell blocks: the axes are tested one at a time and the blocked part of the velocity is turned
 * round and cut to `e` of itself.
 */
function moveXY(b: Heavy, dx: number, dy: number, f: Fields, e: number): void {
  const nx = b.x + dx
  const ny = b.y + dy
  if (f.ground(nx, ny).kind !== 'wall') {
    b.x = nx
    b.y = ny
    return
  }
  const hitX = nx !== b.x && f.ground(nx, b.y).kind === 'wall'
  const hitY = ny !== b.y && f.ground(b.x, ny).kind === 'wall'
  if (hitX || !hitY) b.vx = -e * b.vx
  else b.x = nx
  if (hitY || !hitX) b.vy = -e * b.vy
  else b.y = ny
}

/** The length of the next sub-step: what is left, or less if that would move more than `SUB_MOVE` units. */
function subStep(b: Heavy, left: number): number {
  const s = Math.hypot(b.vx, b.vy)
  return s * left > SUB_MOVE ? SUB_MOVE / s : left
}

/** It has met the water: a splash, and then it sinks or floats. */
function splash(b: Heavy, f: Fields, log: EventLog, p: LooseProps, extra?: Partial<Fact>): void {
  note(log, f, b, 'splashed', extra)
  b.z = 0
  b.vz = 0
  if (p.floats) {
    // Hand over to the water. Speeds on the water are drawn at `WATER` scale.
    b.vx *= WATER / BODY
    b.vy *= WATER / BODY
    b.age = 0
    b.state = 'float'
  } else {
    note(log, f, b, 'sank')
    b.vx = 0
    b.vy = 0
    b.state = 'sunk'
  }
}

/** The body has come down to the ground or the water (z <= 0). */
function touchDown(b: Heavy, f: Fields, log: EventLog, p: LooseProps): void {
  b.z = 0
  const g = f.ground(b.x, b.y)
  const vh = Math.hypot(b.vx, b.vy) / BODY
  const down = Math.max(0, -b.vz) / BODY
  // Facts about a landing carry the speed along the ground (m/s) and the angle of the path to it (degrees).
  const angle = (Math.atan2(down, vh) * 180) / Math.PI
  if (g.kind === 'water') {
    if (b.kind === 'pebble' && angle < SKIP_ANGLE && vh > SKIP_SPEED) {
      b.vx *= SKIP_KEEP
      b.vy *= SKIP_KEEP
      b.vz = SKIP_UP * Math.abs(b.vz)
      b.skips++
      note(log, f, b, 'skipped', { count: b.skips, angle, speed: vh })
      return
    }
    splash(b, f, log, p, { angle, speed: vh, ground: g.kind })
    return
  }
  if (down > BOUNCE_MIN) {
    // Bounce. The ground's sideways rub is a Coulomb impulse: it takes mu (1 + e) |vz| off the speed along
    // the ground, and never turns it round.
    const lose = p.mu * (1 + p.e) * down
    const keep = vh > lose ? (vh - lose) / vh : 0
    b.vx *= keep
    b.vy *= keep
    b.vz = -p.e * b.vz
    note(log, f, b, 'bounced', { speed: vh, angle, ground: g.kind })
    return
  }
  b.vz = 0
  b.state = 'roll'
  note(log, f, b, 'rolled', { speed: vh, angle, ground: g.kind })
}

function stepAir(b: Heavy, h: number, f: Fields, log: EventLog, p: LooseProps): void {
  const k = (RHO_AIR * p.cd * Math.PI * p.radius * p.radius) / (2 * p.mass)
  let left = h
  for (let i = 0; i < SUB_MAX && left > 0 && b.state === 'air'; i++) {
    const dt = subStep(b, left)
    left -= dt
    // Quadratic drag against the air it moves through, along the relative velocity, in m/s.
    const w = windAt(f, b.x, b.y, Math.max(0, b.z) / BODY)
    const rx = b.vx / BODY - w.x
    const ry = b.vy / BODY - w.y
    const rz = b.vz / BODY
    const s = Math.hypot(rx, ry, rz)
    if (s > 0) {
      const keep = quadDrag(s, k, dt) / s
      b.vx = (w.x + rx * keep) * BODY
      b.vy = (w.y + ry * keep) * BODY
      b.vz = rz * keep * BODY
    }
    // Gravity. The height moves with the mean of the old and new speed (velocity Verlet), which is exact
    // for a steady pull, so a throw lands in the same place whatever the size of the step.
    const vz0 = b.vz
    b.vz -= G * BODY * dt
    const x0 = b.x
    const y0 = b.y
    moveXY(b, b.vx * dt, b.vy * dt, f, p.e)
    b.z += 0.5 * (vz0 + b.vz) * dt
    b.age += dt
    if (b.z <= 0) {
      if (b.vz < 0) {
        // It went a little past the ground inside this sub-step. Wind back to the moment of contact, so the
        // speed and place of the landing do not depend on where the step happened to fall.
        // Going back s seconds the height was z - vz s - (g / 2) s^2. Find the s where that is zero.
        const gb = G * BODY
        const back = Math.min(dt, (-b.vz - Math.sqrt(Math.max(0, b.vz * b.vz + 2 * gb * b.z))) / gb)
        // Along the ground it goes back the same share of what it really moved (nothing, on an axis a wall
        // blocked), so winding back can never push it into a wall.
        const share = dt > 0 ? back / dt : 0
        b.x -= (b.x - x0) * share
        b.y -= (b.y - y0) * share
        b.vz += G * BODY * back
        b.age -= back
        left += back
      }
      touchDown(b, f, log, p)
    }
  }
}

function stepRoll(b: Heavy, h: number, f: Fields, log: EventLog, p: LooseProps): void {
  let left = h
  for (let i = 0; i < SUB_MAX && left > 0 && b.state === 'roll'; i++) {
    const dt = subStep(b, left)
    left -= dt
    const g = f.ground(b.x, b.y)
    if (g.kind === 'water') {
      splash(b, f, log, p, { speed: Math.hypot(b.vx, b.vy) / BODY, ground: g.kind })
      return
    }
    // A solid ball rolling without slipping feels 5/7 of the pull down the slope. A thing that cannot roll
    // slides and feels all of it, against sliding friction.
    const pull = (p.rolls ? 5 / 7 : 1) * G
    const resist = (p.rolls ? p.crr : p.mu) * G
    const ax = -g.slope.x * pull
    const ay = -g.slope.y * pull
    const vx0 = b.vx
    const vy0 = b.vy
    let vx = b.vx / BODY + ax * dt
    let vy = b.vy / BODY + ay * dt
    // The resistance works against the motion and can stop it, but never turns it round.
    const s = Math.hypot(vx, vy)
    const s2 = Math.max(0, s - resist * dt)
    if (s > 0) {
      vx *= s2 / s
      vy *= s2 / s
    }
    if (s2 < REST_SPEED && Math.hypot(ax, ay) <= resist) {
      b.vx = 0
      b.vy = 0
      b.state = 'rest'
      note(log, f, b, 'rested', { ground: g.kind })
      return
    }
    b.vx = vx * BODY
    b.vy = vy * BODY
    // It moves with the mean of the old and new speed, which is exact for a steady push, so the distance
    // rolled does not depend on the size of the step.
    moveXY(b, 0.5 * (vx0 + b.vx) * dt, 0.5 * (vy0 + b.vy) * dt, f, p.e)
    b.age += dt
  }
}

function stepFloat(b: Heavy, h: number, f: Fields, log: EventLog, p: LooseProps): void {
  let left = h
  for (let i = 0; i < SUB_MAX && left > 0 && b.state === 'float'; i++) {
    const dt = subStep(b, left)
    left -= dt
    const g = f.ground(b.x, b.y)
    if (g.kind !== 'water') {
      b.vx = 0
      b.vy = 0
      b.state = 'rest'
      note(log, f, b, 'beached', { ground: g.kind })
      return
    }
    // Water with no current reading is still water: the thing stays afloat and only the wind moves it.
    const c = f.current(b.x, b.y)
    const cx = c && Number.isFinite(c.x) && Number.isFinite(c.y) ? c.x : 0
    const cy = c && Number.isFinite(c.x) && Number.isFinite(c.y) ? c.y : 0
    const w = windAt(f, b.x, b.y, FLOAT_WIND_Z)
    const tx = (cx + FLOAT_WINDAGE * w.x) * WATER
    const ty = (cy + FLOAT_WINDAGE * w.y) * WATER
    const vx = relax(b.vx, tx, FLOAT_TAU, dt)
    const vy = relax(b.vy, ty, FLOAT_TAU, dt)
    // The exact distance for that change of speed over the sub-step.
    const dx = tx * dt + (b.vx - vx) * FLOAT_TAU
    const dy = ty * dt + (b.vy - vy) * FLOAT_TAU
    b.vx = vx
    b.vy = vy
    moveXY(b, dx, dy, f, p.e)
    b.age += dt
  }
}

/**
 * One step of a heavy loose thing. In the air: gravity and quadratic drag. On the ground: a bounce, then
 * rolling or sliding until it rests. On the water: a pebble skips or sinks, and the rest float with the
 * current until they meet the bank. Every change is written to the log with the numbers measured then.
 * A thing that is held, at rest or sunk does nothing.
 */
export function stepHeavy(b: Heavy, h: number, f: Fields, log: EventLog): void {
  if (!(h > 0)) return
  const p = LOOSE[b.kind]
  if (b.state === 'air') stepAir(b, h, f, log, p)
  else if (b.state === 'roll') stepRoll(b, h, f, log, p)
  else if (b.state === 'float') stepFloat(b, h, f, log, p)
}
