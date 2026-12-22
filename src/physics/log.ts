/**
 * The measured event log. Bodies write down what really happened to them (let go, landed, floated, skipped)
 * with the numbers measured at that moment. Everything the game later says about motion is built from these
 * facts. If the log does not hold a fact, nothing is said.
 *
 * The log is short lived: it is a ring of the newest facts and is never saved.
 */
import type { Vec } from './num'

/**
 * 'floated' is written once for each thing. A seed writes it when it has been on the water for a set time (`FLOAT_SEEN`),
 * so its `aloft` is always about the same and says only that it floats. A leaf in a race writes it as it crosses the
 * finish line, so there `aloft` is its time in the race.
 */
export type FactKind =
  | 'released' | 'landed' | 'left' | 'rose' | 'floated' | 'beached' | 'soaked'
  | 'stripped' | 'thrown' | 'bounced' | 'skipped' | 'splashed' | 'sank' | 'rolled' | 'rested'
  | 'gust' | 'caught'
export type FactWhat = 'seed' | 'leaf' | 'stick' | 'pebble' | 'cone' | 'head' | 'air'
export type FactBy = 'hero' | 'kin' | 'wind' | 'show'

export interface Fact {
  kind: FactKind
  /** Sim seconds. */
  t: number
  /** Body id, 0 when none. */
  id: number
  what: FactWhat
  by: FactBy
  /** Where it happened, map units. */
  x: number
  y: number
  /** Where the body was let go. */
  from?: Vec
  /** Seconds in the air or on the water. */
  aloft?: number
  /** Straight-line drawn units from `from`. */
  far?: number
  /** m/s felt (at release, or mean over the flight for 'landed'). */
  wind?: number
  /** m/s the wind was at the same place, height and moment with no shelter in its way (for shelter comparisons). */
  open?: number
  /** Unit vector of travel. */
  dir?: Vec
  /** Drawn units gained above the lowest point of the flight. */
  up?: number
  /** m/s at the moment of the fact. */
  speed?: number
  /** Degrees to the water at entry. */
  angle?: number
  /** Skips so far, or seeds stripped. */
  count?: number
  /** GroundKind it ended on. */
  ground?: string
  /** n in -1..1 across the river. */
  lane?: number
  /** Ties facts to one kin show. */
  tag?: string
}

export interface EventLog {
  push(f: Fact): void
  /** Every fact still held, oldest first. */
  all(): readonly Fact[]
  /** Facts at or after sim time `t`, oldest first. */
  since(t: number): Fact[]
  /** The newest fact of this kind (that also passes `where`, when given). */
  last(kind: FactKind, where?: (f: Fact) => boolean): Fact | undefined
  clear(): void
}

/** A ring buffer of facts. When it is full the oldest fact is dropped. */
export function eventLog(cap = 256): EventLog {
  const size = Math.max(1, Math.floor(cap))
  const ring: Fact[] = []
  /** Index of the oldest fact once the ring is full. */
  let head = 0

  const at = (i: number): Fact => ring[(head + i) % ring.length]

  return {
    push(f) {
      if (ring.length < size) {
        ring.push(f)
      } else {
        ring[head] = f
        head = (head + 1) % size
      }
    },
    all() {
      const out: Fact[] = []
      for (let i = 0; i < ring.length; i++) out.push(at(i))
      return out
    },
    since(t) {
      const out: Fact[] = []
      for (let i = 0; i < ring.length; i++) {
        const f = at(i)
        if (f.t >= t) out.push(f)
      }
      return out
    },
    last(kind, where) {
      for (let i = ring.length - 1; i >= 0; i--) {
        const f = at(i)
        if (f.kind === kind && (!where || where(f))) return f
      }
      return undefined
    },
    clear() {
      ring.length = 0
      head = 0
    },
  }
}
