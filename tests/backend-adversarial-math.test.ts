import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

import { LAW2B_TRANSFORM_FAMILIES } from '../src/backend/types'
import {
  AnchorOracle,
  BigRational,
  ExactOracle,
  Q,
  SampledOracle,
  SplitMix64,
  bisectRationalRegimeBoundary,
  buckinghamPi,
  buildCartesianRegimeSlices,
  certifyTransformationalSteelman,
  certifyTwoDirectionR3,
  charPoly,
  checkCongruenceCertificate,
  checkFarkasCertificate,
  checkInverseCertificate,
  checkLpOptimalityCertificate,
  checkPdCertificate,
  checkSchurCertificate,
  composeIsomorphisms,
  congruenceDiagonalize,
  defineExactProbe,
  defineSampledProbe,
  defineTransferProbe,
  det,
  diagnoseBatchNormSmallBatch,
  diagnoseCanonicalMisconception,
  diagnoseDiagonalAdamRotatedRavine,
  diagnoseFp8DelayedScalingAmax,
  diagnoseQuadraticStepSize,
  diagnoseRoPELinearInterpolation,
  diagnoseWithSteelman,
  dim,
  eigenvaluesStrictlyWithin,
  evaluateProbe,
  evaluateSampledIntegrity,
  findFloats,
  iaaftNull,
  identity,
  inertia,
  inverse,
  invertIsomorphism,
  isPositiveDefinite,
  ldlt,
  mat,
  matmul,
  msub,
  permutationNull,
  phaseRandomizedNull,
  q,
  runRegimeTomography,
  schurCohnStable,
  schurComplement,
  signFlipNull,
  spectralRadiusBelow,
  sturmRootCount,
  tamperMatrix,
  tamperScalar,
  ulpNeighbors,
  unchangedBaselineNull,
  uncoupledTwinNull,
  vec,
  veq,
  verifyExactClaim,
  verifyIsomorphism,
  verifyRejectsFakeMaps,
  verifySampledClaim,
} from '../src/backend/aletheia'

import {
  Q as CanonQ,
  q as cq,
  det as cdet,
  eye as ceye,
  isPD as canonIsPD,
  isqrt as canonIsqrt,
  mat as cmat,
  matMul as cmatMul,
  msub as cmsub,
  schurComplement as cSchur,
  sqrtBounds as canonSqrtBounds,
  vec as cvec,
} from '../src/backend/canon/exact'
import {
  E4M3,
  E5M2,
  barbell,
  batchNormChannel,
  cheegerUpperCertificate,
  compareRavine,
  conductance,
  delayedScaling,
  dirichletEnergy,
  edgeOfStabilityExperiment,
  effectiveResistance,
  eliminateFastBlock,
  emaRelaxation,
  gdClosedFormHolds,
  gdStability,
  heavyBallMode,
  kroneckerNewtonCheck,
  layerNorm,
  layerNormCommutes,
  minConductance,
  minibatchNormIdentity,
  muonQuintic,
  nesterovMode,
  newtonOneStep,
  newtonSchulzOrthogonalize,
  nsCubicIdentities,
  nsOrthogonalEquivariance,
  polyakTuning,
  quantizeFp8,
  rmsNorm,
  rmsNormCommutes,
  ropeExtensionReport,
  ropeRelativeLaw,
  rotatedRavineDiagonalGap,
  saddleGd,
  scaleInvariantStep,
  spikeUnderflow,
  stepsExamplesTradeoff,
} from '../src/backend/canon/ml-optimization'
import {
  barrettReduce,
  brierMurphy,
  checkCertAnchors,
  dft4,
  farkasCertificate,
  huffmanLengths,
  konigCertificate,
  leverRule,
  lpDualityCheck,
  montgomeryBoundSweep,
  montgomeryREDC,
  ransBijectionCheck,
  ransStreamRoundTrip,
  softmaxCEHessianFromProbs,
  strassenBlockCheck,
  tomeAttentionAnchor,
  tomographyNullSpace,
  vandermondeGrowth,
  welfordVsNaive,
  winogradF23,
} from '../src/backend/canon/certs'
import { CANON_ISOMORPHISMS, CANON_TYPED_ISOMORPHISMS } from '../src/backend/canon/isomorphisms'
import { CANON_PROBES, CANON_TYPED_PROBES, buildCanonConceptGraph } from '../src/backend/canon'

import { expInterval, iContains, iStrictlyBelow, iWidth, lnInterval, piInterval, q as nq } from '../src/backend/natsci/kernels'
import { opticsCertificates } from '../src/backend/natsci/bayt-al-hikma'
import { physicsCertificates } from '../src/backend/natsci/physics-gravity'
import { chemistryCertificates } from '../src/backend/natsci/chemistry-materials'
import {
  askaPhysicalCertificates,
  balancedCounterFlowExchanger,
  braytonCyclePoint,
  lameThickWallBoreAudit,
  parallelFlowEffectivenessInterval,
  pronyDma,
  zenerDma,
} from '../src/backend/natsci/aska-physical'
import {
  bioVirtualHumanCertificates,
  homeostaticLoopResponse,
  portalVascularKronConductance,
  saturableInfusionSteadyState,
} from '../src/backend/natsci/bio-virtual-human'
import {
  ALL_NATSCI_ISOMORPHISMS,
  ALL_NATSCI_PROBES,
  ISO_ABCD_TO_HEAVY_BALL,
  ISO_VISCOELASTIC_TO_WINDKESSEL,
  ISO_WINDKESSEL_TO_EMA,
  PROBE_ANCHOR_SYMPLECTIC_WAVEGUIDE,
  PROBE_ANCHOR_WINDKESSEL,
  PROBE_EXACT_COUNTERFLOW_CEILING,
  PROBE_EXACT_IBN_SAHL_TIR,
  PROBE_EXACT_LAME_FRACTURE,
  PROBE_EXACT_MIRROR_ABERRATION,
  PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE,
  PROBE_SAMPLED_HALL_PETCH,
  PROBE_SAMPLED_MICHAELIS_MENTEN,
  attachNatSciToGraph,
  buildNatSciConceptGraph,
  runAllNatSciCertificates,
} from '../src/backend/natsci'

import {
  BUILT_IN_FIRST_PRINCIPLES_TREES,
  BUILT_IN_LIMITING_CASE_SUITES,
  COMMON_SI_DIMENSIONS,
  FP_TREE_BAYT_AL_HIKMA_OPTICS,
  FP_TREE_COUNTERFLOW_EXCHANGER,
  FP_TREE_LAME_THICK_VESSEL,
  FP_TREE_MIXED_NASH_EQUILIBRIUM,
  FP_TREE_MUON_OPTIMIZATION,
  FP_TREE_ORBITAL_GRAVITY_CLOCKS,
  certifyDimensionalHomogeneity,
  dDiv,
  dMul,
  dPow,
  dVar,
  drillDownToAxiomGap,
  validateFirstPrinciplesTree,
  verifyLimitingCases,
} from '../src/backend/feynman/first-principles'
import {
  FEYNMAN_ISOMORPHISMS,
  FEYNMAN_ISOMORPHISM_BY_ID,
  FEYNMAN_PROBES,
  ISO_MINIMAX_LP_SADDLE,
  PROBE_BRAESS_PARADOX_EXACT,
  PROBE_DOMINANCE_STAG_HUNT,
  PROBE_ESS_SYLVESTER_EXACT,
  PROBE_MIXED_NASH_EXACT,
  PROBE_SAMPLED_HEDGE_REGRET,
  PROBE_VCG_PROPER_SCORING_EXACT,
  brierTruthfulnessGap,
  buildBraessParadoxWitness,
  computeShapleyValues,
  edumonTacticalEncounterGame,
  evaluateFeynmanTeachBack,
  evaluateJargonLockGate,
  hawkDoveGame,
  logLossTruthfulnessInterval,
  rockPaperScissorsGame,
  solve2x2InteriorMixedNash,
  solveMixedNashSupportEnumeration,
  verifyESS,
  verifyNashEquilibrium,
  verifyShapleyAxioms,
  verifyVCGDominantStrategyTruthfulness,
  zeroSumGameToPrimalDualLP,
} from '../src/backend/feynman'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..')
const PYTHON_VERIFIER = resolve(REPO_ROOT, 'tools/verify-aletheia-backend.py')

// ---------------------------------------------------------------------------
// Pillar 1: Exact Rational Kernel, Two-Direction R3, and Float-Shortcut Refusal
// ---------------------------------------------------------------------------

test('Aletheia Q / BigRational rejects float literals and detects 1-ulp & 1e-18 perturbations', () => {
  assert.equal(BigRational, Q)
  assert.throws(() => Q.of(0.1), /Q_FLOAT_REJECTED/)
  assert.throws(() => Q.frac(1n, 0n), /Q_ZERO_DENOMINATOR/)

  // Exact decimal vs exact IEEE-754 binary64 value of 0.1 differ by 1 / (20 * 2^52)
  const decTenth = Q.parse('0.1')
  const ieeeTenth = Q.fromFloatExact(0.1)
  assert.equal(decTenth.eq(q(1, 10)), true)
  assert.equal(decTenth.eq(ieeeTenth), false)

  const [loUlp, hiUlp] = ulpNeighbors(q(1, 3))
  assert.equal(loUlp.lt(q(1, 3)), true)
  assert.equal(hiUlp.gt(q(1, 3)), true)

  // Congruence inertia & LDL^T positive-definiteness separate 1 + 1e-18, 1, and 1 - 1e-18
  const eps = Q.frac(1n, 10n ** 18n)
  const mPd = mat([
    [1, 1],
    [1, Q.ONE.add(eps)],
  ])
  const mSing = mat([
    [1, 1],
    [1, 1],
  ])
  const mIndef = mat([
    [1, 1],
    [1, Q.ONE.sub(eps)],
  ])
  assert.deepEqual(inertia(mPd), { positive: 2, zero: 0, negative: 0 })
  assert.deepEqual(inertia(mSing), { positive: 1, zero: 1, negative: 0 })
  assert.deepEqual(inertia(mIndef), { positive: 1, zero: 0, negative: 1 })
  assert.equal(isPositiveDefinite(mPd), true)
  assert.equal(isPositiveDefinite(mSing), false)
  assert.equal(isPositiveDefinite(mIndef), false)

  const ldlCert = ldlt(mPd)
  assert.ok(ldlCert)
  assert.equal(checkPdCertificate(mPd, ldlCert), true)
  // Off-by-1-ulp tamper on D[1] must fail exact LDL^T verification
  const [d1Lo] = ulpNeighbors(ldlCert.d[1])
  assert.equal(checkPdCertificate(mPd, { l: ldlCert.l, d: [ldlCert.d[0], d1Lo] }), false)

  // Zero-diagonal hyperbolic matrix [[0, 1], [1, 0]] handled without floats via 2x2 congruence
  const hyp = mat([
    [0, 1],
    [1, 0],
  ])
  assert.equal(ldlt(hyp), null)
  const cong = congruenceDiagonalize(hyp)
  assert.equal(checkCongruenceCertificate(hyp, cong), true)
  assert.deepEqual(inertia(hyp), { positive: 1, zero: 0, negative: 1 })

  // Schur complement & Haynsworth inertia additivity + Schur-Cohn unit-disk sharpness
  const blockM = mat([
    [4, 1, 2],
    [1, 3, -1],
    [2, -1, 5],
  ])
  const sComp = schurComplement(blockM, 2)
  assert.equal(checkSchurCertificate(blockM, 2, sComp), true)
  for (const bad of tamperMatrix(sComp, 'S')) {
    assert.equal(checkSchurCertificate(blockM, 2, bad.witness), false, `leaked tamper ${bad.label}`)
  }

  // Polynomial with one root inside (1/4) and one outside (2) has |a0| = 1/2 < |a2| = 1 on step 1,
  // yet Schur-Cohn catches instability on step 2.
  assert.equal(schurCohnStable([q(1, 2), q(-9, 4), q(1)]), false)
  assert.equal(spectralRadiusBelow(mat([[q(999_999, 1_000_000), 1], [0, q(999_999, 1_000_000)]]), 1), true)
  assert.equal(spectralRadiusBelow(mat([[1, 1], [0, 1]]), 1), false)
  assert.equal(eigenvaluesStrictlyWithin(mPd, 0, 3), true)
  assert.equal(charPoly(hyp).length, 3)

  // Multiple-root Sturm theorem endpoint regression check: p(x) = x^2 (x - 2)
  const multPoly = [q(0), q(0), q(-2), q(1)]
  assert.equal(sturmRootCount(multPoly, 0, 1), 0)
  assert.equal(sturmRootCount(multPoly, -1, 0), 1)
  assert.equal(sturmRootCount(multPoly, -1, 2), 2)
  assert.throws(() => sturmRootCount(multPoly, 2, -1), /STURM_INVERTED_INTERVAL/)

  // Buckingham-Pi dimensional nullspace for pendulum [T_p, L, g, m] has rank 1: T_p^2 * g / L
  const piBasis = buckinghamPi([dim({ T: 1 }), dim({ L: 1 }), dim({ L: 1, T: -2 }), dim({ M: 1 })])
  assert.equal(piBasis.length, 1)
  assert.equal(piBasis[0][3].isZero(), true) // mass drops out identically
})

test('ExactOracle & two-direction R3 refuse floats, empty/noop/leaky controls, and partial sampled PASS', () => {
  const oracle = new ExactOracle()
  const aMat = mat([
    [3, 2],
    [1, 1],
  ])
  const aInv = inverse(aMat)!

  // 1. Valid exact inverse certificate with 1-ulp + epsilon matrix tampers -> VERIFIED
  const good = oracle.verify({
    id: 'adv.inv.good',
    statement: 'Exact 2x2 inverse over Q',
    witness: aInv,
    check: (w) => checkInverseCertificate(aMat, w),
    negativeControls: (w) => tamperMatrix(w, 'Ainv'),
  })
  assert.equal(good.verdict, 'VERIFIED')
  assert.equal(good.passed, true)
  assert.ok(good.controls.total >= 8)
  assert.equal(good.controls.leaked.length, 0)

  // 2. Float smuggled inside an exact witness -> REFUSED
  const floatSmuggled = oracle.verify({
    id: 'adv.float.smuggle',
    statement: 'Smuggled JS float witness',
    witness: { approx: 0.3333333333333333 },
    check: (w) => Math.abs(w.approx - 1 / 3) < 1e-12,
    negativeControls: [{ label: 'off', witness: { approx: 0.5 } }],
  })
  assert.equal(floatSmuggled.verdict, 'REFUSED')
  assert.ok(floatSmuggled.reasons.includes('EXACT_FLOAT_REJECTED'))

  // 3. Missing negative controls -> REFUSED
  const noControls = verifyExactClaim({
    id: 'adv.no.controls',
    statement: 'Missing R3 controls',
    witness: q(1, 2),
    check: (x) => x.eq(q(1, 2)),
    negativeControls: [],
  })
  assert.equal(noControls.verdict, 'REFUSED')
  assert.ok(noControls.reasons.includes('R3_NO_NEGATIVE_CONTROLS'))

  // 4. Duplicate case-insensitive control label & no-op control -> REFUSED
  const noopAndDup = verifyExactClaim({
    id: 'adv.noop.dup',
    statement: 'Duplicate label and noop witness',
    witness: q(2, 4),
    check: (x) => x.eq(q(1, 2)),
    negativeControls: [
      { label: 'TamperA', witness: q(1, 2) },
      { label: 'tampera', witness: q(3, 4) },
    ],
  })
  assert.equal(noopAndDup.verdict, 'REFUSED')
  assert.ok(noopAndDup.reasons.some((r) => r.startsWith('R3_NOOP_CONTROL')))
  assert.ok(noopAndDup.reasons.some((r) => r.startsWith('R3_DUPLICATE_LABEL')))

  // 5. Leaky float-tolerance gate accepts 1-ulp neighbor -> REFUSED (R3_CONTROL_LEAKED)
  const leakyToleranceGate = verifyExactClaim({
    id: 'adv.leaky.tol',
    statement: 'Broken 1e-12 float tolerance masquerading as exact',
    witness: q(1, 3),
    check: (x) => Math.abs(x.toNumber() - 1 / 3) < 1e-12,
    negativeControls: (x) => tamperScalar(x, 'third'),
  })
  assert.equal(leakyToleranceGate.verdict, 'REFUSED')
  assert.ok(leakyToleranceGate.reasons.includes('R3_CONTROL_LEAKED'))
  assert.ok(leakyToleranceGate.controls.leaked.some((l) => l.includes('ulp')))

  // 6. Explicit Two-Direction R3 on Farkas & LP strong duality certificates
  const fkA = mat([
    [1, 1],
    [-1, -1],
  ])
  const fkB = vec([1, -2])
  const r3 = certifyTwoDirectionR3<readonly Q[]>(
    (y) => checkFarkasCertificate('inequality', fkA, fkB, y),
    vec([1, 1]),
    vec([1, 0]),
    tamperScalar(q(1), 'y0').map((c) => ({ label: `dir1_${c.label}`, witness: [c.witness, q(1)] })),
    [
      { label: 'dir2_zero_vec', witness: vec([0, 0]) },
      { label: 'dir2_neg_entry', witness: vec([-1, -1]) },
      { label: 'dir2_unbalanced', witness: vec([2, 1]) },
    ],
  )
  assert.equal(r3.passed, true)
  assert.equal(r3.dir1Failures.length, 0)
  assert.equal(r3.dir2Failures.length, 0)

  const lpOk = checkLpOptimalityCertificate(
    { a: mat([[1, 1], [2, 1]]), b: vec([4, 6]), c: vec([3, 2]) },
    vec([2, 2]),
    vec([1, 1]),
  )
  const lpSubopt = checkLpOptimalityCertificate(
    { a: mat([[1, 1], [2, 1]]), b: vec([4, 6]), c: vec([3, 2]) },
    vec([2, 2]),
    vec([1, Q.ONE.add(Q.frac(1n, 10n ** 15n))]),
  )
  assert.equal(lpOk, true)
  assert.equal(lpSubopt, false)

  // 7. defineExactProbe enforces float rejection + must-fail controls + diagnosis hook
  const exactProbe = defineExactProbe<Q>({
    id: 'probe.adv.exact-wall',
    title: 'Exact GD optimal step size',
    prompt: 'Submit exact optimal step eta* = 2/(mu+L) for mu=1, L=100',
    targetNodeIds: ['inv.condition-number'],
    lens: 'computational-ml',
    complexityTier: 4,
    mustFailControls: tamperScalar(q(2, 101), 'eta').map((c) => c.witness),
    check: (eta) => eta.eq(q(2, 101)),
    diagnose: (eta) => diagnoseQuadraticStepSize({ eigenvalues: [1, 100], eta }) ?? undefined,
  })
  assert.equal(evaluateProbe(exactProbe, q(2, 101)).verdict, 'VERIFIED')
  assert.equal(evaluateProbe(exactProbe, ulpNeighbors(q(2, 101))[0]).passed, false)
  const overWallEval = evaluateProbe(exactProbe, q(21, 1000))
  assert.equal(overWallEval.passed, false)
  assert.ok(overWallEval.diagnosis)
  assert.equal(overWallEval.diagnosis.classification, 'regime_boundary_violation')

  // 8. Sampled partial coverage with 0 hits MUST be NOT_SHOWN, never PASS (Aletheia v2.0 R5)
  assert.equal(evaluateSampledIntegrity(8, 10, 0).verdict, 'NOT_SHOWN')
  assert.equal(evaluateSampledIntegrity(10, 10, 0).verdict, 'PASS')
  assert.equal(evaluateSampledIntegrity(8, 10, 1).verdict, 'FAIL')
})

// ---------------------------------------------------------------------------
// Pillar 2: Canon ML Optimization, Certificates, NatSci Intervals & First Principles
// ---------------------------------------------------------------------------

test('Canon exact kernel, ML optimization theorems, and all 34 spine anchors hold without float shortcuts', () => {
  // Large-BigInt isqrt regression test (>1024 bits and precision-loss bit patterns)
  for (const bigN of [1n << 1024n, (1n << 1024n) - 1n, (1n << 200n) + (1n << 150n), 999999999999999999999999n]) {
    const r = canonIsqrt(bigN)
    assert.equal(r * r <= bigN, true)
    assert.equal((r + 1n) * (r + 1n) > bigN, true)
  }
  const canonHalf = cq(1, 2)
  assert.equal(canonHalf.numerator, 1n)
  assert.equal(canonHalf.denominator, 2n)
  assert.equal(findFloats(canonHalf).length, 0)

  // 1. Quadratic GD stability wall 0 < eta < 2 / lambda_max with +-1e-12 boundary probes
  const wall = cq(2, 100)
  const delta = CanonQ.of(1n, 10n ** 12n)
  const belowWall = gdStability([1, 37, 100], wall.sub(delta))
  const onWall = gdStability([1, 37, 100], wall)
  const aboveWall = gdStability([1, 37, 100], wall.add(delta))
  assert.equal(belowWall.stable, true)
  assert.equal(onWall.stable, false)
  assert.equal(onWall.marginal, true)
  assert.equal(aboveWall.stable, false)
  assert.equal(belowWall.optimalRate.eq(cq(99, 101)), true)

  const hRot = cmat([
    [cq(101, 2), cq(99, 2)],
    [cq(99, 2), cq(101, 2)],
  ])
  assert.equal(gdClosedFormHolds(hRot, [3, -1], cq(2, 101), 12), true)

  // 2. Heavy-Ball & Nesterov spectral radii on kappa = 100
  const polyak = polyakTuning(1, 10, 17)
  assert.equal(polyak.allModesUnderdamped, true)
  assert.equal(polyak.momentumBeatsGd, true)
  assert.equal(polyak.rhoSquared.eq(cq(81, 121)), true) // (9/11)^2
  assert.equal(heavyBallMode(150, polyak.eta, polyak.beta).stable, false) // breakdown past assumed L=100
  const nesSlow = nesterovMode(1, cq(1, 100), cq(9, 11))
  assert.equal(nesSlow.stable, true)
  assert.equal(nesSlow.discriminant.isZero(), true) // repeated root at 9/10

  // 3. Diagonal Adam obstruction on 45-degree rotated ravine vs Newton, Schur, and Kronecker Shampoo
  for (const [d1, d2] of [
    [1, 1],
    [1, 100],
    [7, 3],
    [cq(1, 5), cq(9, 2)],
  ] as const) {
    const gap = rotatedRavineDiagonalGap(cq(101, 2), cq(99, 2), d1, d2)
    assert.equal(gap.identityHolds, true)
    assert.equal(gap.neverImproves, true)
  }
  assert.equal(newtonOneStep(hRot, [5, -3]).atMinimum, true)

  const block3 = cmat([
    [5, 1, 2],
    [1, 4, -1],
    [2, -1, 8],
  ])
  const elim = eliminateFastBlock(block3, 2, [3, -2])
  assert.equal(elim.agrees && elim.stationary && elim.determinantSplits, true)
  assert.equal(cdet(block3).eq(cdet(block3.slice(0, 2).map((r) => r.slice(0, 2))).mul(cdet(cSchur(block3, 2)))), true)
  assert.equal(canonIsPD(block3), true)

  const kronRes = kroneckerNewtonCheck(
    cmat([
      [3, 1],
      [1, 2],
    ]),
    cmat([
      [4, -1],
      [-1, 2],
    ]),
    cmat([
      [2, -3],
      [1, 4],
    ]),
  )
  assert.equal(kronRes.vecIdentity && kronRes.kroneckerStepZero, true)
  assert.equal(kronRes.diagonalStepZero, false) // diagonal fails on coupled Kronecker factors

  // 4. Newton-Schulz orthogonalization (Muon) & orthogonal equivariance
  for (const s of [cq(1, 5), cq(1, 2), cq(1), cq(7, 5)]) {
    const id = nsCubicIdentities(s)
    assert.equal(id.increaseIdentity && id.gapIdentity, true)
  }
  assert.equal(muonQuintic(1).eq(CanonQ.dec('0.701')), true)
  const nsMat = newtonSchulzOrthogonalize(
    cmat([
      [3, 1],
      [1, 2],
    ]),
    5,
  )
  assert.equal(nsMat.monotone, true)
  assert.equal(nsMat.defects[nsMat.defects.length - 1].lt(cq(1, 100_000)), true)
  const rot345 = cmat([
    [cq(3, 5), cq(-4, 5)],
    [cq(4, 5), cq(3, 5)],
  ])
  assert.equal(nsOrthogonalEquivariance(cmat([[2, 1], [0, 3]]), rot345, ceye(2)), true)
  assert.equal(canonSqrtBounds(cq(9, 16)).lo.eq(cq(3, 4)), true)

  // 5. Gradient noise scale, saddle manifold, normalization geometry, FP8, RoPE/YaRN, Cheeger
  const mb = minibatchNormIdentity(
    [
      [1, 3],
      [5, -1],
      [3, 4],
    ],
    2,
  )
  assert.equal(mb.holds, true)
  assert.equal(stepsExamplesTradeoff(100, 800, 16).hyperbola.eq(1), true)
  assert.equal(saddleGd(cq(1, 4), 4, 0, 10).trapped, true)
  assert.equal(saddleGd(cq(1, 4), 4, cq(1, 100), 10).closedForm, true)

  // BatchNorm B=1 total collapse vs LayerNorm/RMSNorm scale & orthogonal equivariance
  assert.equal(batchNormChannel([7]).invScaleSquared, null)
  assert.equal(rmsNormCommutes(rot345, [1, 3]), true)
  const lnRot = layerNormCommutes(rot345, [1, 3])
  assert.equal(lnRot.preservesOnesLine, false)
  assert.equal(lnRot.commutes, false) // generic 2D rotation breaks LayerNorm because it moves the 1-line!
  assert.equal(layerNorm([2, 6, 10]).squaredOutputs?.[2].eq(layerNorm([6, 18, 30]).squaredOutputs![2]), true)
  assert.equal(rmsNorm([2, 4]).squaredOutputs?.[0].eq(rmsNorm([10, 20]).squaredOutputs![0]), true)

  const si = scaleInvariantStep(cmat([[4, 1], [1, 2]]), [1, 2], cq(1, 4), 5)
  assert.equal(si.orthogonal && si.inverseScaling && si.pythagoras, true)
  assert.equal(si.normGrowth.gt(0), true)

  // FP8 E4M3/E5M2 OCP round-to-nearest-even overflow boundaries & delayed scaling amax guard
  // E4M3 max=448 (next unreserved grid point would be 480, midpoint 464 ties to even 448; 465 overflows to NaN)
  assert.deepEqual(quantizeFp8(464, E4M3, false), { kind: 'finite', value: cq(448) })
  assert.deepEqual(quantizeFp8(465, E4M3, false), { kind: 'NaN' })
  assert.deepEqual(quantizeFp8(61440, E5M2, false), { kind: 'Inf', sign: 1 })
  const ds = delayedScaling([10, 10, 25, 10], 4, 1, E4M3)
  assert.equal(ds[1].guardHolds && !ds[1].saturated, true)
  assert.equal(ds[2].guardHolds, false)
  assert.equal(ds[2].saturated, true) // 25 > 2^1 * 10 saturates

  // RoPE & YaRN context extension
  const blindRope = ropeExtensionReport('blind')
  const linearPiRope = ropeExtensionReport('linear-pi')
  const yarnRope = ropeExtensionReport('yarn')
  assert.equal(blindRope.fastestSeparation.eq(1) && blindRope.slowPairFinalAngle.gt(blindRope.slowPairTrainAngle), true)
  assert.equal(linearPiRope.fastestSeparation.eq(cq(1, 32)) && linearPiRope.fastPairsPreserved === 0, true)
  assert.equal(
    yarnRope.fastestSeparation.eq(1) &&
      yarnRope.fastPairsPreserved === yarnRope.fastPairs &&
      yarnRope.slowPairFinalAngle.eq(yarnRope.slowPairTrainAngle),
    true,
  )
  const relRope = ropeRelativeLaw(cq(1, 3), { re: cq(2), im: cq(-1) }, { re: cq(1), im: cq(4) }, 5, 2)
  assert.equal(relRope.holds && relRope.normPreserved && relRope.unit, true)

  // Graph Laplacian Kron effective resistance, Cheeger upper bound, and EMA relaxation
  const pathEdges: [number, number, number][] = [
    [0, 1, 2],
    [1, 2, 3],
  ]
  assert.equal(dirichletEnergy(3, pathEdges, [5, 2, -1]).holds, true)
  assert.equal(effectiveResistance(3, pathEdges, 0, 2).eq(cq(5, 6)), true) // 1/2 + 1/3 = 5/6
  const bb = barbell(3)
  const minPhi = minConductance(6, bb)
  assert.equal(minPhi.phi.eq(cq(1, 7)), true)
  assert.equal(conductance(6, bb, [0, 1, 2]).eq(cq(1, 7)), true)
  assert.equal(cheegerUpperCertificate(6, bb, minPhi.set).upperHolds, true)
  assert.equal(emaRelaxation(cq(3, 4), 10, 2, 8).geometric, true)

  // All 34 Spine 2-5 exact anchors + targeted adversarial negative controls
  const anchors = checkCertAnchors()
  assert.equal(anchors.length, 34)
  for (const a of anchors) {
    assert.equal(a.holds, true, `Canon anchor failed: ${a.id} (${a.detail})`)
  }
  assert.equal(montgomeryREDC(7n, 14n, 4).invertible, false)
  assert.equal(montgomeryBoundSweep(15n, 4).holds, true)
  assert.equal(barrettReduce(998244352n * 998244346n, 998244353n, 2n, 30, true).corrections, 2)
  assert.equal(welfordVsNaive([1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16]).welfordError.isZero(), true)
  assert.equal(
    brierMurphy([
      { report: [cq(3, 4), cq(1, 4)], counts: [5, 3] },
      { report: [cq(3, 4), cq(1, 4)], counts: [7, 1] },
    ]).res.isZero(),
    true,
  )
  assert.equal(softmaxCEHessianFromProbs([cq(1, 2), cq(1, 4), cq(1, 4)]).holds, true)
  assert.equal(huffmanLengths([8, 4, 2, 1, 1]).holds, true)
  assert.throws(() => ransBijectionCheck([3, 3, 3], 8, 32), /sum to M/)
  assert.equal(ransStreamRoundTrip([0, 1, 2, 0, 1, 0, 2], [5, 7, 4], 16).holds, true)
  assert.equal(dft4([cq(3), cq(-1), cq(2), cq(5)]).holds, true)
  assert.equal(tomographyNullSpace().holds, true)
  assert.equal(vandermondeGrowth(4, 8).holds, true)
  assert.equal(winogradF23(cvec([3, -2, 5, 1]), cvec([2, 1, -1])).holds, true)
  assert.equal(
    strassenBlockCheck(
      cmat([
        [1, 2, -1, 0],
        [3, 1, 2, 1],
        [0, -1, 4, 2],
        [2, 3, 1, -2],
      ]),
      cmat([
        [2, -1, 0, 3],
        [1, 4, -2, 1],
        [3, 0, 1, -1],
        [-1, 2, 3, 2],
      ]),
    ).holds,
    true,
  )
  assert.equal(farkasCertificate(cmat([[1, 1], [-1, -1]]), cvec([1, -2]), cvec([1, 0])).holds, false)
  assert.equal(lpDualityCheck(cvec([3, 2]), cmat([[1, 1], [2, 1]]), cvec([4, 6]), cvec([2, 2]), cvec([1, 1])).holds, true)
  assert.equal(leverRule(cq(1, 10), cq(9, 10), cq(3, 10)).wA.eq(cq(3, 4)), true)
  assert.equal(konigCertificate([[0, 1], [1, 2], [2]]).holds, true)
  assert.equal(tomeAttentionAnchor().holds, true)

  // AnchorOracle exact parity on quadratic GD trajectory vs 1-ulp drifted trajectory
  const anchorOracle = new AnchorOracle()
  const refStep = (v: readonly Q[]) => [v[0].mul(q(3, 4)), v[1].mul(q(1, 2))]
  const passAnchor = anchorOracle.verify({
    id: 'anchor.gd.exact',
    statement: 'Exact modal decay stepper parity',
    initial: vec([4, 8]),
    steps: 6,
    reference: refStep,
    predicted: refStep,
    distance: (a, b) => Q.max(a[0].sub(b[0]).abs(), a[1].sub(b[1]).abs()),
    tolerance: Q.ZERO,
  })
  assert.equal(passAnchor.verdict, 'VERIFIED')

  const badTraj: Q[][] = [vec([4, 8])]
  for (let t = 1; t <= 6; t++) {
    const nxt = refStep(badTraj[t - 1])
    badTraj.push(t === 4 ? [ulpNeighbors(nxt[0])[1], nxt[1]] : nxt)
  }
  const failAnchor = anchorOracle.verify({
    id: 'anchor.gd.ulp-drift',
    statement: '1-ulp drift at step 4 rejected under zero-tolerance exact anchor',
    initial: vec([4, 8]),
    steps: 6,
    reference: refStep,
    predicted: badTraj,
    distance: (a, b) => Q.max(a[0].sub(b[0]).abs(), a[1].sub(b[1]).abs()),
    tolerance: Q.ZERO,
  })
  assert.equal(failAnchor.verdict, 'FALSIFIED')
  assert.equal(failAnchor.firstDivergenceStep, 4)
})

test('NatSci rational intervals & exact certificates + Feynman first-principles verifiers hold', () => {
  // Rational transcendental enclosures: pi, exp(-2), ln(2)
  const pi = piInterval()
  assert.equal(pi.lo.gt(q(333, 106)) && pi.hi.lt(q(355, 113)), true)
  assert.equal(iWidth(pi).lt(Q.frac(1n, 10n ** 30n)), true)
  const eNeg2 = expInterval(-2)
  assert.equal(iStrictlyBelow(eNeg2, q(1, 7)), true) // e^-2 ~ 0.1353 < 1/7 ~ 0.1428
  assert.equal(iContains(lnInterval(1), 0), true)

  for (const c of [...opticsCertificates(), ...physicsCertificates()]) {
    assert.equal(c.holds, true, `NatSci certificate failed: ${c.id} (${c.claim})`)
  }

  // First-Principles DAG validation + negative control (cycle / non-irreducible root)
  for (const tree of [
    FP_TREE_MUON_OPTIMIZATION,
    FP_TREE_ORBITAL_GRAVITY_CLOCKS,
    FP_TREE_BAYT_AL_HIKMA_OPTICS,
    FP_TREE_COUNTERFLOW_EXCHANGER,
    FP_TREE_LAME_THICK_VESSEL,
  ]) {
    const rep = validateFirstPrinciplesTree(tree)
    assert.equal(rep.valid, true, `Tree ${tree.id} invalid: ${rep.errors.join('; ')}`)
  }
  const brokenTree = validateFirstPrinciplesTree({
    ...FP_TREE_LAME_THICK_VESSEL,
    steps: FP_TREE_LAME_THICK_VESSEL.steps.map((s, idx) =>
      idx === 0 ? { ...s, kind: 'derived_lemma', parentStepIds: [] } : s,
    ),
  })
  assert.equal(brokenTree.valid, false)

  // Exact dimensional homogeneity through ExactOracle with must-fail memorized formulas
  const pendulumCert = certifyDimensionalHomogeneity(
    'fp.dim.pendulum-period',
    'Pendulum period T ~ sqrt(L / g)',
    dVar('T'),
    dPow(dDiv(dVar('L'), dVar('g')), '1/2'),
    { T: COMMON_SI_DIMENSIONS.time, L: COMMON_SI_DIMENSIONS.length, g: COMMON_SI_DIMENSIONS.acceleration },
    [
      { label: 'memorized_sqrt_L_times_g', rhs: dPow(dMul(dVar('L'), dVar('g')), '1/2') },
      { label: 'inverted_sqrt_g_over_L', rhs: dPow(dDiv(dVar('g'), dVar('L')), '1/2') },
    ],
  )
  assert.equal(pendulumCert.verdict, 'VERIFIED')

  // Extreme limiting-case falsification catches every broken formula
  const cfSuite = BUILT_IN_LIMITING_CASE_SUITES.balancedCounterflowEffectiveness
  assert.equal(verifyLimitingCases('cf.true', cfSuite.trueFormula, cfSuite.cases).allPassed, true)
  assert.equal(verifyLimitingCases('cf.broken', cfSuite.brokenParallelCeilingFormula, cfSuite.cases).allPassed, false)

  const gdSuite = BUILT_IN_LIMITING_CASE_SUITES.quadraticGdOptimalContraction
  assert.equal(verifyLimitingCases('gd.true', gdSuite.trueFormula, gdSuite.cases).allPassed, true)
  assert.equal(verifyLimitingCases('gd.broken', gdSuite.brokenMemorizedFormula, gdSuite.cases).allPassed, false)

  const lameSuite = BUILT_IN_LIMITING_CASE_SUITES.lameInnerHoopStressNormalized
  assert.equal(verifyLimitingCases('lame.true', lameSuite.trueFormula, lameSuite.cases).allPassed, true)
  assert.equal(verifyLimitingCases('lame.broken', lameSuite.brokenThinWallFormula, lameSuite.cases).allPassed, false)

  // Axiom-gap drilldown isolates deepest unmastered root axioms
  const emptyLearner = {
    version: 1,
    schemaVersion: '1.0.0',
    learnerId: 'learner.adv',
    asOf: '2026-12-12',
    nodes: {},
    completedActivityCounts: {},
    passedProbeIds: [],
    verifiedIsomorphismIds: [],
    unlockedSynthesisIds: [],
    misconceptionLog: [],
  }
  const gap = drillDownToAxiomGap(FP_TREE_MUON_OPTIMIZATION, emptyLearner)
  assert.equal(gap.targetMastered, false)
  assert.equal(gap.deepestUnmasteredAxioms.length, 2)
  assert.ok(gap.deepestUnmasteredAxioms.every((a) => a.parentStepIds.length === 0))
  assert.ok(gap.recommendedEntryPortalId)
})

// ---------------------------------------------------------------------------
// Pillar 3: Gate 5 ExecutableIsomorphism Intertwining, Fake-Map Refusal & Breakdown
// ---------------------------------------------------------------------------

test('Every Canon ExecutableIsomorphism commutes over multi-step horizons, rejects fake maps, and breaks outside validRegime', () => {
  assert.equal(CANON_ISOMORPHISMS.length, 12)

  for (const iso of CANON_ISOMORPHISMS) {
    // Generic constant-collapse fake map MUST fail non-degeneracy / intertwining
    const constTarget = iso.mapForward(iso.testStates[0])
    const rep = verifyIsomorphism(iso, {
      horizon: 4,
      fakeMaps: [() => constTarget],
    })
    assert.equal(rep.passed, true, `Isomorphism ${iso.id} failed: ${rep.failures.join(', ')}`)
    assert.equal(rep.verdict, 'VERIFIED')
    assert.equal(rep.floatClean, true)
    assert.equal(rep.nonDegenerateImage, true)
    assert.equal(rep.breakdownConfirmed, true)
    assert.equal(rep.fakeMapsRejected, true)
    if (iso.mapInverse && iso.equalsA) {
      assert.equal(rep.inversePassed, true)
      const invIso = invertIsomorphism(iso)
      const invRep = verifyIsomorphism(invIso, { horizon: 3 })
      assert.equal(invRep.passed, true, `Inverse isomorphism ${invIso.id} failed: ${invRep.failures.join(', ')}`)
    }
  }

  // Seeded extra rational test ensembles + domain-specific non-homomorphic fake maps
  const rng = new SplitMix64(0xa1e74e1an)
  const extraOsc = Array.from({ length: 12 }, () => ({
    x: [CanonQ.of(rng.nextInt(19) - 9, rng.nextInt(5) + 1), CanonQ.of(rng.nextInt(19) - 9, rng.nextInt(5) + 1)],
    v: [CanonQ.of(rng.nextInt(19) - 9, rng.nextInt(5) + 1), CanonQ.of(rng.nextInt(19) - 9, rng.nextInt(5) + 1)],
  }))
  const hbRep = verifyRejectsFakeMaps(
    CANON_TYPED_ISOMORPHISMS.symplecticOscillatorToHeavyBall,
    [
      // Wrong step-size scaling (forgetting factor h = 1/2 in xPrev = x - h*v)
      (s) => ({ x: s.x, xPrev: [s.x[0].sub(s.v[0]), s.x[1].sub(s.v[1])] }),
      // Sign-flipped velocity coupling (xPrev = x + h*v)
      (s) => ({ x: s.x, xPrev: [s.x[0].add(s.v[0].div(2)), s.x[1].add(s.v[1].div(2))] }),
      // Nonlinear quadratic distortion
      (s) => ({ x: [s.x[0].pow(2), s.x[1]], xPrev: s.x }),
    ],
    extraOsc,
  )
  assert.equal(hbRep.passed, true)
  assert.equal(hbRep.statesTested, 3 + 12)
  assert.equal(hbRep.fakeMapsRejected, true)

  // Categorical composition of A -> B and B -> A yields a verified endomorphism on A
  const roundTripIso = composeIsomorphisms(
    CANON_TYPED_ISOMORPHISMS.thermalCoolingToEma,
    invertIsomorphism(CANON_TYPED_ISOMORPHISMS.thermalCoolingToEma),
  )
  assert.equal(verifyIsomorphism(roundTripIso, { horizon: 3 }).passed, true)

  // Cross-lens transfer probe backed by symplectic <-> heavy-ball isomorphism
  const transferProbe = defineTransferProbe<
    { predictedX: readonly [CanonQ, CanonQ] },
    { x: CanonQ[]; v: CanonQ[] },
    { x: CanonQ[]; xPrev: CanonQ[] }
  >({
    id: 'probe.adv.transfer.osc-to-hb',
    title: 'Predict Heavy-Ball step from Hooke oscillator state',
    prompt: 'Map oscillator (x=[2,-1], v=[0,0]) through one damped symplectic / Heavy-Ball step',
    targetNodeIds: ['inv.symplectic-2x2-step'],
    lens: 'physical-natural',
    targetLens: 'computational-ml',
    complexityTier: 4,
    isomorphism: CANON_TYPED_ISOMORPHISMS.symplecticOscillatorToHeavyBall,
    mustFailControls: [{ predictedX: [cq(2), cq(-1)] as const }],
    checkTransfer: (sub, iso) => {
      const stepped = iso.phiB(iso.mapForward({ x: [cq(2), cq(-1)], v: [cq(0), cq(0)] }))
      return stepped.x[0].eq(sub.predictedX[0]) && stepped.x[1].eq(sub.predictedX[1])
    },
  })
  const expectedStepped = CANON_TYPED_ISOMORPHISMS.symplecticOscillatorToHeavyBall.phiB(
    CANON_TYPED_ISOMORPHISMS.symplecticOscillatorToHeavyBall.mapForward({ x: [cq(2), cq(-1)], v: [cq(0), cq(0)] }),
  )
  assert.equal(
    evaluateProbe(transferProbe, { predictedX: [expectedStepped.x[0], expectedStepped.x[1]] as const }).verdict,
    'VERIFIED',
  )
  assert.equal(evaluateProbe(transferProbe, { predictedX: [cq(0), cq(0)] as const }).verdict, 'FALSIFIED')
})

// ---------------------------------------------------------------------------
// Pillar 4: SampledOracle Matched Adversarial Nulls & Null-Noise Rejection
// ---------------------------------------------------------------------------

test('SampledOracle verifies genuine coupled stochastic signals and rejects uncoupled null noise', () => {
  const sampledOracle = new SampledOracle()

  type Pair = { x: number; y: number }
  const sampleCoupled = (rng: SplitMix64, n: number): Pair[] =>
    Array.from({ length: n }, () => {
      const x = rng.nextNormal()
      return { x, y: 0.85 * x + 0.25 * rng.nextNormal() }
    })
  const samplePureNoise = (rng: SplitMix64, n: number): Pair[] =>
    Array.from({ length: n }, () => ({ x: rng.nextNormal(), y: rng.nextNormal() }))

  const fitSlope = (train: readonly Pair[]): number => {
    const num = train.reduce((s, p) => s + p.x * p.y, 0)
    const den = train.reduce((s, p) => s + p.x * p.x, 0)
    return den === 0 ? 0 : num / den
  }
  const heldOutScore = (held: readonly Pair[], beta: number): number =>
    -held.reduce((s, p) => s + (p.y - beta * p.x) ** 2, 0) / held.length +
    held.reduce((s, p) => s + p.y * p.y, 0) / held.length

  const nulls = [
    permutationNull<Pair, number>('perm-y', (p) => p.y, (p, y) => ({ x: p.x, y })),
    uncoupledTwinNull<Pair>('uncoupled-twin', samplePureNoise),
    signFlipNull<Pair>('sign-flip-y', (p) => ({ x: p.x, y: -p.y })),
    unchangedBaselineNull<Pair>('zero-x-baseline', (p) => ({ x: 0, y: p.y })),
  ]

  // 1. Positive control: coupled linear dynamical observations beat all 4 matched nulls on primary + replay seeds
  const pos = sampledOracle.verify({
    id: 'sampled.adv.coupled-signal',
    statement: 'Held-out variance reduction beats permutation, uncoupled-twin, sign-flip, and baseline nulls',
    seeds: [101, 202, 303],
    sample: sampleCoupled,
    sampleSize: 90,
    heldOutFraction: '1/3',
    fit: (tr) => fitSlope(tr),
    statistic: heldOutScore,
    nulls,
    nullDraws: 39,
    alpha: '1/20',
    minMargin: 0.2,
  })
  assert.equal(pos.verdict, 'VERIFIED')
  assert.equal(pos.runs.length, 3)
  assert.ok(pos.runs.every((r) => r.trainSize === 60 && r.heldOutSize === 30 && r.passed))

  // 2. Negative control: pure uncoupled Gaussian noise MUST fail against matched nulls
  const noiseRes = sampledOracle.verify({
    id: 'sampled.adv.pure-noise',
    statement: 'Uncoupled Gaussian noise must be falsified against matched nulls',
    seeds: [101, 202],
    sample: samplePureNoise,
    sampleSize: 90,
    heldOutFraction: '1/3',
    fit: (tr) => fitSlope(tr),
    statistic: heldOutScore,
    nulls,
    nullDraws: 39,
    alpha: '1/20',
    minMargin: 0.2,
  })
  assert.equal(noiseRes.passed, false)
  assert.equal(noiseRes.verdict, 'FALSIFIED')

  // 3. Time-series spectral nulls (phase-randomized & IAAFT) reject white noise and verify nonlinear coupling
  const arNulls = [
    phaseRandomizedNull<number>('phase-rand', (s) => [...s], (s) => s),
    iaaftNull<number>('iaaft', (s) => [...s], (s) => s, 10),
  ]
  const whiteNoiseTs = verifySampledClaim({
    id: 'sampled.adv.timeseries-noise',
    statement: 'IID noise skewness cannot beat IAAFT or phase-randomized surrogates',
    seeds: [11, 22],
    sample: (rng, n) => Array.from({ length: n }, () => rng.nextNormal()),
    sampleSize: 48,
    heldOutFraction: '1/2',
    fit: () => null,
    statistic: (held) => held.reduce((s, x) => s + x ** 3, 0) / held.length,
    nulls: arNulls,
    nullDraws: 19,
    alpha: '1/10',
    minMargin: 0.25,
  })
  assert.equal(whiteNoiseTs.passed, false)

  // 4. Protocol refusals: single seed (no unseen replay), empty nulls, or insufficient null draws
  assert.ok(
    verifySampledClaim({
      id: 'sampled.refuse.one-seed',
      statement: 'Missing replay seed',
      seeds: [1],
      sample: sampleCoupled,
      sampleSize: 30,
      heldOutFraction: '1/3',
      fit: (tr) => fitSlope(tr),
      statistic: heldOutScore,
      nulls,
      nullDraws: 19,
      alpha: '1/10',
      minMargin: 0.1,
    }).reasons.includes('SAMPLED_NEEDS_UNSEEN_REPLAY_SEED'),
  )
  assert.ok(
    verifySampledClaim({
      id: 'sampled.refuse.low-draws',
      statement: 'Insufficient null resolution for alpha = 1/50',
      seeds: [1, 2],
      sample: sampleCoupled,
      sampleSize: 30,
      heldOutFraction: '1/3',
      fit: (tr) => fitSlope(tr),
      statistic: heldOutScore,
      nulls,
      nullDraws: 19,
      alpha: '1/50',
      minMargin: 0.1,
    }).reasons.includes('G1_INSUFFICIENT_NULL_RESOLUTION'),
  )

  // 5. Canon ML sampled experiments against matched nulls (Edge of Stability, FP8 spike underflow, rotated ravine)
  const eos = edgeOfStabilityExperiment([1, 2, 3, 4, 5, 6, 7, 8], 0.25, 3)
  assert.equal(eos.violations, 0)
  assert.ok(eos.nullViolations > 0)

  const fp8Spike = spikeUnderflow(42, 12, 48, 4096, E4M3)
  assert.ok(fp8Spike.underflowsAfterSpike > fp8Spike.underflowsNull + 20)

  const adamRotVsAxis = compareRavine(
    'adam-rotated-vs-axis-aligned',
    [1, 2, 3, 4, 5],
    { kappa: 100, rotated: true, optimizer: 'adam', steps: 1500 },
    { kappa: 100, rotated: false, optimizer: 'adam', steps: 1500 },
  )
  assert.ok(adamRotVsAxis.medianRatio > 1.5)

  // 6. defineSampledProbe wrapper populates NullComparisonReport and rejects bad learner config
  const sgdProbe = defineSampledProbe<{ useCoupledFeature: boolean }, Pair, number>({
    id: 'probe.adv.sampled-feature',
    title: 'Coupled feature prediction vs matched nulls',
    prompt: 'Enable coupled feature x to predict y on held-out split',
    targetNodeIds: ['inv.bayes-odds-evidence'],
    lens: 'computational-ml',
    complexityTier: 4,
    seed: 707,
    buildClaim: (sub) => ({
      sample: sampleCoupled,
      sampleSize: 90,
      heldOutFraction: '1/3',
      fit: (tr) => (sub.useCoupledFeature ? fitSlope(tr) : 0),
      statistic: heldOutScore,
      nulls: [permutationNull<Pair, number>('perm-y', (p) => p.y, (p, y) => ({ x: p.x, y }))],
      nullDraws: 19,
      alpha: '1/10',
      minMargin: 0.2,
    }),
  })
  const sgdPass = evaluateProbe(sgdProbe, { useCoupledFeature: true })
  const sgdFail = evaluateProbe(sgdProbe, { useCoupledFeature: false })
  assert.equal(sgdPass.passed, true)
  assert.equal(sgdPass.nullComparison?.beatNull, true)
  assert.equal(sgdFail.passed, false)
})

// ---------------------------------------------------------------------------
// Pillar 5: Law 2 / Law 2b Steelman Gate, Regime Tomography & Learner Misconceptions
// ---------------------------------------------------------------------------

test('Law 2b Steelman gate enforces G0-G4 and diagnoses all 5 canonical ML misconceptions with minimal witnesses & valid sub-regimes', () => {
  // 1. Law 2b pure-Q Transformational Steelman gate checks
  const baseGate = {
    proposedVerdict: 'TRANSFORMED_EXACT' as const,
    literalFailed: true,
    literalFailureWitness: 'eta = 21/1000 diverges on lambda_max = 100',
    relabelledAsLiteral: false,
    familiesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    fixedGlobally: true,
    transformRank: 1,
    transformDof: 1,
    heldOutConstraints: 8,
    targetPassCount: 8,
    targetTotalCount: 8,
    nullFalsePasses: 0,
    nullTotal: 20,
    maxNullRate: '0',
    residualGap: '0',
    maxResidualGap: '0',
    obstructionSurvivesAllSearched: false,
    transformFamily: 'T4_SPECTRAL_PSD_SHIFT' as const,
    preservedInvariantCore: 'Modal contraction |1 - eta * lambda| < 1',
    modifiedHypotheses: 'Restrict domain to lambda_max < 2 / eta',
    survivingObstruction: null,
  }
  assert.equal(certifyTransformationalSteelman(baseGate).status, 'CERTIFIED_TRANSFORMED_EXACT')
  assert.equal(
    certifyTransformationalSteelman({ ...baseGate, proposedVerdict: 'FALSIFIED_RAW' }).rejectionCode,
    'G4_RAW_FALSIFIED_FORBIDDEN',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseGate, literalFailed: false }).rejectionCode,
    'G0_LITERAL_CLAIM_NOT_FAILED',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseGate, relabelledAsLiteral: true }).rejectionCode,
    'G3_SILENT_GOALPOST_MOVING',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseGate, transformDof: 8 }).rejectionCode,
    'G2_DOF_EXCEEDS_CONSTRAINTS',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseGate, maxNullRate: 0.05 }).rejectionCode?.startsWith('TS_FLOAT_FORBIDDEN'),
    true,
  )
  assert.equal(
    certifyTransformationalSteelman({
      ...baseGate,
      proposedVerdict: 'INVARIANT_FALSIFIED',
      familiesSearched: ['T1_GAUGE_SIMILARITY'],
      obstructionSurvivesAllSearched: true,
      survivingObstruction: 'Rank deficit',
      transformFamily: null,
      preservedInvariantCore: null,
      modifiedHypotheses: null,
      transformRank: 0,
      transformDof: 0,
      targetPassCount: 0,
      residualGap: '1',
    }).rejectionCode,
    'G4_INCOMPLETE_MORPHISM_SEARCH',
  )

  // 2. Regime tomography + exact rational boundary bisection + Law 2 slip vs boundary separation
  const bracket = bisectRationalRegimeBoundary(
    (eta) => Q.ONE.sub(eta.mul(100)).abs().lt(1),
    q(1, 100),
    q(3, 100),
    30,
  )
  assert.equal(bracket.lastValid.lt(q(2, 100)) && bracket.firstBroken.ge(q(2, 100)), true)
  assert.equal(bracket.bracketWidth.eq(q(2, 100).div(2n ** 30n)), true)

  type RavineSlice = { kappa: Q; rotated: boolean }
  const slices = buildCartesianRegimeSlices<{ kappa: Q; rotated: boolean }, RavineSlice>(
    {
      kappa: [
        { label: '1', value: q(1), cost: 0 },
        { label: '50', value: q(50), cost: 2 },
      ],
      rotated: [
        { label: 'false', value: false, cost: 0 },
        { label: 'true', value: true, cost: 1 },
      ],
    },
    (p) => p,
  )
  const tomoSpec = {
    id: 'tomo.diag-precond',
    title: 'Diagonal preconditioner achieves kappa = 1',
    slices,
    groundTruth: (s: RavineSlice) => (s.kappa.eq(1) || !s.rotated ? q(1) : s.kappa),
    equals: (a: Q, b: Q) => a.eq(b),
    slipCandidates: [{ id: 'factor2', description: 'halved output', repairOutput: (y: Q) => y.mul(2) }],
  }
  // Learner who forgot a factor of 2 everywhere -> classified as slip_or_syntax
  const slipRun = diagnoseWithSteelman(
    {
      learnerRuleSummary: 'Half-scaled curvature ratio',
      tomography: tomoSpec,
      rescues: [],
      defaultMissingInvariant: 'Off-diagonal coupling',
    },
    (s) => (s.kappa.eq(1) || !s.rotated ? q(1, 2) : s.kappa.div(2)),
  )
  assert.equal(slipRun.diagnosis?.classification, 'slip_or_syntax')

  // Learner who claims diagonal preconditioning ALWAYS yields kappa = 1 -> regime_boundary_violation
  const boundaryRun = diagnoseWithSteelman(
    {
      learnerRuleSummary: 'Diagonal Adam always reduces condition number to 1',
      tomography: tomoSpec,
      rescues: [
        {
          family: 'T1_GAUGE_SIMILARITY',
          validSubRegime: 'rotated == false OR kappa == 1',
          repairedScopedRule: 'Diagonal preconditioning reaches kappa = 1 on axis-aligned or isotropic Hessians',
          missingInvariant: 'Orthogonal rotation equivariance',
          inRescuedDomain: (s) => !s.rotated || s.kappa.eq(1),
          scopeLedger: [
            {
              aspect: 'hessian_eigenbasis',
              literalClaim: 'All SPD Hessians',
              rescuedClaim: 'Diagonal / axis-aligned or isotropic SPD Hessians',
              residualGap: 0,
            },
          ],
        },
      ],
      defaultMissingInvariant: 'Orthogonal rotation equivariance',
    },
    () => q(1),
  )
  assert.equal(boundaryRun.diagnosis?.classification, 'regime_boundary_violation')
  assert.equal(boundaryRun.diagnosis?.winningTransformFamily, 'T1_GAUGE_SIMILARITY')
  assert.equal(boundaryRun.diagnosis?.counterexampleWitness.minimalInput.rotated, true)

  // 3. All 5 Canonical ML Misconceptions (positive valid sub-regimes return null; failures return exact witness + rescue)
  // (a) Picking eta > 2 / lambda_max on an ill-conditioned ravine
  assert.equal(diagnoseQuadraticStepSize({ eigenvalues: [1, 100], eta: '19/1000' }), null)
  const stepSlip = diagnoseQuadraticStepSize({ eigenvalues: [1, 100], eta: '-1/100' })
  assert.equal(stepSlip?.classification, 'slip_or_syntax')
  const stepWall = diagnoseCanonicalMisconception({
    kind: 'quadratic_step_size',
    eigenvalues: [1, 100],
    eta: '21/1000',
  })
  assert.ok(stepWall)
  assert.equal(stepWall.classification, 'regime_boundary_violation')
  assert.deepEqual(stepWall.counterexampleWitness.minimalInput, {
    modeEigenvalue: '100',
    initialWeight: '1',
    eta: '21/1000',
  })
  assert.match(stepWall.validSubRegime, /2000\/21/)
  assert.equal(stepWall.transformFamiliesSearched.length, 7)

  // (b) Trusting training-mode BatchNorm at batchSize = 1
  assert.equal(diagnoseBatchNormSmallBatch({ batchSize: 4 }), null)
  const bnDiag = diagnoseCanonicalMisconception({ kind: 'batchnorm_small_batch', batchSize: 1 })
  assert.ok(bnDiag)
  assert.equal(bnDiag.winningTransformFamily, 'T6_SUBSPACE_PROJECTION')
  assert.deepEqual(bnDiag.counterexampleWitness.minimalInput, {
    batchSize: 1,
    batchA: ['1'],
    batchB: ['5'],
  })
  assert.match(bnDiag.validSubRegime, /batchSize >= 2/)

  // (c) Applying naive linear Positional Interpolation to high-frequency RoPE dimensions
  assert.equal(diagnoseRoPELinearInterpolation({ extensionScale: 1 }), null)
  const ropeDiag = diagnoseCanonicalMisconception({
    kind: 'rope_linear_interpolation',
    extensionScale: 8,
    originalContextLength: 4096,
  })
  assert.ok(ropeDiag)
  assert.equal(ropeDiag.winningTransformFamily, 'T3_METRIC_CHART')
  assert.equal((ropeDiag.counterexampleWitness.minimalInput as { dimPairIndex: number }).dimPairIndex, 0)
  assert.match(ropeDiag.validSubRegime, /exceeds L_train = 4096/)

  // (d) Ignoring FP8 delayed-scaling amax spike clipping
  assert.equal(
    diagnoseFp8DelayedScalingAmax({ historyAmaxes: [10, 12], currentValues: [-11, 8] }),
    null,
  )
  const fp8Diag = diagnoseCanonicalMisconception({
    kind: 'fp8_delayed_scaling_amax',
    historyAmaxes: [8, 10],
    currentValues: [5, 15],
  })
  assert.ok(fp8Diag)
  assert.deepEqual(fp8Diag.counterexampleWitness.minimalInput, {
    historyAmax: '10',
    fp8Max: '448',
    minimalTensor: ['10', '15'],
  })
  assert.match(fp8Diag.validSubRegime, /amax_t <= amax_history = 10/)

  // (e) Using diagonal Adam preconditioning on a 45-degree rotated ravine
  assert.equal(diagnoseDiagonalAdamRotatedRavine({ lambdaMin: 1, lambdaMax: 100, rotated45Degrees: false }), null)
  assert.equal(diagnoseDiagonalAdamRotatedRavine({ lambdaMin: 5, lambdaMax: 5, rotated45Degrees: true }), null)
  const adamDiag = diagnoseCanonicalMisconception({
    kind: 'diagonal_adam_rotated_ravine',
    lambdaMin: 1,
    lambdaMax: 100,
    rotated45Degrees: true,
  })
  assert.ok(adamDiag)
  assert.deepEqual(
    (adamDiag.counterexampleWitness.minimalInput as { diagonalEntries: string[] }).diagonalEntries,
    ['101/2', '101/2'],
  )
  assert.match(adamDiag.validSubRegime, /Axis-aligned/)
})

// ---------------------------------------------------------------------------
// Pillar 6: Full Cross-Module Adversarial Probe, Isomorphism & Domain Tomography
// ---------------------------------------------------------------------------

test('All 26 Canon probes pass positive witnesses, reject R3 controls + 1-ulp perturbations + null noise, and emit Law 2b diagnoses', () => {
  const canonGraph = buildCanonConceptGraph()
  const graphVal = canonGraph.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })
  assert.equal(graphVal.valid, true, JSON.stringify(graphVal.errors))
  assert.equal(CANON_PROBES.length, 26)

  for (const probe of CANON_PROBES) {
    assert.ok(probe.sampleInput !== undefined, `Missing sampleInput on ${probe.id}`)
    const pos = evaluateProbe(probe, probe.sampleInput)
    assert.equal(pos.passed, true, `Canon probe failed positive witness: ${probe.id} (${pos.explanation})`)
    assert.equal(pos.verdict, 'VERIFIED')
    assert.equal(pos.score, 1)

    for (const [idx, ctrl] of (probe.mustFailControls ?? []).entries()) {
      const neg = evaluateProbe(probe, ctrl)
      assert.equal(neg.passed, false, `Canon probe ${probe.id} leaked mustFailControl[${idx}]`)
      assert.equal(neg.score, 0)
    }
  }

  // Adversarial 1-ulp rational perturbations on exact Canon probes must be rejected (zero float tolerance)
  const [ulpRateLo] = ulpNeighbors(q(4, 5))
  assert.equal(
    evaluateProbe(CANON_TYPED_PROBES.gdStabilityWall, {
      ...CANON_TYPED_PROBES.gdStabilityWall.sampleInput!,
      claimedOptimalRate: ulpRateLo.toString(),
    }).passed,
    false,
  )
  const [, ulpSchurHi] = ulpNeighbors(q(9, 5))
  assert.equal(
    evaluateProbe(CANON_TYPED_PROBES.rotatedRavinePreconditioning, {
      ...CANON_TYPED_PROBES.rotatedRavinePreconditioning.sampleInput!,
      claimedSchurReduced: ulpSchurHi.toString(),
    }).passed,
    false,
  )
  const [ulpVarLo] = ulpNeighbors(q(45, 2))
  assert.equal(
    evaluateProbe(CANON_TYPED_PROBES.welfordCancellation, {
      ...CANON_TYPED_PROBES.welfordCancellation.sampleInput!,
      claimedExactVariance: ulpVarLo.toString(),
    }).passed,
    false,
  )
  const [, ulpBrierHi] = ulpNeighbors(q(11, 32))
  assert.equal(
    evaluateProbe(CANON_TYPED_PROBES.brierMurphy, {
      ...CANON_TYPED_PROBES.brierMurphy.sampleInput!,
      sharpBrier: ulpBrierHi.toString(),
    }).passed,
    false,
  )

  // Sampled Canon probes reject uncoupled / zero-signal submissions
  assert.equal(evaluateProbe(CANON_TYPED_PROBES.stochasticRavineSampled, { kappa: 36, useMomentumGain: false }).passed, false)
  assert.equal(evaluateProbe(CANON_TYPED_PROBES.fp8SpikeUnderflowSampled, { spikeMagnitude: 0 }).passed, false)

  // Anchor Canon probes reject +1 perturbation at an intermediate step
  const ransGood = CANON_TYPED_PROBES.ransStreamAnchor.sampleInput!.stateTrace
  const ransTampered = ransGood.map((s, idx) => (idx === 2 ? String(BigInt(s) + 1n) : s))
  assert.equal(evaluateProbe(CANON_TYPED_PROBES.ransStreamAnchor, { stateTrace: ransTampered }).passed, false)

  // Law 2b Steelman diagnostics via probe evaluation isolate minimal counterexamples and valid sub-regimes
  const overWall = evaluateProbe(CANON_TYPED_PROBES.gdStabilityWall, {
    eigenvalues: ['1', '9'],
    chosenEta: '1/4',
    claimedWall: '2/9',
    claimedOptimalEta: '1/5',
    claimedOptimalRate: '4/5',
  })
  assert.equal(overWall.passed, false)
  assert.equal(overWall.diagnosis?.obstructionId, 'obs.gd-stability-wall')
  assert.ok((overWall.diagnosis?.validSubRegime.length ?? 0) > 10)
})

test('All 40 NatSci exact/interval certificates and all 8 NatSci ExecutableIsomorphisms pass Gate 5 + transitivity', () => {
  const allNatSciCerts = [
    ...opticsCertificates(),
    ...physicsCertificates(),
    ...chemistryCertificates(),
    ...askaPhysicalCertificates(),
    ...bioVirtualHumanCertificates(),
  ]
  assert.equal(allNatSciCerts.length, 40)
  for (const cert of allNatSciCerts) {
    assert.equal(cert.holds, true, `NatSci certificate failed: ${cert.id} (${cert.claim})`)
  }

  // Adversarial boundary witnesses in engineering & physiology
  const cf = balancedCounterFlowExchanger(400, 300, 2, 4)
  assert.equal(cf.effectiveness.eq('2/3') && cf.temperatureCrossed, true)
  assert.equal(iStrictlyBelow(parallelFlowEffectivenessInterval(20, 1), Q.HALF), true)

  const braytonCollapse = braytonCyclePoint('25/4', 4, '4/5', '4/5')
  assert.equal(braytonCollapse.specificWorkOverCpT1.isZero(), true)

  assert.equal(zenerDma(1, 4, '1/4', 2).lossTangent.gt(zenerDma(1, 4, '1/4', 4).lossTangent), true)
  assert.equal(zenerDma(1, 4, '1/4', 4).lossModulusMpa.gt(zenerDma(1, 4, '1/4', 2).lossModulusMpa), true)
  assert.equal(
    pronyDma(2, [
      { weight: 1, tau: 1 },
      { weight: -2, tau: '1/10' },
    ], 10).passiveAtOmega,
    false,
  )

  const vessel = lameThickWallBoreAudit(50, 5, 10, 103)
  assert.equal(vessel.thinWallNonConservative, true)
  assert.equal(vessel.thinWallMarginMpa.gt(0) && vessel.trescaMarginMpa.lt(0), true)

  assert.equal(portalVascularKronConductance(15, 3, 1, 19).exactMatch, true)
  assert.equal(saturableInfusionSteadyState(300, 4, 300).runawayDecompensated, true)
  assert.equal(homeostaticLoopResponse(20, 1).stable, false)

  // Every NatSci ExecutableIsomorphism passes horizon-4 intertwining, constant-collapse fake-map rejection, inverse, and breakdown
  assert.equal(ALL_NATSCI_ISOMORPHISMS.length, 8)
  for (const iso of ALL_NATSCI_ISOMORPHISMS) {
    const constImg = iso.mapForward(iso.testStates[0])
    const rep = verifyIsomorphism(iso, {
      horizon: 4,
      fakeMaps: [() => constImg],
    })
    assert.equal(rep.passed, true, `NatSci isomorphism ${iso.id} failed: ${rep.failures.join(', ')}`)
    assert.equal(rep.floatClean, true)
    assert.equal(rep.breakdownConfirmed, true)
    assert.equal(rep.fakeMapsRejected, true)
    if (iso.mapInverse && iso.equalsA) {
      const invRep = verifyIsomorphism(invertIsomorphism(iso), { horizon: 3 })
      assert.equal(invRep.passed, true, `NatSci inverse isomorphism ${iso.id} failed: ${invRep.failures.join(', ')}`)
    }
  }

  // Domain-specific non-homomorphic fake maps rejected on ABCD -> Heavy-Ball
  const abcdFakeCheck = verifyRejectsFakeMaps(ISO_ABCD_TO_HEAVY_BALL, [
    // Mismatched scaling between height and reduced angle breaks u' = u - y/4 <-> v' = v - x/4
    (s) => ({ iterateX: s.heightY.mul(4), velocityV: s.reducedAngleU.mul(2) }),
    // Sign-flipped angle reverses ray propagation direction
    (s) => ({ iterateX: s.heightY.mul(2), velocityV: s.reducedAngleU.mul(-2) }),
  ])
  assert.equal(abcdFakeCheck.passed && abcdFakeCheck.fakeMapsRejected, true)

  // Categorical composition across 3 lenses: Polymer viscoelasticity (industry) -> Windkessel (life) -> Optimizer EMA (ML)
  const polymerToEma = composeIsomorphisms(ISO_VISCOELASTIC_TO_WINDKESSEL, ISO_WINDKESSEL_TO_EMA)
  const compRep = verifyIsomorphism(polymerToEma, {
    horizon: 4,
    extraStates: [{ stressMpa: nq(7, 2), equilibriumStressMpa: nq(3, 2) }],
  })
  assert.equal(compRep.passed, true)

  // Standalone & Canon-merged NatSci graphs validate with 0 errors and 0 warnings
  assert.equal(runAllNatSciCertificates().every((c) => c.holds), true)
  const natGraph = buildNatSciConceptGraph()
  const natVal = natGraph.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })
  assert.equal(natVal.valid, true, JSON.stringify(natVal.errors))
  const mergedVal = attachNatSciToGraph(buildCanonConceptGraph()).validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })
  assert.equal(mergedVal.valid, true, JSON.stringify(mergedVal.errors))

  // All 21 NatSci probes pass positive witnesses, reject must-fail controls + 1-ulp tampers + null noise, and emit Steelman diagnoses
  assert.equal(ALL_NATSCI_PROBES.length, 21)
  for (const probe of ALL_NATSCI_PROBES) {
    assert.ok(probe.sampleInput !== undefined, `Missing sampleInput on ${probe.id}`)
    const pos = evaluateProbe(probe, probe.sampleInput)
    assert.equal(pos.passed, true, `NatSci probe failed positive witness: ${probe.id} (${pos.explanation})`)
    for (const [idx, ctrl] of (probe.mustFailControls ?? []).entries()) {
      const neg = evaluateProbe(probe, ctrl)
      assert.equal(neg.passed, false, `NatSci probe ${probe.id} leaked mustFailControl[${idx}]`)
    }
  }
  const [ulpHoopLo] = ulpNeighbors(q(2210, 21))
  assert.equal(
    evaluateProbe(PROBE_EXACT_LAME_FRACTURE, {
      ...PROBE_EXACT_LAME_FRACTURE.sampleInput!,
      lameBoreHoopMpa: ulpHoopLo.toString(),
    }).passed,
    false,
  )
  assert.equal(evaluateProbe(PROBE_SAMPLED_MICHAELIS_MENTEN, { modelKind: 'unbounded_linear' } as const).passed, false)
  assert.equal(evaluateProbe(PROBE_SAMPLED_HALL_PETCH, { exponentHypothesis: 'plus_one' } as const).passed, false)
  assert.equal(evaluateProbe(PROBE_ANCHOR_WINDKESSEL, { retentionAlpha: ulpNeighbors(q(3, 4))[0].toString() }).passed, false)
  assert.equal(
    evaluateProbe(PROBE_ANCHOR_SYMPLECTIC_WAVEGUIDE, { stepMatrix: ['3/4', '1', '-1/4', '1001/1000'] }).passed,
    false,
  )
  assert.equal(
    evaluateProbe(PROBE_EXACT_IBN_SAHL_TIR, PROBE_EXACT_IBN_SAHL_TIR.mustFailControls![0]).diagnosis?.obstructionId,
    'obs.natsci.total-internal-reflection',
  )
  assert.equal(
    evaluateProbe(PROBE_EXACT_MIRROR_ABERRATION, PROBE_EXACT_MIRROR_ABERRATION.mustFailControls![0]).diagnosis
      ?.obstructionId,
    'obs.natsci.spherical-mirror-caustic',
  )
  assert.equal(
    evaluateProbe(PROBE_EXACT_COUNTERFLOW_CEILING, PROBE_EXACT_COUNTERFLOW_CEILING.mustFailControls![0]).diagnosis
      ?.obstructionId,
    'obs.natsci.parallel-flow-50pct-ceiling',
  )
  assert.equal(
    evaluateProbe(PROBE_EXACT_LAME_FRACTURE, PROBE_EXACT_LAME_FRACTURE.mustFailControls![0]).diagnosis?.obstructionId,
    'obs.natsci.thin-wall-hoop-nonconservative',
  )
  assert.equal(
    evaluateProbe(PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE, PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE.mustFailControls![0])
      .diagnosis?.obstructionId,
    'obs.natsci.virtual-human-clearance-saturation-runaway',
  )
})

test('Feynman 7 derivation trees, 4-step teach-back, Game Theory exact oracles, 4 isomorphisms, and 15 probes hold under adversarial audit', () => {
  // 1. All 7 built-in FirstPrinciplesTree DAGs validate cleanly
  assert.equal(BUILT_IN_FIRST_PRINCIPLES_TREES.length, 7)
  for (const tree of BUILT_IN_FIRST_PRINCIPLES_TREES) {
    const tr = validateFirstPrinciplesTree(tree)
    assert.equal(tr.valid, true, `FirstPrinciplesTree ${tree.id} failed: ${tr.errors.join('; ')}`)
  }

  // 2. Feynman 4-step jargon-lock & causal-loop adversarial gates
  const jargonFail = evaluateJargonLockGate('The Nash equilibrium is an equilibrium because of entropy and momentum.', [
    { from: 'Nash', to: 'equilibrium', mechanism: 'by equilibrium' },
  ])
  assert.equal(jargonFail.passed, false)
  assert.ok(jargonFail.ungroundedJargon.length >= 2)

  const cycleTeachBack = evaluateFeynmanTeachBack(
    {
      conceptId: FP_TREE_MIXED_NASH_EQUILIBRIUM.id,
      companionId: 'luna',
      plainExplanation: 'Players split probability weights summing to one across moves.',
      causalChain: [
        { from: 'step_alpha', to: 'step_beta', mechanism: 'alpha drives beta' },
        { from: 'step_beta', to: 'step_alpha', mechanism: 'beta drives alpha' },
      ],
    },
    { tree: FP_TREE_MIXED_NASH_EQUILIBRIUM, isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID },
  )
  assert.equal(cycleTeachBack.overallPassed, false)
  assert.ok(cycleTeachBack.step1JargonGate.circularLoops.length >= 1)

  // 3. All 4 Gate-5 Game Theory isomorphisms pass forward + inverse + horizon 3 + fake-map rejection
  assert.equal(FEYNMAN_ISOMORPHISMS.length, 4)
  for (const iso of FEYNMAN_ISOMORPHISMS) {
    const constImg = iso.mapForward(iso.testStates[0])
    const rep = verifyIsomorphism(iso, { horizon: 3, fakeMaps: [() => constImg] })
    assert.equal(rep.passed, true, `Feynman isomorphism ${iso.id} failed: ${rep.failures.join(', ')}`)
    assert.equal(rep.floatClean && rep.breakdownConfirmed && rep.fakeMapsRejected, true)
    if (iso.mapInverse && iso.equalsA) {
      const invRep = verifyIsomorphism(invertIsomorphism(iso), { horizon: 3 })
      assert.equal(invRep.passed, true, `Feynman inverse isomorphism ${iso.id} failed: ${invRep.failures.join(', ')}`)
    }
  }
  const minimaxFake = verifyRejectsFakeMaps(ISO_MINIMAX_LP_SADDLE, [
    // Scaling primalU by v' instead of 1/v' breaks halving under 2x payoff scaling
    (s) => ({
      constraintMatrix: s.matrix,
      primalU: s.colMix.map((y) => y.mul(s.value)),
      dualZ: s.rowMix.map((x) => x.mul(s.value)),
      objectiveReciprocal: s.value,
    }),
  ])
  assert.equal(minimaxFake.passed && minimaxFake.fakeMapsRejected, true)

  // 4. Exact BigRational Game Theory solvers & 1-ulp negative controls
  const hdGame = hawkDoveGame(2, 4)
  const hd2x2 = solve2x2InteriorMixedNash(hdGame)
  assert.ok(hd2x2, 'solve2x2InteriorMixedNash(hawkDoveGame(2, 4)) must return exact interior (1/2, 1/2) Nash equilibrium')
  assert.deepEqual(hd2x2.rowStrategy.map(String), ['1/2', '1/2'])

  const tacGame = edumonTacticalEncounterGame()
  const tacEqs = solveMixedNashSupportEnumeration(tacGame)
  assert.equal(tacEqs.length, 1)
  assert.deepEqual(tacEqs[0].rowStrategy.map(String), ['2/7', '16/49', '19/49'])
  assert.equal(tacEqs[0].rowPayoff.toString(), '10/49')

  // Off-by-1-ulp tamper on mixed Nash probability vector (preserving simplex sum = 1) must fail indifference!
  const epsNash = Q.frac(1n, 10n ** 15n)
  const tamperedRow = [tacEqs[0].rowStrategy[0].add(epsNash), tacEqs[0].rowStrategy[1].sub(epsNash), tacEqs[0].rowStrategy[2]]
  assert.equal(verifyNashEquilibrium(tacGame, tamperedRow, tacEqs[0].colStrategy).isNash, false)

  // von Neumann zero-sum minimax <-> primal-dual LP zero-gap certificate + tampered dual rejection
  const lpCert = zeroSumGameToPrimalDualLP(tacGame.rowPayoffs)
  assert.equal(lpCert.certifiedOptimal && lpCert.lpGap.isZero(), true)
  const tamperedDual = lpCert.dualSolution.map((z, i) => (i === 0 ? z.add(epsNash) : z))
  assert.equal(checkLpOptimalityCertificate(lpCert.lp, lpCert.primalSolution, tamperedDual), false)

  // Sylvester-inertia ESS positive control (Hawk-Dove) vs skew-symmetric negative control (RPS)
  const hdEss = verifyESS(hdGame.rowPayoffs, ['1/2', '1/2'])
  const rpsEss = verifyESS(rockPaperScissorsGame().rowPayoffs, ['1/3', '1/3', '1/3'])
  assert.equal(hdEss.isESS, true)
  assert.equal(rpsEss.isSymmetricNash, true)
  assert.equal(rpsEss.isESS, false)

  // Braess's Paradox 3/2 -> 2 (PoA = 4/3), 4-axiom Shapley, VCG truthfulness, Brier & interval-KL properness
  const braess = buildBraessParadoxWitness()
  assert.equal(braess.paradoxVerified && braess.priceOfAnarchyAfter.eq('4/3'), true)

  const vCoal = (s: readonly string[]) => {
    let acc = s.includes('A') ? 4 : 0
    if (s.includes('B')) acc += 4
    if (s.includes('A') && s.includes('B')) acc += 6
    return acc // C is a pure dummy player
  }
  const shap = computeShapleyValues(['A', 'B', 'C'], vCoal)
  const shapAudit = verifyShapleyAxioms(['A', 'B', 'C'], vCoal, shap, (s) => (s.includes('B') ? 2 : 0))
  assert.equal(
    shapAudit.efficiencyHolds && shapAudit.dummyPlayerHolds && shapAudit.symmetryHolds && shapAudit.additivityHolds,
    true,
  )
  // Tampering dummy player C to nonzero or breaking A/B symmetry must fail axiom audit
  assert.equal(
    verifyShapleyAxioms(['A', 'B', 'C'], vCoal, { A: q(7), B: q(6), C: q(1) }).dummyPlayerHolds,
    false,
  )
  assert.equal(
    verifyShapleyAxioms(['A', 'B', 'C'], vCoal, { A: q(8), B: q(6), C: q(0) }).symmetryHolds,
    false,
  )

  const vcgCheck = verifyVCGDominantStrategyTruthfulness(
    ['x0', 'x1'],
    'a0',
    { a0: { x0: 12, x1: 2 }, a1: { x0: 3, x1: 9 } },
    [{ x0: 100, x1: 0 }, { x0: 0, x1: 100 }, { x0: 7, x1: 4 }],
  )
  assert.equal(vcgCheck.dominantStrategyHolds, true)
  assert.equal(brierTruthfulnessGap('3/4', '3/4').isZero(), true)
  assert.equal(brierTruthfulnessGap('3/4', '4/5').eq(q(1, 400)), true)
  assert.equal(logLossTruthfulnessInterval('3/4', '1/4').strictlyProperVerified, true)

  // 5. All 15 Feynman & Game Theory probes pass sampleInput, reject controls + null noise, and emit Law 2b diagnoses
  assert.equal(FEYNMAN_PROBES.length, 15)
  for (const probe of FEYNMAN_PROBES) {
    const pos = evaluateProbe(probe, probe.sampleInput)
    assert.equal(pos.passed, true, `Feynman probe failed positive witness: ${probe.id} (${pos.explanation})`)
    for (const [idx, ctrl] of (probe.mustFailControls ?? []).entries()) {
      const neg = evaluateProbe(probe, ctrl)
      assert.equal(neg.passed, false, `Feynman probe ${probe.id} leaked mustFailControl[${idx}]`)
    }
  }
  assert.equal(evaluateProbe(PROBE_SAMPLED_HEDGE_REGRET, { etaSteps: 0 }).passed, false)
  assert.equal(
    evaluateProbe(PROBE_DOMINANCE_STAG_HUNT, PROBE_DOMINANCE_STAG_HUNT.mustFailControls![0]).diagnosis?.obstructionId,
    'obs.feynman.individual-vs-pareto-commons',
  )
  assert.equal(
    evaluateProbe(PROBE_MIXED_NASH_EXACT, PROBE_MIXED_NASH_EXACT.mustFailControls![1]).diagnosis?.obstructionId,
    'obs.feynman.cyclic-no-pure-nash',
  )
  assert.equal(
    evaluateProbe(PROBE_ESS_SYLVESTER_EXACT, PROBE_ESS_SYLVESTER_EXACT.mustFailControls![0]).diagnosis?.obstructionId,
    'obs.feynman.rps-nash-not-ess',
  )
  assert.equal(
    evaluateProbe(PROBE_BRAESS_PARADOX_EXACT, PROBE_BRAESS_PARADOX_EXACT.mustFailControls![0]).diagnosis?.obstructionId,
    'obs.feynman.braess-paradox-selfish-routing',
  )
  assert.equal(
    evaluateProbe(PROBE_VCG_PROPER_SCORING_EXACT, PROBE_VCG_PROPER_SCORING_EXACT.mustFailControls![0]).diagnosis
      ?.obstructionId,
    'obs.feynman.improper-linear-scoring-bluff',
  )
})

// ---------------------------------------------------------------------------
// Pillar 7: Clean-Room Zero-Shared-Code Python Verifier (Aletheia R4 / Gate 7)
// ---------------------------------------------------------------------------

test('Clean-room Python verifier passes Aletheia R4 three-mode parity with zero bare asserts and LF-only hygiene', () => {
  const src = readFileSync(PYTHON_VERIFIER, 'utf8')
  assert.equal(src.includes('\r'), false, 'CRLF line ending forbidden in tools/verify-aletheia-backend.py')

  const modes: readonly (readonly string[])[] = [
    ['-I', '-B', PYTHON_VERIFIER],
    ['-I', '-O', '-B', PYTHON_VERIFIER],
    ['-I', '-B', '-W', 'error', PYTHON_VERIFIER],
  ]

  const outputs = modes.map((args) =>
    execFileSync('python3', [...args], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 30_000,
    }),
  )

  assert.equal(outputs[0], outputs[1], 'R4 parity failure: python3 -I -B vs python3 -I -O -B')
  assert.equal(outputs[0], outputs[2], 'R4 parity failure: python3 -I -B vs python3 -I -B -W error')
  assert.match(outputs[0], /failed=0\b/)
  assert.match(outputs[0], /verdict-digest sha256=[0-9a-f]{64}/)
  assert.equal(/^FAIL\b/m.test(outputs[0]), false)
})
