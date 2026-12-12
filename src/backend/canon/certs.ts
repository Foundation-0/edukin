// Exact certificate functions for canon spines 2 to 5.
// Every verdict here is computed with BigInt or the Q rationals from ./exact.
// Floats appear only where a function's purpose is to measure float error
// (welfordVsNaive) or to pick a rational node set (chebyshevRationalNodes);
// in both cases the verdict is still computed exactly on the resulting values.
// Each function returns a plain object with its computed values and a
// boolean `holds` so probes can wrap it.

import { Q, q, type Vec, type Mat, dot, matMul, matVec, inverse, transpose, mat, vec, eye, madd, msub, meq, veq, isPSD, roundHalfEven } from './exact'

// ---------------------------------------------------------------------------
// Small local helpers
// ---------------------------------------------------------------------------

const bmod = (a: bigint, m: bigint): bigint => ((a % m) + m) % m

/** Modular inverse by extended Euclid; null when gcd(a, m) != 1. */
export function modInverse(a: bigint, m: bigint): bigint | null {
  let oldR = bmod(a, m)
  let r = m
  let oldS = 1n
  let s = 0n
  while (r !== 0n) {
    const qq = oldR / r
    ;[oldR, r] = [r, oldR - qq * r]
    ;[oldS, s] = [s, oldS - qq * s]
  }
  if (oldR !== 1n) return null
  return bmod(oldS, m)
}

/** Exact rank over Q by row reduction. */
export function rankQ(a: Mat): number {
  if (a.length === 0) return 0
  const m = a.map((r) => r.slice())
  const rows = m.length
  const cols = m[0].length
  let rank = 0
  for (let c = 0; c < cols && rank < rows; c++) {
    let p = rank
    while (p < rows && m[p][c].isZero()) p++
    if (p === rows) continue
    ;[m[p], m[rank]] = [m[rank], m[p]]
    for (let r = rank + 1; r < rows; r++) {
      if (m[r][c].isZero()) continue
      const f = m[r][c].div(m[rank][c])
      for (let k = c; k < cols; k++) m[r][k] = m[r][k].sub(f.mul(m[rank][k]))
    }
    rank++
  }
  return rank
}

const sumQ = (xs: Q[]): Q => Q.sum(xs)
const allNonneg = (xs: Q[]): boolean => xs.every((x) => x.sign() >= 0)
const allZero = (xs: Q[]): boolean => xs.every((x) => x.isZero())

// ---------------------------------------------------------------------------
// SPINE 2: discrete scale
// ---------------------------------------------------------------------------

export interface MontgomeryResult {
  invertible: boolean
  N: bigint
  R: bigint
  k: number
  nPrime: bigint | null
  m: bigint | null
  /** Raw REDC quotient t = (T + mN) / R before conditional subtraction. */
  t: bigint | null
  subtractions: number
  result: bigint | null
  /** T * R^{-1} mod N computed independently by modular inverse. */
  expected: bigint | null
  /** Whether 0 <= T < R*N, the range where t <= 2N - 1 is guaranteed. */
  inRange: boolean
  boundTwoNMinusOne: boolean | null
  holds: boolean
}

/** Montgomery REDC with R = 2^k. Requires 0 < N < R; even N is not invertible mod R. */
export function montgomeryREDC(T: bigint, N: bigint, k: number): MontgomeryResult {
  const R = 1n << BigInt(k)
  if (N <= 0n || N >= R) throw new RangeError('montgomeryREDC: need 0 < N < R')
  const inRange = T >= 0n && T < R * N
  if (N % 2n === 0n) {
    return { invertible: false, N, R, k, nPrime: null, m: null, t: null, subtractions: 0, result: null, expected: null, inRange, boundTwoNMinusOne: null, holds: false }
  }
  const nInv = modInverse(N, R) as bigint
  const nPrime = bmod(-nInv, R)
  const m = bmod(bmod(T, R) * nPrime, R)
  const num = T + m * N
  const divisible = num % R === 0n
  const t = num / R
  let result = t
  let subtractions = 0
  while (result >= N) {
    result -= N
    subtractions++
  }
  const rInv = modInverse(R % N, N) as bigint
  const expected = bmod(T * rInv, N)
  const bound = t <= 2n * N - 1n
  return {
    invertible: true,
    N,
    R,
    k,
    nPrime,
    m,
    t,
    subtractions,
    result,
    expected,
    inRange,
    boundTwoNMinusOne: bound,
    holds: divisible && result === expected && (!inRange || (bound && subtractions <= 1)),
  }
}

/** Exhaustive sweep of REDC over 0 <= T < R*N: max raw t and whether t <= 2N-1 always. */
export function montgomeryBoundSweep(N: bigint, k: number): { maxT: bigint; maxSubtractions: number; allCorrect: boolean; holds: boolean } {
  const R = 1n << BigInt(k)
  let maxT = 0n
  let maxSub = 0
  let allCorrect = true
  for (let T = 0n; T < R * N; T++) {
    const r = montgomeryREDC(T, N, k)
    if (!r.holds) allCorrect = false
    if ((r.t as bigint) > maxT) maxT = r.t as bigint
    if (r.subtractions > maxSub) maxSub = r.subtractions
  }
  return { maxT, maxSubtractions: maxSub, allCorrect, holds: allCorrect && maxT <= 2n * N - 1n && maxSub <= 1 }
}

export interface BarrettResult {
  mu: bigint
  quotientEstimate: bigint
  trueQuotient: bigint
  rawRemainder: bigint
  corrections: number
  result: bigint
  preconditions: boolean
  holds: boolean
}

/**
 * Barrett reduction with mu = floor(B^(2k) / N).
 * truncated = false: qhat = floor(x * mu / B^(2k)).
 * truncated = true (HAC 14.42): qhat = floor(floor(x / B^(k-1)) * mu / B^(k+1)).
 */
export function barrettReduce(x: bigint, N: bigint, B: bigint, k: number, truncated: boolean): BarrettResult {
  const kb = BigInt(k)
  const mu = B ** (2n * kb) / N
  const qhat = truncated ? ((x / B ** (kb - 1n)) * mu) / B ** (kb + 1n) : (x * mu) / B ** (2n * kb)
  const raw = x - qhat * N
  let r = raw
  let corrections = 0
  while (r >= N) {
    r -= N
    corrections++
  }
  const preconditions = B ** (kb - 1n) <= N && N < B ** kb && x >= 0n && x < B ** (2n * kb)
  return {
    mu,
    quotientEstimate: qhat,
    trueQuotient: x / N,
    rawRemainder: raw,
    corrections,
    result: r,
    preconditions,
    holds: preconditions && raw >= 0n && r === x % N && corrections <= 2,
  }
}

/** Canonical residue in [0, m) versus the sign-following JS remainder. */
export function modClock(a: bigint | number, m: bigint | number): { residue: bigint; jsRemainder: bigint; differs: boolean; holds: boolean } {
  const A = BigInt(a)
  const M = BigInt(m)
  if (M <= 0n) throw new RangeError('modClock: modulus must be positive')
  const residue = bmod(A, M)
  const jsRemainder = A % M
  return { residue, jsRemainder, differs: residue !== jsRemainder, holds: residue >= 0n && residue < M && (A - residue) % M === 0n }
}

export interface WelfordReport {
  n: number
  naive: number
  welford: number
  exact: Q
  naiveError: Q
  welfordError: Q
  /** |welford error| <= |naive error|, compared exactly. */
  welfordNoWorse: boolean
  holds: boolean
}

/** Float64 naive E[x^2]-E[x]^2 and Welford against the exact population variance of the same doubles. */
export function welfordVsNaive(data: number[]): WelfordReport {
  const n = data.length
  if (n === 0) throw new RangeError('welfordVsNaive: empty data')
  let s = 0
  let s2 = 0
  for (const x of data) {
    s += x
    s2 += x * x
  }
  const meanF = s / n
  const naive = s2 / n - meanF * meanF
  let mean = 0
  let m2 = 0
  data.forEach((x, i) => {
    const delta = x - mean
    mean += delta / (i + 1)
    m2 += delta * (x - mean)
  })
  const welford = m2 / n
  const xs = data.map((x) => Q.fromFloat(x))
  const mu = sumQ(xs).div(n)
  const exact = sumQ(xs.map((x) => x.sub(mu).mul(x.sub(mu)))).div(n)
  const naiveError = Q.fromFloat(naive).sub(exact)
  const welfordError = Q.fromFloat(welford).sub(exact)
  const welfordNoWorse = welfordError.abs().le(naiveError.abs())
  return { n, naive, welford, exact, naiveError, welfordError, welfordNoWorse, holds: welfordNoWorse }
}

// ---------------------------------------------------------------------------
// SPINE 3: information
// ---------------------------------------------------------------------------

/** Exact odds-form Bayes: posterior odds = prior odds * prod(LR). */
export function bayesOddsUpdate(priorOdds: Q, likelihoodRatios: Q[]): { trace: Q[]; posteriorOdds: Q; posteriorProb: Q; orderIndependent: boolean; holds: boolean } {
  const trace: Q[] = [priorOdds]
  let odds = priorOdds
  for (const lr of likelihoodRatios) {
    odds = odds.mul(lr)
    trace.push(odds)
  }
  const reversed = likelihoodRatios.slice().reverse().reduce<Q>((a, b) => a.mul(b), priorOdds)
  const orderIndependent = reversed.eq(odds)
  const posteriorProb = odds.div(Q.ONE.add(odds))
  return { trace, posteriorOdds: odds, posteriorProb, orderIndependent, holds: orderIndependent }
}

export interface BrierGroup {
  /** Forecast probability vector over classes. */
  report: Q[]
  /** Observed count of each class among the items given this forecast. */
  counts: number[]
}

export interface BrierMurphyResult {
  n: number
  bins: number
  brier: Q
  rel: Q
  res: Q
  unc: Q
  ece: Q
  holds: boolean
}

/**
 * Vector Brier B(p, y) = ||p - e_y||^2 averaged over items, with the Murphy
 * decomposition over bins of identical forecasts (groups with equal reports
 * are merged): Brier = REL - RES + UNC exactly. ECE is the L1 top-class gap
 * sum_k (n_k/N) |max p_k - acc_k|.
 */
export function brierMurphy(groups: BrierGroup[]): BrierMurphyResult {
  if (groups.length === 0) throw new RangeError('brierMurphy: no groups')
  const K = groups[0].report.length
  const bins = new Map<string, { report: Q[]; counts: bigint[] }>()
  for (const g of groups) {
    if (g.report.length !== K || g.counts.length !== K) throw new RangeError('brierMurphy: class count mismatch')
    if (!sumQ(g.report).eq(Q.ONE) || !allNonneg(g.report)) throw new RangeError('brierMurphy: report is not a distribution')
    const key = g.report.map((x) => x.toString()).join(',')
    const bin = bins.get(key) ?? { report: g.report, counts: Array.from({ length: K }, () => 0n) }
    g.counts.forEach((c, i) => (bin.counts[i] += BigInt(c)))
    bins.set(key, bin)
  }
  const live = [...bins.values()].filter((b) => b.counts.some((c) => c > 0n))
  const N = live.reduce((s, b) => s + b.counts.reduce((a, c) => a + c, 0n), 0n)
  if (N === 0n) throw new RangeError('brierMurphy: no observations')
  const NQ = Q.of(N)
  const classTotals = Array.from({ length: K }, (_, c) => live.reduce((s, b) => s + b.counts[c], 0n))
  const obar = classTotals.map((t) => Q.of(t, N))
  let brierSum = Q.ZERO
  let relSum = Q.ZERO
  let resSum = Q.ZERO
  let eceSum = Q.ZERO
  for (const b of live) {
    const nk = b.counts.reduce((a, c) => a + c, 0n)
    const ok = b.counts.map((c) => Q.of(c, nk))
    for (let y = 0; y < K; y++) {
      if (b.counts[y] === 0n) continue
      const loss = sumQ(b.report.map((p, c) => (c === y ? p.sub(1) : p)).map((d) => d.mul(d)))
      brierSum = brierSum.add(loss.mul(Q.of(b.counts[y])))
    }
    relSum = relSum.add(sumQ(b.report.map((p, c) => p.sub(ok[c]).mul(p.sub(ok[c])))).mul(Q.of(nk)))
    resSum = resSum.add(sumQ(ok.map((o, c) => o.sub(obar[c]).mul(o.sub(obar[c])))).mul(Q.of(nk)))
    let top = 0
    for (let c = 1; c < K; c++) if (b.report[c].gt(b.report[top])) top = c
    eceSum = eceSum.add(b.report[top].sub(ok[top]).abs().mul(Q.of(nk)))
  }
  const brier = brierSum.div(NQ)
  const rel = relSum.div(NQ)
  const res = resSum.div(NQ)
  const unc = sumQ(obar.map((o) => o.mul(Q.ONE.sub(o))))
  const ece = eceSum.div(NQ)
  return { n: Number(N), bins: live.length, brier, rel, res, unc, ece, holds: brier.eq(rel.sub(res).add(unc)) }
}

/** (1 - eps) y + eps / K, exact. */
export function labelSmoothing(target: Q[], eps: Q): { smoothed: Q[]; sum: Q; holds: boolean } {
  const K = target.length
  const smoothed = target.map((y) => Q.ONE.sub(eps).mul(y).add(eps.div(K)))
  const sum = sumQ(smoothed)
  const inputOk = sumQ(target).eq(Q.ONE) && allNonneg(target) && eps.sign() >= 0 && eps.le(Q.ONE)
  return { smoothed, sum, holds: inputOk && sum.eq(Q.ONE) && allNonneg(smoothed) }
}

/** lam * ya + (1 - lam) * yb, exact, with the barycentric identity out - yb = lam (ya - yb). */
export function mixupTargets(lam: Q, ya: Q[], yb: Q[]): { mixed: Q[]; sum: Q; holds: boolean } {
  if (ya.length !== yb.length) throw new RangeError('mixupTargets: length mismatch')
  const mixed = ya.map((a, i) => lam.mul(a).add(Q.ONE.sub(lam).mul(yb[i])))
  const sum = sumQ(mixed)
  const bary = mixed.every((m, i) => m.sub(yb[i]).eq(lam.mul(ya[i].sub(yb[i]))))
  const inputOk = lam.sign() >= 0 && lam.le(Q.ONE) && sumQ(ya).eq(Q.ONE) && sumQ(yb).eq(Q.ONE) && allNonneg(ya) && allNonneg(yb)
  return { mixed, sum, holds: inputOk && bary && sum.eq(Q.ONE) && allNonneg(mixed) }
}

/**
 * Hessian of softmax cross-entropy w.r.t. logits, H = diag(p) - p p^T.
 * Checks: PSD, rows sum to 0 (ones is a null vector), rank n-1 for p > 0,
 * and H equals the categorical Fisher E_y[(e_y - p)(e_y - p)^T].
 */
export function softmaxCEHessianFromProbs(p: Q[]): { hessian: Mat; fisher: Mat; psd: boolean; rowSumsZero: boolean; rank: number; fisherEqual: boolean; holds: boolean } {
  const n = p.length
  if (!sumQ(p).eq(Q.ONE) || !allNonneg(p)) throw new RangeError('softmaxCEHessianFromProbs: p is not a distribution')
  const hessian = p.map((pi, i) => p.map((pj, j) => (i === j ? pi : Q.ZERO).sub(pi.mul(pj))))
  const fisher = p.map((_, i) => p.map(() => Q.ZERO))
  for (let y = 0; y < n; y++) {
    const g = p.map((pc, c) => (c === y ? Q.ONE : Q.ZERO).sub(pc))
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) fisher[i][j] = fisher[i][j].add(p[y].mul(g[i]).mul(g[j]))
  }
  const psd = n <= 10 ? isPSD(hessian) : false
  const rowSumsZero = allZero(matVec(hessian, p.map(() => Q.ONE)))
  const rank = rankQ(hessian)
  const fisherEqual = meq(hessian, fisher)
  const positive = p.every((x) => x.sign() > 0)
  return { hessian, fisher, psd, rowSumsZero, rank, fisherEqual, holds: psd && rowSumsZero && fisherEqual && (!positive || rank === n - 1) }
}

/** Exact Shannon entropy in bits of a dyadic distribution; throws otherwise. */
export function dyadicEntropyBits(p: Q[]): Q {
  if (!sumQ(p).eq(Q.ONE) || !allNonneg(p)) throw new RangeError('dyadicEntropyBits: not a distribution')
  let h = Q.ZERO
  for (const x of p) {
    if (x.isZero()) continue
    const k = x.d.toString(2).length - 1
    if (x.n !== 1n || 1n << BigInt(k) !== x.d) throw new RangeError(`dyadicEntropyBits: ${x} is not a power of 1/2`)
    h = h.add(x.mul(k))
  }
  return h
}

export interface HuffmanResult {
  lengths: number[]
  kraft: Q
  expectedLength: Q
  dyadic: boolean
  /** Exact entropy when the distribution is dyadic, else null. */
  entropy: Q | null
  /** H <= L, certified as F^F <= 2^W * prod f_i^f_i with W = sum f_i l_i. */
  lowerBound: boolean
  /** L < H + 1, certified as 2^(W-F) * prod f_i^f_i < F^F. */
  upperBound: boolean
  /** H < L strictly (F^F < 2^W * prod f_i^f_i). */
  strictLower: boolean
  holds: boolean
}

/**
 * Huffman code lengths for positive integer frequencies. Ties break on
 * (weight, node id) with leaves 0..n-1 and merged nodes numbered in creation
 * order, so the result is deterministic. Entropy bounds are certified with
 * pure BigInt comparisons, no logarithms.
 */
export function huffmanLengths(freqs: number[]): HuffmanResult {
  const n = freqs.length
  if (n === 0 || freqs.some((f) => !Number.isInteger(f) || f <= 0)) throw new RangeError('huffmanLengths: need positive integer frequencies')
  const f = freqs.map((x) => BigInt(x))
  const parent: number[] = []
  const weight: bigint[] = f.slice()
  const active = new Set<number>(f.map((_, i) => i))
  let nextId = n
  while (active.size > 1) {
    const pick = (): number => {
      let best = -1
      for (const id of active) if (best < 0 || weight[id] < weight[best] || (weight[id] === weight[best] && id < best)) best = id
      active.delete(best)
      return best
    }
    const a = pick()
    const b = pick()
    weight[nextId] = weight[a] + weight[b]
    parent[a] = nextId
    parent[b] = nextId
    active.add(nextId)
    nextId++
  }
  const lengths = f.map((_, i) => {
    let d = 0
    let v = i
    while (parent[v] !== undefined) {
      v = parent[v]
      d++
    }
    return d
  })
  const F = f.reduce((a, b) => a + b, 0n)
  const W = f.reduce((s, fi, i) => s + fi * BigInt(lengths[i]), 0n)
  const kraft = sumQ(lengths.map((l) => Q.of(1n, 1n << BigInt(l))))
  const expectedLength = Q.of(W, F)
  const p = f.map((fi) => Q.of(fi, F))
  const dyadic = p.every((x) => x.n === 1n && 1n << BigInt(x.d.toString(2).length - 1) === x.d)
  const entropy = dyadic ? dyadicEntropyBits(p) : null
  const prodFF = f.reduce((s, fi) => s * fi ** fi, 1n)
  const FF = F ** F
  const lowerBound = FF <= (1n << W) * prodFF
  const strictLower = FF < (1n << W) * prodFF
  const upperBound = W >= F ? (1n << (W - F)) * prodFF < FF : true
  const kraftOk = kraft.eq(Q.ONE)
  const entropyOk = entropy === null || entropy.eq(expectedLength)
  return { lengths, kraft, expectedLength, dyadic, entropy, lowerBound, upperBound, strictLower, holds: kraftOk && lowerBound && upperBound && entropyOk && (dyadic || strictLower || n === 1) }
}

// rANS -----------------------------------------------------------------------

interface RansTable {
  f: bigint[]
  c: bigint[]
  M: bigint
}

function ransTable(freqs: number[], M: number | bigint): RansTable {
  const MM = BigInt(M)
  if (freqs.some((x) => !Number.isInteger(x) || x <= 0)) throw new RangeError('rans: frequencies must be positive integers')
  const f = freqs.map((x) => BigInt(x))
  const c: bigint[] = []
  let acc = 0n
  for (const fi of f) {
    c.push(acc)
    acc += fi
  }
  if (acc !== MM) throw new RangeError('rans: frequencies must sum to M')
  return { f, c, M: MM }
}

const ransC = (t: RansTable, s: number, x: bigint): bigint => (x / t.f[s]) * t.M + t.c[s] + (x % t.f[s])

function ransD(t: RansTable, y: bigint): { s: number; x: bigint } {
  const slot = y % t.M
  let s = 0
  while (!(t.c[s] <= slot && slot < t.c[s] + t.f[s])) s++
  return { s, x: t.f[s] * (y / t.M) + slot - t.c[s] }
}

/** rANS encode with a BigInt state and no renormalisation: x <- C(s, x), symbols fed in reverse. */
export function ransEncode(symbols: number[], freqs: number[], M: number | bigint, x0: bigint = 1n): { state: bigint; trace: bigint[] } {
  const t = ransTable(freqs, M)
  let x = x0
  const trace: bigint[] = [x]
  for (let i = symbols.length - 1; i >= 0; i--) {
    x = ransC(t, symbols[i], x)
    trace.push(x)
  }
  return { state: x, trace }
}

/** rANS decode of `count` symbols; the final state equals the encoder's x0. */
export function ransDecode(state: bigint, count: number, freqs: number[], M: number | bigint): { symbols: number[]; finalState: bigint } {
  const t = ransTable(freqs, M)
  let x = state
  const symbols: number[] = []
  for (let i = 0; i < count; i++) {
    const r = ransD(t, x)
    symbols.push(r.s)
    x = r.x
  }
  return { symbols, finalState: x }
}

/** D(C(s, x)) = (s, x) for all s and x < xMax, C injective there, and C(D(y)) = y for y < xMax. */
export function ransBijectionCheck(freqs: number[], M: number | bigint, xMax: number | bigint): { pairsChecked: number; leftInverse: boolean; injective: boolean; rightInverse: boolean; holds: boolean } {
  const t = ransTable(freqs, M)
  const X = BigInt(xMax)
  let leftInverse = true
  const seen = new Set<bigint>()
  let pairs = 0
  for (let s = 0; s < t.f.length; s++) {
    for (let x = 0n; x < X; x++) {
      const y = ransC(t, s, x)
      const back = ransD(t, y)
      if (back.s !== s || back.x !== x) leftInverse = false
      seen.add(y)
      pairs++
    }
  }
  const injective = seen.size === pairs
  let rightInverse = true
  for (let y = 0n; y < X; y++) {
    const r = ransD(t, y)
    if (ransC(t, r.s, r.x) !== y) rightInverse = false
  }
  return { pairsChecked: pairs, leftInverse, injective, rightInverse, holds: leftInverse && injective && rightInverse }
}

export interface RansStreamResult {
  state: bigint
  bytes: number[]
  decoded: number[]
  /** Every encoder and decoder state after each step lies in [L, bL). */
  stateInInterval: boolean
  roundTrip: boolean
  finalStateIsL: boolean
  holds: boolean
}

/**
 * Streaming rANS with renormalisation interval [L, bL). Requires M | L.
 * Before encoding s, emit low digits while x >= (L/M) * b * f_s; the decoder
 * pulls digits while x < L.
 */
export function ransStreamRoundTrip(symbols: number[], freqs: number[], M: number | bigint, L: bigint = 1n << 16n, b: bigint = 1n << 8n): RansStreamResult {
  const t = ransTable(freqs, M)
  if (L % t.M !== 0n) throw new RangeError('ransStream: M must divide L')
  const inI = (x: bigint): boolean => L <= x && x < b * L
  let ok = true
  let x = L
  const bytes: number[] = []
  for (let i = symbols.length - 1; i >= 0; i--) {
    const s = symbols[i]
    const xmax = (L / t.M) * b * t.f[s]
    while (x >= xmax) {
      bytes.push(Number(x % b))
      x /= b
    }
    x = ransC(t, s, x)
    if (!inI(x)) ok = false
  }
  const state = x
  const stack = bytes.slice()
  const decoded: number[] = []
  let y = state
  for (let i = 0; i < symbols.length; i++) {
    const r = ransD(t, y)
    decoded.push(r.s)
    y = r.x
    while (y < L) {
      const byte = stack.pop()
      if (byte === undefined) {
        ok = false
        break
      }
      y = y * b + BigInt(byte)
    }
    if (!inI(y)) ok = false
  }
  const roundTrip = decoded.length === symbols.length && decoded.every((s, i) => s === symbols[i]) && stack.length === 0
  const finalStateIsL = y === L
  return { state, bytes, decoded, stateInInterval: ok, roundTrip, finalStateIsL, holds: ok && roundTrip && finalStateIsL }
}

// Unigram segmentation -------------------------------------------------------

export interface SegmentationResult {
  segmentation: string[] | null
  prob: Q
  bruteBest: Q
  numSegmentations: number
  holds: boolean
}

function enumerateSegmentations(text: string, vocab: Set<string>, maxLen: number): string[][] {
  const out: string[][] = []
  const rec = (i: number, acc: string[]): void => {
    if (i === text.length) {
      out.push(acc.slice())
      return
    }
    for (let l = 1; l <= maxLen && i + l <= text.length; l++) {
      const w = text.slice(i, i + l)
      if (vocab.has(w)) {
        acc.push(w)
        rec(i + l, acc)
        acc.pop()
      }
    }
  }
  rec(0, [])
  return out
}

const segProb = (seg: string[], vocabProbs: Record<string, Q>): Q => seg.reduce<Q>((a, w) => a.mul(vocabProbs[w]), Q.ONE)

/** Exact max-product unigram segmentation by dynamic programming, checked against brute force. */
export function unigramViterbi(text: string, vocabProbs: Record<string, Q>): SegmentationResult {
  const words = Object.keys(vocabProbs).filter((w) => w.length > 0).sort()
  const n = text.length
  const best: (Q | null)[] = Array.from({ length: n + 1 }, () => null)
  const back: string[] = Array.from({ length: n + 1 }, () => '')
  best[0] = Q.ONE
  for (let i = 1; i <= n; i++) {
    for (const w of words) {
      const j = i - w.length
      if (j < 0 || text.slice(j, i) !== w) continue
      const bj = best[j]
      if (bj === null) continue
      const cand = bj.mul(vocabProbs[w])
      const bi = best[i]
      if (bi === null || cand.gt(bi)) {
        best[i] = cand
        back[i] = w
      }
    }
  }
  let segmentation: string[] | null = null
  if (best[n] !== null) {
    segmentation = []
    let i = n
    while (i > 0) {
      segmentation.unshift(back[i])
      i -= back[i].length
    }
  }
  const prob = best[n] ?? Q.ZERO
  const maxLen = words.reduce((m, w) => Math.max(m, w.length), 0)
  const all = enumerateSegmentations(text, new Set(words), maxLen)
  const bruteBest = all.reduce<Q>((m, s) => Q.max(m, segProb(s, vocabProbs)), Q.ZERO)
  const consistent = segmentation === null ? all.length === 0 : segProb(segmentation, vocabProbs).eq(prob) && segmentation.join('') === text
  return { segmentation, prob, bruteBest, numSegmentations: all.length, holds: consistent && prob.eq(bruteBest) }
}

/** Greedy longest-match segmentation; null when it gets stuck. */
export function greedyLongestMatch(text: string, vocabProbs: Record<string, Q>): { segmentation: string[] | null; prob: Q } {
  const words = Object.keys(vocabProbs).filter((w) => w.length > 0)
  const seg: string[] = []
  let i = 0
  while (i < text.length) {
    let pick = ''
    for (const w of words) if (w.length > pick.length && text.startsWith(w, i)) pick = w
    if (pick === '') return { segmentation: null, prob: Q.ZERO }
    seg.push(pick)
    i += pick.length
  }
  return { segmentation: seg, prob: segProb(seg, vocabProbs) }
}

/** Counterexample: on "abc", greedy takes ab|c (1/256) while the optimum is a|bc (1/16). */
export function greedySuboptimalWitness(): { text: string; vocabProbs: Record<string, Q>; greedy: string[] | null; greedyProb: Q; optimal: string[] | null; optimalProb: Q; holds: boolean } {
  const vocabProbs: Record<string, Q> = { a: q(1, 4), ab: q(1, 16), bc: q(1, 4), c: q(1, 16) }
  const text = 'abc'
  const g = greedyLongestMatch(text, vocabProbs)
  const v = unigramViterbi(text, vocabProbs)
  return { text, vocabProbs, greedy: g.segmentation, greedyProb: g.prob, optimal: v.segmentation, optimalProb: v.prob, holds: v.holds && g.prob.lt(v.prob) }
}

// ---------------------------------------------------------------------------
// SPINE 4: waves
// ---------------------------------------------------------------------------

/** Gaussian rational re + i im. */
export interface GQ {
  re: Q
  im: Q
}

const gq = (re: Q, im: Q = Q.ZERO): GQ => ({ re, im })
const gadd = (a: GQ, b: GQ): GQ => gq(a.re.add(b.re), a.im.add(b.im))
const gmul = (a: GQ, b: GQ): GQ => gq(a.re.mul(b.re).sub(a.im.mul(b.im)), a.re.mul(b.im).add(a.im.mul(b.re)))
const gscale = (a: GQ, s: Q): GQ => gq(a.re.mul(s), a.im.mul(s))
const geq = (a: GQ, b: GQ): boolean => a.re.eq(b.re) && a.im.eq(b.im)
const gabs2 = (a: GQ): Q => a.re.mul(a.re).add(a.im.mul(a.im))
const I_POW: GQ[] = [gq(Q.ONE), gq(Q.ZERO, Q.ONE), gq(Q.ONE.neg()), gq(Q.ZERO, Q.ONE.neg())]
const iPow = (m: number): GQ => I_POW[((m % 4) + 4) % 4]

/** Exact 4-point DFT with w = -i: X_k = sum_n x_n (-i)^(nk); inverse x_n = (1/4) sum_k X_k i^(nk). */
export function dft4(x: (Q | GQ)[]): { X: GQ[]; inverse: GQ[]; roundTrip: boolean; parseval: boolean; holds: boolean } {
  if (x.length !== 4) throw new RangeError('dft4: need 4 samples')
  const xs = x.map((v) => (v instanceof Q ? gq(v) : v))
  const X = [0, 1, 2, 3].map((k) => xs.reduce<GQ>((s, v, n) => gadd(s, gmul(v, iPow(-n * k))), gq(Q.ZERO)))
  const inv = [0, 1, 2, 3].map((n) => gscale(X.reduce<GQ>((s, v, k) => gadd(s, gmul(v, iPow(n * k))), gq(Q.ZERO)), q(1, 4)))
  const roundTrip = inv.every((v, i) => geq(v, xs[i]))
  const parseval = sumQ(X.map(gabs2)).eq(sumQ(xs.map(gabs2)).mul(4))
  return { X, inverse: inv, roundTrip, parseval, holds: roundTrip && parseval }
}

/**
 * Aliasing on N samples: e^(2 pi i k n / N) depends only on k n mod N, so k and
 * k+N give identical samples; cos is even, so real k and N-k agree too.
 * Checked by index arithmetic over every n in [0, N).
 */
export function aliasFrequency(k: number, N: number): { alias: number; folded: number; complexIdentical: boolean; realIdentical: boolean; holds: boolean } {
  if (!Number.isInteger(k) || !Number.isInteger(N) || N <= 0) throw new RangeError('aliasFrequency: integers with N > 0')
  const K = BigInt(k)
  const NN = BigInt(N)
  const alias = Number(bmod(K, NN))
  const folded = Math.min(alias, N - alias === N ? 0 : N - alias)
  let complexIdentical = true
  let realIdentical = true
  for (let n = 0n; n < NN; n++) {
    if (bmod((K + NN) * n, NN) !== bmod(K * n, NN)) complexIdentical = false
    // cos(2 pi (N-k) n / N) = cos(-2 pi k n / N) = cos(2 pi k n / N)
    if (bmod((NN - K) * n, NN) !== bmod(-K * n, NN)) realIdentical = false
  }
  return { alias, folded, complexIdentical, realIdentical, holds: complexIdentical && realIdentical }
}

/**
 * Ray-sum tomography on a 2x2 grid [a b; c d] (vector a, b, c, d). Row and
 * column sums have rank 3 with null vector (1, -1, -1, 1), so (1,0,0,1) and
 * (0,1,1,0) give identical ray data. Adding the diagonal ray a + d makes the
 * system rank 4 and separates them.
 */
export function tomographyNullSpace(): { rays: Mat; rank: number; nullVector: Vec; nullOk: boolean; s1: Vec; s2: Vec; data1: Vec; data2: Vec; identical: boolean; raysWithDiagonal: Mat; rankWithDiagonal: number; diag1: Vec; diag2: Vec; resolved: boolean; holds: boolean } {
  const rays = mat([
    [1, 1, 0, 0],
    [0, 0, 1, 1],
    [1, 0, 1, 0],
    [0, 1, 0, 1],
  ])
  const nullVector = vec([1, -1, -1, 1])
  const s1 = vec([1, 0, 0, 1])
  const s2 = vec([0, 1, 1, 0])
  const data1 = matVec(rays, s1)
  const data2 = matVec(rays, s2)
  const raysWithDiagonal = [...rays, vec([1, 0, 0, 1])]
  const diag1 = matVec(raysWithDiagonal, s1)
  const diag2 = matVec(raysWithDiagonal, s2)
  const rank = rankQ(rays)
  const rankWithDiagonal = rankQ(raysWithDiagonal)
  const nullOk = allZero(matVec(rays, nullVector)) && veq(s1.map((v, i) => v.sub(s2[i])), nullVector)
  const identical = veq(data1, data2) && !veq(s1, s2)
  const resolved = rankWithDiagonal === 4 && !veq(diag1, diag2)
  return { rays, rank, nullVector, nullOk, s1, s2, data1, data2, identical, raysWithDiagonal, rankWithDiagonal, diag1, diag2, resolved, holds: rank === 3 && nullOk && identical && resolved }
}

/** Exact infinity norm of V^{-1} for V_ij = x_i^j. */
export function vandermondeInverseNorm(nodes: Q[]): { normInf: Q; inverse: Mat } {
  const V = nodes.map((x) => nodes.map((_, j) => x.pow(j)))
  const inv = inverse(V)
  const normInf = Q.max(...inv.map((r) => sumQ(r.map((v) => v.abs()))))
  return { normInf, inverse: inv }
}

/** n equispaced rational nodes on [-1, 1]. */
export const equispacedNodes = (n: number): Q[] => Array.from({ length: n }, (_, i) => q(-1).add(q(2 * i, n - 1)))

/**
 * Chebyshev nodes cos((2i+1) pi / (2n)) rounded to denominator `den`. The cosine
 * only chooses the nodes; the nodes are exact rationals and every norm computed
 * from them is exact.
 */
export const chebyshevRationalNodes = (n: number, den = 1000): Q[] =>
  Array.from({ length: n }, (_, i) => Q.of(roundHalfEven(Q.fromFloat(Math.cos(((2 * i + 1) * Math.PI) / (2 * n))).mul(den)), den))

/**
 * Chebyshev-Lobatto nodes cos(j pi / (n-1)) rounded to denominator `den`
 * (endpoints and 0 come out exact). Same exactness note as above.
 */
export const chebyshevLobattoRationalNodes = (n: number, den = 1000): Q[] =>
  Array.from({ length: n }, (_, j) => Q.of(roundHalfEven(Q.fromFloat(Math.cos((j * Math.PI) / (n - 1))).mul(den)), den))

/**
 * ||V^{-1}||_inf for equispaced versus rational Chebyshev-Lobatto nodes,
 * n = nMin..nMax. (Chebyshev-Gauss nodes lose to equispaced at n = 4:
 * 5.2 versus 4.5; Lobatto nodes win at every n from 4 to 10.)
 */
export function vandermondeGrowth(nMin = 4, nMax = 10): { rows: { n: number; equispaced: Q; chebyshev: Q }[]; equispacedIncreasing: boolean; chebyshevBetter: boolean; holds: boolean } {
  const rows: { n: number; equispaced: Q; chebyshev: Q }[] = []
  for (let n = nMin; n <= nMax; n++) rows.push({ n, equispaced: vandermondeInverseNorm(equispacedNodes(n)).normInf, chebyshev: vandermondeInverseNorm(chebyshevLobattoRationalNodes(n)).normInf })
  const equispacedIncreasing = rows.every((r, i) => i === 0 || r.equispaced.gt(rows[i - 1].equispaced))
  const chebyshevBetter = rows.every((r) => r.chebyshev.lt(r.equispaced))
  return { rows, equispacedIncreasing, chebyshevBetter, holds: equispacedIncreasing && chebyshevBetter }
}

export const WINOGRAD_F23 = {
  BT: mat([
    [1, 0, -1, 0],
    [0, 1, 1, 0],
    [0, -1, 1, 0],
    [0, 1, 0, -1],
  ]),
  G: [
    [Q.ONE, Q.ZERO, Q.ZERO],
    [Q.HALF, Q.HALF, Q.HALF],
    [Q.HALF, Q.HALF.neg(), Q.HALF],
    [Q.ZERO, Q.ZERO, Q.ONE],
  ] as Mat,
  AT: mat([
    [1, 1, 1, 0],
    [0, 1, -1, -1],
  ]),
}

/** Winograd F(2,3): y = A^T[(G g) . (B^T d)] with 4 multiplications versus 6 direct. */
export function winogradF23(d: Q[], g: Q[]): { y: Q[]; direct: Q[]; multiplications: number; directMultiplications: number; holds: boolean } {
  if (d.length !== 4 || g.length !== 3) throw new RangeError('winogradF23: need d[4], g[3]')
  const U = matVec(WINOGRAD_F23.G, g)
  const V = matVec(WINOGRAD_F23.BT, d)
  let multiplications = 0
  const Mv = U.map((u, i) => {
    multiplications++
    return u.mul(V[i])
  })
  const y = matVec(WINOGRAD_F23.AT, Mv)
  const direct = [0, 1].map((i) => dot(d.slice(i, i + 3), g))
  return { y, direct, multiplications, directMultiplications: 6, holds: veq(y, direct) && multiplications === 4 }
}

export interface Ring<T> {
  add(a: T, b: T): T
  sub(a: T, b: T): T
  mul(a: T, b: T): T
}

/** Strassen 2x2 over any (possibly non-commutative) ring: 7 multiplications. */
export function strassen2x2<T>(A: T[][], B: T[][], ring: Ring<T>): { C: T[][]; multiplications: number } {
  let count = 0
  const mul = (a: T, b: T): T => {
    count++
    return ring.mul(a, b)
  }
  const { add, sub } = ring
  const [[a11, a12], [a21, a22]] = A
  const [[b11, b12], [b21, b22]] = B
  const m1 = mul(add(a11, a22), add(b11, b22))
  const m2 = mul(add(a21, a22), b11)
  const m3 = mul(a11, sub(b12, b22))
  const m4 = mul(a22, sub(b21, b11))
  const m5 = mul(add(a11, a12), b22)
  const m6 = mul(sub(a21, a11), add(b11, b12))
  const m7 = mul(sub(a12, a22), add(b21, b22))
  const C = [
    [add(sub(add(m1, m4), m5), m7), add(m3, m5)],
    [add(m2, m4), add(add(sub(m1, m2), m3), m6)],
  ]
  return { C, multiplications: count }
}

/** Schoolbook 2x2 over a ring: 8 multiplications. */
export function naive2x2<T>(A: T[][], B: T[][], ring: Ring<T>): { C: T[][]; multiplications: number } {
  let count = 0
  const mul = (a: T, b: T): T => {
    count++
    return ring.mul(a, b)
  }
  const C = [0, 1].map((i) => [0, 1].map((j) => ring.add(mul(A[i][0], B[0][j]), mul(A[i][1], B[1][j]))))
  return { C, multiplications: count }
}

const MAT_RING: Ring<Mat> = { add: madd, sub: msub, mul: matMul }

const toBlocks = (m: Mat): Mat[][] => {
  const h = m.length / 2
  const blk = (r: number, c: number): Mat => m.slice(r * h, r * h + h).map((row) => row.slice(c * h, c * h + h))
  return [
    [blk(0, 0), blk(0, 1)],
    [blk(1, 0), blk(1, 1)],
  ]
}
const fromBlocks = (b: Mat[][]): Mat => [...b[0][0].map((r, i) => [...r, ...b[0][1][i]]), ...b[1][0].map((r, i) => [...r, ...b[1][1][i]])]

/** Strassen on 2x2 blocks of an even-size matrix (non-commutative ring) versus the full product. */
export function strassenBlockCheck(A: Mat, B: Mat): { equal: boolean; naiveEqual: boolean; multiplications: number; naiveMultiplications: number; blocksCommute: boolean; holds: boolean } {
  const Ab = toBlocks(A)
  const Bb = toBlocks(B)
  const s = strassen2x2(Ab, Bb, MAT_RING)
  const nv = naive2x2(Ab, Bb, MAT_RING)
  const full = matMul(A, B)
  const equal = meq(fromBlocks(s.C), full)
  const naiveEqual = meq(fromBlocks(nv.C), full)
  const blocksCommute = meq(matMul(Ab[0][0], Bb[0][0]), matMul(Bb[0][0], Ab[0][0]))
  return { equal, naiveEqual, multiplications: s.multiplications, naiveMultiplications: nv.multiplications, blocksCommute, holds: equal && naiveEqual && s.multiplications === 7 && nv.multiplications === 8 }
}

// ---------------------------------------------------------------------------
// SPINE 5: constraints
// ---------------------------------------------------------------------------

/** Farkas certificate of infeasibility of Ax <= b: y >= 0, y^T A = 0, y^T b < 0. */
export function farkasCertificate(A: Mat, b: Vec, y: Vec): { yNonneg: boolean; yTA: Vec; yTAZero: boolean; yTb: Q; yTbNegative: boolean; holds: boolean } {
  const yTA = matVec(transpose(A), y)
  const yTb = dot(y, b)
  const yNonneg = allNonneg(y)
  const yTAZero = allZero(yTA)
  const yTbNegative = yTb.sign() < 0
  return { yNonneg, yTA, yTAZero, yTb, yTbNegative, holds: yNonneg && yTAZero && yTbNegative }
}

/**
 * Feasibility witness for Ax <= b. When it holds, no Farkas certificate can
 * exist: for any y >= 0 with y^T A = 0, y^T b = y^T (b - Ax) >= 0.
 */
export function feasibilityCheck(A: Mat, b: Vec, x: Vec): { Ax: Vec; slack: Vec; feasible: boolean; holds: boolean } {
  const Ax = matVec(A, x)
  const slack = b.map((bi, i) => bi.sub(Ax[i]))
  const feasible = allNonneg(slack)
  return { Ax, slack, feasible, holds: feasible }
}

/** y^T b - (y^T A) x = y^T (b - Ax) exactly; with feasible x and y >= 0 it is >= 0. */
export function farkasExclusion(A: Mat, b: Vec, x: Vec, y: Vec): { identity: boolean; yTSlack: Q; holds: boolean } {
  const slack = feasibilityCheck(A, b, x).slack
  const yTSlack = dot(y, slack)
  const identity = dot(y, b).sub(dot(matVec(transpose(A), y), x)).eq(yTSlack)
  return { identity, yTSlack, holds: identity && (!allNonneg(y) || !allNonneg(slack) || yTSlack.sign() >= 0) }
}

/** max c^T x s.t. Ax <= b, x >= 0; dual min b^T y s.t. A^T y >= c, y >= 0. Feasible pair with equal objectives is optimal. */
export function lpDualityCheck(c: Vec, A: Mat, b: Vec, x: Vec, y: Vec): { primalFeasible: boolean; dualFeasible: boolean; primalObjective: Q; dualObjective: Q; weakDuality: boolean; complementarySlackness: boolean; optimal: boolean; holds: boolean } {
  const Ax = matVec(A, x)
  const ATy = matVec(transpose(A), y)
  const primalFeasible = allNonneg(x) && Ax.every((v, i) => v.le(b[i]))
  const dualFeasible = allNonneg(y) && ATy.every((v, i) => v.ge(c[i]))
  const primalObjective = dot(c, x)
  const dualObjective = dot(b, y)
  const weakDuality = primalObjective.le(dualObjective)
  const cs = y.every((yi, i) => yi.mul(b[i].sub(Ax[i])).isZero()) && x.every((xj, j) => xj.mul(ATy[j].sub(c[j])).isZero())
  const optimal = primalFeasible && dualFeasible && primalObjective.eq(dualObjective)
  return { primalFeasible, dualFeasible, primalObjective, dualObjective, weakDuality, complementarySlackness: cs, optimal, holds: optimal && cs }
}

/** KKT for min 1/2 x^T Q x + c^T x s.t. Ax <= b: stationarity, primal and dual feasibility, complementary slackness. */
export function kktCheck(Qm: Mat, c: Vec, A: Mat, b: Vec, x: Vec, lambda: Vec): { gradient: Vec; stationarity: boolean; primalFeasible: boolean; dualFeasible: boolean; complementarySlackness: boolean; objective: Q; holds: boolean } {
  const ATl = matVec(transpose(A), lambda)
  const Qx = matVec(Qm, x)
  const gradient = Qx.map((v, i) => v.add(c[i]).add(ATl[i]))
  const Ax = matVec(A, x)
  const stationarity = allZero(gradient)
  const primalFeasible = Ax.every((v, i) => v.le(b[i]))
  const dualFeasible = allNonneg(lambda)
  const complementarySlackness = lambda.every((l, i) => l.mul(Ax[i].sub(b[i])).isZero())
  const objective = dot(x, Qx).div(2).add(dot(c, x))
  return { gradient, stationarity, primalFeasible, dualFeasible, complementarySlackness, objective, holds: stationarity && primalFeasible && dualFeasible && complementarySlackness }
}

/** Net torque sum m_i d_i; balanced when exactly zero. */
export function torqueBalance(masses: Q[], arms: Q[]): { netTorque: Q; holds: boolean } {
  if (masses.length !== arms.length) throw new RangeError('torqueBalance: length mismatch')
  const netTorque = dot(masses, arms)
  return { netTorque, holds: netTorque.isZero() }
}

/** Lever rule: wA = (cB - c0)/(cB - cA), wB = (c0 - cA)/(cB - cA); weights sum to 1 and reproduce c0. */
export function leverRule(cA: Q, cB: Q, c0: Q): { wA: Q; wB: Q; sumOne: boolean; reproduces: boolean; inside: boolean; holds: boolean } {
  if (cA.eq(cB)) throw new RangeError('leverRule: cA = cB')
  const span = cB.sub(cA)
  const wA = cB.sub(c0).div(span)
  const wB = c0.sub(cA).div(span)
  const sumOne = wA.add(wB).eq(Q.ONE)
  const reproduces = wA.mul(cA).add(wB.mul(cB)).eq(c0)
  const inside = wA.sign() >= 0 && wB.sign() >= 0
  // Torque about c0: wA (cA - c0) + wB (cB - c0) = 0 is the same statement.
  return { wA, wB, sumOne, reproduces, inside, holds: sumOne && reproduces && inside && torqueBalance([wA, wB], [cA.sub(c0), cB.sub(c0)]).holds }
}

const rightCount = (adj: number[][], nRight?: number): number => nRight ?? adj.reduce((m, r) => r.reduce((mm, v) => Math.max(mm, v + 1), m), 0)

/** Maximum bipartite matching by augmenting paths (Kuhn). adj[u] lists right vertices of left vertex u. */
export function maxBipartiteMatching(adj: number[][], nRight?: number): { size: number; matchLeft: number[]; matchRight: number[] } {
  const R = rightCount(adj, nRight)
  const matchLeft = adj.map(() => -1)
  const matchRight = Array.from({ length: R }, () => -1)
  const tryAug = (u: number, seen: boolean[]): boolean => {
    for (const v of adj[u]) {
      if (seen[v]) continue
      seen[v] = true
      if (matchRight[v] < 0 || tryAug(matchRight[v], seen)) {
        matchLeft[u] = v
        matchRight[v] = u
        return true
      }
    }
    return false
  }
  let size = 0
  for (let u = 0; u < adj.length; u++) if (tryAug(u, Array.from({ length: R }, () => false))) size++
  return { size, matchLeft, matchRight }
}

/** Minimum vertex cover from a maximum matching by Konig's construction. */
export function minVertexCover(adj: number[][], nRight?: number): { left: number[]; right: number[]; size: number } {
  const R = rightCount(adj, nRight)
  const { matchLeft, matchRight } = maxBipartiteMatching(adj, R)
  const zl = adj.map(() => false)
  const zr = Array.from({ length: R }, () => false)
  const stack: number[] = []
  adj.forEach((_, u) => {
    if (matchLeft[u] < 0) {
      zl[u] = true
      stack.push(u)
    }
  })
  while (stack.length) {
    const u = stack.pop() as number
    for (const v of adj[u]) {
      if (zr[v] || matchLeft[u] === v) continue
      zr[v] = true
      const w = matchRight[v]
      if (w >= 0 && !zl[w]) {
        zl[w] = true
        stack.push(w)
      }
    }
  }
  const left = adj.map((_, u) => u).filter((u) => !zl[u])
  const right = zr.map((z, v) => (z ? v : -1)).filter((v) => v >= 0)
  return { left, right, size: left.length + right.length }
}

/** Konig certificate: a valid matching and a vertex cover of equal size, so both are optimal. */
export function konigCertificate(adj: number[][], nRight?: number): { matchingSize: number; coverSize: number; matchingValid: boolean; coverValid: boolean; holds: boolean } {
  const R = rightCount(adj, nRight)
  const m = maxBipartiteMatching(adj, R)
  const c = minVertexCover(adj, R)
  const matchingValid = m.matchLeft.every((v, u) => v < 0 || (adj[u].includes(v) && m.matchRight[v] === u)) && m.matchLeft.filter((v) => v >= 0).length === m.size
  const L = new Set(c.left)
  const Rs = new Set(c.right)
  const coverValid = adj.every((vs, u) => vs.every((v) => L.has(u) || Rs.has(v)))
  return { matchingSize: m.size, coverSize: c.size, matchingValid, coverValid, holds: matchingValid && coverValid && m.size === c.size }
}

/**
 * Exact comparison of s1/sqrt(n1) against s2/sqrt(n2) (n > 0): the sign decides
 * first, then squares compare with the direction flipped for negatives.
 */
export function compareCosine(s1: Q, n1: Q, s2: Q, n2: Q): number {
  const a = s1.sign()
  const b = s2.sign()
  if (a !== b) return a > b ? 1 : -1
  if (a === 0) return 0
  const c = s1.mul(s1).mul(n2).cmp(s2.mul(s2).mul(n1))
  return a > 0 ? c : -c
}

/** Attention work fraction after removing r of N tokens: (N - r)^2 / N^2. */
export const tomeWorkFraction = (N: number, r: number): Q => q((N - r) * (N - r), N * N)

export interface TomeMerge {
  from: number
  into: number
  dot: Q
  /** |a|^2 |b|^2, so cosine = dot / sqrt(norm2Product). */
  norm2Product: Q
}

/**
 * ToMe bipartite soft matching: even-index tokens (set A) each nominate their
 * most similar odd-index token (set B) by cosine; the r most similar A tokens
 * merge into their nominee as a size-weighted mean. Ties go to the lower index.
 */
export function tomeBipartiteMerge(tokens: Q[][], r: number, sizes?: number[]): { kept: number[]; tokens: Q[][]; sizes: number[]; merges: TomeMerge[]; workFraction: Q } {
  const N = tokens.length
  const sz = sizes ?? tokens.map(() => 1)
  const norms = tokens.map((t) => dot(t, t))
  if (norms.some((x) => x.isZero())) throw new RangeError('tomeBipartiteMerge: zero token')
  const A = tokens.map((_, i) => i).filter((i) => i % 2 === 0)
  const B = tokens.map((_, i) => i).filter((i) => i % 2 === 1)
  if (B.length === 0 || r > A.length) throw new RangeError('tomeBipartiteMerge: r exceeds |A| or B empty')
  const edges: TomeMerge[] = A.map((a) => {
    let best = B[0]
    let bestDot = dot(tokens[a], tokens[best])
    for (const b of B.slice(1)) {
      const d = dot(tokens[a], tokens[b])
      if (compareCosine(d, norms[b], bestDot, norms[best]) > 0) {
        best = b
        bestDot = d
      }
    }
    return { from: a, into: best, dot: bestDot, norm2Product: norms[a].mul(norms[best]) }
  })
  const ranked = edges.slice().sort((e1, e2) => compareCosine(e2.dot, e2.norm2Product, e1.dot, e1.norm2Product) || e1.from - e2.from)
  const merges = ranked.slice(0, r)
  const mergedFrom = new Set(merges.map((m) => m.from))
  const acc = new Map<number, { sum: Q[]; size: number }>()
  for (const b of B) acc.set(b, { sum: tokens[b].map((x) => x.mul(sz[b])), size: sz[b] })
  for (const m of merges) {
    const t = acc.get(m.into) as { sum: Q[]; size: number }
    t.sum = t.sum.map((x, i) => x.add(tokens[m.from][i].mul(sz[m.from])))
    t.size += sz[m.from]
  }
  const kept = tokens.map((_, i) => i).filter((i) => !mergedFrom.has(i))
  const outTokens = kept.map((i) => {
    const t = acc.get(i)
    return t ? t.sum.map((x) => x.div(t.size)) : tokens[i]
  })
  const outSizes = kept.map((i) => acc.get(i)?.size ?? sz[i])
  return { kept, tokens: outTokens, sizes: outSizes, merges, workFraction: tomeWorkFraction(N, r) }
}

/** Proportional attention: sum s_i w_i v_i / sum s_i w_i. */
export function proportionalAttention(weights: Q[], values: Q[], sizes: number[]): Q {
  const sw = weights.map((w, i) => w.mul(sizes[i]))
  return dot(sw, values).div(sumQ(sw))
}

/** Three tokens, equal logits, values (1, 1, 0): merge the identical pair and compare attention outputs. */
export function tomeAttentionAnchor(): { before: Q; mergedPlain: Q; mergedProportional: Q; workFraction: Q; mergedSizes: number[]; holds: boolean } {
  const keys = [vec([1, 0]), vec([1, 0]), vec([0, 1])]
  const values = vec([1, 1, 0])
  const before = proportionalAttention(vec([1, 1, 1]), values, [1, 1, 1])
  const m = tomeBipartiteMerge(keys, 1)
  // Merge values with the same plan as the keys (size-weighted mean).
  const vals = m.kept.map((i) => {
    const into = m.merges.filter((e) => e.into === i)
    const group = [i, ...into.map((e) => e.from)]
    return sumQ(group.map((j) => values[j])).div(group.length)
  })
  const w = m.kept.map(() => Q.ONE)
  const mergedPlain = proportionalAttention(w, vals, m.kept.map(() => 1))
  const mergedProportional = proportionalAttention(w, vals, m.sizes)
  return {
    before,
    mergedPlain,
    mergedProportional,
    workFraction: m.workFraction,
    mergedSizes: m.sizes,
    holds: before.eq(q(2, 3)) && mergedPlain.eq(q(1, 2)) && mergedProportional.eq(q(2, 3)) && m.workFraction.eq(q(4, 9)),
  }
}

// ---------------------------------------------------------------------------
// Anchors
// ---------------------------------------------------------------------------

/** Anchor values these functions reproduce exactly (see checkCertAnchors). */
export const CERT_ANCHORS = {
  montgomery: { N: '998244353', k: 30, witness: 'T=(R+1)N gives raw t=2N (2 subtractions), outside 0<=T<RN', sweep: 'N=13, k=4: max raw t=2N-1=25 over all 0<=T<RN', evenN: 'not invertible' },
  barrett: { N: '998244353', a: 'N-1', b: 'N-7', abModN: '7', B: '2', k: 30, mu: '1154949187', trueQuotient: '998244345', full: { quotient: '998244344', raw: '998244360', corrections: 1 }, truncated: { quotient: '998244343', raw: '1996488713', corrections: 2 } },
  modClock: { a: '-7', m: '5', residue: '3', jsRemainder: '-2' },
  welford: { data: '1e9 + {4, 7, 13, 16}', exactVariance: '45/2' },
  bayes: { priorOdds: '1/99', likelihoodRatios: ['9', '9'], posteriorOdds: '9/11', posteriorProb: '9/20' },
  brier: {
    groups: 'two groups of 8 items, 5/8 and 7/8 top-class correct',
    reportEqual: { report: '3/4, 3/4', ece: '0', brier: '3/8', rel: '0', res: '0', unc: '3/8' },
    reportCalibrated: { report: '5/8, 7/8', ece: '0', brier: '11/32', rel: '0', res: '1/32' },
    reportOff: { report: '9/16, 15/16', ece: '1/16', brier: '45/128', rel: '1/128', res: '1/32' },
  },
  softmaxHessian: { p: '1/2, 1/3, 1/6', rank: 2, fisherEqual: true },
  huffman: { dyadic: { freqs: [4, 2, 1, 1], lengths: [1, 2, 3, 3], expectedLength: '7/4', entropy: '7/4' }, nonDyadic: { freqs: [45, 13, 12, 16, 9, 5], expectedLength: '56/25', bounds: 'H < L < H + 1 by BigInt comparison' } },
  rans: { freqs: [3, 3, 2], M: 8, bijectionXMax: 256, stream: { L: '2^16', b: '2^8', freqs: [5, 7, 4], M: 16 } },
  viterbi: { text: 'abc', greedy: 'ab|c = 1/256', optimal: 'a|bc = 1/16' },
  dft4: { x: '1, 2, 3, 4', X: '10, -2+2i, -2, -2-2i' },
  alias: { k: 3, N: 8, alias: 3, folded: 3, plusN: 11 },
  tomography: { grid: '2x2 rows+columns', rank: 3, nullVector: '1,-1,-1,1', withDiagonalRank: 4 },
  vandermonde: { n: '4..10', claim: 'equispaced norm strictly increasing (n=4: 9/2, n=10: about 2056); rational Chebyshev-Lobatto nodes strictly smaller at every n (n=4: 4, n=10: about 576)' },
  winograd: { d: '1, 2, 3, 4', g: '1, 1/2, -1', y: '-1, -1/2', multiplications: 4 },
  strassen: { blocks: '2x2 blocks of 4x4 rational matrices', multiplications: 7, naive: 8 },
  farkas: { infeasible: 'x <= 1, -x <= -2, y = (1, 1), y^T b = -1', feasible: 'x <= 2, -x <= -1, x = 3/2' },
  lp: { objective: '11', x: '3, 1', y: '2, 0, 1' },
  kkt: { problem: 'min 1/2 |x|^2 s.t. x1 + x2 >= 1', x: '1/2, 1/2', lambda: '1/2' },
  lever: { torque: 'masses 2, 3 at arms -3, 2', cA: '1/5', cB: '4/5', c0: '2/5', wA: '2/3', wB: '1/3' },
  konig: { size: 2 },
  tome: { before: '2/3', mergedPlain: '1/2', mergedProportional: '2/3', workFraction: '4/9' },
} as const

export interface AnchorCheck {
  id: string
  holds: boolean
  detail: string
}

/** Recompute every anchor in CERT_ANCHORS; each entry holds only on exact agreement. */
export function checkCertAnchors(): AnchorCheck[] {
  const out: AnchorCheck[] = []
  const add = (id: string, holds: boolean, detail: string): void => {
    out.push({ id, holds, detail })
  }
  const N = 998244353n
  const R = 1n << 30n
  const w = montgomeryREDC((R + 1n) * N, N, 30)
  add('montgomery.witness', w.t === 2n * N && w.subtractions === 2 && w.result === 0n && !w.inRange && w.boundTwoNMinusOne === false && w.holds, `t=${w.t} subtractions=${w.subtractions}`)
  const sw = montgomeryBoundSweep(13n, 4)
  add('montgomery.sweep', sw.holds && sw.maxT === 25n, `maxT=${sw.maxT}`)
  add('montgomery.evenN', !montgomeryREDC(5n, 12n, 4).invertible, 'N=12')
  const x = (N - 1n) * (N - 7n)
  const bf = barrettReduce(x, N, 2n, 30, false)
  const bt = barrettReduce(x, N, 2n, 30, true)
  add('barrett.full', bf.holds && bf.result === 7n && bf.quotientEstimate === 998244344n && bf.rawRemainder === 998244360n && bf.corrections === 1, `q=${bf.quotientEstimate} raw=${bf.rawRemainder} mu=${bf.mu}`)
  add('barrett.truncated', bt.holds && bt.result === 7n && bt.quotientEstimate === 998244343n && bt.rawRemainder === 1996488713n && bt.corrections === 2, `q=${bt.quotientEstimate} raw=${bt.rawRemainder}`)
  add('barrett.mu', bf.mu === 1154949187n && bf.trueQuotient === 998244345n, `mu=${bf.mu}`)
  const mc = modClock(-7, 5)
  add('modClock', mc.holds && mc.residue === 3n && mc.jsRemainder === -2n, `residue=${mc.residue}`)
  const wv = welfordVsNaive([1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16])
  add('welford', wv.exact.eq(q(45, 2)) && wv.welfordNoWorse, `naiveErr=${wv.naiveError} welfordErr=${wv.welfordError}`)
  const by = bayesOddsUpdate(q(1, 99), [q(9), q(9)])
  add('bayes', by.holds && by.posteriorOdds.eq(q(9, 11)) && by.posteriorProb.eq(q(9, 20)), `odds=${by.posteriorOdds}`)
  const groups = (r1: Q, r2: Q): BrierGroup[] => [
    { report: [r1, Q.ONE.sub(r1)], counts: [5, 3] },
    { report: [r2, Q.ONE.sub(r2)], counts: [7, 1] },
  ]
  const b1 = brierMurphy(groups(q(3, 4), q(3, 4)))
  add('brier.equal', b1.holds && b1.ece.eq(0) && b1.brier.eq(q(3, 8)) && b1.rel.eq(0) && b1.res.eq(0) && b1.unc.eq(q(3, 8)), `brier=${b1.brier}`)
  const b2 = brierMurphy(groups(q(5, 8), q(7, 8)))
  add('brier.calibrated', b2.holds && b2.ece.eq(0) && b2.brier.eq(q(11, 32)) && b2.rel.eq(0) && b2.res.eq(q(1, 32)), `brier=${b2.brier}`)
  const b3 = brierMurphy(groups(q(9, 16), q(15, 16)))
  add('brier.off', b3.holds && b3.ece.eq(q(1, 16)) && b3.brier.eq(q(45, 128)) && b3.rel.eq(q(1, 128)) && b3.res.eq(q(1, 32)), `brier=${b3.brier}`)
  const ls = labelSmoothing(vec([1, 0, 0]), q(1, 10))
  add('labelSmoothing', ls.holds && veq(ls.smoothed, [q(14, 15), q(1, 30), q(1, 30)]), ls.smoothed.join(','))
  const mx = mixupTargets(q(3, 10), vec([1, 0]), vec([0, 1]))
  add('mixup', mx.holds && veq(mx.mixed, [q(3, 10), q(7, 10)]), mx.mixed.join(','))
  const sh = softmaxCEHessianFromProbs([q(1, 2), q(1, 3), q(1, 6)])
  add('softmaxHessian', sh.holds && sh.rank === 2, `rank=${sh.rank}`)
  const hd = huffmanLengths([4, 2, 1, 1])
  add('huffman.dyadic', hd.holds && hd.lengths.join() === '1,2,3,3' && hd.expectedLength.eq(q(7, 4)) && (hd.entropy as Q).eq(q(7, 4)), `L=${hd.expectedLength}`)
  const hn = huffmanLengths([45, 13, 12, 16, 9, 5])
  add('huffman.nonDyadic', hn.holds && hn.strictLower && hn.upperBound && hn.kraft.eq(1) && hn.expectedLength.eq(q(56, 25)), `L=${hn.expectedLength} lengths=${hn.lengths}`)
  let thrown = false
  try {
    dyadicEntropyBits([q(1, 3), q(2, 3)])
  } catch {
    thrown = true
  }
  add('dyadicEntropy.rejects', thrown, '1/3, 2/3')
  const rb = ransBijectionCheck([3, 3, 2], 8, 256)
  add('rans.bijection', rb.holds, `pairs=${rb.pairsChecked}`)
  const msg = [0, 1, 2, 2, 1, 0, 0, 1, 2, 1]
  const re = ransEncode(msg, [3, 3, 2], 8)
  const rd = ransDecode(re.state, msg.length, [3, 3, 2], 8)
  add('rans.roundTrip', rd.finalState === 1n && rd.symbols.join() === msg.join(), `state=${re.state}`)
  const longMsg = Array.from({ length: 200 }, (_, i) => (i * 7 + ((i * i) % 5)) % 3)
  const rs = ransStreamRoundTrip(longMsg, [5, 7, 4], 16)
  add('rans.stream', rs.holds && rs.bytes.length > 0, `bytes=${rs.bytes.length}`)
  const gw = greedySuboptimalWitness()
  add('viterbi.greedyCounterexample', gw.holds && gw.greedyProb.eq(q(1, 256)) && gw.optimalProb.eq(q(1, 16)), `${gw.greedy?.join('|')} vs ${gw.optimal?.join('|')}`)
  const d4 = dft4(vec([1, 2, 3, 4]))
  const expX = [gq(q(10)), gq(q(-2), q(2)), gq(q(-2)), gq(q(-2), q(-2))]
  add('dft4', d4.holds && d4.X.every((v, i) => geq(v, expX[i])), d4.X.map((v) => `${v.re}+${v.im}i`).join(','))
  const al = aliasFrequency(11, 8)
  add('alias', al.holds && al.alias === 3 && al.folded === 3 && aliasFrequency(3, 8).holds, `alias=${al.alias}`)
  const tm = tomographyNullSpace()
  add('tomography', tm.holds, `rank=${tm.rank} withDiagonal=${tm.rankWithDiagonal}`)
  const vg = vandermondeGrowth(4, 10)
  add('vandermonde', vg.holds, vg.rows.map((r) => `${r.n}:${r.equispaced.toNumber().toFixed(1)}/${r.chebyshev.toNumber().toFixed(1)}`).join(' '))
  const wg = winogradF23(vec([1, 2, 3, 4]), [Q.ONE, Q.HALF, q(-1)])
  add('winograd', wg.holds && veq(wg.y, [q(-1), q(-1, 2)]), wg.y.join(','))
  const A4 = mat([
    [1, 2, 0, -1],
    [3, 1, 2, 0],
    [0, -2, 1, 4],
    [5, 0, 1, 1],
  ])
  const B4 = mat([
    [2, 0, 1, 3],
    [1, -1, 0, 2],
    [4, 1, -3, 0],
    [0, 2, 1, 1],
  ])
  const st = strassenBlockCheck(A4, B4)
  add('strassen', st.holds && !st.blocksCommute, `muls=${st.multiplications} vs ${st.naiveMultiplications}`)
  const fa = farkasCertificate(mat([[1], [-1]]), vec([1, -2]), vec([1, 1]))
  const ff = feasibilityCheck(mat([[1], [-1]]), vec([2, -1]), [q(3, 2)])
  const fe = farkasExclusion(mat([[1], [-1]]), vec([2, -1]), [q(3, 2)], vec([1, 1]))
  add('farkas', fa.holds && fa.yTb.eq(-1) && ff.holds && fe.holds && fe.yTSlack.eq(1), `yTb=${fa.yTb}`)
  const lp = lpDualityCheck(vec([3, 2]), mat([[1, 1], [1, 3], [1, 0]]), vec([4, 6, 3]), vec([3, 1]), vec([2, 0, 1]))
  add('lpDuality', lp.holds && lp.primalObjective.eq(11), `obj=${lp.primalObjective}`)
  const kk = kktCheck(eye(2), vec([0, 0]), mat([[-1, -1]]), vec([-1]), [Q.HALF, Q.HALF], [Q.HALF])
  add('kkt', kk.holds && kk.objective.eq(q(1, 4)), `obj=${kk.objective}`)
  const tq = torqueBalance(vec([2, 3]), vec([-3, 2]))
  const lr = leverRule(q(1, 5), q(4, 5), q(2, 5))
  add('lever', tq.holds && lr.holds && lr.wA.eq(q(2, 3)) && lr.wB.eq(q(1, 3)), `wA=${lr.wA}`)
  const kc = konigCertificate([[0, 1], [0], [0]])
  add('konig', kc.holds && kc.matchingSize === 2, `size=${kc.matchingSize}`)
  const ta = tomeAttentionAnchor()
  add('tome', ta.holds, `before=${ta.before} plain=${ta.mergedPlain} prop=${ta.mergedProportional} work=${ta.workFraction}`)
  return out
}
