import test from 'node:test'
import assert from 'node:assert/strict'
import { LAW2B_TRANSFORM_FAMILIES } from '../src/backend/types'
import {
  AnchorOracle,
  BigRational,
  ExactOracle,
  Q,
  SampledOracle,
  SplitMix64,
  begcd,
  bisectRationalRegimeBoundary,
  bisqrt,
  brierScore,
  brierScoreExact,
  buckinghamPi,
  buildCartesianRegimeSlices,
  certifyTransformationalSteelman,
  certifyTwoDirectionR3,
  charPoly,
  checkCongruenceCertificate,
  checkConservation,
  checkFarkasCertificate,
  checkInvariance,
  checkLdlCertificate,
  checkLpOptimalityCertificate,
  checkModularBijection,
  checkPositiveDefiniteCertificate,
  checkSchurCertificate,
  composeIsomorphisms,
  congruenceDiagonalize,
  createIsomorphismRegistry,
  createProbeRegistry,
  defineAnchorProbe,
  defineExactProbe,
  defineIsomorphism,
  defineSampledProbe,
  defineTransferProbe,
  det,
  diagnoseBatchNormSmallBatch,
  diagnoseCanonicalMisconception,
  diagnoseDiagonalAdamRotatedRavine,
  diagnoseFp8DelayedScalingAmax,
  diagnoseFromBoundaryObstruction,
  diagnoseQuadraticStepSize,
  diagnoseRoPELinearInterpolation,
  diagnoseWithSteelman,
  dim,
  dimDiv,
  dimMul,
  dimPow,
  dot,
  eigenCountBelow,
  eigenvaluesStrictlyWithin,
  evaluateProbe,
  evaluateSampledIntegrity,
  expectedCalibrationError,
  iaaftNull,
  identity,
  inertia,
  inverse,
  invertIsomorphism,
  isDimensionless,
  isPositiveDefinite,
  isPositiveSemidefinite,
  ldlt,
  logLoss,
  mat,
  matmul,
  matvec,
  maxAbsQ,
  meq,
  modInv,
  modPow,
  msub,
  permutationNull,
  phaseRandomizedNull,
  polyEval,
  polyEvalMatrix,
  q,
  schurCohnStable,
  schurComplement,
  solve,
  spectralRadiusBelow,
  splitTrainHeldOut,
  sturmRootCount,
  tamperMatrix,
  tamperScalar,
  tamperVector,
  trace,
  uncoupledTwinNull,
  ulpNeighbors,
  vec,
  veq,
  verifyIsomorphism,
  verifyRejectsFakeMaps,
  zeros,
} from '../src/backend/aletheia'

// ---------------------------------------------------------------------------
// 1. Exact Rational & Algebraic Kernel
// ---------------------------------------------------------------------------

test('BigRational canonical arithmetic, float rejection, and huge BigInt bisqrt', () => {
  assert.equal(BigRational, Q)
  assert.equal(q(6, -4).toString(), '-3/2')
  assert.equal(q('0.1').add('0.2').toString(), '3/10')
  assert.notEqual(Q.fromFloatExact(0.1).toString(), '1/10')
  assert.throws(() => Q.of(0.1), /Q_FLOAT_REJECTED/)

  // Interoperability with structural ExactRational { numerator, denominator }
  const structural = { numerator: 14n, denominator: -21n }
  assert.equal(Q.of(structural).toString(), '-2/3')
  assert.equal(q(3, 5).numerator, 3n)
  assert.equal(q(3, 5).denominator, 5n)

  assert.equal(q(2, 3).pow(3).toString(), '8/27')
  assert.equal(q(2, 3).pow(-2).toString(), '9/4')
  assert.equal(q(-7, 3).floor(), -3n)
  assert.equal(q(-7, 3).ceil(), -2n)

  // Float-free bisqrt above IEEE-754 float64 overflow (2^1024) and precision floor
  assert.equal(bisqrt(1n << 1024n), 1n << 512n)
  const tricky = ((1n << 100n) + (1n << 49n)) ** 2n + 12345n
  assert.equal(bisqrt(tricky), (1n << 100n) + (1n << 49n))

  const [g, x, y] = begcd(240n, 46n)
  assert.equal(g, 2n)
  assert.equal(240n * x + 46n * y, 2n)
  assert.equal((modInv(17n, 998244353n) * 17n) % 998244353n, 1n)
  assert.equal(modPow(3n, 998244352n, 998244353n), 1n)
})

test('Exact rational linear algebra, Schur complement, Sylvester inertia, and polynomials', () => {
  const m = mat([
    [2, 1, 0],
    [1, 3, 1],
    [0, 1, 4],
  ])
  assert.equal(trace(m).toString(), '9')
  assert.equal(det(m).toString(), '18')

  const inv = inverse(m)
  assert.ok(inv !== null)
  assert.ok(meq(matmul(m, inv), identity(3)))
  assert.equal(inverse(mat([[1, 2], [2, 4]])), null)

  // Linear solver classification: unique, infinite, inconsistent
  const uniq = solve(m, vec([1, 2, 3]))
  assert.equal(uniq.kind, 'unique')
  if (uniq.kind === 'unique') {
    assert.ok(veq(matvec(m, uniq.x), vec([1, 2, 3])))
  }

  const under = solve(mat([[1, 2, 3], [2, 4, 6]]), vec([4, 8]))
  assert.equal(under.kind, 'infinite')
  if (under.kind === 'infinite') {
    assert.equal(under.nullspace.length, 2)
    for (const basisVec of under.nullspace) {
      assert.ok(veq(matvec(mat([[1, 2, 3], [2, 4, 6]]), basisVec), vec([0, 0])))
    }
  }

  const incon = solve(mat([[1, 2], [2, 4]]), vec([1, 3]))
  assert.equal(incon.kind, 'inconsistent')

  // Schur complement & determinant factorisation det(M) = det(A) * det(S)
  const s = schurComplement(m, 1)
  assert.ok(checkSchurCertificate(m, 1, s))

  // Float-free LDL^T and Sylvester congruence inertia (including zero-diagonal saddle)
  const ldl = ldlt(m)
  assert.ok(ldl !== null)
  assert.ok(checkLdlCertificate(m, ldl))
  assert.ok(checkPositiveDefiniteCertificate(m, ldl))
  assert.ok(isPositiveDefinite(m))
  assert.ok(eigenvaluesStrictlyWithin(m, 0, 6))
  assert.equal(eigenCountBelow(m, 2), 1)

  const saddle = mat([
    [0, 1],
    [1, 0],
  ])
  assert.equal(ldlt(saddle), null)
  const cong = congruenceDiagonalize(saddle)
  assert.ok(checkCongruenceCertificate(saddle, cong))
  assert.deepEqual(inertia(saddle), { positive: 1, zero: 0, negative: 1 })
  assert.equal(isPositiveSemidefinite(saddle), false)

  const psdRank2 = mat([
    [1, 2, 0],
    [2, 4, 0],
    [0, 0, 3],
  ])
  assert.deepEqual(inertia(psdRank2), { positive: 2, zero: 1, negative: 0 })
  assert.equal(isPositiveSemidefinite(psdRank2), true)
  assert.equal(isPositiveDefinite(psdRank2), false)

  // Cayley-Hamilton & Schur-Cohn exact spectral radius
  const cp = charPoly(m)
  assert.ok(meq(polyEvalMatrix(cp, m), zeros(3, 3)))
  assert.equal(sturmRootCount(cp, 0, 10), 3)
  // Multiple-root endpoint witnesses: p(x) = x^2 (x - 2) = x^3 - 2x^2 has distinct roots {0, 2}
  const multRootPoly = [q(0), q(0), q(-2), q(1)]
  assert.equal(sturmRootCount(multRootPoly, 0, 1), 0)
  assert.equal(sturmRootCount(multRootPoly, -1, 0), 1)
  assert.equal(sturmRootCount(multRootPoly, -1, 2), 2)
  assert.equal(sturmRootCount(multRootPoly, 1, 1), 0)
  assert.throws(() => sturmRootCount([q(-1), q(0), q(1)], 2, -2), /STURM_INVERTED_INTERVAL/)
  assert.equal(polyEval([q(2), q(-3), q(1)], 2).toString(), '0')
  assert.equal(schurCohnStable([q('1/4'), q(0), q(1)]), true)
  assert.equal(spectralRadiusBelow(mat([['1/2', '1/3'], [0, '-9/10']]), 1), true)
  assert.equal(spectralRadiusBelow(mat([[1, 0], [0, '1/2']]), 1), false)
  assert.equal(spectralRadiusBelow(mat([[0, -1], [1, 0]]), 1), false)
})

test('Exact dimensional analysis and Buckingham-Pi nullspace', () => {
  const period = dim({ T: 1 })
  const length = dim({ L: 1 })
  const gravity = dim({ L: 1, T: -2 })
  const mass = dim({ M: 1 })

  const dimensionlessGroup = dimDiv(dimMul(dimPow(period, 2), gravity), length)
  assert.ok(isDimensionless(dimensionlessGroup))

  const piBasis = buckinghamPi([period, length, gravity, mass])
  assert.equal(piBasis.length, 1)
  // Mass exponent must be 0 in pendulum period scaling
  assert.ok(piBasis[0][3].isZero())
})

// ---------------------------------------------------------------------------
// 2. Three-Class Epistemic Oracles & ProbeRegistry
// ---------------------------------------------------------------------------

test('ExactOracle verifies pure-Q certificates and enforces two-direction R3 controls', () => {
  const oracle = new ExactOracle()

  // 1. Farkas infeasibility certificate for {x >= 0 : A x = b}
  const a = mat([
    [1, 1],
    [-1, -1],
  ])
  const b = vec([2, -3])
  const farkasCert = oracle.verify({
    id: 'farkas.infeasible',
    statement: 'x1 + x2 = 2 and -x1 - x2 = -3 has no non-negative solution',
    witness: vec([1, 1]),
    check: (y) => checkFarkasCertificate('equality', a, b, y),
    negativeControls: [
      { label: 'zero_dual', witness: vec([0, 0]) },
      { label: 'flipped_sign', witness: vec([-1, -1]) },
    ],
  })
  assert.equal(farkasCert.verdict, 'VERIFIED')
  assert.equal(farkasCert.passed, true)

  // 2. LP strong-duality optimality certificate
  const lp = {
    a: mat([
      [1, 2],
      [3, 1],
    ]),
    b: vec([4, 7]),
    c: vec([3, 2]),
  }
  // Optimal x = (2, 1) -> c.x = 8; dual y = (1/5, 4/5) -> A^T y = (13/5 < 3? wait: solve A^T y = c => y1+3y2=3, 2y1+y2=2 => y1=3/5, y2=4/5; b.y = 12/5+28/5=8!)
  const primalOpt = vec([2, 1])
  const dualOpt = vec(['3/5', '4/5'])
  const lpReport = oracle.verify({
    id: 'lp.strong-duality',
    statement: 'Primal-dual pair certifies zero duality gap',
    witness: { x: primalOpt, y: dualOpt },
    check: (w) => checkLpOptimalityCertificate(lp, w.x, w.y),
    negativeControls: (w) =>
      tamperVector(w.y, 'y').map((ctl) => ({ label: ctl.label, witness: { x: w.x, y: ctl.witness } })),
  })
  assert.equal(lpReport.verdict, 'VERIFIED')
  assert.ok(lpReport.controls.rejected >= 4)

  // 3. Rejects float witness, missing controls, and leaky tolerance gates
  const floatAttempt = oracle.verify({
    id: 'bad.float',
    statement: 'Float witness must be refused',
    witness: { value: 0.5 },
    check: (w) => w.value === 0.5,
    negativeControls: [{ label: 'other', witness: { value: 1 } }],
  })
  assert.equal(floatAttempt.verdict, 'REFUSED')
  assert.ok(floatAttempt.reasons.includes('EXACT_FLOAT_REJECTED'))

  const target = q(1, 3)
  const [ulpLo] = ulpNeighbors(target)
  const leakyFloatGate = oracle.verify({
    id: 'bad.float-tolerance',
    statement: 'Float64 cast accepts 1-ulp neighbor and must be refused',
    witness: target,
    check: (x) => Math.abs(x.toNumber() - 1 / 3) <= 1e-15,
    negativeControls: tamperScalar(target, 'x'),
  })
  assert.equal(leakyFloatGate.verdict, 'REFUSED')
  assert.ok(leakyFloatGate.reasons.includes('R3_CONTROL_LEAKED'))
  assert.ok(!ulpLo.eq(target))

  // 4. Modular bijection, conservation, invariance, two-direction R3, and NOT_SHOWN
  assert.ok(checkModularBijection(17n, (x) => (5n * x + 3n) % 17n, (y) => (7n * (y + 14n)) % 17n))

  // Discrete symplectic shear preserves det / quadratic area form? Let's test exact quadratic invariant on 90-deg rotation:
  const cons = checkConservation(
    ([u, v]: readonly [Q, Q]) => [v.neg(), u] as const,
    ([u, v]) => u.pow(2).add(v.pow(2)),
    [[q(3), q(4)], [q('1/2'), q('-5/3')]],
    8,
  )
  assert.equal(cons.ok, true)

  // Scale invariance of normalized direction v / (|v1| + |v2|)
  assert.ok(
    checkInvariance(
      (v: readonly Q[]) => {
        const s = v[0].abs().add(v[1].abs())
        return [v[0].div(s), v[1].div(s)]
      },
      [(v) => [v[0].mul(7), v[1].mul(7)], (v) => [v[0].mul('1/13'), v[1].mul('1/13')]],
      [vec([2, -3]), vec(['1/5', '4/5'])],
    ),
  )

  const r3 = certifyTwoDirectionR3(
    (x: Q) => x.eq(q(3, 4)),
    q(3, 4),
    q(1, 2),
    tamperScalar(q(3, 4), 'acc'),
    tamperScalar(q(1, 2), 'rej').filter((c) => !c.witness.eq(q(3, 4))),
  )
  assert.equal(r3.passed, true)

  assert.equal(evaluateSampledIntegrity(5, 10, 0).verdict, 'NOT_SHOWN')
  assert.equal(evaluateSampledIntegrity(10, 10, 0).verdict, 'PASS')
  assert.equal(evaluateSampledIntegrity(5, 10, 1).verdict, 'FAIL')
})

test('SampledOracle & AnchorOracle verify genuine stochastic signal vs matched nulls and reference trajectories', () => {
  const rngA = new SplitMix64(42)
  const rngB = new SplitMix64(42)
  assert.equal(rngA.nextU64(), rngB.nextU64())
  assert.equal(rngA.nextDyadic().toString(), rngB.nextDyadic().toString())

  const split = splitTrainHeldOut(
    Array.from({ length: 30 }, (_, i) => i),
    '1/3',
    new SplitMix64(99),
  )
  assert.equal(split.heldOut.length, 10)
  assert.equal(split.train.length, 20)

  type Pair = { x: number; y: number }
  const sampleCoupled = (rng: SplitMix64, n: number): Pair[] =>
    Array.from({ length: n }, () => {
      const x = rng.nextNormal()
      return { x, y: 1.8 * x + 0.25 * rng.nextNormal() }
    })
  const sampleUncoupled = (rng: SplitMix64, n: number): Pair[] =>
    Array.from({ length: n }, () => ({ x: rng.nextNormal(), y: rng.nextNormal() }))

  const sampledOracle = new SampledOracle()
  const verifiedSignal = sampledOracle.verify<Pair, number>({
    id: 'sgd.linear-signal',
    statement: 'Fitted slope generalizes to held-out data and beats permutation, uncoupled-twin, phase, and IAAFT nulls',
    seeds: [101, 202, 303],
    sample: sampleCoupled,
    sampleSize: 90,
    heldOutFraction: '1/3',
    fit: (train) => {
      const num = train.reduce((s, p) => s + p.x * p.y, 0)
      const den = train.reduce((s, p) => s + p.x * p.x, 0)
      return num / den
    },
    statistic: (held, slope) => {
      const mseModel = held.reduce((s, p) => s + (p.y - slope * p.x) ** 2, 0) / held.length
      const mseZero = held.reduce((s, p) => s + p.y ** 2, 0) / held.length
      return mseZero - mseModel
    },
    nulls: [
      permutationNull('perm_y', (p) => p.y, (p, y) => ({ x: p.x, y })),
      uncoupledTwinNull('twin_uncoupled', sampleUncoupled),
      phaseRandomizedNull(
        'phase_y',
        (held) => held.map((p) => p.y),
        (ys, held) => held.map((p, i) => ({ x: p.x, y: ys[i] })),
      ),
      iaaftNull(
        'iaaft_y',
        (held) => held.map((p) => p.y),
        (ys, held) => held.map((p, i) => ({ x: p.x, y: ys[i] })),
      ),
    ],
    nullDraws: 39,
    alpha: '1/20',
    minMargin: 0.5,
  })
  assert.equal(verifiedSignal.verdict, 'VERIFIED')
  assert.equal(verifiedSignal.passed, true)

  // Pure uncoupled noise must fail against matched nulls
  const pureNoise = sampledOracle.verify<Pair, number>({
    id: 'sgd.null-noise',
    statement: 'Uncoupled noise must not beat permutation null',
    seeds: [11, 22],
    sample: sampleUncoupled,
    sampleSize: 90,
    heldOutFraction: '1/3',
    fit: (train) => train.reduce((s, p) => s + p.x * p.y, 0) / train.reduce((s, p) => s + p.x * p.x, 0),
    statistic: (held, slope) =>
      held.reduce((s, p) => s + p.y ** 2 - (p.y - slope * p.x) ** 2, 0) / held.length,
    nulls: [permutationNull('perm_y', (p) => p.y, (p, y) => ({ x: p.x, y }))],
    nullDraws: 39,
    alpha: '1/20',
    minMargin: 0.2,
  })
  assert.equal(pureNoise.passed, false)

  // Proper scoring & calibration helpers
  assert.equal(brierScoreExact([q(3, 4), q(1, 4)], [1, 0]).toString(), '1/16')
  assert.ok(brierScore([0.8, 0.2], [1, 0]) < brierScore([0.5, 0.5], [1, 0]))
  assert.ok(logLoss([0.9, 0.1], [1, 0]) < logLoss([0.5, 0.5], [1, 0]))
  assert.equal(expectedCalibrationError([0.75, 0.75, 0.75, 0.75], [1, 1, 1, 0], 5), 0)

  // AnchorOracle exact trajectory parity
  const anchorOracle = new AnchorOracle()
  const stepRef = (s: readonly Q[]) => [s[0].mul('4/5'), s[1].mul('1/2')]
  const anchorPass = anchorOracle.verify({
    id: 'anchor.gd-decay',
    statement: 'Exact quadratic mode decay matches reference stepper',
    initial: vec([10, 8]),
    steps: 6,
    reference: stepRef,
    predicted: stepRef,
    distance: maxAbsQ,
    tolerance: Q.ZERO,
  })
  assert.equal(anchorPass.verdict, 'VERIFIED')
  assert.equal(anchorPass.maxDeviation, '0')

  const anchorFail = anchorOracle.verify({
    id: 'anchor.bad-step',
    statement: 'Perturbed step size diverges at step 1',
    initial: vec([10, 8]),
    steps: 4,
    reference: stepRef,
    predicted: (s: readonly Q[]) => [s[0].mul('3/5'), s[1].mul('1/2')],
    distance: maxAbsQ,
    tolerance: Q.ZERO,
  })
  assert.equal(anchorFail.verdict, 'FALSIFIED')
  assert.equal(anchorFail.firstDivergenceStep, 1)
})

// ---------------------------------------------------------------------------
// 3. Gate 5 Executable Cross-Domain Isomorphism Engine & Registries
// ---------------------------------------------------------------------------

test('Gate 5 ExecutableIsomorphism verifies intertwining, composition, inversion, fake-map rejection, and breakdown', () => {
  // Domain A (physical-natural): discrete damped oscillator state (position x, velocity v)
  // with mass m=1, damping gamma = 1 - beta, spring k = eta * lambda / dt^2 (dt = 1):
  //   v' = beta * v - eta * lambda * x
  //   x' = x + v'
  // Domain B (computational-ml): Heavy-Ball momentum on L(w) = (lambda/2) w^2
  // with state (w_t, w_{t-1}):
  //   w_{t+1} = w_t - eta * lambda * w_t + beta * (w_t - w_{t-1})
  // Intertwining map T(x, v) = (w_t = x, w_{t-1} = x - v), inverse T^{-1}(w_t, w_{t-1}) = (w_t, w_t - w_{t-1}).
  const eta = q('1/10')
  const lambda = q(4)
  const beta = q('1/2')

  type OscState = readonly [Q, Q] // [x, v]
  type HbState = readonly [Q, Q] // [w_t, w_prev]

  const oscToHeavyBall = defineIsomorphism<OscState, HbState>({
    id: 'iso.oscillator-to-heavy-ball',
    title: 'Damped symplectic Euler oscillator <-> Heavy-Ball quadratic momentum',
    invariantId: 'inv.symplectic-2x2-step',
    sourceNodeId: 'portal.phys.damped-oscillator',
    targetNodeId: 'portal.ml.heavy-ball',
    sourceLens: 'physical-natural',
    targetLens: 'computational-ml',
    sourceStateDescription: '[position x, velocity v] over Q',
    targetStateDescription: '[current weight w_t, previous weight w_{t-1}] over Q',
    validRegime: 'Linear Hooke restoring force F(x) = -k x (quadratic potential)',
    oracleClass: 'exact',
    mapForward: ([x, v]) => [x, x.sub(v)],
    mapInverse: ([w, wPrev]) => [w, w.sub(wPrev)],
    phiA: ([x, v]) => {
      const vNext = beta.mul(v).sub(eta.mul(lambda).mul(x))
      return [x.add(vNext), vNext]
    },
    phiB: ([w, wPrev]) => {
      const wNext = w.sub(eta.mul(lambda).mul(w)).add(beta.mul(w.sub(wPrev)))
      return [wNext, w]
    },
    equalsB: (a, b) => veq(a, b),
    equalsA: (a, b) => veq(a, b),
    testStates: [
      [q(5), q(0)],
      [q(-3), q('1/2')],
      [q('7/3'), q('-4/5')],
    ],
    breakdownWitness: {
      description: 'Cubic anharmonic Duffing spring F(x) = -k x - x^3 breaks linear quadratic momentum intertwining',
      violatedAssumption: 'Quadratic potential / linear restoring force',
      stateA: [q(2), q(1)],
      brokenPhiA: ([x, v]) => {
        const vNext = beta.mul(v).sub(eta.mul(lambda.mul(x).add(x.pow(3))))
        return [x.add(vNext), vNext]
      },
    },
  })

  const report = verifyIsomorphism(oscToHeavyBall, { horizon: 5 })
  assert.equal(report.passed, true)
  assert.equal(report.statesCommuted, 3)
  assert.equal(report.inversePassed, true)
  assert.equal(report.breakdownConfirmed, true)
  assert.equal(report.breakdownKind, 'commutation_failure')

  // Rejects non-homomorphic fake maps AND constant-collapse cheating maps!
  const withFakes = verifyRejectsFakeMaps(oscToHeavyBall, [
    ([x, v]) => [x, v] as const, // forgets velocity-to-history difference w_{t-1} = x - v
    ([x, v]) => [x.pow(2), x.sub(v)] as const, // nonlinear distortion
    () => [Q.ZERO, Q.ZERO] as const, // constant collapse to fixed point (0, 0)
  ])
  assert.equal(withFakes.passed, true)
  assert.equal(withFakes.fakeMapsRejected, true)

  // Inverse & categorical composition
  const invIso = invertIsomorphism(oscToHeavyBall)
  assert.equal(verifyIsomorphism(invIso, { horizon: 3 }).passed, true)

  // Gauge rescaling B -> C: u = 10 * w (scale equivariance of linear Heavy-Ball)
  const scaleGauge = defineIsomorphism<HbState, HbState>({
    id: 'iso.heavy-ball-gauge-scale',
    title: 'Unit gauge dilation on quadratic Heavy-Ball',
    invariantId: 'inv.symplectic-2x2-step',
    sourceNodeId: 'portal.ml.heavy-ball',
    targetNodeId: 'portal.eng.scaled-servo',
    sourceLens: 'computational-ml',
    targetLens: 'engineering-systems',
    sourceStateDescription: '[w_t, w_{t-1}]',
    targetStateDescription: '[10 w_t, 10 w_{t-1}]',
    validRegime: 'Homogeneous quadratic loss without L1/clipping threshold',
    oracleClass: 'exact',
    mapForward: ([w, wp]) => [w.mul(10), wp.mul(10)],
    mapInverse: ([u, up]) => [u.div(10), up.div(10)],
    phiA: oscToHeavyBall.phiB,
    phiB: oscToHeavyBall.phiB,
    equalsB: (a, b) => veq(a, b),
    equalsA: (a, b) => veq(a, b),
    testStates: oscToHeavyBall.testStates.map(oscToHeavyBall.mapForward),
    breakdownWitness: {
      description: 'Gradient clipping at threshold 1 breaks scale homogeneity',
      violatedAssumption: 'Unclipped linear gradient',
      stateA: [q(2), q(1)],
      brokenPhiB: ([u, up]) => {
        const g = eta.mul(lambda).mul(u)
        const clipped = g.gt(1) ? Q.ONE : g
        return [u.sub(clipped).add(beta.mul(u.sub(up))), u]
      },
    },
  })

  const composed = composeIsomorphisms(oscToHeavyBall, scaleGauge, { id: 'iso.osc-to-servo' })
  assert.equal(verifyIsomorphism(composed, { horizon: 4 }).passed, true)

  // IsomorphismRegistry + ProbeRegistry + TransferProbe
  const isoReg = createIsomorphismRegistry()
  isoReg.register(oscToHeavyBall)
  assert.equal(isoReg.betweenLenses('physical-natural', 'computational-ml').length, 1)

  const probeReg = createProbeRegistry()
  const exactProbe = defineExactProbe<Q[][]>({
    id: 'probe.schur-2x2',
    title: 'Compute exact Schur complement of 2x2 pivot block',
    prompt: 'Return S = D - C A^{-1} B over Q',
    targetNodeIds: ['inv.schur-complement'],
    lens: 'mathematical-formal',
    complexityTier: 3,
    mustFailControls: tamperMatrix(schurComplement(mat([[2, 1], [1, 3]]), 1)).map((c) => c.witness),
    check: (sub) => checkSchurCertificate(mat([[2, 1], [1, 3]]), 1, sub),
  })
  const transferProbe = defineTransferProbe<HbState, OscState, HbState>({
    id: 'probe.transfer.osc-to-hb',
    title: 'Map damped oscillator step into Heavy-Ball iterate',
    prompt: 'Given oscillator state [5, 0], predict next Heavy-Ball state [w_1, w_0]',
    targetNodeIds: ['inv.symplectic-2x2-step'],
    lens: 'physical-natural',
    targetLens: 'computational-ml',
    complexityTier: 4,
    isomorphism: oscToHeavyBall,
    mustFailControls: [[q(5), q(0)]],
    checkTransfer: (pred, iso) => iso.equalsB(pred, iso.phiB(iso.mapForward([q(5), q(0)]))),
  })
  probeReg.registerAll([exactProbe, transferProbe])

  assert.equal(probeReg.evaluate('probe.schur-2x2', mat([['5/2']])).passed, true)
  assert.equal(probeReg.evaluate('probe.schur-2x2', mat([['5/3']])).passed, false)
  assert.equal(evaluateProbe(transferProbe, [q(3), q(5)]).passed, true)
  assert.equal(evaluateProbe(transferProbe, [q(5), q(0)]).passed, false)
})

// ---------------------------------------------------------------------------
// 4. Law 2 / Law 2b Steelman Gate, Tomography & Realistic ML Misconceptions
// ---------------------------------------------------------------------------

test('Law 2b pure-Q gate certifies exact/bounded rescues and rejects FALSIFIED_RAW or incomplete searches', () => {
  const baseRescue = {
    proposedVerdict: 'TRANSFORMED_EXACT' as const,
    literalFailed: true,
    literalFailureWitness: 'eta = 1/2 diverges on lambda_max = 10',
    relabelledAsLiteral: false,
    familiesSearched: LAW2B_TRANSFORM_FAMILIES,
    fixedGlobally: true,
    transformRank: 1,
    transformDof: 1,
    heldOutConstraints: 8,
    targetPassCount: 8,
    targetTotalCount: 8,
    nullFalsePasses: 0,
    nullTotal: 12,
    maxNullRate: '0',
    residualGap: '0',
    maxResidualGap: '0',
    obstructionSurvivesAllSearched: false,
    transformFamily: 'T4_SPECTRAL_PSD_SHIFT' as const,
    preservedInvariantCore: 'Contraction |1 - eta * lambda| < 1',
    modifiedHypotheses: 'Restrict step size to 0 < eta < 2 / lambda_max',
    survivingObstruction: null,
  }
  assert.equal(certifyTransformationalSteelman(baseRescue).status, 'CERTIFIED_TRANSFORMED_EXACT')

  assert.equal(
    certifyTransformationalSteelman({ ...baseRescue, proposedVerdict: 'FALSIFIED_RAW' }).rejectionCode,
    'G4_RAW_FALSIFIED_FORBIDDEN',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseRescue, relabelledAsLiteral: true }).rejectionCode,
    'G3_SILENT_GOALPOST_MOVING',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseRescue, nullTotal: 5 }).rejectionCode,
    'G1_INSUFFICIENT_NULL_RESOLUTION',
  )
  assert.equal(
    certifyTransformationalSteelman({ ...baseRescue, transformDof: 8 }).rejectionCode,
    'G2_DOF_EXCEEDS_CONSTRAINTS',
  )
  assert.equal(
    certifyTransformationalSteelman({
      ...baseRescue,
      proposedVerdict: 'INVARIANT_FALSIFIED',
      familiesSearched: ['T1_GAUGE_SIMILARITY'],
      transformFamily: null,
      preservedInvariantCore: null,
      modifiedHypotheses: null,
      transformRank: 0,
      transformDof: 0,
      targetPassCount: 2,
      residualGap: '1/2',
      obstructionSurvivesAllSearched: true,
      survivingObstruction: 'Non-zero curl prevents scalar potential',
    }).rejectionCode,
    'G4_INCOMPLETE_MORPHISM_SEARCH',
  )
})

test('Regime tomography separates arithmetic slips from structural regime boundaries and bisects rational walls', () => {
  // Exact bisection of GD stability threshold eta* = 2 / lambda_max = 1/5 for lambda_max = 10
  const wall = bisectRationalRegimeBoundary(
    (eta) => Q.ONE.sub(eta.mul(10)).abs().lt(1),
    '1/10',
    '1/2',
    30,
  )
  assert.ok(wall.lastValid.lt('1/5'))
  assert.ok(wall.firstBroken.ge('1/5'))
  assert.ok(wall.bracketWidth.lt('1/100000000'))

  // Tomography grid over (isotropic vs ill-conditioned) x (axis-aligned vs rotated)
  type RavineCase = { h: Q[][]; x: Q[] }
  const slices = buildCartesianRegimeSlices(
    {
      kappa: [
        { label: '1', value: q(1), cost: 0 },
        { label: '10', value: q(10), cost: 1 },
      ],
      rotated: [
        { label: 'false', value: false, cost: 0 },
        { label: 'true', value: true, cost: 1 },
      ],
    },
    ({ kappa, rotated }): RavineCase => {
      const l1 = Q.ONE
      const l2 = kappa
      const h = rotated
        ? mat([
            [l1.add(l2).div(2), l1.sub(l2).div(2)],
            [l1.sub(l2).div(2), l1.add(l2).div(2)],
          ])
        : mat([
            [l1, Q.ZERO],
            [Q.ZERO, l2],
          ])
      return { h, x: vec([2, 3]) }
    },
  )

  // Ground truth Newton step: H^{-1} g where g = H x -> exact Newton step is x!
  const searchSpec = {
    learnerRuleSummary: 'Approximate Newton step by diagonal Jacobi scaling diag(H)^{-1} (H x)',
    tomography: {
      id: 'tomo.newton-vs-diagonal',
      title: 'Exact Newton step vs diagonal curvature approximation',
      slices,
      groundTruth: (s: RavineCase) => matvec(inverse(s.h)!, matvec(s.h, s.x)),
      equals: (a: Q[], b: Q[]) => veq(a, b),
      failureResidual: (a: Q[], b: Q[]) => maxAbsQ(a, b),
      slipCandidates: [
        {
          id: 'sign_flip',
          description: 'Negated descent step (-step instead of +step)',
          repairOutput: (out: Q[]) => out.map((v) => v.neg()),
        },
      ],
    },
    rescues: [
      {
        family: 'T1_GAUGE_SIMILARITY' as const,
        validSubRegime: 'rotated == false OR kappa == 1 (axis-aligned or isotropic Hessian)',
        repairedScopedRule: 'Use diag(H)^{-1} g on diagonal/isotropic Hessians; rotate into eigenbasis or solve full H^{-1} g when off-diagonal coupling H_12 != 0.',
        missingInvariant: 'Off-diagonal Hessian coupling H_12 under SO(2) coordinate rotation',
        inRescuedDomain: (_s: RavineCase, reg: Readonly<Record<string, string>>) =>
          reg.rotated === 'false' || reg.kappa === '1',
        scopeLedger: [
          {
            aspect: 'off_diagonal_coupling',
            literalClaim: 'diag(H)^{-1} g == H^{-1} g for all SPD H',
            rescuedClaim: 'diag(H)^{-1} g == H^{-1} g iff H is diagonal (or kappa == 1)',
            residualGap: 0,
          },
        ],
      },
    ],
    defaultMissingInvariant: 'Full matrix inverse H^{-1}',
  }

  // 1) Learner with pure sign slip (-H^{-1} g): detected as slip_or_syntax!
  const signSlipRes = diagnoseWithSteelman(searchSpec, (s) =>
    matvec(inverse(s.h)!, matvec(s.h, s.x)).map((v) => v.neg()),
  )
  assert.equal(signSlipRes.diagnosis?.classification, 'slip_or_syntax')

  // 2) Learner using diagonal Jacobi step diag(H)^{-1} (H x): passes 3/4 slices, fails ONLY kappa=10,rotated=true!
  const diagLearnerRes = diagnoseWithSteelman(searchSpec, (s) => {
    const g = matvec(s.h, s.x)
    return [g[0].div(s.h[0][0]), g[1].div(s.h[1][1])]
  })
  assert.equal(diagLearnerRes.tomography.passedSlices, 3)
  assert.equal(diagLearnerRes.tomography.failedSlices, 1)
  assert.equal(diagLearnerRes.diagnosis?.classification, 'regime_boundary_violation')
  assert.equal(diagLearnerRes.diagnosis?.winningTransformFamily, 'T1_GAUGE_SIMILARITY')
  assert.equal(diagLearnerRes.diagnosis?.transformFamiliesSearched.length, 7)
})

test('Realistic ML optimization & representation misconceptions yield minimal witnesses and exact valid sub-regimes', () => {
  // 1. Picking eta > 2 / lambda_max on an ill-conditioned ravine
  assert.equal(diagnoseQuadraticStepSize({ eigenvalues: [1, 50], eta: '1/30' }), null)
  const gdDiag = diagnoseQuadraticStepSize({ eigenvalues: [1, 50], eta: '1/10' })
  assert.ok(gdDiag !== null)
  assert.equal(gdDiag.classification, 'regime_boundary_violation')
  assert.equal(gdDiag.counterexampleWitness.minimalInput.modeEigenvalue, '50')
  assert.match(gdDiag.validSubRegime, /lambda < 2 \/ eta = 20/)
  assert.equal(gdDiag.transformFamiliesSearched.length, 7)

  // 2. Trusting BatchNorm at batch_size = 1
  assert.equal(diagnoseBatchNormSmallBatch({ batchSize: 4 }), null)
  const bnDiag = diagnoseBatchNormSmallBatch({ batchSize: 1 })
  assert.ok(bnDiag !== null)
  assert.equal(bnDiag.counterexampleWitness.minimalInput.batchSize, 1)
  assert.match(bnDiag.validSubRegime, /batchSize >= 2/)
  assert.equal(bnDiag.winningTransformFamily, 'T6_SUBSPACE_PROJECTION')

  // 3. Naive linear Positional Interpolation on high-frequency RoPE dimensions
  assert.equal(diagnoseRoPELinearInterpolation({ extensionScale: 1 }), null)
  const ropeDiag = diagnoseRoPELinearInterpolation({ extensionScale: 8, originalContextLength: 2048 })
  assert.ok(ropeDiag !== null)
  assert.equal(ropeDiag.counterexampleWitness.minimalInput.dimPairIndex, 0)
  assert.match(ropeDiag.validSubRegime, /Low-frequency rotary dimensions/)
  assert.equal(ropeDiag.winningTransformFamily, 'T3_METRIC_CHART')

  // 4. Ignoring FP8 delayed-scaling amax spike clipping
  assert.equal(diagnoseFp8DelayedScalingAmax({ historyAmaxes: [2, 4], currentValues: [1, -3] }), null)
  const fp8Diag = diagnoseFp8DelayedScalingAmax({ historyAmaxes: [1, 2], currentValues: [1, 8] })
  assert.ok(fp8Diag !== null)
  assert.deepEqual(fp8Diag.counterexampleWitness.minimalInput.minimalTensor, ['2', '8'])
  assert.match(fp8Diag.validSubRegime, /amax_t <= amax_history = 2/)

  // 5. Diagonal Adam preconditioning on a 45-degree rotated ravine
  assert.equal(diagnoseDiagonalAdamRotatedRavine({ lambdaMin: 1, lambdaMax: 99, rotated45Degrees: false }), null)
  assert.equal(diagnoseDiagonalAdamRotatedRavine({ lambdaMin: 5, lambdaMax: 5, rotated45Degrees: true }), null)
  const adamDiag = diagnoseCanonicalMisconception({
    kind: 'diagonal_adam_rotated_ravine',
    lambdaMin: 1,
    lambdaMax: 99,
  })
  assert.ok(adamDiag !== null)
  assert.match(adamDiag.validSubRegime, /Axis-aligned curvature/)
  assert.equal(adamDiag.winningTransformFamily, 'T1_GAUGE_SIMILARITY')

  // 6. Lifting any static BoundaryObstruction from graph edges
  const lifted = diagnoseFromBoundaryObstruction({
    id: 'obs.parallel-flow-50pct',
    title: 'Parallel-flow heat exchanger 50% effectiveness ceiling',
    summary: 'Equal-capacity parallel-flow exchanger asymptotes to epsilon <= 1/2 as NTU -> infinity',
    regimeBoundary: 'target effectiveness epsilon > 1/2 at C_r = 1',
    violatedInvariant: 'Counter-current temperature-gradient preservation epsilon = NTU / (1 + NTU)',
    validSubRegime: 'target effectiveness epsilon < 1/2 (low-NTU short transfer regime)',
    counterexampleWitness: {
      description: 'At C_r = 1 and NTU = 4, parallel-flow reaches (1 - e^-8)/2 < 1/2 whereas counter-flow reaches 4/5',
      minimalInput: { capacityRatio: '1', ntu: '4' },
      naivePrediction: '4/5',
      actualOutcome: '< 1/2',
    },
    resolvingNodeId: 'inv.counterflow-exchange',
  })
  assert.equal(lifted.obstructionId, 'obs.parallel-flow-50pct')
  assert.deepEqual(lifted.recommendedBridgeNodeIds, ['inv.counterflow-exchange'])
  assert.ok(dot(vec([1, 2]), vec([3, 4])).eq(11))
})
