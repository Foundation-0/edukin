/**
 * Feynman Technique Pedagogical Engine ("Teach Your Companion").
 *
 * Turns all four steps of Richard Feynman's learning method into a deterministic,
 * headless gameplay and epistemic-assessment pipeline:
 *   1. Plain-Language & Jargon-Lock Gate (black-box buzzword detector + cycle check)
 *   2. Causal Gap & Hidden-Assumption Pinpointer (FirstPrinciplesTree graph diff + Law 2b Steelman)
 *   3. Portal Re-Entry Router (maps gaps to concrete Sunleaf Valley & MetaMap activities)
 *   4. Cross-Lens Re-Expression Check (Gate 5 executable isomorphism transfer clearing fragility)
 */

import { lessons } from '../../lessons'
import { discoveries } from '../../origin-rules'
import { projects } from '../../projects'
import { species, type Id as CompanionId } from '../../game'
import { verifyIsomorphism } from '../aletheia/isomorphism'
import { builtInCatalog } from '../metamap/catalog'
import {
  LAW2B_TRANSFORM_FAMILIES,
  type DomainLens,
  type EdumonSourceRef,
  type ExecutableIsomorphism,
  type FailureClassification,
  type Law2bTransformFamily,
  type LearnerMisconceptionRecord,
  type LearnerState,
  type NodeMasteryRecord,
  type SteelmanDiagnosis,
} from '../types'
import {
  getFirstPrinciplesTree,
  validateFirstPrinciplesTree,
  type DerivationNode,
  type FirstPrinciplesTree,
  type RegimeAssumption,
} from './first-principles'

// ---------------------------------------------------------------------------
// 1. Plain-Language & Jargon-Lock Gate
// ---------------------------------------------------------------------------

export type GroundingPrimitiveKind =
  | 'conserved_quantity'
  | 'state_count'
  | 'rate_balance'
  | 'force_flux_balance'
  | 'curvature_ratio'
  | 'payoff_deviation'

export interface JargonUnpackingRule {
  readonly token: string
  readonly patterns: readonly RegExp[]
  readonly primitiveKind: GroundingPrimitiveKind
  /** At least one grounding primitive word/stem must appear to unpack this jargon token */
  readonly unpackingPrimitives: readonly string[]
  readonly companionChallenge: string
}

export const JARGON_UNPACKING_RULES: readonly JargonUnpackingRule[] = [
  {
    token: 'entropy',
    patterns: [/\bentrop(?:y|ic)\b/i],
    primitiveKind: 'state_count',
    unpackingPrimitives: [
      'count',
      'microstate',
      'ways',
      'arrangement',
      'spread',
      'configuration',
      'probability',
      'bits',
      'crowded',
      'dilute',
    ],
    companionChallenge:
      'What is actually being counted or spreading out when you say "entropy"?',
  },
  {
    token: 'momentum',
    patterns: [/\bmomentum\b/i],
    primitiveKind: 'conserved_quantity',
    unpackingPrimitives: [
      'velocity',
      'past',
      'previous',
      'accumulate',
      'mass',
      'carry',
      'coast',
      'overshoot',
      'speed',
    ],
    companionChallenge:
      'What quantity from earlier steps is being carried forward when you invoke "momentum"?',
  },
  {
    token: 'conditioning',
    patterns: [/\bconditioning\b/i, /\bill-conditioned\b/i, /\bcondition number\b/i],
    primitiveKind: 'curvature_ratio',
    unpackingPrimitives: [
      'steep',
      'flat',
      'ravine',
      'ratio',
      'curvature',
      'narrow',
      'slope',
      'eigenvalue',
    ],
    companionChallenge:
      'Which two directions have different steepness or rates when you say "conditioning"?',
  },
  {
    token: 'preconditioning',
    patterns: [/\bprecondition(?:ing|ed|er)\b/i],
    primitiveKind: 'curvature_ratio',
    unpackingPrimitives: [
      'rescale',
      'rotate',
      'equalize',
      'singular',
      'bowl',
      'isotropic',
      'coordinates',
      'stretch',
    ],
    companionChallenge:
      'How are the coordinates or slopes actually being reshaped when you say "preconditioning"?',
  },
  {
    token: 'osmosis',
    patterns: [/\bosmos(?:is|tic)\b/i],
    primitiveKind: 'force_flux_balance',
    unpackingPrimitives: [
      'water',
      'solvent',
      'barrier',
      'membrane',
      'crowded',
      'dilute',
      'solute',
      'concentration',
      'net flow',
      'cross',
    ],
    companionChallenge:
      'Which molecules cross the barrier and why do more cross one way than the other in "osmosis"?',
  },
  {
    token: 'equilibrium',
    patterns: [/\bequilibri(?:um|a)\b/i],
    primitiveKind: 'rate_balance',
    unpackingPrimitives: [
      'equal rate',
      'equal payoff',
      'opposite',
      'force balance',
      'flux balance',
      'rate balance',
      'zero net',
      'cancel',
      'no player',
      'unilateral',
      'switch',
      'no gain',
      'same rate',
    ],
    companionChallenge:
      'Which two opposing rates, forces, or incentives cancel out at "equilibrium"?',
  },
  {
    token: 'duality',
    patterns: [/\bdual(?:ity)?\b/i],
    primitiveKind: 'payoff_deviation',
    unpackingPrimitives: [
      'bound',
      'price',
      'multiplier',
      'constraint',
      'gap',
      'certificate',
      'saddle',
      'min',
      'max',
    ],
    companionChallenge:
      'What upper bound and lower bound meet with zero gap when you say "duality"?',
  },
  {
    token: 'resonance',
    patterns: [/\bresonan(?:ce|t)\b/i],
    primitiveKind: 'rate_balance',
    unpackingPrimitives: [
      'period',
      'frequency',
      'push',
      'timing',
      'phase',
      'natural',
      'swing',
      'cycle',
    ],
    companionChallenge:
      'How does the timing of each push match the natural cycle in "resonance"?',
  },
  {
    token: 'catalysis',
    patterns: [/\bcataly(?:sis|st|ze)\b/i],
    primitiveKind: 'rate_balance',
    unpackingPrimitives: [
      'barrier',
      'pathway',
      'faster',
      'unconsumed',
      'recovered',
      'rate',
      'step',
    ],
    companionChallenge:
      'How does a "catalyst" speed up the pathway without getting used up in the net balance?',
  },
  {
    token: 'nash',
    patterns: [/\bnash\b/i],
    primitiveKind: 'payoff_deviation',
    unpackingPrimitives: [
      'switch',
      'unilateral',
      'best response',
      'gain',
      'indifferent',
      'equal payoff',
      'alone',
    ],
    companionChallenge:
      'Why does neither player gain by changing their move alone when you call it "Nash"?',
  },
] as const

export interface CausalStep {
  readonly id?: string
  /** Cause node label or derivation step reference */
  readonly from: string
  /** Effect node label or derivation step reference */
  readonly to: string
  /** Plain-language mechanism explaining HOW `from` produces `to` */
  readonly mechanism: string
  /** Optional explicit boundary condition / regime assumption stated on this step */
  readonly assumptionStated?: string
}

export interface CrossLensReExpression<StateA = unknown, StateB = unknown> {
  readonly targetLens: DomainLens
  readonly isomorphismId: string
  readonly restatedMechanism: string
  /** Explicit dictionary mapping >= 2 source variables/observables to target lens variables */
  readonly variableCorrespondence: Readonly<Record<string, string>>
  readonly sampleSourceState?: StateA
  readonly predictedTargetNextState?: StateB
}

export interface TeachBackSubmission<StateA = unknown, StateB = unknown> {
  readonly conceptId: string
  readonly companionId?: CompanionId
  readonly plainExplanation: string
  readonly causalChain: readonly CausalStep[]
  readonly statedAssumptions?: readonly string[]
  readonly reExpression?: CrossLensReExpression<StateA, StateB>
}

export interface UngroundedJargonViolation {
  readonly token: string
  readonly primitiveKind: GroundingPrimitiveKind
  readonly expectedPrimitivesSample: readonly string[]
  readonly companionChallenge: string
}

export interface JargonLockGateReport {
  readonly passed: boolean
  readonly ungroundedJargon: readonly UngroundedJargonViolation[]
  readonly circularLoops: readonly (readonly string[])[]
  readonly isTautological: boolean
}

function normalizeConceptLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, ' ')
    .trim()
}

function detectCausalCycles(chain: readonly CausalStep[]): string[][] {
  const adj = new Map<string, string[]>()
  const nodes = new Set<string>()
  const cycles: string[][] = []
  const seenSignatures = new Set<string>()

  for (const step of chain) {
    const u = normalizeConceptLabel(step.from)
    const v = normalizeConceptLabel(step.to)
    if (!u || !v) continue
    nodes.add(u)
    nodes.add(v)
    if (u === v) {
      const sig = `${u}->${u}`
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig)
        cycles.push([u, u])
      }
      continue
    }
    const list = adj.get(u) ?? []
    if (!list.includes(v)) list.push(v)
    adj.set(u, list)
  }

  const sortedNodes = [...nodes].sort()
  for (const start of sortedNodes) {
    const path: string[] = [start]
    const inPath = new Set<string>([start])

    const dfs = (cur: string) => {
      for (const nxt of adj.get(cur) ?? []) {
        if (nxt === start && path.length >= 2) {
          // Canonicalize cycle rotation to avoid duplicates
          const minNode = [...path].sort()[0]
          const minIdx = path.indexOf(minNode)
          const rotated = [...path.slice(minIdx), ...path.slice(0, minIdx), minNode]
          const sig = rotated.join('->')
          if (!seenSignatures.has(sig)) {
            seenSignatures.add(sig)
            cycles.push(rotated)
          }
        } else if (!inPath.has(nxt) && nxt > start) {
          inPath.add(nxt)
          path.push(nxt)
          dfs(nxt)
          path.pop()
          inPath.delete(nxt)
        }
      }
    }
    dfs(start)
  }

  return cycles
}

/**
 * Step 1 of the Feynman Technique:
 * Rejects black-box buzzwords invoked without conserved quantities, state counts,
 * rate balances, or force/flux primitives, and catches circular causal loops.
 */
export function evaluateJargonLockGate(
  plainExplanation: string,
  causalChain: readonly CausalStep[],
  extraRules: readonly JargonUnpackingRule[] = [],
): JargonLockGateReport {
  const fullCorpus = [
    plainExplanation,
    ...causalChain.map((c) => `${c.from} ${c.mechanism} ${c.to} ${c.assumptionStated ?? ''}`),
  ]
    .join(' ')
    .toLowerCase()

  const rules = [...JARGON_UNPACKING_RULES, ...extraRules]
  const ungroundedJargon: UngroundedJargonViolation[] = []

  for (const rule of rules) {
    const invoked = rule.patterns.some((rx) => rx.test(fullCorpus))
    if (!invoked) continue
    const unpacked = rule.unpackingPrimitives.some((prim) =>
      fullCorpus.includes(prim.toLowerCase()),
    )
    if (!unpacked) {
      ungroundedJargon.push({
        token: rule.token,
        primitiveKind: rule.primitiveKind,
        expectedPrimitivesSample: rule.unpackingPrimitives.slice(0, 5),
        companionChallenge: rule.companionChallenge,
      })
    }
  }

  const circularLoops = detectCausalCycles(causalChain)
  const nonEmptyExplanation = plainExplanation.trim().length > 0
  const isTautological =
    !nonEmptyExplanation ||
    causalChain.length === 0 ||
    circularLoops.some((loop) => loop.length === 2 && loop[0] === loop[1])

  return {
    passed: ungroundedJargon.length === 0 && circularLoops.length === 0 && !isTautological,
    ungroundedJargon,
    circularLoops,
    isTautological,
  }
}

// ---------------------------------------------------------------------------
// 2. Causal Gap & Hidden-Assumption Pinpointer (+ Law 2b Steelman Repair)
// ---------------------------------------------------------------------------

export interface ReversedCausalArrow {
  readonly learnerFrom: string
  readonly learnerTo: string
  readonly upstreamStepId: string
  readonly downstreamStepId: string
  readonly explanation: string
}

export interface CausalGapReport {
  readonly passed: boolean
  readonly treeId: string
  readonly coveredStepIds: readonly string[]
  readonly missingSteps: readonly DerivationNode[]
  readonly reversedArrows: readonly ReversedCausalArrow[]
  readonly unstatedAssumptions: readonly RegimeAssumption[]
  readonly steelmanDiagnosis: SteelmanDiagnosis | null
}

function matchTextToDerivationSteps(
  text: string,
  steps: readonly DerivationNode[],
): DerivationNode[] {
  const norm = text.toLowerCase()
  const matched: DerivationNode[] = []

  for (const step of steps) {
    if (
      norm.includes(step.id.toLowerCase()) ||
      norm.includes(step.conceptNodeId.toLowerCase()) ||
      norm.includes(step.title.toLowerCase())
    ) {
      matched.push(step)
      continue
    }
    const keywordHits = step.mechanismKeywords.filter((kw) =>
      norm.includes(kw.toLowerCase()),
    ).length
    const needed = step.mechanismKeywords.length >= 3 ? 2 : 1
    if (keywordHits >= needed) {
      matched.push(step)
    }
  }
  return matched
}

function assumptionIsMentioned(
  assumption: RegimeAssumption,
  corpus: string,
): boolean {
  const lower = corpus.toLowerCase()
  if (lower.includes(assumption.id.toLowerCase())) return true
  const tokens = `${assumption.description} ${assumption.mathematicalCondition}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['when', 'with', 'that', 'from', 'into', 'under', 'zero'].includes(w))
  if (tokens.length === 0) return true
  const hits = tokens.filter((t) => lower.includes(t)).length
  return hits >= Math.min(2, tokens.length)
}

function buildTeachBackSteelmanDiagnosis(
  tree: FirstPrinciplesTree,
  submission: TeachBackSubmission,
  missingSteps: readonly DerivationNode[],
  reversedArrows: readonly ReversedCausalArrow[],
  unstatedAssumptions: readonly RegimeAssumption[],
): SteelmanDiagnosis {
  let classification: FailureClassification = 'missing_precondition'
  let winningTransformFamily: Law2bTransformFamily = 'T6_SUBSPACE_PROJECTION'
  let validSubRegime: string
  let repairedScopedRule: string
  let missingInvariant: string
  let counterexampleDescription: string
  let minimalInput: Record<string, string>
  let naivePrediction: string
  let actualOutcome: string

  if (reversedArrows.length > 0) {
    const rev = reversedArrows[0]
    classification = 'false_analogy_violation'
    winningTransformFamily = 'T1_GAUGE_SIMILARITY'
    validSubRegime =
      'Externally clamped inverse-control experiment where the downstream observable is actively held fixed by an external source'
    repairedScopedRule = `Reverse arrow (${rev.learnerFrom} -> ${rev.learnerTo}) into forward mechanism (${rev.upstreamStepId} -> ${rev.downstreamStepId}) unless an external clamp drives the system backward.`
    missingInvariant = `Directed causal orientation from '${rev.upstreamStepId}' to '${rev.downstreamStepId}'`
    counterexampleDescription = `Unclamped free evolution of ${tree.title}: perturbing ${rev.upstreamStepId} changes ${rev.downstreamStepId}, whereas passive observation of ${rev.downstreamStepId} does not generate ${rev.upstreamStepId}.`
    minimalInput = {
      treeId: tree.id,
      reversedFrom: rev.learnerFrom,
      reversedTo: rev.learnerTo,
    }
    naivePrediction = `${rev.learnerFrom} generates ${rev.learnerTo} spontaneously`
    actualOutcome = `${rev.upstreamStepId} drives ${rev.downstreamStepId} along the derivation DAG`
  } else if (missingSteps.length > 0) {
    const gap = missingSteps[0]
    classification = 'missing_precondition'
    winningTransformFamily = 'T6_SUBSPACE_PROJECTION'
    const firstAssump = gap.regimeAssumptionsConsumed[0]
    validSubRegime = firstAssump
      ? `Degenerate projection where '${gap.title}' is trivialized (${firstAssump.mathematicalCondition} held at identity)`
      : `Simplified 1D / uncoupled subspace where intermediate mechanism '${gap.title}' acts as an identity pass-through`
    repairedScopedRule = `Insert mechanism step '${gap.title}' (${gap.plainStatement}) via ${gap.transformationApplied ?? 'base axiom'} to connect upstream inputs to '${tree.title}'.`
    missingInvariant = `${gap.title}: ${gap.formalExpression}`
    counterexampleDescription = `When '${gap.title}' is active outside the trivial subspace, skipping it mispredicts '${tree.targetStepId}'.`
    minimalInput = {
      treeId: tree.id,
      omittedStepId: gap.id,
      omittedConceptId: gap.conceptNodeId,
    }
    naivePrediction = 'Direct single-hop jump from initial cue to target law holds universally'
    actualOutcome = `Mechanism breaks without intermediate balance/operator '${gap.formalExpression}'`
  } else {
    const assump = unstatedAssumptions[0]
    classification = 'regime_boundary_violation'
    winningTransformFamily = 'T7_ORDER_DOMAIN_RESIDUAL'
    validSubRegime = `${assump.description} (${assump.mathematicalCondition})`
    repairedScopedRule = `Scope '${submission.plainExplanation.slice(0, 90)}' explicitly to regime [${assump.mathematicalCondition}].`
    missingInvariant = `Explicit boundary guard ${assump.mathematicalCondition}`
    counterexampleDescription = assump.breaksWhenViolated
    minimalInput = {
      treeId: tree.id,
      violatedAssumptionId: assump.id,
      violatedCondition: `NOT (${assump.mathematicalCondition})`,
    }
    naivePrediction = 'Causal chain holds unconditionally across all parameter regimes'
    actualOutcome = assump.breaksWhenViolated
  }

  const recommendedBridgeNodeIds = [
    ...new Set([
      ...missingSteps.map((s) => s.conceptNodeId),
      ...missingSteps.map((s) => s.edumonPortalId).filter((x): x is string => Boolean(x)),
      tree.targetConceptId,
    ]),
  ]

  return {
    classification,
    learnerRuleSummary: submission.plainExplanation,
    counterexampleWitness: {
      description: counterexampleDescription,
      minimalInput,
      naivePrediction,
      actualOutcome,
      failureMeasure: `missingSteps=${missingSteps.length}, reversedArrows=${reversedArrows.length}, unstatedAssumptions=${unstatedAssumptions.length}`,
    },
    validSubRegime,
    repairedScopedRule,
    missingInvariant,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily,
    scopeLedger: [
      {
        aspect: classification,
        literalClaim: submission.plainExplanation,
        rescuedClaim: repairedScopedRule,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds,
  }
}

/**
 * Step 2 of the Feynman Technique:
 * Diffs the learner's structured causal chain against the concept's FirstPrinciplesTree
 * to isolate missing mechanism steps, reversed causal arrows, and unstated regime assumptions,
 * generating a Law 2b SteelmanDiagnosis repair.
 */
export function pinpointCausalGaps(
  submission: TeachBackSubmission,
  tree: FirstPrinciplesTree,
): CausalGapReport {
  const val = validateFirstPrinciplesTree(tree)
  if (!val.valid) {
    throw new Error(`Invalid FirstPrinciplesTree '${tree.id}': ${val.errors.join('; ')}`)
  }

  const byId = new Map(tree.steps.map((s) => [s.id, s]))
  const topoRank = new Map(val.topologicalOrder.map((id, idx) => [id, idx]))

  // Build strict ancestor relation on tree
  const ancestors = new Map<string, Set<string>>()
  for (const id of val.topologicalOrder) {
    const step = byId.get(id)!
    const anc = new Set<string>()
    for (const p of step.parentStepIds) {
      anc.add(p)
      for (const gp of ancestors.get(p) ?? []) anc.add(gp)
    }
    ancestors.set(id, anc)
  }

  // Determine which tree steps are covered by the learner's causalChain + explanation
  const coveredSet = new Set<string>()
  const reversedArrows: ReversedCausalArrow[] = []

  for (const link of submission.causalChain) {
    const fromMatches = matchTextToDerivationSteps(`${link.id ?? ''} ${link.from}`, tree.steps)
    const toMatches = matchTextToDerivationSteps(link.to, tree.steps)
    const mechMatches = matchTextToDerivationSteps(
      `${link.from} ${link.mechanism} ${link.to}`,
      tree.steps,
    )

    for (const m of mechMatches) coveredSet.add(m.id)

    for (const fStep of fromMatches) {
      for (const tStep of toMatches) {
        if (fStep.id === tStep.id) continue
        // If fStep is strictly downstream of tStep (i.e. tStep is an ancestor of fStep), arrow is reversed!
        if (ancestors.get(fStep.id)?.has(tStep.id)) {
          reversedArrows.push({
            learnerFrom: link.from,
            learnerTo: link.to,
            upstreamStepId: tStep.id,
            downstreamStepId: fStep.id,
            explanation: `Causal direction reversed: '${tStep.title}' is an upstream prerequisite cause of '${fStep.title}', not its downstream effect.`,
          })
        }
      }
    }
  }

  // Also credit steps explicitly unpacked in plainExplanation if chain has >= 1 valid forward link
  if (submission.causalChain.length > 0) {
    for (const m of matchTextToDerivationSteps(submission.plainExplanation, tree.steps)) {
      coveredSet.add(m.id)
    }
  }

  const missingSteps = val.topologicalOrder
    .filter((id) => !coveredSet.has(id))
    .map((id) => byId.get(id)!)
    .sort((a, b) => (topoRank.get(a.id) ?? 0) - (topoRank.get(b.id) ?? 0))

  const assumptionCorpus = [
    submission.plainExplanation,
    ...(submission.statedAssumptions ?? []),
    ...submission.causalChain.map((c) => `${c.mechanism} ${c.assumptionStated ?? ''}`),
  ].join(' ')

  const allAssumptions = new Map<string, RegimeAssumption>()
  for (const step of tree.steps) {
    for (const a of step.regimeAssumptionsConsumed) {
      allAssumptions.set(a.id, a)
    }
  }

  const unstatedAssumptions = [...allAssumptions.values()].filter(
    (a) => !assumptionIsMentioned(a, assumptionCorpus),
  )

  const passed =
    missingSteps.length === 0 &&
    reversedArrows.length === 0 &&
    unstatedAssumptions.length === 0

  const steelmanDiagnosis = passed
    ? null
    : buildTeachBackSteelmanDiagnosis(
        tree,
        submission,
        missingSteps,
        reversedArrows,
        unstatedAssumptions,
      )

  return {
    passed,
    treeId: tree.id,
    coveredStepIds: val.topologicalOrder.filter((id) => coveredSet.has(id)),
    missingSteps,
    reversedArrows,
    unstatedAssumptions,
    steelmanDiagnosis,
  }
}

// ---------------------------------------------------------------------------
// 3. Concrete Portal Re-Entry Router (Sunleaf Valley + MetaMap Real-World)
// ---------------------------------------------------------------------------

export interface SunleafPortalRecommendation {
  readonly portalId: string
  readonly title: string
  readonly companionId: CompanionId
  readonly companionName: string
  readonly edumonRef: EdumonSourceRef
  readonly handsOnPrompt: string
}

export interface MetaMapPortalRecommendation {
  readonly activityId: string
  readonly title: string
  readonly lens: string
  readonly tierOneInstance: string
}

export interface PortalReEntryRecommendation {
  readonly reason: string
  readonly targetStepId: string
  readonly sunleafExperiment: SunleafPortalRecommendation
  readonly metaMapActivity: MetaMapPortalRecommendation
}

interface EdumonPortalEntry {
  readonly portalId: string
  readonly companionId: CompanionId
  readonly edumonRef: EdumonSourceRef
  readonly title: string
  readonly clue: string
}

function buildSunleafPortalIndex(): Readonly<Record<string, EdumonPortalEntry>> {
  const index: Record<string, EdumonPortalEntry> = {}

  for (const [compId, list] of Object.entries(lessons) as [CompanionId, (typeof lessons)[CompanionId]][]) {
    list.forEach((lesson, idx) => {
      const pid = `portal.edumon.lesson.${compId}.${idx}`
      index[pid] = {
        portalId: pid,
        companionId: compId,
        edumonRef: { entityKind: 'lesson', companionId: compId, lessonIndex: idx },
        title: lesson.title,
        clue: lesson.clue,
      }
    })
  }

  for (const proj of projects) {
    const pid = `portal.edumon.project.${proj.id}`
    const compId = proj.needs[0].id
    index[pid] = {
      portalId: pid,
      companionId: compId,
      edumonRef: { entityKind: 'fieldwork_project', companionId: compId, projectId: proj.id },
      title: proj.title,
      clue: proj.story,
    }
  }

  const originCompanionMap: Readonly<Record<string, CompanionId>> = {
    star: 'luna',
    magnet: 'volt',
    spark: 'volt',
    fire: 'ember',
    melt: 'ember',
    magma: 'stone',
  }
  for (const disc of discoveries) {
    const pid = `portal.edumon.origin.${disc.id}`
    const compId = originCompanionMap[disc.id] ?? 'stone'
    index[pid] = {
      portalId: pid,
      companionId: compId,
      edumonRef: { entityKind: 'origin_discovery', companionId: compId, originId: disc.id },
      title: `Origin Discovery: ${disc.id}`,
      clue: disc.question,
    }
  }

  index['portal.feynman.sunleaf-battle-anticipation'] = {
    portalId: 'portal.feynman.sunleaf-battle-anticipation',
    companionId: 'luna',
    edumonRef: { entityKind: 'move', companionId: 'luna', moveIndex: 3 },
    title: 'Sunleaf Battle Move Anticipation (Strike / Big Hit / Light Tap)',
    clue: 'Observe the opponent 3-turn cycle and test deterministic counter-moves versus unpredictable mixed stances.',
  }
  index['portal.feynman.prisoners-dilemma-commons'] = {
    portalId: 'portal.feynman.prisoners-dilemma-commons',
    companionId: 'pip',
    edumonRef: { entityKind: 'fieldwork_project', companionId: 'pip', projectId: 'nursery' },
    title: 'Sunleaf Shared Irrigation Commons',
    clue: 'Compare selfish water hoarding against shared nursery irrigation to see why dominant actions can hurt everyone.',
  }

  return index
}

const SUNLEAF_PORTALS = buildSunleafPortalIndex()

const LENS_DEFAULT_SUNLEAF_PORTAL: Readonly<Record<string, string>> = {
  'computational-ml': 'portal.edumon.lesson.pip.1',
  'mathematical-formal': 'portal.edumon.lesson.pip.1',
  'fundamental-physics-gravity': 'portal.edumon.lesson.luna.0',
  'historical-science': 'portal.edumon.lesson.pip.0',
  'industrial-physical-engineering': 'portal.edumon.lesson.ember.0',
  'chemistry-materials': 'portal.edumon.lesson.ember.0',
  'life-sciences-physiology': 'portal.edumon.lesson.dew.0',
  'strategic-game-theory': 'portal.feynman.sunleaf-battle-anticipation',
  'economic-social': 'portal.feynman.prisoners-dilemma-commons',
}

const LENS_TO_METAMAP_LENS: Readonly<Record<string, string>> = {
  'computational-ml': 'digital',
  'mathematical-formal': 'mathematical',
  'fundamental-physics-gravity': 'natural',
  'historical-science': 'natural',
  'industrial-physical-engineering': 'engineering',
  'engineering-systems': 'engineering',
  'chemistry-materials': 'natural',
  'life-sciences-physiology': 'natural',
  'strategic-game-theory': 'economic',
  'economic-social': 'economic',
  'cognitive-self': 'cognitive',
  'civic-practical': 'practical-civic',
}

/**
 * Step 3 of the Feynman Technique:
 * Maps the deepest detected causal gap or ungrounded jargon back to the simplest
 * concrete Sunleaf Valley experiment and MetaMap real-world activity where the
 * mechanism is directly observable.
 */
export function routeToConcretePortal(
  tree: FirstPrinciplesTree,
  gapReport: CausalGapReport,
  jargonReport: JargonLockGateReport,
): PortalReEntryRecommendation | null {
  if (gapReport.passed && jargonReport.passed) return null

  // Pick the deepest missing step, else upstream of reversed arrow, else root step
  let targetStep: DerivationNode | undefined = gapReport.missingSteps[0]
  let reason = ''

  if (targetStep) {
    reason = `Missing mechanism step '${targetStep.title}' (${targetStep.plainStatement})`
  } else if (gapReport.reversedArrows.length > 0) {
    const rev = gapReport.reversedArrows[0]
    targetStep = tree.steps.find((s) => s.id === rev.upstreamStepId) ?? tree.steps[0]
    reason = rev.explanation
  } else if (jargonReport.ungroundedJargon.length > 0) {
    const j = jargonReport.ungroundedJargon[0]
    targetStep = tree.steps[0]
    reason = `Ungrounded buzzword '${j.token}': ${j.companionChallenge}`
  } else if (gapReport.unstatedAssumptions.length > 0) {
    const a = gapReport.unstatedAssumptions[0]
    targetStep =
      tree.steps.find((s) => s.regimeAssumptionsConsumed.some((r) => r.id === a.id)) ??
      tree.steps[0]
    reason = `Unstated regime boundary '${a.description}' (${a.mathematicalCondition})`
  } else {
    targetStep = tree.steps[0]
    reason = 'Circular or empty causal chain requires concrete experimental re-observation'
  }

  const portalKey =
    targetStep.edumonPortalId ??
    LENS_DEFAULT_SUNLEAF_PORTAL[targetStep.lens] ??
    'portal.edumon.lesson.pip.1'
  const sunEntry = SUNLEAF_PORTALS[portalKey] ?? SUNLEAF_PORTALS['portal.edumon.lesson.pip.1']
  const companionName = species[sunEntry.companionId].name

  // Select a concrete Tier-1 MetaMap real-world activity in the matching lens
  const catalog = builtInCatalog()
  const targetMetaLens = LENS_TO_METAMAP_LENS[targetStep.lens] ?? 'natural'
  const candidateActivities = catalog.activities.filter((a) => a.lens === targetMetaLens)
  const chosenAct = candidateActivities[0] ?? catalog.activities[0]
  const tierOne = chosenAct.tiers[0]

  return {
    reason,
    targetStepId: targetStep.id,
    sunleafExperiment: {
      portalId: sunEntry.portalId,
      title: sunEntry.title,
      companionId: sunEntry.companionId,
      companionName,
      edumonRef: sunEntry.edumonRef,
      handsOnPrompt: `Visit ${companionName} in "${sunEntry.title}" (${sunEntry.clue}) and trace directly how ${targetStep.plainStatement.toLowerCase()}`,
    },
    metaMapActivity: {
      activityId: chosenAct.id,
      title: chosenAct.name,
      lens: chosenAct.lens,
      tierOneInstance: tierOne?.instance ?? chosenAct.name,
    },
  }
}

// ---------------------------------------------------------------------------
// 4. Cross-Lens Re-Expression Check & Epistemic Fragility Update
// ---------------------------------------------------------------------------

export interface CrossLensVerificationResult {
  readonly attempted: boolean
  readonly passed: boolean
  readonly sourceLens: DomainLens
  readonly targetLens?: DomainLens
  readonly isomorphismId?: string
  readonly mappedVariableCount: number
  readonly intertwiningVerified: boolean
  readonly jargonClean: boolean
  readonly failureReason?: string
}

/**
 * Step 4 of the Feynman Technique:
 * Verifies that the learner can re-express the simplified mechanism in a second
 * disjoint DomainLens backed by an Aletheia Gate 5 ExecutableIsomorphism.
 */
export function verifyCrossLensReExpression(
  sourceLens: DomainLens,
  reExpression: CrossLensReExpression | undefined,
  isomorphismsById: Readonly<Record<string, ExecutableIsomorphism>>,
): CrossLensVerificationResult {
  if (!reExpression) {
    return {
      attempted: false,
      passed: false,
      sourceLens,
      mappedVariableCount: 0,
      intertwiningVerified: false,
      jargonClean: false,
    }
  }

  if (reExpression.targetLens === sourceLens) {
    return {
      attempted: true,
      passed: false,
      sourceLens,
      targetLens: reExpression.targetLens,
      isomorphismId: reExpression.isomorphismId,
      mappedVariableCount: Object.keys(reExpression.variableCorrespondence).length,
      intertwiningVerified: false,
      jargonClean: false,
      failureReason: `Target lens '${reExpression.targetLens}' must be disjoint from source lens '${sourceLens}'`,
    }
  }

  const iso = isomorphismsById[reExpression.isomorphismId]
  if (!iso) {
    return {
      attempted: true,
      passed: false,
      sourceLens,
      targetLens: reExpression.targetLens,
      isomorphismId: reExpression.isomorphismId,
      mappedVariableCount: Object.keys(reExpression.variableCorrespondence).length,
      intertwiningVerified: false,
      jargonClean: false,
      failureReason: `Unregistered isomorphismId '${reExpression.isomorphismId}'`,
    }
  }

  const jargonCheck = evaluateJargonLockGate(
    reExpression.restatedMechanism,
    [
      {
        from: `${sourceLens}_state`,
        to: `${reExpression.targetLens}_state`,
        mechanism: reExpression.restatedMechanism,
      },
    ],
  )

  const entries = Object.entries(reExpression.variableCorrespondence).filter(
    ([k, v]) => k.trim().length > 0 && v.trim().length > 0 && k.trim() !== v.trim(),
  )
  if (entries.length < 2) {
    return {
      attempted: true,
      passed: false,
      sourceLens,
      targetLens: reExpression.targetLens,
      isomorphismId: iso.id,
      mappedVariableCount: entries.length,
      intertwiningVerified: false,
      jargonClean: jargonCheck.passed,
      failureReason:
        'Cross-lens re-expression requires at least 2 distinct non-trivial variable mappings',
    }
  }

  const isoReport = verifyIsomorphism(iso)
  if (!isoReport.passed) {
    return {
      attempted: true,
      passed: false,
      sourceLens,
      targetLens: reExpression.targetLens,
      isomorphismId: iso.id,
      mappedVariableCount: entries.length,
      intertwiningVerified: false,
      jargonClean: jargonCheck.passed,
      failureReason: `ExecutableIsomorphism '${iso.id}' failed Gate 5 check: ${isoReport.failures.join(', ')}`,
    }
  }

  let sampleStateVerified = true
  if (
    reExpression.sampleSourceState !== undefined &&
    reExpression.predictedTargetNextState !== undefined
  ) {
    try {
      const viaTarget = iso.phiB(iso.mapForward(reExpression.sampleSourceState))
      const viaSource = iso.mapForward(iso.phiA(reExpression.sampleSourceState))
      sampleStateVerified =
        iso.equalsB(reExpression.predictedTargetNextState, viaTarget) &&
        iso.equalsB(reExpression.predictedTargetNextState, viaSource)
    } catch {
      sampleStateVerified = false
    }
  }

  const passed = jargonCheck.passed && isoReport.passed && sampleStateVerified

  return {
    attempted: true,
    passed,
    sourceLens,
    targetLens: reExpression.targetLens,
    isomorphismId: iso.id,
    mappedVariableCount: entries.length,
    intertwiningVerified: isoReport.passed && sampleStateVerified,
    jargonClean: jargonCheck.passed,
    failureReason: passed
      ? undefined
      : !jargonCheck.passed
        ? 'Restated mechanism relies on ungrounded black-box jargon'
        : 'Predicted target state did not commute with executable isomorphism dynamics',
  }
}

// ---------------------------------------------------------------------------
// 5. End-to-End 4-Step Feynman Teach-Back Pipeline & LearnerState Integration
// ---------------------------------------------------------------------------

export interface FeynmanEvaluationReport {
  readonly conceptId: string
  readonly treeId: string
  readonly sourceLens: DomainLens
  readonly companionId: CompanionId
  readonly companionName: string
  readonly overallPassed: boolean
  readonly transferClearedFragility: boolean
  readonly score: number // [0, 1]
  readonly step1JargonGate: JargonLockGateReport
  readonly step2CausalGaps: CausalGapReport
  readonly step3PortalReEntry: PortalReEntryRecommendation | null
  readonly step4CrossLens: CrossLensVerificationResult
  readonly companionFeedback: string
}

export interface EvaluateFeynmanOptions {
  readonly tree?: FirstPrinciplesTree
  readonly isomorphismsById?: Readonly<Record<string, ExecutableIsomorphism>>
  readonly extraJargonRules?: readonly JargonUnpackingRule[]
  readonly requireCrossLensForFullPass?: boolean
}

/**
 * Runs all 4 steps of the Feynman Technique deterministically on a learner's
 * "Teach Your Companion" mechanism reconstruction.
 */
export function evaluateFeynmanTeachBack(
  submission: TeachBackSubmission,
  options: EvaluateFeynmanOptions = {},
): FeynmanEvaluationReport {
  const tree = options.tree ?? getFirstPrinciplesTree(submission.conceptId)
  if (!tree) {
    throw new Error(
      `No FirstPrinciplesTree registered for conceptId '${submission.conceptId}'`,
    )
  }

  const companionId: CompanionId = submission.companionId ?? 'pip'
  const companionName = species[companionId].name

  const step1 = evaluateJargonLockGate(
    submission.plainExplanation,
    submission.causalChain,
    options.extraJargonRules,
  )
  const step2 = pinpointCausalGaps(submission, tree)
  const step3 = routeToConcretePortal(tree, step2, step1)
  const step4 = verifyCrossLensReExpression(
    tree.primaryLens,
    submission.reExpression,
    options.isomorphismsById ?? {},
  )

  const mechanismSolid = step1.passed && step2.passed
  const requireStep4 = options.requireCrossLensForFullPass ?? false
  const overallPassed = mechanismSolid && (!requireStep4 || step4.passed)
  const transferClearedFragility = mechanismSolid && step4.passed

  let score = 0
  if (step1.passed) score += 0.35
  if (step2.passed) score += 0.4
  else {
    const ratio = tree.steps.length > 0 ? step2.coveredStepIds.length / tree.steps.length : 0
    score += Number((0.2 * ratio).toFixed(4))
  }
  if (transferClearedFragility) score += 0.25
  score = Math.min(1, Number(score.toFixed(4)))

  let companionFeedback: string
  if (transferClearedFragility) {
    companionFeedback = `${companionName} nods brightly: clear plain-language mechanism with every assumption stated, and the exact same structure works in ${step4.targetLens}!`
  } else if (mechanismSolid) {
    companionFeedback = `${companionName} understands every causal link! Re-express this mechanism in a second domain lens to clear single-lens fragility.`
  } else if (!step1.passed && step1.ungroundedJargon.length > 0) {
    companionFeedback = `${companionName} tilts its head: "${step1.ungroundedJargon[0].companionChallenge}"`
  } else if (!step1.passed && step1.circularLoops.length > 0) {
    companionFeedback = `${companionName} traced a circle (${step1.circularLoops[0].join(' -> ')}). Anchor the start in an observable input!`
  } else if (step3) {
    companionFeedback = `${companionName} spotted a gap: ${step3.reason}. ${step3.sunleafExperiment.handsOnPrompt}`
  } else {
    companionFeedback = `${companionName} needs one more concrete step to connect the cause to the outcome.`
  }

  return {
    conceptId: tree.targetConceptId,
    treeId: tree.id,
    sourceLens: tree.primaryLens,
    companionId,
    companionName,
    overallPassed,
    transferClearedFragility,
    score,
    step1JargonGate: step1,
    step2CausalGaps: step2,
    step3PortalReEntry: step3,
    step4CrossLens: step4,
    companionFeedback,
  }
}

function defaultNodeMasteryRecord(nodeId: string): NodeMasteryRecord {
  return {
    nodeId,
    mastery: 0,
    peakMastery: 0,
    uncertainty: 1,
    confidence: 0,
    lastPracticedAt: null,
    stabilityDays: 3,
    retentionFactor: 1,
    practiceCount: 0,
    lensCoverage: [],
    masteryByLens: {},
    fragility: 1,
    verifiedTransferBridges: [],
    activeObstructions: [],
    resolvedObstructions: [],
  }
}

/**
 * Pure JSON-safe LearnerState reducer applying a Feynman teach-back evaluation:
 * - Single-lens pass raises local mastery while keeping single-lens fragility elevated.
 * - Cross-lens isomorphism pass (Step 4) expands lensCoverage, clears fragility,
 *   boosts spaced-retention stabilityDays, and resolves repaired obstructions.
 * - Failed causal chains log a Law 2b LearnerMisconceptionRecord without erasing past gains.
 */
export function applyFeynmanMasteryUpdate(
  state: LearnerState,
  report: FeynmanEvaluationReport,
  evaluatedAt = state.asOf,
): LearnerState {
  const prev = state.nodes[report.conceptId] ?? defaultNodeMasteryRecord(report.conceptId)
  const mechanismPassed = report.step1JargonGate.passed && report.step2CausalGaps.passed

  if (!mechanismPassed) {
    const diag = report.step2CausalGaps.steelmanDiagnosis
    const obstructionTag = diag?.obstructionId ?? `gap:${report.treeId}`
    const activeObstructions = prev.activeObstructions.includes(obstructionTag)
      ? prev.activeObstructions
      : [...prev.activeObstructions, obstructionTag]

    const updatedFailNode: NodeMasteryRecord = {
      ...prev,
      lastPracticedAt: evaluatedAt,
      practiceCount: prev.practiceCount + 1,
      activeObstructions,
    }

    const newLogEntries: LearnerMisconceptionRecord[] = diag
      ? [
          ...state.misconceptionLog,
          {
            id: `misc.${report.conceptId}.${state.misconceptionLog.length + 1}`,
            nodeId: report.conceptId,
            obstructionId: obstructionTag,
            recordedAt: evaluatedAt,
            resolvedAt: null,
            classification: diag.classification,
            validSubRegime: diag.validSubRegime,
            repairedScopedRule: diag.repairedScopedRule,
            missingInvariant: diag.missingInvariant,
          },
        ]
      : [...state.misconceptionLog]

    return {
      ...state,
      asOf: evaluatedAt,
      nodes: {
        ...state.nodes,
        [report.conceptId]: updatedFailNode,
      },
      misconceptionLog: newLogEntries,
    }
  }

  // Mechanism passed: compute lens coverage, fragility, and stability growth
  const lenses = new Set<DomainLens>(prev.lensCoverage)
  lenses.add(report.sourceLens)
  if (report.transferClearedFragility && report.step4CrossLens.targetLens) {
    lenses.add(report.step4CrossLens.targetLens)
  }
  const lensCoverage = [...lenses]

  const prevSourceMastery = prev.masteryByLens[report.sourceLens] ?? 0
  const nextSourceMastery = Math.min(1, Number(Math.max(prevSourceMastery + 0.28, 0.72).toFixed(4)))
  const masteryByLens: Record<string, number> = {
    ...prev.masteryByLens,
    [report.sourceLens]: nextSourceMastery,
  }

  if (report.transferClearedFragility && report.step4CrossLens.targetLens) {
    const tLens = report.step4CrossLens.targetLens
    const prevTarget = prev.masteryByLens[tLens] ?? 0
    masteryByLens[tLens] = Math.min(1, Number(Math.max(prevTarget + 0.25, 0.7).toFixed(4)))
  }

  const verifiedBridges = new Set<string>(prev.verifiedTransferBridges)
  const globalVerifiedIso = new Set<string>(state.verifiedIsomorphismIds)
  if (report.transferClearedFragility && report.step4CrossLens.isomorphismId) {
    verifiedBridges.add(report.step4CrossLens.isomorphismId)
    globalVerifiedIso.add(report.step4CrossLens.isomorphismId)
  }

  const multiLensCorroborated = lensCoverage.length >= 2 || verifiedBridges.size >= 1
  const fragility = multiLensCorroborated
    ? Math.max(0.05, Number((prev.fragility * 0.15).toFixed(4)))
    : Math.max(0.6, prev.fragility)

  const masteryGain = report.transferClearedFragility ? 0.32 : 0.18
  const mastery = Math.min(1, Number(Math.max(prev.mastery + masteryGain, 0.68).toFixed(4)))
  const peakMastery = Math.max(prev.peakMastery, mastery)
  const stabilityMultiplier = report.transferClearedFragility ? 2.2 : 1.35
  const stabilityDays = Number((Math.max(3, prev.stabilityDays) * stabilityMultiplier).toFixed(2))
  const uncertainty = Math.max(
    0.05,
    Number((prev.uncertainty * (report.transferClearedFragility ? 0.45 : 0.75)).toFixed(4)),
  )

  const resolvedObstructions = [
    ...new Set([...prev.resolvedObstructions, ...prev.activeObstructions]),
  ]

  const updatedPassNode: NodeMasteryRecord = {
    ...prev,
    mastery,
    peakMastery,
    uncertainty,
    confidence: Number((1 - uncertainty).toFixed(4)),
    lastPracticedAt: evaluatedAt,
    stabilityDays,
    retentionFactor: 1,
    practiceCount: prev.practiceCount + 1,
    lensCoverage,
    masteryByLens,
    fragility,
    verifiedTransferBridges: [...verifiedBridges],
    activeObstructions: [],
    resolvedObstructions,
  }

  const updatedMisconceptions = state.misconceptionLog.map((m) =>
    m.nodeId === report.conceptId && m.resolvedAt === null
      ? { ...m, resolvedAt: evaluatedAt }
      : m,
  )

  return {
    ...state,
    asOf: evaluatedAt,
    nodes: {
      ...state.nodes,
      [report.conceptId]: updatedPassNode,
    },
    verifiedIsomorphismIds: [...globalVerifiedIso],
    misconceptionLog: updatedMisconceptions,
  }
}
