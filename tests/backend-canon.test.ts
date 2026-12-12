import test from 'node:test'
import assert from 'node:assert/strict'
import { CANONICAL_SPINE_IDS } from '../src/backend/types'
import { evaluateProbe, invertIsomorphism, verifyIsomorphism } from '../src/backend/aletheia'
import {
  CANON_ACTIVITIES,
  CANON_BUNDLE,
  CANON_EDGES,
  CANON_HYPEREDGES,
  CANON_INVARIANTS,
  CANON_ISOMORPHISMS,
  CANON_PORTALS,
  CANON_PROBES,
  CANON_SPINE_OVERVIEWS,
  CANON_TYPED_PROBES,
  CanonQ,
  E4M3,
  E5M2,
  MUON_QUINTIC,
  barbell,
  buildCanonConceptGraph,
  canonIsqrt,
  canonMat,
  canonQ,
  checkCertAnchors,
  cheegerUpperCertificate,
  compareRavine,
  delayedScaling,
  dirichletEnergy,
  edgeOfStabilityExperiment,
  effectiveResistance,
  emaRelaxation,
  gdStability,
  heavyBallMode,
  kroneckerNewtonCheck,
  layerNormCommutes,
  minConductance,
  minibatchNormIdentity,
  muonQuintic,
  nesterovMode,
  newtonOneStep,
  newtonSchulzOrthogonalize,
  polyakTuning,
  quantizeFp8,
  rmsNormCommutes,
  ropeExtensionReport,
  ropeRelativeLaw,
  rotatedRavineDiagonalGap,
  saddleEscapeSteps,
  saddleGd,
  scaleInvariantStep,
  stepsExamplesTradeoff,
  symplecticStepMatrix,
  canonDet,
} from '../src/backend/canon'

test('Canon concept graph validates cleanly with zero errors/warnings and full elementary-to-frontier reachability', () => {
  const graph = buildCanonConceptGraph()
  const report = graph.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })
  assert.equal(report.valid, true, `Validation errors: ${JSON.stringify(report.errors)}`)
  assert.equal(report.warnings.length, 0, `Validation warnings: ${JSON.stringify(report.warnings)}`)
  assert.equal(report.stats.invariantCount, CANON_INVARIANTS.length)
  assert.equal(report.stats.portalCount, CANON_PORTALS.length)
  assert.equal(report.stats.edgeCount, CANON_EDGES.length)
  assert.equal(report.stats.hyperEdgeCount, CANON_HYPEREDGES.length)
  assert.equal(report.stats.activityCount, CANON_ACTIVITIES.length)
  assert.equal(report.stats.isomorphismCount, CANON_ISOMORPHISMS.length)
  assert.equal(report.stats.probeCount, CANON_PROBES.length)
  assert.ok(report.stats.frontierNodeCount >= 10)

  // Every one of the 5 canonical spines extracts cleanly and connects elementary entries to frontier targets
  assert.equal(CANON_SPINE_OVERVIEWS.length, 5)
  for (const spine of CANON_SPINE_OVERVIEWS) {
    assert.ok(CANONICAL_SPINE_IDS.includes(spine.id))
    const sub = graph.extractSpine(spine.id)
    const subRep = sub.validate({
      requireRegisteredIsomorphisms: true,
      executeIsomorphismChecks: true,
      requireElementaryToFrontierReachability: true,
    })
    assert.equal(subRep.valid, true, `Spine ${spine.id} invalid: ${JSON.stringify(subRep.errors)}`)
    assert.ok(subRep.stats.frontierNodeCount >= 1, `Spine ${spine.id} missing frontier target`)
  }
})

test('All 12 cross-domain ExecutableIsomorphisms pass Gate 5 forward, inverse, multi-step horizon, and breakdown checks', () => {
  assert.equal(CANON_ISOMORPHISMS.length, 12)
  for (const iso of CANON_ISOMORPHISMS) {
    const rep = verifyIsomorphism(iso, { horizon: 4 })
    assert.equal(rep.passed, true, `${iso.id} forward failed: ${rep.failures.join(', ')}`)
    assert.equal(rep.verdict, 'VERIFIED')
    assert.equal(rep.floatClean, true)
    assert.equal(rep.nonDegenerateImage, true)
    assert.equal(rep.breakdownConfirmed, true)
    if (iso.mapInverse && iso.equalsA) {
      assert.equal(rep.inversePassed, true)
      const invIso = invertIsomorphism(iso)
      const invRep = verifyIsomorphism(invIso, { horizon: 3 })
      assert.equal(invRep.passed, true, `${iso.id} inverse isomorphism failed: ${invRep.failures.join(', ')}`)
      assert.equal(invRep.breakdownConfirmed, true)
    }
  }
})

test('All 34 research certificate anchors across Spines 2-5 hold with exact rational and BigInt arithmetic', () => {
  // Large-BigInt float-free isqrt regression check (above IEEE-754 2^1024 overflow and 53-bit precision gap)
  assert.equal(canonIsqrt(1n << 1024n), 1n << 512n)
  const trickyRoot = (1n << 100n) + (1n << 49n)
  assert.equal(canonIsqrt(trickyRoot * trickyRoot + 12345n), trickyRoot)

  const anchors = checkCertAnchors()
  assert.equal(anchors.length, 34)
  for (const a of anchors) {
    assert.equal(a.holds, true, `Anchor ${a.id} failed: ${a.detail}`)
  }
})

test('Spine 1 & 2 ML optimization dynamics verifiers certify stability walls, momentum, preconditioning, Muon, FP8, and RoPE/YaRN', () => {
  // Quadratic GD stability wall
  const stable = gdStability([1, 10], canonQ(1, 6))
  const wall = gdStability([1, 10], canonQ(1, 5))
  const unstable = gdStability([1, 10], canonQ(1, 4))
  assert.equal(stable.stable, true)
  assert.equal(wall.stable, false)
  assert.equal(wall.marginal, true)
  assert.equal(unstable.stable, false)

  // Heavy-Ball & Nesterov mode spectra and symplectic determinant = 1 when friction gamma = 0
  const polyak = polyakTuning(1, 4, 9) // kappa = 16
  assert.equal(polyak.allModesUnderdamped, true)
  assert.equal(polyak.momentumBeatsGd, true)
  assert.equal(polyak.rhoSquared.toString(), '9/25') // ((4-1)/(4+1))^2
  const hb = heavyBallMode(4, canonQ(1, 4), canonQ(1, 2))
  const nag = nesterovMode(4, canonQ(1, 8), canonQ(1, 2))
  assert.equal(hb.stable, true)
  assert.equal(nag.stable, true)
  assert.equal(canonDet(symplecticStepMatrix(3, canonQ(1, 5), 0)).toString(), '1')

  // Edge of Stability on scalar factorization f(a, b) = 1/2 (a b - 1)^2
  const eos = edgeOfStabilityExperiment([11, 12, 13, 14, 15, 16, 17, 18], 0.25, 3.0)
  assert.ok(eos.converged >= 6)
  assert.equal(eos.violations, 0)
  assert.ok(eos.nullViolations > 0)

  // Rotated ravine diagonal obstruction vs Newton & Kronecker Shampoo
  const rot = rotatedRavineDiagonalGap(5, 4, 3, 7)
  assert.equal(rot.identityHolds, true)
  assert.equal(rot.neverImproves, true)
  assert.ok(rot.gap.gt(0))
  const nw = newtonOneStep(
    canonMat([
      [5, 4],
      [4, 5],
    ]),
    [3, -2],
  )
  assert.equal(nw.atMinimum, true)
  assert.equal(nw.preconditionedKappaIsOne, true)
  const kr = kroneckerNewtonCheck(
    canonMat([
      [2, 1],
      [1, 3],
    ]),
    canonMat([
      [4, 1],
      [1, 2],
    ]),
    canonMat([
      [1, -2],
      [3, 1],
    ]),
  )
  assert.equal(kr.vecIdentity, true)
  assert.equal(kr.kroneckerStepZero, true)
  assert.equal(kr.diagonalStepZero, false)

  // Seeded Adam/RMSProp rotation degradation on 45-degree rotated vs axis-aligned ravine
  const adamRot = compareRavine(
    'adam-rotated-vs-axis',
    [101, 102, 103, 104, 105, 106, 107],
    { kappa: 50, rotated: true, optimizer: 'adam' },
    { kappa: 50, rotated: false, optimizer: 'adam' },
  )
  assert.ok(adamRot.medianRatio > 1.25)

  // Muon Newton-Schulz cubic & quintic
  const ns = newtonSchulzOrthogonalize(
    canonMat([
      [3, 2],
      [1, 4],
    ]),
    5,
  )
  assert.equal(ns.monotone, true)
  assert.ok(ns.defects[5].lt(canonQ(1, 10_000)))
  assert.ok(MUON_QUINTIC.a.gt(3))
  assert.ok(muonQuintic(canonQ(1, 5)).gt(canonQ(1, 2)))

  // Critical batch size hyperbola & saddle escape
  const mb = minibatchNormIdentity(
    [
      [2, 0],
      [0, 2],
      [4, 2],
    ],
    2,
  )
  assert.equal(mb.holds, true)
  const trade = stepsExamplesTradeoff(100, 10_000, 250)
  assert.equal(trade.hyperbola.toString(), '1')
  assert.equal(trade.examplesEqualsStepsTimesBatch, true)
  const sadTrap = saddleGd(canonQ(1, 4), 2, 0, 10)
  assert.equal(sadTrap.closedForm, true)
  assert.equal(sadTrap.trapped, true)
  assert.ok(saddleEscapeSteps(42, 0.1, 0.02, 1000) < 250)

  // Graph Laplacian Dirichlet energy, Kron resistance & K_8-K_8 Cheeger barbell
  const dir = dirichletEnergy(
    3,
    [
      [0, 1, 2],
      [1, 2, 3],
      [0, 2, 1],
    ],
    [1, -2, 4],
  )
  assert.equal(dir.holds, true)
  assert.equal(
    effectiveResistance(
      3,
      [
        [0, 1, 1],
        [1, 2, 1],
      ],
      0,
      2,
    ).toString(),
    '2',
  )
  assert.equal(minConductance(6, barbell(3)).phi.toString(), '1/7')
  const ch8 = cheegerUpperCertificate(16, barbell(8), [0, 1, 2, 3, 4, 5, 6, 7])
  assert.equal(ch8.phi.toString(), '1/57')
  assert.equal(ch8.upperHolds, true)
  assert.equal(emaRelaxation(canonQ(3, 4), 10, 2, 5).geometric, true)

  // Normalization invariance & FP8 delayed scaling E4M3 vs E5M2
  const rot2 = canonMat([
    [canonQ(3, 5), canonQ(-4, 5)],
    [canonQ(4, 5), canonQ(3, 5)],
  ])
  assert.equal(rmsNormCommutes(rot2, [1, 3]), true)
  assert.equal(layerNormCommutes(rot2, [1, 3]).commutes, false)
  const scStep = scaleInvariantStep(
    canonMat([
      [4, 1],
      [1, 2],
    ]),
    [1, 2],
    canonQ(1, 5),
  )
  assert.equal(scStep.orthogonal, true)
  assert.equal(scStep.pythagoras, true)
  assert.equal(quantizeFp8(640, E4M3, false).kind, 'NaN')
  const e5BelowTie = quantizeFp8(60000, E5M2, false)
  assert.equal(e5BelowTie.kind, 'finite')
  if (e5BelowTie.kind === 'finite') assert.equal(e5BelowTie.value.toString(), '57344')
  assert.equal(quantizeFp8(61440, E5M2, false).kind, 'Inf')
  const ds = delayedScaling([7, 10], 4, 0, E4M3)
  assert.equal(ds[1].scaledMax.toString(), '640')
  assert.equal(ds[1].saturated, true)

  // RoPE & YaRN certificate table (4096 -> 131072, base 65536, 32 components)
  const blind = ropeExtensionReport('blind')
  const linPi = ropeExtensionReport('linear-pi')
  const yarn = ropeExtensionReport('yarn')
  assert.equal(blind.fastestSeparation.toString(), '1')
  assert.equal(blind.slowPairFinalAngle.toString(), '32')
  assert.equal(linPi.fastestSeparation.toString(), '1/32')
  assert.equal(linPi.slowPairFinalAngle.toString(), '1')
  assert.equal(yarn.fastestSeparation.toString(), '1')
  assert.equal(yarn.slowPairFinalAngle.toString(), '1')
  assert.equal(ropeRelativeLaw(canonQ(2, 5), { re: CanonQ.ONE, im: canonQ(2) }, { re: canonQ(-1), im: canonQ(3) }, 4, 9).holds, true)
})

test('All 26 executable probes across exact, sampled, anchor, and transfer classes verify valid inputs, reject controls, and emit Law 2b Steelman diagnoses', () => {
  assert.equal(CANON_PROBES.length, 26)
  const byClass = { exact: 0, sampled: 0, anchor: 0, transfer: 0 }

  for (const probe of CANON_PROBES) {
    byClass[probe.oracleClass]++
    assert.ok(probe.sampleInput !== undefined, `Probe ${probe.id} missing sampleInput`)
    const pos = evaluateProbe(probe, probe.sampleInput)
    assert.equal(pos.passed, true, `Probe ${probe.id} failed on sampleInput: ${pos.explanation}`)
    assert.equal(pos.verdict, 'VERIFIED')
    assert.equal(pos.score, 1)

    if (probe.mustFailControls && probe.mustFailControls.length > 0) {
      for (let i = 0; i < probe.mustFailControls.length; i++) {
        const ctrl: unknown = probe.mustFailControls[i]
        const neg = evaluateProbe(probe, ctrl)
        assert.equal(neg.passed, false, `Probe ${probe.id} accepted mustFailControl[${i}]`)
        assert.equal(neg.score, 0)
      }
    }
  }

  assert.ok(byClass.exact >= 14)
  assert.ok(byClass.sampled >= 2)
  assert.ok(byClass.anchor >= 2)
  assert.ok(byClass.transfer >= 6)

  // Sampled probes reject broken/null-level submissions
  const badSampled = evaluateProbe(CANON_TYPED_PROBES.stochasticRavineSampled, { kappa: 36, useMomentumGain: false })
  assert.equal(badSampled.passed, false)
  const badFp8Sampled = evaluateProbe(CANON_TYPED_PROBES.fp8SpikeUnderflowSampled, { spikeMagnitude: 0 })
  assert.equal(badFp8Sampled.passed, false)

  // Anchor probes reject perturbed intermediate state
  const goodTrace = CANON_TYPED_PROBES.gdTrajectoryAnchor.sampleInput!.trajectory
  const badTrace = goodTrace.map((pt, idx) => (idx === 2 ? ([`${pt[0]}1`, pt[1]] as const) : pt))
  const badAnchor = evaluateProbe(CANON_TYPED_PROBES.gdTrajectoryAnchor, { trajectory: badTrace })
  assert.equal(badAnchor.passed, false)

  // Law 2b Steelman misconception diagnostics on realistic learner errors
  const overStep = evaluateProbe(CANON_TYPED_PROBES.gdStabilityWall, {
    eigenvalues: ['1', '9'],
    chosenEta: '1/3',
    claimedWall: '2/9',
    claimedOptimalEta: '1/5',
    claimedOptimalRate: '4/5',
  })
  assert.equal(overStep.passed, false)
  assert.ok(overStep.diagnosis, 'Expected Steelman diagnosis on eta > 2/lambda_max')
  assert.equal(overStep.diagnosis.classification, 'regime_boundary_violation')
  assert.ok(overStep.diagnosis.validSubRegime.length > 10)

  const bn1 = evaluateProbe(CANON_TYPED_PROBES.normInvariance, {
    batchSize: 1,
    weightVector: ['3', '4'],
    eta: '1/2',
    claimedEffectiveStep: '1/50',
    rmsCommutesHadamard: true,
    layerNormCommutesHadamard: false,
  })
  assert.equal(bn1.passed, false)
  assert.equal(bn1.diagnosis?.obstructionId, 'obs.batchnorm-b1-collapse')

  const ropePi = evaluateProbe(CANON_TYPED_PROBES.ropeYarn, {
    chosenRule: 'linear-pi' as const,
    claimedFastSeparation: '1/32',
    claimedSlowPair12Angle: '1',
  })
  assert.equal(ropePi.passed, false)
  assert.equal(ropePi.diagnosis?.obstructionId, 'obs.rope-linear-pi-high-freq-crush')

  const fp8Clip = evaluateProbe(CANON_TYPED_PROBES.fp8DelayedScaling, {
    historyAmax: '7',
    liveAmax: '10',
    marginBits: 0,
    claimedNextScale: '64',
    claimedScaledLive: '640',
    claimedClipFree: true,
  })
  assert.equal(fp8Clip.passed, false)
  assert.equal(fp8Clip.diagnosis?.obstructionId, 'obs.fp8-amax-spike-clipping')

  const diagRavine = evaluateProbe(CANON_TYPED_PROBES.rotatedRavinePreconditioning, {
    a: '5',
    b: '4',
    diagD: ['5', '5'],
    claimedBeforeInvariant: '100/9',
    claimedAfterInvariant: '4',
    claimedSchurReduced: '9/5',
  })
  assert.equal(diagRavine.passed, false)
  assert.equal(diagRavine.diagnosis?.obstructionId, 'obs.diagonal-adam-rotated-ravine')

  assert.equal(CANON_BUNDLE.nodes?.length, CANON_INVARIANTS.length + CANON_PORTALS.length)
  assert.equal(CANON_BUNDLE.nodes?.length, 58)
})
