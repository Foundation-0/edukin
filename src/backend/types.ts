/**
 * Shared headless domain contract for the unified cross-disciplinary learning backend.
 *
 * Eliminates subject segregation by separating:
 * 1. SubstrateNode: cognitive, epistemic, embodied, and symbolic capacities (MetaMap roots & substrates).
 * 2. InvariantNode: subject-free structural operators and mathematical/physical laws scaling from
 *    intuitive age-10 foundations (tier 1) to deep ML optimization, formal physics/chemistry/physiology,
 *    and formal verification certificates (tiers 5-6).
 * 3. DomainPortal & LensProjection: phenomenological entry points across concrete lenses (including
 *    natural sciences, industrial engineering, historical science, formal math, ML, civic life, and Edumon).
 * 4. ConceptEdge & HyperEdge: typed prerequisite, substrate_support, executable isomorphism,
 *    specialization, multi-parent composition, and counterexample-backed boundary_obstruction links.
 * 5. Epistemic Oracles, Law 2b Steelman diagnostics, multi-node ActivitySpecs, and JSON-pure
 *    LearnerState / Orientation / DailyLoop / LearningPathPlan records.
 */

// ---------------------------------------------------------------------------
// 1. Lenses, Complexity Tiers, Spines & MetaMap Constants
// ---------------------------------------------------------------------------

export type CanonicalDomainLens =
  | 'physical-natural'
  | 'fundamental-physics-gravity'
  | 'chemistry-materials'
  | 'life-sciences-physiology'
  | 'industrial-physical-engineering'
  | 'historical-science'
  | 'mathematical-formal'
  | 'computational-ml'
  | 'engineering-systems'
  | 'strategic-game-theory'
  | 'economic-social'
  | 'cognitive-self'
  | 'civic-practical'
  | 'creative-expressive'
  | 'edumon-world'

/** Open union covering all canonical lenses while allowing future domain extensions. */
export type DomainLens = CanonicalDomainLens | (string & {})

export const DOMAIN_LENSES: readonly CanonicalDomainLens[] = [
  'physical-natural',
  'fundamental-physics-gravity',
  'chemistry-materials',
  'life-sciences-physiology',
  'industrial-physical-engineering',
  'historical-science',
  'mathematical-formal',
  'computational-ml',
  'engineering-systems',
  'strategic-game-theory',
  'economic-social',
  'cognitive-self',
  'civic-practical',
  'creative-expressive',
  'edumon-world',
] as const

/** MetaMap's 11-12 visible branch taxonomy mapped cleanly into unified DomainLenses. */
export type MetaMapPrimaryBranch =
  | 'Cognitive'
  | 'Mathematical'
  | 'Natural'
  | 'Physical'
  | 'Engineering'
  | 'Digital'
  | 'Economic'
  | 'Social'
  | 'Creative'
  | 'Practical-Civic'
  | 'Practical'
  | 'Civic'
  | 'Self'

export type MetaMapHiddenLabel =
  | 'Symbolic-Abstraction'
  | 'Adversarial-Strategic'
  | 'Embodied'
  | 'Iterative-Feedback'
  | 'Long-Horizon-Planning'
  | 'Risk-Under-Uncertainty'
  | 'Spatial-Reasoning'
  | 'Persuasive'
  | 'Capital-Compounding'
  | 'Diagnostic'
  | (string & {})

export const METAMAP_BRANCH_TO_LENS: Readonly<Record<MetaMapPrimaryBranch, CanonicalDomainLens>> = {
  Cognitive: 'cognitive-self',
  Self: 'cognitive-self',
  Mathematical: 'mathematical-formal',
  Natural: 'physical-natural',
  Physical: 'physical-natural',
  Engineering: 'engineering-systems',
  Digital: 'computational-ml',
  Economic: 'economic-social',
  Social: 'economic-social',
  Creative: 'creative-expressive',
  'Practical-Civic': 'civic-practical',
  Practical: 'civic-practical',
  Civic: 'civic-practical',
} as const

/**
 * Continuous complexity scale from age-10 phenomenological foundations (1)
 * to research-grade ML optimization / physical-physiological frontiers (5)
 * and formal verification certificates (6).
 */
export type ComplexityTier = 1 | 2 | 3 | 4 | 5 | 6

export type ComplexityStage =
  | 'intuitive-foundation'
  | 'quantitative-relation'
  | 'structural-operator'
  | 'dynamical-system'
  | 'frontier-research-systems'
  | 'formal-certificate'

export const COMPLEXITY_STAGE_BY_TIER: Readonly<Record<ComplexityTier, ComplexityStage>> = {
  1: 'intuitive-foundation',
  2: 'quantitative-relation',
  3: 'structural-operator',
  4: 'dynamical-system',
  5: 'frontier-research-systems',
  6: 'formal-certificate',
} as const

export type CanonicalSpineId =
  | 'balance-flow-spectral-ml'
  | 'scale-modular-norm-fp8'
  | 'information-calibration-coding'
  | 'waves-tomography-bilinear-rope'
  | 'constraints-duality-matching-pruning'
  | 'natsci-optics-mechanics-gravity'
  | 'natsci-chemistry-materials-energy'
  | 'natsci-life-physiology'
  | 'game-theory-strategic-systems'

export type SpineId = CanonicalSpineId | (string & {})

export const CANONICAL_SPINE_IDS: readonly CanonicalSpineId[] = [
  'balance-flow-spectral-ml',
  'scale-modular-norm-fp8',
  'information-calibration-coding',
  'waves-tomography-bilinear-rope',
  'constraints-duality-matching-pruning',
  'natsci-optics-mechanics-gravity',
  'natsci-chemistry-materials-energy',
  'natsci-life-physiology',
  'game-theory-strategic-systems',
] as const

export type SourceSystemId =
  | 'edumon'
  | 'edumon-mvp'
  | 'metamap'
  | 'canon'
  | 'natsci'
  | 'feynman'
  | 'aletheia'
  | 'bayt-al-hikma'
  | 'aska-physical'
  | 'virtual-human'
  | (string & {})

export interface SourceTraceback {
  readonly system: SourceSystemId
  readonly ref: string
  readonly details?: Readonly<Record<string, unknown>>
}

export type EvidenceChannel = 'study' | 'drill' | 'application' | 'consequence'

export const EVIDENCE_CHANNELS: readonly EvidenceChannel[] = [
  'study',
  'drill',
  'application',
  'consequence',
] as const

export type DepthClass = 'D20' | 'D40' | 'D70' | 'D100'

export const METAMAP_BAND_RANGES: Readonly<Record<DepthClass, readonly (readonly [number, number])[]>> = {
  D20: [
    [0, 1],
    [2, 4],
    [5, 9],
    [10, 14],
    [15, 17],
    [18, 19],
    [20, 20],
  ],
  D40: [
    [0, 3],
    [4, 9],
    [10, 19],
    [20, 29],
    [30, 35],
    [36, 39],
    [40, 40],
  ],
  D70: [
    [0, 6],
    [7, 17],
    [18, 34],
    [35, 52],
    [53, 62],
    [63, 69],
    [70, 70],
  ],
  D100: [
    [0, 9],
    [10, 24],
    [25, 49],
    [50, 74],
    [75, 89],
    [90, 99],
    [100, 100],
  ],
} as const

export const METAMAP_BAND_MULTIPLIERS: readonly [number, number, number, number, number, number, number] = [
  1, 3, 10, 35, 140, 700, 10000,
] as const

export type DisuseDecayClass = 'C' | 'F' | 'D' | 'M'
export type EvidenceTopology = 'direct' | 'counterparty' | 'derived'
export type RiskClass = 'none' | 'low' | 'moderate' | 'high'

export interface DisuseDecaySpec {
  readonly decayClass: DisuseDecayClass
  readonly halfLifeDays: number
  readonly retentionFloor: number // [0, 1]
}

export interface SenescenceSpec {
  readonly onsetAge: number
  readonly annualCeilingLoss: number
  readonly acceleratedOnsetAge?: number
  readonly acceleratedAnnualCeilingLoss?: number
  readonly recoverable?: boolean
  readonly rustApplies?: boolean
}

export interface DecaySpec {
  readonly disuse: DisuseDecaySpec
  readonly senescence?: SenescenceSpec
}

export interface MetaMapEvidenceItemSpec {
  readonly id: string
  readonly channel: EvidenceChannel
  readonly description: string
  readonly sp: number
  readonly provenanceRequired?: boolean
  readonly source?: string
}

export interface MetaMapBandSpec {
  readonly bandIndex: number // 1..7
  readonly levels: readonly [number, number]
  readonly spPerLevel: number
  readonly definition: string
  readonly minElapsedDays?: number
  readonly coverageRequired?: number
  readonly evidence?: readonly MetaMapEvidenceItemSpec[]
  readonly assay?: Readonly<Record<string, unknown>>
}

export interface NodeLabelSet {
  readonly primary: MetaMapPrimaryBranch
  readonly hidden: readonly MetaMapHiddenLabel[]
}

export interface RiskSafetySpec {
  readonly riskClass: RiskClass
  readonly hazards?: readonly string[]
  readonly ageCapCurve?: Readonly<Record<string, number>> | readonly (readonly [number, number])[]
  readonly supervisorLiftable?: boolean
}

export interface OveruseSpec {
  readonly drillRateLimitMinPerDay: number
  readonly injuryEffects?: readonly string[]
}

export interface DerivedContributionEntry {
  readonly activity: string
  readonly share?: number
  readonly note?: string
}

// ---------------------------------------------------------------------------
// 2. Unified Graph Nodes: SubstrateNode, InvariantNode, DomainPortal
// ---------------------------------------------------------------------------

export type SubstrateCategory =
  | 'cognitive'
  | 'epistemic'
  | 'embodied'
  | 'affective-social'
  | 'symbolic'

export interface SubstrateNode {
  readonly kind: 'substrate'
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly category: SubstrateCategory
  readonly isRoot: boolean
  readonly primaryLens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly depthClass: DepthClass
  readonly maxKnownLevel: number
  readonly spBase: number
  readonly startingLevel?: number
  readonly evidenceTopology: EvidenceTopology
  readonly decay: DecaySpec
  readonly bands?: readonly MetaMapBandSpec[]
  readonly channelCapOverride?: Readonly<Record<number, Readonly<Record<EvidenceChannel, number>>>>
  readonly channelCapReason?: string
  readonly labels?: NodeLabelSet
  readonly risk?: RiskSafetySpec
  readonly overuse?: OveruseSpec
  readonly derivedContributionInbound?: readonly DerivedContributionEntry[]
  readonly source?: SourceTraceback
  readonly tags?: readonly string[]
}

/** How an invariant manifests inside a concrete domain lens. */
export interface LensProjection {
  readonly lens: DomainLens
  readonly title: string
  readonly phenomenon: string
  readonly observables: readonly string[]
  readonly stateVariables?: readonly string[]
  readonly validRegime?: string
  readonly portalId?: string
}

/**
 * Subject-free structural/mathematical/physical operator or law unifying multiple domains.
 * Stage A strips disciplinary nouns; Stage B records the coordinate/radix-free invariant.
 */
export interface InvariantNode {
  readonly kind: 'invariant'
  readonly id: string
  readonly title: string
  readonly summary: string
  /** Stage-B coordinate-free mathematical/structural law or zero-residual identity */
  readonly structuralStatement: string
  /** Optional algebraic signature or Aletheia 8-glyph operator tag */
  readonly operatorSignature?: string
  readonly complexityTier: ComplexityTier
  readonly complexityStage?: ComplexityStage
  readonly spineIds: readonly SpineId[]
  /** Marks research-grade ML optimization / natural-science / formal certificate frontier targets */
  readonly isFrontier?: boolean
  readonly projections?: readonly LensProjection[]
  readonly decay: DecaySpec
  readonly depthClass?: DepthClass
  readonly maxKnownLevel?: number
  readonly spBase?: number
  readonly bands?: readonly MetaMapBandSpec[]
  readonly channelCapOverride?: Readonly<Record<number, Readonly<Record<EvidenceChannel, number>>>>
  readonly probeIds?: readonly string[]
  /** Optional irreducible base axiom IDs supporting First-Principles decomposition (@feynman) */
  readonly axiomIds?: readonly string[]
  readonly source?: SourceTraceback
  readonly tags?: readonly string[]
}

export interface EdumonSourceRef {
  readonly entityKind:
    | 'companion'
    | 'lesson'
    | 'move'
    | 'origin_starter'
    | 'origin_discovery'
    | 'breeding_recipe'
    | 'fieldwork_project'
    | 'fieldwork_skill'
  readonly companionId?: string
  readonly lessonIndex?: number
  readonly moveIndex?: number
  readonly originId?: string
  readonly childId?: string
  readonly projectId?: string
  readonly physicalAssumptions?: readonly string[]
}

/**
 * Concrete phenomenological entry point in a domain lens (e.g., an Edumon valley
 * experiment, aBayt al-Hikma optical apparatus, an industrial heat exchanger, a MetaMap
 * real-world skill, or an ML optimizer diagnostic) anchored to subject-free InvariantNodes.
 */
export interface DomainPortal {
  readonly kind: 'portal'
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly lens: DomainLens
  readonly complexityTier: ComplexityTier
  /** Subject-free InvariantNode IDs illuminated by this portal */
  readonly invariantIds: readonly string[]
  readonly sourceSystem?: SourceSystemId
  /** Free lossless traceback record (e.g., { system: 'edumon', ref: 'lesson:pip:0' }) */
  readonly source?: SourceTraceback
  readonly phenomenon?: string
  readonly observables?: readonly string[]
  readonly validRegime?: string
  readonly edumonRef?: EdumonSourceRef
  readonly decay?: DecaySpec
  readonly depthClass?: DepthClass
  readonly maxKnownLevel?: number
  readonly spBase?: number
  readonly startingLevel?: number
  readonly evidenceTopology?: EvidenceTopology
  readonly bands?: readonly MetaMapBandSpec[]
  readonly channelCapOverride?: Readonly<Record<number, Readonly<Record<EvidenceChannel, number>>>>
  readonly channelCapReason?: string
  readonly labels?: NodeLabelSet
  readonly risk?: RiskSafetySpec
  readonly overuse?: OveruseSpec
  readonly derivedContributionInbound?: readonly DerivedContributionEntry[]
  readonly probeIds?: readonly string[]
  readonly tags?: readonly string[]
}

export type GraphNode = SubstrateNode | InvariantNode | DomainPortal
export type GraphNodeKind = GraphNode['kind']

// ---------------------------------------------------------------------------
// 3. Boundary Obstructions, Executable Isomorphisms, Edges & HyperEdges
//
// Canonical Edge Direction Convention (from -> to):
// - 'prerequisite': earlier required node -> dependent node unlocked/enabled by it
// - 'substrate_support': supporting SubstrateNode -> supported concept/portal/invariant
// - 'specialization': broader parent invariant -> constrained specialized invariant
// - 'composition': component parent node -> synthesized composite node
// - 'isomorphism': source domain node A -> target domain node B (backed by isomorphismId)
// - 'boundary_obstruction': simpler/naive model node -> regime/resolving node where it breaks
// ---------------------------------------------------------------------------

export interface CounterexampleWitness<TState = unknown> {
  readonly description: string
  readonly minimalInput: TState
  readonly naivePrediction: unknown
  readonly actualOutcome: unknown
  readonly failureMeasure?: string
}

export interface NegativeInfluenceSpec {
  readonly score: number // 1..10
  readonly mechanism: string
  readonly generatesLockedSp: boolean
  readonly breakthroughCondition?: string
  readonly fromBandMin?: number
}

export interface BoundaryObstruction<TState = unknown> {
  readonly id: string
  readonly title: string
  readonly summary: string
  /** Explicit regime limit where the lower-tier model or heuristic fails */
  readonly regimeBoundary: string
  /** Missing structural invariant or violated hypothesis beyond the boundary */
  readonly violatedInvariant: string
  /** Exact sub-regime where the naive rule genuinely holds (Law 2b valid core) */
  readonly validSubRegime: string
  /** Minimal counterexample witness demonstrating failure outside validSubRegime */
  readonly counterexampleWitness: CounterexampleWitness<TState>
  /** Higher-tier node ID that introduces the invariant needed past this obstruction */
  readonly resolvingNodeId?: string
  /** Optional MetaMap negative-influence friction metadata */
  readonly negativeInfluence?: NegativeInfluenceSpec
}

export type EdgeType =
  | 'prerequisite'
  | 'substrate_support'
  | 'isomorphism'
  | 'specialization'
  | 'composition'
  | 'boundary_obstruction'

export interface EdgeBase {
  readonly id: string
  readonly from: string
  readonly to: string
  readonly weight?: number
  readonly rationale?: string
  readonly tags?: readonly string[]
}

export interface PrerequisiteEdge extends EdgeBase {
  readonly edgeType: 'prerequisite'
  readonly requiredMastery?: number // [0, 1]
  readonly requiredLevel?: number // MetaMap gate level
  readonly targetBand?: number // MetaMap band_gate 1..7
}

export interface SubstrateSupportEdge extends EdgeBase {
  readonly edgeType: 'substrate_support'
  readonly influenceScore?: number // MetaMap 1..10 asymmetric influence score
  readonly requiredMastery?: number
  readonly requiredLevel?: number
  readonly targetBand?: number
}

export interface IsomorphismEdge extends EdgeBase {
  readonly edgeType: 'isomorphism'
  /** MANDATORY: ID of a registered ExecutableIsomorphism intertwining map (Aletheia Gate 5) */
  readonly isomorphismId: string
  readonly bidirectional?: boolean
  readonly validRegime?: string
}

export interface SpecializationEdge extends EdgeBase {
  readonly edgeType: 'specialization'
  readonly constraintAdded?: string
}

export interface CompositionEdge extends EdgeBase {
  readonly edgeType: 'composition'
  readonly hyperEdgeId?: string
  readonly role?: string
}

export interface BoundaryObstructionEdge extends EdgeBase {
  readonly edgeType: 'boundary_obstruction'
  /** MANDATORY: concrete regime boundary and minimal counterexample witness */
  readonly obstruction: BoundaryObstruction
}

export type ConceptEdge =
  | PrerequisiteEdge
  | SubstrateSupportEdge
  | IsomorphismEdge
  | SpecializationEdge
  | CompositionEdge
  | BoundaryObstructionEdge

export type HyperEdgeType = 'composition' | 'prerequisite_conjunction' | 'isomorphism_equivalence'

/**
 * Multi-parent synthesis hyperedge (e.g., Edumon Origins pair + pressure/heat assumptions,
 * Breeding trait inheritance, Fieldwork two-companion fair test, or multi-operator synthesis).
 */
export interface HyperEdge {
  readonly id: string
  readonly edgeType: HyperEdgeType
  /** Parent node IDs (>= 2 distinct nodes) */
  readonly sources: readonly string[]
  /** Synthesized child node ID */
  readonly target: string
  /** Summary of the physical/mathematical regime condition enabling synthesis */
  readonly synthesisCondition: string
  /** Explicit itemized conditions/assumptions (e.g., ['1 atm pressure', 'inert gas', 'T > 1538 C']) */
  readonly conditions?: readonly string[]
  readonly requiredMasteryBySource?: Readonly<Record<string, number>>
  readonly requiredLevelBySource?: Readonly<Record<string, number>>
  readonly probeId?: string
  readonly activityId?: string
  readonly rationale?: string
  readonly source?: SourceTraceback
  readonly tags?: readonly string[]
}

// ---------------------------------------------------------------------------
// 4. Aletheia Exact Rationals, Executable Isomorphisms, Oracles & Law 2b Steelman
// ---------------------------------------------------------------------------

/** Structural exact rational contract implemented by @aletheia's BigRational. */
export interface ExactRational {
  readonly numerator: bigint
  readonly denominator: bigint
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface IsomorphismBreakdownWitness<StateA = any, StateB = any> {
  readonly description: string
  readonly violatedAssumption: string
  readonly stateA: StateA
  /** Optional unapproximated source dynamics outside validRegime if phiA itself is linearized */
  readonly brokenPhiA?: (stateA: StateA) => StateA
  /** Optional unapproximated target dynamics outside validRegime */
  readonly brokenPhiB?: (stateB: StateB) => StateB
}

/**
 * Aletheia Gate 5 executable cross-domain intertwining map.
 * Certifies PhiB(T(x)) == T(PhiA(x)) across validRegime test ensembles and exhibits
 * explicit breakdown on breakdownWitness outside validRegime.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ExecutableIsomorphism<StateA = any, StateB = any> {
  readonly id: string
  readonly title: string
  readonly invariantId: string
  readonly sourceNodeId: string
  readonly targetNodeId: string
  readonly sourceLens: DomainLens
  readonly targetLens: DomainLens
  readonly sourceStateDescription: string
  readonly targetStateDescription: string
  readonly validRegime: string
  readonly oracleClass: 'exact' | 'sampled'
  /** Forward map T: StateA -> StateB */
  readonly mapForward: (stateA: StateA) => StateB
  /** Optional inverse or adjoint map T^{-1}: StateB -> StateA */
  readonly mapInverse?: (stateB: StateB) => StateA
  /** Operator / step dynamics PhiA: StateA -> StateA */
  readonly phiA: (stateA: StateA) => StateA
  /** Operator / step dynamics PhiB: StateB -> StateB */
  readonly phiB: (stateB: StateB) => StateB
  /** Equality predicate in StateB (must be exact rational/integer equality when oracleClass === 'exact') */
  readonly equalsB: (left: StateB, right: StateB) => boolean
  /** Optional equality predicate in StateA for inverse round-trip checks */
  readonly equalsA?: (left: StateA, right: StateA) => boolean
  /** Ensemble of valid states inside validRegime where intertwining MUST commute */
  readonly testStates: readonly StateA[]
  /** Explicit state/operator outside validRegime where naive intertwining breaks down */
  readonly breakdownWitness: IsomorphismBreakdownWitness<StateA, StateB>
}

export type OracleClass = 'exact' | 'sampled' | 'anchor' | 'transfer'

export interface FirstPrinciplesAxiomLink {
  readonly axiomId: string
  readonly statement: string
  readonly assumptionConsumed?: string
  readonly limitingCaseCheck?: string
}

export interface FeynmanTeachbackSpec {
  readonly bannedJargonTokens: readonly string[]
  readonly requiredMechanismSteps: readonly string[]
  readonly reEntryPortalId?: string
  readonly crossLensTarget?: DomainLens
}

export type NullModelKind =
  | 'permutation'
  | 'uncoupled_twin'
  | 'phase_sign_randomized'
  | 'iaaft'
  | 'unchanged_baseline'

export type AuditVerdictStatus =
  | 'VERIFIED'
  | 'PARTIAL_FRAGILE'
  | 'FALSIFIED'
  | 'NOT_SHOWN'
  | 'REFUSED'
  | 'RETURN_TO_AUTHOR_FOR_DEFINITION'

export type NoveltyTier = 'N0' | 'N1' | 'N2'

export type Law2bTransformFamily =
  | 'T1_GAUGE_SIMILARITY'
  | 'T2_AFFINE_BREGMAN'
  | 'T3_METRIC_CHART'
  | 'T4_SPECTRAL_PSD_SHIFT'
  | 'T5_SEMIRING_TROPICAL'
  | 'T6_SUBSPACE_PROJECTION'
  | 'T7_ORDER_DOMAIN_RESIDUAL'

export const LAW2B_TRANSFORM_FAMILIES: readonly Law2bTransformFamily[] = [
  'T1_GAUGE_SIMILARITY',
  'T2_AFFINE_BREGMAN',
  'T3_METRIC_CHART',
  'T4_SPECTRAL_PSD_SHIFT',
  'T5_SEMIRING_TROPICAL',
  'T6_SUBSPACE_PROJECTION',
  'T7_ORDER_DOMAIN_RESIDUAL',
] as const

export type FailureClassification =
  | 'slip_or_syntax'
  | 'regime_boundary_violation'
  | 'missing_precondition'
  | 'false_analogy_violation'
  | 'invariant_falsified'

export interface ScopeLedgerEntry {
  readonly aspect: string
  readonly literalClaim: string
  readonly rescuedClaim: string
  /** 0 for exact rescue; > 0 within declared bound for BOUNDED_TRANSFORM_CORE */
  readonly residualGap: number
}

/**
 * Law 2 / Law 2b Steelman-Before-Falsify misconception diagnosis.
 * Separates superficial slips from regime-boundary discoveries, exhibits a minimal
 * counterexample witness, identifies the exact sub-regime where the learner's rule holds,
 * and states the repaired domain-scoped rule + missing generalizing invariant.
 */
export interface SteelmanDiagnosis<TState = unknown> {
  readonly classification: FailureClassification
  readonly learnerRuleSummary: string
  readonly counterexampleWitness: CounterexampleWitness<TState>
  readonly validSubRegime: string
  readonly repairedScopedRule: string
  readonly missingInvariant: string
  readonly transformFamiliesSearched: readonly Law2bTransformFamily[]
  readonly winningTransformFamily?: Law2bTransformFamily
  readonly scopeLedger?: readonly ScopeLedgerEntry[]
  readonly recommendedBridgeNodeIds: readonly string[]
  readonly obstructionId?: string
}

export interface NullComparisonReport {
  readonly seed: string
  readonly nullKind: NullModelKind
  readonly nullDraws: number
  readonly observedStatistic: number
  readonly nullMean: number
  readonly marginOverNull: number
  readonly beatNull: boolean
}

export interface ProbeEvaluationResult {
  readonly probeId: string
  readonly oracleClass: OracleClass
  readonly passed: boolean
  readonly verdict: AuditVerdictStatus
  /** Normalized [0, 1] score (strictly 1 or 0 for exact rational certificates) */
  readonly score: number
  readonly lens: DomainLens
  readonly targetLens?: DomainLens
  readonly isomorphismId?: string
  readonly exactResidualZero?: boolean
  readonly negativeControlsRejected?: boolean
  readonly nullComparison?: NullComparisonReport
  readonly coverage?: {
    readonly sitesRun: number
    readonly sitesTotal: number
  }
  readonly diagnosis?: SteelmanDiagnosis
  readonly explanation: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ProbeSpec<TInput = any, TExpected = any> {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly oracleClass: OracleClass
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  /** Required when oracleClass === 'transfer' (must differ from lens) */
  readonly targetLens?: DomainLens
  /** Required when oracleClass === 'transfer' */
  readonly isomorphismId?: string
  readonly complexityTier: ComplexityTier
  readonly expectedRegime?: string
  readonly seed?: number | string | bigint
  readonly nullModels?: readonly NullModelKind[]
  readonly mustFailControls?: readonly TInput[]
  readonly obstructionIds?: readonly string[]
  readonly sampleInput?: TInput
  readonly expectedCertificate?: TExpected
  readonly firstPrinciplesLinks?: readonly FirstPrinciplesAxiomLink[]
  readonly feynmanTeachback?: FeynmanTeachbackSpec
  readonly evaluate?: (submission: TInput) => ProbeEvaluationResult
  readonly source?: SourceTraceback
  readonly tags?: readonly string[]
}

// ---------------------------------------------------------------------------
// 5. Unified Activities (Edumon Gameplay + MetaMap Real-World + Science Labs)
// ---------------------------------------------------------------------------

export type CanonicalActivityKind =
  | 'edumon-lesson'
  | 'edumon-battle'
  | 'edumon-origin'
  | 'edumon-breeding'
  | 'edumon-fieldwork'
  | 'metamap-activity'
  | 'aletheia-lab'
  | 'natsci-experiment'
  | 'feynman-teachback'
  | 'feynman_teachback'
  | 'strategic-encounter'
  | 'strategic_encounter'
  | 'transfer-challenge'

export type ActivityKind = CanonicalActivityKind | (string & {})

export interface ActivityPrerequisiteGate {
  readonly nodeId: string
  readonly requiredMastery?: number // [0, 1]
  readonly requiredLevel?: number // MetaMap skill level gate
}

export interface ActivityNodeEvidence {
  readonly nodeId: string
  /** Positive evidence weight (e.g., normalized share in (0, 1]) */
  readonly weight: number
  readonly lens?: DomainLens
  /** Optional explicit MetaMap SP pool share */
  readonly sp?: number
  readonly sharePercent?: number
  readonly channel?: EvidenceChannel
  readonly maxBand?: number
  readonly role?: 'primary' | 'secondary' | 'substrate' | 'synthesis'
}

export interface MetaMapActivityTierSpec {
  readonly tier: number
  readonly name: string
  readonly gate: readonly { readonly skill: string; readonly level: number }[]
  readonly activityGate?: readonly { readonly activity: string; readonly tier: number }[]
  readonly instanceDefinition: string
  readonly poolSp: number
  readonly verificationLagDays: number
  readonly contribution: readonly { readonly skill: string; readonly share: number; readonly sp: number }[]
  readonly bandCeiling: number
  readonly failureLockedSp: number
  readonly minElapsedDays?: number
}

export interface EvidenceProvenance {
  readonly attestedBy: 'self' | 'supervisor' | 'peer' | 'panel' | 'ai_observer' | 'external_body' | 'oracle'
  readonly method:
    | 'self_report'
    | 'photo'
    | 'video'
    | 'telemetry'
    | 'repository'
    | 'third_party_record'
    | 'ai_observed'
    | 'instrumented'
    | 'exact_oracle'
  readonly artifactHash?: string
  readonly timestampStart?: string
  readonly timestampEnd?: string
  readonly supervisorId?: string
  readonly confidence: number // [0, 1]
}

export interface ActivitySpec {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly kind: ActivityKind
  readonly primaryLens: DomainLens
  readonly secondaryLenses?: readonly DomainLens[]
  readonly complexityTier: ComplexityTier
  readonly evidenceChannel: EvidenceChannel
  readonly provenanceRequired: boolean
  readonly estimatedMinutes: number
  readonly prerequisiteNodeIds: readonly string[]
  readonly prerequisiteGates?: readonly ActivityPrerequisiteGate[]
  /** Multi-node evidence weights across invariants, portals, and supporting substrates */
  readonly evidenceWeights: readonly ActivityNodeEvidence[]
  readonly tiers?: readonly MetaMapActivityTierSpec[]
  readonly labels?: NodeLabelSet
  readonly probeIds?: readonly string[]
  readonly hyperEdgeId?: string
  readonly source?: SourceTraceback
  readonly edumonRef?: EdumonSourceRef
  readonly tags?: readonly string[]
}

// ---------------------------------------------------------------------------
// 6. Learner State, Mastery, Epistemic Fragility, Orientation & Path Planning
//    (100% plain JSON-safe primitives/arrays/records; zero Map/Set/BigInt/Date)
// ---------------------------------------------------------------------------

export interface MetaMapSkillProgress {
  readonly level: number
  readonly verifiedLevel: number
  readonly provisionalLevels: number
  readonly ceilingLevel: number
  readonly ceilingBinding: boolean
  readonly band: number
  readonly effectiveSp: number
  readonly rawSp: number
  readonly lockedSp: number
  readonly cashedSp: number
  readonly strandedSp: number
  readonly inadmissibleSp: number
  readonly strandedNeeds: string | null
  readonly byChannel: Readonly<Record<EvidenceChannel, number>>
  readonly wastedByChannel: Readonly<Record<EvidenceChannel, number>>
}

export interface NodeMasteryRecord {
  readonly nodeId: string
  /** Current effective mastery in [0, 1] after temporal retention decay */
  readonly mastery: number
  /** Personal peak mastery in [0, 1] (separates rust from permanent loss) */
  readonly peakMastery: number
  /** Epistemic uncertainty in [0, 1]; decreases with diverse corroborated evidence */
  readonly uncertainty: number
  /** Confidence in [0, 1] (typically 1 - uncertainty) */
  readonly confidence: number
  /** ISO-8601 timestamp or YYYY-MM-DD of most recent valid practice/evidence */
  readonly lastPracticedAt: string | null
  /** Spaced-repetition half-life / stability in days */
  readonly stabilityDays: number
  /** Current temporal retention multiplier in [0, 1] */
  readonly retentionFactor: number
  readonly practiceCount: number
  /** Distinct DomainLenses in which positive evidence has been demonstrated (JSON-pure array) */
  readonly lensCoverage: readonly DomainLens[]
  /** Local mastery score per DomainLens in [0, 1] */
  readonly masteryByLens: Readonly<Record<string, number>>
  /**
   * Single-lens epistemic fragility score in [0, 1].
   * Remains elevated when a concept is practiced inside only one lens; drops only when
   * corroborated in a disjoint lens or via a verified Aletheia transfer probe.
   */
  readonly fragility: number
  /** Verified IsomorphismEdge / ExecutableIsomorphism IDs unlocked via transfer probes */
  readonly verifiedTransferBridges: readonly string[]
  /** Active BoundaryObstruction IDs or misconception tags triggered on this node */
  readonly activeObstructions: readonly string[]
  /** Previously triggered BoundaryObstruction IDs subsequently repaired */
  readonly resolvedObstructions: readonly string[]
  /** Optional detailed MetaMap SP & channel-cap accounting */
  readonly metaMap?: MetaMapSkillProgress
}

export interface LearnerMisconceptionRecord {
  readonly id: string
  readonly nodeId: string
  readonly probeId?: string
  readonly obstructionId?: string
  readonly recordedAt: string
  readonly resolvedAt: string | null
  readonly classification: FailureClassification
  readonly validSubRegime: string
  readonly repairedScopedRule: string
  readonly missingInvariant: string
}

export interface PendingOutcomeRecord {
  readonly activityId: string
  readonly tier: number
  readonly loggedAt: string
  readonly dueAt: string
  readonly poolSp: number
}

export interface EdumonHydratedSummary {
  readonly leadCompanionId: string
  readonly teamCompanionIds: readonly string[]
  readonly companionMasteryById: Readonly<Record<string, number>>
  readonly wins: number
  readonly completedProjectIds: readonly string[]
  readonly discoveredOriginIds: readonly string[]
  readonly hatchedGardenIds: readonly string[]
}

export interface LearnerState {
  /** Numeric schema version for deterministic migration & lossless JSON round-trip (e.g., 1) */
  readonly version: number
  readonly learnerId: string
  readonly displayName?: string
  readonly birthDate?: string
  /** ISO-8601 reference timestamp/date for deterministic retention & decay projection */
  readonly asOf: string
  readonly nodes: Readonly<Record<string, NodeMasteryRecord>>
  readonly completedActivityCounts: Readonly<Record<string, number>>
  readonly passedProbeIds: readonly string[]
  readonly verifiedIsomorphismIds: readonly string[]
  readonly unlockedSynthesisIds: readonly string[]
  readonly misconceptionLog: readonly LearnerMisconceptionRecord[]
  readonly pendingOutcomes?: readonly PendingOutcomeRecord[]
  readonly edumonProgress?: EdumonHydratedSummary
}

export interface OrientationQuestion {
  readonly questionId: string
  readonly nodeId: string
  readonly title: string
  readonly prompt: string
  readonly lens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly probeId?: string
  readonly expectedInformationGain: number
}

export interface OrientationResponse {
  readonly questionId: string
  readonly nodeId: string
  readonly passed: boolean
  readonly confidenceSelfReport?: number // [0, 1]
  readonly answeredAt: string
}

export interface OrientationNodePosterior {
  readonly mean: number
  readonly uncertainty: number
}

export interface OrientationState {
  readonly sessionId: string
  readonly learnerId: string
  readonly startedAt: string
  readonly status: 'in_progress' | 'converged' | 'max_questions_reached'
  readonly maxQuestions: number
  readonly questionsAsked: readonly OrientationQuestion[]
  readonly responses: readonly OrientationResponse[]
  readonly posteriorByNode: Readonly<Record<string, OrientationNodePosterior>>
  readonly estimatedFrontierNodeIds: readonly string[]
  readonly nextQuestion: OrientationQuestion | null
  readonly entropyRemaining: number
}

export type RecommendationSlotKind =
  | 'frontier_zpd'
  | 'spaced_review'
  | 'multi_parent_synthesis'
  | 'cross_domain_transfer'
  | 'obstruction_repair'
  | 'substrate_reinforcement'

export interface RecommendedSessionItem {
  readonly slotKind: RecommendationSlotKind
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  readonly targetLens?: DomainLens
  readonly activityId?: string
  readonly probeId?: string
  readonly isomorphismId?: string
  readonly hyperEdgeId?: string
  readonly estimatedMinutes: number
  readonly priorityScore: number
  readonly addressesFragility: boolean
  readonly addressesObstructionId?: string
  readonly rationale: string
}

export interface SessionRecommendation {
  readonly learnerId: string
  readonly asOf: string
  readonly timeBudgetMinutes: number
  readonly totalEstimatedMinutes: number
  readonly items: readonly RecommendedSessionItem[]
  readonly fragileNodeIds: readonly string[]
  readonly decayingNodeIds: readonly string[]
  readonly readySynthesisIds: readonly string[]
  readonly focusSummary: string
}

export interface LearningPathStep {
  readonly stepIndex: number
  readonly nodeId: string
  readonly nodeKind: GraphNodeKind
  readonly title: string
  readonly complexityTier: ComplexityTier
  readonly primaryLens: DomainLens
  readonly recommendedPortalIds: readonly string[]
  readonly recommendedActivityIds: readonly string[]
  readonly recommendedProbeIds: readonly string[]
  readonly supportingSubstrateIds: readonly string[]
  readonly isomorphismBridgeIds: readonly string[]
  readonly obstructionsToClear: readonly string[]
  readonly currentMastery: number
  readonly targetMastery: number
  readonly estimatedMinutes: number
  readonly rationale: string
}

export interface LearningPathPlan {
  readonly learnerId?: string
  readonly targetNodeId: string
  readonly reachable: boolean
  readonly steps: readonly LearningPathStep[]
  readonly totalEstimatedMinutes: number
  readonly lensesTraversed: readonly DomainLens[]
  readonly spinesTraversed: readonly SpineId[]
  readonly unmetRootBlockers: readonly string[]
}

// ---------------------------------------------------------------------------
// 7. Graph Bundles, Validation, Synthesis Readiness & Unification Views
// ---------------------------------------------------------------------------

export interface GraphBundle {
  readonly nodes?: readonly GraphNode[]
  readonly edges?: readonly ConceptEdge[]
  readonly hyperEdges?: readonly HyperEdge[]
  readonly activities?: readonly ActivitySpec[]
  readonly isomorphisms?: readonly ExecutableIsomorphism[]
  readonly probes?: readonly ProbeSpec[]
}

export type ValidationSeverity = 'error' | 'warning'

export interface GraphValidationIssue {
  readonly severity: ValidationSeverity
  readonly rule: string
  readonly message: string
  readonly entityId?: string
}

export interface GraphValidationOptions {
  /** Require every IsomorphismEdge.isomorphismId to resolve in graph.isomorphisms (default: true) */
  readonly requireRegisteredIsomorphisms?: boolean
  /** Execute intertwining + breakdown checks on every registered ExecutableIsomorphism during validation (default: false) */
  readonly executeIsomorphismChecks?: boolean
  /** Require frontier nodes (complexityTier >= 5 or isFrontier) to be reachable from elementary portals/roots (default: true) */
  readonly requireElementaryToFrontierReachability?: boolean
}

export interface GraphValidationReport {
  readonly valid: boolean
  readonly errors: readonly GraphValidationIssue[]
  readonly warnings: readonly GraphValidationIssue[]
  readonly stats: {
    readonly totalNodes: number
    readonly substrateCount: number
    readonly invariantCount: number
    readonly portalCount: number
    readonly edgeCount: number
    readonly hyperEdgeCount: number
    readonly activityCount: number
    readonly isomorphismCount: number
    readonly probeCount: number
    readonly frontierNodeCount: number
  }
}

export interface CrossLensBridge {
  readonly bridgeKind: 'shared_invariant' | 'executable_isomorphism'
  readonly invariantId: string
  readonly sourceNodeId: string
  readonly targetNodeId: string
  readonly sourceLens: DomainLens
  readonly targetLens: DomainLens
  readonly isomorphismId?: string
  readonly complexityTier: ComplexityTier
}

export interface SynthesisReadinessStatus {
  readonly hyperEdgeId: string
  readonly targetNodeId: string
  readonly status: 'ready' | 'locked' | 'completed'
  readonly sources: readonly {
    readonly nodeId: string
    readonly requiredMastery: number
    readonly currentMastery: number
    readonly satisfied: boolean
  }[]
  readonly missingSourceIds: readonly string[]
  readonly totalMasteryDeficit: number
  readonly synthesisCondition: string
  readonly conditions?: readonly string[]
}

export interface ConceptUnificationView {
  readonly focusNode: GraphNode
  readonly invariant: InvariantNode | null
  readonly portalsByLens: Readonly<Record<string, readonly DomainPortal[]>>
  readonly supportingSubstrates: readonly SubstrateNode[]
  readonly prerequisites: readonly GraphNode[]
  readonly specializations: readonly GraphNode[]
  readonly isomorphismBridges: readonly {
    readonly edge: IsomorphismEdge
    readonly isomorphism?: ExecutableIsomorphism
    readonly peerNode: GraphNode
  }[]
  readonly compositionHyperEdges: readonly HyperEdge[]
  readonly boundaryObstructions: readonly {
    readonly edge: BoundaryObstructionEdge
    readonly sourceNode: GraphNode
    readonly targetNode: GraphNode
  }[]
  readonly probes: readonly ProbeSpec[]
  readonly activities: readonly ActivitySpec[]
}
