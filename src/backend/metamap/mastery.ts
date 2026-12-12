// Unified Mastery, Temporal Retention, Epistemic Fragility & Cross-Domain Transfer Engine.
//
// Extends MetaMap's SP/channel/rust projection (core.ts) into the cross-disciplinary
// UnifiedConceptGraph contract (../types.ts):
//  1. Activity & probe evidence propagation across portals, invariants, prerequisites,
//     and supporting substrates (with provenance binding and instance-decay anti-farming).
//  2. Epistemic fragility & strict anti-silo scoring: grinding inside a single DomainLens
//     monotonically raises local lens competence while keeping fragility elevated (>= 0.55)
//     and capping uncorroborated global invariant transfer until corroborated by a second
//     disjoint lens or a passed Aletheia transfer probe across an ExecutableIsomorphism.
//  3. Spaced-repetition half-life growth & retention-floor decay (rust, never erasure),
//     plus explicit BoundaryObstruction & Law 2b Steelman misconception logging.
//  4. 100% JSON-pure LearnerState snapshot serialization and MetaMap ledger hydration.

import { primaryLensOfNode, type UnifiedConceptGraph } from '../graph'
import type {
  ActivitySpec,
  BoundaryObstructionEdge,
  DomainLens,
  EvidenceChannel,
  EvidenceProvenance,
  GraphNode,
  LearnerMisconceptionRecord,
  LearnerState,
  NodeMasteryRecord,
  PendingOutcomeRecord,
  ProbeEvaluationResult,
  ProbeSpec,
} from '../types'
import { resolveUnifiedLens, type MetaMapCatalog } from './catalog'
import { SELF_REPORTABLE } from './catalog-types'
import {
  addDays,
  daysBetween,
  instanceDecay,
  projectLedger,
  toMetaMapSkillProgress,
  type MetaMapLedgerEvent,
  type ProjectOptions,
} from './core'

export const LEARNER_STATE_VERSION = 1

/** Maximum global mastery an uncorroborated single-lens invariant can reach before cross-lens corroboration. */
export const SINGLE_LENS_INVARIANT_CAP = 0.72

/** Minimum lens mastery required for a lens to count as substantive cross-domain corroboration. */
export const CORROBORATION_LENS_THRESHOLD = 0.12

const round6 = (x: number): number => Math.round(Math.max(0, Math.min(1, x)) * 1_000_000) / 1_000_000
const round3 = (x: number): number => Math.round(x * 1000) / 1000

export interface CreateLearnerOptions {
  readonly learnerId: string
  readonly asOf?: string
  readonly displayName?: string
  readonly birthDate?: string
}

export function createInitialLearnerState(options: CreateLearnerOptions): LearnerState {
  return {
    version: LEARNER_STATE_VERSION,
    learnerId: options.learnerId,
    ...(options.displayName ? { displayName: options.displayName } : {}),
    ...(options.birthDate ? { birthDate: options.birthDate } : {}),
    asOf: options.asOf ?? '2026-08-05',
    nodes: {},
    completedActivityCounts: {},
    passedProbeIds: [],
    verifiedIsomorphismIds: [],
    unlockedSynthesisIds: [],
    misconceptionLog: [],
    pendingOutcomes: [],
  }
}

function defaultStabilityDays(node: GraphNode | undefined): number {
  if (!node) return 21
  const raw = node.decay?.disuse.halfLifeDays ?? 30
  // Initial learner stability starts at a modest fraction of mature expert half-life and grows via spaced recall
  return round3(Math.max(5, Math.min(90, raw * 0.15)))
}

function retentionFloorOf(node: GraphNode | undefined): number {
  if (!node || !node.decay) return 0.35
  return Math.max(0.1, Math.min(0.9, node.decay.disuse.retentionFloor))
}

function maxStabilityOf(node: GraphNode | undefined): number {
  if (!node || !node.decay) return 1825
  return Math.max(60, node.decay.disuse.halfLifeDays * 2)
}

/**
 * Compute epistemic fragility in [0, 1] from per-lens mastery and verified transfer bridges.
 *
 * Anti-silo invariant:
 * - Zero evidence -> fragility 0 (unentered, not overfit).
 * - Evidence confined to a single lens with zero verified transfer bridges ->
 *   fragility is strictly >= 0.55 and increases with single-lens over-specialization
 *   up to 0.92. Repeatedly grinding the same lens can NEVER reduce fragility.
 * - Corroboration in >= 2 disjoint lenses (each >= CORROBORATION_LENS_THRESHOLD) or
 *   passing an Aletheia transfer probe across an executable isomorphism reduces fragility
 *   monotonically toward 0.
 */
export function computeEpistemicFragility(
  masteryByLens: Readonly<Record<string, number>>,
  verifiedTransferBridges: readonly string[],
  nodeKind: GraphNode['kind'] = 'invariant',
): number {
  const entries = Object.entries(masteryByLens)
    .map(([, v]) => v)
    .filter((v) => v > 1e-6)
    .sort((a, b) => b - a)

  if (entries.length === 0) return 0
  // Foundational substrates are pre-disciplinary capacities rather than domain-siloed projections,
  // though practicing them across multiple lenses still lowers residual context specificity.
  const best = entries[0]
  const bridges = verifiedTransferBridges.length
  const corroboratedLenses = entries.filter((v) => v >= CORROBORATION_LENS_THRESHOLD).length

  if (nodeKind === 'substrate') {
    if (corroboratedLenses <= 1 && bridges === 0) {
      return round6(Math.min(0.45, 0.2 + 0.2 * best))
    }
    return round6(Math.max(0, 0.2 * Math.pow(0.5, corroboratedLenses - 1 + bridges)))
  }

  if (corroboratedLenses <= 1 && bridges === 0) {
    // Check if there is weak secondary lens signal (< CORROBORATION_LENS_THRESHOLD)
    const secondWeak = entries[1] ?? 0
    if (secondWeak <= 1e-6) {
      return round6(Math.min(0.92, 0.55 + 0.35 * best))
    }
    // Partial pre-threshold second lens nudges slightly but stays >= 0.55 until threshold is crossed
    const frac = secondWeak / CORROBORATION_LENS_THRESHOLD
    return round6(Math.max(0.55, 0.55 + 0.35 * best * (1 - 0.3 * frac)))
  }

  const second = entries[1] ?? best * Math.min(1, 0.65 * bridges)
  const balance = Math.min(1, second / Math.max(1e-6, best))
  const diversityPower = Math.max(0, corroboratedLenses - 1) + 1.35 * bridges
  const raw = (0.44 - 0.22 * balance) * Math.pow(0.52, diversityPower)
  return round6(Math.max(0, raw))
}

/**
 * Aggregate per-lens undecayed mastery into a node's global undecayed mastery.
 * Subject-free InvariantNodes require multi-lens corroboration or a verified transfer
 * bridge to break past SINGLE_LENS_INVARIANT_CAP; grinding a single lens asymptotes
 * strictly at SINGLE_LENS_INVARIANT_CAP while still increasing strictly monotonically.
 */
export function aggregateNodeMastery(
  masteryByLens: Readonly<Record<string, number>>,
  verifiedTransferBridges: readonly string[],
  nodeKind: GraphNode['kind'],
): number {
  const vals = Object.values(masteryByLens)
    .filter((v) => v > 1e-9)
    .sort((a, b) => b - a)
  if (vals.length === 0) return 0
  const best = vals[0]
  const corroborated = vals.filter((v) => v >= CORROBORATION_LENS_THRESHOLD)
  const hasTransfer = verifiedTransferBridges.length > 0

  if (nodeKind === 'invariant') {
    if (corroborated.length <= 1 && !hasTransfer) {
      return round6(SINGLE_LENS_INVARIANT_CAP * best)
    }
    const second = vals[1] ?? best * 0.7
    const bonus = Math.min(1 - best, 0.14 * second + 0.08 * Math.min(2, verifiedTransferBridges.length))
    return round6(Math.min(1, best + bonus))
  }

  // Portal or substrate: primary lens drives mastery, secondary lenses add modest synthesis lift
  const second = vals[1] ?? 0
  return round6(Math.min(1, best + 0.08 * second * (1 - best)))
}

export function retentionMultiplier(
  elapsedDays: number,
  stabilityDays: number,
  retentionFloor: number,
): number {
  if (elapsedDays <= 0) return 1
  const safeS = Math.max(0.5, stabilityDays)
  const f = Math.max(0, Math.min(1, retentionFloor))
  return round6(f + (1 - f) * Math.pow(0.5, elapsedDays / safeS))
}

function emptyNodeRecord(nodeId: string, node: GraphNode | undefined): NodeMasteryRecord {
  return {
    nodeId,
    mastery: 0,
    peakMastery: 0,
    uncertainty: 1,
    confidence: 0,
    lastPracticedAt: null,
    stabilityDays: defaultStabilityDays(node),
    retentionFactor: 1,
    practiceCount: 0,
    lensCoverage: [],
    masteryByLens: {},
    fragility: 0,
    verifiedTransferBridges: [],
    activeObstructions: [],
    resolvedObstructions: [],
  }
}

/** Recover undecayed per-lens mastery before applying fresh gain at current time. */
function currentEffectiveLensMap(rec: NodeMasteryRecord): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [lens, val] of Object.entries(rec.masteryByLens)) {
    out[lens] = val
  }
  return out
}

function applyPositiveGainToRecord(
  rec: NodeMasteryRecord,
  node: GraphNode | undefined,
  lens: DomainLens,
  rawGain: number,
  atIso: string,
  options: {
    readonly countAsPractice?: boolean
    readonly uncertaintyReduction?: number
    readonly stabilityBoostMultiplier?: number
    readonly addTransferBridgeId?: string
    readonly clearObstructionIds?: readonly string[]
  } = {},
): NodeMasteryRecord {
  const gain = Math.max(0, rawGain)
  const kind: GraphNode['kind'] = node?.kind ?? 'portal'

  // Compute elapsed days since last practice for spaced-repetition stability update
  const elapsed =
    rec.lastPracticedAt !== null ? Math.max(0, daysBetween(rec.lastPracticedAt, atIso)) : 0
  const floor = retentionFloorOf(node)
  const priorRet = rec.lastPracticedAt !== null ? retentionMultiplier(elapsed, rec.stabilityDays, floor) : 1

  // Start from decayed effective lens map so practice rebuilds from current state (rust recovers fast)
  const lensMap = currentEffectiveLensMap(rec)
  const prevLensVal = lensMap[lens] ?? 0
  // Rust recovery bonus: re-practicing a decayed skill recovers prior peak faster than cold learning
  const rustGap = Math.max(0, rec.peakMastery - rec.mastery)
  const effectiveGain = gain + (rustGap > 0.02 && gain > 0 ? 0.55 * rustGap : 0)
  const nextLensVal =
    effectiveGain > 0
      ? Math.min(1, prevLensVal + (1 - prevLensVal) * (1 - Math.exp(-effectiveGain)))
      : prevLensVal
  if (nextLensVal > 0) {
    lensMap[lens] = round6(Math.max(prevLensVal, nextLensVal))
  }

  const bridges = options.addTransferBridgeId
    ? uniqueSorted([...rec.verifiedTransferBridges, options.addTransferBridgeId])
    : [...rec.verifiedTransferBridges]

  const lensCoverage = Object.entries(lensMap)
    .filter(([, v]) => v > 1e-4)
    .map(([k]) => k as DomainLens)
    .sort()

  const mastery = aggregateNodeMastery(lensMap, bridges, kind)
  const peakMastery = round6(Math.max(rec.peakMastery, mastery))
  const fragility = computeEpistemicFragility(lensMap, bridges, kind)

  // Spaced-repetition half-life growth:
  // Massed cramming (< 6 hours) barely moves stability; spaced retrieval (>= 1 day,
  // especially in the desirable-difficulty zone 0.55 <= priorRet <= 0.96) expands half-life.
  let nextStability = rec.stabilityDays
  if (gain > 0) {
    let spacingFactor = 0.03
    if (rec.lastPracticedAt === null) {
      spacingFactor = 0.12
    } else if (elapsed >= 0.75) {
      const retrievalEffort = 1 + 0.9 * (1 - priorRet)
      const logInterval = Math.min(2.2, Math.log2(1 + elapsed))
      spacingFactor = 0.22 * retrievalEffort * (0.6 + 0.4 * logInterval)
    }
    const mult = 1 + spacingFactor * Math.min(1.5, gain * 2.2) * (options.stabilityBoostMultiplier ?? 1)
    nextStability = round3(Math.min(maxStabilityOf(node), rec.stabilityDays * mult))
  }

  const uncDrop = options.uncertaintyReduction ?? Math.min(0.45, 0.18 + 0.35 * gain)
  const diversityBonus = lensCoverage.length >= 2 || bridges.length > 0 ? 0.08 : 0
  const uncertainty = round6(Math.max(0.02, rec.uncertainty * (1 - uncDrop) - diversityBonus * gain))
  const confidence = round6(1 - uncertainty)

  const clearedSet = new Set(options.clearObstructionIds ?? [])
  const stillActive = rec.activeObstructions.filter((id) => !clearedSet.has(id))
  const newlyResolved = rec.activeObstructions.filter((id) => clearedSet.has(id))
  const resolvedObstructions = uniqueSorted([
    ...rec.resolvedObstructions,
    ...newlyResolved,
    ...[...clearedSet].filter((id) => rec.activeObstructions.includes(id)),
  ])

  return {
    ...rec,
    mastery,
    peakMastery,
    uncertainty,
    confidence,
    lastPracticedAt: gain > 0 || options.countAsPractice ? atIso : rec.lastPracticedAt,
    stabilityDays: nextStability,
    retentionFactor: 1,
    practiceCount: rec.practiceCount + (options.countAsPractice !== false && gain > 0 ? 1 : 0),
    lensCoverage,
    masteryByLens: lensMap,
    fragility,
    verifiedTransferBridges: bridges,
    activeObstructions: stillActive,
    resolvedObstructions,
  }
}

/**
 * Advance learner state to `newAsOf`, maturing any due pending activity outcomes
 * and applying spaced-repetition exponential retention-floor decay across all nodes.
 */
export function advanceLearnerTime(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  newAsOf: string,
): LearnerState {
  if (newAsOf <= state.asOf) return state

  // 1. Partition pending outcomes first so maturing calls never re-trigger the same pending record!
  const remainingPending: PendingOutcomeRecord[] = []
  const duePending: PendingOutcomeRecord[] = []
  for (const pend of [...(state.pendingOutcomes ?? [])].sort((a, b) => a.dueAt.localeCompare(b.dueAt))) {
    if (pend.dueAt <= newAsOf) duePending.push(pend)
    else remainingPending.push(pend)
  }
  let working: LearnerState = {
    ...state,
    pendingOutcomes: [],
  }

  for (const pend of duePending) {
    const act = graph.getActivity(pend.activityId)
    if (act) {
      working = applyActivityOutcome(graph, working, {
        activity: act,
        tier: pend.tier,
        outcome: 'success',
        performedAt: pend.dueAt,
        respectVerificationLag: false,
      })
    }
  }

  // 2. Project temporal decay to newAsOf on every node
  const decayedNodes: Record<string, NodeMasteryRecord> = {}
  for (const [nodeId, rec] of Object.entries(working.nodes)) {
    if (!rec.lastPracticedAt || rec.lastPracticedAt >= newAsOf) {
      decayedNodes[nodeId] = rec
      continue
    }
    const node = graph.getNode(nodeId)
    const elapsed = Math.max(0, daysBetween(rec.lastPracticedAt, newAsOf))
    const floor = retentionFloorOf(node)
    const newRet = retentionMultiplier(elapsed, rec.stabilityDays, floor)
    const prevRet = rec.retentionFactor > 1e-6 ? rec.retentionFactor : 1
    const ratio = Math.min(1, newRet / prevRet)

    const nextByLens: Record<string, number> = {}
    for (const [lens, val] of Object.entries(rec.masteryByLens)) {
      nextByLens[lens] = round6(val * ratio)
    }
    const nextMastery = round6(
      aggregateNodeMastery(nextByLens, rec.verifiedTransferBridges, node?.kind ?? 'portal'),
    )
    // Uncertainty creeps upward slightly as retention decays
    const nextUnc = round6(Math.min(0.98, rec.uncertainty + 0.15 * (1 - ratio) * (1 - rec.uncertainty)))

    decayedNodes[nodeId] = {
      ...rec,
      mastery: nextMastery,
      uncertainty: nextUnc,
      confidence: round6(1 - nextUnc),
      retentionFactor: newRet,
      masteryByLens: nextByLens,
    }
  }

  return {
    ...working,
    asOf: newAsOf,
    nodes: decayedNodes,
    pendingOutcomes: remainingPending,
  }
}

export interface ActivityExecutionInput {
  readonly activity: ActivitySpec | string
  readonly tier?: number
  readonly outcome?: 'success' | 'failure'
  /** Normalized quality score in [0, 1] (default 1.0 on success). */
  readonly score?: number
  readonly performedAt?: string
  readonly provenance?: EvidenceProvenance
  /** When true, activities with verificationLagDays > 0 queue into pendingOutcomes until due. */
  readonly respectVerificationLag?: boolean
}

function isProvenanceAdmissible(
  channel: EvidenceChannel,
  provenanceRequired: boolean,
  provenance: EvidenceProvenance | undefined,
): boolean {
  if (!provenanceRequired || SELF_REPORTABLE[channel]) return true
  // If caller explicitly passed an unattested self-report on a provenance-bound channel, reject it
  if (provenance && provenance.attestedBy === 'self' && provenance.method === 'self_report') {
    return false
  }
  return true
}

/**
 * Propagate an activity execution across target portals, illuminated invariants,
 * supporting substrates, prerequisites, and verified isomorphism bridges.
 */
export function applyActivityOutcome(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  input: ActivityExecutionInput,
): LearnerState {
  const act =
    typeof input.activity === 'string' ? graph.getActivity(input.activity) : input.activity
  if (!act) {
    throw new Error(`Unknown activity '${String(input.activity)}'`)
  }

  const at = input.performedAt ?? state.asOf
  const current = at > state.asOf ? advanceLearnerTime(graph, state, at) : state
  const outcome = input.outcome ?? 'success'
  const tierSpec =
    input.tier !== undefined
      ? act.tiers?.find((t) => t.tier === input.tier)
      : act.tiers?.[0]
  const tierNum = tierSpec?.tier ?? input.tier ?? 1
  const countKey = tierSpec ? `${act.id}:T${tierNum}` : act.id
  const prevCount = current.completedActivityCounts[countKey] ?? 0
  const nextCount = prevCount + 1
  const repeatScale = instanceDecay(nextCount)

  // Provenance check (MetaMap Phase 1 Resolution A)
  if (!isProvenanceAdmissible(act.evidenceChannel, act.provenanceRequired, input.provenance)) {
    const nodesCopy: Record<string, NodeMasteryRecord> = { ...current.nodes }
    for (const ew of act.evidenceWeights) {
      const node = graph.getNode(ew.nodeId)
      const prev = nodesCopy[ew.nodeId] ?? emptyNodeRecord(ew.nodeId, node)
      const prevMm = prev.metaMap
      const rejectedSp = ew.sp ?? Math.round(ew.weight * 100)
      nodesCopy[ew.nodeId] = {
        ...prev,
        metaMap: prevMm
          ? { ...prevMm, inadmissibleSp: prevMm.inadmissibleSp + rejectedSp }
          : {
              level: 0,
              verifiedLevel: 0,
              provisionalLevels: 0,
              ceilingLevel: node?.maxKnownLevel ?? 100,
              ceilingBinding: false,
              band: 1,
              effectiveSp: 0,
              rawSp: 0,
              lockedSp: 0,
              cashedSp: 0,
              strandedSp: 0,
              inadmissibleSp: rejectedSp,
              strandedNeeds: null,
              byChannel: { study: 0, drill: 0, application: 0, consequence: 0 },
              wastedByChannel: { study: 0, drill: 0, application: 0, consequence: 0 },
            },
      }
    }
    return {
      ...current,
      nodes: nodesCopy,
    }
  }

  // Verification lag queueing when requested: do NOT increment completedActivityCounts
  // until the pending outcome matures in advanceLearnerTime (prevents double-counting & spurious decay).
  if (
    outcome === 'success' &&
    input.respectVerificationLag &&
    tierSpec &&
    tierSpec.verificationLagDays > 0
  ) {
    const queuedForSameKey = (current.pendingOutcomes ?? []).filter((p) => {
      const pKey = `${p.activityId}:T${p.tier}`
      return pKey === countKey || p.activityId === countKey
    }).length
    const pendingScale = instanceDecay(prevCount + queuedForSameKey + 1)
    const pendingItem: PendingOutcomeRecord = {
      activityId: act.id,
      tier: tierNum,
      loggedAt: at,
      dueAt: addDays(at, tierSpec.verificationLagDays),
      poolSp: Math.round(tierSpec.poolSp * pendingScale),
    }
    return {
      ...current,
      pendingOutcomes: [...(current.pendingOutcomes ?? []), pendingItem],
    }
  }

  const nodesCopy: Record<string, NodeMasteryRecord> = { ...current.nodes }

  // Build effective evidence list from explicit tier contribution if tier selected, else act.evidenceWeights
  const weights =
    tierSpec && tierSpec.contribution.length > 0
      ? tierSpec.contribution.map((c) => {
          const n = graph.getNode(c.skill)
          return {
            nodeId: c.skill,
            weight: c.share / 100,
            sp: c.sp,
            lens: n?.kind === 'portal' ? n.lens : act.primaryLens,
          }
        })
      : act.evidenceWeights.map((ew) => {
          const n = graph.getNode(ew.nodeId)
          return {
            nodeId: ew.nodeId,
            weight: ew.weight,
            sp: ew.sp,
            lens: ew.lens ?? (n?.kind === 'portal' ? n.lens : act.primaryLens),
          }
        })

  if (outcome === 'failure') {
    // Failure generates Locked SP and mild uncertainty rather than erasing earned mastery
    const failPool = tierSpec?.failureLockedSp ?? 80
    for (const w of weights) {
      const node = graph.getNode(w.nodeId)
      const prev = nodesCopy[w.nodeId] ?? emptyNodeRecord(w.nodeId, node)
      const addLocked = failPool * w.weight * repeatScale
      const nextUnc = round6(Math.min(0.95, prev.uncertainty + 0.04 * w.weight))
      nodesCopy[w.nodeId] = {
        ...prev,
        uncertainty: nextUnc,
        confidence: round6(1 - nextUnc),
        ...(prev.metaMap
          ? { metaMap: { ...prev.metaMap, lockedSp: prev.metaMap.lockedSp + addLocked } }
          : {}),
      }
    }
    return {
      ...current,
      nodes: nodesCopy,
      completedActivityCounts: {
        ...current.completedActivityCounts,
        [countKey]: nextCount,
        [act.id]: (current.completedActivityCounts[act.id] ?? 0) + 1,
      },
    }
  }

  const quality = Math.max(0.05, Math.min(1, input.score ?? 1))
  const tierMagnitude = 0.28 + 0.08 * Math.min(5, tierNum)
  const baseScale = quality * repeatScale * tierMagnitude

  const creditedDirect = new Set<string>()
  const verifiedIsoSet = new Set(current.verifiedIsomorphismIds)

  const credit = (
    nodeId: string,
    lens: DomainLens,
    gain: number,
    countAsPractice: boolean,
    stabilityMult = 1,
  ) => {
    if (gain <= 1e-6 || !graph.hasNode(nodeId)) return
    const node = graph.getNode(nodeId)
    const prev = nodesCopy[nodeId] ?? emptyNodeRecord(nodeId, node)
    nodesCopy[nodeId] = applyPositiveGainToRecord(prev, node, lens, gain, at, {
      countAsPractice,
      stabilityBoostMultiplier: stabilityMult,
    })
  }

  // 1. Direct target nodes + illuminated invariants (scoped strictly to the practiced lens!)
  const practicedLensByNode = new Map<string, DomainLens>()
  for (const w of weights) {
    if (!graph.hasNode(w.nodeId)) continue
    creditedDirect.add(w.nodeId)
    const node = graph.getNode(w.nodeId)!
    const lens = w.lens ?? (node.kind === 'portal' ? node.lens : act.primaryLens)
    practicedLensByNode.set(w.nodeId, lens)
    const directGain = baseScale * (0.4 + 0.85 * w.weight)
    credit(w.nodeId, lens, directGain, true, act.hyperEdgeId ? 1.3 : 1)

    if (node.kind === 'portal') {
      for (const invId of node.invariantIds) {
        // Propagate into the invariant under the portal's OWN lens so single-lens
        // practice cannot spoof multi-lens corroboration!
        credit(invId, node.lens, directGain * 0.7, true, 1)
      }
    }
  }

  // 2. Supporting substrates & 1-hop prerequisites receive implicit retrieval reinforcement
  //    strictly under the lens actually practiced (never leaking an unpracticed primaryLensOfNode).
  for (const directId of creditedDirect) {
    const practicedLens = practicedLensByNode.get(directId) ?? act.primaryLens
    for (const edge of graph.getIncomingEdges(directId, ['substrate_support', 'prerequisite'])) {
      if (creditedDirect.has(edge.from)) continue
      const upNode = graph.getNode(edge.from)
      if (!upNode) continue
      if (upNode.kind === 'portal' && upNode.lens !== practicedLens) continue
      const factor = edge.edgeType === 'substrate_support' ? 0.14 : 0.1
      credit(edge.from, practicedLens, baseScale * factor, false, 1.05)
    }

    // 3. Cross-domain credit propagation ONLY across ALREADY-VERIFIED isomorphism bridges!
    for (const isoEdge of [
      ...graph.getOutgoingEdges(directId, ['isomorphism']),
      ...graph.getIncomingEdges(directId, ['isomorphism']),
    ]) {
      if (isoEdge.edgeType !== 'isomorphism') continue
      if (!verifiedIsoSet.has(isoEdge.isomorphismId)) continue
      const peerId = isoEdge.from === directId ? isoEdge.to : isoEdge.from
      if (peerId === directId && !graph.hasNode(peerId)) continue
      if (isoEdge.to === directId && isoEdge.bidirectional === false) continue
      const peerNode = graph.getNode(peerId)
      if (!peerNode) continue
      const peerLens = primaryLensOfNode(peerNode)
      credit(peerId, peerLens, baseScale * 0.28, false, 1.2)
    }
  }

  // 4. Multi-parent synthesis HyperEdge unlock check
  const unlockedSyntheses = new Set(current.unlockedSynthesisIds)
  if (act.hyperEdgeId) {
    unlockedSyntheses.add(act.hyperEdgeId)
  }
  const probeState: LearnerState = {
    ...current,
    nodes: nodesCopy,
    unlockedSynthesisIds: [...unlockedSyntheses],
  }
  for (const syn of graph.getSynthesisReadiness(probeState)) {
    if (syn.status === 'ready' && creditedDirect.has(syn.targetNodeId)) {
      unlockedSyntheses.add(syn.hyperEdgeId)
    }
  }

  return {
    ...current,
    nodes: nodesCopy,
    completedActivityCounts: {
      ...current.completedActivityCounts,
      [countKey]: nextCount,
      [act.id]: (current.completedActivityCounts[act.id] ?? 0) + 1,
    },
    unlockedSynthesisIds: [...unlockedSyntheses].sort(),
  }
}

/**
 * Apply an Aletheia oracle probe evaluation (exact, sampled, anchor, or transfer)
 * to LearnerState. Passing a `transfer` probe unlocks its `isomorphismId`, slashes
 * epistemic fragility, and propagates verified mastery into the target lens.
 * Failing a probe logs BoundaryObstruction & Law 2b Steelman diagnostics without
 * erasing prior competence.
 */
export function applyProbeResult(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  probe: ProbeSpec | string,
  evaluation: ProbeEvaluationResult,
  evaluatedAt?: string,
): LearnerState {
  const probeSpec: ProbeSpec =
    typeof probe === 'string'
      ? (graph.getProbe(probe) ?? {
          id: probe,
          title: probe,
          prompt: '',
          oracleClass: evaluation.oracleClass,
          targetNodeIds: [],
          lens: evaluation.lens,
          targetLens: evaluation.targetLens,
          isomorphismId: evaluation.isomorphismId,
          complexityTier: 3,
        })
      : probe

  const at = evaluatedAt ?? state.asOf
  const current = at > state.asOf ? advanceLearnerTime(graph, state, at) : state
  const nodesCopy: Record<string, NodeMasteryRecord> = { ...current.nodes }
  const targetIds = [...probeSpec.targetNodeIds]

  if (!evaluation.passed) {
    const diag = evaluation.diagnosis
    const obsIds = new Set<string>(probeSpec.obstructionIds ?? [])
    if (diag?.obstructionId) obsIds.add(diag.obstructionId)

    // Also detect any incoming boundary_obstruction edges on target nodes
    for (const tid of targetIds) {
      for (const e of graph.getIncomingEdges(tid, ['boundary_obstruction'])) {
        if (e.edgeType === 'boundary_obstruction' && obsIds.size === 0) {
          obsIds.add(e.obstruction.id)
        }
      }
      for (const e of graph.getOutgoingEdges(tid, ['boundary_obstruction'])) {
        if (e.edgeType === 'boundary_obstruction' && obsIds.size === 0) {
          obsIds.add(e.obstruction.id)
        }
      }
    }

    const obsList = [...obsIds].sort()
    for (const tid of targetIds) {
      if (!graph.hasNode(tid)) continue
      const node = graph.getNode(tid)
      const prev = nodesCopy[tid] ?? emptyNodeRecord(tid, node)
      // Slip errors barely move uncertainty; structural boundary obstructions flag activeObstructions
      const uncBump = diag?.classification === 'slip_or_syntax' ? 0.02 : 0.08
      const nextUnc = round6(Math.min(0.96, prev.uncertainty + uncBump))
      nodesCopy[tid] = {
        ...prev,
        uncertainty: nextUnc,
        confidence: round6(1 - nextUnc),
        activeObstructions:
          diag?.classification === 'slip_or_syntax'
            ? prev.activeObstructions
            : uniqueSorted([...prev.activeObstructions, ...obsList]),
      }
    }

    const nextLog = [...current.misconceptionLog]
    if (diag || obsList.length > 0) {
      const primaryTarget = targetIds[0] ?? 'unknown'
      const firstObsId = obsList[0]
      let obsMeta: BoundaryObstructionEdge['obstruction'] | undefined
      if (firstObsId) {
        for (const e of graph.getAllEdges()) {
          if (e.edgeType === 'boundary_obstruction' && e.obstruction.id === firstObsId) {
            obsMeta = e.obstruction
            break
          }
        }
      }
      const record: LearnerMisconceptionRecord = {
        id: `misc.${current.misconceptionLog.length + 1}.${probeSpec.id}`,
        nodeId: primaryTarget,
        probeId: probeSpec.id,
        ...(firstObsId ? { obstructionId: firstObsId } : {}),
        recordedAt: at,
        resolvedAt: null,
        classification: diag?.classification ?? 'regime_boundary_violation',
        validSubRegime: diag?.validSubRegime ?? obsMeta?.validSubRegime ?? 'Restricted baseline regime',
        repairedScopedRule:
          diag?.repairedScopedRule ??
          (obsMeta
            ? `Valid inside ${obsMeta.validSubRegime}; bounded at ${obsMeta.regimeBoundary}`
            : 'Scope rule to verified sub-regime'),
        missingInvariant:
          diag?.missingInvariant ?? obsMeta?.violatedInvariant ?? 'Higher-tier regime invariant',
      }
      nextLog.push(record)
    }

    return {
      ...current,
      nodes: nodesCopy,
      misconceptionLog: nextLog,
    }
  }

  // Passed probe!
  const isoId = evaluation.isomorphismId ?? probeSpec.isomorphismId
  const isTransfer =
    (evaluation.oracleClass === 'transfer' || probeSpec.oracleClass === 'transfer') &&
    Boolean(isoId)
  const score = Math.max(0.2, Math.min(1, evaluation.score || 1))
  const oracleWeight =
    probeSpec.oracleClass === 'exact'
      ? 0.52
      : probeSpec.oracleClass === 'transfer'
        ? 0.55
        : probeSpec.oracleClass === 'sampled'
          ? evaluation.nullComparison?.beatNull === false
            ? 0.1
            : 0.45
          : 0.42
  const gain = oracleWeight * score

  // Collect obstructions resolved by passing this probe
  const resolvedObsIds = new Set<string>(probeSpec.obstructionIds ?? [])
  for (const tid of targetIds) {
    for (const e of graph.getIncomingEdges(tid, ['boundary_obstruction'])) {
      if (e.edgeType === 'boundary_obstruction' && e.obstruction.resolvingNodeId === tid) {
        resolvedObsIds.add(e.obstruction.id)
        // Also clear on the upstream naive node
        if (nodesCopy[e.from]) {
          const up = nodesCopy[e.from]
          nodesCopy[e.from] = {
            ...up,
            activeObstructions: up.activeObstructions.filter((x) => x !== e.obstruction.id),
            resolvedObstructions: uniqueSorted([...up.resolvedObstructions, e.obstruction.id]),
          }
        }
      }
    }
  }

  for (const tid of targetIds) {
    if (!graph.hasNode(tid)) continue
    const node = graph.getNode(tid)!
    const prev = nodesCopy[tid] ?? emptyNodeRecord(tid, node)
    let updated = applyPositiveGainToRecord(prev, node, probeSpec.lens, gain, at, {
      countAsPractice: true,
      uncertaintyReduction: probeSpec.oracleClass === 'exact' ? 0.42 : 0.32,
      stabilityBoostMultiplier: isTransfer ? 1.4 : 1.2,
      addTransferBridgeId: isTransfer ? isoId : undefined,
      clearObstructionIds: [...resolvedObsIds, ...prev.activeObstructions],
    })
    if (isTransfer && probeSpec.targetLens && probeSpec.targetLens !== probeSpec.lens) {
      updated = applyPositiveGainToRecord(updated, node, probeSpec.targetLens, gain * 0.85, at, {
        countAsPractice: false,
        stabilityBoostMultiplier: 1.25,
        addTransferBridgeId: isoId,
      })
    }
    nodesCopy[tid] = updated

    if (node.kind === 'portal') {
      for (const invId of node.invariantIds) {
        if (!graph.hasNode(invId)) continue
        const invNode = graph.getNode(invId)!
        const prevInv = nodesCopy[invId] ?? emptyNodeRecord(invId, invNode)
        let updInv = applyPositiveGainToRecord(prevInv, invNode, probeSpec.lens, gain * 0.75, at, {
          countAsPractice: true,
          stabilityBoostMultiplier: isTransfer ? 1.35 : 1.15,
          addTransferBridgeId: isTransfer ? isoId : undefined,
          clearObstructionIds: [...resolvedObsIds],
        })
        if (isTransfer && probeSpec.targetLens && probeSpec.targetLens !== probeSpec.lens) {
          updInv = applyPositiveGainToRecord(
            updInv,
            invNode,
            probeSpec.targetLens,
            gain * 0.75,
            at,
            {
              countAsPractice: false,
              addTransferBridgeId: isoId,
            },
          )
        }
        nodesCopy[invId] = updInv
      }
    }
  }

  // When a transfer probe passes, unlock credit propagation across the registered ExecutableIsomorphism
  const verifiedIsos = new Set(current.verifiedIsomorphismIds)
  if (isTransfer && isoId) {
    verifiedIsos.add(isoId)
    const iso = graph.getIsomorphism(isoId)
    const isoEndpoints: Array<{ nodeId: string; lens: DomainLens }> = []
    if (iso) {
      isoEndpoints.push(
        { nodeId: iso.sourceNodeId, lens: iso.sourceLens },
        { nodeId: iso.targetNodeId, lens: iso.targetLens },
        { nodeId: iso.invariantId, lens: iso.targetLens },
      )
    }
    for (const e of graph.getAllEdges()) {
      if (e.edgeType === 'isomorphism' && e.isomorphismId === isoId) {
        const fn = graph.getNode(e.from)
        const tn = graph.getNode(e.to)
        if (fn) isoEndpoints.push({ nodeId: fn.id, lens: primaryLensOfNode(fn) })
        if (tn) isoEndpoints.push({ nodeId: tn.id, lens: primaryLensOfNode(tn) })
      }
    }
    for (const ep of isoEndpoints) {
      if (!graph.hasNode(ep.nodeId)) continue
      const epNode = graph.getNode(ep.nodeId)!
      const prevEp = nodesCopy[ep.nodeId] ?? emptyNodeRecord(ep.nodeId, epNode)
      nodesCopy[ep.nodeId] = applyPositiveGainToRecord(prevEp, epNode, ep.lens, gain * 0.7, at, {
        countAsPractice: !targetIds.includes(ep.nodeId),
        stabilityBoostMultiplier: 1.3,
        addTransferBridgeId: isoId,
      })
    }
  }

  // Mark matching open misconceptions as resolved
  const targetSet = new Set(targetIds)
  const updatedLog = current.misconceptionLog.map((m) => {
    if (
      m.resolvedAt === null &&
      (targetSet.has(m.nodeId) || (m.obstructionId && resolvedObsIds.has(m.obstructionId)))
    ) {
      return { ...m, resolvedAt: at }
    }
    return m
  })

  return {
    ...current,
    nodes: nodesCopy,
    passedProbeIds: uniqueSorted([...current.passedProbeIds, probeSpec.id]),
    verifiedIsomorphismIds: [...verifiedIsos].sort(),
    misconceptionLog: updatedLog,
  }
}

/**
 * Convenience helper to record a verified cross-domain transfer directly against a
 * registered ExecutableIsomorphism (executes its testStates + breakdownWitness check first!).
 */
export function verifyAndApplyIsomorphismTransfer(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  isomorphismId: string,
  evaluatedAt?: string,
): { readonly verified: boolean; readonly state: LearnerState; readonly reason: string } {
  const iso = graph.getIsomorphism(isomorphismId)
  if (!iso) {
    return { verified: false, state, reason: `Unknown isomorphism '${isomorphismId}'` }
  }
  for (let i = 0; i < iso.testStates.length; i++) {
    const x = iso.testStates[i]
    if (!iso.equalsB(iso.phiB(iso.mapForward(x)), iso.mapForward(iso.phiA(x)))) {
      return {
        verified: false,
        state,
        reason: `Intertwining failed at testStates[${i}] for '${isomorphismId}'`,
      }
    }
  }
  const bw = iso.breakdownWitness
  const effPhiA = bw.brokenPhiA ?? iso.phiA
  const effPhiB = bw.brokenPhiB ?? iso.phiB
  if (iso.equalsB(effPhiB(iso.mapForward(bw.stateA)), iso.mapForward(effPhiA(bw.stateA)))) {
    return {
      verified: false,
      state,
      reason: `Breakdown witness failed to break intertwining outside validRegime for '${isomorphismId}'`,
    }
  }

  const syntheticProbe: ProbeSpec = {
    id: `transfer.${isomorphismId}`,
    title: iso.title,
    prompt: `Verify intertwining transfer ${iso.sourceNodeId} <-> ${iso.targetNodeId}`,
    oracleClass: 'transfer',
    targetNodeIds: [iso.sourceNodeId, iso.targetNodeId, iso.invariantId].filter((id) =>
      graph.hasNode(id),
    ),
    lens: iso.sourceLens,
    targetLens: iso.targetLens,
    isomorphismId: iso.id,
    complexityTier: 4,
  }
  const evalResult: ProbeEvaluationResult = {
    probeId: syntheticProbe.id,
    oracleClass: 'transfer',
    passed: true,
    verdict: 'VERIFIED',
    score: 1,
    lens: iso.sourceLens,
    targetLens: iso.targetLens,
    isomorphismId: iso.id,
    exactResidualZero: iso.oracleClass === 'exact',
    negativeControlsRejected: true,
    explanation: `Verified intertwining across ${iso.testStates.length} ensemble state(s) and confirmed breakdown outside ${iso.validRegime}.`,
  }
  return {
    verified: true,
    state: applyProbeResult(graph, state, syntheticProbe, evalResult, evaluatedAt),
    reason: evalResult.explanation,
  }
}

/**
 * Hydrate a full unified LearnerState from a MetaMap event ledger, preserving
 * exact MetaMap SP/band/channel-cap/senescence accounting in `node.metaMap`
 * and projecting cross-domain invariant mastery & fragility.
 */
export function hydrateLearnerFromMetaMapLedger(
  catalog: MetaMapCatalog,
  graph: UnifiedConceptGraph,
  learnerMeta: { readonly learnerId: string; readonly displayName?: string; readonly birthDate?: string },
  ledger: readonly MetaMapLedgerEvent[],
  asOf: string,
  projectOpts: ProjectOptions = {},
): LearnerState {
  const proj = projectLedger(catalog, ledger, asOf, {
    ...projectOpts,
    birthDate: projectOpts.birthDate ?? learnerMeta.birthDate,
    personaId: learnerMeta.learnerId,
  })

  const actCounts: Record<string, number> = {}
  const lastDateBySkill: Record<string, string> = {}
  const practiceCountBySkill: Record<string, number> = {}
  for (const ev of ledger) {
    if (ev.date > asOf) continue
    if (ev.kind === 'evidence') {
      practiceCountBySkill[ev.skill] = (practiceCountBySkill[ev.skill] ?? 0) + 1
      if (!lastDateBySkill[ev.skill] || ev.date > lastDateBySkill[ev.skill]) {
        lastDateBySkill[ev.skill] = ev.date
      }
    } else if (ev.kind === 'instance') {
      const k = `${ev.activity}:T${ev.tier}`
      actCounts[k] = (actCounts[k] ?? 0) + 1
      actCounts[ev.activity] = (actCounts[ev.activity] ?? 0) + 1
      const tier = catalog.activityById.get(ev.activity)?.tiers.find((t) => t.tier === ev.tier)
      if (tier && ev.outcome === 'success') {
        for (const [sk] of tier.contribution) {
          practiceCountBySkill[sk] = (practiceCountBySkill[sk] ?? 0) + 1
          if (!lastDateBySkill[sk] || ev.date > lastDateBySkill[sk]) lastDateBySkill[sk] = ev.date
        }
      }
    }
  }

  const nodes: Record<string, NodeMasteryRecord> = {}
  const invLensAccumulator = new Map<string, Record<string, number>>()
  const invLastDate = new Map<string, string>()
  const invCount = new Map<string, number>()

  for (const s of catalog.skills) {
    const st = proj.skills[s.id]
    if (!st || (st.level === 0 && st.rawSp === 0 && st.lockedSp === 0 && st.inadmissibleSp === 0)) {
      continue
    }
    const lens = resolveUnifiedLens(s)
    const gNode = graph.getNode(s.id)
    // Smooth mastery normalization across MetaMap's nonlinear band curve:
    // blends level/max with band progression so early bands register meaningful mastery
    const levelFrac = st.level / Math.max(1, s.max)
    const bandFrac = st.level > 0 ? (st.band - 1 + Math.min(1, st.spIntoCurrentLevel / Math.max(1, st.spForNextLevel))) / 7 : 0
    const effectiveMastery = round6(Math.min(1, 0.55 * levelFrac + 0.45 * bandFrac))
    const peakEst = st.decayFactor > 1e-6 ? round6(Math.min(1, effectiveMastery / Math.sqrt(st.decayFactor))) : effectiveMastery
    const byLens: Record<string, number> = effectiveMastery > 0 ? { [lens]: effectiveMastery } : {}
    const kind = gNode?.kind ?? (s.substrate ? 'substrate' : 'portal')
    const fragility = computeEpistemicFragility(byLens, [], kind)
    const verifiedRatio = st.level > 0 ? st.verifiedLevel / st.level : 0
    const uncertainty = round6(
      Math.max(0.04, 1 - (0.35 + 0.45 * effectiveMastery + 0.2 * verifiedRatio)),
    )

    nodes[s.id] = {
      nodeId: s.id,
      mastery: effectiveMastery,
      peakMastery: Math.max(effectiveMastery, peakEst),
      uncertainty,
      confidence: round6(1 - uncertainty),
      lastPracticedAt: lastDateBySkill[s.id] ?? (st.rawSp > 0 ? asOf : null),
      stabilityDays: s.halfLife ?? defaultStabilityDays(gNode),
      retentionFactor: round6(st.decayFactor),
      practiceCount: practiceCountBySkill[s.id] ?? (st.rawSp > 0 ? 1 : 0),
      lensCoverage: effectiveMastery > 0 ? [lens] : [],
      masteryByLens: byLens,
      fragility,
      verifiedTransferBridges: [],
      activeObstructions: [],
      resolvedObstructions: [],
      metaMap: toMetaMapSkillProgress(st),
    }

    if (gNode?.kind === 'portal' && effectiveMastery > 0) {
      for (const invId of gNode.invariantIds) {
        const m = invLensAccumulator.get(invId) ?? {}
        m[lens] = Math.max(m[lens] ?? 0, round6(effectiveMastery * 0.85))
        invLensAccumulator.set(invId, m)
        const ld = lastDateBySkill[s.id]
        if (ld && (!invLastDate.get(invId) || ld > invLastDate.get(invId)!)) {
          invLastDate.set(invId, ld)
        }
        invCount.set(invId, (invCount.get(invId) ?? 0) + (practiceCountBySkill[s.id] ?? 1))
      }
    }
  }

  for (const [invId, lensMap] of invLensAccumulator) {
    const invNode = graph.getInvariant(invId)
    if (!invNode) continue
    const mastery = aggregateNodeMastery(lensMap, [], 'invariant')
    const fragility = computeEpistemicFragility(lensMap, [], 'invariant')
    const lensCoverage = (Object.keys(lensMap) as DomainLens[]).sort()
    const uncertainty = round6(
      Math.max(0.05, 1 - (0.3 + 0.5 * mastery + 0.1 * Math.min(3, lensCoverage.length))),
    )
    nodes[invId] = {
      nodeId: invId,
      mastery,
      peakMastery: mastery,
      uncertainty,
      confidence: round6(1 - uncertainty),
      lastPracticedAt: invLastDate.get(invId) ?? asOf,
      stabilityDays: defaultStabilityDays(invNode),
      retentionFactor: 1,
      practiceCount: invCount.get(invId) ?? 1,
      lensCoverage,
      masteryByLens: lensMap,
      fragility,
      verifiedTransferBridges: [],
      activeObstructions: [],
      resolvedObstructions: [],
    }
  }

  return {
    version: LEARNER_STATE_VERSION,
    learnerId: learnerMeta.learnerId,
    ...(learnerMeta.displayName ? { displayName: learnerMeta.displayName } : {}),
    ...(learnerMeta.birthDate ? { birthDate: learnerMeta.birthDate } : {}),
    asOf,
    nodes,
    completedActivityCounts: actCounts,
    passedProbeIds: [],
    verifiedIsomorphismIds: [],
    unlockedSynthesisIds: [],
    misconceptionLog: [],
    pendingOutcomes: proj.pending.map((p) => ({
      activityId: p.activity,
      tier: p.tier,
      loggedAt: asOf,
      dueAt: p.dueDate,
      poolSp: p.poolSp,
    })),
  }
}

/** Deterministic, lossless plain-JSON snapshot serializer. */
export function serializeLearnerState(state: LearnerState): string {
  return JSON.stringify(state)
}

/** Deterministic, validated plain-JSON snapshot deserializer. */
export function deserializeLearnerState(serialized: string): LearnerState {
  const parsed: unknown = JSON.parse(serialized)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Invalid LearnerState snapshot payload')
  }
  const p = parsed as Record<string, unknown>
  if (
    typeof p.version !== 'number' ||
    !Number.isFinite(p.version) ||
    typeof p.learnerId !== 'string' ||
    typeof p.asOf !== 'string' ||
    typeof p.nodes !== 'object' ||
    p.nodes === null ||
    Array.isArray(p.nodes) ||
    typeof p.completedActivityCounts !== 'object' ||
    p.completedActivityCounts === null ||
    Array.isArray(p.completedActivityCounts) ||
    !Array.isArray(p.passedProbeIds) ||
    !Array.isArray(p.verifiedIsomorphismIds) ||
    !Array.isArray(p.unlockedSynthesisIds) ||
    !Array.isArray(p.misconceptionLog) ||
    (p.pendingOutcomes !== undefined && !Array.isArray(p.pendingOutcomes))
  ) {
    throw new Error('Invalid LearnerState snapshot payload')
  }
  return parsed as LearnerState
}

function uniqueSorted(xs: readonly string[]): string[] {
  return [...new Set(xs)].sort()
}
