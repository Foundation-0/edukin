import test from 'node:test'
import assert from 'node:assert/strict'
import { UnifiedConceptGraph } from '../src/backend/graph'
import type { ProbeEvaluationResult, ProbeSpec } from '../src/backend/types'
import {
  METAMAP_CATALOG_DATA,
  METAMAP_CLASSIC_PERSONAS,
  METAMAP_LENSES,
  METAMAP_ROOTS,
  SINGLE_LENS_INVARIANT_CAP,
  UNIFIED_ARCHETYPE_IDS,
  advanceLearnerTime,
  answerOrientationQuestion,
  applyActivityOutcome,
  applyOrientationToLearnerState,
  applyProbeResult,
  buildDailyLoop,
  builtInCatalog,
  builtInMetaMapGraphBundle,
  catalogToRawBundle,
  createInitialLearnerState,
  deserializeLearnerState,
  hydrateClassicPersonaStates,
  loadMetaMapBundle,
  planPathToTarget,
  projectClassicPersonas,
  senescenceCeilingFraction,
  serializeLearnerState,
  simulatePersonaTrajectory,
  startOrientation,
  verifyAndApplyIsomorphismTransfer,
  verifyCatalogContract,
  verifyLongitudinalLaws,
} from '../src/backend/metamap'

test('built-in MetaMap catalog preserves all 158 skills, 9 substrates, 11 lenses, and 72 activities', () => {
  const cat = builtInCatalog()
  const stats = cat.stats()

  assert.equal(stats.skills, 158)
  assert.equal(stats.substrates, 9)
  assert.equal(stats.activities, 72)
  assert.equal(stats.gates, 158)
  assert.equal(stats.bandGates, 151)
  assert.equal(stats.targeted, 876)
  assert.equal(stats.broadcast, 121)
  assert.equal(stats.negative, 83)

  for (const lens of METAMAP_LENSES) {
    assert.ok(stats.byLens[lens] > 0, `expected non-empty skills in MetaMap lens '${lens}'`)
  }
  for (const rootId of METAMAP_ROOTS) {
    const rootSkill = cat.skillById.get(rootId)
    assert.ok(rootSkill, `missing root skill '${rootId}'`)
    assert.equal(rootSkill.root, true)
    assert.equal(rootSkill.substrate, true)
  }

  const contractIssues = verifyCatalogContract(METAMAP_CATALOG_DATA)
  assert.deepEqual(contractIssues, [])
})

test('loadMetaMapBundle round-trips cleanly and catches structural contract violations', () => {
  const rawFiles = catalogToRawBundle(METAMAP_CATALOG_DATA)
  const loaded = loadMetaMapBundle(rawFiles, { strict: true })

  assert.equal(loaded.report.ok, true)
  assert.equal(loaded.report.errors.length, 0)
  assert.deepEqual(
    JSON.parse(JSON.stringify(loaded.data)),
    JSON.parse(JSON.stringify(METAMAP_CATALOG_DATA)),
  )

  // Negative controls: tamper with band cap sum (< 1.0), share sum (!= 100), and gate cycle
  const brokenFiles = catalogToRawBundle(METAMAP_CATALOG_DATA) as Record<string, any>
  brokenFiles['skills-cognitive.json'].skills[0].channel_cap_override = {
    '1': { study: 0.2, drill: 0.2, application: 0.2, consequence: 0.2 },
    '2': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
    '3': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
    '4': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
    '5': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
    '6': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
    '7': { study: 0.5, drill: 0.5, application: 0.5, consequence: 0.5 },
  }
  const firstActFile = Object.keys(brokenFiles).find((k) => k.startsWith('activities-'))!
  brokenFiles[firstActFile].activities[0].tiers[0].contribution[0].share += 15
  brokenFiles['edges-all.json'].gates.push(
    { target: 'cycle_a', target_level: 1, requires: [{ skill: 'cycle_b', level: 1 }] },
  )

  const brokenReport = loadMetaMapBundle(brokenFiles).report
  assert.equal(brokenReport.ok, false)
  const errorRules = new Set(brokenReport.errors.map((e) => e.rule))
  assert.ok(errorRules.has('caps.sum'))
  assert.ok(errorRules.has('contrib.share'))
  assert.ok(errorRules.has('orphan.skill'))
})

test('builtInMetaMapGraphBundle passes UnifiedConceptGraph strict validation & Gate 5 checks', () => {
  const bundle = builtInMetaMapGraphBundle()
  const graph = UnifiedConceptGraph.fromBundle(bundle)
  const report = graph.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })

  assert.equal(report.valid, true, JSON.stringify(report.errors))
  assert.equal(report.errors.length, 0)
  assert.equal(report.warnings.length, 0)
  assert.equal(report.stats.substrateCount, 9)
  assert.equal(report.stats.portalCount, 149)
  assert.ok(report.stats.invariantCount >= 12)
  assert.equal(report.stats.activityCount, 72)
  assert.ok(report.stats.frontierNodeCount >= 5)

  const bridges = graph.discoverCrossLensBridges()
  assert.ok(bridges.length > 500)
})

test('core SP projection preserves two-span accelerated senescence, strandedNeeds, and classic persona laws', () => {
  const cat = builtInCatalog()
  const strength = cat.skillById.get('strength')!
  // Engine formula witness: onset 30 (0.008/yr), accelerated onset 60 (0.02/yr) => at 70: 1 - 30*0.008 - 10*0.02 = 0.56
  assert.ok(Math.abs(senescenceCeilingFraction(strength.senescence, 70) - 0.56) < 1e-12)

  const projections = projectClassicPersonas('2026-07-29', cat)
  assert.equal(Object.keys(projections).length, METAMAP_CLASSIC_PERSONAS.length)

  // Adversarial exploiter Kit: unattested self-reported Application SP is inadmissible
  const kitMl = projections.exploiter.skills.machine_learning
  assert.ok(kitMl.inadmissibleSp > 300_000)
  assert.ok(kitMl.verifiedLevel <= 74)
  assert.equal(kitMl.verifiedLevel + kitMl.provisionalLevels, kitMl.level)
  assert.ok(kitMl.strandedNeeds !== null)

  // Athlete Marta: senescence ceiling binds on physical attributes while coaching/teaching flourishes
  const martaBalance = projections.athlete.skills.balance_agility
  const martaStrength = projections.athlete.skills.strength
  assert.equal(martaBalance.level, 17)
  assert.ok(martaStrength.ceilingLevel < strength.max)
  assert.ok(martaStrength.ceilingBinding || martaBalance.ceilingBinding)
  assert.ok(projections.athlete.skills.teaching.level >= 20)

  // Child Ada & Engineer Ravi locked parity spot-checks
  assert.equal(projections.child.skills.programming_fundamentals.level, 6)
  assert.equal(projections.child.skills.reading_comprehension.level, 20)
  assert.equal(projections.founder.skills.sales.level, 23)

  // Unified hydration preserves metaMap accounting and plain JSON purity
  const hydrated = hydrateClassicPersonaStates('2026-07-29', cat)
  const ravi = hydrated.engineer
  assert.ok(ravi.nodes.programming_fundamentals.metaMap!.level > 20)
  assert.deepEqual(deserializeLearnerState(serializeLearnerState(ravi)), ravi)
})

test('anti-silo fragility cannot be gamed by single-lens grinding and clears only on cross-lens corroboration or transfer', () => {
  const graph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  let state = createInitialLearnerState({ learnerId: 'silo-tester', asOf: '2026-08-01' })

  const singleLensDrill = {
    id: 'test.control.drill',
    title: 'Control Loop Tuning Drill',
    summary: 'Single-lens engineering proportional control drill',
    kind: 'metamap-activity' as const,
    primaryLens: 'engineering-systems' as const,
    complexityTier: 3 as const,
    evidenceChannel: 'drill' as const,
    provenanceRequired: false,
    estimatedMinutes: 15,
    prerequisiteNodeIds: [],
    evidenceWeights: [
      { nodeId: 'control_systems', weight: 1, lens: 'engineering-systems' as const },
    ],
  }

  let prevPortalMastery = 0
  for (let i = 0; i < 20; i++) {
    state = applyActivityOutcome(graph, state, {
      activity: singleLensDrill,
      performedAt: '2026-08-01',
      score: 1,
    })
    const curPortalMastery = state.nodes.control_systems.mastery
    assert.ok(curPortalMastery >= prevPortalMastery, 'mastery must never drop on positive evidence')
    prevPortalMastery = curPortalMastery
  }

  const invBefore = state.nodes['mm.inv.iterative-feedback-regulation']
  assert.ok(invBefore, 'illuminated invariant should receive single-lens projection evidence')
  assert.ok(
    invBefore.fragility >= 0.55,
    `single-lens grinding must keep fragility >= 0.55, got ${invBefore.fragility}`,
  )
  assert.ok(
    invBefore.mastery <= SINGLE_LENS_INVARIANT_CAP + 1e-6,
    `single-lens invariant mastery must be capped at ${SINGLE_LENS_INVARIANT_CAP}, got ${invBefore.mastery}`,
  )
  assert.equal(state.nodes.optimization ?? undefined, undefined)

  // Verify transfer across executable isomorphism control_systems <-> optimization
  const transfer = verifyAndApplyIsomorphismTransfer(
    graph,
    state,
    'mm.iso.feedback-contraction-gd',
    '2026-08-02',
  )
  assert.equal(transfer.verified, true)
  state = transfer.state

  const invAfter = state.nodes['mm.inv.iterative-feedback-regulation']
  assert.ok(
    invAfter.fragility < 0.35,
    `verified isomorphism transfer must slash fragility below 0.35, got ${invAfter.fragility}`,
  )
  assert.ok(state.verifiedIsomorphismIds.includes('mm.iso.feedback-contraction-gd'))
  assert.ok((state.nodes.optimization?.mastery ?? 0) > 0, 'transfer unlocks cross-domain credit')

  // Subsequent practice on control_systems now propagates cross-domain credit across the unlocked bridge
  const optBefore = state.nodes.optimization.mastery
  state = applyActivityOutcome(graph, state, {
    activity: singleLensDrill,
    performedAt: '2026-08-02',
    score: 1,
  })
  assert.ok(state.nodes.optimization.mastery > optBefore)
})

test('provenance-bound consequence activities reject unattested self-reports, and verification lag matures on time advance', () => {
  const graph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  let state = createInitialLearnerState({ learnerId: 'prov-tester', asOf: '2026-08-01' })
  const protoAct = graph.getActivity('build_physical_prototype')!

  // Unattested self-report on provenanceRequired consequence activity -> blocked!
  const rejected = applyActivityOutcome(graph, state, {
    activity: protoAct,
    tier: 1,
    performedAt: '2026-08-01',
    provenance: { attestedBy: 'self', method: 'self_report', confidence: 0.2 },
  })
  assert.equal(rejected.nodes.rapid_prototyping.mastery, 0)
  assert.ok((rejected.nodes.rapid_prototyping.metaMap?.inadmissibleSp ?? 0) > 0)

  // Attested execution with respectVerificationLag queues pendingOutcome and matures after lag days
  const queued = applyActivityOutcome(graph, state, {
    activity: protoAct,
    tier: 1,
    performedAt: '2026-08-01',
    respectVerificationLag: true,
    provenance: { attestedBy: 'supervisor', method: 'photo', confidence: 0.95 },
  })
  assert.equal(queued.pendingOutcomes?.length, 1)
  assert.equal(queued.nodes.rapid_prototyping ?? undefined, undefined)

  const matured = advanceLearnerTime(graph, queued, '2026-09-15')
  assert.equal(matured.pendingOutcomes?.length, 0)
  assert.ok((matured.nodes.rapid_prototyping?.mastery ?? 0) > 0)
})

test('temporal decay separates rust from peakMastery, spaced recall beats cramming on stability, and obstructions track & resolve', () => {
  const graph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  const drill = {
    id: 'test.linalg.drill',
    title: 'Linear Algebra Operator Drill',
    summary: 'Matrix transformation drill',
    kind: 'metamap-activity' as const,
    primaryLens: 'mathematical-formal' as const,
    complexityTier: 3 as const,
    evidenceChannel: 'drill' as const,
    provenanceRequired: false,
    estimatedMinutes: 20,
    prerequisiteNodeIds: [],
    evidenceWeights: [{ nodeId: 'linear_algebra', weight: 1, lens: 'mathematical-formal' as const }],
  }

  // Massed cramming (3 sessions same day) vs Spaced practice (3 sessions 7 days apart)
  let crammed = createInitialLearnerState({ learnerId: 'crammer', asOf: '2026-08-01' })
  let spaced = createInitialLearnerState({ learnerId: 'spaced', asOf: '2026-08-01' })
  for (let i = 0; i < 3; i++) {
    crammed = applyActivityOutcome(graph, crammed, { activity: drill, performedAt: '2026-08-01' })
    const day = `2026-08-${String(1 + i * 7).padStart(2, '0')}`
    spaced = applyActivityOutcome(graph, spaced, { activity: drill, performedAt: day })
  }
  assert.ok(
    spaced.nodes.linear_algebra.stabilityDays > crammed.nodes.linear_algebra.stabilityDays,
    'spaced practice must grow half-life stability more than massed cramming',
  )

  // Decay over 9 months preserves peakMastery while reducing active mastery
  const peakBefore = spaced.nodes.linear_algebra.peakMastery
  const masteryBefore = spaced.nodes.linear_algebra.mastery
  const decayed = advanceLearnerTime(graph, spaced, '2027-05-15')
  assert.ok(decayed.nodes.linear_algebra.mastery < masteryBefore)
  assert.equal(decayed.nodes.linear_algebra.peakMastery, peakBefore)

  // Obstruction failure logging and probe repair
  const probe: ProbeSpec = {
    id: 'test.probe.rank-deficiency',
    title: 'Singular Matrix Inversion Check',
    prompt: 'Solve A x = b when det(A) = 0',
    oracleClass: 'exact',
    targetNodeIds: ['linear_algebra'],
    lens: 'mathematical-formal',
    complexityTier: 3,
    obstructionIds: ['obs.singular-matrix'],
  }
  const failRes: ProbeEvaluationResult = {
    probeId: probe.id,
    oracleClass: 'exact',
    passed: false,
    verdict: 'FALSIFIED',
    score: 0,
    lens: 'mathematical-formal',
    explanation: 'Naive inverse fails on singular matrix',
  }
  const withObs = applyProbeResult(graph, decayed, probe, failRes, '2027-05-16')
  assert.ok(withObs.nodes.linear_algebra.activeObstructions.includes('obs.singular-matrix'))
  assert.equal(withObs.misconceptionLog.length, 1)
  assert.equal(withObs.misconceptionLog[0].resolvedAt, null)

  const passRes: ProbeEvaluationResult = {
    probeId: probe.id,
    oracleClass: 'exact',
    passed: true,
    verdict: 'VERIFIED',
    score: 1,
    lens: 'mathematical-formal',
    exactResidualZero: true,
    negativeControlsRejected: true,
    explanation: 'Pseudoinverse / nullspace condition verified',
  }
  const repaired = applyProbeResult(graph, withObs, probe, passRes, '2027-05-17')
  assert.equal(repaired.nodes.linear_algebra.activeObstructions.length, 0)
  assert.ok(repaired.nodes.linear_algebra.resolvedObstructions.includes('obs.singular-matrix'))
  assert.equal(repaired.misconceptionLog[0].resolvedAt, '2027-05-17')
})

test('cold-start Orientation converges via high-information DAG cutpoints and separates synthetic learner levels', () => {
  const fullGraph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  const mathSpineIds = [
    'arithmetic',
    'reading_comprehension',
    'observation',
    'algebra',
    'geometry_trigonometry',
    'calculus',
    'linear_algebra',
    'statistics_probability',
    'programming_fundamentals',
    'optimization',
    'machine_learning',
    'mm.inv.preconditioned-landscape-optimization',
  ]
  const sub = fullGraph.extractSubgraph(mathSpineIds, {
    includeAncestorPrerequisites: true,
    includeSupportingSubstrates: true,
  })

  // Synthetic ground-truth intermediate learner: knows roots, algebra, programming, linear_algebra, calculus; not optimization or ML
  const groundTruthKnown = new Set([
    'curiosity',
    'attention',
    'observation',
    'arithmetic',
    'reading_comprehension',
    'algebra',
    'programming_fundamentals',
    'linear_algebra',
    'calculus',
  ])

  let orient = startOrientation(sub, {
    learnerId: 'orient-intermediate',
    maxQuestions: 7,
    startedAt: '2026-08-05',
  })
  const initialEntropy = orient.entropyRemaining
  assert.ok(orient.nextQuestion !== null)

  while (orient.status === 'in_progress' && orient.nextQuestion) {
    const q = orient.nextQuestion
    orient = answerOrientationQuestion(sub, orient, {
      passed: groundTruthKnown.has(q.nodeId),
      answeredAt: '2026-08-05',
    })
  }

  assert.ok(orient.entropyRemaining < initialEntropy * 0.72)
  assert.ok(orient.posteriorByNode.arithmetic.mean > orient.posteriorByNode.machine_learning.mean)

  const seeded = applyOrientationToLearnerState(sub, orient)
  assert.ok((seeded.nodes.arithmetic?.mastery ?? 0) > 0.4)
  assert.deepEqual(deserializeLearnerState(serializeLearnerState(seeded)), seeded)
})

test('DailyLoop respects time budgets & slot diversity, and planPathToTarget reaches frontier ML optimization', () => {
  const graph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  const hydrated = hydrateClassicPersonaStates('2026-07-29', builtInCatalog(), graph)
  const raviRusty = advanceLearnerTime(graph, hydrated.engineer, '2027-06-01')

  const loop = buildDailyLoop(graph, raviRusty, {
    asOf: '2027-06-01',
    timeBudgetMinutes: 60,
    goalNodeId: 'mm.inv.preconditioned-landscape-optimization',
  })

  assert.ok(loop.totalEstimatedMinutes <= 60)
  assert.ok(loop.items.length >= 2)
  const slotKinds = new Set(loop.items.map((i) => i.slotKind))
  assert.ok(
    slotKinds.size >= 2,
    `expected diverse daily loop slot kinds, got ${[...slotKinds].join(',')}`,
  )

  // Path planning from cold beginner to preconditioned ML optimization frontier
  const cold = createInitialLearnerState({ learnerId: 'cold-path', asOf: '2026-08-05' })
  const coldPlan = planPathToTarget(
    graph,
    'mm.inv.preconditioned-landscape-optimization',
    cold,
  )
  assert.equal(coldPlan.reachable, true)
  assert.ok(coldPlan.steps.length >= 6)
  assert.equal(
    coldPlan.steps[coldPlan.steps.length - 1].nodeId,
    'mm.inv.preconditioned-landscape-optimization',
  )
  const stepIds = coldPlan.steps.map((s) => s.nodeId)
  assert.ok(stepIds.indexOf('arithmetic') < stepIds.indexOf('linear_algebra'))
  assert.ok(stepIds.indexOf('linear_algebra') < stepIds.indexOf('optimization'))
  assert.ok(
    stepIds.indexOf('optimization') <
      stepIds.indexOf('mm.inv.preconditioned-landscape-optimization'),
  )
  assert.ok(coldPlan.lensesTraversed.length >= 2)

  // Experienced engineer Ravi needs strictly fewer steps to the same frontier target
  const raviPlan = planPathToTarget(
    graph,
    'mm.inv.preconditioned-landscape-optimization',
    hydrated.engineer,
  )
  assert.ok(raviPlan.steps.length < coldPlan.steps.length)
})

test('all four longitudinal persona archetypes and classic MetaMap laws pass deterministic verification', () => {
  for (const id of UNIFIED_ARCHETYPE_IDS) {
    const report = simulatePersonaTrajectory(id)
    assert.equal(
      report.lawsVerified.monotonicOnPositiveEvidence,
      true,
      `${id} failed monotonicOnPositiveEvidence`,
    )
    assert.equal(
      report.lawsVerified.antiSiloFragilityEnforced,
      true,
      `${id} failed antiSiloFragilityEnforced`,
    )
    assert.equal(
      report.lawsVerified.retentionDecayAndRecoveryValid,
      true,
      `${id} failed retentionDecayAndRecoveryValid`,
    )
    assert.equal(report.lawsVerified.jsonRoundTripClean, true, `${id} failed jsonRoundTripClean`)
  }

  const audit = verifyLongitudinalLaws()
  assert.equal(audit.allPassed, true, JSON.stringify(audit.classicChecks))
})

test('adversarial regressions: upstream prerequisite lens isolation, verification-lag single counting, provisional gate lock, hyperedge topo order, and strict snapshot deserialization', () => {
  // 1. Upstream invariant prerequisite reinforcement never leaks an unpracticed primaryLensOfNode
  const customGraph = UnifiedConceptGraph.fromBundle({
    nodes: [
      {
        kind: 'invariant',
        id: 'inv.base',
        title: 'Base Proportional Law',
        summary: 'Linear ratio law',
        structuralStatement: 'y = k x',
        complexityTier: 1,
        spineIds: ['balance-flow-spectral-ml'],
        projections: [
          {
            lens: 'mathematical-formal',
            title: 'Formal Ratio',
            phenomenon: 'y/x = k',
            observables: ['ratio'],
          },
        ],
        decay: { disuse: { decayClass: 'M', halfLifeDays: 365, retentionFloor: 0.7 } },
      },
      {
        kind: 'portal',
        id: 'portal.edumon.child',
        title: 'Sunleaf Ratio Experiment',
        summary: 'Edumon valley ratio trial',
        lens: 'edumon-world',
        complexityTier: 2,
        invariantIds: ['inv.base'],
        sourceSystem: 'edumon-mvp',
      },
      {
        kind: 'portal',
        id: 'portal.edumon.parent-b',
        title: 'Sunleaf Partner B',
        summary: 'Second synthesis parent',
        lens: 'edumon-world',
        complexityTier: 1,
        invariantIds: ['inv.base'],
        sourceSystem: 'edumon-mvp',
      },
      {
        kind: 'portal',
        id: 'portal.a.synthesized',
        title: 'Synthesized Discovery',
        summary: 'Multi-parent origin discovery',
        lens: 'edumon-world',
        complexityTier: 3,
        invariantIds: ['inv.base'],
        sourceSystem: 'edumon-mvp',
      },
      {
        kind: 'portal',
        id: 'portal.z.final',
        title: 'Downstream Frontier',
        summary: 'Depends on synthesized discovery',
        lens: 'edumon-world',
        complexityTier: 4,
        invariantIds: ['inv.base'],
        sourceSystem: 'edumon-mvp',
      },
    ],
    edges: [
      {
        id: 'e.prereq.inv-to-child',
        edgeType: 'prerequisite',
        from: 'inv.base',
        to: 'portal.edumon.child',
        requiredLevel: 5,
        requiredMastery: 0.3,
      },
      {
        id: 'e.prereq.synth-to-final',
        edgeType: 'prerequisite',
        from: 'portal.a.synthesized',
        to: 'portal.z.final',
        requiredMastery: 0.3,
      },
    ],
    hyperEdges: [
      {
        id: 'he.compose',
        edgeType: 'composition',
        sources: ['portal.edumon.child', 'portal.edumon.parent-b'],
        target: 'portal.a.synthesized',
        synthesisCondition: 'Combine both valley clues',
      },
    ],
    activities: [
      {
        id: 'act.edumon.1',
        title: 'Edumon Valley Trial 1',
        summary: 'Single-lens edumon trial',
        kind: 'edumon-lesson',
        primaryLens: 'edumon-world',
        complexityTier: 2,
        evidenceChannel: 'drill',
        provenanceRequired: false,
        estimatedMinutes: 12,
        prerequisiteNodeIds: [],
        evidenceWeights: [{ nodeId: 'portal.edumon.child', weight: 1, lens: 'edumon-world' }],
      },
    ],
  })

  let st = createInitialLearnerState({ learnerId: 'adv-silo', asOf: '2026-08-01' })
  for (let i = 0; i < 12; i++) {
    st = applyActivityOutcome(customGraph, st, {
      activity: 'act.edumon.1',
      performedAt: '2026-08-01',
    })
  }
  assert.deepEqual(st.nodes['inv.base'].lensCoverage, ['edumon-world'])
  assert.equal(st.nodes['inv.base'].masteryByLens['mathematical-formal'], undefined)
  assert.ok(st.nodes['inv.base'].fragility >= 0.55)
  assert.ok(st.nodes['inv.base'].mastery <= SINGLE_LENS_INVARIANT_CAP + 1e-6)

  // 2. Verification lag increments completedActivityCounts exactly once upon maturation with instanceDecay(1)
  const mmGraph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  const fresh = createInitialLearnerState({ learnerId: 'lag-single', asOf: '2026-08-01' })
  const immediate = applyActivityOutcome(mmGraph, fresh, {
    activity: 'build_physical_prototype',
    tier: 1,
    performedAt: '2026-08-31',
    respectVerificationLag: false,
  })
  const laggedQueued = applyActivityOutcome(mmGraph, fresh, {
    activity: 'build_physical_prototype',
    tier: 1,
    performedAt: '2026-08-01',
    respectVerificationLag: true,
  })
  assert.equal(laggedQueued.completedActivityCounts['build_physical_prototype:T1'], undefined)
  const laggedMatured = advanceLearnerTime(mmGraph, laggedQueued, '2026-08-31')
  assert.equal(laggedMatured.completedActivityCounts['build_physical_prototype:T1'], 1)
  assert.equal(laggedMatured.completedActivityCounts['build_physical_prototype'], 1)
  assert.equal(
    laggedMatured.nodes.rapid_prototyping.mastery,
    immediate.nodes.rapid_prototyping.mastery,
  )

  // 3. Provisional level (verifiedLevel === 0, level === 10) NEVER satisfies requiredLevel gate in planPathToTarget
  const provisionalState = {
    ...fresh,
    nodes: {
      'inv.base': {
        nodeId: 'inv.base',
        mastery: 0.5,
        peakMastery: 0.5,
        uncertainty: 0.3,
        confidence: 0.7,
        lastPracticedAt: '2026-08-01',
        stabilityDays: 30,
        retentionFactor: 1,
        practiceCount: 3,
        lensCoverage: ['edumon-world' as const],
        masteryByLens: { 'edumon-world': 0.5 },
        fragility: 0.6,
        verifiedTransferBridges: [],
        activeObstructions: [],
        resolvedObstructions: [],
        metaMap: {
          level: 10,
          verifiedLevel: 0,
          provisionalLevels: 10,
          ceilingLevel: 100,
          ceilingBinding: false,
          band: 2,
          effectiveSp: 500,
          rawSp: 500,
          lockedSp: 0,
          cashedSp: 0,
          strandedSp: 0,
          inadmissibleSp: 0,
          strandedNeeds: null,
          byChannel: { study: 300, drill: 200, application: 0, consequence: 0 },
          wastedByChannel: { study: 0, drill: 0, application: 0, consequence: 0 },
        },
      },
    },
  }
  const provPlan = planPathToTarget(customGraph, 'portal.edumon.child', provisionalState)
  assert.ok(
    provPlan.steps.some((s) => s.nodeId === 'inv.base'),
    'provisional level (verifiedLevel=0) must not bypass requiredLevel=5 gate',
  )

  // 4. HyperEdge composition topological order in planPathToTarget: sources strictly precede synthesized target
  const synthPlan = planPathToTarget(customGraph, 'portal.z.final')
  const order = synthPlan.steps.map((s) => s.nodeId)
  assert.ok(order.indexOf('portal.edumon.child') < order.indexOf('portal.a.synthesized'))
  assert.ok(order.indexOf('portal.edumon.parent-b') < order.indexOf('portal.a.synthesized'))
  assert.ok(order.indexOf('portal.a.synthesized') < order.indexOf('portal.z.final'))

  // 5. buildDailyLoop respects small budgets (< 10m) and deserializeLearnerState rejects malformed array payloads
  const tinyLoop = buildDailyLoop(customGraph, fresh, { timeBudgetMinutes: 5 })
  assert.equal(tinyLoop.timeBudgetMinutes, 5)
  assert.ok(tinyLoop.totalEstimatedMinutes <= 5)

  assert.throws(() =>
    deserializeLearnerState(
      JSON.stringify({
        version: 1,
        learnerId: 'bad',
        asOf: '2026-08-01',
        nodes: [],
        completedActivityCounts: {},
        passedProbeIds: [],
        verifiedIsomorphismIds: [],
        unlockedSynthesisIds: [],
        misconceptionLog: [],
      }),
    ),
  )
  assert.throws(() =>
    deserializeLearnerState(
      JSON.stringify({
        version: 1,
        learnerId: 'bad2',
        asOf: '2026-08-01',
        nodes: {},
        completedActivityCounts: {},
        passedProbeIds: 'not-an-array',
        verifiedIsomorphismIds: [],
        unlockedSynthesisIds: [],
        misconceptionLog: [],
      }),
    ),
  )
})
