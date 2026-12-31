/**
 * What a valley event leaves behind: the ground that really burned or was really under water, kept with the game so
 * the child can walk back and see what becomes of it. Black ash, then green tips (grass grows again from roots the
 * fire did not reach), then a patch greener than the rest. After a flood, a skin of mud with a line of twigs where the
 * water stopped. After a hard frost, the covers the kin laid stay on the willow cuttings till the day has warmed up,
 * and one that froze hangs brown until it shoots again. Pure: the drawing is in beacon.ts.
 */
import { CUTTINGS } from './places'
import { dist } from './surfaces'
import { COLS, ROWS, type Moment, type Point } from './types'

export interface Trace {
  kind: 'fire' | 'flood' | 'frost'
  /** World position of the top-left corner of cell 0. */
  origin: Point
  /** The cells of the moment's grid that burned or flooded. After a frost: the numbers of the cuttings that were covered, and FROZE + the number of each that froze. */
  cells: number[]
  /** Game minute it was left. */
  t: number
}
export type TraceStage = 'ash' | 'tips' | 'green' | 'mud' | 'dry' | 'covers' | 'bare'

/** Added to a cutting's number when it froze. */
export const FROZE = 100

/** No more than this many are kept: the newest of each kind. */
export const MAX_TRACES = 3
/** Game minutes: green tips after ten hours, a green patch after a day, nothing left to see after three. Covers come off after twelve hours. */
export const TRACE_TIMES = { covers: 720, tips: 600, green: 1440, dry: 1440, gone: 4320 }

/** The cells that have burned or are under water by now: what a moment that is loaded again had already seen. */
export const seenSoFar = (f: Moment): number[] => [...f.grid.ground.keys()].filter((i) => f.grid.ground[i] === 'ash' || f.grid.ground[i] === 'flood')

/** The trace a finished moment leaves, from the cells that were seen to burn or flood. Null when nothing was. */
export function traceOf(f: Moment, cells: Iterable<number>, t: number): Trace | null {
  if (f.goal.kind === 'frost') {
    // Only the valley's own bed is remembered (its places are the ones the world draws).
    const cuts = f.goal.seedlings.flatMap((s) => {
      const n = CUTTINGS.findIndex((p) => dist(p, s.at) < 2)
      return n < 0 ? [] : s.lost ? [FROZE + n] : s.cover > 0 ? [n] : []
    })
    return cuts.length ? { kind: 'frost', origin: { ...f.grid.origin }, cells: cuts, t } : null
  }
  if (f.goal.kind !== 'fire' && f.goal.kind !== 'flood') return null
  const seen = [...new Set(cells)].filter((i) => f.grid.ground[i] !== 'water').sort((a, b) => a - b)
  return seen.length ? { kind: f.goal.kind, origin: { ...f.grid.origin }, cells: seen, t } : null
}

/** Adds a trace: a new one takes the place of the old one of its kind. */
export const addTrace = (have: Trace[] | undefined, add: Trace): Trace[] => [...(have ?? []).filter((x) => x.kind !== add.kind), add].slice(-MAX_TRACES)

/** How a trace looks at a game minute, or null when the valley has grown over it. */
export function traceStage(x: Trace, t: number): TraceStage | null {
  const age = t - x.t
  if (age >= TRACE_TIMES.gone) return null
  if (x.kind === 'frost') return age >= TRACE_TIMES.covers ? 'bare' : 'covers'
  if (x.kind === 'flood') return age >= TRACE_TIMES.dry ? 'dry' : 'mud'
  return age >= TRACE_TIMES.green ? 'green' : age >= TRACE_TIMES.tips ? 'tips' : 'ash'
}

/** Strict restore: anything that is not a well-formed trace is dropped. */
export function restoreTraces(raw: unknown): Trace[] {
  if (!Array.isArray(raw)) return []
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e9
  let out: Trace[] = []
  for (const x of raw.slice(-MAX_TRACES)) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const at = o.origin as Record<string, unknown> | null
    if ((o.kind !== 'fire' && o.kind !== 'flood' && o.kind !== 'frost') || !at || typeof at !== 'object' || !ok(at.x) || !ok(at.y) || !ok(o.t)) continue
    if (!Array.isArray(o.cells) || !o.cells.length || o.cells.length > COLS * ROWS) continue
    if (!o.cells.every((c) => Number.isInteger(c) && (c as number) >= 0 && (c as number) < COLS * ROWS)) continue
    out = addTrace(out, { kind: o.kind, origin: { x: at.x, y: at.y }, cells: [...new Set(o.cells as number[])], t: o.t })
  }
  return out
}
