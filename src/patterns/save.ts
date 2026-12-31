/** What the game keeps about shared patterns. Restored strictly: a damaged record never costs the save. */
import { FIELD_NAMES, isPattern, sourceKinds, tagOf, type Field, type PatternKey, type SourceKind } from './tags'

/** One place the player saw a pattern. `source` is `kind:id` (see tags.ts) or `told:kin:id` for something they explained. */
export interface Sighting {
  pattern: PatternKey
  field: Field
  source: string
  /** The name of the part of the valley the player was in when it was recorded. */
  place: string
  /** Game minute. */
  t: number
}

const MAX_SIGHTINGS = 400
const SOURCE = /^(?:[a-z]+:[A-Za-z0-9_-]{1,40}|told:[a-z]{1,20}:[A-Za-z0-9_-]{1,40})$/

/** The tag a source string stands for, or null when it names nothing the table knows. */
export function tagOfSource(source: string) {
  if (!SOURCE.test(source)) return null
  const parts = source.split(':')
  if (parts[0] === 'told') {
    // Something the child explained to a kin: it is a reaction, a need, an event or one of the kin's own shows.
    return (
      tagOf('reaction', parts[2]) ?? tagOf('need', parts[2]) ?? tagOf('event', parts[2]) ?? tagOf('show', parts[2])
    )
  }
  return (sourceKinds as string[]).includes(parts[0]) ? tagOf(parts[0] as SourceKind, parts[1]) : null
}

export function restoreSightings(raw: unknown): Sighting[] {
  if (!Array.isArray(raw)) return []
  const out: Sighting[] = []
  const seen = new Set<string>()
  for (const r of raw) {
    if (out.length >= MAX_SIGHTINGS) break
    if (!r || typeof r !== 'object') continue
    const s = r as Record<string, unknown>
    if (typeof s.source !== 'string' || seen.has(s.source)) continue
    const tag = tagOfSource(s.source)
    // The pattern and field must be what the table says for that source.
    if (!tag || s.pattern !== tag.pattern || s.field !== tag.field) continue
    if (!isPattern(s.pattern) || !Object.hasOwn(FIELD_NAMES, String(s.field))) continue
    if (typeof s.place !== 'string' || s.place.length > 40) continue
    if (typeof s.t !== 'number' || !Number.isFinite(s.t) || s.t < 0) continue
    seen.add(s.source)
    out.push({ pattern: tag.pattern, field: tag.field, source: s.source, place: s.place, t: s.t })
  }
  return out
}

/** Patterns the child has worked out are shared by two places. Known ids only, each once. */
export function restoreLinked(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const id of raw) if (isPattern(id) && !out.includes(id)) out.push(id)
  return out
}
