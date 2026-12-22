/**
 * The rings anything makes on water: a pebble going in, a stick, a hand dipped from the bank. They are part of the
 * water's surface, so on the river they slide downstream at the speed a floating seed does (the current is the physics
 * core's own), and on the pond they stay where they are. That is the whole lesson, and nobody says it.
 */
import type { Point } from '../land'
import type { Ctx } from '../art/pixel'
import type { Fields } from '../physics/types'
import { WATER } from '../physics/units'

/** How long a ring lasts, how far apart the three of a splash start, and how wide one grows. */
const RING_LIFE = 1.9
const RING_GAP = 0.18
const RING_WIDE = 23
/** The most rings at once: a child will tap as fast as they can. */
const RING_MAX = 36

interface Ring extends Point {
  /** Below zero it has not started yet. */
  age: number
  wide: number
}

export function createRings() {
  const rings: Ring[] = []
  const spread = (at: Point, n: number, wide: number) => {
    for (let i = 0; i < n; i++) {
      if (rings.length >= RING_MAX) rings.shift()
      rings.push({ x: at.x, y: at.y, age: -i * RING_GAP, wide })
    }
  }
  return {
    /** Something went in. */
    splash: (at: Point) => spread(at, 3, RING_WIDE),
    /** A stone touched the water and went on. */
    touch: (at: Point) => spread(at, 1, RING_WIDE * 0.6),
    /** A hand dipped in. */
    dip: (at: Point) => spread(at, 3, RING_WIDE * 0.7),
    /** Each ring rides the water it is made of, from the moment of the splash. */
    step(dt: number, fields: Fields) {
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]
        r.age += dt
        if (r.age >= RING_LIFE) {
          rings.splice(i, 1)
          continue
        }
        const c = fields.current(r.x, r.y)
        if (c) {
          r.x += c.x * WATER * dt
          r.y += c.y * WATER * dt
        }
      }
    },
    /** On the water itself: everything that stands in the valley is drawn over them. */
    draw(ctx: Ctx, on: (x: number, y: number) => boolean) {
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
    /** For the browser checks. */
    get list() {
      return rings.filter((r) => r.age >= 0).map(({ x, y, age }) => ({ x, y, age }))
    },
  }
}
