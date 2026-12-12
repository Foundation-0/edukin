/**
 * Four-class Aletheia epistemic probes (exact, sampled, anchor, transfer) and
 * Law 2b Steelman misconception diagnostics across the natural sciences,
 * Bayt al-Hikma optics/mechanics, aska-physical engineering certificates, and
 * Foundation-0/{physics0, gravity, bi0, virtual-human}.
 */

import { defineTransferProbe } from '../aletheia/isomorphism'
import {
  defineAnchorProbe,
  defineExactProbe,
  defineSampledProbe,
  eraseProbe,
  permutationNull,
  SplitMix64,
  uncoupledTwinNull,
} from '../aletheia/oracles'
import type { ProbeSpec, SteelmanDiagnosis } from '../types'
import {
  ASKA_IDS,
  balancedCounterFlowExchanger,
  irwinFractureSquaredCheck,
  lameThickWallBoreAudit,
  parallelFlowEffectivenessInterval,
} from './aska-physical'
import {
  CANON_REFS,
  criticalSine,
  HAYTHAM_CERT_QUARTIC,
  haythamPolynomial,
  OPTICS_IDS,
  parabolicMirror,
  refract,
  sphericalMirror,
} from './bayt-al-hikma'
import {
  BIO_IDS,
  icrp89HepaticFlowAudit,
  saturableInfusionSteadyState,
  wellStirredHepaticClearance,
  windkesselDiscreteStep,
} from './bio-virtual-human'
import { LENS } from './builders'
import {
  binaryLeverRule,
  CHEM_IDS,
  evaluateLpbfProcessWindow,
  galvanicAreaRatioCorrosion,
  sacrificialAnodeMassKg,
  scheilLiquidFractionExact,
  sinteringNeckAnalysis,
} from './chemistry-materials'
import {
  CANON_ML_PORTALS,
  ISO_ABCD_TO_HEAVY_BALL,
  ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR,
  ISO_COUNTERFLOW_HEAT_TO_VASCULAR,
  ISO_EUTECTIC_LEVER_TO_MIXUP,
  ISO_EUTECTIC_LEVER_TO_STEELYARD,
  ISO_EVANS_MIXED_TO_MEMBRANE_CHORD,
  ISO_VISCOELASTIC_TO_WINDKESSEL,
  ISO_WINDKESSEL_TO_EMA,
  type OpticalRayState,
} from './isomorphisms'
import { iStrictlyBelow, m2det, m2vec, Q, q, type V2 } from './kernels'
import { explicitEulerMatrix, PHYSICS_IDS, shadowEnergy, symplecticEulerMatrix } from './physics-gravity'

// ---------------------------------------------------------------------------
// Law 2b Steelman helper
// ---------------------------------------------------------------------------

function steelman(init: {
  readonly classification?: SteelmanDiagnosis['classification']
  readonly learnerRuleSummary: string
  readonly witnessDesc: string
  readonly minimalInput: unknown
  readonly naivePrediction: unknown
  readonly actualOutcome: unknown
  readonly validSubRegime: string
  readonly repairedScopedRule: string
  readonly missingInvariant: string
  readonly winningFamily: NonNullable<SteelmanDiagnosis['winningTransformFamily']>
  readonly bridgeIds: readonly string[]
  readonly obstructionId: string
}): SteelmanDiagnosis {
  return {
    classification: init.classification ?? 'regime_boundary_violation',
    learnerRuleSummary: init.learnerRuleSummary,
    counterexampleWitness: {
      description: init.witnessDesc,
      minimalInput: init.minimalInput,
      naivePrediction: init.naivePrediction,
      actualOutcome: init.actualOutcome,
    },
    validSubRegime: init.validSubRegime,
    repairedScopedRule: init.repairedScopedRule,
    missingInvariant: init.missingInvariant,
    transformFamiliesSearched: ['T1_GAUGE_SIMILARITY', 'T2_AFFINE_BREGMAN', 'T7_ORDER_DOMAIN_RESIDUAL'],
    winningTransformFamily: init.winningFamily,
    recommendedBridgeNodeIds: init.bridgeIds,
    obstructionId: init.obstructionId,
  }
}

// ---------------------------------------------------------------------------
// 1. Exact Rational Certificate Probes (R1-R3 + Law 2b Steelman)
// ---------------------------------------------------------------------------

export interface IbnSahlTirSubmission {
  readonly airToWaterSin: string
  readonly glassToAirCriticalSin: string
  readonly glassToAirAtFourFifthsReflects: boolean
}

export const PROBE_EXACT_IBN_SAHL_TIR = defineExactProbe<IbnSahlTirSubmission>({
  id: 'probe.natsci.exact.ibn-sahl-tir',
  title: 'Ibn Sahl Ratio of Sines and Total Internal Reflection Threshold',
  prompt: 'For air (1) -> water (4/3) at sin(theta1) = 3/5 and glass (3/2) -> air (1) at sin(theta1) = 4/5, certify the transmitted sine, critical sine, and TIR status.',
  targetNodeIds: [OPTICS_IDS.ratioOfSines, OPTICS_IDS.ibnSahl, OPTICS_IDS.brewsterTir],
  lens: LENS.history,
  complexityTier: 3,
  expectedRegime: 'Isotropic dielectrics, exact rational sine ratios',
  obstructionIds: ['obs.natsci.total-internal-reflection'],
  sampleInput: { airToWaterSin: '9/20', glassToAirCriticalSin: '2/3', glassToAirAtFourFifthsReflects: true },
  mustFailControls: [
    { airToWaterSin: '9/20', glassToAirCriticalSin: '2/3', glassToAirAtFourFifthsReflects: false },
    { airToWaterSin: '4/5', glassToAirCriticalSin: '2/3', glassToAirAtFourFifthsReflects: true },
    { airToWaterSin: '9/20', glassToAirCriticalSin: '3/4', glassToAirAtFourFifthsReflects: true },
  ],
  check: (sub) => {
    const r1 = refract(1, '4/3', '3/5')
    const r2 = refract('3/2', 1, '4/5')
    const crit = criticalSine('3/2', 1)!
    return (
      Q.of(sub.airToWaterSin).eq(r1.sinTransmitted) &&
      Q.of(sub.glassToAirCriticalSin).eq(crit) &&
      sub.glassToAirAtFourFifthsReflects === r2.totalInternalReflection
    )
  },
  diagnose: (sub) =>
    !sub.glassToAirAtFourFifthsReflects
      ? steelman({
          learnerRuleSummary: 'Always solve sin(theta2) = (n1/n2) sin(theta1) as a transmitted ray.',
          witnessDesc: 'Glass (3/2) to air (1) at sin = 4/5 requires sin(theta2) = 6/5 > 1.',
          minimalInput: { n1: '3/2', n2: '1', sin1: '4/5' },
          naivePrediction: 'transmitted ray with sin 6/5',
          actualOutcome: 'total internal reflection (0 transmitted real mode)',
          validSubRegime: 'n1 sin(theta1) <= n2',
          repairedScopedRule: 'Refract by n1 sin1 = n2 sin2 when n1 sin1 <= n2; reflect 100% into evanescent boundary wave when n1 sin1 > n2.',
          missingInvariant: 'Real-angle domain bound |sin(theta2)| <= 1',
          winningFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
          bridgeIds: [OPTICS_IDS.brewsterTir],
          obstructionId: 'obs.natsci.total-internal-reflection',
        })
      : undefined,
})

export interface MirrorAberrationSubmission {
  readonly sphericalAxisCrossing: string
  readonly longitudinalAberration: string
  readonly parabolicCrossResidual: string
  readonly haythamLeadingCoeff: string
}

export const PROBE_EXACT_MIRROR_ABERRATION = defineExactProbe<MirrorAberrationSubmission>({
  id: 'probe.natsci.exact.spherical-vs-parabolic-mirror',
  title: 'Spherical Caustic Aberration vs Parabolic Anaclastic Focus & Haytham Quartic',
  prompt: 'For concave sphere R = 5 at ray height h = 3 (vs parabola f = 5/2), certify the exact axis crossing, longitudinal aberration, parabolic focus cross-product residual, and Haytham A=(2,0), B=(0,3) quartic leading coefficient.',
  targetNodeIds: [OPTICS_IDS.sphericalMirror, OPTICS_IDS.parabolicMirror, OPTICS_IDS.haytham],
  lens: LENS.physics,
  complexityTier: 6,
  obstructionIds: ['obs.natsci.spherical-mirror-caustic'],
  sampleInput: {
    sphericalAxisCrossing: '15/8',
    longitudinalAberration: '5/8',
    parabolicCrossResidual: '0',
    haythamLeadingCoeff: '9',
  },
  mustFailControls: [
    { sphericalAxisCrossing: '5/2', longitudinalAberration: '0', parabolicCrossResidual: '0', haythamLeadingCoeff: '9' },
    { sphericalAxisCrossing: '15/8', longitudinalAberration: '5/8', parabolicCrossResidual: '1/8', haythamLeadingCoeff: '9' },
  ],
  check: (sub) => {
    const sph = sphericalMirror(5, 3)
    const par = parabolicMirror('5/2', 3)
    const hp = haythamPolynomial([2, 0], [0, 3])
    return (
      Q.of(sub.sphericalAxisCrossing).eq(sph.axisCrossingFromVertex) &&
      Q.of(sub.longitudinalAberration).eq(sph.longitudinalAberration) &&
      Q.of(sub.parabolicCrossResidual).eq(par.cross) &&
      Q.of(sub.haythamLeadingCoeff).eq(HAYTHAM_CERT_QUARTIC[4]) &&
      hp[4].abs().eq(HAYTHAM_CERT_QUARTIC[4])
    )
  },
  diagnose: (sub) =>
    Q.of(sub.sphericalAxisCrossing).eq('5/2')
      ? steelman({
          learnerRuleSummary: 'Every parallel ray hitting a spherical mirror of radius R crosses the axis at R/2.',
          witnessDesc: 'At R = 5, h = 3 (cos theta = 4/5), the reflected ray crosses at 5 - 5/(8/5) = 15/8, missing R/2 = 5/2 by 5/8.',
          minimalInput: { radius: '5', height: '3' },
          naivePrediction: '5/2',
          actualOutcome: '15/8',
          validSubRegime: 'Paraxial rays h/R -> 0 where cos(theta) = 1 - O((h/R)^2)',
          repairedScopedRule: 'Use f = R/2 only in the paraxial limit h << R; use a parabolic profile y^2 = 4 f x for exact wide-aperture parallel focusing.',
          missingInvariant: 'Equal optical path to a single focus requires parabolic curvature, not constant circular curvature',
          winningFamily: 'T3_METRIC_CHART',
          bridgeIds: [OPTICS_IDS.parabolicMirror, OPTICS_IDS.haytham],
          obstructionId: 'obs.natsci.spherical-mirror-caustic',
        })
      : undefined,
})

export interface SymplecticVsEulerSubmission {
  readonly symplecticDet: string
  readonly shadowEnergyStep8: string
  readonly explicitEulerDet: string
}

export const PROBE_EXACT_SYMPLECTIC_ORBIT = defineExactProbe<SymplecticVsEulerSubmission>({
  id: 'probe.natsci.exact.symplectic-vs-euler-orbit',
  title: 'Symplectic Euler Shadow-Energy Conservation vs Explicit Euler Area Inflation',
  prompt: 'Certify det(M_symp) and shadow energy at step 8 for (h = 1/4, w^2 = 4, x0 = [1, 0]), alongside det(M_explicit) for (h = 1/2, w^2 = 1).',
  targetNodeIds: [PHYSICS_IDS.symplecticOscillator, PHYSICS_IDS.noether],
  lens: LENS.physics,
  complexityTier: 4,
  obstructionIds: ['obs.natsci.explicit-euler-energy-drift'],
  sampleInput: { symplecticDet: '1', shadowEnergyStep8: '4', explicitEulerDet: '5/4' },
  mustFailControls: [
    { symplecticDet: '1', shadowEnergyStep8: '4', explicitEulerDet: '1' },
    { symplecticDet: '17/16', shadowEnergyStep8: '4', explicitEulerDet: '5/4' },
  ],
  check: (sub) => {
    const se = symplecticEulerMatrix('1/4', 4)
    let x: V2 = [Q.ONE, Q.ZERO]
    for (let i = 0; i < 8; i++) x = m2vec(se, x)
    const fe = explicitEulerMatrix('1/2', 1)
    return (
      Q.of(sub.symplecticDet).eq(m2det(se)) &&
      Q.of(sub.shadowEnergyStep8).eq(shadowEnergy('1/4', 4, x)) &&
      Q.of(sub.explicitEulerDet).eq(m2det(fe))
    )
  },
  diagnose: (sub) =>
    Q.of(sub.explicitEulerDet).eq(1)
      ? steelman({
          learnerRuleSummary: 'First-order time stepping preserves mechanical energy up to oscillating zero-mean error.',
          witnessDesc: 'Explicit Euler [[1, 1/2], [-1/2, 1]] has determinant 5/4 > 1, multiplying q^2 + p^2 by 5/4 every step.',
          minimalInput: { h: '1/2', omegaSquared: '1' },
          naivePrediction: 'det = 1',
          actualOutcome: 'det = 5/4 (exponential energy blowup (5/4)^k)',
          validSubRegime: 'Infinitesimal horizon k * h^2 * w^2 << 1',
          repairedScopedRule: 'Update momentum first and feed p_{k+1} into position (symplectic kick-drift) so det(M) = 1 identically.',
          missingInvariant: 'Symplectic 2-form preservation det(M) = 1',
          winningFamily: 'T1_GAUGE_SIMILARITY',
          bridgeIds: [PHYSICS_IDS.symplecticOscillator],
          obstructionId: 'obs.natsci.explicit-euler-energy-drift',
        })
      : undefined,
})

export interface EutecticScheilSubmission {
  readonly alSiEquilibriumEutectic: string
  readonly scheilLiquidAtDoubleC0: string
}

export const PROBE_EXACT_EUTECTIC_SCHEIL = defineExactProbe<EutecticScheilSubmission>({
  id: 'probe.natsci.exact.eutectic-lever-vs-scheil',
  title: 'Binary Eutectic Al-7%Si Lever Rule (107/219) vs Scheil Non-Equilibrium Liquid',
  prompt: 'Certify the equilibrium eutectic mass fraction for Al-7%Si between alpha (1.65%) and eutectic (12.6%), and the Scheil residual liquid fraction at c_L = 14% for c_0 = 7%, k = 1/2.',
  targetNodeIds: [CHEM_IDS.eutecticLever, CHEM_IDS.scheilHallPetch, CHEM_IDS.barycentricLever],
  lens: LENS.chemistry,
  complexityTier: 5,
  obstructionIds: ['obs.natsci.scheil-non-equilibrium-coring'],
  sampleInput: { alSiEquilibriumEutectic: '107/219', scheilLiquidAtDoubleC0: '1/4' },
  mustFailControls: [
    { alSiEquilibriumEutectic: '107/219', scheilLiquidAtDoubleC0: '0' },
    { alSiEquilibriumEutectic: '112/219', scheilLiquidAtDoubleC0: '1/4' },
  ],
  check: (sub) => {
    const eq = binaryLeverRule('1.65', '12.6', 7)
    const sch = scheilLiquidFractionExact(7, 14, '1/2')
    return Q.of(sub.alSiEquilibriumEutectic).eq(eq.fractionBeta) && Q.of(sub.scheilLiquidAtDoubleC0).eq(sch)
  },
  diagnose: (sub) =>
    Q.of(sub.scheilLiquidAtDoubleC0).isZero()
      ? steelman({
          learnerRuleSummary: 'An alloy finishes freezing as soon as temperature crosses the equilibrium solidus composition.',
          witnessDesc: 'With k = 1/2 and zero solid back-diffusion, c_0 = 7% still retains f_L = (7/14)^2 = 1/4 liquid at c_L = 14%.',
          minimalInput: { c0: '7', cLiquid: '14', k: '1/2' },
          naivePrediction: '0',
          actualOutcome: '1/4',
          validSubRegime: 'Slow cooling with complete solid-state homogenization (D_s t / L^2 >> 1)',
          repairedScopedRule: 'Use the tie-line lever rule at thermodynamic equilibrium; integrate df_s = d c_L / ((1 - k) c_L) (Scheil) when solid diffusion is frozen.',
          missingInvariant: 'Local interfacial partitioning without interior solid homogenization',
          winningFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
          bridgeIds: [CHEM_IDS.scheilHallPetch],
          obstructionId: 'obs.natsci.scheil-non-equilibrium-coring',
        })
      : undefined,
})

export interface SinteringLpbfSubmission {
  readonly surfaceDiffusionShrinkage: string
  readonly grainBoundaryShrinkage: string
  readonly sharedEnergyDensity: string
  readonly lackOfFusionOverlap: string
}

export const PROBE_EXACT_SINTERING_LPBF = defineExactProbe<SinteringLpbfSubmission>({
  id: 'probe.natsci.exact.sintering-and-lpbf-window',
  title: 'Non-Densifying Surface Sintering & LPBF Equal-Energy-Density Split',
  prompt: 'Certify linear shrinkage when neck ratio triples (1/10 -> 3/10) under surface vs grain-boundary diffusion, and the shared VED + lack-of-fusion overlap index for (120 W, 800 mm/s, 135 um, 20 um).',
  targetNodeIds: [CHEM_IDS.sinteringNeck, CHEM_IDS.rosenthalLpbf],
  lens: LENS.industry,
  complexityTier: 6,
  obstructionIds: ['obs.natsci.sintering-surface-diffusion-no-shrinkage', 'obs.natsci.lpbf-equal-energy-density-fallacy'],
  sampleInput: {
    surfaceDiffusionShrinkage: '0',
    grainBoundaryShrinkage: '1/50',
    sharedEnergyDensity: '500/9',
    lackOfFusionOverlap: '8161/8100',
  },
  mustFailControls: [
    { surfaceDiffusionShrinkage: '1/50', grainBoundaryShrinkage: '1/50', sharedEnergyDensity: '500/9', lackOfFusionOverlap: '8161/8100' },
    { surfaceDiffusionShrinkage: '0', grainBoundaryShrinkage: '1/50', sharedEnergyDensity: '500/9', lackOfFusionOverlap: '181/225' },
  ],
  check: (sub) => {
    const s = sinteringNeckAnalysis('surface_diffusion', '1/10', '3/10')
    const gb = sinteringNeckAnalysis('grain_boundary_diffusion', '1/10', '3/10')
    const lof = evaluateLpbfProcessWindow({ powerW: 120, speedMmPerS: 800, hatchUm: 135, layerUm: 20 })
    return (
      Q.of(sub.surfaceDiffusionShrinkage).eq(s.linearShrinkage) &&
      Q.of(sub.grainBoundaryShrinkage).eq(gb.linearShrinkage) &&
      Q.of(sub.sharedEnergyDensity).eq(lof.volumetricEnergyDensityJPerMm3) &&
      Q.of(sub.lackOfFusionOverlap).eq(lof.overlapDefectIndex)
    )
  },
  diagnose: (sub) =>
    !Q.of(sub.surfaceDiffusionShrinkage).isZero()
      ? steelman({
          learnerRuleSummary: 'Any sintering mechanism that grows inter-particle necks densifies the powder compact.',
          witnessDesc: 'Tripling x/a from 1/10 to 3/10 grows bonded neck area 9x under surface diffusion with 0 center-to-center approach.',
          minimalInput: { mechanism: 'surface_diffusion', x0: '1/10', x1: '3/10' },
          naivePrediction: '1/50 linear shrinkage',
          actualOutcome: '0 linear shrinkage',
          validSubRegime: 'Mass-source paths removing atoms from the grain-boundary contact plane',
          repairedScopedRule: 'Distinguish coarsening/strengthening paths (surface diffusion) from densifying paths (grain-boundary diffusion, viscous flow).',
          missingInvariant: 'Conservation of inter-center spacing unless contact-plane volume is evacuated',
          winningFamily: 'T6_SUBSPACE_PROJECTION',
          bridgeIds: [CHEM_IDS.sinteringNeck],
          obstructionId: 'obs.natsci.sintering-surface-diffusion-no-shrinkage',
        })
      : undefined,
})

export interface GalvanicCorrosionSubmission {
  readonly fastenerCurrentDensityMicroACm2: string
  readonly accelerationFactor: string
  readonly sacrificialMassKg: string
}

export const PROBE_EXACT_GALVANIC_CORROSION = defineExactProbe<GalvanicCorrosionSubmission>({
  id: 'probe.natsci.exact.galvanic-corrosion-area-ratio',
  title: 'Galvanic 100:1 Area-Ratio Penetration Acceleration and Sacrificial Anode Mass',
  prompt: 'Certify anodic current density and acceleration factor for a 1 cm^2 fastener coupled to a 100 cm^2 plate at j_lim = 10 uA/cm^2, plus minimum sacrificial mass for 1/2 A over 87,600 h at 2000 Ah/kg and 4/5 utilization.',
  targetNodeIds: [CHEM_IDS.corrosionEvans, CHEM_IDS.mixedPotentialBalance],
  lens: LENS.chemistry,
  complexityTier: 5,
  obstructionIds: ['obs.natsci.galvanic-small-anode-runaway'],
  sampleInput: {
    fastenerCurrentDensityMicroACm2: '1000',
    accelerationFactor: '100',
    sacrificialMassKg: '219/8',
  },
  mustFailControls: [
    { fastenerCurrentDensityMicroACm2: '10', accelerationFactor: '1', sacrificialMassKg: '219/8' },
    { fastenerCurrentDensityMicroACm2: '1000', accelerationFactor: '100', sacrificialMassKg: '219/10' },
  ],
  check: (sub) => {
    const g = galvanicAreaRatioCorrosion(1, 100, 10)
    const m = sacrificialAnodeMassKg('1/2', 87600, 2000, '4/5')
    return (
      Q.of(sub.fastenerCurrentDensityMicroACm2).eq(g.anodeCurrentDensityMicroAPerCm2) &&
      Q.of(sub.accelerationFactor).eq(g.accelerationOverEqualArea) &&
      Q.of(sub.sacrificialMassKg).eq(m)
    )
  },
  diagnose: (sub) =>
    Q.of(sub.accelerationFactor).eq(1)
      ? steelman({
          learnerRuleSummary: 'Galvanic corrosion rate depends only on the electrode potential difference, so j_anode = j_cathode.',
          witnessDesc: 'Total current I_anode = I_cathode forces j_anode = j_cathode * (A_cathode / A_anode) = 10 * 100 = 1000 uA/cm^2.',
          minimalInput: { anodeArea: '1', cathodeArea: '100', jLim: '10' },
          naivePrediction: '10 uA/cm^2 (1x)',
          actualOutcome: '1000 uA/cm^2 (100x acceleration)',
          validSubRegime: 'Equal-area electrodes A_anode = A_cathode',
          repairedScopedRule: 'Conserve total galvanic current A_a j_a = A_c j_c, never current density; coat the cathode, never just the small anode.',
          missingInvariant: 'Kirchhoff total-current conservation across unequal electrode areas',
          winningFamily: 'T1_GAUGE_SIMILARITY',
          bridgeIds: [CHEM_IDS.corrosionEvans],
          obstructionId: 'obs.natsci.galvanic-small-anode-runaway',
        })
      : undefined,
})

export interface CounterFlowCeilingSubmission {
  readonly counterFlowEffectivenessN2: string
  readonly counterFlowColdOutletK: string
  readonly counterFlowHotOutletK: string
  readonly parallelFlowCanReachTwoThirds: boolean
}

export const PROBE_EXACT_COUNTERFLOW_CEILING = defineExactProbe<CounterFlowCeilingSubmission>({
  id: 'probe.natsci.exact.counterflow-ntu-ceiling',
  title: 'Counter-Flow Temperature Crossing (2/3) vs Parallel-Flow 1/2 Effectiveness Ceiling',
  prompt: 'For 400 K and 300 K inlets at balanced C = 2 kW/K and UA = 4 kW/K (N = 2), certify counter-flow effectiveness, cold/hot outlet temperatures, and whether parallel flow at any finite area can reach eps = 2/3.',
  targetNodeIds: [ASKA_IDS.counterExchanger, ASKA_IDS.parallelExchanger, ASKA_IDS.counterflowExchange],
  lens: LENS.industry,
  complexityTier: 5,
  obstructionIds: ['obs.natsci.parallel-flow-50pct-ceiling'],
  sampleInput: {
    counterFlowEffectivenessN2: '2/3',
    counterFlowColdOutletK: '1100/3',
    counterFlowHotOutletK: '1000/3',
    parallelFlowCanReachTwoThirds: false,
  },
  mustFailControls: [
    { counterFlowEffectivenessN2: '2/3', counterFlowColdOutletK: '1100/3', counterFlowHotOutletK: '1000/3', parallelFlowCanReachTwoThirds: true },
    { counterFlowEffectivenessN2: '1/2', counterFlowColdOutletK: '350', counterFlowHotOutletK: '350', parallelFlowCanReachTwoThirds: false },
  ],
  check: (sub) => {
    const cf = balancedCounterFlowExchanger(400, 300, 2, 4)
    const pf = parallelFlowEffectivenessInterval(20, 1)
    return (
      Q.of(sub.counterFlowEffectivenessN2).eq(cf.effectiveness) &&
      Q.of(sub.counterFlowColdOutletK).eq(cf.coldOutletK) &&
      Q.of(sub.counterFlowHotOutletK).eq(cf.hotOutletK) &&
      sub.parallelFlowCanReachTwoThirds === !iStrictlyBelow(pf, Q.HALF)
    )
  },
  diagnose: (sub) =>
    sub.parallelFlowCanReachTwoThirds
      ? steelman({
          learnerRuleSummary: 'Making heat-exchanger area large enough lets any flow arrangement transfer close to 100% of the inlet temperature gap.',
          witnessDesc: 'Balanced parallel-flow outlets converge toward the shared mean (400+300)/2 = 350 K, capping effectiveness strictly below 1/2.',
          minimalInput: { tHotIn: '400', tColdIn: '300', cBalanced: '2', targetEps: '2/3' },
          naivePrediction: 'parallel flow reaches eps = 2/3 at large area',
          actualOutcome: 'parallel flow < 1/2 for every finite area (duty < 100 kW vs 400/3 kW)',
          validSubRegime: 'Condenser/evaporator limit C_r = 0 (isothermal phase-change side) or duties eps < 1/2',
          repairedScopedRule: 'Use counter-flow whenever balanced effectiveness >= 1/2 or outlet temperature crossover (T_c,out > T_h,out) is required.',
          missingInvariant: 'Antiparallel boundary orientation preserving positive dT along the full channel',
          winningFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
          bridgeIds: [ASKA_IDS.counterExchanger],
          obstructionId: 'obs.natsci.parallel-flow-50pct-ceiling',
        })
      : undefined,
})

export interface LameFractureSubmission {
  readonly lameBoreHoopMpa: string
  readonly trescaMarginMpa: string
  readonly crack20mmFractures: boolean
}

export const PROBE_EXACT_LAME_FRACTURE = defineExactProbe<LameFractureSubmission>({
  id: 'probe.natsci.exact.lame-thick-wall-and-fracture',
  title: 'Lame Bore Tresca Yield (-257/21 MPa) and Sub-Yield Brittle Fracture (288 pi > 900)',
  prompt: 'For bore a = 50 mm, wall t = 5 mm, p = 10 MPa, yield 103 MPa, certify Lame bore hoop stress and Tresca margin; also certify whether a 20 mm half-crack at 100 MPa (Y = 6/5, K_Ic = 30 MPa sqrt(m)) fractures.',
  targetNodeIds: [ASKA_IDS.lameBuckling, ASKA_IDS.griffithParis, ASKA_IDS.tensorEquilibriumFailure],
  lens: LENS.industry,
  complexityTier: 6,
  obstructionIds: ['obs.natsci.thin-wall-hoop-nonconservative', 'obs.natsci.yield-check-misses-brittle-fracture'],
  sampleInput: { lameBoreHoopMpa: '2210/21', trescaMarginMpa: '-257/21', crack20mmFractures: true },
  mustFailControls: [
    { lameBoreHoopMpa: '100', trescaMarginMpa: '3', crack20mmFractures: true },
    { lameBoreHoopMpa: '2210/21', trescaMarginMpa: '-257/21', crack20mmFractures: false },
  ],
  check: (sub) => {
    const v = lameThickWallBoreAudit(50, 5, 10, 103)
    const f = irwinFractureSquaredCheck('6/5', 100, '1/50', 30)
    return (
      Q.of(sub.lameBoreHoopMpa).eq(v.hoopBoreMpa) &&
      Q.of(sub.trescaMarginMpa).eq(v.trescaMarginMpa) &&
      sub.crack20mmFractures === f.fractures
    )
  },
  diagnose: (sub) =>
    Q.of(sub.lameBoreHoopMpa).eq(100)
      ? steelman({
          learnerRuleSummary: 'For R/t >= 10, thin-wall hoop stress p R / t <= sigma_y guarantees no yielding.',
          witnessDesc: 'At a = 50, t = 5, p = 10, p a / t = 100 < 103, yet bore hoop is 2210/21 and radial is -10, giving Tresca 2420/21 > 103.',
          minimalInput: { a: '50', t: '5', p: '10', sigmaY: '103' },
          naivePrediction: '+3 MPa safety margin',
          actualOutcome: '-257/21 MPa Tresca margin (bore yields)',
          validSubRegime: 't/a -> 0 with multiaxial safety margin absorbing the +p radial shear contribution',
          repairedScopedRule: 'Evaluate full 3D Lame principal stresses (sigma_theta = p(b^2+a^2)/(b^2-a^2), sigma_r = -p) at the inner bore.',
          missingInvariant: '3D radial equilibrium and triaxial maximum-shear (sigma_theta - sigma_r) invariant',
          winningFamily: 'T4_SPECTRAL_PSD_SHIFT',
          bridgeIds: [ASKA_IDS.lameBuckling],
          obstructionId: 'obs.natsci.thin-wall-hoop-nonconservative',
        })
      : undefined,
})

export interface VirtualHumanClearanceSubmission {
  readonly icrp89HepaticFlowLh: string
  readonly flowLimitedHepaticClLh: string
  readonly cssAt270MgPerH: string
  readonly runawayAt310MgPerH: boolean
}

export const PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE = defineExactProbe<VirtualHumanClearanceSubmission>({
  id: 'probe.natsci.exact.virtual-human-saturable-clearance',
  title: 'Virtual-Human ICRP-89 Hepatic Perfusion Ceiling & Michaelis-Menten Saturation Runaway',
  prompt: 'Certify ICRP-89 adult male hepatic blood flow (L/h), well-stirred clearance at Q_H = 90, f_u*CL_int = 900, steady-state C_ss at R_inf = 270 mg/h for (V_max = 300 mg/h, K_m = 4 mg/L), and runaway status at 310 mg/h.',
  targetNodeIds: [BIO_IDS.pbpkLinear, BIO_IDS.pbpkSaturableHomeostasis, BIO_IDS.saturationHyperbola],
  lens: LENS.life,
  complexityTier: 6,
  obstructionIds: ['obs.natsci.virtual-human-clearance-saturation-runaway'],
  sampleInput: {
    icrp89HepaticFlowLh: '99.45',
    flowLimitedHepaticClLh: '900/11',
    cssAt270MgPerH: '36',
    runawayAt310MgPerH: true,
  },
  mustFailControls: [
    { icrp89HepaticFlowLh: '99.45', flowLimitedHepaticClLh: '900/11', cssAt270MgPerH: '18/5', runawayAt310MgPerH: false },
    { icrp89HepaticFlowLh: '99.45', flowLimitedHepaticClLh: '900', cssAt270MgPerH: '36', runawayAt310MgPerH: true },
  ],
  check: (sub) => {
    const icrp = icrp89HepaticFlowAudit()
    const hep = wellStirredHepaticClearance(90, 1, 900)
    const d270 = saturableInfusionSteadyState(300, 4, 270)
    const d310 = saturableInfusionSteadyState(300, 4, 310)
    return (
      Q.of(sub.icrp89HepaticFlowLh).eq(icrp.totalHepaticLPerH) &&
      Q.of(sub.flowLimitedHepaticClLh).eq(hep.hepaticClearanceLh) &&
      d270.nonlinearCssMgPerL !== null &&
      Q.of(sub.cssAt270MgPerH).eq(d270.nonlinearCssMgPerL) &&
      sub.runawayAt310MgPerH === d310.runawayDecompensated
    )
  },
  diagnose: (sub) =>
    !sub.runawayAt310MgPerH || Q.of(sub.cssAt270MgPerH).eq('18/5')
      ? steelman({
          learnerRuleSummary: 'Double the drug infusion rate always doubles steady-state plasma concentration (C_ss = R_inf / CL).',
          witnessDesc: 'At V_max = 300, K_m = 4, raising R_inf from 150 to 270 mg/h (1.8x) jumps C_ss 9-fold (4 -> 36 mg/L), and 310 mg/h has no steady state.',
          minimalInput: { vMax: '300', kM: '4', rInf: '270', rRunaway: '310' },
          naivePrediction: 'C_ss = 18/5 mg/L at 270 mg/h and 62/15 mg/L at 310 mg/h',
          actualOutcome: 'C_ss = 36 mg/L at 270 mg/h; unbounded accumulation at 310 mg/h',
          validSubRegime: 'First-order linear PBPK regime C_u << K_m (R_inf << V_max)',
          repairedScopedRule: 'Use matrix-exponential linear PBPK only when C_u << K_m; switch to nonlinear Michaelis-Menten C_ss = K_m R / (V_max - R) near saturation.',
          missingInvariant: 'Finite catalytic capacity ceiling R_elim < V_max',
          winningFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
          bridgeIds: [BIO_IDS.pbpkSaturableHomeostasis],
          obstructionId: 'obs.natsci.virtual-human-clearance-saturation-runaway',
        })
      : undefined,
})

// ---------------------------------------------------------------------------
// 2. Sampled Probes (SplitMix64 + Held-Out Split + Matched Nulls + Replay Seeds)
// ---------------------------------------------------------------------------

interface EnzymeRatePoint {
  readonly substrateMm: number
  readonly observedRate: number
}

export interface EnzymeModelSubmission {
  readonly modelKind: 'michaelis_menten' | 'unbounded_linear'
}

export const PROBE_SAMPLED_MICHAELIS_MENTEN = defineSampledProbe<
  EnzymeModelSubmission,
  EnzymeRatePoint,
  { readonly vMaxHat: number; readonly kMHat: number; readonly slopeHat: number }
>({
  id: 'probe.natsci.sampled.michaelis-menten-saturation',
  title: 'Held-Out Michaelis-Menten Saturation Fit vs Matched Permutation & Uncoupled Nulls',
  prompt: 'Select the kinetic rate law that generalizes on held-out saturating enzyme velocity measurements ([S] in [0.5, 40] mM) against permutation and uncoupled-twin nulls.',
  targetNodeIds: [BIO_IDS.michaelisFlux, BIO_IDS.saturationHyperbola],
  lens: LENS.life,
  complexityTier: 4,
  seed: 0x6e617431n,
  replaySeeds: [0x6e617432n, 0x6e617433n],
  sampleInput: { modelKind: 'michaelis_menten' },
  obstructionIds: ['obs.natsci.virtual-human-clearance-saturation-runaway'],
  buildClaim: (sub) => ({
    sampleSize: 72,
    heldOutFraction: '1/3',
    sample: (rng: SplitMix64, n: number): EnzymeRatePoint[] => {
      const pts: EnzymeRatePoint[] = []
      for (let i = 0; i < n; i++) {
        const s = 0.5 + 39.5 * rng.nextFloat()
        const clean = (100 * s) / (4 + s)
        pts.push({ substrateMm: s, observedRate: clean + 2.0 * rng.nextNormal() })
      }
      return pts
    },
    fit: (train) => {
      // Fit MM via Lineweaver-style weighted grid search on train split only (never touches heldOut!)
      let bestVm = 80
      let bestKm = 2
      let bestErr = Number.POSITIVE_INFINITY
      for (let vm = 70; vm <= 130; vm += 5) {
        for (let km = 1; km <= 10; km += 0.5) {
          let err = 0
          for (const p of train) {
            const d = p.observedRate - (vm * p.substrateMm) / (km + p.substrateMm)
            err += d * d
          }
          if (err < bestErr) {
            bestErr = err
            bestVm = vm
            bestKm = km
          }
        }
      }
      // Best origin-anchored first-order slope fit on low-[S] subset ([S] < 4), mimicking naive linear extrapolation!
      let num = 0
      let den = 0
      for (const p of train) {
        if (p.substrateMm < 5) {
          num += p.substrateMm * p.observedRate
          den += p.substrateMm * p.substrateMm
        }
      }
      const slopeHat = den > 0 ? num / den : 10
      return { vMaxHat: bestVm, kMHat: bestKm, slopeHat }
    },
    statistic: (heldOut, m) => {
      const mean = heldOut.reduce((a, p) => a + p.observedRate, 0) / heldOut.length
      let ssTot = 0
      let ssRes = 0
      for (const p of heldOut) {
        const pred =
          sub.modelKind === 'michaelis_menten'
            ? (m.vMaxHat * p.substrateMm) / (m.kMHat + p.substrateMm)
            : m.slopeHat * p.substrateMm
        ssTot += (p.observedRate - mean) ** 2
        ssRes += (p.observedRate - pred) ** 2
      }
      return ssTot > 0 ? 1 - ssRes / ssTot : 0
    },
    nulls: [
      permutationNull<EnzymeRatePoint, number>(
        'shuffle_rate',
        (p) => p.observedRate,
        (p, v) => ({ ...p, observedRate: v }),
      ),
      uncoupledTwinNull<EnzymeRatePoint>('independent_noise_twin', (rng, n) => {
        const out: EnzymeRatePoint[] = []
        for (let i = 0; i < n; i++) {
          out.push({ substrateMm: 0.5 + 39.5 * rng.nextFloat(), observedRate: 75 + 15 * rng.nextNormal() })
        }
        return out
      }),
    ],
    nullDraws: 40,
    alpha: '1/20',
    minMargin: 0.5,
  }),
  diagnose: (sub) =>
    sub.modelKind === 'unbounded_linear'
      ? steelman({
          learnerRuleSummary: 'Extrapolate initial low-substrate slope v = (V_max / K_m) [S] across all concentrations.',
          witnessDesc: 'Initial slope ~ 16 mM^-1 predicts v > 500 at [S] = 35 mM while saturated active sites cap velocity below V_max = 100.',
          minimalInput: { substrateMm: 35 },
          naivePrediction: 'v > 500',
          actualOutcome: 'v ~ 89.7 < 100',
          validSubRegime: 'Dilute substrate regime [S] << K_m',
          repairedScopedRule: 'Replace unbounded first-order slope with saturating homographic rate v = V_max [S] / (K_m + [S]).',
          missingInvariant: 'Conservation of total enzyme sites [E]_free + [ES] = [E]_total',
          winningFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
          bridgeIds: [BIO_IDS.michaelisFlux],
          obstructionId: 'obs.natsci.virtual-human-clearance-saturation-runaway',
        })
      : undefined,
})

interface GrainYieldPoint {
  readonly diameterUm: number
  readonly yieldMpa: number
}

export interface HallPetchHypothesisSubmission {
  readonly exponentHypothesis: 'minus_half' | 'plus_one'
}

export const PROBE_SAMPLED_HALL_PETCH = defineSampledProbe<
  HallPetchHypothesisSubmission,
  GrainYieldPoint,
  { readonly intercept: number; readonly slope: number }
>({
  id: 'probe.natsci.sampled.hall-petch-grain-scaling',
  title: 'Held-Out Hall-Petch d^(-1/2) Dislocation Pile-Up Scaling vs Matched Nulls',
  prompt: 'Identify the grain-diameter scaling exponent governing polycrystalline yield strength across 1..100 um on held-out specimens.',
  targetNodeIds: [CHEM_IDS.scheilHallPetch],
  lens: LENS.chemistry,
  complexityTier: 5,
  seed: 0x48503031n,
  replaySeeds: [0x48503032n, 0x48503033n],
  sampleInput: { exponentHypothesis: 'minus_half' },
  buildClaim: (sub) => {
    const feature = (d: number): number => (sub.exponentHypothesis === 'minus_half' ? 1 / Math.sqrt(d) : d)
    return {
      sampleSize: 66,
      heldOutFraction: '1/3',
      sample: (rng, n) => {
        const pts: GrainYieldPoint[] = []
        for (let i = 0; i < n; i++) {
          const d = 1 + 99 * rng.nextFloat()
          pts.push({ diameterUm: d, yieldMpa: 70 + 240 / Math.sqrt(d) + 4 * rng.nextNormal() })
        }
        return pts
      },
      fit: (train) => {
        const xs = train.map((p) => feature(p.diameterUm))
        const ys = train.map((p) => p.yieldMpa)
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length
        const my = ys.reduce((a, b) => a + b, 0) / ys.length
        let cov = 0
        let vx = 0
        for (let i = 0; i < xs.length; i++) {
          cov += (xs[i] - mx) * (ys[i] - my)
          vx += (xs[i] - mx) ** 2
        }
        const slope = vx > 0 ? Math.max(0, cov / vx) : 0
        return { intercept: my - slope * mx, slope }
      },
      statistic: (heldOut, m) => {
        const my = heldOut.reduce((a, p) => a + p.yieldMpa, 0) / heldOut.length
        let ssTot = 0
        let ssRes = 0
        for (const p of heldOut) {
          const pred = m.intercept + m.slope * feature(p.diameterUm)
          ssTot += (p.yieldMpa - my) ** 2
          ssRes += (p.yieldMpa - pred) ** 2
        }
        return ssTot > 0 ? 1 - ssRes / ssTot : 0
      },
      nulls: [
        permutationNull<GrainYieldPoint, number>(
          'shuffle_yield',
          (p) => p.yieldMpa,
          (p, y) => ({ ...p, yieldMpa: y }),
        ),
        uncoupledTwinNull<GrainYieldPoint>('uncoupled_grain_twin', (rng, n) => {
          const out: GrainYieldPoint[] = []
          for (let i = 0; i < n; i++) {
            out.push({ diameterUm: 1 + 99 * rng.nextFloat(), yieldMpa: 130 + 35 * rng.nextNormal() })
          }
          return out
        }),
      ],
      nullDraws: 40,
      alpha: '1/20',
      minMargin: 0.6,
    }
  },
  diagnose: (sub) =>
    sub.exponentHypothesis === 'plus_one'
      ? steelman({
          learnerRuleSummary: 'Larger grains strengthen metal linearly with grain diameter (+d).',
          witnessDesc: 'Across 1..100 um, coarsening grains lowers grain-boundary barrier density and drops yield strength as d^(-1/2).',
          minimalInput: { coarseUm: 64, fineUm: 4 },
          naivePrediction: '64 um grain stronger than 4 um grain',
          actualOutcome: '4 um grain adds 4x larger boundary strengthening than 64 um grain',
          validSubRegime: 'Nanocrystalline inverse Hall-Petch regime below ~15 nm where grain-boundary sliding dominates',
          repairedScopedRule: 'Scale dislocation pile-up yield increment as k_HP d^(-1/2) for micron/sub-micron grains above the ~15 nm sliding crossover.',
          missingInvariant: 'Stress-concentration pile-up length bounded by grain diameter d',
          winningFamily: 'T3_METRIC_CHART',
          bridgeIds: [CHEM_IDS.scheilHallPetch],
          obstructionId: 'obs.natsci.scheil-non-equilibrium-coring',
        })
      : undefined,
})

// ---------------------------------------------------------------------------
// 3. Anchor Probes (Zero-Tolerance Reference Trajectory Parity)
// ---------------------------------------------------------------------------

export interface WindkesselStepperSubmission {
  readonly retentionAlpha: string
}

export const PROBE_ANCHOR_WINDKESSEL = defineAnchorProbe<WindkesselStepperSubmission, Q>({
  id: 'probe.natsci.anchor.windkessel-diastolic-stepper',
  title: 'Virtual-Human Windkessel Arterial Pressure Stepper Parity',
  prompt: 'Supply the exact diastolic retention factor alpha matching the reference aortic Windkessel relaxation trajectory (P0 = 120, P_v = 10, R*Q = 70) over 8 beats.',
  targetNodeIds: [BIO_IDS.windkesselVascular, ASKA_IDS.viscoelasticRelaxation],
  lens: LENS.life,
  complexityTier: 5,
  sampleInput: { retentionAlpha: '3/4' },
  buildAnchor: (sub) => {
    const alpha = Q.of(sub.retentionAlpha)
    return {
      initial: q(120),
      steps: 8,
      reference: (p) => windkesselDiscreteStep(p, 10, '3/4', 7, 10),
      predicted: (p) => windkesselDiscreteStep(p, 10, alpha, 7, 10),
      distance: (a, b) => a.sub(b).abs(),
      tolerance: Q.ZERO,
    }
  },
})

export interface WaveguideOrbitAnchorSubmission {
  readonly stepMatrix: readonly [string, string, string, string]
}

export const PROBE_ANCHOR_SYMPLECTIC_WAVEGUIDE = defineAnchorProbe<WaveguideOrbitAnchorSubmission, OpticalRayState>({
  id: 'probe.natsci.anchor.abcd-periodic-waveguide',
  title: 'ABCD Periodic Thin-Lens Waveguide 10-Cell Trajectory Anchor',
  prompt: 'Supply the exact 2x2 unimodular cell matrix [A, B, C, D] for thin lens f = 4 followed by drift d = 1 so ray states match the reference waveguide across 10 cells with zero rational deviation.',
  targetNodeIds: [OPTICS_IDS.abcd, OPTICS_IDS.unimodularTransfer],
  lens: LENS.industry,
  complexityTier: 4,
  sampleInput: { stepMatrix: ['3/4', '1', '-1/4', '1'] },
  buildAnchor: (sub) => {
    const [a, b, c, d] = sub.stepMatrix.map((v) => Q.of(v))
    return {
      initial: { heightY: q(2), reducedAngleU: q(-1, 2) },
      steps: 10,
      reference: (s) => ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR.phiA(s),
      predicted: (s) => ({
        heightY: a.mul(s.heightY).add(b.mul(s.reducedAngleU)),
        reducedAngleU: c.mul(s.heightY).add(d.mul(s.reducedAngleU)),
      }),
      distance: (x, y) => x.heightY.sub(y.heightY).abs().add(x.reducedAngleU.sub(y.reducedAngleU).abs()),
      tolerance: Q.ZERO,
    }
  },
})

// ---------------------------------------------------------------------------
// 4. Cross-Lens Transfer Probes (Internal NatSci + Cross-Canon ML)
// ---------------------------------------------------------------------------

export const PROBE_TRANSFER_ABCD_TO_OSCILLATOR = defineTransferProbe({
  id: 'probe.natsci.transfer.abcd-to-symplectic-oscillator',
  title: 'Transfer ABCD Photonic Waveguide Cell -> Symplectic Mechanical Oscillator',
  prompt: 'Map optical ray (y = 2, u = -1/2) into canonical oscillator state (q, p) and predict its exact state after one symplectic kick-drift step.',
  targetNodeIds: [OPTICS_IDS.abcd, PHYSICS_IDS.symplecticOscillator, OPTICS_IDS.unimodularTransfer],
  lens: LENS.industry,
  targetLens: LENS.physics,
  complexityTier: 4,
  isomorphism: ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR,
  sampleInput: { positionQ: '1', momentumP: '-4' },
  mustFailControls: [
    { positionQ: '1', momentumP: '-1' },
    { positionQ: '2', momentumP: '-2' },
  ],
  checkTransfer: (sub, iso) => {
    const expected = iso.phiB(iso.mapForward({ heightY: q(2), reducedAngleU: q(-1, 2) }))
    return iso.equalsB({ positionQ: Q.of(sub.positionQ), momentumP: Q.of(sub.momentumP) }, expected)
  },
})

export const PROBE_TRANSFER_COUNTERFLOW_TO_RENAL = defineTransferProbe({
  id: 'probe.natsci.transfer.counterflow-heat-to-renal-vascular',
  title: 'Transfer Counter-Flow Heat Exchanger -> Virtual-Human Renal Counter-Current Exchange',
  prompt: 'Map industrial counter-flow temperatures (T_h = 400 K, T_c = 1100/3 K) into renal counter-current concentrations and advance 4 half-NTU steps (N = 2) to certify the outgoing descending/ascending concentrations.',
  targetNodeIds: [ASKA_IDS.counterExchanger, BIO_IDS.renalCounterCurrent, ASKA_IDS.counterflowExchange],
  lens: LENS.industry,
  targetLens: LENS.life,
  complexityTier: 5,
  isomorphism: ISO_COUNTERFLOW_HEAT_TO_VASCULAR,
  sampleInput: { descendingConcMm: '362/3', ascendingConcMm: '54' },
  mustFailControls: [
    { descendingConcMm: '154', ascendingConcMm: '154' },
    { descendingConcMm: '254', ascendingConcMm: '54' },
  ],
  checkTransfer: (sub, iso) => {
    let cur = iso.mapForward({ hotTempK: q(400), coldTempK: q(1100, 3) })
    for (let k = 0; k < 4; k++) cur = iso.phiB(cur)
    return iso.equalsB(
      { descendingConcMm: Q.of(sub.descendingConcMm), ascendingConcMm: Q.of(sub.ascendingConcMm) },
      cur,
    )
  },
})

export const PROBE_TRANSFER_POLYMER_TO_WINDKESSEL = defineTransferProbe({
  id: 'probe.natsci.transfer.polymer-viscoelastic-to-windkessel',
  title: 'Transfer Zener Polymer Stress Relaxation -> Arterial Windkessel Diastolic Decay',
  prompt: 'Map polymer state (sigma = 2 MPa, sigma_inf = 1 MPa) into arterial Windkessel pressure and predict pressure after 2 diastolic ticks (retention 3/4).',
  targetNodeIds: [ASKA_IDS.polymerZener, BIO_IDS.windkesselVascular, ASKA_IDS.viscoelasticRelaxation],
  lens: LENS.industry,
  targetLens: LENS.life,
  complexityTier: 5,
  isomorphism: ISO_VISCOELASTIC_TO_WINDKESSEL,
  sampleInput: { arterialMmHg: '410/4', steadyTargetMmHg: '80' },
  mustFailControls: [
    { arterialMmHg: '120', steadyTargetMmHg: '80' },
    { arterialMmHg: '80', steadyTargetMmHg: '80' },
  ],
  checkTransfer: (sub, iso) => {
    const s2 = iso.phiB(iso.phiB(iso.mapForward({ stressMpa: q(2), equilibriumStressMpa: q(1) })))
    return iso.equalsB({ arterialMmHg: Q.of(sub.arterialMmHg), steadyTargetMmHg: Q.of(sub.steadyTargetMmHg) }, s2)
  },
})

export const PROBE_TRANSFER_LEVER_TO_STEELYARD = defineTransferProbe({
  id: 'probe.natsci.transfer.eutectic-lever-to-steelyard',
  title: 'Transfer Al-7%Si Eutectic Lever Rule -> Bayt al-Hikma Mechanical Steelyard',
  prompt: 'Map the Al-7%Si tie line (1.65% to 12.6% Si) onto a Bayt al-Hikma steelyard beam and predict the beta-counterpoise weight share after one 1:1 eutectic enrichment step.',
  targetNodeIds: [CHEM_IDS.eutecticLever, OPTICS_IDS.steelyard, CHEM_IDS.barycentricLever],
  lens: LENS.chemistry,
  targetLens: LENS.history,
  complexityTier: 4,
  isomorphism: ISO_EUTECTIC_LEVER_TO_STEELYARD,
  sampleInput: { leftAnchor: '33/20', beamSpan: '219/20', betaWeightShare: '163/219' },
  mustFailControls: [
    { leftAnchor: '33/20', beamSpan: '219/20', betaWeightShare: '107/219' },
    { leftAnchor: '33/20', beamSpan: '219/20', betaWeightShare: '1/2' },
  ],
  checkTransfer: (sub, iso) => {
    const next = iso.phiB(iso.mapForward({ cAlpha: q('1.65'), cBeta: q('12.6'), cOverall: q(7) }))
    return iso.equalsB(
      {
        leftAnchor: Q.of(sub.leftAnchor),
        beamSpan: Q.of(sub.beamSpan),
        betaWeightShare: Q.of(sub.betaWeightShare),
      },
      next,
    )
  },
})

export const PROBE_TRANSFER_EVANS_TO_MEMBRANE = defineTransferProbe({
  id: 'probe.natsci.transfer.evans-corrosion-to-membrane-chord',
  title: 'Transfer Galvanic Evans Mixed Potential -> Cellular Chord-Conductance Resting Voltage',
  prompt: 'Map electrochemical cell (E_a = -450 mV, E_c = +300 mV, G_a = 2 mS, G_c = 1/2 mS) to a K+/Na+ membrane circuit and predict resting V_m after doubling Na+ conductance.',
  targetNodeIds: [CHEM_IDS.corrosionEvans, BIO_IDS.nernstGhk, CHEM_IDS.mixedPotentialBalance],
  lens: LENS.chemistry,
  targetLens: LENS.life,
  complexityTier: 5,
  isomorphism: ISO_EVANS_MIXED_TO_MEMBRANE_CHORD,
  sampleInput: { restingVoltageMv: '-40', gSodiumNs: '10' },
  mustFailControls: [
    { restingVoltageMv: '-60', gSodiumNs: '5' },
    { restingVoltageMv: '0', gSodiumNs: '10' },
  ],
  checkTransfer: (sub, iso) => {
    const start = {
      eAnodeMv: q(-450),
      eCathodeMv: q(300),
      gAnodeMs: q(2),
      gCathodeMs: q(1, 2),
      mixedPotentialMv: q(-300),
    }
    const next = iso.phiB(iso.mapForward(start))
    return Q.of(sub.restingVoltageMv).eq(next.restingVoltageMv) && Q.of(sub.gSodiumNs).eq(next.gSodiumNs)
  },
})

// Cross-Canon ML transfer probes (registered when merged with @canon)
export const PROBE_TRANSFER_ABCD_TO_HEAVY_BALL = defineTransferProbe({
  id: 'probe.natsci.transfer.abcd-to-heavy-ball',
  title: 'Transfer ABCD Photonic Ray Cell -> Heavy-Ball Momentum Mode Step',
  prompt: 'Map optical ray (y = 1, u = 0) into Heavy-Ball mode state (x, v) at lossless beta = 1, eta*lambda = 1/4 and predict (x_1, v_1).',
  targetNodeIds: [OPTICS_IDS.abcd, CANON_ML_PORTALS.heavyBall, CANON_REFS.symplectic],
  lens: LENS.industry,
  targetLens: LENS.ml,
  complexityTier: 5,
  isomorphism: ISO_ABCD_TO_HEAVY_BALL,
  sampleInput: { iterateX: '3/2', velocityV: '-1/2' },
  mustFailControls: [{ iterateX: '2', velocityV: '0' }],
  checkTransfer: (sub, iso) => {
    const next = iso.phiB(iso.mapForward({ heightY: q(1), reducedAngleU: q(0) }))
    return iso.equalsB({ iterateX: Q.of(sub.iterateX), velocityV: Q.of(sub.velocityV) }, next)
  },
})

export const PROBE_TRANSFER_WINDKESSEL_TO_EMA = defineTransferProbe({
  id: 'probe.natsci.transfer.windkessel-to-ema',
  title: 'Transfer Arterial Windkessel Decay -> Adam/EMA First-Moment Update',
  prompt: 'Map arterial pulse state (120 mmHg -> 80 mmHg target) to EMA moment space and predict moment after 1 step at beta = 3/4.',
  targetNodeIds: [BIO_IDS.windkesselVascular, CANON_ML_PORTALS.emaMoment, CANON_REFS.exponentialRelaxation],
  lens: LENS.life,
  targetLens: LENS.ml,
  complexityTier: 5,
  isomorphism: ISO_WINDKESSEL_TO_EMA,
  sampleInput: { moment: '3/2', signal: '0' },
  mustFailControls: [{ moment: '2', signal: '0' }],
  checkTransfer: (sub, iso) => {
    const next = iso.phiB(iso.mapForward({ arterialMmHg: q(120), steadyTargetMmHg: q(80) }))
    return iso.equalsB({ moment: Q.of(sub.moment), signal: Q.of(sub.signal) }, next)
  },
})

export const PROBE_TRANSFER_LEVER_TO_MIXUP = defineTransferProbe({
  id: 'probe.natsci.transfer.eutectic-lever-to-mixup',
  title: 'Transfer Al-7%Si Eutectic Lever Rule -> Barycentric Mixup Label Interpolation',
  prompt: 'Map Al-7%Si tie line (1.65%..12.6% Si) into Mixup interpolation weight lambda_B and advance one midpoint beta-mix step.',
  targetNodeIds: [CHEM_IDS.eutecticLever, CANON_ML_PORTALS.mixupBarycentric, CANON_REFS.convexCombination],
  lens: LENS.chemistry,
  targetLens: LENS.ml,
  complexityTier: 5,
  isomorphism: ISO_EUTECTIC_LEVER_TO_MIXUP,
  sampleInput: { labelA: '33/20', labelB: '63/5', lambdaB: '163/219' },
  mustFailControls: [{ labelA: '33/20', labelB: '63/5', lambdaB: '107/219' }],
  checkTransfer: (sub, iso) => {
    const next = iso.phiB(iso.mapForward({ cAlpha: q('1.65'), cBeta: q('12.6'), cOverall: q(7) }))
    return iso.equalsB({ labelA: Q.of(sub.labelA), labelB: Q.of(sub.labelB), lambdaB: Q.of(sub.lambdaB) }, next)
  },
})

export const NATSCI_INTERNAL_PROBES: readonly ProbeSpec[] = [
  eraseProbe(PROBE_EXACT_IBN_SAHL_TIR),
  eraseProbe(PROBE_EXACT_MIRROR_ABERRATION),
  eraseProbe(PROBE_EXACT_SYMPLECTIC_ORBIT),
  eraseProbe(PROBE_EXACT_EUTECTIC_SCHEIL),
  eraseProbe(PROBE_EXACT_SINTERING_LPBF),
  eraseProbe(PROBE_EXACT_GALVANIC_CORROSION),
  eraseProbe(PROBE_EXACT_COUNTERFLOW_CEILING),
  eraseProbe(PROBE_EXACT_LAME_FRACTURE),
  eraseProbe(PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE),
  eraseProbe(PROBE_SAMPLED_MICHAELIS_MENTEN),
  eraseProbe(PROBE_SAMPLED_HALL_PETCH),
  eraseProbe(PROBE_ANCHOR_WINDKESSEL),
  eraseProbe(PROBE_ANCHOR_SYMPLECTIC_WAVEGUIDE),
  eraseProbe(PROBE_TRANSFER_ABCD_TO_OSCILLATOR),
  eraseProbe(PROBE_TRANSFER_COUNTERFLOW_TO_RENAL),
  eraseProbe(PROBE_TRANSFER_POLYMER_TO_WINDKESSEL),
  eraseProbe(PROBE_TRANSFER_LEVER_TO_STEELYARD),
  eraseProbe(PROBE_TRANSFER_EVANS_TO_MEMBRANE),
]

export const NATSCI_CANON_TRANSFER_PROBES: readonly ProbeSpec[] = [
  eraseProbe(PROBE_TRANSFER_ABCD_TO_HEAVY_BALL),
  eraseProbe(PROBE_TRANSFER_WINDKESSEL_TO_EMA),
  eraseProbe(PROBE_TRANSFER_LEVER_TO_MIXUP),
]

export const ALL_NATSCI_PROBES: readonly ProbeSpec[] = [
  ...NATSCI_INTERNAL_PROBES,
  ...NATSCI_CANON_TRANSFER_PROBES,
]
