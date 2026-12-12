// Runnable optimization dynamics, simulators and verifiers for the canon.
//
// Exact functions use the BigInt rationals in ./exact and return verdicts that
// depend on no tolerance. Sampled functions use the seeded PRNG and are always
// paired with a matched null in probes.ts. Each section names the theorem it
// checks and the regime where it holds.

import {
  Q,
  q,
  type QLike,
  type Mat,
  type Vec,
  type Rng,
  diag,
  dot,
  eye,
  frob2,
  floorLog2,
  gaussian,
  inverse,
  isOrthogonal,
  kron,
  madd,
  matMul,
  matVec,
  meq,
  mscale,
  msub,
  mulberry32,
  norm2,
  pow2,
  roundHalfEven,
  sqrtBounds,
  trace,
  det,
  transpose,
  vecCol,
  veq,
  vsub,
  vscale,
} from './exact'

// ===========================================================================
// 1. Quadratic gradient descent: the stability wall 0 < eta < 2 / lambda_max
// ===========================================================================

export interface GdStabilityReport {
  eta: Q
  lambdaMin: Q
  lambdaMax: Q
  /** 2 / lambda_max: the exact step-size wall. */
  wall: Q
  /** Per-mode multipliers 1 - eta * lambda. */
  factors: Q[]
  maxAbsFactor: Q
  stable: boolean
  /** Exactly on the wall: the stiffest mode flips sign forever without decaying. */
  marginal: boolean
  kappa: Q
  /** eta* = 2 / (lambda_min + lambda_max). */
  optimalEta: Q
  /** (kappa - 1) / (kappa + 1): best contraction factor of fixed-step GD. */
  optimalRate: Q
  /** Modes with negative multiplier: they flip sign each step (ravine walls). */
  oscillatingModes: number[]
}

/**
 * For f(x) = 1/2 x^T H x with H symmetric positive definite and eigenvalues
 * `eigs`, gradient descent x+ = x - eta H x multiplies the component along
 * each eigenvector by 1 - eta*lambda. It converges for every start iff every
 * |1 - eta*lambda| < 1, i.e. iff 0 < eta < 2 / lambda_max.
 */
export function gdStability(eigs: QLike[], etaIn: QLike): GdStabilityReport {
  const ls = eigs.map(Q.from)
  if (ls.length === 0 || ls.some((l) => l.sign() <= 0)) throw new RangeError('gdStability: eigenvalues must be positive')
  const eta = Q.from(etaIn)
  const lambdaMin = Q.min(...ls)
  const lambdaMax = Q.max(...ls)
  const factors = ls.map((l) => Q.ONE.sub(eta.mul(l)))
  const maxAbsFactor = Q.max(...factors.map((f) => f.abs()))
  const kappa = lambdaMax.div(lambdaMin)
  return {
    eta,
    lambdaMin,
    lambdaMax,
    wall: Q.TWO.div(lambdaMax),
    factors,
    maxAbsFactor,
    stable: maxAbsFactor.lt(1),
    marginal: maxAbsFactor.eq(1),
    kappa,
    optimalEta: Q.TWO.div(lambdaMin.add(lambdaMax)),
    optimalRate: kappa.sub(1).div(kappa.add(1)),
    oscillatingModes: factors.map((f, i) => (f.sign() < 0 ? i : -1)).filter((i) => i >= 0),
  }
}

export const quadLoss = (h: Mat, x: Vec): Q => dot(x, matVec(h, x)).div(2)

/** Exact GD trajectory x_{k+1} = x_k - eta H x_k. */
export function gdTrajectory(h: Mat, x0: QLike[], etaIn: QLike, steps: number): Vec[] {
  const eta = Q.from(etaIn)
  const xs: Vec[] = [x0.map(Q.from)]
  for (let k = 0; k < steps; k++) {
    const x = xs[xs.length - 1]
    xs.push(vsub(x, vscale(matVec(h, x), eta)))
  }
  return xs
}

/** The trajectory equals the closed form (I - eta H)^k x0 at every step. */
export function gdClosedFormHolds(h: Mat, x0: QLike[], etaIn: QLike, steps: number): boolean {
  const eta = Q.from(etaIn)
  const traj = gdTrajectory(h, x0, eta, steps)
  const m = msub(eye(h.length), mscale(h, eta))
  let p = eye(h.length)
  for (let k = 0; k <= steps; k++) {
    if (!veq(matVec(p, x0.map(Q.from)), traj[k])) return false
    p = matMul(p, m)
  }
  return true
}

/** Smallest k with |factor|^k <= target (exact), or null if |factor| >= 1. */
export function stepsToShrink(factor: QLike, target: QLike, cap = 100_000): number | null {
  const f = Q.from(factor).abs()
  const t = Q.from(target)
  if (f.ge(1)) return null
  let p = Q.ONE
  for (let k = 0; k <= cap; k++) {
    if (p.le(t)) return k
    p = p.mul(f)
    // Keep denominators bounded: compare in a coarse dyadic upper bound once large.
    if (p.d > 1n << 4096n) p = Q.of((p.n << 64n) / p.d + 1n, 1n << 64n)
  }
  return null
}

// ===========================================================================
// 2. Momentum as a discretised damped oscillator
// ===========================================================================

/** Jury/Schur-Cohn: both roots of z^2 + a1 z + a0 lie strictly inside the unit disc. */
export function juryStable2(a1: Q, a0: Q): boolean {
  return a0.abs().lt(1) && Q.ONE.add(a1).add(a0).sign() > 0 && Q.ONE.sub(a1).add(a0).sign() > 0
}

export interface MomentumModeReport {
  lambda: Q
  /** Characteristic polynomial z^2 + a1 z + a0 of the 2x2 companion step. */
  a1: Q
  a0: Q
  stable: boolean
  discriminant: Q
  /** Exact rho^2 when the roots are complex or repeated (rho^2 = a0); else null. */
  rhoSquaredExact: Q | null
  /** Exact rational enclosure of the spectral radius. */
  rhoBounds: { lo: Q; hi: Q }
  /** Complex roots: the mode rotates while decaying, as an underdamped oscillator. */
  underdamped: boolean
}

function rootRadiusBounds(a1: Q, a0: Q): { disc: Q; rho2: Q | null; lo: Q; hi: Q } {
  const disc = a1.mul(a1).sub(a0.mul(4))
  if (disc.sign() <= 0) {
    const s = sqrtBounds(a0.abs())
    return { disc, rho2: a0.abs(), lo: s.lo, hi: s.hi }
  }
  // Real roots (-a1 +- sqrt(disc)) / 2; the larger modulus is (|a1| + sqrt(disc)) / 2.
  const s = sqrtBounds(disc)
  return { disc, rho2: null, lo: a1.abs().add(s.lo).div(2), hi: a1.abs().add(s.hi).div(2) }
}

/**
 * Heavy ball x+ = x - eta*lambda*x + beta (x - x_prev) on one eigenmode.
 * Companion polynomial z^2 - (1 + beta - eta*lambda) z + beta.
 * Stable iff |beta| < 1 and 0 < eta*lambda < 2 (1 + beta).
 */
export function heavyBallMode(lambdaIn: QLike, etaIn: QLike, betaIn: QLike): MomentumModeReport {
  const lambda = Q.from(lambdaIn)
  const eta = Q.from(etaIn)
  const beta = Q.from(betaIn)
  const a1 = Q.ONE.add(beta).sub(eta.mul(lambda)).neg()
  const a0 = beta
  const r = rootRadiusBounds(a1, a0)
  return {
    lambda,
    a1,
    a0,
    stable: juryStable2(a1, a0),
    discriminant: r.disc,
    rhoSquaredExact: r.rho2,
    rhoBounds: { lo: r.lo, hi: r.hi },
    underdamped: r.disc.sign() < 0,
  }
}

/**
 * Nesterov y = x + beta (x - x_prev), x+ = y - eta*lambda*y on one mode.
 * Companion polynomial z^2 - (1 + beta)(1 - eta*lambda) z + beta (1 - eta*lambda).
 */
export function nesterovMode(lambdaIn: QLike, etaIn: QLike, betaIn: QLike): MomentumModeReport {
  const lambda = Q.from(lambdaIn)
  const eta = Q.from(etaIn)
  const beta = Q.from(betaIn)
  const c = Q.ONE.sub(eta.mul(lambda))
  const a1 = Q.ONE.add(beta).mul(c).neg()
  const a0 = beta.mul(c)
  const r = rootRadiusBounds(a1, a0)
  return {
    lambda,
    a1,
    a0,
    stable: juryStable2(a1, a0),
    discriminant: r.disc,
    rhoSquaredExact: r.rho2,
    rhoBounds: { lo: r.lo, hi: r.hi },
    underdamped: r.disc.sign() < 0,
  }
}

export interface PolyakTuning {
  eta: Q
  beta: Q
  /** rho^2 = beta for every mode in [mu, L]: (sqrt(kappa)-1)^2 / (sqrt(kappa)+1)^2. */
  rhoSquared: Q
  /** Best fixed-step GD factor squared, ((kappa-1)/(kappa+1))^2. */
  gdRateSquared: Q
  /** Every mode in [mu, L] has a non-positive discriminant (critically or under-damped). */
  allModesUnderdamped: boolean
  momentumBeatsGd: boolean
}

/**
 * Polyak's tuning for curvature in [mu, L]: eta = 4/(sqrt L + sqrt mu)^2,
 * beta = ((sqrt L - sqrt mu)/(sqrt L + sqrt mu))^2. Inputs are the square roots,
 * so every quantity stays rational. The check sweeps `probes` curvatures in
 * [mu, L] including both ends.
 */
export function polyakTuning(sqrtMuIn: QLike, sqrtLIn: QLike, probes = 9): PolyakTuning {
  const sm = Q.from(sqrtMuIn)
  const sl = Q.from(sqrtLIn)
  const mu = sm.mul(sm)
  const L = sl.mul(sl)
  const eta = Q.of(4).div(sl.add(sm).pow(2))
  const beta = sl.sub(sm).div(sl.add(sm)).pow(2)
  const kappa = L.div(mu)
  const gdRateSquared = kappa.sub(1).div(kappa.add(1)).pow(2)
  let all = true
  for (let i = 0; i < probes; i++) {
    const lam = mu.add(L.sub(mu).mul(i).div(probes - 1))
    const m = heavyBallMode(lam, eta, beta)
    if (m.discriminant.sign() > 0 || !m.rhoSquaredExact?.eq(beta) || !m.stable) all = false
  }
  return { eta, beta, rhoSquared: beta, gdRateSquared, allModesUnderdamped: all, momentumBeatsGd: beta.lt(gdRateSquared) }
}

/** Heavy-ball state (x_k, x_{k-1}) on f = 1/2 lambda x^2 (componentwise for diagonal H). */
export interface HeavyBallState {
  x: Vec
  xPrev: Vec
}

export function heavyBallStep(s: HeavyBallState, lambdas: Vec, eta: Q, beta: Q): HeavyBallState {
  const x = s.x.map((xi, i) => xi.sub(eta.mul(lambdas[i]).mul(xi)).add(beta.mul(xi.sub(s.xPrev[i]))))
  return { x, xPrev: s.x }
}

/** Damped oscillator x'' + gamma x' + lambda x = 0 as position and velocity. */
export interface OscillatorState {
  x: Vec
  v: Vec
}

/**
 * Semi-implicit (symplectic) Euler with friction factor (1 - gamma h):
 *   v+ = (1 - gamma h) v - h lambda x,  x+ = x + h v+.
 * With beta = 1 - gamma h and eta = h^2 this is exactly the heavy-ball step
 * under the chart (x_k, x_{k-1}) -> (x_k, (x_k - x_{k-1}) / h).
 */
export function dampedSymplecticStep(s: OscillatorState, lambdas: Vec, h: Q, gamma: Q): OscillatorState {
  const damp = Q.ONE.sub(gamma.mul(h))
  const v = s.v.map((vi, i) => damp.mul(vi).sub(h.mul(lambdas[i]).mul(s.x[i])))
  const x = s.x.map((xi, i) => xi.add(h.mul(v[i])))
  return { x, v }
}

/** With gamma = 0 the symplectic step on one mode has determinant 1 (area preserving). */
export function symplecticStepMatrix(lambda: QLike, h: QLike, gamma: QLike = 0): Mat {
  const l = Q.from(lambda)
  const hh = Q.from(h)
  const damp = Q.ONE.sub(Q.from(gamma).mul(hh))
  // [x+, v+] = M [x, v]
  return [
    [Q.ONE.sub(hh.mul(hh).mul(l)), hh.mul(damp)],
    [hh.mul(l).neg(), damp],
  ]
}

// ===========================================================================
// 3. Edge of stability on scalar factorisation f(a, b) = 1/2 (ab - 1)^2
// ===========================================================================

export interface FactorizationRun {
  seed: number
  converged: boolean
  sharpnessInit: number
  sharpnessFinal: number
  a: number
  b: number
}

/**
 * At any minimum ab = 1 the Hessian is [[b^2, 1], [1, a^2]] with eigenvalues
 * 0 and a^2 + b^2. A minimum is linearly stable for GD only if
 * eta (a^2 + b^2) <= 2, so a converged run must end at sharpness <= 2/eta.
 * Large steps therefore drive runs to flatter minima than where they start.
 */
export function factorizationGd(seed: number, eta: number, scale: number, steps = 4000): FactorizationRun {
  const rng = mulberry32(seed)
  // Imbalanced start: |a| large, |b| small, so init sharpness often exceeds 2/eta.
  let a = (0.5 + rng()) * scale
  let b = (0.05 + rng() * 0.2) * (rng() < 0.5 ? -1 : 1)
  const sharpnessInit = a * a + b * b
  for (let k = 0; k < steps; k++) {
    const r = a * b - 1
    const ga = r * b
    const gb = r * a
    a -= eta * ga
    b -= eta * gb
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 1e6) break
  }
  const converged = Number.isFinite(a) && Number.isFinite(b) && Math.abs(a * b - 1) < 1e-9
  return { seed, converged, sharpnessInit, sharpnessFinal: a * a + b * b, a, b }
}

export interface EdgeOfStabilityExperiment {
  eta: number
  wall: number
  runs: number
  converged: number
  /** Converged runs with final sharpness above 2/eta (theory says none). */
  violations: number
  /** Matched null: minima (a0, 1/a0) at the same start magnitudes, ignoring dynamics. */
  nullViolations: number
  nullCount: number
  violationRate: number
  nullViolationRate: number
}

export function edgeOfStabilityExperiment(seeds: number[], eta = 0.25, scale = 3): EdgeOfStabilityExperiment {
  const wall = 2 / eta
  let converged = 0
  let violations = 0
  let nullViolations = 0
  for (const s of seeds) {
    const r = factorizationGd(s, eta, scale)
    if (r.converged) {
      converged++
      if (r.sharpnessFinal > wall * (1 + 1e-6)) violations++
    }
    // Null: the minimum nearest the start along a, sharpness a0^2 + 1/a0^2.
    const rng = mulberry32(s)
    const a0 = (0.5 + rng()) * scale
    if (a0 * a0 + 1 / (a0 * a0) > wall) nullViolations++
  }
  return {
    eta,
    wall,
    runs: seeds.length,
    converged,
    violations,
    nullViolations,
    nullCount: seeds.length,
    violationRate: converged ? violations / converged : 1,
    nullViolationRate: nullViolations / seeds.length,
  }
}

// ===========================================================================
// 4. Preconditioning: Newton, Schur, diagonal (Adam/RMSProp), Kronecker (Shampoo)
// ===========================================================================

/**
 * For a 2x2 matrix M with real positive eigenvalues, tr(M)^2 / det(M) =
 * kappa + 2 + 1/kappa, which is strictly increasing in kappa >= 1. So
 * comparing this rational number compares condition numbers exactly.
 */
export function kappaInvariant2(m: Mat): Q {
  if (m.length !== 2) throw new RangeError('kappaInvariant2: 2x2 only')
  return trace(m).pow(2).div(det(m))
}

/** Exact kappa enclosure of a 2x2 SPD-similar matrix from its invariant r = kappa + 2 + 1/kappa. */
export function kappaBounds2(m: Mat): { lo: Q; hi: Q } {
  const r = kappaInvariant2(m)
  // kappa = ((r - 2) + sqrt((r-2)^2 - 4)) / 2
  const s = sqrtBounds(r.sub(2).pow(2).sub(4))
  return { lo: r.sub(2).add(s.lo).div(2), hi: r.sub(2).add(s.hi).div(2) }
}

/** Preconditioned operator D^{-1} H for a positive diagonal D. */
export const diagPrecondition = (h: Mat, d: QLike[]): Mat => h.map((row, i) => row.map((x) => x.div(d[i])))

/**
 * Rotated ravine H = [[a, b], [b, a]] (eigenvectors at 45 degrees, eigenvalues
 * a +- b). For every positive diagonal D = diag(d1, d2):
 *   inv(D^{-1} H) - inv(H) = a^2 (d1 - d2)^2 / (d1 d2 (a^2 - b^2)) >= 0,
 * so no diagonal preconditioner improves its condition number; Jacobi (d1 = d2)
 * leaves it unchanged. The axis-aligned ravine diag(a+b, a-b) is fixed by
 * D = diag(a+b, a-b), giving kappa = 1.
 */
export function rotatedRavineDiagonalGap(aIn: QLike, bIn: QLike, d1In: QLike, d2In: QLike) {
  const a = Q.from(aIn)
  const b = Q.from(bIn)
  const d1 = Q.from(d1In)
  const d2 = Q.from(d2In)
  if (!(a.gt(b.abs()) && d1.sign() > 0 && d2.sign() > 0)) throw new RangeError('rotatedRavineDiagonalGap: need a > |b|, d > 0')
  const h: Mat = [
    [a, b],
    [b, a],
  ]
  const before = kappaInvariant2(h)
  const after = kappaInvariant2(diagPrecondition(h, [d1, d2]))
  const predicted = a.pow(2).mul(d1.sub(d2).pow(2)).div(d1.mul(d2).mul(a.pow(2).sub(b.pow(2))))
  return { before, after, gap: after.sub(before), predicted, identityHolds: after.sub(before).eq(predicted), neverImproves: after.ge(before) }
}

/** Newton's step x - H^{-1} grad lands on the minimiser of a quadratic in one step. */
export function newtonOneStep(h: Mat, x0: QLike[]): { x1: Vec; atMinimum: boolean; preconditionedKappaIsOne: boolean } {
  const x = x0.map(Q.from)
  const x1 = vsub(x, matVec(inverse(h), matVec(h, x)))
  return { x1, atMinimum: x1.every((v) => v.isZero()), preconditionedKappaIsOne: meq(matMul(inverse(h), h), eye(h.length)) }
}

/**
 * Block elimination of the fast variables y in f(x, y) = 1/2 [x;y]^T M [x;y]:
 * minimising over y leaves 1/2 x^T (M/D) x with the Schur complement M/D,
 * where D is the y-block. Here the y-block is the trailing block from k.
 */
export function eliminateFastBlock(m: Mat, k: number, x: QLike[]) {
  const xv = x.map(Q.from)
  const A = m.slice(0, k).map((r) => r.slice(0, k))
  const B = m.slice(0, k).map((r) => r.slice(k))
  const C = m.slice(k).map((r) => r.slice(0, k))
  const D = m.slice(k).map((r) => r.slice(k))
  const yStar = vscale(matVec(matMul(inverse(D), C), xv), -1)
  const full = [...xv, ...yStar]
  const reduced = msub(A, matMul(matMul(B, inverse(D)), C))
  return {
    yStar,
    reducedHessian: reduced,
    fullValue: quadLoss(m, full),
    reducedValue: quadLoss(reduced, xv),
    agrees: quadLoss(m, full).eq(quadLoss(reduced, xv)),
    /** Gradient in y vanishes at y*: C x + D y* = 0. */
    stationary: matVec(C, xv).every((v, i) => v.add(matVec(D, yStar)[i]).isZero()),
    determinantSplits: det(m).eq(det(D).mul(det(reduced))),
  }
}

/**
 * Loss f(W) = 1/2 tr(W^T A W B) with SPD A (m x m) and B (n x n) has gradient
 * G = A W B and Hessian B kron A acting on vec(W). The Kronecker-factored step
 * W - A^{-1} G B^{-1} is the exact Newton step and reaches W = 0 at once. A
 * diagonal preconditioner built from diag(B kron A) does not, unless A and B
 * are diagonal. Shampoo and K-FAC estimate these two factors from gradient
 * statistics; this check covers the idealised case where the factors are exact.
 */
export function kroneckerNewtonCheck(a: Mat, b: Mat, w: Mat) {
  const g = matMul(matMul(a, w), b)
  const kron1 = msub(w, matMul(matMul(inverse(a), g), inverse(b)))
  const hess = kron(b, a)
  const vecIdentity = veq(vecCol(g), matVec(hess, vecCol(w)))
  const dvec = hess.map((r, i) => r[i])
  const vw = vecCol(w)
  const vg = vecCol(g)
  const diagStep = vw.map((x, i) => x.sub(vg[i].div(dvec[i])))
  return {
    gradient: g,
    vecIdentity,
    kroneckerStepZero: kron1.every((r) => r.every((x) => x.isZero())),
    diagonalStepResidual: norm2(diagStep),
    diagonalStepZero: diagStep.every((x) => x.isZero()),
  }
}

// ===========================================================================
// 5. Spectral-norm steepest descent: Newton-Schulz orthogonalisation (Muon)
// ===========================================================================

/** Cubic Newton-Schulz on one singular value: p(s) = 3/2 s - 1/2 s^3. */
export const nsCubic = (s: QLike): Q => {
  const x = Q.from(s)
  return x.mul(3).div(2).sub(x.pow(3).div(2))
}

/**
 * For 0 < s <= 1: p(s) - s = s (1 - s^2) / 2 >= 0 and 1 - p(s) = (1 - s)^2 (2 + s) / 2 >= 0,
 * so the iteration increases s monotonically toward 1. For s > sqrt(3) it
 * returns a negative value (sign flip), and |p(s)| > s for s >= 5/2.
 */
export function nsCubicIdentities(s: QLike) {
  const x = Q.from(s)
  const p = nsCubic(x)
  return {
    p,
    increaseIdentity: p.sub(x).eq(x.mul(Q.ONE.sub(x.pow(2))).div(2)),
    gapIdentity: Q.ONE.sub(p).eq(Q.ONE.sub(x).pow(2).mul(x.add(2)).div(2)),
    monotoneToOne: x.sign() > 0 && x.le(1) ? p.ge(x) && p.le(1) : null,
  }
}

/** Muon's quintic p(s) = a s + b s^3 + c s^5 with a = 3.4445, b = -4.7750, c = 2.0315. */
export const MUON_QUINTIC = { a: Q.dec('3.4445'), b: Q.dec('-4.7750'), c: Q.dec('2.0315') }
export const muonQuintic = (s: QLike): Q => {
  const x = Q.from(s)
  return MUON_QUINTIC.a.mul(x).add(MUON_QUINTIC.b.mul(x.pow(3))).add(MUON_QUINTIC.c.mul(x.pow(5)))
}

/** One matrix Newton-Schulz step X+ = 3/2 X - 1/2 X X^T X. */
export const nsCubicMatrix = (x: Mat): Mat => msub(mscale(x, q(3, 2)), mscale(matMul(matMul(x, transpose(x)), x), q(1, 2)))

export interface NewtonSchulzReport {
  /** ||X_k^T X_k - I||_F^2 after each step, starting from the scaled input. */
  defects: Q[]
  monotone: boolean
  /** Rational scale c >= ||G||_F used so every singular value of G / c is at most 1. */
  scale: Q
  final: Mat
}

/** Orthogonalise G toward its polar factor U V^T, exactly, for `steps` steps. */
export function newtonSchulzOrthogonalize(g: Mat, steps: number): NewtonSchulzReport {
  const scale = sqrtBounds(frob2(g), q(1, 1000)).hi
  let x = mscale(g, scale.inv())
  const n = g[0].length
  const defect = (m: Mat) => frob2(msub(matMul(transpose(m), m), eye(n)))
  const defects = [defect(x)]
  for (let k = 0; k < steps; k++) {
    x = nsCubicMatrix(x)
    defects.push(defect(x))
  }
  return { defects, monotone: defects.every((d, i) => i === 0 || d.le(defects[i - 1])), scale, final: x }
}

/** NS commutes with rational orthogonal maps: NS(U X V^T) = U NS(X) V^T. */
export function nsOrthogonalEquivariance(x: Mat, u: Mat, v: Mat): boolean {
  if (!isOrthogonal(u) || !isOrthogonal(v)) return false
  const lhs = nsCubicMatrix(matMul(matMul(u, x), transpose(v)))
  const rhs = matMul(matMul(u, nsCubicMatrix(x)), transpose(v))
  return meq(lhs, rhs)
}

// ===========================================================================
// 6. Gradient noise scale and the critical batch size
// ===========================================================================

/**
 * For a finite population of per-example gradients g_i, a minibatch of size B
 * drawn uniformly with replacement has E||g_B||^2 = ||g||^2 + tr(Sigma)/B,
 * where Sigma is the population covariance. Checked by enumerating all n^B
 * batches exactly.
 */
export function minibatchNormIdentity(grads: QLike[][], batch: number) {
  const g = grads.map((r) => r.map(Q.from))
  const n = g.length
  const dim = g[0].length
  const mean = Array.from({ length: dim }, (_, j) => Q.sum(g.map((r) => r[j])).div(n))
  const trSigma = Q.sum(g.map((r) => norm2(vsub(r, mean)))).div(n)
  let total = Q.ZERO
  let count = 0
  const idx = Array(batch).fill(0)
  for (;;) {
    const m = Array.from({ length: dim }, (_, j) => Q.sum(idx.map((i) => g[i][j])).div(batch))
    total = total.add(norm2(m))
    count++
    let p = 0
    while (p < batch && ++idx[p] === n) idx[p++] = 0
    if (p === batch) break
  }
  const expected = total.div(count)
  const predicted = norm2(mean).add(trSigma.div(batch))
  return { expected, predicted, holds: expected.eq(predicted), trSigma, meanNorm2: norm2(mean), noiseScale: trSigma.div(norm2(mean)), batchesEnumerated: count }
}

/**
 * Empirical model of large-batch training: S = S_min (1 + B_noise / B) and
 * E = E_min (1 + B / B_noise) with B_noise = E_min / S_min. Then
 * (S/S_min - 1)(E/E_min - 1) = 1 for every batch size, and at B = B_noise both
 * costs are exactly twice their minimum.
 */
export function stepsExamplesTradeoff(sMin: QLike, eMin: QLike, batch: QLike) {
  const s0 = Q.from(sMin)
  const e0 = Q.from(eMin)
  const b = Q.from(batch)
  const bNoise = e0.div(s0)
  const s = s0.mul(Q.ONE.add(bNoise.div(b)))
  const e = e0.mul(Q.ONE.add(b.div(bNoise)))
  return { bNoise, steps: s, examples: e, hyperbola: s.div(s0).sub(1).mul(e.div(e0).sub(1)), examplesEqualsStepsTimesBatch: e.eq(s.mul(b)) }
}

// ===========================================================================
// 7. Saddles: exact stable-manifold trap and seeded escape
// ===========================================================================

/** GD on f = x^2/2 - y^2/2: x_k = (1-eta)^k x0, y_k = (1+eta)^k y0, exactly. */
export function saddleGd(etaIn: QLike, x0: QLike, y0: QLike, steps: number) {
  const eta = Q.from(etaIn)
  let x = Q.from(x0)
  let y = Q.from(y0)
  for (let k = 0; k < steps; k++) {
    x = x.sub(eta.mul(x))
    y = y.add(eta.mul(y))
  }
  return {
    x,
    y,
    closedForm: x.eq(Q.ONE.sub(eta).pow(steps).mul(x0)) && y.eq(Q.ONE.add(eta).pow(steps).mul(y0)),
    trapped: y.isZero(),
  }
}

/** Steps for perturbed GD to leave the saddle of f = x^2/2 - y^2/2 + y^4/4 (|y| > 1/2). */
export function saddleEscapeSteps(seed: number, eta: number, noise: number, cap = 5000): number {
  const rng = mulberry32(seed)
  let x = 1
  let y = 0
  for (let k = 1; k <= cap; k++) {
    const gx = x
    const gy = -y + y * y * y
    x = x - eta * gx + noise * gaussian(rng)
    y = y - eta * gy + noise * gaussian(rng)
    if (Math.abs(y) > 0.5) return k
  }
  return cap
}

// ===========================================================================
// 8. Seeded ravine optimisation with matched nulls
// ===========================================================================

export type OptimizerName = 'gd' | 'heavy-ball' | 'rmsprop' | 'adam'

export interface RavineConfig {
  kappa: number
  /** Rotate eigenvectors by 45 degrees (true) or keep them on the axes (false). */
  rotated: boolean
  optimizer: OptimizerName
  seed: number
  steps?: number
  /** Relative loss target. */
  tol?: number
  /** Gradient noise standard deviation (relative to sqrt of curvature). */
  noise?: number
}

/** Iterations until loss <= tol * loss0 on a 2D quadratic ravine (cap if never). */
export function ravineRun(cfg: RavineConfig): number {
  const steps = cfg.steps ?? 3000
  const tol = cfg.tol ?? 1e-6
  const noise = cfg.noise ?? 0
  const rng = mulberry32(cfg.seed)
  const L = 1
  const mu = 1 / cfg.kappa
  const c = Math.SQRT1_2
  // H = R diag(L, mu) R^T
  const h = cfg.rotated
    ? [
        [(L + mu) / 2, (L - mu) / 2],
        [(L - mu) / 2, (L + mu) / 2],
      ]
    : [
        [L, 0],
        [0, mu],
      ]
  const ang = rng() * 2 * Math.PI
  let x = [Math.cos(ang), Math.sin(ang)]
  if (cfg.rotated) x = [c * (x[0] - x[1]), c * (x[0] + x[1])]
  const loss = (v: number[]) => 0.5 * (v[0] * (h[0][0] * v[0] + h[0][1] * v[1]) + v[1] * (h[1][0] * v[0] + h[1][1] * v[1]))
  const l0 = loss(x)
  let xPrev = x.slice()
  const m = [0, 0]
  const v = [0, 0]
  const sqk = Math.sqrt(cfg.kappa)
  const hbEta = 4 / (Math.sqrt(L) + Math.sqrt(mu)) ** 2
  const hbBeta = ((sqk - 1) / (sqk + 1)) ** 2
  for (let k = 1; k <= steps; k++) {
    const g = [h[0][0] * x[0] + h[0][1] * x[1], h[1][0] * x[0] + h[1][1] * x[1]].map((gi) => gi + noise * gaussian(rng))
    let next: number[]
    if (cfg.optimizer === 'gd') {
      const eta = 2 / (L + mu)
      next = [x[0] - eta * g[0], x[1] - eta * g[1]]
    } else if (cfg.optimizer === 'heavy-ball') {
      next = [x[0] - hbEta * g[0] + hbBeta * (x[0] - xPrev[0]), x[1] - hbEta * g[1] + hbBeta * (x[1] - xPrev[1])]
    } else {
      const b1 = cfg.optimizer === 'adam' ? 0.9 : 0
      const b2 = 0.999
      const lr = 0.01
      next = [0, 0]
      for (let i = 0; i < 2; i++) {
        m[i] = b1 * m[i] + (1 - b1) * g[i]
        v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i]
        const mh = m[i] / (1 - b1 ** k || 1)
        const vh = v[i] / (1 - b2 ** k)
        next[i] = x[i] - (lr * mh) / (Math.sqrt(vh) + 1e-12)
      }
    }
    xPrev = x
    x = next
    if (!Number.isFinite(x[0]) || !Number.isFinite(x[1])) return steps
    if (loss(x) <= tol * l0) return k
  }
  return steps
}

export interface RavineComparison {
  label: string
  seeds: number[]
  treatment: number[]
  control: number[]
  /** Median iterations, treatment over control. */
  medianRatio: number
  /** Fraction of seeds where treatment needed strictly more steps than control. */
  treatmentSlowerRate: number
}

const median = (xs: number[]) => {
  const s = xs.slice().sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function compareRavine(label: string, seeds: number[], treatment: Omit<RavineConfig, 'seed'>, control: Omit<RavineConfig, 'seed'>): RavineComparison {
  const t = seeds.map((seed) => ravineRun({ ...treatment, seed }))
  const c = seeds.map((seed) => ravineRun({ ...control, seed }))
  return {
    label,
    seeds,
    treatment: t,
    control: c,
    medianRatio: median(t) / Math.max(1, median(c)),
    treatmentSlowerRate: t.filter((x, i) => x > c[i]).length / seeds.length,
  }
}

// ===========================================================================
// 9. Normalisation geometry and scale-invariant effective learning rate
// ===========================================================================

/**
 * Normalised values are x_i * k with k^2 rational (k = 1/sigma). We return the
 * centred values and k^2 so every comparison stays exact; the sign of output i
 * is the sign of its centred value and its square is c_i^2 * k^2.
 */
export interface NormalizedExact {
  centered: Vec
  invScaleSquared: Q | null
  squaredOutputs: Vec | null
  signs: number[]
}

function normalizeExact(xs: Vec, center: boolean): NormalizedExact {
  const n = xs.length
  const mean = center ? Q.sum(xs).div(n) : Q.ZERO
  const c = xs.map((x) => x.sub(mean))
  const v = Q.sum(c.map((x) => x.mul(x))).div(n)
  if (v.isZero()) return { centered: c, invScaleSquared: null, squaredOutputs: null, signs: c.map((x) => x.sign()) }
  const k2 = v.inv()
  return { centered: c, invScaleSquared: k2, squaredOutputs: c.map((x) => x.mul(x).mul(k2)), signs: c.map((x) => x.sign()) }
}

/** Training-mode BatchNorm over a batch for one channel (population variance, no epsilon). */
export const batchNormChannel = (batch: QLike[]): NormalizedExact => normalizeExact(batch.map(Q.from), true)
/** LayerNorm over the features of one sample. */
export const layerNorm = (x: QLike[]): NormalizedExact => normalizeExact(x.map(Q.from), true)
/** RMSNorm over the features of one sample. */
export const rmsNorm = (x: QLike[]): NormalizedExact => normalizeExact(x.map(Q.from), false)

export const sameNormalized = (a: NormalizedExact, b: NormalizedExact): boolean =>
  a.invScaleSquared !== null && b.invScaleSquared !== null && a.signs.join() === b.signs.join() && veq(a.squaredOutputs!, b.squaredOutputs!)

/** Equality of normalised outputs as exact vectors c * k: compare c (scaled) and k^2. */
function normalizedVectorEq(c1: Vec, k1: Q, c2: Vec, k2: Q): boolean {
  // c1 k1 = c2 k2 with k > 0  <=>  componentwise sign(c1)=sign(c2) and c1^2 k1^2 = c2^2 k2^2.
  return c1.every((x, i) => x.sign() === c2[i].sign() && x.mul(x).mul(k1).eq(c2[i].mul(c2[i]).mul(k2)))
}

/** RMSNorm(Qx) = Q RMSNorm(x) for every orthogonal Q. */
export function rmsNormCommutes(o: Mat, x: QLike[]): boolean {
  const xv = x.map(Q.from)
  const ox = matVec(o, xv)
  const a = rmsNorm(ox)
  const b = rmsNorm(xv)
  if (!a.invScaleSquared || !b.invScaleSquared) return false
  return normalizedVectorEq(a.centered, a.invScaleSquared, matVec(o, b.centered), b.invScaleSquared)
}

/** LayerNorm(Qx) = Q LayerNorm(x), tested on one input. Holds for all x iff Q maps the ones line to itself. */
export function layerNormCommutes(o: Mat, x: QLike[]): { commutes: boolean; preservesOnesLine: boolean } {
  const xv = x.map(Q.from)
  const a = layerNorm(matVec(o, xv))
  const b = layerNorm(xv)
  const ones = xv.map(() => Q.ONE)
  const o1 = matVec(o, ones)
  const preservesOnesLine = o1.every((v) => v.eq(o1[0])) && o1[0].abs().eq(1)
  if (!a.invScaleSquared || !b.invScaleSquared) return { commutes: false, preservesOnesLine }
  return { commutes: normalizedVectorEq(a.centered, a.invScaleSquared, matVec(o, b.centered), b.invScaleSquared), preservesOnesLine }
}

/**
 * Rayleigh quotient R(w) = w^T A w / w^T w is scale invariant. Its gradient
 * g = 2 (A w - R w) / (w^T w) satisfies w . g = 0 and g(c w) = g(w) / c. A GD
 * step therefore grows the norm: ||w - eta g||^2 = ||w||^2 + eta^2 ||g||^2, and
 * the effective step on the sphere is eta / ||w||^2, which shrinks as w grows.
 */
export function scaleInvariantStep(a: Mat, w: QLike[], etaIn: QLike, c: QLike = 3) {
  const wv = w.map(Q.from)
  const eta = Q.from(etaIn)
  const grad = (x: Vec) => {
    const ww = norm2(x)
    const r = dot(x, matVec(a, x)).div(ww)
    return vscale(vsub(matVec(a, x), vscale(x, r)), Q.TWO.div(ww))
  }
  const g = grad(wv)
  const gc = grad(vscale(wv, c))
  const w1 = vsub(wv, vscale(g, eta))
  return {
    orthogonal: dot(wv, g).isZero(),
    inverseScaling: veq(gc, vscale(g, Q.from(c).inv())),
    normGrowth: norm2(w1).sub(norm2(wv)),
    pythagoras: norm2(w1).eq(norm2(wv).add(eta.pow(2).mul(norm2(g)))),
    effectiveStep: eta.div(norm2(wv)),
  }
}

// ===========================================================================
// 10. FP8 formats, exact rounding and delayed scaling with an amax history
// ===========================================================================

export interface Fp8Format {
  name: 'E4M3' | 'E5M2'
  mantissaBits: number
  /** Exponent of the smallest normal number. */
  minNormalExp: number
  max: Q
  /** On overflow in non-saturating mode: E4M3 has no infinity (NaN), E5M2 has Inf. */
  overflowValue: 'NaN' | 'Inf'
}

export const E4M3: Fp8Format = { name: 'E4M3', mantissaBits: 3, minNormalExp: -6, max: q(448), overflowValue: 'NaN' }
export const E5M2: Fp8Format = { name: 'E5M2', mantissaBits: 2, minNormalExp: -14, max: q(57344), overflowValue: 'Inf' }

export const minSubnormal = (f: Fp8Format): Q => pow2(f.minNormalExp - f.mantissaBits)

export type Fp8Value = { kind: 'finite'; value: Q } | { kind: 'NaN' } | { kind: 'Inf'; sign: number }

/** Round a rational to FP8, nearest-even, with saturation or the format's overflow value. */
export function quantizeFp8(xIn: QLike, f: Fp8Format, saturating: boolean): Fp8Value {
  const x = Q.from(xIn)
  if (x.isZero()) return { kind: 'finite', value: Q.ZERO }
  const s = x.sign()
  const ax = x.abs()
  const e = Math.max(floorLog2(ax), f.minNormalExp)
  const ulp = pow2(e - f.mantissaBits)
  const r = Q.of(roundHalfEven(ax.div(ulp))).mul(ulp)
  if (r.gt(f.max)) {
    if (saturating) return { kind: 'finite', value: f.max.mul(s) }
    return f.overflowValue === 'NaN' ? { kind: 'NaN' } : { kind: 'Inf', sign: s }
  }
  return { kind: 'finite', value: r.mul(s) }
}

export interface DelayedScalingStep {
  t: number
  amax: Q
  scale: Q
  /** Largest scaled magnitude A_t * s_t. */
  scaledMax: Q
  saturated: boolean
  /** Theorem guard: A_t <= 2^m P_{t-1}. */
  guardHolds: boolean
}

/**
 * Delayed scaling: s_{t+1} = M / (2^m P_t), P_t the largest of the last H
 * amax values through t. If A_{t+1} <= 2^m P_t every scaled magnitude is at
 * most M (equality is safe). The new amax enters the history after
 * conversion, so a spike cannot protect itself.
 */
export function delayedScaling(amaxes: QLike[], history: number, margin: number, f: Fp8Format, initialScale: QLike = 1): DelayedScalingStep[] {
  const hist: Q[] = []
  const out: DelayedScalingStep[] = []
  let scale = Q.from(initialScale)
  amaxes.forEach((aIn, t) => {
    const a = Q.from(aIn)
    const p = hist.length ? Q.max(...hist) : null
    const scaledMax = a.mul(scale)
    out.push({ t, amax: a, scale, scaledMax, saturated: scaledMax.gt(f.max), guardHolds: p === null ? true : a.le(pow2(margin).mul(p)) })
    hist.push(a)
    if (hist.length > history) hist.shift()
    const pt = Q.max(...hist)
    if (!pt.isZero()) scale = f.max.div(pow2(margin).mul(pt))
  })
  return out
}

/** Values (in original units) below this threshold round to zero after scaling by s. */
export const underflowThreshold = (scale: QLike, f: Fp8Format): Q => minSubnormal(f).div(2).div(scale)

export interface SpikeUnderflowRun {
  seed: number
  underflowsAfterSpike: number
  underflowsNull: number
  steps: number
}

/**
 * Seeded simulation: gradients ~ |N(0, 1)| * 2^-3 per step, entries per step,
 * a single outlier spike of size `spike` at step 0 in the treatment run only.
 * Counts entries that round to zero in E4M3 over the next `history` steps.
 * Arithmetic of each rounding is exact; the inputs are sampled.
 */
export function spikeUnderflow(seed: number, history = 16, entries = 64, spike = 4096, f: Fp8Format = E4M3): SpikeUnderflowRun {
  const run = (withSpike: boolean) => {
    const rng = mulberry32(seed)
    const steps: Q[][] = []
    for (let t = 0; t <= history; t++) {
      const row = Array.from({ length: entries }, () => Q.fromFloat(Math.abs(gaussian(rng)) / 8))
      if (t === 0 && withSpike) row[0] = Q.of(spike)
      steps.push(row)
    }
    const sched = delayedScaling(steps.map((r) => Q.max(...r)), history, 0, f)
    let zeros = 0
    for (let t = 1; t <= history; t++) {
      for (const v of steps[t]) {
        const qv = quantizeFp8(v.mul(sched[t].scale), f, true)
        if (qv.kind === 'finite' && qv.value.isZero()) zeros++
      }
    }
    return zeros
  }
  return { seed, underflowsAfterSpike: run(true), underflowsNull: run(false), steps: history }
}

// ===========================================================================
// 11. RoPE, linear position interpolation, NTK-by-parts / YaRN
// ===========================================================================

/** Rational enclosure of pi used to classify bands with certainty. */
export const PI_LO = q(333, 106)
export const PI_HI = q(355, 113)

/** Frequencies theta_i = ratio^{-i} for i = 0..pairs-1 (base = ratio^{pairs}). */
export const ropeFrequencies = (pairs: number, ratio: QLike = 2): Q[] => Array.from({ length: pairs }, (_, i) => Q.from(ratio).pow(-i))

export type YarnBand = 'extrapolate' | 'interpolate' | 'ramp' | 'ambiguous'

/**
 * r = L_train * theta / (2 pi) is the number of full turns a pair completed in
 * training. NTK-by-parts / YaRN keeps pairs with r > beta unchanged (they saw
 * many turns), divides pairs with r < alpha by the scale s, and ramps between.
 * With pi known only inside [PI_LO, PI_HI] the band is decided exactly or
 * reported as ambiguous.
 */
export function yarnBand(theta: QLike, lTrain: QLike, alpha: QLike, beta: QLike): YarnBand {
  const t = Q.from(theta).mul(lTrain)
  const rHi = t.div(PI_LO.mul(2))
  const rLo = t.div(PI_HI.mul(2))
  const band = (r: Q): YarnBand => (r.lt(alpha) ? 'interpolate' : r.gt(beta) ? 'extrapolate' : 'ramp')
  const a = band(rLo)
  const b = band(rHi)
  return a === b ? a : 'ambiguous'
}

export type ExtensionRule = 'blind' | 'linear-pi' | 'yarn'

/** Per-pair frequency under a context-extension rule with scale s. Ramp pairs use the lower-bound ramp weight. */
export function extendedFrequencies(thetas: QLike[], s: QLike, rule: ExtensionRule, lTrain: QLike, alpha: QLike = 1, beta: QLike = 32): Q[] {
  const sc = Q.from(s)
  return thetas.map((thIn) => {
    const th = Q.from(thIn)
    if (rule === 'blind') return th
    if (rule === 'linear-pi') return th.div(sc)
    const band = yarnBand(th, lTrain, alpha, beta)
    if (band === 'extrapolate') return th
    if (band === 'interpolate') return th.div(sc)
    // Ramp: gamma = (r - alpha) / (beta - alpha) with r computed from PI_HI (conservative).
    const r = th.mul(lTrain).div(PI_HI.mul(2))
    const gamma = r.sub(alpha).div(Q.from(beta).sub(alpha))
    return Q.ONE.sub(gamma).mul(th.div(sc)).add(gamma.mul(th))
  })
}

export interface RopeExtensionReport {
  rule: ExtensionRule
  /** Angle between offsets 1 and 2 on the fastest pair (local resolution). */
  fastestSeparation: Q
  /** Final angle L_new * theta'_i on the probed slow pair. */
  slowPairFinalAngle: Q
  /** Training-time maximum angle on that pair. */
  slowPairTrainAngle: Q
  /** Fast pairs whose resolution equals the original. */
  fastPairsPreserved: number
  fastPairs: number
}

/**
 * Reproduces the certificate table: 32 components (16 pairs), base 65536,
 * frequencies 1, 1/2, ..., 1/32768; context 4096 -> 131072 (s = 32).
 * Blind: separation 1, pair-12 angle 32. Linear PI: 1/32 and 1. YaRN(1, 32): 1 and 1.
 */
export function ropeExtensionReport(rule: ExtensionRule, opts: { pairs?: number; lTrain?: number; lNew?: number; slowPair?: number } = {}): RopeExtensionReport {
  const pairs = opts.pairs ?? 16
  const lTrain = q(opts.lTrain ?? 4096)
  const lNew = q(opts.lNew ?? 131072)
  const slow = opts.slowPair ?? 12
  const s = lNew.div(lTrain)
  const th = ropeFrequencies(pairs, 2)
  const ext = extendedFrequencies(th, s, rule, lTrain)
  const fast = th.map((t, i) => (yarnBand(t, lTrain, 1, 32) === 'extrapolate' ? i : -1)).filter((i) => i >= 0)
  return {
    rule,
    fastestSeparation: ext[0],
    slowPairFinalAngle: lNew.mul(ext[slow]),
    slowPairTrainAngle: lTrain.mul(th[slow]),
    fastPairsPreserved: fast.filter((i) => ext[i].eq(th[i])).length,
    fastPairs: fast.length,
  }
}

/** Complex rational number for exact RoPE algebra on one pair. */
export type Cq = { re: Q; im: Q }
export const cmul = (a: Cq, b: Cq): Cq => ({ re: a.re.mul(b.re).sub(a.im.mul(b.im)), im: a.re.mul(b.im).add(a.im.mul(b.re)) })
export const cpow = (a: Cq, k: number): Cq => {
  let out: Cq = { re: Q.ONE, im: Q.ZERO }
  for (let i = 0; i < k; i++) out = cmul(out, a)
  return out
}
/** Unit complex number from half-angle tangent t (rational point on the circle). */
export const unitFromHalfTan = (t: QLike): Cq => {
  const tt = Q.from(t)
  const den = Q.ONE.add(tt.mul(tt))
  return { re: Q.ONE.sub(tt.mul(tt)).div(den), im: tt.mul(2).div(den) }
}
/** Real part of a * conj(b): the 2D dot product of the two pairs. */
export const pairDot = (a: Cq, b: Cq): Q => a.re.mul(b.re).add(a.im.mul(b.im))

/**
 * RoPE relative-position law: <R^m q, R^n k> = <q, R^{n-m} k> for the
 * rotation R by a rational unit complex number, all exact.
 */
export function ropeRelativeLaw(t: QLike, qv: Cq, kv: Cq, m: number, n: number) {
  const r = unitFromHalfTan(t)
  const lhs = pairDot(cmul(cpow(r, m), qv), cmul(cpow(r, n), kv))
  const rhs = n >= m ? pairDot(qv, cmul(cpow(r, n - m), kv)) : pairDot(cmul(cpow(r, m - n), qv), kv)
  const normPreserved = pairDot(cmul(r, qv), cmul(r, qv)).eq(pairDot(qv, qv))
  return { lhs, rhs, holds: lhs.eq(rhs), normPreserved, unit: pairDot(r, r).eq(1) }
}

/** YaRN attention temperature: sqrt(1/t) = 0.1 ln(s) + 1 (published fit, anchor only). */
export const yarnAttentionScale = (s: number): number => (s <= 1 ? 1 : 0.1 * Math.log(s) + 1)

// ===========================================================================
// 12. Graph Laplacians, Kron reduction, effective resistance, conductance
// ===========================================================================

export type WeightedEdge = [number, number, QLike]

export function laplacian(n: number, edges: WeightedEdge[]): Mat {
  const l = Array.from({ length: n }, () => Array.from({ length: n }, () => Q.ZERO))
  for (const [i, j, wIn] of edges) {
    const w = Q.from(wIn)
    l[i][i] = l[i][i].add(w)
    l[j][j] = l[j][j].add(w)
    l[i][j] = l[i][j].sub(w)
    l[j][i] = l[j][i].sub(w)
  }
  return l
}

/** Dirichlet energy x^T L x = sum_edges w (x_i - x_j)^2 (power dissipated in a resistor network). */
export function dirichletEnergy(n: number, edges: WeightedEdge[], x: QLike[]) {
  const xv = x.map(Q.from)
  const quad = dot(xv, matVec(laplacian(n, edges), xv))
  const sum = Q.sum(edges.map(([i, j, w]) => Q.from(w).mul(xv[i].sub(xv[j]).pow(2))))
  return { quad, sum, holds: quad.eq(sum) }
}

/**
 * Kron reduction: eliminating interior nodes of a conductance Laplacian is a
 * Schur complement. Reducing onto two terminals leaves [[g, -g], [-g, g]] with
 * g the effective conductance, so R_eff = 1/g.
 */
export function effectiveResistance(n: number, edges: WeightedEdge[], s: number, t: number): Q {
  const l = laplacian(n, edges)
  const order = [s, t, ...[...Array(n).keys()].filter((i) => i !== s && i !== t)]
  const p = order.map((i) => order.map((j) => l[i][j]))
  // Schur complement onto the first two (terminals): A - B D^{-1} C.
  const A = p.slice(0, 2).map((r) => r.slice(0, 2))
  if (n === 2) return A[0][0].inv()
  const B = p.slice(0, 2).map((r) => r.slice(2))
  const C = p.slice(2).map((r) => r.slice(0, 2))
  const D = p.slice(2).map((r) => r.slice(2))
  const red = msub(A, matMul(matMul(B, inverse(D)), C))
  return red[0][0].inv()
}

/** Random-walk conductance of a vertex set S on an unweighted graph: |E(S, S^c)| / vol(S), with vol(S) <= vol/2. */
export function conductance(n: number, edges: [number, number][], set: number[]): Q {
  const inS = new Set(set)
  const deg = Array(n).fill(0)
  let cut = 0
  for (const [i, j] of edges) {
    deg[i]++
    deg[j]++
    if (inS.has(i) !== inS.has(j)) cut++
  }
  const volS = set.reduce((s, i) => s + deg[i], 0)
  const vol = deg.reduce((a, b) => a + b, 0)
  return q(cut, Math.min(volS, vol - volS))
}

/** Minimum conductance over all nonempty proper subsets (exhaustive, n <= 20). */
export function minConductance(n: number, edges: [number, number][]): { phi: Q; set: number[] } {
  let best: { phi: Q; set: number[] } | null = null
  for (let mask = 1; mask < (1 << n) - 1; mask++) {
    const set = [...Array(n).keys()].filter((i) => mask & (1 << i))
    const phi = conductance(n, edges, set)
    if (!best || phi.lt(best.phi)) best = { phi, set }
  }
  return best!
}

/** Two complete graphs K_m joined by one edge (the certificate's barbell). */
export function barbell(m: number): [number, number][] {
  const e: [number, number][] = []
  for (const off of [0, m]) for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) e.push([off + i, off + j])
  e.push([m - 1, m])
  return e
}

/**
 * Cheeger's inequality for the normalised Laplacian: phi^2 / 2 <= gap <= 2 phi.
 * The upper bound gap <= 2 phi is checked exactly via the Rayleigh quotient of
 * the cut test vector, which upper-bounds the spectral gap.
 */
export function cheegerUpperCertificate(n: number, edges: [number, number][], set: number[]) {
  const inS = new Set(set)
  const deg = Array(n).fill(0)
  for (const [i, j] of edges) {
    deg[i]++
    deg[j]++
  }
  const volS = set.reduce((s, i) => s + deg[i], 0)
  const vol = deg.reduce((a, b) => a + b, 0)
  // Test vector orthogonal to degrees: f = 1/volS on S, -1/vol(S^c) off S.
  const f = [...Array(n).keys()].map((i) => (inS.has(i) ? q(1, volS) : q(-1, vol - volS)))
  const num = Q.sum(edges.map(([i, j]) => f[i].sub(f[j]).pow(2)))
  const den = Q.sum(f.map((x, i) => x.pow(2).mul(deg[i])))
  const rayleigh = num.div(den)
  const phi = conductance(n, edges, set)
  return { rayleigh, phi, upperHolds: rayleigh.le(phi.mul(2)) }
}

// ===========================================================================
// 13. Exponential relaxation: EMA, GD mode decay, first-order lag
// ===========================================================================

/**
 * EMA m_{k+1} = beta m_k + (1 - beta) u and the GD mode e_{k+1} = (1 - eta lambda) e_k
 * are the same affine contraction: with beta = 1 - eta lambda and the error
 * e = m - u, the EMA error obeys e_{k+1} = beta e_k exactly.
 */
export function emaRelaxation(betaIn: QLike, m0: QLike, u: QLike, steps: number) {
  const beta = Q.from(betaIn)
  let m = Q.from(m0)
  const target = Q.from(u)
  const errs: Q[] = [m.sub(target)]
  for (let k = 0; k < steps; k++) {
    m = beta.mul(m).add(Q.ONE.sub(beta).mul(target))
    errs.push(m.sub(target))
  }
  return { final: m, errors: errs, geometric: errs.every((e, k) => e.eq(beta.pow(k).mul(errs[0]))) }
}

// Re-exports used by isomorphisms and probes.
export { diag, madd }
export type { Rng }
