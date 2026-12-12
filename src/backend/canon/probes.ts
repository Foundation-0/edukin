/**
 * Executable four-class epistemic probes (`exact`, `sampled`, `anchor`,
 * `transfer`) across all five canonical spines, evaluated directly through
 * the Aletheia oracle engine (`src/backend/aletheia/`).
 *
 * Every exact probe recomputes algebraic/rational invariants from scratch over
 * Q / BigInt with zero float tolerances, carries R3 must-fail negative
 * controls, and emits Law 2b Steelman misconception diagnostics on boundary
 * violations.
 */

import type { ProbeSpec } from '../types'
import {
  BigRational,
  SplitMix64,
  defineAnchorProbe,
  defineExactProbe,
  defineSampledProbe,
  defineTransferProbe,
  diagnoseBatchNormSmallBatch,
  diagnoseDiagonalAdamRotatedRavine,
  diagnoseFp8DelayedScalingAmax,
  diagnoseFromBoundaryObstruction,
  diagnoseQuadraticStepSize,
  diagnoseRoPELinearInterpolation,
  eraseProbe,
  maxAbsQ,
  permutationNull,
  signFlipNull,
  uncoupledTwinNull,
} from '../aletheia'
import { Q, q, type Mat, type Vec, det, eye, frob2, mat, matMul, msub, transpose, vec, veq } from './exact'
import {
  E4M3,
  type HeavyBallState,
  type OscillatorState,
  barbell,
  batchNormChannel,
  cheegerUpperCertificate,
  delayedScaling,
  effectiveResistance,
  eliminateFastBlock,
  factorizationGd,
  gdClosedFormHolds,
  gdStability,
  gdTrajectory,
  kroneckerNewtonCheck,
  layerNormCommutes,
  minConductance,
  minibatchNormIdentity,
  newtonSchulzOrthogonalize,
  nsCubicIdentities,
  nsOrthogonalEquivariance,
  polyakTuning,
  quantizeFp8,
  ravineRun,
  rmsNormCommutes,
  ropeExtensionReport,
  ropeRelativeLaw,
  rotatedRavineDiagonalGap,
  sameNormalized,
  scaleInvariantStep,
  spikeUnderflow,
} from './ml-optimization'
import {
  aliasFrequency,
  barrettReduce,
  brierMurphy,
  dft4,
  farkasCertificate,
  greedySuboptimalWitness,
  huffmanLengths,
  kktCheck,
  konigCertificate,
  lpDualityCheck,
  montgomeryREDC,
  ransBijectionCheck,
  ransEncode,
  ransStreamRoundTrip,
  softmaxCEHessianFromProbs,
  strassenBlockCheck,
  tomographyNullSpace,
  tomeAttentionAnchor,
  unigramViterbi,
  vandermondeGrowth,
  welfordVsNaive,
  winogradF23,
} from './certs'
import {
  type BarycentricMixupState,
  ISO_CLOCK_TO_MONTGOMERY,
  ISO_COMPLEX_ROTOR_TO_ROPE,
  ISO_DISPATCH_TO_PROPORTIONAL_TOME,
  ISO_LEVER_TORQUE_TO_MIXUP,
  ISO_LOG_ODDS_TO_BAYES,
  ISO_SYMPLECTIC_OSCILLATOR_TO_HEAVY_BALL,
  type MergedTomeState,
  type TwoMassBeamState,
  type UnmergedDispatchState,
} from './isomorphisms'
import { CANON_OBSTRUCTIONS } from './spines'

const pq = (s: string): Q => Q.parse(s)
const pmat = (rows: readonly (readonly string[])[]): Mat => rows.map((r) => r.map(pq))
const pvec = (xs: readonly string[]): Vec => xs.map(pq)

// ===========================================================================
// SPINE 1 PROBES: Balance, Flow, Spectral Conditioning & Deep ML Optimization
// ===========================================================================

export interface GdStabilitySubmission {
  readonly eigenvalues: readonly string[]
  readonly chosenEta: string
  readonly claimedWall: string
  readonly claimedOptimalEta: string
  readonly claimedOptimalRate: string
}

export const PROBE_GD_STABILITY_WALL = defineExactProbe<GdStabilitySubmission>({
  id: 'probe.canon.gd-stability-wall',
  title: 'Quadratic Gradient Descent Stability Wall & Optimal Contraction Certificate',
  prompt:
    'For eigenvalues [1, 9] (condition number kappa = 9), supply a strictly stable step size eta, the exact stability wall 2 / lambda_max, the optimal scalar step eta* = 2 / (lambda_min + lambda_max), and optimal contraction factor (kappa - 1) / (kappa + 1).',
  targetNodeIds: ['inv.gd-stability-wall', 'inv.condition-number', 'portal.canon.heavy-ball-momentum'],
  lens: 'computational-ml',
  complexityTier: 4,
  expectedRegime: '0 < eta < 2 / lambda_max on symmetric positive-definite quadratic Hessian.',
  obstructionIds: ['obs.gd-stability-wall'],
  sampleInput: {
    eigenvalues: ['1', '9'],
    chosenEta: '1/5',
    claimedWall: '2/9',
    claimedOptimalEta: '1/5',
    claimedOptimalRate: '4/5',
  },
  mustFailControls: [
    // Right on the marginal wall eta = 2/9 (oscillates forever at |-1| = 1)
    {
      eigenvalues: ['1', '9'],
      chosenEta: '2/9',
      claimedWall: '2/9',
      claimedOptimalEta: '1/5',
      claimedOptimalRate: '4/5',
    },
    // Above the wall eta = 1/4 > 2/9 (explodes)
    {
      eigenvalues: ['1', '9'],
      chosenEta: '1/4',
      claimedWall: '2/9',
      claimedOptimalEta: '1/5',
      claimedOptimalRate: '4/5',
    },
    // Off-by-one-ulp / perturbed contraction rate 4000001/5000000 != 4/5
    {
      eigenvalues: ['1', '9'],
      chosenEta: '1/5',
      claimedWall: '2/9',
      claimedOptimalEta: '1/5',
      claimedOptimalRate: '4000001/5000000',
    },
  ],
  check: (sub) => {
    const eigs = pvec(sub.eigenvalues)
    const eta = pq(sub.chosenEta)
    const rep = gdStability(eigs, eta)
    const h = mat([
      [eigs[0], Q.ZERO],
      [Q.ZERO, eigs[1] ?? eigs[0]],
    ])
    return (
      rep.stable &&
      !rep.marginal &&
      rep.wall.eq(pq(sub.claimedWall)) &&
      rep.optimalEta.eq(pq(sub.claimedOptimalEta)) &&
      rep.optimalRate.eq(pq(sub.claimedOptimalRate)) &&
      gdClosedFormHolds(h, [q(3), q(-2)], eta, 6)
    )
  },
  diagnose: (sub) =>
    diagnoseQuadraticStepSize({
      eigenvalues: sub.eigenvalues,
      eta: sub.chosenEta,
      obstructionId: 'obs.gd-stability-wall',
      recommendedBridgeNodeIds: ['inv.gd-stability-wall', 'inv.condition-number', 'inv.symplectic-2x2-step'],
    }) ?? undefined,
})

export interface PolyakMomentumSubmission {
  readonly sqrtMu: string
  readonly sqrtL: string
  readonly claimedEta: string
  readonly claimedBeta: string
  readonly claimedRhoSquared: string
  readonly claimedGdRateSquared: string
}

export const PROBE_POLYAK_HEAVY_BALL = defineExactProbe<PolyakMomentumSubmission>({
  id: 'probe.canon.polyak-heavy-ball-spectrum',
  title: 'Polyak Heavy-Ball Companion Spectrum & Ravine Acceleration Certificate',
  prompt:
    'For curvature bounds [mu, L] = [1, 9] (sqrtMu = 1, sqrtL = 3, kappa = 9), certify Polyak tuning eta* = 4/(sqrtL + sqrtMu)^2, beta* = ((sqrtL - sqrtMu)/(sqrtL + sqrtMu))^2, companion spectral radius squared rho^2 = beta*, and GD optimal rate squared ((kappa - 1)/(kappa + 1))^2.',
  targetNodeIds: ['inv.symplectic-2x2-step', 'inv.condition-number', 'portal.canon.heavy-ball-momentum'],
  lens: 'computational-ml',
  complexityTier: 4,
  expectedRegime: 'SPD quadratic bowl with spectrum in [mu, L], 0 < mu <= L.',
  sampleInput: {
    sqrtMu: '1',
    sqrtL: '3',
    claimedEta: '1/4',
    claimedBeta: '1/4',
    claimedRhoSquared: '1/4',
    claimedGdRateSquared: '16/25',
  },
  mustFailControls: [
    // Swapping GD rate and Heavy-Ball rate
    {
      sqrtMu: '1',
      sqrtL: '3',
      claimedEta: '1/4',
      claimedBeta: '1/4',
      claimedRhoSquared: '16/25',
      claimedGdRateSquared: '16/25',
    },
    // Perturbed beta 250001/1000000
    {
      sqrtMu: '1',
      sqrtL: '3',
      claimedEta: '1/4',
      claimedBeta: '250001/1000000',
      claimedRhoSquared: '1/4',
      claimedGdRateSquared: '16/25',
    },
  ],
  check: (sub) => {
    const rep = polyakTuning(pq(sub.sqrtMu), pq(sub.sqrtL), 9)
    return (
      rep.allModesUnderdamped &&
      rep.momentumBeatsGd &&
      rep.eta.eq(pq(sub.claimedEta)) &&
      rep.beta.eq(pq(sub.claimedBeta)) &&
      rep.rhoSquared.eq(pq(sub.claimedRhoSquared)) &&
      rep.gdRateSquared.eq(pq(sub.claimedGdRateSquared))
    )
  },
})

export interface RotatedRavinePrecondSubmission {
  readonly a: string
  readonly b: string
  readonly diagD: readonly [string, string]
  readonly claimedBeforeInvariant: string
  readonly claimedAfterInvariant: string
  readonly claimedSchurReduced: string
}

export const PROBE_ROTATED_RAVINE_PRECONDITIONING = defineExactProbe<RotatedRavinePrecondSubmission>({
  id: 'probe.canon.rotated-ravine-preconditioning',
  title: 'Rotated Ravine Diagonal Obstruction, Schur Elimination & Kronecker Shampoo Certificate',
  prompt:
    'For 45-degree rotated Hessian H = [[5, 4], [4, 5]] (eigenvalues 9 and 1, kappa = 9), certify tr(H)^2/det(H) before and after Jacobi diagonal scaling D = diag(5, 5), the 1D Schur complement after eliminating fast y in H, and exact 1-step Kronecker inversion.',
  targetNodeIds: [
    'inv.preconditioned-curvature-geometry',
    'inv.schur-complement',
    'portal.canon.preconditioned-muon-optimizer',
  ],
  lens: 'computational-ml',
  complexityTier: 5,
  expectedRegime: 'Coupled off-diagonal SPD curvature H = [[a, b], [b, a]] with a > |b|.',
  obstructionIds: ['obs.diagonal-adam-rotated-ravine'],
  sampleInput: {
    a: '5',
    b: '4',
    diagD: ['5', '5'],
    claimedBeforeInvariant: '100/9',
    claimedAfterInvariant: '100/9',
    claimedSchurReduced: '9/5',
  },
  mustFailControls: [
    // Misconception: claiming diagonal scaling reduces kappa to 1 (invariant = 4)
    {
      a: '5',
      b: '4',
      diagD: ['5', '5'],
      claimedBeforeInvariant: '100/9',
      claimedAfterInvariant: '4',
      claimedSchurReduced: '9/5',
    },
    // Forgetting Schur coupling -4^2/5 and reporting raw diagonal 5
    {
      a: '5',
      b: '4',
      diagD: ['5', '5'],
      claimedBeforeInvariant: '100/9',
      claimedAfterInvariant: '100/9',
      claimedSchurReduced: '5',
    },
  ],
  check: (sub) => {
    const a = pq(sub.a)
    const b = pq(sub.b)
    const gap = rotatedRavineDiagonalGap(a, b, pq(sub.diagD[0]), pq(sub.diagD[1]))
    const h: Mat = [
      [a, b],
      [b, a],
    ]
    const schur = eliminateFastBlock(h, 1, [q(1)])
    const kronCheck = kroneckerNewtonCheck(
      mat([
        [2, 1],
        [1, 2],
      ]),
      mat([
        [3, 1],
        [1, 2],
      ]),
      mat([
        [2, -1],
        [1, 3],
      ]),
    )
    return (
      gap.identityHolds &&
      gap.neverImproves &&
      gap.before.eq(pq(sub.claimedBeforeInvariant)) &&
      gap.after.eq(pq(sub.claimedAfterInvariant)) &&
      schur.agrees &&
      schur.stationary &&
      schur.determinantSplits &&
      schur.reducedHessian[0][0].eq(pq(sub.claimedSchurReduced)) &&
      kronCheck.vecIdentity &&
      kronCheck.kroneckerStepZero &&
      !kronCheck.diagonalStepZero
    )
  },
  diagnose: (sub) => {
    const a = pq(sub.a)
    const b = pq(sub.b)
    const lMin = a.sub(b)
    const lMax = a.add(b)
    if (pq(sub.claimedAfterInvariant).lt(pq(sub.claimedBeforeInvariant)) && lMin.sign() > 0) {
      return (
        diagnoseDiagonalAdamRotatedRavine({
          lambdaMin: lMin.toString(),
          lambdaMax: lMax.toString(),
          rotated45Degrees: true,
          obstructionId: 'obs.diagonal-adam-rotated-ravine',
        }) ?? undefined
      )
    }
    return diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.diagonalAdamRotatedRavine)
  },
})

export interface MuonNewtonSchulzSubmission {
  readonly matrix: readonly (readonly string[])[]
  readonly probeSingularValue: string
  readonly claimedCubicNext: string
  readonly steps: number
}

export const PROBE_MUON_NEWTON_SCHULZ = defineExactProbe<MuonNewtonSchulzSubmission>({
  id: 'probe.canon.muon-newton-schulz-polar',
  title: 'Muon Newton-Schulz Polar Orthogonalization & SO(d) Equivariance Certificate',
  prompt:
    'Supply a full-rank 2x2 momentum matrix, a singular value s in (0, 1] with its exact cubic Newton-Schulz image p(s) = (3/2)s - (1/2)s^3, and verify monotonic decrease of ||X_k^T X_k - I||_F^2 plus orthogonal equivariance.',
  targetNodeIds: ['inv.spectral-steepest-muon', 'portal.canon.preconditioned-muon-optimizer'],
  lens: 'computational-ml',
  complexityTier: 6,
  expectedRegime: 'Frobenius-pre-normalized input X_0 = G / ||G||_F so all singular values lie in (0, 1].',
  obstructionIds: ['obs.newton-schulz-singular-overshoot'],
  sampleInput: {
    matrix: [
      ['3', '1'],
      ['0', '2'],
    ],
    probeSingularValue: '1/2',
    claimedCubicNext: '11/16',
    steps: 4,
  },
  mustFailControls: [
    // Singular value s = 3 outside convergence basin (flips to -9)
    {
      matrix: [
        ['3', '1'],
        ['0', '2'],
      ],
      probeSingularValue: '3',
      claimedCubicNext: '-9',
      steps: 4,
    },
    // Wrong cubic polynomial output 12/16 instead of 11/16
    {
      matrix: [
        ['3', '1'],
        ['0', '2'],
      ],
      probeSingularValue: '1/2',
      claimedCubicNext: '3/4',
      steps: 4,
    },
  ],
  check: (sub) => {
    const g = pmat(sub.matrix)
    if (det(g).isZero()) return false
    const s = pq(sub.probeSingularValue)
    const id = nsCubicIdentities(s)
    if (!id.increaseIdentity || !id.gapIdentity || id.monotoneToOne !== true) return false
    if (!id.p.eq(pq(sub.claimedCubicNext))) return false
    const rep = newtonSchulzOrthogonalize(g, sub.steps)
    const u = mat([
      [q(3, 5), q(-4, 5)],
      [q(4, 5), q(3, 5)],
    ])
    const v = mat([
      [q(5, 13), q(12, 13)],
      [q(-12, 13), q(5, 13)],
    ])
    const finalDefect = rep.defects[rep.defects.length - 1]
    const initDefect = rep.defects[0]
    const gram = matMul(transpose(rep.final), rep.final)
    return (
      rep.monotone &&
      finalDefect.lt(initDefect.div(100)) &&
      frob2(msub(gram, eye(2))).eq(finalDefect) &&
      nsOrthogonalEquivariance(g, u, v)
    )
  },
  diagnose: () => diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.newtonSchulzOvershoot),
})

export interface MarkovBarbellSubmission {
  readonly cliqueSize: number
  readonly claimedConductance: string
  readonly claimedWheatstoneReff: string
}

export const PROBE_MARKOV_BARBELL_CHEEGER = defineExactProbe<MarkovBarbellSubmission>({
  id: 'probe.canon.markov-barbell-cheeger',
  title: 'Markov Barbell Conductance, Cheeger Spectral Upper Bound & Kron Resistance Certificate',
  prompt:
    'For two complete cliques K_m joined by a single bridge edge (m = 8 in the Foundation-0 certificate) and a balanced unit-conductance Wheatstone bridge, certify exact minimum conductance 1 / (m(m - 1) + 1), Cheeger Rayleigh bound <= 2 Phi, and Kron effective resistance.',
  targetNodeIds: [
    'inv.markov-conductance-cheeger',
    'inv.graph-laplacian-dirichlet',
    'portal.canon.resistor-markov-network',
  ],
  lens: 'engineering-systems',
  complexityTier: 4,
  expectedRegime: 'Connected undirected finite Markov walk / positive-conductance resistor network.',
  sampleInput: {
    cliqueSize: 8,
    claimedConductance: '1/57',
    claimedWheatstoneReff: '1',
  },
  mustFailControls: [
    // Forgetting the bridge endpoint degree (+1) and reporting 1/56
    {
      cliqueSize: 8,
      claimedConductance: '1/56',
      claimedWheatstoneReff: '1',
    },
    // Reporting series resistance 2 instead of parallel-balanced 1
    {
      cliqueSize: 8,
      claimedConductance: '1/57',
      claimedWheatstoneReff: '2',
    },
  ],
  check: (sub) => {
    const m = sub.cliqueSize
    if (!Number.isSafeInteger(m) || m < 2 || m > 10) return false
    const edges = barbell(m)
    const half = Array.from({ length: m }, (_, i) => i)
    const cheeger = cheegerUpperCertificate(2 * m, edges, half)
    // Also exhaustively verify minConductance on K_4-K_4 = 1/13 to confirm cut minimality without 2^16 sweep cost
    const ex4 = minConductance(8, barbell(4))
    const wheatstone = effectiveResistance(
      4,
      [
        [0, 1, 1],
        [0, 2, 1],
        [1, 2, 1],
        [1, 3, 1],
        [2, 3, 1],
      ],
      0,
      3,
    )
    const expectedFormula = q(1, m * (m - 1) + 1)
    return (
      cheeger.phi.eq(expectedFormula) &&
      cheeger.phi.eq(pq(sub.claimedConductance)) &&
      cheeger.upperHolds &&
      ex4.phi.eq(q(1, 13)) &&
      wheatstone.eq(pq(sub.claimedWheatstoneReff))
    )
  },
})

export interface StochasticRavineSample {
  readonly gdSteps: number
  readonly hbSteps: number
  readonly eosSharpnessSlack: number
}

export const PROBE_STOCHASTIC_RAVINE_SAMPLED: ProbeSpec<{ readonly kappa: number; readonly useMomentumGain: boolean }> = {
  ...defineSampledProbe<{ readonly kappa: number; readonly useMomentumGain: boolean }, StochasticRavineSample>({
    id: 'probe.canon.stochastic-ravine-eos-sampled',
    title: 'Seeded Ravine Momentum Acceleration & Edge-of-Stability Sharpness Bound',
    prompt:
      'Across held-out seeded runs on an ill-conditioned ravine (kappa = 36) and non-convex scalar factorization (eta = 0.25, wall = 8), verify that Heavy-Ball momentum beats plain GD and converged sharpness respects 2/eta against sign-flip and uncoupled nulls.',
    targetNodeIds: [
      'inv.gd-stability-wall',
      'inv.preconditioned-curvature-geometry',
      'inv.gradient-noise-saddle-escape',
      'portal.canon.preconditioned-muon-optimizer',
    ],
    lens: 'computational-ml',
    complexityTier: 5,
    expectedRegime: 'Ill-conditioned ravine kappa >= 16 with Polyak momentum and finite minibatch variance.',
    seed: 20261212,
    replaySeeds: [20261213, 20261214],
    sampleInput: { kappa: 36, useMomentumGain: true },
    buildClaim: (sub) => ({
      sampleSize: 36,
      heldOutFraction: '1/3',
      sample: (rng, n) => {
        const mb = minibatchNormIdentity(
          [
            [1, 3],
            [3, 1],
            [2, -2],
          ],
          2,
        )
        if (!mb.holds) throw new Error('MINIBATCH_IDENTITY_BROKEN')
        const out: StochasticRavineSample[] = []
        for (let i = 0; i < n; i++) {
          const s = rng.nextInt(1_000_000) + 1
          const gdSteps = ravineRun({ kappa: sub.kappa, rotated: true, optimizer: 'gd', seed: s, noise: 1e-4 })
          const hbSteps = ravineRun({ kappa: sub.kappa, rotated: true, optimizer: 'heavy-ball', seed: s, noise: 1e-4 })
          const eos = factorizationGd(s, 0.25, 3.0)
          const eosSharpnessSlack = eos.converged ? 8 - eos.sharpnessFinal : 0
          out.push({ gdSteps, hbSteps, eosSharpnessSlack })
        }
        return out
      },
      fit: () => null,
      statistic: (held) => {
        if (!sub.useMomentumGain) return 0
        const meanGain = held.reduce((acc, r) => acc + (r.gdSteps - r.hbSteps), 0) / held.length
        const eosViolations = held.filter((r) => r.eosSharpnessSlack < -1e-5).length
        return eosViolations === 0 ? meanGain : -1000
      },
      nulls: [
        signFlipNull('swap_gd_and_hb', (r) => ({
          gdSteps: r.hbSteps,
          hbSteps: r.gdSteps,
          eosSharpnessSlack: r.eosSharpnessSlack,
        })),
        uncoupledTwinNull('isotropic_kappa_1_twin', (rng, n) =>
          Array.from({ length: n }, () => {
            const s = rng.nextInt(1_000_000) + 1
            return {
              gdSteps: ravineRun({ kappa: 1, rotated: false, optimizer: 'gd', seed: s }),
              hbSteps: ravineRun({ kappa: 1, rotated: false, optimizer: 'heavy-ball', seed: s }),
              eosSharpnessSlack: 1,
            }
          }),
        ),
      ],
      nullDraws: 24,
      alpha: '1/20',
      minMargin: 40,
    }),
  }),
  nullModels: ['phase_sign_randomized', 'uncoupled_twin'],
}

export interface OscillatorTransferSubmission {
  readonly x: readonly [string, string]
  readonly v: readonly [string, string]
  readonly predictedNextHeavyBallX: readonly [string, string]
  readonly predictedNextHeavyBallXPrev: readonly [string, string]
}

export const PROBE_OSCILLATOR_TO_HEAVY_BALL_TRANSFER = defineTransferProbe<
  OscillatorTransferSubmission,
  OscillatorState,
  HeavyBallState
>({
  id: 'probe.canon.oscillator-to-heavy-ball-transfer',
  title: 'Damped Hooke Oscillator -> Heavy-Ball Momentum Intertwining Transfer Probe',
  prompt:
    'Given Hooke oscillator state x = [2, -1], v = [0, 0] with stiffnesses [1, 4], step h = 1/2, friction gamma = 1/2, predict the exact next Heavy-Ball state (x_1, x_0) under T(x, v) = (x, x - h v).',
  targetNodeIds: ['inv.symplectic-2x2-step', 'portal.canon.hooke-spring-bowl', 'portal.canon.heavy-ball-momentum'],
  lens: 'physical-natural',
  targetLens: 'computational-ml',
  complexityTier: 4,
  isomorphism: ISO_SYMPLECTIC_OSCILLATOR_TO_HEAVY_BALL,
  sampleInput: {
    x: ['2', '-1'],
    v: ['0', '0'],
    predictedNextHeavyBallX: ['3/2', '0'],
    predictedNextHeavyBallXPrev: ['2', '-1'],
  },
  mustFailControls: [
    // Using explicit Euler instead of symplectic Euler / Heavy-Ball
    {
      x: ['2', '-1'],
      v: ['0', '0'],
      predictedNextHeavyBallX: ['2', '-1'],
      predictedNextHeavyBallXPrev: ['2', '-1'],
    },
    {
      x: ['2', '-1'],
      v: ['0', '0'],
      predictedNextHeavyBallX: ['3/2', '-1/2'],
      predictedNextHeavyBallXPrev: ['2', '-1'],
    },
  ],
  checkTransfer: (sub, iso) => {
    const sA: OscillatorState = { x: pvec(sub.x), v: pvec(sub.v) }
    const expected = iso.phiB(iso.mapForward(sA))
    const viaA = iso.mapForward(iso.phiA(sA))
    const pred: HeavyBallState = {
      x: pvec(sub.predictedNextHeavyBallX),
      xPrev: pvec(sub.predictedNextHeavyBallXPrev),
    }
    return iso.equalsB(expected, viaA) && iso.equalsB(pred, expected)
  },
})

export const PROBE_GD_TRAJECTORY_ANCHOR = defineAnchorProbe<
  { readonly trajectory: readonly (readonly [string, string])[] },
  readonly [BigRational, BigRational]
>({
  id: 'probe.canon.gd-trajectory-anchor',
  title: 'Exact Quadratic GD Reference Trajectory Parity Anchor',
  prompt:
    'Match the 4-step exact rational trajectory of gradient descent x_{k+1} = (I - eta H) x_k on H = diag(2, 6) from x_0 = [4, 4] at eta = 1/4.',
  targetNodeIds: ['inv.exponential-relaxation', 'inv.gd-stability-wall', 'portal.canon.heavy-ball-momentum'],
  lens: 'computational-ml',
  complexityTier: 3,
  sampleInput: {
    trajectory: gdTrajectory(
      mat([
        [2, 0],
        [0, 6],
      ]),
      [4, 4],
      q(1, 4),
      4,
    ).map((v) => [v[0].toString(), v[1].toString()] as const),
  },
  buildAnchor: (sub) => {
    const h = mat([
      [2, 0],
      [0, 6],
    ])
    const eta = q(1, 4)
    return {
      initial: [BigRational.of(4), BigRational.of(4)] as const,
      steps: 4,
      reference: (s) => {
        const next = gdTrajectory(h, [Q.parse(s[0].toString()), Q.parse(s[1].toString())], eta, 1)[1]
        return [BigRational.parse(next[0].toString()), BigRational.parse(next[1].toString())] as const
      },
      predicted: sub.trajectory.map((p) => [BigRational.parse(p[0]), BigRational.parse(p[1])] as const),
      distance: (a, b) => maxAbsQ([...a], [...b]),
      tolerance: BigRational.ZERO,
    }
  },
})

// ===========================================================================
// SPINE 2 PROBES: Discrete Scale, Modular Arithmetic, Normalization & FP8
// ===========================================================================

export interface MontgomeryBarrettSubmission {
  readonly modulus: string
  readonly fullRawRemainder: string
  readonly truncatedRawRemainder: string
  readonly canonicalResidue: string
  readonly montgomeryOverflowQuotient: string
}

export const PROBE_MONTGOMERY_BARRETT = defineExactProbe<MontgomeryBarrettSubmission>({
  id: 'probe.canon.montgomery-barrett-sharpness',
  title: 'Montgomery REDC Overflow & NTT-998244353 Barrett Two-Subtraction Sharpness Certificate',
  prompt:
    'For NTT prime N = 998244353 with a = N - 1, b = N - 7 (B = 2, k = 30), certify the full-product vs low-limb-truncated Barrett raw remainders, canonical residue 7, and the Montgomery T = (R + 1) N raw quotient 2N for N = 13, k = 4.',
  targetNodeIds: ['inv.exact-rational-modular-reduction', 'portal.canon.montgomery-barrett-ntt'],
  lens: 'mathematical-formal',
  complexityTier: 3,
  obstructionIds: ['obs.montgomery-even-modulus'],
  sampleInput: {
    modulus: '998244353',
    fullRawRemainder: '998244360',
    truncatedRawRemainder: '1996488713',
    canonicalResidue: '7',
    montgomeryOverflowQuotient: '26',
  },
  mustFailControls: [
    // Assuming truncated Barrett needs only 1 subtraction (raw < 2N)
    {
      modulus: '998244353',
      fullRawRemainder: '998244360',
      truncatedRawRemainder: '998244360',
      canonicalResidue: '7',
      montgomeryOverflowQuotient: '26',
    },
    // Off-by-1 residue
    {
      modulus: '998244353',
      fullRawRemainder: '998244360',
      truncatedRawRemainder: '1996488713',
      canonicalResidue: '8',
      montgomeryOverflowQuotient: '26',
    },
  ],
  check: (sub) => {
    const N = BigInt(sub.modulus)
    const prod = (N - 1n) * (N - 7n)
    const full = barrettReduce(prod, N, 2n, 30, false)
    const trunc = barrettReduce(prod, N, 2n, 30, true)
    const evenFail = montgomeryREDC(5n, 14n, 4)
    const oddOverflow = montgomeryREDC(17n * 13n, 13n, 4)
    return (
      full.holds &&
      trunc.holds &&
      full.corrections === 1 &&
      trunc.corrections === 2 &&
      full.rawRemainder === BigInt(sub.fullRawRemainder) &&
      trunc.rawRemainder === BigInt(sub.truncatedRawRemainder) &&
      full.result === BigInt(sub.canonicalResidue) &&
      trunc.result === BigInt(sub.canonicalResidue) &&
      !evenFail.invertible &&
      oddOverflow.t === BigInt(sub.montgomeryOverflowQuotient) &&
      oddOverflow.subtractions === 2
    )
  },
  diagnose: () => diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.montgomeryEvenModulus),
})

export interface WelfordCancellationSubmission {
  readonly offset: number
  readonly shifts: readonly number[]
  readonly claimedExactVariance: string
  readonly claimedNaiveFloatError: string
  readonly claimedWelfordError: string
}

export const PROBE_WELFORD_CANCELLATION = defineExactProbe<WelfordCancellationSubmission>({
  id: 'probe.canon.welford-cancellation-exact',
  title: 'IEEE-754 Catastrophic Cancellation vs Welford Exact Variance Certificate',
  prompt:
    'On dataset 10^9 + {4, 7, 13, 16}, certify exact population variance 45/2, the exact dyadic error of float64 naive E[X^2] - E[X]^2 (-301/2, returning -128), and Welford float64 error 0.',
  targetNodeIds: ['inv.floating-point-welford-variance', 'portal.canon.welford-sensor-stream'],
  lens: 'engineering-systems',
  complexityTier: 3,
  sampleInput: {
    offset: 1_000_000_000,
    shifts: [4, 7, 13, 16],
    claimedExactVariance: '45/2',
    claimedNaiveFloatError: '-301/2',
    claimedWelfordError: '0',
  },
  mustFailControls: [
    // Claiming naive float64 has zero error
    {
      offset: 1_000_000_000,
      shifts: [4, 7, 13, 16],
      claimedExactVariance: '45/2',
      claimedNaiveFloatError: '0',
      claimedWelfordError: '0',
    },
    // Confusing sample variance (30) with population variance (45/2)
    {
      offset: 1_000_000_000,
      shifts: [4, 7, 13, 16],
      claimedExactVariance: '30',
      claimedNaiveFloatError: '-301/2',
      claimedWelfordError: '0',
    },
  ],
  check: (sub) => {
    const data = sub.shifts.map((s) => sub.offset + s)
    const rep = welfordVsNaive(data)
    return (
      rep.holds &&
      rep.exact.eq(pq(sub.claimedExactVariance)) &&
      rep.naiveError.eq(pq(sub.claimedNaiveFloatError)) &&
      rep.welfordError.eq(pq(sub.claimedWelfordError))
    )
  },
})

export interface NormInvarianceSubmission {
  readonly batchSize: number
  readonly weightVector: readonly [string, string]
  readonly eta: string
  readonly claimedEffectiveStep: string
  readonly rmsCommutesHadamard: boolean
  readonly layerNormCommutesHadamard: boolean
}

export const PROBE_NORM_INVARIANCE = defineExactProbe<NormInvarianceSubmission>({
  id: 'probe.canon.norm-invariance-effective-lr',
  title: 'Normalization Symmetry Separation, BatchNorm Collapse & Effective LR Decay Certificate',
  prompt:
    'Verify BatchNorm B >= 2 requirement and 10^24 gap erasure, separate RMSNorm vs LayerNorm on the 4D orthogonal Hadamard matrix H_4 / 2 (which does not preserve 1_4), and certify effective step eta / ||w||^2 on Rayleigh scale-invariant weights.',
  targetNodeIds: ['inv.normalization-scale-orthogonal-invariance', 'portal.canon.layernorm-rmsnorm-geometry'],
  lens: 'computational-ml',
  complexityTier: 5,
  obstructionIds: ['obs.batchnorm-b1-collapse'],
  sampleInput: {
    batchSize: 2,
    weightVector: ['3', '4'],
    eta: '1/2',
    claimedEffectiveStep: '1/50',
    rmsCommutesHadamard: true,
    layerNormCommutesHadamard: false,
  },
  mustFailControls: [
    // Trusting BatchNorm at batchSize = 1
    {
      batchSize: 1,
      weightVector: ['3', '4'],
      eta: '1/2',
      claimedEffectiveStep: '1/50',
      rmsCommutesHadamard: true,
      layerNormCommutesHadamard: false,
    },
    // False claim that LayerNorm commutes with every orthogonal matrix
    {
      batchSize: 2,
      weightVector: ['3', '4'],
      eta: '1/2',
      claimedEffectiveStep: '1/50',
      rmsCommutesHadamard: true,
      layerNormCommutesHadamard: true,
    },
    // Forgetting 1/||w||^2 effective LR scaling (reporting raw eta = 1/2)
    {
      batchSize: 2,
      weightVector: ['3', '4'],
      eta: '1/2',
      claimedEffectiveStep: '1/2',
      rmsCommutesHadamard: true,
      layerNormCommutesHadamard: false,
    },
  ],
  check: (sub) => {
    if (sub.batchSize < 2) return false
    const bnSmall = batchNormChannel([7, 3])
    const bnHuge = batchNormChannel([Q.of(10n ** 24n + 7n), 3])
    // 4x4 rational orthogonal Hadamard matrix (1/2) [[1,1,1,1],[1,-1,1,-1],[1,1,-1,-1],[1,-1,-1,1]]
    const h4 = mat([
      [q(1, 2), q(1, 2), q(1, 2), q(1, 2)],
      [q(1, 2), q(-1, 2), q(1, 2), q(-1, 2)],
      [q(1, 2), q(1, 2), q(-1, 2), q(-1, 2)],
      [q(1, 2), q(-1, 2), q(-1, 2), q(1, 2)],
    ])
    const x4 = [q(1), q(2), q(3), q(6)]
    const rmsOk = rmsNormCommutes(h4, x4)
    const lnRep = layerNormCommutes(h4, x4)
    const stepRep = scaleInvariantStep(
      mat([
        [3, 1],
        [1, 2],
      ]),
      pvec(sub.weightVector),
      pq(sub.eta),
    )
    return (
      sameNormalized(bnSmall, bnHuge) &&
      rmsOk === sub.rmsCommutesHadamard &&
      rmsOk === true &&
      lnRep.commutes === sub.layerNormCommutesHadamard &&
      lnRep.commutes === false &&
      !lnRep.preservesOnesLine &&
      stepRep.orthogonal &&
      stepRep.inverseScaling &&
      stepRep.pythagoras &&
      stepRep.effectiveStep.eq(pq(sub.claimedEffectiveStep))
    )
  },
  diagnose: (sub) =>
    diagnoseBatchNormSmallBatch({
      batchSize: sub.batchSize,
      obstructionId: 'obs.batchnorm-b1-collapse',
      recommendedBridgeNodeIds: ['inv.normalization-scale-orthogonal-invariance'],
    }) ?? diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.batchNormSmallBatch),
})

export interface Fp8DelayedScalingSubmission {
  readonly historyAmax: string
  readonly liveAmax: string
  readonly marginBits: number
  readonly claimedNextScale: string
  readonly claimedScaledLive: string
  readonly claimedClipFree: boolean
}

export const PROBE_FP8_DELAYED_SCALING = defineExactProbe<Fp8DelayedScalingSubmission>({
  id: 'probe.canon.fp8-delayed-scaling-exact',
  title: 'FP8 E4M3 Delayed-Scaling Headroom & Amax Ring Certificate',
  prompt:
    'For E4M3 (max 448) with history amax P_t = 7 and live tensor amax A_{t+1} = 10, choose integer margin m >= 1 so s_{t+1} = 448 / (2^m * 7) avoids saturation, and certify exact scale 32 and scaled magnitude 320.',
  targetNodeIds: ['inv.fp8-delayed-scaling-amax', 'portal.canon.fp8-amax-trainer'],
  lens: 'computational-ml',
  complexityTier: 6,
  obstructionIds: ['obs.fp8-amax-spike-clipping'],
  sampleInput: {
    historyAmax: '7',
    liveAmax: '10',
    marginBits: 1,
    claimedNextScale: '32',
    claimedScaledLive: '320',
    claimedClipFree: true,
  },
  mustFailControls: [
    // Zero-margin configuration: scale 64 -> scaled 640 > 448 (overflows to NaN / clips to 448)
    {
      historyAmax: '7',
      liveAmax: '10',
      marginBits: 0,
      claimedNextScale: '64',
      claimedScaledLive: '640',
      claimedClipFree: true,
    },
    // Wrong scale arithmetic
    {
      historyAmax: '7',
      liveAmax: '10',
      marginBits: 1,
      claimedNextScale: '64',
      claimedScaledLive: '320',
      claimedClipFree: true,
    },
  ],
  check: (sub) => {
    const sched = delayedScaling([pq(sub.historyAmax), pq(sub.liveAmax)], 4, sub.marginBits, E4M3)
    const step1 = sched[1]
    const qNonSat = quantizeFp8(step1.scaledMax, E4M3, false)
    const clipFree = !step1.saturated && qNonSat.kind === 'finite'
    return (
      clipFree === true &&
      sub.claimedClipFree === true &&
      step1.guardHolds &&
      step1.scale.eq(pq(sub.claimedNextScale)) &&
      step1.scaledMax.eq(pq(sub.claimedScaledLive))
    )
  },
  diagnose: (sub) =>
    diagnoseFp8DelayedScalingAmax({
      historyAmaxes: [sub.historyAmax],
      currentValues: [sub.historyAmax, sub.liveAmax],
      fp8MaxRepresentable: '448',
      obstructionId: 'obs.fp8-amax-spike-clipping',
    }) ?? diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.fp8AmaxSpike),
})

export const PROBE_FP8_SPIKE_UNDERFLOW_SAMPLED: ProbeSpec<{ readonly spikeMagnitude: number }> = {
  ...defineSampledProbe<
    { readonly spikeMagnitude: number },
    { readonly spikedZeros: number; readonly cleanZeros: number }
  >({
    id: 'probe.canon.fp8-spike-underflow-sampled',
    title: 'FP8 Post-Spike H-Step Gradient Underflow Shadow vs Clean Null',
    prompt:
      'Across held-out seeded gradient streams, verify that a single 32768 outlier spike in an H = 12 amax history buffer flushes substantially more subsequent small gradients to zero in E4M3 than an unspiked twin stream.',
    targetNodeIds: ['inv.fp8-delayed-scaling-amax', 'portal.canon.fp8-amax-trainer'],
    lens: 'computational-ml',
    complexityTier: 6,
    seed: 20261220,
    replaySeeds: [20261221, 20261222],
    sampleInput: { spikeMagnitude: 32768 },
    buildClaim: (sub) => ({
      sampleSize: 30,
      heldOutFraction: '1/3',
      sample: (rng, n) =>
        Array.from({ length: n }, () => {
          const run = spikeUnderflow(rng.nextInt(1_000_000) + 1, 12, 32, sub.spikeMagnitude, E4M3)
          return { spikedZeros: run.underflowsAfterSpike, cleanZeros: run.underflowsNull }
        }),
      fit: () => null,
      statistic: (held) => held.reduce((acc, r) => acc + (r.spikedZeros - r.cleanZeros), 0) / held.length,
      nulls: [
        signFlipNull('flip_spike_vs_clean', (r) => ({ spikedZeros: r.cleanZeros, cleanZeros: r.spikedZeros })),
        uncoupledTwinNull('no_spike_twin', (rng: SplitMix64, n: number) =>
          Array.from({ length: n }, () => {
            const run = spikeUnderflow(rng.nextInt(1_000_000) + 1, 12, 32, 1, E4M3)
            return { spikedZeros: run.underflowsAfterSpike, cleanZeros: run.underflowsNull }
          }),
        ),
      ],
      nullDraws: 24,
      alpha: '1/20',
      minMargin: 50,
    }),
  }),
  nullModels: ['phase_sign_randomized', 'uncoupled_twin'],
}

export const PROBE_CLOCK_TO_MONTGOMERY_TRANSFER = defineTransferProbe<
  { readonly residue: string; readonly predictedMontgomeryNext: string },
  bigint,
  bigint
>({
  id: 'probe.canon.clock-to-montgomery-transfer',
  title: 'Clock Residue Multiplication -> Montgomery REDC Domain Transfer Probe',
  prompt:
    'Map residue a = 9 in Z_17 into the R = 32 Montgomery domain and predict the exact Montgomery representative after multiplying by c = 7 via REDC.',
  targetNodeIds: [
    'inv.modular-clock-quotient',
    'inv.exact-rational-modular-reduction',
    'portal.canon.clock-gear-buckets',
    'portal.canon.montgomery-barrett-ntt',
  ],
  lens: 'edumon-world',
  targetLens: 'mathematical-formal',
  complexityTier: 3,
  isomorphism: ISO_CLOCK_TO_MONTGOMERY,
  // 9 * 7 = 63 === 12 (mod 17); Montgomery rep of 12 is (12 * 32) mod 17 = 384 mod 17 = 10.
  sampleInput: { residue: '9', predictedMontgomeryNext: '10' },
  mustFailControls: [
    // Reporting raw residue 12 instead of Montgomery representative 10
    { residue: '9', predictedMontgomeryNext: '12' },
    { residue: '9', predictedMontgomeryNext: '11' },
  ],
  checkTransfer: (sub, iso) => {
    const a = BigInt(sub.residue)
    const pred = BigInt(sub.predictedMontgomeryNext)
    return iso.equalsB(pred, iso.phiB(iso.mapForward(a))) && iso.equalsB(pred, iso.mapForward(iso.phiA(a)))
  },
})

// ===========================================================================
// SPINE 3 PROBES: Information, Calibration & Exact Entropy Coding
// ===========================================================================

export interface BrierMurphySubmission {
  readonly pooledBrier: string
  readonly sharpBrier: string
  readonly sharpResolution: string
  readonly pooledEce: string
  readonly sharpEce: string
  readonly fisherRank3Class: number
}

export const PROBE_BRIER_MURPHY = defineExactProbe<BrierMurphySubmission>({
  id: 'probe.canon.brier-murphy-calibration',
  title: 'Brier Murphy Decomposition, Zero-ECE Separation & Softmax Fisher PSD Certificate',
  prompt:
    'For two groups of 8 outcomes with true frequencies 5/8 and 7/8, certify exact vector Brier scores and ECEs for pooled (3/4, 3/4) vs sharp (5/8, 7/8), exact resolution gain 1/32, and the rank of the 3-class softmax cross-entropy Fisher Hessian diag(p) - p p^T.',
  targetNodeIds: [
    'inv.proper-scoring-murphy-calibration',
    'inv.entropy-kl-fisher-curvature',
    'portal.canon.weather-forecast-brier',
    'portal.canon.mixup-label-interpolation',
  ],
  lens: 'economic-social',
  complexityTier: 3,
  obstructionIds: ['obs.ece-pooling-blindness'],
  sampleInput: {
    pooledBrier: '3/8',
    sharpBrier: '11/32',
    sharpResolution: '1/32',
    pooledEce: '0',
    sharpEce: '0',
    fisherRank3Class: 2,
  },
  mustFailControls: [
    // Assuming equal ECE = 0 implies equal Brier score
    {
      pooledBrier: '3/8',
      sharpBrier: '3/8',
      sharpResolution: '0',
      pooledEce: '0',
      sharpEce: '0',
      fisherRank3Class: 2,
    },
    // Assuming 3-class softmax Hessian has full rank 3 (ignores 1_3 nullvector)
    {
      pooledBrier: '3/8',
      sharpBrier: '11/32',
      sharpResolution: '1/32',
      pooledEce: '0',
      sharpEce: '0',
      fisherRank3Class: 3,
    },
  ],
  check: (sub) => {
    const pooled = brierMurphy([
      { report: [q(3, 4), q(1, 4)], counts: [5, 3] },
      { report: [q(3, 4), q(1, 4)], counts: [7, 1] },
    ])
    const sharp = brierMurphy([
      { report: [q(5, 8), q(3, 8)], counts: [5, 3] },
      { report: [q(7, 8), q(1, 8)], counts: [7, 1] },
    ])
    const fisher = softmaxCEHessianFromProbs([q(1, 2), q(1, 3), q(1, 6)])
    return (
      pooled.holds &&
      sharp.holds &&
      pooled.brier.eq(pq(sub.pooledBrier)) &&
      sharp.brier.eq(pq(sub.sharpBrier)) &&
      sharp.res.eq(pq(sub.sharpResolution)) &&
      pooled.ece.eq(pq(sub.pooledEce)) &&
      sharp.ece.eq(pq(sub.sharpEce)) &&
      fisher.holds &&
      fisher.psd &&
      fisher.rank === sub.fisherRank3Class
    )
  },
  diagnose: () => diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.ecePoolingBlindness),
})

export interface RansKraftViterbiSubmission {
  readonly dyadicExpectedLength: string
  readonly nonDyadicExpectedLength: string
  readonly viterbiOptimalProb: string
  readonly greedySuboptimalProb: string
}

export const PROBE_RANS_KRAFT_VITERBI = defineExactProbe<RansKraftViterbiSubmission>({
  id: 'probe.canon.rans-kraft-viterbi',
  title: 'rANS Numeral Bijection, Huffman Kraft Tightness & Unigram Viterbi Lattice Certificate',
  prompt:
    'Certify exact Huffman expected length on dyadic [4, 2, 1, 1] (7/4 bits = entropy) vs non-dyadic [45, 13, 12, 16, 9, 5] (56/25 bits > entropy), exhaustive rANS bijection D(C(s,x)) = (s,x) + [L, bL) streaming round-trip, and Viterbi 1/16 vs greedy 1/256 segmentation.',
  targetNodeIds: [
    'inv.prefix-kraft-rans-bijection',
    'inv.unigram-viterbi-lattice',
    'portal.canon.rans-viterbi-codec',
  ],
  lens: 'computational-ml',
  complexityTier: 5,
  obstructionIds: ['obs.greedy-tokenization-suboptimal'],
  sampleInput: {
    dyadicExpectedLength: '7/4',
    nonDyadicExpectedLength: '56/25',
    viterbiOptimalProb: '1/16',
    greedySuboptimalProb: '1/256',
  },
  mustFailControls: [
    // Reporting greedy parse probability 1/256 as optimal Viterbi probability
    {
      dyadicExpectedLength: '7/4',
      nonDyadicExpectedLength: '56/25',
      viterbiOptimalProb: '1/256',
      greedySuboptimalProb: '1/256',
    },
    {
      dyadicExpectedLength: '2',
      nonDyadicExpectedLength: '56/25',
      viterbiOptimalProb: '1/16',
      greedySuboptimalProb: '1/256',
    },
  ],
  check: (sub) => {
    const hDyadic = huffmanLengths([4, 2, 1, 1])
    const hNonDyadic = huffmanLengths([45, 13, 12, 16, 9, 5])
    const bij = ransBijectionCheck([3, 3, 2], 8, 128)
    const stream = ransStreamRoundTrip([0, 1, 2, 0, 2, 1, 1, 0, 2, 0, 1, 2], [3, 3, 2], 8)
    const gw = greedySuboptimalWitness()
    const vit = unigramViterbi(gw.text, gw.vocabProbs)
    return (
      hDyadic.holds &&
      hDyadic.kraft.eq(1) &&
      hDyadic.expectedLength.eq(pq(sub.dyadicExpectedLength)) &&
      hNonDyadic.holds &&
      hNonDyadic.strictLower &&
      hNonDyadic.expectedLength.eq(pq(sub.nonDyadicExpectedLength)) &&
      bij.holds &&
      stream.holds &&
      vit.holds &&
      gw.holds &&
      gw.optimalProb.eq(pq(sub.viterbiOptimalProb)) &&
      gw.greedyProb.eq(pq(sub.greedySuboptimalProb))
    )
  },
  diagnose: () => diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.greedyTokenizationTrap),
})

export const PROBE_RANS_STREAM_ANCHOR = defineAnchorProbe<{ readonly stateTrace: readonly string[] }, BigRational>({
  id: 'probe.canon.rans-stream-anchor',
  title: 'Exact rANS State Trajectory Parity Anchor',
  prompt:
    'Match the 4-step exact integer rANS state trace starting from x_0 = 1 encoding symbols [0, 1, 2, 0] with frequencies [3, 3, 2] (M = 8).',
  targetNodeIds: ['inv.prefix-kraft-rans-bijection', 'portal.canon.rans-viterbi-codec'],
  lens: 'computational-ml',
  complexityTier: 5,
  sampleInput: {
    stateTrace: ransEncode([0, 1, 2, 0], [3, 3, 2], 8, 1n).trace.map(String),
  },
  buildAnchor: (sub) => {
    const syms = [0, 1, 2, 0]
    const freqs = [3, 3, 2]
    return {
      initial: BigRational.of(1),
      steps: syms.length,
      reference: (state, t) => {
        const sym = syms[syms.length - 1 - t]
        const next = ransEncode([sym], freqs, 8, state.numerator).state
        return BigRational.of(next)
      },
      predicted: sub.stateTrace.map((s) => BigRational.parse(s)),
      distance: (a, b) => a.sub(b).abs(),
      tolerance: BigRational.ZERO,
    }
  },
})

export const PROBE_CLUES_TO_BAYES_TRANSFER = defineTransferProbe<
  { readonly priorLog2Odds: number; readonly predictedPosteriorProb: string },
  number,
  Q
>({
  id: 'probe.canon.clues-to-bayes-transfer',
  title: 'Additive Edumon Clue Log-Odds -> Multiplicative Bayes Posterior Transfer Probe',
  prompt:
    'Starting from prior log2-odds k = 1 (prior odds 2:1, p = 2/3) and observing a 4:1 diagnostic clue (+2 log2-odds bits), predict the exact posterior probability.',
  targetNodeIds: ['inv.bayes-odds-evidence', 'portal.canon.trait-clue-fair-test', 'portal.canon.weather-forecast-brier'],
  lens: 'edumon-world',
  targetLens: 'economic-social',
  complexityTier: 2,
  isomorphism: ISO_LOG_ODDS_TO_BAYES,
  sampleInput: { priorLog2Odds: 1, predictedPosteriorProb: '8/9' },
  mustFailControls: [
    // Adding probabilities linearly: min(1, 2/3 + 1/4) = 11/12
    { priorLog2Odds: 1, predictedPosteriorProb: '11/12' },
    { priorLog2Odds: 1, predictedPosteriorProb: '4/5' },
  ],
  checkTransfer: (sub, iso) => {
    const pred = pq(sub.predictedPosteriorProb)
    return (
      iso.equalsB(pred, iso.phiB(iso.mapForward(sub.priorLog2Odds))) &&
      iso.equalsB(pred, iso.mapForward(iso.phiA(sub.priorLog2Odds)))
    )
  },
})

// ===========================================================================
// SPINE 4 PROBES: Waves, Tomography, Fast Bilinear Rank & RoPE/YaRN
// ===========================================================================

export interface FourierTomographySubmission {
  readonly dft0Real: string
  readonly aliasedBaseFreq: number
  readonly rankAxisOnly: number
  readonly rankWithDiagonal: number
}

export const PROBE_FOURIER_TOMOGRAPHY = defineExactProbe<FourierTomographySubmission>({
  id: 'probe.canon.fourier-aliasing-tomography',
  title: 'Gaussian-Rational DFT_4, Nyquist Folding & Subsurface Tomography Null-Space Certificate',
  prompt:
    'Certify exact DFT_4 DC component on [1, 2, 3, 4], the aliased base frequency of k = 11 on N = 8 samples, and the 2x2 subsurface ray-matrix rank before (3, leaving checkerboard ghost) and after (4, unique) adding a diagonal ray.',
  targetNodeIds: [
    'inv.fourier-nyquist-aliasing',
    'inv.inverse-tomography-nullspace',
    'portal.canon.subsurface-cave-tomography',
  ],
  lens: 'physical-natural',
  complexityTier: 4,
  sampleInput: {
    dft0Real: '10',
    aliasedBaseFreq: 3,
    rankAxisOnly: 3,
    rankWithDiagonal: 4,
  },
  mustFailControls: [
    // Assuming 4 row/column sums on a 2x2 grid have full rank 4
    {
      dft0Real: '10',
      aliasedBaseFreq: 3,
      rankAxisOnly: 4,
      rankWithDiagonal: 4,
    },
    {
      dft0Real: '10',
      aliasedBaseFreq: 5,
      rankAxisOnly: 3,
      rankWithDiagonal: 4,
    },
  ],
  check: (sub) => {
    const d = dft4(vec([1, 2, 3, 4]))
    const al = aliasFrequency(11, 8)
    const tomo = tomographyNullSpace()
    return (
      d.holds &&
      d.X[0].re.eq(pq(sub.dft0Real)) &&
      d.X[0].im.isZero() &&
      al.holds &&
      al.alias === sub.aliasedBaseFreq &&
      al.folded === 3 &&
      tomo.holds &&
      tomo.rank === sub.rankAxisOnly &&
      tomo.rankWithDiagonal === sub.rankWithDiagonal
    )
  },
})

export interface WinogradStrassenSubmission {
  readonly winogradOutputs: readonly [string, string]
  readonly winogradMuls: number
  readonly strassenBlockMuls: number
}

export const PROBE_WINOGRAD_STRASSEN = defineExactProbe<WinogradStrassenSubmission>({
  id: 'probe.canon.winograd-strassen-vandermonde',
  title: 'Winograd F(2,3) Minimal Filtering, Non-Commutative Strassen & Vandermonde Growth Certificate',
  prompt:
    'For input tile [1, 2, 3, 4] and filter [1, 1/2, -1], certify exact Winograd F(2,3) outputs and 4-multiply count, 7-multiply non-commutative 2x2 block Strassen exactness, and Chebyshev-Lobatto conditioning advantage over equispaced Vandermonde nodes.',
  targetNodeIds: ['inv.bilinear-rank-winograd-strassen', 'portal.canon.winograd-strassen-kernels'],
  lens: 'computational-ml',
  complexityTier: 5,
  sampleInput: {
    winogradOutputs: ['-1', '-1/2'],
    winogradMuls: 4,
    strassenBlockMuls: 7,
  },
  mustFailControls: [
    {
      winogradOutputs: ['-1', '1/2'],
      winogradMuls: 4,
      strassenBlockMuls: 7,
    },
    {
      winogradOutputs: ['-1', '-1/2'],
      winogradMuls: 6,
      strassenBlockMuls: 8,
    },
  ],
  check: (sub) => {
    const wg = winogradF23(vec([1, 2, 3, 4]), [Q.ONE, Q.HALF, q(-1)])
    const st = strassenBlockCheck(
      mat([
        [1, 2, 0, -1],
        [3, 1, 2, 0],
        [0, -2, 1, 4],
        [5, 0, 1, 1],
      ]),
      mat([
        [2, 0, 1, 3],
        [1, -1, 0, 2],
        [4, 1, -3, 0],
        [0, 2, 1, 1],
      ]),
    )
    const vg = vandermondeGrowth(4, 8)
    return (
      wg.holds &&
      veq(wg.y, pvec(sub.winogradOutputs)) &&
      wg.multiplications === sub.winogradMuls &&
      st.holds &&
      !st.blocksCommute &&
      st.multiplications === sub.strassenBlockMuls &&
      vg.holds
    )
  },
})

export interface RopeYarnSubmission {
  readonly chosenRule: 'blind' | 'linear-pi' | 'yarn'
  readonly claimedFastSeparation: string
  readonly claimedSlowPair12Angle: string
}

export const PROBE_ROPE_YARN = defineExactProbe<RopeYarnSubmission>({
  id: 'probe.canon.rope-yarn-context-extension',
  title: 'RoPE Relative-Offset Equivariance & YaRN 4K->128K Wavelength Partition Certificate',
  prompt:
    'Extending a 32-component base-65536 head from 4096 to 131072 tokens (s = 32), choose the extension rule that preserves both unit-offset separation = 1 rad on fast pairs and max angle = 1 rad on slow pair 12.',
  targetNodeIds: ['inv.rope-yarn-wavelength-scaling', 'portal.canon.rope-yarn-long-context'],
  lens: 'computational-ml',
  complexityTier: 6,
  obstructionIds: ['obs.rope-linear-pi-high-freq-crush'],
  sampleInput: {
    chosenRule: 'yarn',
    claimedFastSeparation: '1',
    claimedSlowPair12Angle: '1',
  },
  mustFailControls: [
    // Naive Linear PI crushes fast local resolution to 1/32
    {
      chosenRule: 'linear-pi',
      claimedFastSeparation: '1/32',
      claimedSlowPair12Angle: '1',
    },
    // Blind extrapolation blows slow pair 12 out to 32 radians
    {
      chosenRule: 'blind',
      claimedFastSeparation: '1',
      claimedSlowPair12Angle: '32',
    },
  ],
  check: (sub) => {
    const rel = ropeRelativeLaw(q(1, 3), { re: q(2), im: q(-1) }, { re: q(3), im: q(4) }, 2, 7)
    const rep = ropeExtensionReport(sub.chosenRule)
    return (
      rel.holds &&
      rel.normPreserved &&
      rel.unit &&
      rep.fastestSeparation.eq(pq(sub.claimedFastSeparation)) &&
      rep.slowPairFinalAngle.eq(pq(sub.claimedSlowPair12Angle)) &&
      rep.fastestSeparation.eq(1) &&
      rep.slowPairFinalAngle.le(rep.slowPairTrainAngle) &&
      rep.fastPairsPreserved === rep.fastPairs
    )
  },
  diagnose: (sub) =>
    sub.chosenRule === 'linear-pi'
      ? (diagnoseRoPELinearInterpolation({
          extensionScale: '32',
          originalContextLength: 4096,
          baseTheta: 65536,
          headDim: 32,
          obstructionId: 'obs.rope-linear-pi-high-freq-crush',
        }) ?? undefined)
      : diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.ropeLinearPiHighFreqCrush),
})

export const PROBE_ROTOR_TO_ROPE_TRANSFER = defineTransferProbe<
  { readonly re: string; readonly im: string; readonly predictedRotatedPair: readonly [string, string] },
  { re: Q; im: Q },
  Vec
>({
  id: 'probe.canon.rotor-to-rope-transfer',
  title: 'Unit Complex Harmonic Rotor -> 2D Orthogonal RoPE Embedding Transfer Probe',
  prompt:
    'Map oscillator amplitude z = 5 + 0 i into a 2D RoPE query pair and predict the exact rotated pair under unit rational phase u = 3/5 + 4/5 i.',
  targetNodeIds: [
    'inv.harmonic-superposition-phase',
    'inv.rope-yarn-wavelength-scaling',
    'portal.canon.summit-clock-pendulum',
    'portal.canon.rope-yarn-long-context',
  ],
  lens: 'edumon-world',
  targetLens: 'computational-ml',
  complexityTier: 3,
  isomorphism: ISO_COMPLEX_ROTOR_TO_ROPE,
  sampleInput: {
    re: '5',
    im: '0',
    predictedRotatedPair: ['3', '4'],
  },
  mustFailControls: [
    // Sign flip on imaginary rotation direction
    { re: '5', im: '0', predictedRotatedPair: ['3', '-4'] },
    // Unnormalized tangent step [5, 5/2]
    { re: '5', im: '0', predictedRotatedPair: ['5', '5/2'] },
  ],
  checkTransfer: (sub, iso) => {
    const z = { re: pq(sub.re), im: pq(sub.im) }
    const pred = pvec(sub.predictedRotatedPair)
    return iso.equalsB(pred, iso.phiB(iso.mapForward(z))) && iso.equalsB(pred, iso.mapForward(iso.phiA(z)))
  },
})

// ===========================================================================
// SPINE 5 PROBES: Constraints, Dual Certificates, Matching & Token Pruning
// ===========================================================================

export interface FarkasLpKktSubmission {
  readonly farkasDualY: readonly [string, string]
  readonly lpPrimalX: readonly [string, string]
  readonly lpDualY: readonly [string, string, string]
  readonly claimedLpOptimum: string
  readonly claimedKktObjective: string
}

export const PROBE_FARKAS_LP_KKT = defineExactProbe<FarkasLpKktSubmission>({
  id: 'probe.canon.farkas-lp-kkt-duality',
  title: 'Farkas Infeasibility Witness, LP Strong Duality & Quadratic KKT Certificate',
  prompt:
    'Certify a Farkas dual witness y >= 0 for infeasible {x <= 1, -x <= -2}, zero-gap primal/dual optima for max 3x_1 + 2x_2 s.t. x_1 + x_2 <= 4, x_1 + 3x_2 <= 6, x_1 <= 3, x >= 0, and exact KKT minimum 1/4 on min (1/2)||x||^2 s.t. x_1 + x_2 >= 1.',
  targetNodeIds: [
    'inv.farkas-infeasibility-certificate',
    'inv.lagrange-kkt-duality',
    'portal.canon.resource-allocation-lp',
  ],
  lens: 'civic-practical',
  complexityTier: 4,
  sampleInput: {
    farkasDualY: ['1', '1'],
    lpPrimalX: ['3', '1'],
    lpDualY: ['2', '0', '1'],
    claimedLpOptimum: '11',
    claimedKktObjective: '1/4',
  },
  mustFailControls: [
    // Non-optimal primal feasible point [2, 1] -> objective 8 != dual 11 (duality gap 3 > 0)
    {
      farkasDualY: ['1', '1'],
      lpPrimalX: ['2', '1'],
      lpDualY: ['2', '0', '1'],
      claimedLpOptimum: '11',
      claimedKktObjective: '1/4',
    },
    // Negative Farkas multiplier violates y >= 0
    {
      farkasDualY: ['-1', '-1'],
      lpPrimalX: ['3', '1'],
      lpDualY: ['2', '0', '1'],
      claimedLpOptimum: '11',
      claimedKktObjective: '1/4',
    },
  ],
  check: (sub) => {
    const fk = farkasCertificate(mat([[1], [-1]]), vec([1, -2]), pvec(sub.farkasDualY))
    const lp = lpDualityCheck(
      vec([3, 2]),
      mat([
        [1, 1],
        [1, 3],
        [1, 0],
      ]),
      vec([4, 6, 3]),
      pvec(sub.lpPrimalX),
      pvec(sub.lpDualY),
    )
    const kk = kktCheck(eye(2), vec([0, 0]), mat([[-1, -1]]), vec([-1]), [Q.HALF, Q.HALF], [Q.HALF])
    return (
      fk.holds &&
      lp.holds &&
      lp.primalObjective.eq(pq(sub.claimedLpOptimum)) &&
      kk.holds &&
      kk.objective.eq(pq(sub.claimedKktObjective))
    )
  },
})

export interface KonigTomeSubmission {
  readonly konigSize: number
  readonly plainMergedAttention: string
  readonly proportionalMergedAttention: string
  readonly quadraticWorkRatio: string
}

export const PROBE_KONIG_TOME = defineExactProbe<KonigTomeSubmission>({
  id: 'probe.canon.konig-tome-proportional-attention',
  title: 'Konig Matching-Cover Equality & ToMe Mass-Preserving Proportional Attention Certificate',
  prompt:
    'Certify Konig matching = vertex cover cardinality on adjacency [[0, 1], [0], [0]], and on the 3-token equal-logit anchor with values (1, 1, 0) certify plain merged output (1/2), proportional merged output (2/3), and quadratic work fraction (4/9).',
  targetNodeIds: [
    'inv.bipartite-konig-matching',
    'inv.tome-bipartite-proportional-attention',
    'portal.canon.bipartite-assignment-dispatch',
    'portal.canon.tome-token-pruning',
  ],
  lens: 'computational-ml',
  complexityTier: 6,
  obstructionIds: ['obs.tome-unweighted-attention-drift'],
  sampleInput: {
    konigSize: 2,
    plainMergedAttention: '1/2',
    proportionalMergedAttention: '2/3',
    quadraticWorkRatio: '4/9',
  },
  mustFailControls: [
    // Claiming unweighted merge preserves 2/3
    {
      konigSize: 2,
      plainMergedAttention: '2/3',
      proportionalMergedAttention: '2/3',
      quadraticWorkRatio: '4/9',
    },
    // Reporting linear token ratio 2/3 instead of quadratic attention work ratio (2/3)^2 = 4/9
    {
      konigSize: 2,
      plainMergedAttention: '1/2',
      proportionalMergedAttention: '2/3',
      quadraticWorkRatio: '2/3',
    },
  ],
  check: (sub) => {
    const kc = konigCertificate([[0, 1], [0], [0]])
    const ta = tomeAttentionAnchor()
    return (
      kc.holds &&
      kc.matchingSize === sub.konigSize &&
      ta.holds &&
      ta.mergedPlain.eq(pq(sub.plainMergedAttention)) &&
      ta.mergedProportional.eq(pq(sub.proportionalMergedAttention)) &&
      ta.workFraction.eq(pq(sub.quadraticWorkRatio))
    )
  },
  diagnose: () => diagnoseFromBoundaryObstruction(CANON_OBSTRUCTIONS.tomeUnweightedAttentionDrift),
})

export const PROBE_LEVER_TO_MIXUP_TRANSFER = defineTransferProbe<
  {
    readonly m1: string
    readonly m2: string
    readonly x1: string
    readonly x2: string
    readonly predictedShiftedFulcrum: string
    readonly predictedMixupLambda: string
  },
  TwoMassBeamState,
  BarycentricMixupState
>({
  id: 'probe.canon.lever-to-mixup-transfer',
  title: 'Mechanical Two-Mass Fulcrum -> Barycentric Mixup Convex Combination Transfer Probe',
  prompt:
    'Given masses m_1 = 1, m_2 = 3 at x_1 = 0, x_2 = 8 under frame transform x -> 2x + 3, predict the exact Mixup weight lambda = m_1 / (m_1 + m_2) and shifted zero-torque fulcrum.',
  targetNodeIds: [
    'inv.torque-balance',
    'inv.convex-combination-barycentric',
    'portal.canon.limiting-bottleneck-lever',
    'portal.canon.mixup-label-interpolation',
  ],
  lens: 'edumon-world',
  targetLens: 'computational-ml',
  complexityTier: 2,
  isomorphism: ISO_LEVER_TORQUE_TO_MIXUP,
  // Original fulcrum = (1*0 + 3*8)/4 = 6; shifted = 2*6 + 3 = 15, lambda = 1/4.
  sampleInput: {
    m1: '1',
    m2: '3',
    x1: '0',
    x2: '8',
    predictedShiftedFulcrum: '15',
    predictedMixupLambda: '1/4',
  },
  mustFailControls: [
    // Unweighted midpoint: 2*4 + 3 = 11
    {
      m1: '1',
      m2: '3',
      x1: '0',
      x2: '8',
      predictedShiftedFulcrum: '11',
      predictedMixupLambda: '1/2',
    },
    // Inverted mass ratio 3/4 -> fulcrum 2*2 + 3 = 7
    {
      m1: '1',
      m2: '3',
      x1: '0',
      x2: '8',
      predictedShiftedFulcrum: '7',
      predictedMixupLambda: '3/4',
    },
  ],
  checkTransfer: (sub, iso) => {
    const sA: TwoMassBeamState = { m1: pq(sub.m1), m2: pq(sub.m2), x1: pq(sub.x1), x2: pq(sub.x2) }
    const expected = iso.phiB(iso.mapForward(sA))
    const viaA = iso.mapForward(iso.phiA(sA))
    return (
      iso.equalsB(expected, viaA) &&
      expected.center.eq(pq(sub.predictedShiftedFulcrum)) &&
      expected.lam.eq(pq(sub.predictedMixupLambda))
    )
  },
})

export const PROBE_DISPATCH_TO_TOME_TRANSFER = defineTransferProbe<
  {
    readonly weights: readonly [string, string, string, string]
    readonly values: readonly [string, string, string, string]
    readonly predictedReweightedAttention: string
  },
  UnmergedDispatchState,
  MergedTomeState
>({
  id: 'probe.canon.dispatch-to-tome-transfer',
  title: 'Replicated Dispatch Units -> Mass-Preserving ToMe Attention Transfer Probe',
  prompt:
    'Given 4 units with twin pair (0, 1) having weights [1, 1, 1, 1] and values [3, 3, 0, 1], reweighted by query multipliers [2, 2, 1, 3], predict the exact merged 3-cluster proportional attention output.',
  targetNodeIds: [
    'inv.tome-bipartite-proportional-attention',
    'portal.canon.bipartite-assignment-dispatch',
    'portal.canon.tome-token-pruning',
  ],
  lens: 'engineering-systems',
  targetLens: 'computational-ml',
  complexityTier: 6,
  isomorphism: ISO_DISPATCH_TO_PROPORTIONAL_TOME,
  // Reweighted unmerged weights: [2, 2, 1, 3] (sum = 8); weighted value sum = 2*3 + 2*3 + 1*0 + 3*1 = 15 => 15/8.
  sampleInput: {
    weights: ['1', '1', '1', '1'],
    values: ['3', '3', '0', '1'],
    predictedReweightedAttention: '15/8',
  },
  mustFailControls: [
    // Unweighted merge drops s_0 = 2: weights [2, 1, 3] (sum = 6), num = 2*3 + 0 + 3 = 9 => 9/6 = 3/2
    {
      weights: ['1', '1', '1', '1'],
      values: ['3', '3', '0', '1'],
      predictedReweightedAttention: '3/2',
    },
    {
      weights: ['1', '1', '1', '1'],
      values: ['3', '3', '0', '1'],
      predictedReweightedAttention: '7/4',
    },
  ],
  checkTransfer: (sub, iso) => {
    const sA: UnmergedDispatchState = {
      weights: [pq(sub.weights[0]), pq(sub.weights[1]), pq(sub.weights[2]), pq(sub.weights[3])],
      values: [pq(sub.values[0]), pq(sub.values[1]), pq(sub.values[2]), pq(sub.values[3])],
    }
    const expected = iso.phiB(iso.mapForward(sA))
    const viaA = iso.mapForward(iso.phiA(sA))
    return iso.equalsB(expected, viaA) && expected.attentionOut.eq(pq(sub.predictedReweightedAttention))
  },
})

export const CANON_TYPED_PROBES = {
  gdStabilityWall: PROBE_GD_STABILITY_WALL,
  polyakHeavyBall: PROBE_POLYAK_HEAVY_BALL,
  rotatedRavinePreconditioning: PROBE_ROTATED_RAVINE_PRECONDITIONING,
  muonNewtonSchulz: PROBE_MUON_NEWTON_SCHULZ,
  markovBarbellCheeger: PROBE_MARKOV_BARBELL_CHEEGER,
  stochasticRavineSampled: PROBE_STOCHASTIC_RAVINE_SAMPLED,
  oscillatorToHeavyBallTransfer: PROBE_OSCILLATOR_TO_HEAVY_BALL_TRANSFER,
  gdTrajectoryAnchor: PROBE_GD_TRAJECTORY_ANCHOR,
  montgomeryBarrett: PROBE_MONTGOMERY_BARRETT,
  welfordCancellation: PROBE_WELFORD_CANCELLATION,
  normInvariance: PROBE_NORM_INVARIANCE,
  fp8DelayedScaling: PROBE_FP8_DELAYED_SCALING,
  fp8SpikeUnderflowSampled: PROBE_FP8_SPIKE_UNDERFLOW_SAMPLED,
  clockToMontgomeryTransfer: PROBE_CLOCK_TO_MONTGOMERY_TRANSFER,
  brierMurphy: PROBE_BRIER_MURPHY,
  ransKraftViterbi: PROBE_RANS_KRAFT_VITERBI,
  ransStreamAnchor: PROBE_RANS_STREAM_ANCHOR,
  cluesToBayesTransfer: PROBE_CLUES_TO_BAYES_TRANSFER,
  fourierTomography: PROBE_FOURIER_TOMOGRAPHY,
  winogradStrassen: PROBE_WINOGRAD_STRASSEN,
  ropeYarn: PROBE_ROPE_YARN,
  rotorToRopeTransfer: PROBE_ROTOR_TO_ROPE_TRANSFER,
  farkasLpKkt: PROBE_FARKAS_LP_KKT,
  konigTome: PROBE_KONIG_TOME,
  leverToMixupTransfer: PROBE_LEVER_TO_MIXUP_TRANSFER,
  dispatchToTomeTransfer: PROBE_DISPATCH_TO_TOME_TRANSFER,
} as const

export const CANON_PROBES: readonly ProbeSpec[] = [
  eraseProbe(PROBE_GD_STABILITY_WALL),
  eraseProbe(PROBE_POLYAK_HEAVY_BALL),
  eraseProbe(PROBE_ROTATED_RAVINE_PRECONDITIONING),
  eraseProbe(PROBE_MUON_NEWTON_SCHULZ),
  eraseProbe(PROBE_MARKOV_BARBELL_CHEEGER),
  eraseProbe(PROBE_STOCHASTIC_RAVINE_SAMPLED),
  eraseProbe(PROBE_OSCILLATOR_TO_HEAVY_BALL_TRANSFER),
  eraseProbe(PROBE_GD_TRAJECTORY_ANCHOR),
  eraseProbe(PROBE_MONTGOMERY_BARRETT),
  eraseProbe(PROBE_WELFORD_CANCELLATION),
  eraseProbe(PROBE_NORM_INVARIANCE),
  eraseProbe(PROBE_FP8_DELAYED_SCALING),
  eraseProbe(PROBE_FP8_SPIKE_UNDERFLOW_SAMPLED),
  eraseProbe(PROBE_CLOCK_TO_MONTGOMERY_TRANSFER),
  eraseProbe(PROBE_BRIER_MURPHY),
  eraseProbe(PROBE_RANS_KRAFT_VITERBI),
  eraseProbe(PROBE_RANS_STREAM_ANCHOR),
  eraseProbe(PROBE_CLUES_TO_BAYES_TRANSFER),
  eraseProbe(PROBE_FOURIER_TOMOGRAPHY),
  eraseProbe(PROBE_WINOGRAD_STRASSEN),
  eraseProbe(PROBE_ROPE_YARN),
  eraseProbe(PROBE_ROTOR_TO_ROPE_TRANSFER),
  eraseProbe(PROBE_FARKAS_LP_KKT),
  eraseProbe(PROBE_KONIG_TOME),
  eraseProbe(PROBE_LEVER_TO_MIXUP_TRANSFER),
  eraseProbe(PROBE_DISPATCH_TO_TOME_TRANSFER),
]
