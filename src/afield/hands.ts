// What fingers and the mouse mean, before anything is done about it: which kin a tap landed on, and where the
// walking stick is as the thumb moves. Numbers only.
import { clamp } from './gl/math'

/** How far the thumb goes from the ring's middle for full pace, in screen pixels. */
export const STICK = 46,
  /** A press that lifts within this many pixels and milliseconds is a tap, not a drag. */
  TAP_WITHIN = 10,
  TAP_FOR = 300

export interface Stick {
  /** The middle of the ring, and how far the stick is pushed: -1 to 1 right, and -1 to 1 forward. */
  x0: number
  y0: number
  across: number
  along: number
}

/**
 * The stick with the thumb at (x, y). A thumb that goes further than the ring tows the ring along behind it, so
 * however long the drag was, turning back answers within one ring's width.
 */
export function stickTo(s: { x0: number; y0: number }, x: number, y: number): Stick {
  const dx = x - s.x0,
    dy = y - s.y0,
    d = Math.hypot(dx, dy)
  if (d <= STICK)
    return { x0: s.x0, y0: s.y0, across: clamp(dx / STICK, -1, 1), along: clamp(-dy / STICK, -1, 1) }
  const ux = dx / d,
    uy = dy / d
  return { x0: x - ux * STICK, y0: y - uy * STICK, across: ux, along: -uy }
}

export interface Mark<T> {
  id: T
  x: number
  y: number
}
/** The nearest mark within reach of a tap at (x, y). */
export function nearestTo<T>(marks: readonly Mark<T>[], x: number, y: number, within: number): T | undefined {
  let best: T | undefined,
    near = within
  for (const m of marks) {
    const d = Math.hypot(m.x - x, m.y - y)
    if (d <= near) {
      near = d
      best = m.id
    }
  }
  return best
}
