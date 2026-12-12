/**
 * Thermal, fluid, viscoelastic, composite, structural and datacenter frontier
 * models grounded in the aska-physical exact rational certificate suites:
 *   - heat-exchanger-ntu-lmtd-certs (counter-flow vs parallel-flow, LMTD, fouling)
 *   - gas-turbine-brayton-rankine-cycle-certs & optifab (datacenter thermal/power)
 *   - polymer-viscoelastic-maxwell-kelvin-certs (Maxwell, Kelvin-Voigt, Zener, Prony)
 *   - composite-laminate-clt-tsai-wu-certs & cfrp-truss (ABD matrices, Tsai-Wu, truss ties)
 *   - pressure-vessel-lame-buckling-certs & structural-buckling-euler-certs
 *   - fracture-mechanics-griffith-paris-certs (Griffith/Irwin K_I^2, Paris law, leak-before-break)
 *
 * Connected continuously from Ember's Soup Spoons conduction and Stone's rock
 * compression in Sunleaf Valley.
 */

import type { BoundaryObstruction, ConceptEdge, DomainPortal, InvariantNode } from '../types'
import { LENS, NATSCI_SPINES, invariant, obstructs, portal, prereq, specializes } from './builders'
import {
  Q,
  cert,
  expInterval,
  iDiv,
  iMul,
  iScale,
  iStrictlyAbove,
  iStrictlyBelow,
  iSub,
  lnInterval,
  piInterval,
  piSquaredInterval,
  point,
  sqrtExact,
  type CertResult,
  type Interval,
  type QLike,
} from './kernels'

// ---------------------------------------------------------------------------
// 1. Heat exchangers: epsilon-NTU, counter-flow vs parallel-flow, fouling, LMTD
// ---------------------------------------------------------------------------

export interface BalancedExchangerResult {
  readonly ntu: Q
  readonly effectiveness: Q
  readonly dutyKw: Q
  readonly hotOutletK: Q
  readonly coldOutletK: Q
  readonly temperatureCrossed: boolean
}

/**
 * Balanced counter-flow heat exchanger (C_h = C_c = C):
 * effectiveness is purely rational, eps = N / (1 + N) with N = UA / C.
 */
export function balancedCounterFlowExchanger(
  tHotInK: QLike,
  tColdInK: QLike,
  capacityRateKwPerK: QLike,
  conductanceUaKwPerK: QLike,
): BalancedExchangerResult {
  const th = Q.of(tHotInK)
  const tc = Q.of(tColdInK)
  const c = Q.of(capacityRateKwPerK)
  const ua = Q.of(conductanceUaKwPerK)
  const ntu = ua.div(c)
  const eps = ntu.div(Q.ONE.add(ntu))
  const qMax = c.mul(th.sub(tc))
  const duty = eps.mul(qMax)
  const thOut = th.sub(duty.div(c))
  const tcOut = tc.add(duty.div(c))
  return {
    ntu,
    effectiveness: eps,
    dutyKw: duty,
    hotOutletK: thOut,
    coldOutletK: tcOut,
    temperatureCrossed: tcOut.gt(thOut),
  }
}

/**
 * General epsilon-NTU interval enclosure for parallel-flow vs counter-flow
 * across any capacity ratio Cr = C_min / C_max in [0, 1].
 */
export function parallelFlowEffectivenessInterval(ntu: QLike, capacityRatio: QLike): Interval {
  const n = Q.of(ntu)
  const cr = Q.of(capacityRatio)
  const e = expInterval(n.mul(Q.ONE.add(cr)).neg())
  return iDiv(iSub(point(1), e), point(Q.ONE.add(cr)))
}

export function counterFlowEffectivenessInterval(ntu: QLike, capacityRatio: QLike): Interval {
  const n = Q.of(ntu)
  const cr = Q.of(capacityRatio)
  if (cr.eq(1)) {
    const eps = n.div(Q.ONE.add(n))
    return point(eps)
  }
  const e = expInterval(n.mul(Q.ONE.sub(cr)).neg())
  return iDiv(iSub(point(1), e), iSub(point(1), iScale(e, cr)))
}

/**
 * Fouled exchanger spare-area calculation:
 *   - lumped total fouling resistance R_f_total (K/kW): 1/UA_target = 1/(U_clean A) + R_f_total
 *   - distributed unit-area fouling factor r_f'' (m^2 K/kW): 1/UA_target = (1/U_clean + r_f'') / A
 */
export function foulingRequiredAreaM2(
  cleanUKwPerM2K: QLike,
  targetUaKwPerK: QLike,
  lumpedResistanceKPerKw: QLike,
  unitAreaFoulingM2KPerKw: QLike,
): { readonly areaIfLumpedM2: Q; readonly areaIfDistributedM2: Q } {
  const u = Q.of(cleanUKwPerM2K)
  const uaTarget = Q.of(targetUaKwPerK)
  const rLumped = Q.of(lumpedResistanceKPerKw)
  const rUnit = Q.of(unitAreaFoulingM2KPerKw)
  const invCleanNeeded = uaTarget.inv().sub(rLumped)
  if (invCleanNeeded.sign() <= 0) throw new RangeError('NATSCI_FOULING_LUMPED_IMPOSSIBLE')
  return {
    areaIfLumpedM2: u.mul(invCleanNeeded).inv(),
    areaIfDistributedM2: uaTarget.mul(u.inv().add(rUnit)),
  }
}

/** Exact rational interval for LMTD = (dT1 - dT2) / ln(dT1 / dT2). */
export function lmtdInterval(dT1: QLike, dT2: QLike): Interval {
  const a = Q.of(dT1)
  const b = Q.of(dT2)
  if (a.sign() <= 0 || b.sign() <= 0) throw new RangeError('NATSCI_LMTD_NONPOSITIVE')
  if (a.eq(b)) return point(a)
  return iDiv(point(a.sub(b)), lnInterval(a.div(b)))
}

// ---------------------------------------------------------------------------
// 2. Brayton gas-turbine work collapse & optifab datacenter thermal/power stack
// ---------------------------------------------------------------------------

export interface BraytonCycleResult {
  readonly specificWorkOverCpT1: Q
  readonly optimalIsentropicTempRatioSquared: Q
  readonly optimalIsentropicTempRatio: Q | null
  readonly zeroWorkTempRatio: Q
  readonly idealThermalEfficiency: Q
}

/**
 * Real Brayton cycle with inlet temperature ratio h = T3 / T1, isentropic
 * pressure-temperature ratio t = r_p^((gamma-1)/gamma) > 1, and component
 * efficiencies eta_c, eta_t in (0, 1].
 */
export function braytonCyclePoint(
  inletTempRatioH: QLike,
  isentropicTempRatioT: QLike,
  etaCompressor: QLike = 1,
  etaTurbine: QLike = 1,
): BraytonCycleResult {
  const h = Q.of(inletTempRatioH)
  const t = Q.of(isentropicTempRatioT)
  const ec = Q.of(etaCompressor)
  const et = Q.of(etaTurbine)
  const turbineWork = et.mul(h).mul(Q.ONE.sub(t.inv()))
  const compressorWork = t.sub(1).div(ec)
  const optSq = ec.mul(et).mul(h)
  return {
    specificWorkOverCpT1: turbineWork.sub(compressorWork),
    optimalIsentropicTempRatioSquared: optSq,
    optimalIsentropicTempRatio: sqrtExact(optSq),
    zeroWorkTempRatio: optSq,
    idealThermalEfficiency: Q.ONE.sub(t.inv()),
  }
}

export interface DatacenterThermalBalance {
  readonly totalFacilityPowerKw: Q
  readonly pue: Q
  readonly coolantMassFlowKgPerS: Q
  readonly rejectedHeatKw: Q
  readonly warmWaterReturnK: Q
}

/** Coupled IT + cooling + distribution power & liquid-loop heat rejection (optifab model). */
export function optifabDatacenterBalance(
  itLoadKw: QLike,
  coolingCop: QLike,
  distributionLossFraction: QLike,
  coolantCpKjPerKgK: QLike,
  supplyTempK: QLike,
  deltaTK: QLike,
): DatacenterThermalBalance {
  const pIt = Q.of(itLoadKw)
  const cop = Q.of(coolingCop)
  const dist = pIt.mul(distributionLossFraction)
  const pCool = pIt.add(dist).div(cop)
  const pTotal = pIt.add(dist).add(pCool)
  const mDot = pIt.div(Q.of(coolantCpKjPerKgK).mul(deltaTK))
  return {
    totalFacilityPowerKw: pTotal,
    pue: pTotal.div(pIt),
    coolantMassFlowKgPerS: mDot,
    rejectedHeatKw: pIt.add(dist).add(pCool),
    warmWaterReturnK: Q.of(supplyTempK).add(deltaTK),
  }
}

// ---------------------------------------------------------------------------
// 3. Polymer viscoelasticity: Standard Linear Solid (Zener) & Prony passivity
// ---------------------------------------------------------------------------

export interface DmaPoint {
  readonly storageModulusMpa: Q
  readonly lossModulusMpa: Q
  readonly lossTangent: Q
}

/**
 * Standard linear solid (equilibrium spring E_inf in parallel with a Maxwell
 * arm of spring E_m = E_glassy - E_inf and relaxation time tau):
 *   E'(w) = E_inf + E_m (w tau)^2 / (1 + (w tau)^2)
 *   E''(w) = E_m (w tau) / (1 + (w tau)^2)
 */
export function zenerDma(eRubberyMpa: QLike, eGlassyMpa: QLike, tauSec: QLike, omegaRadPerS: QLike): DmaPoint {
  const eInf = Q.of(eRubberyMpa)
  const eM = Q.of(eGlassyMpa).sub(eInf)
  const wt = Q.of(omegaRadPerS).mul(tauSec)
  const denom = Q.ONE.add(wt.mul(wt))
  const storage = eInf.add(eM.mul(wt).mul(wt).div(denom))
  const loss = eM.mul(wt).div(denom)
  return {
    storageModulusMpa: storage,
    lossModulusMpa: loss,
    lossTangent: loss.div(storage),
  }
}

/** Prony series DMA check; negative branch weights can violate thermodynamic passivity (E'' < 0). */
export function pronyDma(
  eInf: QLike,
  branches: readonly { readonly weight: QLike; readonly tau: QLike }[],
  omega: QLike,
): DmaPoint & { readonly passiveAtOmega: boolean } {
  let storage = Q.of(eInf)
  let loss = Q.ZERO
  const w = Q.of(omega)
  for (const b of branches) {
    const wt = w.mul(b.tau)
    const d = Q.ONE.add(wt.mul(wt))
    const g = Q.of(b.weight)
    storage = storage.add(g.mul(wt).mul(wt).div(d))
    loss = loss.add(g.mul(wt).div(d))
  }
  return {
    storageModulusMpa: storage,
    lossModulusMpa: loss,
    lossTangent: loss.div(storage),
    passiveAtOmega: loss.sign() >= 0 && storage.sign() > 0,
  }
}

// ---------------------------------------------------------------------------
// 4. Composite laminates (CLT ABD & Tsai-Wu) and 45-deg CFRP truss retrofit
// ---------------------------------------------------------------------------

export interface CrossPlyLayer {
  readonly zBot: QLike
  readonly zTop: QLike
  readonly q11: QLike
  readonly q22: QLike
}

export interface CrossPlyAbdSummary {
  readonly A11: Q
  readonly A22: Q
  readonly B11: Q
  readonly B22: Q
  readonly D11: Q
  readonly D22: Q
  readonly symmetricZeroCoupling: boolean
  readonly bendingRatioD11OverD22: Q
}

export function crossPlyAbd(plies: readonly CrossPlyLayer[]): CrossPlyAbdSummary {
  let A11 = Q.ZERO
  let A22 = Q.ZERO
  let B11 = Q.ZERO
  let B22 = Q.ZERO
  let D11 = Q.ZERO
  let D22 = Q.ZERO
  for (const p of plies) {
    const z0 = Q.of(p.zBot)
    const z1 = Q.of(p.zTop)
    const q11 = Q.of(p.q11)
    const q22 = Q.of(p.q22)
    const dz1 = z1.sub(z0)
    const dz2 = z1.pow(2).sub(z0.pow(2)).div(2)
    const dz3 = z1.pow(3).sub(z0.pow(3)).div(3)
    A11 = A11.add(q11.mul(dz1))
    A22 = A22.add(q22.mul(dz1))
    B11 = B11.add(q11.mul(dz2))
    B22 = B22.add(q22.mul(dz2))
    D11 = D11.add(q11.mul(dz3))
    D22 = D22.add(q22.mul(dz3))
  }
  return {
    A11,
    A22,
    B11,
    B22,
    D11,
    D22,
    symmetricZeroCoupling: B11.isZero() && B22.isZero(),
    bendingRatioD11OverD22: D11.div(D22),
  }
}

/** Exact Tsai-Wu orthotropic ply failure index under plane stress (sigma1, sigma2, tau12). */
export function tsaiWuFailureIndex(
  xt: QLike,
  xc: QLike,
  yt: QLike,
  yc: QLike,
  s12: QLike,
  sigma1: QLike,
  sigma2: QLike,
  tau12: QLike,
  f12InteractionZero = true,
): { readonly index: Q; readonly failed: boolean } {
  const Xt = Q.of(xt)
  const Xc = Q.of(xc)
  const Yt = Q.of(yt)
  const Yc = Q.of(yc)
  const S = Q.of(s12)
  const s1 = Q.of(sigma1)
  const s2 = Q.of(sigma2)
  const t = Q.of(tau12)
  const F1 = Xt.inv().sub(Xc.inv())
  const F2 = Yt.inv().sub(Yc.inv())
  const F11 = Xt.mul(Xc).inv()
  const F22 = Yt.mul(Yc).inv()
  const F66 = S.mul(S).inv()
  const F12 = f12InteractionZero ? Q.ZERO : F11.mul(F22).neg()
  const idx = F1.mul(s1)
    .add(F2.mul(s2))
    .add(F11.mul(s1).mul(s1))
    .add(F22.mul(s2).mul(s2))
    .add(F12.mul(2).mul(s1).mul(s2))
    .add(F66.mul(t).mul(t))
  return { index: idx, failed: idx.ge(1) }
}

// ---------------------------------------------------------------------------
// 5. Lame thick-walled pressure vessels, Euler buckling & Griffith/Paris fracture
// ---------------------------------------------------------------------------

export interface LameBoreAudit {
  readonly thinWallHoopMpa: Q
  readonly thinWallMarginMpa: Q
  readonly radialBoreMpa: Q
  readonly hoopBoreMpa: Q
  readonly axialClosedEndMpa: Q
  readonly trescaStressMpa: Q
  readonly trescaMarginMpa: Q
  readonly vonMisesSquaredMarginMpa2: Q
  readonly thinWallNonConservative: boolean
}

/**
 * Exact closed-end Lame pressure-vessel stresses at the inner bore r = a under
 * internal pressure p_i (p_o = 0), compared against thin-wall p_i a / t.
 */
export function lameThickWallBoreAudit(
  innerRadiusMm: QLike,
  wallThicknessMm: QLike,
  internalPressureMpa: QLike,
  yieldStrengthMpa: QLike,
): LameBoreAudit {
  const a = Q.of(innerRadiusMm)
  const t = Q.of(wallThicknessMm)
  const b = a.add(t)
  const p = Q.of(internalPressureMpa)
  const sy = Q.of(yieldStrengthMpa)
  const a2 = a.mul(a)
  const b2 = b.mul(b)
  const diff = b2.sub(a2)
  const thinHoop = p.mul(a).div(t)
  const radial = p.neg()
  const hoop = p.mul(b2.add(a2)).div(diff)
  const axial = p.mul(a2).div(diff)
  const tresca = hoop.sub(radial)
  const vm2 = hoop.sub(radial).pow(2).add(radial.sub(axial).pow(2)).add(axial.sub(hoop).pow(2)).div(2)
  return {
    thinWallHoopMpa: thinHoop,
    thinWallMarginMpa: sy.sub(thinHoop),
    radialBoreMpa: radial,
    hoopBoreMpa: hoop,
    axialClosedEndMpa: axial,
    trescaStressMpa: tresca,
    trescaMarginMpa: sy.sub(tresca),
    vonMisesSquaredMarginMpa2: sy.pow(2).sub(vm2),
    thinWallNonConservative: sy.sub(thinHoop).gt(0) && sy.sub(tresca).lt(0),
  }
}

/** Euler elastic buckling stress pi^2 E / slenderness^2 vs compressive yield ceiling. */
export function eulerVsYieldColumn(
  youngsModulusMpa: QLike,
  yieldStrengthMpa: QLike,
  slenderness: QLike,
): {
  readonly eulerStressMpa: Interval
  readonly yieldCeilingMpa: Q
  readonly mode: 'elastic_buckling' | 'yield_crushing' | 'transition'
} {
  const factor = Q.of(youngsModulusMpa).div(Q.of(slenderness).pow(2))
  const euler = iScale(piSquaredInterval(), factor)
  const sy = Q.of(yieldStrengthMpa)
  const mode = iStrictlyBelow(euler, sy)
    ? 'elastic_buckling'
    : iStrictlyAbove(euler, sy)
      ? 'yield_crushing'
      : 'transition'
  return { eulerStressMpa: euler, yieldCeilingMpa: sy, mode }
}

/**
 * Exact root-free Griffith/Irwin Mode-I fracture screen:
 * compares K_I^2 = Y^2 sigma^2 pi a (interval via pi) against K_Ic^2.
 */
export function irwinFractureSquaredCheck(
  geometryFactorY: QLike,
  tensileStressMpa: QLike,
  halfCrackMeters: QLike,
  toughnessMpaSqrtM: QLike,
): {
  readonly kSquaredOverPi: Q
  readonly kSquaredMpa2M: Interval
  readonly resistanceSquaredMpa2M: Q
  readonly fractures: boolean
} {
  const coeff = Q.of(geometryFactorY).pow(2).mul(Q.of(tensileStressMpa).pow(2)).mul(halfCrackMeters)
  const k2 = iScale(piInterval(), coeff)
  const kic2 = Q.of(toughnessMpaSqrtM).pow(2)
  return {
    kSquaredOverPi: coeff,
    kSquaredMpa2M: k2,
    resistanceSquaredMpa2M: kic2,
    fractures: iStrictlyAbove(k2, kic2),
  }
}

/**
 * Paris fatigue crack-growth life N = integral_{a0}^{af} da / (C (Y dSigma sqrt(pi a))^m)
 * for even integer exponent m >= 4 (so pi^(m/2) is a pure power of pi and a^(1 - m/2) integrates rationally!).
 */
export function parisFatigueCyclesInterval(
  parisC: QLike,
  exponentEvenM: number,
  geometryFactorY: QLike,
  stressRangeMpa: QLike,
  aInitialM: QLike,
  aFinalM: QLike,
): Interval {
  if (exponentEvenM < 4 || exponentEvenM % 2 !== 0) {
    throw new RangeError('NATSCI_PARIS_EVEN_EXPONENT_AT_LEAST_4')
  }
  const halfM = exponentEvenM / 2
  const p = halfM - 1 // integral of a^(-halfM) da = (a0^(-p) - af^(-p)) / p
  const numer = Q.of(aInitialM).pow(-p).sub(Q.of(aFinalM).pow(-p)).div(p)
  const denomCoeff = Q.of(parisC).mul(Q.of(geometryFactorY).mul(stressRangeMpa).pow(exponentEvenM))
  let piPow = piInterval()
  for (let i = 1; i < halfM; i++) piPow = iMul(piPow, piInterval())
  return iDiv(point(numer.div(denomCoeff)), piPow)
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export function askaPhysicalCertificates(): CertResult[] {
  const out: CertResult[] = []

  // 1. Heat exchanger epsilon-NTU counter-flow (2/3) vs fouled (4/7) vs parallel-flow (< 1/2) & LMTD bounds
  const cleanCf = balancedCounterFlowExchanger(400, 300, 2, 4)
  const fouledCf = balancedCounterFlowExchanger(400, 300, 2, '8/3')
  const pf2 = parallelFlowEffectivenessInterval(2, 1)
  const spare = foulingRequiredAreaM2('1/2', 4, '1/8', 1)
  const lmtd = lmtdInterval(40, 10)
  out.push(
    cert(
      'cert.natsci.heat-exchanger-counterflow-vs-parallel',
      'exact',
      'At N = 2 balanced counter-flow delivers eps = 2/3 (400/3 kW, cold outlet 1100/3 K > hot outlet 1000/3 K), fouling drops eps to 4/7 (spare area 16 m^2 lumped vs 12 m^2 distributed), parallel-flow is strictly < 1/2, and LMTD(40,10) lies strictly between 20 K and 25 K',
      cleanCf.effectiveness.eq('2/3') &&
        cleanCf.dutyKw.eq('400/3') &&
        cleanCf.temperatureCrossed &&
        fouledCf.effectiveness.eq('4/7') &&
        fouledCf.dutyKw.eq('800/7') &&
        iStrictlyBelow(pf2, Q.HALF) &&
        spare.areaIfLumpedM2.eq(16) &&
        spare.areaIfDistributedM2.eq(12) &&
        iStrictlyAbove(lmtd, 20) &&
        iStrictlyBelow(lmtd, 25),
      {
        cleanCounterFlowEps: cleanCf.effectiveness,
        fouledCounterFlowEps: fouledCf.effectiveness,
        parallelFlowAtN2: pf2,
        spareAreaLumpedVsDistributed: `${spare.areaIfLumpedM2} vs ${spare.areaIfDistributedM2}`,
      },
    ),
  )

  // 2. Brayton work collapse & optifab datacenter PUE / warm-water heat rejection
  const idealPeak = braytonCyclePoint('25/4', '5/2', 1, 1)
  const idealZero = braytonCyclePoint('25/4', '25/4', 1, 1)
  const realPeak = braytonCyclePoint('25/4', 2, '4/5', '4/5')
  const realZero = braytonCyclePoint('25/4', 4, '4/5', '4/5')
  const dc = optifabDatacenterBalance(1000, 10, '1/50', 4, 305, 10)
  out.push(
    cert(
      'cert.natsci.brayton-work-collapse-optifab',
      'exact',
      'At T3/T1 = 25/4, 80% turbomachinery efficiencies drop peak work from 9/4 (at t = 5/2) to 5/4 (at t = 2) and collapse net work to 0 at t = 4; optifab 1 MW IT pod at COP 10 and 2% bus loss achieves PUE = 561/500 = 1.122',
      idealPeak.specificWorkOverCpT1.eq('9/4') &&
        idealZero.specificWorkOverCpT1.isZero() &&
        realPeak.specificWorkOverCpT1.eq('5/4') &&
        realZero.specificWorkOverCpT1.isZero() &&
        dc.pue.eq('561/500') &&
        dc.coolantMassFlowKgPerS.eq(25),
      {
        idealPeakWork: idealPeak.specificWorkOverCpT1,
        realPeakWork: realPeak.specificWorkOverCpT1,
        optifabPue: dc.pue,
      },
    ),
  )

  // 3. Zener viscoelastic two-peak specimen & negative-Prony passivity violation (-91/101 MPa)
  const z2 = zenerDma(1, 4, '1/4', 2)
  const z4 = zenerDma(1, 4, '1/4', 4)
  const passiveViolation = pronyDma(2, [
    { weight: 1, tau: 1 },
    { weight: -2, tau: '1/10' },
  ], 10)
  out.push(
    cert(
      'cert.natsci.polymer-zener-two-peaks-passivity',
      'exact',
      'Zener solid (E_inf=1, E_g=4 MPa, tau=1/4 s) peaks in tan(delta) = 3/4 at 2 rad/s (E\'=8/5, E\'\'=6/5) while loss modulus peaks at 4 rad/s (E\'=5/2, E\'\'=3/2, tan(delta)=3/5); signed Prony branch gives E\'\' = -91/101 MPa < 0 despite E\' > 0',
      z2.storageModulusMpa.eq('8/5') &&
        z2.lossModulusMpa.eq('6/5') &&
        z2.lossTangent.eq('3/4') &&
        z4.storageModulusMpa.eq('5/2') &&
        z4.lossModulusMpa.eq('3/2') &&
        z4.lossTangent.eq('3/5') &&
        z2.lossTangent.gt(z4.lossTangent) &&
        z4.lossModulusMpa.gt(z2.lossModulusMpa) &&
        passiveViolation.lossModulusMpa.eq('-91/101') &&
        passiveViolation.storageModulusMpa.gt(0) &&
        !passiveViolation.passiveAtOmega,
      {
        tanDeltaAt2: z2.lossTangent,
        lossAt4Mpa: z4.lossModulusMpa,
        signedPronyLossMpa: passiveViolation.lossModulusMpa,
      },
    ),
  )

  // 4. CLT ABD [0/90]_s vs [90/0]_s (47/9 -> 9/47 at unchanged A and B = 0) vs asymmetric warpage + Tsai-Wu
  const outer0 = crossPlyAbd([
    { zBot: -2, zTop: -1, q11: 20, q22: 1 },
    { zBot: -1, zTop: 0, q11: 1, q22: 20 },
    { zBot: 0, zTop: 1, q11: 1, q22: 20 },
    { zBot: 1, zTop: 2, q11: 20, q22: 1 },
  ])
  const inner0 = crossPlyAbd([
    { zBot: -2, zTop: -1, q11: 1, q22: 20 },
    { zBot: -1, zTop: 0, q11: 20, q22: 1 },
    { zBot: 0, zTop: 1, q11: 20, q22: 1 },
    { zBot: 1, zTop: 2, q11: 1, q22: 20 },
  ])
  const unsym = crossPlyAbd([
    { zBot: -2, zTop: -1, q11: 20, q22: 1 },
    { zBot: -1, zTop: 0, q11: 1, q22: 20 },
    { zBot: 0, zTop: 1, q11: 20, q22: 1 },
    { zBot: 1, zTop: 2, q11: 1, q22: 20 },
  ])
  const twSafe = tsaiWuFailureIndex(1500, 1200, 50, 200, 70, 600, 20, 35)
  const twFail = tsaiWuFailureIndex(1500, 1200, 50, 200, 70, 600, 45, 35)
  out.push(
    cert(
      'cert.natsci.clt-abd-stacking-tsai-wu',
      'exact',
      'Moving 0-deg plies from outside to inside keeps A11 = A22 = 42 and B = 0, while flipping D11/D22 from 47/9 to 9/47; asymmetric [0/90/0/90] gives nonzero B11 = -19 thermal-warpage coupling; transverse tension triggers Tsai-Wu first-ply failure',
      outer0.A11.eq(inner0.A11) &&
        outer0.symmetricZeroCoupling &&
        inner0.symmetricZeroCoupling &&
        outer0.bendingRatioD11OverD22.eq('47/9') &&
        inner0.bendingRatioD11OverD22.eq('9/47') &&
        !unsym.symmetricZeroCoupling &&
        !twSafe.failed &&
        twFail.failed,
      {
        inPlaneA11: outer0.A11,
        outerBendingRatio: outer0.bendingRatioD11OverD22,
        innerBendingRatio: inner0.bendingRatioD11OverD22,
        asymmetricB11: unsym.B11,
      },
    ),
  )

  // 5. Lame thick-wall bore stress vs thin-wall non-conservatism & Euler-vs-yield column buckling
  const vessel = lameThickWallBoreAudit(50, 5, 10, 103)
  const stubbyCol = eulerVsYieldColumn(200000, 250, 40)
  const slenderCol = eulerVsYieldColumn(200000, 250, 120)
  out.push(
    cert(
      'cert.natsci.lame-thick-wall-euler-buckling',
      'exact',
      'At a = 50 mm, t = 5 mm, p = 10 MPa, thin-wall predicts 100 MPa (+3 MPa margin below 103 MPa), whereas exact Lame bore gives hoop 2210/21 MPa and Tresca margin -257/21 MPa (yielded, while von Mises^2 margin is +95423/147 MPa^2); slenderness 40 crushes by yield while 120 buckles elastically',
      vessel.thinWallHoopMpa.eq(100) &&
        vessel.hoopBoreMpa.eq('2210/21') &&
        vessel.axialClosedEndMpa.eq('1000/21') &&
        vessel.trescaMarginMpa.eq('-257/21') &&
        vessel.vonMisesSquaredMarginMpa2.eq('95423/147') &&
        vessel.thinWallNonConservative &&
        stubbyCol.mode === 'yield_crushing' &&
        slenderCol.mode === 'elastic_buckling',
      {
        thinWallMpa: vessel.thinWallHoopMpa,
        lameHoopMpa: vessel.hoopBoreMpa,
        trescaMarginMpa: vessel.trescaMarginMpa,
        vonMisesSquaredMargin: vessel.vonMisesSquaredMarginMpa2,
      },
    ),
  )

  // 6. Griffith/Irwin size-effect fracture (144 pi -> 288 pi crossing 900) & Paris fatigue cycles
  const crack10mm = irwinFractureSquaredCheck('6/5', 100, '1/100', 30)
  const crack20mm = irwinFractureSquaredCheck('6/5', 100, '1/50', 30)
  const paris = parisFatigueCyclesInterval('1/100000000000', 4, 1, 100, '1/1000', '2/1000')
  out.push(
    cert(
      'cert.natsci.griffith-irwin-paris-fracture',
      'exact',
      'At 100 MPa (< 1/4 of 450 MPa yield), Y = 6/5 and K_Ic = 30 MPa sqrt(m), growing half-crack from 10 mm to 20 mm takes K_I^2 from 144 pi (< 900) to 288 pi (> 900), triggering brittle fracture without yielding, and Paris m = 4 life encloses 500000/pi^2 in (50000, 51000)',
      crack10mm.kSquaredOverPi.eq(144) &&
        !crack10mm.fractures &&
        crack20mm.kSquaredOverPi.eq(288) &&
        crack20mm.fractures &&
        iStrictlyAbove(paris, 50000) &&
        iStrictlyBelow(paris, 51000),
      {
        k2At10mmOverPi: crack10mm.kSquaredOverPi,
        k2At20mmOverPi: crack20mm.kSquaredOverPi,
        resistanceSquared: crack20mm.resistanceSquaredMpa2M,
        parisCyclesInterval: paris,
      },
    ),
  )

  return out
}

// ---------------------------------------------------------------------------
// Graph content
// ---------------------------------------------------------------------------

export const ASKA_IDS = {
  counterflowExchange: 'inv.counterflow-exchange',
  viscoelasticRelaxation: 'inv.viscoelastic-relaxation',
  tensorEquilibriumFailure: 'inv.stress-tensor-stability-fracture',
  soupSpoons: 'portal.natsci.soup-spoons-conduction',
  stoneRock: 'portal.natsci.stone-marble-compression',
  parallelExchanger: 'portal.natsci.heat-exchanger-parallel-flow',
  counterExchanger: 'portal.natsci.heat-exchanger-counter-flow',
  braytonOptifab: 'portal.natsci.brayton-rankine-optifab',
  polymerZener: 'portal.natsci.polymer-viscoelastic-zener',
  cltCfrp: 'portal.natsci.composite-clt-cfrp-truss',
  thinWallVessel: 'portal.natsci.pressure-vessel-thin-wall',
  lameBuckling: 'portal.natsci.pressure-vessel-lame-buckling',
  griffithParis: 'portal.natsci.fracture-griffith-paris-lbb',
} as const

export const ASKA_INVARIANTS: readonly InvariantNode[] = [
  invariant({
    id: ASKA_IDS.counterflowExchange,
    title: 'Counter-current gradient maintenance (epsilon-NTU)',
    summary: 'Opposing flow directions preserve a positive driving difference along the entire exchange surface, lifting balanced transfer effectiveness from the 1/2 co-current mixing ceiling to N/(1 + N) -> 1.',
    structuralStatement: 'Balanced counter-flow: eps = N/(1 + N) -> 1 as N = UA/C -> inf (allowing T_c,out > T_h,out); balanced parallel-flow: eps = (1 - e^{-2N})/2 < 1/2.',
    operatorSignature: 'two-point boundary linear transport operator',
    tier: 4,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.lifePhysiology, NATSCI_SPINES.balance],
    projections: [
      { lens: LENS.industry, title: 'Counter-flow heat exchanger & LMTD', phenomenon: 'Cold stream exits hotter than hot stream outlet', observables: ['NTU', 'effectiveness', 'LMTD'] },
      { lens: LENS.life, title: 'Renal vasa recta & gill counter-current exchange', phenomenon: 'Oxygen and osmolarity transfer past 50% equilibrium', observables: ['venous vs arterial concentration', 'extraction fraction'] },
    ],
    tags: ['thermodynamics', 'transport'],
  }),
  invariant({
    id: ASKA_IDS.viscoelasticRelaxation,
    title: 'First-order viscoelastic & RC compliance relaxation',
    summary: 'Coupling elastic/capacitive storage with dissipative dashpot/resistive leakage produces exponential stress/pressure memory exp(-t/tau) and rational Debye frequency dispersion.',
    structuralStatement: 'tau dy/dt + y = u(t); discrete step y_{k+1} = a y_k + (1 - a) u_k; frequency response G*(i w) = G_inf + G_m (i w tau)/(1 + i w tau) with E\'\'(w) >= 0 by passivity.',
    operatorSignature: 'passive rational positive-real resolvent',
    tier: 4,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.lifePhysiology, NATSCI_SPINES.balance],
    projections: [
      { lens: LENS.industry, title: 'Maxwell / Kelvin-Voigt / Zener elastomer mounts', phenomenon: 'Distinct loss-tangent and loss-modulus peaks', observables: ['storage modulus E\'', 'loss modulus E\'\'', 'tan(delta)'] },
      { lens: LENS.life, title: 'Arterial Windkessel diastolic pressure decay', phenomenon: 'Aortic compliance smooths systolic stroke pulses', observables: ['pulse pressure', 'RC time constant'] },
    ],
    tags: ['viscoelasticity', 'relaxation'],
  }),
  invariant({
    id: ASKA_IDS.tensorEquilibriumFailure,
    title: '3D stress resolution, buckling bifurcation & energy-release fracture',
    summary: 'Structural safety is governed simultaneously by full 3D radial/hoop/axial stress invariants, geometric elastic stability eigenvalues, and crack-tip strain-energy release rate.',
    structuralStatement: 'Lame bore hoop/radial shear p(2 b^2)/(b^2 - a^2); Euler bifurcation pi^2 E / lambda^2; Griffith/Irwin K_I^2 = Y^2 sigma^2 pi a < K_Ic^2.',
    operatorSignature: 'coupled yield-surface / spectral-buckling / fracture envelope',
    tier: 5,
    spines: [NATSCI_SPINES.chemistryEnergy, NATSCI_SPINES.constraints],
    tags: ['structures', 'fracture', 'composites'],
  }),
]

export const ASKA_PORTALS: readonly DomainPortal[] = [
  portal({
    id: ASKA_IDS.soupSpoons,
    title: 'Soup Spoons thermal conduction (Ember)',
    summary: 'Heat flows from hot soup down a metal spoon handle much faster than wood because thermal conductance drives flux proportional to temperature difference.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [ASKA_IDS.counterflowExchange],
    phenomenon: 'Metal spoon handle warms in hot soup while wood stays cool',
    observables: ['handle warmth', 'material conductance', 'temperature gap'],
    validRegime: '1D conductive heat transfer',
    edumonRef: { entityKind: 'lesson', companionId: 'ember', lessonIndex: 0 },
  }),
  portal({
    id: ASKA_IDS.stoneRock,
    title: 'Marble Below pressure & rock strength (Stone)',
    summary: 'Deep rock carries pressure from all sides and can deform ductilely or fracture cleanly depending on stress state and flaws.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [ASKA_IDS.tensorEquilibriumFailure],
    phenomenon: 'Limestone under deep heat and pressure transforms into marble',
    observables: ['overburden pressure', 'crack vs flow'],
    validRegime: 'Triaxial compression vs brittle tension',
    edumonRef: { entityKind: 'lesson', companionId: 'stone', lessonIndex: 2 },
  }),
  portal({
    id: ASKA_IDS.parallelExchanger,
    title: 'Parallel-flow co-current heat exchanger',
    summary: 'Entering at the same end gives rapid initial heat transfer, but both streams approach a shared outlet temperature and can never exceed 50% balanced effectiveness.',
    lens: LENS.industry,
    tier: 3,
    invariantIds: [ASKA_IDS.counterflowExchange],
    phenomenon: 'Co-current streams equilibrate toward their mean temperature',
    observables: ['inlet temperatures', 'outlet temperatures', 'effectiveness'],
    validRegime: 'Duties safely below the co-current mixing limit',
    sourceRepo: 'aska-physical/heat-exchanger-ntu-lmtd-certs',
  }),
  portal({
    id: ASKA_IDS.counterExchanger,
    title: 'Counter-flow epsilon-NTU heat exchanger and fouling',
    summary: 'At N = 2 balanced counter-flow achieves eps = 2/3 (cold outlet 1100/3 K > hot outlet 1000/3 K), and spare area depends on lumped (16 m^2) vs distributed (12 m^2) fouling.',
    lens: LENS.industry,
    tier: 5,
    invariantIds: [ASKA_IDS.counterflowExchange],
    phenomenon: 'Industrial recuperators, fouling spare-area sizing and LMTD bounds',
    observables: ['NTU', 'effectiveness', 'LMTD', 'fouling resistance'],
    validRegime: 'Steady single-pass adiabatic exchanger with positive conductance',
    sourceRepo: 'aska-physical/heat-exchanger-ntu-lmtd-certs',
  }),
  portal({
    id: ASKA_IDS.braytonOptifab,
    title: 'Brayton peak-work pressure ratio and optifab datacenter stack',
    summary: 'Raising compressor pressure ratio past sqrt(eta_c eta_t T3/T1) cuts net shaft work to zero despite higher ideal Carnot ratio; optifab couples power, warm-water cooling and structural shells into one verified campus.',
    lens: LENS.industry,
    tier: 6,
    invariantIds: [ASKA_IDS.counterflowExchange],
    phenomenon: 'Gas-turbine work collapse and coupled datacenter PUE/heat rejection',
    observables: ['pressure-temperature ratio t', 'net specific work', 'PUE', 'coolant delta-T'],
    validRegime: 'Steady Brayton Brayton/Rankine loop and steady IT heat load',
    sourceRepo: 'aska-physical/gas-turbine-brayton-rankine-cycle-certs',
    tags: ['repo:aska-physical/optifab'],
  }),
  portal({
    id: ASKA_IDS.polymerZener,
    title: 'Maxwell, Kelvin-Voigt and Zener polymer viscoelasticity',
    summary: 'A Zener vibration mount peaks in loss tangent (3/4 at 2 rad/s) below the frequency where its loss modulus peaks (3/2 MPa at 4 rad/s); negative Prony branches violate passivity.',
    lens: LENS.industry,
    tier: 5,
    invariantIds: [ASKA_IDS.viscoelasticRelaxation],
    phenomenon: 'Elastomer vibration damping and Prony relaxation-spectrum checks',
    observables: ['storage modulus', 'loss modulus', 'loss tangent', 'cycle energy'],
    validRegime: 'Linear small-strain harmonic and step viscoelasticity',
    sourceRepo: 'aska-physical/polymer-viscoelastic-maxwell-kelvin-certs',
  }),
  portal({
    id: ASKA_IDS.cltCfrp,
    title: 'Classical Lamination ABD, Tsai-Wu failure and CFRP truss retrofits',
    summary: 'Stacking sequence flips bending stiffness D11/D22 from 47/9 to 9/47 at identical in-plane A; truss-anchored 45-deg CFRP ties prevent premature debonding on concrete beams and columns.',
    lens: LENS.industry,
    tier: 6,
    invariantIds: [ASKA_IDS.tensorEquilibriumFailure],
    phenomenon: 'Carbon-fiber composite layup design, cure warpage and structural retrofits',
    observables: ['A, B, D matrices', 'Tsai-Wu failure index', 'debonding strain'],
    validRegime: 'Kirchhoff-Love laminate kinematics before post-first-ply delamination',
    sourceRepo: 'aska-physical/composite-laminate-clt-tsai-wu-certs',
    tags: ['repo:aska-physical/cfrp-truss'],
  }),
  portal({
    id: ASKA_IDS.thinWallVessel,
    title: 'Thin-wall hoop-stress estimate p R / t',
    summary: 'Averaging hoop force across wall thickness t gives p R / t, the first pressure-vessel formula taught in mechanics.',
    lens: LENS.industry,
    tier: 3,
    invariantIds: [ASKA_IDS.tensorEquilibriumFailure],
    phenomenon: 'Quick membrane sizing of thin shells and pipes',
    observables: ['radius R', 'wall thickness t', 'pressure p'],
    validRegime: 'Very thin shells (R / t >> 20) with ample safety factor against bore shear',
    sourceRepo: 'aska-physical/pressure-vessel-lame-buckling-certs',
  }),
  portal({
    id: ASKA_IDS.lameBuckling,
    title: 'Lame thick-walled pressure vessels and Euler-vs-yield buckling',
    summary: 'At R/t = 10 (50 mm bore, 5 mm wall, 10 MPa), bore radial compression (-10 MPa) and Lame hoop tension (2210/21 MPa) push Tresca stress to 2420/21 MPa, exceeding 103 MPa yield where thin-wall claims +3 MPa reserve.',
    lens: LENS.industry,
    tier: 5,
    invariantIds: [ASKA_IDS.tensorEquilibriumFailure],
    phenomenon: 'Triaxial bore yielding and column slenderness bifurcation',
    observables: ['radial/hoop/axial principal stresses', 'Tresca vs von Mises margin', 'slenderness ratio'],
    validRegime: 'Isotropic linear-elastic cylinder and pinned/fixed columns up to first yield',
    sourceRepo: 'aska-physical/pressure-vessel-lame-buckling-certs',
    tags: ['repo:aska-physical/structural-buckling-euler-certs'],
  }),
  portal({
    id: ASKA_IDS.griffithParis,
    title: 'Griffith-Irwin fracture, Paris fatigue and leak-before-break',
    summary: 'Doubling a crack from 10 to 20 mm at 100 MPa (< sigma_y/4) pushes K_I^2 from 144 pi to 288 pi > 900 MPa^2 m; safety requires through-wall leak detection before critical crack length.',
    lens: LENS.industry,
    tier: 6,
    invariantIds: [ASKA_IDS.tensorEquilibriumFailure],
    phenomenon: 'Brittle fast fracture below nominal yield and fatigue crack growth',
    observables: ['crack half-length a', 'stress intensity K_I', 'fatigue cycle count', 'wall thickness'],
    validRegime: 'Small-scale yielding (linear-elastic fracture mechanics)',
    sourceRepo: 'aska-physical/fracture-mechanics-griffith-paris-certs',
  }),
]

const PARALLEL_FLOW_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.parallel-flow-50pct-ceiling',
  title: 'Balanced parallel-flow effectiveness ceiling of 1/2',
  summary: 'Adding arbitrarily large heat-transfer area to a balanced parallel-flow exchanger can never push effectiveness to 50% or cross outlet temperatures.',
  regimeBoundary: 'Required balanced effectiveness >= 1/2 (or T_cold,out > T_hot,out)',
  violatedInvariant: 'Opposing stream directions needed to maintain positive local dT past the midpoint',
  validSubRegime: 'eps < (1 - e^{-2N})/2 < 1/2',
  counterexampleWitness: {
    description: '400 K and 300 K inlets at C_h = C_c = 2 kW/K, target duty 400/3 kW (eps = 2/3): counter-flow succeeds at N = 2 (8 m^2), while parallel-flow caps at 100 kW (350 K / 350 K) even at infinite area',
    minimalInput: { tHotIn: '400', tColdIn: '300', cRate: '2', targetDutyKw: '400/3' },
    naivePrediction: 'adding more surface area in parallel flow reaches 400/3 kW',
    actualOutcome: 'parallel-flow duty strictly < 100 kW at every finite area',
  },
}

const THIN_WALL_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.thin-wall-hoop-nonconservative',
  title: 'Thin-wall pR/t non-conservatism at R/t = 10',
  summary: 'Even at the textbook R/t = 10 boundary, ignoring inner-surface hoop peaking and -p radial compression underpredicts bore shear stress by over 15%.',
  regimeBoundary: 'Thick or moderate walls (R/t <= 20) near first yield',
  violatedInvariant: 'Uniform hoop stress across wall and negligible radial compressive traction at bore',
  validSubRegime: 'Membrane limit t/R -> 0 far below yield',
  counterexampleWitness: {
    description: 'a = 50 mm, t = 5 mm, p = 10 MPa, sigma_y = 103 MPa: thin-wall gives 100 MPa (+3 MPa safe), exact Lame bore gives hoop 2210/21 MPa and Tresca 2420/21 MPa (margin -257/21 MPa < 0)',
    minimalInput: { innerRadiusMm: '50', wallMm: '5', pressureMpa: '10', yieldMpa: '103' },
    naivePrediction: 'safe with +3 MPa margin',
    actualOutcome: 'first yield exceeded at bore (Tresca margin -257/21 MPa)',
  },
}

const BRITTLE_FRACTURE_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.yield-check-misses-brittle-fracture',
  title: 'Nominal stress < sigma_y/4 still fractures at critical crack size',
  summary: 'Checking unnotched yield strength sigma < sigma_y misses crack-tip singularity K_I = Y sigma sqrt(pi a), which grows with crack length even at fixed load.',
  regimeBoundary: 'a >= (1/pi) (K_Ic / (Y sigma))^2',
  violatedInvariant: 'Flaw-free continuum stress assumption',
  validSubRegime: 'Flaw size well below Irwin critical crack length and leak-before-break satisfied',
  counterexampleWitness: {
    description: 'sigma = 100 MPa (< 450/4 MPa), Y = 6/5, K_Ic = 30 MPa sqrt(m): safe at a = 10 mm (K_I^2 = 144 pi < 900), fractures at a = 20 mm (K_I^2 = 288 pi > 900)',
    minimalInput: { stressMpa: '100', yieldMpa: '450', crackMm: '20', toughness: '30' },
    naivePrediction: 'safe by safety factor 4.5 against yield',
    actualOutcome: 'unstable Mode-I fracture (288 pi > 900)',
  },
}

export const ASKA_EDGES: readonly ConceptEdge[] = [
  prereq(ASKA_IDS.soupSpoons, ASKA_IDS.counterflowExchange, 'Conductive heat flux across a temperature gap'),
  specializes(ASKA_IDS.counterflowExchange, ASKA_IDS.parallelExchanger, 'Co-current stream arrangement'),
  obstructs(ASKA_IDS.parallelExchanger, ASKA_IDS.counterExchanger, PARALLEL_FLOW_OBSTRUCTION),
  prereq(ASKA_IDS.parallelExchanger, ASKA_IDS.counterExchanger, 'Reversing one stream removes the 50% mixing ceiling'),
  prereq(ASKA_IDS.counterExchanger, ASKA_IDS.braytonOptifab, 'Recuperators and datacenter liquid-cooling heat rejection'),
  prereq(ASKA_IDS.soupSpoons, ASKA_IDS.viscoelasticRelaxation, 'Dissipative relaxation time constant', 0.4),
  specializes(ASKA_IDS.viscoelasticRelaxation, ASKA_IDS.polymerZener, 'Spring-dashpot elastomer storage and loss moduli'),
  prereq(ASKA_IDS.stoneRock, ASKA_IDS.tensorEquilibriumFailure, '3D stress state decides flow vs fracture'),
  specializes(ASKA_IDS.tensorEquilibriumFailure, ASKA_IDS.thinWallVessel, 'Membrane equilibrium average hoop stress'),
  obstructs(ASKA_IDS.thinWallVessel, ASKA_IDS.lameBuckling, THIN_WALL_OBSTRUCTION),
  prereq(ASKA_IDS.thinWallVessel, ASKA_IDS.lameBuckling, 'Radial equilibrium across finite wall thickness'),
  prereq(ASKA_IDS.lameBuckling, ASKA_IDS.cltCfrp, 'Anisotropic laminate stiffness and CFRP column/beam confinement'),
  prereq(ASKA_IDS.lameBuckling, ASKA_IDS.griffithParis, 'Crack-tip singularity and leak-before-break on pressurized shells'),
  obstructs(ASKA_IDS.lameBuckling, ASKA_IDS.griffithParis, BRITTLE_FRACTURE_OBSTRUCTION),
]
