/**
 * Mechanics, gravity and fields: from Gravlet's fall and Luna's drifting
 * satellite clock in Sunleaf Valley, through variational mechanics,
 * symplectic integrators and Noether conservation, to the frontier work in
 * Foundation-0/physics0 (Maxwell's point-charge problem), Foundation-0/gravity
 * (reproducible known-framework audits), aska-physical orbital certificates
 * and superconductivity (London, Ginzburg-Landau, Josephson).
 *
 * Exact claims use BigInt rationals. Transcendental values (e, pi) are
 * enclosed in rational intervals so every verdict is decided exactly.
 */

import type { BoundaryObstruction, ConceptEdge, DomainPortal, InvariantNode } from '../types'
import { OPTICS_IDS } from './bayt-al-hikma'
import { LENS, NATSCI_SPINES, invariant, obstructs, portal, prereq, specializes } from './builders'
import {
  Q,
  cert,
  expInterval,
  iDiv,
  iScale,
  iStrictlyAbove,
  iStrictlyBelow,
  m2,
  m2det,
  m2trace,
  m2vec,
  piInterval,
  point,
  type CertResult,
  type Interval,
  type M2,
  type QLike,
  type V2,
} from './kernels'

// ---------------------------------------------------------------------------
// Symplectic oscillator step and its exact discrete invariant
// ---------------------------------------------------------------------------

/**
 * Symplectic Euler for q'' = -w2 q: p <- p - h w2 q, then q <- q + h p.
 * As a matrix on (q, p): [[1 - h^2 w2, h], [-h w2, 1]], determinant exactly 1.
 */
export function symplecticEulerMatrix(h: QLike, omegaSquared: QLike): M2 {
  const hq = Q.of(h)
  const w2 = Q.of(omegaSquared)
  return m2(Q.ONE.sub(hq.mul(hq).mul(w2)), hq, hq.mul(w2).neg(), 1)
}

/** Forward (explicit) Euler: [[1, h], [-h w2, 1]], determinant 1 + h^2 w2 > 1. */
export function explicitEulerMatrix(h: QLike, omegaSquared: QLike): M2 {
  const hq = Q.of(h)
  return m2(1, hq, hq.mul(omegaSquared).neg(), 1)
}

/**
 * For any M with det 1, I(x) = x^T J M x is invariant under x -> M x
 * (J = [[0, 1], [-1, 0]]). For symplectic Euler this is, up to the factor -h,
 * the shadow energy p^2 + w2 q^2 - h w2 q p.
 */
export function quadraticInvariant(m: M2, x: V2): Q {
  const [a, b, c, d] = m
  const [q, p] = x
  return c.mul(q).mul(q).add(d.sub(a).mul(q).mul(p)).sub(b.mul(p).mul(p))
}

export function shadowEnergy(h: QLike, omegaSquared: QLike, x: V2): Q {
  const w2 = Q.of(omegaSquared)
  const [q, p] = x
  return p.mul(p).add(w2.mul(q).mul(q)).sub(Q.of(h).mul(w2).mul(q).mul(p))
}

export function orbit(m: M2, x0: V2, steps: number): V2[] {
  const out: V2[] = [x0]
  let x = x0
  for (let k = 0; k < steps; k++) {
    x = m2vec(m, x)
    out.push(x)
  }
  return out
}

export function stepStability(m: M2): 'stable' | 'marginal' | 'unstable' {
  const t = m2trace(m).abs()
  if (!m2det(m).eq(1)) return m2det(m).gt(1) ? 'unstable' : 'stable'
  return t.lt(2) ? 'stable' : t.eq(2) ? 'marginal' : 'unstable'
}

// ---------------------------------------------------------------------------
// Discrete Noether: angular momentum under any central kick
// ---------------------------------------------------------------------------

export interface Planar {
  readonly q: readonly [Q, Q]
  readonly p: readonly [Q, Q]
}

const crossZ = (a: readonly [Q, Q], b: readonly [Q, Q]): Q => a[0].mul(b[1]).sub(a[1].mul(b[0]))

/**
 * Kick-drift step with a central force F = -c(q) q. Rotational symmetry of the
 * force makes q x p exactly invariant, for any rational strength c(q).
 */
export function centralKickDrift(s: Planar, h: QLike, strength: (q: readonly [Q, Q]) => Q): Planar {
  const hq = Q.of(h)
  const c = strength(s.q)
  const p: [Q, Q] = [s.p[0].sub(hq.mul(c).mul(s.q[0])), s.p[1].sub(hq.mul(c).mul(s.q[1]))]
  const q: [Q, Q] = [s.q[0].add(hq.mul(p[0])), s.q[1].add(hq.mul(p[1]))]
  return { q, p }
}

export function angularMomentum(s: Planar): Q {
  return crossZ(s.q, s.p)
}

/** A rational stand-in for 1/|q|^3 (squared radius kept exact), enough to test symmetry. */
export const keplerLikeStrength = (q: readonly [Q, Q]): Q => {
  const r2 = q[0].mul(q[0]).add(q[1].mul(q[1]))
  return r2.mul(r2).inv() // 1/r^4: still central, still rational
}

// ---------------------------------------------------------------------------
// Kepler orbits: vis-viva, energy and angular momentum at the apsides
// ---------------------------------------------------------------------------

export interface ApsidesResult {
  readonly semiMajor: Q
  readonly vPeriSquared: Q
  readonly vApoSquared: Q
  readonly angularMomentumMatch: boolean
  readonly energyPeri: Q
  readonly energyApo: Q
  readonly energyFormula: Q
}

export function keplerApsides(gm: QLike, rPeri: QLike, rApo: QLike): ApsidesResult {
  const mu = Q.of(gm)
  const rp = Q.of(rPeri)
  const ra = Q.of(rApo)
  const a = rp.add(ra).div(2)
  const vv = (r: Q): Q => mu.mul(Q.TWO.div(r).sub(a.inv()))
  const vp2 = vv(rp)
  const va2 = vv(ra)
  const energy = (v2: Q, r: Q): Q => v2.div(2).sub(mu.div(r))
  return {
    semiMajor: a,
    vPeriSquared: vp2,
    vApoSquared: va2,
    angularMomentumMatch: vp2.mul(rp).mul(rp).eq(va2.mul(ra).mul(ra)),
    energyPeri: energy(vp2, rp),
    energyApo: energy(va2, ra),
    energyFormula: mu.div(a.mul(2)).neg(),
  }
}

/** Kepler's third law in ratio form: (T1/T2)^2 = (a1/a2)^3, so T1/T2 is rational when a1/a2 is a square. */
export function keplerPeriodRatioSquared(a1: QLike, a2: QLike): Q {
  return Q.of(a1).div(a2).pow(3)
}

// ---------------------------------------------------------------------------
// Gauss's law for an inverse-square field
// ---------------------------------------------------------------------------

/** Field magnitude of a uniform ball (G M = gm, radius R) at radius r, in pi-free form g = G M_enc / r^2. */
export function uniformBallField(gm: QLike, radius: QLike, r: QLike): Q {
  const R = Q.of(radius)
  const rr = Q.of(r)
  if (rr.sign() <= 0) throw new RangeError('NATSCI_RADIUS_NONPOSITIVE')
  const enclosed = rr.lt(R) ? Q.of(gm).mul(rr.div(R).pow(3)) : Q.of(gm)
  return enclosed.div(rr.mul(rr))
}

// ---------------------------------------------------------------------------
// Equivalence principle and the GPS clock budget (Luna's Satellite Drift)
// ---------------------------------------------------------------------------

/** Free-fall acceleration (m_g/m_i) G M / r^2 and the Eotvos parameter of two bodies. */
export function eotvos(mgOverMi1: QLike, mgOverMi2: QLike): Q {
  const a = Q.of(mgOverMi1)
  const b = Q.of(mgOverMi2)
  return a.sub(b).mul(2).div(a.add(b))
}

export const GPS_CONSTANTS = {
  gm: '3.986004418e14', // m^3 s^-2, IERS
  earthRadius: '6.371e6', // m, mean radius (ground clock)
  orbitRadius: '2.6561e7', // m, GPS semi-major axis
  c: '299792458', // m/s, exact SI
  secondsPerDay: '86400',
} as const

export interface ClockBudget {
  readonly gravitationalGainMicroseconds: Q
  readonly velocityLossMicroseconds: Q
  readonly netMicroseconds: Q
}

/**
 * Weak-field clock rates: gravitational term (GM/R - GM/r)/c^2 and velocity
 * term v^2/(2 c^2) with v^2 = GM/r on a circular orbit. Ground rotation and
 * eccentricity are ignored (both below 0.2 microseconds per day).
 */
export function gpsClockBudget(): ClockBudget {
  const gm = Q.of(GPS_CONSTANTS.gm)
  const R = Q.of(GPS_CONSTANTS.earthRadius)
  const r = Q.of(GPS_CONSTANTS.orbitRadius)
  const c2 = Q.of(GPS_CONSTANTS.c).pow(2)
  const day = Q.of(GPS_CONSTANTS.secondsPerDay).mul(1_000_000)
  const grav = gm.div(R).sub(gm.div(r)).div(c2).mul(day)
  const vel = gm.div(r).div(c2.mul(2)).mul(day)
  return { gravitationalGainMicroseconds: grav, velocityLossMicroseconds: vel, netMicroseconds: grav.sub(vel) }
}

// ---------------------------------------------------------------------------
// Maxwell's point-charge problem (Foundation-0/physics0 -> point-charges)
// ---------------------------------------------------------------------------

/** Certified equilibrium counts recorded by Foundation-0/point-charges (interval Krawczyk, two verifiers). */
export const POINT_CHARGE_ANCHORS: readonly { readonly n: number; readonly certifiedCount: number }[] = [
  { n: 4, certifiedCount: 9 },
  { n: 5, certifiedCount: 24 },
  { n: 6, certifiedCount: 29 },
]

export function maxwellBound(n: number): number {
  return (n - 1) * (n - 1)
}

/** Two charges q1, q2 > 0 at 0 and 1: the single equilibrium sits where q1/x^2 = q2/(1-x)^2. */
export function twoChargeEquilibrium(q1Square: QLike, q2Square: QLike): Q {
  // with q1 = s1^2 and q2 = s2^2 the root x = s1/(s1 + s2) is rational
  const s1 = Q.of(q1Square)
  const s2 = Q.of(q2Square)
  return s1.div(s1.add(s2))
}

// ---------------------------------------------------------------------------
// Foundation-0/gravity anchor: the MOND acceleration scale coincidence
// ---------------------------------------------------------------------------

/** c H0 / (2 pi) for H0 in km/s/Mpc; a known-framework coincidence, not a derivation. */
export function mondScaleInterval(h0KmPerSPerMpc: QLike): Interval {
  const mpc = Q.of('3.0856775814913673e22') // metres per megaparsec (IAU 2015 parsec, 17 significant digits)
  const h0 = Q.of(h0KmPerSPerMpc).mul(1000).div(mpc)
  const cH0 = Q.of(GPS_CONSTANTS.c).mul(h0)
  return iDiv(point(cH0), iScale(piInterval(), 2))
}

// ---------------------------------------------------------------------------
// Superconductivity: London screening, Ginzburg-Landau type, fluxoid, SQUID
// ---------------------------------------------------------------------------

/** B(x)/B0 = exp(-x/lambda) inside a London superconductor. */
export function londonScreening(xOverLambda: QLike): Interval {
  return expInterval(Q.of(xOverLambda).neg())
}

/** Type II iff kappa = lambda/xi > 1/sqrt(2), decided exactly as 2 kappa^2 > 1. */
export function ginzburgLandauType(lambda: QLike, xi: QLike): 'type-I' | 'boundary' | 'type-II' {
  const k = Q.of(lambda).div(xi)
  const t = k.mul(k).mul(2)
  return t.lt(1) ? 'type-I' : t.eq(1) ? 'boundary' : 'type-II'
}

export const SI_EXACT = {
  h: '6.62607015e-34',
  e: '1.602176634e-19',
} as const

/** Superconducting flux quantum h/(2e), exact under the 2019 SI. */
export function fluxQuantum(): Q {
  return Q.of(SI_EXACT.h).div(Q.of(SI_EXACT.e).mul(2))
}

/**
 * Symmetric DC SQUID critical current 2 Ic |cos(pi Phi/Phi0)|, evaluated at
 * the rational flux fractions whose cosine is rational (0, 1/3, 1/2, 2/3, 1 ...).
 */
export function squidCriticalCurrent(ic: QLike, fluxFraction: QLike): Q {
  const f = Q.of(fluxFraction)
  const twelfths = f.mul(6) // multiples of pi/6
  if (!twelfths.isInteger()) throw new RangeError('NATSCI_SQUID_NEEDS_RATIONAL_COSINE')
  const k = Number(((twelfths.num % 12n) + 12n) % 12n)
  const cos: Record<number, Q | null> = { 0: Q.ONE, 1: null, 2: Q.HALF, 3: Q.ZERO, 4: Q.HALF.neg(), 5: null, 6: Q.MINUS_ONE, 7: null, 8: Q.HALF.neg(), 9: Q.ZERO, 10: Q.HALF, 11: null }
  const c = cos[k]
  if (!c) throw new RangeError('NATSCI_SQUID_NEEDS_RATIONAL_COSINE')
  return Q.of(ic).mul(2).mul(c.abs())
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export function physicsCertificates(): CertResult[] {
  const out: CertResult[] = []

  const h = Q.of('1/4')
  const w2 = Q.of(4)
  const se = symplecticEulerMatrix(h, w2)
  const x0: V2 = [Q.ONE, Q.ZERO]
  const path = orbit(se, x0, 64)
  const inv0 = shadowEnergy(h, w2, x0)
  const conserved = path.every((x) => shadowEnergy(h, w2, x).eq(inv0) && quadraticInvariant(se, x).eq(quadraticInvariant(se, x0)))
  out.push(
    cert('cert.natsci.symplectic-shadow-energy', 'exact', 'Symplectic Euler (h = 1/4, w^2 = 4) has determinant 1 and conserves p^2 + w^2 q^2 - h w^2 q p exactly for 64 steps', m2det(se).eq(1) && conserved && stepStability(se) === 'stable', {
      determinant: m2det(se),
      shadowEnergy: inv0,
      trace: m2trace(se),
    }),
  )

  const fe = explicitEulerMatrix('1/2', 1)
  const fePath = orbit(fe, x0, 8)
  const e0 = Q.ONE
  const e8 = fePath[8][0].pow(2).add(fePath[8][1].pow(2))
  out.push(
    cert('cert.natsci.explicit-euler-energy-growth', 'exact', 'Explicit Euler (h = 1/2, w = 1) has determinant 5/4, so the energy q^2 + p^2 grows by (5/4)^8 in 8 steps', m2det(fe).eq('5/4') && e8.eq(e0.mul(Q.of('5/4').pow(8))), {
      determinant: m2det(fe),
      energyAfter8: e8,
    }),
  )

  let s: Planar = { q: [Q.ONE, Q.ZERO], p: [Q.ZERO, Q.of('3/4')] }
  const l0 = angularMomentum(s)
  let lOk = true
  for (let k = 0; k < 4; k++) {
    s = centralKickDrift(s, '1/8', keplerLikeStrength)
    if (!angularMomentum(s).eq(l0)) lOk = false
  }
  let hs: Planar = { q: [Q.ONE, Q.ZERO], p: [Q.ZERO, Q.of('3/4')] }
  for (let k = 0; k < 32; k++) {
    hs = centralKickDrift(hs, '1/8', () => Q.ONE)
    if (!angularMomentum(hs).eq(l0)) lOk = false
  }
  out.push(
    cert('cert.natsci.discrete-noether-angular-momentum', 'exact', 'A kick-drift integrator with any central force keeps q x p exactly constant (4 steps of a rational 1/r^4 force, 32 steps of a harmonic force)', lOk, {
      angularMomentum: l0,
    }),
  )

  const ap = keplerApsides(1, 1, 3)
  out.push(
    cert('cert.natsci.kepler-vis-viva', 'exact', 'Orbit with GM = 1, periapsis 1, apoapsis 3: v_p^2 = 3/2, v_a^2 = 1/6, r v matches at both apsides and E = -GM/(2a) = -1/4', ap.vPeriSquared.eq('3/2') && ap.vApoSquared.eq('1/6') && ap.angularMomentumMatch && ap.energyPeri.eq(ap.energyFormula) && ap.energyApo.eq(ap.energyFormula), {
      semiMajor: ap.semiMajor,
      energy: ap.energyFormula,
      periodRatioSquared4to1: keplerPeriodRatioSquared(4, 1),
    }),
  )

  const gIn = uniformBallField(1, 2, 1)
  const gSurface = uniformBallField(1, 2, 2)
  const gOut = uniformBallField(1, 2, 4)
  out.push(
    cert('cert.natsci.gauss-uniform-ball', 'exact', 'Inside a uniform ball the field grows linearly (half radius gives half the surface field); outside it falls as 1/r^2', gIn.eq(gSurface.div(2)) && gOut.eq(gSurface.div(4)), {
      inside: gIn,
      surface: gSurface,
      outside: gOut,
    }),
  )

  const gps = gpsClockBudget()
  out.push(
    cert('cert.natsci.gps-clock-budget', 'exact', 'From GM, radii and c alone the GPS clock gains 45 to 46 microseconds a day from height and loses 7 to 8 from speed, net 38 to 39 (Luna: about +45, -7, +38)', gps.gravitationalGainMicroseconds.gt(45) && gps.gravitationalGainMicroseconds.lt(46) && gps.velocityLossMicroseconds.gt(7) && gps.velocityLossMicroseconds.lt(8) && gps.netMicroseconds.gt(38) && gps.netMicroseconds.lt(39), {
      gravitational: gps.gravitationalGainMicroseconds.toNumber().toFixed(3),
      velocity: gps.velocityLossMicroseconds.toNumber().toFixed(3),
      net: gps.netMicroseconds.toNumber().toFixed(3),
    }),
  )

  out.push(
    cert('cert.natsci.equivalence-principle', 'exact', 'Equal mass ratios give Eotvos parameter 0; a body with m_g/m_i = 1 + 10^-13 against 1 gives about 10^-13', eotvos(1, 1).isZero() && eotvos(Q.ONE.add(Q.of('1e-13')), 1).gt(0), {
      eta: eotvos(Q.ONE.add(Q.of('1e-13')), 1),
    }),
  )

  const bounds = POINT_CHARGE_ANCHORS.map((a) => ({ ...a, bound: maxwellBound(a.n) }))
  out.push(
    cert('cert.natsci.maxwell-point-charge-anchor', 'anchor', "Foundation-0/point-charges: four charges reach Maxwell's bound 9; five charges have 24 > 16 and six have 29 > 25 equilibria, so the bound (n-1)^2 fails", bounds[0].certifiedCount === bounds[0].bound && bounds[1].certifiedCount > bounds[1].bound && bounds[2].certifiedCount > bounds[2].bound && twoChargeEquilibrium(1, 3).eq('1/4'), {
      n4: `${bounds[0].certifiedCount} vs ${bounds[0].bound}`,
      n5: `${bounds[1].certifiedCount} vs ${bounds[1].bound}`,
      n6: `${bounds[2].certifiedCount} vs ${bounds[2].bound}`,
    }),
  )

  const mond = mondScaleInterval(70)
  out.push(
    cert('cert.natsci.gravity-mond-scale-anchor', 'anchor', 'Foundation-0/gravity (known framework, not reviewed by a person): c H0/(2 pi) at H0 = 70 km/s/Mpc lies between 1.0e-10 and 1.1e-10 m/s^2, near the fitted a0 ~ 1.2e-10; a numerical coincidence, not a derivation', iStrictlyAbove(mond, Q.of('1.0e-10')) && iStrictlyBelow(mond, Q.of('1.1e-10')), {
      cH0Over2Pi: mond,
    }),
  )

  const london = londonScreening(3)
  out.push(
    cert('cert.natsci.london-meissner-screening', 'exact', 'Three penetration depths inside, the field is below 1/20 of its surface value (e^-3 enclosed in rationals)', iStrictlyBelow(london, Q.of('1/20')) && iStrictlyAbove(london, Q.of('1/21')), {
      ratio: london,
    }),
  )

  out.push(
    cert('cert.natsci.ginzburg-landau-type', 'exact', 'kappa^2 = 1/2 is the exact Type I/II boundary: lead (lambda 37, xi 83 nm) is Type I, niobium (39, 38 nm) is Type II', ginzburgLandauType(37, 83) === 'type-I' && ginzburgLandauType(39, 38) === 'type-II' && ginzburgLandauType(1, 2) === 'type-I' && ginzburgLandauType(1, 1) === 'type-II', {
      lead: ginzburgLandauType(37, 83),
      niobium: ginzburgLandauType(39, 38),
    }),
  )

  const phi0 = fluxQuantum()
  out.push(
    cert('cert.natsci.josephson-fluxoid-squid', 'exact', 'Flux quantum h/2e is exact in SI (2.0678e-15 Wb); SQUID current 2 Ic|cos(pi Phi/Phi0)| is 2 Ic at 0, Ic at Phi0/3, 0 at Phi0/2 and periodic in Phi0', squidCriticalCurrent(1, 0).eq(2) && squidCriticalCurrent(1, '1/3').eq(1) && squidCriticalCurrent(1, '1/2').isZero() && squidCriticalCurrent(1, '4/3').eq(1) && phi0.gt(Q.of('2.0678e-15')) && phi0.lt(Q.of('2.0679e-15')), {
      fluxQuantum: phi0.toNumber().toExponential(9),
    }),
  )

  return out
}

// ---------------------------------------------------------------------------
// Graph content
// ---------------------------------------------------------------------------

export const PHYSICS_IDS = {
  inverseSquare: 'inv.inverse-square-flux',
  noether: 'inv.noether-conserved-quantity',
  equivalence: 'inv.equivalence-principle',
  fluxQuantization: 'inv.flux-quantization',
  gravletFall: 'portal.natsci.gravlet-fall',
  satelliteDrift: 'portal.natsci.satellite-drift',
  symplecticOscillator: 'portal.natsci.symplectic-oscillator',
  explicitEuler: 'portal.natsci.explicit-euler-oscillator',
  kepler: 'portal.natsci.kepler-vis-viva',
  gaussBall: 'portal.natsci.gauss-uniform-ball',
  pointCharges: 'portal.natsci.physics0-point-charges',
  gravityAudit: 'portal.natsci.gravity-mond-audit',
  london: 'portal.natsci.superconductor-london-gl',
  josephson: 'portal.natsci.josephson-squid',
} as const

export const PHYSICS_INVARIANTS: readonly InvariantNode[] = [
  invariant({
    id: PHYSICS_IDS.inverseSquare,
    title: 'Inverse-square flux (Gauss)',
    summary: 'A source spreads its field over spheres of area proportional to r^2, so total flux through any closed surface counts only what is inside.',
    structuralStatement: 'g(r) r^2 = G M_enc(r); outside a ball g ~ 1/r^2, inside a uniform ball g ~ r.',
    operatorSignature: 'divergence theorem for a point-source Green function',
    tier: 3,
    spines: [NATSCI_SPINES.opticsGravity],
    projections: [
      { lens: LENS.physics, title: 'Newtonian gravity and Coulomb force', phenomenon: 'Orbits and point-charge equilibria', observables: ['force at distance r'] },
      { lens: LENS.edumon, title: 'Gravlet pulls', phenomenon: 'Things fall toward the valley floor', observables: ['falling objects'] },
    ],
    tags: ['gravity', 'fields'],
  }),
  invariant({
    id: PHYSICS_IDS.noether,
    title: 'Symmetry gives a conserved quantity (Noether)',
    summary: 'If the rules do not change under a shift in time or a rotation, some quantity (energy, angular momentum) stays constant; good integrators keep a discrete version exactly.',
    structuralStatement: 'Continuous symmetry of the action -> conserved current; for a det-1 linear step M, x^T J M x is exactly invariant; a central kick preserves q x p.',
    operatorSignature: 'symmetry -> invariant',
    tier: 4,
    spines: [NATSCI_SPINES.opticsGravity, NATSCI_SPINES.balance],
    tags: ['variational', 'conservation'],
  }),
  invariant({
    id: PHYSICS_IDS.equivalence,
    title: 'Equivalence principle',
    summary: 'Gravitational and inertial mass are equal, so all bodies fall alike and clocks run at a rate set by the gravitational potential.',
    structuralStatement: 'a = (m_g/m_i) g with m_g/m_i = 1 for all bodies (Eotvos eta = 0); clock rate 1 + Phi/c^2 - v^2/(2c^2) in the weak field.',
    tier: 3,
    spines: [NATSCI_SPINES.opticsGravity],
    tags: ['gravity', 'relativity'],
  }),
  invariant({
    id: PHYSICS_IDS.fluxQuantization,
    title: 'Flux quantization from a single-valued phase',
    summary: 'A quantum phase must return to itself around a loop, so the magnetic flux through a superconducting ring comes in whole units of h/2e.',
    structuralStatement: 'oint grad(phase) = 2 pi n -> Phi = n h/(2e); SQUID current 2 Ic |cos(pi Phi/Phi0)| is periodic in Phi0.',
    tier: 6,
    spines: [NATSCI_SPINES.opticsGravity],
    tags: ['superconductivity', 'quantum'],
  }),
]

export const PHYSICS_PORTALS: readonly DomainPortal[] = [
  portal({
    id: PHYSICS_IDS.gravletFall,
    title: 'Gravlet drops a seed and a stone',
    summary: 'Gravlet (gravity) lets a seed pod and a pebble fall together: without air drag they land at the same time.',
    lens: LENS.edumon,
    tier: 1,
    invariantIds: [PHYSICS_IDS.equivalence, PHYSICS_IDS.inverseSquare],
    phenomenon: 'Heavy and light objects fall together',
    observables: ['landing order', 'drop height'],
    validRegime: 'Air drag negligible',
    edumonRef: { entityKind: 'origin_starter', originId: 'gravity', physicalAssumptions: ['no air resistance'] },
  }),
  portal({
    id: PHYSICS_IDS.satelliteDrift,
    title: 'Satellite Drift (Luna)',
    summary: 'A GPS clock gains about 45 microseconds a day from height and loses about 7 from speed: net +38.',
    lens: LENS.edumon,
    tier: 2,
    invariantIds: [PHYSICS_IDS.equivalence],
    phenomenon: 'Orbiting clocks run fast without correction',
    observables: ['daily clock offset'],
    validRegime: 'Weak field, circular orbit',
    edumonRef: { entityKind: 'lesson', companionId: 'luna', lessonIndex: 2 },
  }),
  portal({
    id: PHYSICS_IDS.symplecticOscillator,
    title: 'Symplectic oscillator step',
    summary: 'Kick then drift: a pendulum or planet integrator whose step matrix has determinant 1 keeps a shadow energy forever.',
    lens: LENS.physics,
    tier: 4,
    invariantIds: [OPTICS_IDS.unimodularTransfer, PHYSICS_IDS.noether],
    phenomenon: 'Long simulations that do not drift in energy',
    observables: ['step matrix', 'shadow energy', 'trace'],
    validRegime: 'Linear restoring force, 0 < h w < 2',
    sourceRepo: 'aska-physical/orbital-celestial-certs',
  }),
  portal({
    id: PHYSICS_IDS.explicitEuler,
    title: 'Explicit Euler oscillator',
    summary: 'The first integrator people write: update position and velocity from the old values. It looks fine for small steps.',
    lens: LENS.physics,
    tier: 3,
    invariantIds: [PHYSICS_IDS.noether],
    phenomenon: 'Simulated orbit slowly spirals outward',
    observables: ['energy per step'],
    validRegime: 'Short horizons only',
  }),
  portal({
    id: PHYSICS_IDS.kepler,
    title: 'Kepler orbits and vis-viva',
    summary: 'Speed at any radius follows v^2 = GM(2/r - 1/a); energy and angular momentum agree at both apsides.',
    lens: LENS.physics,
    tier: 4,
    invariantIds: [PHYSICS_IDS.inverseSquare, PHYSICS_IDS.noether],
    phenomenon: 'Planets move fastest at perihelion',
    observables: ['periapsis', 'apoapsis', 'speed'],
    validRegime: 'Two-body Newtonian gravity',
    sourceRepo: 'aska-physical/orbital-celestial-certs',
  }),
  portal({
    id: PHYSICS_IDS.gaussBall,
    title: 'Gauss and the uniform ball',
    summary: 'Inside a uniform planet gravity weakens linearly toward the center; outside it falls as 1/r^2.',
    lens: LENS.physics,
    tier: 3,
    invariantIds: [PHYSICS_IDS.inverseSquare],
    phenomenon: 'Gravity in a mine shaft',
    observables: ['radius', 'enclosed mass', 'field'],
    validRegime: 'Spherical symmetry',
  }),
  portal({
    id: PHYSICS_IDS.pointCharges,
    title: "Maxwell's point-charge problem",
    summary: 'How many equilibria can n positive point charges have? Maxwell guessed at most (n-1)^2; certified counts break it at n = 5.',
    lens: LENS.physics,
    tier: 6,
    invariantIds: [PHYSICS_IDS.inverseSquare],
    phenomenon: 'Equilibria of inverse-square fields',
    observables: ['number of equilibria', 'Krawczyk certificates'],
    validRegime: 'Positive charges in the plane or space, non-degenerate equilibria',
    sourceRepo: 'Foundation-0/physics0',
    tags: ['repo:Foundation-0/point-charges'],
  }),
  portal({
    id: PHYSICS_IDS.gravityAudit,
    title: 'Foundation-0/gravity known-framework audits',
    summary: 'Reproducible checks of MOND, superfluid dark matter and soliton scalings; the repository states it is not a new theory and not parameter-free.',
    lens: LENS.physics,
    tier: 6,
    invariantIds: [PHYSICS_IDS.inverseSquare, PHYSICS_IDS.equivalence],
    phenomenon: 'Galaxy rotation curves versus Newtonian prediction',
    observables: ['acceleration scale a0', 'baryonic Tully-Fisher slope'],
    validRegime: 'Known frameworks only; labelled COMPUTED (KNOWN-FRAMEWORK) and EMPIRICAL-FIT upstream',
    sourceRepo: 'Foundation-0/gravity',
  }),
  portal({
    id: PHYSICS_IDS.london,
    title: 'London screening and Ginzburg-Landau type',
    summary: 'A superconductor pushes magnetic field out within a penetration depth; kappa^2 = 1/2 separates Type I from Type II.',
    lens: LENS.physics,
    tier: 5,
    invariantIds: [PHYSICS_IDS.fluxQuantization],
    phenomenon: 'Meissner levitation, vortex lattices',
    observables: ['penetration depth', 'coherence length'],
    validRegime: 'Below Tc, London and GL limits',
    sourceRepo: 'aska-physical/superconductivity-london-josephson-certs',
  }),
  portal({
    id: PHYSICS_IDS.josephson,
    title: 'Josephson junctions and SQUIDs',
    summary: 'Two junctions in a ring interfere; the critical current oscillates with period h/2e of applied flux.',
    lens: LENS.physics,
    tier: 6,
    invariantIds: [PHYSICS_IDS.fluxQuantization],
    phenomenon: 'SQUID magnetometers measure femtotesla fields',
    observables: ['critical current', 'applied flux'],
    validRegime: 'Symmetric junctions, negligible loop inductance',
    sourceRepo: 'aska-physical/superconductivity-london-josephson-certs',
  }),
]

const EXPLICIT_EULER_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.explicit-euler-energy-drift',
  title: 'Explicit Euler pumps energy into an oscillator',
  summary: 'Any small-step integrator seems fine until long runs: explicit Euler multiplies phase-space area by 1 + h^2 w^2 every step.',
  regimeBoundary: 'Long horizons (many periods) for a conservative system',
  violatedInvariant: 'Unit determinant (symplectic area) of the step map',
  validSubRegime: 'Number of steps much smaller than 1/(h^2 w^2)',
  counterexampleWitness: {
    description: 'h = 1/2, w = 1, start (1, 0): after 8 steps q^2 + p^2 = (5/4)^8',
    minimalInput: { h: '1/2', omegaSquared: '1', steps: 8 },
    naivePrediction: 'energy stays near 1',
    actualOutcome: '390625/65536',
    failureMeasure: 'determinant 5/4 per step',
  },
}

const MAXWELL_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.maxwell-bound-n5',
  title: "Maxwell's (n-1)^2 bound fails at five charges",
  summary: 'Counting equilibria of inverse-square fields by Maxwell\'s heuristic works for n <= 4 but an explicit five-charge configuration has 24.',
  regimeBoundary: 'n >= 5 positive point charges',
  violatedInvariant: 'Equilibrium count <= (n-1)^2',
  validSubRegime: 'n = 2 (1 equilibrium) and the certified n = 4 maximum of 9',
  counterexampleWitness: {
    description: 'Foundation-0/point-charges five-charge configuration, interval-certified',
    minimalInput: { n: 5 },
    naivePrediction: 'at most 16 equilibria',
    actualOutcome: '24 equilibria',
  },
}

const CHARGE_2E_OBSTRUCTION: BoundaryObstruction = {
  id: 'obs.natsci.flux-quantum-single-electron',
  title: 'Flux quantum uses charge 2e, not e',
  summary: 'Treating the superconducting carrier as a single electron predicts a flux quantum h/e, twice the measured value.',
  regimeBoundary: 'Superconducting condensate (paired carriers)',
  violatedInvariant: 'Carrier charge e in the phase winding condition',
  validSubRegime: 'Normal-metal Aharonov-Bohm rings (period h/e)',
  counterexampleWitness: {
    description: 'Deaver-Fairbank and Doll-Nabauer (1961) measured flux steps of h/2e in superconducting cylinders',
    minimalInput: { carrierCharge: 'e' },
    naivePrediction: 'flux step h/e ~ 4.1357e-15 Wb',
    actualOutcome: 'flux step h/2e ~ 2.0678e-15 Wb',
  },
}

export const PHYSICS_EDGES: readonly ConceptEdge[] = [
  prereq(PHYSICS_IDS.gravletFall, PHYSICS_IDS.equivalence, 'Falling together is the equivalence principle'),
  prereq(PHYSICS_IDS.gravletFall, PHYSICS_IDS.inverseSquare, 'From falling to the law of the pull'),
  prereq(PHYSICS_IDS.equivalence, PHYSICS_IDS.satelliteDrift, 'Clock rate depends on potential and speed', 0.4),
  specializes(PHYSICS_IDS.inverseSquare, PHYSICS_IDS.gaussBall, 'Spherically symmetric mass'),
  prereq(PHYSICS_IDS.inverseSquare, PHYSICS_IDS.kepler, 'Orbits under inverse-square attraction'),
  prereq(PHYSICS_IDS.gravletFall, PHYSICS_IDS.explicitEuler, 'Simulating motion step by step', 0.5),
  prereq(PHYSICS_IDS.explicitEuler, PHYSICS_IDS.noether, 'Seeing energy drift motivates conserved quantities'),
  obstructs(PHYSICS_IDS.explicitEuler, PHYSICS_IDS.symplecticOscillator, EXPLICIT_EULER_OBSTRUCTION),
  prereq(PHYSICS_IDS.noether, PHYSICS_IDS.symplecticOscillator, 'Discrete symmetry keeps a discrete invariant'),
  prereq(PHYSICS_IDS.noether, PHYSICS_IDS.kepler, 'Energy and angular momentum conservation'),
  prereq(PHYSICS_IDS.symplecticOscillator, PHYSICS_IDS.kepler, 'Symplectic lattice kernels for orbits', 0.5),
  prereq(PHYSICS_IDS.kepler, PHYSICS_IDS.pointCharges, 'Equilibria of the same inverse-square potential'),
  obstructs(PHYSICS_IDS.gaussBall, PHYSICS_IDS.pointCharges, MAXWELL_OBSTRUCTION),
  prereq(PHYSICS_IDS.kepler, PHYSICS_IDS.gravityAudit, 'Rotation curves start from Kepler speeds'),
  prereq(PHYSICS_IDS.satelliteDrift, PHYSICS_IDS.gravityAudit, 'Gravity tests at the edge of known frameworks', 0.4),
  prereq(PHYSICS_IDS.symplecticOscillator, PHYSICS_IDS.fluxQuantization, 'Phase-space structure precedes quantum phase', 0.4),
  prereq(PHYSICS_IDS.fluxQuantization, PHYSICS_IDS.london, 'Condensate phase rigidity'),
  prereq(PHYSICS_IDS.london, PHYSICS_IDS.josephson, 'Weak links between superconductors'),
  obstructs(PHYSICS_IDS.london, PHYSICS_IDS.josephson, CHARGE_2E_OBSTRUCTION),
]

