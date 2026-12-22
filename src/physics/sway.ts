/**
 * Plant sway. Each plant near the hero is a damped spring pushed by the drag of the wind along the screen.
 *
 * In light air the drag grows with the square of the wind. A plant is not a post, though: as it blows harder the
 * leaves fold and stream, and the push then grows only about as fast as the wind (Vogel 1984; the wind speed it
 * turns at is a game value). The further a plant leans, the harder it is to bend more. So flowers toss in a strong
 * wind instead of being held flat, and a gust can be seen at any wind speed. A gust front makes a plant bend,
 * swing past and ring. Brushing past a plant, or blowing on it, gives its spring a kick of speed.
 *
 * Springs move only in `step`. `read` never moves one, so drawing twice with the clock held gives the same
 * picture. A plant with no spring yet reads as its steady lean and gets a spring that starts there.
 */
import { clamp, springStep, type Spring } from './num'

/** The most springs kept at once. Plants past this read as their steady lean. */
export const SWAY_CAP = 256
/** Damping ratio of a swaying plant. */
export const SWAY_ZETA = 0.25
/** Lean in pixels for one unit of wind squared on a plant of limber 1, in light air. */
export const SWAY_GAIN = 0.12
/** The wind, m/s, at which a plant is well into folding out of the wind's way. */
const FOLD_AT = 2.5

/** The furthest a plant leans, in pixels, either way. */
const LEAN_MAX = 3
/** A spring nobody has read for this many seconds is dropped. */
const UNREAD_S = 2

/** The lean a steady wind holds a plant at, in pixels. `windX` is the screen-x part of a wind of size `windMag`. */
export function staticLean(windX: number, windMag: number, limber: number): number {
  const push = (SWAY_GAIN * windX * windMag * limber) / (1 + windMag / FOLD_AT)
  return LEAN_MAX * Math.tanh(push / LEAN_MAX)
}

/**
 * How fast a plant swings, in hertz. Stiff plants (limber near 0) swing faster than floppy ones
 * (scaling after Moore and Maguire 2004, unverified).
 */
export function swayHz(limber: number): number {
  return clamp(1.2 + 1.4 * (1 - clamp(limber / 1.5, 0, 1)), 1.2, 2.6)
}

export interface SwayPool {
  /** Read-only apart from creating a spring equal to `eq` when none exists. */
  read(id: string, eq: number, t: number): number
  step(h: number, t: number, eqOf: (id: string) => number | undefined, hzOf: (id: string) => number): void
  kick(id: string, dv: number): void
  size(): number
}

interface Reed extends Spring {
  /** The sim time this spring was last read. */
  seen: number
}

export function swayPool(): SwayPool {
  const springs = new Map<string, Reed>()
  return {
    read(id, eq, t) {
      const s = springs.get(id)
      if (s) {
        s.seen = t
        return s.x
      }
      if (springs.size < SWAY_CAP) springs.set(id, { x: eq, v: 0, seen: t })
      return eq
    },
    step(h, t, eqOf, hzOf) {
      for (const [id, s] of springs) {
        if (t - s.seen >= UNREAD_S) {
          springs.delete(id)
          continue
        }
        const eq = eqOf(id)
        if (eq === undefined) {
          springs.delete(id)
          continue
        }
        // A lean that is not a number (a wind probe gone wrong) leaves the spring as it is.
        if (!Number.isFinite(eq)) continue
        springStep(s, eq, 2 * Math.PI * hzOf(id), SWAY_ZETA, h)
        if (!Number.isFinite(s.x) || !Number.isFinite(s.v)) {
          s.x = clamp(eq, -LEAN_MAX, LEAN_MAX)
          s.v = 0
          continue
        }
        // The furthest lean is a hard stop: a plant bent that far loses the speed that was bending it further,
        // so a very hard kick bends it once and lets it swing back, instead of pinning it at the stop.
        if (s.x >= LEAN_MAX) {
          s.x = LEAN_MAX
          if (s.v > 0) s.v = 0
        } else if (s.x <= -LEAN_MAX) {
          s.x = -LEAN_MAX
          if (s.v < 0) s.v = 0
        }
      }
    },
    kick(id, dv) {
      const s = springs.get(id)
      if (s && Number.isFinite(dv)) s.v += dv
    },
    size: () => springs.size,
  }
}
