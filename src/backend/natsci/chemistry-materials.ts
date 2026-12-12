/**
 * Base chemistry, phase metallurgy, powder/laser processing, electrochemistry
 * and solid-state energy conversion: from Kindlit/Zaplet/Ferrush in Sunleaf
 * Valley (combustion, spark ionization, melting iron) through exact chemical
 * stoichiometry and Gibbs phase rules into the aska-physical metallurgy,
 * solidification, sintering, welding/LPBF, corrosion, photovoltaic and
 * thermoelectric certificate suites.
 *
 * Every trust-path calculation uses BigInt rationals (Q) or exact rational
 * intervals (Interval). Zero floats enter any exact certificate.
 */

import { mat, matvec, nullspace, rank } from '../aletheia/rational'
import type { BoundaryObstruction, ConceptEdge, DomainPortal, InvariantNode } from '../types'
import { LENS, NATSCI_SPINES, invariant, obstructs, portal, prereq, specializes } from './builders'
import { Q, cert, ln10Interval, piInterval, ratPowExact, sqrtExact, type CertResult, type Interval, type QLike } from './kernels'
import { iDiv, iScale } from './kernels'

// ---------------------------------------------------------------------------
// 1. Atomic ratios, stoichiometry nullspace, mediant bounds & ideal gas law
// ---------------------------------------------------------------------------

export interface StoichiometryBalance {
  readonly elementRows: number
  readonly speciesCols: number
  readonly matrixRank: number
  readonly nullity: number
  readonly basisVectors: readonly (readonly Q[])[]
  readonly massConserved: boolean
}

/**
 * Given an element-by-species composition matrix E (positive on reactants,
 * negative on products, or signed stoichiometric matrix N with E * v = 0),
 * computes the exact rational reaction nullspace and verifies E * v = 0.
 */
export function balanceStoichiometry(signedElementMatrix: readonly (readonly QLike[])[]): StoichiometryBalance {
  const m = mat(signedElementMatrix)
  const r = rank(m)
  const basis = nullspace(m)
  const conserved =
    basis.length > 0 &&
    basis.every((v) => matvec(m, v).every((entry) => entry.isZero()) && v.some((x) => !x.isZero()))
  return {
    elementRows: m.length,
    speciesCols: m[0]?.length ?? 0,
    matrixRank: r,
    nullity: basis.length,
    basisVectors: basis,
    massConserved: conserved,
  }
}

/**
 * Exact rational mediant (a + c)/(b + d) of two positive ratios a/b < c/d:
 * corresponds to pooling two mixtures (masses b and d with solute masses a and c)
 * and strictly brackets a/b < (a + c)/(b + d) < c/d.
 */
export function mixtureMediant(solute1: QLike, total1: QLike, solute2: QLike, total2: QLike): {
  readonly left: Q
  readonly mediant: Q
  readonly right: Q
  readonly strictlyBracketed: boolean
} {
  const a = Q.of(solute1)
  const b = Q.of(total1)
  const c = Q.of(solute2)
  const d = Q.of(total2)
  if (b.sign() <= 0 || d.sign() <= 0) throw new RangeError('NATSCI_MEDIANT_NONPOSITIVE_DENOM')
  const left = a.div(b)
  const right = c.div(d)
  const mediant = a.add(c).div(b.add(d))
  const lo = Q.min(left, right)
  const hi = Q.max(left, right)
  return {
    left,
    mediant,
    right,
    strictlyBracketed: left.eq(right) ? mediant.eq(left) : lo.lt(mediant) && mediant.lt(hi),
  }
}

/** Ideal gas state ratio (P2 V2)/(P1 V1) = (n2 T2)/(n1 T1), solving for P2 = P1 (n2/n1)(T2/T1)(V1/V2). */
export function idealGasPressure(p1: QLike, v1: QLike, n1: QLike, t1: QLike, v2: QLike, n2: QLike, t2: QLike): Q {
  return Q.of(p1).mul(Q.of(n2).div(n1)).mul(Q.of(t2).div(t1)).mul(Q.of(v1).div(v2))
}

/** Gibbs phase rule F = C - P + 2 (or C - P + 1 at condensed fixed pressure). */
export function gibbsDegreesOfFreedom(components: number, phases: number, fixedPressure = false): number {
  return components - phases + (fixedPressure ? 1 : 2)
}

// ---------------------------------------------------------------------------
// 2. Binary eutectic lever rule, Scheil microsegregation & Hall-Petch
// ---------------------------------------------------------------------------

export interface LeverRuleResult {
  readonly fractionAlpha: Q
  readonly fractionBeta: Q
  readonly sumIsOne: boolean
  readonly soluteReconstructed: boolean
}

/**
 * Exact binary tie-line lever rule for overall composition c0 in [cAlpha, cBeta]:
 * f_alpha = (cBeta - c0)/(cBeta - cAlpha), f_beta = (c0 - cAlpha)/(cBeta - cAlpha).
 */
export function binaryLeverRule(cAlpha: QLike, cBeta: QLike, c0: QLike): LeverRuleResult {
  const a = Q.of(cAlpha)
  const b = Q.of(cBeta)
  const x = Q.of(c0)
  if (a.ge(b)) throw new RangeError('NATSCI_LEVER_DEGENERATE_TIELINE')
  if (x.lt(a) || x.gt(b)) throw new RangeError('NATSCI_LEVER_OUTSIDE_TIELINE')
  const span = b.sub(a)
  const fa = b.sub(x).div(span)
  const fb = x.sub(a).div(span)
  return {
    fractionAlpha: fa,
    fractionBeta: fb,
    sumIsOne: fa.add(fb).eq(1),
    soluteReconstructed: a.mul(fa).add(b.mul(fb)).eq(x),
  }
}

/**
 * Scheil-Gulliver non-equilibrium liquid fraction f_L = (c0 / c_L)^(1/(1 - k))
 * when no diffusion occurs in the solid (0 <= k < 1). Returns exact Q when the
 * rational power exists.
 */
export function scheilLiquidFractionExact(c0: QLike, cLiquid: QLike, partitionK: QLike): Q {
  const k = Q.of(partitionK)
  if (k.lt(0) || k.ge(1)) throw new RangeError('NATSCI_SCHEIL_INVALID_K')
  const exponent = Q.ONE.div(Q.ONE.sub(k))
  const ratio = Q.of(c0).div(cLiquid)
  const res = ratPowExact(ratio, exponent)
  if (!res) throw new RangeError('NATSCI_SCHEIL_IRRATIONAL_EXPONENT')
  return res
}

/** Hall-Petch yield stress sigma_y = sigma_0 + k_HP / sqrt(d) for rational-square grain diameter d. */
export function hallPetchYield(sigma0: QLike, kHp: QLike, grainDiameter: QLike): Q {
  const rootD = sqrtExact(grainDiameter)
  if (!rootD || rootD.isZero()) throw new RangeError('NATSCI_HALL_PETCH_NEEDS_SQUARE_DIAMETER')
  return Q.of(sigma0).add(Q.of(kHp).div(rootD))
}

// ---------------------------------------------------------------------------
// 3. Chvorinov solidification, Frenkel-Kuczynski sintering, Rosenthal & LPBF
// ---------------------------------------------------------------------------

export interface RiserFeedingCheck {
  readonly riserToCastingTimeRatio: Q
  readonly neckToCastingTimeRatio: Q
  readonly freezesAfterCasting: boolean
  readonly neckStaysOpen: boolean
  readonly volumeSufficient: boolean
  readonly soundCasting: boolean
}

/**
 * Chvorinov t = B (V/A)^2 feeding check: a sound riser must (1) freeze after
 * the casting, (2) keep its connecting neck liquid, and (3) supply enough liquid
 * metal to cover total solidification shrinkage.
 */
export function chvorinovRiserCheck(
  castingModulus: QLike,
  riserModulus: QLike,
  neckModulus: QLike,
  liquidSupplyAvailable: QLike,
  totalShrinkageDemand: QLike,
): RiserFeedingCheck {
  const mc = Q.of(castingModulus)
  const mr = Q.of(riserModulus)
  const mn = Q.of(neckModulus)
  const trRatio = mr.div(mc).pow(2)
  const tnRatio = mn.div(mc).pow(2)
  const freezesAfter = trRatio.gt(1)
  const neckOpen = tnRatio.ge(1)
  const volOk = Q.of(liquidSupplyAvailable).ge(totalShrinkageDemand)
  return {
    riserToCastingTimeRatio: trRatio,
    neckToCastingTimeRatio: tnRatio,
    freezesAfterCasting: freezesAfter,
    neckStaysOpen: neckOpen,
    volumeSufficient: volOk,
    soundCasting: freezesAfter && neckOpen && volOk,
  }
}

export type SinteringMechanism = 'viscous_flow' | 'surface_diffusion' | 'lattice_from_surface' | 'grain_boundary_diffusion'

export interface SinteringResult {
  readonly mechanism: SinteringMechanism
  readonly exponentN: number
  readonly herringExponentP: number
  readonly densifies: boolean
  readonly bondedAreaFactor: Q
  readonly linearShrinkage: Q
  readonly timeSpeedupOnHalvingRadius: Q
}

/**
 * Frenkel-Kuczynski early neck growth (x/a)^n = K t / a^p and Herring scaling.
 * Surface transport grows the bonded neck area (x_new/x_old)^2 while leaving
 * particle centers unmoved (zero densification!).
 */
export function sinteringNeckAnalysis(
  mechanism: SinteringMechanism,
  initialNeckRatio: QLike,
  finalNeckRatio: QLike,
): SinteringResult {
  const specs: Record<SinteringMechanism, { n: number; p: number; densifies: boolean; shrinkCoeff: Q }> = {
    viscous_flow: { n: 2, p: 1, densifies: true, shrinkCoeff: Q.frac(1n, 4n) },
    surface_diffusion: { n: 7, p: 4, densifies: false, shrinkCoeff: Q.ZERO },
    lattice_from_surface: { n: 4, p: 3, densifies: false, shrinkCoeff: Q.ZERO },
    grain_boundary_diffusion: { n: 6, p: 4, densifies: true, shrinkCoeff: Q.frac(1n, 4n) },
  }
  const sp = specs[mechanism]
  const x0 = Q.of(initialNeckRatio)
  const x1 = Q.of(finalNeckRatio)
  return {
    mechanism,
    exponentN: sp.n,
    herringExponentP: sp.p,
    densifies: sp.densifies,
    bondedAreaFactor: x1.div(x0).pow(2),
    linearShrinkage: sp.densifies ? sp.shrinkCoeff.mul(x1.pow(2).sub(x0.pow(2))) : Q.ZERO,
    timeSpeedupOnHalvingRadius: Q.TWO.pow(sp.p),
  }
}

/**
 * Rosenthal 3D thick-plate centerline cooling rate dT/dt = -2 pi k (v / q) (T - T0)^2.
 * Returns exact ratio between two runs with the same conductivity k, plus the interval rate.
 */
export function rosenthalThickPlateCoolingRatio(
  powerA: QLike,
  speedA: QLike,
  tempMinusPreheatA: QLike,
  powerB: QLike,
  speedB: QLike,
  tempMinusPreheatB: QLike,
): Q {
  const rateIndex = (qNet: QLike, v: QLike, dT: QLike): Q => Q.of(v).div(qNet).mul(Q.of(dT).pow(2))
  return rateIndex(powerB, speedB, tempMinusPreheatB).div(rateIndex(powerA, speedA, tempMinusPreheatA))
}

export function rosenthalThickPlateCoolingRate(conductivity: QLike, netPower: QLike, speed: QLike, tempMinusPreheat: QLike): Interval {
  const factor = Q.of(conductivity).mul(speed).div(netPower).mul(Q.of(tempMinusPreheat).pow(2)).mul(2)
  return iScale(piInterval(), factor)
}

export interface LpbfWindowPoint {
  readonly powerW: QLike
  readonly speedMmPerS: QLike
  readonly hatchUm: QLike
  readonly layerUm: QLike
}

export interface LpbfWindowEvaluation {
  readonly volumetricEnergyDensityJPerMm3: Q
  /** Proportional to P^2 / v (squared normalized enthalpy relative to fixed beam & material). */
  readonly keyholeEnthalpySquaredIndex: Q
  /** (h / W)^2 + (t / D)^2 < 1 required so adjacent semi-elliptical pools overlap without voids. */
  readonly overlapDefectIndex: Q
  readonly regime: 'conduction_sound' | 'keyhole_porosity' | 'lack_of_fusion'
}

export function evaluateLpbfProcessWindow(
  pt: LpbfWindowPoint,
  poolWidthUm: QLike = 150,
  poolDepthUm: QLike = 45,
  keyholeIndexLimit: QLike = 30,
): LpbfWindowEvaluation {
  const P = Q.of(pt.powerW)
  const v = Q.of(pt.speedMmPerS)
  const hMm = Q.of(pt.hatchUm).div(1000)
  const tMm = Q.of(pt.layerUm).div(1000)
  const ev = P.div(v.mul(hMm).mul(tMm))
  const kh = P.mul(P).div(v)
  const overlap = Q.of(pt.hatchUm).div(poolWidthUm).pow(2).add(Q.of(pt.layerUm).div(poolDepthUm).pow(2))
  const regime = kh.gt(keyholeIndexLimit)
    ? 'keyhole_porosity'
    : overlap.gt(1)
      ? 'lack_of_fusion'
      : 'conduction_sound'
  return {
    volumetricEnergyDensityJPerMm3: ev,
    keyholeEnthalpySquaredIndex: kh,
    overlapDefectIndex: overlap,
    regime,
  }
}

// ---------------------------------------------------------------------------
// 4. Electrochemistry: Evans mixed potential, Stern-Geary, galvanic area ratio,
//    Shockley PV fill-factor/tandem & Peltier/Seebeck thermoelectric ZT
// ---------------------------------------------------------------------------

export interface GalvanicCorrosionResult {
  readonly totalCurrentMicroA: Q
  readonly anodeCurrentDensityMicroAPerCm2: Q
  readonly cathodeCurrentDensityMicroAPerCm2: Q
  readonly accelerationOverEqualArea: Q
}

/**
 * Diffusion-limited cathodic reduction coupled to an active anode: total current
 * scales with cathode area A_c * j_lim, so anodic penetration current density is
 * j_a = j_lim * (A_c / A_a).
 */
export function galvanicAreaRatioCorrosion(
  anodeAreaCm2: QLike,
  cathodeAreaCm2: QLike,
  cathodicLimitingDensityMicroAPerCm2: QLike,
): GalvanicCorrosionResult {
  const aa = Q.of(anodeAreaCm2)
  const ac = Q.of(cathodeAreaCm2)
  const jLim = Q.of(cathodicLimitingDensityMicroAPerCm2)
  const totalI = ac.mul(jLim)
  return {
    totalCurrentMicroA: totalI,
    anodeCurrentDensityMicroAPerCm2: totalI.div(aa),
    cathodeCurrentDensityMicroAPerCm2: jLim,
    accelerationOverEqualArea: ac.div(aa),
  }
}

/**
 * Linearized (log-current / chord-slope) Evans mixed-potential intersection:
 * E_corr = (E_a / b_a + E_c / b_c + log10(A_a i0_a / (A_c i0_c))^0 ...) -> for equal
 * exchange currents I0, E_corr = (b_c E_a + b_a E_c)/(b_a + b_c) and log10(I_corr/I0) = (E_c - E_a)/(b_a + b_c).
 */
export function evansMixedPotentialEqualExchange(
  eAnodeMv: QLike,
  eCathodeMv: QLike,
  betaAnodeMvPerDec: QLike,
  betaCathodeMvPerDec: QLike,
): { readonly eCorrMv: Q; readonly log10CurrentOverExchange: Q } {
  const ea = Q.of(eAnodeMv)
  const ec = Q.of(eCathodeMv)
  const ba = Q.of(betaAnodeMvPerDec)
  const bc = Q.of(betaCathodeMvPerDec)
  const sum = ba.add(bc)
  return {
    eCorrMv: bc.mul(ea).add(ba.mul(ec)).div(sum),
    log10CurrentOverExchange: ec.sub(ea).div(sum),
  }
}

/** Stern-Geary B = beta_a beta_c / ((beta_a + beta_c) ln 10), returning R_p = B / i_corr as an exact interval. */
export function sternGearyPolarizationResistance(
  betaAnodeV: QLike,
  betaCathodeV: QLike,
  iCorrAmpPerCm2: QLike,
): Interval {
  const ba = Q.of(betaAnodeV)
  const bc = Q.of(betaCathodeV)
  const num = ba.mul(bc).div(ba.add(bc)).div(iCorrAmpPerCm2)
  return iDiv({ lo: num, hi: num }, ln10Interval())
}

/** Sacrificial anode minimum mass m = I * t_hours / (capacity_AhPerKg * utilization). */
export function sacrificialAnodeMassKg(currentAmp: QLike, hours: QLike, capacityAhPerKg: QLike, utilization: QLike): Q {
  return Q.of(currentAmp).mul(hours).div(Q.of(capacityAhPerKg).mul(utilization))
}

/**
 * Series-connected tandem photovoltaic subcells: current is bottlenecked by
 * min(J_top, J_bottom), and resistive series loss reduces terminal power at
 * current I from V * I to (V - I * R_s) * I while V_oc (at I = 0) is unchanged!
 */
export function pvSeriesResistancePower(
  idealMppVoltageV: QLike,
  idealMppCurrentA: QLike,
  openCircuitVoltageV: QLike,
  seriesResistanceOhm: QLike,
): {
  readonly openCircuitVoltageUnchangedV: Q
  readonly idealPeakPowerW: Q
  readonly terminalPowerAtIdealCurrentW: Q
  readonly idealFillFactorOverJscRatio: Q
  readonly degradedPowerRatio: Q
} {
  const vm = Q.of(idealMppVoltageV)
  const im = Q.of(idealMppCurrentA)
  const voc = Q.of(openCircuitVoltageV)
  const rs = Q.of(seriesResistanceOhm)
  const p0 = vm.mul(im)
  const pDeg = Q.max(Q.ZERO, vm.sub(im.mul(rs)).mul(im))
  return {
    openCircuitVoltageUnchangedV: voc,
    idealPeakPowerW: p0,
    terminalPowerAtIdealCurrentW: pDeg,
    idealFillFactorOverJscRatio: vm.div(voc),
    degradedPowerRatio: pDeg.div(p0),
  }
}

export function tandemSeriesCurrentDensity(subcellCurrentsMaPerCm2: readonly QLike[]): {
  readonly stringCurrent: Q
  readonly mismatchedLossSum: Q
} {
  const js = subcellCurrentsMaPerCm2.map((x) => Q.of(x))
  const jMin = Q.min(...js)
  return {
    stringCurrent: jMin,
    mismatchedLossSum: Q.sum(js.map((j) => j.sub(jMin))),
  }
}

export interface ThermoelectricOperatingPoint {
  readonly netCoolingW: Q
  readonly electricalInputW: Q
  readonly cop: Q | null
  readonly peakCoolingCurrentA: Q
  readonly ztMean: Q
}

/**
 * Exact constant-property Peltier cooler:
 * Q_c(I) = alpha T_c I - (1/2) R I^2 - K (T_h - T_c),
 * P_e(I) = alpha (T_h - T_c) I + R I^2,
 * Z T_mean = (alpha^2 / (R K)) * (T_c + T_h) / 2.
 */
export function peltierCoolerPoint(
  seebeckVPerK: QLike,
  resistanceOhm: QLike,
  conductanceWPerK: QLike,
  tColdK: QLike,
  tHotK: QLike,
  currentA: QLike,
): ThermoelectricOperatingPoint {
  const alpha = Q.of(seebeckVPerK)
  const R = Q.of(resistanceOhm)
  const K = Q.of(conductanceWPerK)
  const tc = Q.of(tColdK)
  const th = Q.of(tHotK)
  const I = Q.of(currentA)
  const dT = th.sub(tc)
  const qc = alpha.mul(tc).mul(I).sub(R.mul(I).mul(I).div(2)).sub(K.mul(dT))
  const pe = alpha.mul(dT).mul(I).add(R.mul(I).mul(I))
  return {
    netCoolingW: qc,
    electricalInputW: pe,
    cop: pe.isZero() ? null : qc.div(pe),
    peakCoolingCurrentA: alpha.mul(tc).div(R),
    ztMean: alpha.mul(alpha).div(R.mul(K)).mul(tc.add(th).div(2)),
  }
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export function chemistryCertificates(): CertResult[] {
  const out: CertResult[] = []

  // Photosynthesis 6 CO2 + 6 H2O -> C6H12O6 + 6 O2 (columns: CO2, H2O, C6H12O6, O2; rows: C, H, O)
  const photo = balanceStoichiometry([
    [1, 0, -6, 0],
    [0, 2, -12, 0],
    [2, 1, -6, -2],
  ])
  const v = photo.basisVectors[0]
  const med = mixtureMediant(1, 5, 3, 5)
  const p2 = idealGasPressure(100, 3, 1, 300, 2, 2, 450)
  out.push(
    cert(
      'cert.natsci.stoichiometry-conservation-nullspace',
      'exact',
      'Photosynthesis C/H/O conservation matrix has rank 3, 1D stoichiometric nullspace [1, 1, 1/6, 1] (= 6:6:1:6), strict mediant bracketing, and ideal-gas scaling P2 = 450 kPa',
      photo.matrixRank === 3 &&
        photo.nullity === 1 &&
        photo.massConserved &&
        v[0].eq(1) &&
        v[1].eq(1) &&
        v[2].eq('1/6') &&
        v[3].eq(1) &&
        med.strictlyBracketed &&
        p2.eq(450) &&
        gibbsDegreesOfFreedom(2, 3, true) === 0,
      {
        co2ToGlucoseRatio: v[0].div(v[2]),
        mediant: med.mediant,
        idealGasP2Kpa: p2,
        eutecticInvariantDof: gibbsDegreesOfFreedom(2, 3, true),
      },
    ),
  )

  // Al-Si 7 wt% Si eutectic lever rule anchor (107/219) + Scheil excess liquid + Hall-Petch
  const alSi = binaryLeverRule('1.65', '12.6', 7)
  const scheil = scheilLiquidFractionExact(7, 14, '1/2') // k = 1/2 -> (7/14)^2 = 1/4 > 0
  const eqAt14 = Q.ZERO // equilibrium alloy of 7% with solidus 7% at k=1/2 freezes completely before c_L = 14%
  const hpCoarse = hallPetchYield(70, 120, 16)
  const hpFine = hallPetchYield(70, 120, 4)
  out.push(
    cert(
      'cert.natsci.eutectic-lever-scheil-hall-petch',
      'exact',
      'Al-7%Si between alpha (1.65%) and eutectic (12.6%) gives exact eutectic fraction 107/219; Scheil k=1/2 leaves 1/4 non-equilibrium liquid where equilibrium has 0; 4x grain refinement doubles Hall-Petch strengthening',
      alSi.fractionBeta.eq('107/219') &&
        alSi.sumIsOne &&
        alSi.soluteReconstructed &&
        scheil.eq('1/4') &&
        scheil.gt(eqAt14) &&
        hpFine.sub(70).eq(hpCoarse.sub(70).mul(2)),
      {
        eutecticFraction: alSi.fractionBeta,
        primaryAlphaFraction: alSi.fractionAlpha,
        scheilLiquidAt2c0: scheil,
        hallPetchFineMpa: hpFine,
      },
    ),
  )

  // Chvorinov solidification & neck/volume starvation counterexamples
  const sound = chvorinovRiserCheck(5, 6, '11/2', 16, 14)
  const starved = chvorinovRiserCheck(5, 8, 6, 8, 14)
  const choked = chvorinovRiserCheck(4, 6, 3, 20, 14)
  out.push(
    cert(
      'cert.natsci.chvorinov-riser-feeding',
      'exact',
      'Chvorinov turns a 6/5 modulus margin into 36/25 freezing time; a 64/25 slower riser still fails if supply 8 < shrinkage 14, or if neck freezes in 9/16 of casting time',
      sound.riserToCastingTimeRatio.eq('36/25') &&
        sound.soundCasting &&
        starved.riserToCastingTimeRatio.eq('64/25') &&
        !starved.soundCasting &&
        choked.neckToCastingTimeRatio.eq('9/16') &&
        !choked.soundCasting,
      {
        modulusMargin20PctTimeRatio: sound.riserToCastingTimeRatio,
        starvedRiserTimeRatio: starved.riserToCastingTimeRatio,
        chokedNeckTimeRatio: choked.neckToCastingTimeRatio,
      },
    ),
  )

  // Sintering: surface diffusion grows bonded area 9x with 0 shrinkage vs grain-boundary densification
  const surf = sinteringNeckAnalysis('surface_diffusion', '1/10', '3/10')
  const gb = sinteringNeckAnalysis('grain_boundary_diffusion', '1/10', '3/10')
  out.push(
    cert(
      'cert.natsci.sintering-neck-vs-densification',
      'exact',
      'Tripling the neck ratio grows bonded cross-section 9-fold for both mechanisms, but surface diffusion produces 0 linear shrinkage while grain-boundary diffusion shrinks by 1/50 and speeds up 16x when powder radius halves',
      surf.bondedAreaFactor.eq(9) &&
        surf.linearShrinkage.isZero() &&
        !surf.densifies &&
        gb.bondedAreaFactor.eq(9) &&
        gb.linearShrinkage.eq('1/50') &&
        gb.timeSpeedupOnHalvingRadius.eq(16),
      {
        bondedAreaFactor: surf.bondedAreaFactor,
        surfaceShrinkage: surf.linearShrinkage,
        grainBoundaryShrinkage: gb.linearShrinkage,
        herringSpeedupHalfRadius: gb.timeSpeedupOnHalvingRadius,
      },
    ),
  )

  // Rosenthal weld preheat (16/25 cooling reduction) & LPBF equal-energy-density (500/9 J/mm^3) 3-regime split
  const weldPreheatRatio = rosenthalThickPlateCoolingRatio(2400, 4, 750, 2400, 4, 600)
  const weldFasterRatio = rosenthalThickPlateCoolingRatio(2400, 4, 750, 2400, 6, 600)
  const lpbf1 = evaluateLpbfProcessWindow({ powerW: 120, speedMmPerS: 800, hatchUm: 90, layerUm: 30 })
  const lpbf2 = evaluateLpbfProcessWindow({ powerW: 240, speedMmPerS: 1600, hatchUm: 90, layerUm: 30 })
  const lpbf3 = evaluateLpbfProcessWindow({ powerW: 120, speedMmPerS: 800, hatchUm: 135, layerUm: 20 })
  out.push(
    cert(
      'cert.natsci.rosenthal-lpbf-process-window',
      'exact',
      'Raising preheat from 50 C to 200 C cuts 800 C Rosenthal cooling rate to 16/25; three LPBF scans all at 500/9 J/mm^3 split into sound conduction (overlap 181/225), keyhole porosity (2x enthalpy^2), and lack of fusion (overlap 8161/8100 > 1)',
      weldPreheatRatio.eq('16/25') &&
        weldFasterRatio.eq('24/25') &&
        lpbf1.volumetricEnergyDensityJPerMm3.eq('500/9') &&
        lpbf2.volumetricEnergyDensityJPerMm3.eq('500/9') &&
        lpbf3.volumetricEnergyDensityJPerMm3.eq('500/9') &&
        lpbf1.overlapDefectIndex.eq('181/225') &&
        lpbf3.overlapDefectIndex.eq('8161/8100') &&
        lpbf1.regime === 'conduction_sound' &&
        lpbf2.regime === 'keyhole_porosity' &&
        lpbf3.regime === 'lack_of_fusion',
      {
        preheatCoolingRatio: weldPreheatRatio,
        equalEnergyDensity: lpbf1.volumetricEnergyDensityJPerMm3,
        soundOverlap: lpbf1.overlapDefectIndex,
        lackOfFusionOverlap: lpbf3.overlapDefectIndex,
      },
    ),
  )

  // Corrosion: 100:1 galvanic fastener acceleration, Evans mixed potential, Stern-Geary & 219/8 kg sacrificial anode
  const galvFastener = galvanicAreaRatioCorrosion(1, 100, 10)
  const galvReversed = galvanicAreaRatioCorrosion(100, 1, 10)
  const evans = evansMixedPotentialEqualExchange(-600, -120, 60, 120)
  const rp1 = sternGearyPolarizationResistance('0.06', '0.12', '1e-5')
  const rp10 = sternGearyPolarizationResistance('0.06', '0.12', '1e-4')
  const anodeMass = sacrificialAnodeMassKg('1/2', 87600, 2000, '4/5')
  out.push(
    cert(
      'cert.natsci.corrosion-tafel-evans-galvanic',
      'exact',
      'A 1 cm^2 anode on a 100 cm^2 cathode corrodes 100x faster than equal area (and 10,000x faster than reversed geometry); 10x rise in i_corr divides R_p by 10; 0.5 A for 87,600 h at 2000 Ah/kg and 80% utilization needs 219/8 kg',
      galvFastener.accelerationOverEqualArea.eq(100) &&
        galvReversed.accelerationOverEqualArea.eq('1/100') &&
        evans.eCorrMv.eq(-440) &&
        rp1.lo.eq(rp10.lo.mul(10)) &&
        anodeMass.eq('219/8'),
      {
        galvanicAcceleration: galvFastener.accelerationOverEqualArea,
        evansPotentialMv: evans.eCorrMv,
        sacrificialMassKg: anodeMass,
      },
    ),
  )

  // Photovoltaic Rs power halving at fixed Voc & tandem current bottleneck + Peltier COP & over-current reversal
  const pv = pvSeriesResistancePower('27/50', '1/2', '63/100', '27/50')
  const tandem = tandemSeriesCurrentDensity(['19.5', '14.2'])
  const teBreakEven = peltierCoolerPoint('0.04', '1.5', '0.21', 300, 400, 2)
  const teOptCop = peltierCoolerPoint('0.04', '1.5', '0.21', 300, 400, 4)
  const tePeakQc = peltierCoolerPoint('0.04', '1.5', '0.21', 300, 400, 8)
  const teOverdriven = peltierCoolerPoint('0.04', '1.5', '0.21', 300, 400, 12)
  out.push(
    cert(
      'cert.natsci.pv-shockley-peltier-zt',
      'exact',
      'Series resistance halves PV MPP power while V_oc stays at 63/100 V; Peltier module (ZT_m = 16/9) peaks in COP (3/8) at 4 A, peaks in cooling (27 W) at 8 A, and loses cooling (15 W) when overdriven to 12 A',
      pv.openCircuitVoltageUnchangedV.eq('63/100') &&
        pv.degradedPowerRatio.eq('1/2') &&
        tandem.stringCurrent.eq('14.2') &&
        tandem.mismatchedLossSum.eq('5.3') &&
        teBreakEven.netCoolingW.isZero() &&
        teOptCop.cop !== null &&
        teOptCop.cop.eq('3/8') &&
        tePeakQc.netCoolingW.eq(27) &&
        teOverdriven.netCoolingW.eq(15) &&
        teOverdriven.netCoolingW.lt(tePeakQc.netCoolingW) &&
        teOptCop.ztMean.eq('16/9'),
      {
        pvDegradedPowerRatio: pv.degradedPowerRatio,
        tandemBottleneckMaCm2: tandem.stringCurrent,
        peltierMaxCop: teOptCop.cop!,
        peltierPeakCoolingW: tePeakQc.netCoolingW,
        ztMean: teOptCop.ztMean,
      },
    ),
  )

  return out
}

// ---------------------------------------------------------------------------
// Graph content
// ---------------------------------------------------------------------------

export const CHEM_IDS = {
  stoichiometricNullspace: 'inv.stoichiometric-nullspace',
  mediantBracketing: 'inv.mediant-bracketing',
  barycentricLever: 'inv.barycentric-lever-conservation',
  mixedPotentialBalance: 'inv.electrochemical-mixed-potential',
  kindlitFire: 'portal.natsci.kindlit-combustion',
  zapletSpark: 'portal.natsci.zaplet-spark-ionization',
  ferrushMelt: 'portal.natsci.ferrush-molten-iron',
  stoichiometryGibbs: 'portal.natsci.stoichiometry-gibbs-nullspace',
  eutecticLever: 'portal.natsci.eutectic-lever-phase',
  scheilHallPetch: 'portal.natsci.scheil-hall-petch',
  chvorinovRiser: 'portal.natsci.chvorinov-riser-solidification',
  sinteringNeck: 'portal.natsci.sintering-frenkel-kuczynski',
  rosenthalLpbf: 'portal.natsci.rosenthal-lpbf-melt-pool',
  corrosionEvans: 'portal.natsci.corrosion-tafel-evans-galvanic',
  photovoltaicPn: 'portal.natsci.photovoltaic-shockley-tandem',
  thermoelectricZt: 'portal.natsci.thermoelectric-peltier-seebeck',
} as const

export const CHEM_INVARIANTS: readonly InvariantNode[] = [
  invariant({
    id: CHEM_IDS.stoichiometricNullspace,
    title: 'Stoichiometric conservation nullspace',
    summary: 'Atoms are neither created nor destroyed in a chemical reaction, so every balanced reaction vector lies in the exact right nullspace of the element-species matrix and every moiety conservation law lies in its left nullspace.',
    structuralStatement: 'E v = 0 and l^T N = 0 over Q; rank-nullity fixes the exact number of independent reaction pathways and conserved moieties.',
    operatorSignature: 'kernel and cokernel of an integer incidence matrix',
    tier: 2,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.balance],
    projections: [
      { lens: LENS.edumon, title: 'Kindlit combustion & Leaf Kitchen sugar', phenomenon: 'Fuel + air burns to ash and gas without losing atoms', observables: ['reactant ratios', 'product ratios'] },
      { lens: LENS.chemistry, title: 'Moiety conservation & reaction balancing', phenomenon: '58 reaction networks in chemical-stoichiometry-gibbs-certs', observables: ['nullspace basis', 'Gibbs degrees of freedom'] },
    ],
    tags: ['chemistry', 'conservation'],
  }),
  invariant({
    id: CHEM_IDS.mediantBracketing,
    title: 'Mediant mixture bracketing',
    summary: 'Combining two positive mixtures pools numerators and denominators separately, placing the composite concentration strictly between the two parent ratios.',
    structuralStatement: 'For a/b < c/d with b, d > 0, a/b < (a + c)/(b + d) < c/d; equivalent to a mass-weighted convex combination with weights b/(b+d) and d/(b+d).',
    operatorSignature: 'projective positive-cone addition',
    tier: 2,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.constraints],
    tags: ['chemistry', 'mixtures'],
  }),
  invariant({
    id: CHEM_IDS.barycentricLever,
    title: 'Barycentric lever-rule phase & torque balance',
    summary: 'Whenever a conserved total splits across two endpoints on a tie line or lever arm, the endpoint fractions are the exact barycentric distances to the opposite endpoint.',
    structuralStatement: 'f_alpha = (c_beta - c_0)/(c_beta - c_alpha), f_beta = (c_0 - c_alpha)/(c_beta - c_alpha), f_alpha + f_beta = 1, (c_0 - c_alpha) f_alpha = (c_beta - c_0) f_beta.',
    operatorSignature: '1-simplex barycentric coordinate projection',
    tier: 3,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.constraints],
    projections: [
      { lens: LENS.chemistry, title: 'Binary eutectic tie-line lever rule', phenomenon: 'Primary solid vs eutectic liquid mass split', observables: ['phase compositions', 'phase mass fractions'] },
      { lens: LENS.history, title: 'Bayt al-Hikma mechanical steelyard', phenomenon: 'Counterpoise arm balances load torque', observables: ['load arm', 'counterpoise arm'] },
    ],
    tags: ['metallurgy', 'barycentric'],
  }),
  invariant({
    id: CHEM_IDS.mixedPotentialBalance,
    title: 'Zero-net-current mixed-potential balance',
    summary: 'An isolated multi-reaction interface settles at the unique potential where total anodic oxidation current equals total cathodic reduction current (or net ionic membrane current vanishes).',
    structuralStatement: 'sum_k A_k j_k(E^*) = 0; at diffusion-limited reduction j_a = j_lim (A_c / A_a), and under linear chord conductances E^* = (sum g_k E_k)/(sum g_k).',
    operatorSignature: 'monotone root of zero net current (Kirchhoff node law)',
    tier: 4,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.lifePhysiology, NATSCI_SPINES.balance],
    tags: ['electrochemistry', 'bioelectricity'],
  }),
]

export const CHEM_PORTALS: readonly DomainPortal[] = [
  portal({
    id: CHEM_IDS.kindlitFire,
    title: 'Kindlit and Flickeroot flame stoichiometry',
    summary: 'Dry fuel needs air and an ignition spark to burn; combustion rearranges carbon, hydrogen and oxygen in fixed proportions.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [CHEM_IDS.stoichiometricNullspace, CHEM_IDS.mediantBracketing],
    phenomenon: 'Kindlit + Zaplet + air ignites into Flickeroot',
    observables: ['fuel consumed', 'oxygen needed', 'ash and gas formed'],
    validRegime: 'Closed mass accounting, complete reaction',
    edumonRef: { entityKind: 'origin_discovery', originId: 'fire', physicalAssumptions: ['dry fuel', 'oxygen supply', 'ignition threshold'] },
  }),
  portal({
    id: CHEM_IDS.zapletSpark,
    title: 'Zaplet spark across air',
    summary: 'Air normally blocks current until voltage exceeds breakdown and drives mobile charges across the gap.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [CHEM_IDS.mixedPotentialBalance],
    phenomenon: 'Fluxi + Breezip produces a visible electric spark',
    observables: ['gap voltage', 'current burst'],
    validRegime: 'Dielectric breakdown threshold crossed',
    edumonRef: { entityKind: 'origin_discovery', originId: 'spark', physicalAssumptions: ['strong electric field ionizes air'] },
  }),
  portal({
    id: CHEM_IDS.ferrushMelt,
    title: 'Ferrush molten iron and freezing',
    summary: 'Intense heat melts Ferrit iron into liquid Ferrush; how fast and in what mixture it freezes controls the solid metal structure.',
    lens: LENS.edumon,
    tier: 2,
    invariantIds: [CHEM_IDS.barycentricLever],
    phenomenon: 'Fire + Iron -> Molten iron -> cast solid',
    observables: ['melting temperature', 'cooling time', 'grain texture'],
    validRegime: 'Atmospheric pressure melting and casting',
    edumonRef: { entityKind: 'origin_discovery', originId: 'melt', physicalAssumptions: ['furnace temperature above liquidus'] },
  }),
  portal({
    id: CHEM_IDS.stoichiometryGibbs,
    title: 'Exact chemical stoichiometry and Gibbs phase certificates',
    summary: 'Reaction conservation vectors live in the exact rational nullspace of the atomic incidence matrix; Gibbs phase rule counts intensive degrees of freedom.',
    lens: LENS.chemistry,
    tier: 3,
    invariantIds: [CHEM_IDS.stoichiometricNullspace, CHEM_IDS.mediantBracketing],
    phenomenon: 'Moiety conservation, reaction balancing and eutectic invariance (F = 0)',
    observables: ['stoichiometric nullspace basis', 'number of phases and components'],
    validRegime: 'Non-nuclear chemical reactions, thermodynamic phase equilibrium',
    sourceRepo: 'aska-physical/chemical-stoichiometry-gibbs-certs',
  }),
  portal({
    id: CHEM_IDS.eutecticLever,
    title: 'Binary eutectic phase diagrams and the lever rule',
    summary: 'For an Al-7%Si charge between alpha (1.65% Si) and eutectic (12.6% Si), equilibrium mass conservation fixes the eutectic fraction at 107/219.',
    lens: LENS.chemistry,
    tier: 4,
    invariantIds: [CHEM_IDS.barycentricLever],
    phenomenon: 'Two-phase tie-line partitioning in binary alloys',
    observables: ['alloy composition', 'tie-line endpoints', 'primary vs eutectic fraction'],
    validRegime: 'Slow cooling with complete diffusion in both liquid and solid',
    sourceRepo: 'aska-physical/metallurgy-eutectic-lever-ttt-phase-certs',
  }),
  portal({
    id: CHEM_IDS.scheilHallPetch,
    title: 'Scheil microsegregation and Hall-Petch grain strengthening',
    summary: 'Real castings freeze too fast for solid-state diffusion, leaving excess solute-rich liquid beyond the lever rule; finer grains raise yield stress as d^(-1/2).',
    lens: LENS.chemistry,
    tier: 5,
    invariantIds: [CHEM_IDS.barycentricLever],
    phenomenon: 'Non-equilibrium coring and grain-boundary dislocation pile-up',
    observables: ['partition coefficient k', 'eutectic fraction', 'grain diameter d', 'yield stress'],
    validRegime: 'Zero solid diffusion, well-mixed liquid; grain size above ~20 nm inverse Hall-Petch limit',
    sourceRepo: 'aska-physical/metallurgy-eutectic-lever-ttt-phase-certs',
  }),
  portal({
    id: CHEM_IDS.chvorinovRiser,
    title: 'Chvorinov solidification and riser feeding',
    summary: 'Freezing time scales with squared modulus (V/A)^2; sound feeding requires freezing last, keeping the neck open, and supplying total shrinkage volume.',
    lens: LENS.industry,
    tier: 4,
    invariantIds: [CHEM_IDS.stoichiometricNullspace],
    phenomenon: 'Sand and investment casting riser design',
    observables: ['volume-to-area modulus', 'neck modulus', 'shrinkage cavity'],
    validRegime: 'Mold-diffusion-controlled heat extraction',
    sourceRepo: 'aska-physical/casting-chvorinov-riser-solidification-certs',
  }),
  portal({
    id: CHEM_IDS.sinteringNeck,
    title: 'Frenkel-Kuczynski powder sintering and Herring scaling',
    summary: 'Powder necks grow as (x/a)^n = K t / a^p, but only grain-boundary, lattice-from-GB and viscous paths pull centers together and densify.',
    lens: LENS.chemistry,
    tier: 5,
    invariantIds: [CHEM_IDS.stoichiometricNullspace],
    phenomenon: 'Ceramic and metal powder consolidation',
    observables: ['neck ratio x/a', 'linear shrinkage', 'closed-pore density'],
    validRegime: 'Early-stage neck growth (x/a < 0.3), open pores',
    sourceRepo: 'aska-physical/powder-metallurgy-sintering-neck-certs',
  }),
  portal({
    id: CHEM_IDS.rosenthalLpbf,
    title: 'Rosenthal weld cooling and LPBF keyhole/fusion window',
    summary: 'Thick-plate weld cooling scales as (v/q)(T - T0)^2; in laser powder-bed fusion, identical volumetric energy density 500/9 J/mm^3 spans sound tracks, keyhole pores and lack of fusion.',
    lens: LENS.industry,
    tier: 6,
    invariantIds: [CHEM_IDS.stoichiometricNullspace],
    phenomenon: 'Heat-affected-zone martensite control and additive manufacturing melt pools',
    observables: ['preheat temperature', 'normalized enthalpy', 'hatch/layer pool overlap'],
    validRegime: 'Quasi-steady moving point/Gaussian heat source',
    sourceRepo: 'aska-physical/lpbf-laser-melt-pool-keyhole-certs',
    tags: ['repo:aska-physical/welding-rosenthal-heat-affected-zone-certs'],
  }),
  portal({
    id: CHEM_IDS.corrosionEvans,
    title: 'Tafel kinetics, Evans mixed potential and galvanic area ratio',
    summary: 'Anodic dissolution and cathodic reduction meet at the Evans potential; coupling a 1 cm^2 fastener to a 100 cm^2 cathode multiplies fastener penetration 100-fold.',
    lens: LENS.chemistry,
    tier: 5,
    invariantIds: [CHEM_IDS.mixedPotentialBalance],
    phenomenon: 'Galvanic corrosion, Stern-Geary polarization resistance and sacrificial anodes',
    observables: ['corrosion potential', 'anode-to-cathode area ratio', 'polarization resistance'],
    validRegime: 'Uniform electrolyte conductance, diffusion-limited or Tafel kinetics',
    sourceRepo: 'aska-physical/corrosion-tafel-evans-passivation-certs',
  }),
  portal({
    id: CHEM_IDS.photovoltaicPn,
    title: 'Shockley p-n photovoltaics, fill factor and tandem matching',
    summary: 'Series resistance can halve peak solar power while open-circuit voltage stays fixed at 630 mV; series tandems are current-clamped by the weakest subcell.',
    lens: LENS.industry,
    tier: 5,
    invariantIds: [CHEM_IDS.mixedPotentialBalance],
    phenomenon: 'Solar cell I-V fill-factor degradation and multi-junction current matching',
    observables: ['V_oc', 'J_sc', 'series resistance R_s', 'maximum-power point'],
    validRegime: 'Single-diode / multi-junction steady illumination',
    sourceRepo: 'aska-physical/photovoltaic-shockley-queisser-pn-certs',
  }),
  portal({
    id: CHEM_IDS.thermoelectricZt,
    title: 'Peltier cooling, Seebeck generation and thermoelectric ZT',
    summary: 'Peltier heat pumping competes with half the Joule heat (12 I - 3/4 I^2 - 21 W): maximum COP (4 A) differs from maximum cooling (8 A), and higher current lowers cooling.',
    lens: LENS.industry,
    tier: 6,
    invariantIds: [CHEM_IDS.mixedPotentialBalance],
    phenomenon: 'Solid-state thermoelectric coolers and waste-heat generators',
    observables: ['Seebeck coefficient', 'figure of merit ZT', 'net cooling Q_c', 'COP'],
    validRegime: 'Constant transport properties, fixed hot/cold junction temperatures',
    sourceRepo: 'aska-physical/thermoelectric-peltier-seebeck-zt-certs',
  }),
]

const SCHEIL_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.scheil-non-equilibrium-coring',
  title: 'Equilibrium lever rule underpredicts eutectic liquid in real castings',
  summary: 'Assuming solid-state diffusion keeps the solid uniform predicts zero liquid once temperature passes the equilibrium solidus, whereas fast freezing traps solute-lean cores and leaves residual eutectic liquid.',
  regimeBoundary: 'Cooling faster than solid-state solute back-diffusion (Fo_s << 1)',
  violatedInvariant: 'Uniform chemical potential across the interior of already-frozen solid grains',
  validSubRegime: 'Infinitely slow cooling or rapid interstitial diffusers',
  counterexampleWitness: {
    description: 'Binary alloy with c0 = 7%, partition k = 1/2: when liquid enriches to 14%, equilibrium lever rule gives 0 liquid, while Scheil gives f_L = (7/14)^2 = 1/4',
    minimalInput: { c0: '7', cLiquid: '14', k: '1/2' },
    naivePrediction: '0',
    actualOutcome: '1/4',
    failureMeasure: 'excess liquid fraction 1/4 (Al-7%Si two-step cert: 175930/341259 vs 107/219)',
  },
}

const SURFACE_SINTERING_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.sintering-surface-diffusion-no-shrinkage',
  title: 'Surface diffusion grows strong necks without densifying the compact',
  summary: 'Seeing neck cross-section grow 9-fold does not imply porosity is shrinking: surface transport merely moves atoms from particle surfaces to the neck while particle centers stay fixed.',
  regimeBoundary: 'Low-temperature sintering dominated by surface diffusion (n = 7, p = 4)',
  violatedInvariant: 'Removal of matter from the inter-particle contact plane',
  validSubRegime: 'Grain-boundary or viscous-flow sintering where mass leaves the contact plane',
  counterexampleWitness: {
    description: 'Neck ratio triples from 1/10 to 3/10: bonded area grows 9x, yet linear shrinkage is 0 for surface diffusion vs 1/50 for grain-boundary diffusion',
    minimalInput: { mechanism: 'surface_diffusion', x0: '1/10', x1: '3/10' },
    naivePrediction: 'porosity shrinks as neck area grows 9x',
    actualOutcome: '0 linear shrinkage, 0 densification',
  },
}

const LPBF_VED_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.lpbf-equal-energy-density-fallacy',
  title: 'Equal volumetric energy density spans conduction, keyhole and lack of fusion',
  summary: 'Collapsing laser power, scan speed, hatch and layer thickness into E_v = P/(v h t) hides the distinct scaling of keyhole enthalpy (P^2/v) and geometric track overlap.',
  regimeBoundary: 'Simultaneous scaling of (P, v) or inverse scaling of (h, t) at constant P/(v h t)',
  violatedInvariant: 'Dimensionless keyhole enthalpy and pool-overlap invariants',
  validSubRegime: 'Small perturbations around a calibrated (P, v, h, t) operating point',
  counterexampleWitness: {
    description: '(120 W, 800 mm/s, 90 um, 30 um), (240 W, 1600 mm/s, 90 um, 30 um) and (120 W, 800 mm/s, 135 um, 20 um) all equal 500/9 J/mm^3 yet land in three different regimes',
    minimalInput: { energyDensityJPerMm3: '500/9' },
    naivePrediction: 'identical dense melt tracks',
    actualOutcome: 'sound conduction vs keyhole porosity vs lack of fusion (overlap 8161/8100 > 1)',
  },
}

const GALVANIC_AREA_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.galvanic-small-anode-runaway',
  title: 'Small-anode / large-cathode galvanic runaway',
  summary: 'Judging galvanic risk from potential difference alone misses the area-ratio multiplier: coating only the anode or putting steel rivets in a copper sheet concentrates the entire cathode current onto tiny anodic sites.',
  regimeBoundary: 'A_cathode >> A_anode under diffusion-limited cathodic reduction',
  violatedInvariant: 'Equal anodic and cathodic areas (j_anode = j_cathode)',
  validSubRegime: 'A_anode >= A_cathode (large sacrificial plate protecting a small Noble part)',
  counterexampleWitness: {
    description: '1 cm^2 fastener coupled to 100 cm^2 plate at j_lim = 10 uA/cm^2 drives 1000 uA/cm^2 anodic dissolution (100x equal-area rate)',
    minimalInput: { anodeAreaCm2: '1', cathodeAreaCm2: '100', jLimMicroAPerCm2: '10' },
    naivePrediction: '10 uA/cm^2 uniform rate',
    actualOutcome: '1000 uA/cm^2 fastener penetration rate (100x acceleration)',
  },
}

const PELTIER_OVERCURRENT_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.peltier-overcurrent-heating',
  title: 'Driving more current past I_max reduces Peltier cooling',
  summary: 'Linear Peltier pumping alpha T_c I dominates only at small currents; quadratic Joule back-flow (1/2) R I^2 peaks cooling at alpha T_c / R and reverses into net heating above break-even.',
  regimeBoundary: 'I > alpha T_c / R (or I > I_opt_COP when optimizing efficiency)',
  violatedInvariant: 'Monotone cooling with electrical current',
  validSubRegime: 'I_break_even_low < I <= I_opt_COP (2 A < I <= 4 A in the certificate module)',
  counterexampleWitness: {
    description: 'Module Q_c = 12 I - 3/4 I^2 - 21 W delivers 27 W at 8 A, drops to 15 W at 12 A, and hits -21 W (net heating!) at 16 A',
    minimalInput: { currentA: '12', peakCurrentA: '8' },
    naivePrediction: '50% more current gives more than 27 W cooling',
    actualOutcome: '15 W cooling (and electrical input rises from 128 W to 264 W)',
  },
}

export const CHEM_EDGES: readonly ConceptEdge[] = [
  prereq(CHEM_IDS.kindlitFire, CHEM_IDS.stoichiometricNullspace, 'Combustion introduces conserved atomic ratios'),
  prereq(CHEM_IDS.kindlitFire, CHEM_IDS.mediantBracketing, 'Mixing fuels and air pools ratios by mediants'),
  prereq(CHEM_IDS.kindlitFire, CHEM_IDS.ferrushMelt, 'Combustion heat melts solid Ferrit iron into molten Ferrush'),
  specializes(CHEM_IDS.stoichiometricNullspace, CHEM_IDS.stoichiometryGibbs, 'Matrix kernel formulation and Gibbs phase counting'),
  prereq(CHEM_IDS.ferrushMelt, CHEM_IDS.barycentricLever, 'Freezing molten metal motivates two-phase mass balance'),
  prereq(CHEM_IDS.mediantBracketing, CHEM_IDS.barycentricLever, 'Barycentric weights invert mediant pooling'),
  prereq(CHEM_IDS.stoichiometryGibbs, CHEM_IDS.eutecticLever, 'Gibbs F = 0 eutectic tie-line partitioning'),
  prereq(CHEM_IDS.eutecticLever, CHEM_IDS.scheilHallPetch, 'Fast solidification departs from equilibrium lever rule'),
  obstructs(CHEM_IDS.eutecticLever, CHEM_IDS.scheilHallPetch, SCHEIL_OBSTRUCTION),
  prereq(CHEM_IDS.ferrushMelt, CHEM_IDS.chvorinovRiser, 'Feeding shrinkage as molten metal freezes'),
  prereq(CHEM_IDS.chvorinovRiser, CHEM_IDS.sinteringNeck, 'Solid-state consolidation without full melting'),
  obstructs(CHEM_IDS.chvorinovRiser, CHEM_IDS.sinteringNeck, SURFACE_SINTERING_OBSTRUCTION),
  prereq(CHEM_IDS.chvorinovRiser, CHEM_IDS.rosenthalLpbf, 'Moving heat sources and rapid melt-pool solidification'),
  obstructs(CHEM_IDS.chvorinovRiser, CHEM_IDS.rosenthalLpbf, LPBF_VED_OBSTRUCTION),
  prereq(CHEM_IDS.zapletSpark, CHEM_IDS.mixedPotentialBalance, 'Charge flow across interfaces'),
  prereq(CHEM_IDS.stoichiometryGibbs, CHEM_IDS.mixedPotentialBalance, 'Faradaic electron stoichiometry links current to mass loss'),
  specializes(CHEM_IDS.mixedPotentialBalance, CHEM_IDS.corrosionEvans, 'Anodic dissolution balanced by cathodic reduction'),
  obstructs(CHEM_IDS.zapletSpark, CHEM_IDS.corrosionEvans, GALVANIC_AREA_OBSTRUCTION),
  prereq(CHEM_IDS.mixedPotentialBalance, CHEM_IDS.photovoltaicPn, 'Photocurrent balanced against diode recombination and series drop'),
  prereq(CHEM_IDS.photovoltaicPn, CHEM_IDS.thermoelectricZt, 'Coupled charge and heat transport in solid-state energy converters'),
  obstructs(CHEM_IDS.photovoltaicPn, CHEM_IDS.thermoelectricZt, PELTIER_OVERCURRENT_OBSTRUCTION),
]
