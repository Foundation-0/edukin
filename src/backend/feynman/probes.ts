/**
 * Four-Class Epistemic Probes (`exact`, `sampled`, `anchor`, `transfer`) &
 * Feynman Teach-Back Probes for the Game Theory & First-Principles Spine.
 *
 * Every exact probe runs strictly over BigInt-backed rationals `Q` with zero
 * floating-point tolerances, mandatory R3 must-fail negative controls, and
 * Law 2b Steelman misconception diagnostics.
 */

import { Q, vec, veq, type QVec } from '../aletheia/rational'
import {
  defineAnchorProbe,
  defineExactProbe,
  defineSampledProbe,
  eraseProbe,
  maxAbsQ,
  permutationNull,
  type SplitMix64,
} from '../aletheia/oracles'
import { defineTransferProbe } from '../aletheia/isomorphism'
import { diagnoseFromBoundaryObstruction } from '../aletheia/steelman'
import type { ProbeSpec } from '../types'
import { FP_TREE_MIXED_NASH_EQUILIBRIUM } from './first-principles'
import {
  evaluateFeynmanTeachBack,
  type TeachBackSubmission,
} from './feynman-method'
import {
  FEYNMAN_ISOMORPHISM_BY_ID,
  ISO_MINIMAX_LP_SADDLE,
  ISO_POTENTIAL_KIRCHHOFF_NETWORK,
  ISO_REPLICATOR_HEDGE_MIRROR_DESCENT,
  ISO_SHAPLEY_FIELDWORK_ML,
  OBS_BRAESS_PARADOX_ROUTING,
  OBS_CYCLIC_NO_PURE_NASH,
  OBS_IMPROPER_LINEAR_OVERCONFIDENCE,
  OBS_NEUTRAL_CYCLE_NOT_ESS,
  OBS_PRISONERS_DILEMMA_PARETO,
  analyze2x2CoordinationDominance,
  attributeEdumonFieldworkSynergy,
  brierTruthfulnessGap,
  buildBraessParadoxWitness,
  edumonTacticalEncounterGame,
  findPureNashEquilibria,
  hawkDoveGame,
  iteratedStrictDominance,
  logLossTruthfulnessInterval,
  multiplicativeWeightsBase2Step,
  nonCredibleThreatEntryGame,
  prisonersDilemmaGame,
  replicatorEulerStep,
  rockPaperScissorsGame,
  stagHuntGame,
  verifyESS,
  verifyNashEquilibrium,
  verifySubgamePerfectEquilibrium,
  verifyVCGDominantStrategyTruthfulness,
  zeroSumGameToPrimalDualLP,
  type ClonalPopulationState,
  type FieldworkTwoPartnerGameState,
  type HedgeMirrorDescentState,
  type LinearCongestionBranchState,
  type MlTwoFeatureAblationState,
  type ParallelOhmicBranchState,
  type PrimalDualLpSaddleState,
  type ZeroSumPositiveGameState,
} from './game-theory'

// ---------------------------------------------------------------------------
// 1. Foundations, Dominance, Backward Induction & Exact Mixed Nash Probes
// ---------------------------------------------------------------------------

export interface DominanceAndCoordinationSubmission {
  readonly pdDominantNash: readonly [number, number]
  readonly pdNashIsParetoOptimal: boolean
  readonly stagPayoffDominantIndex: 0 | 1
  readonly stagRiskDominantIndex: 0 | 1
  readonly stagTrustThreshold: string
}

export const PROBE_DOMINANCE_STAG_HUNT = defineExactProbe<DominanceAndCoordinationSubmission>({
  id: 'probe.feynman.prisoners-dilemma-stag-hunt',
  title: 'Dominance, Prisoner\'s Dilemma Pareto Gap & Stag Hunt Risk Threshold',
  prompt:
    'Identify the unique strictly dominant Nash profile in Prisoner\'s Dilemma, state whether it is Pareto optimal, and give the exact Stag Hunt risk-dominant action and rational trust threshold p*.',
  targetNodeIds: [
    'inv.strategic-dominance',
    'portal.feynman.sunleaf-battle-anticipation',
    'portal.feynman.prisoners-dilemma-commons',
  ],
  lens: 'economic-social',
  complexityTier: 2,
  expectedRegime: '2x2 simultaneous non-cooperative games',
  obstructionIds: [OBS_PRISONERS_DILEMMA_PARETO.id],
  sampleInput: {
    pdDominantNash: [1, 1],
    pdNashIsParetoOptimal: false,
    stagPayoffDominantIndex: 0,
    stagRiskDominantIndex: 1,
    stagTrustThreshold: '3/4',
  },
  mustFailControls: [
    {
      // Naive belief that individual dominant choices yield Pareto optimality
      pdDominantNash: [1, 1],
      pdNashIsParetoOptimal: true,
      stagPayoffDominantIndex: 0,
      stagRiskDominantIndex: 1,
      stagTrustThreshold: '3/4',
    },
    {
      // Confusing payoff dominance with risk dominance and Perturbing threshold by 1/1000
      pdDominantNash: [1, 1],
      pdNashIsParetoOptimal: false,
      stagPayoffDominantIndex: 0,
      stagRiskDominantIndex: 0,
      stagTrustThreshold: '751/1000',
    },
  ],
  check: (sub) => {
    const pd = prisonersDilemmaGame()
    const dom = iteratedStrictDominance(pd)
    const pure = findPureNashEquilibria(pd)
    const stag = analyze2x2CoordinationDominance(stagHuntGame())
    return (
      dom.survivingRowIndices.length === 1 &&
      dom.survivingColIndices.length === 1 &&
      sub.pdDominantNash[0] === dom.survivingRowIndices[0] &&
      sub.pdDominantNash[1] === dom.survivingColIndices[0] &&
      pure.length === 1 &&
      sub.pdNashIsParetoOptimal === pure[0].isParetoOptimal &&
      sub.stagPayoffDominantIndex === stag.payoffDominantIndex &&
      sub.stagRiskDominantIndex === stag.riskDominantIndex &&
      Q.of(sub.stagTrustThreshold).eq(stag.stagRiskThresholdForRow)
    )
  },
  diagnose: () =>
    diagnoseFromBoundaryObstruction(OBS_PRISONERS_DILEMMA_PARETO, {
      winningTransformFamily: 'T2_AFFINE_BREGMAN',
      recommendedBridgeNodeIds: ['inv.proper-scoring-truthfulness'],
    }),
  tags: ['feynman', 'game-theory', 'dominance'],
})

export const PROBE_BACKWARD_INDUCTION_SPE = defineExactProbe<Readonly<Record<string, string>>>({
  id: 'probe.feynman.backward-induction-spe',
  title: 'Backward Induction & Pruning of Non-Credible Threats',
  prompt:
    'Submit the unique Subgame-Perfect Equilibrium action profile for the Sequential Valley Grove Entry game.',
  targetNodeIds: [
    'inv.backward-induction-subgame',
    'portal.feynman.sequential-grove-entry',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 3,
  expectedRegime: 'Finite perfect-information extensive-form trees',
  sampleInput: {
    'node.entrant': 'Enter Valley Grove',
    'node.incumbent': 'Share Grove',
  },
  mustFailControls: [
    {
      // Non-credible threat Nash equilibrium that collapses off-path
      'node.entrant': 'Stay Out',
      'node.incumbent': 'Destructive Fight',
    },
    {
      'node.entrant': 'Enter Valley Grove',
      'node.incumbent': 'Destructive Fight',
    },
  ],
  check: (profile) => verifySubgamePerfectEquilibrium(nonCredibleThreatEntryGame(), profile),
  tags: ['feynman', 'game-theory', 'backward-induction'],
})

export interface MixedNashSubmission {
  readonly rowStrategy: readonly string[]
  readonly colStrategy: readonly string[]
  readonly expectedRowValue: string
}

export const PROBE_MIXED_NASH_EXACT = defineExactProbe<MixedNashSubmission>({
  id: 'probe.feynman.mixed-nash-exact',
  title: 'Exact BigRational 3x3 Mixed-Strategy Nash & Support Indifference',
  prompt:
    'Compute the exact rational mixed-strategy Nash equilibrium (x*, y*) and game value for the 3x3 Sunleaf Strike/Shield/Feint encounter [[0, -2, 3], [3, 0, -2], [-2, 2, 0]].',
  targetNodeIds: [
    'inv.nash-fixed-point-indifference',
    'portal.feynman.tactical-mixed-equilibrium',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 4,
  expectedRegime: 'Zero-sum and bimatrix normal-form games under independent mixing',
  obstructionIds: [OBS_CYCLIC_NO_PURE_NASH.id],
  // Let's verify exact weights for A = [[0, -2, 3], [3, 0, -2], [-2, 2, 0]]:
  // Nullspace of A: row0: -2 y1 + 3 y2 = 0 => y1 = 3t, y2 = 2t; row1: 3 y0 - 2 y2 = 0 => 3 y0 = 4t => y = (4, 9, 6)/19? Wait: row2: -2(4) + 2(9) = +10 != 0!
  // Let's check v != 0!
  // Row0 = Row1: -2 y1 + 3 y2 = 3 y0 - 2 y2 => 3 y0 + 2 y1 - 5 y2 = 0
  // Row1 = Row2: 3 y0 - 2 y2 = -2 y0 + 2 y1 => 5 y0 - 2 y1 - 2 y2 = 0
  // Sum: 8 y0 - 7 y2 = 0 => y0 = 7, y2 = 8 => 2 y1 = 5(7) - 2(8) = 35 - 16 = 19 => y1 = 19/2 => y = (14, 19, 16) / 49!
  // Check A y:
  // (Ay)_0 = (-38 + 48)/49 = 10/49
  // (Ay)_1 = (42 - 32)/49 = 10/49
  // (Ay)_2 = (-28 + 38)/49 = 10/49 !!
  // Check x^T A = (10/49, 10/49, 10/49):
  // Col0: 3 x1 - 2 x2 = v, Col1: -2 x0 + 2 x2 = v, Col2: 3 x0 - 2 x1 = v
  // Col0 = Col1: 3 x1 - 2 x2 = -2 x0 + 2 x2 => 2 x0 + 3 x1 - 4 x2 = 0
  // Col1 = Col2: -2 x0 + 2 x2 = 3 x0 - 2 x1 => 5 x0 - 2 x1 - 2 x2 = 0 => 10 x0 - 4 x1 - 4 x2 = 0
  // Subtract: 8 x0 - 7 x1 = 0 => x0 = 7, x1 = 8 => 2 x2 = 5(7) - 2(8) = 19 => x = (14, 16, 19) / 49!
  // Check (x^T A):
  // col0: (3*16 - 2*19)/49 = (48 - 38)/49 = 10/49!
  // col1: (-2*14 + 2*19)/49 = (-28 + 38)/49 = 10/49!
  // col2: (3*14 - 2*16)/49 = (42 - 32)/49 = 10/49!
  sampleInput: {
    rowStrategy: ['2/7', '16/49', '19/49'],
    colStrategy: ['2/7', '19/49', '16/49'],
    expectedRowValue: '10/49',
  },
  mustFailControls: [
    {
      // Naive uniform 1/3 mix fails asymmetric payoffs
      rowStrategy: ['1/3', '1/3', '1/3'],
      colStrategy: ['1/3', '1/3', '1/3'],
      expectedRowValue: '0',
    },
    {
      // Pure strategy fails cyclic counter-moves
      rowStrategy: ['1', '0', '0'],
      colStrategy: ['0', '1', '0'],
      expectedRowValue: '-2',
    },
    {
      // Subtle off-by-1/4900 perturbation
      rowStrategy: ['1401/4900', '1599/4900', '19/49'],
      colStrategy: ['14/49', '19/49', '16/49'],
      expectedRowValue: '10/49',
    },
  ],
  check: (sub) => {
    const game = edumonTacticalEncounterGame()
    const cert = verifyNashEquilibrium(game, sub.rowStrategy, sub.colStrategy)
    return cert.isNash && cert.rowExpectedPayoff.eq(Q.of(sub.expectedRowValue))
  },
  diagnose: () =>
    diagnoseFromBoundaryObstruction(OBS_CYCLIC_NO_PURE_NASH, {
      winningTransformFamily: 'T2_AFFINE_BREGMAN',
      recommendedBridgeNodeIds: ['inv.nash-fixed-point-indifference'],
    }),
  tags: ['feynman', 'game-theory', 'nash-exact'],
})

export const PROBE_FEYNMAN_TEACHBACK_NASH = defineExactProbe<TeachBackSubmission>({
  id: 'probe.feynman.teachback-nash',
  title: 'Feynman Teach-Back Probe: Plain-Language Mixed-Strategy Indifference',
  prompt:
    'Explain to Horolune in plain language why players randomize in cyclic games and why every active move in a mixed strategy must earn the exact same average payoff, stating all assumptions.',
  targetNodeIds: [
    'inv.nash-fixed-point-indifference',
    'portal.feynman.tactical-mixed-equilibrium',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 4,
  expectedRegime: 'Independent simultaneous randomization without binding contracts',
  sampleInput: {
    conceptId: FP_TREE_MIXED_NASH_EQUILIBRIUM.id,
    companionId: 'luna',
    plainExplanation:
      'A randomized mix splits probability weights that sum to one across moves. Under independent randomization in a simultaneous non-cooperative game without binding contracts, average payoff is the weighted sum of move pairs. Because any predictable pure move gets countered in a cycle, a stable best response where no player gains by switching alone requires every active support move to earn equal payoff so the player is indifferent rather than shifting weight.',
    statedAssumptions: [
      'Players randomize independently without a shared public signal',
      'Non-cooperative simultaneous choice with unilateral deviations freely available',
    ],
    causalChain: [
      {
        from: 'probability weights summing to one',
        to: 'weighted sum expected payoff',
        mechanism:
          'Independent move probabilities multiply to give the average expected payoff across pairs.',
        assumptionStated: 'Independent randomization P(I,J) = x_i * y_j',
      },
      {
        from: 'cyclic counter moves with no unilateral gain best response',
        to: 'predictable pure move fails',
        mechanism:
          'In a counter cycle, any deterministic pure choice lets the opponent switch unilateral best response to win.',
        assumptionStated: 'Non-cooperative simultaneous moves',
      },
      {
        from: 'predictable pure move fails',
        to: 'equal payoff indifferent support linear system',
        mechanism:
          'If one active move paid more than another, shifting weight to it would increase average payoff, so active moves must give equal payoff.',
      },
    ],
  },
  mustFailControls: [
    {
      // Black-box jargon lock failure: invokes "Nash" and "equilibrium" without unpacking
      conceptId: FP_TREE_MIXED_NASH_EQUILIBRIUM.id,
      companionId: 'luna',
      plainExplanation: 'It is a Nash equilibrium because of equilibrium properties.',
      causalChain: [
        {
          from: 'Nash equilibrium',
          to: 'equilibrium',
          mechanism: 'Nash equilibrium implies equilibrium.',
        },
      ],
    },
    {
      // Circular causal loop A -> B -> A
      conceptId: FP_TREE_MIXED_NASH_EQUILIBRIUM.id,
      companionId: 'luna',
      plainExplanation:
        'Players switch unilateral weights summing to one to get equal payoff.',
      causalChain: [
        {
          from: 'equal payoff support',
          to: 'probability weights',
          mechanism: 'Equal payoff sets weights.',
        },
        {
          from: 'probability weights',
          to: 'equal payoff support',
          mechanism: 'Weights set equal payoff.',
        },
      ],
    },
  ],
  check: (sub) => {
    const rep = evaluateFeynmanTeachBack(sub, {
      tree: FP_TREE_MIXED_NASH_EQUILIBRIUM,
      isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID,
    })
    return rep.overallPassed
  },
  diagnose: (sub) => {
    const rep = evaluateFeynmanTeachBack(sub, {
      tree: FP_TREE_MIXED_NASH_EQUILIBRIUM,
      isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID,
    })
    return rep.step2CausalGaps.steelmanDiagnosis ?? undefined
  },
  tags: ['feynman', 'teach-back', 'jargon-gate'],
})

// Attach optional firstPrinciplesLinks & feynmanTeachback metadata from types.ts
export const PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED: ProbeSpec<TeachBackSubmission> = {
  ...PROBE_FEYNMAN_TEACHBACK_NASH,
  firstPrinciplesLinks: FP_TREE_MIXED_NASH_EQUILIBRIUM.axiomLinks,
  feynmanTeachback: {
    bannedJargonTokens: ['nash', 'equilibrium'],
    requiredMechanismSteps: FP_TREE_MIXED_NASH_EQUILIBRIUM.steps.map((s) => s.id),
    reEntryPortalId: 'portal.feynman.sunleaf-battle-anticipation',
    crossLensTarget: 'computational-ml',
  },
}

// ---------------------------------------------------------------------------
// 2. Minimax <-> LP Saddle Duality & Transfer Probes
// ---------------------------------------------------------------------------

export interface MinimaxLpSubmission {
  readonly rowStrategy: readonly string[]
  readonly colStrategy: readonly string[]
  readonly saddleValue: string
  readonly lpDualityGap: string
}

export const PROBE_MINIMAX_LP_EXACT = defineExactProbe<MinimaxLpSubmission>({
  id: 'probe.feynman.minimax-lp-exact',
  title: 'von Neumann Zero-Sum Minimax Theorem & Primal-Dual LP Zero-Gap Certificate',
  prompt:
    'For zero-sum game A = [[3, -1], [-2, 4]], provide exact maximin/minimax strategies, saddle game value, and certified primal-dual LP gap.',
  targetNodeIds: [
    'inv.minimax-saddle-duality',
    'portal.feynman.nature-adversarial-game',
    'portal.feynman.ml-adversarial-saddle',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 5,
  expectedRegime: 'Finite two-player zero-sum matrix games / bilinear LP saddle problems',
  // For A = [[3, -1], [-2, 4]]:
  // Row indifference: 3 y0 - (1 - y0) = -2 y0 + 4(1 - y0) => 4 y0 - 1 = 4 - 6 y0 => 10 y0 = 5 => y = (1/2, 1/2)
  // Col indifference: 3 x0 - 2(1 - x0) = -x0 + 4(1 - x0) => 5 x0 - 2 = 4 - 5 x0 => 10 x0 = 6 => x = (3/5, 2/5)
  // Value: (3*(1/2) - 1*(1/2)) = 1! Check col0: 9/5 - 4/5 = 1; col1: -3/5 + 8/5 = 1!
  sampleInput: {
    rowStrategy: ['3/5', '2/5'],
    colStrategy: ['1/2', '1/2'],
    saddleValue: '1',
    lpDualityGap: '0',
  },
  mustFailControls: [
    {
      rowStrategy: ['1/2', '1/2'],
      colStrategy: ['1/2', '1/2'],
      saddleValue: '1',
      lpDualityGap: '0',
    },
    {
      rowStrategy: ['3/5', '2/5'],
      colStrategy: ['1/2', '1/2'],
      saddleValue: '1001/1000',
      lpDualityGap: '0',
    },
  ],
  check: (sub) => {
    const matrix = [
      [3, -1],
      [-2, 4],
    ]
    const cert = zeroSumGameToPrimalDualLP(matrix, sub.rowStrategy, sub.colStrategy)
    return (
      cert.certifiedOptimal &&
      cert.originalGameValue.eq(Q.of(sub.saddleValue)) &&
      cert.lpGap.eq(Q.of(sub.lpDualityGap)) &&
      cert.lpGap.isZero()
    )
  },
  tags: ['feynman', 'minimax', 'lp-duality'],
})

export const PROBE_TRANSFER_MINIMAX_LP = defineTransferProbe<
  {
    readonly sourceState: ZeroSumPositiveGameState
    readonly predictedLpAfterDoublingPayoffs: PrimalDualLpSaddleState
  },
  ZeroSumPositiveGameState,
  PrimalDualLpSaddleState
>({
  id: 'probe.feynman.transfer-minimax-lp',
  title: 'Cross-Lens Transfer: Zero-Sum Minimax Game -> Primal-Dual LP Saddle Certificate',
  prompt:
    'Map the positive zero-sum saddle game state into primal-dual LP coordinates and predict the exact primal/dual certificate after doubling all payoff entries.',
  targetNodeIds: [
    'inv.minimax-saddle-duality',
    'portal.feynman.nature-adversarial-game',
    'portal.feynman.ml-adversarial-saddle',
  ],
  lens: 'strategic-game-theory',
  targetLens: 'computational-ml',
  complexityTier: 5,
  isomorphism: ISO_MINIMAX_LP_SADDLE,
  sampleInput: {
    sourceState: ISO_MINIMAX_LP_SADDLE.testStates[0],
    predictedLpAfterDoublingPayoffs: ISO_MINIMAX_LP_SADDLE.phiB(
      ISO_MINIMAX_LP_SADDLE.mapForward(ISO_MINIMAX_LP_SADDLE.testStates[0]),
    ),
  },
  mustFailControls: [
    {
      sourceState: ISO_MINIMAX_LP_SADDLE.testStates[0],
      // Wrongly doubles primalU instead of halving it when payoffs double
      predictedLpAfterDoublingPayoffs: {
        ...ISO_MINIMAX_LP_SADDLE.mapForward(ISO_MINIMAX_LP_SADDLE.testStates[0]),
        objectiveReciprocal: Q.ONE,
      },
    },
  ],
  checkTransfer: (sub, iso) =>
    iso.equalsB(
      sub.predictedLpAfterDoublingPayoffs,
      iso.phiB(iso.mapForward(sub.sourceState)),
    ) &&
    iso.equalsB(
      sub.predictedLpAfterDoublingPayoffs,
      iso.mapForward(iso.phiA(sub.sourceState)),
    ),
  tags: ['feynman', 'transfer', 'minimax-lp'],
})

// ---------------------------------------------------------------------------
// 3. Evolutionary ESS, Replicator <-> Hedge Transfer & Sampled Regret Probes
// ---------------------------------------------------------------------------

export interface EssContrastSubmission {
  readonly hawkDoveMix: readonly string[]
  readonly hawkDoveIsEss: boolean
  readonly rpsUniformIsSymmetricNash: boolean
  readonly rpsUniformIsEss: boolean
}

export const PROBE_ESS_SYLVESTER_EXACT = defineExactProbe<EssContrastSubmission>({
  id: 'probe.feynman.ess-sylvester-exact',
  title: 'Maynard Smith ESS Sylvester-Inertia Certificate (Hawk-Dove vs RPS)',
  prompt:
    'Give the exact Hawk-Dove ESS frequency for (v=2, c=4) and determine whether uniform (1/3, 1/3, 1/3) in Rock-Paper-Scissors is a symmetric Nash equilibrium and whether it is an ESS.',
  targetNodeIds: [
    'inv.replicator-entropic-mirror-descent',
    'portal.feynman.bi0-replicator-ecology',
  ],
  lens: 'life-sciences-physiology',
  complexityTier: 5,
  expectedRegime: 'Large well-mixed clonal populations under symmetric pairwise payoffs',
  obstructionIds: [OBS_NEUTRAL_CYCLE_NOT_ESS.id],
  sampleInput: {
    hawkDoveMix: ['1/2', '1/2'],
    hawkDoveIsEss: true,
    rpsUniformIsSymmetricNash: true,
    rpsUniformIsEss: false,
  },
  mustFailControls: [
    {
      // Classic misconception: assuming every unique interior symmetric Nash equilibrium is an ESS
      hawkDoveMix: ['1/2', '1/2'],
      hawkDoveIsEss: true,
      rpsUniformIsSymmetricNash: true,
      rpsUniformIsEss: true,
    },
    {
      hawkDoveMix: ['1/3', '2/3'],
      hawkDoveIsEss: true,
      rpsUniformIsSymmetricNash: true,
      rpsUniformIsEss: false,
    },
  ],
  check: (sub) => {
    const hd = verifyESS(hawkDoveGame(2, 4).rowPayoffs, sub.hawkDoveMix)
    const rps = verifyESS(rockPaperScissorsGame().rowPayoffs, ['1/3', '1/3', '1/3'])
    return (
      hd.isESS &&
      sub.hawkDoveIsEss === hd.isESS &&
      sub.rpsUniformIsSymmetricNash === rps.isSymmetricNash &&
      sub.rpsUniformIsEss === rps.isESS
    )
  },
  diagnose: () =>
    diagnoseFromBoundaryObstruction(OBS_NEUTRAL_CYCLE_NOT_ESS, {
      winningTransformFamily: 'T4_SPECTRAL_PSD_SHIFT',
      recommendedBridgeNodeIds: ['inv.replicator-entropic-mirror-descent'],
    }),
  tags: ['feynman', 'ess', 'bi0'],
})

export const PROBE_TRANSFER_REPLICATOR_HEDGE = defineTransferProbe<
  {
    readonly bioState: ClonalPopulationState
    readonly predictedHedgeNext: HedgeMirrorDescentState
  },
  ClonalPopulationState,
  HedgeMirrorDescentState
>({
  id: 'probe.feynman.transfer-replicator-hedge',
  title: 'Cross-Lens Transfer: bi0 Clonal Selection -> ML Multiplicative Weights (Hedge)',
  prompt:
    'Translate a 3-strain microbial population with doubling rates [1, 0, -1] into base-2 Hedge expert weights and bit-losses, and compute the exact post-update distribution.',
  targetNodeIds: [
    'inv.replicator-entropic-mirror-descent',
    'portal.feynman.bi0-replicator-ecology',
    'portal.feynman.ml-hedge-mirror-descent',
  ],
  lens: 'life-sciences-physiology',
  targetLens: 'computational-ml',
  complexityTier: 5,
  isomorphism: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT,
  sampleInput: {
    bioState: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0],
    predictedHedgeNext: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.phiB(
      ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.mapForward(
        ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0],
      ),
    ),
  },
  mustFailControls: [
    {
      bioState: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0],
      // Forgets simplex renormalization
      predictedHedgeNext: {
        partitionMass: Q.of(100),
        expertWeights: vec(['1/2', '1/4', '1/4']),
        bitLosses: [-1, 0, 1],
      },
    },
  ],
  checkTransfer: (sub, iso) =>
    iso.equalsB(sub.predictedHedgeNext, iso.phiB(iso.mapForward(sub.bioState))) &&
    iso.equalsB(sub.predictedHedgeNext, iso.mapForward(iso.phiA(sub.bioState))),
  tags: ['feynman', 'transfer', 'replicator-hedge'],
})

interface HedgeRoundSample {
  /** Environmental regime signal s in {0, 1} */
  readonly regime: 0 | 1
  /** Losses of 3 experts on this round; expert 0 excels in regime 0, expert 1 in regime 1, expert 2 is noisy */
  readonly lossesByRegime: readonly [readonly [number, number, number], readonly [number, number, number]]
  readonly activeLosses: readonly [number, number, number]
}

export const PROBE_SAMPLED_HEDGE_REGRET = defineSampledProbe<
  { readonly etaSteps: number },
  HedgeRoundSample,
  readonly Q[]
>({
  id: 'probe.feynman.sampled-hedge-regret',
  title: 'Sampled Multiplicative Weights (Hedge) Expert Adaptation vs Permutation Null',
  prompt:
    'Run base-2 Multiplicative Weights (etaSteps >= 1) on contextual Sunleaf micro-climate rounds and verify held-out loss reduction beats a shuffled-expert permutation null across unseen replay seeds.',
  targetNodeIds: [
    'inv.replicator-entropic-mirror-descent',
    'portal.feynman.ml-hedge-mirror-descent',
  ],
  lens: 'computational-ml',
  complexityTier: 5,
  expectedRegime: 'Persistent low-loss expert signal with etaSteps >= 1',
  seed: 20261212,
  replaySeeds: [20261213, 20261214],
  sampleInput: { etaSteps: 1 },
  buildClaim: (sub) => ({
    sampleSize: 90,
    heldOutFraction: '1/3',
    sample: (rng: SplitMix64, n: number): HedgeRoundSample[] => {
      const out: HedgeRoundSample[] = []
      for (let t = 0; t < n; t++) {
        const regime: 0 | 1 = rng.nextInt(2) === 0 ? 0 : 1
        // Expert 0 consistently has low loss (0) when coupled, Expert 1 moderate (1), Expert 2 high (2) with minor jitter
        const jitter = rng.nextInt(5) === 0 ? 1 : 0
        const table: readonly [readonly [number, number, number], readonly [number, number, number]] = [
          [jitter, 1, 2],
          [jitter, 2, 1],
        ]
        out.push({
          regime,
          lossesByRegime: table,
          activeLosses: table[regime],
        })
      }
      return out
    },
    fit: (train: readonly HedgeRoundSample[]): readonly Q[] => {
      let w: Q[] = vec(['1/3', '1/3', '1/3'])
      const stepEta = Math.max(0, Math.min(2, sub.etaSteps))
      for (const r of train.slice(0, 12)) {
        w = multiplicativeWeightsBase2Step(w, r.activeLosses, stepEta)
      }
      return w
    },
    // Signal statistic: expected loss advantage over uniform 1/3 baseline (larger = lower loss = stronger signal)
    statistic: (heldOut: readonly HedgeRoundSample[], weights: readonly Q[]): number => {
      let advSum = 0
      for (const r of heldOut) {
        const unifLoss = (r.activeLosses[0] + r.activeLosses[1] + r.activeLosses[2]) / 3
        const hedgeLoss =
          weights[0].toNumber() * r.activeLosses[0] +
          weights[1].toNumber() * r.activeLosses[1] +
          weights[2].toNumber() * r.activeLosses[2]
        advSum += unifLoss - hedgeLoss
      }
      return advSum / heldOut.length
    },
    nulls: [
      {
        label: 'expert_coordinate_shuffle',
        kind: 'permutation',
        surrogate: (heldOut, rng) =>
          heldOut.map((r) => ({
            ...r,
            activeLosses: rng.shuffle(r.activeLosses) as unknown as readonly [number, number, number],
          })),
      },
      permutationNull<HedgeRoundSample, readonly [number, number, number]>(
        'round_loss_permutation',
        (r) => [r.activeLosses[2], r.activeLosses[1], r.activeLosses[0]],
        (r, swapped) => ({ ...r, activeLosses: swapped }),
      ),
    ],
    nullDraws: 39,
    alpha: '1/20',
    minMargin: 0.25,
  }),
  tags: ['feynman', 'sampled', 'hedge'],
})

// ---------------------------------------------------------------------------
// 4. Braess's Paradox, Kirchhoff Potential Transfer & Replicator Anchor Probes
// ---------------------------------------------------------------------------

export interface BraessSubmission {
  readonly latencyBeforeShortcut: string
  readonly latencyAfterShortcut: string
  readonly latencyDegradation: string
  readonly priceOfAnarchy: string
}

export const PROBE_BRAESS_PARADOX_EXACT = defineExactProbe<BraessSubmission>({
  id: 'probe.feynman.braess-paradox-exact',
  title: 'Exact Rational Braess\'s Paradox & Price of Anarchy Certificate',
  prompt:
    'For the 4-node diamond routing network (F=1, l_SA=f, l_AT=1, l_SB=1, l_BT=f), report the exact Wardrop equilibrium latency before and after adding zero-cost link A->B, the degradation, and the Price of Anarchy.',
  targetNodeIds: [
    'inv.rosenthal-potential-wardrop',
    'portal.feynman.braess-routing-network',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 4,
  expectedRegime: 'Selfish non-atomic Wardrop routing on Wheatstone-bridge topologies',
  obstructionIds: [OBS_BRAESS_PARADOX_ROUTING.id],
  sampleInput: {
    latencyBeforeShortcut: '3/2',
    latencyAfterShortcut: '2',
    latencyDegradation: '1/2',
    priceOfAnarchy: '4/3',
  },
  mustFailControls: [
    {
      // Naive intuition: adding a 0-latency shortcut leaves latency <= 3/2
      latencyBeforeShortcut: '3/2',
      latencyAfterShortcut: '3/2',
      latencyDegradation: '0',
      priceOfAnarchy: '1',
    },
    {
      // Naive intuition: zero-cost shortcut improves latency to 1
      latencyBeforeShortcut: '3/2',
      latencyAfterShortcut: '1',
      latencyDegradation: '-1/2',
      priceOfAnarchy: '1',
    },
  ],
  check: (sub) => {
    const w = buildBraessParadoxWitness()
    return (
      w.paradoxVerified &&
      w.equilibriumLatencyBefore.eq(Q.of(sub.latencyBeforeShortcut)) &&
      w.equilibriumLatencyAfter.eq(Q.of(sub.latencyAfterShortcut)) &&
      w.latencyDegradation.eq(Q.of(sub.latencyDegradation)) &&
      w.priceOfAnarchyAfter.eq(Q.of(sub.priceOfAnarchy))
    )
  },
  diagnose: () =>
    diagnoseFromBoundaryObstruction(OBS_BRAESS_PARADOX_ROUTING, {
      winningTransformFamily: 'T2_AFFINE_BREGMAN',
      recommendedBridgeNodeIds: ['inv.proper-scoring-truthfulness'],
    }),
  tags: ['feynman', 'braess-paradox', 'potential-games'],
})

export const PROBE_TRANSFER_POTENTIAL_KIRCHHOFF = defineTransferProbe<
  {
    readonly routingState: LinearCongestionBranchState
    readonly predictedOhmicEquilibrium: ParallelOhmicBranchState
  },
  LinearCongestionBranchState,
  ParallelOhmicBranchState
>({
  id: 'probe.feynman.transfer-potential-kirchhoff',
  title: 'Cross-Lens Transfer: Linear Wardrop Routing -> Kirchhoff Minimum-Power Circuit',
  prompt:
    'Map a two-route linear congestion game (F = 6, slopes [1, 2]) to a parallel Ohmic resistor network and compute the potential-minimizing branch currents.',
  targetNodeIds: [
    'inv.rosenthal-potential-wardrop',
    'portal.feynman.braess-routing-network',
    'portal.feynman.kirchhoff-power-network',
  ],
  lens: 'strategic-game-theory',
  targetLens: 'engineering-systems',
  complexityTier: 4,
  isomorphism: ISO_POTENTIAL_KIRCHHOFF_NETWORK,
  sampleInput: {
    routingState: ISO_POTENTIAL_KIRCHHOFF_NETWORK.testStates[0],
    predictedOhmicEquilibrium: ISO_POTENTIAL_KIRCHHOFF_NETWORK.phiB(
      ISO_POTENTIAL_KIRCHHOFF_NETWORK.mapForward(ISO_POTENTIAL_KIRCHHOFF_NETWORK.testStates[0]),
    ),
  },
  mustFailControls: [
    {
      routingState: ISO_POTENTIAL_KIRCHHOFF_NETWORK.testStates[0],
      // Inverts conductance ratio (sending more current through higher resistance)
      predictedOhmicEquilibrium: {
        totalCurrent: Q.of(6),
        resistances: [Q.ONE, Q.TWO],
        branchCurrents: [Q.TWO, Q.of(4)],
      },
    },
  ],
  checkTransfer: (sub, iso) =>
    iso.equalsB(
      sub.predictedOhmicEquilibrium,
      iso.phiB(iso.mapForward(sub.routingState)),
    ) &&
    iso.equalsB(
      sub.predictedOhmicEquilibrium,
      iso.mapForward(iso.phiA(sub.routingState)),
    ),
  tags: ['feynman', 'transfer', 'kirchhoff'],
})

function buildHawkDoveReferenceTrajectory(steps: number): Q[][] {
  const A = hawkDoveGame(2, 4).rowPayoffs
  const traj: Q[][] = [vec(['1/4', '3/4'])]
  for (let t = 0; t < steps; t++) {
    traj.push(replicatorEulerStep(traj[traj.length - 1], A, '1/4'))
  }
  return traj
}

export const PROBE_ANCHOR_REPLICATOR_TRAJECTORY = defineAnchorProbe<
  readonly (readonly string[])[],
  QVec
>({
  id: 'probe.feynman.anchor-replicator-braess',
  title: 'Anchor Trajectory Parity: Discrete Replicator Convergence on Hawk-Dove',
  prompt:
    'Predict the exact 5-step rational population trajectory starting from x_0 = [1/4, 3/4] under replicator Euler step dt = 1/4 on Hawk-Dove (v=2, c=4).',
  targetNodeIds: [
    'inv.rosenthal-potential-wardrop',
    'portal.feynman.braess-routing-network',
  ],
  lens: 'strategic-game-theory',
  complexityTier: 4,
  expectedRegime: 'Exact rational discrete-time replicator stepper',
  sampleInput: buildHawkDoveReferenceTrajectory(5).map((s) => s.map(String)),
  buildAnchor: (submission) => {
    const A = hawkDoveGame(2, 4).rowPayoffs
    return {
      initial: vec(['1/4', '3/4']),
      steps: 5,
      reference: (s) => replicatorEulerStep(s, A, '1/4'),
      predicted: submission.map((row) => vec(row)),
      distance: maxAbsQ,
      tolerance: Q.ZERO,
    }
  },
  tags: ['feynman', 'anchor', 'replicator'],
})

// ---------------------------------------------------------------------------
// 5. Shapley Attribution, VCG & Strictly Proper Scoring Probes
// ---------------------------------------------------------------------------

export interface ShapleyFieldworkSubmission {
  readonly pip: string
  readonly ember: string
  readonly dew: string
  readonly dummyStone: string
}

export const PROBE_SHAPLEY_EXACT = defineExactProbe<ShapleyFieldworkSubmission>({
  id: 'probe.feynman.shapley-exact',
  title: 'Exact BigRational 4-Companion Edumon Fieldwork Shapley Attribution',
  prompt:
    'Compute exact Shapley values for Spriglet (pip=4), Cindrift (ember=6), Rillip (dew=2), and bystander Shardle (stone=0) with pairwise synergies pip+ember=6, ember+dew=3, and 3-partner bonus=0.',
  targetNodeIds: [
    'inv.shapley-marginal-symmetry',
    'portal.feynman.fieldwork-shapley-synergy',
  ],
  lens: 'edumon-world',
  complexityTier: 4,
  expectedRegime: 'Transferable-utility coalition games v(empty) = 0',
  // Exact values: solo + 1/2 of each pairwise synergy involving that companion!
  // pip: 4 + 6/2 = 7
  // ember: 6 + 6/2 + 3/2 = 21/2
  // dew: 2 + 3/2 = 7/2
  // dummyStone: 0 (adds 0 to every subset)
  // Sum: 7 + 21/2 + 7/2 + 0 = 21 == 4+6+2 + 6+3!
  // Wait: let's check triadBonus = 0 so stone is a pure dummy player (if triadBonus != 0 for size >= 3, stone joining {pip, ember} would trigger triadBonus!). With triadBonus = 0, stone is an exact dummy player with phi_stone = 0!
  sampleInput: {
    pip: '7',
    ember: '21/2',
    dew: '7/2',
    dummyStone: '0',
  },
  mustFailControls: [
    {
      // Equal split 21/4 gives credit to dummy bystander
      pip: '21/4',
      ember: '21/4',
      dew: '21/4',
      dummyStone: '21/4',
    },
    {
      // First-mover grab gives all pip+ember synergy to pip
      pip: '10',
      ember: '15/2',
      dew: '7/2',
      dummyStone: '0',
    },
  ],
  check: (sub) => {
    const { shapleyByCompanion, audit } = attributeEdumonFieldworkSynergy(
      { pip: 4, ember: 6, dew: 2, stone: 0 },
      { 'pip+ember': 6, 'ember+dew': 3 },
      0,
    )
    return (
      audit.efficiencyHolds &&
      audit.dummyPlayerHolds &&
      audit.symmetryHolds &&
      shapleyByCompanion.pip.eq(Q.of(sub.pip)) &&
      shapleyByCompanion.ember.eq(Q.of(sub.ember)) &&
      shapleyByCompanion.dew.eq(Q.of(sub.dew)) &&
      shapleyByCompanion.stone.eq(Q.of(sub.dummyStone))
    )
  },
  tags: ['feynman', 'shapley', 'fieldwork'],
})

export const PROBE_TRANSFER_SHAPLEY_ML = defineTransferProbe<
  {
    readonly fieldworkState: FieldworkTwoPartnerGameState
    readonly predictedMlFeatureShapley: MlTwoFeatureAblationState
  },
  FieldworkTwoPartnerGameState,
  MlTwoFeatureAblationState
>({
  id: 'probe.feynman.transfer-shapley-ml',
  title: 'Cross-Lens Transfer: Edumon Fieldwork Synergy -> ML Feature Shapley Valuation',
  prompt:
    'Translate two-companion fieldwork outputs [4, 6, 14] into ML two-feature ablation lifts and compute exact feature Shapley attributions.',
  targetNodeIds: [
    'inv.shapley-marginal-symmetry',
    'portal.feynman.fieldwork-shapley-synergy',
    'portal.feynman.ml-shapley-attribution',
  ],
  lens: 'edumon-world',
  targetLens: 'computational-ml',
  complexityTier: 4,
  isomorphism: ISO_SHAPLEY_FIELDWORK_ML,
  sampleInput: {
    fieldworkState: ISO_SHAPLEY_FIELDWORK_ML.testStates[0],
    predictedMlFeatureShapley: ISO_SHAPLEY_FIELDWORK_ML.phiB(
      ISO_SHAPLEY_FIELDWORK_ML.mapForward(ISO_SHAPLEY_FIELDWORK_ML.testStates[0]),
    ),
  },
  mustFailControls: [
    {
      fieldworkState: ISO_SHAPLEY_FIELDWORK_ML.testStates[0],
      // Drops joint interaction synergy 14 - (4+6) = 4
      predictedMlFeatureShapley: {
        subsetLifts: [Q.of(4), Q.of(6), Q.of(14)],
        featureShapley: [Q.of(4), Q.of(6)],
      },
    },
  ],
  checkTransfer: (sub, iso) =>
    iso.equalsB(
      sub.predictedMlFeatureShapley,
      iso.phiB(iso.mapForward(sub.fieldworkState)),
    ) &&
    iso.equalsB(
      sub.predictedMlFeatureShapley,
      iso.mapForward(iso.phiA(sub.fieldworkState)),
    ),
  tags: ['feynman', 'transfer', 'shapley-ml'],
})

export interface VcgAndProperScoringSubmission {
  readonly vickreyWinnerPayment: string
  readonly vickreyTruthfulUtility: string
  readonly reportedConfidenceForThreeQuartersBelief: string
  readonly brierPenaltyRegretFromLyingAtOne: string
}

export const PROBE_VCG_PROPER_SCORING_EXACT = defineExactProbe<VcgAndProperScoringSubmission>({
  id: 'probe.feynman.vcg-proper-scoring-exact',
  title: 'Vickrey/VCG Dominant-Strategy Truthfulness & Proper Scoring Calibration',
  prompt:
    'In a Vickrey auction with true valuations {pip: 10, ember: 7, dew: 4}, report pip\'s Clarke pivot payment and net utility; then for a Sunleaf prediction with true belief p = 3/4, state the optimal Brier/log-loss confidence report and exact Brier regret of bluffing q = 1.',
  targetNodeIds: [
    'inv.proper-scoring-truthfulness',
    'portal.feynman.honest-prediction-scoring',
    'portal.feynman.vcg-externality-mechanism',
  ],
  lens: 'economic-social',
  complexityTier: 5,
  expectedRegime: 'Quasilinear VCG mechanisms and strictly proper Bregman scoring rules',
  obstructionIds: [OBS_IMPROPER_LINEAR_OVERCONFIDENCE.id],
  sampleInput: {
    vickreyWinnerPayment: '7',
    vickreyTruthfulUtility: '3',
    reportedConfidenceForThreeQuartersBelief: '3/4',
    brierPenaltyRegretFromLyingAtOne: '1/16',
  },
  mustFailControls: [
    {
      // First-price confusion (paying own bid 10) and linear-score 100% bluffing
      vickreyWinnerPayment: '10',
      vickreyTruthfulUtility: '0',
      reportedConfidenceForThreeQuartersBelief: '1',
      brierPenaltyRegretFromLyingAtOne: '0',
    },
    {
      vickreyWinnerPayment: '7',
      vickreyTruthfulUtility: '3',
      reportedConfidenceForThreeQuartersBelief: '4/5',
      brierPenaltyRegretFromLyingAtOne: '1/16',
    },
  ],
  check: (sub) => {
    const outcomes = ['win:pip', 'win:ember', 'win:dew']
    const vals = {
      pip: { 'win:pip': 10, 'win:ember': 0, 'win:dew': 0 },
      ember: { 'win:pip': 0, 'win:ember': 7, 'win:dew': 0 },
      dew: { 'win:pip': 0, 'win:ember': 0, 'win:dew': 4 },
    }
    const dsic = verifyVCGDominantStrategyTruthfulness(outcomes, 'pip', vals, [
      { 'win:pip': 15, 'win:ember': 0, 'win:dew': 0 },
      { 'win:pip': 8, 'win:ember': 0, 'win:dew': 0 },
      { 'win:pip': 5, 'win:ember': 0, 'win:dew': 0 },
    ])

    const trueP = Q.of('3/4')
    const repQ = Q.of(sub.reportedConfidenceForThreeQuartersBelief)
    const zeroRegretAtReport = brierTruthfulnessGap(trueP, repQ).isZero()
    const bluffRegret = brierTruthfulnessGap(trueP, Q.ONE)
    const logLossBluff = logLossTruthfulnessInterval(trueP, Q.of('9/10'))

    return (
      dsic.dominantStrategyHolds &&
      dsic.truthfulUtility.eq(Q.of(sub.vickreyTruthfulUtility)) &&
      Q.of(10).sub(dsic.truthfulUtility).eq(Q.of(sub.vickreyWinnerPayment)) &&
      zeroRegretAtReport &&
      veq([repQ], [trueP]) &&
      bluffRegret.eq(Q.of(sub.brierPenaltyRegretFromLyingAtOne)) &&
      logLossBluff.strictlyProperVerified
    )
  },
  diagnose: () =>
    diagnoseFromBoundaryObstruction(OBS_IMPROPER_LINEAR_OVERCONFIDENCE, {
      winningTransformFamily: 'T2_AFFINE_BREGMAN',
      recommendedBridgeNodeIds: ['inv.proper-scoring-truthfulness'],
    }),
  tags: ['feynman', 'vcg', 'proper-scoring'],
})

export const FEYNMAN_PROBES: readonly ProbeSpec[] = [
  eraseProbe(PROBE_DOMINANCE_STAG_HUNT),
  eraseProbe(PROBE_BACKWARD_INDUCTION_SPE),
  eraseProbe(PROBE_MIXED_NASH_EXACT),
  eraseProbe(PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED),
  eraseProbe(PROBE_MINIMAX_LP_EXACT),
  eraseProbe(PROBE_TRANSFER_MINIMAX_LP),
  eraseProbe(PROBE_ESS_SYLVESTER_EXACT),
  eraseProbe(PROBE_TRANSFER_REPLICATOR_HEDGE),
  eraseProbe(PROBE_SAMPLED_HEDGE_REGRET),
  eraseProbe(PROBE_BRAESS_PARADOX_EXACT),
  eraseProbe(PROBE_TRANSFER_POTENTIAL_KIRCHHOFF),
  eraseProbe(PROBE_ANCHOR_REPLICATOR_TRAJECTORY),
  eraseProbe(PROBE_SHAPLEY_EXACT),
  eraseProbe(PROBE_TRANSFER_SHAPLEY_ML),
  eraseProbe(PROBE_VCG_PROPER_SCORING_EXACT),
] as const

export const FEYNMAN_PROBE_BY_ID: Readonly<Record<string, ProbeSpec>> = Object.fromEntries(
  FEYNMAN_PROBES.map((p) => [p.id, p]),
)
