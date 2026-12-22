/**
 * Loose things: the pebbles, cones, sticks and fallen leaves that lie about the valley and can be picked up, carried,
 * thrown and dropped. Where they lie at the start is a pure function of the world seed (src/physics/litter.ts). How
 * they fly, bounce, skip, sink and float is src/physics/bodies.ts. This file keeps the ones near the hero, the one in
 * the hand, and hands on what happened. Rules only: no drawing and no page, so it runs in the node tests.
 *
 * Nothing here is saved. A thing the child moved stays where it came to rest until the game is opened again, and is
 * then back in its old place.
 */
import type { Point } from '../land'
import {
  LEAF_FALL,
  SKIP_ANGLE,
  isWall,
  stepHeavy,
  stepLight,
  type Decked,
  type Heavy,
  type HeavyState,
  type Light,
  type LooseKind,
} from '../physics/bodies'
import { THROW_H, lobTo, type Throw } from '../physics/hands'
import { LITTER_CELL, litterIn, type LitterProbe } from '../physics/litter'
import type { EventLog, Fact, FactBy } from '../physics/log'
import type { Fields } from '../physics/types'
import { AIR, BODY, G, WATER } from '../physics/units'

/** The most loose things kept near the hero at once, and the most of them moving. */
export const LOOSE_MAX = 24
export const MOVING_MAX = 8
/** Things farther from the hero than this are put away, and come back when the hero does. */
export const LOOSE_REACH = 400
/** A moving thing is followed a little farther than that before it is let go downstream. */
const LOST_AT = 520
/** How far the hero walks before the things near it are looked over again. */
const LOOK_EVERY = 40
/** Seconds a pebble can be seen going down through the water. */
export const SINK_SHOW = 2.4
/** Height of the hand above the ground: heavy things at `BODY` scale, a leaf at `AIR` scale. Drawn units. */
export const HAND_UP = THROW_H * BODY
const LEAF_UP = 16
/** A leaf lying on the ground is swept along by breath that reaches it faster than this, m/s. */
export const SWEEP_AT = 1.2
/** GAME RULE: the air gets under the edge of a swept leaf and lifts it this fast, `AIR` units a second. */
const SWEEP_UP = 18
/** A pebble thrown at least this fast, m/s, can skip off water. */
export const SKIM_SPEED = 5.5

export interface LooseThing extends Point {
  id: number
  /** Where it came from: its place in the litter. The same thing keeps its key and its id. */
  key: string
  kind: LooseKind
  state: HeavyState
  /** Drawn height above the ground. */
  z: number
  /** Drawn units a second along the ground. */
  vx: number
  vy: number
  /** How far it has turned, in radians, for its picture. */
  turn: number
  /** The sim second it went under. */
  sunk?: number
  /** The child (or a check) has moved it, so it is no longer where the seed laid it. */
  moved: boolean
  /** What it is part of: written on every fact about it until it lies still (see `Fact.tag`). */
  tag?: string
  /** It was lobbed at a spot: it goes over a bush or a rock, whose boxes only stop feet. */
  over?: boolean
  /** A pebble taken off the ground and lobbed in one go, never held. */
  lobbed?: boolean
  /** The body that flies it. A leaf in the air is a light body, and a floating leaf floats as a stick does. */
  body?: Heavy | Light
}

export interface LooseWorld {
  seed: number
  sim: number
  hero: Point
  fields: Decked
  log: EventLog
  /** What a litter place is like. Asked for a few places a step, since looking is slow. */
  probe: (x: number, y: number) => LitterProbe
}

/** The valley as a lobbed thing meets it: nothing that only stops feet is in its way. */
const above = (f: Decked): Decked => ({
  t: f.t,
  wind: (x, y, z) => f.wind(x, y, z),
  rise: (x, y, z) => f.rise(x, y, z),
  current: (x, y) => f.current(x, y),
  depth: (x, y) => f.depth(x, y),
  ground: (x, y) => {
    const g = f.ground(x, y)
    return g.kind === 'wall' ? { ...g, kind: 'grass' } : g
  },
  deck: (x, y) => !!f.deck?.(x, y),
})
/** What a thing coming down from above meets there: the planks of a bridge, not the water that runs on under them. */
const under = (f: Decked, x: number, y: number) => {
  const { kind } = f.ground(x, y)
  return kind === 'water' && f.deck?.(x, y) ? 'path' : kind
}
const isLight = (b: Heavy | Light | undefined): b is Light => !!b && 'vh' in b
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** The ways a skipped stone may leave the hand, degrees: level, or a little down toward the water. */
const SKIM_LOFTS = [0, -3, -6, -9]
/** Water wanted beyond the first touch, so there is somewhere to skip to. Units. */
const SKIM_ROOM = 36

/**
 * GAME RULE, not physics: a pebble thrown hard toward water leaves the hand level or a little downward, the way
 * people really skip stones. The child picks the angle by eye: the first one whose path (gravity from the height of
 * the hand) meets the water at under `SKIP_ANGLE`, with more water beyond if there is any. What happens then is up to
 * the stone. Anything slower than `SKIM_SPEED`, or with no water to meet, is thrown as it was.
 */
export function skim(t: Throw, kind: LooseKind, from: Point, fields: Decked): Throw {
  if (kind !== 'pebble' || t.speed < SKIM_SPEED) return t
  const flat = Math.hypot(t.vx, t.vy)
  if (!(flat > 0)) return t
  const ux = t.vx / flat,
    uy = t.vy / flat,
    wet = (r: number) => under(fields, from.x + ux * r, from.y + uy * r) === 'water'
  let best: Throw | undefined
  for (const loft of SKIM_LOFTS) {
    const a = (loft * Math.PI) / 180,
      along = t.speed * Math.cos(a),
      up = t.speed * Math.sin(a),
      down = Math.sqrt(up * up + 2 * G * THROW_H),
      reach = ((along * (up + down)) / G) * BODY
    if ((Math.atan2(down, along) * 180) / Math.PI >= SKIP_ANGLE || !wet(reach)) continue
    const way = { vx: ux * along * BODY, vy: uy * along * BODY, vz: up * BODY, speed: t.speed, loft }
    if (wet(reach + SKIM_ROOM)) return way
    best ??= way
  }
  return best ?? t
}

export type Loose = ReturnType<typeof createLoose>

export function createLoose() {
  /** Every thing ever looked at, by its key, so it is the same thing with the same id when the hero comes back. */
  const known = new Map<string, LooseThing>()
  /** The litter cells already looked over. */
  const cells = new Set<string>()
  let near: LooseThing[] = [],
    queue: { cx: number; cy: number }[] = [],
    looked: Point | undefined,
    stale = true,
    nextId = 1,
    dropped = 0,
    /** The one in the hand. */
    held: LooseThing | undefined

  const make = (key: string, kind: LooseKind, x: number, y: number): LooseThing => {
    const t: LooseThing = {
      id: nextId++,
      key,
      kind,
      state: 'rest',
      x,
      y,
      z: 0,
      vx: 0,
      vy: 0,
      turn: 0,
      moved: false,
    }
    known.set(key, t)
    return t
  }
  const moving = (t: LooseThing) => t.state === 'air' || t.state === 'roll' || t.state === 'float'
  const gone = (t: LooseThing) => t.state === 'sunk'

  /** Looks over the ground round the hero: a cell or two a step, the nearest first, and only once each. */
  function tend(w: LooseWorld) {
    if (!looked || far(looked, w.hero) > LOOK_EVERY) {
      looked = { x: w.hero.x, y: w.hero.y }
      stale = true
      queue = []
      const c0 = Math.floor((w.hero.x - LOOSE_REACH) / LITTER_CELL),
        c1 = Math.floor((w.hero.x + LOOSE_REACH) / LITTER_CELL),
        r0 = Math.floor((w.hero.y - LOOSE_REACH) / LITTER_CELL),
        r1 = Math.floor((w.hero.y + LOOSE_REACH) / LITTER_CELL)
      for (let cy = r0; cy <= r1; cy++)
        for (let cx = c0; cx <= c1; cx++) if (!cells.has(cx + ':' + cy)) queue.push({ cx, cy })
      const gap = (c: { cx: number; cy: number }) =>
        Math.hypot((c.cx + 0.5) * LITTER_CELL - w.hero.x, (c.cy + 0.5) * LITTER_CELL - w.hero.y)
      // The nearest is taken off the end.
      queue.sort((a, b) => gap(b) - gap(a))
    }
    for (let i = 0; i < 2 && queue.length; i++) {
      const c = queue.pop()!,
        // Strewn twice over, so there is nearly always something to pick up within a short walk.
        found = [0, 1].flatMap((lay) =>
          litterIn(c.cx, c.cy, w.seed + lay * 7919, w.probe).map((it) => ({ ...it, key: it.key + ':' + lay })),
        )
      cells.add(c.cx + ':' + c.cy)
      for (const it of found) if (!known.has(it.key)) make(it.key, it.kind, it.x, it.y)
      if (found.length) stale = true
    }
    if (!stale) return
    stale = false
    const busy = near.filter((t) => t.state === 'held' || moving(t) || (gone(t) && t.sunk !== undefined)),
      idle = [...known.values()].filter(
        (t) => t.state === 'rest' && !busy.includes(t) && far(t, w.hero) <= LOOSE_REACH,
      )
    idle.sort((a, b) => far(a, w.hero) - far(b, w.hero) || a.id - b.id)
    near = [...busy, ...idle.slice(0, Math.max(0, LOOSE_MAX - busy.length))]
  }

  /** Makes room among the moving things: the one afloat the longest has gone out of sight downstream. */
  function room() {
    const going = near.filter(moving)
    if (going.length < MOVING_MAX) return true
    const afloat = going.find((t) => t.state === 'float')
    if (!afloat) return false
    lose(afloat)
    return true
  }
  function lose(t: LooseThing) {
    t.state = 'sunk'
    t.sunk = undefined
    t.body = undefined
    if (t.lobbed) known.delete(t.key)
    near = near.filter((q) => q !== t)
  }

  function launch(t: LooseThing, w: LooseWorld, v: { vx: number; vy: number; vz: number }, by: FactBy, tag?: string) {
    t.moved = true
    t.tag = tag
    t.state = 'air'
    if (t.kind === 'leaf') {
      // A leaf is a light body: its speed in metres a second is the same, drawn at the scale of the air.
      const k = AIR / BODY,
        h = Math.max(0.5, t.z)
      t.body = {
        id: t.id,
        kind: 'leaf',
        x: t.x,
        y: t.y,
        h,
        vx: v.vx * k,
        vy: v.vy * k,
        vh: v.vz * k,
        age: 0,
        n: t.id,
        by,
        ox: t.x,
        oy: t.y,
        lo: h,
        up: 0,
        windSum: 0,
        rose: false,
      }
    } else
      t.body = {
        id: t.id,
        kind: t.kind,
        state: 'air',
        x: t.x,
        y: t.y,
        z: Math.max(0, t.z),
        vx: v.vx,
        vy: v.vy,
        vz: v.vz,
        skips: 0,
        age: 0,
        by,
        ox: t.x,
        oy: t.y,
        t0: w.sim,
      }
  }

  function stepLeaf(t: LooseThing, b: Light, h: number, w: LooseWorld, log: EventLog) {
    const end = stepLight(b, h, w.fields, LEAF_FALL)
    t.x = b.x
    t.y = b.y
    t.z = b.h
    t.vx = b.vx
    t.vy = b.vy
    if (end === 'air') return
    const fact = (kind: Fact['kind'], extra: Partial<Fact> = {}) =>
      log.push({
        kind,
        t: w.sim,
        id: t.id,
        what: 'leaf',
        by: b.by,
        x: b.x,
        y: b.y,
        from: { x: b.ox, y: b.oy },
        aloft: b.age,
        far: Math.hypot(b.x - b.ox, b.y - b.oy),
        wind: b.age > 0 ? b.windSum / b.age : 0,
        up: b.up,
        ...extra,
      })
    if (end === 'away') {
      fact('left')
      return lose(t)
    }
    const ground = under(w.fields, b.x, b.y)
    if (ground === 'water') {
      fact('splashed', { ground })
      t.state = 'float'
      t.body = {
        id: t.id,
        kind: 'stick',
        state: 'float',
        x: b.x,
        y: b.y,
        z: 0,
        vx: (b.vx * WATER) / AIR,
        vy: (b.vy * WATER) / AIR,
        vz: 0,
        skips: 0,
        age: 0,
        by: b.by,
        ox: b.ox,
        oy: b.oy,
        t0: w.sim,
      }
      return
    }
    // It came down on a rock or against a trunk. It slides off to the nearest open ground, to be picked up again.
    if (ground === 'wall') {
      let spot: Point | undefined
      for (let r = 4; r <= 48 && !spot; r += 4)
        for (let k = 0; k < 12 && !spot; k++) {
          const a = (k / 12) * Math.PI * 2,
            p = { x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r }
          if (!['wall', 'water'].includes(w.fields.ground(p.x, p.y).kind)) spot = p
        }
      spot ??= { x: b.ox, y: b.oy }
      t.x = b.x = spot.x
      t.y = b.y = spot.y
    }
    fact('landed', { ground })
    t.state = 'rest'
    t.body = undefined
    t.vx = t.vy = 0
    stale = true
  }

  /** One physics step. Returns what happened to the things in it, as it was written in the log. */
  function step(h: number, w: LooseWorld): Fact[] {
    tend(w)
    const told: Fact[] = []
    for (const t of [...near]) {
      if (t.state === 'sunk') {
        if (t.sunk === undefined || w.sim - t.sunk > SINK_SHOW) {
          near = near.filter((q) => q !== t)
          if (t.lobbed) known.delete(t.key)
        }
        continue
      }
      if (t === held || !moving(t) || !t.body) continue
      const log: EventLog = {
        ...w.log,
        // A floating leaf rides as a stick does, but it is a leaf that the log tells of.
        push: (f) => {
          const g = { ...f, what: t.kind, ...(t.tag ? { tag: t.tag } : {}) }
          told.push(g)
          w.log.push(g)
        },
      }
      if (isLight(t.body)) stepLeaf(t, t.body, h, w, log)
      else {
        const b = t.body
        stepHeavy(b, h, t.over ? above(w.fields) : w.fields, log)
        t.x = b.x
        t.y = b.y
        t.z = b.z
        t.vx = b.vx
        t.vy = b.vy
        t.state = b.state
        if (b.state === 'rest') {
          t.body = undefined
          stale = true
          // One that stops among the leaves of a bush or behind a rock is out of reach, and gone.
          if (t.over && isWall(w.fields, b.x, b.y)) lose(t)
          t.over = undefined
        } else if (b.state === 'float') {
          // The lob is over: the water carries it, to whatever bank it meets.
          t.over = undefined
        } else if (b.state === 'sunk') {
          t.body = undefined
          t.sunk = w.sim
        }
      }
      // It turns over as it goes: end over end in the air, with the ground as it rolls, slowly on the water.
      const pace = Math.hypot(t.vx, t.vy)
      if (t.state === 'air') t.turn += h * (t.kind === 'leaf' ? 2.4 : 4 + pace / 40) * (t.vx < 0 ? -1 : 1)
      else if (t.state === 'roll') t.turn += (h * t.vx) / 5
      else if (t.state === 'float') t.turn += h * 0.35 * (t.id % 2 ? 1 : -1)
      if (moving(t) && far(t, w.hero) > LOST_AT) lose(t)
    }
    return told
  }

  /** A breath gets under a fallen leaf and sends it scudding on whatever the air there is doing. */
  function sweep(t: LooseThing, w: LooseWorld): boolean {
    if (t.kind !== 'leaf' || t.state !== 'rest' || !room()) return false
    const a = w.fields.wind(t.x, t.y, 0.1)
    t.z = 0.5
    launch(t, w, { vx: a.x * BODY, vy: a.y * BODY, vz: (SWEEP_UP * BODY) / AIR }, 'hero')
    return true
  }

  /** Lets a thing fly from `from`, and writes down the speed and the angle it left at. */
  function send(t: LooseThing, w: LooseWorld, from: Point, v: Throw, by: FactBy) {
    t.x = from.x
    t.y = from.y
    t.z = t.kind === 'leaf' ? LEAF_UP : HAND_UP
    const flat = Math.hypot(v.vx, v.vy)
    launch(t, w, v, by)
    w.log.push({
      kind: 'thrown',
      t: w.sim,
      id: t.id,
      what: t.kind,
      by,
      x: t.x,
      y: t.y,
      speed: v.speed,
      angle: v.loft,
      dir: flat > 0 ? { x: v.vx / flat, y: v.vy / flat } : { x: 0, y: 0 },
    })
  }

  return {
    step,
    sweep,
    /** The things about the hero now. */
    list: (): readonly LooseThing[] => near,
    get held() {
      return held
    },
    get: (id: number) => near.find((t) => t.id === id),
    /** The nearest thing to a point that a hand could take up: lying still, or afloat. */
    nearest(p: Point, within: number, fit: (t: LooseThing) => boolean = () => true): LooseThing | undefined {
      let best: LooseThing | undefined,
        gap = within
      for (const t of near) {
        if (t === held || (t.state !== 'rest' && t.state !== 'float') || !fit(t)) continue
        const d = far(t, p)
        if (d <= gap) {
          gap = d
          best = t
        }
      }
      return best
    },
    take(id: number): boolean {
      const t = near.find((q) => q.id === id)
      if (held || !t || (t.state !== 'rest' && t.state !== 'float')) return false
      t.state = 'held'
      t.body = undefined
      t.moved = true
      t.vx = t.vy = 0
      t.turn = 0
      held = t
      return true
    },
    /** Where the hand has the held thing: its place on the ground under it, and how high it is held. */
    hold(x: number, y: number, z: number) {
      if (held) Object.assign(held, { x, y, z })
    },
    /** Something thrown out of the hand is still in the air. */
    get flying() {
      return near.some((t) => t.state === 'air' && t.body?.by === 'hero' && t.kind !== 'leaf' && !t.lobbed)
    },
    /** How many lobbed pebbles are on their way. */
    get lobs() {
      return near.filter((t) => t.lobbed && moving(t)).length
    },
    /**
     * With empty hands: picks up a pebble from between the hero's feet and lobs it so that it comes down on `to`. The
     * ground is never short of them, so a child can go on as fast as they can tap.
     */
    lob(w: LooseWorld, from: Point, to: Point): LooseThing | undefined {
      if (!room()) return undefined
      const t = make('lob:' + dropped++, 'pebble', from.x, from.y)
      t.lobbed = t.over = true
      near.unshift(t)
      send(t, w, from, lobTo(from, to), 'hero')
      return t
    },
    /** Lets the held thing go with a speed. `over`: it was aimed at a spot, and goes over the bushes on the way. */
    toss(w: LooseWorld, from: Point, v: Throw, by: FactBy = 'hero', over = false): LooseThing | undefined {
      const t = held
      if (!t || !room()) return undefined
      held = undefined
      t.over = over || undefined
      send(t, w, from, v, by)
      return t
    },
    /**
     * The same for a kin, with its mouth: it takes a thing that nobody holds, carries it, and lets it go to come down
     * on `to`. The child's hand has nothing to do with it. With `underway` it takes one out of the air, or as it rolls.
     */
    lift(id: number, underway = false): boolean {
      const t = near.find((q) => q.id === id)
      if (!t || !(t.state === 'rest' || t.state === 'float' || (underway && moving(t)))) return false
      t.state = 'held'
      t.body = undefined
      t.moved = true
      t.vx = t.vy = 0
      return true
    },
    carry(id: number, x: number, y: number, z: number) {
      const t = near.find((q) => q.id === id)
      if (t && t.state === 'held' && t !== held) Object.assign(t, { x, y, z })
    },
    fling(w: LooseWorld, id: number, v: Throw, tag?: string): boolean {
      const t = near.find((q) => q.id === id)
      if (!t || t === held || t.state !== 'held') return false
      if (!room()) {
        // No room among the moving things: it only puts it down.
        t.state = 'rest'
        t.z = 0
        return false
      }
      const flat = Math.hypot(v.vx, v.vy)
      launch(t, w, v, 'kin', tag)
      if (flat > 0)
        w.log.push({
          kind: 'thrown',
          t: w.sim,
          id: t.id,
          what: t.kind,
          by: 'kin',
          x: t.x,
          y: t.y,
          speed: v.speed,
          angle: v.loft,
          dir: { x: v.vx / flat, y: v.vy / flat },
          ...(tag ? { tag } : {}),
        })
      return true
    },
    /** Opens the hand: the held thing falls from where it is. */
    drop(w: LooseWorld, from: Point): LooseThing | undefined {
      const t = held
      if (!t || !room()) return undefined
      held = undefined
      t.x = from.x
      t.y = from.y
      launch(t, w, { vx: 0, vy: 0, vz: 0 }, 'hero')
      return t
    },
    /** For the checks: puts a thing in the world, lying still or already on its way. */
    put(kind: LooseKind, x: number, y: number, w: LooseWorld, v?: { vx: number; vy: number; vz: number }): number {
      const t = make('put:' + dropped++, kind, x, y)
      t.moved = true
      near.unshift(t)
      if (near.length > LOOSE_MAX) {
        const spare = [...near].reverse().find((q) => q !== t && q !== held && q.state === 'rest')
        if (spare) near = near.filter((q) => q !== spare)
      }
      if (v) {
        t.z = kind === 'leaf' ? LEAF_UP : HAND_UP
        launch(t, w, v, 'hero')
      }
      return t.id
    },
  }
}
