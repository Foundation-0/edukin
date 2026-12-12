/**
 * Aletheia Gate 5 executable cross-domain intertwining maps for the natural
 * sciences and engineering spines:
 *   1. Unimodular 2x2 ABCD optical ray transfer <-> symplectic oscillator step
 *      (and <-> Heavy-Ball momentum step in computational-ml).
 *   2. Counter-flow epsilon-NTU industrial heat exchanger (aska-physical) <->
 *      vascular/renal counter-current mass-transfer exchanger (virtual-human).
 *   3. Viscoelastic Zener/Maxwell polymer stress relaxation (aska-physical) <->
 *      arterial Windkessel compliance dynamics (virtual-human)
 *      (and <-> exponential moving-average memory in computational-ml).
 *   4. Binary eutectic lever-rule phase mass conservation (aska-physical) <->
 *      Bayt al-Hikma mechanical steelyard torque balance
 *      (and <-> convex-combination / barycentric Mixup weights in computational-ml).
 *   5. Electrochemical Kirchhoff / linearized Evans mixed-potential balance <->
 *      cellular Nernst / chord-conductance resting membrane potential (bi0 / virtual-human).
 *
 * Every map here uses exact BigInt rationals (zero floats), supplies an exact
 * inverse bijection, commutes across multi-step horizons inside validRegime,
 * and breaks cleanly on its breakdownWitness outside validRegime.
 */

import { defineIsomorphism, eraseIsomorphism } from '../aletheia/isomorphism'
import type { ConceptEdge, ExecutableIsomorphism } from '../types'
import { ASKA_IDS } from './aska-physical'
import { CANON_REFS, OPTICS_IDS } from './bayt-al-hikma'
import { BIO_IDS } from './bio-virtual-human'
import { isoEdge, LENS, prereq } from './builders'
import { CHEM_IDS } from './chemistry-materials'
import { Q, q } from './kernels'
import { PHYSICS_IDS } from './physics-gravity'

/** Canon-owned computational-ml portal targets locked with @canon (#24). */
export const CANON_ML_PORTALS = {
  heavyBall: 'portal.canon.heavy-ball-momentum',
  emaMoment: 'portal.canon.ema-adam-moment',
  mixupBarycentric: 'portal.canon.mixup-label-interpolation',
} as const

// ---------------------------------------------------------------------------
// 1. ABCD optical ray transfer <-> Symplectic oscillator <-> Heavy-Ball step
// ---------------------------------------------------------------------------

export interface OpticalRayState {
  readonly heightY: Q
  readonly reducedAngleU: Q
}

export interface SymplecticPhaseState {
  readonly positionQ: Q
  readonly momentumP: Q
}

export interface HeavyBallModeState {
  readonly iterateX: Q
  readonly velocityV: Q
}

// Periodic thin-lens waveguide cell (focal length f = 4, free drift d = 1):
// u' = u - y/4, y' = y + 1 * u'  (ABCD matrix [[3/4, 1], [-1/4, 1]], det = 1).
const abcdCellStep = (s: OpticalRayState): OpticalRayState => {
  const uNext = s.reducedAngleU.sub(s.heightY.div(4))
  return { heightY: s.heightY.add(uNext), reducedAngleU: uNext }
}

// Symplectic Euler oscillator step (h = 1/4, omega^2 = 4):
// p' = p - q, q' = q + p'/4  (matrix [[3/4, 1/4], [-1, 1]], det = 1).
const symplecticOscStep = (s: SymplecticPhaseState): SymplecticPhaseState => {
  const pNext = s.momentumP.sub(s.positionQ)
  return { positionQ: s.positionQ.add(pNext.div(4)), momentumP: pNext }
}

export const ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR = defineIsomorphism<OpticalRayState, SymplecticPhaseState>({
  id: 'iso.natsci.abcd-optics-to-symplectic-oscillator',
  title: 'Unimodular 2x2 ABCD Periodic Lens Waveguide <-> Symplectic Mechanical Oscillator Step',
  invariantId: OPTICS_IDS.unimodularTransfer,
  sourceNodeId: OPTICS_IDS.abcd,
  targetNodeId: PHYSICS_IDS.symplecticOscillator,
  sourceLens: LENS.industry,
  targetLens: LENS.physics,
  sourceStateDescription: 'Paraxial ray state (y, u) stepping through thin lens f = 4 followed by free-space drift d = 1.',
  targetStateDescription: 'Canonical oscillator phase state (q, p) under symplectic Euler kick-drift with h = 1/4, omega^2 = 4.',
  validRegime: 'Paraxial optics (sin theta ~ theta) and linear harmonic restoring force with |tr(M)| = 7/4 < 2.',
  oracleClass: 'exact',
  mapForward: (s) => ({ positionQ: s.heightY, momentumP: s.reducedAngleU.mul(4) }),
  mapInverse: (s) => ({ heightY: s.positionQ, reducedAngleU: s.momentumP.div(4) }),
  phiA: abcdCellStep,
  phiB: symplecticOscStep,
  equalsA: (a, b) => a.heightY.eq(b.heightY) && a.reducedAngleU.eq(b.reducedAngleU),
  equalsB: (a, b) => a.positionQ.eq(b.positionQ) && a.momentumP.eq(b.momentumP),
  testStates: [
    { heightY: q(1), reducedAngleU: q(0) },
    { heightY: q(2), reducedAngleU: q(-1, 2) },
    { heightY: q(-3, 2), reducedAngleU: q(3, 4) },
  ],
  breakdownWitness: {
    description: 'Wide-angle spherical aberration adds cubic angular deflection -y^3/16 outside the paraxial regime.',
    violatedAssumption: 'Paraxial small-angle linearity on curved optical surfaces',
    stateA: { heightY: q(2), reducedAngleU: q(1) },
    brokenPhiA: (s) => {
      const uNext = s.reducedAngleU.sub(s.heightY.div(4)).sub(s.heightY.pow(3).div(16))
      return { heightY: s.heightY.add(uNext), reducedAngleU: uNext }
    },
  },
})

export const ISO_ABCD_TO_HEAVY_BALL = defineIsomorphism<OpticalRayState, HeavyBallModeState>({
  id: 'iso.natsci.abcd-optics-to-heavy-ball',
  title: 'Unimodular 2x2 ABCD Ray-Transfer Cell <-> Undamped Heavy-Ball Momentum Mode Step',
  invariantId: CANON_REFS.symplectic,
  sourceNodeId: OPTICS_IDS.abcd,
  targetNodeId: CANON_ML_PORTALS.heavyBall,
  sourceLens: LENS.industry,
  targetLens: LENS.ml,
  sourceStateDescription: 'Paraxial ray state (y, u) through periodic lens guide (f = 4, d = 1) with det = 1.',
  targetStateDescription: 'Quadratic Heavy-Ball mode state (x_k, v_k) at lossless limit beta = 1, eta * lambda = 1/4.',
  validRegime: 'Paraxial linear optics and frictionless quadratic Heavy-Ball momentum (beta = 1, 0 < eta * lambda < 4).',
  oracleClass: 'exact',
  mapForward: (s) => ({ iterateX: s.heightY.mul(2), velocityV: s.reducedAngleU.mul(2) }),
  mapInverse: (s) => ({ heightY: s.iterateX.div(2), reducedAngleU: s.velocityV.div(2) }),
  phiA: abcdCellStep,
  phiB: (s) => {
    const vNext = s.velocityV.sub(s.iterateX.div(4))
    return { iterateX: s.iterateX.add(vNext), velocityV: vNext }
  },
  equalsA: (a, b) => a.heightY.eq(b.heightY) && a.reducedAngleU.eq(b.reducedAngleU),
  equalsB: (a, b) => a.iterateX.eq(b.iterateX) && a.velocityV.eq(b.velocityV),
  testStates: [
    { heightY: q(1), reducedAngleU: q(0) },
    { heightY: q(3, 2), reducedAngleU: q(-1, 4) },
    { heightY: q(-2), reducedAngleU: q(1) },
  ],
  breakdownWitness: {
    description: 'Damped momentum beta = 1/2 contracts phase-space area (det = 1/2 != 1), breaking unimodular optical Lagrange invariance.',
    violatedAssumption: 'Unit determinant / lossless symplectic area preservation (beta = 1)',
    stateA: { heightY: q(2), reducedAngleU: q(1) },
    brokenPhiB: (s) => {
      const vNext = s.velocityV.div(2).sub(s.iterateX.div(4))
      return { iterateX: s.iterateX.add(vNext), velocityV: vNext }
    },
  },
})

// ---------------------------------------------------------------------------
// 2. Counter-flow heat exchanger (aska-physical) <-> Vascular/renal counter-current
// ---------------------------------------------------------------------------

export interface CounterFlowThermalSlice {
  readonly hotTempK: Q
  readonly coldTempK: Q
}

export interface CounterCurrentSoluteSlice {
  readonly descendingConcMm: Q
  readonly ascendingConcMm: Q
}

const DELTA_NTU = q(1, 2)

export const ISO_COUNTERFLOW_HEAT_TO_VASCULAR = defineIsomorphism<CounterFlowThermalSlice, CounterCurrentSoluteSlice>({
  id: 'iso.natsci.counterflow-heat-to-renal-vascular',
  title: 'Balanced Counter-Flow Industrial Heat Exchanger <-> Renal/Gill Counter-Current Mass Transfer',
  invariantId: ASKA_IDS.counterflowExchange,
  sourceNodeId: ASKA_IDS.counterExchanger,
  targetNodeId: BIO_IDS.renalCounterCurrent,
  sourceLens: LENS.industry,
  targetLens: LENS.life,
  sourceStateDescription: 'Hot and cold stream temperatures (T_h, T_c) stepping by dN = 1/2 NTU from hot-inlet/cold-outlet end (4 steps = N=2 cert: 400 -> 1000/3 K, 1100/3 -> 300 K).',
  targetStateDescription: 'Antiparallel descending and ascending capillary concentrations (C_desc, C_asc) stepping by d(PA/Q) = 1/2 transfer unit.',
  validRegime: 'Steady single-pass adiabatic counter-current exchange with balanced capacity/flow rates (C_h = C_c, Q_desc = Q_asc).',
  oracleClass: 'exact',
  mapForward: (s) => ({
    descendingConcMm: s.hotTempK.sub(273).mul(2),
    ascendingConcMm: s.coldTempK.sub(273).mul(2),
  }),
  mapInverse: (s) => ({
    hotTempK: s.descendingConcMm.div(2).add(273),
    coldTempK: s.ascendingConcMm.div(2).add(273),
  }),
  phiA: (s) => {
    const gap = s.hotTempK.sub(s.coldTempK)
    return {
      hotTempK: s.hotTempK.sub(DELTA_NTU.mul(gap)),
      coldTempK: s.coldTempK.sub(DELTA_NTU.mul(gap)),
    }
  },
  phiB: (s) => {
    const gap = s.descendingConcMm.sub(s.ascendingConcMm)
    return {
      descendingConcMm: s.descendingConcMm.sub(DELTA_NTU.mul(gap)),
      ascendingConcMm: s.ascendingConcMm.sub(DELTA_NTU.mul(gap)),
    }
  },
  equalsA: (a, b) => a.hotTempK.eq(b.hotTempK) && a.coldTempK.eq(b.coldTempK),
  equalsB: (a, b) => a.descendingConcMm.eq(b.descendingConcMm) && a.ascendingConcMm.eq(b.ascendingConcMm),
  testStates: [
    // Exact heat-exchanger-ntu-lmtd-certs witness: after 4 steps (N = 2), lands on (1000/3, 300)!
    { hotTempK: q(400), coldTempK: q(1100, 3) },
    { hotTempK: q(360), coldTempK: q(330) },
    { hotTempK: q(350), coldTempK: q(310) },
  ],
  breakdownWitness: {
    description: 'Reversing the cold stream into parallel co-current flow adds +dN*(T_h - T_c) to T_c, collapsing the local driving gap and capping effectiveness at 1/2.',
    violatedAssumption: 'Antiparallel counter-current flow orientation',
    stateA: { hotTempK: q(400), coldTempK: q(300) },
    brokenPhiA: (s) => {
      const gap = s.hotTempK.sub(s.coldTempK)
      return {
        hotTempK: s.hotTempK.sub(DELTA_NTU.mul(gap)),
        coldTempK: s.coldTempK.add(DELTA_NTU.mul(gap)),
      }
    },
  },
})

// ---------------------------------------------------------------------------
// 3. Viscoelastic polymer relaxation <-> Arterial Windkessel <-> EMA memory
// ---------------------------------------------------------------------------

export interface PolymerRelaxationState {
  readonly stressMpa: Q
  readonly equilibriumStressMpa: Q
}

export interface WindkesselPressureState {
  readonly arterialMmHg: Q
  readonly steadyTargetMmHg: Q
}

export interface EmaMemoryState {
  readonly moment: Q
  readonly signal: Q
}

const RELAX_DECAY = q(3, 4)

export const ISO_VISCOELASTIC_TO_WINDKESSEL = defineIsomorphism<PolymerRelaxationState, WindkesselPressureState>({
  id: 'iso.natsci.polymer-viscoelastic-to-windkessel',
  title: 'Zener Polymer Viscoelastic Stress Relaxation <-> Arterial Windkessel Diastolic Compliance',
  invariantId: ASKA_IDS.viscoelasticRelaxation,
  sourceNodeId: ASKA_IDS.polymerZener,
  targetNodeId: BIO_IDS.windkesselVascular,
  sourceLens: LENS.industry,
  targetLens: LENS.life,
  sourceStateDescription: 'Zener elastomer stress sigma relaxing exponentially toward rubbery plateau sigma_inf with per-tick retention 3/4.',
  targetStateDescription: 'Aortic Windkessel pressure P relaxing toward steady peripheral runoff target P_target with RC retention 3/4.',
  validRegime: 'Small-strain linear viscoelasticity and linear aortic compliance C = dV/dP.',
  oracleClass: 'exact',
  mapForward: (s) => ({
    arterialMmHg: s.stressMpa.mul(40).add(40),
    steadyTargetMmHg: s.equilibriumStressMpa.mul(40).add(40),
  }),
  mapInverse: (s) => ({
    stressMpa: s.arterialMmHg.sub(40).div(40),
    equilibriumStressMpa: s.steadyTargetMmHg.sub(40).div(40),
  }),
  phiA: (s) => ({
    stressMpa: s.equilibriumStressMpa.add(RELAX_DECAY.mul(s.stressMpa.sub(s.equilibriumStressMpa))),
    equilibriumStressMpa: s.equilibriumStressMpa,
  }),
  phiB: (s) => ({
    arterialMmHg: s.steadyTargetMmHg.add(RELAX_DECAY.mul(s.arterialMmHg.sub(s.steadyTargetMmHg))),
    steadyTargetMmHg: s.steadyTargetMmHg,
  }),
  equalsA: (a, b) => a.stressMpa.eq(b.stressMpa) && a.equilibriumStressMpa.eq(b.equilibriumStressMpa),
  equalsB: (a, b) => a.arterialMmHg.eq(b.arterialMmHg) && a.steadyTargetMmHg.eq(b.steadyTargetMmHg),
  testStates: [
    { stressMpa: q(2), equilibriumStressMpa: q(1) },
    { stressMpa: q(5, 2), equilibriumStressMpa: q(1, 2) },
    { stressMpa: q(3), equilibriumStressMpa: q(1) },
  ],
  breakdownWitness: {
    description: 'Collagen recruitment in hypertensive arteriosclerosis stiffens aortic compliance quadratically at high pulse pressure.',
    violatedAssumption: 'Pressure-independent linear arterial compliance C',
    stateA: { stressMpa: q(3), equilibriumStressMpa: q(1) },
    brokenPhiB: (s) => {
      const excess = s.arterialMmHg.sub(s.steadyTargetMmHg)
      return {
        arterialMmHg: s.steadyTargetMmHg.add(RELAX_DECAY.mul(excess)).add(excess.pow(2).div(320)),
        steadyTargetMmHg: s.steadyTargetMmHg,
      }
    },
  },
})

export const ISO_WINDKESSEL_TO_EMA = defineIsomorphism<WindkesselPressureState, EmaMemoryState>({
  id: 'iso.natsci.windkessel-to-ema-memory',
  title: 'Arterial Windkessel Compliance Decay <-> Exponential Moving-Average Optimizer Memory',
  invariantId: CANON_REFS.exponentialRelaxation,
  sourceNodeId: BIO_IDS.windkesselVascular,
  targetNodeId: CANON_ML_PORTALS.emaMoment,
  sourceLens: LENS.life,
  targetLens: LENS.ml,
  sourceStateDescription: 'Arterial pressure P_k relaxing toward runoff target P_* under P_{k+1} = (3/4) P_k + (1/4) P_*.',
  targetStateDescription: 'Optimizer first-moment / EMA state m_k tracking stationary gradient signal g under m_{k+1} = beta m_k + (1 - beta) g (beta = 3/4).',
  validRegime: 'Constant vascular RC time constant and stationary unfiltered EMA decay beta = 3/4.',
  oracleClass: 'exact',
  mapForward: (s) => ({
    moment: s.arterialMmHg.sub(80).div(20),
    signal: s.steadyTargetMmHg.sub(80).div(20),
  }),
  mapInverse: (s) => ({
    arterialMmHg: s.moment.mul(20).add(80),
    steadyTargetMmHg: s.signal.mul(20).add(80),
  }),
  phiA: (s) => ({
    arterialMmHg: RELAX_DECAY.mul(s.arterialMmHg).add(Q.ONE.sub(RELAX_DECAY).mul(s.steadyTargetMmHg)),
    steadyTargetMmHg: s.steadyTargetMmHg,
  }),
  phiB: (s) => ({
    moment: RELAX_DECAY.mul(s.moment).add(Q.ONE.sub(RELAX_DECAY).mul(s.signal)),
    signal: s.signal,
  }),
  equalsA: (a, b) => a.arterialMmHg.eq(b.arterialMmHg) && a.steadyTargetMmHg.eq(b.steadyTargetMmHg),
  equalsB: (a, b) => a.moment.eq(b.moment) && a.signal.eq(b.signal),
  testStates: [
    { arterialMmHg: q(120), steadyTargetMmHg: q(80) },
    { arterialMmHg: q(140), steadyTargetMmHg: q(90) },
    { arterialMmHg: q(100), steadyTargetMmHg: q(70) },
  ],
  breakdownWitness: {
    description: 'Aortic valve backflow (regurgitation) / gradient clipping clamps negative excursions asymmetrically.',
    violatedAssumption: 'Linear time-invariant relaxation without valve-leak or clipping saturation',
    stateA: { arterialMmHg: q(160), steadyTargetMmHg: q(80) },
    brokenPhiB: (s) => ({
      moment: Q.min(q(1), RELAX_DECAY.mul(s.moment).add(Q.ONE.sub(RELAX_DECAY).mul(s.signal))),
      signal: s.signal,
    }),
  },
})

// ---------------------------------------------------------------------------
// 4. Eutectic lever rule <-> Bayt al-Hikma steelyard <-> Barycentric Mixup
// ---------------------------------------------------------------------------

export interface EutecticTieLineState {
  readonly cAlpha: Q
  readonly cBeta: Q
  readonly cOverall: Q
}

export interface SteelyardTorqueState {
  readonly leftAnchor: Q
  readonly beamSpan: Q
  readonly betaWeightShare: Q
}

export interface MixupSimplexState {
  readonly labelA: Q
  readonly labelB: Q
  readonly lambdaB: Q
}

export const ISO_EUTECTIC_LEVER_TO_STEELYARD = defineIsomorphism<EutecticTieLineState, SteelyardTorqueState>({
  id: 'iso.natsci.eutectic-lever-to-bayt-steelyard',
  title: 'Binary Eutectic Tie-Line Lever Rule <-> Bayt al-Hikma Mechanical Steelyard Torque Balance',
  invariantId: CHEM_IDS.barycentricLever,
  sourceNodeId: CHEM_IDS.eutecticLever,
  targetNodeId: OPTICS_IDS.steelyard,
  sourceLens: LENS.chemistry,
  targetLens: LENS.history,
  sourceStateDescription: 'Binary alloy tie-line (c_alpha, c_beta, c_0) under 1:1 master-alloy enrichment c_0 -> (c_0 + c_beta)/2 (includes Al-7%Si witness -> 107/219).',
  targetStateDescription: 'Steelyard beam (leftAnchor, beamSpan, betaWeightShare) with zero net torque about fulcrum leftAnchor + beamSpan * betaWeightShare.',
  validRegime: 'Equilibrium two-phase tie-line with c_alpha < c_beta and rigid static steelyard beam.',
  oracleClass: 'exact',
  mapForward: (s) => {
    const span = s.cBeta.sub(s.cAlpha)
    if (span.sign() <= 0) throw new RangeError('ISO_LEVER_NONPOSITIVE_SPAN')
    return {
      leftAnchor: s.cAlpha,
      beamSpan: span,
      betaWeightShare: s.cOverall.sub(s.cAlpha).div(span),
    }
  },
  mapInverse: (s) => ({
    cAlpha: s.leftAnchor,
    cBeta: s.leftAnchor.add(s.beamSpan),
    cOverall: s.leftAnchor.add(s.beamSpan.mul(s.betaWeightShare)),
  }),
  phiA: (s) => ({
    cAlpha: s.cAlpha,
    cBeta: s.cBeta,
    cOverall: s.cOverall.add(s.cBeta).div(2),
  }),
  phiB: (s) => ({
    leftAnchor: s.leftAnchor,
    beamSpan: s.beamSpan,
    betaWeightShare: s.betaWeightShare.add(1).div(2),
  }),
  equalsA: (a, b) => a.cAlpha.eq(b.cAlpha) && a.cBeta.eq(b.cBeta) && a.cOverall.eq(b.cOverall),
  equalsB: (a, b) => a.leftAnchor.eq(b.leftAnchor) && a.beamSpan.eq(b.beamSpan) && a.betaWeightShare.eq(b.betaWeightShare),
  testStates: [
    // Exact Al-7%Si witness from metallurgy-eutectic-lever-ttt-phase-certs: betaWeightShare = 107/219!
    { cAlpha: q('1.65'), cBeta: q('12.6'), cOverall: q(7) },
    { cAlpha: q(2), cBeta: q(14), cOverall: q(5) },
    { cAlpha: q(0), cBeta: q(10), cOverall: q(3) },
  ],
  breakdownWitness: {
    description: 'Fast non-equilibrium Scheil solidification locks solute-poor cores in the solid, leaving excess eutectic liquid above the equilibrium lever fraction.',
    violatedAssumption: 'Complete solid-state diffusion (equilibrium tie-line mass partitioning)',
    stateA: { cAlpha: q(1), cBeta: q(13), cOverall: q(5) },
    brokenPhiA: (s) => ({
      cAlpha: s.cAlpha,
      cBeta: s.cBeta,
      // Scheil coring shifts apparent eutectic demand upward by +1/4 of remaining span
      cOverall: s.cOverall.add(s.cBeta).div(2).add(s.cBeta.sub(s.cOverall).div(4)),
    }),
  },
})

export const ISO_EUTECTIC_LEVER_TO_MIXUP = defineIsomorphism<EutecticTieLineState, MixupSimplexState>({
  id: 'iso.natsci.eutectic-lever-to-mixup-barycentric',
  title: 'Binary Eutectic Lever-Rule Mass Conservation <-> Convex Mixup Barycentric Weights',
  invariantId: CANON_REFS.convexCombination,
  sourceNodeId: CHEM_IDS.eutecticLever,
  targetNodeId: CANON_ML_PORTALS.mixupBarycentric,
  sourceLens: LENS.chemistry,
  targetLens: LENS.ml,
  sourceStateDescription: 'Binary alloy tie-line (c_alpha, c_beta, c_0) under midpoint beta-enrichment c_0 -> (c_0 + c_beta)/2.',
  targetStateDescription: 'Mixup target interpolation y = (1 - lambda) y_A + lambda y_B under midpoint weight update lambda -> (lambda + 1)/2.',
  validRegime: 'Conserved additive scalar targets / solute masses on a 1-simplex tie line (c_alpha < c_beta, 0 <= lambda <= 1).',
  oracleClass: 'exact',
  mapForward: (s) => {
    const span = s.cBeta.sub(s.cAlpha)
    if (span.sign() <= 0) throw new RangeError('ISO_MIXUP_NONPOSITIVE_SPAN')
    return {
      labelA: s.cAlpha,
      labelB: s.cBeta,
      lambdaB: s.cOverall.sub(s.cAlpha).div(span),
    }
  },
  mapInverse: (s) => ({
    cAlpha: s.labelA,
    cBeta: s.labelB,
    cOverall: s.labelA.mul(Q.ONE.sub(s.lambdaB)).add(s.labelB.mul(s.lambdaB)),
  }),
  phiA: (s) => ({
    cAlpha: s.cAlpha,
    cBeta: s.cBeta,
    cOverall: s.cOverall.add(s.cBeta).div(2),
  }),
  phiB: (s) => ({
    labelA: s.labelA,
    labelB: s.labelB,
    lambdaB: s.lambdaB.add(1).div(2),
  }),
  equalsA: (a, b) => a.cAlpha.eq(b.cAlpha) && a.cBeta.eq(b.cBeta) && a.cOverall.eq(b.cOverall),
  equalsB: (a, b) => a.labelA.eq(b.labelA) && a.labelB.eq(b.labelB) && a.lambdaB.eq(b.lambdaB),
  testStates: [
    { cAlpha: q('1.65'), cBeta: q('12.6'), cOverall: q(7) },
    { cAlpha: q(0), cBeta: q(1), cOverall: q(1, 4) },
    { cAlpha: q(10), cBeta: q(30), cOverall: q(15) },
  ],
  breakdownWitness: {
    description: 'Manifold curvature / intermetallic compound precipitation creates a non-additive intermediate phase outside the affine convex hull.',
    violatedAssumption: 'Two-phase affine additivity without intermediate compound formation',
    stateA: { cAlpha: q(0), cBeta: q(10), cOverall: q(4) },
    brokenPhiB: (s) => ({
      labelA: s.labelA,
      labelB: s.labelB,
      lambdaB: s.lambdaB.mul(s.lambdaB),
    }),
  },
})

// ---------------------------------------------------------------------------
// 5. Electrochemical Kirchhoff / Evans mixed potential <-> Cellular membrane V_m
// ---------------------------------------------------------------------------

export interface LinearizedEvansCellState {
  readonly eAnodeMv: Q
  readonly eCathodeMv: Q
  readonly gAnodeMs: Q
  readonly gCathodeMs: Q
  readonly mixedPotentialMv: Q
}

export interface ChordMembraneState {
  readonly ePotassiumMv: Q
  readonly eSodiumMv: Q
  readonly gPotassiumNs: Q
  readonly gSodiumNs: Q
  readonly restingVoltageMv: Q
}

const mixedPot = (e1: Q, e2: Q, g1: Q, g2: Q): Q => g1.mul(e1).add(g2.mul(e2)).div(g1.add(g2))

export const ISO_EVANS_MIXED_TO_MEMBRANE_CHORD = defineIsomorphism<LinearizedEvansCellState, ChordMembraneState>({
  id: 'iso.natsci.evans-mixed-potential-to-membrane-chord',
  title: 'Electrochemical Kirchhoff/Evans Mixed Potential <-> Cellular Chord-Conductance Resting Potential',
  invariantId: CHEM_IDS.mixedPotentialBalance,
  sourceNodeId: CHEM_IDS.corrosionEvans,
  targetNodeId: BIO_IDS.nernstGhk,
  sourceLens: LENS.chemistry,
  targetLens: LENS.life,
  sourceStateDescription: 'Two-reaction galvanic/Evans cell (E_a, E_c, G_a, G_c, E_corr) under 2x cathode-area expansion G_c -> 2 G_c.',
  targetStateDescription: 'Two-channel K+/Na+ membrane circuit (E_K, E_Na, g_K, g_Na, V_m) under 2x Na+-channel opening g_Na -> 2 g_Na.',
  validRegime: 'Ohmic/chord-linearized zero-net-current equilibrium below voltage-gated Na+ action-potential threshold.',
  oracleClass: 'exact',
  mapForward: (s) => {
    const eK = s.eAnodeMv.div(5)
    const eNa = s.eCathodeMv.div(5)
    const gK = s.gAnodeMs.mul(10)
    const gNa = s.gCathodeMs.mul(10)
    return {
      ePotassiumMv: eK,
      eSodiumMv: eNa,
      gPotassiumNs: gK,
      gSodiumNs: gNa,
      restingVoltageMv: s.mixedPotentialMv.div(5),
    }
  },
  mapInverse: (s) => ({
    eAnodeMv: s.ePotassiumMv.mul(5),
    eCathodeMv: s.eSodiumMv.mul(5),
    gAnodeMs: s.gPotassiumNs.div(10),
    gCathodeMs: s.gSodiumNs.div(10),
    mixedPotentialMv: s.restingVoltageMv.mul(5),
  }),
  phiA: (s) => {
    const gCath2 = s.gCathodeMs.mul(2)
    return {
      ...s,
      gCathodeMs: gCath2,
      mixedPotentialMv: mixedPot(s.eAnodeMv, s.eCathodeMv, s.gAnodeMs, gCath2),
    }
  },
  phiB: (s) => {
    const gNa2 = s.gSodiumNs.mul(2)
    return {
      ...s,
      gSodiumNs: gNa2,
      restingVoltageMv: mixedPot(s.ePotassiumMv, s.eSodiumMv, s.gPotassiumNs, gNa2),
    }
  },
  equalsA: (a, b) =>
    a.eAnodeMv.eq(b.eAnodeMv) &&
    a.eCathodeMv.eq(b.eCathodeMv) &&
    a.gAnodeMs.eq(b.gAnodeMs) &&
    a.gCathodeMs.eq(b.gCathodeMs) &&
    a.mixedPotentialMv.eq(b.mixedPotentialMv),
  equalsB: (a, b) =>
    a.ePotassiumMv.eq(b.ePotassiumMv) &&
    a.eSodiumMv.eq(b.eSodiumMv) &&
    a.gPotassiumNs.eq(b.gPotassiumNs) &&
    a.gSodiumNs.eq(b.gSodiumNs) &&
    a.restingVoltageMv.eq(b.restingVoltageMv),
  testStates: [
    { eAnodeMv: q(-450), eCathodeMv: q(300), gAnodeMs: q(2), gCathodeMs: q(1, 10), mixedPotentialMv: mixedPot(q(-450), q(300), q(2), q(1, 10)) },
    { eAnodeMv: q(-400), eCathodeMv: q(250), gAnodeMs: q(4), gCathodeMs: q(1, 2), mixedPotentialMv: mixedPot(q(-400), q(250), q(4), q(1, 2)) },
    { eAnodeMv: q(-500), eCathodeMv: q(200), gAnodeMs: q(5), gCathodeMs: q(1), mixedPotentialMv: mixedPot(q(-500), q(200), q(5), q(1)) },
  ],
  breakdownWitness: {
    description: 'Crossing Hodgkin-Huxley threshold (-55 mV) triggers regenerative voltage-gated Na+ opening (20x surge) instead of passive 2x scaling.',
    violatedAssumption: 'Voltage-independent passive chord conductances',
    stateA: { eAnodeMv: q(-450), eCathodeMv: q(300), gAnodeMs: q(1), gCathodeMs: q(1), mixedPotentialMv: q(-75) },
    brokenPhiB: (s) => {
      const gNaSpike = s.gSodiumNs.mul(20)
      return {
        ...s,
        gSodiumNs: gNaSpike,
        restingVoltageMv: mixedPot(s.ePotassiumMv, s.eSodiumMv, s.gPotassiumNs, gNaSpike),
      }
    },
  },
})

// ---------------------------------------------------------------------------
// Exported collections and IsomorphismEdges
// ---------------------------------------------------------------------------

/** Self-contained NatSci isomorphisms (endpoints all live inside NATSCI_BUNDLE). */
export const NATSCI_INTERNAL_ISOMORPHISMS: readonly ExecutableIsomorphism[] = [
  eraseIsomorphism(ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR),
  eraseIsomorphism(ISO_COUNTERFLOW_HEAT_TO_VASCULAR),
  eraseIsomorphism(ISO_VISCOELASTIC_TO_WINDKESSEL),
  eraseIsomorphism(ISO_EUTECTIC_LEVER_TO_STEELYARD),
  eraseIsomorphism(ISO_EVANS_MIXED_TO_MEMBRANE_CHORD),
]

/** Cross-spine NatSci <-> Canon ML isomorphisms (endpoints target CANON_ML_PORTALS & CANON_REFS). */
export const NATSCI_CANON_ISOMORPHISMS: readonly ExecutableIsomorphism[] = [
  eraseIsomorphism(ISO_ABCD_TO_HEAVY_BALL),
  eraseIsomorphism(ISO_WINDKESSEL_TO_EMA),
  eraseIsomorphism(ISO_EUTECTIC_LEVER_TO_MIXUP),
]

export const ALL_NATSCI_ISOMORPHISMS: readonly ExecutableIsomorphism[] = [
  ...NATSCI_INTERNAL_ISOMORPHISMS,
  ...NATSCI_CANON_ISOMORPHISMS,
]

export const NATSCI_INTERNAL_ISOMORPHISM_EDGES: readonly ConceptEdge[] = [
  isoEdge(
    OPTICS_IDS.abcd,
    PHYSICS_IDS.symplecticOscillator,
    ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR.id,
    ISO_ABCD_TO_SYMPLECTIC_OSCILLATOR.validRegime,
  ),
  isoEdge(
    ASKA_IDS.counterExchanger,
    BIO_IDS.renalCounterCurrent,
    ISO_COUNTERFLOW_HEAT_TO_VASCULAR.id,
    ISO_COUNTERFLOW_HEAT_TO_VASCULAR.validRegime,
  ),
  isoEdge(
    ASKA_IDS.polymerZener,
    BIO_IDS.windkesselVascular,
    ISO_VISCOELASTIC_TO_WINDKESSEL.id,
    ISO_VISCOELASTIC_TO_WINDKESSEL.validRegime,
  ),
  isoEdge(
    CHEM_IDS.eutecticLever,
    OPTICS_IDS.steelyard,
    ISO_EUTECTIC_LEVER_TO_STEELYARD.id,
    ISO_EUTECTIC_LEVER_TO_STEELYARD.validRegime,
  ),
  isoEdge(
    CHEM_IDS.corrosionEvans,
    BIO_IDS.nernstGhk,
    ISO_EVANS_MIXED_TO_MEMBRANE_CHORD.id,
    ISO_EVANS_MIXED_TO_MEMBRANE_CHORD.validRegime,
  ),
]

/** Cross-module edges linking NatSci nodes directly to @canon's locked invariants & ML portals. */
export const NATSCI_CANON_BRIDGE_EDGES: readonly ConceptEdge[] = [
  isoEdge(OPTICS_IDS.abcd, CANON_ML_PORTALS.heavyBall, ISO_ABCD_TO_HEAVY_BALL.id, ISO_ABCD_TO_HEAVY_BALL.validRegime),
  isoEdge(BIO_IDS.windkesselVascular, CANON_ML_PORTALS.emaMoment, ISO_WINDKESSEL_TO_EMA.id, ISO_WINDKESSEL_TO_EMA.validRegime),
  isoEdge(CHEM_IDS.eutecticLever, CANON_ML_PORTALS.mixupBarycentric, ISO_EUTECTIC_LEVER_TO_MIXUP.id, ISO_EUTECTIC_LEVER_TO_MIXUP.validRegime),
  prereq(CANON_REFS.symplectic, OPTICS_IDS.unimodularTransfer, 'Unimodular 2x2 step invariant shared by ABCD optics, symplectic Euler and Heavy-Ball', 0.5),
  prereq(CANON_REFS.exponentialRelaxation, ASKA_IDS.viscoelasticRelaxation, 'First-order exponential contraction shared by EMA, Zener solids and Windkessel compliance', 0.5),
  prereq(CANON_REFS.torqueBalance, CHEM_IDS.barycentricLever, 'Zero-moment fulcrum balance is equivalent to tie-line mass conservation', 0.5),
  prereq(CANON_REFS.convexCombination, CHEM_IDS.barycentricLever, '1-simplex barycentric weights unify phase fractions, steelyard arms and Mixup', 0.5),
  prereq(CANON_REFS.laplacian, CHEM_IDS.mixedPotentialBalance, 'Zero-net-current node equilibrium is a grounded Graph-Laplacian harmonic solve', 0.5),
  prereq(CANON_REFS.schur, BIO_IDS.windkesselVascular, 'Kron / Schur complement eliminates interior portal-vein junctions in organ networks', 0.5),
  prereq(CANON_REFS.kkt, OPTICS_IDS.stationaryPath, 'Fermat least-time crossing is convex first-order stationarity', 0.5),
]
