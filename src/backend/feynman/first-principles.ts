/**
 * First-Principles Decomposition & Axiomatic Derivation Engine.
 *
 * Breaks frontier laws across ML optimization, physics/gravity, Bayt al-Hikma
 * optics, chemistry/thermodynamics, structural engineering, virtual-human
 * physiology, and strategic game theory down to irreducible base axioms,
 * conservation laws, symmetry postulates, and counting primitives.
 *
 * Includes zero-float exact rational dimensional/scaling verifiers, extreme
 * limiting-case falsifiers, and bottom-up axiom-gap drilldown diagnostics.
 */

import {
  BASE_DIMENSIONS,
  DIMENSIONLESS,
  Q,
  buckinghamPi,
  dim,
  dimDiv,
  dimEq,
  dimMul,
  dimPow,
  formatDim,
  isDimensionless,
  type BaseDimension,
  type DimVector,
  type QLike,
} from '../aletheia/rational'
import {
  verifyExactClaim,
  type NegativeControl,
  type OracleReport,
} from '../aletheia/oracles'
import type {
  ComplexityTier,
  DomainLens,
  FirstPrinciplesAxiomLink,
  LearnerState,
  SpineId,
} from '../types'

// ---------------------------------------------------------------------------
// 1. Axiomatic Derivation DAG Types & Structural Validator
// ---------------------------------------------------------------------------

export type IrreducibleAxiomKind =
  | 'axiom'
  | 'conservation_law'
  | 'symmetry_postulate'
  | 'counting_primitive'

export type DerivationNodeKind =
  | IrreducibleAxiomKind
  | 'constitutive_relation'
  | 'derived_lemma'
  | 'target_law'

export const IRREDUCIBLE_AXIOM_KINDS: readonly IrreducibleAxiomKind[] = [
  'axiom',
  'conservation_law',
  'symmetry_postulate',
  'counting_primitive',
] as const

export function isIrreducibleAxiomKind(kind: DerivationNodeKind): kind is IrreducibleAxiomKind {
  return (IRREDUCIBLE_AXIOM_KINDS as readonly string[]).includes(kind)
}

export interface RegimeAssumption {
  readonly id: string
  readonly description: string
  readonly mathematicalCondition: string
  readonly breaksWhenViolated: string
}

export interface DerivationNode {
  readonly id: string
  readonly kind: DerivationNodeKind
  readonly title: string
  /** Plain-language mechanism statement with zero black-box jargon */
  readonly plainStatement: string
  /** Exact coordinate-free or algebraic relation */
  readonly formalExpression: string
  /** Linked node ID in UnifiedConceptGraph (SubstrateNode, InvariantNode, or DomainPortal) */
  readonly conceptNodeId: string
  readonly complexityTier: ComplexityTier
  readonly lens: DomainLens
  /** Empty for irreducible root axioms; >= 1 parent step IDs for derived steps */
  readonly parentStepIds: readonly string[]
  /** Explicit mathematical/physical transformation applied to parent steps (mandatory on non-roots) */
  readonly transformationApplied?: string
  /** Explicit regime assumptions consumed at this derivation step */
  readonly regimeAssumptionsConsumed: readonly RegimeAssumption[]
  /** Simplest concrete Sunleaf Valley or elementary portal where this step is observable */
  readonly edumonPortalId?: string
  /** Canonical mechanism tokens used by the Feynman causal-chain diff engine */
  readonly mechanismKeywords: readonly string[]
}

export interface FirstPrinciplesTree {
  readonly id: string
  readonly title: string
  readonly targetConceptId: string
  readonly targetStepId: string
  readonly spineId: SpineId
  readonly primaryLens: DomainLens
  readonly summary: string
  readonly steps: readonly DerivationNode[]
  readonly axiomLinks: readonly FirstPrinciplesAxiomLink[]
}

export interface FirstPrinciplesValidationReport {
  readonly valid: boolean
  readonly treeId: string
  readonly errors: readonly string[]
  readonly rootAxiomIds: readonly string[]
  readonly topologicalOrder: readonly string[]
}

/**
 * Validates that a FirstPrinciplesTree forms a strict, connected DAG rooted
 * exclusively in irreducible axioms, conservation laws, symmetry postulates,
 * or counting primitives, with explicit transformations on every derived step.
 */
export function validateFirstPrinciplesTree(
  tree: FirstPrinciplesTree,
): FirstPrinciplesValidationReport {
  const errors: string[] = []
  const byId = new Map<string, DerivationNode>()

  for (const step of tree.steps) {
    if (byId.has(step.id)) {
      errors.push(`Duplicate step id '${step.id}'`)
    }
    byId.set(step.id, step)
  }

  if (!byId.has(tree.targetStepId)) {
    errors.push(`Target step '${tree.targetStepId}' is missing from tree.steps`)
  }

  const rootAxiomIds: string[] = []
  for (const step of tree.steps) {
    if (step.parentStepIds.length === 0) {
      rootAxiomIds.push(step.id)
      if (!isIrreducibleAxiomKind(step.kind)) {
        errors.push(
          `Root step '${step.id}' has kind '${step.kind}'; root steps must be irreducible (${IRREDUCIBLE_AXIOM_KINDS.join(', ')})`,
        )
      }
    } else {
      if (!step.transformationApplied || !step.transformationApplied.trim()) {
        errors.push(`Derived step '${step.id}' must state transformationApplied`)
      }
      for (const pid of step.parentStepIds) {
        if (pid === step.id) {
          errors.push(`Step '${step.id}' has a self-loop`)
        } else if (!byId.has(pid)) {
          errors.push(`Step '${step.id}' references unknown parentStepId '${pid}'`)
        }
      }
    }
  }

  if (rootAxiomIds.length === 0) {
    errors.push('Tree contains zero irreducible root axioms')
  }

  // Kahn topological sort to guarantee strict DAG acyclicity
  const inDegree = new Map<string, number>()
  const children = new Map<string, string[]>()
  for (const step of tree.steps) {
    const validParents = step.parentStepIds.filter((p) => byId.has(p) && p !== step.id)
    inDegree.set(step.id, validParents.length)
    for (const p of validParents) {
      const list = children.get(p) ?? []
      list.push(step.id)
      children.set(p, list)
    }
  }

  const queue = tree.steps
    .filter((s) => (inDegree.get(s.id) ?? 0) === 0)
    .map((s) => s.id)
    .sort()
  const topologicalOrder: string[] = []

  while (queue.length > 0) {
    const cur = queue.shift()!
    topologicalOrder.push(cur)
    for (const child of (children.get(cur) ?? []).sort()) {
      const deg = (inDegree.get(child) ?? 0) - 1
      inDegree.set(child, deg)
      if (deg === 0) {
        queue.push(child)
        queue.sort()
      }
    }
  }

  if (topologicalOrder.length !== byId.size) {
    errors.push('Cycle detected in derivation DAG')
  }

  // Verify every step contributes to reaching targetStepId
  if (byId.has(tree.targetStepId) && topologicalOrder.length === byId.size) {
    const ancestorsOfTarget = new Set<string>()
    const stack = [tree.targetStepId]
    while (stack.length > 0) {
      const cur = stack.pop()!
      if (ancestorsOfTarget.has(cur)) continue
      ancestorsOfTarget.add(cur)
      const node = byId.get(cur)
      if (node) {
        for (const p of node.parentStepIds) stack.push(p)
      }
    }
    for (const step of tree.steps) {
      if (!ancestorsOfTarget.has(step.id)) {
        errors.push(`Step '${step.id}' does not feed into targetStepId '${tree.targetStepId}'`)
      }
    }
  }

  return {
    valid: errors.length === 0,
    treeId: tree.id,
    errors,
    rootAxiomIds,
    topologicalOrder,
  }
}

// ---------------------------------------------------------------------------
// 2. Exact Dimensional & Scaling-Exponent Homogeneity Verifier
// ---------------------------------------------------------------------------

export type DimensionalExpr =
  | { readonly kind: 'var'; readonly name: string }
  | { readonly kind: 'const'; readonly label?: string }
  | { readonly kind: 'mul'; readonly left: DimensionalExpr; readonly right: DimensionalExpr }
  | { readonly kind: 'div'; readonly left: DimensionalExpr; readonly right: DimensionalExpr }
  | { readonly kind: 'pow'; readonly base: DimensionalExpr; readonly exponent: QLike }
  | { readonly kind: 'add'; readonly left: DimensionalExpr; readonly right: DimensionalExpr }
  | { readonly kind: 'sub'; readonly left: DimensionalExpr; readonly right: DimensionalExpr }
  | {
      readonly kind: 'transcendental'
      readonly fn: 'exp' | 'ln' | 'log' | 'sin' | 'cos'
      readonly arg: DimensionalExpr
    }

export const dVar = (name: string): DimensionalExpr => ({ kind: 'var', name })
export const dConst = (label?: string): DimensionalExpr => ({ kind: 'const', label })
export const dMul = (left: DimensionalExpr, right: DimensionalExpr): DimensionalExpr => ({
  kind: 'mul',
  left,
  right,
})
export const dDiv = (left: DimensionalExpr, right: DimensionalExpr): DimensionalExpr => ({
  kind: 'div',
  left,
  right,
})
export const dPow = (base: DimensionalExpr, exponent: QLike): DimensionalExpr => ({
  kind: 'pow',
  base,
  exponent,
})
export const dAdd = (left: DimensionalExpr, right: DimensionalExpr): DimensionalExpr => ({
  kind: 'add',
  left,
  right,
})
export const dSub = (left: DimensionalExpr, right: DimensionalExpr): DimensionalExpr => ({
  kind: 'sub',
  left,
  right,
})
export const dFn = (
  fn: 'exp' | 'ln' | 'log' | 'sin' | 'cos',
  arg: DimensionalExpr,
): DimensionalExpr => ({
  kind: 'transcendental',
  fn,
  arg,
})

export type DimensionalEnvironment = Readonly<Record<string, DimVector>>

export const COMMON_SI_DIMENSIONS: Readonly<Record<string, DimVector>> = {
  mass: dim({ M: 1 }),
  length: dim({ L: 1 }),
  time: dim({ T: 1 }),
  area: dim({ L: 2 }),
  volume: dim({ L: 3 }),
  velocity: dim({ L: 1, T: -1 }),
  acceleration: dim({ L: 1, T: -2 }),
  force: dim({ M: 1, L: 1, T: -2 }),
  pressure: dim({ M: 1, L: -1, T: -2 }),
  stress: dim({ M: 1, L: -1, T: -2 }),
  energy: dim({ M: 1, L: 2, T: -2 }),
  power: dim({ M: 1, L: 2, T: -3 }),
  temperature: dim({ Theta: 1 }),
  current: dim({ I: 1 }),
  charge: dim({ I: 1, T: 1 }),
  voltage: dim({ M: 1, L: 2, T: -3, I: -1 }),
  resistance: dim({ M: 1, L: 2, T: -3, I: -2 }),
  concentration: dim({ N: 1, L: -3 }),
  molarGasConstant: dim({ M: 1, L: 2, T: -2, Theta: -1, N: -1 }),
  faradayConstant: dim({ I: 1, T: 1, N: -1 }),
  gravitationalConstant: dim({ M: -1, L: 3, T: -2 }),
  heatTransferCoeff: dim({ M: 1, T: -3, Theta: -1 }),
  heatCapacityRate: dim({ M: 1, L: 2, T: -3, Theta: -1 }),
  fractureToughness: dim({ M: 1, L: '-1/2', T: -2 }),
  dimensionless: DIMENSIONLESS,
} as const

export interface DimensionalCheckResult {
  readonly valid: boolean
  readonly lhsDim: string | null
  readonly rhsDim: string | null
  readonly lhsVector: readonly Q[] | null
  readonly rhsVector: readonly Q[] | null
  readonly violations: readonly string[]
}

export function inferExprDimension(
  expr: DimensionalExpr,
  env: DimensionalEnvironment,
  path = 'root',
  violations: string[] = [],
): DimVector | null {
  switch (expr.kind) {
    case 'const':
      return DIMENSIONLESS
    case 'var': {
      const v = env[expr.name]
      if (!v) {
        violations.push(`${path}: unknown variable '${expr.name}'`)
        return null
      }
      if (v.length !== BASE_DIMENSIONS.length) {
        violations.push(`${path}: variable '${expr.name}' has invalid DimVector length ${v.length}`)
        return null
      }
      return v
    }
    case 'mul': {
      const l = inferExprDimension(expr.left, env, `${path}.left`, violations)
      const r = inferExprDimension(expr.right, env, `${path}.right`, violations)
      return l && r ? dimMul(l, r) : null
    }
    case 'div': {
      const l = inferExprDimension(expr.left, env, `${path}.num`, violations)
      const r = inferExprDimension(expr.right, env, `${path}.den`, violations)
      return l && r ? dimDiv(l, r) : null
    }
    case 'pow': {
      const b = inferExprDimension(expr.base, env, `${path}.base`, violations)
      return b ? dimPow(b, Q.of(expr.exponent)) : null
    }
    case 'add':
    case 'sub': {
      const l = inferExprDimension(expr.left, env, `${path}.left`, violations)
      const r = inferExprDimension(expr.right, env, `${path}.right`, violations)
      if (!l || !r) return null
      if (!dimEq(l, r)) {
        violations.push(
          `${path}: inhomogeneous ${expr.kind} between [${formatDim(l)}] and [${formatDim(r)}]`,
        )
        return null
      }
      return l
    }
    case 'transcendental': {
      const a = inferExprDimension(expr.arg, env, `${path}.${expr.fn}(arg)`, violations)
      if (!a) return null
      if (!isDimensionless(a)) {
        violations.push(
          `${path}: argument to ${expr.fn}(...) must be dimensionless, got [${formatDim(a)}]`,
        )
        return null
      }
      return DIMENSIONLESS
    }
  }
}

/**
 * Exact rational dimensional homogeneity check over SI base dimensions
 * [M, L, T, I, Theta, N, J]. Supports fractional exponents (e.g. L^(1/2)).
 */
export function verifyDimensionalHomogeneity(
  lhs: DimensionalExpr,
  rhs: DimensionalExpr,
  env: DimensionalEnvironment,
): DimensionalCheckResult {
  const violations: string[] = []
  const lhsVec = inferExprDimension(lhs, env, 'lhs', violations)
  const rhsVec = inferExprDimension(rhs, env, 'rhs', violations)

  if (lhsVec && rhsVec && !dimEq(lhsVec, rhsVec)) {
    violations.push(
      `Equation dimension mismatch: LHS [${formatDim(lhsVec)}] != RHS [${formatDim(rhsVec)}]`,
    )
  }

  return {
    valid: violations.length === 0 && lhsVec !== null && rhsVec !== null,
    lhsDim: lhsVec ? formatDim(lhsVec) : null,
    rhsDim: rhsVec ? formatDim(rhsVec) : null,
    lhsVector: lhsVec ? [...lhsVec] : null,
    rhsVector: rhsVec ? [...rhsVec] : null,
    violations,
  }
}

/**
 * Certifies dimensional homogeneity through @aletheia's ExactOracle with
 * mandatory R3 negative controls (broken/memorized RHS formulas that must fail).
 */
export function certifyDimensionalHomogeneity(
  claimId: string,
  statement: string,
  lhs: DimensionalExpr,
  rhs: DimensionalExpr,
  env: DimensionalEnvironment,
  brokenRhsControls: readonly { readonly label: string; readonly rhs: DimensionalExpr }[],
): OracleReport {
  const controls: NegativeControl<{ lhs: DimensionalExpr; rhs: DimensionalExpr }>[] =
    brokenRhsControls.map((c) => ({
      label: c.label,
      witness: { lhs, rhs: c.rhs },
    }))

  return verifyExactClaim({
    id: claimId,
    statement,
    witness: { lhs, rhs },
    check: (w) => verifyDimensionalHomogeneity(w.lhs, w.rhs, env).valid,
    negativeControls: controls,
  })
}

export interface DimensionlessPiGroup {
  readonly exponentsByVariable: Readonly<Record<string, string>>
  readonly monomialString: string
}

/**
 * Computes an exact rational Buckingham-Pi basis of dimensionless groups for
 * a named dictionary of physical variables.
 */
export function computeDimensionlessGroups(
  variables: Readonly<Record<string, DimVector>>,
): readonly DimensionlessPiGroup[] {
  const names = Object.keys(variables)
  if (names.length === 0) return []
  const basis = buckinghamPi(names.map((n) => variables[n]))
  return basis.map((vecExps) => {
    const exponentsByVariable: Record<string, string> = {}
    const parts: string[] = []
    vecExps.forEach((exp, idx) => {
      if (!exp.isZero()) {
        exponentsByVariable[names[idx]] = exp.toString()
        parts.push(exp.eq(1) ? names[idx] : `${names[idx]}^(${exp.toString()})`)
      }
    })
    return {
      exponentsByVariable,
      monomialString: parts.join(' * ') || '1',
    }
  })
}

export interface ScalingLawResult {
  readonly holds: boolean
  readonly expectedOutputExponent: string
  readonly testedScales: readonly {
    readonly scale: string
    readonly expectedRatio: string
    readonly actualRatio: string
    readonly exactMatch: boolean
  }[]
}

/**
 * Verifies exact rational power-law scaling:
 *   f(lambda^{a_1} x_1, ..., lambda^{a_k} x_k) == lambda^p * f(x)
 * across integer/rational scale multipliers lambda, with integer exponents a_i, p.
 */
export function verifyScalingExponents(
  fn: (vars: Readonly<Record<string, Q>>) => Q,
  basePoint: Readonly<Record<string, QLike>>,
  variableExponents: Readonly<Record<string, number>>,
  expectedOutputExponent: number,
  scaleFactors: readonly QLike[] = [2, 3, '1/2', 5],
): ScalingLawResult {
  const baseQ: Record<string, Q> = {}
  for (const [k, v] of Object.entries(basePoint)) baseQ[k] = Q.of(v)
  const fBase = fn(baseQ)
  if (fBase.isZero()) {
    throw new RangeError('SCALING_BASE_VALUE_ZERO: choose a basePoint with nonzero output')
  }

  const testedScales = scaleFactors.map((lamLike) => {
    const lam = Q.of(lamLike)
    const scaledPoint: Record<string, Q> = {}
    for (const [k, val] of Object.entries(baseQ)) {
      const exp = variableExponents[k] ?? 0
      scaledPoint[k] = val.mul(lam.pow(exp))
    }
    const fScaled = fn(scaledPoint)
    const actualRatio = fScaled.div(fBase)
    const expectedRatio = lam.pow(expectedOutputExponent)
    return {
      scale: lam.toString(),
      expectedRatio: expectedRatio.toString(),
      actualRatio: actualRatio.toString(),
      exactMatch: actualRatio.eq(expectedRatio),
    }
  })

  return {
    holds: testedScales.every((t) => t.exactMatch),
    expectedOutputExponent: String(expectedOutputExponent),
    testedScales,
  }
}

// ---------------------------------------------------------------------------
// 3. Extreme Limiting-Case & Boundary Falsification Engine
// ---------------------------------------------------------------------------

export type LimitingRegimeKind =
  | 'zero_limit'
  | 'infinity_limit'
  | 'isotropic_limit'
  | 'lossless_limit'
  | 'zero_friction_limit'
  | 'symmetric_equilibrium_limit'

export type LimitingCaseSpec =
  | {
      readonly id: string
      readonly regime: LimitingRegimeKind
      readonly description: string
      readonly mode: 'exact_point'
      readonly input: Readonly<Record<string, QLike>>
      readonly expectedValue: QLike
    }
  | {
      readonly id: string
      readonly regime: LimitingRegimeKind
      readonly description: string
      readonly mode: 'asymptotic_sequence'
      /** Ordered sequence approaching the extreme limit (e.g. x = 10, 100, 10000) */
      readonly sequenceInputs: readonly Readonly<Record<string, QLike>>[]
      readonly asymptote: QLike
      readonly maxFinalResidual: QLike
    }

export interface LimitingCaseEvaluation {
  readonly caseId: string
  readonly regime: LimitingRegimeKind
  readonly passed: boolean
  readonly description: string
  readonly observedValues: readonly string[]
  readonly expectedTarget: string
  readonly finalResidual: string
  readonly failureReason?: string
}

export interface LimitingSuiteReport {
  readonly formulaId: string
  readonly allPassed: boolean
  readonly passedCount: number
  readonly totalCount: number
  readonly evaluations: readonly LimitingCaseEvaluation[]
  readonly firstFalsifyingWitness: LimitingCaseEvaluation | null
}

function toQRecord(rec: Readonly<Record<string, QLike>>): Record<string, Q> {
  const out: Record<string, Q> = {}
  for (const [k, v] of Object.entries(rec)) out[k] = Q.of(v)
  return out
}

/**
 * Evaluates a candidate formula over Q against first-principles boundary and
 * extreme limiting regimes (x -> 0, x -> infinity, kappa -> 1 isotropic limit,
 * lossless limit, zero-friction limit) to falsify broken/memorized formulas.
 */
export function verifyLimitingCases(
  formulaId: string,
  formula: (params: Readonly<Record<string, Q>>) => Q,
  cases: readonly LimitingCaseSpec[],
): LimitingSuiteReport {
  const evaluations: LimitingCaseEvaluation[] = cases.map((spec) => {
    try {
      if (spec.mode === 'exact_point') {
        const target = Q.of(spec.expectedValue)
        const val = formula(toQRecord(spec.input))
        const res = val.sub(target).abs()
        const passed = res.isZero()
        return {
          caseId: spec.id,
          regime: spec.regime,
          passed,
          description: spec.description,
          observedValues: [val.toString()],
          expectedTarget: target.toString(),
          finalResidual: res.toString(),
          failureReason: passed
            ? undefined
            : `Expected exact boundary value ${target.toString()}, got ${val.toString()}`,
        }
      }

      if (spec.sequenceInputs.length < 2) {
        return {
          caseId: spec.id,
          regime: spec.regime,
          passed: false,
          description: spec.description,
          observedValues: [],
          expectedTarget: Q.of(spec.asymptote).toString(),
          finalResidual: 'NaN',
          failureReason: 'Asymptotic sequence requires at least 2 evaluation points',
        }
      }

      const target = Q.of(spec.asymptote)
      const maxRes = Q.of(spec.maxFinalResidual)
      const vals = spec.sequenceInputs.map((inp) => formula(toQRecord(inp)))
      const residuals = vals.map((v) => v.sub(target).abs())

      let strictlyShrinking = true
      for (let i = 0; i < residuals.length - 1; i++) {
        if (!residuals[i + 1].lt(residuals[i]) && !residuals[i + 1].isZero()) {
          strictlyShrinking = false
          break
        }
      }

      const finalRes = residuals[residuals.length - 1]
      const withinBound = finalRes.le(maxRes)
      const passed = strictlyShrinking && withinBound
      return {
        caseId: spec.id,
        regime: spec.regime,
        passed,
        description: spec.description,
        observedValues: vals.map((v) => v.toString()),
        expectedTarget: target.toString(),
        finalResidual: finalRes.toString(),
        failureReason: passed
          ? undefined
          : !strictlyShrinking
            ? `Residuals [${residuals.map(String).join(', ')}] did not converge monotonically toward ${target}`
            : `Final residual ${finalRes} exceeded bound ${maxRes}`,
      }
    } catch (err) {
      return {
        caseId: spec.id,
        regime: spec.regime,
        passed: false,
        description: spec.description,
        observedValues: [],
        expectedTarget:
          spec.mode === 'exact_point'
            ? Q.of(spec.expectedValue).toString()
            : Q.of(spec.asymptote).toString(),
        finalResidual: 'ERROR',
        failureReason: `Formula threw on limiting regime: ${err instanceof Error ? err.message : String(err)}`,
      }
    }
  })

  const passedCount = evaluations.filter((e) => e.passed).length
  const firstFalsifyingWitness = evaluations.find((e) => !e.passed) ?? null

  return {
    formulaId,
    allPassed: passedCount === evaluations.length,
    passedCount,
    totalCount: evaluations.length,
    evaluations,
    firstFalsifyingWitness,
  }
}

/**
 * Built-in first-principles limiting-case test suites for key cross-domain laws.
 */
export const BUILT_IN_LIMITING_CASE_SUITES = {
  /** Balanced counter-flow heat exchanger effectiveness: eps(NTU) = NTU / (1 + NTU) */
  balancedCounterflowEffectiveness: {
    trueFormula: (p: Readonly<Record<string, Q>>): Q => p.ntu.div(Q.ONE.add(p.ntu)),
    brokenParallelCeilingFormula: (p: Readonly<Record<string, Q>>): Q =>
      p.ntu.div(Q.TWO.add(p.ntu.mul(2))),
    cases: [
      {
        id: 'limit.ntu-zero',
        regime: 'zero_limit',
        description: 'Zero transfer area (NTU -> 0) transfers zero heat (effectiveness = 0)',
        mode: 'exact_point',
        input: { ntu: 0 },
        expectedValue: 0,
      },
      {
        id: 'limit.ntu-infinity-lossless',
        regime: 'infinity_limit',
        description:
          'Infinite counter-flow area (NTU -> infinity) approaches lossless full recovery (effectiveness -> 1)',
        mode: 'asymptotic_sequence',
        sequenceInputs: [{ ntu: 10 }, { ntu: 100 }, { ntu: 10000 }],
        asymptote: 1,
        maxFinalResidual: '1/5000',
      },
    ] satisfies readonly LimitingCaseSpec[],
  },

  /** Optimal quadratic Gradient Descent contraction factor: rho(kappa) = (kappa - 1)/(kappa + 1) */
  quadraticGdOptimalContraction: {
    trueFormula: (p: Readonly<Record<string, Q>>): Q =>
      p.kappa.sub(1).div(p.kappa.add(1)),
    brokenMemorizedFormula: (p: Readonly<Record<string, Q>>): Q =>
      Q.ONE.div(p.kappa),
    cases: [
      {
        id: 'limit.isotropic-kappa-one',
        regime: 'isotropic_limit',
        description:
          'Isotropic bowl (kappa = 1) converges in a single step, so contraction factor rho = 0',
        mode: 'exact_point',
        input: { kappa: 1 },
        expectedValue: 0,
      },
      {
        id: 'limit.ill-conditioned-kappa-infinity',
        regime: 'infinity_limit',
        description:
          'Extreme ravine (kappa -> infinity) stalls contraction toward rho -> 1',
        mode: 'asymptotic_sequence',
        sequenceInputs: [{ kappa: 10 }, { kappa: 100 }, { kappa: 10000 }],
        asymptote: 1,
        maxFinalResidual: '1/4000',
      },
    ] satisfies readonly LimitingCaseSpec[],
  },

  /** Lame thick-wall inner hoop stress normalized by pressure: sigma_theta / P = (ro^2 + ri^2)/(ro^2 - ri^2) */
  lameInnerHoopStressNormalized: {
    trueFormula: (p: Readonly<Record<string, Q>>): Q => {
      const ri2 = p.ri.pow(2)
      const ro2 = p.ro.pow(2)
      return ro2.add(ri2).div(ro2.sub(ri2))
    },
    brokenThinWallFormula: (p: Readonly<Record<string, Q>>): Q => p.ri.div(p.ro.sub(p.ri)),
    cases: [
      {
        id: 'limit.infinite-outer-wall',
        regime: 'infinity_limit',
        description:
          'Borehole in an infinite medium (ro -> infinity at fixed ri = 1) has hoop stress exactly P (ratio -> 1)',
        mode: 'asymptotic_sequence',
        sequenceInputs: [
          { ri: 1, ro: 10 },
          { ri: 1, ro: 100 },
          { ri: 1, ro: 1000 },
        ],
        asymptote: 1,
        maxFinalResidual: '1/100000',
      },
      {
        id: 'limit.thick-wall-ro-2-ri-1',
        regime: 'zero_limit',
        description:
          'At ro = 2, ri = 1, exact radial equilibrium gives sigma_theta / P = 5/3 (falsifying naive thin-wall Pr/t = 1)',
        mode: 'exact_point',
        input: { ri: 1, ro: 2 },
        expectedValue: '5/3',
      },
    ] satisfies readonly LimitingCaseSpec[],
  },

  /** Damped symplectic 2x2 step phase-space area multiplier: det(M) = 1 - gamma */
  dampedSymplecticAreaMultiplier: {
    trueFormula: (p: Readonly<Record<string, Q>>): Q => Q.ONE.sub(p.gamma),
    brokenEulerFormula: (p: Readonly<Record<string, Q>>): Q =>
      Q.ONE.sub(p.gamma).add(p.dtSqOmegaSq),
    cases: [
      {
        id: 'limit.zero-friction-symplectic',
        regime: 'zero_friction_limit',
        description:
          'Zero-friction Hamiltonian limit (gamma = 0) conserves exact phase-space area (det = 1) for any dt^2 omega^2',
        mode: 'exact_point',
        input: { gamma: 0, dtSqOmegaSq: '1/4' },
        expectedValue: 1,
      },
    ] satisfies readonly LimitingCaseSpec[],
  },
} as const

// ---------------------------------------------------------------------------
// 4. Axiom-Gap Drilldown & Bottom-Up Reconstruction Engine
// ---------------------------------------------------------------------------

export interface AxiomDrillDownOptions {
  /** Mastery threshold in (0, 1] required to count a step as solid (default: 0.6) */
  readonly masteryThreshold?: number
  /** Optional direct stepId or conceptNodeId mastery overrides for diagnostic runs */
  readonly masteryOverrides?: Readonly<Record<string, number>>
  /** Optional active boundary obstruction IDs triggered during a failed probe */
  readonly triggeredObstructionIds?: readonly string[]
}

export interface ReconstructionStep {
  readonly order: number
  readonly stepId: string
  readonly conceptNodeId: string
  readonly kind: DerivationNodeKind
  readonly title: string
  readonly plainStatement: string
  readonly formalExpression: string
  readonly currentMastery: number
  readonly gapDeficit: number
  readonly transformationToApply?: string
  readonly assumptionsToVerify: readonly RegimeAssumption[]
  readonly edumonPortalId?: string
}

export interface AxiomGapDiagnosis {
  readonly treeId: string
  readonly targetConceptId: string
  readonly targetMastered: boolean
  /** Irreducible root axioms or deepest unmastered foundation nodes with no unmastered ancestors */
  readonly deepestUnmasteredAxioms: readonly DerivationNode[]
  /** Derived intermediate steps below masteryThreshold */
  readonly unmasteredIntermediateSteps: readonly DerivationNode[]
  /** Regime assumptions consumed along the unmastered derivation chain */
  readonly exposedHiddenAssumptions: readonly RegimeAssumption[]
  /** Bottom-up ordered reconstruction path from deepest axiom gap up to target law */
  readonly reconstructionSequence: readonly ReconstructionStep[]
  /** Simplest concrete Sunleaf Valley / elementary portal to re-enter first */
  readonly recommendedEntryPortalId: string | null
}

function resolveStepMastery(
  step: DerivationNode,
  learner: LearnerState,
  overrides?: Readonly<Record<string, number>>,
): number {
  if (overrides && step.id in overrides) return overrides[step.id]
  if (overrides && step.conceptNodeId in overrides) return overrides[step.conceptNodeId]
  const rec = learner.nodes[step.conceptNodeId] ?? learner.nodes[step.id]
  if (!rec) return 0
  // Penalize effective diagnostic readiness if the node carries an unresolved active obstruction
  if (rec.activeObstructions.length > 0) {
    return Math.min(rec.mastery, 0.35)
  }
  return rec.mastery
}

/**
 * Walks down a FirstPrinciplesTree when a learner fails a high-tier concept to
 * isolate the deepest unmastered base axiom(s) or hidden regime assumptions,
 * returning an ordered bottom-up reconstruction sequence starting at an
 * elementary concrete portal.
 */
export function drillDownToAxiomGap(
  tree: FirstPrinciplesTree,
  learner: LearnerState,
  options: AxiomDrillDownOptions = {},
): AxiomGapDiagnosis {
  const threshold = options.masteryThreshold ?? 0.6
  const validation = validateFirstPrinciplesTree(tree)
  if (!validation.valid) {
    throw new Error(
      `Invalid FirstPrinciplesTree '${tree.id}': ${validation.errors.join('; ')}`,
    )
  }

  const byId = new Map(tree.steps.map((s) => [s.id, s]))
  const masteryByStep = new Map<string, number>()
  const unmasteredIds = new Set<string>()

  for (const step of tree.steps) {
    const m = resolveStepMastery(step, learner, options.masteryOverrides)
    masteryByStep.set(step.id, m)
    if (m < threshold) {
      unmasteredIds.add(step.id)
    }
  }

  const targetMastered = !unmasteredIds.has(tree.targetStepId)

  // Compute ancestor sets for every step in topological order
  const ancestors = new Map<string, Set<string>>()
  for (const stepId of validation.topologicalOrder) {
    const step = byId.get(stepId)!
    const anc = new Set<string>()
    for (const p of step.parentStepIds) {
      anc.add(p)
      for (const gp of ancestors.get(p) ?? []) anc.add(gp)
    }
    ancestors.set(stepId, anc)
  }

  // Deepest unmastered steps: unmastered nodes that have NO unmastered ancestor beneath them
  const deepestUnmasteredAxioms: DerivationNode[] = []
  const unmasteredIntermediateSteps: DerivationNode[] = []

  for (const stepId of validation.topologicalOrder) {
    if (!unmasteredIds.has(stepId)) continue
    const step = byId.get(stepId)!
    const anc = ancestors.get(stepId)!
    const hasUnmasteredAncestor = [...anc].some((a) => unmasteredIds.has(a))
    if (!hasUnmasteredAncestor) {
      deepestUnmasteredAxioms.push(step)
    } else {
      unmasteredIntermediateSteps.push(step)
    }
  }

  // Include every step on any directed path from a deepest unmastered step to targetStepId
  const needsReconstruction = new Set<string>()
  for (const stepId of validation.topologicalOrder) {
    if (unmasteredIds.has(stepId)) {
      needsReconstruction.add(stepId)
      continue
    }
    const anc = ancestors.get(stepId)!
    if ([...anc].some((a) => needsReconstruction.has(a))) {
      needsReconstruction.add(stepId)
    }
  }

  const exposedAssumptionMap = new Map<string, RegimeAssumption>()
  const reconstructionSequence: ReconstructionStep[] = []
  let order = 1

  for (const stepId of validation.topologicalOrder) {
    if (!needsReconstruction.has(stepId)) continue
    const step = byId.get(stepId)!
    for (const a of step.regimeAssumptionsConsumed) {
      exposedAssumptionMap.set(a.id, a)
    }
    const currentMastery = masteryByStep.get(stepId) ?? 0
    reconstructionSequence.push({
      order: order++,
      stepId: step.id,
      conceptNodeId: step.conceptNodeId,
      kind: step.kind,
      title: step.title,
      plainStatement: step.plainStatement,
      formalExpression: step.formalExpression,
      currentMastery,
      gapDeficit: Math.max(0, Number((threshold - currentMastery).toFixed(4))),
      transformationToApply: step.transformationApplied,
      assumptionsToVerify: step.regimeAssumptionsConsumed,
      edumonPortalId: step.edumonPortalId,
    })
  }

  const recommendedEntryPortalId =
    deepestUnmasteredAxioms.find((s) => s.edumonPortalId)?.edumonPortalId ??
    reconstructionSequence.find((s) => s.edumonPortalId)?.edumonPortalId ??
    null

  return {
    treeId: tree.id,
    targetConceptId: tree.targetConceptId,
    targetMastered,
    deepestUnmasteredAxioms,
    unmasteredIntermediateSteps,
    exposedHiddenAssumptions: [...exposedAssumptionMap.values()],
    reconstructionSequence,
    recommendedEntryPortalId,
  }
}

// ---------------------------------------------------------------------------
// 5. Built-In First-Principles Derivation Trees Across All Core Domains
// ---------------------------------------------------------------------------

export const FP_TREE_MUON_OPTIMIZATION: FirstPrinciplesTree = {
  id: 'fp.muon-spectral-preconditioning',
  title: 'First-Principles Derivation of Muon Orthogonalized Matrix Preconditioning',
  targetConceptId: 'inv.condition-number',
  targetStepId: 'fp.muon.newton-schulz-step',
  spineId: 'balance-flow-spectral-ml',
  primaryLens: 'computational-ml',
  summary:
    'Decomposes spectral-norm matrix preconditioning (Muon) down to vector inner products, local Taylor linearization, and orthogonal basis invariance.',
  axiomLinks: [
    {
      axiomId: 'fp.muon.ax-inner-product',
      statement: 'Directional rate of change equals inner product of gradient and update step.',
      limitingCaseCheck: 'Zero step norm produces zero first-order loss change.',
    },
    {
      axiomId: 'fp.muon.ax-orthogonal-symmetry',
      statement: 'True geometry of a linear layer does not depend on arbitrary orthogonal coordinate rotations.',
      assumptionConsumed: 'Spectral/operator norm constraint ||Delta W||_2 <= eps',
      limitingCaseCheck: 'Isotropic curvature kappa -> 1 reduces preconditioned direction to raw gradient.',
    },
  ],
  steps: [
    {
      id: 'fp.muon.ax-inner-product',
      kind: 'axiom',
      title: 'Local First-Order Taylor Change',
      plainStatement:
        'For a tiny weight nudge, loss change equals the sum of each weight nudge multiplied by its local slope.',
      formalExpression: 'L(W + dW) - L(W) = <G, dW> + O(||dW||^2)',
      conceptNodeId: 'arithmetic',
      complexityTier: 1,
      lens: 'mathematical-formal',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.smooth-differentiable',
          description: 'Loss surface is locally smooth with bounded second derivative.',
          mathematicalCondition: '||nabla^2 L||_2 <= L_max < infinity',
          breaksWhenViolated: 'Discontinuous step functions or unbounded kinks invalidate linear slope.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.pip.1',
      mechanismKeywords: ['slope', 'nudge', 'rate', 'linear', 'gradient'],
    },
    {
      id: 'fp.muon.ax-orthogonal-symmetry',
      kind: 'symmetry_postulate',
      title: 'Orthogonal Coordinate-Rotation Invariance',
      plainStatement:
        'Rotating hidden-layer axes without stretching them cannot change how much a weight update amplifies activation vectors.',
      formalExpression: '||U dW V^T||_2 = ||dW||_2 for orthogonal U, V',
      conceptNodeId: 'inv.symplectic-2x2-step',
      complexityTier: 2,
      lens: 'mathematical-formal',
      parentStepIds: [],
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.edumon.project.beacon',
      mechanismKeywords: ['rotation', 'axes', 'amplify', 'orthogonal', 'invariant'],
    },
    {
      id: 'fp.muon.quadratic-ravine-wall',
      kind: 'derived_lemma',
      title: 'Curvature Condition Number & Step-Size Stability Wall',
      plainStatement:
        'When one valley wall is steep and another is flat, step size is capped by the steepest wall while progress along the flat floor crawls.',
      formalExpression: '0 < eta < 2 / lambda_max, kappa = lambda_max / lambda_min',
      conceptNodeId: 'inv.condition-number',
      complexityTier: 3,
      lens: 'computational-ml',
      parentStepIds: ['fp.muon.ax-inner-product'],
      transformationApplied: 'Second-order quadratic expansion and modal stability bound |1 - eta * lambda_i| < 1',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.step-below-wall',
          description: 'Step size stays strictly below twice the reciprocal of steepest curvature.',
          mathematicalCondition: '0 < eta < 2 / lambda_max',
          breaksWhenViolated: 'Oscillation amplifies every step and diverges across the steep ravine walls.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.ember.0',
      mechanismKeywords: ['steep', 'flat', 'ravine', 'step size', 'curvature', 'stability'],
    },
    {
      id: 'fp.muon.diagonal-rotation-failure',
      kind: 'derived_lemma',
      title: 'Rotated Ravine Obstruction of Diagonal Scaling',
      plainStatement:
        'Rescaling each coordinate axis separately fails when the narrow ravine runs diagonally across coupled weights.',
      formalExpression: 'diag(H)^{-1/2} H diag(H)^{-1/2} != I when H = R^T diag(lambda) R is rotated',
      conceptNodeId: 'inv.schur-complement',
      complexityTier: 4,
      lens: 'computational-ml',
      parentStepIds: ['fp.muon.quadratic-ravine-wall', 'fp.muon.ax-orthogonal-symmetry'],
      transformationApplied: 'Off-diagonal coupling audit under 45-degree orthogonal basis rotation',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.non-diagonal-coupling',
          description: 'Features and weights exhibit cross-coordinate coupling.',
          mathematicalCondition: 'H_ij != 0 for i != j',
          breaksWhenViolated: 'Axis-aligned coordinates need only diagonal scaling (Adam/RMSProp regime).',
        },
      ],
      mechanismKeywords: ['diagonal', 'coupled', 'rotated', 'axes', 'scaling'],
    },
    {
      id: 'fp.muon.spectral-steepest-descent',
      kind: 'derived_lemma',
      title: 'Spectral-Norm Dual Steepest Descent (Polar Factor)',
      plainStatement:
        'To get maximum loss drop without letting any activation direction blow up, equalize all nonzero singular values of the momentum matrix to 1.',
      formalExpression: 'argmin_{||dW||_2 <= 1} <G, dW> = -U V^T where G = U Sigma V^T',
      conceptNodeId: 'inv.lagrange-kkt-duality',
      complexityTier: 5,
      lens: 'computational-ml',
      parentStepIds: ['fp.muon.diagonal-rotation-failure'],
      transformationApplied: 'Dual norm maximization of trace(G^T dW) subject to ||dW||_2 <= 1 (von Neumann trace inequality)',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.rms-to-rms-operator-bound',
          description: 'Layer activations and outputs are bounded in RMS / Euclidean norm.',
          mathematicalCondition: '||dW x||_2 / ||x||_2 <= ||dW||_2',
          breaksWhenViolated: 'One-hot embedding lookups or scalar biases require vector/infinity norms, not matrix spectral norm.',
        },
      ],
      mechanismKeywords: ['singular', 'equalize', 'polar', 'steepest', 'spectral'],
    },
    {
      id: 'fp.muon.newton-schulz-step',
      kind: 'target_law',
      title: 'Newton-Schulz Polynomial Orthogonalization (Muon Step)',
      plainStatement:
        'Repeatedly applying an odd matrix polynomial pushes every shrunk singular value toward 1 using only fast matrix multiplications, avoiding SVD.',
      formalExpression: 'X_{k+1} = (3/2) X_k - (1/2) X_k X_k^T X_k -> U V^T for ||X_0||_2 <= 1',
      conceptNodeId: 'inv.condition-number',
      complexityTier: 5,
      lens: 'computational-ml',
      parentStepIds: ['fp.muon.spectral-steepest-descent'],
      transformationApplied: 'Odd cubic fixed-point polynomial iteration p(sigma) = (3/2)sigma - (1/2)sigma^3 on singular values',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.initial-spectral-normalization',
          description: 'Initial matrix is Frobenius/spectral normalized into the attraction basin (0, sqrt(3)).',
          mathematicalCondition: '0 < sigma_i(X_0) < sqrt(3)',
          breaksWhenViolated: 'Singular values above sqrt(3) diverge cubically instead of converging to 1.',
        },
      ],
      mechanismKeywords: ['polynomial', 'matrix', 'singular', 'converge', 'orthogonalize'],
    },
  ],
}

export const FP_TREE_ORBITAL_GRAVITY_CLOCKS: FirstPrinciplesTree = {
  id: 'fp.orbital-time-dilation-symplectic',
  title: 'First-Principles Derivation of Gravitational/Kinematic Clock Drift & Symplectic Orbits',
  targetConceptId: 'inv.symplectic-2x2-step',
  targetStepId: 'fp.gravity.gps-net-clock-law',
  spineId: 'natsci-optics-mechanics-gravity',
  primaryLens: 'fundamental-physics-gravity',
  summary:
    'Connects Horolune summit/satellite clock lessons in Sunleaf Valley to spherical flux conservation, equivalence principle redshift, and area-preserving symplectic orbit integration.',
  axiomLinks: [
    {
      axiomId: 'fp.gravity.ax-flux-shell',
      statement: 'Total gravitational field flux piercing concentric spheres in empty space is conserved.',
      limitingCaseCheck: 'Doubling radius quarters flux density (1/r^2).',
    },
    {
      axiomId: 'fp.gravity.ax-equivalence',
      statement: 'Local uniform acceleration is indistinguishable from a uniform gravitational field.',
      assumptionConsumed: 'Weak-field limit |Phi| / c^2 << 1',
      limitingCaseCheck: 'At equal altitude (dPhi = 0), gravitational clock offset vanishes identically.',
    },
  ],
  steps: [
    {
      id: 'fp.gravity.ax-flux-shell',
      kind: 'conservation_law',
      title: 'Concentric Spherical Shell Flux Conservation',
      plainStatement:
        'Lines of pull from a central mass spread evenly over a sphere whose surface area grows as radius squared, so pull per unit area drops as one over radius squared.',
      formalExpression: '4 * pi * r^2 * |g(r)| = 4 * pi * G * M => |g(r)| = G * M / r^2',
      conceptNodeId: 'inv.inverse-square-flux',
      complexityTier: 2,
      lens: 'fundamental-physics-gravity',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.3d-spherically-symmetric',
          description: 'Three-dimensional Euclidean space outside a spherically symmetric mass.',
          mathematicalCondition: 'r > R_body in 3D',
          breaksWhenViolated: 'Inside an extended cloud or near a flat infinite sheet, pull no longer scales as 1/r^2.',
        },
      ],
      edumonPortalId: 'portal.edumon.origin.star',
      mechanismKeywords: ['sphere', 'area', 'radius', 'spread', 'inverse-square'],
    },
    {
      id: 'fp.gravity.ax-equivalence',
      kind: 'symmetry_postulate',
      title: 'Einstein Equivalence & Light-Signal Doppler Shift',
      plainStatement:
        'A light pulse climbing upward against gravity loses frequency just like a signal sent from the floor to the ceiling of an upward-accelerating cabin.',
      formalExpression: 'df / f = dPhi / c^2',
      conceptNodeId: 'portal.edumon.lesson.luna.0',
      complexityTier: 2,
      lens: 'fundamental-physics-gravity',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.weak-field-slow-speed',
          description: 'Gravitational potential and orbital speed are small compared to c^2.',
          mathematicalCondition: '|Phi|/c^2 << 1 and v^2/c^2 << 1',
          breaksWhenViolated: 'Near a black hole horizon, full Schwarzschild proper-time square root is required.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.luna.0',
      mechanismKeywords: ['climb', 'frequency', 'clock', 'height', 'faster'],
    },
    {
      id: 'fp.gravity.ax-phase-space-area',
      kind: 'conservation_law',
      title: 'Hamiltonian Phase-Space Area Conservation',
      plainStatement:
        'In frictionless orbit motion, updating velocity from force and then position from the new velocity preserves exact area in position-velocity space.',
      formalExpression: 'det([[1, dt], [-omega^2 dt, 1 - omega^2 dt^2]]) = 1',
      conceptNodeId: 'inv.symplectic-2x2-step',
      complexityTier: 3,
      lens: 'fundamental-physics-gravity',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.zero-drag-vacuum',
          description: 'Conservative potential with zero atmospheric drag.',
          mathematicalCondition: 'gamma = 0',
          breaksWhenViolated: 'Atmospheric friction shrinks phase-space area by factor (1 - gamma) per step.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.luna.1',
      mechanismKeywords: ['orbit', 'velocity', 'position', 'area', 'conserve'],
    },
    {
      id: 'fp.gravity.potential-and-virial',
      kind: 'derived_lemma',
      title: 'Gravitational Potential & Circular Orbit Speed Balance',
      plainStatement:
        'Integrating inward pull gives potential depth -GM/r, and balancing inward pull against centripetal acceleration sets circular speed squared equal to GM/r.',
      formalExpression: 'Phi(r) = -G*M/r and v^2 = G*M/r',
      conceptNodeId: 'inv.inverse-square-flux',
      complexityTier: 3,
      lens: 'fundamental-physics-gravity',
      parentStepIds: ['fp.gravity.ax-flux-shell', 'fp.gravity.ax-phase-space-area'],
      transformationApplied: 'Radial work integral of g(r) and circular centripetal force balance v^2/r = GM/r^2',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.circular-kepler-orbit',
          description: 'Bound circular orbit around central mass M.',
          mathematicalCondition: 'eccentricity e = 0',
          breaksWhenViolated: 'Elliptical orbits exchange kinetic and potential energy periodically around the orbit.',
        },
      ],
      edumonPortalId: 'portal.edumon.project.beacon',
      mechanismKeywords: ['potential', 'circular', 'speed', 'centripetal', 'balance'],
    },
    {
      id: 'fp.gravity.gps-net-clock-law',
      kind: 'target_law',
      title: 'Competing Altitude Gain vs Orbital Speed Loss (GPS Clock Law)',
      plainStatement:
        'A high satellite clock ticks faster because gravity is weaker aloft, while its orbital speed makes it tick slower; above half an Earth radius above ground, the altitude gain wins.',
      formalExpression: 'd(tau)/dt - 1 = (Phi(r) - Phi(R_E))/c^2 - v^2/(2 c^2) = (G*M/(R_E*c^2))*(1 - 3*R_E/(2*r))',
      conceptNodeId: 'inv.symplectic-2x2-step',
      complexityTier: 4,
      lens: 'fundamental-physics-gravity',
      parentStepIds: ['fp.gravity.potential-and-virial', 'fp.gravity.ax-equivalence'],
      transformationApplied: 'Algebraic superposition of gravitational potential shift +dPhi/c^2 and special-relativistic dilation -v^2/(2c^2)',
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.edumon.lesson.luna.2',
      mechanismKeywords: ['altitude', 'speed', 'gain', 'lose', 'subtract', 'clock'],
    },
  ],
}

export const FP_TREE_BAYT_AL_HIKMA_OPTICS: FirstPrinciplesTree = {
  id: 'fp.ibn-sahl-anaclastic-optics',
  title: 'First-Principles Derivation of Ibn Sahl Refraction & Anaclastic Focus',
  targetConceptId: 'inv.ratio-of-sines',
  targetStepId: 'fp.optics.anaclastic-vs-spherical',
  spineId: 'natsci-optics-mechanics-gravity',
  primaryLens: 'historical-science',
  summary:
    'Reconstructs Ibn Sahl and Ibn al-Haytham exact geometric optics from Fermat least-time stationarity, interface translation symmetry, and optical path equality.',
  axiomLinks: [
    {
      axiomId: 'fp.optics.ax-fermat-least-time',
      statement: 'Light travels between endpoints along paths where first-order travel-time variation vanishes.',
      limitingCaseCheck: 'Uniform refractive index n1 = n2 yields straight-line ray sin(theta1) = sin(theta2).',
    },
  ],
  steps: [
    {
      id: 'fp.optics.ax-fermat-least-time',
      kind: 'axiom',
      title: 'Stationary Travel-Time Principle',
      plainStatement:
        'Among nearby paths from source to target across two media, the actual ray takes the crossing point where nudging the crossing left or right leaves total travel time unchanged to first order.',
      formalExpression: 'd/dx (n_1 * L_1(x) + n_2 * L_2(x)) = 0',
      conceptNodeId: 'inv.lagrange-kkt-duality',
      complexityTier: 2,
      lens: 'historical-science',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.ray-wavelength-short',
          description: 'Wavelength is far smaller than aperture or lens curvature radius.',
          mathematicalCondition: 'lambda << D',
          breaksWhenViolated: 'Narrow slits trigger Fraunhofer wave diffraction beyond geometric rays.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.pip.0',
      mechanismKeywords: ['time', 'path', 'crossing', 'stationary', 'speed'],
    },
    {
      id: 'fp.optics.ax-interface-translation',
      kind: 'symmetry_postulate',
      title: 'Planar Interface Tangential Translation Symmetry',
      plainStatement:
        'Sliding a flat boundary sideways along itself changes nothing about the two media, so the tangential projection of optical momentum stays fixed.',
      formalExpression: 'd(L_1)/dx = sin(theta_1), d(L_2)/dx = -sin(theta_2)',
      conceptNodeId: 'inv.ratio-of-sines',
      complexityTier: 2,
      lens: 'historical-science',
      parentStepIds: [],
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.edumon.lesson.ember.2',
      mechanismKeywords: ['flat', 'angle', 'tangent', 'boundary', 'projection'],
    },
    {
      id: 'fp.optics.ibn-sahl-sine-ratio',
      kind: 'derived_lemma',
      title: 'Ibn Sahl / Snell Constant Ratio of Sines & Total Internal Reflection Wall',
      plainStatement:
        'Setting travel-time slope to zero forces index times sine of angle to match on both sides; if a steep ray in dense glass would require sine above 1 in air, no refracted ray can escape.',
      formalExpression: 'n_1 * sin(theta_1) = n_2 * sin(theta_2), TIR when (n_1/n_2)*sin(theta_1) > 1',
      conceptNodeId: 'inv.ratio-of-sines',
      complexityTier: 3,
      lens: 'historical-science',
      parentStepIds: ['fp.optics.ax-fermat-least-time', 'fp.optics.ax-interface-translation'],
      transformationApplied: 'First-derivative zero condition on two-segment Euclidean distance',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.subcritical-incidence',
          description: 'Transmitted sine remains bounded by 1.',
          mathematicalCondition: '(n_1 / n_2) * |sin(theta_1)| <= 1',
          breaksWhenViolated: 'Ray undergoes total internal reflection back into medium 1.',
        },
      ],
      mechanismKeywords: ['index', 'sine', 'ratio', 'refract', 'critical'],
    },
    {
      id: 'fp.optics.anaclastic-vs-spherical',
      kind: 'target_law',
      title: 'Ibn Sahl Hyperbolic Anaclastic Focus vs Spherical Caustic Aberration',
      plainStatement:
        'To bring wide parallel rays to one exact point focus, every ray must take equal optical time, carving a hyperbola or parabola rather than a sphere whose outer rays cross too close.',
      formalExpression: 'n_1 * z + n_2 * sqrt((z - f)^2 + r^2) = const => hyperbola (spherical misses focus by O(r^2/R))',
      conceptNodeId: 'inv.ratio-of-sines',
      complexityTier: 5,
      lens: 'historical-science',
      parentStepIds: ['fp.optics.ibn-sahl-sine-ratio'],
      transformationApplied: 'Equal optical path length locus vs small-angle paraxial ABCD truncation sin(theta) ~ theta',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.wide-aperture-exact-path',
          description: 'Finite aperture radius r/R where cubic sine terms cannot be neglected.',
          mathematicalCondition: 'r / R not infinitesimal',
          breaksWhenViolated: 'Paraxial rays (r/R -> 0) collapse hyperbola, parabola, and sphere into the same 2x2 ABCD focal length.',
        },
      ],
      mechanismKeywords: ['focus', 'equal time', 'hyperbola', 'parabola', 'spherical', 'aberration'],
    },
  ],
}

export const FP_TREE_COUNTERFLOW_EXCHANGER: FirstPrinciplesTree = {
  id: 'fp.counterflow-heat-exchanger',
  title: 'First-Principles Derivation of Counter-Flow vs Parallel-Flow Heat & Renal Exchange',
  targetConceptId: 'inv.counterflow-exchange',
  targetStepId: 'fp.heat.counterflow-ntu-law',
  spineId: 'natsci-chemistry-materials-energy',
  primaryLens: 'industrial-physical-engineering',
  summary:
    'Derives counter-flow heat and physiological vascular mass-transfer effectiveness from differential energy conservation and local conduction rate, exposing why parallel flow hits a 50% wall.',
  axiomLinks: [
    {
      axiomId: 'fp.heat.ax-energy-conservation',
      statement: 'Heat lost by the hot stream over any slice equals heat gained by the cold stream in an insulated shell.',
      limitingCaseCheck: 'Zero heat transfer area (NTU = 0) gives T_hot_out = T_hot_in and effectiveness = 0.',
    },
  ],
  steps: [
    {
      id: 'fp.heat.ax-energy-conservation',
      kind: 'conservation_law',
      title: 'Insulated Control-Volume Energy Balance',
      plainStatement:
        'With no heat leaking to the outside room, every joule of heat leaving the hot fluid over a pipe slice enters the cold fluid.',
      formalExpression: '-C_h * dT_h = dQ = +/- C_c * dT_c',
      conceptNodeId: 'portal.edumon.lesson.ember.0',
      complexityTier: 1,
      lens: 'chemistry-materials',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.adiabatic-outer-shell',
          description: 'Steady flow with zero external heat leak and no phase-change latent heat.',
          mathematicalCondition: 'Q_external = 0, C_h and C_c constant',
          breaksWhenViolated: 'External heat loss or boiling/condensation changes stream temperature slope.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.ember.0',
      mechanismKeywords: ['conserve', 'heat', 'hot', 'cold', 'leave', 'enter'],
    },
    {
      id: 'fp.heat.rate-proportional-gap',
      kind: 'axiom',
      title: 'Local Conduction Rate Proportional to Temperature Difference',
      plainStatement:
        'Across each thin wall slice, heat crosses from hot to cold at a rate proportional to the local temperature gap right at that slice.',
      formalExpression: 'dQ = U * (T_h(x) - T_c(x)) * dA',
      conceptNodeId: 'inv.exponential-relaxation',
      complexityTier: 2,
      lens: 'industrial-physical-engineering',
      parentStepIds: [],
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.edumon.project.nursery',
      mechanismKeywords: ['gap', 'difference', 'rate', 'wall', 'proportional'],
    },
    {
      id: 'fp.heat.parallel-flow-half-ceiling',
      kind: 'derived_lemma',
      title: 'Parallel-Flow Shared-Asymptote 50% Ceiling',
      plainStatement:
        'When both streams enter at the same end with equal capacity, they approach their midpoint temperature together and can never cross it, capping heat recovery at one half.',
      formalExpression: 'eps_parallel(NTU, C_r=1) = (1 - exp(-2*NTU)) / 2 < 1/2',
      conceptNodeId: 'inv.exponential-relaxation',
      complexityTier: 3,
      lens: 'industrial-physical-engineering',
      parentStepIds: ['fp.heat.ax-energy-conservation', 'fp.heat.rate-proportional-gap'],
      transformationApplied: 'Subtract co-directional stream ODEs d(T_h - T_c)/dA = -U*(1/C_h + 1/C_c)*(T_h - T_c)',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.codirectional-flow',
          description: 'Hot and cold streams flow in the same direction (co-current).',
          mathematicalCondition: 'T_c_out <= T_h_out => eps <= 1 / (1 + C_r)',
          breaksWhenViolated: 'Reversing one stream into counter-flow allows T_c_out to exceed T_h_out!',
        },
      ],
      mechanismKeywords: ['same direction', 'midpoint', 'half', 'ceiling', 'cannot cross'],
    },
    {
      id: 'fp.heat.counterflow-ntu-law',
      kind: 'target_law',
      title: 'Balanced Counter-Flow Uniform Gap & Full-Recovery Limit',
      plainStatement:
        'Sending the cold stream in from the opposite end keeps a steady temperature gap all along the tube so the cold outlet can warm almost all the way to the hot inlet temperature.',
      formalExpression: 'eps_counter(NTU, C_r=1) = NTU / (1 + NTU) -> 1 as NTU -> infinity',
      conceptNodeId: 'inv.counterflow-exchange',
      complexityTier: 5,
      lens: 'industrial-physical-engineering',
      parentStepIds: ['fp.heat.parallel-flow-half-ceiling'],
      transformationApplied: 'Opposite-sign stream balance C_h=C_c => d(T_h - T_c)/dA = 0 (constant driving gap along entire length)',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.balanced-capacity-rates',
          description: 'Balanced heat-capacity flow rates C_h = C_c (C_r = 1); for C_r < 1 exponential ratio reduces via L-Hopital to NTU/(1+NTU).',
          mathematicalCondition: 'C_r = C_min / C_max = 1',
          breaksWhenViolated: 'Unbalanced streams use (1 - exp(-NTU*(1-C_r))) / (1 - C_r*exp(-NTU*(1-C_r))), still approaching 1 as NTU -> infinity.',
        },
      ],
      mechanismKeywords: ['opposite', 'steady gap', 'counter-flow', 'outlet', 'full recovery'],
    },
  ],
}

export const FP_TREE_LAME_THICK_VESSEL: FirstPrinciplesTree = {
  id: 'fp.lame-thick-wall-stress',
  title: 'First-Principles Derivation of Lame Thick-Walled Cylinder Stress & Thin-Wall Obstruction',
  targetConceptId: 'inv.torque-balance',
  targetStepId: 'fp.lame.bore-hoop-stress',
  spineId: 'natsci-chemistry-materials-energy',
  primaryLens: 'industrial-physical-engineering',
  summary:
    'Derives exact radial and hoop stress across thick pressure vessels from radial ring force balance and elastic displacement compatibility, proving thin-wall Pr/t is non-conservative.',
  axiomLinks: [
    {
      axiomId: 'fp.lame.ax-radial-force-balance',
      statement: 'Outward radial pressure difference across any cylindrical ring slice is balanced by inward hoop tension.',
      limitingCaseCheck: 'As wall thickness t = ro - ri -> 0, exact Lame hoop stress / (Pr/t) approaches 1.',
    },
  ],
  steps: [
    {
      id: 'fp.lame.ax-radial-force-balance',
      kind: 'conservation_law',
      title: 'Differential Ring Radial Force Equilibrium',
      plainStatement:
        'On a thin curved wedge of cylinder wall, radial forces on the inner and outer arcs must balance the inward component of circumferential hoop tension.',
      formalExpression: 'd(sigma_r)/dr + (sigma_r - sigma_theta) / r = 0',
      conceptNodeId: 'inv.torque-balance',
      complexityTier: 2,
      lens: 'industrial-physical-engineering',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.static-axisymmetric',
          description: 'Static equilibrium under axisymmetric pressure with zero body force.',
          mathematicalCondition: 'd/d(theta) = 0, acceleration = 0',
          breaksWhenViolated: 'Spinning rotors add centrifugal rho * omega^2 * r inertia terms.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.stone.2',
      mechanismKeywords: ['ring', 'radial', 'hoop', 'force', 'balance'],
    },
    {
      id: 'fp.lame.hooke-strain-compatibility',
      kind: 'constitutive_relation',
      title: 'Radial Displacement Strain Compatibility & Hooke Elasticity',
      plainStatement:
        'Because both radial stretch du/dr and ring stretch u/r come from one continuous radial outward shift u(r), radial plus hoop stress stays constant across the entire wall.',
      formalExpression: 'eps_r = du/dr, eps_theta = u/r => sigma_r(r) + sigma_theta(r) = 2 * A (constant)',
      conceptNodeId: 'inv.torque-balance',
      complexityTier: 4,
      lens: 'industrial-physical-engineering',
      parentStepIds: ['fp.lame.ax-radial-force-balance'],
      transformationApplied: 'Substitute Hooke plane-strain/generalized-plane-stress relations into radial equilibrium to get Euler-Cauchy ODE u\'\' + u\'/r - u/r^2 = 0',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.linear-isotropic-elastic',
          description: 'Homogeneous isotropic linear elastic wall prior to plastic yield.',
          mathematicalCondition: 'sigma_eq < sigma_yield',
          breaksWhenViolated: 'Plastic autofrettage redistributes peak bore hoop stress outward into the wall.',
        },
      ],
      mechanismKeywords: ['stretch', 'displacement', 'elastic', 'constant sum', 'wall'],
    },
    {
      id: 'fp.lame.bore-hoop-stress',
      kind: 'target_law',
      title: 'Lame Peak Inner-Bore Hoop Stress & Thin-Wall Underprediction Proof',
      plainStatement:
        'Inner layers stretch proportionately more than outer layers, concentrating hoop tension at the inner bore strictly above the naive average thin-wall formula Pr/t.',
      formalExpression: 'sigma_theta(r_i) = P * (r_o^2 + r_i^2) / (r_o^2 - r_i^2) > P * r_i / (r_o - r_i)',
      conceptNodeId: 'inv.torque-balance',
      complexityTier: 5,
      lens: 'industrial-physical-engineering',
      parentStepIds: ['fp.lame.hooke-strain-compatibility'],
      transformationApplied: 'Apply boundary conditions sigma_r(r_i) = -P, sigma_r(r_o) = 0 to sigma_r = A - B/r^2, sigma_theta = A + B/r^2',
      regimeAssumptionsConsumed: [],
      mechanismKeywords: ['inner', 'outer', 'concentrate', 'bore', 'underpredict', 'thick'],
    },
  ],
}

export const FP_TREE_NERNST_MEMBRANE: FirstPrinciplesTree = {
  id: 'fp.nernst-membrane-equilibrium',
  title: 'First-Principles Derivation of Cellular Nernst Membrane Equilibrium Voltage',
  targetConceptId: 'inv.convex-combination-barycentric',
  targetStepId: 'fp.nernst.equilibrium-potential',
  spineId: 'natsci-life-physiology',
  primaryLens: 'life-sciences-physiology',
  summary:
    'Reconstructs cellular resting membrane potential from random thermal diffusion state-counting, electric field drift, and zero-net-flux dynamic balance.',
  axiomLinks: [
    {
      axiomId: 'fp.nernst.ax-thermal-diffusion',
      statement: 'Random thermal motion sends more ions out of a crowded side than back from a sparse side.',
      limitingCaseCheck: 'Equal concentrations C_in = C_out yield zero net voltage V_Nernst = 0.',
    },
  ],
  steps: [
    {
      id: 'fp.nernst.ax-thermal-diffusion',
      kind: 'counting_primitive',
      title: 'Thermal Microstate Counting & Fick Concentration Flux',
      plainStatement:
        'When each ion jiggles randomly with equal chance left or right, more ions cross out of the crowded compartment than return from the dilute compartment.',
      formalExpression: 'J_diff = -D * dc/dx',
      conceptNodeId: 'portal.edumon.lesson.dew.0',
      complexityTier: 1,
      lens: 'life-sciences-physiology',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.dilute-ideal-solution',
          description: 'Dilute aqueous ion solution where activity equals molar concentration.',
          mathematicalCondition: 'activity_coeff gamma_i ~ 1',
          breaksWhenViolated: 'Crowded concentrated electrolytes require chemical activities instead of raw concentrations.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.dew.0',
      mechanismKeywords: ['random', 'crowded', 'dilute', 'spread', 'concentration', 'diffusion'],
    },
    {
      id: 'fp.nernst.ax-electric-drift',
      kind: 'axiom',
      title: 'Electric Field Drift & Einstein Thermal-Mobility Relation',
      plainStatement:
        'Separated charges build an electric field across the membrane that pulls ions back with speed proportional to charge times voltage slope, damped by the same collisions that govern diffusion.',
      formalExpression: 'J_elec = -(D * z * F / (R * T)) * c * dV/dx',
      conceptNodeId: 'portal.edumon.lesson.volt.0',
      complexityTier: 2,
      lens: 'life-sciences-physiology',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.isothermal-membrane',
          description: 'Uniform absolute temperature T across the membrane.',
          mathematicalCondition: 'dT/dx = 0, T > 0',
          breaksWhenViolated: 'Temperature gradients drive additional Soret thermodiffusion currents.',
        },
      ],
      edumonPortalId: 'portal.edumon.lesson.volt.0',
      mechanismKeywords: ['charge', 'electric', 'pull', 'voltage', 'field'],
    },
    {
      id: 'fp.nernst.zero-flux-balance',
      kind: 'derived_lemma',
      title: 'Single-Ion Selective Channel Zero-Net-Flux Balance',
      plainStatement:
        'Through a channel selective for one ion species, outward diffusion separates tiny charge until inward electric pull matches outward diffusion rate ion-for-ion.',
      formalExpression: 'J_total = J_diff + J_elec = 0 => dV = -(R*T / (z*F)) * (dc / c)',
      conceptNodeId: 'inv.stoichiometric-nullspace',
      complexityTier: 3,
      lens: 'life-sciences-physiology',
      parentStepIds: ['fp.nernst.ax-thermal-diffusion', 'fp.nernst.ax-electric-drift'],
      transformationApplied: 'Set Nernst-Planck total flux J_diff + J_elec = 0 and separate variables dc/c and dV',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.single-permeant-ion',
          description: 'Membrane is selectively permeable to a single ion species with valence z != 0.',
          mathematicalCondition: 'P_other = 0, z != 0',
          breaksWhenViolated: 'Multiple permeant ions (K+, Na+, Cl-) produce a steady non-zero loop current per ion governed by Goldman-Hodgkin-Katz.',
        },
      ],
      mechanismKeywords: ['equal rate', 'opposite', 'zero net', 'selective', 'balance'],
    },
    {
      id: 'fp.nernst.equilibrium-potential',
      kind: 'target_law',
      title: 'Nernst Logarithmic Membrane Equilibrium Voltage',
      plainStatement:
        'Integrating across the membrane shows equilibrium voltage grows with temperature times the logarithm of outside-to-inside concentration ratio, divided by ion charge.',
      formalExpression: 'V_in - V_out = (R * T / (z * F)) * ln(C_out / C_in)',
      conceptNodeId: 'inv.convex-combination-barycentric',
      complexityTier: 4,
      lens: 'life-sciences-physiology',
      parentStepIds: ['fp.nernst.zero-flux-balance'],
      transformationApplied: 'Definite integral across membrane thickness from inside to outside compartment',
      regimeAssumptionsConsumed: [],
      mechanismKeywords: ['logarithm', 'ratio', 'temperature', 'valence', 'voltage'],
    },
  ],
}

export const FP_TREE_MIXED_NASH_EQUILIBRIUM: FirstPrinciplesTree = {
  id: 'fp.mixed-nash-indifference',
  title: 'First-Principles Derivation of Mixed-Strategy Nash Equilibrium & Indifference',
  targetConceptId: 'inv.nash-fixed-point-indifference',
  targetStepId: 'fp.nash.support-indifference-system',
  spineId: 'game-theory-strategic-systems',
  primaryLens: 'strategic-game-theory',
  summary:
    'Derives mixed-strategy Nash equilibrium and the indifference principle from probability simplex conservation, expected payoff linearity, and absence of unilateral profitable deviations.',
  axiomLinks: [
    {
      axiomId: 'fp.nash.ax-simplex-counting',
      statement: 'Action probabilities are non-negative weights summing to exactly 1.',
      limitingCaseCheck: 'Pure strategy places weight 1 on a single action and 0 elsewhere.',
    },
    {
      axiomId: 'fp.nash.ax-best-response',
      statement: 'At equilibrium, no player can strictly increase expected payoff by unilaterally shifting probability mass.',
      assumptionConsumed: 'Simultaneous independent choice without binding contracts',
      limitingCaseCheck: 'When a strictly dominant action exists, mixed support collapses to that single pure action.',
    },
  ],
  steps: [
    {
      id: 'fp.nash.ax-simplex-counting',
      kind: 'counting_primitive',
      title: 'Probability Simplex Conservation',
      plainStatement:
        'A randomized strategy splits a total weight of 1 across available moves with no negative weights.',
      formalExpression: 'x_i >= 0 for all i, sum_i x_i = 1',
      conceptNodeId: 'inv.convex-combination-barycentric',
      complexityTier: 1,
      lens: 'mathematical-formal',
      parentStepIds: [],
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.feynman.sunleaf-battle-anticipation',
      mechanismKeywords: ['probability', 'weights', 'sum to one', 'non-negative', 'mix'],
    },
    {
      id: 'fp.nash.ax-expected-payoff',
      kind: 'axiom',
      title: 'Bilinear Expected Utility Aggregation',
      plainStatement:
        'When both players randomize independently, average payoff is the probability-weighted sum over every pair of moves.',
      formalExpression: 'U_1(x, y) = sum_i sum_j x_i * A_ij * y_j = x^T A y',
      conceptNodeId: 'inv.strategic-dominance',
      complexityTier: 2,
      lens: 'strategic-game-theory',
      parentStepIds: ['fp.nash.ax-simplex-counting'],
      transformationApplied: 'Product distribution expectation E[A_{I,J}] under independent marginals x and y',
      regimeAssumptionsConsumed: [
        {
          id: 'assump.independent-randomization',
          description: 'Players randomize independently without a shared public correlation signal.',
          mathematicalCondition: 'P(I=i, J=j) = x_i * y_j',
          breaksWhenViolated: 'Shared public signals unlock broader Correlated Equilibria beyond product distributions.',
        },
      ],
      edumonPortalId: 'portal.feynman.sunleaf-battle-anticipation',
      mechanismKeywords: ['average', 'weighted sum', 'independent', 'expected', 'payoff'],
    },
    {
      id: 'fp.nash.ax-best-response',
      kind: 'axiom',
      title: 'No Profitable Unilateral Deviation (Best-Response Optimality)',
      plainStatement:
        'A strategy pair is stable only when neither player can gain a higher average payoff by switching move weights while the other player holds steady.',
      formalExpression: 'x^T A y >= e_i^T A y for all i, and x^T B y >= x^T B e_j for all j',
      conceptNodeId: 'inv.strategic-dominance',
      complexityTier: 2,
      lens: 'strategic-game-theory',
      parentStepIds: [],
      regimeAssumptionsConsumed: [
        {
          id: 'assump.non-cooperative-simultaneous',
          description: 'Non-cooperative game with no binding side-payments or enforceable contracts.',
          mathematicalCondition: 'Unilateral deviations freely available',
          breaksWhenViolated: 'Binding contracts in Prisoner\'s Dilemma enforce cooperative Pareto outcomes instead.',
        },
      ],
      edumonPortalId: 'portal.feynman.prisoners-dilemma-commons',
      mechanismKeywords: ['switch', 'unilateral', 'gain', 'best response', 'stable'],
    },
    {
      id: 'fp.nash.cyclic-pure-obstruction',
      kind: 'derived_lemma',
      title: 'Cyclic Anticipation Destroys Deterministic Pure Equilibria',
      plainStatement:
        'In hide-and-seek or guard-versus-feint encounters, any predictable pure move gets countered by the opponent, creating a best-response cycle.',
      formalExpression: 'Matching Pennies / RPS: no (i*, j*) satisfies both row max and col max simultaneously',
      conceptNodeId: 'inv.nash-fixed-point-indifference',
      complexityTier: 3,
      lens: 'strategic-game-theory',
      parentStepIds: ['fp.nash.ax-expected-payoff', 'fp.nash.ax-best-response'],
      transformationApplied: 'Exhaustive pure-profile deviation check on anti-diagonal / cyclic payoff matrices',
      regimeAssumptionsConsumed: [],
      edumonPortalId: 'portal.feynman.sunleaf-battle-anticipation',
      mechanismKeywords: ['predictable', 'counter', 'cycle', 'pure', 'randomize'],
    },
    {
      id: 'fp.nash.support-indifference-system',
      kind: 'target_law',
      title: 'Support Indifference Principle & Exact Linear Equilibrium System',
      plainStatement:
        'If a player puts positive probability on two moves, both moves must earn the exact same expected payoff against the opponent\'s mix; otherwise shifting weight to the higher-paying move would improve payoff.',
      formalExpression: 'For all i in supp(x): (A y)_i = v_1 >= (A y)_k (k notin supp(x)); sum_j y_j = 1',
      conceptNodeId: 'inv.nash-fixed-point-indifference',
      complexityTier: 4,
      lens: 'strategic-game-theory',
      parentStepIds: ['fp.nash.cyclic-pure-obstruction'],
      transformationApplied: 'Complementary slackness on simplex maximization max_{x in Delta} x^T (A y)',
      regimeAssumptionsConsumed: [],
      mechanismKeywords: ['equal payoff', 'indifferent', 'support', 'shift weight', 'linear system'],
    },
  ],
}

export const BUILT_IN_FIRST_PRINCIPLES_TREES: readonly FirstPrinciplesTree[] = [
  FP_TREE_MUON_OPTIMIZATION,
  FP_TREE_ORBITAL_GRAVITY_CLOCKS,
  FP_TREE_BAYT_AL_HIKMA_OPTICS,
  FP_TREE_COUNTERFLOW_EXCHANGER,
  FP_TREE_LAME_THICK_VESSEL,
  FP_TREE_NERNST_MEMBRANE,
  FP_TREE_MIXED_NASH_EQUILIBRIUM,
] as const

export const FIRST_PRINCIPLES_TREE_BY_ID: Readonly<Record<string, FirstPrinciplesTree>> =
  Object.fromEntries(BUILT_IN_FIRST_PRINCIPLES_TREES.map((t) => [t.id, t]))

export function getFirstPrinciplesTree(idOrConceptId: string): FirstPrinciplesTree | undefined {
  if (idOrConceptId in FIRST_PRINCIPLES_TREE_BY_ID) {
    return FIRST_PRINCIPLES_TREE_BY_ID[idOrConceptId]
  }
  return BUILT_IN_FIRST_PRINCIPLES_TREES.find(
    (t) =>
      t.targetConceptId === idOrConceptId ||
      t.steps.some((s) => s.id === idOrConceptId || s.conceptNodeId === idOrConceptId),
  )
}

export type { BaseDimension, DimVector, QLike }
