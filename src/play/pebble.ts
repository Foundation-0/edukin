/**
 * A pebble thrown into water, and the rings anything makes there. The throw, the splash and the current are the
 * physics core's own (src/physics): the rings are part of the water's surface, so on the river they slide downstream
 * at the speed a floating seed does, and on the pond they stay where they are. That is the whole lesson, and nobody
 * says it.
 */
import type { Point } from '../land'
import type { Ctx } from '../art/pixel'
import type { Fields } from '../physics/types'
import type { EventLog } from '../physics/log'
import { stepHeavy, type Heavy } from '../physics/bodies'
import { lobTo } from '../physics/hands'
import { WATER } from '../physics/units'

/** How long a ring lasts, how far apart the three of a splash start, and how wide one grows. */
const RING_LIFE = 1.9
const RING_GAP = 0.18
const RING_WIDE = 23
/** The hand is drawn this much higher than the throw is reckoned from, in units: the flight takes it up. */
const FROM_HAND = 6
/** The most rings at once: a child will tap as fast as they can. */
const RING_MAX = 36

interface Ring extends Point {
  /** Below zero it has not started yet. */
  age: number
  wide: number
}
interface Stone {
  body: Heavy
  /** How far it is meant to go. */
  far: number
}

/** The valley as a lobbed pebble meets it: it goes over a bush or a rock, whose boxes only stop feet. */
const over = (f: Fields): Fields => ({
  t: f.t,
  wind: (x, y, z) => f.wind(x, y, z),
  rise: (x, y, z) => f.rise(x, y, z),
  current: (x, y) => f.current(x, y),
  depth: (x, y) => f.depth(x, y),
  ground: (x, y) => {
    const g = f.ground(x, y)
    return g.kind === 'wall' ? { ...g, kind: 'grass' } : g
  },
})

export function createPebbles() {
  const stones: Stone[] = []
  const rings: Ring[] = []
  let count = 0
  const ring = (x: number, y: number, age = 0, wide = RING_WIDE) => {
    if (rings.length >= RING_MAX) rings.shift()
    rings.push({ x, y, age, wide })
  }
  return {
    /** Lobs a pebble from `from` so that it comes down on `to`. */
    toss(from: Point, to: Point, t: number, log: EventLog) {
      const v = lobTo(from, to)
      const body: Heavy = {
        id: --count,
        kind: 'pebble',
        state: 'air',
        x: from.x,
        y: from.y,
        z: 12,
        vx: v.vx,
        vy: v.vy,
        vz: v.vz,
        skips: 0,
        age: 0,
        by: 'hero',
        ox: from.x,
        oy: from.y,
        t0: t,
      }
      stones.push({ body, far: Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)) })
      log.push({
        kind: 'thrown',
        t,
        id: body.id,
        what: 'pebble',
        by: 'hero',
        x: from.x,
        y: from.y,
        speed: v.speed,
      })
    },
    /** Rings with no pebble: a hand dipped in. */
    dip(at: Point) {
      for (let i = 0; i < 3; i++) ring(at.x, at.y, -i * RING_GAP, RING_WIDE * 0.7)
    },
    /** Moves everything on. Gives back where pebbles went in, and where they came down on dry ground. */
    step(dt: number, fields: Fields, log: EventLog) {
      const wet: Point[] = [],
        dry: Point[] = [],
        sky = over(fields)
      for (let i = stones.length - 1; i >= 0; i--) {
        const b = stones[i].body,
          was = b.state
        stepHeavy(b, dt, sky, log)
        if (b.state === 'sunk') {
          for (let k = 0; k < 3; k++) ring(b.x, b.y, -k * RING_GAP)
          wet.push({ x: b.x, y: b.y })
          stones.splice(i, 1)
        } else if (was === 'air' && b.state === 'roll') dry.push({ x: b.x, y: b.y })
        else if (b.state === 'rest' || b.age > 6) stones.splice(i, 1)
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]
        r.age += dt
        if (r.age >= RING_LIFE) {
          rings.splice(i, 1)
          continue
        }
        // A ring rides the water it is made of, from the moment of the splash.
        const c = fields.current(r.x, r.y)
        if (c) {
          r.x += c.x * WATER * dt
          r.y += c.y * WATER * dt
        }
      }
      return { wet, dry }
    },
    /** The rings, on the water itself: everything that stands in the valley is drawn over them. */
    rings(ctx: Ctx, on: (x: number, y: number) => boolean) {
      for (const r of rings) {
        if (r.age < 0) continue
        const k = r.age / RING_LIFE,
          rx = 2 + (r.wide - 2) * (1 - (1 - k) ** 2),
          n = Math.max(10, Math.round(rx * 2.4))
        ctx.globalAlpha = 0.85 * (1 - k)
        ctx.fillStyle = '#e9fbff'
        // A dotted oval, a pixel at a time. Where it meets the bank there is no ring.
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            x = Math.round(r.x + Math.cos(a) * rx),
            y = Math.round(r.y + Math.sin(a) * rx * 0.5)
          if (on(x, y)) ctx.fillRect(x, y, 2, 1)
        }
      }
      ctx.globalAlpha = 1
    },
    /** The pebbles in the air, `late` seconds before the last step. */
    draw(ctx: Ctx, late = 0) {
      for (const { body: b, far } of stones) {
        const left = 1 - Math.min(1, Math.hypot(b.x - b.ox, b.y - b.oy) / far),
          bx = b.x - b.vx * late,
          by = b.y - b.vy * late,
          x = Math.round(bx),
          y = Math.round(by - Math.max(0, b.z - b.vz * late) * 0.8 - FROM_HAND * left)
        // Its shadow keeps to the ground and shows how high it is.
        ctx.globalAlpha = 0.3
        ctx.fillStyle = '#14323c'
        ctx.fillRect(x - 1, Math.round(by), 3, 1)
        ctx.globalAlpha = 1
        ctx.fillStyle = '#4a4658'
        ctx.fillRect(x - 1, y - 1, 3, 3)
        ctx.fillStyle = '#c9c6d6'
        ctx.fillRect(x - 1, y - 1, 2, 1)
      }
      ctx.globalAlpha = 1
    },
    /** For the browser checks. */
    get state() {
      return {
        flying: stones.length,
        rings: rings.filter((r) => r.age >= 0).map(({ x, y, age }) => ({ x, y, age })),
      }
    },
  }
}
