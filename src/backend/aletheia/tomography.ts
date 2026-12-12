/**
 * Adversarial Regime Tomography Engine (Aletheia Law 3 & Lakatos Boundary Search).
 *
 * Evaluates a learner's rule, invariant, optimizer configuration, or predictor
 * across a parameterized grid of regime slices rather than returning a flat
 * boolean failure. Separates arithmetic/syntax slips from structural regime
 * boundary violations, isolates the lowest-complexity counterexample witness,
 * summarizes the exact passing sub-regime, and provides exact rational
 * threshold bisection over Q.
 */

import type { CounterexampleWitness, FailureClassification } from '../types'
import { Q, type QLike } from './rational'

export interface RegimeSlice<TState> {
  readonly id: string
  readonly state: TState
  /** Structured regime coordinates, e.g. { kappa: '1', rotated: 'false', batchSize: '8' }. */
  readonly regime: Readonly<Record<string, string>>
  /** Non-negative complexity cost used to pick the smallest/cleanest counterexample. */
  readonly complexity: number
  readonly description?: string
}

export interface SlipCandidate<TState, TOutput> {
  readonly id: string
  readonly description: string
  /** Candidate local bug repair applied to the learner's output (e.g. sign flip, factor of 2). */
  readonly repairOutput: (learnerOutput: TOutput, state: TState) => TOutput
}

export interface TomographySpec<TState, TOutput> {
  readonly id: string
  readonly title: string
  readonly slices: readonly RegimeSlice<TState>[]
  readonly groundTruth: (state: TState) => TOutput
  readonly equals: (predicted: TOutput, actual: TOutput) => boolean
  /** Optional exact non-negative failure measure over Q. */
  readonly failureResidual?: (predicted: TOutput, actual: TOutput) => Q
  /** Optional local arithmetic/implementation slip repairs checked across the entire grid (Law 2). */
  readonly slipCandidates?: readonly SlipCandidate<TState, TOutput>[]
}

export interface EvaluatedSlice<TState, TOutput> {
  readonly slice: RegimeSlice<TState>
  readonly passed: boolean
  readonly learnerOutput?: TOutput
  readonly learnerError?: string
  readonly actualOutput: TOutput
  readonly residual?: string
}

export interface AxisPassSummary {
  readonly axis: string
  readonly passRateByValue: Readonly<Record<string, { passed: number; total: number; rate: string }>>
  /** Values on this axis where 100% of slices passed. */
  readonly alwaysPassingValues: readonly string[]
  /** Values on this axis where 0% of slices passed. */
  readonly alwaysFailingValues: readonly string[]
}

export interface TomographyReport<TState, TOutput> {
  readonly specId: string
  readonly totalSlices: number
  readonly passedSlices: number
  readonly failedSlices: number
  readonly allPassed: boolean
  readonly preliminaryClassification: FailureClassification | 'verified'
  /** Populated when a single local slip repair rescues 100% of slices across all regimes. */
  readonly matchedSlip?: {
    readonly id: string
    readonly description: string
  }
  /** Minimal-complexity failing slice converted into a CounterexampleWitness. */
  readonly minimalCounterexample?: CounterexampleWitness<TState>
  readonly minimalFailingSlice?: EvaluatedSlice<TState, TOutput>
  /** Human- and machine-readable summary of the sub-regime where the learner's rule succeeded. */
  readonly inferredValidSubRegime: string
  /** Axis-by-axis breakdown showing which parameter values separate valid from broken regimes. */
  readonly axisSummaries: readonly AxisPassSummary[]
  readonly evaluations: readonly EvaluatedSlice<TState, TOutput>[]
}

/** Build a Cartesian product of regime slices from named parameter axes. */
export function buildCartesianRegimeSlices<TParams extends Record<string, unknown>, TState>(
  axes: {
    readonly [K in keyof TParams]: readonly {
      readonly label: string
      readonly value: TParams[K]
      readonly cost?: number
    }[]
  },
  toState: (params: TParams) => TState,
): RegimeSlice<TState>[] {
  const keys = Object.keys(axes) as (keyof TParams & string)[]
  if (keys.length === 0) return []

  const results: RegimeSlice<TState>[] = []
  const walk = (idx: number, accParams: Partial<TParams>, accRegime: Record<string, string>, cost: number): void => {
    if (idx === keys.length) {
      const id = keys.map((k) => `${k}=${accRegime[k]}`).join(',')
      results.push({
        id,
        state: toState(accParams as TParams),
        regime: { ...accRegime },
        complexity: cost,
      })
      return
    }
    const key = keys[idx]
    const choices = axes[key]
    choices.forEach((choice, choiceIdx) => {
      walk(
        idx + 1,
        { ...accParams, [key]: choice.value },
        { ...accRegime, [key]: choice.label },
        cost + (choice.cost ?? choiceIdx),
      )
    })
  }
  walk(0, {}, {}, 0)
  return results
}

function summarizeAxes<TState, TOutput>(evaluations: readonly EvaluatedSlice<TState, TOutput>[]): AxisPassSummary[] {
  const axisSet = new Set<string>()
  for (const ev of evaluations) {
    for (const k of Object.keys(ev.slice.regime)) axisSet.add(k)
  }
  const summaries: AxisPassSummary[] = []
  for (const axis of axisSet) {
    const counts = new Map<string, { passed: number; total: number }>()
    for (const ev of evaluations) {
      const val = ev.slice.regime[axis]
      if (val === undefined) continue
      const entry = counts.get(val) ?? { passed: 0, total: 0 }
      entry.total++
      if (ev.passed) entry.passed++
      counts.set(val, entry)
    }
    const passRateByValue: Record<string, { passed: number; total: number; rate: string }> = {}
    const alwaysPassingValues: string[] = []
    const alwaysFailingValues: string[] = []
    for (const [val, { passed, total }] of counts.entries()) {
      passRateByValue[val] = {
        passed,
        total,
        rate: Q.frac(BigInt(passed), BigInt(total)).toString(),
      }
      if (passed === total && total > 0) alwaysPassingValues.push(val)
      if (passed === 0 && total > 0) alwaysFailingValues.push(val)
    }
    summaries.push({ axis, passRateByValue, alwaysPassingValues, alwaysFailingValues })
  }
  return summaries
}

function inferValidSubRegime<TState, TOutput>(
  passedCount: number,
  totalCount: number,
  axisSummaries: readonly AxisPassSummary[],
  evaluations: readonly EvaluatedSlice<TState, TOutput>[],
): string {
  if (passedCount === totalCount) return 'all tested regimes'
  if (passedCount === 0) return 'none (fails across all tested regime slices)'

  // Check if a single axis cleanly separates passing and failing slices
  const cleanSeparators: string[] = []
  for (const summary of axisSummaries) {
    if (summary.alwaysPassingValues.length > 0 && summary.alwaysFailingValues.length > 0) {
      const accounted =
        summary.alwaysPassingValues.reduce((s, v) => s + summary.passRateByValue[v].total, 0) +
        summary.alwaysFailingValues.reduce((s, v) => s + summary.passRateByValue[v].total, 0)
      if (accounted === totalCount) {
        const vals =
          summary.alwaysPassingValues.length === 1
            ? `${summary.axis} == ${summary.alwaysPassingValues[0]}`
            : `${summary.axis} in {${summary.alwaysPassingValues.join(', ')}}`
        cleanSeparators.push(vals)
      }
    }
  }
  if (cleanSeparators.length > 0) return cleanSeparators.join(' OR ')

  // Partial separator: list axis values where 100% of tested slices passed
  const sufficientAxes = axisSummaries
    .filter((s) => s.alwaysPassingValues.length > 0)
    .map((s) =>
      s.alwaysPassingValues.length === 1
        ? `${s.axis} == ${s.alwaysPassingValues[0]}`
        : `${s.axis} in {${s.alwaysPassingValues.join(', ')}}`,
    )
  if (sufficientAxes.length > 0) return sufficientAxes.join('; ')

  // Fallback: list explicit passing slice IDs
  const passingIds = evaluations
    .filter((e) => e.passed)
    .slice(0, 4)
    .map((e) => e.slice.id)
  return `passing slices: ${passingIds.join(' | ')}`
}

/**
 * Execute adversarial multi-regime tomography on a learner rule:
 *   1. Evaluates every slice against ground truth.
 *   2. Isolates the minimal-complexity counterexample witness on failure.
 *   3. Tests Law 2 local slip repairs across ALL regimes to distinguish
 *      implementation/arithmetic slips from structural regime boundaries.
 *   4. Extracts the axis-level valid sub-regime profile for Law 2b Steelmanning.
 */
export function runRegimeTomography<TState, TOutput>(
  spec: TomographySpec<TState, TOutput>,
  learnerRule: (state: TState) => TOutput,
): TomographyReport<TState, TOutput> {
  if (spec.slices.length === 0) {
    throw new Error(`TOMOGRAPHY_EMPTY_SLICES:${spec.id}`)
  }

  const evaluations: EvaluatedSlice<TState, TOutput>[] = spec.slices.map((slice) => {
    const actualOutput = spec.groundTruth(slice.state)
    try {
      const learnerOutput = learnerRule(slice.state)
      const passed = spec.equals(learnerOutput, actualOutput) === true
      const residual = spec.failureResidual ? spec.failureResidual(learnerOutput, actualOutput).toString() : undefined
      return { slice, passed, learnerOutput, actualOutput, residual }
    } catch (err) {
      return {
        slice,
        passed: false,
        learnerError: err instanceof Error ? err.message : String(err),
        actualOutput,
      }
    }
  })

  const passedSlices = evaluations.filter((e) => e.passed).length
  const failedEvaluations = evaluations.filter((e) => !e.passed)
  const failedSlices = failedEvaluations.length
  const axisSummaries = summarizeAxes(evaluations)

  if (failedSlices === 0) {
    return {
      specId: spec.id,
      totalSlices: evaluations.length,
      passedSlices,
      failedSlices: 0,
      allPassed: true,
      preliminaryClassification: 'verified',
      inferredValidSubRegime: 'all tested regimes',
      axisSummaries,
      evaluations,
    }
  }

  // Pick minimal counterexample by lowest slice complexity (ties broken by slice order)
  const minimalFailingSlice = failedEvaluations.reduce((best, cur) =>
    cur.slice.complexity < best.slice.complexity ? cur : best,
  )

  const minimalCounterexample: CounterexampleWitness<TState> = {
    description:
      minimalFailingSlice.slice.description ??
      `Minimal failing regime slice (${minimalFailingSlice.slice.id}) for ${spec.title}`,
    minimalInput: minimalFailingSlice.slice.state,
    naivePrediction:
      minimalFailingSlice.learnerError !== undefined
        ? { threw: minimalFailingSlice.learnerError }
        : minimalFailingSlice.learnerOutput,
    actualOutcome: minimalFailingSlice.actualOutput,
    failureMeasure:
      minimalFailingSlice.residual !== undefined
        ? `exact_residual=${minimalFailingSlice.residual}`
        : minimalFailingSlice.learnerError,
  }

  // Law 2 slip detection: does a single simple output repair rescue 100% of slices?
  let matchedSlip: { id: string; description: string } | undefined
  for (const slip of spec.slipCandidates ?? []) {
    const rescuesAll = evaluations.every((ev) => {
      if (ev.learnerError !== undefined || ev.learnerOutput === undefined) return false
      try {
        const repaired = slip.repairOutput(ev.learnerOutput, ev.slice.state)
        return spec.equals(repaired, ev.actualOutput) === true
      } catch {
        return false
      }
    })
    if (rescuesAll) {
      matchedSlip = { id: slip.id, description: slip.description }
      break
    }
  }

  const inferredValidSubRegime = inferValidSubRegime(passedSlices, evaluations.length, axisSummaries, evaluations)

  let preliminaryClassification: FailureClassification
  if (matchedSlip) {
    preliminaryClassification = 'slip_or_syntax'
  } else if (passedSlices > 0) {
    preliminaryClassification = 'regime_boundary_violation'
  } else {
    preliminaryClassification = 'invariant_falsified'
  }

  return {
    specId: spec.id,
    totalSlices: evaluations.length,
    passedSlices,
    failedSlices,
    allPassed: false,
    preliminaryClassification,
    matchedSlip,
    minimalCounterexample,
    minimalFailingSlice,
    inferredValidSubRegime,
    axisSummaries,
    evaluations,
  }
}

export interface RationalBoundaryBisection {
  /** Largest tested rational still inside the passing regime. */
  readonly lastValid: Q
  /** Smallest tested rational outside the passing regime. */
  readonly firstBroken: Q
  /** Exact width firstBroken - lastValid of the bracket. */
  readonly bracketWidth: Q
  readonly evaluationsRun: number
}

/**
 * Exact rational bisection over Q locating a sharp Lakatos regime wall
 * between a passing point `validPoint` and a failing point `brokenPoint`
 * (zero floating-point arithmetic).
 */
export function bisectRationalRegimeBoundary(
  holdsInRegime: (parameter: Q) => boolean,
  validPoint: QLike,
  brokenPoint: QLike,
  iterations = 24,
): RationalBoundaryBisection {
  let valid = Q.of(validPoint)
  let broken = Q.of(brokenPoint)
  if (!holdsInRegime(valid)) throw new Error('BISECT_VALID_ENDPOINT_FAILED')
  if (holdsInRegime(broken)) throw new Error('BISECT_BROKEN_ENDPOINT_PASSED')
  if (!Number.isSafeInteger(iterations) || iterations < 1) throw new RangeError('BISECT_BAD_ITERATIONS')

  for (let i = 0; i < iterations; i++) {
    const mid = valid.add(broken).div(Q.TWO)
    if (holdsInRegime(mid)) {
      valid = mid
    } else {
      broken = mid
    }
  }
  return {
    lastValid: valid,
    firstBroken: broken,
    bracketWidth: broken.sub(valid).abs(),
    evaluationsRun: iterations + 2,
  }
}
