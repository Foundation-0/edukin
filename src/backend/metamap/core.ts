// Port of MetaMap engine/core.ts and engine/project.ts (SPEC v0.4).
//
// Preserves full engine parity on all 5 original personas (790/790 skill levels,
// two-span accelerated senescence anchored to yearly-sampled personal peak,
// strandedNeeds diagnostic, per-channel consumed/wasted pools, cashed/locked/
// inadmissible SP, and opt-in broadcast influence).
//
// Pure functions, zero IO, deterministic.

import type { MetaMapSkillProgress } from '../types'
import {
  CHANNELS,
  SELF_REPORTABLE,
  type Channel,
  type DepthClass,
  type RawSenescenceRecord,
  type RawSkillRecord,
} from './catalog-types'
import type { MetaMapCatalog } from './catalog'

export const BAND_RANGES: Readonly<Record<DepthClass, readonly (readonly [number, number])[]>> = {
  D20: [[0, 1], [2, 4], [5, 9], [10, 14], [15, 17], [18, 19], [20, 20]],
  D40: [[0, 3], [4, 9], [10, 19], [20, 29], [30, 35], [36, 39], [40, 40]],
  D70: [[0, 6], [7, 17], [18, 34], [35, 52], [53, 62], [63, 69], [70, 70]],
  D100: [[0, 9], [10, 24], [25, 49], [50, 74], [75, 89], [90, 99], [100, 100]],
}
export const BAND_MULTIPLIERS: readonly number[] = [1, 3, 10, 35, 140, 700, 10000]

/** SPEC section 4 defaults (engine values), overridden per skill. */
export const DEFAULT_CAPS: readonly (readonly number[])[] = [
  [0.7, 0.55, 0.4, 0.0],
  [0.55, 0.4, 0.7, 0.1],
  [0.4, 0.3, 0.9, 0.3],
  [0.25, 0.2, 1.0, 0.55],
  [0.15, 0.1, 1.0, 0.8],
  [0.1, 0.05, 1.0, 0.95],
  [0.05, 0.0, 1.0, 1.0],
]

const EPS = 1e-9
export const DAY_MS = 86_400_000

export function bandForLevel(s: Pick<RawSkillRecord, 'depth'>, level: number): number {
  const ranges = BAND_RANGES[s.depth]
  for (let i = 0; i < ranges.length; i++) {
    const [lo, hi] = ranges[i]
    if (level >= lo && level <= hi) return i + 1
  }
  return 7
}

export function spPerLevel(s: Pick<RawSkillRecord, 'depth' | 'spPerLevel' | 'spBase'>, level: number): number {
  const b = bandForLevel(s, level)
  return s.spPerLevel[b - 1] ?? s.spBase * BAND_MULTIPLIERS[b - 1]
}

export function capsFor(s: Pick<RawSkillRecord, 'caps'>, band: number): Record<Channel, number> {
  const row = s.caps?.[band - 1] ?? DEFAULT_CAPS[band - 1]
  return { study: row[0], drill: row[1], application: row[2], consequence: row[3] }
}

/** Validator rule 14: a band whose caps sum below 1.0 can never be completed. */
export function bandIsReachable(s: Pick<RawSkillRecord, 'caps'>, band: number): boolean {
  const c = capsFor(s, band)
  return CHANNELS.reduce((a, ch) => a + c[ch], 0) >= 1 - EPS
}

/** Disuse rust: decays effective SP toward a floor on a half-life. Never removes SP. */
export function disuseFactor(s: Pick<RawSkillRecord, 'halfLife' | 'floor'>, daysSinceUse: number | null): number {
  if (s.halfLife == null || daysSinceUse === null) return 1
  const f = s.floor ?? 0
  return f + (1 - f) * Math.pow(0.5, daysSinceUse / s.halfLife)
}

/** SPEC section 13: pool(n) = pool x 0.55^(n-1), floored at 0.10. */
export const instanceDecay = (n: number): number => Math.max(0.1, Math.pow(0.55, n - 1))

/** Engine choice (project.ts): score/10 x 0.12 of earned SP is frozen per active negative edge. */
export const negativeDivertFraction = (score: number): number => (score / 10) * 0.12

/**
 * Two-span senescence ceiling fraction (ported verbatim from engine/core.ts:58-65).
 * Senescence caps achievable ceiling relative to personal peak; never removes earned SP.
 */
export function senescenceCeilingFraction(sen: RawSenescenceRecord | null | undefined, age: number): number {
  if (!sen || age <= sen.onset_age) return 1
  const accOnset = sen.accelerated_onset_age ?? Infinity
  const firstSpan = Math.max(0, Math.min(age, accOnset) - sen.onset_age)
  let loss = firstSpan * sen.annual_ceiling_loss
  if (age > accOnset) {
    loss += (age - accOnset) * (sen.accelerated_annual_ceiling_loss ?? sen.annual_ceiling_loss)
  }
  return Math.max(0, 1 - loss)
}

export interface Contribution {
  channel: Channel
  sp: number
  maxBand: number
}

export interface WalkResult {
  level: number
  spIntoCurrentLevel: number
  spForNextLevel: number
  consumed: Record<Channel, number>
  wasted: Record<Channel, number>
  stalledBy: 'exhausted' | 'cap' | 'ceiling'
}

const zeroChannels = (): Record<Channel, number> => ({ study: 0, drill: 0, application: 0, consequence: 0 })

/** Which channel the learner is short of when SP is stranded in the others (engine/project.ts:12-17). */
export function strandedNeed(s: Pick<RawSkillRecord, 'depth' | 'caps'>, w: WalkResult): string {
  const band = bandForLevel(s, w.level + 1)
  const caps = capsFor(s, band)
  const short = CHANNELS.filter((ch) => w.wasted[ch] < 1 && caps[ch] > 0)
  return short.length ? short.join(' or ') : 'coverage'
}

/**
 * Walk levels upward spending pooled SP (verbatim algorithm of engine walkLevels):
 * a level completes when its cost is met; no channel supplies more than
 * cap x cost to one level; a contribution with maxBand is unusable above it;
 * cheap channels are spent first.
 */
export function walkLevels(
  s: Pick<RawSkillRecord, 'depth' | 'spPerLevel' | 'spBase' | 'caps'>,
  contribs: readonly Contribution[],
  ceilingLevel: number,
): WalkResult {
  const pool: Record<Channel, { sp: number; maxBand: number }[]> = { study: [], drill: [], application: [], consequence: [] }
  for (const c of contribs) if (c.sp > 0) pool[c.channel].push({ sp: c.sp, maxBand: c.maxBand })
  for (const ch of CHANNELS) pool[ch].sort((a, b) => b.maxBand - a.maxBand)
  const consumed = zeroChannels()
  let level = 0
  let into = 0
  let stalled: WalkResult['stalledBy'] = 'exhausted'
  for (;;) {
    const next = level + 1
    if (next > ceilingLevel) {
      stalled = 'ceiling'
      break
    }
    const band = bandForLevel(s, next)
    const need = spPerLevel(s, next)
    const caps = capsFor(s, band)
    let got = 0
    const take = zeroChannels()
    for (const ch of CHANNELS) {
      if (got >= need) break
      let avail = 0
      for (const p of pool[ch]) if (p.maxBand >= band) avail += p.sp
      const t = Math.min(caps[ch] * need, avail, need - got)
      take[ch] = t
      got += t
    }
    if (got < need - EPS) {
      into = got
      let anyLeft = 0
      for (const ch of CHANNELS) for (const p of pool[ch]) anyLeft += p.sp
      stalled = anyLeft > need ? 'cap' : 'exhausted'
      for (const ch of CHANNELS) {
        drawDown(pool[ch], take[ch], band)
        consumed[ch] += take[ch]
      }
      break
    }
    for (const ch of CHANNELS) {
      drawDown(pool[ch], take[ch], band)
      consumed[ch] += take[ch]
    }
    level = next
    into = 0
  }
  const wasted = zeroChannels()
  for (const ch of CHANNELS) for (const p of pool[ch]) wasted[ch] += p.sp
  return { level, spIntoCurrentLevel: into, spForNextLevel: spPerLevel(s, level + 1), consumed, wasted, stalledBy: stalled }
}

function drawDown(items: { sp: number; maxBand: number }[], amount: number, band: number): void {
  let left = amount
  for (const it of items) {
    if (left <= EPS) break
    if (it.maxBand < band) continue
    const t = Math.min(it.sp, left)
    it.sp -= t
    left -= t
  }
  for (let i = items.length - 1; i >= 0; i--) if (items[i].sp <= EPS) items.splice(i, 1)
}

/**
 * Influence into a skill, Study channel only, saturating (engine formula; SPEC
 * fixes the properties but not the formula).
 */
export function influenceStudySp(
  target: Pick<RawSkillRecord, 'spBase'>,
  sources: readonly { score: number; sourceLevel: number; sourceMaxLevel: number }[],
): number {
  const headroom = target.spBase * 6
  let raw = 0
  for (const src of sources) {
    if (src.sourceLevel <= 0) continue
    raw += Math.pow(src.score / 10, 1.5) * (src.sourceLevel / Math.max(1, src.sourceMaxLevel)) * target.spBase * 4
  }
  return headroom * (1 - Math.exp(-raw / headroom))
}

// ------------------------------------------------------------------ ledger projection

export type MetaMapLedgerEvent =
  | { kind: 'evidence'; date: string; skill: string; channel: Channel; sp: number; maxBand?: number; label?: string; origin?: 'self' | 'attested' }
  | { kind: 'instance'; date: string; activity: string; tier: number; outcome: 'success' | 'failure'; label?: string }
  | { kind: 'breakthrough'; date: string; from: string; to: string; label?: string }
  | { kind: 'assay'; date: string; skill: string; band: number; passed: boolean }

export interface MetaMapSkillState {
  id: string
  level: number
  verifiedLevel: number
  provisionalLevels: number
  ceilingLevel: number
  ceilingBinding: boolean
  band: number
  effectiveSp: number
  rawSp: number
  decayFactor: number
  spIntoCurrentLevel: number
  spForNextLevel: number
  byChannel: Record<Channel, number>
  wasted: Record<Channel, number>
  lockedSp: number
  cashedSp: number
  strandedSp: number
  inadmissibleSp: number
  strandedNeeds: string | null
  stalledBy: WalkResult['stalledBy']
  unlocked: boolean
  blockedBy: { skill: string; level: number; have: number }[]
  lastUsedDays: number | null
}

export interface MetaMapPendingOutcome {
  activity: string
  tier: number
  dueDate: string
  poolSp: number
  daysRemaining: number
}

export interface MetaMapProjection {
  personaId?: string
  asOf: string
  ageYears?: number
  skills: Record<string, MetaMapSkillState>
  pending: MetaMapPendingOutcome[]
  totalLockedSp: number
  totalEffectiveSp: number
}

export interface ProjectOptions {
  /**
   * Include label-routed broadcast influence (SPEC section 5).
   * Defaults to false for exact locked parity with MetaMap engine/project.ts.
   */
  broadcast?: boolean
  /** Learner birth date (YYYY-MM-DD), enabling exact yearly-sampled peak senescence. */
  birthDate?: string
  /** Learner age in years at asOf (derived from birthDate when birthDate is provided). */
  ageYears?: number
  /** Optional persona identifier echoed into MetaMapProjection. */
  personaId?: string
  /** Fixpoint passes (engine uses 4). */
  passes?: number
}

export const daysBetween = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / DAY_MS
export const addDays = (d: string, n: number): string => new Date(Date.parse(d) + n * DAY_MS).toISOString().slice(0, 10)

export function toMetaMapSkillProgress(st: MetaMapSkillState): MetaMapSkillProgress {
  return {
    level: st.level,
    verifiedLevel: st.verifiedLevel,
    provisionalLevels: st.provisionalLevels,
    ceilingLevel: st.ceilingLevel,
    ceilingBinding: st.ceilingBinding,
    band: st.band,
    effectiveSp: st.effectiveSp,
    rawSp: st.rawSp,
    lockedSp: st.lockedSp,
    cashedSp: st.cashedSp,
    strandedSp: st.strandedSp,
    inadmissibleSp: st.inadmissibleSp,
    strandedNeeds: st.strandedNeeds,
    byChannel: { ...st.byChannel },
    wastedByChannel: { ...st.wasted },
  }
}

/**
 * Project a MetaMap ledger to skill states as of a date. Exact port of engine
 * project(): provenance-binding admission, activity instances with verification
 * lag and instance decay, failure Locked SP, breakthroughs, assay-verified vs
 * provisional levels, yearly-sampled senescence ceiling, and 4-pass fixpoint.
 */
export function projectLedger(
  cat: MetaMapCatalog,
  ledger: readonly MetaMapLedgerEvent[],
  asOf: string,
  opts: ProjectOptions = {},
): MetaMapProjection {
  const effectiveBirthDate =
    opts.birthDate ??
    (opts.ageYears !== undefined
      ? new Date(Date.parse(asOf) - opts.ageYears * 365.25 * DAY_MS).toISOString().slice(0, 10)
      : undefined)
  const age =
    opts.birthDate !== undefined
      ? daysBetween(opts.birthDate, asOf) / 365.25
      : opts.ageYears

  const contribs: Record<string, Contribution[]> = {}
  const lastUse: Record<string, string> = {}
  const lockedRaw: Record<string, number> = {}
  const inadmissible: Record<string, number> = {}
  const pending: MetaMapPendingOutcome[] = []
  const brokeThrough = new Set<string>()
  const assayed: Record<string, number> = {}
  const instanceCount: Record<string, number> = {}
  const push = (skill: string, c: Contribution, date: string): void => {
    ;(contribs[skill] ??= []).push(c)
    if (!lastUse[skill] || date > lastUse[skill]) lastUse[skill] = date
  }

  for (const e of [...ledger].sort((a, b) => a.date.localeCompare(b.date))) {
    if (e.date > asOf) continue
    if (e.kind === 'breakthrough') {
      brokeThrough.add(`${e.from}->${e.to}`)
      continue
    }
    if (e.kind === 'assay') {
      if (e.passed) assayed[e.skill] = Math.max(assayed[e.skill] ?? 0, e.band)
      continue
    }
    if (e.kind === 'evidence') {
      if (!cat.skillById.has(e.skill)) continue
      if ((e.origin ?? 'self') !== 'attested' && !SELF_REPORTABLE[e.channel]) {
        inadmissible[e.skill] = (inadmissible[e.skill] ?? 0) + e.sp
        continue
      }
      push(e.skill, { channel: e.channel, sp: e.sp, maxBand: e.maxBand ?? 7 }, e.date)
      continue
    }
    const tier = cat.activityById.get(e.activity)?.tiers.find((t) => t.tier === e.tier)
    if (!tier) continue
    const key = `${e.activity}:${e.tier}`
    const n = (instanceCount[key] = (instanceCount[key] ?? 0) + 1)
    const scale = instanceDecay(n)
    if (e.outcome === 'failure') {
      for (const [skill, share] of tier.contribution)
        lockedRaw[skill] = (lockedRaw[skill] ?? 0) + tier.failLocked * (share / 100) * scale
      continue
    }
    const due = addDays(e.date, tier.lag)
    if (due > asOf) {
      pending.push({
        activity: e.activity,
        tier: e.tier,
        dueDate: due,
        poolSp: Math.round(tier.pool * scale),
        daysRemaining: Math.ceil(daysBetween(asOf, due)),
      })
      continue
    }
    for (const [skill, , sp] of tier.contribution)
      if (cat.skillById.has(skill)) push(skill, { channel: 'consequence', sp: sp * scale, maxBand: tier.bandCeiling }, e.date)
  }

  // Running peak of the uncapped level, sampled yearly from age 8 to asOf (engine/project.ts:91-113).
  const peakCache: Record<string, number> = {}
  const peakLevel = (id: string, s: RawSkillRecord): number => {
    if (peakCache[id] !== undefined) return peakCache[id]
    const own = contribs[id] ?? []
    if (!own.length) return (peakCache[id] = 0)
    if (!effectiveBirthDate) {
      return (peakCache[id] = walkLevels(s, own, s.max).level)
    }
    let peak = 0
    const start = Date.parse(effectiveBirthDate) + 8 * 365.25 * DAY_MS
    const end = Date.parse(asOf)
    for (let t = start; t <= end; t += 365.25 * DAY_MS) {
      const at = new Date(t).toISOString().slice(0, 10)
      let last: string | null = null
      const cs: Contribution[] = []
      for (const e of ledger) {
        if (e.date > at) continue
        if (e.kind === 'evidence' && e.skill === id && (e.origin ?? 'self') !== 'attested' && !SELF_REPORTABLE[e.channel]) continue
        if (e.kind === 'evidence' && e.skill === id) {
          cs.push({ channel: e.channel, sp: e.sp, maxBand: e.maxBand ?? 7 })
          last = e.date
        }
      }
      if (!cs.length) continue
      const f = disuseFactor(s, daysBetween(last!, at))
      const w = walkLevels(
        s,
        cs.map((c) => ({ ...c, sp: c.sp * f })),
        s.max,
      )
      if (w.level > peak) peak = w.level
    }
    return (peakCache[id] = peak)
  }

  const useBroadcast = opts.broadcast ?? false
  let levels: Record<string, number> = {}
  let state: Record<string, MetaMapSkillState> = {}
  const passes = opts.passes ?? 4
  for (let pass = 0; pass < passes; pass++) {
    const next: Record<string, MetaMapSkillState> = {}
    for (const s of cat.skills) {
      const id = s.id
      const own = contribs[id] ?? []
      const lu = lastUse[id] ? daysBetween(lastUse[id], asOf) : null
      const dFactor = disuseFactor(s, lu)
      const scaled: Contribution[] = own.map((c) => ({ ...c, sp: c.sp * dFactor }))
      const sources = cat
        .influenceInto(id, useBroadcast)
        .map((e) => ({ score: e.score, sourceLevel: levels[e.from] ?? 0, sourceMaxLevel: cat.skillById.get(e.from)?.max ?? 100 }))
        .filter((x) => x.sourceLevel > 0)
      const infl = influenceStudySp(s, sources)
      if (infl > 0) scaled.push({ channel: 'study', sp: infl, maxBand: 7 })

      let divert = 0
      const negIn = cat.negativeInto.get(id) ?? []
      for (const ne of negIn) {
        const srcLvl = levels[ne.from] ?? 0
        if (srcLvl <= 0) continue
        const src = cat.skillById.get(ne.from)
        if (ne.fromBandMin && src && bandForLevel(src, srcLvl) < ne.fromBandMin) continue
        if (brokeThrough.has(`${ne.from}->${ne.to}`)) continue
        divert += negativeDivertFraction(ne.score)
      }
      divert = Math.min(divert, 0.45)
      let frozen = 0
      if (divert > 0)
        for (const c of scaled) {
          const f = c.sp * divert
          c.sp -= f
          frozen += f
        }
      const broken = negIn.filter((ne) => brokeThrough.has(`${ne.from}->${ne.to}`))
      let cashed = 0
      if (broken.length) cashed = (lockedRaw[id] ?? 0) * (broken.length / Math.max(1, negIn.length)) * 1.5
      const locked = frozen + (lockedRaw[id] ?? 0) - cashed / 1.5
      if (cashed > 0) scaled.push({ channel: 'application', sp: cashed, maxBand: 7 })

      const senFrac = age !== undefined ? senescenceCeilingFraction(s.senescence, age) : 1
      const ceilingLevel = senFrac >= 1 ? s.max : Math.max(1, Math.floor(peakLevel(id, s) * senFrac))

      const w = walkLevels(s, scaled, ceilingLevel)
      const topAssayed = assayed[id] ?? 0
      const ranges = BAND_RANGES[s.depth]
      const verifiedLevel = topAssayed >= 1 ? Math.min(w.level, ranges[Math.min(6, topAssayed) - 1][1]) : 0
      const blockedBy = (cat.gatesFor.get(id) ?? [])
        .flatMap((g) => g.requires)
        .map(([skill, level]) => ({ skill, level, have: levels[skill] ?? 0 }))
        .filter((r) => r.have < r.level)
      next[id] = {
        id,
        level: w.level,
        verifiedLevel,
        provisionalLevels: w.level - verifiedLevel,
        ceilingLevel,
        ceilingBinding: w.stalledBy === 'ceiling',
        band: bandForLevel(s, w.level),
        effectiveSp: scaled.reduce((a, c) => a + c.sp, 0),
        rawSp: own.reduce((a, c) => a + c.sp, 0),
        decayFactor: dFactor,
        spIntoCurrentLevel: w.spIntoCurrentLevel,
        spForNextLevel: w.spForNextLevel,
        byChannel: w.consumed,
        wasted: w.wasted,
        lockedSp: Math.max(0, locked),
        cashedSp: cashed,
        strandedSp: CHANNELS.reduce((a, ch) => a + w.wasted[ch], 0),
        inadmissibleSp: inadmissible[id] ?? 0,
        strandedNeeds: w.stalledBy === 'cap' ? strandedNeed(s, w) : null,
        stalledBy: w.stalledBy,
        unlocked: blockedBy.length === 0,
        blockedBy,
        lastUsedDays: lu === null ? null : Math.round(lu),
      }
    }
    levels = Object.fromEntries(Object.entries(next).map(([k, v]) => [k, v.level]))
    state = next
  }
  return {
    personaId: opts.personaId,
    asOf,
    ageYears: age !== undefined ? +age.toFixed(1) : undefined,
    skills: state,
    pending,
    totalLockedSp: Object.values(state).reduce((a, s) => a + s.lockedSp, 0),
    totalEffectiveSp: Object.values(state).reduce((a, s) => a + s.effectiveSp, 0),
  }
}
