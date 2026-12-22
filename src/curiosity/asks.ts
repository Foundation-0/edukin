/**
 * What becomes of a question. A kin wonders aloud; the question is kept with who asked it and about what; the child
 * can go and try it; and once they have readings or a pattern of their own that really answer it, that is the answer.
 * One reading settles "how tall?". It does not settle "why?" or "is it always so?": such a question stays open, with
 * what the child has so far and one more thing to look at. Pure rules (no page): the speech bubble in the world, the
 * lens and the field book all ask here.
 */
import type { Game } from '../game'
import { availability, investigations, investigationsFor, plan } from '../living/investigations'
import { INSTRUMENT_SPOTS, instruments } from '../living/kit'
import { patterns, progress, wouldFill } from '../living/patterns'
import { inspectable } from '../living/reach'
import { specimen, specimensOf, stoneRing } from '../living/specimens'
import { DAY, type InstrumentId, type InvestigationId, type Living, type Minutes, type PatternId, type PatternProgress, type Reading, type Specimen } from '../living/types'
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
  // Is the water warmer than the air? That takes both.
  if (key === 'water-temp') return ['water-temp', 'air-temp']
  if (isInvestigation(key)) return [key]
  return [...new Set(patterns[key].slots.map((s) => s.investigation))]
}

/** Two readings of heat this close in time can be compared: the day has hardly changed. */
const PAIR_MINUTES = 120
/** How long before the same thing is worth asking about again. */
const HOUR = 60

interface OpenQuestion {
  /** The next thing to look at, under what the child has so far. */
  next: string
  /** Another look: somewhere else, or at the same thing once this many minutes have passed. */
  again: 'elsewhere' | Minutes
  /** The readings that do settle it, if the child has them. */
  enough?: (living: Living) => Reading[] | undefined
  /** The patterns whose reason answers it. */
  patterns?: PatternId[]
  /** It has no one answer. After looks at this many kinds of thing the kin lets it rest, and asks no more about it. */
  kinds?: number
}
const newest = (living: Living, id: InvestigationId) => living.readings.filter((r) => r.investigation === id).reverse()
/** The newest two readings of one kind that are a fair pair to compare, the earlier one first. */
function twoOf(living: Living, id: InvestigationId, fair: (earlier: Reading, later: Reading) => boolean): Reading[] | undefined {
  const all = newest(living, id)
  for (const later of all) {
    const earlier = all.find((r) => r.t < later.t && fair(r, later))
    if (earlier) return [earlier, later]
  }
  return undefined
}
/** Readings of the water, and of the air in the shade (in the Sun it is the glass that warms, not the air). */
const heatOf = (living: Living) => ({
  water: newest(living, 'water-temp'),
  air: newest(living, 'air-temp').filter((r) => r.extra?.inSun !== 1),
})

/**
 * The measuring questions that one reading cannot settle. They ask why, where, or whether something is always so. Every
 * other measuring question is answered by looking once.
 */
const OPEN: Partial<Record<InvestigationId, OpenQuestion>> = {
  'tree-leaf': { again: 'elsewhere', kinds: 3, next: 'Look at a leaf from another kind of tree. What is different about its edge?' },
  'shrub-fruit': { again: 'elsewhere', kinds: 3, next: 'Look at another bush. Who might come for something sweet?' },
  'rock-look': {
    again: 'elsewhere',
    next: 'Look at a very different stone. Are its specks and layers like these?',
    patterns: ['rock-families'],
  },
  'air-temp': {
    again: 'elsewhere',
    next: 'Read the air somewhere very different, high up or low down. Is it the same?',
    patterns: ['cooler-ridge', 'cold-air-pools'],
  },
  'water-temp': {
    again: PAIR_MINUTES,
    next: 'Read the water and the air on the same day, soon after each other. Which is warmer?',
    enough: (living) => {
      const { water, air } = heatOf(living)
      for (const w of water) {
        const a = air.find((r) => Math.abs(r.t - w.t) <= PAIR_MINUTES)
        if (a) return [w, a]
      }
      return undefined
    },
  },
  'shadow-bearing': {
    again: HOUR,
    next: 'Look at a shadow twice on one day, an hour or more apart. Does it stay where it was?',
    enough: (living) => twoOf(living, 'shadow-bearing', (a, b) => b.t - a.t >= HOUR && Math.floor(a.t / DAY) === Math.floor(b.t / DAY)),
  },
  'stone-sight': {
    again: DAY,
    next: 'Stand there again on another day. Is it over the same stone?',
    patterns: ['stone-calendar'],
  },
  'thunder-time': { again: 0, next: 'Time another one. Is the wait the same?', patterns: ['thunder-distance'] },
  'drip-time': {
    again: DAY,
    next: 'Time it again on another day, after rain or after a dry week. Is it the same?',
    enough: (living) => twoOf(living, 'drip-time', (a, b) => a.value !== b.value),
  },
}
/** A count of none is a fair reading, but it does not say who comes. */
const cameToNothing = (r: Reading) => r.investigation === 'flower-visitors' && r.value === 0
/** How big one tree is says nothing about the next. Two flowers or two stones of one kind are alike. */
const oneOfAKind = (id: InvestigationId) => id === 'tree-height' || id === 'tree-girth'

/** What the child has found out for themselves about a question so far. */
export interface Answer {
  /** True when the question is settled: by a look that answers it, by two to compare, or by a pattern worked out. */
  done: boolean
  /** Their readings that bear on it. */
  readings: Reading[]
  /** The pattern's reason, once they have worked it out. */
  why?: string
  /** What to look at next, when what they have does not settle it yet. */
  next?: string
  /** Still open, but looked at from enough sides for now: nothing more is asked for. */
  resting?: boolean
}
/** A bush with nothing sweet on it says nothing about why bushes make something sweet. */
const bare = (r: Reading) => r.investigation === 'shrub-fruit' && r.value === 0
/** Whether a wide-open question has been looked at in enough kinds of thing to be let rest. */
export function atRest(living: Living, key: AskKey): boolean {
  const kinds = isInvestigation(key) ? OPEN[key]?.kinds : undefined
  return !!kinds && new Set(newest(living, key as InvestigationId).filter((r) => !bare(r)).map((r) => r.taxon)).size >= kinds
}
/** `at` is the thing the kin asked about, when that is known. */
export function answerTo(living: Living, key: AskKey, at?: string): Answer {
  if (isInvestigation(key)) {
    const all = newest(living, key),
      open = OPEN[key]
    if (!open) {
      // A net is not dipped at a reed, nor a wheel counted at its race: then any reading of the kind will do.
      const about = specimen(at ?? ''),
        thing = about && offers(about, key) ? about : undefined
      const its = all.filter((r) => !thing || r.specimen === thing.id || (r.taxon === thing.taxon && !oneOfAKind(key)))
      // The very thing the kin asked about comes first, then the newest of its kind.
      const best = its.filter((r) => !cameToNothing(r)).sort((a, b) => Number(b.specimen === at) - Number(a.specimen === at))[0]
      if (best) return { done: true, readings: [best] }
      if (!all.length) return { done: false, readings: [] }
      return its.length
        ? { done: false, readings: its.slice(0, 1), next: 'Try again on a warm, sunny day. Who comes then?' }
        : { done: false, readings: all.slice(0, 1), next: 'That was another one. How about the one here?' }
    }
    const worked = open.patterns?.find((p) => living.patterns.includes(p))
    if (worked) return { done: true, readings: all.slice(0, 1), why: patterns[worked].conclusion.why }
    const settled = open.enough?.(living)
    if (settled) return { done: true, readings: settled }
    const told = all.filter((r) => !bare(r))
    if (atRest(living, key)) return { done: false, readings: oneOfEach(told).slice(0, 2), resting: true }
    if (all.length && !told.length) return { done: false, readings: all.slice(0, 1), next: 'There was nothing sweet on it yet. When would there be?' }
    const { water, air } = heatOf(living)
    const have = key === 'water-temp' ? [...water.slice(0, 1), ...(water.length ? air.slice(0, 1) : [])] : told.slice(0, 2)
    const next = stepsNow(living, key)[0] === key ? open.next : 'Now read the air as well, before the day changes. Which is warmer?'
    return { done: false, readings: have, ...(have.length ? { next } : {}) }
  }
  const p = progress(living).find((x) => x.pattern.id === key)
  if (!p) return { done: false, readings: [] }
  const readings = p.filled.filter((r): r is Reading => !!r).sort((a, b) => b.t - a.t)
  return p.found ? { done: true, readings, why: p.pattern.conclusion.why } : { done: false, readings }
}

/** The newest reading of each kind of thing, so that two of them can be compared. */
const oneOfEach = (all: Reading[]) => all.filter((r, i) => all.findIndex((x) => x.taxon === r.taxon) === i)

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
/** What would help with a question now: for the water and the air, the one still missing. */
function stepsNow(living: Living, key: AskKey): InvestigationId[] {
  if (key !== 'water-temp') return waysToAnswer(key)
  const { water, air } = heatOf(living),
    fresh = (r?: Reading) => !!r && living.t - r.t <= PAIR_MINUTES
  return fresh(water[0]) && !fresh(air[0]) ? ['air-temp'] : ['water-temp']
}
/** Whether a look at this thing could still add something to a question: not when it has just been looked at. */
function worthALook(living: Living, key: AskKey, s: Specimen): boolean {
  if (!isInvestigation(key)) return true
  // After a bush with no fruit, only a ripe one has more to show.
  if (key === 'shrub-fruit' && newest(living, key).length && !trial(living, key, s)?.value) return false
  const again = OPEN[key]?.again
  return !stepsNow(living, key).some((id) =>
    living.readings.some((r) => {
      if (r.investigation !== id || bare(r)) return false
      // Another of a kind already looked at adds nothing to what kinds have in common.
      if (OPEN[key]?.kinds && r.taxon === s.taxon) return true
      if (r.specimen === s.id && (again === 'elsewhere' || living.t - r.t < HOUR)) return true
      return typeof again === 'number' && key !== 'water-temp' && living.t - r.t < again
    }),
  )
}
/** The nearest thing this can be done to now. */
export function placeForTool(living: Living, id: InvestigationId, from: At): Specimen | null {
  return nearestOf(from, (x) => offers(x, id) && inspectable(x)).find((s) => availability(id, s, living).ok) ?? null
}

/** Whether a question can be worked on at this very thing, now, and is not settled already. */
export function canTryHere(g: Game, key: AskKey, s: Specimen): boolean {
  const living = g.living
  const answer = living && answerTo(living, key)
  if (!answer || answer.done || answer.resting || !worthALook(living, key, s)) return false
  return stepsNow(living, key).some((id) => offers(s, id) && availability(id, s, living).ok)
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
  const id = stepsNow(living, key)[0],
    open = isInvestigation(key) ? OPEN[key] : undefined,
    fit = (s: Specimen) => offers(s, id) && inspectable(s) && availability(id, s, living).ok
  // A question about change waits for its time. One about other things looks for another, of a new kind if there is one.
  const last = newest(living, id)[0]
  if (open && typeof open.again === 'number' && id === key && last && living.t - last.t < open.again)
    return { why: open.again > HOUR ? 'Give it a day or so.' : 'Give it an hour or so.' }
  if (open?.again === 'elsewhere' && last) {
    const done = newest(living, id)
    const others = nearestOf(from, (s) => fit(s) && worthALook(living, key, s))
    const at = others.find((s) => !done.some((r) => r.taxon === s.taxon)) ?? others[0]
    if (at) return { at }
    if (key === 'shrub-fruit') return { why: 'No bush has anything ripe just now. Look again when summer is ending.' }
  } else if (about && fit(about)) return { at: about }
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
    if (!q) continue
    const at = g.curiosity?.asked?.[key]?.at,
      ways = stepsNow(living, key).filter((id) => offers(s, id))
    if (!ways.length) continue
    const answer = answerTo(living, key, at)
    if (answer.done || answer.resting || !worthALook(living, key, s)) continue
    // Once it is begun, whatever the book sends the child to can help with it too.
    if (at === s.id || q.near.includes(s.taxon) || (answer.next && isInvestigation(key))) return { key, ways }
  }
  return null
}
