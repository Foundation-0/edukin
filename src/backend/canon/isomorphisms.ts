/**
 * Aletheia Gate 5 executable cross-domain intertwining maps across the five
 * canonical spines. Every isomorphism here is exact over Q, Q(i), or Z,
 * provides an explicit inverse map where bijective, commutes across multi-step
 * horizons inside validRegime, and fails cleanly on breakdownWitness outside
 * validRegime.
 */

import type { ExecutableIsomorphism } from '../types'
import { defineIsomorphism, eraseIsomorphism } from '../aletheia/isomorphism'
import {
  Q,
  q,
  type Mat,
  type Vec,
  dot,
  eye,
  floorLog2,
  inverse,
  kron,
  mat,
  matMul,
  matVec,
  meq,
  mscale,
  msub,
  norm2,
  pow2,
  transpose,
  vec,
  vecCol,
  veq,
  vscale,
  vsub,
} from './exact'
import {
  type Cq,
  type HeavyBallState,
  type OscillatorState,
  cmul,
  dampedSymplecticStep,
  heavyBallStep,
  unitFromHalfTan,
} from './ml-optimization'
import { type GQ, dft4, proportionalAttention } from './certs'

// ---------------------------------------------------------------------------
// 1. Spine 1: Discrete Newton thermal cooling <-> EMA / 1D GD mode tracker
// ---------------------------------------------------------------------------

export interface ThermalCoolingState {
  readonly temp: Q
  readonly ambient: Q
}

export interface EmaTrackerState {
  readonly moment: Q
  readonly signal: Q
}

const COOLING_ALPHA = q(1, 4)
const EMA_BETA = Q.ONE.sub(COOLING_ALPHA) // 3/4

export const ISO_THERMAL_COOLING_TO_EMA = defineIsomorphism<ThermalCoolingState, EmaTrackerState>({
  id: 'iso.canon.thermal-cooling-to-ema-gd',
  title: 'Discrete Newton Thermal Cooling <-> EMA / 1D Quadratic GD Mode Contraction',
  invariantId: 'inv.exponential-relaxation',
  sourceNodeId: 'portal.canon.sunleaf-heat-conductance',
  targetNodeId: 'portal.canon.ema-adam-moment',
  sourceLens: 'edumon-world',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Object temperature T and ambient bath T_amb under conductive Newton cooling T+ = T - alpha (T - T_amb).',
  targetStateDescription: 'Affine-rescaled EMA moment m and stationary target signal u under m+ = beta m + (1 - beta) u with beta = 1 - alpha.',
  validRegime: 'Linear conductive heat flux proportional to (T - T_amb) with constant coupling alpha = 1 - beta in (0, 1).',
  oracleClass: 'exact',
  mapForward: (s) => ({
    moment: s.temp.mul(2).sub(50),
    signal: s.ambient.mul(2).sub(50),
  }),
  mapInverse: (s) => ({
    temp: s.moment.add(50).div(2),
    ambient: s.signal.add(50).div(2),
  }),
  phiA: (s) => ({
    temp: s.temp.sub(COOLING_ALPHA.mul(s.temp.sub(s.ambient))),
    ambient: s.ambient,
  }),
  phiB: (s) => ({
    moment: EMA_BETA.mul(s.moment).add(Q.ONE.sub(EMA_BETA).mul(s.signal)),
    signal: s.signal,
  }),
  equalsB: (a, b) => a.moment.eq(b.moment) && a.signal.eq(b.signal),
  equalsA: (a, b) => a.temp.eq(b.temp) && a.ambient.eq(b.ambient),
  testStates: [
    { temp: q(90), ambient: q(20) },
    { temp: q(15), ambient: q(25) },
    { temp: q(137, 2), ambient: q(41, 2) },
    { temp: q(20), ambient: q(20) },
  ],
  breakdownWitness: {
    description: 'High-temperature radiative transfer (T^2 - T_amb^2 nonlinear flux) violates affine superposition.',
    violatedAssumption: 'Heat flux is no longer linear in (T - T_amb), breaking exponential EMA contraction.',
    stateA: { temp: q(40), ambient: q(20) },
    brokenPhiA: (s) => ({
      temp: s.temp.sub(q(1, 100).mul(s.temp.pow(2).sub(s.ambient.pow(2)))),
      ambient: s.ambient,
    }),
  },
})

// ---------------------------------------------------------------------------
// 2. Spine 1: Damped symplectic spring oscillator <-> Heavy-Ball momentum
// ---------------------------------------------------------------------------

const OSC_LAMBDAS: Vec = vec([1, 4])
const OSC_H = q(1, 2)
const OSC_GAMMA = q(1, 2)
const HB_ETA = OSC_H.mul(OSC_H) // 1/4
const HB_BETA = Q.ONE.sub(OSC_GAMMA.mul(OSC_H)) // 3/4

export const ISO_SYMPLECTIC_OSCILLATOR_TO_HEAVY_BALL = defineIsomorphism<OscillatorState, HeavyBallState>({
  id: 'iso.canon.symplectic-oscillator-to-heavy-ball',
  title: 'Damped Symplectic Euler Spring-Mass <-> Polyak Heavy-Ball Momentum Step',
  invariantId: 'inv.symplectic-2x2-step',
  sourceNodeId: 'portal.canon.hooke-spring-bowl',
  targetNodeId: 'portal.canon.heavy-ball-momentum',
  sourceLens: 'physical-natural',
  targetLens: 'computational-ml',
  sourceStateDescription: '2-mode Hooke oscillator (x, v) integrated by semi-implicit Euler v+ = (1 - gamma h) v - h lambda x, x+ = x + h v+.',
  targetStateDescription: '2D Heavy-Ball optimizer state (x_k, x_{k-1}) with eta = h^2 and beta = 1 - gamma h via x_{k-1} = x_k - h v_k.',
  validRegime: 'Quadratic Hooke potential E(x) = 1/2 x^T diag(lambda) x with h > 0, eta = h^2, and beta = 1 - gamma h.',
  oracleClass: 'exact',
  mapForward: (s) => ({
    x: s.x,
    xPrev: vsub(s.x, vscale(s.v, OSC_H)),
  }),
  mapInverse: (s) => ({
    x: s.x,
    v: vscale(vsub(s.x, s.xPrev), OSC_H.inv()),
  }),
  phiA: (s) => dampedSymplecticStep(s, OSC_LAMBDAS, OSC_H, OSC_GAMMA),
  phiB: (s) => heavyBallStep(s, OSC_LAMBDAS, HB_ETA, HB_BETA),
  equalsB: (a, b) => veq(a.x, b.x) && veq(a.xPrev, b.xPrev),
  equalsA: (a, b) => veq(a.x, b.x) && veq(a.v, b.v),
  testStates: [
    { x: vec([2, -1]), v: vec([0, 0]) },
    { x: vec([1, 3]), v: vec([-2, 4]) },
    { x: vec([q(-3, 2), q(5, 4)]), v: vec([q(1, 2), q(-3, 4)]) },
  ],
  breakdownWitness: {
    description: 'Anharmonic Duffing spring stiffening F(x) = lambda x + x^3 diverges from quadratic Heavy-Ball.',
    violatedAssumption: 'Restoring force is nonlinear outside small-displacement Hooke regime.',
    stateA: { x: vec([2, 1]), v: vec([0, 0]) },
    brokenPhiA: (s) => {
      const damp = Q.ONE.sub(OSC_GAMMA.mul(OSC_H))
      const v = s.v.map((vi, i) => damp.mul(vi).sub(OSC_H.mul(OSC_LAMBDAS[i].mul(s.x[i]).add(s.x[i].pow(3)))))
      const x = s.x.map((xi, i) => xi.add(OSC_H.mul(v[i])))
      return { x, v }
    },
  },
})

// ---------------------------------------------------------------------------
// 3. Spine 1: Kirchhoff Kron node elimination <-> Schur-eliminated quadratic GD
// ---------------------------------------------------------------------------

// Grounded 3-node conductance matrix: 2 boundary terminals + 1 interior node.
const CIRCUIT_G_BB: Mat = mat([
  [3, -1],
  [-1, 3],
])
const CIRCUIT_G_BI: Mat = mat([[-1], [-1]])
const CIRCUIT_G_IB: Mat = transpose(CIRCUIT_G_BI)
const CIRCUIT_G_II: Mat = mat([[4]])
const CIRCUIT_KRON: Mat = msub(CIRCUIT_G_BB, matMul(matMul(CIRCUIT_G_BI, inverse(CIRCUIT_G_II)), CIRCUIT_G_IB))

// Exact Pythagorean rational orthogonal matrix Q (3/5, 4/5): Q^T Q = I.
const ROT_345: Mat = mat([
  [q(3, 5), q(-4, 5)],
  [q(4, 5), q(3, 5)],
])
const ROT_345_T: Mat = transpose(ROT_345)

// Rotated full 3x3 quadratic Hessian H_full = diag(Q, 1) G diag(Q^T, 1).
const H_XX: Mat = matMul(matMul(ROT_345, CIRCUIT_G_BB), ROT_345_T)
const H_XY: Mat = matMul(ROT_345, CIRCUIT_G_BI)
const H_YX: Mat = transpose(H_XY)
const H_YY: Mat = CIRCUIT_G_II
const H_SCHUR: Mat = msub(H_XX, matMul(matMul(H_XY, inverse(H_YY)), H_YX))
const SCHUR_STEP_ETA = q(1, 5)

export const ISO_RESISTOR_KRON_TO_SCHUR_GD = defineIsomorphism<Vec, Vec>({
  id: 'iso.canon.resistor-kron-to-schur-preconditioner',
  title: 'Kirchhoff Interior Kron Elimination <-> Rotated Schur-Complement Fast-Variable Elimination',
  invariantId: 'inv.schur-complement',
  sourceNodeId: 'portal.canon.resistor-markov-network',
  targetNodeId: 'portal.canon.preconditioned-muon-optimizer',
  sourceLens: 'engineering-systems',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Boundary terminal voltages v_B in Q^2 relaxing by v_B - eta i_B(v_B) with interior node at zero net Kirchhoff current.',
  targetStateDescription: 'Rotated slow parameters w = Q v_B in Q^2 stepping along the Schur-eliminated quadratic loss min_y 1/2 [w; y]^T H [w; y].',
  validRegime: 'Linear Ohmic conductances / quadratic loss with invertible interior block G_II > 0 and exact elimination of interior variable.',
  oracleClass: 'exact',
  mapForward: (vB) => matVec(ROT_345, vB),
  mapInverse: (w) => matVec(ROT_345_T, w),
  phiA: (vB) => vsub(vB, vscale(matVec(CIRCUIT_KRON, vB), SCHUR_STEP_ETA)),
  phiB: (w) => vsub(w, vscale(matVec(H_SCHUR, w), SCHUR_STEP_ETA)),
  equalsB: veq,
  equalsA: veq,
  testStates: [vec([5, 0]), vec([2, 3]), vec([q(-7, 2), q(5, 2)]), vec([1, 1])],
  breakdownWitness: {
    description: 'Dropping the Schur coupling term -H_xy H_yy^{-1} H_yx (clamping fast variable y=0 instead of minimising) breaks equivalence.',
    violatedAssumption: 'Interior fast variable y is frozen at 0 rather than equilibrated to -H_yy^{-1} H_yx w.',
    stateA: vec([5, 5]),
    brokenPhiB: (w) => vsub(w, vscale(matVec(H_XX, w), SCHUR_STEP_ETA)),
  },
})

// ---------------------------------------------------------------------------
// 4. Spine 1: Matrix Sylvester congruence <-> Shampoo Kronecker preconditioning
// ---------------------------------------------------------------------------

const KRON_A: Mat = mat([
  [2, 1],
  [1, 2],
])
const KRON_B: Mat = mat([
  [3, 1],
  [1, 2],
])
const KRON_TARGET_G: Mat = mat([
  [1, -2],
  [3, 1],
])
const KRON_A_INV = inverse(KRON_A)
const KRON_B_INV = inverse(KRON_B)
const KRON_H = kron(KRON_B, KRON_A)
const KRON_H_INV = inverse(KRON_H)
const KRON_ETA = q(1, 2)

export const ISO_KRONECKER_SYLVESTER_TO_SHAMPOO = defineIsomorphism<Mat, Vec>({
  id: 'iso.canon.kronecker-sylvester-to-shampoo-step',
  title: 'Two-Sided Matrix Curvature Step A^{-1} G B^{-1} <-> Vectorized Kronecker Inverse (B kron A)^{-1} vec(G)',
  invariantId: 'inv.preconditioned-curvature-geometry',
  sourceNodeId: 'portal.canon.spd-matrix-conditioning',
  targetNodeId: 'portal.canon.preconditioned-muon-optimizer',
  sourceLens: 'mathematical-formal',
  targetLens: 'computational-ml',
  sourceStateDescription: '2x2 weight matrix W updated by two-sided preconditioned gradient W - eta A^{-1} (A W B - G_target) B^{-1}.',
  targetStateDescription: 'Column-major parameter vector w = vec(W) in Q^4 updated by full Kronecker Newton step w - eta (B kron A)^{-1} ((B kron A) w - vec(G_target)).',
  validRegime: 'Factored quadratic curvature H = B^T kron A with symmetric positive definite factors A and B.',
  oracleClass: 'exact',
  mapForward: (wMat) => vecCol(wMat),
  mapInverse: (v) => [
    [v[0], v[2]],
    [v[1], v[3]],
  ],
  phiA: (wMat) => {
    const grad = msub(matMul(matMul(KRON_A, wMat), KRON_B), KRON_TARGET_G)
    const step = matMul(matMul(KRON_A_INV, grad), KRON_B_INV)
    return msub(wMat, mscale(step, KRON_ETA))
  },
  phiB: (wVec) => {
    const gradVec = vsub(matVec(KRON_H, wVec), vecCol(KRON_TARGET_G))
    const stepVec = matVec(KRON_H_INV, gradVec)
    return vsub(wVec, vscale(stepVec, KRON_ETA))
  },
  equalsB: veq,
  equalsA: meq,
  testStates: [
    mat([
      [1, 0],
      [0, 1],
    ]),
    mat([
      [2, -1],
      [3, 4],
    ]),
    mat([
      [q(-1, 2), q(5, 3)],
      [q(2, 3), q(-3, 2)],
    ]),
  ],
  breakdownWitness: {
    description: 'Diagonal Adam/Jacobi approximation diag(B kron A)^{-1} ignores off-diagonal cross-correlations in A and B.',
    violatedAssumption: 'Diagonal second-moment preconditioner cannot invert rotated off-diagonal Kronecker factors.',
    stateA: mat([
      [2, -1],
      [1, 3],
    ]),
    brokenPhiB: (wVec) => {
      const gradVec = vsub(matVec(KRON_H, wVec), vecCol(KRON_TARGET_G))
      const diagStep = gradVec.map((gi, i) => gi.div(KRON_H[i][i]))
      return vsub(wVec, vscale(diagStep, KRON_ETA))
    },
  },
})

// ---------------------------------------------------------------------------
// 5. Spine 2: Clock modular residue multiplication <-> Montgomery REDC domain
// ---------------------------------------------------------------------------

const MONT_N = 17n
const MONT_K = 5n
const MONT_R = 1n << MONT_K // 32
// -N^{-1} mod R: 17 * 15 = 255 = 8*32 - 1 => N * 15 === -1 (mod 32), so N' = 15.
const MONT_N_PRIME = 15n
// R^{-1} mod 17: 32 === 15 === -2 (mod 17), inverse of -2 mod 17 is 8 (-16 === 1 mod 17).
const MONT_R_INV = 8n
const MONT_MULT = 7n
const MONT_MULT_BAR = (MONT_MULT * MONT_R) % MONT_N // (7 * 32) mod 17 = 3

function redc17(t: bigint): bigint {
  const m = ((t & (MONT_R - 1n)) * MONT_N_PRIME) & (MONT_R - 1n)
  const u = (t + m * MONT_N) >> MONT_K
  return u >= MONT_N ? u - MONT_N : u
}

export const ISO_CLOCK_TO_MONTGOMERY = defineIsomorphism<bigint, bigint>({
  id: 'iso.canon.clock-congruence-to-montgomery-domain',
  title: 'Modular Clock Residue Multiplication <-> Division-Free Montgomery REDC Domain',
  invariantId: 'inv.exact-rational-modular-reduction',
  sourceNodeId: 'portal.canon.clock-gear-buckets',
  targetNodeId: 'portal.canon.montgomery-barrett-ntt',
  sourceLens: 'edumon-world',
  targetLens: 'mathematical-formal',
  sourceStateDescription: 'Canonical clock residue a in Z_17 advancing by modular multiplication a -> (7 * a) mod 17.',
  targetStateDescription: 'Montgomery residue a_bar = (a * 32) mod 17 advancing by division-free shift-mask REDC(a_bar * 3_bar).',
  validRegime: 'Odd modulus N coprime to binary radix R = 2^k with product T = a_bar * c_bar < R * N.',
  oracleClass: 'exact',
  mapForward: (a) => (((a % MONT_N) + MONT_N) % MONT_N * MONT_R) % MONT_N,
  mapInverse: (aBar) => (aBar * MONT_R_INV) % MONT_N,
  phiA: (a) => (a * MONT_MULT) % MONT_N,
  phiB: (aBar) => redc17(aBar * MONT_MULT_BAR),
  equalsB: (a, b) => a === b,
  equalsA: (a, b) => a === b,
  testStates: [0n, 1n, 5n, 9n, 13n, 16n],
  breakdownWitness: {
    description: 'Unreduced product T = (R + 1) N = 33 * 17 exceeds R * N, leaving raw REDC quotient 2N so a single subtraction leaves N instead of 0.',
    violatedAssumption: 'Input product exceeds the Montgomery range [0, R * N), violating the single-subtraction bound.',
    stateA: 1n,
    brokenPhiB: (_aBar) => redc17((MONT_R + 1n) * MONT_N),
  },
})

// ---------------------------------------------------------------------------
// 6. Spine 2: Projective Rayleigh quotient <-> Scale-coupled LayerNorm weight step
// ---------------------------------------------------------------------------

const RAYLEIGH_A: Mat = mat([
  [4, 1],
  [1, 2],
])
const RAYLEIGH_ETA0 = q(1, 8)
const SCALE_GAUGE = q(3)

function rayleighGrad(w: Vec): Vec {
  const ww = norm2(w)
  if (ww.isZero()) throw new RangeError('rayleighGrad: zero norm')
  const r = dot(w, matVec(RAYLEIGH_A, w)).div(ww)
  return vscale(vsub(matVec(RAYLEIGH_A, w), vscale(w, r)), Q.TWO.div(ww))
}

export const ISO_RAYLEIGH_TO_LAYERNORM_SCALE_GD = defineIsomorphism<Vec, Vec>({
  id: 'iso.canon.rayleigh-sphere-to-layernorm-scale-gd',
  title: 'Scale-Homogeneous Rayleigh Riemannian Step <-> Rescaled LayerNorm/RMSNorm Weight Dynamics',
  invariantId: 'inv.normalization-scale-orthogonal-invariance',
  sourceNodeId: 'portal.canon.spd-matrix-conditioning',
  targetNodeId: 'portal.canon.layernorm-rmsnorm-geometry',
  sourceLens: 'mathematical-formal',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Weight vector w in Q^2 \\ {0} evolving under norm-scaled step w - eta_0 ||w||^2 grad R(w) on scale-invariant loss R(w).',
  targetStateDescription: 'Positively rescaled pre-normalization weights w_tilde = 3 w evolving under norm-matched effective learning rate eta = eta_0 ||w_tilde||^2.',
  validRegime: 'Positive weight norm ||w|| > 0 on a 0-homogeneous (scale-invariant) normalized network layer with learning rate scaled by ||w||^2.',
  oracleClass: 'exact',
  mapForward: (w) => vscale(w, SCALE_GAUGE),
  mapInverse: (wt) => vscale(wt, SCALE_GAUGE.inv()),
  phiA: (w) => vsub(w, vscale(rayleighGrad(w), RAYLEIGH_ETA0.mul(norm2(w)))),
  phiB: (wt) => vsub(wt, vscale(rayleighGrad(wt), RAYLEIGH_ETA0.mul(norm2(wt)))),
  equalsB: veq,
  equalsA: veq,
  testStates: [vec([1, 1]), vec([2, -1]), vec([q(3, 2), q(1, 2)])],
  breakdownWitness: {
    description: 'Fixed unscaled SGD step w_tilde - eta_0 grad R(w_tilde) shrinks angular movement by 1/c^2 = 1/9 under 3x weight rescaling.',
    violatedAssumption: 'Constant SGD learning rate without weight-norm scaling is NOT equivariant under positive weight rescaling (induces effective LR decay eta / ||w||^2).',
    stateA: vec([1, 2]),
    brokenPhiB: (wt) => vsub(wt, vscale(rayleighGrad(wt), RAYLEIGH_ETA0)),
  },
})

// ---------------------------------------------------------------------------
// 7. Spine 3: Additive dyadic clue log-odds <-> Multiplicative Bayes forecast
// ---------------------------------------------------------------------------

const CLUE_LOG2_LR = 2 // Likelihood ratio Lambda = 2^2 = 4

export const ISO_LOG_ODDS_TO_BAYES = defineIsomorphism<number, Q>({
  id: 'iso.canon.log-odds-additive-to-bayes-multiplicative',
  title: 'Additive Log-Odds Clue Tally <-> Multiplicative Bayes Posterior Probability Update',
  invariantId: 'inv.bayes-odds-evidence',
  sourceNodeId: 'portal.canon.trait-clue-fair-test',
  targetNodeId: 'portal.canon.weather-forecast-brier',
  sourceLens: 'edumon-world',
  targetLens: 'economic-social',
  sourceStateDescription: 'Integer dyadic log2-odds clue score k in Z incrementing by +2 bits upon a 4:1 diagnostic clue.',
  targetStateDescription: 'Exact posterior probability p = 2^k / (1 + 2^k) in (0, 1) updated by Bayes rule p -> 4p / (4p + 1 - p).',
  validRegime: 'Conditionally independent diagnostic clues with interior prior probability p in (0, 1) and dyadic odds 2^k.',
  oracleClass: 'exact',
  mapForward: (k) => {
    const odds = pow2(k)
    return odds.div(Q.ONE.add(odds))
  },
  mapInverse: (p) => {
    if (p.le(Q.ZERO) || p.ge(Q.ONE)) throw new RangeError('ISO_LOG_ODDS_OUT_OF_SIMPLEX')
    const odds = p.div(Q.ONE.sub(p))
    const k = floorLog2(odds)
    if (!pow2(k).eq(odds)) throw new RangeError('ISO_LOG_ODDS_NON_DYADIC')
    return k
  },
  phiA: (k) => k + CLUE_LOG2_LR,
  phiB: (p) => {
    const num = p.mul(4)
    return num.div(num.add(Q.ONE.sub(p)))
  },
  equalsB: (a, b) => a.eq(b),
  equalsA: (a, b) => a === b,
  testStates: [-3, -1, 0, 1, 2, 4],
  breakdownWitness: {
    description: 'Naive additive probability update p + 1/4 ignores simplex saturation and disagrees with Bayes rule.',
    violatedAssumption: 'Probabilities do not add linearly across independent clues; log-odds do.',
    stateA: 0,
    brokenPhiB: (p) => Q.min(Q.ONE, p.add(q(1, 4))),
  },
})

// ---------------------------------------------------------------------------
// 8. Spine 3: Prefix bit-buffer shift <-> Dyadic rANS numeral state update
// ---------------------------------------------------------------------------

export interface PrefixBitBuffer {
  readonly highBits: bigint
  readonly lowBit: bigint // 0n or 1n
}

// Alphabet frequencies f = [2, 1, 1], cumulative c = [0, 2, 3], total M = 4.
// Symbol s = 0 has probability 2/4 = 1/2 (1-bit Huffman codeword 0).
export const ISO_PREFIX_BITSHIFT_TO_RANS = defineIsomorphism<PrefixBitBuffer, bigint>({
  id: 'iso.canon.prefix-bitshift-to-rans-dyadic-step',
  title: 'Huffman Prefix 1-Bit Splice <-> Dyadic rANS Asymmetric Numeral State Step',
  invariantId: 'inv.prefix-kraft-rans-bijection',
  sourceNodeId: 'portal.canon.kraft-entropy-tree',
  targetNodeId: 'portal.canon.rans-viterbi-codec',
  sourceLens: 'mathematical-formal',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Split prefix bit-buffer (highBits, lowBit in {0,1}) splicing a 1-bit codeword 0 by doubling highBits.',
  targetStateDescription: 'rANS integer state x = 2 * highBits + lowBit advancing by C(0, x) = floor(x / 2) * 4 + (x mod 2) for f_0 = 2, M = 4.',
  validRegime: 'Exact dyadic symbol probability f_0 / M = 2 / 4 = 1 / 2 where integer prefix bit length matches -log2(p_0) = 1.',
  oracleClass: 'exact',
  mapForward: (b) => b.highBits * 2n + b.lowBit,
  mapInverse: (x) => ({ highBits: x / 2n, lowBit: x % 2n }),
  phiA: (b) => ({ highBits: b.highBits * 2n, lowBit: b.lowBit }),
  phiB: (x) => (x / 2n) * 4n + (x % 2n),
  equalsB: (a, b) => a === b,
  equalsA: (a, b) => a.highBits === b.highBits && a.lowBit === b.lowBit,
  testStates: [
    { highBits: 1n, lowBit: 0n },
    { highBits: 1n, lowBit: 1n },
    { highBits: 5n, lowBit: 0n },
    { highBits: 11n, lowBit: 1n },
  ],
  breakdownWitness: {
    description: 'Non-dyadic symbol frequency f_0 = 3, M = 5 requires fractional bits log2(5/3), which rANS achieves via C(0,x) = floor(x/3)*5 + (x mod 3) while whole-bit shifting cannot.',
    violatedAssumption: 'Symbol probability 3/5 is non-dyadic, breaking whole-bit prefix code alignment.',
    stateA: { highBits: 2n, lowBit: 0n },
    brokenPhiB: (x) => (x / 3n) * 5n + (x % 3n),
  },
})

// ---------------------------------------------------------------------------
// 9. Spine 4: 4-point cyclic wave convolution <-> Gaussian-rational DFT product
// ---------------------------------------------------------------------------

const FILTER_H: Vec = vec([2, -1, 0, 1])
const FILTER_H_HAT: GQ[] = dft4(FILTER_H).X

function cyclicConv4(h: Vec, x: Vec): Vec {
  return [0, 1, 2, 3].map((n) =>
    Q.sum([0, 1, 2, 3].map((k) => h[k].mul(x[(n - k + 4) % 4]))),
  )
}

function gqMul(a: GQ, b: GQ): GQ {
  return {
    re: a.re.mul(b.re).sub(a.im.mul(b.im)),
    im: a.re.mul(b.im).add(a.im.mul(b.re)),
  }
}

export const ISO_CYCLIC_CONV_TO_DFT4 = defineIsomorphism<Vec, GQ[]>({
  id: 'iso.canon.cyclic-convolution-to-fourier-pointwise',
  title: '4-Point Cyclic Spatial Convolution <-> Exact Q(i) Fourier Pointwise Spectrum Product',
  invariantId: 'inv.fourier-nyquist-aliasing',
  sourceNodeId: 'portal.canon.subsurface-cave-tomography',
  targetNodeId: 'portal.canon.winograd-strassen-kernels',
  sourceLens: 'physical-natural',
  targetLens: 'computational-ml',
  sourceStateDescription: '4-sample periodic wave signal x in Q^4 filtered by cyclic convolution h *_cyc x with h = [2, -1, 0, 1].',
  targetStateDescription: '4-mode Gaussian-rational Fourier spectrum X in Q(i)^4 multiplied pointwise by H_k = DFT_4(h)_k.',
  validRegime: 'Periodic / circular boundary conditions on N = 4 samples (or zero-padded signals with support <= N - |h| + 1).',
  oracleClass: 'exact',
  mapForward: (x) => dft4(x).X,
  mapInverse: (spec) => {
    // IDFT_4(X)_n = 1/4 sum_k X_k * i^{nk}
    const conj = spec.map((z) => ({ re: z.re, im: z.im.neg() }))
    return dft4(conj).X.map((z) => z.re.div(4))
  },
  phiA: (x) => cyclicConv4(FILTER_H, x),
  phiB: (spec) => spec.map((xk, k) => gqMul(FILTER_H_HAT[k], xk)),
  equalsB: (a, b) => a.length === b.length && a.every((z, i) => z.re.eq(b[i].re) && z.im.eq(b[i].im)),
  equalsA: veq,
  testStates: [
    vec([1, 0, 0, 0]),
    vec([1, 2, 3, 4]),
    vec([3, -1, 2, -2]),
    vec([q(1, 2), q(-3, 2), q(5, 2), q(1, 2)]),
  ],
  breakdownWitness: {
    description: 'Unpadded linear convolution clips wrap-around tail terms at index 0, causing spatial wrap-around aliasing against 4-point DFT.',
    violatedAssumption: 'Aperiodic truncated boundary breaks cyclic group translation invariance.',
    stateA: vec([1, 2, 3, 4]),
    brokenPhiA: (x) =>
      [0, 1, 2, 3].map((n) =>
        Q.sum([0, 1, 2, 3].filter((k) => n - k >= 0).map((k) => FILTER_H[k].mul(x[n - k]))),
      ),
  },
})

// ---------------------------------------------------------------------------
// 10. Spine 4: Unit complex harmonic rotor <-> 2D orthogonal RoPE rotation
// ---------------------------------------------------------------------------

const ROPE_UNIT: Cq = unitFromHalfTan(q(1, 2)) // 3/5 + 4/5 i
const ROPE_MAT: Mat = mat([
  [ROPE_UNIT.re, ROPE_UNIT.im.neg()],
  [ROPE_UNIT.im, ROPE_UNIT.re],
])

export const ISO_COMPLEX_ROTOR_TO_ROPE = defineIsomorphism<Cq, Vec>({
  id: 'iso.canon.complex-phase-rotor-to-rope-2d',
  title: 'Unit Complex Harmonic Phase Multiplication <-> 2D Orthogonal RoPE Position Embedding Step',
  invariantId: 'inv.rope-yarn-wavelength-scaling',
  sourceNodeId: 'portal.canon.summit-clock-pendulum',
  targetNodeId: 'portal.canon.rope-yarn-long-context',
  sourceLens: 'edumon-world',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Gaussian-rational complex oscillator amplitude z = re + i im advancing by unit phase u = 3/5 + 4/5 i.',
  targetStateDescription: '2D query/key token feature pair [x_0, x_1] in Q^2 rotated by exact orthogonal RoPE block R = [[3/5, -4/5], [4/5, 3/5]].',
  validRegime: 'Exact unit-modulus rotation |u|^2 = (3/5)^2 + (4/5)^2 = 1 preserving Euclidean norm and relative-offset inner products.',
  oracleClass: 'exact',
  mapForward: (z) => [z.re, z.im],
  mapInverse: (v) => ({ re: v[0], im: v[1] }),
  phiA: (z) => cmul(ROPE_UNIT, z),
  phiB: (v) => matVec(ROPE_MAT, v),
  equalsB: veq,
  equalsA: (a, b) => a.re.eq(b.re) && a.im.eq(b.im),
  testStates: [
    { re: q(1), im: q(0) },
    { re: q(3), im: q(-2) },
    { re: q(-5, 2), im: q(7, 4) },
  ],
  breakdownWitness: {
    description: 'First-order unnormalized tangent step (I + t J) v = [[1, -1/2], [1/2, 1]] v inflates norms by 1 + t^2 = 5/4 per token.',
    violatedAssumption: 'Non-orthogonal linearized step fails norm preservation and breaks <R^m q, R^n k> = <q, R^{n-m} k>.',
    stateA: { re: q(2), im: q(1) },
    brokenPhiB: (v) => [v[0].sub(v[1].div(2)), v[0].div(2).add(v[1])],
  },
})

// ---------------------------------------------------------------------------
// 11. Spine 5 <-> Spine 3: Mechanical lever fulcrum <-> Barycentric Mixup
// ---------------------------------------------------------------------------

export interface TwoMassBeamState {
  readonly m1: Q
  readonly m2: Q
  readonly x1: Q
  readonly x2: Q
}

export interface BarycentricMixupState {
  readonly lam: Q
  readonly totalMass: Q
  readonly x1: Q
  readonly x2: Q
  readonly center: Q
}

export const ISO_LEVER_TORQUE_TO_MIXUP = defineIsomorphism<TwoMassBeamState, BarycentricMixupState>({
  id: 'iso.canon.lever-torque-to-barycentric-mixup',
  title: 'Mechanical Two-Mass Zero-Torque Fulcrum <-> Barycentric Convex Mixup Interpolation',
  invariantId: 'inv.convex-combination-barycentric',
  sourceNodeId: 'portal.canon.limiting-bottleneck-lever',
  targetNodeId: 'portal.canon.mixup-label-interpolation',
  sourceLens: 'edumon-world',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Two positive masses (m_1, m_2) at beam coordinates (x_1, x_2) under affine frame shift x_i -> 2 x_i + 3.',
  targetStateDescription: 'Simplex Mixup weight lambda = m_1 / (m_1 + m_2) and zero-torque fulcrum center = lambda x_1 + (1 - lambda) x_2.',
  validRegime: 'Strictly positive masses m_1, m_2 > 0 so lambda lies in the probability simplex (0, 1) and fulcrum lies inside [x_1, x_2].',
  oracleClass: 'exact',
  mapForward: (s) => {
    const totalMass = s.m1.add(s.m2)
    const lam = s.m1.div(totalMass)
    const center = lam.mul(s.x1).add(Q.ONE.sub(lam).mul(s.x2))
    return { lam, totalMass, x1: s.x1, x2: s.x2, center }
  },
  mapInverse: (b) => ({
    m1: b.lam.mul(b.totalMass),
    m2: Q.ONE.sub(b.lam).mul(b.totalMass),
    x1: b.x1,
    x2: b.x2,
  }),
  phiA: (s) => ({
    m1: s.m1,
    m2: s.m2,
    x1: s.x1.mul(2).add(3),
    x2: s.x2.mul(2).add(3),
  }),
  phiB: (b) => {
    const x1 = b.x1.mul(2).add(3)
    const x2 = b.x2.mul(2).add(3)
    return {
      lam: b.lam,
      totalMass: b.totalMass,
      x1,
      x2,
      center: b.center.mul(2).add(3),
    }
  },
  equalsB: (a, b) =>
    a.lam.eq(b.lam) &&
    a.totalMass.eq(b.totalMass) &&
    a.x1.eq(b.x1) &&
    a.x2.eq(b.x2) &&
    a.center.eq(b.center),
  equalsA: (a, b) => a.m1.eq(b.m1) && a.m2.eq(b.m2) && a.x1.eq(b.x1) && a.x2.eq(b.x2),
  testStates: [
    { m1: q(1), m2: q(3), x1: q(0), x2: q(8) },
    { m1: q(2), m2: q(3), x1: q(-3), x2: q(2) },
    { m1: q(5, 2), m2: q(3, 2), x1: q(1), x2: q(9) },
  ],
  breakdownWitness: {
    description: 'Signed upward force m_2 = -1 places the torque balance outside [x_1, x_2] (lambda = 3/2 > 1), whereas probability simplex clamping truncates lambda to 1.',
    violatedAssumption: 'Signed forces leave the non-negative probability simplex required for convex Mixup distributions.',
    stateA: { m1: q(3), m2: q(-1), x1: q(0), x2: q(4) },
    brokenPhiB: (b) => {
      const clampedLam = Q.min(Q.ONE, Q.max(Q.ZERO, b.lam))
      const x1 = b.x1.mul(2).add(3)
      const x2 = b.x2.mul(2).add(3)
      return {
        lam: clampedLam,
        totalMass: b.totalMass,
        x1,
        x2,
        center: clampedLam.mul(x1).add(Q.ONE.sub(clampedLam).mul(x2)),
      }
    },
  },
})

// ---------------------------------------------------------------------------
// 12. Spine 5: Replicated dispatch units <-> Mass-preserving ToMe attention
// ---------------------------------------------------------------------------

export interface UnmergedDispatchState {
  /** Unnormalized positive weights [w_a, w_a, w_2, w_3] with items 0 and 1 identical. */
  readonly weights: readonly [Q, Q, Q, Q]
  /** Scalar values [v_a, v_a, v_2, v_3] with items 0 and 1 identical. */
  readonly values: readonly [Q, Q, Q, Q]
}

export interface MergedTomeState {
  readonly sizes: readonly [number, number, number]
  readonly weights: readonly [Q, Q, Q]
  readonly values: readonly [Q, Q, Q]
  readonly attentionOut: Q
}

const TOME_SCORE_MULTIPLIERS: readonly [Q, Q, Q] = [q(2), q(1), q(3)]

export const ISO_DISPATCH_TO_PROPORTIONAL_TOME = defineIsomorphism<UnmergedDispatchState, MergedTomeState>({
  id: 'iso.canon.lumped-mass-dispatch-to-proportional-tome',
  title: 'Identical-Unit Lumped Dispatch Aggregation <-> Mass-Preserving ToMe Proportional Attention',
  invariantId: 'inv.tome-bipartite-proportional-attention',
  sourceNodeId: 'portal.canon.bipartite-assignment-dispatch',
  targetNodeId: 'portal.canon.tome-token-pruning',
  sourceLens: 'engineering-systems',
  targetLens: 'computational-ml',
  sourceStateDescription: '4-unit weighted dispatch with twin units 0 and 1 sharing key/value (w_a, v_a), reweighted by query multipliers [2, 2, 1, 3].',
  targetStateDescription: 'Merged 3-token ToMe state with cluster sizes [2, 1, 1] and proportional attention sum_i s_i w_i v_i / sum_i s_i w_i.',
  validRegime: 'Zero-discrepancy merged cluster (identical keys and values inside merged pair) weighted by cluster token count s_i (log s_i logit offset).',
  oracleClass: 'exact',
  mapForward: (s) => {
    const sizes: readonly [number, number, number] = [2, 1, 1]
    const weights: readonly [Q, Q, Q] = [s.weights[0], s.weights[2], s.weights[3]]
    const values: readonly [Q, Q, Q] = [s.values[0], s.values[2], s.values[3]]
    return {
      sizes,
      weights,
      values,
      attentionOut: proportionalAttention([...weights], [...values], [...sizes]),
    }
  },
  mapInverse: (m) => {
    const expectedOut = proportionalAttention([...m.weights], [...m.values], [...m.sizes])
    if (!m.attentionOut.eq(expectedOut)) {
      throw new RangeError('ISO_TOME_INCONSISTENT_ATTENTION_MASS')
    }
    return {
      weights: [m.weights[0], m.weights[0], m.weights[1], m.weights[2]],
      values: [m.values[0], m.values[0], m.values[1], m.values[2]],
    }
  },
  phiA: (s) => ({
    weights: [
      s.weights[0].mul(TOME_SCORE_MULTIPLIERS[0]),
      s.weights[1].mul(TOME_SCORE_MULTIPLIERS[0]),
      s.weights[2].mul(TOME_SCORE_MULTIPLIERS[1]),
      s.weights[3].mul(TOME_SCORE_MULTIPLIERS[2]),
    ],
    values: s.values,
  }),
  phiB: (m) => {
    const weights: readonly [Q, Q, Q] = [
      m.weights[0].mul(TOME_SCORE_MULTIPLIERS[0]),
      m.weights[1].mul(TOME_SCORE_MULTIPLIERS[1]),
      m.weights[2].mul(TOME_SCORE_MULTIPLIERS[2]),
    ]
    return {
      sizes: m.sizes,
      weights,
      values: m.values,
      attentionOut: proportionalAttention([...weights], [...m.values], [...m.sizes]),
    }
  },
  equalsB: (a, b) =>
    a.sizes.join() === b.sizes.join() &&
    veq([...a.weights], [...b.weights]) &&
    veq([...a.values], [...b.values]) &&
    a.attentionOut.eq(b.attentionOut),
  equalsA: (a, b) => veq([...a.weights], [...b.weights]) && veq([...a.values], [...b.values]),
  testStates: [
    { weights: [q(1), q(1), q(1), q(0)], values: [q(1), q(1), q(0), q(0)] }, // exact 3-token (1,1,0) anchor -> 2/3
    { weights: [q(2), q(2), q(1), q(3)], values: [q(4), q(4), q(-1), q(2)] },
    { weights: [q(1, 2), q(1, 2), q(3, 2), q(1)], values: [q(3), q(3), q(1), q(-2)] },
  ],
  breakdownWitness: {
    description: 'Unweighted post-merge attention (forgetting cluster mass s_0 = 2, i.e. sizes = [1,1,1]) shifts the (1,1,0) anchor output from 2/3 to 1/2.',
    violatedAssumption: 'Omitting the +log(s_i) proportional-attention mass term steals probability mass from merged clusters.',
    stateA: { weights: [q(1), q(1), q(1), q(0)], values: [q(1), q(1), q(0), q(0)] },
    brokenPhiB: (m) => {
      const weights: readonly [Q, Q, Q] = [
        m.weights[0].mul(TOME_SCORE_MULTIPLIERS[0]),
        m.weights[1].mul(TOME_SCORE_MULTIPLIERS[1]),
        m.weights[2].mul(TOME_SCORE_MULTIPLIERS[2]),
      ]
      return {
        sizes: m.sizes,
        weights,
        values: m.values,
        attentionOut: proportionalAttention([...weights], [...m.values], [1, 1, 1]),
      }
    },
  },
})

export const CANON_TYPED_ISOMORPHISMS = {
  thermalCoolingToEma: ISO_THERMAL_COOLING_TO_EMA,
  symplecticOscillatorToHeavyBall: ISO_SYMPLECTIC_OSCILLATOR_TO_HEAVY_BALL,
  resistorKronToSchurGd: ISO_RESISTOR_KRON_TO_SCHUR_GD,
  kroneckerSylvesterToShampoo: ISO_KRONECKER_SYLVESTER_TO_SHAMPOO,
  clockToMontgomery: ISO_CLOCK_TO_MONTGOMERY,
  rayleighToLayerNormScaleGd: ISO_RAYLEIGH_TO_LAYERNORM_SCALE_GD,
  logOddsToBayes: ISO_LOG_ODDS_TO_BAYES,
  prefixBitshiftToRans: ISO_PREFIX_BITSHIFT_TO_RANS,
  cyclicConvToDft4: ISO_CYCLIC_CONV_TO_DFT4,
  complexRotorToRope: ISO_COMPLEX_ROTOR_TO_ROPE,
  leverTorqueToMixup: ISO_LEVER_TORQUE_TO_MIXUP,
  dispatchToProportionalTome: ISO_DISPATCH_TO_PROPORTIONAL_TOME,
} as const

export const CANON_ISOMORPHISMS: readonly ExecutableIsomorphism[] = [
  eraseIsomorphism(ISO_THERMAL_COOLING_TO_EMA),
  eraseIsomorphism(ISO_SYMPLECTIC_OSCILLATOR_TO_HEAVY_BALL),
  eraseIsomorphism(ISO_RESISTOR_KRON_TO_SCHUR_GD),
  eraseIsomorphism(ISO_KRONECKER_SYLVESTER_TO_SHAMPOO),
  eraseIsomorphism(ISO_CLOCK_TO_MONTGOMERY),
  eraseIsomorphism(ISO_RAYLEIGH_TO_LAYERNORM_SCALE_GD),
  eraseIsomorphism(ISO_LOG_ODDS_TO_BAYES),
  eraseIsomorphism(ISO_PREFIX_BITSHIFT_TO_RANS),
  eraseIsomorphism(ISO_CYCLIC_CONV_TO_DFT4),
  eraseIsomorphism(ISO_COMPLEX_ROTOR_TO_ROPE),
  eraseIsomorphism(ISO_LEVER_TORQUE_TO_MIXUP),
  eraseIsomorphism(ISO_DISPATCH_TO_PROPORTIONAL_TOME),
]
