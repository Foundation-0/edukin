/**
 * Aletheia Gate 5: Executable Cross-Domain Isomorphism Engine.
 *
 * Forbids verbal-only cross-domain analogies ("both have curvature / entropy /
 * momentum"). A bridge between portals or models A and B is admitted only when:
 *   1. Typed state spaces StateA and StateB carry explicit dynamics PhiA, PhiB
 *      and an executable forward map T: StateA -> StateB.
 *   2. Intertwining equivariance PhiB(T(x)) == T(PhiA(x)) holds across every
 *      state in the valid-regime ensemble (exact over Q/BigInt when
 *      oracleClass === 'exact').
 *   3. Non-degeneracy holds: T does not collapse distinct states in StateA to
 *      a single constant point in StateB, and non-homomorphic fake maps fail.
 *   4. An explicit breakdownWitness outside validRegime exhibits failure of
 *      naive intertwining (commutation failure or domain singularity).
 */

import type {
  AuditVerdictStatus,
  ComplexityTier,
  DomainLens,
  ExecutableIsomorphism,
  ProbeEvaluationResult,
  ProbeSpec,
  SteelmanDiagnosis,
} from '../types'
import { canonicalEncode, findFloats } from './oracles'

export type BreakdownKind = 'commutation_failure' | 'domain_singularity' | 'none'

export interface IsomorphismVerificationOptions<StateA = unknown, StateB = unknown> {
  /** Additional valid-regime states (e.g. seeded exact draws) tested alongside iso.testStates. */
  readonly extraStates?: readonly StateA[]
  /** Number of iterated operator steps k = 1..horizon to check PhiB^k(T(x)) == T(PhiA^k(x)) (default: 1). */
  readonly horizon?: number
  /** Allow quotient homomorphisms that collapse all test states (default: false; isomorphisms must separate states). */
  readonly allowConstantCollapse?: boolean
  /** Candidate non-homomorphic maps T_fake that MUST fail verification (R3 negative controls). */
  readonly fakeMaps?: readonly ((stateA: StateA) => StateB)[]
}

export interface IsomorphismVerificationReport {
  readonly isomorphismId: string
  readonly passed: boolean
  readonly verdict: AuditVerdictStatus
  readonly statesTested: number
  readonly statesCommuted: number
  readonly horizonChecked: number
  readonly inverseChecked: boolean
  readonly inversePassed: boolean
  readonly nonDegenerateImage: boolean
  readonly breakdownConfirmed: boolean
  readonly breakdownKind: BreakdownKind
  readonly fakeMapsTested: number
  readonly fakeMapsRejected: boolean
  readonly floatClean: boolean
  readonly failures: readonly string[]
  readonly firstCommutationFailure?: {
    readonly stateIndex: number
    readonly step: number
  }
}

/**
 * Identity helper preserving concrete StateA/StateB types at definition site;
 * use `eraseIsomorphism` or `IsomorphismRegistry.list()` when placing into `GraphBundle.isomorphisms`.
 */
export function defineIsomorphism<StateA, StateB>(
  spec: ExecutableIsomorphism<StateA, StateB>,
): ExecutableIsomorphism<StateA, StateB> {
  return spec
}

/** Erase state type parameters so typed ExecutableIsomorphisms fit into GraphBundle.isomorphisms. */
export function eraseIsomorphism<StateA, StateB>(iso: ExecutableIsomorphism<StateA, StateB>): ExecutableIsomorphism {
  return iso as unknown as ExecutableIsomorphism
}

function countDistinctStates<S>(states: readonly S[], eq?: (a: S, b: S) => boolean): number {
  if (states.length <= 1) return states.length
  if (!eq) return new Set(states.map(canonicalEncode)).size
  const reps: S[] = []
  for (const s of states) {
    if (!reps.some((r) => eq(r, s))) reps.push(s)
  }
  return reps.length
}

/**
 * Verify an ExecutableIsomorphism under Aletheia Gate 5:
 *   - metadata & exact-float hygiene
 *   - intertwining PhiB^k(T(x)) == T(PhiA^k(x)) across testStates + extraStates
 *   - optional inverse round-trip T^{-1}(T(x)) == x
 *   - image non-collapse (rejects trivial T(x) = const cheating maps)
 *   - explicit breakdownWitness failure outside validRegime
 *   - rejection of any supplied non-homomorphic fakeMaps
 */
export function verifyIsomorphism<StateA, StateB>(
  iso: ExecutableIsomorphism<StateA, StateB>,
  options: IsomorphismVerificationOptions<StateA, StateB> = {},
): IsomorphismVerificationReport {
  const failures: string[] = []
  const horizon = options.horizon ?? 1
  if (!Number.isSafeInteger(horizon) || horizon < 1) {
    throw new RangeError('ISOMORPHISM_INVALID_HORIZON')
  }

  if (!iso.id.trim()) failures.push('MISSING_ID')
  if (!iso.invariantId.trim()) failures.push('MISSING_INVARIANT_ID')
  if (!iso.sourceNodeId.trim() || !iso.targetNodeId.trim()) failures.push('MISSING_ENDPOINT_NODE_ID')
  if (!iso.validRegime.trim()) failures.push('MISSING_VALID_REGIME')
  if (!iso.breakdownWitness?.violatedAssumption?.trim()) failures.push('MISSING_VIOLATED_ASSUMPTION')

  const allStates: StateA[] = [...iso.testStates, ...(options.extraStates ?? [])]
  if (allStates.length === 0) failures.push('EMPTY_TEST_ENSEMBLE')

  let floatClean = true
  if (iso.oracleClass === 'exact') {
    const floatPaths = findFloats(allStates)
    if (floatPaths.length > 0) {
      floatClean = false
      failures.push(`EXACT_FLOAT_IN_TEST_STATES:${floatPaths[0]}`)
    }
  }

  // 1. Intertwining check across ensemble and horizon
  let statesCommuted = 0
  let firstCommutationFailure: { stateIndex: number; step: number } | undefined
  const images: StateB[] = []

  for (let idx = 0; idx < allStates.length; idx++) {
    let curA = allStates[idx]
    let curB: StateB
    try {
      curB = iso.mapForward(curA)
      images.push(curB)
      if (iso.oracleClass === 'exact' && floatClean) {
        const imgFloats = findFloats(curB)
        if (imgFloats.length > 0) {
          floatClean = false
          failures.push(`EXACT_FLOAT_IN_IMAGE:${imgFloats[0]}`)
        }
      }
    } catch {
      if (!firstCommutationFailure) firstCommutationFailure = { stateIndex: idx, step: 0 }
      failures.push(`MAP_FORWARD_THREW@state=${idx}`)
      continue
    }

    let okForState = true
    for (let step = 1; step <= horizon; step++) {
      try {
        curA = iso.phiA(curA)
        curB = iso.phiB(curB)
        const mappedA = iso.mapForward(curA)
        if (iso.equalsB(curB, mappedA) !== true) {
          okForState = false
          if (!firstCommutationFailure) firstCommutationFailure = { stateIndex: idx, step }
          break
        }
      } catch {
        okForState = false
        if (!firstCommutationFailure) firstCommutationFailure = { stateIndex: idx, step }
        break
      }
    }
    if (okForState) statesCommuted++
  }

  if (statesCommuted < allStates.length) {
    failures.push(
      `INTERTWINING_FAILED:${statesCommuted}/${allStates.length}@state=${firstCommutationFailure?.stateIndex ?? 0},step=${firstCommutationFailure?.step ?? 1}`,
    )
  }

  // 2. Non-degeneracy guard: distinct inputs in StateA must not all collapse to one point in StateB
  const distinctA = countDistinctStates(allStates, iso.equalsA)
  const distinctB = countDistinctStates(images, iso.equalsB)
  const nonDegenerateImage = options.allowConstantCollapse === true || distinctA < 2 || distinctB >= 2
  if (!nonDegenerateImage) {
    failures.push('CONSTANT_COLLAPSE_MAP')
  }

  // 3. Optional inverse round-trip check on test ensemble
  const inverseChecked = typeof iso.mapInverse === 'function'
  let inversePassed = true
  if (inverseChecked && iso.mapInverse) {
    const eqA = iso.equalsA ?? ((a: StateA, b: StateA) => canonicalEncode(a) === canonicalEncode(b))
    for (let idx = 0; idx < allStates.length; idx++) {
      try {
        const y = iso.mapForward(allStates[idx])
        const back = iso.mapInverse(y)
        if (eqA(back, allStates[idx]) !== true || iso.equalsB(iso.mapForward(back), y) !== true) {
          inversePassed = false
          failures.push(`INVERSE_ROUNDTRIP_FAILED@state=${idx}`)
          break
        }
      } catch {
        inversePassed = false
        failures.push(`INVERSE_THREW@state=${idx}`)
        break
      }
    }
  }

  // 4. Breakdown witness outside validRegime MUST fail naive intertwining
  let breakdownConfirmed = false
  let breakdownKind: BreakdownKind = 'none'
  const bw = iso.breakdownWitness
  if (!bw) {
    failures.push('MISSING_BREAKDOWN_WITNESS')
  } else {
    const effPhiA = bw.brokenPhiA ?? iso.phiA
    const effPhiB = bw.brokenPhiB ?? iso.phiB
    try {
      const lhs = effPhiB(iso.mapForward(bw.stateA))
      const rhs = iso.mapForward(effPhiA(bw.stateA))
      if (iso.equalsB(lhs, rhs) === false) {
        breakdownConfirmed = true
        breakdownKind = 'commutation_failure'
      } else {
        failures.push('BREAKDOWN_WITNESS_DID_NOT_BREAK')
      }
    } catch {
      // Domain singularity outside validRegime (e.g. non-invertible even modulus or zero batch variance)
      breakdownConfirmed = true
      breakdownKind = 'domain_singularity'
    }
  }

  // 5. Optional R3 fake-map negative controls
  const fakeMaps = options.fakeMaps ?? []
  let fakeMapsRejected = true
  for (let i = 0; i < fakeMaps.length; i++) {
    const fakeIso: ExecutableIsomorphism<StateA, StateB> = {
      ...iso,
      mapForward: fakeMaps[i],
      mapInverse: undefined,
    }
    const fakeReport = verifyIsomorphism(fakeIso, {
      extraStates: options.extraStates,
      horizon,
      allowConstantCollapse: options.allowConstantCollapse,
    })
    if (fakeReport.passed) {
      fakeMapsRejected = false
      failures.push(`FAKE_MAP_ACCEPTED@${i}`)
    }
  }

  const passed = failures.length === 0
  return {
    isomorphismId: iso.id,
    passed,
    verdict: passed ? 'VERIFIED' : 'FALSIFIED',
    statesTested: allStates.length,
    statesCommuted,
    horizonChecked: horizon,
    inverseChecked,
    inversePassed,
    nonDegenerateImage,
    breakdownConfirmed,
    breakdownKind,
    fakeMapsTested: fakeMaps.length,
    fakeMapsRejected,
    floatClean,
    failures,
    firstCommutationFailure,
  }
}

/** Verify that a real isomorphism passes AND every candidate fake map is rejected. */
export function verifyRejectsFakeMaps<StateA, StateB>(
  iso: ExecutableIsomorphism<StateA, StateB>,
  fakeMaps: readonly ((stateA: StateA) => StateB)[],
  extraStates?: readonly StateA[],
): IsomorphismVerificationReport {
  if (fakeMaps.length === 0) throw new Error('FAKE_MAPS_EMPTY')
  return verifyIsomorphism(iso, { extraStates, fakeMaps })
}

/**
 * Build the inverse ExecutableIsomorphism<StateB, StateA> when mapInverse and
 * equalsA are present, lifting testStates and breakdownWitness across T.
 */
export function invertIsomorphism<StateA, StateB>(
  iso: ExecutableIsomorphism<StateA, StateB>,
  invertedId = `${iso.id}.inv`,
): ExecutableIsomorphism<StateB, StateA> {
  if (!iso.mapInverse) throw new Error(`ISOMORPHISM_NOT_INVERTIBLE:${iso.id}`)
  if (!iso.equalsA) throw new Error(`ISOMORPHISM_MISSING_EQUALS_A:${iso.id}`)
  const inv = iso.mapInverse
  const fwd = iso.mapForward
  const bw = iso.breakdownWitness
  return {
    id: invertedId,
    title: `${iso.title} (inverse)`,
    invariantId: iso.invariantId,
    sourceNodeId: iso.targetNodeId,
    targetNodeId: iso.sourceNodeId,
    sourceLens: iso.targetLens,
    targetLens: iso.sourceLens,
    sourceStateDescription: iso.targetStateDescription,
    targetStateDescription: iso.sourceStateDescription,
    validRegime: iso.validRegime,
    oracleClass: iso.oracleClass,
    mapForward: inv,
    mapInverse: fwd,
    phiA: iso.phiB,
    phiB: iso.phiA,
    equalsB: iso.equalsA,
    equalsA: iso.equalsB,
    testStates: iso.testStates.map((s) => fwd(s)),
    breakdownWitness: {
      description: bw.description,
      violatedAssumption: bw.violatedAssumption,
      stateA: fwd(bw.stateA),
      brokenPhiA: bw.brokenPhiB,
      brokenPhiB: bw.brokenPhiA,
    },
  }
}

/**
 * Categorical composition of two compatible intertwining maps A -> B and B -> C:
 * T_{AC}(x) = T_{BC}(T_{AB}(x)) satisfies PhiC(T_{AC}(x)) == T_{AC}(PhiA(x)).
 */
export function composeIsomorphisms<StateA, StateB, StateC>(
  first: ExecutableIsomorphism<StateA, StateB>,
  second: ExecutableIsomorphism<StateB, StateC>,
  meta?: {
    readonly id?: string
    readonly title?: string
    readonly validRegime?: string
  },
): ExecutableIsomorphism<StateA, StateC> {
  const mapForward = (a: StateA): StateC => second.mapForward(first.mapForward(a))
  const mapInverse =
    first.mapInverse && second.mapInverse
      ? (c: StateC): StateA => first.mapInverse!(second.mapInverse!(c))
      : undefined
  const bw1 = first.breakdownWitness
  return {
    id: meta?.id ?? `${first.id}>>${second.id}`,
    title: meta?.title ?? `${first.title} -> ${second.title}`,
    invariantId: first.invariantId,
    sourceNodeId: first.sourceNodeId,
    targetNodeId: second.targetNodeId,
    sourceLens: first.sourceLens,
    targetLens: second.targetLens,
    sourceStateDescription: first.sourceStateDescription,
    targetStateDescription: second.targetStateDescription,
    validRegime: meta?.validRegime ?? `(${first.validRegime}) AND (${second.validRegime})`,
    oracleClass: first.oracleClass === 'sampled' || second.oracleClass === 'sampled' ? 'sampled' : 'exact',
    mapForward,
    mapInverse,
    phiA: first.phiA,
    phiB: second.phiB,
    equalsB: second.equalsB,
    equalsA: first.equalsA,
    testStates: first.testStates,
    breakdownWitness: {
      description: bw1.description,
      violatedAssumption: bw1.violatedAssumption,
      stateA: bw1.stateA,
      brokenPhiA: bw1.brokenPhiA,
      brokenPhiB:
        bw1.brokenPhiB && second.mapInverse
          ? (sc: StateC) => second.mapForward(bw1.brokenPhiB!(second.mapInverse!(sc)))
          : undefined,
    },
  }
}

// ---------------------------------------------------------------------------
// Transfer Probe Builder (cross-lens verification backed by an isomorphism)
// ---------------------------------------------------------------------------

export interface TransferProbeDefinition<TInput, StateA, StateB> {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  readonly targetLens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly expectedRegime?: string
  readonly isomorphism: ExecutableIsomorphism<StateA, StateB>
  readonly sampleInput?: TInput
  readonly obstructionIds?: readonly string[]
  readonly tags?: readonly string[]
  /**
   * Check that the learner's transfer submission (e.g. predicted target state,
   * mapped operator output, or learner-constructed map) commutes across the
   * isomorphism.
   */
  readonly checkTransfer: (submission: TInput, iso: ExecutableIsomorphism<StateA, StateB>) => boolean
  readonly mustFailControls?: readonly TInput[]
  readonly diagnose?: (
    submission: TInput,
    iso: ExecutableIsomorphism<StateA, StateB>,
  ) => SteelmanDiagnosis | undefined
}

export function defineTransferProbe<TInput, StateA, StateB>(
  def: TransferProbeDefinition<TInput, StateA, StateB>,
): ProbeSpec<TInput> {
  if (def.lens === def.targetLens) {
    throw new Error(`TRANSFER_PROBE_SAME_LENS:${def.id}`)
  }
  return {
    id: def.id,
    title: def.title,
    prompt: def.prompt,
    oracleClass: 'transfer',
    targetNodeIds: def.targetNodeIds,
    lens: def.lens,
    targetLens: def.targetLens,
    isomorphismId: def.isomorphism.id,
    complexityTier: def.complexityTier,
    expectedRegime: def.expectedRegime ?? def.isomorphism.validRegime,
    mustFailControls: def.mustFailControls,
    obstructionIds: def.obstructionIds,
    sampleInput: def.sampleInput,
    tags: def.tags,
    evaluate: (submission: TInput): ProbeEvaluationResult => {
      const isoReport = verifyIsomorphism(def.isomorphism)
      if (!isoReport.passed) {
        return {
          probeId: def.id,
          oracleClass: 'transfer',
          passed: false,
          verdict: 'FALSIFIED',
          score: 0,
          lens: def.lens,
          targetLens: def.targetLens,
          isomorphismId: def.isomorphism.id,
          explanation: `Underlying isomorphism ${def.isomorphism.id} failed Gate 5 verification: ${isoReport.failures.join(', ')}.`,
        }
      }
      let controlsRejected = true
      if (def.mustFailControls && def.mustFailControls.length > 0) {
        controlsRejected = def.mustFailControls.every((c) => {
          try {
            return def.checkTransfer(c, def.isomorphism) !== true
          } catch {
            return true
          }
        })
      }
      let positive = false
      try {
        positive = def.checkTransfer(submission, def.isomorphism) === true
      } catch {
        positive = false
      }
      const passed = positive && controlsRejected
      return {
        probeId: def.id,
        oracleClass: 'transfer',
        passed,
        verdict: passed ? 'VERIFIED' : 'FALSIFIED',
        score: passed ? 1 : 0,
        lens: def.lens,
        targetLens: def.targetLens,
        isomorphismId: def.isomorphism.id,
        exactResidualZero: def.isomorphism.oracleClass === 'exact' ? positive : undefined,
        negativeControlsRejected: def.mustFailControls?.length ? controlsRejected : undefined,
        diagnosis: !positive ? def.diagnose?.(submission, def.isomorphism) : undefined,
        explanation: passed
          ? `Cross-lens transfer verified across ${def.lens} -> ${def.targetLens} via isomorphism ${def.isomorphism.id}.`
          : !controlsRejected
            ? 'Transfer probe refused: must-fail control was accepted.'
            : `Transfer prediction violated intertwining across ${def.isomorphism.id} (valid regime: ${def.isomorphism.validRegime}).`,
      }
    },
  }
}

// ---------------------------------------------------------------------------
// IsomorphismRegistry
// ---------------------------------------------------------------------------

export interface RegisterIsomorphismOptions {
  /** Verify intertwining + breakdown witness immediately on register and throw on failure (default: true). */
  readonly verifyOnRegister?: boolean
}

export class IsomorphismRegistry {
  private readonly entries = new Map<string, ExecutableIsomorphism>()
  private readonly reports = new Map<string, IsomorphismVerificationReport>()

  register<StateA, StateB>(
    iso: ExecutableIsomorphism<StateA, StateB>,
    options: RegisterIsomorphismOptions = {},
  ): ExecutableIsomorphism<StateA, StateB> {
    if (!iso.id.trim()) throw new Error('ISOMORPHISM_EMPTY_ID')
    if (this.entries.has(iso.id)) throw new Error(`ISOMORPHISM_DUPLICATE_ID:${iso.id}`)
    const verifyNow = options.verifyOnRegister ?? true
    if (verifyNow) {
      const rep = verifyIsomorphism(iso)
      this.reports.set(iso.id, rep)
      if (!rep.passed) {
        throw new Error(`ISOMORPHISM_VERIFICATION_FAILED:${iso.id}:${rep.failures.join(',')}`)
      }
    }
    this.entries.set(iso.id, eraseIsomorphism(iso))
    return iso
  }

  registerAll(
    isos: readonly ExecutableIsomorphism[],
    options: RegisterIsomorphismOptions = {},
  ): void {
    for (const iso of isos) this.register(iso, options)
  }

  get(id: string): ExecutableIsomorphism | undefined {
    return this.entries.get(id)
  }

  has(id: string): boolean {
    return this.entries.has(id)
  }

  list(): ExecutableIsomorphism[] {
    return [...this.entries.values()]
  }

  byInvariant(invariantId: string): ExecutableIsomorphism[] {
    return this.list().filter((i) => i.invariantId === invariantId)
  }

  byNode(nodeId: string): ExecutableIsomorphism[] {
    return this.list().filter((i) => i.sourceNodeId === nodeId || i.targetNodeId === nodeId)
  }

  betweenLenses(lensA: DomainLens, lensB: DomainLens): ExecutableIsomorphism[] {
    return this.list().filter(
      (i) =>
        (i.sourceLens === lensA && i.targetLens === lensB) ||
        (i.sourceLens === lensB && i.targetLens === lensA),
    )
  }

  getReport(id: string): IsomorphismVerificationReport | undefined {
    return this.reports.get(id)
  }

  verify(id: string): IsomorphismVerificationReport {
    const iso = this.entries.get(id)
    if (!iso) throw new Error(`ISOMORPHISM_NOT_FOUND:${id}`)
    const rep = verifyIsomorphism(iso)
    this.reports.set(id, rep)
    return rep
  }

  verifyAll(): IsomorphismVerificationReport[] {
    return this.list().map((iso) => {
      const rep = verifyIsomorphism(iso)
      this.reports.set(iso.id, rep)
      return rep
    })
  }
}

export function createIsomorphismRegistry(): IsomorphismRegistry {
  return new IsomorphismRegistry()
}

export const globalIsomorphismRegistry = createIsomorphismRegistry()
