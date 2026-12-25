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
import { hash2, quadDrag, relax } from './num'
import type { Vec } from './num'
import type { Fields, GroundKind } from './types'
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
/** A light body that has gained this much height above its lowest point has risen, `AIR` units. */
export const ROSE_AT = 5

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
  /** It has been written down that this body rose. `stepLight` does not change it; `flyLight` and callers do. */
  rose: boolean
  /** The kin show it belongs to. Every fact about it carries this. */
  tag?: string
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

/**
 * A pawful of seeds let go together: a small loose cluster, every seed at rest. The same call always gives the
 * same seeds, so a show can be tried out before it is played.
 */
export function pawful(at: Vec, h: number, count: number, by: FactBy, tag?: string, firstId = 1): Light[] {
  return Array.from({ length: count }, (_, i) => {
    const high = h + 3 * hash2(i, 2)
    return {
      id: firstId + i,
      kind: 'seed',
      x: at.x + 6 * (hash2(i, 0) - 0.5),
      y: at.y + 4 * (hash2(i, 1) - 0.5),
      h: high,
      vx: 0,
      vy: 0,
      vh: 0,
      age: 0,
      n: firstId + i,
      by,
      ox: at.x,
      oy: at.y,
      lo: high,
      up: 0,
      windSum: 0,
      rose: false,
      ...(tag === undefined ? {} : { tag }),
    }
  })
}

/** One step of a light body that also writes down what became of it: it rose, it landed, or it left. */
export function flyLight(b: Light, h: number, f: Fields, log: EventLog, fall = SEED_FALL): LightEnd {
  const end = stepLight(b, h, f, fall)
  const write = (kind: FactKind, extra?: Partial<Fact>): void =>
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
      wind: b.age > 0 ? b.windSum / b.age : 0,
      up: b.up,
      ...(b.tag === undefined ? {} : { tag: b.tag }),
      ...extra,
    })
  if (!b.rose && b.up >= ROSE_AT) {
    b.rose = true
    write('rose')
  }
  if (end === 'down') write('landed', { ground: solidKind(f, b.x, b.y) })
  else if (end === 'away') write('left')
  return end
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
  /** Rolling resistance on hard ground (a path or bare rock). Softer ground adds `SOFT`. Unverified. */
  crr: number
  floats: boolean
  rolls: boolean
}

export const LOOSE: Record<Exclude<LooseKind, 'leaf'>, LooseProps> = {
  pebble: { mass: 0.05, radius: 0.02, cd: 0.5, e: 0.35, mu: 0.6, crr: 0.08, floats: false, rolls: true },
  cone: { mass: 0.03, radius: 0.03, cd: 0.8, e: 0.25, mu: 0.6, crr: 0.15, floats: true, rolls: true },
  stick: { mass: 0.04, radius: 0.02, cd: 1.0, e: 0.2, mu: 0.5, crr: 1, floats: true, rolls: false },
}

/** What soft ground adds to the rolling resistance: grass blades, sand and mud give way under it. Unverified. */
export const SOFT: Record<GroundKind, number> = {
  path: 0,
  rock: 0,
  wall: 0.2,
  grass: 0.2,
  sand: 0.3,
  mud: 0.4,
  water: 0,
}
/**
 * Drag of the rough ground on a rolling thing, 1/m: every bump and stem it knocks takes a share of its speed, so
 * the faster it goes the more it loses. This is what keeps a pebble on a hillside from racing away. A game value.
 */
export const ROUGH = 0.5
/**
 * GAME RULE, not physics: after this many seconds a moving thing starts to catch in the ground, harder each second,
 * until even a steep slope or a wall it leans on holds it still. So a pebble let go on a hill rolls a good way and
 * then waits where the child can still walk to it.
 */
export const ROLL_FREE = 4
/** Seconds past `ROLL_FREE` in which the ground's hold doubles. */
const ROLL_CATCH = 3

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
  /** The kin show it belongs to. Every fact about it carries this. */
  tag?: string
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
/** A thing let go inside a wall cell may move freely this far from where it was let go, units. */
const WALL_CLEAR = 12
/** How far a point may lie from the point the wall map answers for, on each axis, units (its cells are 4 wide). */
const WALL_ROUND = 2.1

/**
 * Fields that also know where a bridge deck is. The water runs on under a bridge, so the ground there reads as
 * water; a body that comes down from above lands on the deck, and one that floats goes underneath.
 */
export type Decked = Fields & { deck?(x: number, y: number): boolean }

/** The kind of ground a body coming down from above meets. A bridge deck is firm, like a path. */
function solidKind(f: Decked, x: number, y: number): GroundKind {
  const kind = f.ground(x, y).kind
  return kind === 'water' && f.deck?.(x, y) ? 'path' : kind
}

/**
 * A wall that turns a body back. Water cannot be walked on, so the hero's wall map marks its cells as wall, and
 * a strip of open bank beside it reads as wall too. That strip stops nothing: a thing thrown, rolled or floated
 * over the edge of the water must get there.
 */
export function isWall(f: Fields, x: number, y: number): boolean {
  if (f.ground(x, y).kind !== 'wall') return false
  const r = WALL_ROUND
  return !(
    f.depth(x - r, y - r) > 0 ||
    f.depth(x + r, y - r) > 0 ||
    f.depth(x - r, y + r) > 0 ||
    f.depth(x + r, y + r) > 0
  )
}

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
    ...(b.tag === undefined ? {} : { tag: b.tag }),
    ...extra,
  })
}

/**
 * Move along the ground by (dx, dy), which must be at most about `SUB_MOVE` units long.
 * A wall cell blocks: the axes are tested one at a time and the blocked part of the velocity is turned
 * round and cut to `e` of itself.
 *
 * The ground field answers for whole cells, so the hero can stand, and let go of a thing, at a spot that reads as
 * wall beside a tree or a rock. From inside a wall a body may move freely near the place it was let go, so it
 * always gets out, and is still turned back from the far side.
 */
function moveXY(b: Heavy, dx: number, dy: number, f: Fields, e: number): void {
  const nx = b.x + dx
  const ny = b.y + dy
  const inside = isWall(f, b.x, b.y)
  const lost = inside && Math.hypot(b.x - b.ox, b.y - b.oy) > WALL_CLEAR
  const shut = (x: number, y: number): boolean =>
    isWall(f, x, y) && !(inside && (lost || Math.hypot(x - b.ox, y - b.oy) <= WALL_CLEAR))
  if (!shut(nx, ny)) {
    b.x = nx
    b.y = ny
    return
  }
  const hitX = nx !== b.x && shut(nx, b.y)
  const hitY = ny !== b.y && shut(b.x, ny)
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
  const ground = solidKind(f, b.x, b.y)
  const vh = Math.hypot(b.vx, b.vy) / BODY
  const down = Math.max(0, -b.vz) / BODY
  // Facts about a landing carry the speed along the ground (m/s) and the angle of the path to it (degrees).
  const angle = (Math.atan2(down, vh) * 180) / Math.PI
  if (ground === 'water') {
    if (b.kind === 'pebble' && angle < SKIP_ANGLE && vh > SKIP_SPEED) {
      b.vx *= SKIP_KEEP
      b.vy *= SKIP_KEEP
      b.vz = SKIP_UP * Math.abs(b.vz)
      b.skips++
      note(log, f, b, 'skipped', { count: b.skips, angle, speed: vh })
      return
    }
    splash(b, f, log, p, { angle, speed: vh, ground })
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
    note(log, f, b, 'bounced', { speed: vh, angle, ground })
    return
  }
  b.vz = 0
  b.state = 'roll'
  note(log, f, b, 'rolled', { speed: vh, angle, ground })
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
    const ground = solidKind(f, b.x, b.y)
    if (ground === 'water') {
      splash(b, f, log, p, { speed: Math.hypot(b.vx, b.vy) / BODY, ground })
      return
    }
    // A solid ball rolling without slipping feels 5/7 of the pull down the slope. A thing that cannot roll
    // slides and feels all of it, against sliding friction. A bridge deck is level, whatever the bank does.
    const flat = ground !== g.kind
    const pull = flat ? 0 : (p.rolls ? 5 / 7 : 1) * G
    const caught = Math.max(0, b.age - ROLL_FREE) / ROLL_CATCH
    const resist = (p.rolls ? p.crr + SOFT[ground] : p.mu) * G * (1 + caught * caught)
    const ax = -g.slope.x * pull
    const ay = -g.slope.y * pull
    const vx0 = b.vx
    const vy0 = b.vy
    // Half of the drag of the rough ground goes before the pull and half after, so the answer hardly depends on
    // the size of the step.
    const keep = quadDrag(1, (ROUGH * Math.hypot(vx0, vy0)) / BODY, dt / 2)
    let vx = (b.vx / BODY) * keep + ax * dt
    let vy = (b.vy / BODY) * keep + ay * dt
    // The resistance works against the motion and can stop it, but never turns it round.
    const s = Math.hypot(vx, vy)
    const s2 = quadDrag(Math.max(0, s - resist * dt), ROUGH, dt / 2)
    if (s > 0) {
      vx *= s2 / s
      vy *= s2 / s
    }
    if (s2 < REST_SPEED && Math.hypot(ax, ay) <= resist) {
      b.vx = 0
      b.vy = 0
      b.state = 'rest'
      note(log, f, b, 'rested', { ground })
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

/**
 * Lets the water carry a thing for `dt` seconds. It takes up the speed of the current and a small share of the
 * wind. Changes its velocity (drawn units a second at `WATER` scale) and returns the exact move for the step.
 */
function drift(b: { x: number; y: number; vx: number; vy: number }, dt: number, f: Fields): Vec {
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
  const move = { x: tx * dt + (b.vx - vx) * FLOAT_TAU, y: ty * dt + (b.vy - vy) * FLOAT_TAU }
  b.vx = vx
  b.vy = vy
  return move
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
    const d = drift(b, dt, f)
    moveXY(b, d.x, d.y, f, p.e)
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

// ---------------------------------------------------------------------------------------------------------
// A leaf on the water
// ---------------------------------------------------------------------------------------------------------

/** Seconds a leaf stays on top of the water before it is soaked through and sinks. A game value. */
export const LEAF_AFLOAT = 60

/** A leaf lying on the water. It rides the current until it meets the bank or is soaked through. */
export interface Afloat {
  id: number
  x: number
  y: number
  /** Drawn units per second at `WATER` scale. */
  vx: number
  vy: number
  /** Seconds since it was laid on the water. */
  age: number
  by: FactBy
  ox: number
  oy: number
  state: 'float' | 'beached' | 'sunk'
  /** The y of a finish line across the river, for a race. Taken off once the leaf has crossed it. */
  finish?: number
  tag?: string
}

/** Lays a leaf on the water at `at`, at rest. */
export function layLeaf(at: Vec, by: FactBy, id: number, race?: { finish: number; tag: string }): Afloat {
  return { id, x: at.x, y: at.y, vx: 0, vy: 0, age: 0, by, ox: at.x, oy: at.y, state: 'float', ...race }
}

/**
 * One step of a leaf on the water. In a race it writes 'floated' at the moment it crosses the finish line, with
 * its own time from the start to the line in `aloft`, so two leaves are timed over the same stretch of water.
 */
export function stepLeaf(b: Afloat, h: number, f: Fields, log: EventLog): void {
  if (b.state !== 'float' || !(h > 0)) return
  const write = (kind: FactKind, x: number, y: number, aloft: number): void =>
    log.push({
      kind,
      t: f.t,
      id: b.id,
      what: 'leaf',
      by: b.by,
      x,
      y,
      from: { x: b.ox, y: b.oy },
      aloft,
      far: Math.hypot(x - b.ox, y - b.oy),
      ...(b.tag === undefined ? {} : { tag: b.tag }),
    })
  const y0 = b.y
  const d = drift(b, h, f)
  b.x += d.x
  b.y += d.y
  b.age += h
  if (b.finish !== undefined && y0 < b.finish && b.y >= b.finish) {
    // The moment it crossed, not the end of the step.
    const back = (b.y - b.finish) / (b.y - y0)
    write('floated', b.x - d.x * back, b.finish, b.age - h * back)
    b.finish = undefined
  }
  if (f.ground(b.x, b.y).kind !== 'water') {
    b.state = 'beached'
    write('beached', b.x, b.y, b.age)
  } else if (b.age >= LEAF_AFLOAT) {
    b.state = 'sunk'
    write('sank', b.x, b.y, b.age)
  }
}
