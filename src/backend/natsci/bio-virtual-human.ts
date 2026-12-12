/**
 * Life sciences, biochemistry, cellular bioelectricity and formalized human
 * physiology: from Pip's Leaf Kitchen photosynthesis and Sugar Slows Down in
 * Sunleaf Valley, through osmosis, Michaelis-Menten enzyme saturation,
 * stoichiometric flux balance, Henderson-Hasselbalch acid-base buffering and
 * Nernst / Goldman-Hodgkin-Katz membrane potentials into Foundation-0/bi0 and
 * Foundation-0/virtual-human (ICRP-89 whole-body perfusion networks, well-stirred
 * hepatic PBPK clearance, Windkessel viscoelastic hemodynamics, renal/gill
 * counter-current exchange, and closed-loop homeostatic decompensation).
 */

import { mat, nullspace, schurComplement } from '../aletheia/rational'
import type { BoundaryObstruction, ConceptEdge, DomainPortal, InvariantNode } from '../types'
import { ASKA_IDS } from './aska-physical'
import { CHEM_IDS } from './chemistry-materials'
import { LENS, NATSCI_SPINES, invariant, obstructs, portal, prereq, specializes } from './builders'
import {
  Q,
  cert,
  expInterval,
  iAdd,
  iStrictlyAbove,
  iStrictlyBelow,
  lnInterval,
  log10Interval,
  point,
  type CertResult,
  type Interval,
  type QLike,
} from './kernels'
import { iScale } from './kernels'

// ---------------------------------------------------------------------------
// 1. Osmosis, Michaelis-Menten saturation, metabolic FBA & Henderson-Hasselbalch
// ---------------------------------------------------------------------------

/** Van 't Hoff osmotic pressure ratio Pi = i C R T (exact over Q). */
export function vanTHoffOsmoticPressure(vantHoffFactorI: QLike, molarityM: QLike, rtLAtmPerMol: QLike): Q {
  return Q.of(vantHoffFactorI).mul(molarityM).mul(rtLAtmPerMol)
}

export interface MichaelisMentenResult {
  readonly rate: Q
  readonly fractionalOccupancy: Q
  readonly linearFirstOrderEstimate: Q
  readonly saturationRatioActualOverLinear: Q
}

/** Exact rational Michaelis-Menten rate v = V_max [S] / (K_m + [S]). */
export function michaelisMenten(vMax: QLike, kM: QLike, substrateS: QLike): MichaelisMentenResult {
  const vm = Q.of(vMax)
  const km = Q.of(kM)
  const s = Q.of(substrateS)
  if (vm.sign() <= 0 || km.sign() <= 0 || s.sign() < 0) throw new RangeError('NATSCI_MM_DOMAIN')
  const occ = s.div(km.add(s))
  const v = vm.mul(occ)
  const lin = vm.div(km).mul(s)
  return {
    rate: v,
    fractionalOccupancy: occ,
    linearFirstOrderEstimate: lin,
    saturationRatioActualOverLinear: s.isZero() ? Q.ONE : v.div(lin),
  }
}

/** Steady-state metabolic flux space { v : S v = 0 } over Q. */
export function steadyStateFluxBasis(stoichiometricMatrix: readonly (readonly QLike[])[]): Q[][] {
  return nullspace(mat(stoichiometricMatrix))
}

/** Exact interval Henderson-Hasselbalch pH = pKa + log10([A-] / [HA]). */
export function hendersonHasselbalchPh(pKa: QLike, conjugateBase: QLike, weakAcid: QLike): Interval {
  const ratio = Q.of(conjugateBase).div(weakAcid)
  return iAdd(point(pKa), log10Interval(ratio))
}

// ---------------------------------------------------------------------------
// 2. Cellular bioelectricity: Nernst, Goldman-Hodgkin-Katz & chord conductance
// ---------------------------------------------------------------------------

/**
 * Exact rational interval Nernst equilibrium potential:
 * E_ion = (R T / (z F)) * ln([ion]_out / [ion]_in).
 * At 37 C (310.15 K), RT/F ~ 26.7 mV (caller supplies thermalVoltageMv = RT/F).
 */
export function nernstPotentialMv(thermalVoltageMv: QLike, valenceZ: number, concOut: QLike, concIn: QLike): Interval {
  if (valenceZ === 0) throw new RangeError('NATSCI_NERNST_ZERO_VALENCE')
  const pref = Q.of(thermalVoltageMv).div(valenceZ)
  return iScale(lnInterval(Q.of(concOut).div(concIn)), pref)
}

/**
 * Goldman-Hodgkin-Katz resting membrane voltage (mV) for K+, Na+, Cl-:
 * V_m = (RT/F) ln((P_K [K]_o + P_Na [Na]_o + P_Cl [Cl]_i) / (P_K [K]_i + P_Na [Na]_i + P_Cl [Cl]_o)).
 */
export function goldmanHodgkinKatzMv(
  thermalVoltageMv: QLike,
  pK: QLike,
  pNa: QLike,
  pCl: QLike,
  kOut: QLike,
  kIn: QLike,
  naOut: QLike,
  naIn: QLike,
  clOut: QLike,
  clIn: QLike,
): { readonly effectiveRatio: Q; readonly voltageMv: Interval } {
  const pk = Q.of(pK)
  const pna = Q.of(pNa)
  const pcl = Q.of(pCl)
  const numer = pk.mul(kOut).add(pna.mul(naOut)).add(pcl.mul(clIn))
  const denom = pk.mul(kIn).add(pna.mul(naIn)).add(pcl.mul(clOut))
  const ratio = numer.div(denom)
  return {
    effectiveRatio: ratio,
    voltageMv: iScale(lnInterval(ratio), thermalVoltageMv),
  }
}

/**
 * Parallel ion-channel chord-conductance resting potential (zero net membrane
 * current sum_k g_k (V_m - E_k) = 0): V_m = (sum_k g_k E_k) / (sum_k g_k).
 */
export function chordConductanceMembraneMv(
  channels: readonly { readonly conductanceNs: QLike; readonly reversalMv: QLike }[],
): { readonly restingMv: Q; readonly totalConductanceNs: Q; readonly channelWeights: readonly Q[] } {
  const gs = channels.map((c) => Q.of(c.conductanceNs))
  const es = channels.map((c) => Q.of(c.reversalMv))
  const gTot = Q.sum(gs)
  if (gTot.sign() <= 0) throw new RangeError('NATSCI_ZERO_MEMBRANE_CONDUCTANCE')
  const weights = gs.map((g) => g.div(gTot))
  const vm = Q.sum(weights.map((w, i) => w.mul(es[i])))
  return { restingMv: vm, totalConductanceNs: gTot, channelWeights: weights }
}

// ---------------------------------------------------------------------------
// 3. Organ-level formalized physiology (Foundation-0/virtual-human):
//    ICRP-89 perfusion, Windkessel hemodynamics, vascular Schur reduction,
//    counter-current exchange, well-stirred vs saturable PBPK, and homeostasis
// ---------------------------------------------------------------------------

/** ICRP Publication 89 reference adult male flow shares from virtual-human/vh/body/physiology.py. */
export const ICRP89_MALE_FLOW_PCT = {
  cardiacOutputLPerMin: '6.5',
  heart: '4',
  brain: '12',
  muscle: '17',
  adipose: '5',
  skin: '5',
  bone: '5',
  kidney: '19',
  liverArterial: '6.5',
  gut: '15',
  spleen: '3',
  pancreas: '1',
  rest: '7.5',
} as const

export function icrp89HepaticFlowAudit(): {
  readonly flowSumPct: Q
  readonly cardiacOutputLPerH: Q
  readonly portalVeinPct: Q
  readonly totalHepaticPct: Q
  readonly totalHepaticLPerH: Q
} {
  const f = ICRP89_MALE_FLOW_PCT
  const parts = [
    f.heart,
    f.brain,
    f.muscle,
    f.adipose,
    f.skin,
    f.bone,
    f.kidney,
    f.liverArterial,
    f.gut,
    f.spleen,
    f.pancreas,
    f.rest,
  ].map((v) => Q.of(v))
  const coLh = Q.of(f.cardiacOutputLPerMin).mul(60)
  const portalPct = Q.of(f.gut).add(f.spleen).add(f.pancreas)
  const hepPct = portalPct.add(f.liverArterial)
  return {
    flowSumPct: Q.sum(parts),
    cardiacOutputLPerH: coLh,
    portalVeinPct: portalPct,
    totalHepaticPct: hepPct,
    totalHepaticLPerH: coLh.mul(hepPct).div(100),
  }
}

/**
 * Discrete 2-element Windkessel arterial pressure step:
 * P_{k+1} - P_v = alpha (P_k - P_v) + (1 - alpha) R Q_in, where alpha in (0, 1)
 * is the diastolic retention factor over one beat/tick; plus continuous diastolic
 * decay interval P_v + (P_sys - P_v) exp(-t / (R C)).
 */
export function windkesselDiscreteStep(
  pressureMmHg: QLike,
  venousMmHg: QLike,
  retentionAlpha: QLike,
  peripheralResistance: QLike,
  inflow: QLike,
): Q {
  const p = Q.of(pressureMmHg)
  const pv = Q.of(venousMmHg)
  const a = Q.of(retentionAlpha)
  const targetExcess = Q.of(peripheralResistance).mul(inflow)
  return pv.add(a.mul(p.sub(pv)).add(Q.ONE.sub(a).mul(targetExcess)))
}

export function windkesselDiastolicDecayInterval(
  systolicMmHg: QLike,
  venousMmHg: QLike,
  resistance: QLike,
  compliance: QLike,
  diastoleSec: QLike,
): Interval {
  const ps = Q.of(systolicMmHg)
  const pv = Q.of(venousMmHg)
  const tau = Q.of(resistance).mul(compliance)
  const decay = expInterval(Q.of(diastoleSec).div(tau).neg())
  return iAdd(point(pv), iScale(decay, ps.sub(pv)))
}

/**
 * Splanchnic-portal-hepatic vascular network reduction: three parallel portal
 * organs (conductances g_gut, g_spleen, g_pancreas) drain into the portal vein
 * node (interior node 0) in series with intrahepatic portal conductance g_portal_liver.
 * Eliminating the interior portal node by Schur complement (Kron reduction) yields
 * the exact effective conductance!
 */
export function portalVascularKronConductance(
  gGut: QLike,
  gSpleen: QLike,
  gPancreas: QLike,
  gIntrahepatic: QLike,
): { readonly kronEffectiveConductance: Q; readonly seriesParallelFormula: Q; readonly exactMatch: boolean } {
  const gPar = Q.of(gGut).add(gSpleen).add(gPancreas)
  const gHep = Q.of(gIntrahepatic)
  // Grounded node Laplacian on [portal_junction, arterial_inlet] with hepatic venous ground:
  // L = [[gPar + gHep, -gPar], [-gPar, gPar]]; eliminating interior node 0 (k=1) leaves [g_eff].
  const L = mat([
    [gPar.add(gHep), gPar.neg()],
    [gPar.neg(), gPar],
  ])
  const reduced = schurComplement(L, 1)
  const gEff = reduced[0][0]
  const direct = gPar.mul(gHep).div(gPar.add(gHep))
  return { kronEffectiveConductance: gEff, seriesParallelFormula: direct, exactMatch: gEff.eq(direct) }
}

/**
 * Physiological counter-current mass-transfer exchanger (vasa recta / fish gill /
 * placental exchange): for balanced flow-capacity rates Q_blood = Q_water = Q_f
 * and permeability-area product P*A, extraction fraction is N / (1 + N) with N = PA / Q_f,
 * allowing outgoing blood concentration to exceed outgoing external concentration!
 */
export function physiologicalCounterCurrentExchange(
  inletExternalConc: QLike,
  inletBloodConc: QLike,
  flowRate: QLike,
  permeabilityAreaPa: QLike,
): {
  readonly transferUnits: Q
  readonly extractionEffectiveness: Q
  readonly bloodOutletConc: Q
  readonly externalOutletConc: Q
  readonly bloodExceedsExternalOutlet: boolean
} {
  const cExtIn = Q.of(inletExternalConc)
  const cBlIn = Q.of(inletBloodConc)
  const qf = Q.of(flowRate)
  const pa = Q.of(permeabilityAreaPa)
  const n = pa.div(qf)
  const eps = n.div(Q.ONE.add(n))
  const transferred = eps.mul(cExtIn.sub(cBlIn))
  const cBlOut = cBlIn.add(transferred)
  const cExtOut = cExtIn.sub(transferred)
  return {
    transferUnits: n,
    extractionEffectiveness: eps,
    bloodOutletConc: cBlOut,
    externalOutletConc: cExtOut,
    bloodExceedsExternalOutlet: cBlOut.gt(cExtOut),
  }
}

/**
 * Well-stirred hepatic clearance (virtual-human pbpk.py linear regime, C << Km):
 *   CL_H = Q_H * (f_u * CL_int) / (Q_H + f_u * CL_int), strictly bounded by Q_H.
 * Versus nonlinear Michaelis-Menten saturable elimination under constant infusion R_inf:
 *   R_inf = V_max * C_ss / (K_m + C_ss)  =>  C_ss = K_m * R_inf / (V_max - R_inf)
 * which blows up superlinearly and has NO finite steady state once R_inf >= V_max!
 */
export function wellStirredHepaticClearance(
  hepaticBloodFlowLh: QLike,
  unboundFractionFu: QLike,
  intrinsicClearanceLh: QLike,
): { readonly hepaticClearanceLh: Q; readonly extractionRatio: Q; readonly oralBioavailabilityFh: Q } {
  const qh = Q.of(hepaticBloodFlowLh)
  const fuCl = Q.of(unboundFractionFu).mul(intrinsicClearanceLh)
  const eRatio = fuCl.div(qh.add(fuCl))
  return {
    hepaticClearanceLh: qh.mul(eRatio),
    extractionRatio: eRatio,
    oralBioavailabilityFh: Q.ONE.sub(eRatio),
  }
}

export function saturableInfusionSteadyState(
  vMaxMgPerH: QLike,
  kMMgPerL: QLike,
  infusionRateMgPerH: QLike,
): {
  readonly linearPredictedCssMgPerL: Q
  readonly nonlinearCssMgPerL: Q | null
  readonly runawayDecompensated: boolean
} {
  const vm = Q.of(vMaxMgPerH)
  const km = Q.of(kMMgPerL)
  const r = Q.of(infusionRateMgPerH)
  const clLinear = vm.div(km)
  const cssLin = r.div(clLinear)
  if (r.ge(vm)) {
    return { linearPredictedCssMgPerL: cssLin, nonlinearCssMgPerL: null, runawayDecompensated: true }
  }
  return {
    linearPredictedCssMgPerL: cssLin,
    nonlinearCssMgPerL: km.mul(r).div(vm.sub(r)),
    runawayDecompensated: false,
  }
}

/**
 * Closed-loop linear homeostatic feedback error attenuation 1 / (1 + L) for
 * negative loop gain L > 0 vs pathological positive-feedback decompensation when
 * loop sign flips and open-loop positive gain G_pos >= 1 (e.g. ischemic shock vicious cycle).
 */
export function homeostaticLoopResponse(
  disturbance: QLike,
  signedOpenLoopGain: QLike,
): { readonly steadyError: Q | null; readonly stable: boolean; readonly attenuationFactor: Q | null } {
  const d = Q.of(disturbance)
  const g = Q.of(signedOpenLoopGain) // negative for negative feedback (e.g. -4), positive for vicious cycle
  if (g.ge(1)) return { steadyError: null, stable: false, attenuationFactor: null }
  const denom = Q.ONE.sub(g)
  return {
    steadyError: d.div(denom),
    stable: true,
    attenuationFactor: denom.inv(),
  }
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export function bioVirtualHumanCertificates(): CertResult[] {
  const out: CertResult[] = []

  // 1. Osmosis, Michaelis-Menten saturation & Henderson-Hasselbalch blood bicarbonate buffer
  const osmNaCl = vanTHoffOsmoticPressure(2, '3/20', '25')
  const osmGlucose = vanTHoffOsmoticPressure(1, '3/10', '25')
  const mmLow = michaelisMenten(100, 10, 1)
  const mmHalf = michaelisMenten(100, 10, 10)
  const mmHigh = michaelisMenten(100, 10, 90)
  const flux = steadyStateFluxBasis([
    [1, -1, 0],
    [0, 2, -1],
  ])
  const bloodPh = hendersonHasselbalchPh('6.1', 24, '1.2') // [HCO3-]/[0.03 * PaCO2] = 24 / 1.2 = 20 -> 6.1 + log10(20) ~ 7.401
  out.push(
    cert(
      'cert.natsci.biochem-mm-flux-henderson-hasselbalch',
      'exact',
      '0.15 M NaCl (i=2) is isotonic with 0.30 M glucose (7.5 atm); Michaelis-Menten gives Vmax/2 at [S]=Km and 9/10 Vmax (not 9 Vmax) at [S]=9 Km; arterial 24/1.2 bicarbonate ratio encloses pH in (7.39, 7.41)',
      osmNaCl.eq(osmGlucose) &&
        mmHalf.rate.eq(50) &&
        mmHigh.rate.eq(90) &&
        mmHigh.linearFirstOrderEstimate.eq(900) &&
        mmLow.fractionalOccupancy.eq('1/11') &&
        flux.length === 1 &&
        flux[0][0].mul(2).eq(flux[0][2]) &&
        iStrictlyAbove(bloodPh, '7.39') &&
        iStrictlyBelow(bloodPh, '7.41'),
      {
        isotonicPressureAtm: osmNaCl,
        rateAtKm: mmHalf.rate,
        rateAt9KmVsLinear: `${mmHigh.rate} vs ${mmHigh.linearFirstOrderEstimate}`,
        arterialPh: bloodPh,
      },
    ),
  )

  // 2. Nernst, Goldman-Hodgkin-Katz & chord-conductance resting potential
  const eK = nernstPotentialMv('26.7', 1, 5, 140)
  const ghkRest = goldmanHodgkinKatzMv('26.7', 1, '1/25', '9/20', 5, 140, 145, 12, 110, 10)
  const ghkDepol = goldmanHodgkinKatzMv('26.7', 1, 12, '9/20', 5, 140, 145, 12, 110, 10)
  const chord = chordConductanceMembraneMv([
    { conductanceNs: 20, reversalMv: -90 },
    { conductanceNs: 1, reversalMv: 60 },
    { conductanceNs: 4, reversalMv: -70 },
  ])
  out.push(
    cert(
      'cert.natsci.bioelectricity-nernst-ghk-chord',
      'exact',
      'At 37 C, E_K lies near -89 mV, resting GHK lies in (-75, -65) mV, a Na+ permeability surge flips GHK positive (> +35 mV), and parallel chord conductances (20, 1, 4 nS) settle at exact weighted potential -80.8 mV = -404/5 mV',
      iStrictlyBelow(eK, -88) &&
        iStrictlyAbove(eK, -90) &&
        iStrictlyBelow(ghkRest.voltageMv, -65) &&
        iStrictlyAbove(ghkRest.voltageMv, -75) &&
        iStrictlyAbove(ghkDepol.voltageMv, 35) &&
        chord.restingMv.eq('-404/5'),
      {
        potassiumNernstMv: eK,
        restingGhkMv: ghkRest.voltageMv,
        actionPeakGhkMv: ghkDepol.voltageMv,
        chordRestingMv: chord.restingMv,
      },
    ),
  )

  // 3. ICRP-89 virtual-human whole-body flow conservation, Kron portal network & Windkessel decay
  const icrp = icrp89HepaticFlowAudit()
  const kron = portalVascularKronConductance(15, 3, 1, 19)
  const wk = windkesselDiastolicDecayInterval(120, 0, 1, '4/3', '2/3') // t / (RC) = (2/3)/(4/3) = 1/2 -> 120 e^{-1/2} ~ 72.78 mmHg
  out.push(
    cert(
      'cert.natsci.virtual-human-icrp89-windkessel-kron',
      'exact',
      'ICRP-89 male organ flows sum to 100% of 390 L/h cardiac output with 19% portal + 6.5% arterial = 99.45 L/h hepatic flow; Schur complement of splanchnic-portal junction equals series-parallel conductance 19/2; Windkessel diastolic decay keeps aortic pressure in (72, 74) mmHg',
      icrp.flowSumPct.eq(100) &&
        icrp.cardiacOutputLPerH.eq(390) &&
        icrp.portalVeinPct.eq(19) &&
        icrp.totalHepaticLPerH.eq('99.45') &&
        kron.exactMatch &&
        kron.kronEffectiveConductance.eq('19/2') &&
        iStrictlyAbove(wk, 72) &&
        iStrictlyBelow(wk, 74),
      {
        totalHepaticFlowLh: icrp.totalHepaticLPerH,
        portalKronConductance: kron.kronEffectiveConductance,
        diastolicPressureMmHg: wk,
      },
    ),
  )

  // 4. Physiological counter-current exchange (gill / vasa recta) crossing 50% equilibrium
  const gill = physiologicalCounterCurrentExchange(100, 10, 2, 6) // N = 3 -> eps = 3/4, blood out 310/4 = 155/2 = 77.5 > water out 130/4 = 65/2 = 32.5
  out.push(
    cert(
      'cert.natsci.physiological-countercurrent-exchange',
      'exact',
      'At N = PA/Q = 3 transfer units, counter-current capillary exchange extracts 3/4 of the oxygen gradient, raising outgoing blood to 155/2 while outgoing water drops to 65/2 (blood leaves richer than exiting water)',
      gill.transferUnits.eq(3) &&
        gill.extractionEffectiveness.eq('3/4') &&
        gill.bloodOutletConc.eq('155/2') &&
        gill.externalOutletConc.eq('65/2') &&
        gill.bloodExceedsExternalOutlet,
      {
        effectiveness: gill.extractionEffectiveness,
        bloodOutlet: gill.bloodOutletConc,
        waterOutlet: gill.externalOutletConc,
      },
    ),
  )

  // 5. Well-stirred hepatic clearance vs Michaelis-Menten clearance saturation runaway & shock decompensation
  const hepLow = wellStirredHepaticClearance(90, '1/10', 100) // fu*CLint = 10 -> CL_H = 90*10/100 = 9 L/h
  const hepFlowLim = wellStirredHepaticClearance(90, 1, 900) // fu*CLint = 900 -> CL_H = 90*900/990 = 900/11 < 90 L/h
  const dose1 = saturableInfusionSteadyState(300, 4, 150) // R = 1/2 Vmax -> Css = 4 vs linear 2
  const dose2 = saturableInfusionSteadyState(300, 4, 270) // R = 9/10 Vmax -> Css = 36 (9x jump for 1.8x dose!) vs linear 18/5
  const doseRunaway = saturableInfusionSteadyState(300, 4, 310) // R > Vmax -> runaway!
  const negFeedback = homeostaticLoopResponse(20, -4) // error 20 / 5 = 4
  const shockFeedback = homeostaticLoopResponse(20, '6/5') // positive gain 1.2 >= 1 -> unstable decompensation!
  out.push(
    cert(
      'cert.natsci.pbpk-clearance-saturation-homeostasis',
      'exact',
      'Well-stirred hepatic clearance is strictly flow-bounded (< Q_H = 90 L/h); saturable elimination (Vmax=300 mg/h, Km=4 mg/L) jumps 9-fold in Css (4 -> 36 mg/L) on a 1.8x dose increase (150 -> 270 mg/h) and diverges at 310 mg/h; positive loop gain >= 1 causes shock decompensation',
      hepLow.hepaticClearanceLh.eq(9) &&
        hepFlowLim.hepaticClearanceLh.eq('900/11') &&
        hepFlowLim.hepaticClearanceLh.lt(90) &&
        dose1.nonlinearCssMgPerL !== null &&
        dose1.nonlinearCssMgPerL.eq(4) &&
        dose2.nonlinearCssMgPerL !== null &&
        dose2.nonlinearCssMgPerL.eq(36) &&
        doseRunaway.runawayDecompensated &&
        negFeedback.stable &&
        negFeedback.steadyError!.eq(4) &&
        !shockFeedback.stable,
      {
        flowLimitedHepaticClLh: hepFlowLim.hepaticClearanceLh,
        cssAt150MgH: dose1.nonlinearCssMgPerL!,
        cssAt270MgH: dose2.nonlinearCssMgPerL!,
        homeostaticAttenuatedError: negFeedback.steadyError!,
      },
    ),
  )

  return out
}

// ---------------------------------------------------------------------------
// Graph content
// ---------------------------------------------------------------------------

export const BIO_IDS = {
  saturationHyperbola: 'inv.saturation-hyperbola',
  homeostaticFeedback: 'inv.homeostatic-negative-feedback',
  leafKitchen: 'portal.natsci.leaf-kitchen-photosynthesis',
  sugarSlowsDown: 'portal.natsci.sugar-slows-down-respiration',
  osmosisBuffer: 'portal.natsci.osmosis-henderson-hasselbalch',
  michaelisFlux: 'portal.natsci.michaelis-menten-metabolic-flux',
  nernstGhk: 'portal.natsci.nernst-ghk-membrane-potential',
  windkesselVascular: 'portal.natsci.virtual-human-windkessel-vascular',
  renalCounterCurrent: 'portal.natsci.virtual-human-countercurrent-exchange',
  pbpkLinear: 'portal.natsci.virtual-human-pbpk-linear-clearance',
  pbpkSaturableHomeostasis: 'portal.natsci.virtual-human-saturable-homeostasis',
} as const

export const BIO_INVARIANTS: readonly InvariantNode[] = [
  invariant({
    id: BIO_IDS.saturationHyperbola,
    title: 'Finite-site saturation hyperbola (Michaelis-Menten / Langmuir / well-stirred)',
    summary: 'Whenever flux passes through a fixed budget of catalytic sites, transporters or organ perfusion, response is linear at low load and approaches a hard ceiling V_max (or Q_H) as occupancy approaches 1.',
    structuralStatement: 'J(x) = J_max x / (K + x); linear slope (J_max/K) x for x << K, plateau J_max for x >> K; constant-input inverse x_ss = K R / (J_max - R) diverges as R -> J_max.',
    operatorSignature: 'homographic rational saturation map',
    tier: 3,
    spines: [NATSCI_SPINES.lifePhysiology, NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.balance],
    projections: [
      { lens: LENS.life, title: 'Enzyme kinetics & hepatic perfusion limit', phenomenon: 'Reaction velocity and well-stirred organ clearance plateau', observables: ['V_max', 'K_m', 'hepatic blood flow Q_H'] },
      { lens: LENS.edumon, title: 'Leaf Kitchen & Sugar Slows Down', phenomenon: 'Leaves need light and CO2; supply bottlenecks cap sugar output', observables: ['light intensity', 'sugar rate'] },
    ],
    tags: ['biochemistry', 'pbpk', 'saturation'],
  }),
  invariant({
    id: BIO_IDS.homeostaticFeedback,
    title: 'Closed-loop homeostatic regulation and positive-feedback bifurcation',
    summary: 'Physiological variables stay narrow because negative feedback divides disturbances by 1 + L, whereas hypoxia/shock or saturation that flips loop gain positive >= 1 drives runaway decompensation.',
    structuralStatement: 'e_ss = d / (1 + L) for stable negative loop gain L > 0; finite-time or exponential runaway when positive loop gain G_pos >= 1.',
    operatorSignature: 'resolvent sensitivity (I + L)^{-1}',
    tier: 5,
    spines: [NATSCI_SPINES.lifePhysiology, NATSCI_SPINES.balance],
    tags: ['physiology', 'control', 'virtual-human'],
  }),
]

export const BIO_PORTALS: readonly DomainPortal[] = [
  portal({
    id: BIO_IDS.leafKitchen,
    title: 'Leaf Kitchen photosynthesis (Pip)',
    summary: 'Leaves use light energy to turn water and carbon dioxide into sugars and oxygen in fixed stoichiometric proportions.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [CHEM_IDS.stoichiometricNullspace, BIO_IDS.saturationHyperbola],
    phenomenon: 'Sunny windowsill bean plant synthesizes more sugar than cupboard twin',
    observables: ['light exposure', 'leaf starch/sugar', 'water and air'],
    validRegime: 'Water and CO2 available, non-scorching light',
    edumonRef: { entityKind: 'lesson', companionId: 'pip', lessonIndex: 0 },
  }),
  portal({
    id: BIO_IDS.sugarSlowsDown,
    title: 'Sugar Slows Down temperature & enzyme activity (Pip)',
    summary: 'Chilling a plant or yeast slows the chemical steps that build and use sugars without changing the underlying reaction stoichiometry.',
    lens: LENS.edumon,
    tier: 2,
    invariantIds: [BIO_IDS.saturationHyperbola],
    phenomenon: 'Cold slows biological sugar processing',
    observables: ['temperature', 'metabolic rate'],
    validRegime: 'Below thermal denaturation threshold',
    edumonRef: { entityKind: 'lesson', companionId: 'pip', lessonIndex: 2 },
  }),
  portal({
    id: BIO_IDS.osmosisBuffer,
    title: 'Osmotic equilibrium and Henderson-Hasselbalch buffering',
    summary: 'Water crosses semipermeable membranes toward higher osmolarity (i C R T), while weak-acid/conjugate-base buffers clamp arterial pH near 7.4 via pKa + log10([HCO3-]/[CO2]).',
    lens: LENS.life,
    tier: 3,
    invariantIds: [CHEM_IDS.mediantBracketing],
    phenomenon: 'Isotonic red-blood-cell stability and bicarbonate pH homeostasis',
    observables: ['osmolarity', 'bicarbonate-to-CO2 ratio', 'arterial pH'],
    validRegime: 'Dilute physiological solutions, open alveolar CO2 ventilation',
    sourceRepo: 'Foundation-0/bi0',
  }),
  portal({
    id: BIO_IDS.michaelisFlux,
    title: 'Michaelis-Menten kinetics and stoichiometric metabolic flux networks',
    summary: 'Catalytic complexes saturate at V_max [S]/(K_m + [S]), while intracellular pathway fluxes satisfy the steady-state mass-balance nullspace S v = 0.',
    lens: LENS.life,
    tier: 4,
    invariantIds: [BIO_IDS.saturationHyperbola, CHEM_IDS.stoichiometricNullspace],
    phenomenon: 'Enzyme saturation curves and steady-state glycolysis/photosynthesis flux balance',
    observables: ['V_max', 'K_m', 'pathway flux vector v'],
    validRegime: 'Quasi-steady enzyme-substrate complex ([E]_0 << [S] + K_m)',
    sourceRepo: 'Foundation-0/bi0',
  }),
  portal({
    id: BIO_IDS.nernstGhk,
    title: 'Nernst equilibrium, Goldman-Hodgkin-Katz and ion-channel conductance',
    summary: 'Concentration gradients establish Nernst reversal potentials; selective K+/Na+/Cl- permeabilities set resting membrane voltage (-70 mV) and action-potential spikes (+40 mV).',
    lens: LENS.life,
    tier: 4,
    invariantIds: [CHEM_IDS.mixedPotentialBalance],
    phenomenon: 'Excitable neuron/cardiomyocyte resting potential and depolarization',
    observables: ['ion concentrations', 'channel conductances', 'membrane voltage V_m'],
    validRegime: 'Electrodiffusion across thin lipid bilayer, zero net resting current',
    sourceRepo: 'Foundation-0/bi0',
    tags: ['repo:Foundation-0/virtual-human'],
  }),
  portal({
    id: BIO_IDS.windkesselVascular,
    title: 'Windkessel arterial hemodynamics and portal Kron vascular networks',
    summary: 'Elastic aortic compliance and peripheral resistance smooth pulsatile cardiac output into exponential diastolic decay, while ICRP-89 splanchnic organs drain in series-parallel into the portal vein.',
    lens: LENS.life,
    tier: 5,
    invariantIds: [ASKA_IDS.viscoelasticRelaxation],
    phenomenon: 'Pulse-pressure damping and whole-body organ perfusion distribution',
    observables: ['systolic/diastolic pressure', 'RC time constant', 'organ blood flows'],
    validRegime: 'Lumped compliant aorta + laminar peripheral resistance',
    sourceRepo: 'Foundation-0/virtual-human',
  }),
  portal({
    id: BIO_IDS.renalCounterCurrent,
    title: 'Physiological counter-current exchange (renal vasa recta & gill/lung)',
    summary: 'Antiparallel blood and filtrate/water streams obey the exact N/(1 + N) counter-flow effectiveness law, extracting > 50% of oxygen or preserving medullary osmotic gradients.',
    lens: LENS.life,
    tier: 5,
    invariantIds: [ASKA_IDS.counterflowExchange],
    phenomenon: 'Renal medullary concentration preservation and fish-gill oxygen extraction > 75%',
    observables: ['permeability-area product PA', 'flow rate Q', 'arterial vs venous concentration'],
    validRegime: 'Steady passive counter-current diffusion without metabolic shunt',
    sourceRepo: 'Foundation-0/virtual-human',
  }),
  portal({
    id: BIO_IDS.pbpkLinear,
    title: 'Whole-body linear PBPK and well-stirred hepatic clearance',
    summary: 'When unbound drug concentration stays well below K_m, virtual-human solves 15-compartment ICRP-89 PBPK exactly by matrix exponentials with hepatic clearance bounded by liver blood flow Q_H.',
    lens: LENS.life,
    tier: 5,
    invariantIds: [BIO_IDS.saturationHyperbola, ASKA_IDS.viscoelasticRelaxation],
    phenomenon: 'First-order multi-organ drug distribution and hepatic extraction ratio',
    observables: ['cardiac output', 'f_u * CL_int', 'hepatic blood flow Q_H', 'half-life'],
    validRegime: 'Unbound tissue/hepatic drug concentration C_u << K_m',
    sourceRepo: 'Foundation-0/virtual-human',
  }),
  portal({
    id: BIO_IDS.pbpkSaturableHomeostasis,
    title: 'Saturable clearance toxicity and homeostatic shock decompensation',
    summary: 'Near V_max (phenytoin, ethanol, high-dose infusions), doubling dose multiplies steady-state plasma levels 9-fold or causes unbounded accumulation; positive-feedback loop gain >= 1 breaks homeostasis.',
    lens: LENS.life,
    tier: 6,
    invariantIds: [BIO_IDS.saturationHyperbola, BIO_IDS.homeostaticFeedback],
    phenomenon: 'Zero-order pharmacokinetic toxicity and hemorrhagic/ischemic shock vicious cycles',
    observables: ['infusion rate vs V_max', 'nonlinear C_ss', 'closed-loop gain'],
    validRegime: 'Nonlinear Michaelis-Menten elimination and closed-loop physiological control',
    sourceRepo: 'Foundation-0/virtual-human',
  }),
]

const CLEARANCE_SATURATION_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.virtual-human-clearance-saturation-runaway',
  title: 'Linear PBPK proportionality collapses near enzyme V_max',
  summary: 'The linear matrix-exponential PBPK rule C_ss = R_inf / CL predicts a 1.8x concentration rise for a 1.8x dose increase, missing the 9x spike near V_max and unbounded toxicity once R_inf >= V_max.',
  regimeBoundary: 'Unbound drug concentration comparable to or above K_m (or dosing rate R_inf -> V_max)',
  violatedInvariant: 'Constant first-order clearance CL = V_max / K_m independent of concentration',
  validSubRegime: 'Clinical micro/therapeutic doses with C_u << K_m (R_inf << V_max)',
  counterexampleWitness: {
    description: 'V_max = 300 mg/h, K_m = 4 mg/L: raising infusion from 150 to 270 mg/h (1.8x) jumps actual C_ss from 4 to 36 mg/L (9x, vs linear 2 -> 18/5 mg/L); at 310 mg/h no steady state exists',
    minimalInput: { vMaxMgPerH: '300', kMMgPerL: '4', infusionBefore: '150', infusionAfter: '270', runawayInfusion: '310' },
    naivePrediction: 'C_ss rises 1.8x (and reaches 62/15 mg/L at 310 mg/h)',
    actualOutcome: 'C_ss jumps 9x to 36 mg/L at 270 mg/h and accumulates without bound at 310 mg/h',
  },
}

const SHOCK_DECOMPENSATION_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.homeostatic-positive-feedback-shock',
  title: 'Homeostatic negative feedback flips into positive-feedback shock above threshold',
  summary: 'Baroreceptor reflex compensation holds arterial pressure steady for mild blood loss, but severe hypovolemia starves myocardial perfusion, flipping loop gain positive >= 1.',
  regimeBoundary: 'Coronary/cerebral perfusion falls below autoregulatory floor, creating positive loop gain G >= 1',
  violatedInvariant: 'Contractive negative-feedback loop gain (1 - G > 0)',
  validSubRegime: 'Compensated regime with negative feedback gain L > 0 (G = -L < 0)',
  counterexampleWitness: {
    description: 'Disturbance d = 20 mmHg: negative gain -4 attenuates steady error to 4 mmHg, whereas positive ischemic gain +6/5 >= 1 loses fixed-point stability and diverges',
    minimalInput: { disturbance: '20', compensatedGain: '-4', decompensatedGain: '6/5' },
    naivePrediction: 'reflex loop eventually settles at a lower steady pressure',
    actualOutcome: 'unstable positive-feedback decompensation requiring external volume/vasopressor rescue',
  },
}

export const BIO_EDGES: readonly ConceptEdge[] = [
  prereq(BIO_IDS.leafKitchen, BIO_IDS.saturationHyperbola, 'Light/CO2 bottlenecks introduce saturating rate laws'),
  prereq(BIO_IDS.leafKitchen, BIO_IDS.osmosisBuffer, 'Water uptake and cellular solute balance'),
  prereq(BIO_IDS.sugarSlowsDown, BIO_IDS.michaelisFlux, 'Catalytic rate constants and metabolic pathway balance'),
  prereq(BIO_IDS.saturationHyperbola, BIO_IDS.michaelisFlux, 'Michaelis-Menten saturation curve'),
  prereq(BIO_IDS.osmosisBuffer, BIO_IDS.nernstGhk, 'Logarithmic chemical potential across selective membranes'),
  prereq(BIO_IDS.nernstGhk, BIO_IDS.windkesselVascular, 'Cardiac excitation drives pulsatile vascular hemodynamics'),
  prereq(BIO_IDS.osmosisBuffer, BIO_IDS.renalCounterCurrent, 'Medullary osmotic gradients maintained by counter-current flow'),
  prereq(BIO_IDS.michaelisFlux, BIO_IDS.pbpkLinear, 'In-vitro enzyme CL_int scales up to whole-organ well-stirred PBPK'),
  prereq(BIO_IDS.windkesselVascular, BIO_IDS.pbpkLinear, 'ICRP-89 organ blood flows transport drug across compartments'),
  specializes(BIO_IDS.saturationHyperbola, BIO_IDS.pbpkLinear, 'Low-concentration linear slope C << K_m'),
  obstructs(BIO_IDS.pbpkLinear, BIO_IDS.pbpkSaturableHomeostasis, CLEARANCE_SATURATION_OBSTRUCTION),
  prereq(BIO_IDS.pbpkLinear, BIO_IDS.homeostaticFeedback, 'Multi-organ state dynamics under closed-loop regulation'),
  prereq(BIO_IDS.homeostaticFeedback, BIO_IDS.pbpkSaturableHomeostasis, 'Coupled clearance saturation and physiological control'),
  obstructs(BIO_IDS.windkesselVascular, BIO_IDS.pbpkSaturableHomeostasis, SHOCK_DECOMPENSATION_OBSTRUCTION),
]
