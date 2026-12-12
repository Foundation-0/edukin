// Lossless MetaMap JSON ingestion.
//
// loadMetaMapBundle takes the raw MetaMap v0.4 authored files (skills-*.json,
// substrate-skills.json, edges-*.json, substrate-edges.json, activities-*.json)
// as parsed JSON keyed by file name, enforces the validate.py rules and the
// engine/verify-contract.ts shape guards, and normalises them into the same
// RawCatalogData the built-in catalog uses. Every original record is kept
// untouched in `sources` for traceback. No filesystem access: callers read the
// files and pass the parsed objects, so this runs in a browser or in Node.

import type { GraphBundle } from '../types'
import {
  METAMAP_LENSES,
  METAMAP_ROOTS,
  type MetaMapLens,
  type RawActivityRecord,
  type RawCatalogData,
  type RawSkillRecord,
} from './catalog-types'
import { MetaMapCatalog, type ToUnifiedGraphOptions } from './catalog'
import { BAND_MULTIPLIERS, BAND_RANGES } from './core'

export type Severity = 'error' | 'warning' | 'note'
export interface ValidationIssue {
  severity: Severity
  /** validate.py rule id (e.g. bands.count, reachability) or contract.* for verify-contract guards. */
  rule: string
  message: string
}
export interface ValidationReport {
  ok: boolean
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  notes: ValidationIssue[]
}

export interface MetaMapBundleResult {
  data: RawCatalogData
  catalog: MetaMapCatalog
  /** Upgraded UnifiedConceptGraph bundle ready for UnifiedConceptGraph.fromBundle(...). */
  graphBundle: GraphBundle
  report: ValidationReport
  /** Untouched original records by id, for lossless traceback. */
  sources: {
    skills: Record<string, { file: string; record: unknown }>
    activities: Record<string, { file: string; record: unknown }>
    stubs: Record<string, unknown>
    meta: Record<string, unknown>
  }
}

export interface LoadOptions extends ToUnifiedGraphOptions {
  /** Clip prose fields to the built-in catalog's lengths (default true). False keeps full text. */
  clipText?: boolean
  /** Throw when the report has errors (default false). */
  strict?: boolean
}

const LABEL_LENS: Record<string, MetaMapLens> = {
  Cognitive: 'cognitive',
  Mathematical: 'mathematical',
  Natural: 'natural',
  Physical: 'physical',
  Engineering: 'engineering',
  Digital: 'digital',
  Economic: 'economic',
  Social: 'social',
  Creative: 'creative',
  Civic: 'practical-civic',
  Practical: 'practical-civic',
  Self: 'self',
}

const RESERVED_ACTIVITY_IDS = new Set(['any_assay_event'])

/** Words in an instance definition that imply a substrate the vector often omits (validate.py SUBSTRATE_TELLS). */
export const SUBSTRATE_TELLS: Readonly<Record<string, readonly string[]>> = {
  fine_motor_dexterity: ['solder', 'crimp', 'screw', 'assembl', 'suture', 'stitch', 'sew', 'fingering', 'knife', 'needle', 'wire', 'precision', 'hand-tool'],
  attention: [
    'sustained attention', 'sustained focus', 'sustained concentration', 'continuous attention',
    'continuously monitor', 'continuously observ', 'uninterrupted attention', 'uninterrupted focus',
    'for hours', 'hours at a stretch', 'vigilance',
  ],
  memory: ['from memory', 'memoris', 'memoriz', 'recall', 'repertoire'],
  emotional_recognition: ['attest', 'felt understood', 'counterparty', 'mediate', 'mediation', 'mediator', 'mediating'],
  reading_comprehension: ['primary source', 'literature', 'refereed', 'publication'],
}

/** Same clipping as the generator that produced catalog-data.ts. */
export function clipProse(s: unknown, n: number): string {
  const t = String(s ?? '').replace(/\u2026/g, '...').split(/\s+/).filter(Boolean).join(' ')
  return t.length <= n ? t : t.slice(0, Math.max(0, n - 3)).trimEnd() + '...'
}

type Json = Record<string, any>

function isObj(x: unknown): x is Json {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

/**
 * Load, validate and normalise a MetaMap bundle.
 * @param files parsed JSON keyed by file name (base name or path; only the base name is used).
 */
export function loadMetaMapBundle(files: Record<string, unknown>, opts: LoadOptions = {}): MetaMapBundleResult {
  const clip = opts.clipText ?? true
  const text = (s: unknown, n: number): string => (clip ? clipProse(s, n) : String(s ?? ''))
  const issues: ValidationIssue[] = []
  const err = (rule: string, message: string): void => void issues.push({ severity: 'error', rule, message })
  const warn = (rule: string, message: string): void => void issues.push({ severity: 'warning', rule, message })
  const note = (rule: string, message: string): void => void issues.push({ severity: 'note', rule, message })

  const rawSkills = new Map<string, { file: string; s: Json; lens: MetaMapLens; substrate: boolean }>()
  const stubs: Record<string, unknown> = {}
  const rawActs = new Map<string, { file: string; a: Json; cluster: string }>()
  const edges = { gates: [] as Json[], band_gates: [] as Json[], influence_targeted: [] as Json[], influence_broadcast: [] as Json[], influence_negative: [] as Json[] }
  const meta: Record<string, unknown> = {}
  let defaultCaps: number[][] | null = null

  const names = Object.keys(files).sort((a, b) => baseName(a).localeCompare(baseName(b)))
  // validate.py loads skills-*.json before substrate-skills.json; keep that order for duplicate resolution.
  for (const key of names) {
    const file = baseName(key)
    const d = files[key]
    if (!isObj(d)) {
      err('load.shape', `${file}: not a JSON object`)
      continue
    }
    if (isObj(d._meta)) meta[file] = d._meta
    const isSubstrate = file === 'substrate-skills.json'
    if (Array.isArray(d.skills)) {
      if (isSubstrate && isObj(d._meta?.default_channel_caps)) {
        const m = d._meta.default_channel_caps
        defaultCaps = [1, 2, 3, 4, 5, 6, 7].map((b) => ['study', 'drill', 'application', 'consequence'].map((c) => Number(m[String(b)]?.[c] ?? 0)))
      }
      const fileLens = /^skills-(.+)\.json$/.exec(file)?.[1]
      for (const s of d.skills) {
        if (!isObj(s) || typeof s.id !== 'string') {
          err('load.skill', `${file}: skill without id`)
          continue
        }
        const primary = String(s.labels?.primary ?? '')
        let lens: MetaMapLens | undefined
        if (!isSubstrate && fileLens && (METAMAP_LENSES as readonly string[]).includes(fileLens)) lens = fileLens as MetaMapLens
        else lens = LABEL_LENS[primary]
        if (!lens) {
          err('load.lens', `${s.id}: cannot resolve lens from file ${file} or primary label '${primary}'`)
          continue
        }
        if (rawSkills.has(s.id)) warn('duplicate.skill', `${s.id} defined in both ${rawSkills.get(s.id)!.file} and ${file}; using ${file}`)
        rawSkills.set(s.id, { file, s, lens, substrate: isSubstrate })
      }
      for (const st of d.referenced_stubs ?? []) if (isObj(st) && typeof st.id === 'string' && !(st.id in stubs)) stubs[st.id] = st
    }
    if (Array.isArray(d.activities)) {
      const cluster = /^activities-(.+)\.json$/.exec(file)?.[1] ?? file.replace(/\.json$/, '')
      for (const a of d.activities) {
        if (!isObj(a) || typeof a.id !== 'string') {
          err('load.activity', `${file}: activity without id`)
          continue
        }
        rawActs.set(a.id, { file, a, cluster })
      }
    }
    for (const k of Object.keys(edges) as (keyof typeof edges)[]) if (Array.isArray(d[k])) edges[k].push(...d[k].filter(isObj))
  }

  // ------------------------------------------------------------ validate.py rules on raw records
  const skillMap = new Map([...rawSkills].map(([id, v]) => [id, v.s]))
  for (const [sid, s] of skillMap) {
    const bands: Json[] = Array.isArray(s.bands) ? s.bands : []
    if (bands.length !== 7) {
      err('bands.count', `${sid}: ${bands.length} bands, expected 7`)
      continue
    }
    const ranges = bands.map((b) => (Array.isArray(b.levels) ? [Number(b.levels[0]), Number(b.levels[1])] : [NaN, NaN]))
    if (ranges[0][0] !== 0) err('bands.start', `${sid}: first band starts at ${ranges[0][0]}, expected 0`)
    for (let i = 0; i < 6; i++)
      if (ranges[i][1] + 1 !== ranges[i + 1][0]) err('bands.contiguity', `${sid}: gap or overlap between band ${i + 1} and band ${i + 2}`)
    if (ranges[6][1] !== s.max_known_level) err('bands.max', `${sid}: last band ends at ${ranges[6][1]}, max_known_level is ${s.max_known_level}`)
    const table = (BAND_RANGES as Record<string, readonly (readonly [number, number])[]>)[s.depth_class]
    if (!table) err('bands.depth_class', `${sid}: unknown depth_class ${s.depth_class}`)
    else if (ranges.some((r, i) => r[0] !== table[i][0] || r[1] !== table[i][1])) err('bands.depth_class', `${sid}: band ranges do not match ${s.depth_class} table`)
    const base = s.sp_base ?? 100
    bands.forEach((b, i) => {
      const idx = b.band_index ?? i + 1
      const expected = base * BAND_MULTIPLIERS[idx - 1]
      if (b.sp_per_level !== expected) err('bands.cost', `${sid} band ${idx}: sp_per_level ${b.sp_per_level}, expected ${expected}`)
    })
    const floors = bands.map((b) => b.min_elapsed_days).filter((f): f is number => typeof f === 'number')
    if (floors.some((f, i) => i < floors.length - 1 && f > floors[i + 1])) err('time_floors.monotonic', `${sid}: min_elapsed_days not monotonic`)
    const ov = s.channel_cap_override
    if (isObj(ov)) {
      for (const [k, v] of Object.entries(ov)) {
        if (k === 'reason' || k === 'note' || !isObj(v)) continue
        for (const [ch, val] of Object.entries(v))
          if (!(typeof val === 'number' && val >= 0 && val <= 1)) err('caps.range', `${sid} band ${k} ${ch}: ${String(val)} outside [0,1]`)
      }
      const covered = Object.keys(ov).filter((k) => /^\d+$/.test(k))
      if (covered.length && covered.sort().join() !== '1,2,3,4,5,6,7') err('caps.coverage', `${sid}: channel_cap_override covers bands ${covered.join(',')}, expected all 7`)
      for (let bi = 1; bi <= 7; bi++) {
        const band = ov[String(bi)]
        if (!isObj(band)) continue
        const total = ['study', 'drill', 'application', 'consequence'].reduce((a, c) => a + Number(band[c] ?? 0), 0)
        if (total < 1 - 1e-9) err('caps.sum', `${sid} band ${bi}: channel caps sum to ${total.toFixed(2)}; no evidence mix can complete a level in this band`)
      }
    }
    const risk = isObj(s.risk) ? s.risk : {}
    const rc = risk.risk_class ?? 'none'
    if (rc === 'moderate' || rc === 'high') {
      if (risk.age_cap_curve == null && !(Array.isArray(risk.hazards) && risk.hazards.length)) err('risk.cap', `${sid}: risk_class '${rc}' with no age_cap_curve and no hazards listed`)
      if (!('supervisor_liftable' in risk)) warn('risk.liftable', `${sid}: risk_class '${rc}' without supervisor_liftable set`)
    }
    if (isObj(s.overuse) && !('drill_rate_limit_min_per_day' in s.overuse)) err('risk.overuse', `${sid}: overuse block without a drill rate limit`)
    if (s.evidence_topology === 'derived' && !s.derived_contribution_ledger) warn('topology.ledger', `${sid}: evidence_topology 'derived' but no derived_contribution_ledger`)
  }
  let missingProv = 0
  for (const s of skillMap.values()) for (const b of s.bands ?? []) for (const ev of b.evidence ?? []) if (!ev.provenance_required) missingProv++
  if (missingProv) warn('provenance', `${missingProv} evidence item(s) without provenance_required`)

  for (const [aid, { a }] of rawActs) {
    const tiers: Json[] = Array.isArray(a.tiers) ? a.tiers : []
    for (const t of tiers) {
      const contrib: Json[] = t.contribution ?? []
      const share = contrib.reduce((x, c) => x + Number(c.share), 0)
      if (share !== 100) err('contrib.share', `${aid} T${t.tier}: shares sum to ${share}, expected 100`)
      const sp = contrib.reduce((x, c) => x + Number(c.sp), 0)
      if (sp !== t.pool_sp) err('contrib.sp', `${aid} T${t.tier}: SP sums to ${sp}, pool is ${t.pool_sp}`)
    }
    const nums = tiers.map((t) => Number(t.tier))
    if (nums.some((n, i) => i > 0 && n < nums[i - 1])) err('tiers.order', `${aid}: tiers not in ascending order: ${nums.join(',')}`)
    if (nums.length && nums.some((n, i) => n !== nums[0] + i)) err('tiers.contiguity', `${aid}: tier numbers not contiguous: ${nums.join(',')}`)
    for (const t of tiers) if (Number(t.tier) > nums[0] && !(Array.isArray(t.activity_gate) && t.activity_gate.length)) warn('tiers.gate', `${aid} T${t.tier}: no activity_gate to the preceding tier`)
  }

  // Rule 4: orphans
  const known = new Set<string>([...skillMap.keys(), ...Object.keys(stubs)])
  const refs = new Set<string>()
  const actRefs = new Set<string>()
  for (const g of [...edges.gates, ...edges.band_gates]) {
    refs.add(g.target)
    for (const x of g.requires ?? []) refs.add(x.skill)
  }
  for (const e of [...edges.influence_targeted, ...edges.influence_negative]) {
    refs.add(e.from)
    refs.add(e.to)
  }
  for (const e of edges.influence_broadcast) refs.add(e.from)
  for (const { a } of rawActs.values())
    for (const t of a.tiers ?? []) {
      for (const c of t.contribution ?? []) refs.add(c.skill)
      for (const x of t.gate ?? []) refs.add(x.skill)
      for (const ag of t.activity_gate ?? []) actRefs.add(ag.activity)
    }
  for (const s of skillMap.values()) {
    for (const item of s.derived_contribution_ledger?.inbound ?? []) actRefs.add(item.activity)
    for (const b of s.bands ?? []) for (const bg of b.band_gate ?? []) refs.add(bg.skill)
  }
  for (const m of [...refs].filter((r) => !known.has(r)).sort()) err('orphan.skill', `unresolved skill reference: ${m}`)
  for (const m of [...actRefs].filter((r) => !rawActs.has(r) && !RESERVED_ACTIVITY_IDS.has(r)).sort()) warn('orphan.activity', `unresolved activity reference: ${m}`)
  // stubs that resolve to nothing authored are recorded so a partial bundle is visible
  for (const id of Object.keys(stubs).sort()) if (!skillMap.has(id)) note('stub.unresolved', `${id} is referenced as a stub but not authored in this bundle`)

  // Rule 8: influence
  const scores = new Map<string, number>()
  for (const e of [...edges.influence_targeted, ...edges.influence_broadcast, ...edges.influence_negative]) {
    const sc = e.score
    if (!(Number.isInteger(sc) && sc >= 1 && sc <= 10)) err('influence.score', `${e.from} -> ${e.to}: score ${String(sc)} outside 1..10`)
    if (e.from === e.to) err('influence.self', `self-edge on ${e.from}`)
  }
  for (const e of edges.influence_targeted) scores.set(`${e.from}\u0000${e.to}`, e.score)
  const seenPairs = new Set<string>()
  for (const [k, s] of scores) {
    const [a, b] = k.split('\u0000')
    const rev = `${b}\u0000${a}`
    if (scores.has(rev) && !seenPairs.has(rev)) {
      seenPairs.add(k)
      if (scores.get(rev) === s) warn('influence.symmetry', `${a} <-> ${b} both scored ${s}. Influence is asymmetric; verify this is deliberate.`)
    }
  }

  // Rule 5: gate reachability from the roots (fixpoint)
  const gateReqs = new Map<string, Json[]>()
  for (const g of edges.gates) gateReqs.set(g.target, [...(gateReqs.get(g.target) ?? []), ...(g.requires ?? [])])
  const reachable = new Set<string>(METAMAP_ROOTS.filter((r) => known.has(r)))
  for (const sid of Object.keys(stubs)) if (!gateReqs.has(sid)) reachable.add(sid)
  for (let changed = true; changed; ) {
    changed = false
    for (const sid of [...known].sort()) {
      if (reachable.has(sid)) continue
      const reqs = gateReqs.get(sid)
      if (!reqs || reqs.every((x) => reachable.has(x.skill))) {
        reachable.add(sid)
        changed = true
      }
    }
  }
  for (const sid of [...known].filter((x) => !reachable.has(x)).sort())
    err('reachability', `${sid} is not reachable from the roots. Requires: ${(gateReqs.get(sid) ?? []).map((x) => x.skill).join(', ')}`)
  for (const [aid, { a }] of rawActs) {
    const entry = (a.tiers ?? [])[0]
    if (!entry) continue
    for (const req of entry.gate ?? []) if (!reachable.has(req.skill)) err('reachability.activity', `${aid} T${entry.tier} gates on unreachable skill ${req.skill}`)
  }

  // Rule 6: substrate omission (warning, word-boundary match)
  for (const [aid, { a }] of rawActs)
    for (const t of a.tiers ?? []) {
      const body = `${t.instance_definition ?? ''} ${t.name ?? ''}`.toLowerCase()
      const present = new Set((t.contribution ?? []).map((c: Json) => c.skill))
      for (const [sub, tells] of Object.entries(SUBSTRATE_TELLS)) {
        if (present.has(sub)) continue
        const hits = tells.filter((w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(body))
        if (hits.length) warn('substrate.omission', `${aid} T${t.tier}: instance definition mentions [${hits.join(', ')}] but vector omits ${sub}`)
      }
    }

  // ------------------------------------------------------------ normalise
  const skillsOut: RawSkillRecord[] = []
  const order = [...rawSkills.values()].sort((x, y) => fileRank(x.file) - fileRank(y.file) || x.file.localeCompare(y.file))
  for (const { s, lens, substrate } of order) {
    if (!Array.isArray(s.bands) || s.bands.length !== 7) continue
    const bands = [...s.bands].sort((a: Json, b: Json) => a.band_index - b.band_index)
    const disuse = s.decay?.disuse ?? {}
    const sen = s.decay?.senescence
    const ov = s.channel_cap_override
    skillsOut.push({
      id: s.id,
      name: s.name,
      lens,
      substrate,
      primary: s.labels?.primary ?? '',
      hidden: s.labels?.hidden ?? [],
      depth: s.depth_class,
      max: s.max_known_level,
      root: !!s.root,
      spBase: s.sp_base,
      topology: s.evidence_topology ?? 'direct',
      decayClass: disuse.class ?? undefined,
      halfLife: disuse.half_life_days ?? null,
      floor: disuse.retention_floor ?? null,
      senescence: sen
        ? (Object.fromEntries(
            [
              'onset_age',
              'annual_ceiling_loss',
              'accelerated_onset_age',
              'accelerated_annual_ceiling_loss',
              'recoverable',
              'rust_applies',
            ]
              .filter((k) => k in sen)
              .map((k) => [k, sen[k]]),
          ) as any)
        : null,
      ageBand: s.advisory_age_band ?? null,
      risk: s.risk?.risk_class ?? 'none',
      spPerLevel: bands.map((b: Json) => b.sp_per_level),
      minElapsed: bands.map((b: Json) => b.min_elapsed_days ?? 0),
      caps: isObj(ov)
        ? [1, 2, 3, 4, 5, 6, 7].map((b) => {
            const o = ov[String(b)]
            return isObj(o) ? [o.study, o.drill, o.application, o.consequence] : null
          })
        : null,
      bandDefs: bands.map((b: Json) => text(b.definition, 96)),
    })
  }
  // fixed edge-file order matches the generator: edges-*.json sorted, then substrate-edges.json
  const activitiesOut: RawActivityRecord[] = [...rawActs.values()]
    .sort((x, y) => x.file.localeCompare(y.file))
    .map(({ a, cluster }) => ({
      id: a.id,
      name: a.name,
      cluster,
      lens: LABEL_LENS[a.labels?.primary] ?? 'practical-civic',
      primary: a.labels?.primary ?? '',
      hidden: a.labels?.hidden ?? [],
      tierRange: a.tier_range ?? [],
      risk: a.risk?.risk_class ?? 'none',
      ageCap: a.risk?.age_cap_curve ?? null,
      tiers: (a.tiers ?? []).map((t: Json) => ({
        tier: t.tier,
        name: text(t.name, 80),
        gate: (t.gate ?? []).map((g: Json) => [g.skill, g.level] as [string, number]),
        activityGate: (t.activity_gate ?? []).map((g: Json) => [g.activity, g.tier] as [string, number]),
        pool: t.pool_sp,
        lag: t.verification_lag_days,
        bandCeiling: t.band_ceiling,
        failLocked: t.failure_locked_sp,
        minElapsed: t.min_elapsed_days ?? 0,
        contribution: (t.contribution ?? []).map((c: Json) => [c.skill, c.share, c.sp] as [string, number, number]),
        instance: text(t.instance_definition, 140),
      })),
    }))

  const data: RawCatalogData = {
    schemaVersion: '0.4.0',
    defaultCaps: defaultCaps ?? [
      [0.7, 0.55, 0.4, 0.0], [0.55, 0.4, 0.7, 0.1], [0.4, 0.3, 0.9, 0.3], [0.25, 0.2, 1.0, 0.55],
      [0.15, 0.1, 1.0, 0.8], [0.1, 0.05, 1.0, 0.95], [0.05, 0.0, 1.0, 1.0],
    ],
    skills: skillsOut,
    gates: edges.gates.map((g) => [g.target, g.target_level ?? 0, (g.requires ?? []).map((r: Json) => [r.skill, r.level])]),
    bandGates: edges.band_gates.map((g) => [g.target, g.band_index, (g.requires ?? []).map((r: Json) => [r.skill, r.level])]),
    influence: edges.influence_targeted.map((e) => [e.from, e.to, e.score]),
    broadcast: edges.influence_broadcast.map((e) => [e.from, e.to, e.score]),
    negative: edges.influence_negative.map((e) => [e.from, e.to, e.score, text(e.mechanism, 120), text(e.breakthrough, 110), e.from_band_min ?? 0]),
    activities: activitiesOut,
  }
  for (const c of verifyCatalogContract(data)) issues.push(c)

  const report: ValidationReport = {
    ok: !issues.some((i) => i.severity === 'error'),
    errors: issues.filter((i) => i.severity === 'error'),
    warnings: issues.filter((i) => i.severity === 'warning'),
    notes: issues.filter((i) => i.severity === 'note'),
  }
  if (opts.strict && !report.ok) throw new Error(`MetaMap bundle failed validation: ${report.errors.map((e) => `[${e.rule}] ${e.message}`).join('; ')}`)
  const catalog = new MetaMapCatalog(data)
  return {
    data,
    catalog,
    graphBundle: catalog.toUnifiedGraphBundle(opts),
    report,
    sources: {
      skills: Object.fromEntries([...rawSkills].map(([id, v]) => [id, { file: v.file, record: v.s }])),
      activities: Object.fromEntries([...rawActs].map(([id, v]) => [id, { file: v.file, record: v.a }])),
      stubs,
      meta,
    },
  }
}

/**
 * engine/verify-contract.ts shape guards, applied to normalised data:
 * 7 bands, 7x4 caps, caps sum >= 1, contributions name real skills,
 * activity gates resolve.
 */
export function verifyCatalogContract(data: RawCatalogData): ValidationIssue[] {
  const out: ValidationIssue[] = []
  const e = (rule: string, message: string): void => void out.push({ severity: 'error', rule, message })
  const ids = new Set(data.skills.map((s) => s.id))
  const acts = new Set(data.activities.map((a) => a.id))
  if (data.defaultCaps.length !== 7 || data.defaultCaps.some((r) => r.length !== 4)) e('contract.default_caps', 'default caps must be 7 x 4')
  for (const s of data.skills) {
    if (s.spPerLevel.length !== 7 || s.bandDefs.length !== 7) e('contract.bands', `${s.id}: expected 7 bands`)
    for (let b = 0; b < 7; b++) {
      const row = s.caps?.[b] ?? data.defaultCaps[b]
      if (!row || row.length !== 4) e('contract.caps_shape', `${s.id} band ${b + 1}: caps must have 4 channels`)
      else if (row.reduce((a, x) => a + x, 0) < 1 - 1e-9) e('contract.caps_sum', `${s.id} band ${b + 1}: caps sum below 1.0`)
    }
  }
  for (const a of data.activities)
    for (const t of a.tiers) {
      for (const [skill] of t.contribution) if (!ids.has(skill)) e('contract.contribution', `${a.id} T${t.tier}: contribution names unknown skill ${skill}`)
      for (const [skill] of t.gate) if (!ids.has(skill)) e('contract.gate', `${a.id} T${t.tier}: gate names unknown skill ${skill}`)
      for (const [act] of t.activityGate) if (!acts.has(act)) e('contract.activity_gate', `${a.id} T${t.tier}: activity gate names unknown activity ${act}`)
    }
  return out
}

/**
 * Re-emit normalised data as MetaMap-shaped raw files (one bundle), so
 * loadMetaMapBundle(catalogToRawBundle(d)) reproduces d. Prose is whatever d holds.
 */
export function catalogToRawBundle(data: RawCatalogData): Record<string, unknown> {
  const files: Record<string, Json> = {}
  const capsObj = (rows: number[][]): Json =>
    Object.fromEntries(rows.map((r, i) => [String(i + 1), { study: r[0], drill: r[1], application: r[2], consequence: r[3] }]))
  const skillJson = (s: RawSkillRecord): Json => ({
    id: s.id,
    name: s.name,
    depth_class: s.depth,
    max_known_level: s.max,
    root: s.root,
    sp_base: s.spBase,
    labels: { primary: s.primary, hidden: s.hidden },
    evidence_topology: s.topology,
    decay: {
      ...(s.halfLife != null
        ? {
            disuse: {
              ...(s.decayClass ? { class: s.decayClass } : {}),
              half_life_days: s.halfLife,
              retention_floor: s.floor,
            },
          }
        : {}),
      ...(s.senescence ? { senescence: s.senescence } : {}),
    },
    ...(s.ageBand ? { advisory_age_band: s.ageBand } : {}),
    risk: { risk_class: s.risk, ...(s.risk === 'moderate' || s.risk === 'high' ? { hazards: ['carried over'], supervisor_liftable: true } : {}) },
    ...(s.caps ? { channel_cap_override: capsObj(s.caps.map((r, i) => r ?? data.defaultCaps[i])) } : {}),
    bands: BAND_RANGES[s.depth].map(([lo, hi], i) => ({
      band_index: i + 1,
      levels: [lo, hi],
      sp_per_level: s.spPerLevel[i],
      definition: s.bandDefs[i],
      ...(s.minElapsed[i] ? { min_elapsed_days: s.minElapsed[i] } : {}),
    })),
  })
  files['substrate-skills.json'] = {
    _meta: { schema_version: data.schemaVersion, default_channel_caps: capsObj(data.defaultCaps) },
    skills: data.skills.filter((s) => s.substrate).map(skillJson),
  }
  for (const lens of METAMAP_LENSES) {
    const skills = data.skills.filter((s) => !s.substrate && s.lens === lens)
    if (skills.length) files[`skills-${lens}.json`] = { _meta: { schema_version: data.schemaVersion }, skills: skills.map(skillJson) }
  }
  files['edges-all.json'] = {
    gates: data.gates.map(([target, target_level, req]) => ({ target, target_level, requires: req.map(([skill, level]) => ({ skill, level })) })),
    band_gates: data.bandGates.map(([target, band_index, req]) => ({ target, band_index, requires: req.map(([skill, level]) => ({ skill, level })) })),
    influence_targeted: data.influence.map(([from, to, score]) => ({ from, to, score })),
    influence_broadcast: data.broadcast.map(([from, to, score]) => ({ from, to, score })),
    influence_negative: data.negative.map(([from, to, score, mechanism, breakthrough, fromBandMin]) => ({
      from, to, score, mechanism, breakthrough, ...(fromBandMin ? { from_band_min: fromBandMin } : {}),
    })),
  }
  const clusters = [...new Set(data.activities.map((a) => a.cluster))]
  for (const c of clusters)
    files[`activities-${c}.json`] = {
      activities: data.activities.filter((a) => a.cluster === c).map((a) => ({
        id: a.id,
        name: a.name,
        tier_range: a.tierRange,
        labels: { primary: a.primary, hidden: a.hidden },
        risk: { risk_class: a.risk, ...(a.ageCap ? { age_cap_curve: a.ageCap } : {}) },
        tiers: a.tiers.map((t) => ({
          tier: t.tier,
          name: t.name,
          gate: t.gate.map(([skill, level]) => ({ skill, level })),
          ...(t.activityGate.length ? { activity_gate: t.activityGate.map(([activity, tier]) => ({ activity, tier })) } : {}),
          instance_definition: t.instance,
          pool_sp: t.pool,
          verification_lag_days: t.lag,
          contribution: t.contribution.map(([skill, share, sp]) => ({ skill, share, sp })),
          band_ceiling: t.bandCeiling,
          failure_locked_sp: t.failLocked,
          ...(t.minElapsed ? { min_elapsed_days: t.minElapsed } : {}),
        })),
      })),
    }
  return files
}

function baseName(p: string): string {
  const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'))
  return i >= 0 ? p.slice(i + 1) : p
}

/** skills-*.json first (alphabetical), substrate-skills.json last: the generator's order. */
function fileRank(file: string): number {
  return file === 'substrate-skills.json' ? 1 : 0
}
