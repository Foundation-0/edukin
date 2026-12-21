/**
 * What a valley event leaves behind: the ground that really burned or was really under water, kept with the game so
 * the child can walk back and see what becomes of it. Black ash, then green tips (grass grows again from roots the
 * fire did not reach), then a patch greener than the rest. After a flood, a skin of mud with a line of twigs where the
 * water stopped. Pure: the drawing is in beacon.ts.
 */
import { COLS, ROWS, type Moment, type Point } from './types'

export interface Trace {
  kind: 'fire' | 'flood'
  /** World position of the top-left corner of cell 0. */
  origin: Point
  /** The cells of the moment's grid that burned or flooded. */
  cells: number[]
  /** Game minute it was left. */
  t: number
}
export type TraceStage = 'ash' | 'tips' | 'green' | 'mud' | 'dry'

/** No more than this many are kept: the newest of each kind. */
export const MAX_TRACES = 2
/** Game minutes: green tips after ten hours, a green patch after a day, nothing left to see after three. */
export const TRACE_TIMES = { tips: 600, green: 1440, dry: 1440, gone: 4320 }

/** The trace a finished moment leaves, from the cells that were seen to burn or flood. Null when nothing was. */
export function traceOf(f: Moment, cells: Iterable<number>, t: number): Trace | null {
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
    if ((o.kind !== 'fire' && o.kind !== 'flood') || !at || typeof at !== 'object' || !ok(at.x) || !ok(at.y) || !ok(o.t)) continue
    if (!Array.isArray(o.cells) || !o.cells.length || o.cells.length > COLS * ROWS) continue
    if (!o.cells.every((c) => Number.isInteger(c) && (c as number) >= 0 && (c as number) < COLS * ROWS)) continue
    out = addTrace(out, { kind: o.kind, origin: { x: at.x, y: at.y }, cells: [...new Set(o.cells as number[])], t: o.t })
  }
  return out
}
