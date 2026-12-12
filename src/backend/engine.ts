/**
 * Top-level UnifiedLearningEngine merging all five headless domain bundles:
 *   1. MetaMap substrates, 149 skills, 72 multi-tier activities & mastery/decay math
 *   2. Canon 5 math & ML optimization spines, exact certificates & 26 probes
 *   3. NatSci (Bayt al-Hikma, physics0, gravity, chemistry, bi0, virtual-human, aska-physical)
 *   4. Feynman (First-Principles derivation trees, 4-step teach-back, Game Theory spine)
 *   5. Edumon Valley Bridge (Sunleaf Valley portals, lessons, battles, origins, breeding, fieldwork)
 *
 * Exposes a single DOM-free, plain-JSON LearnerState runtime facade for UI screens,
 * automated tests, and CLI tools.
 */

import type { Game } from '../game'
import {
  IsomorphismRegistry,
  verifyIsomorphism,
  type IsomorphismVerificationOptions,
  type IsomorphismVerificationReport,
} from './aletheia/isomorphism'
import { ProbeRegistry } from './aletheia/oracles'
import type { Q, QLike } from './aletheia/rational'
import {
  diagnoseCanonicalMisconception,
  diagnoseFromBoundaryObstruction,
  diagnoseWithSteelman,
  type CanonicalMisconceptionRequest,
  type SteelmanSearchSpec,
} from './aletheia/steelman'
import { CANON_BUNDLE } from './canon'
import {
  analyzeEdumonBattleSnapshot,
  applyGameplayEvent,
  attributeEdumonFieldworkProjectSynergy,
  buildEdumonCrossSystemBridgeBundle,
  buildEdumonGraphBundle,
  getFeynmanTeachBackTriggerForEvent,
  getFeynmanTeachBackTriggerForValleyPortal,
  hydrateFromEdumonSave,
  scoreEdumonLessonPredictionConfidence,
  stressTestEdumonHypothesisAgainstNature,
  type EdumonFeynmanTeachBackTrigger,
  type EdumonFieldworkSynergyReport,
  type EdumonGameplayEvent,
  type EdumonSaveHydrationOptions,
  type EdumonSaveHydrationReport,
  type GameplayEventApplicationResult,
  type SunleafValleyPortalKey,
} from './edumon-bridge'
import {
  applyFeynmanMasteryUpdate,
  attributeEdumonFieldworkSynergy,
  buildFeynmanGraphBundle,
  drillDownToAxiomGap,
  evaluateFeynmanTeachBack,
  getFirstPrinciplesTree,
  analyzeEdumonBattleTurn,
  type AdversarialNatureStressReport,
  type AxiomDrillDownOptions,
  type AxiomGapDiagnosis,
  type EdumonBattleStateSnapshot,
  type EdumonBattleTurnAnalysis,
  type EvaluateFeynmanOptions,
  type FeynmanEvaluationReport,
  type FirstPrinciplesTree,
  type ShapleyAxiomAudit,
  type TeachBackSubmission,
} from './feynman'
import {
  GraphContractError,
  UnifiedConceptGraph,
  type SynthesisQueryOptions,
} from './graph'
import {
  advanceLearnerTime,
  answerOrientationQuestion,
  applyActivityOutcome,
  applyOrientationToLearnerState,
  applyProbeResult,
  buildDailyLoop,
  builtInCatalog,
  builtInMetaMapGraphBundle,
  createInitialLearnerState,
  deserializeLearnerState,
  hydrateLearnerFromMetaMapLedger,
  planPathToTarget,
  serializeLearnerState,
  startOrientation,
  verifyAndApplyIsomorphismTransfer,
  type ActivityExecutionInput,
  type CreateLearnerOptions,
  type DailyLoopOptions,
  type MetaMapLedgerEvent,
  type PathPlanOptions,
  type ProjectOptions,
  type StartOrientationOptions,
} from './metamap'
import { attachNatSciToGraph } from './natsci'
import type {
  BoundaryObstruction,
  ConceptUnificationView,
  CrossLensBridge,
  ExecutableIsomorphism,
  GraphBundle,
  GraphValidationReport,
  LearnerState,
  LearningPathPlan,
  OrientationResponse,
  OrientationState,
  ProbeEvaluationResult,
  ProbeSpec,
  SessionRecommendation,
  SteelmanDiagnosis,
  SynthesisReadinessStatus,
} from './types'

export interface UnifiedLearningEngineOptions {
  readonly includeMetaMap?: boolean
  readonly includeCanon?: boolean
  readonly includeNatSci?: boolean
  readonly includeFeynman?: boolean
  readonly includeEdumon?: boolean
  readonly extraBundles?: readonly GraphBundle[]
  /** Run executable Gate 5 checks on all registered isomorphisms at startup (default: true). */
  readonly executeIsomorphismChecks?: boolean
  /** Throw GraphContractError when validation finds any error (default: true). */
  readonly strictValidation?: boolean
}

export interface EvaluateProbeOutcome {
  readonly state: LearnerState
  readonly probe: ProbeSpec
  readonly result: ProbeEvaluationResult
}

export interface TransferVerificationOutcome {
  readonly verified: boolean
  readonly state: LearnerState
  readonly reason: string
  readonly report?: IsomorphismVerificationReport
}

export interface EvaluateTeachBackOutcome {
  readonly state: LearnerState
  readonly report: FeynmanEvaluationReport
}

export type DiagnoseHypothesisInput<TState = unknown, TOutput = unknown> =
  | CanonicalMisconceptionRequest
  | {
      readonly kind: 'canonical'
      readonly request: CanonicalMisconceptionRequest
    }
  | {
      readonly kind: 'obstruction'
      readonly obstructionId: string
      readonly learnerRuleSummary?: string
      readonly recommendedBridgeNodeIds?: readonly string[]
    }
  | {
      readonly kind: 'steelman_search'
      readonly spec: SteelmanSearchSpec<TState, TOutput>
      readonly learnerRule: (state: TState) => TOutput
    }

export type FieldworkSynergyInput =
  | {
      readonly projectId: string
      readonly soloScores?: Readonly<Record<string, QLike>>
      readonly synergyBonus?: QLike
    }
  | {
      readonly soloValues: Readonly<Record<string, QLike>>
      readonly pairwiseSynergies: Readonly<Record<string, QLike>>
      readonly triadBonus?: QLike
    }

export interface GenericFieldworkSynergyReport {
  readonly projectId?: string
  readonly projectTitle?: string
  readonly partnerIds?: readonly string[]
  readonly shapleyByCompanion: Readonly<Record<string, Q>>
  readonly audit: ShapleyAxiomAudit
}

function isEdumonGameObject(input: EdumonBattleStateSnapshot | Game): input is Game {
  return 'team' in input && Array.isArray((input as Game).team)
}

function isCanonicalRequest<TState, TOutput>(
  input: DiagnoseHypothesisInput<TState, TOutput>,
): input is CanonicalMisconceptionRequest {
  return (
    'kind' in input &&
    input.kind !== 'canonical' &&
    input.kind !== 'obstruction' &&
    input.kind !== 'steelman_search'
  )
}

/**
 * Assemble the unified multi-domain graph from the five built-in bundles
 * (MetaMap, Canon, NatSci, Feynman/Game Theory, and Edumon Valley Bridge).
 */
export function buildUnifiedConceptGraph(
  options: Omit<UnifiedLearningEngineOptions, 'executeIsomorphismChecks' | 'strictValidation'> = {},
): UnifiedConceptGraph {
  const includeMetaMap = options.includeMetaMap ?? true
  const includeCanon = options.includeCanon ?? true
  const includeNatSci = options.includeNatSci ?? true
  const includeFeynman = options.includeFeynman ?? true
  const includeEdumon = options.includeEdumon ?? true

  let graph = UnifiedConceptGraph.empty()

  if (includeMetaMap) {
    graph = graph.merge(builtInMetaMapGraphBundle())
  }

  if (includeCanon) {
    graph = graph.merge(CANON_BUNDLE)
  }

  if (includeNatSci) {
    graph = attachNatSciToGraph(graph)
  }

  if (includeFeynman) {
    const availableBeforeFeynman = new Set(graph.getAllNodes().map((n) => n.id))
    graph = graph.merge(
      buildFeynmanGraphBundle({
        includeExternalEdges: true,
        availableNodeIds: availableBeforeFeynman,
      }),
    )
  }

  if (includeEdumon) {
    graph = graph.merge(buildEdumonGraphBundle())
    const allNodeIds = new Set(graph.getAllNodes().map((n) => n.id))
    graph = graph.merge(buildEdumonCrossSystemBridgeBundle(allNodeIds))
  }

  if (options.extraBundles) {
    for (const bundle of options.extraBundles) {
      graph = graph.merge(bundle)
    }
  }

  return graph
}

/**
 * Headless UnifiedLearningEngine coordinating the merged concept graph,
 * Aletheia epistemic oracles, MetaMap mastery/decay/planning, Feynman
 * teach-back and first-principles drill-down, Game Theory solvers, and
 * Edumon gameplay integration.
 */
export class UnifiedLearningEngine {
  readonly graph: UnifiedConceptGraph
  readonly validationReport: GraphValidationReport
  readonly isomorphismRegistry: IsomorphismRegistry
  readonly probeRegistry: ProbeRegistry
  private readonly obstructionsById: ReadonlyMap<string, BoundaryObstruction>
  private readonly isomorphismsById: Readonly<Record<string, ExecutableIsomorphism>>

  constructor(options: UnifiedLearningEngineOptions = {}) {
    this.graph = buildUnifiedConceptGraph(options)

    const executeIsomorphismChecks = options.executeIsomorphismChecks ?? true
    const strictValidation = options.strictValidation ?? true
    this.validationReport = this.graph.validate({ executeIsomorphismChecks })
    if (strictValidation && !this.validationReport.valid) {
      throw new GraphContractError(this.validationReport)
    }

    this.isomorphismRegistry = new IsomorphismRegistry()
    const isoRecord: Record<string, ExecutableIsomorphism> = {}
    for (const iso of this.graph.getAllIsomorphisms()) {
      this.isomorphismRegistry.register(iso)
      isoRecord[iso.id] = iso
    }
    this.isomorphismsById = isoRecord

    this.probeRegistry = new ProbeRegistry()
    this.probeRegistry.registerAll(this.graph.getAllProbes())

    const obsMap = new Map<string, BoundaryObstruction>()
    for (const edge of this.graph.getAllEdges()) {
      if (edge.edgeType === 'boundary_obstruction') {
        obsMap.set(edge.obstruction.id, edge.obstruction)
      }
    }
    this.obstructionsById = obsMap
  }

  // -------------------------------------------------------------------------
  // 1. Learner Creation, Hydration & Temporal Decay
  // -------------------------------------------------------------------------

  createLearner(options: CreateLearnerOptions): LearnerState {
    return createInitialLearnerState(options)
  }

  hydrateEdumonSave(
    save: Game | string,
    options: Omit<EdumonSaveHydrationOptions, 'graph'> = {},
  ): EdumonSaveHydrationReport {
    return hydrateFromEdumonSave(save, { ...options, graph: this.graph })
  }

  hydrateMetaMapLedger(
    learnerMeta: {
      readonly learnerId: string
      readonly displayName?: string
      readonly birthDate?: string
    },
    ledger: readonly MetaMapLedgerEvent[],
    asOf: string,
    projectOptions?: ProjectOptions,
  ): LearnerState {
    return hydrateLearnerFromMetaMapLedger(
      builtInCatalog(),
      this.graph,
      learnerMeta,
      ledger,
      asOf,
      projectOptions,
    )
  }

  advanceTime(state: LearnerState, newAsOf: string): LearnerState {
    return advanceLearnerTime(this.graph, state, newAsOf)
  }

  // -------------------------------------------------------------------------
  // 2. Activities, Edumon Gameplay Events & Four-Class Aletheia Probes
  // -------------------------------------------------------------------------

  recordActivity(state: LearnerState, input: ActivityExecutionInput): LearnerState {
    return applyActivityOutcome(this.graph, state, input)
  }

  ingestEdumonEvent(
    state: LearnerState,
    event: EdumonGameplayEvent,
  ): GameplayEventApplicationResult {
    return applyGameplayEvent(state, event, this.graph)
  }

  evaluateProbe(
    state: LearnerState,
    probeId: string,
    submission: unknown,
    options: { readonly evaluatedAt?: string } = {},
  ): EvaluateProbeOutcome {
    const probe = this.graph.getProbe(probeId)
    if (!probe) {
      throw new Error(`Unknown probe '${probeId}' in UnifiedLearningEngine`)
    }
    if (!probe.evaluate) {
      throw new Error(`Probe '${probeId}' does not provide an executable evaluator`)
    }
    const result = probe.evaluate(submission)
    const nextState = applyProbeResult(
      this.graph,
      state,
      probe,
      result,
      options.evaluatedAt ?? state.asOf,
    )
    return { state: nextState, probe, result }
  }

  verifyCrossDomainTransfer(
    state: LearnerState,
    isomorphismId: string,
    options: {
      readonly evaluatedAt?: string
      readonly verificationOptions?: IsomorphismVerificationOptions
    } = {},
  ): TransferVerificationOutcome {
    const iso = this.graph.getIsomorphism(isomorphismId)
    if (!iso) {
      return {
        verified: false,
        state,
        reason: `Unknown isomorphism '${isomorphismId}'`,
      }
    }
    const report = verifyIsomorphism(iso, options.verificationOptions)
    if (!report.passed) {
      return {
        verified: false,
        state,
        reason: `Isomorphism '${isomorphismId}' failed Gate 5 verification: ${report.failures.join(', ')}`,
        report,
      }
    }
    const applied = verifyAndApplyIsomorphismTransfer(
      this.graph,
      state,
      isomorphismId,
      options.evaluatedAt ?? state.asOf,
    )
    return {
      verified: applied.verified,
      state: applied.state,
      reason: applied.reason,
      report,
    }
  }

  // -------------------------------------------------------------------------
  // 3. Law 2b Steelman Misconception Diagnosis
  // -------------------------------------------------------------------------

  getBoundaryObstruction(obstructionId: string): BoundaryObstruction | undefined {
    return this.obstructionsById.get(obstructionId)
  }

  diagnoseHypothesis<TState = unknown, TOutput = unknown>(
    input: DiagnoseHypothesisInput<TState, TOutput>,
  ): SteelmanDiagnosis | null {
    if (isCanonicalRequest(input)) {
      return diagnoseCanonicalMisconception(input)
    }
    switch (input.kind) {
      case 'canonical':
        return diagnoseCanonicalMisconception(input.request)
      case 'obstruction': {
        const obs = this.obstructionsById.get(input.obstructionId)
        if (!obs) return null
        return diagnoseFromBoundaryObstruction(obs, {
          learnerRuleSummary: input.learnerRuleSummary,
          recommendedBridgeNodeIds: input.recommendedBridgeNodeIds,
        })
      }
      case 'steelman_search':
        return diagnoseWithSteelman(input.spec, input.learnerRule).diagnosis
    }
  }

  // -------------------------------------------------------------------------
  // 4. Feynman Four-Step Teach-Back & First-Principles Axiom Drill-Down
  // -------------------------------------------------------------------------

  evaluateTeachBack(
    state: LearnerState,
    submission: TeachBackSubmission,
    options: EvaluateFeynmanOptions & { readonly evaluatedAt?: string } = {},
  ): EvaluateTeachBackOutcome {
    const mergedIsos: Record<string, ExecutableIsomorphism> = {
      ...this.isomorphismsById,
      ...(options.isomorphismsById ?? {}),
    }
    const report = evaluateFeynmanTeachBack(submission, {
      ...options,
      isomorphismsById: mergedIsos,
    })
    const nextState = applyFeynmanMasteryUpdate(
      state,
      report,
      options.evaluatedAt ?? state.asOf,
    )
    return { state: nextState, report }
  }

  drillDownFirstPrinciples(
    conceptOrTreeId: string,
    state: LearnerState,
    options: AxiomDrillDownOptions = {},
  ): AxiomGapDiagnosis {
    const tree: FirstPrinciplesTree | undefined = getFirstPrinciplesTree(conceptOrTreeId)
    if (!tree) {
      throw new Error(
        `No FirstPrinciplesTree registered for concept or tree '${conceptOrTreeId}'`,
      )
    }
    return drillDownToAxiomGap(tree, state, options)
  }

  getFeynmanTriggerForEvent(event: EdumonGameplayEvent): EdumonFeynmanTeachBackTrigger | null {
    return getFeynmanTeachBackTriggerForEvent(event)
  }

  getFeynmanTriggerForValleyPortal(key: SunleafValleyPortalKey): EdumonFeynmanTeachBackTrigger {
    return getFeynmanTeachBackTriggerForValleyPortal(key)
  }

  // -------------------------------------------------------------------------
  // 5. Game Theory Hooks (Battle, Nature Stress-Test, Shapley, Proper Scoring)
  // -------------------------------------------------------------------------

  analyzeBattleTurn(
    input: EdumonBattleStateSnapshot | Game,
    options: { readonly turnOverride?: number; readonly foeHpOverride?: number } = {},
  ): EdumonBattleTurnAnalysis | null {
    if (isEdumonGameObject(input)) {
      return analyzeEdumonBattleSnapshot(input, options)
    }
    return analyzeEdumonBattleTurn(input)
  }

  stressTestAgainstNature(
    hypotheses: readonly string[],
    environments: readonly string[],
    lossRows: readonly (readonly QLike[])[],
  ): AdversarialNatureStressReport {
    return stressTestEdumonHypothesisAgainstNature(hypotheses, environments, lossRows)
  }

  attributeFieldworkSynergy(
    input: FieldworkSynergyInput,
  ): EdumonFieldworkSynergyReport | GenericFieldworkSynergyReport {
    if ('projectId' in input) {
      return attributeEdumonFieldworkProjectSynergy(input.projectId, {
        soloScores: input.soloScores,
        synergyBonus: input.synergyBonus,
      })
    }
    return attributeEdumonFieldworkSynergy(
      input.soloValues,
      input.pairwiseSynergies,
      input.triadBonus,
    )
  }

  scorePredictionConfidence(
    trueBelief: QLike,
    reportedConfidence: QLike,
  ): ReturnType<typeof scoreEdumonLessonPredictionConfidence> {
    return scoreEdumonLessonPredictionConfidence(trueBelief, reportedConfidence)
  }

  // -------------------------------------------------------------------------
  // 6. Adaptive Orientation, Daily Loop, Frontier Path Planning & Unification
  // -------------------------------------------------------------------------

  startOrientation(options: StartOrientationOptions): OrientationState {
    return startOrientation(this.graph, options)
  }

  answerOrientation(
    orientation: OrientationState,
    response: OrientationResponse,
  ): OrientationState {
    return answerOrientationQuestion(this.graph, orientation, response)
  }

  applyOrientation(
    orientation: OrientationState,
    baseState?: LearnerState,
  ): LearnerState {
    return applyOrientationToLearnerState(this.graph, orientation, baseState)
  }

  buildDailyLoop(
    state: LearnerState,
    options: DailyLoopOptions = {},
  ): SessionRecommendation {
    return buildDailyLoop(this.graph, state, options)
  }

  planJourneyToConcept(
    targetNodeId: string,
    state?: LearnerState,
    options: PathPlanOptions = {},
  ): LearningPathPlan {
    return planPathToTarget(this.graph, targetNodeId, state, options)
  }

  inspectConceptUnification(nodeId: string): ConceptUnificationView | null {
    return this.graph.inspectConceptUnification(nodeId)
  }

  discoverCrossLensBridges(focusNodeId?: string): CrossLensBridge[] {
    return this.graph.discoverCrossLensBridges(focusNodeId)
  }

  getSynthesisReadiness(
    state: LearnerState,
    options: SynthesisQueryOptions = {},
  ): SynthesisReadinessStatus[] {
    return this.graph.getSynthesisReadiness(state, options)
  }

  // -------------------------------------------------------------------------
  // 7. Plain-JSON Deterministic Serialization
  // -------------------------------------------------------------------------

  serializeLearnerState(state: LearnerState): string {
    return serializeLearnerState(state)
  }

  deserializeLearnerState(json: string): LearnerState {
    return deserializeLearnerState(json)
  }
}

export function createUnifiedLearningEngine(
  options: UnifiedLearningEngineOptions = {},
): UnifiedLearningEngine {
  return new UnifiedLearningEngine(options)
}
