import test from 'node:test'
import assert from 'node:assert/strict'

import { UnifiedConceptGraph } from '../src/backend/graph'
import {
  Q,
  createIsomorphismRegistry,
  createProbeRegistry,
  dim,
  invertIsomorphism,
  verifyIsomorphism,
  verifyRejectsFakeMaps,
} from '../src/backend/aletheia'
import type { LearnerState } from '../src/backend/types'
import {
  BUILT_IN_FIRST_PRINCIPLES_TREES,
  BUILT_IN_LIMITING_CASE_SUITES,
  COMMON_SI_DIMENSIONS,
  FEYNMAN_EXTERNAL_EDGES,
  FEYNMAN_GRAPH_BUNDLE,
  FEYNMAN_ISOMORPHISMS,
  FEYNMAN_ISOMORPHISM_BY_ID,
  FEYNMAN_PROBES,
  FP_TREE_COUNTERFLOW_EXCHANGER,
  FP_TREE_LAME_THICK_VESSEL,
  FP_TREE_MIXED_NASH_EQUILIBRIUM,
  FP_TREE_MUON_OPTIMIZATION,
  FP_TREE_NERNST_MEMBRANE,
  ISO_REPLICATOR_HEDGE_MIRROR_DESCENT,
  PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED,
  analyze2x2CoordinationDominance,
  analyzeEdumonBattleTurn,
  applyFeynmanMasteryUpdate,
  attributeEdumonFieldworkSynergy,
  brierTruthfulnessGap,
  buildBraessParadoxWitness,
  certifyDimensionalHomogeneity,
  computeDimensionlessGroups,
  computeShapleyValues,
  dAdd,
  dConst,
  dDiv,
  dFn,
  dMul,
  dPow,
  dVar,
  drillDownToAxiomGap,
  edumonTacticalEncounterGame,
  evaluateEdumonPredictionConfidence,
  evaluateFeynmanTeachBack,
  evaluateJargonLockGate,
  findPureNashEquilibria,
  hawkDoveGame,
  iteratedStrictDominance,
  logLossTruthfulnessInterval,
  matchingPenniesGame,
  multiplicativeWeightsBase2Step,
  nonCredibleThreatEntryGame,
  pinpointCausalGaps,
  prisonersDilemmaGame,
  registerFeynmanArtifacts,
  replicatorVectorField,
  rockPaperScissorsGame,
  routeToConcretePortal,
  runVickreySecondPriceAuction,
  solve2x2InteriorMixedNash,
  solveBackwardInduction,
  solveMixedNashSupportEnumeration,
  solveZeroSumMinimax,
  stagHuntGame,
  stressTestHypothesisAgainstNature,
  validateFirstPrinciplesTree,
  verifyDimensionalHomogeneity,
  verifyESS,
  verifyLimitingCases,
  verifyNashEquilibrium,
  verifyScalingExponents,
  verifyShapleyAxioms,
  verifySubgamePerfectEquilibrium,
  verifyVCGDominantStrategyTruthfulness,
  zeroSumGameToPrimalDualLP,
  type FirstPrinciplesTree,
} from '../src/backend/feynman'

function makeEmptyLearner(id = 'learner.sunleaf'): LearnerState {
  return {
    version: 1,
    learnerId: id,
    asOf: '2026-12-12',
    nodes: {},
    completedActivityCounts: {},
    passedProbeIds: [],
    verifiedIsomorphismIds: [],
    unlockedSynthesisIds: [],
    misconceptionLog: [],
  }
}

test('First-Principles DAG validator certifies all 7 built-in derivation trees and rejects malformed DAGs', () => {
  assert.equal(BUILT_IN_FIRST_PRINCIPLES_TREES.length, 7)
  for (const tree of BUILT_IN_FIRST_PRINCIPLES_TREES) {
    const rep = validateFirstPrinciplesTree(tree)
    assert.equal(
      rep.valid,
      true,
      `Expected ${tree.id} to be valid, got errors: ${rep.errors.join('; ')}`,
    )
    assert.ok(rep.rootAxiomIds.length >= 1)
    assert.equal(rep.topologicalOrder.length, tree.steps.length)
  }

  // Reject a cyclic or non-axiom-root derivation tree
  const brokenTree: FirstPrinciplesTree = {
    ...FP_TREE_LAME_THICK_VESSEL,
    id: 'fp.broken-test',
    steps: [
      {
        ...FP_TREE_LAME_THICK_VESSEL.steps[0],
        kind: 'derived_lemma',
        parentStepIds: [],
      },
    ],
    targetStepId: FP_TREE_LAME_THICK_VESSEL.steps[0].id,
  }
  const brokenRep = validateFirstPrinciplesTree(brokenTree)
  assert.equal(brokenRep.valid, false)
  assert.ok(brokenRep.errors.some((e) => e.includes('must be irreducible')))
})

test('Dimensional & scaling-exponent homogeneity verifier enforces exact Q exponents and fractional roots', () => {
  const env = {
    V: COMMON_SI_DIMENSIONS.voltage,
    R: COMMON_SI_DIMENSIONS.molarGasConstant,
    T: COMMON_SI_DIMENSIONS.temperature,
    F: COMMON_SI_DIMENSIONS.faradayConstant,
    C_out: COMMON_SI_DIMENSIONS.concentration,
    C_in: COMMON_SI_DIMENSIONS.concentration,
    K_Ic: COMMON_SI_DIMENSIONS.fractureToughness,
    sigma: COMMON_SI_DIMENSIONS.stress,
    a: COMMON_SI_DIMENSIONS.length,
  }

  // Nernst equation: V = (R * T / F) * ln(C_out / C_in)
  const nernstRhs = dMul(
    dDiv(dMul(dVar('R'), dVar('T')), dVar('F')),
    dFn('ln', dDiv(dVar('C_out'), dVar('C_in'))),
  )
  const nernstCheck = verifyDimensionalHomogeneity(dVar('V'), nernstRhs, env)
  assert.equal(nernstCheck.valid, true)

  // Griffith fracture toughness with fractional L^(1/2): K_Ic = sigma * sqrt(pi * a)
  const griffithRhs = dMul(dVar('sigma'), dPow(dMul(dConst('pi'), dVar('a')), '1/2'))
  const griffithCheck = verifyDimensionalHomogeneity(dVar('K_Ic'), griffithRhs, env)
  assert.equal(griffithCheck.valid, true)

  // Certify with must-fail broken formulas via @aletheia ExactOracle
  const oracleCert = certifyDimensionalHomogeneity(
    'claim.dim.nernst',
    'Nernst membrane voltage is dimensionally homogeneous with [M L^2 T^-3 I^-1]',
    dVar('V'),
    nernstRhs,
    env,
    [
      {
        label: 'unscaled_concentration_inside_ln',
        rhs: dMul(dDiv(dMul(dVar('R'), dVar('T')), dVar('F')), dFn('ln', dVar('C_out'))),
      },
      {
        label: 'missing_temperature_factor',
        rhs: dMul(dDiv(dVar('R'), dVar('F')), dFn('ln', dDiv(dVar('C_out'), dVar('C_in')))),
      },
      {
        label: 'inhomogeneous_voltage_plus_concentration',
        rhs: dAdd(nernstRhs, dVar('C_in')),
      },
    ],
  )
  assert.equal(oracleCert.verdict, 'VERIFIED')
  assert.equal(oracleCert.controls.rejected, 3)

  // Buckingham-Pi dimensionless group extraction for pendulum (period T_p, length L, gravity g)
  const piGroups = computeDimensionlessGroups({
    period: dim({ T: 1 }),
    length: dim({ L: 1 }),
    gravity: dim({ L: 1, T: -2 }),
  })
  assert.equal(piGroups.length, 1)

  // Scaling law: inverse-square flux F(M, r) = M / r^2 under M -> lam^1 M, r -> lam^2 r scales as lam^(1 - 4) = lam^-3
  const scaling = verifyScalingExponents(
    (vars) => vars.M.div(vars.r.pow(2)),
    { M: 8, r: 2 },
    { M: 1, r: 2 },
    -3,
  )
  assert.equal(scaling.holds, true)
})

test('Extreme limiting-case & boundary checks certify true laws and falsify memorized/broken formulas', () => {
  for (const [name, suite] of [
    [
      'counterflow',
      {
        good: BUILT_IN_LIMITING_CASE_SUITES.balancedCounterflowEffectiveness.trueFormula,
        bad: BUILT_IN_LIMITING_CASE_SUITES.balancedCounterflowEffectiveness
          .brokenParallelCeilingFormula,
        cases: BUILT_IN_LIMITING_CASE_SUITES.balancedCounterflowEffectiveness.cases,
      },
    ],
    [
      'gdContraction',
      {
        good: BUILT_IN_LIMITING_CASE_SUITES.quadraticGdOptimalContraction.trueFormula,
        bad: BUILT_IN_LIMITING_CASE_SUITES.quadraticGdOptimalContraction.brokenMemorizedFormula,
        cases: BUILT_IN_LIMITING_CASE_SUITES.quadraticGdOptimalContraction.cases,
      },
    ],
    [
      'lameStress',
      {
        good: BUILT_IN_LIMITING_CASE_SUITES.lameInnerHoopStressNormalized.trueFormula,
        bad: BUILT_IN_LIMITING_CASE_SUITES.lameInnerHoopStressNormalized.brokenThinWallFormula,
        cases: BUILT_IN_LIMITING_CASE_SUITES.lameInnerHoopStressNormalized.cases,
      },
    ],
    [
      'symplecticArea',
      {
        good: BUILT_IN_LIMITING_CASE_SUITES.dampedSymplecticAreaMultiplier.trueFormula,
        bad: BUILT_IN_LIMITING_CASE_SUITES.dampedSymplecticAreaMultiplier.brokenEulerFormula,
        cases: BUILT_IN_LIMITING_CASE_SUITES.dampedSymplecticAreaMultiplier.cases,
      },
    ],
  ] as const) {
    const goodRep = verifyLimitingCases(`${name}.true`, suite.good, suite.cases)
    assert.equal(goodRep.allPassed, true, `${name} true formula failed limiting check`)

    const badRep = verifyLimitingCases(`${name}.broken`, suite.bad, suite.cases)
    assert.equal(badRep.allPassed, false, `${name} broken formula unexpectedly passed`)
    assert.ok(badRep.firstFalsifyingWitness !== null)
  }
})

test('drillDownToAxiomGap isolates deepest unmastered base axioms and builds bottom-up reconstruction paths', () => {
  const learner = makeEmptyLearner()
  // Suppose learner mastered Taylor slope (0.85) in Muon tree, but lacks orthogonal symmetry (0.2)
  const muonGap = drillDownToAxiomGap(FP_TREE_MUON_OPTIMIZATION, learner, {
    masteryOverrides: {
      'fp.muon.ax-inner-product': 0.85,
      'fp.muon.quadratic-ravine-wall': 0.75,
      'fp.muon.ax-orthogonal-symmetry': 0.2,
    },
  })
  assert.equal(muonGap.targetMastered, false)
  assert.deepEqual(
    muonGap.deepestUnmasteredAxioms.map((s) => s.id),
    ['fp.muon.ax-orthogonal-symmetry'],
  )
  assert.equal(muonGap.recommendedEntryPortalId, 'portal.edumon.project.beacon')
  assert.equal(muonGap.reconstructionSequence[0].stepId, 'fp.muon.ax-orthogonal-symmetry')
  assert.equal(
    muonGap.reconstructionSequence.at(-1)?.stepId,
    FP_TREE_MUON_OPTIMIZATION.targetStepId,
  )

  // Also test Nernst, Counterflow, and Mixed Nash drilldowns on fresh learner
  for (const tree of [
    FP_TREE_COUNTERFLOW_EXCHANGER,
    FP_TREE_NERNST_MEMBRANE,
    FP_TREE_MIXED_NASH_EQUILIBRIUM,
  ]) {
    const diag = drillDownToAxiomGap(tree, learner)
    assert.equal(diag.targetMastered, false)
    assert.ok(diag.deepestUnmasteredAxioms.length >= 1)
    assert.ok(diag.exposedHiddenAssumptions.length >= 1)
    assert.ok(diag.recommendedEntryPortalId !== null)
  }
})

test('Feynman Technique 4-step engine enforces jargon-lock, pinpoints causal/reversal gaps, routes portals, and clears fragility on cross-lens transfer', () => {
  // 1. Ungrounded buzzword + circular loop rejection
  const jargonFail = evaluateJargonLockGate(
    'Osmosis reaches equilibrium because entropy and momentum balance.',
    [
      { from: 'osmosis', to: 'equilibrium', mechanism: 'Entropy drives osmosis.' },
      { from: 'equilibrium', to: 'osmosis', mechanism: 'Momentum maintains equilibrium.' },
    ],
  )
  assert.equal(jargonFail.passed, false)
  assert.deepEqual(
    jargonFail.ungroundedJargon.map((u) => u.token).sort(),
    ['entropy', 'equilibrium', 'momentum', 'osmosis'],
  )
  assert.equal(jargonFail.circularLoops.length, 1)

  // 2. Reversed causal arrow + missing step + Portal Re-Entry + Law 2b Steelman diagnosis on Nernst
  const reversedNernst = evaluateFeynmanTeachBack({
    conceptId: FP_TREE_NERNST_MEMBRANE.id,
    companionId: 'volt',
    plainExplanation:
      'Logarithm voltage across the cell causes ions to jiggle randomly from dilute to crowded.',
    causalChain: [
      {
        from: 'logarithm ratio voltage',
        to: 'random crowded concentration diffusion',
        mechanism: 'Voltage creates random thermal motion.',
      },
    ],
  })
  assert.equal(reversedNernst.overallPassed, false)
  assert.ok(reversedNernst.step2CausalGaps.reversedArrows.length >= 1)
  assert.ok(reversedNernst.step2CausalGaps.missingSteps.length >= 1)
  assert.equal(
    reversedNernst.step2CausalGaps.steelmanDiagnosis?.classification,
    'false_analogy_violation',
  )
  assert.ok(reversedNernst.step3PortalReEntry !== null)
  assert.ok(
    reversedNernst.step3PortalReEntry!.sunleafExperiment.portalId.startsWith('portal.edumon.'),
  )
  assert.ok(reversedNernst.step3PortalReEntry!.metaMapActivity.activityId.length > 0)

  // Failed teach-back records misconception without granting false mastery
  let state = makeEmptyLearner()
  state = applyFeynmanMasteryUpdate(state, reversedNernst, '2026-12-12')
  assert.equal(state.misconceptionLog.length, 1)
  assert.equal(state.nodes[reversedNernst.conceptId].mastery, 0)

  // 3. Single-lens pass (Steps 1-3 solid, Step 4 omitted) raises local mastery while keeping fragility >= 0.6
  const validSingleLensSubmission = PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED.sampleInput!
  const singleLensReport = evaluateFeynmanTeachBack(validSingleLensSubmission, {
    tree: FP_TREE_MIXED_NASH_EQUILIBRIUM,
    isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID,
  })
  assert.equal(singleLensReport.overallPassed, true)
  assert.equal(singleLensReport.transferClearedFragility, false)

  state = applyFeynmanMasteryUpdate(state, singleLensReport, '2026-12-13')
  const singleNode = state.nodes[singleLensReport.conceptId]
  assert.ok(singleNode.mastery >= 0.68)
  assert.ok(singleNode.fragility >= 0.6, 'Single-lens practice must not clear fragility')

  // 4. Cross-lens Step 4 re-expression via executable isomorphism clears fragility and boosts stability
  const bioSample = ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0]
  const mlNext = ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.phiB(
    ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.mapForward(bioSample),
  )
  const fullFourStepReport = evaluateFeynmanTeachBack(
    {
      ...validSingleLensSubmission,
      reExpression: {
        targetLens: 'computational-ml',
        isomorphismId: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.id,
        restatedMechanism:
          'Multiplicative expert weights that sum to one down-weight higher loss choices until surviving active experts earn equal average loss rate.',
        variableCorrespondence: {
          move_probabilities: 'simplex_expert_weights',
          negative_expected_payoff: 'expert_bit_loss_vector',
        },
        sampleSourceState: bioSample,
        predictedTargetNextState: mlNext,
      },
    },
    {
      tree: FP_TREE_MIXED_NASH_EQUILIBRIUM,
      isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID,
      requireCrossLensForFullPass: true,
    },
  )
  assert.equal(fullFourStepReport.overallPassed, true)
  assert.equal(fullFourStepReport.transferClearedFragility, true)

  const prevStability = singleNode.stabilityDays
  state = applyFeynmanMasteryUpdate(state, fullFourStepReport, '2026-12-14')
  const transferredNode = state.nodes[fullFourStepReport.conceptId]
  assert.ok(transferredNode.fragility <= 0.15, `Expected cleared fragility, got ${transferredNode.fragility}`)
  assert.ok(transferredNode.stabilityDays > prevStability * 2)
  assert.deepEqual(transferredNode.lensCoverage.length, 2)
  assert.ok(state.verifiedIsomorphismIds.includes(ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.id))
  // Verify LearnerState stays 100% plain JSON round-trip safe
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state)

  // Also test routeToConcretePortal returns null when everything passes
  assert.equal(
    routeToConcretePortal(
      FP_TREE_MIXED_NASH_EQUILIBRIUM,
      fullFourStepReport.step2CausalGaps,
      fullFourStepReport.step1JargonGate,
    ),
    null,
  )

  // Verify pinpointCausalGaps directly on complete chain
  const gapDirect = pinpointCausalGaps(validSingleLensSubmission, FP_TREE_MIXED_NASH_EQUILIBRIUM)
  assert.equal(gapDirect.passed, true)
})

test('UnifiedConceptGraph validates standalone Feynman Game Theory bundle with 0 errors and 0 warnings, and all 4 Gate 5 isomorphisms pass forward, inverse, horizon-3, and fake-map checks', () => {
  const graph = new UnifiedConceptGraph(FEYNMAN_GRAPH_BUNDLE)
  const report = graph.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })
  assert.equal(
    report.valid,
    true,
    `Graph validation errors: ${report.errors.map((e) => `${e.rule}: ${e.message}`).join('; ')}`,
  )
  assert.equal(
    report.warnings.length,
    0,
    `Graph validation warnings: ${report.warnings.map((w) => `${w.rule}: ${w.message}`).join('; ')}`,
  )
  const extractedSpine = graph.extractSpine('game-theory-strategic-systems')
  const spineReport = extractedSpine.validate({ executeIsomorphismChecks: true })
  assert.equal(spineReport.valid, true)
  assert.equal(spineReport.warnings.length, 0)
  assert.ok(FEYNMAN_EXTERNAL_EDGES.length >= 6)

  // Registry registration helper
  const isoReg = createIsomorphismRegistry()
  const probeReg = createProbeRegistry()
  registerFeynmanArtifacts(isoReg, probeReg)
  assert.equal(isoReg.list().length, 4)
  assert.equal(probeReg.list().length, 15)

  // Verify forward + inverse + horizon 3 + fake-map rejection on every isomorphism
  for (const iso of FEYNMAN_ISOMORPHISMS) {
    const fwdRep = verifyIsomorphism(iso, { horizon: 3 })
    assert.equal(fwdRep.passed, true, `${iso.id} forward check failed: ${fwdRep.failures.join(',')}`)
    assert.equal(fwdRep.inversePassed, true)
    assert.equal(fwdRep.breakdownConfirmed, true)

    const invIso = invertIsomorphism(iso)
    const invRep = verifyIsomorphism(invIso, { horizon: 3 })
    assert.equal(
      invRep.passed,
      true,
      `${iso.id} inverted check failed: ${invRep.failures.join(',')}`,
    )

    // Constant-collapse fake map MUST be rejected
    const constTarget = iso.mapForward(iso.testStates[0])
    const fakeRep = verifyRejectsFakeMaps(iso, [() => constTarget])
    assert.equal(fakeRep.passed, true)
    assert.equal(fakeRep.fakeMapsRejected, true)
  }
})

test('Sunleaf battle anticipation, normal/extensive-form games, backward induction, and exact BigRational mixed Nash solvers hold', () => {
  // Turn 2 is Big hit (turn % 3 === 2): Horolune Move 3 (Orbit Shift) dodges incoming 14 damage!
  const lunaTurn2 = analyzeEdumonBattleTurn({
    companionId: 'luna',
    companionLevel: 8,
    companionHp: 30,
    companionMaxHp: 42,
    companionMastery: 3,
    evolved: false,
    foeLevel: 8,
    foeHp: 25,
    foeMaxHp: 42,
    turn: 2,
    testingRank: 1,
    observationRank: 2,
  })
  assert.equal(lunaTurn2.incomingIntent, 'Big hit')
  assert.equal(lunaTurn2.incomingRawDamage, 14)
  assert.equal(lunaTurn2.evaluations[3].damageTaken, 0)
  assert.equal(lunaTurn2.bestSurvivalVictoryMoveIndex, 3)

  // Precision Move 1 leaves 1 HP for guaranteed 100% orb catch
  const pipCapture = analyzeEdumonBattleTurn({
    companionId: 'pip',
    companionLevel: 6,
    companionHp: 36,
    companionMaxHp: 36,
    companionMastery: 2,
    evolved: false,
    foeLevel: 5,
    foeHp: 8,
    foeMaxHp: 33,
    turn: 1,
  })
  assert.equal(pipCapture.evaluations[1].foeHpAfter, 1)
  assert.equal(pipCapture.evaluations[1].guaranteesHundredPercentCatchAfter, true)
  assert.equal(pipCapture.bestCaptureSetupMoveIndex, 1)

  // Prisoner's Dilemma dominance & Pareto suboptimality
  const pd = prisonersDilemmaGame()
  const dom = iteratedStrictDominance(pd)
  assert.deepEqual(dom.survivingRowIndices, [1])
  assert.deepEqual(dom.survivingColIndices, [1])
  const pdPure = findPureNashEquilibria(pd)
  assert.equal(pdPure.length, 1)
  assert.equal(pdPure[0].isParetoOptimal, false)

  // Stag Hunt payoff vs risk dominance
  const stag = analyze2x2CoordinationDominance(stagHuntGame())
  assert.equal(stag.payoffDominantIndex, 0)
  assert.equal(stag.riskDominantIndex, 1)
  assert.equal(stag.stagRiskThresholdForRow.toString(), '3/4')

  // Matching Pennies 2x2 closed-form mixed Nash
  const mp = matchingPenniesGame()
  assert.equal(findPureNashEquilibria(mp).length, 0)
  const mpMix = solve2x2InteriorMixedNash(mp)
  assert.ok(mpMix !== null)
  assert.deepEqual(mpMix!.rowStrategy.map(String), ['1/2', '1/2'])
  assert.equal(mpMix!.rowPayoff.toString(), '0')

  // 3x3 Sunleaf tactical game support enumeration
  const tac = edumonTacticalEncounterGame()
  const tacEqs = solveMixedNashSupportEnumeration(tac)
  assert.equal(tacEqs.length, 1)
  assert.deepEqual(tacEqs[0].rowStrategy.map(String), ['2/7', '16/49', '19/49'])
  assert.deepEqual(tacEqs[0].colStrategy.map(String), ['2/7', '19/49', '16/49'])
  assert.equal(tacEqs[0].rowPayoff.toString(), '10/49')
  const nashCert = verifyNashEquilibrium(tac, tacEqs[0].rowStrategy, tacEqs[0].colStrategy)
  assert.equal(nashCert.isNash, true)
  assert.equal(nashCert.indifferenceHolds, true)

  // Backward induction prunes non-credible threat
  const entryTree = nonCredibleThreatEntryGame()
  const spe = solveBackwardInduction(entryTree)
  assert.deepEqual(spe.equilibriumPathLabels, ['Enter Valley Grove', 'Share Grove'])
  assert.deepEqual(spe.rootPayoffs.map(String), ['2', '2'])
  assert.equal(
    verifySubgamePerfectEquilibrium(entryTree, {
      'node.entrant': 'Stay Out',
      'node.incumbent': 'Destructive Fight',
    }),
    false,
  )
})

test('von Neumann minimax <-> LP duality, Nature-as-Opponent, ESS Sylvester inertia, Braess paradox, Shapley, VCG, and proper scoring hold', () => {
  // 1. Minimax <-> Primal-Dual LP strong duality
  const mm = solveZeroSumMinimax([
    [3, -1],
    [-2, 4],
  ])
  assert.equal(mm.strongDualityHolds, true)
  assert.equal(mm.saddleValue.toString(), '1')
  const lpCert = zeroSumGameToPrimalDualLP([
    [3, -1],
    [-2, 4],
  ])
  assert.equal(lpCert.certifiedOptimal, true)
  assert.equal(lpCert.lpGap.isZero(), true)

  // 2. Nature as Adversarial Opponent exposes naive thin-wall / parallel-flow hypotheses
  const stress = stressTestHypothesisAgainstNature(
    ['Naive Thin-Wall Rule', 'Exact Lame Invariant Law'],
    ['Thin Shell (ro/ri = 1.02)', 'Thick Bore (ro/ri = 2)'],
    [
      ['1/50', '2/3'],
      ['0', '0'],
    ],
  )
  assert.equal(stress.worstCaseByHypothesis[0].worstEnvironment, 'Thick Bore (ro/ri = 2)')
  assert.equal(stress.worstCaseByHypothesis[0].worstCaseLoss.toString(), '2/3')
  assert.equal(stress.bestDeterministicHypothesisIndex, 1)
  assert.equal(stress.minimaxExpectedLoss.toString(), '0')

  // 3. Evolutionary ESS & Replicator + Hedge
  const hdEss = verifyESS(hawkDoveGame(2, 4).rowPayoffs, ['1/2', '1/2'])
  assert.equal(hdEss.isESS, true)
  const rpsEss = verifyESS(rockPaperScissorsGame().rowPayoffs, ['1/3', '1/3', '1/3'])
  assert.equal(rpsEss.isSymmetricNash, true)
  assert.equal(rpsEss.isESS, false)

  const repField = replicatorVectorField(['1/5', '3/10', '1/2'], rockPaperScissorsGame().rowPayoffs)
  assert.equal(Q.sum(repField).isZero(), true)

  const hedgeNext = multiplicativeWeightsBase2Step(['1/2', '1/4', '1/4'], [-1, 0, 1], 1)
  assert.deepEqual(hedgeNext.map(String), ['8/11', '2/11', '1/11'])

  // 4. Exact rational Braess's Paradox
  const braess = buildBraessParadoxWitness()
  assert.equal(braess.paradoxVerified, true)
  assert.equal(braess.equilibriumLatencyBefore.toString(), '3/2')
  assert.equal(braess.equilibriumLatencyAfter.toString(), '2')
  assert.equal(braess.latencyDegradation.toString(), '1/2')
  assert.equal(braess.priceOfAnarchyAfter.toString(), '4/3')

  // 5. Exact Shapley axioms including Additivity
  const players = ['pip', 'ember', 'dew', 'stone']
  const v1 = (c: readonly string[]) => {
    let s = 0
    if (c.includes('pip')) s += 4
    if (c.includes('ember')) s += 6
    if (c.includes('dew')) s += 2
    if (c.includes('pip') && c.includes('ember')) s += 6
    if (c.includes('ember') && c.includes('dew')) s += 3
    return s
  }
  const v2 = (c: readonly string[]) => (c.includes('pip') && c.includes('dew') ? 6 : 0)
  const phi1 = computeShapleyValues(players, v1)
  const audit = verifyShapleyAxioms(players, v1, phi1, v2)
  assert.equal(audit.efficiencyHolds, true)
  assert.equal(audit.dummyPlayerHolds, true)
  assert.equal(audit.symmetryHolds, true)
  assert.equal(audit.additivityHolds, true)
  assert.equal(phi1.stone.toString(), '0')

  const fw = attributeEdumonFieldworkSynergy(
    { pip: 4, ember: 6, dew: 2 },
    { 'pip+ember': 6, 'ember+dew': 3 },
    3,
  )
  assert.equal(fw.audit.efficiencyHolds, true)
  // Grand coalition = 4+6+2 + 6+3 + 3 = 24
  assert.equal(fw.audit.grandCoalitionValue.toString(), '24')

  // 6. Vickrey/VCG & Proper Scoring Truthfulness
  const vickrey = runVickreySecondPriceAuction({ pip: 12, ember: 9, dew: 5 })
  assert.equal(vickrey.chosenOutcome, 'win:pip')
  assert.equal(vickrey.paymentsByAgent.pip.toString(), '9')
  assert.equal(vickrey.utilitiesUnderTrueValuations.pip.toString(), '3')

  const dsic = verifyVCGDominantStrategyTruthfulness(
    ['planA', 'planB'],
    'pip',
    {
      pip: { planA: 10, planB: 2 },
      ember: { planA: 1, planB: 7 },
    },
    [
      { planA: 20, planB: 0 },
      { planA: 4, planB: 2 },
      { planA: 0, planB: 10 },
    ],
  )
  assert.equal(dsic.dominantStrategyHolds, true)

  assert.equal(brierTruthfulnessGap('3/4', '3/4').toString(), '0')
  assert.equal(brierTruthfulnessGap('3/4', '1').toString(), '1/16')
  const kl = logLossTruthfulnessInterval('3/4', '1/4')
  assert.equal(kl.strictlyProperVerified, true)
  assert.ok(kl.klInterval.lo.gt(Q.ZERO))

  const predEval = evaluateEdumonPredictionConfidence('3/4', '1')
  assert.equal(predEval.brierIncentiveCompatible, true)
  assert.equal(predEval.naiveLinearEncouragesOverconfidence, true)
})

test('All 15 Feynman & Game Theory probes (exact, sampled, anchor, transfer, teachback) pass positive witnesses and reject negative controls', () => {
  assert.equal(FEYNMAN_PROBES.length, 15)
  const seenClasses = new Set<string>()

  for (const probe of FEYNMAN_PROBES) {
    seenClasses.add(probe.oracleClass)
    assert.ok(probe.evaluate, `Probe ${probe.id} missing evaluate function`)
    assert.ok(probe.sampleInput !== undefined, `Probe ${probe.id} missing sampleInput`)

    const pos = probe.evaluate!(probe.sampleInput)
    assert.equal(
      pos.passed,
      true,
      `Probe ${probe.id} (${probe.oracleClass}) failed on sampleInput: ${pos.explanation}`,
    )
    assert.equal(pos.verdict, 'VERIFIED')

    for (const [idx, badInput] of (probe.mustFailControls ?? []).entries()) {
      const neg = probe.evaluate!(badInput)
      assert.equal(
        neg.passed,
        false,
        `Probe ${probe.id} wrongly accepted mustFailControls[${idx}]`,
      )
    }
  }

  assert.deepEqual(
    [...seenClasses].sort(),
    ['anchor', 'exact', 'sampled', 'transfer'],
  )
})
