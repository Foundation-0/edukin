/**
 * Optics and balance: from Fluxi's light and the Harvest Lift crane in
 * Sunleaf Valley, through Ibn Sahl's ratio of sines and Ibn al-Haytham's
 * mirror problem (Foundation-0/bayt-al-hikma), to the exact geometrical and
 * wave optics certificates in aska-physical (Snell/Fermat/Brewster, ABCD
 * ray transfer, parabolic vs spherical focus, Fraunhofer gratings and the
 * Rayleigh lithography limit).
 *
 * All numbers are exact rationals. Witness angles come from Pythagorean
 * triples so sines and cosines stay rational.
 */

import { polyAdd, polyEval, polyMul, polyScale, sturmRootCount, type QPoly } from '../aletheia/rational'
import type { BoundaryObstruction, ConceptEdge, DomainPortal, InvariantNode } from '../types'
import { LENS, NATSCI_SPINES, invariant, obstructs, portal, prereq, specializes } from './builders'
import {
  M2_IDENTITY,
  Q,
  cert,
  chebyshevT,
  m2,
  m2det,
  m2mul,
  m2trace,
  sqrtExact,
  type CertResult,
  type M2,
  type QLike,
} from './kernels'

// ---------------------------------------------------------------------------
// Refraction: Ibn Sahl / Snell ratio of sines
// ---------------------------------------------------------------------------

export interface RefractionResult {
  readonly totalInternalReflection: boolean
  readonly sinTransmitted: Q
  readonly cosTransmittedSquared: Q
  readonly tangentialInvariant: Q
}

/** n1 sin(theta1) = n2 sin(theta2); TIR when the required sine exceeds 1. */
export function refract(n1: QLike, n2: QLike, sinIncident: QLike): RefractionResult {
  const a = Q.of(n1)
  const b = Q.of(n2)
  const s1 = Q.of(sinIncident)
  if (a.sign() <= 0 || b.sign() <= 0) throw new RangeError('NATSCI_INDEX_NONPOSITIVE')
  if (s1.lt(0) || s1.gt(1)) throw new RangeError('NATSCI_SINE_OUT_OF_RANGE')
  const s2 = a.mul(s1).div(b)
  return {
    totalInternalReflection: s2.gt(1),
    sinTransmitted: s2,
    cosTransmittedSquared: Q.ONE.sub(s2.mul(s2)),
    tangentialInvariant: a.mul(s1),
  }
}

export function criticalSine(nDense: QLike, nRare: QLike): Q | null {
  const a = Q.of(nDense)
  const b = Q.of(nRare)
  return a.gt(b) ? b.div(a) : null
}

// ---------------------------------------------------------------------------
// Fermat least time across a flat interface
// ---------------------------------------------------------------------------

export interface FermatCrossing {
  /** source height above the interface, horizontal crossing offset, hypotenuse */
  readonly a: QLike
  readonly x: QLike
  readonly h1: QLike
  readonly b: QLike
  readonly xRest: QLike
  readonly h2: QLike
  readonly n1: QLike
  readonly n2: QLike
}

export const FERMAT_WITNESS: FermatCrossing = { a: 4, x: 3, h1: 5, b: 12, xRest: 5, h2: 13, n1: 1, n2: '39/25' }

export interface FermatResult {
  readonly legsPythagorean: boolean
  readonly firstDerivative: Q
  readonly secondDerivative: Q
  readonly opticalPath: Q
  readonly snellRecovered: boolean
}

/**
 * T(x) = n1 sqrt(a^2 + x^2) + n2 sqrt(b^2 + (L - x)^2).
 * T'(x) = n1 x/h1 - n2 (L-x)/h2 = n1 sin1 - n2 sin2.
 * T''(x) = n1 a^2/h1^3 + n2 b^2/h2^3 > 0, so the stationary point is the global minimum.
 */
export function fermatCrossing(w: FermatCrossing): FermatResult {
  const [a, x, h1, b, xr, h2, n1, n2] = [w.a, w.x, w.h1, w.b, w.xRest, w.h2, w.n1, w.n2].map((v) => Q.of(v))
  const legsPythagorean = a.mul(a).add(x.mul(x)).eq(h1.mul(h1)) && b.mul(b).add(xr.mul(xr)).eq(h2.mul(h2))
  const d1 = n1.mul(x).div(h1).sub(n2.mul(xr).div(h2))
  const d2 = n1.mul(a.mul(a)).div(h1.pow(3)).add(n2.mul(b.mul(b)).div(h2.pow(3)))
  return {
    legsPythagorean,
    firstDerivative: d1,
    secondDerivative: d2,
    opticalPath: n1.mul(h1).add(n2.mul(h2)),
    snellRecovered: n1.mul(x.div(h1)).eq(n2.mul(xr.div(h2))),
  }
}

// ---------------------------------------------------------------------------
// Brewster orthogonality and Fresnel amplitudes
// ---------------------------------------------------------------------------

export interface BrewsterResult {
  readonly sinBrewster: Q
  readonly cosBrewster: Q
  readonly sinTransmitted: Q
  readonly cosTransmitted: Q
  readonly reflectedDotTransmitted: Q
  readonly rp: Q
  readonly rs: Q
}

/** Brewster angle for n2/n1 = p/q with p^2 + q^2 a perfect square, so all trig stays rational. */
export function brewster(n1: QLike, n2: QLike): BrewsterResult {
  const a = Q.of(n1)
  const b = Q.of(n2)
  const hyp = sqrtExact(a.mul(a).add(b.mul(b)))
  if (!hyp) throw new RangeError('NATSCI_BREWSTER_NEEDS_PYTHAGOREAN_INDEX_RATIO')
  const sinB = b.div(hyp)
  const cosB = a.div(hyp)
  const r = refract(a, b, sinB)
  const cosT = sqrtExact(r.cosTransmittedSquared)
  if (!cosT) throw new RangeError('NATSCI_BREWSTER_COS_IRRATIONAL')
  // reflected ray (sinB, cosB), transmitted ray (sinT, -cosT)
  const dot = sinB.mul(r.sinTransmitted).sub(cosB.mul(cosT))
  const rp = b.mul(cosB).sub(a.mul(cosT)).div(b.mul(cosB).add(a.mul(cosT)))
  const rs = a.mul(cosB).sub(b.mul(cosT)).div(a.mul(cosB).add(b.mul(cosT)))
  return { sinBrewster: sinB, cosBrewster: cosB, sinTransmitted: r.sinTransmitted, cosTransmitted: cosT, reflectedDotTransmitted: dot, rp, rs }
}

// ---------------------------------------------------------------------------
// ABCD ray transfer (reduced angles, so every element is unimodular)
// ---------------------------------------------------------------------------

export type OpticalElement =
  | { readonly kind: 'P'; readonly d: QLike }
  | { readonly kind: 'L'; readonly f: QLike }
  | { readonly kind: 'R'; readonly n1: QLike; readonly n2: QLike; readonly radius: QLike }

export function elementMatrix(e: OpticalElement): M2 {
  switch (e.kind) {
    case 'P':
      return m2(1, e.d, 0, 1)
    case 'L':
      return m2(1, 0, Q.of(e.f).inv().neg(), 1)
    case 'R':
      // reduced-angle convention (n * theta): power (n2 - n1)/R, determinant 1
      return m2(1, 0, Q.of(e.n2).sub(e.n1).div(e.radius).neg(), 1)
  }
}

/** System matrix of a train listed in encounter order. */
export function trainMatrix(train: readonly OpticalElement[]): M2 {
  return train.reduce<M2>((acc, e) => m2mul(elementMatrix(e), acc), M2_IDENTITY)
}

export interface ImagingResult {
  readonly matrix: M2
  readonly determinant: Q
  readonly imaging: boolean
  readonly magnification: Q
  readonly gaussianLensLaw: boolean
}

export function thinLensImaging(objectDistance: QLike, focal: QLike, imageDistance: QLike): ImagingResult {
  const m = trainMatrix([
    { kind: 'P', d: objectDistance },
    { kind: 'L', f: focal },
    { kind: 'P', d: imageDistance },
  ])
  const law = Q.of(objectDistance).inv().add(Q.of(imageDistance).inv()).eq(Q.of(focal).inv())
  return { matrix: m, determinant: m2det(m), imaging: m[1].isZero(), magnification: m[0], gaussianLensLaw: law }
}

/** Two-mirror cavity round trip: stable iff |A + D| < 2 (|trace| = 2 marginal). */
export function cavityStability(roundTrip: M2): 'stable' | 'marginal' | 'unstable' {
  const t = m2trace(roundTrip).abs()
  return t.lt(2) ? 'stable' : t.eq(2) ? 'marginal' : 'unstable'
}

// ---------------------------------------------------------------------------
// Spherical vs parabolic mirrors (anaclastic focus)
// ---------------------------------------------------------------------------

export interface SphericalMirrorResult {
  readonly paraxialFocusFromVertex: Q
  readonly axisCrossingFromVertex: Q
  readonly longitudinalAberration: Q
}

/** Ray parallel to the axis at height h on a concave sphere of radius R; needs sqrt(R^2 - h^2) rational. */
export function sphericalMirror(radius: QLike, height: QLike): SphericalMirrorResult {
  const R = Q.of(radius)
  const h = Q.of(height)
  const c = sqrtExact(R.mul(R).sub(h.mul(h)))
  if (!c) throw new RangeError('NATSCI_SPHERICAL_MIRROR_NEEDS_RATIONAL_COSINE')
  const cos = c.div(R)
  const fromCenter = R.div(cos.mul(2))
  const crossing = R.sub(fromCenter)
  const paraxial = R.div(2)
  return { paraxialFocusFromVertex: paraxial, axisCrossingFromVertex: crossing, longitudinalAberration: paraxial.sub(crossing) }
}

export interface ParabolicMirrorResult {
  readonly reflected: readonly [Q, Q]
  readonly toFocus: readonly [Q, Q]
  readonly cross: Q
  readonly sameDirection: boolean
}

/** y^2 = 4 f x, ray arriving along -x at height h reflects exactly through (f, 0). */
export function parabolicMirror(focal: QLike, height: QLike): ParabolicMirrorResult {
  const f = Q.of(focal)
  const h = Q.of(height)
  const px = h.mul(h).div(f.mul(4))
  const nx = f.mul(-4)
  const ny = h.mul(2)
  const nn = nx.mul(nx).add(ny.mul(ny))
  const dDotN = nx.neg() // d = (-1, 0)
  const k = dDotN.mul(2).div(nn)
  const rx = Q.MINUS_ONE.sub(k.mul(nx))
  const ry = Q.ZERO.sub(k.mul(ny))
  const fx = f.sub(px)
  const fy = h.neg()
  const cross = rx.mul(fy).sub(ry.mul(fx))
  const dot = rx.mul(fx).add(ry.mul(fy))
  return { reflected: [rx, ry], toFocus: [fx, fy], cross, sameDirection: dot.sign() > 0 }
}

// ---------------------------------------------------------------------------
// Ibn al-Haytham's spherical mirror quartic (Kitab al-Manazir, Book V)
// ---------------------------------------------------------------------------

/**
 * Reflection condition (A x M)(B.M - 1) + (B x M)(A.M - 1) = 0 on the unit circle
 * with M(t) = ((1 - t^2), 2t)/(1 + t^2); returns the numerator polynomial in t
 * (ascending coefficients) after clearing (1 + t^2)^2.
 */
export function haythamPolynomial(A: readonly [QLike, QLike], B: readonly [QLike, QLike]): Q[] {
  const [ax, ay] = A.map((v) => Q.of(v))
  const [bx, by] = B.map((v) => Q.of(v))
  const c: QPoly = [Q.ONE, Q.ZERO, Q.MINUS_ONE] // 1 - t^2
  const s: QPoly = [Q.ZERO, Q.TWO] // 2t
  const u: QPoly = [Q.ONE, Q.ZERO, Q.ONE] // 1 + t^2
  const cross = (px: Q, py: Q): Q[] => polyAdd(polyScale(s, px), polyScale(c, py.neg()))
  const dotMinusOne = (px: Q, py: Q): Q[] => polyAdd(polyAdd(polyScale(c, px), polyScale(s, py)), polyScale(u, -1))
  return polyAdd(polyMul(cross(ax, ay), dotMinusOne(bx, by)), polyMul(cross(bx, by), dotMinusOne(ax, ay)))
}

/** The bayt-al-hikma polymath certificate quartic for A = (2, 0), B = (0, 3). */
export const HAYTHAM_CERT_QUARTIC: readonly Q[] = [3, 4, -36, 4, 9].map((v) => Q.of(v))

export function rationalRootCandidates(p: readonly Q[]): Q[] {
  // integer coefficients assumed: +-(divisors of a0)/(divisors of an)
  const divisors = (n: bigint): bigint[] => {
    const m = n < 0n ? -n : n
    const out: bigint[] = []
    for (let d = 1n; d <= m; d++) if (m % d === 0n) out.push(d)
    return out
  }
  const a0 = p[0].num
  const an = p[p.length - 1].num
  const out: Q[] = []
  for (const r of divisors(a0)) for (const s of divisors(an)) out.push(Q.frac(r, s), Q.frac(-r, s))
  return out
}

// ---------------------------------------------------------------------------
// Fraunhofer N-slit interference, gratings and the Rayleigh lithography limit
// ---------------------------------------------------------------------------

/** |sum_{k<N} e^{ik phi}|^2 = N + 2 sum_{m=1}^{N-1} (N - m) cos(m phi), with cos(phi) = c. */
export function nSlitIntensity(n: number, cosPhi: QLike): Q {
  let total = Q.of(n)
  for (let m = 1; m < n; m++) total = total.add(chebyshevT(m, cosPhi).mul(2 * (n - m)))
  return total
}

/** Orders m with |m| <= maxOrder suppressed by the single-slit envelope when d/a = ratio. */
export function missingOrders(slitPitchOverWidth: QLike, maxOrder: number): number[] {
  const r = Q.of(slitPitchOverWidth)
  const out: number[] = []
  for (let m = 1; m <= maxOrder; m++) if (Q.of(m).div(r).isInteger()) out.push(m)
  return out
}

/** Smallest slit count N with m N >= lambda / dLambda (Rayleigh chromatic criterion). */
export function gratingLinesNeeded(lambda: QLike, dLambda: QLike, order: number): bigint {
  return Q.of(lambda).div(dLambda).div(order).ceil()
}

export interface LithographyResult {
  readonly criticalDimension: Q
  readonly depthOfFocus: Q
  readonly singleExposureHalfPitchFloor: Q
  readonly k1Feasible: boolean
}

/** CD = k1 lambda/NA, DOF = k2 lambda/NA^2; two-beam interference forbids k1 < 1/4. */
export function rayleighLithography(lambda: QLike, na: QLike, k1: QLike, k2: QLike): LithographyResult {
  const l = Q.of(lambda)
  const n = Q.of(na)
  return {
    criticalDimension: Q.of(k1).mul(l).div(n),
    depthOfFocus: Q.of(k2).mul(l).div(n.mul(n)),
    singleExposureHalfPitchFloor: l.div(n.mul(4)),
    k1Feasible: Q.of(k1).ge(Q.frac(1n, 4n)),
  }
}

// ---------------------------------------------------------------------------
// Steelyard / balance: Archimedes' lever and al-Khazini's balance of wisdom
// ---------------------------------------------------------------------------

export interface BalanceResult {
  readonly netTorque: Q
  readonly balanced: boolean
  readonly totalMass: Q
  readonly centerOfMass: Q
}

export function balance(masses: readonly QLike[], arms: readonly QLike[]): BalanceResult {
  if (masses.length !== arms.length || masses.length === 0) throw new RangeError('NATSCI_BALANCE_SHAPE')
  const m = masses.map((v) => Q.of(v))
  const x = arms.map((v) => Q.of(v))
  const torque = Q.sum(m.map((mi, i) => mi.mul(x[i])))
  const total = Q.sum(m)
  return { netTorque: torque, balanced: torque.isZero(), totalMass: total, centerOfMass: torque.div(total) }
}

/** Counterpoise position on a steelyard: where must weight w hang to balance load L at arm -a? */
export function steelyardCounterpoise(load: QLike, loadArm: QLike, counterpoise: QLike): Q {
  return Q.of(load).mul(loadArm).div(counterpoise)
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export function opticsCertificates(): CertResult[] {
  const out: CertResult[] = []

  const water = refract(1, '4/3', '3/5')
  out.push(
    cert('cert.natsci.ibn-sahl-ratio-of-sines', 'exact', 'Air to water at sin 3/5 refracts to sin 9/20 with n sin(theta) conserved', water.sinTransmitted.eq('9/20') && water.tangentialInvariant.eq(Q.of('4/3').mul(water.sinTransmitted)) && !water.totalInternalReflection, {
      sinTransmitted: water.sinTransmitted,
      cosTransmittedSquared: water.cosTransmittedSquared,
    }),
  )

  const glass = refract('3/2', 1, '4/5')
  out.push(
    cert('cert.natsci.total-internal-reflection', 'exact', 'Glass to air at sin 4/5 exceeds the critical sine 2/3, so no transmitted ray exists', glass.totalInternalReflection && criticalSine('3/2', 1)!.eq('2/3'), {
      requiredSine: glass.sinTransmitted,
      criticalSine: criticalSine('3/2', 1)!,
    }),
  )

  const fermat = fermatCrossing(FERMAT_WITNESS)
  out.push(
    cert('cert.natsci.fermat-stationarity', 'exact', 'Least-time crossing has zero first derivative, positive curvature and reproduces Snell', fermat.legsPythagorean && fermat.firstDerivative.isZero() && fermat.secondDerivative.sign() > 0 && fermat.snellRecovered, {
      dT: fermat.firstDerivative,
      d2T: fermat.secondDerivative,
      opticalPath: fermat.opticalPath,
    }),
  )

  const bw = brewster(1, '4/3')
  out.push(
    cert('cert.natsci.brewster-orthogonality', 'exact', 'At Brewster incidence the reflected and refracted rays are perpendicular and r_p vanishes while r_s does not', bw.reflectedDotTransmitted.isZero() && bw.rp.isZero() && bw.rs.eq('-7/25'), {
      sinBrewster: bw.sinBrewster,
      rp: bw.rp,
      rs: bw.rs,
    }),
  )

  const img = thinLensImaging(3, 2, 6)
  out.push(
    cert('cert.natsci.abcd-unimodular-imaging', 'exact', 'P(6) L(2) P(3) has determinant 1, B = 0 (imaging) and magnification -2, matching 1/3 + 1/6 = 1/2', img.determinant.eq(1) && img.imaging && img.magnification.eq(-2) && img.gaussianLensLaw, {
      A: img.matrix[0],
      B: img.matrix[1],
      C: img.matrix[2],
      D: img.matrix[3],
    }),
  )

  const sph = sphericalMirror(5, 3)
  const par = parabolicMirror('5/2', 3)
  out.push(
    cert('cert.natsci.spherical-vs-parabolic-focus', 'exact', 'A sphere of radius 5 sends the height-3 ray to 15/8 instead of the paraxial focus 5/2; the parabola with the same focal length sends it exactly through its focus', sph.longitudinalAberration.eq('5/8') && par.cross.isZero() && par.sameDirection, {
      sphericalCrossing: sph.axisCrossingFromVertex,
      paraxialFocus: sph.paraxialFocusFromVertex,
      parabolicCross: par.cross,
    }),
  )

  const hp = haythamPolynomial([2, 0], [0, 3])
  const proportional = hp.length === 5 && hp.every((c, i) => c.eq(HAYTHAM_CERT_QUARTIC[i].neg()))
  const noRationalRoot = rationalRootCandidates(HAYTHAM_CERT_QUARTIC as Q[]).every((r) => !polyEval(HAYTHAM_CERT_QUARTIC, r).isZero())
  const signs = [-3, -1, '-1/5', '1/2', 3].map((t) => polyEval(HAYTHAM_CERT_QUARTIC, t).sign())
  const alternating = signs.every((s, i) => i === 0 || s === -signs[i - 1])
  const sturm = sturmRootCount(HAYTHAM_CERT_QUARTIC, -3, 3)
  const symmetric = polyEval(haythamPolynomial([2, 1], [2, -1]), 0)
  out.push(
    cert('cert.natsci.haytham-mirror-quartic', 'exact', "Ibn al-Haytham's reflection point for A=(2,0), B=(0,3) solves 9t^4+4t^3-36t^2+4t+3 = 0: four real roots, none rational; the symmetric case has residual 0 at t = 0", proportional && noRationalRoot && alternating && sturm === 4 && symmetric.isZero(), {
      derivedMatchesCertificate: proportional,
      rationalRoots: noRationalRoot ? 0 : 1,
      sturmRealRoots: sturm,
      symmetricResidual: symmetric,
    }),
  )

  const i4 = nSlitIntensity(4, 0)
  const i6 = nSlitIntensity(6, '1/2')
  const i6peak = nSlitIntensity(6, 1)
  out.push(
    cert('cert.natsci.fraunhofer-n-slit', 'exact', 'N-slit Fejer intensity is N^2 at a principal maximum and 0 at phi = 2 pi/N (N = 4, 6); pitch = 2 x width removes the even orders', i4.isZero() && i6.isZero() && i6peak.eq(36) && missingOrders(2, 6).join(',') === '2,4,6', {
      fourSlitZero: i4,
      sixSlitZero: i6,
      sixSlitPeak: i6peak,
      sodiumLinesNeededOrder1: gratingLinesNeeded('589.0', '0.6', 1).toString(),
    }),
  )

  const litho = rayleighLithography(193, '1.35', '1/4', '1/2')
  out.push(
    cert('cert.natsci.rayleigh-lithography', 'exact', 'ArF immersion (193 nm, NA 1.35) at k1 = 1/4 prints a 965/27 nm half pitch, exactly the single-exposure floor lambda/(4 NA)', litho.criticalDimension.eq('965/27') && litho.criticalDimension.eq(litho.singleExposureHalfPitchFloor) && litho.k1Feasible && !rayleighLithography(193, '1.35', '1/5', '1/2').k1Feasible, {
      criticalDimensionNm: litho.criticalDimension,
      depthOfFocusNm: litho.depthOfFocus,
    }),
  )

  const sy = balance([12, 3], [-2, 8])
  out.push(
    cert('cert.natsci.steelyard-balance', 'exact', 'A 12-unit load at arm 2 is balanced by a 3-unit counterpoise at arm 8; the center of mass sits on the fulcrum', sy.balanced && sy.centerOfMass.isZero() && steelyardCounterpoise(12, 2, 3).eq(8), {
      netTorque: sy.netTorque,
      counterpoiseArm: steelyardCounterpoise(12, 2, 3),
    }),
  )

  return out
}

// ---------------------------------------------------------------------------
// Graph content
// ---------------------------------------------------------------------------

export const OPTICS_IDS = {
  ratioOfSines: 'inv.ratio-of-sines',
  stationaryPath: 'inv.stationary-optical-path',
  diffractionLimit: 'inv.diffraction-resolution-limit',
  unimodularTransfer: 'inv.unimodular-symplectic-transfer',
  fluxiLight: 'portal.natsci.fluxi-light',
  harvestLift: 'portal.natsci.harvest-lift',
  ibnSahl: 'portal.natsci.bayt-ibn-sahl-refraction',
  haytham: 'portal.natsci.bayt-haytham-mirror-quartic',
  steelyard: 'portal.natsci.bayt-steelyard',
  brewsterTir: 'portal.natsci.optics-brewster-tir',
  fermat: 'portal.natsci.optics-fermat-least-time',
  abcd: 'portal.natsci.optics-abcd-ray-transfer',
  sphericalMirror: 'portal.natsci.optics-spherical-mirror-paraxial',
  parabolicMirror: 'portal.natsci.optics-parabolic-focus',
  fraunhofer: 'portal.natsci.optics-fraunhofer-grating',
  lithography: 'portal.natsci.lithography-rayleigh-limit',
} as const

/** Canon-owned invariants referenced here; resolved when the bridge merges spines. */
export const CANON_REFS = {
  torqueBalance: 'inv.torque-balance',
  convexCombination: 'inv.convex-combination-barycentric',
  symplectic: 'inv.symplectic-2x2-step',
  exponentialRelaxation: 'inv.exponential-relaxation',
  laplacian: 'inv.graph-laplacian-dirichlet',
  schur: 'inv.schur-complement',
  kkt: 'inv.lagrange-kkt-duality',
} as const

export const OPTICS_INVARIANTS: readonly InvariantNode[] = [
  invariant({
    id: OPTICS_IDS.ratioOfSines,
    title: 'Ratio of sines (Ibn Sahl / Snell)',
    summary: 'Crossing a boundary keeps the along-boundary component of the wave vector, so n sin(theta) is the same on both sides.',
    structuralStatement: 'n1 sin(theta1) = n2 sin(theta2); when n1 sin(theta1)/n2 > 1 no transmitted solution exists (total internal reflection).',
    operatorSignature: 'tangential-momentum conservation across an interface',
    tier: 2,
    spines: [NATSCI_SPINES.opticsGravity, NATSCI_SPINES.waves],
    projections: [
      { lens: LENS.history, title: 'Ibn Sahl, On Burning Mirrors and Lenses (c. 984)', phenomenon: 'A constant ratio fixes the anaclastic lens profile', observables: ['ratio of hypotenuses in the lens construction'] },
      { lens: LENS.physics, title: 'Snell refraction', phenomenon: 'Light bends toward the normal entering a denser medium', observables: ['incidence sine', 'transmission sine'] },
      { lens: LENS.edumon, title: 'Fluxi bends light', phenomenon: 'A straw looks broken in a water glass', observables: ['apparent bend'] },
    ],
    tags: ['optics'],
  }),
  invariant({
    id: OPTICS_IDS.stationaryPath,
    title: 'Stationary optical path (Fermat)',
    summary: 'Light takes a path whose travel time does not change to first order under small detours; refraction and reflection laws follow.',
    structuralStatement: 'delta integral n ds = 0; for a flat interface dT/dx = n1 sin1 - n2 sin2 = 0 and d2T/dx2 > 0.',
    operatorSignature: 'first-order stationarity of a convex functional',
    tier: 3,
    spines: [NATSCI_SPINES.opticsGravity, NATSCI_SPINES.constraints],
    tags: ['optics', 'variational'],
  }),
  invariant({
    id: OPTICS_IDS.diffractionLimit,
    title: 'Diffraction resolution limit',
    summary: 'A finite aperture cannot resolve detail much finer than the wavelength divided by its numerical aperture.',
    structuralStatement: 'Two-beam interference gives pitch >= lambda/(2 NA), so half pitch k1 lambda/NA needs k1 >= 1/4; N-slit resolving power lambda/dlambda = m N.',
    operatorSignature: 'Fourier support bound',
    tier: 4,
    spines: [NATSCI_SPINES.opticsGravity, NATSCI_SPINES.waves],
    tags: ['optics', 'waves'],
  }),
  invariant({
    id: OPTICS_IDS.unimodularTransfer,
    title: 'Unimodular 2x2 symplectic ray and phase-space transfer',
    summary: 'Paraxial optical elements (free drift, thin lens, dielectric curvature) and symplectic oscillator steps act as 2x2 SL(2, Q) matrices of determinant 1, conserving the symplectic wedge y1 u2 - u1 y2.',
    structuralStatement: 'x_{k+1} = M x_k with det(M) = A D - B C = 1; cavity/orbit stability iff |tr(M)| = |A + D| < 2.',
    operatorSignature: 'SL(2, Q) symplectic automorphism',
    tier: 4,
    spines: [NATSCI_SPINES.opticsGravity, NATSCI_SPINES.balance],
    projections: [
      { lens: LENS.physics, title: 'ABCD paraxial ray-transfer matrices & symplectic Euler', phenomenon: 'Lagrange optical invariant and shadow energy conservation', observables: ['ray height & reduced angle', 'position & momentum', 'trace A+D'] },
      { lens: LENS.ml, title: 'Heavy-ball momentum mode update', phenomenon: '2x2 state transition with constant determinant beta', observables: ['iterate position', 'momentum velocity'] },
    ],
    tags: ['optics', 'symplectic'],
  }),
]

export const OPTICS_PORTALS: readonly DomainPortal[] = [
  portal({
    id: OPTICS_IDS.fluxiLight,
    title: 'Fluxi and the bent straw',
    summary: 'Fluxi (electromagnetism) shows that light is an electromagnetic wave that changes speed and direction in water.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [OPTICS_IDS.ratioOfSines],
    phenomenon: 'A straw in water looks broken at the surface',
    observables: ['where the straw seems to bend', 'viewing angle'],
    validRegime: 'Clear water, ray optics',
    edumonRef: { entityKind: 'origin_starter', originId: 'em', physicalAssumptions: ['light is an electromagnetic wave'] },
  }),
  portal({
    id: OPTICS_IDS.harvestLift,
    title: 'Harvest Lift crane',
    summary: 'The seed-store crane lifts a clipped packet only when its pull beats the packet weight about the crane pivot.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: ['inv.barycentric-lever-conservation'],
    phenomenon: 'An electromagnet crane lifts a steel-clipped seed packet with current on',
    observables: ['packet weight', 'pull distance', 'current on or off'],
    validRegime: 'Slow lifting, rigid crane arm',
    edumonRef: { entityKind: 'fieldwork_project', projectId: 'lift', physicalAssumptions: ['magnetic pull must exceed weight', 'torques about the pivot balance at rest'] },
  }),
  portal({
    id: OPTICS_IDS.ibnSahl,
    title: 'Ibn Sahl ratio of sines',
    summary: 'Ibn Sahl built his burning lens from a fixed ratio for the crystal, the law later named after Snell.',
    lens: LENS.history,
    tier: 3,
    invariantIds: [OPTICS_IDS.ratioOfSines],
    phenomenon: 'Refraction law stated geometrically six centuries before Snell',
    observables: ['ratio of hypotenuses', 'focal point of the plano-convex lens'],
    validRegime: 'Isotropic media, ray optics',
    sourceRepo: 'Foundation-0/bayt-al-hikma',
  }),
  portal({
    id: OPTICS_IDS.haytham,
    title: "Ibn al-Haytham's mirror problem",
    summary: 'Finding the reflection point on a circular mirror for two given points leads to a quartic with no rational root and a non-constructible solution.',
    lens: LENS.history,
    tier: 6,
    invariantIds: [OPTICS_IDS.stationaryPath],
    phenomenon: 'Alhazen problem, Kitab al-Manazir Book V',
    observables: ['quartic coefficients', 'rational sign changes', 'Ferrari resolvent'],
    validRegime: 'Plane section of a spherical mirror',
    sourceRepo: 'Foundation-0/bayt-al-hikma',
  }),
  portal({
    id: OPTICS_IDS.steelyard,
    title: 'Steelyard and the balance of wisdom',
    summary: 'Archimedes and al-Khazini weigh by moving a counterpoise until torques cancel; the reading is a center-of-mass position.',
    lens: LENS.history,
    tier: 2,
    invariantIds: ['inv.barycentric-lever-conservation'],
    phenomenon: 'A small counterpoise far out balances a heavy load close in',
    observables: ['load arm', 'counterpoise arm', 'masses'],
    validRegime: 'Rigid weightless beam, static equilibrium',
    sourceRepo: 'Foundation-0/bayt-al-hikma',
  }),
  portal({
    id: OPTICS_IDS.brewsterTir,
    title: 'Brewster angle and total internal reflection',
    summary: 'At Brewster incidence p-polarized reflection vanishes; beyond the critical angle light cannot leave the dense medium.',
    lens: LENS.physics,
    tier: 3,
    invariantIds: [OPTICS_IDS.ratioOfSines],
    phenomenon: 'Polarizing sunglasses and fiber guiding',
    observables: ['r_p', 'r_s', 'critical sine'],
    validRegime: 'Lossless isotropic dielectrics',
    sourceRepo: 'aska-physical/optics-snell-fermat-aberration-certs',
  }),
  portal({
    id: OPTICS_IDS.fermat,
    title: 'Fermat least-time crossing',
    summary: 'A lifeguard path across sand and water: the fastest crossing obeys the ratio of sines.',
    lens: LENS.physics,
    tier: 3,
    invariantIds: [OPTICS_IDS.stationaryPath, OPTICS_IDS.ratioOfSines],
    phenomenon: 'Shortest-time path bends at a speed boundary',
    observables: ['crossing point', 'optical path length'],
    validRegime: 'Flat interface, uniform media',
    sourceRepo: 'aska-physical/optics-snell-fermat-aberration-certs',
  }),
  portal({
    id: OPTICS_IDS.abcd,
    title: 'ABCD photonic and optical ray-transfer matrices',
    summary: 'Paraxial rays (height, reduced angle) move through lenses, waveguides and laser cavities by 2x2 matrices of determinant 1.',
    lens: LENS.industry,
    tier: 4,
    invariantIds: [OPTICS_IDS.unimodularTransfer],
    phenomenon: 'Imaging, magnification and laser-cavity stability from matrix products',
    observables: ['A, B, C, D entries', 'trace of a round trip'],
    validRegime: 'Paraxial rays, reduced-angle convention',
    sourceRepo: 'aska-physical/photonics-abcd-certs',
    tags: ['repo:aska-physical/optics-snell-fermat-aberration-certs'],
  }),
  portal({
    id: OPTICS_IDS.sphericalMirror,
    title: 'Spherical mirror, paraxial focus',
    summary: 'Near the axis a spherical mirror focuses at R/2; this is the model learners first meet.',
    lens: LENS.physics,
    tier: 3,
    invariantIds: [OPTICS_IDS.stationaryPath],
    phenomenon: 'Shaving mirror magnifies, sun focuses near half the radius',
    observables: ['radius', 'focal distance'],
    validRegime: 'Ray height much smaller than the radius',
    sourceRepo: 'aska-physical/optics-snell-fermat-aberration-certs',
  }),
  portal({
    id: OPTICS_IDS.parabolicMirror,
    title: 'Parabolic anaclastic focus',
    summary: 'Every axis-parallel ray reflects through the focus of a parabola, at any height; the sphere only does this near the axis.',
    lens: LENS.physics,
    tier: 4,
    invariantIds: [OPTICS_IDS.stationaryPath],
    phenomenon: 'Telescope and dish antenna mirrors are parabolic',
    observables: ['reflected direction', 'line to focus'],
    validRegime: 'Axis-parallel incoming rays',
    sourceRepo: 'aska-physical/optics-snell-fermat-aberration-certs',
  }),
  portal({
    id: OPTICS_IDS.fraunhofer,
    title: 'Fraunhofer gratings',
    summary: 'N slits produce sharp principal maxima of height N^2 with exact zeros between; resolving power is m N.',
    lens: LENS.physics,
    tier: 4,
    invariantIds: [OPTICS_IDS.diffractionLimit],
    phenomenon: 'Spectrometer separates the sodium doublet',
    observables: ['slit count', 'order', 'missing orders'],
    validRegime: 'Far field, monochromatic plane wave',
    sourceRepo: 'aska-physical/optics-diffraction-fraunhofer-grating-certs',
  }),
  portal({
    id: OPTICS_IDS.lithography,
    title: 'Rayleigh lithography limit',
    summary: 'Chip features are printed with light; half pitch k1 lambda/NA cannot go below k1 = 1/4 in one exposure.',
    lens: LENS.industry,
    tier: 5,
    invariantIds: [OPTICS_IDS.diffractionLimit],
    phenomenon: 'ArF immersion scanners and multipatterning',
    observables: ['wavelength', 'numerical aperture', 'k1', 'depth of focus'],
    validRegime: 'Partially coherent projection, single exposure',
    sourceRepo: 'aska-physical/semiconductor-lithography-rayleigh-opc-certs',
  }),
]

const SPHERICAL_ABERRATION: BoundaryObstruction = {
  id: 'obs.natsci.spherical-mirror-caustic',
  title: 'Spherical mirror caustic',
  summary: 'The paraxial rule "a spherical mirror focuses at R/2" fails for rays far from the axis.',
  regimeBoundary: 'Ray height comparable to the mirror radius',
  violatedInvariant: 'Single focal point for all axis-parallel rays (holds only for the parabola)',
  validSubRegime: 'h/R -> 0 (paraxial rays)',
  counterexampleWitness: {
    description: 'R = 5, h = 3: the reflected ray crosses the axis 15/8 from the vertex, not at 5/2',
    minimalInput: { radius: '5', height: '3' },
    naivePrediction: '5/2',
    actualOutcome: '15/8',
    failureMeasure: 'longitudinal aberration 5/8',
  },
}

const TIR_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.total-internal-reflection',
  title: 'Total internal reflection',
  summary: 'The rule "light always passes into the next medium, bent by the ratio of sines" has no solution beyond the critical angle.',
  regimeBoundary: 'n1 sin(theta1) > n2 (dense to rare)',
  violatedInvariant: 'Existence of a real transmission angle',
  validSubRegime: 'n1 sin(theta1) <= n2',
  counterexampleWitness: {
    description: 'Glass (3/2) to air at sin 4/5 would need sin 6/5 > 1',
    minimalInput: { n1: '3/2', n2: '1', sinIncident: '4/5' },
    naivePrediction: 'transmitted ray at sin 6/5',
    actualOutcome: 'all light reflected',
  },
}

const K1_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.k1-below-quarter',
  title: 'Single-exposure k1 floor',
  summary: 'Shrinking features by lowering k1 stops at 1/4: two-beam interference cannot print a finer pitch.',
  regimeBoundary: 'k1 < 1/4 in a single exposure',
  violatedInvariant: 'Pitch >= lambda/(2 NA)',
  validSubRegime: 'k1 >= 1/4',
  counterexampleWitness: {
    description: 'k1 = 1/5 at 193 nm, NA 1.35 asks for a 772/27 nm half pitch, below the single-exposure floor 965/27 nm',
    minimalInput: { lambda: '193', na: '1.35', k1: '1/5' },
    naivePrediction: '772/27 nm half pitch printable',
    actualOutcome: 'not resolvable in one exposure (multipatterning or shorter wavelength needed)',
  },
}

export const OPTICS_EDGES: readonly ConceptEdge[] = [
  prereq(OPTICS_IDS.fluxiLight, OPTICS_IDS.ratioOfSines, 'Seeing light bend motivates a quantitative law'),
  prereq(OPTICS_IDS.ratioOfSines, OPTICS_IDS.ibnSahl, 'The law in its historical, geometric form'),
  prereq(OPTICS_IDS.ratioOfSines, OPTICS_IDS.stationaryPath, 'Fermat explains why the ratio of sines holds'),
  specializes(OPTICS_IDS.stationaryPath, OPTICS_IDS.fermat, 'Flat interface between two uniform media'),
  prereq(OPTICS_IDS.ibnSahl, OPTICS_IDS.fermat, 'Same law reached from the variational side'),
  obstructs(OPTICS_IDS.ratioOfSines, OPTICS_IDS.brewsterTir, TIR_OBSTRUCTION),
  specializes(OPTICS_IDS.stationaryPath, OPTICS_IDS.sphericalMirror, 'Paraxial reflection from a sphere'),
  obstructs(OPTICS_IDS.sphericalMirror, OPTICS_IDS.parabolicMirror, SPHERICAL_ABERRATION),
  prereq(OPTICS_IDS.sphericalMirror, OPTICS_IDS.haytham, 'The exact (non-paraxial) reflection point on a sphere'),
  prereq(OPTICS_IDS.fermat, OPTICS_IDS.unimodularTransfer, 'Paraxial second-order expansion generates SL(2, Q) ray maps'),
  prereq(OPTICS_IDS.unimodularTransfer, OPTICS_IDS.abcd, 'Optical elements as unimodular ABCD matrices'),
  prereq(OPTICS_IDS.fermat, OPTICS_IDS.abcd, 'Paraxial linearization of ray bending'),
  prereq(OPTICS_IDS.abcd, OPTICS_IDS.sphericalMirror, 'Mirror power -2/R as a matrix element', 0.5),
  prereq(OPTICS_IDS.fluxiLight, OPTICS_IDS.diffractionLimit, 'Light as a wave interferes'),
  specializes(OPTICS_IDS.diffractionLimit, OPTICS_IDS.fraunhofer, 'Periodic aperture in the far field'),
  prereq(OPTICS_IDS.fraunhofer, OPTICS_IDS.lithography, 'Pitch limit from two-beam interference'),
  obstructs(OPTICS_IDS.fraunhofer, OPTICS_IDS.lithography, K1_OBSTRUCTION),
  prereq(OPTICS_IDS.harvestLift, OPTICS_IDS.steelyard, 'From lifting by a pivot arm to weighing by torque balance'),
]
