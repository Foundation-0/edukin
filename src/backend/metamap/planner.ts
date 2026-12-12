// Adaptive Cold-Start Orientation, Balanced Daily Loop & Frontier Path Planner.
//
// Ports and upgrades MetaMap's Orientation, DailyLoop, and progression pathing
// over the cross-disciplinary UnifiedConceptGraph:
//  1. startOrientation / answerOrientationQuestion / applyOrientationToLearnerState:
//     Bayesian-monotone DAG cutpoint selection maximizing expected Shannon entropy
//     reduction across ancestor/descendant cones with cross-lens diversity.
//  2. buildDailyLoop: time-budgeted, prerequisite-honest daily session mixing
//     obstruction repair, spaced review / substrate reinforcement, cross-domain
//     anti-fragility transfer, multi-parent synthesis, and ZPD frontier building.
//  3. planPathToTarget: optimal topological prerequisite + substrate + portal +
//     isomorphism trajectory from any starting profile to deep frontier targets.

import { primaryLensOfNode, type UnifiedConceptGraph } from '../graph'
import type {
  ActivitySpec,
  ComplexityTier,
  DomainLens,
  GraphNode,
  LearnerState,
  LearningPathPlan,
  LearningPathStep,
  NodeMasteryRecord,
  OrientationNodePosterior,
  OrientationQuestion,
  OrientationResponse,
  OrientationState,
  ProbeSpec,
  RecommendationSlotKind,
  RecommendedSessionItem,
  SessionRecommendation,
  SpineId,
} from '../types'
import {
  advanceLearnerTime,
  aggregateNodeMastery,
  computeEpistemicFragility,
  createInitialLearnerState,
} from './mastery'

const round6 = (x: number): number => Math.round(x * 1_000_000) / 1_000_000

function binaryEntropy(p: number): number {
  const c = Math.max(1e-6, Math.min(1 - 1e-6, p))
  return -(c * Math.log2(c) + (1 - c) * Math.log2(1 - c))
}

function defaultPriorByTier(tier: ComplexityTier, isRoot: boolean): number {
  if (isRoot) return 0.62
  const table: Record<ComplexityTier, number> = {
    1: 0.56,
    2: 0.46,
    3: 0.36,
    4: 0.25,
    5: 0.14,
    6: 0.08,
  }
  return table[tier]
}

export interface StartOrientationOptions {
  readonly sessionId?: string
  readonly learnerId: string
  readonly startedAt?: string
  readonly maxQuestions?: number
  /** Optional candidate node subset to scope orientation (defaults to all graph nodes). */
  readonly candidateNodeIds?: readonly string[]
  /** Optional existing learner state to warm-start priors. */
  readonly initialState?: LearnerState
  /** Per-node mean binary entropy convergence threshold in bits (default 0.32). */
  readonly convergenceEntropyPerNode?: number
}

interface DagClosures {
  readonly nodeIds: readonly string[]
  readonly ancestors: ReadonlyMap<string, ReadonlyMap<string, number>> // node -> (ancestor -> hopDist)
  readonly descendants: ReadonlyMap<string, ReadonlyMap<string, number>> // node -> (descendant -> hopDist)
}

function buildDagClosures(
  graph: UnifiedConceptGraph,
  scopedIds?: readonly string[],
): DagClosures {
  const allowedSet = scopedIds ? new Set(scopedIds.filter((id) => graph.hasNode(id))) : null
  const nodes = graph
    .getAllNodes()
    .filter((n) => !allowedSet || allowedSet.has(n.id))
  const nodeIds = nodes.map((n) => n.id)
  const idSet = new Set(nodeIds)

  const ancestors = new Map<string, Map<string, number>>()
  const descendants = new Map<string, Map<string, number>>()

  for (const id of nodeIds) {
    // BFS backward over prerequisite + specialization + conjunctive/composition hyperedges
    const ancMap = new Map<string, number>()
    const qBack: Array<{ cur: string; dist: number }> = [{ cur: id, dist: 0 }]
    while (qBack.length > 0) {
      const { cur, dist } = qBack.shift()!
      if (dist >= 5) continue
      const parents: string[] = []
      for (const e of graph.getIncomingEdges(cur, ['prerequisite', 'specialization'])) {
        if (idSet.has(e.from)) parents.push(e.from)
      }
      for (const he of graph.getHyperEdgesTargeting(cur)) {
        for (const s of he.sources) if (idSet.has(s)) parents.push(s)
      }
      for (const p of parents) {
        if (p === id || ancMap.has(p)) continue
        ancMap.set(p, dist + 1)
        qBack.push({ cur: p, dist: dist + 1 })
      }
    }
    ancestors.set(id, ancMap)

    // BFS forward over prerequisite + specialization + hyperedges
    const descMap = new Map<string, number>()
    const qFwd: Array<{ cur: string; dist: number }> = [{ cur: id, dist: 0 }]
    while (qFwd.length > 0) {
      const { cur, dist } = qFwd.shift()!
      if (dist >= 5) continue
      const children: string[] = []
      for (const e of graph.getOutgoingEdges(cur, ['prerequisite', 'specialization'])) {
        if (idSet.has(e.to)) children.push(e.to)
      }
      for (const he of graph.getHyperEdgesFromSource(cur)) {
        if (idSet.has(he.target)) children.push(he.target)
      }
      for (const c of children) {
        if (c === id || descMap.has(c)) continue
        descMap.set(c, dist + 1)
        qFwd.push({ cur: c, dist: dist + 1 })
      }
    }
    descendants.set(id, descMap)
  }

  return { nodeIds, ancestors, descendants }
}

function projectPosteriorUpdate(
  closures: DagClosures,
  posteriors: Readonly<Record<string, OrientationNodePosterior>>,
  pivId: string,
  passed: boolean,
  confidenceWeight = 1,
): Record<string, OrientationNodePosterior> {
  const next: Record<string, OrientationNodePosterior> = { ...posteriors }
  const w = Math.max(0.35, Math.min(1, confidenceWeight))
  const curPiv = posteriors[pivId] ?? { mean: 0.5, uncertainty: 1 }

  if (passed) {
    const mean = round6(curPiv.mean + w * (0.92 - curPiv.mean))
    next[pivId] = { mean, uncertainty: round6(binaryEntropy(mean)) }
    const anc = closures.ancestors.get(pivId)
    if (anc) {
      for (const [aid, dist] of anc) {
        const prev = next[aid] ?? { mean: 0.5, uncertainty: 1 }
        const pull = Math.pow(0.76, dist - 1) * 0.78 * w
        const target = Math.max(prev.mean, prev.mean + pull * (0.9 - prev.mean))
        const m = round6(Math.min(0.96, target))
        next[aid] = { mean: m, uncertainty: round6(binaryEntropy(m)) }
      }
    }
  } else {
    const mean = round6(curPiv.mean * (1 - 0.86 * w))
    next[pivId] = { mean, uncertainty: round6(binaryEntropy(mean)) }
    const desc = closures.descendants.get(pivId)
    if (desc) {
      for (const [did, dist] of desc) {
        const prev = next[did] ?? { mean: 0.5, uncertainty: 1 }
        const damp = Math.pow(0.78, dist - 1) * 0.82 * w
        const m = round6(Math.max(0.03, prev.mean * (1 - damp)))
        next[did] = { mean: m, uncertainty: round6(binaryEntropy(m)) }
      }
    }
  }
  return next
}

function totalPosteriorEntropy(
  nodeIds: readonly string[],
  posteriors: Readonly<Record<string, OrientationNodePosterior>>,
): number {
  let sum = 0
  for (const id of nodeIds) {
    const p = posteriors[id]
    sum += p ? binaryEntropy(p.mean) : 1
  }
  return round6(sum)
}

function estimateFrontierNodes(
  graph: UnifiedConceptGraph,
  nodeIds: readonly string[],
  posteriors: Readonly<Record<string, OrientationNodePosterior>>,
): string[] {
  const idSet = new Set(nodeIds)
  const frontier: Array<{ id: string; score: number }> = []
  for (const id of nodeIds) {
    const p = posteriors[id]?.mean ?? 0.5
    if (p >= 0.58) continue
    const prereqs = graph
      .getIncomingEdges(id, ['prerequisite'])
      .filter((e) => idSet.has(e.from))
    const prereqsMet = prereqs.every((e) => (posteriors[e.from]?.mean ?? 0.5) >= 0.52)
    if (!prereqsMet) continue
    const outDeg = graph.getOutgoingEdges(id, ['prerequisite', 'specialization']).length
    frontier.push({ id, score: p + 0.05 * Math.min(8, outDeg) })
  }
  return frontier
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 16)
    .map((x) => x.id)
}

function selectBestCutpointQuestion(
  graph: UnifiedConceptGraph,
  closures: DagClosures,
  posteriors: Readonly<Record<string, OrientationNodePosterior>>,
  askedIds: ReadonlySet<string>,
  askedLenses: ReadonlyMap<DomainLens, number>,
  questionIndex: number,
): OrientationQuestion | null {
  const currentEntropy = totalPosteriorEntropy(closures.nodeIds, posteriors)
  let bestNode: GraphNode | null = null
  let bestEig = -1
  let bestRankScore = -1

  for (const id of closures.nodeIds) {
    if (askedIds.has(id)) continue
    const node = graph.getNode(id)
    if (!node) continue
    const p = posteriors[id]?.mean ?? 0.5
    // Skip nodes already near certainty unless graph is tiny
    if ((p < 0.06 || p > 0.94) && closures.nodeIds.length > 8) continue

    const passPost = projectPosteriorUpdate(closures, posteriors, id, true, 1)
    const failPost = projectPosteriorUpdate(closures, posteriors, id, false, 1)
    const expectedAfter =
      p * totalPosteriorEntropy(closures.nodeIds, passPost) +
      (1 - p) * totalPosteriorEntropy(closures.nodeIds, failPost)
    const eig = Math.max(0, currentEntropy - expectedAfter)

    const lens = primaryLensOfNode(node)
    const timesLensAsked = askedLenses.get(lens) ?? 0
    const lensDiversityMult = 1 / (1 + 0.28 * timesLensAsked)
    const rankScore = eig * lensDiversityMult

    if (
      rankScore > bestRankScore + 1e-9 ||
      (Math.abs(rankScore - bestRankScore) <= 1e-9 && bestNode && id < bestNode.id)
    ) {
      bestRankScore = rankScore
      bestEig = eig
      bestNode = node
    }
  }

  if (!bestNode || bestEig <= 1e-4) return null
  const probes = graph.getProbesForNode(bestNode.id)
  const chosenProbe: ProbeSpec | undefined = probes[0]
  const lens = primaryLensOfNode(bestNode)

  return {
    questionId: `orient.q${questionIndex + 1}.${bestNode.id}`,
    nodeId: bestNode.id,
    title: chosenProbe ? chosenProbe.title : `Diagnostic Check: ${bestNode.title}`,
    prompt: chosenProbe
      ? chosenProbe.prompt
      : `Demonstrate operational competence on '${bestNode.title}' (${bestNode.summary})`,
    lens,
    complexityTier: bestNode.complexityTier,
    ...(chosenProbe ? { probeId: chosenProbe.id } : {}),
    expectedInformationGain: round6(bestEig),
  }
}

/**
 * Start an adaptive cold-start orientation session over the concept DAG.
 */
export function startOrientation(
  graph: UnifiedConceptGraph,
  options: StartOrientationOptions,
): OrientationState {
  const closures = buildDagClosures(graph, options.candidateNodeIds)
  const maxQuestions = Math.max(1, options.maxQuestions ?? 10)
  const startedAt = options.startedAt ?? options.initialState?.asOf ?? '2026-08-05'
  const convPerNode = options.convergenceEntropyPerNode ?? 0.32

  const posteriors: Record<string, OrientationNodePosterior> = {}
  for (const id of closures.nodeIds) {
    const node = graph.getNode(id)!
    const known = options.initialState?.nodes[id]
    const mean =
      known && known.practiceCount > 0
        ? Math.max(0.05, Math.min(0.95, known.mastery))
        : defaultPriorByTier(
            node.complexityTier,
            node.kind === 'substrate' && node.isRoot,
          )
    posteriors[id] = {
      mean: round6(mean),
      uncertainty: round6(binaryEntropy(mean)),
    }
  }

  const entropyRemaining = totalPosteriorEntropy(closures.nodeIds, posteriors)
  const meanEntropy =
    closures.nodeIds.length > 0 ? entropyRemaining / closures.nodeIds.length : 0
  const nextQuestion =
    meanEntropy <= convPerNode
      ? null
      : selectBestCutpointQuestion(
          graph,
          closures,
          posteriors,
          new Set(),
          new Map(),
          0,
        )

  return {
    sessionId: options.sessionId ?? `orient.${options.learnerId}`,
    learnerId: options.learnerId,
    startedAt,
    status: nextQuestion === null ? 'converged' : 'in_progress',
    maxQuestions,
    questionsAsked: nextQuestion ? [nextQuestion] : [],
    responses: [],
    posteriorByNode: posteriors,
    estimatedFrontierNodeIds: estimateFrontierNodes(graph, closures.nodeIds, posteriors),
    nextQuestion,
    entropyRemaining,
  }
}

/**
 * Process a learner's pass/fail diagnostic answer, propagate monotone Bayesian
 * updates across DAG ancestors/descendants, and pick the next optimal cutpoint.
 */
export function answerOrientationQuestion(
  graph: UnifiedConceptGraph,
  orientation: OrientationState,
  response: Omit<OrientationResponse, 'questionId' | 'nodeId'> & {
    readonly questionId?: string
    readonly nodeId?: string
  },
  options: { readonly convergenceEntropyPerNode?: number } = {},
): OrientationState {
  if (orientation.status !== 'in_progress' || !orientation.nextQuestion) {
    return orientation
  }

  const activeQ = orientation.nextQuestion
  const nodeId = response.nodeId ?? activeQ.nodeId
  const questionId = response.questionId ?? activeQ.questionId
  const scopedNodeIds = Object.keys(orientation.posteriorByNode)
  const closures = buildDagClosures(graph, scopedNodeIds)

  const confWeight =
    response.confidenceSelfReport !== undefined
      ? 0.5 + 0.5 * Math.max(0, Math.min(1, response.confidenceSelfReport))
      : 1
  const updatedPosteriors = projectPosteriorUpdate(
    closures,
    orientation.posteriorByNode,
    nodeId,
    response.passed,
    confWeight,
  )

  const fullResponse: OrientationResponse = {
    questionId,
    nodeId,
    passed: response.passed,
    ...(response.confidenceSelfReport !== undefined
      ? { confidenceSelfReport: response.confidenceSelfReport }
      : {}),
    answeredAt: response.answeredAt,
  }
  const responses = [...orientation.responses, fullResponse]
  const entropyRemaining = totalPosteriorEntropy(closures.nodeIds, updatedPosteriors)
  const convPerNode = options.convergenceEntropyPerNode ?? 0.32
  const meanEntropy =
    closures.nodeIds.length > 0 ? entropyRemaining / closures.nodeIds.length : 0
  const frontier = estimateFrontierNodes(graph, closures.nodeIds, updatedPosteriors)

  if (meanEntropy <= convPerNode) {
    return {
      ...orientation,
      status: 'converged',
      responses,
      posteriorByNode: updatedPosteriors,
      estimatedFrontierNodeIds: frontier,
      nextQuestion: null,
      entropyRemaining,
    }
  }

  if (responses.length >= orientation.maxQuestions) {
    return {
      ...orientation,
      status: 'max_questions_reached',
      responses,
      posteriorByNode: updatedPosteriors,
      estimatedFrontierNodeIds: frontier,
      nextQuestion: null,
      entropyRemaining,
    }
  }

  const askedSet = new Set(orientation.questionsAsked.map((q) => q.nodeId))
  askedSet.add(nodeId)
  const lensCounts = new Map<DomainLens, number>()
  for (const q of orientation.questionsAsked) {
    lensCounts.set(q.lens, (lensCounts.get(q.lens) ?? 0) + 1)
  }

  const nextQ = selectBestCutpointQuestion(
    graph,
    closures,
    updatedPosteriors,
    askedSet,
    lensCounts,
    orientation.questionsAsked.length,
  )

  if (!nextQ) {
    return {
      ...orientation,
      status: 'converged',
      responses,
      posteriorByNode: updatedPosteriors,
      estimatedFrontierNodeIds: frontier,
      nextQuestion: null,
      entropyRemaining,
    }
  }

  return {
    ...orientation,
    status: 'in_progress',
    questionsAsked: [...orientation.questionsAsked, nextQ],
    responses,
    posteriorByNode: updatedPosteriors,
    estimatedFrontierNodeIds: frontier,
    nextQuestion: nextQ,
    entropyRemaining,
  }
}

/**
 * Materialize an OrientationState's inferred posteriors into a LearnerState
 * so daily loop and path planning start immediately at the learner's frontier.
 */
export function applyOrientationToLearnerState(
  graph: UnifiedConceptGraph,
  orientation: OrientationState,
  baseState?: LearnerState,
): LearnerState {
  const asOf =
    orientation.responses[orientation.responses.length - 1]?.answeredAt ??
    orientation.startedAt
  const base =
    baseState ??
    createInitialLearnerState({
      learnerId: orientation.learnerId,
      asOf,
    })

  const directlyTested = new Set(orientation.responses.filter((r) => r.passed).map((r) => r.nodeId))
  const nodes: Record<string, NodeMasteryRecord> = { ...base.nodes }

  for (const [nodeId, post] of Object.entries(orientation.posteriorByNode)) {
    // Only seed nodes with substantive positive posterior belief above cold baseline
    if (post.mean < 0.55 && !directlyTested.has(nodeId)) continue
    if (nodes[nodeId] && nodes[nodeId].mastery >= post.mean) continue

    const node = graph.getNode(nodeId)
    if (!node) continue
    const lens = primaryLensOfNode(node)
    const seededLensMastery = round6(post.mean * 0.88)
    const byLens: Record<string, number> = { [lens]: seededLensMastery }
    const mastery = aggregateNodeMastery(byLens, [], node.kind)
    const fragility = computeEpistemicFragility(byLens, [], node.kind)

    nodes[nodeId] = {
      nodeId,
      mastery,
      peakMastery: mastery,
      uncertainty: round6(Math.max(0.12, post.uncertainty * 0.75)),
      confidence: round6(1 - Math.max(0.12, post.uncertainty * 0.75)),
      lastPracticedAt: asOf,
      stabilityDays: directlyTested.has(nodeId) ? 28 : 18,
      retentionFactor: 1,
      practiceCount: directlyTested.has(nodeId) ? 1 : 0,
      lensCoverage: [lens],
      masteryByLens: byLens,
      fragility,
      verifiedTransferBridges: [],
      activeObstructions: [],
      resolvedObstructions: [],
    }
  }

  return {
    ...base,
    asOf,
    nodes,
  }
}

// ---------------------------------------------------------------------------
// 2. Balanced Daily Session Loop (buildDailyLoop)
// ---------------------------------------------------------------------------

export interface DailyLoopOptions {
  readonly asOf?: string
  readonly timeBudgetMinutes?: number
  readonly maxItems?: number
  /** Optional long-term target concept to bias ZPD frontier building toward. */
  readonly goalNodeId?: string
  /** Mastery threshold used when checking prerequisite unlock readiness (default 0.30). */
  readonly prerequisiteThreshold?: number
}

function isNodePrerequisiteReady(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  nodeId: string,
  defaultThreshold: number,
): boolean {
  for (const edge of graph.getIncomingEdges(nodeId, ['prerequisite'])) {
    if (edge.edgeType !== 'prerequisite') continue
    // Band gates for band >= 2 do not block initial entry into a skill!
    if (edge.targetBand !== undefined && edge.targetBand >= 2) continue
    const rec = state.nodes[edge.from]
    const curMastery = rec?.mastery ?? 0
    const curLevel = rec?.metaMap?.verifiedLevel ?? rec?.metaMap?.level ?? 0
    if (edge.requiredLevel !== undefined && rec?.metaMap) {
      if (curLevel < edge.requiredLevel) {
        return false
      }
    } else {
      const req = Math.min(0.6, edge.requiredMastery ?? defaultThreshold)
      if (curMastery + 1e-9 < req) return false
    }
  }
  return true
}

function isActivityPrerequisiteReady(
  state: LearnerState,
  act: ActivitySpec,
  defaultThreshold: number,
): boolean {
  if (act.prerequisiteGates && act.prerequisiteGates.length > 0) {
    for (const gate of act.prerequisiteGates) {
      const rec = state.nodes[gate.nodeId]
      const curMastery = rec?.mastery ?? 0
      const curLevel = rec?.metaMap?.verifiedLevel ?? rec?.metaMap?.level ?? 0
      if (gate.requiredLevel !== undefined && rec?.metaMap && curLevel >= gate.requiredLevel) {
        continue
      }
      const req = Math.min(0.6, gate.requiredMastery ?? defaultThreshold)
      if (curMastery + 1e-9 < req) return false
    }
    return true
  }
  return act.prerequisiteNodeIds.every(
    (pid) => (state.nodes[pid]?.mastery ?? 0) + 1e-9 >= defaultThreshold,
  )
}

function bestActivityForNode(
  graph: UnifiedConceptGraph,
  state: LearnerState,
  nodeId: string,
  maxMinutes: number,
  prereqThreshold: number,
  preferredLens?: DomainLens,
): ActivitySpec | undefined {
  const candidates = graph
    .getActivitiesForNode(nodeId)
    .filter(
      (a) =>
        a.estimatedMinutes <= maxMinutes &&
        isActivityPrerequisiteReady(state, a, prereqThreshold),
    )
  if (candidates.length === 0) return undefined
  return candidates.sort((a, b) => {
    const aLensMatch = preferredLens && a.primaryLens === preferredLens ? 1 : 0
    const bLensMatch = preferredLens && b.primaryLens === preferredLens ? 1 : 0
    if (aLensMatch !== bLensMatch) return bLensMatch - aLensMatch
    const aCount = state.completedActivityCounts[a.id] ?? 0
    const bCount = state.completedActivityCounts[b.id] ?? 0
    if (aCount !== bCount) return aCount - bCount
    return a.estimatedMinutes - b.estimatedMinutes || a.id.localeCompare(b.id)
  })[0]
}

/**
 * Construct a balanced, time-budgeted daily session mixing:
 * - obstruction_repair (active regime/misconception bottlenecks),
 * - spaced_review & substrate_reinforcement (decaying concepts & substrates),
 * - cross_domain_transfer (clearing single-lens epistemic fragility),
 * - multi_parent_synthesis (ready HyperEdge compositions / Edumon fieldwork / MetaMap projects),
 * - frontier_zpd (prerequisite-ready next frontier steps).
 */
export function buildDailyLoop(
  graph: UnifiedConceptGraph,
  rawState: LearnerState,
  options: DailyLoopOptions = {},
): SessionRecommendation {
  const asOf = options.asOf ?? rawState.asOf
  const state = asOf > rawState.asOf ? advanceLearnerTime(graph, rawState, asOf) : rawState
  const budget = Math.max(1, options.timeBudgetMinutes ?? 45)
  const maxItems = Math.max(1, options.maxItems ?? 6)
  const prereqThreshold = options.prerequisiteThreshold ?? 0.25

  const fragileNodeIds = Object.values(state.nodes)
    .filter((n) => n.mastery >= 0.15 && n.fragility >= 0.5)
    .sort((a, b) => b.fragility * b.mastery - a.fragility * a.mastery || a.nodeId.localeCompare(b.nodeId))
    .map((n) => n.nodeId)

  const decayingNodeIds = Object.values(state.nodes)
    .filter((n) => n.peakMastery >= 0.15 && n.retentionFactor < 0.86)
    .sort(
      (a, b) =>
        a.retentionFactor - b.retentionFactor ||
        b.peakMastery - a.peakMastery ||
        a.nodeId.localeCompare(b.nodeId),
    )
    .map((n) => n.nodeId)

  const synthesisStatuses = graph.getSynthesisReadiness(state, {
    defaultRequiredMastery: prereqThreshold,
  })
  const readySyntheses = synthesisStatuses.filter((s) => s.status === 'ready')
  const readySynthesisIds = readySyntheses.map((s) => s.hyperEdgeId)

  // Optional goal ancestor focus set
  const goalAncestors = new Set<string>()
  if (options.goalNodeId && graph.hasNode(options.goalNodeId)) {
    goalAncestors.add(options.goalNodeId)
    for (const anc of graph.getAncestors(options.goalNodeId, { includePortalProjections: true })) {
      goalAncestors.add(anc.id)
    }
  }

  const candidatePool: RecommendedSessionItem[] = []

  // 1. Obstruction repair candidates
  for (const rec of Object.values(state.nodes)) {
    if (rec.activeObstructions.length === 0) continue
    const node = graph.getNode(rec.nodeId)
    if (!node) continue
    const obsId = rec.activeObstructions[0]
    const probe = graph.getProbesForNode(node.id).find(
      (p) => p.obstructionIds?.includes(obsId) || !state.passedProbeIds.includes(p.id),
    )
    const act = bestActivityForNode(graph, state, node.id, Math.min(25, budget), prereqThreshold)
    const mins = probe ? 10 : act ? act.estimatedMinutes : 12
    if (mins <= budget) {
      candidatePool.push({
        slotKind: 'obstruction_repair',
        targetNodeIds: [node.id],
        lens: primaryLensOfNode(node),
        ...(act ? { activityId: act.id } : {}),
        ...(probe ? { probeId: probe.id } : {}),
        estimatedMinutes: mins,
        priorityScore: round6(0.96 + 0.03 * rec.activeObstructions.length),
        addressesFragility: false,
        addressesObstructionId: obsId,
        rationale: `Resolve boundary obstruction '${obsId}' on ${node.title} using scoped counterexample repair.`,
      })
    }
  }

  // 2. Spaced review & substrate reinforcement candidates
  for (const nid of decayingNodeIds) {
    const rec = state.nodes[nid]!
    const node = graph.getNode(nid)
    if (!node) continue
    const slotKind: RecommendationSlotKind =
      node.kind === 'substrate' ? 'substrate_reinforcement' : 'spaced_review'
    const probe = graph.getProbesForNode(nid)[0]
    const act = bestActivityForNode(graph, state, nid, Math.min(25, budget), prereqThreshold)
    const mins = probe ? 8 : act ? Math.min(20, act.estimatedMinutes) : 10
    if (mins > budget) continue
    const urgency = (1 - rec.retentionFactor) * (node.kind === 'substrate' ? 1.15 : 1)
    candidatePool.push({
      slotKind,
      targetNodeIds: [nid],
      lens: primaryLensOfNode(node),
      ...(act ? { activityId: act.id } : {}),
      ...(probe ? { probeId: probe.id } : {}),
      estimatedMinutes: mins,
      priorityScore: round6(Math.min(0.94, 0.72 + 0.35 * urgency)),
      addressesFragility: false,
      rationale: `Restore decaying ${node.kind} '${node.title}' (retention ${(rec.retentionFactor * 100).toFixed(0)}%, half-life ${rec.stabilityDays}d).`,
    })
  }

  // 3. Cross-domain transfer candidates (anti-fragility)
  for (const nid of fragileNodeIds) {
    const rec = state.nodes[nid]!
    const node = graph.getNode(nid)
    if (!node) continue
    const coveredSet = new Set(rec.lensCoverage)
    const sourceLens = rec.lensCoverage[0] ?? primaryLensOfNode(node)

    // Look for an executable transfer probe or CrossLensBridge into a disjoint unpracticed lens
    const transferProbe = graph
      .getProbesForNode(nid)
      .find(
        (p) =>
          p.oracleClass === 'transfer' &&
          p.targetLens &&
          !coveredSet.has(p.targetLens),
      )

    const bridges = graph
      .discoverCrossLensBridges(nid)
      .filter(
        (b) =>
          !coveredSet.has(b.targetLens) &&
          isNodePrerequisiteReady(graph, state, b.targetNodeId, prereqThreshold),
      )

    if (transferProbe && transferProbe.targetLens) {
      const mins = Math.min(15, budget)
      candidatePool.push({
        slotKind: 'cross_domain_transfer',
        targetNodeIds: [...transferProbe.targetNodeIds],
        lens: transferProbe.lens,
        targetLens: transferProbe.targetLens,
        probeId: transferProbe.id,
        ...(transferProbe.isomorphismId ? { isomorphismId: transferProbe.isomorphismId } : {}),
        estimatedMinutes: mins,
        priorityScore: round6(Math.min(0.93, 0.7 + 0.25 * rec.fragility)),
        addressesFragility: true,
        rationale: `Clear single-lens fragility (${rec.fragility.toFixed(2)}) on ${node.title} via transfer probe ${transferProbe.lens} -> ${transferProbe.targetLens}.`,
      })
    } else if (bridges.length > 0) {
      const br =
        bridges.find((b) => b.bridgeKind === 'executable_isomorphism') ?? bridges[0]
      const peerAct = bestActivityForNode(
        graph,
        state,
        br.targetNodeId,
        Math.min(25, budget),
        prereqThreshold,
        br.targetLens,
      )
      const peerProbe = graph.getProbesForNode(br.targetNodeId)[0]
      const mins = peerProbe ? 12 : peerAct ? Math.min(25, peerAct.estimatedMinutes) : 12
      if (mins <= budget) {
        candidatePool.push({
          slotKind: 'cross_domain_transfer',
          targetNodeIds: unique([nid, br.targetNodeId, br.invariantId].filter((x) => graph.hasNode(x))),
          lens: sourceLens,
          targetLens: br.targetLens,
          ...(peerAct ? { activityId: peerAct.id } : {}),
          ...(peerProbe ? { probeId: peerProbe.id } : {}),
          ...(br.isomorphismId ? { isomorphismId: br.isomorphismId } : {}),
          estimatedMinutes: mins,
          priorityScore: round6(Math.min(0.92, 0.68 + 0.25 * rec.fragility)),
          addressesFragility: true,
          rationale: `Corroborate '${node.title}' across disjoint lens '${br.targetLens}' (fragility ${rec.fragility.toFixed(2)}).`,
        })
      }
    }
  }

  // 4. Multi-parent synthesis candidates
  for (const syn of readySyntheses) {
    const he = graph.getHyperEdge(syn.hyperEdgeId)
    const targetNode = graph.getNode(syn.targetNodeId)
    if (!he || !targetNode) continue
    const act =
      (he.activityId ? graph.getActivity(he.activityId) : undefined) ??
      bestActivityForNode(graph, state, targetNode.id, budget, prereqThreshold)
    const mins = act && act.estimatedMinutes <= budget ? act.estimatedMinutes : Math.min(20, budget)
    candidatePool.push({
      slotKind: 'multi_parent_synthesis',
      targetNodeIds: [targetNode.id, ...he.sources],
      lens: primaryLensOfNode(targetNode),
      ...(act && act.estimatedMinutes <= budget ? { activityId: act.id } : {}),
      ...(he.probeId ? { probeId: he.probeId } : {}),
      hyperEdgeId: he.id,
      estimatedMinutes: mins,
      priorityScore: round6(0.84 + (goalAncestors.has(targetNode.id) ? 0.08 : 0)),
      addressesFragility: true,
      rationale: `All ${he.sources.length} parent concepts ready to synthesize '${targetNode.title}' (${he.synthesisCondition}).`,
    })
  }

  // 5. ZPD Frontier building candidates
  for (const node of graph.getAllNodes()) {
    const cur = state.nodes[node.id]?.mastery ?? 0
    if (cur >= 0.72) continue
    if (!isNodePrerequisiteReady(graph, state, node.id, prereqThreshold)) continue

    const act = bestActivityForNode(graph, state, node.id, budget, prereqThreshold)
    const probe = graph
      .getProbesForNode(node.id)
      .find((p) => !state.passedProbeIds.includes(p.id))
    const mins = act
      ? act.estimatedMinutes
      : probe
        ? 10
        : Math.min(15, budget)
    if (mins > budget) continue

    const outUnlockCount = graph.getOutgoingEdges(node.id, ['prerequisite', 'specialization']).length
    const inGoalCone = goalAncestors.has(node.id) ? 0.16 : 0
    const zpdSweetSpot = cur > 0.05 && cur < 0.55 ? 0.06 : 0
    const tierEase = (6 - node.complexityTier) * 0.015
    const score = Math.min(
      0.9,
      0.55 + inGoalCone + zpdSweetSpot + tierEase + 0.012 * Math.min(10, outUnlockCount),
    )

    candidatePool.push({
      slotKind: 'frontier_zpd',
      targetNodeIds: [node.id],
      lens: primaryLensOfNode(node),
      ...(act ? { activityId: act.id } : {}),
      ...(probe ? { probeId: probe.id } : {}),
      estimatedMinutes: mins,
      priorityScore: round6(score),
      addressesFragility: false,
      rationale: `ZPD frontier build on '${node.title}' (tier ${node.complexityTier}, unlocks ${outUnlockCount} downstream concept(s)).`,
    })
  }

  // Greedy diverse packing within timeBudgetMinutes:
  // First pass picks the top item from each available distinct slotKind to ensure a balanced loop;
  // second pass fills remaining minutes by highest priorityScore without duplicating target primary nodes.
  candidatePool.sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      a.estimatedMinutes - b.estimatedMinutes ||
      (a.targetNodeIds[0] ?? '').localeCompare(b.targetNodeIds[0] ?? ''),
  )

  const selected: RecommendedSessionItem[] = []
  const usedPrimaryNodes = new Set<string>()
  const usedKinds = new Set<RecommendationSlotKind>()
  let usedMinutes = 0

  const slotOrder: readonly RecommendationSlotKind[] = [
    'obstruction_repair',
    'spaced_review',
    'substrate_reinforcement',
    'cross_domain_transfer',
    'multi_parent_synthesis',
    'frontier_zpd',
  ]

  for (const kind of slotOrder) {
    if (selected.length >= maxItems) break
    const match = candidatePool.find(
      (c) =>
        c.slotKind === kind &&
        c.estimatedMinutes + usedMinutes <= budget &&
        !usedPrimaryNodes.has(c.targetNodeIds[0]),
    )
    if (match) {
      selected.push(match)
      usedKinds.add(kind)
      usedPrimaryNodes.add(match.targetNodeIds[0])
      usedMinutes += match.estimatedMinutes
    }
  }

  for (const cand of candidatePool) {
    if (selected.length >= maxItems) break
    if (selected.includes(cand)) continue
    if (usedPrimaryNodes.has(cand.targetNodeIds[0])) continue
    if (cand.estimatedMinutes + usedMinutes > budget) continue
    selected.push(cand)
    usedKinds.add(cand.slotKind)
    usedPrimaryNodes.add(cand.targetNodeIds[0])
    usedMinutes += cand.estimatedMinutes
  }

  const summaryParts = [...usedKinds].map((k) => k.replace(/_/g, ' '))
  const focusSummary =
    selected.length === 0
      ? `No eligible items fit ${budget}m budget as of ${asOf}.`
      : `Balanced ${usedMinutes}m/${budget}m session across ${selected.length} item(s): ${summaryParts.join(', ')}.`

  return {
    learnerId: state.learnerId,
    asOf,
    timeBudgetMinutes: budget,
    totalEstimatedMinutes: usedMinutes,
    items: selected,
    fragileNodeIds,
    decayingNodeIds,
    readySynthesisIds,
    focusSummary,
  }
}

// ---------------------------------------------------------------------------
// 3. Frontier Trajectory Path Planner (planPathToTarget)
// ---------------------------------------------------------------------------

export interface PathPlanOptions {
  readonly targetMastery?: number
  readonly prerequisiteMastery?: number
  readonly includeSupportingSubstrates?: boolean
  readonly preferredEntryLens?: DomainLens
}

/**
 * Compute an optimal, topologically valid prerequisite + substrate + portal +
 * isomorphism trajectory from any starting LearnerState up to `targetNodeId`
 * (such as preconditioned/non-convex ML optimization or formal physical invariants).
 */
export function planPathToTarget(
  graph: UnifiedConceptGraph,
  targetNodeId: string,
  state?: LearnerState,
  options: PathPlanOptions = {},
): LearningPathPlan {
  if (!graph.hasNode(targetNodeId)) {
    return {
      ...(state ? { learnerId: state.learnerId } : {}),
      targetNodeId,
      reachable: false,
      steps: [],
      totalEstimatedMinutes: 0,
      lensesTraversed: [],
      spinesTraversed: [],
      unmetRootBlockers: [targetNodeId],
    }
  }

  const goalMastery = Math.max(0.25, Math.min(0.95, options.targetMastery ?? 0.65))
  const prereqMastery = Math.max(0.15, Math.min(goalMastery, options.prerequisiteMastery ?? 0.35))
  const includeSubstrates = options.includeSupportingSubstrates ?? true

  // 1. Collect hard ancestor closure over prerequisite, specialization, and composition hyperedges,
  //    then attach direct supporting SubstrateNodes (avoiding soft-influence detours).
  const requiredSet = new Set<string>([targetNodeId])
  const ancestors = graph.getAncestors(targetNodeId, {
    edgeTypes: ['prerequisite', 'specialization', 'composition'],
    includeHyperEdges: true,
    includePortalProjections: false,
  })
  for (const anc of ancestors) {
    if (anc.kind !== 'substrate' || includeSubstrates) {
      requiredSet.add(anc.id)
    }
  }

  // Attach direct SubstrateNodes supporting any required concept (and their own substrate prerequisites)
  if (includeSubstrates) {
    for (const id of [...requiredSet]) {
      for (const e of graph.getIncomingEdges(id, ['substrate_support', 'prerequisite'])) {
        if (graph.getNode(e.from)?.kind === 'substrate') {
          requiredSet.add(e.from)
          for (const subAnc of graph.getAncestors(e.from, { edgeTypes: ['prerequisite'] })) {
            if (subAnc.kind === 'substrate') requiredSet.add(subAnc.id)
          }
        }
      }
    }
  }

  // 2. Order required nodes via deterministic Kahn topological sort respecting
  //    prerequisite, specialization, composition edges, HyperEdge sources -> target,
  //    and substrate_support (substrates before non-substrates).
  const orderedIds = topologicalSortSubset(graph, requiredSet)
  // guarantee targetNodeId appears last if not already
  const withoutTarget = orderedIds.filter((id) => id !== targetNodeId)
  const fullSequence = [...withoutTarget, targetNodeId]

  const steps: LearningPathStep[] = []
  const lensesSet = new Set<DomainLens>()
  const spinesSet = new Set<SpineId>()
  const unmetRootBlockers: string[] = []
  let totalMinutes = 0

  for (const nodeId of fullSequence) {
    const node = graph.getNode(nodeId)!
    const rec = state?.nodes[nodeId]
    const curMastery = rec?.mastery ?? 0
    const isTarget = nodeId === targetNodeId

    // Check explicit gate requirements demanded by downstream path edges (SPEC section 11:
    // provisional unassayed MetaMap levels never satisfy requiredLevel gates).
    const downstreamPrereqs = graph
      .getOutgoingEdges(nodeId, ['prerequisite'])
      .filter((e) => requiredSet.has(e.to))
    let maxEdgeReqMastery = 0
    let allMetaMapLevelGatesMet = downstreamPrereqs.length > 0 && Boolean(rec?.metaMap)
    let hasUnmetVerifiedLevelGate = false
    for (const e of downstreamPrereqs) {
      if (e.edgeType !== 'prerequisite') continue
      if (e.requiredMastery !== undefined && e.requiredMastery > maxEdgeReqMastery) {
        maxEdgeReqMastery = e.requiredMastery
      }
      if (e.requiredLevel !== undefined && rec?.metaMap) {
        const haveLvl = rec.metaMap.verifiedLevel ?? rec.metaMap.level
        if (haveLvl < e.requiredLevel) {
          allMetaMapLevelGatesMet = false
          hasUnmetVerifiedLevelGate = true
        }
      } else {
        allMetaMapLevelGatesMet = false
      }
    }

    const stepTarget = isTarget
      ? goalMastery
      : maxEdgeReqMastery > 0
        ? Math.max(0.2, Math.min(prereqMastery, maxEdgeReqMastery))
        : node.kind === 'substrate'
          ? Math.min(0.35, prereqMastery)
          : prereqMastery

    const activeObs = rec?.activeObstructions ?? []
    // Skip already-satisfied ancestor steps that have no active obstructions and no unmet verified-level gates
    if (
      !isTarget &&
      activeObs.length === 0 &&
      !hasUnmetVerifiedLevelGate &&
      (curMastery + 1e-9 >= stepTarget || (allMetaMapLevelGatesMet && curMastery >= 0.12))
    ) {
      continue
    }
    if (isTarget && curMastery + 1e-9 >= stepTarget && activeObs.length === 0) {
      continue
    }

    if (node.kind === 'substrate' && node.isRoot && curMastery < 0.1) {
      unmetRootBlockers.push(node.id)
    }

    // Attached portals (for InvariantNode) or sibling portals (for DomainPortal)
    const attachedPortals =
      node.kind === 'invariant'
        ? graph.getPortalsForInvariant(node.id)
        : node.kind === 'portal'
          ? [
              node,
              ...node.invariantIds.flatMap((invId) =>
                graph.getPortalsForInvariant(invId).filter((p) => p.id !== node.id),
              ),
            ]
          : []
    const sortedPortals = [...attachedPortals].sort((a, b) => {
      const aPref =
        options.preferredEntryLens && a.lens === options.preferredEntryLens ? 1 : 0
      const bPref =
        options.preferredEntryLens && b.lens === options.preferredEntryLens ? 1 : 0
      if (aPref !== bPref) return bPref - aPref
      return a.complexityTier - b.complexityTier || a.id.localeCompare(b.id)
    })
    const recommendedPortalIds = unique(sortedPortals.map((p) => p.id)).slice(0, 4)

    // Activities crediting this node or its portals
    const acts = [
      ...graph.getActivitiesForNode(node.id),
      ...recommendedPortalIds.flatMap((pid) => graph.getActivitiesForNode(pid)),
    ].sort((a, b) => a.complexityTier - b.complexityTier || a.estimatedMinutes - b.estimatedMinutes || a.id.localeCompare(b.id))
    const recommendedActivityIds = unique(acts.map((a) => a.id)).slice(0, 3)

    // Probes targeting this node or its portals
    const probes = [
      ...graph.getProbesForNode(node.id),
      ...recommendedPortalIds.flatMap((pid) => graph.getProbesForNode(pid)),
    ].sort((a, b) => a.complexityTier - b.complexityTier || a.id.localeCompare(b.id))
    const recommendedProbeIds = unique(probes.map((p) => p.id)).slice(0, 3)

    // Supporting substrates
    const supportingSubstrateIds = unique(
      graph
        .getIncomingEdges(node.id, ['substrate_support'])
        .map((e) => e.from)
        .filter((fid) => graph.getNode(fid)?.kind === 'substrate'),
    )

    // Isomorphism bridges touching this node or its invariant
    const isoIds = unique([
      ...graph
        .getIncomingEdges(node.id, ['isomorphism'])
        .map((e) => (e.edgeType === 'isomorphism' ? e.isomorphismId : '')),
      ...graph
        .getOutgoingEdges(node.id, ['isomorphism'])
        .map((e) => (e.edgeType === 'isomorphism' ? e.isomorphismId : '')),
      ...graph.getIsomorphismsForNode(node.id).map((iso) => iso.id),
    ].filter(Boolean))

    // Boundary obstructions to clear on entry into this node
    const obsToClear = unique([
      ...activeObs,
      ...graph
        .getIncomingEdges(node.id, ['boundary_obstruction'])
        .map((e) => (e.edgeType === 'boundary_obstruction' ? e.obstruction.id : ''))
        .filter(Boolean),
    ])

    const primaryLens =
      options.preferredEntryLens &&
      sortedPortals.some((p) => p.lens === options.preferredEntryLens)
        ? options.preferredEntryLens
        : primaryLensOfNode(node)
    lensesSet.add(primaryLens)
    for (const pid of recommendedPortalIds.slice(0, 2)) {
      const pNode = graph.getPortal(pid)
      if (pNode) lensesSet.add(pNode.lens)
    }

    if (node.kind === 'invariant') {
      for (const sp of node.spineIds) spinesSet.add(sp)
    } else if (node.kind === 'portal') {
      for (const invId of node.invariantIds) {
        const inv = graph.getInvariant(invId)
        if (inv) for (const sp of inv.spineIds) spinesSet.add(sp)
      }
    }

    const deficit = Math.max(0.05, stepTarget - curMastery)
    const baseMins = acts[0]?.estimatedMinutes ?? (15 + node.complexityTier * 8)
    const estimatedMinutes = Math.max(10, Math.round(baseMins * (0.6 + 0.9 * deficit)))
    totalMinutes += estimatedMinutes

    steps.push({
      stepIndex: steps.length,
      nodeId: node.id,
      nodeKind: node.kind,
      title: node.title,
      complexityTier: node.complexityTier,
      primaryLens,
      recommendedPortalIds,
      recommendedActivityIds,
      recommendedProbeIds,
      supportingSubstrateIds,
      isomorphismBridgeIds: isoIds,
      obstructionsToClear: obsToClear,
      currentMastery: curMastery,
      targetMastery: round6(stepTarget),
      estimatedMinutes,
      rationale: isTarget
        ? `Target frontier mastery (${(stepTarget * 100).toFixed(0)}%) on '${node.title}' across ${Math.max(1, recommendedPortalIds.length)} portal(s).`
        : node.kind === 'substrate'
          ? `Ground foundational substrate '${node.title}' supporting downstream steps.`
          : `Master prerequisite '${node.title}' (tier ${node.complexityTier}) before advancing toward '${graph.getNode(targetNodeId)!.title}'.`,
    })
  }

  return {
    ...(state ? { learnerId: state.learnerId } : {}),
    targetNodeId,
    reachable: true,
    steps,
    totalEstimatedMinutes: totalMinutes,
    lensesTraversed: [...lensesSet],
    spinesTraversed: [...spinesSet],
    unmetRootBlockers,
  }
}

function topologicalSortSubset(
  graph: UnifiedConceptGraph,
  subset: ReadonlySet<string>,
): string[] {
  const adj = new Map<string, Set<string>>()
  const inDeg = new Map<string, number>()
  for (const id of subset) {
    adj.set(id, new Set())
    inDeg.set(id, 0)
  }
  const addLink = (u: string, v: string) => {
    if (u === v || !subset.has(u) || !subset.has(v)) return
    const neighbors = adj.get(u)!
    if (!neighbors.has(v)) {
      neighbors.add(v)
      inDeg.set(v, (inDeg.get(v) ?? 0) + 1)
    }
  }

  for (const id of subset) {
    for (const e of graph.getOutgoingEdges(id, ['prerequisite', 'specialization', 'composition'])) {
      addLink(e.from, e.to)
    }
    for (const e of graph.getOutgoingEdges(id, ['substrate_support'])) {
      if (graph.getNode(e.from)?.kind === 'substrate' && graph.getNode(e.to)?.kind !== 'substrate') {
        addLink(e.from, e.to)
      }
    }
    for (const he of graph.getHyperEdgesTargeting(id)) {
      if (he.edgeType === 'composition' || he.edgeType === 'prerequisite_conjunction') {
        for (const src of he.sources) addLink(src, he.target)
      }
    }
  }

  const ready = [...inDeg.entries()]
    .filter(([, deg]) => deg === 0)
    .map(([id]) => id)
    .sort()
  const order: string[] = []
  while (ready.length > 0) {
    const cur = ready.shift()!
    order.push(cur)
    for (const nxt of [...(adj.get(cur) ?? [])].sort()) {
      const d = (inDeg.get(nxt) ?? 0) - 1
      inDeg.set(nxt, d)
      if (d === 0) {
        ready.push(nxt)
        ready.sort()
      }
    }
  }
  if (order.length < subset.size) {
    const seen = new Set(order)
    for (const id of [...subset].sort()) {
      if (!seen.has(id)) order.push(id)
    }
  }
  return order
}

function unique<T>(xs: readonly T[]): T[] {
  return [...new Set(xs)]
}
