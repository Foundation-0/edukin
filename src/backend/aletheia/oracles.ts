/**
 * Three-class epistemic oracles (Aletheia oracle classes) + ProbeRegistry.
 *
 * - exact:    algebraic, rational, combinatorial, modular, conservation,
 *             invariance and duality certificates over Q and BigInt. Every
 *             exact claim must carry must-fail negative controls (tampered
 *             witnesses); a gate that accepts a tampered witness is refused.
 * - sampled:  seeded SplitMix64 experiments on disjoint train and held-out
 *             samples, compared against matched adversarial nulls, replayed
 *             on unseen seeds. Exact arithmetic on random samples is still
 *             sampled, never exact.
 * - anchor:   parity of a learner or model trajectory against a trusted
 *             reference stepper.
 *
 * Every report is plain JSON (strings, numbers, booleans, arrays).
 */

import type {
  AuditVerdictStatus,
  ComplexityTier,
  DomainLens,
  NullComparisonReport,
  NullModelKind,
  OracleClass,
  ProbeEvaluationResult,
  ProbeSpec,
  SteelmanDiagnosis,
} from '../types'
import {
  Q,
  type QLike,
  type QMat,
  type QVec,
  block,
  bmod,
  checkCongruenceCertificate,
  checkPositiveDefiniteCertificate,
  det,
  dot,
  identity,
  isSquare,
  matmul,
  matvec,
  meq,
  schurComplement,
  transpose,
  veq,
  type CongruenceCertificate,
  type LdlCertificate,
} from './rational'

// ---------------------------------------------------------------------------
// Shared report types
// ---------------------------------------------------------------------------

export type AletheiaOracleClass = 'exact' | 'sampled' | 'anchor'

/**
 * VERIFIED:  positive check passed and every control behaved.
 * FALSIFIED: the claim's own witness or signal failed.
 * NOT_SHOWN: partial coverage or zero hits on a partial run; never a pass.
 * REFUSED:   the gate itself is unfit (no controls, a control leaked, a no-op
 *            control, a float in an exact witness, too few null draws).
 */
export type OracleVerdict = 'VERIFIED' | 'FALSIFIED' | 'NOT_SHOWN' | 'REFUSED'

export interface ControlReport {
  total: number
  rejected: number
  /** Labels of tampered witnesses the check wrongly accepted. */
  leaked: string[]
}

export interface OracleReport {
  oracleClass: AletheiaOracleClass
  claimId: string
  statement: string
  verdict: OracleVerdict
  passed: boolean
  /** Machine-readable reason codes (empty on a clean VERIFIED). */
  reasons: string[]
  controls: ControlReport
  /** String-valued evidence (exact rationals are rendered as "p/q"). */
  evidence: Record<string, string>
  /** Seeds used (sampled class); empty otherwise. */
  seeds: string[]
}

export function toAuditVerdictStatus(verdict: OracleVerdict, reasons: readonly string[] = []): AuditVerdictStatus {
  if (verdict === 'VERIFIED') return 'VERIFIED'
  if (verdict === 'NOT_SHOWN') return 'NOT_SHOWN'
  if (reasons.some((r) => r.includes('UNMEASURABLE') || r.includes('DEFINITION'))) {
    return 'RETURN_TO_AUTHOR_FOR_DEFINITION'
  }
  if (verdict === 'REFUSED') return 'REFUSED'
  return 'FALSIFIED'
}

function report(
  oracleClass: AletheiaOracleClass,
  claimId: string,
  statement: string,
  verdict: OracleVerdict,
  reasons: string[],
  controls: ControlReport,
  evidence: Record<string, string> = {},
  seeds: string[] = [],
): OracleReport {
  return {
    oracleClass,
    claimId,
    statement,
    verdict,
    passed: verdict === 'VERIFIED',
    reasons,
    controls,
    evidence,
    seeds,
  }
}

/** Append-only audit log: failed and partial audits stay on record. */
export class AuditLog {
  private readonly entries: OracleReport[] = []
  record(r: OracleReport): OracleReport {
    this.entries.push(r)
    return r
  }
  all(): readonly OracleReport[] {
    return [...this.entries]
  }
  byVerdict(v: OracleVerdict): OracleReport[] {
    return this.entries.filter((e) => e.verdict === v)
  }
  toJSON(): OracleReport[] {
    return [...this.entries]
  }
}

// ---------------------------------------------------------------------------
// Exactness guards
// ---------------------------------------------------------------------------

/**
 * Deterministic canonical encoding used for no-op detection and hashing.
 * Q renders as "q:p/q", bigint as "n:..." and floats are tagged so that a
 * float can never collide with an exact value.
 */
export function canonicalEncode(v: unknown): string {
  if (v instanceof Q) return `q:${v.toString()}`
  if (typeof v === 'bigint') return `n:${v.toString()}`
  if (typeof v === 'number') return Number.isInteger(v) ? `i:${v}` : `f:${v}`
  if (typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'boolean' || v === null || v === undefined) return String(v)
  if (Array.isArray(v)) return `[${v.map(canonicalEncode).join(',')}]`
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    if ('numerator' in o && 'denominator' in o && typeof o.numerator === 'bigint' && typeof o.denominator === 'bigint') {
      return `q:${Q.frac(o.numerator, o.denominator).toString()}`
    }
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalEncode(o[k])}`)
      .join(',')}}`
  }
  return `?:${typeof v}`
}

/** Returns the paths of every non-integer or non-finite JS number inside v. */
export function findFloats(v: unknown, path = '$'): string[] {
  if (typeof v === 'number') return Number.isSafeInteger(v) ? [] : [path]
  if (v instanceof Q || typeof v !== 'object' || v === null) return []
  if (Array.isArray(v)) return v.flatMap((x, i) => findFloats(x, `${path}[${i}]`))
  return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => findFloats(x, `${path}.${k}`))
}

/** IEEE-754 neighbours of a rational: the exact doubles one ulp above and below its nearest double. */
export function ulpNeighbors(x: Q): [Q, Q] {
  const f = x.toNumber()
  const dv = new DataView(new ArrayBuffer(8))
  const step = (v: number, dir: 1 | -1): number => {
    if (v === 0) return dir * Number.MIN_VALUE
    dv.setFloat64(0, v)
    let bits = dv.getBigUint64(0)
    bits = (v > 0) === (dir > 0) ? bits + 1n : bits - 1n
    dv.setBigUint64(0, bits)
    return dv.getFloat64(0)
  }
  return [Q.fromFloatExact(step(f, -1)), Q.fromFloatExact(step(f, 1))]
}

/** Single-entry tampers of a rational scalar: +-1/(den+1) and 1-ulp neighbours. */
export function tamperScalar(x: Q, label = 'x'): NegativeControl<Q>[] {
  const eps = Q.frac(1n, x.den + 1n)
  const [lo, hi] = ulpNeighbors(x)
  const candidates: [string, Q][] = [
    [`${label}+eps`, x.add(eps)],
    [`${label}-eps`, x.sub(eps)],
    [`${label}-ulp`, lo],
    [`${label}+ulp`, hi],
  ]
  return dedupeControls(candidates.filter(([, y]) => !y.eq(x)).map(([l, y]) => ({ label: l, witness: y })))
}

/** Single-entry tampers of a rational vector: +-1/(den+1) and the ulp neighbours. */
export function tamperVector(v: QVec, label = 'v'): NegativeControl<Q[]>[] {
  const out: NegativeControl<Q[]>[] = []
  v.forEach((x, i) => {
    tamperScalar(x, `${label}[${i}]`).forEach((c) => {
      const w = [...v]
      w[i] = c.witness
      out.push({ label: c.label, witness: w })
    })
  })
  return dedupeControls(out)
}

/** Single-entry tampers of a rational matrix. */
export function tamperMatrix(m: QMat, label = 'M'): NegativeControl<Q[][]>[] {
  const out: NegativeControl<Q[][]>[] = []
  m.forEach((row, i) =>
    tamperVector(row, `${label}[${i}]`).forEach((c) => {
      const w = m.map((r) => [...r])
      w[i] = c.witness
      out.push({ label: c.label, witness: w })
    }),
  )
  return out
}

function dedupeControls<W>(cs: NegativeControl<W>[]): NegativeControl<W>[] {
  const seen = new Set<string>()
  return cs.filter((c) => {
    const k = c.label.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

// ---------------------------------------------------------------------------
// Exact oracle
// ---------------------------------------------------------------------------

export interface NegativeControl<W> {
  /** Unique (case-insensitive) label of the tamper. */
  label: string
  /** Tampered witness that the check MUST reject. */
  witness: W
}

export interface ExactClaim<W> {
  id: string
  statement: string
  witness: W
  /** Exact recomputation from the witness bytes (R7). Throwing counts as rejection. */
  check: (w: W) => boolean
  /** Mandatory must-fail controls, given directly or derived from the witness. */
  negativeControls: readonly NegativeControl<W>[] | ((w: W) => readonly NegativeControl<W>[])
  /** Extra evidence to attach (string-valued). */
  evidence?: Record<string, string>
}

function safeCheck<W>(check: (w: W) => boolean, w: W): boolean {
  try {
    return check(w) === true
  } catch {
    return false
  }
}

export class ExactOracle {
  constructor(readonly log: AuditLog = new AuditLog()) {}

  verify<W>(claim: ExactClaim<W>): OracleReport {
    return this.log.record(verifyExactClaim(claim))
  }
}

/** Verify an exact claim with its must-fail controls. */
export function verifyExactClaim<W>(claim: ExactClaim<W>): OracleReport {
  const reasons: string[] = []
  const floats = findFloats(claim.witness)
  const controls =
    typeof claim.negativeControls === 'function' ? claim.negativeControls(claim.witness) : claim.negativeControls
  const empty: ControlReport = { total: controls.length, rejected: 0, leaked: [] }
  if (floats.length) {
    return report('exact', claim.id, claim.statement, 'REFUSED', ['EXACT_FLOAT_REJECTED', ...floats], empty)
  }
  if (controls.length === 0) {
    return report('exact', claim.id, claim.statement, 'REFUSED', ['R3_NO_NEGATIVE_CONTROLS'], empty)
  }
  const labels = new Set<string>()
  const witnessKey = canonicalEncode(claim.witness)
  for (const c of controls) {
    const low = c.label.toLowerCase()
    if (labels.has(low)) reasons.push(`R3_DUPLICATE_LABEL:${c.label}`)
    labels.add(low)
    if (canonicalEncode(c.witness) === witnessKey) reasons.push(`R3_NOOP_CONTROL:${c.label}`)
  }
  if (reasons.length) return report('exact', claim.id, claim.statement, 'REFUSED', reasons, empty)

  const positive = safeCheck(claim.check, claim.witness)
  const leaked = controls.filter((c) => safeCheck(claim.check, c.witness)).map((c) => c.label)
  const ctl: ControlReport = { total: controls.length, rejected: controls.length - leaked.length, leaked }
  const evidence = {
    ...(claim.evidence ?? {}),
    witness: witnessKey.length > 400 ? `${witnessKey.slice(0, 400)}...` : witnessKey,
  }
  if (!positive) return report('exact', claim.id, claim.statement, 'FALSIFIED', ['WITNESS_REJECTED'], ctl, evidence)
  if (leaked.length) return report('exact', claim.id, claim.statement, 'REFUSED', ['R3_CONTROL_LEAKED'], ctl, evidence)
  return report('exact', claim.id, claim.statement, 'VERIFIED', [], ctl, evidence)
}

export interface TwoDirectionR3Result {
  passed: boolean
  baselineOk: boolean
  dir1Total: number
  dir1Failures: string[]
  dir2Total: number
  dir2Failures: string[]
  refusals: string[]
}

/**
 * Two-direction R3: accepted inputs must be rejected once a checked value is
 * re-spelled; rejected inputs must stay rejected under any re-spelling.
 */
export function certifyTwoDirectionR3<W>(
  gate: (w: W) => boolean,
  accepted: W,
  rejected: W,
  acceptedRespellings: readonly NegativeControl<W>[],
  rejectedRespellings: readonly NegativeControl<W>[],
): TwoDirectionR3Result {
  const refusals: string[] = []
  if (!acceptedRespellings.length) refusals.push('R3_EMPTY_DIR1_CASES')
  if (!rejectedRespellings.length) refusals.push('R3_EMPTY_DIR2_CASES')
  const baselineOk = safeCheck(gate, accepted) && !safeCheck(gate, rejected)
  if (!baselineOk) refusals.push('R3_BASELINE_FAILED')
  const seen = new Set<string>()
  const noop = (c: NegativeControl<W>, base: W): void => {
    const low = c.label.toLowerCase()
    if (seen.has(low)) refusals.push(`R3_DUPLICATE_LABEL:${c.label}`)
    seen.add(low)
    if (canonicalEncode(c.witness) === canonicalEncode(base)) refusals.push(`R3_NOOP_CASE:${c.label}`)
  }
  acceptedRespellings.forEach((c) => noop(c, accepted))
  rejectedRespellings.forEach((c) => noop(c, rejected))
  const dir1Failures = acceptedRespellings.filter((c) => safeCheck(gate, c.witness)).map((c) => c.label)
  const dir2Failures = rejectedRespellings.filter((c) => safeCheck(gate, c.witness)).map((c) => c.label)
  return {
    passed: refusals.length === 0 && dir1Failures.length === 0 && dir2Failures.length === 0,
    baselineOk,
    dir1Total: acceptedRespellings.length,
    dir1Failures,
    dir2Total: rejectedRespellings.length,
    dir2Failures,
    refusals,
  }
}

/** A sampled gate-integrity run with zero hits on partial coverage is NOT_SHOWN, never PASS. */
export function evaluateSampledIntegrity(
  tested: number,
  total: number,
  hits: number,
): { verdict: 'PASS' | 'FAIL' | 'NOT_SHOWN'; coverage: string; summary: string } {
  if (!Number.isSafeInteger(total) || total <= 0) throw new RangeError('SAMPLED_INVALID_TOTAL')
  if (!Number.isSafeInteger(tested) || tested < 0 || tested > total) throw new RangeError('SAMPLED_INVALID_TESTED')
  if (!Number.isSafeInteger(hits) || hits < 0 || hits > tested) throw new RangeError('SAMPLED_INVALID_HITS')
  const verdict = hits > 0 ? 'FAIL' : tested < total ? 'NOT_SHOWN' : 'PASS'
  return { verdict, coverage: Q.frac(BigInt(tested), BigInt(total)).toString(), summary: `${tested} of ${total} run` }
}

// ----- Built-in exact certificate checkers (pure recomputation) -----------

export function checkInverseCertificate(a: QMat, aInv: QMat): boolean {
  if (!isSquare(a) || !isSquare(aInv) || a.length !== aInv.length) return false
  const n = a.length
  return meq(matmul(a, aInv), identity(n)) && meq(matmul(aInv, a), identity(n))
}

export function checkSolveCertificate(a: QMat, x: QVec, b: QVec): boolean {
  if (a.length !== b.length || (a.length && a[0].length !== x.length)) return false
  return veq(matvec(a, x), b)
}

/**
 * Schur certificate: S = D - C A^{-1} B for the leading k-block, checked two
 * independent ways (direct recomputation and det M = det A * det S).
 */
export function checkSchurCertificate(m: QMat, k: number, s: QMat): boolean {
  try {
    if (!meq(schurComplement(m, k), s)) return false
    return det(m).eq(det(block(m, 0, k, 0, k)).mul(det(s)))
  } catch {
    return false
  }
}

export function checkInertiaCertificate(m: QMat, cert: CongruenceCertificate): boolean {
  try {
    return checkCongruenceCertificate(m, cert)
  } catch {
    return false
  }
}

export function checkPdCertificate(m: QMat, cert: LdlCertificate): boolean {
  try {
    return checkPositiveDefiniteCertificate(m, cert)
  } catch {
    return false
  }
}

/**
 * Farkas infeasibility certificates.
 * - 'equality':   {x >= 0 : A x = b} is empty iff some y has A^T y >= 0 and b.y < 0.
 * - 'inequality': {x : A x <= b} is empty iff some y >= 0 has A^T y = 0 and b.y < 0.
 */
export function checkFarkasCertificate(form: 'equality' | 'inequality', a: QMat, b: QVec, y: QVec): boolean {
  if (a.length !== b.length || y.length !== b.length) return false
  const aty = matvec(transpose(a), y)
  if (dot(b, y).sign() >= 0) return false
  if (form === 'equality') return aty.every((v) => v.sign() >= 0)
  return y.every((v) => v.sign() >= 0) && aty.every((v) => v.isZero())
}

export interface LpProblem {
  /** maximise c.x subject to A x <= b, x >= 0. */
  a: QMat
  b: QVec
  c: QVec
}

/**
 * LP strong-duality optimality certificate: x primal feasible, y dual
 * feasible (A^T y >= c, y >= 0) and c.x = b.y. Returns the duality gap
 * b.y - c.x (always >= 0 for feasible pairs by weak duality) or null when
 * either point is infeasible.
 */
export function lpDualityGap(lp: LpProblem, x: QVec, y: QVec): Q | null {
  const { a, b, c } = lp
  if (x.length !== c.length || y.length !== b.length) return null
  if (!x.every((v) => v.sign() >= 0) || !y.every((v) => v.sign() >= 0)) return null
  const ax = matvec(a, x)
  if (!ax.every((v, i) => v.le(b[i]))) return null
  const aty = matvec(transpose(a), y)
  if (!aty.every((v, i) => v.ge(c[i]))) return null
  return dot(b, y).sub(dot(c, x))
}

export function checkLpOptimalityCertificate(lp: LpProblem, x: QVec, y: QVec): boolean {
  const gap = lpDualityGap(lp, x, y)
  return gap !== null && gap.isZero()
}

/** Conservation: invariant(step^t(s)) == invariant(s) for every listed state and t <= steps. */
export function checkConservation<S>(
  step: (s: S) => S,
  invariant: (s: S) => Q,
  states: readonly S[],
  steps: number,
): { ok: boolean; witness?: { stateIndex: number; t: number; before: string; after: string } } {
  for (let i = 0; i < states.length; i++) {
    let s = states[i]
    const base = invariant(s)
    for (let t = 1; t <= steps; t++) {
      s = step(s)
      const v = invariant(s)
      if (!v.eq(base)) {
        return { ok: false, witness: { stateIndex: i, t, before: base.toString(), after: v.toString() } }
      }
    }
  }
  return { ok: true }
}

/** Invariance: f(g(x)) == f(x) for each action g and state x. */
export function checkInvariance<X, V>(
  f: (x: X) => V,
  actions: readonly ((x: X) => X)[],
  xs: readonly X[],
  eq: (a: V, b: V) => boolean = (a, b) => canonicalEncode(a) === canonicalEncode(b),
): boolean {
  return xs.every((x) => actions.every((g) => eq(f(g(x)), f(x))))
}

/** Exhaustive modular bijection check on Z_m: finv(f(x)) == x and f is onto. */
export function checkModularBijection(
  m: bigint,
  f: (x: bigint) => bigint,
  finv: (y: bigint) => bigint,
  limit = 1n << 16n,
): boolean {
  if (m <= 0n || m > limit) return false
  const seen = new Set<bigint>()
  for (let x = 0n; x < m; x++) {
    const y = bmod(f(x), m)
    if (seen.has(y)) return false
    seen.add(y)
    if (bmod(finv(y), m) !== x) return false
  }
  return seen.size === Number(m)
}

/** Integer identity lhs(n) == rhs(n) on every listed n. */
export function checkIntegerIdentity(
  lhs: (n: bigint) => bigint,
  rhs: (n: bigint) => bigint,
  ns: readonly bigint[],
): boolean {
  return ns.length > 0 && ns.every((n) => lhs(n) === rhs(n))
}

// ---------------------------------------------------------------------------
// Sampled oracle
// ---------------------------------------------------------------------------

const MASK64 = (1n << 64n) - 1n

/** FNV-1a 64-bit hash, used to turn string seeds into SplitMix64 states. */
export function fnv1a64(s: string): bigint {
  let h = 0xcbf29ce484222325n
  for (const ch of new TextEncoder().encode(s)) {
    h ^= BigInt(ch)
    h = (h * 0x100000001b3n) & MASK64
  }
  return h
}

export type Seed = bigint | number | string

export function seedToState(seed: Seed): bigint {
  if (typeof seed === 'bigint') return seed & MASK64
  if (typeof seed === 'number') {
    if (!Number.isSafeInteger(seed)) throw new TypeError('SEED_NOT_INTEGER')
    return BigInt(seed) & MASK64
  }
  return fnv1a64(seed)
}

/** SplitMix64 (Steele, Lea, Flood 2014), exact 64-bit arithmetic in BigInt. */
export class SplitMix64 {
  private state: bigint
  readonly seed: string

  constructor(seed: Seed) {
    this.state = seedToState(seed)
    this.seed = String(seed)
  }

  nextU64(): bigint {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & MASK64
    let z = this.state
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK64
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK64
    return z ^ (z >> 31n)
  }

  /** Uniform double in [0, 1) from the top 53 bits. */
  nextFloat(): number {
    return Number(this.nextU64() >> 11n) / 2 ** 53
  }

  /** Exact uniform rational k / 2^53 in [0, 1). */
  nextDyadic(): Q {
    return Q.frac(this.nextU64() >> 11n, 1n << 53n)
  }

  /** Unbiased integer in [0, n) by rejection sampling. */
  nextInt(n: number): number {
    if (!Number.isSafeInteger(n) || n <= 0) throw new RangeError('NEXTINT_BAD_BOUND')
    const bn = BigInt(n)
    const limit = (1n << 64n) - ((1n << 64n) % bn)
    for (;;) {
      const r = this.nextU64()
      if (r < limit) return Number(r % bn)
    }
  }

  /** Standard normal via Box-Muller. */
  nextNormal(): number {
    let u = this.nextFloat()
    while (u === 0) u = this.nextFloat()
    const v = this.nextFloat()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  nextSign(): 1 | -1 {
    return this.nextU64() & 1n ? 1 : -1
  }

  /** Independent child stream keyed by a label. */
  fork(label: string): SplitMix64 {
    return new SplitMix64((this.nextU64() ^ fnv1a64(label)) & MASK64)
  }

  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs]
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}

export interface DisjointSplit<T> {
  train: T[]
  heldOut: T[]
  trainIndices: number[]
  heldOutIndices: number[]
}

/** Seeded sample-disjoint split. heldOutFraction is exact, e.g. "1/3". */
export function splitTrainHeldOut<T>(xs: readonly T[], heldOutFraction: QLike, rng: SplitMix64): DisjointSplit<T> {
  const f = Q.of(heldOutFraction)
  if (f.sign() <= 0 || f.ge(1)) throw new RangeError('SPLIT_FRACTION_OUT_OF_RANGE')
  if (xs.length < 2) throw new RangeError('SPLIT_TOO_FEW_SAMPLES')
  const order = rng.shuffle(xs.map((_, i) => i))
  const nHeld = Math.max(1, Math.min(xs.length - 1, Number(f.mul(xs.length).floor())))
  const heldOutIndices = order.slice(0, nHeld).sort((a, b) => a - b)
  const trainIndices = order.slice(nHeld).sort((a, b) => a - b)
  const heldSet = new Set(heldOutIndices)
  if (trainIndices.some((i) => heldSet.has(i))) throw new Error('SPLIT_NOT_DISJOINT')
  return {
    train: trainIndices.map((i) => xs[i]),
    heldOut: heldOutIndices.map((i) => xs[i]),
    trainIndices,
    heldOutIndices,
  }
}

export type NullKind = NullModelKind

export interface NullGenerator<T> {
  label: string
  kind: NullModelKind
  /** Build one matched surrogate of the held-out set. */
  surrogate: (heldOut: readonly T[], rng: SplitMix64) => T[]
}

/** Permutation null: shuffle one coordinate across samples to break its coupling. */
export function permutationNull<T, V>(label: string, get: (t: T) => V, set: (t: T, v: V) => T): NullGenerator<T> {
  return {
    label,
    kind: 'permutation',
    surrogate: (held, rng) => {
      const vs = rng.shuffle(held.map(get))
      return held.map((t, i) => set(t, vs[i]))
    },
  }
}

/** Uncoupled-twin null: the same system resampled with its coupling switched off. */
export function uncoupledTwinNull<T>(
  label: string,
  sampleUncoupled: (rng: SplitMix64, n: number) => T[],
): NullGenerator<T> {
  return { label, kind: 'uncoupled_twin', surrogate: (held, rng) => sampleUncoupled(rng, held.length) }
}

/** Sign-flip null for paired numeric differences (phase_sign_randomized). */
export function signFlipNull<T>(label: string, flip: (t: T) => T): NullGenerator<T> {
  return {
    label,
    kind: 'phase_sign_randomized',
    surrogate: (held, rng) => held.map((t) => (rng.nextSign() < 0 ? flip(t) : t)),
  }
}

function realDft(series: readonly number[]): { re: number[]; im: number[] } {
  const n = series.length
  const re: number[] = []
  const im: number[] = []
  for (let k = 0; k < n; k++) {
    let sr = 0
    let si = 0
    for (let t = 0; t < n; t++) {
      const a = (-2 * Math.PI * k * t) / n
      sr += series[t] * Math.cos(a)
      si += series[t] * Math.sin(a)
    }
    re.push(sr)
    im.push(si)
  }
  return { re, im }
}

function realIdft(re: readonly number[], im: readonly number[]): number[] {
  const n = re.length
  const out: number[] = []
  for (let t = 0; t < n; t++) {
    let s = 0
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k * t) / n
      s += re[k] * Math.cos(a) - im[k] * Math.sin(a)
    }
    out.push(s / n)
  }
  return out
}

/**
 * Phase-randomised surrogate of a real series: same DFT amplitude spectrum,
 * uniformly random phases (Hermitian symmetry kept so the result is real).
 */
export function phaseRandomizedSurrogate(series: readonly number[], rng: SplitMix64): number[] {
  const n = series.length
  if (n <= 2) return [...series]
  const { re, im } = realDft(series)
  for (let k = 1; k < Math.ceil(n / 2); k++) {
    const amp = Math.hypot(re[k], im[k])
    const ph = 2 * Math.PI * rng.nextFloat()
    re[k] = amp * Math.cos(ph)
    im[k] = amp * Math.sin(ph)
    re[n - k] = re[k]
    im[n - k] = -im[k]
  }
  if (n % 2 === 0) {
    re[n / 2] *= rng.nextSign()
    im[n / 2] = 0
  }
  return realIdft(re, im)
}

export function phaseRandomizedNull<T>(
  label: string,
  toSeries: (held: readonly T[]) => number[],
  fromSeries: (s: number[], held: readonly T[]) => T[],
): NullGenerator<T> {
  return {
    label,
    kind: 'phase_sign_randomized',
    surrogate: (held, rng) => fromSeries(phaseRandomizedSurrogate(toSeries(held), rng), held),
  }
}

/**
 * Schreiber & Schmitz (1996) Iterative Amplitude Adjusted Fourier Transform
 * surrogate: matches both the exact empirical distribution and the power spectrum.
 */
export function iaaftSurrogate(series: readonly number[], rng: SplitMix64, iterations = 15): number[] {
  const n = series.length
  if (n <= 2) return [...series]
  const sorted = [...series].sort((a, b) => a - b)
  const targetDft = realDft(series)
  const targetAmp = targetDft.re.map((r, k) => Math.hypot(r, targetDft.im[k]))
  let cur = rng.shuffle(series)
  for (let it = 0; it < iterations; it++) {
    const { re, im } = realDft(cur)
    for (let k = 0; k < n; k++) {
      const mag = Math.hypot(re[k], im[k])
      if (mag === 0) {
        re[k] = targetAmp[k]
        im[k] = 0
      } else {
        const scale = targetAmp[k] / mag
        re[k] *= scale
        im[k] *= scale
      }
    }
    const specMatched = realIdft(re, im)
    const ranks = specMatched.map((_, i) => i).sort((i, j) => specMatched[i] - specMatched[j])
    const next = new Array<number>(n)
    ranks.forEach((idx, rank) => {
      next[idx] = sorted[rank]
    })
    cur = next
  }
  return cur
}

export function iaaftNull<T>(
  label: string,
  toSeries: (held: readonly T[]) => number[],
  fromSeries: (s: number[], held: readonly T[]) => T[],
  iterations = 15,
): NullGenerator<T> {
  return {
    label,
    kind: 'iaaft',
    surrogate: (held, rng) => fromSeries(iaaftSurrogate(toSeries(held), rng, iterations), held),
  }
}

/** Unchanged-baseline null (Aletheia 5-gate ratchet baseline rejection control). */
export function unchangedBaselineNull<T>(label: string, projectToBaseline: (t: T, rng: SplitMix64) => T): NullGenerator<T> {
  return {
    label,
    kind: 'unchanged_baseline',
    surrogate: (held, rng) => held.map((t) => projectToBaseline(t, rng)),
  }
}

export interface SampledClaim<T, M = unknown> {
  id: string
  statement: string
  /** Primary seed first, then unseen replay seeds. At least two seeds are required. */
  seeds: readonly Seed[]
  /** Draw n samples of the real system. */
  sample: (rng: SplitMix64, n: number) => T[]
  sampleSize: number
  /** Exact held-out fraction, e.g. "1/3". */
  heldOutFraction: QLike
  /** Fit on the training split only. */
  fit: (train: readonly T[], rng: SplitMix64) => M
  /** Signal statistic on a held-out set (larger means more signal). */
  statistic: (heldOut: readonly T[], model: M) => number
  nulls: readonly NullGenerator<T>[]
  nullDraws: number
  /** Exact significance level, e.g. "1/20". */
  alpha: QLike
  /** Required margin of observed statistic over the null mean. */
  minMargin: number
}

export interface SampledSeedResult {
  seed: string
  observed: number
  trainSize: number
  heldOutSize: number
  nulls: {
    label: string
    kind: NullModelKind
    pValue: string
    nullMean: number
    margin: number
    beaten: boolean
  }[]
  passed: boolean
}

export class SampledOracle {
  constructor(readonly log: AuditLog = new AuditLog()) {}

  verify<T, M>(claim: SampledClaim<T, M>): OracleReport & { runs: SampledSeedResult[] } {
    const r = verifySampledClaim(claim)
    this.log.record(r)
    return r
  }
}

/** Empirical p-value (1 + #{null >= observed}) / (1 + draws), exact. */
export function empiricalPValue(observed: number, nullStats: readonly number[]): Q {
  const ge = nullStats.filter((s) => s >= observed).length
  return Q.frac(BigInt(1 + ge), BigInt(1 + nullStats.length))
}

export function verifySampledClaim<T, M>(claim: SampledClaim<T, M>): OracleReport & { runs: SampledSeedResult[] } {
  const alpha = Q.of(claim.alpha)
  const reasons: string[] = []
  const noControls: ControlReport = { total: 0, rejected: 0, leaked: [] }
  const seeds = claim.seeds.map(String)
  if (claim.seeds.length < 2) reasons.push('SAMPLED_NEEDS_UNSEEN_REPLAY_SEED')
  if (new Set(seeds).size !== seeds.length) reasons.push('SAMPLED_DUPLICATE_SEED')
  if (claim.nulls.length === 0) reasons.push('SAMPLED_NO_MATCHED_NULL')
  if (alpha.sign() <= 0 || alpha.ge(1)) reasons.push('SAMPLED_ALPHA_OUT_OF_RANGE')
  else if (Q.frac(1n, BigInt(claim.nullDraws + 1)).gt(alpha)) reasons.push('G1_INSUFFICIENT_NULL_RESOLUTION')
  if (!Number.isSafeInteger(claim.nullDraws) || claim.nullDraws < 10) reasons.push('G1_TOO_FEW_NULL_DRAWS')
  if (reasons.length) {
    return { ...report('sampled', claim.id, claim.statement, 'REFUSED', reasons, noControls, {}, seeds), runs: [] }
  }

  const runs: SampledSeedResult[] = claim.seeds.map((seed) => {
    const rng = new SplitMix64(seed)
    const data = claim.sample(rng.fork('sample'), claim.sampleSize)
    const split = splitTrainHeldOut(data, claim.heldOutFraction, rng.fork('split'))
    const model = claim.fit(split.train, rng.fork('fit'))
    const observed = claim.statistic(split.heldOut, model)
    const nullRng = rng.fork('nulls')
    const nulls = claim.nulls.map((g) => {
      const stats: number[] = []
      for (let d = 0; d < claim.nullDraws; d++) stats.push(claim.statistic(g.surrogate(split.heldOut, nullRng), model))
      const p = empiricalPValue(observed, stats)
      const nullMean = stats.reduce((a, b) => a + b, 0) / stats.length
      const margin = observed - nullMean
      return {
        label: g.label,
        kind: g.kind,
        pValue: p.toString(),
        nullMean,
        margin,
        beaten: p.le(alpha) && margin >= claim.minMargin && Number.isFinite(observed),
      }
    })
    return {
      seed: String(seed),
      observed,
      trainSize: split.train.length,
      heldOutSize: split.heldOut.length,
      nulls,
      passed: nulls.every((n) => n.beaten),
    }
  })
  const failing = runs.filter((r) => !r.passed)
  const evidence: Record<string, string> = {
    alpha: alpha.toString(),
    nullDraws: String(claim.nullDraws),
    nullKinds: [...new Set(claim.nulls.map((n) => n.kind))].join(','),
  }
  runs.forEach((r) => {
    evidence[`observed@${r.seed}`] = String(r.observed)
    r.nulls.forEach((n) => (evidence[`p@${r.seed}:${n.label}`] = n.pValue))
  })
  if (failing.length === 0) {
    return { ...report('sampled', claim.id, claim.statement, 'VERIFIED', [], noControls, evidence, seeds), runs }
  }
  const primaryFailed = !runs[0].passed
  return {
    ...report(
      'sampled',
      claim.id,
      claim.statement,
      primaryFailed ? 'FALSIFIED' : 'NOT_SHOWN',
      failing.map((r) => (r === runs[0] ? `NULL_NOT_BEATEN@${r.seed}` : `REPLAY_FAILED@${r.seed}`)),
      noControls,
      evidence,
      seeds,
    ),
    runs,
  }
}

/** Summarise a SampledSeedResult into the shared NullComparisonReport contract. */
export function toNullComparisonReport(run: SampledSeedResult, nullDraws: number): NullComparisonReport | undefined {
  if (!run.nulls.length) return undefined
  const worst = run.nulls.reduce((w, cur) => (cur.margin < w.margin ? cur : w), run.nulls[0])
  return {
    seed: run.seed,
    nullKind: worst.kind,
    nullDraws,
    observedStatistic: run.observed,
    nullMean: worst.nullMean,
    marginOverNull: worst.margin,
    beatNull: run.passed,
  }
}

// ----- Calibration and proper scoring (sampled-class statistics) ----------

export function brierScore(probs: readonly number[], labels: readonly (0 | 1)[]): number {
  if (probs.length !== labels.length || probs.length === 0) throw new RangeError('BRIER_LENGTH')
  return probs.reduce((s, p, i) => s + (p - labels[i]) ** 2, 0) / probs.length
}

export function logLoss(probs: readonly number[], labels: readonly (0 | 1)[], eps = 2 ** -52): number {
  if (probs.length !== labels.length || probs.length === 0) throw new RangeError('LOGLOSS_LENGTH')
  return (
    -probs.reduce((s, p, i) => {
      const c = Math.min(1 - eps, Math.max(eps, p))
      return s + (labels[i] ? Math.log(c) : Math.log(1 - c))
    }, 0) / probs.length
  )
}

/** Expected calibration error with equal-width bins; divides by the full count (CS-10). */
export function expectedCalibrationError(probs: readonly number[], labels: readonly (0 | 1)[], bins = 10): number {
  if (probs.length !== labels.length || probs.length === 0) throw new RangeError('ECE_LENGTH')
  const sumP = new Array<number>(bins).fill(0)
  const sumY = new Array<number>(bins).fill(0)
  const cnt = new Array<number>(bins).fill(0)
  probs.forEach((p, i) => {
    const b = Math.min(bins - 1, Math.max(0, Math.floor(p * bins)))
    sumP[b] += p
    sumY[b] += labels[i]
    cnt[b]++
  })
  let e = 0
  for (let b = 0; b < bins; b++) if (cnt[b]) e += Math.abs(sumP[b] - sumY[b])
  return e / probs.length
}

/** Exact Brier score over Q for exact probabilities. */
export function brierScoreExact(probs: readonly Q[], labels: readonly (0 | 1)[]): Q {
  if (probs.length !== labels.length || probs.length === 0) throw new RangeError('BRIER_LENGTH')
  return Q.sum(probs.map((p, i) => p.sub(labels[i]).pow(2))).div(probs.length)
}

// ---------------------------------------------------------------------------
// Anchor oracle
// ---------------------------------------------------------------------------

export interface AnchorClaim<S> {
  id: string
  statement: string
  initial: S
  steps: number
  /** Trusted reference stepper, run untouched. */
  reference: (s: S, t: number) => S
  /** Learner or model: a predicted trajectory (length >= steps + 1, index 0 = initial) or a stepper. */
  predicted: readonly S[] | ((s: S, t: number) => S)
  /** Distance between states: Q for exact anchors, number for numeric anchors. */
  distance: (a: S, b: S) => Q | number
  /** Maximum allowed deviation; 0 means exact parity. */
  tolerance: Q | number
}

export interface AnchorReport extends OracleReport {
  maxDeviation: string
  firstDivergenceStep: number | null
  stepsCompared: number
}

export class AnchorOracle {
  constructor(readonly log: AuditLog = new AuditLog()) {}

  verify<S>(claim: AnchorClaim<S>): AnchorReport {
    const r = verifyAnchorClaim(claim)
    this.log.record(r)
    return r
  }
}

function cmpDev(d: Q | number, tol: Q | number): number {
  if (d instanceof Q && tol instanceof Q) return d.cmp(tol)
  const dn = d instanceof Q ? d.toNumber() : d
  const tn = tol instanceof Q ? tol.toNumber() : tol
  if (Number.isNaN(dn)) return 1
  return dn < tn ? -1 : dn > tn ? 1 : 0
}

export function verifyAnchorClaim<S>(claim: AnchorClaim<S>): AnchorReport {
  const noControls: ControlReport = { total: 0, rejected: 0, leaked: [] }
  const reasons: string[] = []
  if (!Number.isSafeInteger(claim.steps) || claim.steps <= 0) reasons.push('ANCHOR_BAD_STEPS')
  if (Array.isArray(claim.predicted) && claim.predicted.length < claim.steps + 1) reasons.push('ANCHOR_SHORT_PREDICTION')
  if (reasons.length) {
    return {
      ...report('anchor', claim.id, claim.statement, 'REFUSED', reasons, noControls),
      maxDeviation: 'NaN',
      firstDivergenceStep: null,
      stepsCompared: 0,
    }
  }
  let ref = claim.initial
  let pred = claim.initial
  let maxDev: Q | number = claim.tolerance instanceof Q ? Q.ZERO : 0
  let first: number | null = null
  const predArr = Array.isArray(claim.predicted) ? (claim.predicted as readonly S[]) : null
  const predStep = Array.isArray(claim.predicted) ? null : (claim.predicted as (s: S, t: number) => S)
  if (predArr) pred = predArr[0]
  for (let t = 0; t <= claim.steps; t++) {
    if (t > 0) {
      ref = claim.reference(ref, t - 1)
      pred = predArr ? predArr[t] : predStep!(pred, t - 1)
    }
    const d = claim.distance(ref, pred)
    if (cmpDev(d, maxDev) > 0) maxDev = d
    if (first === null && cmpDev(d, claim.tolerance) > 0) first = t
  }
  const verdict: OracleVerdict = first === null ? 'VERIFIED' : 'FALSIFIED'
  return {
    ...report(
      'anchor',
      claim.id,
      claim.statement,
      verdict,
      first === null ? [] : [`ANCHOR_DIVERGED@t=${first}`],
      noControls,
      {
        tolerance: String(claim.tolerance),
        maxDeviation: String(maxDev),
      },
    ),
    maxDeviation: String(maxDev),
    firstDivergenceStep: first,
    stepsCompared: claim.steps + 1,
  }
}

/** Max-abs distance for exact rational state vectors. */
export function maxAbsQ(a: QVec, b: QVec): Q {
  if (a.length !== b.length) throw new RangeError('DISTANCE_LENGTH')
  return a.reduce((m, x, i) => Q.max(m, x.sub(b[i]).abs()), Q.ZERO)
}

/** Max-abs distance for numeric state vectors. */
export function maxAbs(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new RangeError('DISTANCE_LENGTH')
  return a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0)
}

// ---------------------------------------------------------------------------
// ProbeSpec builders & ProbeRegistry (shared registration helpers for spines)
// ---------------------------------------------------------------------------

export interface ExactProbeDefinition<TInput, TExpected = unknown> {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly expectedRegime?: string
  readonly sampleInput?: TInput
  readonly expectedCertificate?: TExpected
  readonly obstructionIds?: readonly string[]
  readonly tags?: readonly string[]
  /** Must-fail tampered inputs that check MUST reject (R3). */
  readonly mustFailControls: readonly TInput[]
  /** Exact pure-Q / BigInt verification predicate. */
  readonly check: (submission: TInput) => boolean
  /** Optional Law 2b Steelman diagnosis hook invoked when check(submission) fails. */
  readonly diagnose?: (submission: TInput) => SteelmanDiagnosis | undefined
  readonly passExplanation?: string
  readonly failExplanation?: string
}

export function defineExactProbe<TInput, TExpected = unknown>(
  def: ExactProbeDefinition<TInput, TExpected>,
): ProbeSpec<TInput, TExpected> {
  return {
    id: def.id,
    title: def.title,
    prompt: def.prompt,
    oracleClass: 'exact',
    targetNodeIds: def.targetNodeIds,
    lens: def.lens,
    complexityTier: def.complexityTier,
    expectedRegime: def.expectedRegime,
    mustFailControls: def.mustFailControls,
    obstructionIds: def.obstructionIds,
    sampleInput: def.sampleInput,
    expectedCertificate: def.expectedCertificate,
    tags: def.tags,
    evaluate: (submission: TInput): ProbeEvaluationResult => {
      const controls: NegativeControl<TInput>[] = def.mustFailControls.map((w, i) => ({
        label: `control_${i}`,
        witness: w,
      }))
      const floats = findFloats(submission)
      if (floats.length > 0) {
        return {
          probeId: def.id,
          oracleClass: 'exact',
          passed: false,
          verdict: 'FALSIFIED',
          score: 0,
          lens: def.lens,
          exactResidualZero: false,
          negativeControlsRejected: controls.every((c) => !safeCheck(def.check, c.witness)),
          diagnosis: def.diagnose?.(submission),
          explanation: `Exact oracle rejected floating-point values at ${floats.join(', ')}; exact rational or integer witness required.`,
        }
      }
      if (controls.length === 0) {
        return {
          probeId: def.id,
          oracleClass: 'exact',
          passed: false,
          verdict: 'RETURN_TO_AUTHOR_FOR_DEFINITION',
          score: 0,
          lens: def.lens,
          exactResidualZero: false,
          negativeControlsRejected: false,
          explanation: 'Exact probe missing mandatory R3 must-fail negative controls.',
        }
      }
      const controlsRejected = controls.every((c) => !safeCheck(def.check, c.witness))
      const positive = safeCheck(def.check, submission)
      const passed = positive && controlsRejected
      return {
        probeId: def.id,
        oracleClass: 'exact',
        passed,
        verdict: passed ? 'VERIFIED' : 'FALSIFIED',
        score: passed ? 1 : 0,
        lens: def.lens,
        exactResidualZero: positive,
        negativeControlsRejected: controlsRejected,
        diagnosis: !positive ? def.diagnose?.(submission) : undefined,
        explanation: passed
          ? (def.passExplanation ?? 'Exact rational certificate verified with zero residual and all must-fail controls rejected.')
          : !controlsRejected
            ? 'Gate refused: check accepted at least one tampered negative control.'
            : (def.failExplanation ?? 'Exact certificate residual is non-zero.'),
      }
    },
  }
}

export interface SampledProbeDefinition<TInput, TSample, TModel = unknown> {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly expectedRegime?: string
  readonly seed: bigint | number
  readonly replaySeeds?: readonly Seed[]
  readonly sampleInput?: TInput
  readonly obstructionIds?: readonly string[]
  readonly tags?: readonly string[]
  readonly buildClaim: (submission: TInput) => Omit<SampledClaim<TSample, TModel>, 'id' | 'statement' | 'seeds'>
  readonly diagnose?: (submission: TInput, report: OracleReport & { runs: SampledSeedResult[] }) => SteelmanDiagnosis | undefined
}

export function defineSampledProbe<TInput, TSample, TModel = unknown>(
  def: SampledProbeDefinition<TInput, TSample, TModel>,
): ProbeSpec<TInput> {
  const replay = def.replaySeeds && def.replaySeeds.length > 0 ? def.replaySeeds : [BigInt(def.seed) ^ 0x5bf03635n]
  const seeds: Seed[] = [def.seed, ...replay]
  return {
    id: def.id,
    title: def.title,
    prompt: def.prompt,
    oracleClass: 'sampled',
    targetNodeIds: def.targetNodeIds,
    lens: def.lens,
    complexityTier: def.complexityTier,
    expectedRegime: def.expectedRegime,
    seed: def.seed,
    sampleInput: def.sampleInput,
    obstructionIds: def.obstructionIds,
    tags: def.tags,
    evaluate: (submission: TInput): ProbeEvaluationResult => {
      const claimSpec = def.buildClaim(submission)
      const res = verifySampledClaim({
        id: def.id,
        statement: def.title,
        seeds,
        ...claimSpec,
      })
      const primaryRun = res.runs[0]
      const nullComp = primaryRun ? toNullComparisonReport(primaryRun, claimSpec.nullDraws) : undefined
      return {
        probeId: def.id,
        oracleClass: 'sampled',
        passed: res.passed,
        verdict: toAuditVerdictStatus(res.verdict, res.reasons),
        score: res.passed ? 1 : 0,
        lens: def.lens,
        nullComparison: nullComp,
        coverage: { sitesRun: res.runs.filter((r) => r.passed).length, sitesTotal: seeds.length },
        diagnosis: !res.passed ? def.diagnose?.(submission, res) : undefined,
        explanation: res.passed
          ? `Sampled signal verified on held-out split across ${seeds.length} seeds against matched adversarial nulls.`
          : `Sampled check failed (${res.reasons.join(', ') || res.verdict}).`,
      }
    },
  }
}

export interface AnchorProbeDefinition<TInput, S> {
  readonly id: string
  readonly title: string
  readonly prompt: string
  readonly targetNodeIds: readonly string[]
  readonly lens: DomainLens
  readonly complexityTier: ComplexityTier
  readonly expectedRegime?: string
  readonly sampleInput?: TInput
  readonly obstructionIds?: readonly string[]
  readonly tags?: readonly string[]
  readonly buildAnchor: (submission: TInput) => Omit<AnchorClaim<S>, 'id' | 'statement'>
  readonly diagnose?: (submission: TInput, report: AnchorReport) => SteelmanDiagnosis | undefined
}

export function defineAnchorProbe<TInput, S>(def: AnchorProbeDefinition<TInput, S>): ProbeSpec<TInput> {
  return {
    id: def.id,
    title: def.title,
    prompt: def.prompt,
    oracleClass: 'anchor',
    targetNodeIds: def.targetNodeIds,
    lens: def.lens,
    complexityTier: def.complexityTier,
    expectedRegime: def.expectedRegime,
    sampleInput: def.sampleInput,
    obstructionIds: def.obstructionIds,
    tags: def.tags,
    evaluate: (submission: TInput): ProbeEvaluationResult => {
      const claimSpec = def.buildAnchor(submission)
      const res = verifyAnchorClaim({ id: def.id, statement: def.title, ...claimSpec })
      const exactZero = claimSpec.tolerance instanceof Q && claimSpec.tolerance.isZero() && res.passed
      return {
        probeId: def.id,
        oracleClass: 'anchor',
        passed: res.passed,
        verdict: toAuditVerdictStatus(res.verdict, res.reasons),
        score: res.passed ? 1 : 0,
        lens: def.lens,
        exactResidualZero: exactZero ? true : undefined,
        coverage: { sitesRun: res.stepsCompared, sitesTotal: claimSpec.steps + 1 },
        diagnosis: !res.passed ? def.diagnose?.(submission, res) : undefined,
        explanation: res.passed
          ? `Reference stepper parity held across ${res.stepsCompared} steps (max deviation ${res.maxDeviation}).`
          : `Diverged from reference stepper at step ${res.firstDivergenceStep} (max deviation ${res.maxDeviation}).`,
      }
    },
  }
}

/** Erase input/certificate variance so typed ProbeSpecs fit into GraphBundle.probes. */
export function eraseProbe<TInput, TExpected>(probe: ProbeSpec<TInput, TExpected>): ProbeSpec {
  return probe as unknown as ProbeSpec
}

/** Evaluate any ProbeSpec safely, throwing only when evaluate is absent. */
export function evaluateProbe<TInput>(probe: ProbeSpec<TInput, unknown>, submission: TInput): ProbeEvaluationResult {
  if (!probe.evaluate) {
    throw new Error(`PROBE_NOT_EXECUTABLE:${probe.id}`)
  }
  return probe.evaluate(submission)
}

export class ProbeRegistry {
  private readonly probes = new Map<string, ProbeSpec>()

  register<TInput, TExpected = unknown>(probe: ProbeSpec<TInput, TExpected>): ProbeSpec<TInput, TExpected> {
    if (!probe.id.trim()) throw new Error('PROBE_EMPTY_ID')
    if (this.probes.has(probe.id)) throw new Error(`PROBE_DUPLICATE_ID:${probe.id}`)
    if (probe.oracleClass === 'transfer') {
      if (!probe.isomorphismId) throw new Error(`TRANSFER_PROBE_MISSING_ISOMORPHISM:${probe.id}`)
      if (!probe.targetLens || probe.targetLens === probe.lens) {
        throw new Error(`TRANSFER_PROBE_REQUIRES_DISJOINT_LENS:${probe.id}`)
      }
    }
    if (probe.oracleClass === 'exact' && (!probe.mustFailControls || probe.mustFailControls.length === 0)) {
      throw new Error(`EXACT_PROBE_MISSING_MUST_FAIL_CONTROLS:${probe.id}`)
    }
    this.probes.set(probe.id, eraseProbe(probe))
    return probe
  }

  registerAll(probes: readonly ProbeSpec[]): void {
    for (const p of probes) this.register(p)
  }

  get(id: string): ProbeSpec | undefined {
    return this.probes.get(id)
  }

  has(id: string): boolean {
    return this.probes.has(id)
  }

  list(): ProbeSpec[] {
    return [...this.probes.values()]
  }

  byNode(nodeId: string): ProbeSpec[] {
    return this.list().filter((p) => p.targetNodeIds.includes(nodeId))
  }

  byLens(lens: DomainLens): ProbeSpec[] {
    return this.list().filter((p) => p.lens === lens || p.targetLens === lens)
  }

  byOracleClass(cls: OracleClass): ProbeSpec[] {
    return this.list().filter((p) => p.oracleClass === cls)
  }

  evaluate(probeId: string, submission: unknown): ProbeEvaluationResult {
    const p = this.probes.get(probeId)
    if (!p) throw new Error(`PROBE_NOT_FOUND:${probeId}`)
    return evaluateProbe(p, submission)
  }
}

export function createProbeRegistry(): ProbeRegistry {
  return new ProbeRegistry()
}

export const globalProbeRegistry = createProbeRegistry()
