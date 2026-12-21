/**
 * What becomes of a question. A kin wonders aloud; the question is kept with who asked it and about what; the child
 * can go and try it; and once they have a reading or a pattern of their own, that is the answer. Pure rules (no page):
 * the speech bubble in the world, the lens and the field book all ask here.
 */
import type { Game } from '../game'
import { availability, investigations, investigationsFor, plan } from '../living/investigations'
import { INSTRUMENT_SPOTS, instruments } from '../living/kit'
import { patterns, progress, wouldFill } from '../living/patterns'
import { inspectable } from '../living/reach'
import { specimen, specimensOf, stoneRing } from '../living/specimens'
import type { InstrumentId, InvestigationId, Living, PatternId, PatternProgress, Reading, Specimen } from '../living/types'
import { QUESTIONS } from './questions'

export type AskKey = InvestigationId | PatternId
interface At {
  x: number
  y: number
}
/** How many of the nearest things are looked at when hunting for a good one to try. */
const NEAREST = 120

const isInvestigation = (key: string): key is InvestigationId => Object.hasOwn(investigations, key)
/** The things to do that would help answer a question. */
export function waysToAnswer(key: AskKey): InvestigationId[] {
  if (isInvestigation(key)) return [key]
  return [...new Set(patterns[key].slots.map((s) => s.investigation))]
}

/** What the child has found out for themselves about a question so far. */
export interface Answer {
  /** True when the question is settled: a reading for a measuring question, a pattern worked out for a pattern's. */
  done: boolean
  /** Their readings that bear on it, newest first. */
  readings: Reading[]
  /** The pattern's reason, once they have worked it out. */
  why?: string
}
export function answerTo(living: Living, key: AskKey, at?: string): Answer {
  if (isInvestigation(key)) {
    // The thing the kin asked about comes first, then the newest of its kind.
    const all = living.readings.filter((r) => r.investigation === key).reverse()
    const readings = [...all.filter((r) => r.specimen === at), ...all.filter((r) => r.specimen !== at)].slice(0, 1)
    return { done: readings.length > 0, readings }
  }
  const p = progress(living).find((x) => x.pattern.id === key)
  if (!p) return { done: false, readings: [] }
  const readings = p.filled.filter((r): r is Reading => !!r).sort((a, b) => b.t - a.t)
  return p.found ? { done: true, readings, why: p.pattern.conclusion.why } : { done: false, readings }
}

const nearestOf = (from: At, ok: (s: Specimen) => boolean) =>
  specimensOf('valley')
    .filter(ok)
    .map((s) => ({ s, d: Math.hypot(s.x - from.x, s.y - from.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, NEAREST)
    .map((x) => x.s)
const offers = (s: Specimen, id: InvestigationId) => investigationsFor(s).some((i) => i.id === id)

/** The reading the child would get here now, or null when it cannot be taken. Nothing is saved. */
function trial(living: Living, id: InvestigationId, s: Specimen): Reading | null {
  if (!availability(id, s, living).ok) return null
  try {
    const { value, unit, extra } = plan(id, s, living).result
    return { n: 0, investigation: id, specimen: s.id, taxon: s.taxon, region: s.region, t: living.t, value, unit, grade: 'exact', extra }
  } catch {
    return null
  }
}

/** The nearest thing where a reading taken now would fill a pattern's next empty slot. Null when nothing would yet. */
export function placeForPattern(living: Living, p: PatternProgress, from: At): Specimen | null {
  if (!p.next) return null
  const id = p.pattern.slots[p.next.slot].investigation
  for (const s of nearestOf(from, (x) => offers(x, id) && inspectable(x))) {
    const r = trial(living, id, s)
    if (r && wouldFill(p, r, living.seed)) return s
  }
  return null
}
/** The nearest thing this can be done to now. */
export function placeForTool(living: Living, id: InvestigationId, from: At): Specimen | null {
  return nearestOf(from, (x) => offers(x, id) && inspectable(x)).find((s) => availability(id, s, living).ok) ?? null
}

/** Whether a question can be worked on at this very thing, now, and is not settled already. */
export function canTryHere(g: Game, key: AskKey, s: Specimen): boolean {
  const living = g.living
  if (!living || answerTo(living, key).done) return false
  return waysToAnswer(key).some((id) => offers(s, id) && availability(id, s, living).ok)
}

/** Why this cannot be done anywhere near just now (the Sun is down, there is no storm), or null when it can. */
function blockedNow(living: Living, id: InvestigationId, from: At): string | null {
  // Only the middle of the ring can answer for the stones: every other stone just sends the child to it.
  const s = id === 'stone-sight' ? stoneRing().centre : nearestOf(from, (x) => offers(x, id))[0]
  const can = s && availability(id, s, living)
  return can && !can.ok ? can.why : null
}

export type Try =
  /** Go there: the question can be worked on now. */
  | { at: Specimen }
  /** A tool is missing first, and this is where it lies. */
  | { tool: InstrumentId; spot: At; why: string }
  /** Not now, and what it is waiting for. */
  | { why: string }
/** Where to go to work on an open question: the thing the kin asked about if it can be done there, else the nearest. */
export function placeToTry(g: Game, key: AskKey, from: At = g.position): Try {
  const living = g.living!
  const tool = waysToAnswer(key)
    .map((id) => investigations[id].instrument)
    .find((t) => t && t !== 'stick' && t !== 'lens' && !living.kit.includes(t))
  if (tool) {
    const why = `You need the ${instruments[tool].name.toLowerCase()} for this. ${instruments[tool].earnedBy}`,
      spot = INSTRUMENT_SPOTS[tool]
    return spot && g.findKit ? { tool, spot: { x: spot.x, y: spot.y }, why } : { why }
  }
  const about = specimen(g.curiosity?.asked?.[key]?.at ?? '')
  const pattern = isInvestigation(key) ? undefined : progress(living).find((p) => p.pattern.id === key)
  if (pattern?.next) {
    const at = placeForPattern(living, pattern, about ?? from)
    if (at) return { at }
    const blocked = blockedNow(living, pattern.pattern.slots[pattern.next.slot].investigation, from)
    return { why: blocked ? `${pattern.next.invite} ${blocked}` : pattern.next.invite }
  }
  if (pattern) return { why: pattern.blocked ?? 'You have all the clues. Look on the Patterns page.' }
  const id = waysToAnswer(key)[0]
  if (about && offers(about, id) && inspectable(about) && availability(id, about, living).ok) return { at: about }
  const at = placeForTool(living, id, from)
  if (at) return { at }
  return { why: blockedNow(living, id, about && offers(about, id) ? about : from) ?? 'Not just now. Try again on another day.' }
}

/** The newest question still open that this thing could help answer, with what to do here to work on it. */
export function askedAbout(g: Game, s: Specimen): { key: AskKey; ways: InvestigationId[] } | null {
  const living = g.living
  if (!living) return null
  for (const key of [...(g.curiosity?.wonderings ?? [])].reverse()) {
    const q = QUESTIONS[key]
    if (!q || (g.curiosity?.asked?.[key]?.at !== s.id && !q.near.includes(s.taxon))) continue
    const ways = waysToAnswer(key).filter((id) => offers(s, id))
    if (ways.length && !answerTo(living, key).done) return { key, ways }
  }
  return null
}
