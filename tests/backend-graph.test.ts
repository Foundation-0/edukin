import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DOMAIN_LENSES,
  LAW2B_TRANSFORM_FAMILIES,
  METAMAP_BAND_MULTIPLIERS,
  METAMAP_BAND_RANGES,
  type ActivitySpec,
  type BoundaryObstructionEdge,
  type ConceptEdge,
  type DecaySpec,
  type DomainPortal,
  type ExecutableIsomorphism,
  type GraphBundle,
  type HyperEdge,
  type InvariantNode,
  type IsomorphismEdge,
  type LearnerState,
  type MetaMapBandSpec,
  type ProbeSpec,
  type SubstrateNode,
} from '../src/backend/types'
import { GraphContractError, UnifiedConceptGraph } from '../src/backend/graph'

const DEFAULT_DECAY: DecaySpec = {
  disuse: { decayClass: 'D', halfLifeDays: 365, retentionFloor: 0.5 },
}

function makeValidBands(depthClass: 'D20' | 'D40', spBase: number): MetaMapBandSpec[] {
  return METAMAP_BAND_RANGES[depthClass].map((levels, idx) => ({
    bandIndex: idx + 1,
    levels: [levels[0], levels[1]],
    spPerLevel: spBase * METAMAP_BAND_MULTIPLIERS[idx],
    definition: `Band ${idx + 1} capability benchmark`,
    minElapsedDays: idx * 10,
  }))
}

interface Vec2Q {
  readonly xNum: bigint
  readonly xDen: bigint
  readonly vNum: bigint
  readonly vDen: bigint
}

function buildReferenceUnifiedBundle(): GraphBundle {
  const substrates: SubstrateNode[] = [
    {
      kind: 'substrate',
      id: 'sub.observation',
      title: 'Observation',
      summary: 'Detecting state changes and anomalies against baseline.',
      category: 'epistemic',
      isRoot: true,
      primaryLens: 'cognitive-self',
      complexityTier: 1,
      depthClass: 'D40',
      maxKnownLevel: 40,
      spBase: 100,
      evidenceTopology: 'direct',
      decay: { disuse: { decayClass: 'C', halfLifeDays: 180, retentionFloor: 0.2 } },
      bands: makeValidBands('D40', 100),
      channelCapOverride: {
        1: { study: 0.5, drill: 0.4, application: 0.4, consequence: 0.0 },
        2: { study: 0.4, drill: 0.4, application: 0.6, consequence: 0.1 },
        3: { study: 0.2, drill: 0.4, application: 1.0, consequence: 0.3 },
        4: { study: 0.1, drill: 0.2, application: 1.0, consequence: 0.6 },
        5: { study: 0.0, drill: 0.1, application: 1.0, consequence: 1.0 },
        6: { study: 0.0, drill: 0.05, application: 1.0, consequence: 1.0 },
        7: { study: 0.0, drill: 0.0, application: 0.1, consequence: 1.0 },
      },
    },
    {
      kind: 'substrate',
      id: 'sub.arithmetic',
      title: 'Arithmetic & Proportional Fluency',
      summary: 'Exact integer and rational quantity manipulation.',
      category: 'symbolic',
      isRoot: true,
      primaryLens: 'mathematical-formal',
      complexityTier: 1,
      depthClass: 'D20',
      maxKnownLevel: 20,
      spBase: 100,
      evidenceTopology: 'direct',
      decay: { disuse: { decayClass: 'M', halfLifeDays: 7300, retentionFloor: 0.85 } },
      bands: makeValidBands('D20', 100),
    },
    {
      kind: 'substrate',
      id: 'fine_motor_dexterity',
      title: 'Fine Motor Dexterity',
      summary: 'Distal hand precision under controlled force.',
      category: 'embodied',
      isRoot: true,
      primaryLens: 'physical-natural',
      complexityTier: 1,
      depthClass: 'D40',
      maxKnownLevel: 40,
      spBase: 100,
      evidenceTopology: 'derived',
      derivedContributionInbound: [{ activity: 'act.circuit-lab', share: 10 }],
      decay: { disuse: { decayClass: 'M', halfLifeDays: 7300, retentionFloor: 0.85 } },
      overuse: { drillRateLimitMinPerDay: 90, injuryEffects: ['focal_dystonia'] },
    },
  ]

  const invariants: InvariantNode[] = [
    {
      kind: 'invariant',
      id: 'inv.proportional-flux',
      title: 'Proportional Flux & Controlled Comparison',
      summary: 'Rate of transfer scales linearly with driving difference when other variables stay fixed.',
      structuralStatement: 'J = k * (u_high - u_low) under ceteris paribus control',
      complexityTier: 1,
      spineIds: ['balance-flow-spectral-ml', 'natsci-chemistry-materials-energy'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.graph-laplacian-dirichlet',
      title: 'Graph Laplacian & Dirichlet Energy Conservation',
      summary: 'Symmetric PSD network divergence operator governing resistive, diffusive, and Markov flows.',
      structuralStatement: 'E(x) = (1/2) sum_{i,j} w_{ij} (x_i - x_j)^2 = x^T L x >= 0',
      complexityTier: 3,
      spineIds: ['balance-flow-spectral-ml'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.symplectic-2x2-step',
      title: 'Damped Linear 2x2 Momentum & Oscillator Step',
      summary: 'Two-state linear recurrence coupling position residual and velocity/momentum.',
      structuralStatement: '[x_{k+1}; v_{k+1}] = M(eta, beta, lambda) [x_k; v_k]',
      complexityTier: 4,
      spineIds: ['balance-flow-spectral-ml', 'natsci-optics-mechanics-gravity'],
      decay: DEFAULT_DECAY,
    },
    {
      kind: 'invariant',
      id: 'inv.preconditioned-ravine-opt',
      title: 'Curvature-Preconditioned Optimization & Stability Wall',
      summary: 'Spectral conditioning bounds first-order step stability and motivates non-diagonal preconditioning.',
      structuralStatement: '0 < eta < 2 / lambda_max(P^{-1} H); kappa(P^{-1} H) << kappa(H)',
      complexityTier: 5,
      isFrontier: true,
      spineIds: ['balance-flow-spectral-ml'],
      probeIds: ['probe.gd-stability-exact', 'probe.oscillator-to-momentum-transfer'],
      decay: DEFAULT_DECAY,
    },
  ]

  const portals: DomainPortal[] = [
    {
      kind: 'portal',
      id: 'portal.edumon.soup-spoons',
      title: 'Cindrift Soup Spoons Heat Conduction',
      summary: 'Comparing metal vs wooden spoon handles in hot soup.',
      lens: 'edumon-world',
      complexityTier: 1,
      invariantIds: ['inv.proportional-flux'],
      sourceSystem: 'edumon-mvp',
      source: { system: 'edumon', ref: 'lesson:ember:0' },
    },
    {
      kind: 'portal',
      id: 'portal.edumon.lantern-loop',
      title: 'Zipfinch Lantern Loop Circuit',
      summary: 'Closed circuit loop driving electric current through a bulb.',
      lens: 'edumon-world',
      complexityTier: 1,
      invariantIds: ['inv.proportional-flux'],
      sourceSystem: 'edumon-mvp',
      source: { system: 'edumon', ref: 'lesson:volt:0' },
    },
    {
      kind: 'portal',
      id: 'portal.phys.damped-spring',
      title: 'Discrete Damped Harmonic Oscillator',
      summary: 'Spring-mass step under restoring stiffness lambda and damping beta.',
      lens: 'fundamental-physics-gravity',
      complexityTier: 4,
      invariantIds: ['inv.symplectic-2x2-step'],
      sourceSystem: 'natsci',
    },
    {
      kind: 'portal',
      id: 'portal.ml.heavy-ball',
      title: 'Heavy-Ball Momentum on Quadratic Loss',
      summary: 'Polyak momentum step on quadratic mode with curvature lambda.',
      lens: 'computational-ml',
      complexityTier: 5,
      invariantIds: ['inv.symplectic-2x2-step', 'inv.preconditioned-ravine-opt'],
      sourceSystem: 'canon',
    },
  ]

  // Exact rational 2x2 intertwining isomorphism:
  // Domain A (physical spring with unit mass, stiffness lambda = 1/2, velocity retention beta = 1/2, dt = 1):
  //   v' = (1/2)*v - (1/2)*x,  x' = x + v'
  // Domain B (ML Heavy-Ball iterate pair (x_k, d_k) where d_k = x_k - x_{k-1}, eta = 1/2, beta = 1/2, grad = x_k):
  //   d' = (1/2)*d - (1/2)*x,  x' = x + d'
  // Forward map T(x, v) = (x, v) (with scale gauge factor 2 on displacement: X = 2x, D = 2v)
  const stepA = (s: Vec2Q): Vec2Q => {
    // v' = v/2 - x/2; x' = x + v' = x/2 + v/2
    const commonDen = s.xDen * s.vDen * 2n
    const xScaled = s.xNum * s.vDen
    const vScaled = s.vNum * s.xDen
    const vNextNum = vScaled - xScaled
    const xNextNum = xScaled + vScaled
    return { xNum: xNextNum, xDen: commonDen, vNum: vNextNum, vDen: commonDen }
  }

  const mapForward = (s: Vec2Q): Vec2Q => ({
    xNum: s.xNum * 2n,
    xDen: s.xDen,
    vNum: s.vNum * 2n,
    vDen: s.vDen,
  })

  const mapInverse = (s: Vec2Q): Vec2Q => ({
    xNum: s.xNum,
    xDen: s.xDen * 2n,
    vNum: s.vNum,
    vDen: s.vDen * 2n,
  })

  const equalsQ = (aNum: bigint, aDen: bigint, bNum: bigint, bDen: bigint): boolean =>
    aNum * bDen === bNum * aDen

  const equalsVec2Q = (a: Vec2Q, b: Vec2Q): boolean =>
    equalsQ(a.xNum, a.xDen, b.xNum, b.xDen) && equalsQ(a.vNum, a.vDen, b.vNum, b.vDen)

  const isoOscillatorMomentum: ExecutableIsomorphism<Vec2Q, Vec2Q> = {
    id: 'iso.spring-to-heavy-ball',
    title: 'Damped Spring Step <-> Polyak Heavy-Ball Quadratic Mode',
    invariantId: 'inv.symplectic-2x2-step',
    sourceNodeId: 'portal.phys.damped-spring',
    targetNodeId: 'portal.ml.heavy-ball',
    sourceLens: 'fundamental-physics-gravity',
    targetLens: 'computational-ml',
    sourceStateDescription: 'Exact rational phase state (position x, velocity v)',
    targetStateDescription: 'Exact rational optimizer state (parameter X, step delta D)',
    validRegime: 'Quadratic potential / linear Hooke restoring force without anharmonic saturation',
    oracleClass: 'exact',
    mapForward,
    mapInverse,
    phiA: stepA,
    phiB: stepA,
    equalsB: equalsVec2Q,
    equalsA: equalsVec2Q,
    testStates: [
      { xNum: 4n, xDen: 1n, vNum: 0n, vDen: 1n },
      { xNum: -3n, xDen: 5n, vNum: 7n, vDen: 3n },
      { xNum: 11n, xDen: 7n, vNum: -2n, vDen: 9n },
    ],
    breakdownWitness: {
      description: 'Cubic anharmonic spring force breaks linear gauge intertwining with quadratic Heavy-Ball',
      violatedAssumption: 'Non-quadratic cubic restoring term x^3 destroys linear homogeneity under scale gauge 2x',
      stateA: { xNum: 2n, xDen: 1n, vNum: 0n, vDen: 1n },
      brokenPhiA: (s: Vec2Q): Vec2Q => ({
        // Adds cubic perturbation +x^3 to velocity update, which does not commute with x -> 2x
        xNum: s.xNum + 1n,
        xDen: s.xDen,
        vNum: s.vNum - s.xNum * s.xNum * s.xNum,
        vDen: s.vDen,
      }),
    },
  }

  const edges: ConceptEdge[] = [
    {
      id: 'edge.sub-obs-to-flux',
      edgeType: 'substrate_support',
      from: 'sub.observation',
      to: 'inv.proportional-flux',
      influenceScore: 7,
    },
    {
      id: 'edge.sub-arith-to-laplacian',
      edgeType: 'substrate_support',
      from: 'sub.arithmetic',
      to: 'inv.graph-laplacian-dirichlet',
      influenceScore: 8,
    },
    {
      id: 'edge.prereq.flux-to-laplacian',
      edgeType: 'prerequisite',
      from: 'inv.proportional-flux',
      to: 'inv.graph-laplacian-dirichlet',
      requiredMastery: 0.6,
    },
    {
      id: 'edge.prereq.laplacian-to-symplectic',
      edgeType: 'prerequisite',
      from: 'inv.graph-laplacian-dirichlet',
      to: 'inv.symplectic-2x2-step',
      requiredMastery: 0.6,
    },
    {
      id: 'edge.spec.symplectic-to-precond',
      edgeType: 'specialization',
      from: 'inv.symplectic-2x2-step',
      to: 'inv.preconditioned-ravine-opt',
      constraintAdded: 'Anisotropic Hessian spectrum kappa = lambda_max / lambda_min >> 1',
    },
    {
      id: 'edge.iso.spring-heavy-ball',
      edgeType: 'isomorphism',
      from: 'portal.phys.damped-spring',
      to: 'portal.ml.heavy-ball',
      isomorphismId: 'iso.spring-to-heavy-ball',
      bidirectional: true,
    },
    {
      id: 'edge.obs.gd-step-wall',
      edgeType: 'boundary_obstruction',
      from: 'inv.proportional-flux',
      to: 'inv.preconditioned-ravine-opt',
      obstruction: {
        id: 'obs.gd-stability-wall',
        title: 'Gradient Descent Step-Size Divergence Above 2 / lambda_max',
        summary: 'Naive proportional descent diverges exponentially when step size exceeds 2 / lambda_max.',
        regimeBoundary: 'eta >= 2 / lambda_max(H)',
        violatedInvariant: 'Spectral contraction radius |1 - eta * lambda_max| < 1',
        validSubRegime: '0 < eta < 2 / lambda_max(H) on convex quadratic bowls',
        counterexampleWitness: {
          description: '1D quadratic f(x) = 5 x^2 (lambda_max = 10) with eta = 1/4 > 2/10 = 1/5',
          minimalInput: { lambdaMax: 10, eta: '1/4', x0: 1 },
          naivePrediction: 'Monotonic decrease toward x = 0',
          actualOutcome: 'x_1 = -3/2, x_2 = 9/4 (oscillatory divergence |x_{k+1}| = (3/2)|x_k|)',
        },
        resolvingNodeId: 'inv.preconditioned-ravine-opt',
      },
    },
  ]

  const hyperEdges: HyperEdge[] = [
    {
      id: 'he.network-synthesis',
      edgeType: 'composition',
      sources: ['portal.edumon.soup-spoons', 'portal.edumon.lantern-loop'],
      target: 'inv.graph-laplacian-dirichlet',
      synthesisCondition: 'Combine thermal and electrical potential differences into unified network conductance matrix.',
      conditions: ['steady-state conservation at interior vertices', 'linear constitutive law on edges'],
      requiredMasteryBySource: {
        'portal.edumon.soup-spoons': 0.5,
        'portal.edumon.lantern-loop': 0.5,
      },
    },
  ]

  const activities: ActivitySpec[] = [
    {
      id: 'act.soup-spoons',
      title: 'Soup Spoons Prediction',
      summary: 'Compare conduction rates across metal and wood handles.',
      kind: 'edumon-lesson',
      primaryLens: 'edumon-world',
      complexityTier: 1,
      evidenceChannel: 'study',
      provenanceRequired: false,
      estimatedMinutes: 5,
      prerequisiteNodeIds: [],
      evidenceWeights: [
        { nodeId: 'portal.edumon.soup-spoons', weight: 0.7, lens: 'edumon-world', role: 'primary' },
        { nodeId: 'inv.proportional-flux', weight: 0.2, lens: 'edumon-world', role: 'secondary' },
        { nodeId: 'sub.observation', weight: 0.1, lens: 'cognitive-self', role: 'substrate' },
      ],
    },
    {
      id: 'act.circuit-lab',
      title: 'Build Resistor Mesh & Measure Node Potentials',
      summary: 'Assemble resistor network and verify Kirchhoff Laplacian potential balance.',
      kind: 'metamap-activity',
      primaryLens: 'engineering-systems',
      complexityTier: 3,
      evidenceChannel: 'consequence',
      provenanceRequired: true,
      estimatedMinutes: 30,
      prerequisiteNodeIds: ['inv.proportional-flux'],
      evidenceWeights: [
        { nodeId: 'inv.graph-laplacian-dirichlet', weight: 0.8, lens: 'engineering-systems' },
        { nodeId: 'fine_motor_dexterity', weight: 0.2, lens: 'physical-natural' },
      ],
      tiers: [
        {
          tier: 1,
          name: 'Breadboard 4-node bridge',
          gate: [{ skill: 'sub.arithmetic', level: 2 }],
          instanceDefinition: 'Wire and crimp a 4-node resistor bridge and log node voltages.',
          poolSp: 100,
          verificationLagDays: 0,
          contribution: [
            { skill: 'inv.graph-laplacian-dirichlet', share: 80, sp: 80 },
            { skill: 'fine_motor_dexterity', share: 20, sp: 20 },
          ],
          bandCeiling: 3,
          failureLockedSp: 40,
        },
      ],
    },
  ]

  const probes: ProbeSpec[] = [
    {
      id: 'probe.gd-stability-exact',
      title: 'Exact Quadratic GD Stability Threshold',
      prompt: 'Certify whether step size eta converges on Hessian with maximum eigenvalue lambda_max.',
      oracleClass: 'exact',
      targetNodeIds: ['inv.preconditioned-ravine-opt'],
      lens: 'computational-ml',
      complexityTier: 5,
    },
    {
      id: 'probe.oscillator-to-momentum-transfer',
      title: 'Transfer Damped Spring Damping to Heavy-Ball Momentum',
      prompt: 'Map critical damping parameter from physical oscillator to Heavy-Ball beta.',
      oracleClass: 'transfer',
      targetNodeIds: ['inv.symplectic-2x2-step', 'inv.preconditioned-ravine-opt'],
      lens: 'fundamental-physics-gravity',
      targetLens: 'computational-ml',
      isomorphismId: 'iso.spring-to-heavy-ball',
      complexityTier: 5,
    },
  ]

  return {
    nodes: [...substrates, ...invariants, ...portals],
    edges,
    hyperEdges,
    activities,
    isomorphisms: [isoOscillatorMomentum],
    probes,
  }
}

test('UnifiedConceptGraph validates a clean cross-disciplinary bundle including executable intertwining checks', () => {
  assert.ok(DOMAIN_LENSES.includes('edumon-world'))
  assert.ok(DOMAIN_LENSES.includes('computational-ml'))
  assert.ok(DOMAIN_LENSES.includes('fundamental-physics-gravity'))
  assert.ok(DOMAIN_LENSES.includes('strategic-game-theory'))
  assert.equal(LAW2B_TRANSFORM_FAMILIES.length, 7)

  const graph = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle())
  const report = graph.validate({ executeIsomorphismChecks: true })

  assert.equal(report.valid, true, JSON.stringify(report.errors))
  assert.equal(report.errors.length, 0)
  assert.equal(report.stats.substrateCount, 3)
  assert.equal(report.stats.invariantCount, 4)
  assert.equal(report.stats.portalCount, 4)
  assert.equal(report.stats.isomorphismCount, 1)
  assert.equal(report.stats.frontierNodeCount, 2)
  assert.doesNotThrow(() => graph.assertValid({ executeIsomorphismChecks: true }))
})

test('immutability and insertion-order determinism hold across shuffled bundles', () => {
  const base = buildReferenceUnifiedBundle()
  const reversed: GraphBundle = {
    nodes: [...(base.nodes ?? [])].reverse(),
    edges: [...(base.edges ?? [])].reverse(),
    hyperEdges: [...(base.hyperEdges ?? [])].reverse(),
    activities: [...(base.activities ?? [])].reverse(),
    isomorphisms: [...(base.isomorphisms ?? [])].reverse(),
    probes: [...(base.probes ?? [])].reverse(),
  }

  const g1 = UnifiedConceptGraph.fromBundle(base)
  const g2 = UnifiedConceptGraph.fromBundle(reversed)

  assert.deepEqual(
    g1.getAllNodes().map((n) => n.id),
    g2.getAllNodes().map((n) => n.id),
  )
  assert.deepEqual(
    g1.getAllEdges().map((e) => e.id),
    g2.getAllEdges().map((e) => e.id),
  )
  assert.deepEqual(g1.topologicalOrder(), g2.topologicalOrder())

  const beforeCount = g1.getAllNodes().length
  const g3 = g1.withNode({
    kind: 'portal',
    id: 'portal.extra',
    title: 'Extra Portal',
    summary: 'Added immutably',
    lens: 'chemistry-materials',
    complexityTier: 2,
    invariantIds: ['inv.proportional-flux'],
  })
  assert.equal(g1.getAllNodes().length, beforeCount)
  assert.equal(g3.getAllNodes().length, beforeCount + 1)
})

test('validator rejects prerequisite/specialization cycles and composition synthesis cycles with witness paths', () => {
  const cyclic = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle()).withEdge({
    id: 'edge.bad-cycle',
    edgeType: 'prerequisite',
    from: 'inv.preconditioned-ravine-opt',
    to: 'inv.proportional-flux',
  })

  const report = cyclic.validate()
  assert.equal(report.valid, false)
  assert.ok(report.errors.some((e) => e.rule === 'dag.cycle' && e.message.includes('->')))
  assert.throws(() => cyclic.topologicalOrder(), /cycle/i)
  assert.throws(() => cyclic.assertValid(), GraphContractError)

  const hyperCyclic = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle()).withHyperEdge({
    id: 'he.bad-cycle',
    edgeType: 'composition',
    sources: ['inv.graph-laplacian-dirichlet', 'sub.observation'],
    target: 'portal.edumon.soup-spoons',
    synthesisCondition: 'Creates a parent-child synthesis cycle back to soup-spoons',
  })
  const hyperReport = hyperCyclic.validate()
  assert.equal(hyperReport.valid, false)
  assert.ok(hyperReport.errors.some((e) => e.rule === 'dag.synthesis_cycle'))
})

test('validator enforces zero dangling references, no self-loops, Gate 5 executable isomorphisms, and counterexample obstructions', () => {
  const base = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle())

  // 1. Self-loop + dangling edge target
  const badEdges = base.withEdges([
    {
      id: 'edge.self',
      edgeType: 'prerequisite',
      from: 'inv.proportional-flux',
      to: 'inv.proportional-flux',
    },
    {
      id: 'edge.dangling',
      edgeType: 'prerequisite',
      from: 'inv.proportional-flux',
      to: 'inv.non-existent',
    },
  ])
  const r1 = badEdges.validate()
  assert.ok(r1.errors.some((e) => e.rule === 'edge.self_loop'))
  assert.ok(r1.errors.some((e) => e.rule === 'orphan.edge_to'))

  // 2. Missing or unregistered isomorphismId on IsomorphismEdge
  const missingIsoId: IsomorphismEdge = {
    id: 'edge.iso.empty',
    edgeType: 'isomorphism',
    from: 'portal.edumon.soup-spoons',
    to: 'portal.edumon.lantern-loop',
    isomorphismId: '   ',
  }
  const unregisteredIsoId: IsomorphismEdge = {
    id: 'edge.iso.unreg',
    edgeType: 'isomorphism',
    from: 'portal.edumon.soup-spoons',
    to: 'portal.edumon.lantern-loop',
    isomorphismId: 'iso.does-not-exist',
  }
  const r2 = base.withEdges([missingIsoId, unregisteredIsoId]).validate()
  assert.ok(r2.errors.some((e) => e.rule === 'isomorphism.id_required'))
  assert.ok(r2.errors.some((e) => e.rule === 'isomorphism.unregistered'))

  // 3. Broken executable isomorphism intertwining & non-breaking breakdownWitness
  const brokenIso: ExecutableIsomorphism<number, number> = {
    id: 'iso.fake-broken',
    title: 'Non-commuting fake map',
    invariantId: 'inv.proportional-flux',
    sourceNodeId: 'portal.edumon.soup-spoons',
    targetNodeId: 'portal.edumon.lantern-loop',
    sourceLens: 'edumon-world',
    targetLens: 'engineering-systems',
    sourceStateDescription: 'number',
    targetStateDescription: 'number',
    validRegime: 'never commutes',
    oracleClass: 'exact',
    mapForward: (x) => x + 1,
    phiA: (x) => 2 * x,
    phiB: (y) => 2 * y, // 2*(x+1) = 2x+2 != (2x)+1
    equalsB: (a, b) => a === b,
    testStates: [3],
    breakdownWitness: {
      description: 'Fake witness that accidentally commutes at x = -1? No, check non-breaking case separately',
      violatedAssumption: 'test',
      stateA: 0,
      brokenPhiA: (x) => x,
      brokenPhiB: (y) => y, // (0+1) === (0)+1 -> commutes, so breakdown fails to trigger!
    },
  }
  const rIso = base
    .withIsomorphism(brokenIso)
    .validate({ executeIsomorphismChecks: true })
  assert.ok(rIso.errors.some((e) => e.rule === 'isomorphism.intertwining_failed'))
  assert.ok(rIso.errors.some((e) => e.rule === 'isomorphism.breakdown_not_triggered'))

  // 4. Boundary obstruction missing counterexample metadata
  const badObsEdge = {
    id: 'edge.obs.incomplete',
    edgeType: 'boundary_obstruction',
    from: 'inv.proportional-flux',
    to: 'inv.graph-laplacian-dirichlet',
    obstruction: {
      id: 'obs.empty',
      title: 'Incomplete obstruction',
      summary: 'Missing witness fields',
      regimeBoundary: '',
      violatedInvariant: 'linearity',
      validSubRegime: 'small gradient',
      counterexampleWitness: {
        description: '',
        minimalInput: undefined,
        naivePrediction: undefined,
        actualOutcome: undefined,
      },
    },
  } as unknown as BoundaryObstructionEdge

  const r3 = base.withEdge(badObsEdge).validate()
  assert.ok(r3.errors.some((e) => e.rule === 'obstruction.regime_required'))
  assert.ok(r3.errors.some((e) => e.rule === 'obstruction.witness_required'))
})

test('validator enforces MetaMap v0.4 rules (Rule 14 uncompletable cap sum < 1.0, band contiguity, tier shares, substrate omission warning, frontier reachability)', () => {
  const base = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle())

  // Rule 14: band 1 channel caps sum to 0.95 (< 1.0) -> structurally unreachable level
  const uncompletableSubstrate: SubstrateNode = {
    kind: 'substrate',
    id: 'sub.broken-caps',
    title: 'Broken Channel Caps',
    summary: 'Reproduces MetaMap Phase 1 Network Building 0.95 bug.',
    category: 'affective-social',
    isRoot: true,
    primaryLens: 'economic-social',
    complexityTier: 1,
    depthClass: 'D20',
    maxKnownLevel: 20,
    spBase: 100,
    evidenceTopology: 'counterparty',
    decay: DEFAULT_DECAY,
    bands: makeValidBands('D20', 100).slice(0, 6), // also wrong band count (6 instead of 7)
    channelCapOverride: {
      1: { study: 0.25, drill: 0.3, application: 0.4, consequence: 0.0 }, // sums to 0.95!
      2: { study: 0.4, drill: 0.4, application: 0.6, consequence: 0.1 },
      3: { study: 0.2, drill: 0.4, application: 1.0, consequence: 0.3 },
      4: { study: 0.1, drill: 0.2, application: 1.0, consequence: 0.6 },
      5: { study: 0.0, drill: 0.1, application: 1.0, consequence: 1.0 },
      6: { study: 0.0, drill: 0.05, application: 1.0, consequence: 1.0 },
      7: { study: 0.0, drill: 0.0, application: 0.0, consequence: 1.0 },
    },
    risk: { riskClass: 'high' }, // missing ageCapCurve and hazards
  }

  // Activity omitting fine_motor_dexterity despite mentioning "solder" + wrong share sum
  const badActivity: ActivitySpec = {
    id: 'act.solder-robot',
    title: 'Solder Robot Harness',
    summary: 'Build harness',
    kind: 'metamap-activity',
    primaryLens: 'engineering-systems',
    complexityTier: 2,
    evidenceChannel: 'consequence',
    provenanceRequired: true,
    estimatedMinutes: 45,
    prerequisiteNodeIds: [],
    evidenceWeights: [{ nodeId: 'inv.proportional-flux', weight: 1.0 }],
    tiers: [
      {
        tier: 1,
        name: 'Solder harness',
        gate: [],
        instanceDefinition: 'Solder and crimp a 12-pin sensor harness cleanly.',
        poolSp: 100,
        verificationLagDays: 0,
        contribution: [{ skill: 'inv.proportional-flux', share: 90, sp: 100 }], // share 90 != 100, omits fine_motor_dexterity!
        bandCeiling: 2,
        failureLockedSp: 40,
      },
    ],
  }

  // Isolated frontier ML node with no path from elementary portals/substrates
  const isolatedFrontier: InvariantNode = {
    kind: 'invariant',
    id: 'inv.isolated-frontier-ml',
    title: 'Disconnected Frontier Node',
    summary: 'Unreachable from elementary concepts.',
    structuralStatement: 'isolated == true',
    complexityTier: 6,
    isFrontier: true,
    spineIds: ['balance-flow-spectral-ml'],
    decay: DEFAULT_DECAY,
  }

  const checked = base
    .withNodes([uncompletableSubstrate, isolatedFrontier])
    .withActivity(badActivity)
    .validate()

  assert.equal(checked.valid, false)
  assert.ok(checked.errors.some((e) => e.rule === 'caps.sum'))
  assert.ok(checked.errors.some((e) => e.rule === 'bands.count'))
  assert.ok(checked.errors.some((e) => e.rule === 'risk.cap'))
  assert.ok(checked.errors.some((e) => e.rule === 'contrib.share'))
  assert.ok(checked.errors.some((e) => e.rule === 'reachability.frontier_disconnected'))
  assert.ok(checked.warnings.some((w) => w.rule === 'substrate.omission'))
})

test('subgraph/spine extraction, ancestor/descendant closure, cross-lens bridge discovery, pathfinding, and JSON-pure synthesis readiness', () => {
  const graph = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle())

  // 1. Ancestor & descendant closure
  const ancestors = graph.getAncestors('inv.preconditioned-ravine-opt').map((n) => n.id)
  assert.ok(ancestors.includes('inv.symplectic-2x2-step'))
  assert.ok(ancestors.includes('inv.graph-laplacian-dirichlet'))
  assert.ok(ancestors.includes('inv.proportional-flux'))
  assert.ok(ancestors.includes('sub.observation'))
  assert.ok(ancestors.includes('portal.edumon.soup-spoons'))

  const descendants = graph
    .getDescendants('portal.edumon.soup-spoons', { includePortalProjections: true })
    .map((n) => n.id)
  assert.ok(descendants.includes('inv.proportional-flux'))
  assert.ok(descendants.includes('inv.preconditioned-ravine-opt'))

  // 2. Elementary Edumon portal -> Frontier ML optimization shortest path
  const path = graph.findShortestConceptPath(
    ['portal.edumon.soup-spoons'],
    'inv.preconditioned-ravine-opt',
  )
  assert.ok(path !== null)
  assert.equal(path[0].id, 'portal.edumon.soup-spoons')
  assert.equal(path.at(-1)?.id, 'inv.preconditioned-ravine-opt')

  // 3. Spine extraction produces a self-contained valid UnifiedConceptGraph
  const spineGraph = graph.extractSpine('balance-flow-spectral-ml')
  const spineReport = spineGraph.validate({ executeIsomorphismChecks: true })
  assert.equal(spineReport.valid, true, JSON.stringify(spineReport.errors))
  assert.ok(spineGraph.hasNode('inv.preconditioned-ravine-opt'))
  assert.ok(spineGraph.hasNode('portal.edumon.soup-spoons'))
  assert.ok(spineGraph.hasNode('sub.observation'))

  // 4. Cross-lens bridge discovery finds disjoint-lens bridges and excludes same-lens pairs
  const bridges = graph.discoverCrossLensBridges()
  assert.ok(bridges.length >= 2)
  assert.ok(bridges.every((b) => b.sourceLens !== b.targetLens))
  assert.ok(
    bridges.some(
      (b) =>
        b.bridgeKind === 'executable_isomorphism' &&
        b.isomorphismId === 'iso.spring-to-heavy-ball' &&
        b.sourceLens === 'fundamental-physics-gravity' &&
        b.targetLens === 'computational-ml',
    ),
  )
  assert.ok(
    bridges.some(
      (b) =>
        b.bridgeKind === 'shared_invariant' &&
        b.invariantId === 'inv.symplectic-2x2-step',
    ),
  )

  // 5. Multi-parent synthesis readiness & lossless JSON LearnerState round-trip
  const learner: LearnerState = {
    version: 1,
    learnerId: 'learner-sunleaf-01',
    asOf: '2026-12-12T00:00:00.000Z',
    nodes: {
      'portal.edumon.soup-spoons': {
        nodeId: 'portal.edumon.soup-spoons',
        mastery: 0.8,
        peakMastery: 0.8,
        uncertainty: 0.2,
        confidence: 0.8,
        lastPracticedAt: '2026-12-11T00:00:00.000Z',
        stabilityDays: 30,
        retentionFactor: 0.98,
        practiceCount: 2,
        lensCoverage: ['edumon-world'],
        masteryByLens: { 'edumon-world': 0.8 },
        fragility: 0.75,
        verifiedTransferBridges: [],
        activeObstructions: [],
        resolvedObstructions: [],
      },
      'portal.edumon.lantern-loop': {
        nodeId: 'portal.edumon.lantern-loop',
        mastery: 0.3,
        peakMastery: 0.3,
        uncertainty: 0.5,
        confidence: 0.5,
        lastPracticedAt: '2026-12-11T00:00:00.000Z',
        stabilityDays: 14,
        retentionFactor: 0.95,
        practiceCount: 1,
        lensCoverage: ['edumon-world'],
        masteryByLens: { 'edumon-world': 0.3 },
        fragility: 0.85,
        verifiedTransferBridges: [],
        activeObstructions: [],
        resolvedObstructions: [],
      },
    },
    completedActivityCounts: { 'act.soup-spoons': 2 },
    passedProbeIds: [],
    verifiedIsomorphismIds: [],
    unlockedSynthesisIds: [],
    misconceptionLog: [],
  }

  // Verify JSON round-trip is strictly deepEqual
  const roundTripped: LearnerState = JSON.parse(JSON.stringify(learner))
  assert.deepEqual(roundTripped, learner)

  const lockedReadiness = graph.getSynthesisReadiness(roundTripped)
  assert.equal(lockedReadiness.length, 1)
  assert.equal(lockedReadiness[0].status, 'locked')
  assert.deepEqual(lockedReadiness[0].missingSourceIds, ['portal.edumon.lantern-loop'])
  assert.equal(lockedReadiness[0].totalMasteryDeficit, 0.2)

  const readyReadiness = graph.getSynthesisReadiness({
    'portal.edumon.soup-spoons': 0.8,
    'portal.edumon.lantern-loop': 0.6,
  })
  assert.equal(readyReadiness[0].status, 'ready')
  assert.deepEqual(readyReadiness[0].missingSourceIds, [])

  // 6. Concept Unification Inspector
  const unification = graph.inspectConceptUnification('inv.preconditioned-ravine-opt')
  assert.ok(unification !== null)
  assert.equal(unification.invariant?.id, 'inv.preconditioned-ravine-opt')
  assert.ok(unification.portalsByLens['computational-ml']?.some((p) => p.id === 'portal.ml.heavy-ball'))
  assert.equal(unification.isomorphismBridges.length, 1)
  assert.equal(unification.boundaryObstructions.length, 1)
  assert.equal(unification.probes.length, 2)
})

test('regression checks: multi-spine extractSpine consistency, entry-tier & prerequisiteGates activity deadlock, bandIndex order, and mapInverse round-trip', () => {
  const base = UnifiedConceptGraph.fromBundle(buildReferenceUnifiedBundle())

  // 1. Multi-spine extractSpine prunes cross-spine node.probeIds and cross-spine act.hyperEdgeId cleanly
  const spine2Node: InvariantNode = {
    kind: 'invariant',
    id: 'inv.s2.modular-scale',
    title: 'Modular Scale Invariant',
    summary: 'Second spine node.',
    structuralStatement: 'a === b (mod N)',
    complexityTier: 2,
    spineIds: ['scale-modular-norm-fp8'],
    decay: DEFAULT_DECAY,
  }
  const crossProbe: ProbeSpec = {
    id: 'probe.cross.s1-s2',
    title: 'Cross-spine probe',
    prompt: 'Spans spine 1 and spine 2',
    oracleClass: 'exact',
    targetNodeIds: ['inv.preconditioned-ravine-opt', 'inv.s2.modular-scale'],
    lens: 'computational-ml',
    complexityTier: 5,
  }
  const s1FrontierWithCrossProbe: InvariantNode = {
    ...base.getInvariant('inv.preconditioned-ravine-opt')!,
    probeIds: ['probe.gd-stability-exact', 'probe.cross.s1-s2'],
  }
  const crossHyperEdge: HyperEdge = {
    id: 'he.cross.s1-s2',
    edgeType: 'composition',
    sources: ['inv.proportional-flux', 'inv.s2.modular-scale'],
    target: 'inv.preconditioned-ravine-opt',
    synthesisCondition: 'Cross-spine synthesis',
  }
  const crossHeActivity: ActivitySpec = {
    id: 'act.cross-he',
    title: 'Cross-spine synthesis activity',
    summary: 'Bound to cross-spine hyperedge',
    kind: 'aletheia-lab',
    primaryLens: 'computational-ml',
    complexityTier: 5,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 20,
    prerequisiteNodeIds: [],
    evidenceWeights: [{ nodeId: 'inv.preconditioned-ravine-opt', weight: 1.0 }],
    hyperEdgeId: 'he.cross.s1-s2',
  }

  const multiSpine = base
    .withNodes([spine2Node, s1FrontierWithCrossProbe])
    .withProbe(crossProbe)
    .withHyperEdge(crossHyperEdge)
    .withActivity(crossHeActivity)

  assert.equal(multiSpine.validate().valid, true)
  const extractedS1 = multiSpine.extractSpine('balance-flow-spectral-ml')
  const extractedS1Report = extractedS1.validate()
  assert.equal(extractedS1Report.valid, true, JSON.stringify(extractedS1Report.errors))
  assert.deepEqual(extractedS1.getInvariant('inv.preconditioned-ravine-opt')?.probeIds, [
    'probe.gd-stability-exact',
  ])
  assert.equal(extractedS1.getActivity('act.cross-he'), undefined)

  // 2. Activity reachability deadlock on prerequisiteGates and tiers[0].gate
  const deadlockedA: InvariantNode = {
    kind: 'invariant',
    id: 'inv.dead.a',
    title: 'Deadlock A',
    summary: 'Cyclic gate A',
    structuralStatement: 'A',
    complexityTier: 2,
    spineIds: ['balance-flow-spectral-ml'],
    decay: DEFAULT_DECAY,
  }
  const deadlockedB: InvariantNode = {
    kind: 'invariant',
    id: 'inv.dead.b',
    title: 'Deadlock B',
    summary: 'Cyclic gate B',
    structuralStatement: 'B',
    complexityTier: 2,
    spineIds: ['balance-flow-spectral-ml'],
    decay: DEFAULT_DECAY,
  }
  const gatedByTier0: ActivitySpec = {
    id: 'act.tier0-deadlock',
    title: 'Tier-0 gated on deadlocked skill',
    summary: 'Deadlocked entry tier',
    kind: 'metamap-activity',
    primaryLens: 'engineering-systems',
    complexityTier: 2,
    evidenceChannel: 'consequence',
    provenanceRequired: true,
    estimatedMinutes: 15,
    prerequisiteNodeIds: [],
    evidenceWeights: [{ nodeId: 'inv.proportional-flux', weight: 1.0 }],
    tiers: [
      {
        tier: 1,
        name: 'Entry tier',
        gate: [{ skill: 'inv.dead.a', level: 1 }],
        instanceDefinition: 'Test entry tier gate reachability',
        poolSp: 100,
        verificationLagDays: 0,
        contribution: [{ skill: 'inv.proportional-flux', share: 100, sp: 100 }],
        bandCeiling: 2,
        failureLockedSp: 40,
      },
    ],
  }
  const gatedByPrereqGates: ActivitySpec = {
    id: 'act.prereq-gate-deadlock',
    title: 'PrerequisiteGate on deadlocked skill',
    summary: 'Deadlocked prerequisiteGate',
    kind: 'edumon-fieldwork',
    primaryLens: 'edumon-world',
    complexityTier: 2,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 10,
    prerequisiteNodeIds: [],
    prerequisiteGates: [{ nodeId: 'inv.dead.b', requiredMastery: 0.5 }],
    evidenceWeights: [{ nodeId: 'inv.proportional-flux', weight: 1.0 }],
  }
  const deadlockReport = base
    .withNodes([deadlockedA, deadlockedB])
    .withEdges([
      { id: 'e.da-db', edgeType: 'prerequisite', from: 'inv.dead.a', to: 'inv.dead.b' },
      { id: 'e.db-da', edgeType: 'prerequisite', from: 'inv.dead.b', to: 'inv.dead.a' },
    ])
    .withActivities([gatedByTier0, gatedByPrereqGates])
    .validate()

  assert.equal(
    deadlockReport.errors.filter((e) => e.rule === 'reachability.activity_deadlock').length,
    2,
  )

  // 3. Out-of-range or out-of-order bandIndex emits bands.index without NaN crash
  const badBands = makeValidBands('D20', 100).map((b, i) =>
    i === 0 ? { ...b, bandIndex: 99 } : b,
  )
  const badBandNode: SubstrateNode = {
    ...base.getSubstrate('sub.arithmetic')!,
    id: 'sub.bad-band-index',
    bands: badBands,
  }
  const bandReport = base.withNode(badBandNode).validate()
  assert.ok(bandReport.errors.some((e) => e.rule === 'bands.index'))
  assert.ok(bandReport.errors.every((e) => !e.message.includes('NaN')))

  // 4. ExecutableIsomorphism inverse round-trip check catches divergent mapInverse
  const badInverseIso: ExecutableIsomorphism<number, number> = {
    id: 'iso.bad-inverse',
    title: 'Commuting forward map with wrong inverse',
    invariantId: 'inv.proportional-flux',
    sourceNodeId: 'portal.edumon.soup-spoons',
    targetNodeId: 'portal.edumon.lantern-loop',
    sourceLens: 'edumon-world',
    targetLens: 'engineering-systems',
    sourceStateDescription: 'number',
    targetStateDescription: 'number',
    validRegime: 'linear scaling',
    oracleClass: 'exact',
    mapForward: (x) => 2 * x,
    mapInverse: (y) => y, // wrong: should be y / 2
    phiA: (x) => 3 * x,
    phiB: (y) => 3 * y,
    equalsB: (a, b) => a === b,
    equalsA: (a, b) => a === b,
    testStates: [5],
    breakdownWitness: {
      description: 'Nonlinear offset breaks homogeneity',
      violatedAssumption: 'offset',
      stateA: 5,
      brokenPhiA: (x) => 3 * x + 1,
    },
  }
  const invReport = base
    .withIsomorphism(badInverseIso)
    .validate({ executeIsomorphismChecks: true })
  assert.ok(invReport.errors.some((e) => e.rule === 'isomorphism.inverse_roundtrip_failed'))
})
