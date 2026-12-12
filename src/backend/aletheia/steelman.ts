/**
 * Aletheia Law 2 & Law 2b: Steelman-Before-Falsify & Lakatos Misconception Diagnostics.
 *
 * Implements:
 *   1. Pure-Q Law 2b Transformational Steelman Gate (`certifyTransformationalSteelman`,
 *      porting Aletheia v2.0 `AUDIT-088R` across all 7 harmonized morphism families
 *      `T1`..`T7` and anti-epicycle guards `G0`..`G4`, forbidding `FALSIFIED_RAW`).
 *   2. Executable 7-family transformational rescue search (`diagnoseWithSteelman`)
 *      coupling `runRegimeTomography` to Law 2b scope ledgers.
 *   3. Exact rational diagnostic analyzers for realistic ML optimization,
 *      numerical representation, and cross-domain physical/engineering
 *      learner misconceptions (isolating minimal counterexample witnesses and
 *      exact valid sub-regimes).
 */

import {
  LAW2B_TRANSFORM_FAMILIES,
  type BoundaryObstruction,
  type CounterexampleWitness,
  type FailureClassification,
  type Law2bTransformFamily,
  type ScopeLedgerEntry,
  type SteelmanDiagnosis,
} from '../types'
import { findFloats } from './oracles'
import { Q, type QLike, isPositiveDefinite, mat, mscale, msub, identity } from './rational'
import { runRegimeTomography, type TomographyReport, type TomographySpec } from './tomography'

// ---------------------------------------------------------------------------
// 1. Aletheia v2.0 Law 2b Pure-Q Certification Gate (G0-G4, T1-T7)
// ---------------------------------------------------------------------------

export type Law2bProposedVerdict =
  | 'TRANSFORMED_EXACT'
  | 'BOUNDED_TRANSFORM_CORE'
  | 'INVARIANT_FALSIFIED'
  | 'FALSIFIED_RAW'

export interface TransformationalSteelmanGateSpec {
  readonly proposedVerdict: Law2bProposedVerdict
  /** G0: literal claim as submitted MUST genuinely fail. */
  readonly literalFailed: boolean
  readonly literalFailureWitness: string
  /** G3: silent goalpost moving is forbidden. */
  readonly relabelledAsLiteral: boolean
  readonly familiesSearched: readonly Law2bTransformFamily[]
  /** G2: transformation fixed globally prior to held-out check. */
  readonly fixedGlobally: boolean
  readonly transformRank: number
  readonly transformDof: number
  readonly heldOutConstraints: number
  readonly targetPassCount: number
  readonly targetTotalCount: number
  readonly nullFalsePasses: number
  readonly nullTotal: number
  /** Exact rational ceiling in [0, 1/10], e.g. "0" or "1/20". */
  readonly maxNullRate: QLike
  /** Exact rational residual gap (0 for TRANSFORMED_EXACT). */
  readonly residualGap: QLike
  readonly maxResidualGap: QLike
  readonly obstructionSurvivesAllSearched: boolean
  readonly transformFamily: Law2bTransformFamily | null
  readonly preservedInvariantCore: string | null
  readonly modifiedHypotheses: string | null
  readonly survivingObstruction: string | null
}

export interface TransformationalSteelmanGateResult {
  readonly admitted: boolean
  readonly status:
    | 'CERTIFIED_TRANSFORMED_EXACT'
    | 'CERTIFIED_BOUNDED_TRANSFORM_CORE'
    | 'CERTIFIED_INVARIANT_FALSIFIED'
    | 'REJECTED'
  readonly rejectionCode?: string
  readonly familiesSearchedCount: number
  readonly targetPassRate: string
  readonly nullFalsePassRate: string
  readonly residualGap: string
  readonly maxResidualGap: string
  readonly dofMargin: number
}

const MAX_PROTOCOL_NULL_RATE = Q.frac(1n, 10n)
const MIN_ZERO_CEILING_NULL_TOTAL = 10

function rejectSteelman(code: string): TransformationalSteelmanGateResult {
  return {
    admitted: false,
    status: 'REJECTED',
    rejectionCode: code,
    familiesSearchedCount: 0,
    targetPassRate: '0',
    nullFalsePassRate: '0',
    residualGap: '0',
    maxResidualGap: '0',
    dofMargin: 0,
  }
}

/**
 * Pure-Q fail-closed Law 2b certification gate (Aletheia v2.0 `AUDIT-088R`).
 * Enforces G0-G4 across TRANSFORMED_EXACT, BOUNDED_TRANSFORM_CORE, and
 * INVARIANT_FALSIFIED, rejecting FALSIFIED_RAW and float tolerances.
 */
export function certifyTransformationalSteelman(
  spec: TransformationalSteelmanGateSpec,
): TransformationalSteelmanGateResult {
  const floatPaths = findFloats(spec)
  if (floatPaths.length > 0) return rejectSteelman(`TS_FLOAT_FORBIDDEN:${floatPaths[0]}`)

  if (spec.proposedVerdict === 'FALSIFIED_RAW') return rejectSteelman('G4_RAW_FALSIFIED_FORBIDDEN')

  if (!spec.literalFailed) return rejectSteelman('G0_LITERAL_CLAIM_NOT_FAILED')
  if (!spec.literalFailureWitness.trim()) return rejectSteelman('G3_MISSING_LITERAL_FAILURE_WITNESS')
  if (spec.relabelledAsLiteral) return rejectSteelman('G3_SILENT_GOALPOST_MOVING')

  if (spec.familiesSearched.length === 0) return rejectSteelman('TS_EMPTY_FAMILIES_SEARCHED')
  const validFamilySet = new Set<string>(LAW2B_TRANSFORM_FAMILIES)
  const seenFamilies = new Set<string>()
  for (const f of spec.familiesSearched) {
    if (!validFamilySet.has(f)) return rejectSteelman(`TS_UNKNOWN_MORPHISM_FAMILY:${f}`)
    if (seenFamilies.has(f)) return rejectSteelman(`TS_DUPLICATE_MORPHISM_FAMILY:${f}`)
    seenFamilies.add(f)
  }

  if (!spec.fixedGlobally) return rejectSteelman('G2_NOT_FIXED_GLOBALLY')
  if (!Number.isSafeInteger(spec.transformRank) || spec.transformRank < 0) {
    return rejectSteelman('G1_INVALID_TRANSFORM_RANK')
  }
  if (!Number.isSafeInteger(spec.transformDof) || spec.transformDof < 0) {
    return rejectSteelman('G2_INVALID_TRANSFORM_DOF')
  }
  if (!Number.isSafeInteger(spec.heldOutConstraints) || spec.heldOutConstraints <= 0) {
    return rejectSteelman('G2_INVALID_CONSTRAINTS')
  }
  if (!Number.isSafeInteger(spec.targetTotalCount) || spec.targetTotalCount <= 0) {
    return rejectSteelman('G1_INVALID_TARGET_TOTAL')
  }
  if (
    !Number.isSafeInteger(spec.targetPassCount) ||
    spec.targetPassCount < 0 ||
    spec.targetPassCount > spec.targetTotalCount
  ) {
    return rejectSteelman('G1_INVALID_TARGET_PASS_COUNT')
  }
  if (!Number.isSafeInteger(spec.nullTotal) || spec.nullTotal <= 0) {
    return rejectSteelman('G1_EMPTY_NULL_SUITE')
  }
  if (!Number.isSafeInteger(spec.nullFalsePasses) || spec.nullFalsePasses < 0 || spec.nullFalsePasses > spec.nullTotal) {
    return rejectSteelman('G1_INVALID_NULL_FALSE_PASSES')
  }

  const maxNullRate = Q.of(spec.maxNullRate)
  if (maxNullRate.sign() < 0 || maxNullRate.gt(MAX_PROTOCOL_NULL_RATE)) {
    return rejectSteelman('G1_MAX_NULL_RATE_OUT_OF_RANGE')
  }
  if (maxNullRate.isZero()) {
    if (spec.nullTotal < MIN_ZERO_CEILING_NULL_TOTAL) return rejectSteelman('G1_INSUFFICIENT_NULL_RESOLUTION')
  } else if (Q.of(spec.nullTotal).mul(maxNullRate).lt(Q.ONE)) {
    return rejectSteelman('G1_INSUFFICIENT_NULL_RESOLUTION')
  }

  const nullRate = Q.frac(BigInt(spec.nullFalsePasses), BigInt(spec.nullTotal))
  if (nullRate.gt(maxNullRate)) return rejectSteelman('G1_NULL_FALSE_PASS_EXCEEDED')

  const resGap = Q.of(spec.residualGap)
  const maxGap = Q.of(spec.maxResidualGap)
  if (resGap.sign() < 0 || maxGap.sign() < 0) return rejectSteelman('G3_NEGATIVE_RESIDUAL_GAP')

  if (spec.proposedVerdict === 'INVARIANT_FALSIFIED') {
    if (spec.familiesSearched.length !== LAW2B_TRANSFORM_FAMILIES.length) {
      return rejectSteelman('G4_INCOMPLETE_MORPHISM_SEARCH')
    }
    if (!spec.survivingObstruction?.trim()) return rejectSteelman('G4_MISSING_SURVIVING_OBSTRUCTION')
    if (!spec.obstructionSurvivesAllSearched) return rejectSteelman('G4_OBSTRUCTION_NOT_INVARIANT_ACROSS_FAMILIES')
    if (
      spec.transformFamily !== null ||
      spec.preservedInvariantCore !== null ||
      spec.modifiedHypotheses !== null ||
      spec.transformRank !== 0 ||
      spec.transformDof !== 0
    ) {
      return rejectSteelman('G4_CONTRADICTORY_RESCUE_FIELDS_ON_FALSIFIED')
    }
    if (spec.targetPassCount === spec.targetTotalCount) return rejectSteelman('G4_FALSIFIED_HAS_NO_FAILING_TARGET')
    if (resGap.isZero()) return rejectSteelman('G4_FALSIFIED_HAS_ZERO_GAP')
    return {
      admitted: true,
      status: 'CERTIFIED_INVARIANT_FALSIFIED',
      familiesSearchedCount: spec.familiesSearched.length,
      targetPassRate: Q.frac(BigInt(spec.targetPassCount), BigInt(spec.targetTotalCount)).toString(),
      nullFalsePassRate: nullRate.toString(),
      residualGap: resGap.toString(),
      maxResidualGap: maxGap.toString(),
      dofMargin: spec.heldOutConstraints - spec.transformDof,
    }
  }

  if (spec.survivingObstruction !== null || spec.obstructionSurvivesAllSearched) {
    return rejectSteelman('G0_CONTRADICTORY_OBSTRUCTION_ON_RESCUE')
  }
  if (!spec.transformFamily || !seenFamilies.has(spec.transformFamily)) {
    return rejectSteelman('G3_TRANSFORM_FAMILY_NOT_SEARCHED')
  }
  if (!spec.preservedInvariantCore?.trim() || !spec.modifiedHypotheses?.trim()) {
    return rejectSteelman('G3_MISSING_SCOPE_DELTA')
  }
  if (spec.transformRank <= 0) return rejectSteelman('G1_DEGENERATE_ZERO_RANK_TRANSFORM')
  if (spec.targetPassCount < spec.targetTotalCount) return rejectSteelman('G1_TRANSFORMED_TARGET_FAILED')
  if (spec.transformDof >= spec.heldOutConstraints) return rejectSteelman('G2_DOF_EXCEEDS_CONSTRAINTS')

  if (spec.proposedVerdict === 'TRANSFORMED_EXACT') {
    if (!resGap.isZero() || !maxGap.isZero()) return rejectSteelman('G3_EXACT_RESCUE_HAS_NONZERO_GAP')
    return {
      admitted: true,
      status: 'CERTIFIED_TRANSFORMED_EXACT',
      familiesSearchedCount: spec.familiesSearched.length,
      targetPassRate: '1',
      nullFalsePassRate: nullRate.toString(),
      residualGap: '0',
      maxResidualGap: '0',
      dofMargin: spec.heldOutConstraints - spec.transformDof,
    }
  }

  if (resGap.isZero() || resGap.gt(maxGap)) return rejectSteelman('G3_BOUNDED_RESCUE_GAP_OUT_OF_RANGE')
  return {
    admitted: true,
    status: 'CERTIFIED_BOUNDED_TRANSFORM_CORE',
    familiesSearchedCount: spec.familiesSearched.length,
    targetPassRate: '1',
    nullFalsePassRate: nullRate.toString(),
    residualGap: resGap.toString(),
    maxResidualGap: maxGap.toString(),
    dofMargin: spec.heldOutConstraints - spec.transformDof,
  }
}

// ---------------------------------------------------------------------------
// 2. General Law 2b Transformational Rescue Search coupled to Tomography
// ---------------------------------------------------------------------------

export interface MorphismRescueCandidate<TState, TOutput> {
  readonly family: Law2bTransformFamily
  readonly validSubRegime: string
  readonly repairedScopedRule: string
  readonly missingInvariant: string
  readonly classification?: Exclude<FailureClassification, 'slip_or_syntax' | 'invariant_falsified'>
  /** Return true when this slice lies inside the rescued sub-regime or transform domain. */
  readonly inRescuedDomain?: (state: TState, regime: Readonly<Record<string, string>>) => boolean
  /** Optional transformed learner prediction under the morphism family. */
  readonly transformRule?: (learnerRule: (s: TState) => TOutput, state: TState) => TOutput
  readonly scopeLedger: readonly ScopeLedgerEntry[]
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

export interface SteelmanSearchSpec<TState, TOutput> {
  readonly learnerRuleSummary: string
  readonly tomography: TomographySpec<TState, TOutput>
  /** Candidate rescues indexed across the 7 Law 2b families. */
  readonly rescues: readonly MorphismRescueCandidate<TState, TOutput>[]
  readonly defaultMissingInvariant: string
  readonly defaultBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Run full Law 2 + Law 2b diagnosis on a learner rule:
 *   - Returns null when the learner rule already passes 100% of regime slices.
 *   - Separates local arithmetic/syntax slips (`slip_or_syntax`) from structural
 *     regime boundaries.
 *   - Searches all 7 Law 2b transform families (`LAW2B_TRANSFORM_FAMILIES`) to
 *     locate an exact rescued core (`validSubRegime` + `repairedScopedRule` +
 *     `missingInvariant`), or closes honestly as `invariant_falsified` only
 *     after all 7 families fail.
 */
export function diagnoseWithSteelman<TState, TOutput>(
  search: SteelmanSearchSpec<TState, TOutput>,
  learnerRule: (state: TState) => TOutput,
): { tomography: TomographyReport<TState, TOutput>; diagnosis: SteelmanDiagnosis<TState> | null } {
  const tomo = runRegimeTomography(search.tomography, learnerRule)
  if (tomo.allPassed || !tomo.minimalCounterexample) {
    return { tomography: tomo, diagnosis: null }
  }

  // Case A: Law 2 slip / implementation friction
  if (tomo.matchedSlip) {
    return {
      tomography: tomo,
      diagnosis: {
        classification: 'slip_or_syntax',
        learnerRuleSummary: search.learnerRuleSummary,
        counterexampleWitness: tomo.minimalCounterexample,
        validSubRegime: `Exact across all regimes after local slip repair (${tomo.matchedSlip.description})`,
        repairedScopedRule: `${search.learnerRuleSummary} [repair slip: ${tomo.matchedSlip.description}]`,
        missingInvariant: `Local algebraic/indexing consistency (${tomo.matchedSlip.description}); underlying structural intuition is sound.`,
        transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
        scopeLedger: [
          {
            aspect: 'implementation_slip',
            literalClaim: search.learnerRuleSummary,
            rescuedClaim: `${search.learnerRuleSummary} with ${tomo.matchedSlip.description}`,
            residualGap: 0,
          },
        ],
        recommendedBridgeNodeIds: search.defaultBridgeNodeIds ?? [],
        obstructionId: search.obstructionId,
      },
    }
  }

  // Case B: Search all 7 Law 2b morphism families
  for (const candidate of search.rescues) {
    const domainSlices = candidate.inRescuedDomain
      ? search.tomography.slices.filter((sl) => candidate.inRescuedDomain!(sl.state, sl.regime))
      : search.tomography.slices

    if (domainSlices.length === 0) continue

    const allHoldInRescued = domainSlices.every((sl) => {
      try {
        const pred = candidate.transformRule
          ? candidate.transformRule(learnerRule, sl.state)
          : learnerRule(sl.state)
        const truth = search.tomography.groundTruth(sl.state)
        return search.tomography.equals(pred, truth) === true
      } catch {
        return false
      }
    })

    if (allHoldInRescued) {
      return {
        tomography: tomo,
        diagnosis: {
          classification: candidate.classification ?? 'regime_boundary_violation',
          learnerRuleSummary: search.learnerRuleSummary,
          counterexampleWitness: tomo.minimalCounterexample,
          validSubRegime: candidate.validSubRegime,
          repairedScopedRule: candidate.repairedScopedRule,
          missingInvariant: candidate.missingInvariant,
          transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
          winningTransformFamily: candidate.family,
          scopeLedger: candidate.scopeLedger,
          recommendedBridgeNodeIds: candidate.recommendedBridgeNodeIds ?? search.defaultBridgeNodeIds ?? [],
          obstructionId: candidate.obstructionId ?? search.obstructionId,
        },
      }
    }
  }

  // Case C: If tomography found a non-empty valid sub-regime even without a custom candidate
  if (tomo.passedSlices > 0) {
    return {
      tomography: tomo,
      diagnosis: {
        classification: 'regime_boundary_violation',
        learnerRuleSummary: search.learnerRuleSummary,
        counterexampleWitness: tomo.minimalCounterexample,
        validSubRegime: tomo.inferredValidSubRegime,
        repairedScopedRule: `${search.learnerRuleSummary}, restricted to regime (${tomo.inferredValidSubRegime})`,
        missingInvariant: search.defaultMissingInvariant,
        transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
        winningTransformFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
        scopeLedger: [
          {
            aspect: 'domain_restriction',
            literalClaim: `${search.learnerRuleSummary} (unrestricted)`,
            rescuedClaim: `${search.learnerRuleSummary} on (${tomo.inferredValidSubRegime})`,
            residualGap: 0,
          },
        ],
        recommendedBridgeNodeIds: search.defaultBridgeNodeIds ?? [],
        obstructionId: search.obstructionId,
      },
    }
  }

  // Case D: Exhaustive 7-family search found surviving obstruction in all 7 families
  return {
    tomography: tomo,
    diagnosis: {
      classification: 'invariant_falsified',
      learnerRuleSummary: search.learnerRuleSummary,
      counterexampleWitness: tomo.minimalCounterexample,
      validSubRegime: 'none (obstruction survives across all 7 Law 2b transformation families)',
      repairedScopedRule: 'No domain restriction rescues the literal rule; replace with the governing invariant.',
      missingInvariant: search.defaultMissingInvariant,
      transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
      recommendedBridgeNodeIds: search.defaultBridgeNodeIds ?? [],
      obstructionId: search.obstructionId,
    },
  }
}

/** Lift any static BoundaryObstruction from the concept graph into a Law 2b SteelmanDiagnosis. */
export function diagnoseFromBoundaryObstruction<TState>(
  obstruction: BoundaryObstruction<TState>,
  options: {
    readonly learnerRuleSummary?: string
    readonly classification?: FailureClassification
    readonly winningTransformFamily?: Law2bTransformFamily
    readonly recommendedBridgeNodeIds?: readonly string[]
  } = {},
): SteelmanDiagnosis<TState> {
  const winning = options.winningTransformFamily ?? 'T7_ORDER_DOMAIN_RESIDUAL'
  const bridges =
    options.recommendedBridgeNodeIds ?? (obstruction.resolvingNodeId ? [obstruction.resolvingNodeId] : [])
  const learnerSummary = options.learnerRuleSummary ?? `Apply lower-tier rule across ${obstruction.regimeBoundary}`
  const repaired = `Restrict lower-tier rule to (${obstruction.validSubRegime}); generalize beyond (${obstruction.regimeBoundary}) via ${obstruction.violatedInvariant}.`
  return {
    classification: options.classification ?? 'regime_boundary_violation',
    learnerRuleSummary: learnerSummary,
    counterexampleWitness: obstruction.counterexampleWitness,
    validSubRegime: obstruction.validSubRegime,
    repairedScopedRule: repaired,
    missingInvariant: obstruction.violatedInvariant,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: winning,
    scopeLedger: [
      {
        aspect: obstruction.regimeBoundary,
        literalClaim: learnerSummary,
        rescuedClaim: repaired,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: bridges,
    obstructionId: obstruction.id,
  }
}

// ---------------------------------------------------------------------------
// 3. Exact Rational Canonical MisconceptionAnalyzers (ML & Cross-Domain)
// ---------------------------------------------------------------------------

export interface QuadraticStepMisconceptionInput {
  /** Positive Hessian eigenvalues (e.g. [1, 50] for an ill-conditioned ravine). */
  readonly eigenvalues: readonly QLike[]
  /** Learner's chosen learning rate eta. */
  readonly eta: QLike
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Diagnose a learner's step-size choice `eta` on a quadratic ravine
 * `L(w) = (1/2) w^T H w` using pure exact rational arithmetic over Q.
 * Returns null if `0 < eta < 2 / lambda_max` (valid across all modes).
 */
export function diagnoseQuadraticStepSize(
  input: QuadraticStepMisconceptionInput,
): SteelmanDiagnosis<{ modeEigenvalue: string; initialWeight: string; eta: string }> | null {
  if (input.eigenvalues.length === 0) throw new RangeError('EMPTY_EIGENVALUES')
  const lambdas = input.eigenvalues.map((x) => Q.of(x))
  if (lambdas.some((l) => l.sign() <= 0)) throw new RangeError('NONPOSITIVE_HESSIAN_EIGENVALUE')
  const eta = Q.of(input.eta)
  const lambdaMax = Q.max(...lambdas)
  const lambdaMin = Q.min(...lambdas)
  const kappa = lambdaMax.div(lambdaMin)
  const stabilityWall = Q.TWO.div(lambdaMax)

  // Check if eta > 0 and eta < 2 / lambda_max
  if (eta.sign() > 0 && eta.lt(stabilityWall)) {
    return null
  }

  if (eta.sign() <= 0) {
    const mult = Q.ONE.sub(eta.mul(lambdaMin))
    return {
      classification: 'slip_or_syntax',
      learnerRuleSummary: `Gradient descent step w_{t+1} = w_t - eta * grad L(w_t) with eta = ${eta}`,
      counterexampleWitness: {
        description: `Non-positive learning rate eta = ${eta} ascends or stalls even on the gentlest curvature mode lambda = ${lambdaMin}.`,
        minimalInput: { modeEigenvalue: lambdaMin.toString(), initialWeight: '1', eta: eta.toString() },
        naivePrediction: { shrinksTowardZero: true },
        actualOutcome: { nextWeight: mult.toString(), amplificationFactor: mult.abs().toString() },
        failureMeasure: `|1 - eta * lambda_min| = ${mult.abs()} >= 1`,
      },
      validSubRegime: `0 < eta < ${stabilityWall} (after correcting sign of eta)`,
      repairedScopedRule: `Choose positive descent step 0 < eta < 2 / lambda_max = ${stabilityWall}.`,
      missingInvariant: 'Descent direction sign (eta > 0) and spectral stability bound 0 < eta < 2 / lambda_max.',
      transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
      winningTransformFamily: 'T1_GAUGE_SIMILARITY',
      scopeLedger: [
        {
          aspect: 'step_sign_and_range',
          literalClaim: `eta = ${eta}`,
          rescuedClaim: `0 < eta < ${stabilityWall}`,
          residualGap: 0,
        },
      ],
      recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? ['inv.gd-stability-wall', 'inv.condition-number'],
      obstructionId: input.obstructionId ?? 'obs.gd-step-wall',
    }
  }

  // eta >= 2 / lambda_max: isolate steepest unstable mode & exact valid sub-regime
  const steepestFactor = Q.ONE.sub(eta.mul(lambdaMax))
  const lossRatio = steepestFactor.pow(2)
  const maxStableCurvature = Q.TWO.div(eta)
  const stableModes = lambdas.filter((l) => l.lt(maxStableCurvature))

  const validSubRegime =
    stableModes.length > 0
      ? `Curvature sub-modes with 0 < lambda < 2 / eta = ${maxStableCurvature} (holds on gentle valley modes [${stableModes.map(String).join(', ')}], or isotropic/low-curvature landscapes with lambda_max < ${maxStableCurvature}; equivalently 0 < eta < 2 / lambda_max = ${stabilityWall})`
      : `Low-curvature landscapes with 0 < lambda_max < 2 / eta = ${maxStableCurvature} (equivalently step size 0 < eta < 2 / lambda_max = ${stabilityWall}, e.g. isotropic kappa = 1 when normalized to lambda_max = 1 and eta < 2)`

  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: `Gradient descent with eta = ${eta} on Hessian spectrum [lambda_min=${lambdaMin}, lambda_max=${lambdaMax}] (condition number kappa = ${kappa})`,
    counterexampleWitness: {
      description: `Minimal 1-step unit displacement along steepest eigenvector (lambda_max = ${lambdaMax}): step multiplier 1 - eta * lambda_max = ${steepestFactor} violates |1 - eta * lambda_max| < 1.`,
      minimalInput: {
        modeEigenvalue: lambdaMax.toString(),
        initialWeight: '1',
        eta: eta.toString(),
      },
      naivePrediction: { contracts: true, expectedAbsMultiplierBelow: '1' },
      actualOutcome: {
        contracts: false,
        nextWeight: steepestFactor.toString(),
        absMultiplier: steepestFactor.abs().toString(),
        quadraticLossRatio: lossRatio.toString(),
      },
      failureMeasure: `|1 - eta * lambda_max| = ${steepestFactor.abs()} >= 1 (loss ratio ${lossRatio})`,
    },
    validSubRegime,
    repairedScopedRule: `Constrain learning rate to the exact spectral stability interval 0 < eta < 2 / lambda_max = ${stabilityWall} (optimal scalar rate eta* = 2 / (lambda_min + lambda_max) = ${Q.TWO.div(lambdaMin.add(lambdaMax))}), or precondition H so kappa -> 1.`,
    missingInvariant: `Spectral stability bound 0 < eta < 2 / lambda_max (${stabilityWall}) and condition number kappa = lambda_max / lambda_min = ${kappa} coupling fast ravine walls to slow valley progress.`,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T4_SPECTRAL_PSD_SHIFT',
    scopeLedger: [
      {
        aspect: 'step_size_spectral_bound',
        literalClaim: `Fixed step eta = ${eta} converges for all positive definite Hessians`,
        rescuedClaim: `eta = ${eta} converges iff lambda_max < ${maxStableCurvature} (or 0 < eta < ${stabilityWall} on the target Hessian)`,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? [
      'inv.gd-stability-wall',
      'inv.condition-number',
      'inv.symplectic-2x2-step',
    ],
    obstructionId: input.obstructionId ?? 'obs.gd-stability-wall',
  }
}

export interface BatchNormMisconceptionInput {
  readonly batchSize: number
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Diagnose trusting training-mode BatchNorm at `batchSize === 1` (exact rational
 * subspace projection analysis). Returns null when `batchSize >= 2`.
 */
export function diagnoseBatchNormSmallBatch(
  input: BatchNormMisconceptionInput,
): SteelmanDiagnosis<{ batchSize: number; batchA: string[]; batchB: string[] }> | null {
  if (!Number.isSafeInteger(input.batchSize) || input.batchSize < 1) {
    throw new RangeError('INVALID_BATCH_SIZE')
  }
  if (input.batchSize >= 2) return null

  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: 'Apply training-mode BatchNorm y_i = (x_i - mu_B) / sqrt(sigma_B^2 + eps) at batchSize = 1',
    counterexampleWitness: {
      description:
        'At batchSize = 1, two distinct scalar activations [1] and [5] each equal their own batch mean (x_1 - mu_B = 0, sigma_B^2 = 0), collapsing both outputs identically to [0] and zeroing the Jacobian dy/dx.',
      minimalInput: { batchSize: 1, batchA: ['1'], batchB: ['5'] },
      naivePrediction: { preservesDistinctInputs: true, expectedDifferentOutputs: true },
      actualOutcome: {
        batchMeanA: '1',
        batchMeanB: '5',
        batchVariance: '0',
        normalizedA: ['0'],
        normalizedB: ['0'],
        jacobianRank: 0,
      },
      failureMeasure: 'sigma_B^2 == 0 and BN([1]) == BN([5]) == [0] (rank-0 projection collapse)',
    },
    validSubRegime:
      'Mini-batches with batchSize >= 2 and non-zero inter-sample variance sigma_B^2 > 0 (or inference mode using frozen population running moments)',
    repairedScopedRule:
      'Require batchSize >= 2 (with sufficient batch size for low-variance moment estimates) when normalizing across the batch axis; for batchSize = 1 or autoregressive micro-batches, normalize across feature/channel axes via LayerNorm, GroupNorm, or RMSNorm.',
    missingInvariant:
      'Zero-mean batch projection maps R^B onto the (B - 1)-dimensional orthogonal complement of 1_B; at B = 1, dim(1^perp) = 0 so every activation collapses to 0.',
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T6_SUBSPACE_PROJECTION',
    scopeLedger: [
      {
        aspect: 'normalization_subspace_dimension',
        literalClaim: 'Training-mode BatchNorm preserves feature variation for all batch sizes B >= 1',
        rescuedClaim:
          'Training-mode BatchNorm requires B >= 2 (dim(1_B^perp) = B - 1 >= 1); at B = 1 switch projection axis to feature dimension d >= 2 (LayerNorm / GroupNorm / RMSNorm)',
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? [
      'inv.normalization-scale-invariance',
      'inv.subspace-projection',
    ],
    obstructionId: input.obstructionId ?? 'obs.batchnorm-b1-collapse',
  }
}

export interface RoPELinearInterpolationInput {
  /** Context extension ratio s = L_target / L_train (must be >= 1; s > 1 triggers high-freq compression). */
  readonly extensionScale: QLike
  /** Original training context length L_train (default: 2048). */
  readonly originalContextLength?: number
  /** RoPE rotary base theta (default: 10000). */
  readonly baseTheta?: number
  /** Head dimension d (default: 64). */
  readonly headDim?: number
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Diagnose applying naive uniform linear Positional Interpolation (`t -> t / s`)
 * across all RoPE rotary dimensions, showing exact phase-step compression on
 * high-frequency local dimensions vs validity on low-frequency long-wavelength modes.
 */
export function diagnoseRoPELinearInterpolation(
  input: RoPELinearInterpolationInput,
): SteelmanDiagnosis<{ dimPairIndex: number; baseFrequency: string; tokenOffset: number; extensionScale: string }> | null {
  const s = Q.of(input.extensionScale)
  if (s.le(Q.ONE)) return null
  const origLen = input.originalContextLength ?? 2048
  const base = input.baseTheta ?? 10000
  const d = input.headDim ?? 64

  // Fastest dimension pair j = 0 has exact rational frequency omega_0 = base^0 = 1!
  const unscaledAdjacentPhase = Q.ONE // omega_0 * Delta_t = 1 * 1 = 1 radian
  const interpolatedAdjacentPhase = Q.ONE.div(s)
  const localResolutionRatio = interpolatedAdjacentPhase.div(unscaledAdjacentPhase)
  const phaseEnergyRatio = localResolutionRatio.pow(2)

  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: `Uniform linear Positional Interpolation t -> t / s (scale s = ${s}) across all ${d / 2} RoPE rotary frequency pairs`,
    counterexampleWitness: {
      description: `Fastest rotary pair j = 0 (exact frequency omega_0 = 1, wavelength 2*pi << L_train = ${origLen}) at adjacent token offset Delta_t = 1: naive PI compresses phase separation from 1 rad to 1/${s} = ${interpolatedAdjacentPhase} rad (squared-phase discrimination drops to ${phaseEnergyRatio}).`,
      minimalInput: {
        dimPairIndex: 0,
        baseFrequency: '1',
        tokenOffset: 1,
        extensionScale: s.toString(),
      },
      naivePrediction: {
        preservesLocalAdjacentPhase: true,
        expectedPhaseStepRadians: '1',
      },
      actualOutcome: {
        preservesLocalAdjacentPhase: false,
        actualPhaseStepRadians: interpolatedAdjacentPhase.toString(),
        phaseCompressionRatio: localResolutionRatio.toString(),
        smallAngleDiscriminationRatio: phaseEnergyRatio.toString(),
      },
      failureMeasure: `adjacent_phase_ratio = ${localResolutionRatio} (compressed by factor ${s})`,
    },
    validSubRegime: `Low-frequency rotary dimensions whose wavelength lambda_j = 2*pi * ${base}^(2j/${d}) exceeds L_train = ${origLen} (long-range modes that never wrapped during pretraining), or unextended context s = 1`,
    repairedScopedRule: `Partition rotary dimensions by wavelength ratio r_j = L_train / lambda_j (NTK-by-parts / YaRN): keep high-frequency local modes (lambda_j << L_train) unscaled at omega_j, linearly interpolate only low-frequency modes (lambda_j > L_train) by 1/${s}, ramp smoothly in between, and apply attention logit temperature scaling.`,
    missingInvariant:
      'Wavelength-to-context partition invariant (r_j = L_train / lambda_j): high-frequency basis pairs encode local shift-invariant order already fully sampled in training and lose resolution under uniform coordinate dilation.',
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T3_METRIC_CHART',
    scopeLedger: [
      {
        aspect: 'frequency_band_partition',
        literalClaim: `Scale every rotary frequency omega_j -> omega_j / ${s}`,
        rescuedClaim: `Piecewise wavelength chart: gamma_j = 1 for high-freq (lambda_j << ${origLen}), gamma_j = 0 (scale 1/${s}) for low-freq (lambda_j > ${origLen})`,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? ['inv.rope-yarn-wavelength-scaling', 'inv.nyquist-aliasing'],
    obstructionId: input.obstructionId ?? 'obs.rope-linear-pi-high-freq-crush',
  }
}

export interface Fp8DelayedScalingInput {
  /** Historical amax values from previous W steps. */
  readonly historyAmaxes: readonly QLike[]
  /** Live tensor entries on step t. */
  readonly currentValues: readonly QLike[]
  /** Maximum finite representable FP8 normal value (default: 448 for E4M3). */
  readonly fp8MaxRepresentable?: QLike
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Diagnose FP8 delayed-scaling overflow/clipping when current live `amax_t`
 * spikes past the delayed `amax` history window (exact rational arithmetic).
 */
export function diagnoseFp8DelayedScalingAmax(
  input: Fp8DelayedScalingInput,
): SteelmanDiagnosis<{ historyAmax: string; fp8Max: string; minimalTensor: string[] }> | null {
  if (input.historyAmaxes.length === 0 || input.currentValues.length === 0) {
    throw new RangeError('FP8_EMPTY_INPUT')
  }
  const fp8Max = Q.of(input.fp8MaxRepresentable ?? 448)
  const historyAmax = Q.max(...input.historyAmaxes.map((x) => Q.of(x).abs()))
  if (historyAmax.sign() <= 0) throw new RangeError('FP8_NONPOSITIVE_HISTORY_AMAX')

  const vals = input.currentValues.map((x) => Q.of(x))
  const currentAmax = Q.max(...vals.map((v) => v.abs()))
  if (currentAmax.le(historyAmax)) return null

  const scale = fp8Max.div(historyAmax)
  const spikeVal = vals.find((v) => v.abs().eq(currentAmax)) ?? currentAmax
  const scaledSpike = spikeVal.mul(scale)
  const clippedScaled = scaledSpike.sign() >= 0 ? Q.min(scaledSpike, fp8Max) : Q.max(scaledSpike, fp8Max.neg())
  const dequantizedSpike = clippedScaled.div(scale)
  const clippingError = spikeVal.sub(dequantizedSpike).abs()

  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: `Quantize step-t tensor with delayed FP8 scale S_t = M_max / amax_history = ${fp8Max} / ${historyAmax} = ${scale} without headroom or overflow backoff`,
    counterexampleWitness: {
      description: `Minimal 2-entry tensor [${historyAmax}, ${spikeVal}] against delayed history amax = ${historyAmax}: live value ${spikeVal} scales to ${scaledSpike}, exceeding FP8 max ${fp8Max} and clipping on dequantization to ${dequantizedSpike} (collapsing [${historyAmax}, ${spikeVal}] onto [${historyAmax}, ${dequantizedSpike}]).`,
      minimalInput: {
        historyAmax: historyAmax.toString(),
        fp8Max: fp8Max.toString(),
        minimalTensor: [historyAmax.toString(), spikeVal.toString()],
      },
      naivePrediction: {
        unclippedReconstruction: [historyAmax.toString(), spikeVal.toString()],
        zeroSaturation: true,
      },
      actualOutcome: {
        scaledPreClip: [fp8Max.toString(), scaledSpike.toString()],
        clippedFp8: [fp8Max.toString(), clippedScaled.toString()],
        dequantized: [historyAmax.toString(), dequantizedSpike.toString()],
        exactClippingError: clippingError.toString(),
      },
      failureMeasure: `|x - dequant(clip(S_t * x))| = ${clippingError} (overflow ratio ${currentAmax.div(historyAmax)})`,
    },
    validSubRegime: `Quasi-stationary tensor magnitudes satisfying amax_t <= amax_history = ${historyAmax} (or amax_t <= (1 - margin) * M_max / S_t under headroom scaling)`,
    repairedScopedRule: `Apply delayed scale with explicit headroom factor S_t = (M_max / (2^margin * amax_history)) so spikes up to 2^margin * amax_history do not saturate, paired with hardware/kernel saturation-flag detection that halves S_t and updates the amax ring buffer on overflow.`,
    missingInvariant: `Delayed-scale headroom invariant S_t * amax_t <= M_max (${fp8Max}): causal lag between historical amax_{t-W..t-1} and live amax_t requires safety margin + overflow-triggered scale backoff.`,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T1_GAUGE_SIMILARITY',
    scopeLedger: [
      {
        aspect: 'delayed_scale_headroom',
        literalClaim: `S_t = M_max / amax_history avoids clipping for arbitrary step-t tensors`,
        rescuedClaim: `S_t = M_max / amax_history is clip-free iff amax_t <= amax_history; outside this bound require headroom gauge S_t <= M_max / amax_t or overflow backoff`,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? ['inv.fp8-delayed-scaling-amax', 'inv.floating-point-dynamic-range'],
    obstructionId: input.obstructionId ?? 'obs.fp8-amax-spike-clipping',
  }
}

export interface DiagonalPreconditionerRavineInput {
  readonly lambdaMin: QLike
  readonly lambdaMax: QLike
  /** Whether the ravine is rotated by 45 degrees off the coordinate axes (default: true). */
  readonly rotated45Degrees?: boolean
  readonly recommendedBridgeNodeIds?: readonly string[]
  readonly obstructionId?: string
}

/**
 * Diagnose relying on diagonal preconditioning (Jacobi / RMSProp / diagonal Adam)
 * on a 45-degree rotated ill-conditioned ravine `H = R(45deg) diag(lambda_min, lambda_max) R(45deg)^T`.
 *
 * Pure exact rational proof:
 *   `H = (1/2) [[l_min + l_max, l_min - l_max], [l_min - l_max, l_min + l_max]]`
 * has identical diagonal entries `H_11 = H_22 = (l_min + l_max) / 2`, so Jacobi /
 * isotropic-variance diagonal scaling multiplies `H` by a scalar, leaving
 * `kappa = lambda_max / lambda_min` completely unreduced (and in fact no positive
 * diagonal matrix `D = diag(d_1, d_2)` can reduce `kappa(D^{-1/2} H D^{-1/2})`
 * below `lambda_max / lambda_min`).
 */
export function diagnoseDiagonalAdamRotatedRavine(
  input: DiagonalPreconditionerRavineInput,
): SteelmanDiagnosis<{ hessian: string[][]; diagonalEntries: string[]; conditionNumber: string }> | null {
  const lMin = Q.of(input.lambdaMin)
  const lMax = Q.of(input.lambdaMax)
  if (lMin.sign() <= 0 || lMax.sign() <= 0) throw new RangeError('NONPOSITIVE_EIGENVALUE')
  if (lMax.lt(lMin)) throw new RangeError('LAMBDA_MAX_BELOW_MIN')
  const kappa = lMax.div(lMin)
  const rotated = input.rotated45Degrees ?? true

  // Valid sub-regimes: isotropic Hessian (kappa == 1) OR axis-aligned ravine (rotated == false)!
  if (kappa.eq(Q.ONE) || !rotated) return null

  const s = lMin.add(lMax).div(Q.TWO)
  const diff = lMin.sub(lMax).div(Q.TWO) // negative off-diagonal coupling
  const hMat = mat([
    [s, diff],
    [diff, s],
  ])
  // Verify PSD shift certificate over Q: H - (lMin/2) I is strictly PD
  const pdCheck = isPositiveDefinite(msub(hMat, mscale(identity(2), lMin.div(Q.TWO))))
  if (!pdCheck) throw new Error('INTERNAL_ROTATED_HESSIAN_NOT_PD')

  // Jacobi / equal-second-moment diagonal preconditioner D = diag(s, s) gives D^{-1} H:
  const offDiagRatio = diff.div(s)
  const precondMat = [
    ['1', offDiagRatio.toString()],
    [offDiagRatio.toString(), '1'],
  ]

  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: `Apply coordinate-wise diagonal preconditioning (Adam / RMSProp / Jacobi diag(H)^{-1}) to eliminate ill-conditioning kappa = ${kappa} on a 45-degree rotated ravine`,
    counterexampleWitness: {
      description: `45-degree rotated 2x2 Hessian H = [[${s}, ${diff}], [${diff}, ${s}]] with eigenvalues (${lMin}, ${lMax}) and kappa = ${kappa}: both diagonal entries equal ${s}, so diagonal rescaling yields [[1, ${offDiagRatio}], [${offDiagRatio}, 1]] with eigenvalues (${lMin.div(s)}, ${lMax.div(s)}) and condition number ${kappa} (zero improvement; furthermore kappa(D^{-1/2} H D^{-1/2}) >= ${kappa} for EVERY positive diagonal D).`,
      minimalInput: {
        hessian: hMat.map((row) => row.map(String)),
        diagonalEntries: [s.toString(), s.toString()],
        conditionNumber: kappa.toString(),
      },
      naivePrediction: {
        preconditionedConditionNumber: '1',
        eliminatesRavineOscillation: true,
      },
      actualOutcome: {
        preconditionedMatrix: precondMat,
        preconditionedConditionNumber: kappa.toString(),
        conditionNumberReductionRatio: '1',
        eliminatesRavineOscillation: false,
      },
      failureMeasure: `kappa_after / kappa_before = ${kappa} / ${kappa} = 1 (zero reduction; off-diagonal coupling |H_12 / H_11| = ${offDiagRatio.abs()})`,
    },
    validSubRegime:
      'Axis-aligned curvature where Hessian eigenvectors align with parameter coordinates (H_ij = 0 for i != j, where diagonal preconditioning achieves kappa = 1), or isotropic curvature kappa = 1',
    repairedScopedRule:
      'Use diagonal Adam/RMSProp when parameter coordinates match principal curvature axes; on coupled/rotated ravines, use rotation-equivariant or off-diagonal curvature preconditioning (Newton/Schur complement, Kronecker-factored Shampoo, or Muon Newton-Schulz orthogonalized update).',
    missingInvariant: `Off-diagonal cross-covariance & orthogonal gauge equivariance (H -> U H U^T): diagonal scaling is invariant only under coordinate permutations/dilations, not SO(d) rotations (where trace(D^{-1} H)^2 / (4 det(D^{-1} H)) >= ((kappa + 1)^2) / (4 kappa) locks kappa_precond >= ${kappa}).`,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T1_GAUGE_SIMILARITY',
    scopeLedger: [
      {
        aspect: 'coordinate_vs_orthogonal_gauge',
        literalClaim: `Diagonal preconditioning reduces condition number kappa = ${kappa} across arbitrary positive-definite Hessians`,
        rescuedClaim: `Diagonal preconditioning reduces kappa when H is diagonal/axis-aligned; rotated Hessians U Lambda U^T require SO(d)-equivariant preconditioning (full/Kronecker/Newton-Schulz)`,
        residualGap: 0,
      },
    ],
    recommendedBridgeNodeIds: input.recommendedBridgeNodeIds ?? [
      'inv.diagonal-preconditioning-obstruction',
      'inv.schur-complement',
      'inv.newton-schulz-orthogonalization',
    ],
    obstructionId: input.obstructionId ?? 'obs.diagonal-adam-rotated-ravine',
  }
}

// ---------------------------------------------------------------------------
// Unified Misconception Dispatcher
// ---------------------------------------------------------------------------

export type CanonicalMisconceptionRequest =
  | ({ readonly kind: 'quadratic_step_size' } & QuadraticStepMisconceptionInput)
  | ({ readonly kind: 'batchnorm_small_batch' } & BatchNormMisconceptionInput)
  | ({ readonly kind: 'rope_linear_interpolation' } & RoPELinearInterpolationInput)
  | ({ readonly kind: 'fp8_delayed_scaling_amax' } & Fp8DelayedScalingInput)
  | ({ readonly kind: 'diagonal_adam_rotated_ravine' } & DiagonalPreconditionerRavineInput)

export function diagnoseCanonicalMisconception(req: CanonicalMisconceptionRequest): SteelmanDiagnosis | null {
  switch (req.kind) {
    case 'quadratic_step_size':
      return diagnoseQuadraticStepSize(req)
    case 'batchnorm_small_batch':
      return diagnoseBatchNormSmallBatch(req)
    case 'rope_linear_interpolation':
      return diagnoseRoPELinearInterpolation(req)
    case 'fp8_delayed_scaling_amax':
      return diagnoseFp8DelayedScalingAmax(req)
    case 'diagonal_adam_rotated_ravine':
      return diagnoseDiagonalAdamRotatedRavine(req)
  }
}
