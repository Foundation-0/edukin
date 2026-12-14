import assert from 'node:assert/strict'
import test from 'node:test'

import { newGame, species, type Game } from '../src/game'
import { oldStart } from './old-start'
import { lessons } from '../src/lessons'
import { discoveries } from '../src/origin-rules'
import { recipes } from '../src/breeding'
import { projects } from '../src/projects'
import {
  aletheia,
  canon,
  createUnifiedLearningEngine,
  edumonBridge,
  edumonOriginHyperEdgeId,
  edumonFieldworkHyperEdgeId,
  edumonLessonPortalId,
  edumonValleyPortalId,
  feynman,
  metamap,
  natsci,
  Q,
  SUNLEAF_VALLEY_PORTAL_KEYS,
  UnifiedLearningEngine,
  verifyIsomorphism,
} from '../src/backend'

test('UnifiedLearningEngine merges all 5 domain bundles and passes strict Gate 5 validation with 0 errors and 0 warnings', () => {
  const engine = createUnifiedLearningEngine({ executeIsomorphismChecks: true })
  assert.ok(engine instanceof UnifiedLearningEngine)
  assert.equal(engine.validationReport.valid, true)
  assert.equal(engine.validationReport.errors.length, 0)
  assert.equal(engine.validationReport.warnings.length, 0)

  const stats = engine.validationReport.stats
  assert.equal(stats.substrateCount, 9)
  assert.ok(stats.invariantCount >= 75, `expected >= 75 invariants, got ${stats.invariantCount}`)
  assert.ok(stats.portalCount >= 295, `expected >= 295 portals, got ${stats.portalCount}`)
  assert.ok(stats.edgeCount >= 1350, `expected >= 1350 edges, got ${stats.edgeCount}`)
  assert.ok(stats.hyperEdgeCount >= 30, `expected >= 30 hyperEdges, got ${stats.hyperEdgeCount}`)
  assert.ok(stats.activityCount >= 120, `expected >= 120 activities, got ${stats.activityCount}`)
  assert.equal(stats.isomorphismCount, 28)
  assert.equal(stats.probeCount, 103)
  assert.ok(stats.frontierNodeCount >= 50)

  // All 6 Sunleaf Valley thematic entry portals exist and are wired to invariants + substrates
  for (const key of SUNLEAF_VALLEY_PORTAL_KEYS) {
    const portalId = edumonValleyPortalId(key)
    const portal = engine.graph.getPortal(portalId)
    assert.ok(portal, `missing Sunleaf Valley portal ${portalId}`)
    assert.equal(portal.lens, 'edumon-world')
    assert.ok(portal.invariantIds.length >= 1)
    assert.ok(engine.graph.getIncomingEdges(portalId, ['substrate_support']).length >= 1)
    const trigger = engine.getFeynmanTriggerForValleyPortal(key)
    assert.equal(trigger.valleyPortalKey, key)
    assert.ok(feynman.getFirstPrinciplesTree(trigger.treeId))
  }

  // Every registered isomorphism passes multi-step horizon=2 Gate 5 verification
  assert.equal(engine.isomorphismRegistry.list().length, stats.isomorphismCount)
  for (const iso of engine.isomorphismRegistry.list()) {
    const rep = verifyIsomorphism(iso, { horizon: 2 })
    assert.equal(rep.passed, true, `isomorphism ${iso.id} failed horizon-2 check: ${rep.failures.join(', ')}`)
  }
  assert.equal(engine.probeRegistry.list().length, stats.probeCount)

  // Public barrel exposes all 6 domain namespaces
  assert.ok(typeof aletheia.verifyIsomorphism === 'function')
  assert.ok(typeof metamap.builtInMetaMapGraphBundle === 'function')
  assert.ok(Array.isArray(canon.CANON_BUNDLE.nodes))
  assert.ok(typeof natsci.runAllNatSciCertificates === 'function')
  assert.ok(typeof feynman.evaluateFeynmanTeachBack === 'function')
  assert.ok(typeof edumonBridge.buildEdumonGraphBundle === 'function')
})

test('Cross-domain elementary-to-frontier paths bridge Sunleaf Valley to ML optimization, Bayt al-Hikma, gravity, virtual-human, ASKA Physical, and game theory', () => {
  const engine = createUnifiedLearningEngine()

  const pathSpecs: readonly {
    readonly label: string
    readonly targetId: string
    readonly expectedLenses: readonly string[]
  }[] = [
    {
      label: 'Sunleaf -> ML Optimization (Muon)',
      targetId: 'inv.spectral-steepest-muon',
      expectedLenses: ['edumon-world', 'computational-ml'],
    },
    {
      label: 'Sunleaf -> Bayt al-Hikma Parabolic Optics',
      targetId: natsci.OPTICS_IDS.parabolicMirror,
      expectedLenses: ['edumon-world', 'historical-science'],
    },
    {
      label: 'Sunleaf -> Gravity MOND & Equivalence Audit',
      targetId: natsci.PHYSICS_IDS.gravityAudit,
      expectedLenses: ['edumon-world', 'fundamental-physics-gravity'],
    },
    {
      label: 'Sunleaf -> Virtual-Human Saturable Homeostasis PBPK',
      targetId: natsci.BIO_IDS.pbpkSaturableHomeostasis,
      expectedLenses: ['edumon-world', 'life-sciences-physiology'],
    },
    {
      label: 'Sunleaf -> ASKA Physical Fracture & Lame Mechanics',
      targetId: natsci.ASKA_IDS.griffithParis,
      expectedLenses: ['edumon-world', 'industrial-physical-engineering'],
    },
    {
      label: 'Sunleaf -> ASKA Physical Brayton & Optifab Cooling',
      targetId: natsci.ASKA_IDS.braytonOptifab,
      expectedLenses: ['edumon-world', 'industrial-physical-engineering'],
    },
    {
      label: 'Sunleaf -> Game Theory Mixed Nash Equilibrium',
      targetId: 'inv.nash-fixed-point-indifference',
      expectedLenses: ['edumon-world', 'strategic-game-theory'],
    },
    {
      label: 'Sunleaf -> Game Theory von Neumann Minimax Duality',
      targetId: 'inv.minimax-saddle-duality',
      expectedLenses: ['edumon-world', 'strategic-game-theory'],
    },
  ]

  for (const spec of pathSpecs) {
    const plan = engine.planJourneyToConcept(spec.targetId)
    assert.equal(plan.reachable, true, `${spec.label} should be reachable`)
    assert.ok(plan.steps.length >= 4, `${spec.label} should span multiple tiers`)
    assert.equal(plan.steps[plan.steps.length - 1].nodeId, spec.targetId)
    for (const lens of spec.expectedLenses) {
      assert.ok(
        plan.lensesTraversed.includes(lens),
        `${spec.label} missing expected lens '${lens}' (got ${plan.lensesTraversed.join(', ')})`,
      )
    }
    const valleySteps = plan.steps.filter((s) => s.nodeId.startsWith('edumon.portal.valley.'))
    assert.ok(
      valleySteps.length >= 1,
      `${spec.label} should include at least one Sunleaf Valley thematic entry portal`,
    )
  }

  // Concept unification inspection exposes multi-lens portals and executable isomorphism bridges
  const unification = engine.inspectConceptUnification('inv.counterflow-exchange')
  assert.ok(unification !== null)
  assert.ok(Object.keys(unification.portalsByLens).length >= 2)
  assert.ok(unification.isomorphismBridges.length >= 1)
  assert.ok(unification.boundaryObstructions.length >= 1)

  const bridges = engine.discoverCrossLensBridges('inv.minimax-saddle-duality')
  assert.ok(bridges.some((b) => b.bridgeKind === 'executable_isomorphism'))
})

test('Edumon hydration, live gameplay events, 4-class Aletheia probes, and Law 2b Steelman diagnosis work end-to-end', () => {
  const engine = createUnifiedLearningEngine()

  // 1. Hydrate a raw Edumon save containing unearned tampered entries (sanitized without mutating input)
  const rawSave: Game = oldStart()
  rawSave.team[0].mastery = 1
  rawSave.completedProjects.push('nursery') // tampered: ember not caught yet
  rawSave.origins.push('melt') // tampered: prerequisites unmet
  const hydrated = engine.hydrateEdumonSave(rawSave, { learnerId: 'valley-explorer', asOf: '2026-12-01' })
  assert.deepEqual(hydrated.sanitizedDroppedItems.projects, ['nursery'])
  assert.deepEqual(hydrated.sanitizedDroppedItems.origins, ['melt'])
  assert.deepEqual(rawSave.completedProjects, ['nursery'], 'hydrateEdumonSave must not mutate caller save')
  assert.ok(hydrated.state.nodes[edumonLessonPortalId('pip', 0)].mastery > 0)
  assert.ok(hydrated.state.nodes[edumonValleyPortalId('plants')].mastery > 0)

  // 2. Live gameplay events: wrong answer yields Law 2b diagnosis + Feynman trigger; right answer credits mastery
  const pipLesson1 = lessons.pip[1]
  const wrongIdx = (pipLesson1.answer + 1) % pipLesson1.choices.length
  const wrongOutcome = engine.ingestEdumonEvent(hydrated.state, {
    type: 'lesson_answered',
    companionId: 'pip',
    lessonIndex: 1,
    choiceIndex: wrongIdx,
    timestamp: '2026-12-02',
  })
  assert.equal(wrongOutcome.accepted, true)
  assert.equal(wrongOutcome.correct, false)
  assert.ok(wrongOutcome.diagnosis !== undefined)
  assert.equal(wrongOutcome.diagnosis.classification, 'regime_boundary_violation')
  assert.ok(wrongOutcome.feynmanTrigger !== undefined)
  assert.equal(wrongOutcome.feynmanTrigger.valleyPortalKey, 'plants')

  const rightOutcome = engine.ingestEdumonEvent(wrongOutcome.state, {
    type: 'lesson_answered',
    companionId: 'pip',
    lessonIndex: 1,
    choiceIndex: pipLesson1.answer,
    timestamp: '2026-12-02',
  })
  assert.equal(rightOutcome.correct, true)
  assert.ok(rightOutcome.state.nodes[edumonLessonPortalId('pip', 1)].mastery > 0)

  // 3. Origins + Breeding + Fieldwork synthesis events unlock HyperEdges
  const fireDisc = discoveries.find((d) => d.id === 'fire')!
  const originRes = engine.ingestEdumonEvent(rightOutcome.state, {
    type: 'origin_attempted',
    pair: fireDisc.pair,
    choiceIndex: fireDisc.answer,
    timestamp: '2026-12-03',
  })
  assert.equal(originRes.correct, true)
  assert.equal(originRes.unlockedSynthesisId, edumonOriginHyperEdgeId('fire'))

  const sunpetal = recipes.find((r) => r.id === 'sunpetal')!
  const breedRes = engine.ingestEdumonEvent(originRes.state, {
    type: 'breeding_attempted',
    parents: sunpetal.parents,
    choiceIndex: sunpetal.answer,
    timestamp: '2026-12-03',
  })
  assert.equal(breedRes.correct, true)

  const nursery = projects.find((p) => p.id === 'nursery')!
  const fwRes = engine.ingestEdumonEvent(breedRes.state, {
    type: 'fieldwork_attempted',
    projectId: nursery.id,
    answers: nursery.steps.map((s) => s.answer),
    timestamp: '2026-12-03',
  })
  assert.equal(fwRes.correct, true)
  assert.equal(fwRes.unlockedSynthesisId, edumonFieldworkHyperEdgeId('nursery'))
  const synthStatuses = engine.getSynthesisReadiness(fwRes.state)
  assert.ok(synthStatuses.some((s) => s.hyperEdgeId === edumonFieldworkHyperEdgeId('nursery') && s.status === 'completed'))

  // 4. Evaluate one runnable probe from each of the 4 Aletheia oracle classes (exact, sampled, anchor, transfer)
  let state = fwRes.state
  const probeIdsByClass = [
    'probe.canon.gd-stability-wall', // exact
    'probe.feynman.sampled-hedge-regret', // sampled
    'probe.canon.gd-trajectory-anchor', // anchor
    'probe.natsci.transfer.counterflow-heat-to-renal-vascular', // transfer
  ] as const

  const seenClasses = new Set<string>()
  for (const pid of probeIdsByClass) {
    const probe = engine.graph.getProbe(pid)
    assert.ok(probe && probe.sampleInput !== undefined, `missing sampleInput on ${pid}`)
    const out = engine.evaluateProbe(state, pid, probe.sampleInput, { evaluatedAt: '2026-12-04' })
    assert.equal(out.result.passed, true, `expected ${pid} to pass on sampleInput: ${out.result.explanation}`)
    seenClasses.add(out.probe.oracleClass)
    state = out.state
  }
  assert.deepEqual([...seenClasses].sort(), ['anchor', 'exact', 'sampled', 'transfer'])

  // 5. Law 2b Steelman diagnosis via canonical ML misconception and via graph BoundaryObstruction
  const mlDiag = engine.diagnoseHypothesis({
    kind: 'quadratic_step_size',
    eigenvalues: [1, 4],
    eta: 1,
  })
  assert.ok(mlDiag !== null)
  assert.equal(mlDiag.classification, 'regime_boundary_violation')
  assert.ok(mlDiag.validSubRegime.length > 0)

  const obsDiag = engine.diagnoseHypothesis({
    kind: 'obstruction',
    obstructionId: 'edumon.obs.iron-melting-oxidation-regime',
    learnerRuleSummary: 'Red-hot glowing iron at 800 C is already molten.',
  })
  assert.ok(obsDiag !== null)
  assert.equal(obsDiag.obstructionId, 'edumon.obs.iron-melting-oxidation-regime')
  assert.ok(obsDiag.validSubRegime.includes('1,538'))

  // 6. Executable isomorphism transfer verification updates verifiedIsomorphismIds
  const xfer = engine.verifyCrossDomainTransfer(state, 'iso.natsci.abcd-optics-to-heavy-ball', {
    evaluatedAt: '2026-12-05',
  })
  assert.equal(xfer.verified, true)
  assert.ok(xfer.state.verifiedIsomorphismIds.includes('iso.natsci.abcd-optics-to-heavy-ball'))
})

test('Feynman 4-step teach-back enforces jargon-lock, preserves single-lens fragility, clears fragility on cross-lens transfer, and drills down to axioms', () => {
  const engine = createUnifiedLearningEngine()
  let state = engine.createLearner({ learnerId: 'feynman-student', asOf: '2026-12-01' })

  // 1. First-principles drill-down on cold learner finds deepest unmastered base axioms + Sunleaf entry portal
  const drill = engine.drillDownFirstPrinciples('inv.counterflow-exchange', state)
  assert.equal(drill.targetMastered, false)
  assert.ok(drill.deepestUnmasteredAxioms.length >= 1)
  assert.ok(drill.exposedHiddenAssumptions.length >= 1)
  assert.ok(drill.recommendedEntryPortalId !== null)

  // 2. Buzzword-only teach-back fails jargon lock and routes back to a concrete Sunleaf portal
  const jargonAttempt = engine.evaluateTeachBack(
    state,
    {
      conceptId: 'inv.nash-fixed-point-indifference',
      companionId: 'volt',
      plainExplanation: 'Nash equilibrium happens because duality and entropy reach equilibrium.',
      causalChain: [
        { from: 'nash', to: 'equilibrium', mechanism: 'Entropy causes Nash equilibrium.' },
      ],
    },
    { evaluatedAt: '2026-12-02' },
  )
  assert.equal(jargonAttempt.report.overallPassed, false)
  assert.equal(jargonAttempt.report.step1JargonGate.passed, false)
  assert.ok(jargonAttempt.report.step1JargonGate.ungroundedJargon.length >= 2)
  assert.ok(jargonAttempt.report.step3PortalReEntry !== null)
  state = jargonAttempt.state

  // 3. Single-lens plain-language mechanism pass raises mastery while keeping single-lens fragility elevated (>= 0.6)
  const validSingleLens = feynman.PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED.sampleInput!
  const singlePass = engine.evaluateTeachBack(state, validSingleLens, { evaluatedAt: '2026-12-03' })
  assert.equal(singlePass.report.overallPassed, true)
  assert.equal(singlePass.report.transferClearedFragility, false)
  const singleNode = singlePass.state.nodes['inv.nash-fixed-point-indifference']
  assert.ok(singleNode.mastery >= 0.68)
  assert.ok(singleNode.fragility >= 0.6, `expected elevated single-lens fragility >= 0.6, got ${singleNode.fragility}`)

  // 4. Full 4-step teach-back with Step 4 cross-lens re-expression clears fragility and grows stability
  const bioSample = feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0]
  const mlNext = feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.phiB(
    feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.mapForward(bioSample),
  )
  const fullPass = engine.evaluateTeachBack(
    singlePass.state,
    {
      ...validSingleLens,
      reExpression: {
        targetLens: 'computational-ml',
        isomorphismId: feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.id,
        restatedMechanism:
          'Multiplicative expert weights that sum to one shrink higher-loss experts until surviving active experts earn equal average loss.',
        variableCorrespondence: {
          move_probabilities: 'simplex_expert_weights',
          negative_expected_payoff: 'expert_bit_loss_vector',
        },
        sampleSourceState: bioSample,
        predictedTargetNextState: mlNext,
      },
    },
    { evaluatedAt: '2026-12-04', requireCrossLensForFullPass: true },
  )
  assert.equal(fullPass.report.overallPassed, true)
  assert.equal(fullPass.report.transferClearedFragility, true)
  const clearedNode = fullPass.state.nodes['inv.nash-fixed-point-indifference']
  assert.ok(clearedNode.fragility < singleNode.fragility)
  assert.ok(clearedNode.fragility <= 0.2, `expected fragility <= 0.2 after transfer, got ${clearedNode.fragility}`)
  assert.ok(clearedNode.lensCoverage.length >= 2)
  assert.ok(clearedNode.stabilityDays > singleNode.stabilityDays)
  assert.ok(fullPass.state.verifiedIsomorphismIds.includes(feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.id))
})

test('Game-theory hooks analyze live Edumon battles, Shapley fieldwork credit, Nature stress-tests, and proper scoring', () => {
  const engine = createUnifiedLearningEngine()

  // 1. Live Edumon battle turn analysis on Turn 2 (Big hit): Horolune Orbit Shift dodges Big hit (0 damage taken)
  const g = oldStart()
  g.team.push({ id: 'luna', level: 6, xp: 0, hp: 36, mastery: 3, battles: 2 })
  g.lead = 'luna'
  g.battle = {
    foe: { id: 'stone', level: 6, xp: 0, hp: 36, mastery: 0, battles: 0 },
    turn: 2, // Big hit!
    participants: ['luna'],
    log: `${species.stone.name} telegraphs Big hit.`,
  }
  const lunaAnalysis = engine.analyzeBattleTurn(g)
  assert.ok(lunaAnalysis !== null)
  assert.equal(lunaAnalysis.incomingIntent, 'Big hit')
  assert.equal(lunaAnalysis.evaluations[3].damageTaken, 0, 'Horolune Orbit Shift must dodge Big hit')
  assert.equal(lunaAnalysis.bestSurvivalVictoryMoveIndex, 3)

  // 2. Two-partner Fieldwork exact rational Shapley attribution (Efficiency, Symmetry, Dummy)
  const nurseryShapley = engine.attributeFieldworkSynergy({ projectId: 'nursery' })
  assert.equal(nurseryShapley.projectId, 'nursery')
  assert.equal(nurseryShapley.audit.efficiencyHolds, true)
  assert.equal(nurseryShapley.audit.symmetryHolds, true)
  assert.equal(nurseryShapley.audit.dummyPlayerHolds, true)
  assert.ok(nurseryShapley.shapleyByCompanion.pip.gt(Q.ZERO))
  assert.ok(nurseryShapley.shapleyByCompanion.ember.gt(Q.ZERO))
  assert.equal(
    nurseryShapley.shapleyByCompanion.pip.add(nurseryShapley.shapleyByCompanion.ember).eq(
      nurseryShapley.audit.grandCoalitionValue,
    ),
    true,
  )

  // 3. Adversarial Nature stress-test finds worst-case counterexample environment and exact minimax loss
  const natureReport = engine.stressTestAgainstNature(
    ['Naive fixed step eta=1', 'Adaptive preconditioned step'],
    ['Well-conditioned bowl (L=1)', 'Stiff ravine (L=4)'],
    [
      [0, 4],
      [1, 1],
    ],
  )
  assert.equal(natureReport.worstCaseByHypothesis[0].worstEnvironment, 'Stiff ravine (L=4)')
  assert.equal(natureReport.bestDeterministicHypothesisIndex, 1)
  assert.equal(natureReport.minimaxExpectedLoss.eq(Q.ONE), true)

  // 4. Proper scoring rule rewards truthful prediction confidence over extreme overconfidence
  const confidenceAudit = engine.scorePredictionConfidence('3/4', 1)
  assert.equal(confidenceAudit.brierIncentiveCompatible, true)
  assert.equal(confidenceAudit.naiveLinearEncouragesOverconfidence, true)
  assert.equal(
    confidenceAudit.expectedBrierRewardTruthful.gt(confidenceAudit.expectedBrierRewardReported),
    true,
  )
})

test('Orientation, temporal decay, daily session loop, and JSON round-trip serialization are deterministic and lossless', () => {
  const engine = createUnifiedLearningEngine()

  // 1. Adaptive cold-start orientation reduces entropy and seeds LearnerState
  const scopedNodes = [
    'arithmetic',
    'observation',
    edumonValleyPortalId('heat'),
    edumonValleyPortalId('plants'),
    'inv.proportional-rate-flux',
    'inv.exponential-relaxation',
    'inv.condition-number',
    'inv.gd-stability-wall',
  ]
  let orient = engine.startOrientation({
    learnerId: 'orient-learner',
    startedAt: '2026-12-01',
    maxQuestions: 4,
    candidateNodeIds: scopedNodes,
  })
  const initialEntropy = orient.entropyRemaining
  assert.ok(orient.nextQuestion !== null)

  let step = 0
  while (orient.nextQuestion && step < 3) {
    orient = engine.answerOrientation(orient, {
      questionId: orient.nextQuestion.questionId,
      nodeId: orient.nextQuestion.nodeId,
      passed: step % 2 === 0,
      confidenceSelfReport: 0.8,
      answeredAt: `2026-12-0${step + 1}`,
    })
    step++
  }
  assert.ok(orient.entropyRemaining < initialEntropy, 'orientation answers must reduce posterior entropy')

  let state = engine.applyOrientation(orient)
  assert.equal(state.learnerId, 'orient-learner')

  // 2. Record a valley activity, verify mastery, then advance time by 180 days to verify retention decay without peak erasure
  const lessonEvent = engine.ingestEdumonEvent(state, {
    type: 'lesson_answered',
    companionId: 'ember',
    lessonIndex: 0,
    choiceIndex: lessons.ember[0].answer,
    timestamp: '2026-12-05',
  })
  state = lessonEvent.state
  const beforeDecay = state.nodes[edumonLessonPortalId('ember', 0)]
  assert.ok(beforeDecay.mastery > 0)

  const decayed = engine.advanceTime(state, '2027-06-05')
  const afterDecay = decayed.nodes[edumonLessonPortalId('ember', 0)]
  assert.ok(afterDecay.mastery < beforeDecay.mastery, 'elapsed 180 days should decay effective mastery')
  assert.equal(afterDecay.peakMastery, beforeDecay.peakMastery, 'decay models rust without erasing peakMastery')
  assert.ok(afterDecay.retentionFactor < 1 && afterDecay.retentionFactor > 0)

  // 3. Build time-budgeted daily session loop
  const daily = engine.buildDailyLoop(decayed, {
    asOf: '2027-06-05',
    timeBudgetMinutes: 30,
    goalNodeId: 'inv.spectral-steepest-muon',
  })
  assert.ok(daily.items.length >= 1)
  assert.ok(daily.totalEstimatedMinutes <= 30)

  // 4. Plain-JSON round-trip determinism (byte-for-byte identical serialization)
  const json1 = engine.serializeLearnerState(decayed)
  const restored = engine.deserializeLearnerState(json1)
  const json2 = engine.serializeLearnerState(restored)
  assert.equal(json2, json1)
  assert.deepEqual(restored, decayed)
  assert.equal(restored.version, 1)
})
