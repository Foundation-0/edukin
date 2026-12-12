import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  CANONICAL_SPINE_IDS,
  DOMAIN_LENSES,
  EVIDENCE_CHANNELS,
  METAMAP_BAND_MULTIPLIERS,
  METAMAP_BAND_RANGES,
  type ActivitySpec,
  type BoundaryObstructionEdge,
  type ConceptEdge,
  type DecaySpec,
  type DepthClass,
  type DomainPortal,
  type ExecutableIsomorphism,
  type GraphBundle,
  type HyperEdge,
  type InvariantNode,
  type LearnerState,
  type MetaMapBandSpec,
  type ProbeSpec,
  type SubstrateNode,
} from '../src/backend/types'
import { GraphContractError, UnifiedConceptGraph } from '../src/backend/graph'
import {
  Q,
  q,
  defineIsomorphism,
  verifyIsomorphism,
  verifyRejectsFakeMaps,
  invertIsomorphism,
} from '../src/backend/aletheia'
import {
  SINGLE_LENS_INVARIANT_CAP,
  advanceLearnerTime,
  answerOrientationQuestion,
  applyActivityOutcome,
  applyOrientationToLearnerState,
  buildDailyLoop,
  builtInCatalog,
  builtInMetaMapGraphBundle,
  catalogToRawBundle,
  createInitialLearnerState,
  deserializeLearnerState,
  loadMetaMapBundle,
  planPathToTarget,
  projectClassicPersonas,
  senescenceCeilingFraction,
  serializeLearnerState,
  startOrientation,
  verifyAndApplyIsomorphismTransfer,
  verifyLongitudinalLaws,
} from '../src/backend/metamap'
import { CANON_BUNDLE, buildCanonConceptGraph } from '../src/backend/canon'
import {
  FEYNMAN_GRAPH_BUNDLE,
  FEYNMAN_ISOMORPHISM_BY_ID,
  FP_TREE_MIXED_NASH_EQUILIBRIUM,
  PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED,
  applyFeynmanMasteryUpdate,
  evaluateFeynmanTeachBack,
} from '../src/backend/feynman'
import {
  EDUMON_INVARIANT_IDS,
  SUNLEAF_VALLEY_PORTAL_KEYS,
  UnifiedLearningEngine,
  createUnifiedLearningEngine,
  edumonFieldworkHyperEdgeId,
  edumonLessonPortalId,
  edumonOriginHyperEdgeId,
  edumonValleyPortalId,
  feynman,
  natsci,
} from '../src/backend'
import { lessons } from '../src/lessons'
import { discoveries } from '../src/origin-rules'
import { projects } from '../src/projects'

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')

const DEFAULT_DECAY: DecaySpec = {
  disuse: { decayClass: 'D', halfLifeDays: 365, retentionFloor: 0.5 },
}

function makeBands(depthClass: DepthClass, spBase = 100): MetaMapBandSpec[] {
  return METAMAP_BAND_RANGES[depthClass].map((levels, idx) => ({
    bandIndex: idx + 1,
    levels: [levels[0], levels[1]],
    spPerLevel: spBase * METAMAP_BAND_MULTIPLIERS[idx],
    definition: `Band ${idx + 1} anchor`,
    minElapsedDays: idx * 30,
  }))
}

interface RationalPair {
  readonly u: Q
  readonly v: Q
}

function makeLinearSpringIso(): ExecutableIsomorphism<RationalPair, RationalPair> {
  const step = (s: RationalPair): RationalPair => {
    const half = q(1, 2)
    const vNext = half.mul(s.v).sub(half.mul(s.u))
    const uNext = s.u.add(vNext)
    return { u: uNext, v: vNext }
  }
  const scale = q(3, 2)
  const invScale = q(2, 3)
  return defineIsomorphism<RationalPair, RationalPair>({
    id: 'iso.adv.spring-heavy-ball',
    title: 'Exact Q Damped Oscillator <-> Heavy-Ball Momentum',
    invariantId: 'inv.adv.symplectic',
    sourceNodeId: 'portal.adv.spring',
    targetNodeId: 'portal.adv.heavy-ball',
    sourceLens: 'fundamental-physics-gravity',
    targetLens: 'computational-ml',
    sourceStateDescription: '(u, v) in Q^2',
    targetStateDescription: '(3u/2, 3v/2) in Q^2',
    validRegime: 'Quadratic potential with linear restoring force',
    oracleClass: 'exact',
    mapForward: (s) => ({ u: s.u.mul(scale), v: s.v.mul(scale) }),
    mapInverse: (s) => ({ u: s.u.mul(invScale), v: s.v.mul(invScale) }),
    phiA: step,
    phiB: step,
    equalsA: (a, b) => a.u.eq(b.u) && a.v.eq(b.v),
    equalsB: (a, b) => a.u.eq(b.u) && a.v.eq(b.v),
    testStates: [
      { u: q(2, 1), v: q(0, 1) },
      { u: q(-5, 7), v: q(3, 4) },
      { u: q(11, 13), v: q(-7, 9) },
    ],
    breakdownWitness: {
      description: 'Anharmonic cubic term breaks scale-gauge intertwining',
      violatedAssumption: 'Linear restoring force',
      stateA: { u: q(2, 1), v: q(1, 1) },
      brokenPhiA: (s) => ({
        u: s.u.add(s.v),
        v: s.v.sub(s.u.mul(s.u).mul(s.u)),
      }),
    },
  })
}

function makeBaselineBundle(): GraphBundle {
  const substrates: SubstrateNode[] = [
    {
      kind: 'substrate',
      id: 'sub.adv.observation',
      title: 'Observation',
      summary: 'Careful measurement against controls.',
      category: 'epistemic',
      isRoot: true,
      primaryLens: 'cognitive-self',
      complexityTier: 1,
      depthClass: 'D40',
      maxKnownLevel: 40,
      spBase: 100,
      evidenceTopology: 'direct',
      decay: { disuse: { decayClass: 'C', halfLifeDays: 56, retentionFloor: 0.15 } },
      bands: makeBands('D40', 100),
    },
    {
      kind: 'substrate',
      id: 'fine_motor_dexterity',
      title: 'Fine Motor Dexterity',
      summary: 'Controlled hand precision.',
      category: 'embodied',
      isRoot: true,
      primaryLens: 'physical-natural',
      complexityTier: 1,
      depthClass: 'D70',
      maxKnownLevel: 70,
      spBase: 100,
      evidenceTopology: 'derived',
      derivedContributionInbound: [{ activity: 'act.adv.rig', share: 20 }],
      decay: { disuse: { decayClass: 'M', halfLifeDays: 7300, retentionFloor: 0.85 } },
      bands: makeBands('D70', 100),
      overuse: { drillRateLimitMinPerDay: 90, injuryEffects: ['focal_dystonia'] },
    },
    {
      kind: 'substrate',
      id: 'emotional_recognition',
      title: 'Emotional Recognition',
      summary: 'Reading affective state accurately.',
      category: 'affective-social',
      isRoot: true,
      primaryLens: 'economic-social',
      complexityTier: 1,
      depthClass: 'D40',
      maxKnownLevel: 40,
      spBase: 100,
      evidenceTopology: 'counterparty',
      decay: { disuse: { decayClass: 'F', halfLifeDays: 365, retentionFloor: 0.4 } },
      bands: makeBands('D40', 100),
    },
  ]

  const invariants: InvariantNode[] = [
    {
      kind: 'invariant',
      id: 'inv.adv.flux',
      title: 'Proportional Flux',
      summary: 'Rate proportional to gradient.',
      structuralStatement: 'J = k * delta_u',
      complexityTier: 1,
      spineIds: ['balance-flow-spectral-ml'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.adv.symplectic',
      title: 'Damped 2x2 Linear Recurrence',
      summary: 'Coupled two-state linear step.',
      structuralStatement: 'z_{k+1} = M z_k',
      complexityTier: 4,
      spineIds: ['balance-flow-spectral-ml', 'natsci-optics-mechanics-gravity'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.adv.frontier-ml',
      title: 'Preconditioned Optimization Stability Wall',
      summary: 'Spectral conditioning bounds step size.',
      structuralStatement: '0 < eta < 2 / lambda_max(P^{-1} H)',
      complexityTier: 5,
      isFrontier: true,
      spineIds: ['balance-flow-spectral-ml'],
      probeIds: ['probe.adv.exact-wall', 'probe.adv.cross-spine'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.adv.other-spine',
      title: 'Scale Normalization Invariance',
      summary: 'Homogeneous invariance under positive weight scaling.',
      structuralStatement: 'f(c * w) = f(w) for c > 0',
      complexityTier: 2,
      spineIds: ['scale-modular-norm-fp8'],
      decay: DEFAULT_DECAY,
    },
  ]

  const portals: DomainPortal[] = [
    {
      kind: 'portal',
      id: 'portal.adv.soup',
      title: 'Soup Spoons Conduction',
      summary: 'Metal vs wood spoon in hot soup.',
      lens: 'edumon-world',
      complexityTier: 1,
      invariantIds: ['inv.adv.flux'],
      sourceSystem: 'edumon-mvp',
      source: { system: 'edumon', ref: 'lesson:ember:0' },
    },
    {
      kind: 'portal',
      id: 'portal.adv.spring',
      title: 'Damped Spring',
      summary: 'Harmonic oscillator with damping.',
      lens: 'fundamental-physics-gravity',
      complexityTier: 4,
      invariantIds: ['inv.adv.symplectic'],
      sourceSystem: 'natsci',
    },
    {
      kind: 'portal',
      id: 'portal.adv.heavy-ball',
      title: 'Heavy-Ball Momentum',
      summary: 'Polyak momentum step.',
      lens: 'computational-ml',
      complexityTier: 5,
      invariantIds: ['inv.adv.symplectic', 'inv.adv.frontier-ml'],
      sourceSystem: 'canon',
    },
  ]

  const edges: ConceptEdge[] = [
    {
      id: 'edge.adv.sub-flux',
      edgeType: 'substrate_support',
      from: 'sub.adv.observation',
      to: 'inv.adv.flux',
      influenceScore: 7,
    },
    {
      id: 'edge.adv.flux-symp',
      edgeType: 'prerequisite',
      from: 'inv.adv.flux',
      to: 'inv.adv.symplectic',
      requiredMastery: 0.5,
    },
    {
      id: 'edge.adv.symp-ml',
      edgeType: 'specialization',
      from: 'inv.adv.symplectic',
      to: 'inv.adv.frontier-ml',
      constraintAdded: 'Anisotropic Hessian spectrum kappa >> 1',
    },
    {
      id: 'edge.adv.iso',
      edgeType: 'isomorphism',
      from: 'portal.adv.spring',
      to: 'portal.adv.heavy-ball',
      isomorphismId: 'iso.adv.spring-heavy-ball',
      bidirectional: true,
    },
    {
      id: 'edge.adv.obs',
      edgeType: 'boundary_obstruction',
      from: 'inv.adv.flux',
      to: 'inv.adv.frontier-ml',
      obstruction: {
        id: 'obs.adv.gd-wall',
        title: 'GD step size exceeds 2/lambda_max',
        summary: 'Linear step rule oscillates and diverges beyond 2/lambda_max.',
        regimeBoundary: 'eta >= 2 / lambda_max',
        violatedInvariant: '|1 - eta * lambda_max| < 1',
        validSubRegime: '0 < eta < 2 / lambda_max',
        counterexampleWitness: {
          description: '1D quadratic with lambda_max = 10, eta = 1/4',
          minimalInput: { lambdaMax: 10, eta: '1/4', x0: 1 },
          naivePrediction: 'Monotonic contraction',
          actualOutcome: 'x_1 = -3/2, x_2 = 9/4 (diverges)',
        },
        resolvingNodeId: 'inv.adv.frontier-ml',
      },
    },
  ]

  const hyperEdges: HyperEdge[] = [
    {
      id: 'he.adv.cross-spine',
      edgeType: 'composition',
      sources: ['inv.adv.flux', 'inv.adv.other-spine'],
      target: 'inv.adv.frontier-ml',
      synthesisCondition: 'Combine flux conditioning with normalization scale invariance',
      requiredMasteryBySource: { 'inv.adv.flux': 0.5, 'inv.adv.other-spine': 0.5 },
      requiredLevelBySource: { 'inv.adv.flux': 5 },
    },
  ]

  const activities: ActivitySpec[] = [
    {
      id: 'act.adv.rig',
      title: 'Assemble Sensor Rig',
      summary: 'Build test rig cleanly.',
      kind: 'metamap-activity',
      primaryLens: 'engineering-systems',
      complexityTier: 2,
      evidenceChannel: 'consequence',
      provenanceRequired: true,
      estimatedMinutes: 30,
      prerequisiteNodeIds: ['inv.adv.flux'],
      evidenceWeights: [
        { nodeId: 'inv.adv.flux', weight: 0.8, lens: 'engineering-systems' },
        { nodeId: 'fine_motor_dexterity', weight: 0.2, lens: 'physical-natural' },
      ],
      tiers: [
        {
          tier: 1,
          name: 'Remediated sensor bench',
          gate: [{ skill: 'sub.adv.observation', level: 1 }],
          instanceDefinition: 'Solder and assemble a remediated sensor bench with logged readings.',
          poolSp: 100,
          verificationLagDays: 0,
          contribution: [
            { skill: 'inv.adv.flux', share: 80, sp: 80 },
            { skill: 'fine_motor_dexterity', share: 20, sp: 20 },
          ],
          bandCeiling: 2,
          failureLockedSp: 40,
        },
      ],
    },
    {
      id: 'act.adv.cross-synth',
      title: 'Cross-Spine Synthesis Lab',
      summary: 'Synthesizes flux and normalization.',
      kind: 'aletheia-lab',
      primaryLens: 'computational-ml',
      complexityTier: 5,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 25,
      prerequisiteNodeIds: ['inv.adv.flux'],
      evidenceWeights: [{ nodeId: 'inv.adv.frontier-ml', weight: 1 }],
      hyperEdgeId: 'he.adv.cross-spine',
      probeIds: ['probe.adv.exact-wall', 'probe.adv.cross-spine'],
    },
  ]

  const probes: ProbeSpec[] = [
    {
      id: 'probe.adv.exact-wall',
      title: 'Exact GD Stability Wall',
      prompt: 'Verify contraction for given eta and lambda_max.',
      oracleClass: 'exact',
      targetNodeIds: ['inv.adv.frontier-ml'],
      lens: 'computational-ml',
      complexityTier: 5,
    },
    {
      id: 'probe.adv.cross-spine',
      title: 'Cross-Spine Conditioning & Scale Probe',
      prompt: 'Check effective step size under normalization scaling.',
      oracleClass: 'exact',
      targetNodeIds: ['inv.adv.frontier-ml', 'inv.adv.other-spine'],
      lens: 'computational-ml',
      complexityTier: 5,
    },
    {
      id: 'probe.adv.transfer',
      title: 'Spring to Momentum Transfer',
      prompt: 'Transfer damping ratio across executable isomorphism.',
      oracleClass: 'transfer',
      targetNodeIds: ['inv.adv.symplectic'],
      lens: 'fundamental-physics-gravity',
      targetLens: 'computational-ml',
      isomorphismId: 'iso.adv.spring-heavy-ball',
      complexityTier: 5,
    },
  ]

  return {
    nodes: [...substrates, ...invariants, ...portals],
    edges,
    hyperEdges,
    activities,
    isomorphisms: [makeLinearSpringIso()],
    probes,
  }
}

// ===========================================================================
// 1. Adversarial Graph, DAG, MetaMap v0.4 Rules & Multi-Spine Closure Checks
// ===========================================================================

test('adversarial DAG & synthesis cycle detection rejects multi-hop mixed cycles', () => {
  const base = UnifiedConceptGraph.fromBundle(makeBaselineBundle())
  assert.equal(base.validate({ executeIsomorphismChecks: true }).valid, true)

  // 3-node mixed prerequisite + specialization cycle: flux -> symplectic -> frontier-ml -> flux
  const mixedCycle = base.withEdge({
    id: 'edge.adv.cycle-back',
    edgeType: 'prerequisite',
    from: 'inv.adv.frontier-ml',
    to: 'inv.adv.flux',
  })
  const rCycle = mixedCycle.validate()
  assert.equal(rCycle.valid, false)
  assert.ok(rCycle.errors.some((e) => e.rule === 'dag.cycle'))
  assert.throws(() => mixedCycle.topologicalOrder(), /cycle/i)
  assert.throws(() => mixedCycle.assertValid(), GraphContractError)

  // Mutually deadlocked prerequisite pair + activity gating via prerequisiteGates and entry-tier gate
  const deadlocked = base
    .withNodes([
      {
        kind: 'invariant',
        id: 'inv.adv.lock-a',
        title: 'Lock A',
        summary: 'Requires B',
        structuralStatement: 'A <- B',
        complexityTier: 2,
        spineIds: ['balance-flow-spectral-ml'],
        decay: DEFAULT_DECAY,
      },
      {
        kind: 'invariant',
        id: 'inv.adv.lock-b',
        title: 'Lock B',
        summary: 'Requires A',
        structuralStatement: 'B <- A',
        complexityTier: 2,
        spineIds: ['balance-flow-spectral-ml'],
        decay: DEFAULT_DECAY,
      },
    ])
    .withEdges([
      { id: 'edge.adv.ab', edgeType: 'prerequisite', from: 'inv.adv.lock-a', to: 'inv.adv.lock-b' },
      { id: 'edge.adv.ba', edgeType: 'prerequisite', from: 'inv.adv.lock-b', to: 'inv.adv.lock-a' },
    ])
    .withActivity({
      id: 'act.adv.deadlocked-gate',
      title: 'Deadlocked Entry Gate',
      summary: 'Gates on unreachable node via prerequisiteGates and tier 1 gate',
      kind: 'metamap-activity',
      primaryLens: 'engineering-systems',
      complexityTier: 2,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 15,
      prerequisiteNodeIds: [],
      prerequisiteGates: [{ nodeId: 'inv.adv.lock-a', requiredMastery: 0.5 }],
      evidenceWeights: [{ nodeId: 'inv.adv.flux', weight: 1 }],
      tiers: [
        {
          tier: 1,
          name: 'Entry tier',
          gate: [{ skill: 'inv.adv.lock-b', level: 1 }],
          instanceDefinition: 'Attempt deadlocked experiment.',
          poolSp: 100,
          verificationLagDays: 0,
          contribution: [{ skill: 'inv.adv.flux', share: 100, sp: 100 }],
          bandCeiling: 2,
          failureLockedSp: 40,
        },
      ],
    })

  const rLock = deadlocked.validate()
  assert.equal(rLock.valid, false)
  assert.ok(rLock.errors.some((e) => e.rule === 'reachability.deadlock' && e.entityId === 'inv.adv.lock-a'))
  assert.ok(
    rLock.errors.some(
      (e) =>
        e.rule === 'reachability.activity_deadlock' &&
        e.entityId === 'act.adv.deadlocked-gate' &&
        e.message.includes('inv.adv.lock-a'),
    ),
  )
  assert.ok(
    rLock.errors.some(
      (e) =>
        e.rule === 'reachability.activity_deadlock' &&
        e.entityId === 'act.adv.deadlocked-gate' &&
        e.message.includes('inv.adv.lock-b'),
    ),
  )
})

test('adversarial MetaMap v0.4 rules reject uncompletable caps, bad bandIndex, bad tier shares, and honor word-boundary substrate tells', () => {
  const base = UnifiedConceptGraph.fromBundle(makeBaselineBundle())

  // Clean baseline has "remediated" in act.adv.rig; word-boundary tell "mediate" MUST NOT false-positive!
  const cleanReport = base.validate()
  assert.equal(cleanReport.valid, true)
  assert.equal(
    cleanReport.warnings.some((w) => w.rule === 'substrate.omission'),
    false,
    'remediated must not trigger emotional_recognition mediate tell',
  )

  // Band index out of order (0 instead of 1) + non-monotonic minElapsedDays + cap sum 0.95 (MetaMap Phase 1 bug)
  const badBands = makeBands('D20', 100).map((b, i) =>
    i === 0 ? { ...b, bandIndex: 9, minElapsedDays: 200 } : b,
  )
  const brokenSub: SubstrateNode = {
    kind: 'substrate',
    id: 'sub.adv.broken',
    title: 'Broken Substrate',
    summary: 'Violates MetaMap Rules 1, 7, 11, 14',
    category: 'cognitive',
    isRoot: true,
    primaryLens: 'cognitive-self',
    complexityTier: 1,
    depthClass: 'D20',
    maxKnownLevel: 20,
    spBase: 100,
    evidenceTopology: 'direct',
    decay: DEFAULT_DECAY,
    bands: badBands,
    channelCapOverride: {
      1: { study: 0.25, drill: 0.3, application: 0.4, consequence: 0.0 }, // 0.95 < 1.0
      2: { study: 0.5, drill: 0.4, application: 0.5, consequence: 0.1 },
      3: { study: 0.3, drill: 0.3, application: 0.8, consequence: 0.3 },
      4: { study: 0.2, drill: 0.2, application: 1.0, consequence: 0.5 },
      5: { study: 0.1, drill: 0.1, application: 1.0, consequence: 0.8 },
      6: { study: 0.05, drill: 0.05, application: 1.0, consequence: 0.95 },
      7: { study: 0.0, drill: 0.0, application: 1.0, consequence: 1.0 },
    },
    overuse: { drillRateLimitMinPerDay: 0 },
  }

  const r = base.withNode(brokenSub).validate()
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.rule === 'bands.index'))
  assert.ok(r.errors.some((e) => e.rule === 'time_floors.monotonic'))
  assert.ok(r.errors.some((e) => e.rule === 'caps.sum'))
  assert.ok(r.errors.some((e) => e.rule === 'risk.overuse'))
  assert.equal(
    r.errors.some((e) => e.message.includes('NaN')),
    false,
    'invalid bandIndex must not produce NaN in error message',
  )
})

test('multi-spine extractSpine preserves full graph validity with zero dangling probes or hyperEdges', () => {
  const full = UnifiedConceptGraph.fromBundle(makeBaselineBundle())
  assert.equal(full.validate({ executeIsomorphismChecks: true }).valid, true)

  const spine1 = full.extractSpine('balance-flow-spectral-ml')
  const report = spine1.validate({ executeIsomorphismChecks: true })
  assert.equal(report.valid, true, JSON.stringify(report.errors))
  assert.equal(spine1.hasNode('inv.adv.frontier-ml'), true)
  assert.equal(spine1.hasNode('inv.adv.other-spine'), false)
  assert.equal(spine1.getProbe('probe.adv.cross-spine'), undefined)
  assert.equal(spine1.getHyperEdge('he.adv.cross-spine'), undefined)
  assert.equal(spine1.getActivity('act.adv.cross-synth'), undefined)
})

// ===========================================================================
// 2. Gate 5 Executable Isomorphism & Boundary Obstruction Adversarial Checks
// ===========================================================================

test('Gate 5 enforces exact intertwining, mapInverse round-trip, image non-collapse, and breakdown witness failure', () => {
  const goodIso = makeLinearSpringIso()
  const vGood = verifyIsomorphism(goodIso, { horizon: 3 })
  assert.equal(vGood.verdict, 'VERIFIED')
  assert.equal(vGood.passed, true)

  // Inverse of a verified bijective isomorphism must also verify cleanly
  const invGood = invertIsomorphism(goodIso)
  const vInv = verifyIsomorphism(invGood, { horizon: 3 })
  assert.equal(vInv.verdict, 'VERIFIED')

  // verifyRejectsFakeMaps must reject both non-homomorphic and constant-collapse fake maps
  const fakeRejection = verifyRejectsFakeMaps(goodIso, [
    (s) => ({ u: s.u.add(q(1, 1)), v: s.v }), // affine shift breaks linear intertwining
    () => ({ u: q(0, 1), v: q(0, 1) }), // constant collapse (zero map)
    (s) => ({ u: s.v, v: s.u }), // coordinate swap breaks dynamics intertwining
  ])
  assert.equal(fakeRejection.passed, true)
  assert.equal(fakeRejection.fakeMapsTested, 3)
  assert.equal(fakeRejection.fakeMapsRejected, true)

  // UnifiedConceptGraph.validate({ executeIsomorphismChecks: true }) rejects broken mapInverse
  const badInverseIso: ExecutableIsomorphism<RationalPair, RationalPair> = {
    ...goodIso,
    id: 'iso.adv.bad-inverse',
    mapInverse: (s) => ({ u: s.u.mul(q(1, 2)), v: s.v.mul(q(1, 2)) }), // wrong scale factor (1/2 != 2/3)
  }
  const graphBadInv = UnifiedConceptGraph.fromBundle(makeBaselineBundle()).withIsomorphism(badInverseIso)
  const rBadInv = graphBadInv.validate({ executeIsomorphismChecks: true })
  assert.equal(rBadInv.valid, false)
  assert.ok(rBadInv.errors.some((e) => e.rule === 'isomorphism.inverse_roundtrip_failed'))

  // Transfer probe targeting same lens or unregistered isomorphism MUST be rejected
  const badTransferProbe: ProbeSpec = {
    id: 'probe.adv.fake-transfer',
    title: 'Same-lens fake transfer',
    prompt: 'Attempts transfer within one lens',
    oracleClass: 'transfer',
    targetNodeIds: ['inv.adv.symplectic'],
    lens: 'computational-ml',
    targetLens: 'computational-ml',
    isomorphismId: 'iso.nonexistent',
    complexityTier: 4,
  }
  const rTransfer = UnifiedConceptGraph.fromBundle(makeBaselineBundle())
    .withProbe(badTransferProbe)
    .validate()
  assert.equal(rTransfer.valid, false)
  assert.ok(rTransfer.errors.some((e) => e.rule === 'probe.transfer_disjoint_lens'))
  assert.ok(rTransfer.errors.some((e) => e.rule === 'probe.unregistered_isomorphism'))

  // Boundary obstruction without concrete witness MUST be rejected
  const hollowObstruction = {
    id: 'edge.adv.hollow-obs',
    edgeType: 'boundary_obstruction',
    from: 'inv.adv.flux',
    to: 'inv.adv.symplectic',
    obstruction: {
      id: 'obs.hollow',
      title: 'Hand-wavy obstruction',
      summary: 'No witness',
      regimeBoundary: 'high speed',
      violatedInvariant: 'linearity',
      validSubRegime: '',
      counterexampleWitness: {
        description: 'missing inputs',
        minimalInput: undefined,
        naivePrediction: 'works',
        actualOutcome: undefined,
      },
    },
  } as unknown as BoundaryObstructionEdge
  const rObs = UnifiedConceptGraph.fromBundle(makeBaselineBundle()).withEdge(hollowObstruction).validate()
  assert.equal(rObs.valid, false)
  assert.ok(rObs.errors.some((e) => e.rule === 'obstruction.subregime_required'))
  assert.ok(rObs.errors.some((e) => e.rule === 'obstruction.witness_required'))
})

// ===========================================================================
// 3. Plain-JSON LearnerState Round-Trip & Provisional Gate Non-Satisfaction
// ===========================================================================

test('LearnerState round-trips losslessly through JSON and provisional MetaMap levels never satisfy synthesis gates', () => {
  const graph = UnifiedConceptGraph.fromBundle(makeBaselineBundle())
  const state: LearnerState = {
    version: 1,
    learnerId: 'learner-adv-01',
    displayName: 'Adversarial Test Learner',
    asOf: '2026-12-12T00:00:00.000Z',
    nodes: {
      'inv.adv.flux': {
        nodeId: 'inv.adv.flux',
        mastery: 0.9,
        peakMastery: 0.9,
        uncertainty: 0.15,
        confidence: 0.85,
        lastPracticedAt: '2026-12-12T00:00:00.000Z',
        stabilityDays: 45,
        retentionFactor: 1.0,
        practiceCount: 10,
        lensCoverage: ['edumon-world'],
        masteryByLens: { 'edumon-world': 0.9 },
        fragility: 0.7,
        verifiedTransferBridges: [],
        activeObstructions: ['obs.adv.gd-wall'],
        resolvedObstructions: [],
        metaMap: {
          level: 10, // earned 10, but verifiedLevel is 0 (all provisional!)
          verifiedLevel: 0,
          provisionalLevels: 10,
          ceilingLevel: 40,
          ceilingBinding: false,
          band: 3,
          effectiveSp: 2400,
          rawSp: 2400,
          lockedSp: 120,
          cashedSp: 0,
          strandedSp: 500,
          inadmissibleSp: 300,
          strandedNeeds: 'application',
          byChannel: { study: 600, drill: 600, application: 1200, consequence: 0 },
          wastedByChannel: { study: 500, drill: 0, application: 0, consequence: 0 },
        },
      },
      'inv.adv.other-spine': {
        nodeId: 'inv.adv.other-spine',
        mastery: 0.85,
        peakMastery: 0.85,
        uncertainty: 0.2,
        confidence: 0.8,
        lastPracticedAt: '2026-12-12T00:00:00.000Z',
        stabilityDays: 30,
        retentionFactor: 1.0,
        practiceCount: 4,
        lensCoverage: ['mathematical-formal', 'computational-ml'],
        masteryByLens: { 'mathematical-formal': 0.8, 'computational-ml': 0.85 },
        fragility: 0.1,
        verifiedTransferBridges: ['iso.adv.spring-heavy-ball'],
        activeObstructions: [],
        resolvedObstructions: [],
      },
    },
    completedActivityCounts: { 'act.adv.rig': 2 },
    passedProbeIds: ['probe.adv.exact-wall'],
    verifiedIsomorphismIds: ['iso.adv.spring-heavy-ball'],
    unlockedSynthesisIds: [],
    misconceptionLog: [
      {
        id: 'misc-1',
        nodeId: 'inv.adv.frontier-ml',
        probeId: 'probe.adv.exact-wall',
        obstructionId: 'obs.adv.gd-wall',
        recordedAt: '2026-12-12T00:00:00.000Z',
        resolvedAt: null,
        classification: 'regime_boundary_violation',
        validSubRegime: '0 < eta < 2 / lambda_max',
        repairedScopedRule: 'Scale eta below 2 / lambda_max',
        missingInvariant: 'Spectral contraction radius',
      },
    ],
    edumonProgress: {
      leadCompanionId: 'pip',
      teamCompanionIds: ['pip', 'ember'],
      companionMasteryById: { pip: 2, ember: 1 },
      wins: 3,
      completedProjectIds: ['nursery'],
      discoveredOriginIds: ['star'],
      hatchedGardenIds: ['sunpetal'],
    },
  }

  // Lossless JSON round-trip
  const roundTripped = JSON.parse(JSON.stringify(state)) as LearnerState
  assert.deepEqual(roundTripped, state)

  // Provisional MetaMap level (level=10, verifiedLevel=0) MUST NOT satisfy requiredLevelBySource: 5
  const readinessProvisional = graph.getSynthesisReadiness(roundTripped)
  assert.equal(readinessProvisional.length, 1)
  assert.equal(readinessProvisional[0].status, 'locked')
  assert.deepEqual(readinessProvisional[0].missingSourceIds, ['inv.adv.flux'])

  // Once verifiedLevel >= 5, synthesis becomes ready
  const verifiedState: LearnerState = {
    ...roundTripped,
    nodes: {
      ...roundTripped.nodes,
      'inv.adv.flux': {
        ...roundTripped.nodes['inv.adv.flux'],
        metaMap: {
          ...roundTripped.nodes['inv.adv.flux'].metaMap!,
          verifiedLevel: 5,
          provisionalLevels: 5,
        },
      },
    },
  }
  const readinessVerified = graph.getSynthesisReadiness(verifiedState)
  assert.equal(readinessVerified[0].status, 'ready')
  assert.deepEqual(readinessVerified[0].missingSourceIds, [])

  // Contract lens and channel completeness sanity
  assert.equal(EVIDENCE_CHANNELS.length, 4)
  assert.ok(DOMAIN_LENSES.includes('edumon-world'))
  assert.ok(DOMAIN_LENSES.includes('computational-ml'))
  assert.ok(DOMAIN_LENSES.includes('fundamental-physics-gravity'))
  assert.ok(DOMAIN_LENSES.includes('chemistry-materials'))
  assert.ok(DOMAIN_LENSES.includes('life-sciences-physiology'))
  assert.ok(DOMAIN_LENSES.includes('industrial-physical-engineering'))
  assert.ok(DOMAIN_LENSES.includes('historical-science'))
  assert.ok(DOMAIN_LENSES.includes('strategic-game-theory'))
})

// ===========================================================================
// 4. Repository-Wide Hygiene & No-Visuals Boundary Guardrails
// ===========================================================================

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full))
    else if (entry.isFile()) out.push(full)
  }
  return out
}

test('repo hygiene: zero CRLF line endings, zero personal path leaks, and zero modifications to visual/MVP files', (t) => {
  const backendFiles = walkFiles(path.join(REPO_ROOT, 'src', 'backend'))
  const backendTests = fs
    .readdirSync(path.join(REPO_ROOT, 'tests'))
    .filter((f) => f.startsWith('backend') && f.endsWith('.ts'))
    .map((f) => path.join(REPO_ROOT, 'tests', f))
  const archDoc = path.join(REPO_ROOT, 'docs', 'backend-architecture.md')
  const pyVerifier = path.join(REPO_ROOT, 'tools', 'verify-aletheia-backend.py')
  const filesToScan = [
    ...backendFiles,
    ...backendTests,
    ...(fs.existsSync(archDoc) ? [archDoc] : []),
    ...(fs.existsSync(pyVerifier) ? [pyVerifier] : []),
  ]

  assert.ok(backendFiles.length >= 2, 'expected landed files under src/backend')

  const bannedTokens = ['ke' + 'thuda', 'ha' + 'fiz']
  const homePathRe = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\)/

  for (const fp of filesToScan) {
    const raw = fs.readFileSync(fp, 'utf8')
    const rel = path.relative(REPO_ROOT, fp)
    assert.equal(raw.includes('\r\n'), false, `CRLF detected in ${rel}`)
    assert.equal(raw.includes('\u2014'), false, `Em dash detected in ${rel}`)
    for (const token of bannedTokens) {
      assert.equal(raw.toLowerCase().includes(token), false, `Personal identifier leaked in ${rel}`)
    }
    assert.equal(homePathRe.test(raw), false, `Absolute user home path leaked in ${rel}`)
  }

  // The no-visuals constraint belongs to the backend PR, including local work
  // on that branch. On integration branches inspect only the backend commits.
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim()
  const branch = 'feat/unified-learning-backend'
  const checkout = fs.existsSync(path.join(REPO_ROOT, '.git'))
  const refs = checkout
    ? git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes/origin').split('\n')
    : []
  const resolve = (name: string) =>
    [`refs/remotes/origin/${name}`, `refs/heads/${name}`].find((ref) => refs.includes(ref))
  const main = resolve('main')
  const onBackend = checkout && (process.env.GITHUB_HEAD_REF || git('branch', '--show-current')) === branch
  const backend = onBackend ? 'HEAD' : resolve(branch)
  let base: string | undefined
  if (main && backend) {
    try {
      base = git('merge-base', main, backend)
    } catch (error) {
      if ((error as { status?: number }).status !== 1 || git('rev-parse', '--is-shallow-repository') !== 'true') throw error
    }
  }
  let diffOut = ''
  if (base && backend) {
    diffOut = git('diff', '--name-only', '--no-renames', base, ...(onBackend ? [] : [backend]))
  } else {
    t.diagnostic('Backend PR scope check needs main and backend history. File hygiene checks still run.')
  }
  const changed = diffOut
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  for (const rel of changed) {
    const allowed =
      rel.startsWith('src/backend/') ||
      rel.startsWith('tests/backend') ||
      rel === 'docs/backend-architecture.md' ||
      rel === 'tools/verify-aletheia-backend.py'
    assert.equal(
      allowed,
      true,
      `Protected visual/MVP file modified relative to main: ${rel}`,
    )
  }

  // Headless Node check: DOM globals are not required by core backend imports
  assert.equal(typeof (globalThis as Record<string, unknown>).document, 'undefined')
  assert.equal(typeof (globalThis as Record<string, unknown>).window, 'undefined')
})

// ===========================================================================
// 5. MetaMap v0.4 Capability Preservation & Locked Engine Fidelity
// ===========================================================================

test('MetaMap catalog preserves full v0.4 counts, two-span accelerated senescence, strandedNeeds, and lossless bundle round-trip', () => {
  const cat = builtInCatalog()
  const st = cat.stats()
  assert.equal(st.skills, 158)
  assert.equal(st.substrates, 9)
  assert.equal(st.activities, 72)
  assert.equal(st.gates, 158)
  assert.equal(st.bandGates, 151)
  assert.equal(st.targeted, 876)
  assert.equal(st.broadcast, 121)
  assert.equal(st.negative, 83)
  assert.equal(Object.keys(st.byLens).length, 11)

  // Accelerated two-span senescence must match MetaMap engine core.ts:58-65
  const strength = cat.skillById.get('strength')!
  assert.ok(strength.senescence)
  assert.equal(strength.senescence.onset_age, 30)
  assert.equal(strength.senescence.accelerated_onset_age, 60)
  assert.ok(Math.abs(senescenceCeilingFraction(strength.senescence, 30) - 1.0) < 1e-12)
  assert.ok(Math.abs(senescenceCeilingFraction(strength.senescence, 60) - 0.76) < 1e-12)
  assert.ok(Math.abs(senescenceCeilingFraction(strength.senescence, 70) - 0.56) < 1e-12)

  // Classic personas 790/790 locked engine parity & anti-gaming provenance binding (Kit)
  const classic = projectClassicPersonas('2026-07-29', cat)
  const classicReplay = projectClassicPersonas('2026-07-29', cat)
  assert.deepEqual(classicReplay, classic, 'classic persona projections must be deterministic')
  assert.equal(Object.keys(classic).length, 5)
  let totalPersonaSkillEntries = 0
  assert.equal(classic.athlete.skills.balance_agility.level, 17)
  assert.equal(classic.engineer.skills.writing.strandedNeeds, 'study or drill')
  assert.ok(classic.exploiter.skills.machine_learning.inadmissibleSp > 400_000)
  assert.ok(classic.exploiter.skills.machine_learning.strandedSp > 2_000_000)
  assert.equal(classic.exploiter.skills.machine_learning.verifiedLevel, 9)
  assert.equal(classic.exploiter.skills.machine_learning.strandedNeeds, 'application or consequence')
  for (const [personaId, proj] of Object.entries(classic)) {
    const skillEntries = Object.entries(proj.skills)
    assert.equal(skillEntries.length, 158, `persona ${personaId} expected 158 projected skills`)
    for (const [skillId, sk] of skillEntries) {
      totalPersonaSkillEntries += 1
      assert.equal(sk.verifiedLevel + sk.provisionalLevels, sk.level, `${personaId}.${skillId} level split`)
      assert.ok(sk.level >= 0 && sk.level <= sk.ceilingLevel, `${personaId}.${skillId} ceiling bound`)
      assert.ok(sk.effectiveSp >= 0 && Number.isFinite(sk.effectiveSp), `${personaId}.${skillId} effectiveSp`)
      assert.ok(sk.strandedSp >= -1e-6 && Number.isFinite(sk.strandedSp), `${personaId}.${skillId} strandedSp`)
      assert.ok(sk.inadmissibleSp >= 0 && Number.isFinite(sk.inadmissibleSp), `${personaId}.${skillId} inadmissibleSp`)
    }
  }
  assert.equal(totalPersonaSkillEntries, 790, 'expected 790/790 classic MetaMap persona-skill projections')

  // Lossless catalogToRawBundle -> loadMetaMapBundle round-trip
  const rawFiles = catalogToRawBundle(cat.data)
  const reloaded = loadMetaMapBundle(rawFiles, { clipText: false, strict: true })
  assert.equal(reloaded.report.ok, true, JSON.stringify(reloaded.report.errors))
  assert.equal(reloaded.catalog.stats().skills, 158)
  assert.equal(reloaded.catalog.stats().activities, 72)
})

// ===========================================================================
// 6. Anti-Silo & Epistemic Fragility Adversarial Invariants
// ===========================================================================

test('anti-silo invariant: grinding one lens across direct and upstream prerequisite paths never clears fragility or fakes transfer', () => {
  const base = makeBaselineBundle()
  const graph = UnifiedConceptGraph.fromBundle({
    ...base,
    nodes: [
      ...(base.nodes ?? []),
      {
        kind: 'portal',
        id: 'portal.adv.soup-followup',
        title: 'Soup Spoons Follow-up',
        summary: 'Second Edumon activity in same edumon-world lens',
        lens: 'edumon-world',
        complexityTier: 2,
        invariantIds: ['inv.adv.flux'],
        sourceSystem: 'edumon-mvp',
      },
    ],
    edges: [
      ...(base.edges ?? []),
      {
        id: 'edge.adv.flux-to-followup',
        edgeType: 'prerequisite',
        from: 'inv.adv.flux',
        to: 'portal.adv.soup-followup',
      },
    ],
    activities: [
      ...(base.activities ?? []),
      {
        id: 'act.adv.edumon-only-1',
        title: 'Edumon Grind 1',
        summary: 'Single-lens activity 1',
        kind: 'edumon-lesson',
        primaryLens: 'edumon-world',
        complexityTier: 1,
        evidenceChannel: 'study',
        provenanceRequired: false,
        estimatedMinutes: 8,
        prerequisiteNodeIds: [],
        evidenceWeights: [{ nodeId: 'portal.adv.soup', weight: 1, lens: 'edumon-world' }],
      },
      {
        id: 'act.adv.edumon-only-2',
        title: 'Edumon Grind 2',
        summary: 'Single-lens activity 2 targeting child of inv.adv.flux',
        kind: 'edumon-lesson',
        primaryLens: 'edumon-world',
        complexityTier: 2,
        evidenceChannel: 'drill',
        provenanceRequired: false,
        estimatedMinutes: 8,
        prerequisiteNodeIds: [],
        evidenceWeights: [{ nodeId: 'portal.adv.soup-followup', weight: 1, lens: 'edumon-world' }],
      },
      {
        id: 'act.adv.eng-corroborate',
        title: 'Engineering Flux Lab',
        summary: 'Disjoint-lens corroboration for inv.adv.flux',
        kind: 'metamap-activity',
        primaryLens: 'engineering-systems',
        complexityTier: 2,
        evidenceChannel: 'application',
        provenanceRequired: true,
        estimatedMinutes: 20,
        prerequisiteNodeIds: [],
        evidenceWeights: [{ nodeId: 'inv.adv.flux', weight: 1, lens: 'engineering-systems' }],
      },
    ],
  })

  let state = createInitialLearnerState({ learnerId: 'silo-grinder', asOf: '2026-08-01' })
  for (let i = 0; i < 20; i++) {
    state = applyActivityOutcome(graph, state, {
      activity: 'act.adv.edumon-only-1',
      performedAt: '2026-08-01',
    })
    state = applyActivityOutcome(graph, state, {
      activity: 'act.adv.edumon-only-2',
      performedAt: '2026-08-01',
    })
  }

  const flux = state.nodes['inv.adv.flux']
  assert.ok(flux)
  assert.deepEqual(flux.lensCoverage, ['edumon-world'])
  assert.ok(flux.fragility >= 0.55, `Expected fragility >= 0.55 after single-lens grind, got ${flux.fragility}`)
  assert.ok(
    flux.mastery <= SINGLE_LENS_INVARIANT_CAP + 1e-6,
    `Expected uncorroborated invariant mastery <= ${SINGLE_LENS_INVARIANT_CAP}, got ${flux.mastery}`,
  )
  assert.deepEqual(flux.verifiedTransferBridges, [])

  // Corroborating in a disjoint lens clears fragility and unlocks full mastery ceiling
  const afterDisjoint = applyActivityOutcome(graph, state, {
    activity: 'act.adv.eng-corroborate',
    performedAt: '2026-08-02',
    provenance: { attestedBy: 'oracle', method: 'instrumented', confidence: 0.95 },
  })
  const fluxCorroborated = afterDisjoint.nodes['inv.adv.flux']
  assert.ok(fluxCorroborated.lensCoverage.includes('edumon-world'))
  assert.ok(fluxCorroborated.lensCoverage.includes('engineering-systems'))
  assert.ok(fluxCorroborated.fragility < flux.fragility)
  assert.ok(fluxCorroborated.fragility < 0.35)

  // Verified executable isomorphism transfer clears fragility on symplectic invariant
  const isoRes = verifyAndApplyIsomorphismTransfer(
    graph,
    afterDisjoint,
    'iso.adv.spring-heavy-ball',
    '2026-08-03',
  )
  assert.equal(isoRes.verified, true)
  assert.ok(isoRes.state.verifiedIsomorphismIds.includes('iso.adv.spring-heavy-ball'))
  assert.ok(isoRes.state.nodes['inv.adv.symplectic'].fragility < 0.35)

  // Feynman teach-back rejects buzzword jargon without unpacking AND preserves fragility >= 0.6 on single-lens pass
  const jargonFail = evaluateFeynmanTeachBack(
    {
      conceptId: FP_TREE_MIXED_NASH_EQUILIBRIUM.id,
      companionId: 'pip',
      plainExplanation: 'Entropy and equilibrium create Nash momentum via conditioning.',
      causalChain: [{ from: 'entropy', to: 'equilibrium', mechanism: 'conditioning' }],
    },
    { tree: FP_TREE_MIXED_NASH_EQUILIBRIUM },
  )
  assert.equal(jargonFail.step1JargonGate.passed, false)
  assert.equal(jargonFail.overallPassed, false)

  const singleLensReport = evaluateFeynmanTeachBack(
    PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED.sampleInput!,
    {
      tree: FP_TREE_MIXED_NASH_EQUILIBRIUM,
      isomorphismsById: FEYNMAN_ISOMORPHISM_BY_ID,
    },
  )
  assert.equal(singleLensReport.step1JargonGate.passed, true)
  assert.equal(singleLensReport.step2CausalGaps.passed, true)
  assert.equal(singleLensReport.transferClearedFragility, false)
  const afterSingleFeynman = applyFeynmanMasteryUpdate(
    createInitialLearnerState({ learnerId: 'feyn-silo', asOf: '2026-08-05' }),
    singleLensReport,
  )
  assert.ok(afterSingleFeynman.nodes[singleLensReport.conceptId].fragility >= 0.6)
})

// ===========================================================================
// 7. Mastery, Retention, Orientation, DailyLoop, Path Planner & Personas Laws
// ===========================================================================

test('MetaMap mastery monotonicity, semigroup decay, orientation convergence, daily loop budget, path planner, and longitudinal persona laws hold', () => {
  const graph = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle())
  assert.equal(graph.validate({ executeIsomorphismChecks: true }).valid, true)

  // 7a. Monotonicity + semigroup decay (30d + 30d == 60d) + retention floor
  let s = createInitialLearnerState({ learnerId: 'ret-test', asOf: '2026-01-01' })
  s = applyActivityOutcome(graph, s, {
    activity: 'ship_a_web_service',
    tier: 1,
    performedAt: '2026-01-01',
    provenance: { attestedBy: 'peer', method: 'repository', confidence: 0.9 },
  })
  const m1 = s.nodes['programming_fundamentals'].mastery
  assert.ok(m1 > 0)
  s = applyActivityOutcome(graph, s, {
    activity: 'ship_a_web_service',
    tier: 1,
    performedAt: '2026-01-01',
    provenance: { attestedBy: 'peer', method: 'repository', confidence: 0.9 },
  })
  const m2 = s.nodes['programming_fundamentals'].mastery
  assert.ok(m2 > m1, 'positive evidence must monotonically increase mastery')

  const jump60 = advanceLearnerTime(graph, s, '2026-03-02')
  const step30Then30 = advanceLearnerTime(graph, advanceLearnerTime(graph, s, '2026-01-31'), '2026-03-02')
  assert.ok(jump60.nodes['programming_fundamentals'].mastery < m2)
  assert.equal(jump60.nodes['programming_fundamentals'].peakMastery, m2)
  assert.ok(
    Math.abs(
      jump60.nodes['programming_fundamentals'].mastery -
        step30Then30.nodes['programming_fundamentals'].mastery,
    ) < 1e-4,
    'stepped decay must agree with direct jump decay',
  )

  // 7b. Cold-start orientation converges across synthetic ground-truth profiles
  const candidateIds = [
    'curiosity',
    'attention',
    'observation',
    'arithmetic',
    'reading_comprehension',
    'algebra',
    'calculus',
    'linear_algebra',
    'statistics_probability',
    'programming_fundamentals',
    'data_structures_algorithms',
    'machine_learning',
    'mm.inv.preconditioned-landscape-optimization',
  ]
  const profiles: Array<{ name: string; known: ReadonlySet<string> }> = [
    { name: 'beginner', known: new Set(['curiosity', 'attention', 'observation', 'arithmetic']) },
    {
      name: 'mid_engineer',
      known: new Set([
        'curiosity',
        'attention',
        'observation',
        'arithmetic',
        'reading_comprehension',
        'algebra',
        'programming_fundamentals',
        'data_structures_algorithms',
      ]),
    },
    { name: 'frontier', known: new Set(candidateIds) },
  ]
  const meanPosteriori: Record<string, number> = {}
  for (const prof of profiles) {
    let orient = startOrientation(graph, {
      learnerId: `orient-${prof.name}`,
      candidateNodeIds: candidateIds,
      maxQuestions: 8,
    })
    const initialEntropy = orient.entropyRemaining
    while (orient.status === 'in_progress' && orient.nextQuestion) {
      const nid = orient.nextQuestion.nodeId
      orient = answerOrientationQuestion(graph, orient, {
        passed: prof.known.has(nid),
        answeredAt: '2026-08-05',
      })
    }
    assert.ok(orient.entropyRemaining < initialEntropy, `${prof.name} entropy must decrease`)
    const hydrated = applyOrientationToLearnerState(graph, orient)
    assert.deepEqual(deserializeLearnerState(serializeLearnerState(hydrated)), hydrated)
    const vals = Object.values(orient.posteriorByNode).map((p) => p.mean)
    meanPosteriori[prof.name] = vals.reduce((a, b) => a + b, 0) / vals.length
  }
  assert.ok(meanPosteriori.beginner < meanPosteriori.mid_engineer)
  assert.ok(meanPosteriori.mid_engineer < meanPosteriori.frontier)

  // 7c. DailyLoop respects tight and standard time budgets and prerequisite readiness
  const fresh = createInitialLearnerState({ learnerId: 'loop-fresh', asOf: '2026-08-05' })
  for (const budget of [5, 15, 45]) {
    const loop = buildDailyLoop(graph, fresh, { timeBudgetMinutes: budget })
    assert.equal(loop.timeBudgetMinutes, budget)
    assert.ok(
      loop.totalEstimatedMinutes <= budget,
      `DailyLoop exceeded budget ${budget}m with ${loop.totalEstimatedMinutes}m`,
    )
    for (const item of loop.items) {
      assert.ok(item.estimatedMinutes > 0)
      for (const tid of item.targetNodeIds) {
        const prereqs = graph
          .getIncomingEdges(tid, ['prerequisite'])
          .filter((e) => e.edgeType === 'prerequisite' && (e.targetBand === undefined || e.targetBand < 2))
        for (const pe of prereqs) {
          assert.ok(
            (fresh.nodes[pe.from]?.mastery ?? 0) >= 0.25 || item.slotKind !== 'frontier_zpd',
            `DailyLoop recommended frontier_zpd item ${tid} with unmet prereq ${pe.from}`,
          )
        }
      }
    }
  }

  // 7d. Path planner reaches frontier ML optimization with valid topological prerequisite ordering
  const plan = planPathToTarget(graph, 'mm.inv.preconditioned-landscape-optimization', fresh)
  assert.equal(plan.reachable, true)
  assert.ok(plan.steps.length >= 4)
  assert.equal(plan.steps.at(-1)?.nodeId, 'mm.inv.preconditioned-landscape-optimization')
  const indexById = new Map(plan.steps.map((st, idx) => [st.nodeId, idx]))
  for (const st of plan.steps) {
    const myIdx = indexById.get(st.nodeId)!
    for (const pe of graph.getIncomingEdges(st.nodeId, ['prerequisite', 'specialization'])) {
      const parentIdx = indexById.get(pe.from)
      if (parentIdx !== undefined) {
        assert.ok(parentIdx < myIdx, `Path step ${pe.from} must precede ${st.nodeId}`)
      }
    }
  }

  // 7e. Multi-persona longitudinal laws & strict malformed snapshot rejection
  const laws = verifyLongitudinalLaws(builtInCatalog(), graph)
  assert.equal(laws.allPassed, true, JSON.stringify(laws.classicChecks))
  assert.equal(laws.classicChecks.exploiterProvenanceBlocked, true)
  assert.equal(laws.classicChecks.athleteSenescenceCeilingBinds, true)
  assert.equal(laws.classicChecks.founderFailureAndBreakthroughWork, true)
  for (const bad of [
    '{',
    'null',
    JSON.stringify({ version: 1, learnerId: 'x', asOf: '2026-08-05', nodes: [] }),
    JSON.stringify({ version: 1, learnerId: 'x', asOf: '2026-08-05', nodes: {}, passedProbeIds: 'bad' }),
  ]) {
    assert.throws(() => deserializeLearnerState(bad))
  }
})

// ===========================================================================
// 8. Canon (5 Spines) & Feynman (Game Theory Spine) Structural Integrity
// ===========================================================================

test('Canon 5-spine graph and Feynman Game Theory bundle validate cleanly with zero cycles, dangling refs, or unbacked edges', () => {
  const canonGraph = buildCanonConceptGraph()
  const canonRep = canonGraph.validate({ executeIsomorphismChecks: true })
  assert.equal(canonRep.valid, true, JSON.stringify(canonRep.errors))
  assert.equal(canonRep.errors.length, 0)
  assert.ok(canonRep.stats.isomorphismCount >= 12)
  assert.ok(canonRep.stats.probeCount >= 26)
  assert.ok(canonRep.stats.frontierNodeCount >= 10)

  for (const spineId of [
    'balance-flow-spectral-ml',
    'scale-modular-norm-fp8',
    'information-calibration-coding',
    'waves-tomography-bilinear-rope',
    'constraints-duality-matching-pruning',
  ] as const) {
    const sg = canonGraph.extractSpine(spineId)
    const sr = sg.validate({ executeIsomorphismChecks: true })
    assert.equal(sr.valid, true, `Canon spine ${spineId} invalid: ${JSON.stringify(sr.errors)}`)
    assert.ok(sr.stats.frontierNodeCount >= 1, `Canon spine ${spineId} missing frontier nodes`)
  }

  const feynGraph = UnifiedConceptGraph.fromBundle(FEYNMAN_GRAPH_BUNDLE)
  const feynRep = feynGraph.validate({ executeIsomorphismChecks: true })
  assert.equal(feynRep.valid, true, JSON.stringify(feynRep.errors))
  assert.equal(feynRep.errors.length, 0)
  assert.ok(feynRep.stats.isomorphismCount >= 4)
  assert.ok(feynRep.stats.probeCount >= 15)

  // Merged MetaMap + Canon validates clean
  const merged = UnifiedConceptGraph.fromBundle(builtInMetaMapGraphBundle()).merge(CANON_BUNDLE)
  const mRep = merged.validate({ executeIsomorphismChecks: true })
  assert.equal(mRep.valid, true, JSON.stringify(mRep.errors))
})

// ===========================================================================
// 9. Wave 4 Full 386-Node Merged Graph & 9-Spine extractSpine Consistency
// ===========================================================================

test('Wave 4 full 386-node UnifiedLearningEngine graph and all 9 canonical spines pass strict Gate 5 validation with 0 errors and 0 warnings', () => {
  const engine = createUnifiedLearningEngine({ executeIsomorphismChecks: true, strictValidation: true })
  assert.ok(engine instanceof UnifiedLearningEngine)

  const rep = engine.validationReport
  assert.equal(rep.valid, true, JSON.stringify(rep.errors))
  assert.equal(rep.errors.length, 0)
  assert.equal(rep.warnings.length, 0)

  const totalNodes = rep.stats.substrateCount + rep.stats.invariantCount + rep.stats.portalCount
  assert.equal(totalNodes, 386, `expected 386 merged nodes, got ${totalNodes}`)
  assert.equal(engine.graph.getAllNodes().length, 386)
  assert.equal(rep.stats.substrateCount, 9)
  assert.equal(rep.stats.invariantCount, 78)
  assert.equal(rep.stats.portalCount, 299)
  assert.equal(rep.stats.isomorphismCount, 28)
  assert.equal(rep.stats.probeCount, 103)
  assert.ok(rep.stats.frontierNodeCount >= 50)

  // Standalone NatSci bundle + all 40 exact/interval/anchor certificates pass
  const natSciStandalone = natsci.buildNatSciConceptGraph().validate({ executeIsomorphismChecks: true })
  assert.equal(natSciStandalone.valid, true, JSON.stringify(natSciStandalone.errors))
  assert.equal(natSciStandalone.errors.length, 0)
  assert.equal(natSciStandalone.warnings.length, 0)
  const natCerts = natsci.runAllNatSciCertificates()
  assert.equal(natCerts.length, 40)
  for (const cert of natCerts) {
    assert.equal(cert.holds, true, `NatSci certificate failed: ${cert.id}`)
  }

  // Per-spine extractSpine().validate({ executeIsomorphismChecks: true }) across ALL 9 canonical spines
  assert.equal(CANONICAL_SPINE_IDS.length, 9)
  for (const spineId of CANONICAL_SPINE_IDS) {
    const subGraph = engine.graph.extractSpine(spineId)
    const subReport = subGraph.validate({ executeIsomorphismChecks: true })
    assert.equal(
      subReport.valid,
      true,
      `Merged extractSpine('${spineId}') failed validation: ${JSON.stringify(subReport.errors)}`,
    )
    assert.equal(subReport.errors.length, 0, `Spine ${spineId} errors`)
    assert.equal(subReport.warnings.length, 0, `Spine ${spineId} warnings: ${JSON.stringify(subReport.warnings)}`)
    assert.ok(subReport.stats.invariantCount >= 1, `Spine ${spineId} missing invariants`)
    assert.ok(subReport.stats.frontierNodeCount >= 1, `Spine ${spineId} missing frontier nodes`)
  }
})

// ===========================================================================
// 10. Wave 4 End-to-End UnifiedLearningEngine Lifecycle & Anti-Silo Invariants
// ===========================================================================

test('Wave 4 end-to-end UnifiedLearningEngine lifecycle: Sunleaf gameplay, anti-silo clearing, cross-domain paths, Feynman, asymmetric Hawk-Dove/Braess/Shapley/Brier-KL, Law 2b & JSON determinism', () => {
  const engine = createUnifiedLearningEngine({ executeIsomorphismChecks: true })

  // 1. Live anti-silo fragility on the 386-node merged engine:
  // Repeated single-lens Sunleaf Valley lessons keep invariant fragile (>= 0.55) and capped.
  let state = engine.createLearner({ learnerId: 'wave4-e2e-learner', asOf: '2026-12-10' })
  for (let i = 0; i < 8; i++) {
    const res = engine.ingestEdumonEvent(state, {
      type: 'lesson_answered',
      companionId: 'ember',
      lessonIndex: 0,
      choiceIndex: lessons.ember[0].answer,
      timestamp: '2026-12-10',
    })
    assert.equal(res.accepted, true)
    assert.equal(res.correct, true)
    state = res.state
  }
  const thermalInv = state.nodes[EDUMON_INVARIANT_IDS.thermalTransportMechanisms]
  assert.ok(thermalInv, 'expected thermal transport invariant updated from ember lesson')
  assert.deepEqual(thermalInv.lensCoverage, ['edumon-world'])
  assert.ok(
    thermalInv.fragility >= 0.55,
    `expected single-lens fragility >= 0.55 on live engine, got ${thermalInv.fragility}`,
  )
  assert.ok(
    thermalInv.mastery <= SINGLE_LENS_INVARIANT_CAP + 1e-6,
    `expected single-lens invariant mastery <= ${SINGLE_LENS_INVARIANT_CAP}, got ${thermalInv.mastery}`,
  )

  // Verified Gate-5 cross-domain isomorphism transfer clears fragility on counterflow exchange
  const counterflowProbe = engine.graph.getProbe('probe.natsci.transfer.counterflow-heat-to-renal-vascular')!
  assert.ok(counterflowProbe && counterflowProbe.sampleInput !== undefined)
  const xferProbeOut = engine.evaluateProbe(state, counterflowProbe.id, counterflowProbe.sampleInput, {
    evaluatedAt: '2026-12-11',
  })
  assert.equal(xferProbeOut.result.passed, true)
  const xferIso = engine.verifyCrossDomainTransfer(
    xferProbeOut.state,
    'iso.natsci.counterflow-heat-to-renal-vascular',
    { evaluatedAt: '2026-12-11' },
  )
  assert.equal(xferIso.verified, true)
  assert.ok(xferIso.state.verifiedIsomorphismIds.includes('iso.natsci.counterflow-heat-to-renal-vascular'))
  assert.ok(xferIso.state.nodes['inv.counterflow-exchange'].fragility < 0.35)
  state = xferIso.state

  // 2. Gameplay mistake -> Law 2b Steelman diagnosis + Feynman trigger; Origins + Fieldwork unlock synthesis
  const pipWrongIdx = (lessons.pip[0].answer + 1) % lessons.pip[0].choices.length
  const wrongLesson = engine.ingestEdumonEvent(state, {
    type: 'lesson_answered',
    companionId: 'pip',
    lessonIndex: 0,
    choiceIndex: pipWrongIdx,
    timestamp: '2026-12-11',
  })
  assert.equal(wrongLesson.correct, false)
  assert.ok(wrongLesson.diagnosis !== undefined)
  assert.ok(wrongLesson.feynmanTrigger !== undefined)
  state = wrongLesson.state

  const fireOrigin = discoveries.find((d) => d.id === 'fire')!
  const originOut = engine.ingestEdumonEvent(state, {
    type: 'origin_attempted',
    pair: fireOrigin.pair,
    choiceIndex: fireOrigin.answer,
    timestamp: '2026-12-11',
  })
  assert.equal(originOut.correct, true)
  assert.equal(originOut.unlockedSynthesisId, edumonOriginHyperEdgeId('fire'))
  state = originOut.state

  const nursery = projects.find((p) => p.id === 'nursery')!
  const fwOut = engine.ingestEdumonEvent(state, {
    type: 'fieldwork_attempted',
    projectId: nursery.id,
    answers: nursery.steps.map((s) => s.answer),
    timestamp: '2026-12-11',
  })
  assert.equal(fwOut.correct, true)
  assert.equal(fwOut.unlockedSynthesisId, edumonFieldworkHyperEdgeId('nursery'))
  state = fwOut.state

  // 3. Elementary-to-frontier path planning across Canon ML, Bayt al-Hikma, Physics/Gravity, bi0/Virtual-Human, ASKA Physical, and Game Theory
  const frontierTargets: readonly { readonly targetId: string; readonly expectedLens: string }[] = [
    { targetId: 'inv.spectral-steepest-muon', expectedLens: 'computational-ml' },
    { targetId: 'inv.fp8-delayed-scaling-amax', expectedLens: 'computational-ml' },
    { targetId: natsci.OPTICS_IDS.parabolicMirror, expectedLens: 'historical-science' },
    { targetId: natsci.PHYSICS_IDS.gravityAudit, expectedLens: 'fundamental-physics-gravity' },
    { targetId: natsci.BIO_IDS.michaelisFlux, expectedLens: 'life-sciences-physiology' },
    { targetId: natsci.BIO_IDS.pbpkSaturableHomeostasis, expectedLens: 'life-sciences-physiology' },
    { targetId: natsci.ASKA_IDS.griffithParis, expectedLens: 'industrial-physical-engineering' },
    { targetId: natsci.ASKA_IDS.braytonOptifab, expectedLens: 'industrial-physical-engineering' },
    { targetId: 'inv.nash-fixed-point-indifference', expectedLens: 'strategic-game-theory' },
  ]
  for (const { targetId, expectedLens } of frontierTargets) {
    const plan = engine.planJourneyToConcept(targetId, state)
    assert.equal(plan.reachable, true, `Target ${targetId} must be reachable`)
    assert.equal(plan.steps.at(-1)?.nodeId, targetId)
    assert.ok(plan.lensesTraversed.includes('edumon-world'), `${targetId} path must start in edumon-world`)
    assert.ok(plan.lensesTraversed.includes(expectedLens), `${targetId} path must reach ${expectedLens}`)
    assert.ok(
      plan.steps.some((st) => SUNLEAF_VALLEY_PORTAL_KEYS.some((k) => st.nodeId === edumonValleyPortalId(k))),
      `${targetId} path must pass through a Sunleaf Valley portal`,
    )
    // Verify topological order along the planned path
    const pos = new Map(plan.steps.map((st, idx) => [st.nodeId, idx]))
    for (const st of plan.steps) {
      const idx = pos.get(st.nodeId)!
      for (const edge of engine.graph.getIncomingEdges(st.nodeId, ['prerequisite', 'specialization'])) {
        const parentIdx = pos.get(edge.from)
        if (parentIdx !== undefined) {
          assert.ok(parentIdx < idx, `Topological violation on ${targetId}: ${edge.from} after ${st.nodeId}`)
        }
      }
    }
  }

  // 4. Feynman 4-step teach-back jargon lock, cross-lens fragility clearing, and first-principles axiom drill-down
  const drill = engine.drillDownFirstPrinciples('inv.counterflow-exchange', state)
  assert.ok(drill.deepestUnmasteredAxioms.length >= 1)
  assert.ok(drill.recommendedEntryPortalId !== null)

  const jargonFail = engine.evaluateTeachBack(
    state,
    {
      conceptId: 'inv.nash-fixed-point-indifference',
      companionId: 'volt',
      plainExplanation: 'Equilibrium and entropy force Nash duality automatically.',
      causalChain: [{ from: 'entropy', to: 'nash', mechanism: 'Duality creates equilibrium.' }],
    },
    { evaluatedAt: '2026-12-12' },
  )
  assert.equal(jargonFail.report.step1JargonGate.passed, false)
  assert.equal(jargonFail.report.overallPassed, false)
  assert.ok(jargonFail.report.step3PortalReEntry !== null)

  const baseTeachBack = feynman.PROBE_FEYNMAN_TEACHBACK_NASH_ENRICHED.sampleInput!
  const singleLensTb = engine.evaluateTeachBack(jargonFail.state, baseTeachBack, {
    evaluatedAt: '2026-12-12',
  })
  assert.equal(singleLensTb.report.overallPassed, true)
  assert.equal(singleLensTb.report.transferClearedFragility, false)
  assert.ok(singleLensTb.state.nodes['inv.nash-fixed-point-indifference'].fragility >= 0.6)

  const isoSample = feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.testStates[0]
  const isoPredicted = feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.phiB(
    feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.mapForward(isoSample),
  )
  const crossLensTb = engine.evaluateTeachBack(
    singleLensTb.state,
    {
      ...baseTeachBack,
      reExpression: {
        targetLens: 'computational-ml',
        isomorphismId: feynman.ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.id,
        restatedMechanism:
          'Multiplicative weights summing to one shrink higher-loss experts until active strategies share equal expected loss.',
        variableCorrespondence: {
          move_probabilities: 'simplex_expert_weights',
          negative_expected_payoff: 'expert_bit_loss_vector',
        },
        sampleSourceState: isoSample,
        predictedTargetNextState: isoPredicted,
      },
    },
    { evaluatedAt: '2026-12-12', requireCrossLensForFullPass: true },
  )
  assert.equal(crossLensTb.report.overallPassed, true)
  assert.equal(crossLensTb.report.transferClearedFragility, true)
  assert.ok(crossLensTb.state.nodes['inv.nash-fixed-point-indifference'].fragility <= 0.2)
  state = crossLensTb.state

  // 5. Game Theory: asymmetric Hawk-Dove mixed Nash (regression guard for line-685 transpose bug),
  //    Braess paradox, Shapley fieldwork attribution, and exact Brier + KL proper scoring.
  // Asymmetric Hawk-Dove: Row has (V_r=2, C_r=4), Col has (V_c=3, C_c=5).
  // Row indifference => y_H = V_r / C_r = 2/4 = 1/2.
  // Col indifference => x_H = V_c / C_c = 3/5 (B00=-1, B01=0, B10=3, B11=3/2 => (B11-B10)/(B00-B10-B01+B11) = (-3/2)/(-5/2) = 3/5).
  const asymHawkDove = feynman.createBimatrixGame(
    'game.adv.asym-hawk-dove',
    'Asymmetric Hawk-Dove',
    ['Hawk', 'Dove'],
    ['Hawk', 'Dove'],
    [
      [-1, 2],
      [0, 1],
    ],
    [
      [-1, 0],
      [3, '3/2'],
    ],
  )
  const asymNash = feynman.solve2x2InteriorMixedNash(asymHawkDove)
  assert.ok(asymNash !== null, 'asymmetric Hawk-Dove must yield an interior mixed Nash equilibrium')
  assert.equal(asymNash.rowStrategy[0].eq(q(3, 5)), true, `expected row Hawk=3/5, got ${asymNash.rowStrategy[0]}`)
  assert.equal(asymNash.rowStrategy[1].eq(q(2, 5)), true)
  assert.equal(asymNash.colStrategy[0].eq(q(1, 2)), true, `expected col Hawk=1/2, got ${asymNash.colStrategy[0]}`)
  assert.equal(asymNash.colStrategy[1].eq(q(1, 2)), true)
  const asymCert = feynman.verifyNashEquilibrium(asymHawkDove, asymNash.rowStrategy, asymNash.colStrategy)
  assert.equal(asymCert.isNash, true)
  assert.equal(asymCert.rowRegret.isZero(), true)
  assert.equal(asymCert.colRegret.isZero(), true)

  const braess = feynman.buildBraessParadoxWitness()
  assert.equal(braess.paradoxVerified, true)
  assert.equal(braess.equilibriumLatencyBefore.eq(q(3, 2)), true)
  assert.equal(braess.equilibriumLatencyAfter.eq(q(2, 1)), true)
  assert.equal(braess.priceOfAnarchyAfter.eq(q(4, 3)), true)

  const nurseryShapley = engine.attributeFieldworkSynergy({ projectId: 'nursery' })
  assert.equal(nurseryShapley.audit.efficiencyHolds, true)
  assert.equal(nurseryShapley.audit.symmetryHolds, true)
  assert.equal(nurseryShapley.audit.dummyPlayerHolds, true)
  const triadShapley = engine.attributeFieldworkSynergy({
    soloValues: { pip: 2, ember: 3, dew: 0 },
    pairwiseSynergies: { 'ember+pip': 4, 'dew+ember': 0, 'dew+pip': 0 },
    triadBonus: 0,
  })
  assert.equal(triadShapley.audit.efficiencyHolds, true)
  assert.equal(triadShapley.audit.dummyPlayerHolds, true)
  assert.equal(triadShapley.shapleyByCompanion.dew.isZero(), true)
  assert.equal(triadShapley.shapleyByCompanion.pip.eq(q(4, 1)), true)
  assert.equal(triadShapley.shapleyByCompanion.ember.eq(q(5, 1)), true)

  const brierAudit = engine.scorePredictionConfidence('3/4', 1)
  assert.equal(brierAudit.brierIncentiveCompatible, true)
  assert.equal(brierAudit.naiveLinearEncouragesOverconfidence, true)
  assert.equal(feynman.brierTruthfulnessGap('3/4', 1).eq(q(1, 16)), true)
  const klAudit = feynman.logLossTruthfulnessInterval('3/4', '9/10')
  assert.equal(klAudit.strictlyProperVerified, true)
  assert.equal(klAudit.klInterval.lo.gt(Q.ZERO), true)

  // 6. Law 2b Steelman diagnosis (canonical + graph obstruction)
  const canonDiag = engine.diagnoseHypothesis({
    kind: 'quadratic_step_size',
    eigenvalues: [1, 10],
    eta: '1/4',
  })
  assert.ok(canonDiag !== null)
  assert.equal(canonDiag.classification, 'regime_boundary_violation')
  assert.ok(canonDiag.validSubRegime.length > 0)

  const obsDiag = engine.diagnoseHypothesis({
    kind: 'obstruction',
    obstructionId: 'edumon.obs.iron-melting-oxidation-regime',
  })
  assert.ok(obsDiag !== null)
  assert.equal(obsDiag.obstructionId, 'edumon.obs.iron-melting-oxidation-regime')

  // 7. Temporal decay + plain-JSON LearnerState round-trip determinism
  const decayed = engine.advanceTime(state, '2027-03-12')
  assert.ok(decayed.nodes[edumonLessonPortalId('ember', 0)].retentionFactor < 1)
  const json1 = engine.serializeLearnerState(decayed)
  const restored = engine.deserializeLearnerState(json1)
  const json2 = engine.serializeLearnerState(restored)
  assert.equal(json2, json1, 'LearnerState serialization must be byte-for-byte deterministic')
  assert.deepEqual(restored, decayed)
})
