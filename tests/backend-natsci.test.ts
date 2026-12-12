import assert from 'node:assert/strict'
import test from 'node:test'
import { invertIsomorphism, verifyIsomorphism, verifyRejectsFakeMaps } from '../src/backend/aletheia/isomorphism'
import { evaluateProbe } from '../src/backend/aletheia/oracles'
import { buildCanonConceptGraph } from '../src/backend/canon'
import {
  ALL_NATSCI_ISOMORPHISMS,
  ALL_NATSCI_PROBES,
  ASKA_IDS,
  askaPhysicalCertificates,
  attachNatSciToGraph,
  BIO_IDS,
  bioVirtualHumanCertificates,
  buildNatSciConceptGraph,
  CANON_ML_PORTALS,
  CHEM_IDS,
  chemistryCertificates,
  ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR,
  ISO_COUNTERFLOW_HEAT_TO_VASCULAR,
  ISO_EUTECTIC_LEVER_TO_STEELYARD,
  ISO_EVANS_MIXED_TO_MEMBRANE_CHORD,
  ISO_VISCOELASTIC_TO_WINDKESSEL,
  NATSCI_BOUNDARY_OBSTRUCTIONS,
  NATSCI_SPINES,
  OPTICS_IDS,
  opticsCertificates,
  PHYSICS_IDS,
  physicsCertificates,
  PROBE_EXACT_COUNTERFLOW_CEILING,
  PROBE_EXACT_EUTECTIC_SCHEIL,
  PROBE_EXACT_GALVANIC_CORROSION,
  PROBE_EXACT_IBN_SAHL_TIR,
  PROBE_EXACT_LAME_FRACTURE,
  PROBE_EXACT_MIRROR_ABERRATION,
  PROBE_EXACT_SINTERING_LPBF,
  PROBE_EXACT_SYMPLECTIC_ORBIT,
  PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE,
  PROBE_SAMPLED_HALL_PETCH,
  PROBE_SAMPLED_MICHAELIS_MENTEN,
  q,
  runAllNatSciCertificates,
} from '../src/backend/natsci'

test('1. All 40 NatSci physical, chemical, historical, industrial and physiological certificates hold', () => {
  const optics = opticsCertificates()
  const physics = physicsCertificates()
  const chem = chemistryCertificates()
  const aska = askaPhysicalCertificates()
  const bio = bioVirtualHumanCertificates()
  const all = runAllNatSciCertificates()

  assert.equal(optics.length, 10)
  assert.equal(physics.length, 12)
  assert.equal(chem.length, 7)
  assert.equal(aska.length, 6)
  assert.equal(bio.length, 5)
  assert.equal(all.length, 40)

  for (const c of all) {
    assert.equal(c.holds, true, `Certificate failed: ${c.id} (${c.claim})`)
  }

  const byId = new Map(all.map((c) => [c.id, c]))
  assert.equal(byId.get('cert.natsci.eutectic-lever-scheil-hall-petch')?.values.eutecticFraction, '107/219')
  assert.equal(byId.get('cert.natsci.lame-thick-wall-euler-buckling')?.values.lameHoopMpa, '2210/21')
  assert.equal(byId.get('cert.natsci.lame-thick-wall-euler-buckling')?.values.trescaMarginMpa, '-257/21')
  assert.equal(byId.get('cert.natsci.heat-exchanger-counterflow-vs-parallel')?.values.cleanCounterFlowEps, '2/3')
  assert.equal(byId.get('cert.natsci.heat-exchanger-counterflow-vs-parallel')?.values.fouledCounterFlowEps, '4/7')
  assert.equal(byId.get('cert.natsci.polymer-zener-two-peaks-passivity')?.values.signedPronyLossMpa, '-91/101')
  assert.equal(byId.get('cert.natsci.clt-abd-stacking-tsai-wu')?.values.outerBendingRatio, '47/9')
  assert.equal(byId.get('cert.natsci.clt-abd-stacking-tsai-wu')?.values.innerBendingRatio, '9/47')
  assert.equal(byId.get('cert.natsci.virtual-human-icrp89-windkessel-kron')?.values.totalHepaticFlowLh, '1989/20')
})

test('2. Standalone NatSci concept hypergraph validates with 0 errors and 0 warnings and reaches every frontier', () => {
  const g = buildNatSciConceptGraph()
  const report = g.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })

  assert.equal(report.valid, true, `Errors: ${JSON.stringify(report.errors)}`)
  assert.equal(report.errors.length, 0)
  assert.equal(report.warnings.length, 0, `Warnings: ${JSON.stringify(report.warnings)}`)
  assert.ok(report.stats.invariantCount >= 16)
  assert.ok(report.stats.portalCount >= 50)
  assert.ok(report.stats.frontierNodeCount >= 20)
  assert.ok(NATSCI_BOUNDARY_OBSTRUCTIONS.length >= 16)

  // Every NatSci spine extracts and validates cleanly without dangling probe or hyperedge IDs
  for (const spineId of [
    NATSCI_SPINES.opticsGravity,
    NATSCI_SPINES.chemistryEnergy,
    NATSCI_SPINES.lifePhysiology,
  ]) {
    const sub = g.extractSpine(spineId)
    const subReport = sub.validate({ executeIsomorphismChecks: true })
    assert.equal(subReport.valid, true, `Spine ${spineId} invalid: ${JSON.stringify(subReport.errors)}`)
  }

  // Elementary Sunleaf Valley portals connect continuously to frontier research nodes
  const checks: readonly [string, string][] = [
    [OPTICS_IDS.fluxiLight, OPTICS_IDS.haytham],
    [OPTICS_IDS.fluxiLight, OPTICS_IDS.lithography],
    [OPTICS_IDS.harvestLift, OPTICS_IDS.steelyard],
    [PHYSICS_IDS.gravletFall, PHYSICS_IDS.pointCharges],
    [PHYSICS_IDS.gravletFall, PHYSICS_IDS.gravityAudit],
    [PHYSICS_IDS.gravletFall, PHYSICS_IDS.josephson],
    [CHEM_IDS.kindlitFire, CHEM_IDS.rosenthalLpbf],
    [CHEM_IDS.zapletSpark, CHEM_IDS.thermoelectricZt],
    [ASKA_IDS.soupSpoons, ASKA_IDS.braytonOptifab],
    [ASKA_IDS.stoneRock, ASKA_IDS.griffithParis],
    [BIO_IDS.leafKitchen, BIO_IDS.pbpkSaturableHomeostasis],
  ]
  for (const [startId, targetId] of checks) {
    const descendants = new Set(g.getDescendants(startId).map((n) => n.id))
    assert.equal(descendants.has(targetId), true, `Expected ${targetId} reachable from Sunleaf portal ${startId}`)
  }
})

test('3. All 8 Gate-5 ExecutableIsomorphisms commute across horizon 4, invert cleanly, and reject fake maps', () => {
  assert.equal(ALL_NATSCI_ISOMORPHISMS.length, 8)
  for (const iso of ALL_NATSCI_ISOMORPHISMS) {
    const fwd = verifyIsomorphism(iso, { horizon: 4 })
    assert.equal(fwd.passed, true, `Forward Gate-5 failed on ${iso.id}: ${fwd.failures.join(', ')}`)
    assert.equal(fwd.breakdownConfirmed, true)

    const inv = verifyIsomorphism(invertIsomorphism(iso), { horizon: 4 })
    assert.equal(inv.passed, true, `Inverse Gate-5 failed on ${iso.id}: ${inv.failures.join(', ')}`)
  }

  // Adversarial fake non-homomorphic & constant-collapse maps must be rejected
  assert.equal(
    verifyRejectsFakeMaps(ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR, [
      () => ({ positionQ: q(0), momentumP: q(0) }),
      (s) => ({ positionQ: s.heightY, momentumP: s.reducedAngleU }),
    ]).fakeMapsRejected,
    true,
  )
  assert.equal(
    verifyRejectsFakeMaps(ISO_COUNTERFLOW_HEAT_TO_VASCULAR, [
      () => ({ descendingConcMm: q(100), ascendingConcMm: q(50) }),
      (s) => ({ descendingConcMm: s.hotTempK.pow(2), ascendingConcMm: s.coldTempK }),
    ]).fakeMapsRejected,
    true,
  )
  assert.equal(
    verifyRejectsFakeMaps(ISO_VISCOELASTIC_TO_WINDKESSEL, [
      (s) => ({ arterialMmHg: s.stressMpa.pow(2), steadyTargetMmHg: s.equilibriumStressMpa }),
    ]).fakeMapsRejected,
    true,
  )
  assert.equal(
    verifyRejectsFakeMaps(ISO_EUTECTIC_LEVER_TO_STEELYARD, [
      (s) => ({ leftAnchor: s.cAlpha, beamSpan: s.cBeta.sub(s.cAlpha), betaWeightShare: q(1, 2) }),
    ]).fakeMapsRejected,
    true,
  )
  assert.equal(
    verifyRejectsFakeMaps(ISO_EVANS_MIXED_TO_MEMBRANE_CHORD, [
      (s) => ({
        ePotassiumMv: s.eAnodeMv,
        eSodiumMv: s.eCathodeMv,
        gPotassiumNs: s.gAnodeMs,
        gSodiumNs: s.gCathodeMs,
        restingVoltageMv: q(0),
      }),
    ]).fakeMapsRejected,
    true,
  )
})

test('4. All 21 probes (exact, sampled, anchor, transfer) verify certificates, reject controls, and emit Law 2b Steelman diagnostics', () => {
  assert.equal(ALL_NATSCI_PROBES.length, 21)
  const counts = { exact: 0, sampled: 0, anchor: 0, transfer: 0 }

  for (const p of ALL_NATSCI_PROBES) {
    counts[p.oracleClass]++
    assert.ok(p.sampleInput !== undefined, `Missing sampleInput on ${p.id}`)
    const pos = evaluateProbe(p, p.sampleInput)
    assert.equal(pos.passed, true, `Positive sampleInput failed on ${p.id}: ${pos.explanation}`)
    assert.equal(pos.verdict, 'VERIFIED')

    for (const bad of p.mustFailControls ?? []) {
      const neg = evaluateProbe(p, bad)
      assert.equal(neg.passed, false, `Must-fail control leaked on ${p.id}`)
    }
  }

  assert.deepEqual(counts, { exact: 9, sampled: 2, anchor: 2, transfer: 8 })

  // Exact oracle rejects IEEE-754 non-integer float submissions even if numerically close
  const floatAttempt = evaluateProbe(PROBE_EXACT_IBN_SAHL_TIR as unknown as typeof ALL_NATSCI_PROBES[number], {
    airToWaterSin: 0.45,
    glassToAirCriticalSin: '2/3',
    glassToAirAtFourFifthsReflects: true,
  })
  assert.equal(floatAttempt.passed, false)

  // Law 2b Steelman diagnoses regime-boundary misconceptions cleanly across physics, chemistry, engineering and physiology
  const diagCases = [
    evaluateProbe(PROBE_EXACT_IBN_SAHL_TIR, {
      airToWaterSin: '9/20',
      glassToAirCriticalSin: '2/3',
      glassToAirAtFourFifthsReflects: false,
    }),
    evaluateProbe(PROBE_EXACT_MIRROR_ABERRATION, {
      sphericalAxisCrossing: '5/2',
      longitudinalAberration: '0',
      parabolicCrossResidual: '0',
      haythamLeadingCoeff: '9',
    }),
    evaluateProbe(PROBE_EXACT_SYMPLECTIC_ORBIT, {
      symplecticDet: '1',
      shadowEnergyStep8: '4',
      explicitEulerDet: '1',
    }),
    evaluateProbe(PROBE_EXACT_EUTECTIC_SCHEIL, {
      alSiEquilibriumEutectic: '107/219',
      scheilLiquidAtDoubleC0: '0',
    }),
    evaluateProbe(PROBE_EXACT_SINTERING_LPBF, {
      surfaceDiffusionShrinkage: '1/50',
      grainBoundaryShrinkage: '1/50',
      sharedEnergyDensity: '500/9',
      lackOfFusionOverlap: '8161/8100',
    }),
    evaluateProbe(PROBE_EXACT_GALVANIC_CORROSION, {
      fastenerCurrentDensityMicroACm2: '10',
      accelerationFactor: '1',
      sacrificialMassKg: '219/8',
    }),
    evaluateProbe(PROBE_EXACT_COUNTERFLOW_CEILING, {
      counterFlowEffectivenessN2: '2/3',
      counterFlowColdOutletK: '1100/3',
      counterFlowHotOutletK: '1000/3',
      parallelFlowCanReachTwoThirds: true,
    }),
    evaluateProbe(PROBE_EXACT_LAME_FRACTURE, {
      lameBoreHoopMpa: '100',
      trescaMarginMpa: '3',
      crack20mmFractures: true,
    }),
    evaluateProbe(PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE, {
      icrp89HepaticFlowLh: '99.45',
      flowLimitedHepaticClLh: '900/11',
      cssAt270MgPerH: '18/5',
      runawayAt310MgPerH: false,
    }),
    evaluateProbe(PROBE_SAMPLED_MICHAELIS_MENTEN, { modelKind: 'unbounded_linear' as const }),
    evaluateProbe(PROBE_SAMPLED_HALL_PETCH, { exponentHypothesis: 'plus_one' as const }),
  ]

  for (const res of diagCases) {
    assert.equal(res.passed, false)
    assert.ok(res.diagnosis !== undefined, `Expected SteelmanDiagnosis on ${res.probeId}`)
    assert.ok(res.diagnosis.validSubRegime.length > 0)
    assert.ok(res.diagnosis.repairedScopedRule.length > 0)
    assert.ok(res.diagnosis.recommendedBridgeNodeIds.length > 0)
  }
})

test('5. Cross-spine merge with @canon unifies optics, physiology, metallurgy and ML optimization with 0 errors and 0 warnings', () => {
  const canonGraph = buildCanonConceptGraph()
  const unified = attachNatSciToGraph(canonGraph)

  const report = unified.validate({
    requireRegisteredIsomorphisms: true,
    executeIsomorphismChecks: true,
    requireElementaryToFrontierReachability: true,
  })

  assert.equal(report.valid, true, `Unified validation errors: ${JSON.stringify(report.errors)}`)
  assert.equal(report.errors.length, 0)
  assert.equal(report.warnings.length, 0, `Unified validation warnings: ${JSON.stringify(report.warnings)}`)

  // Verify direct cross-spine executable isomorphism bridges to computational-ml portals
  const abcdBridges = unified.discoverCrossLensBridges(OPTICS_IDS.abcd)
  assert.equal(
    abcdBridges.some((b) => b.targetNodeId === CANON_ML_PORTALS.heavyBall || b.sourceNodeId === CANON_ML_PORTALS.heavyBall),
    true,
  )
  const windkesselBridges = unified.discoverCrossLensBridges(BIO_IDS.windkesselVascular)
  assert.equal(
    windkesselBridges.some((b) => b.targetNodeId === CANON_ML_PORTALS.emaMoment || b.sourceNodeId === CANON_ML_PORTALS.emaMoment),
    true,
  )
  const leverBridges = unified.discoverCrossLensBridges(CHEM_IDS.eutecticLever)
  assert.equal(
    leverBridges.some(
      (b) => b.targetNodeId === CANON_ML_PORTALS.mixupBarycentric || b.sourceNodeId === CANON_ML_PORTALS.mixupBarycentric,
    ),
    true,
  )
})
