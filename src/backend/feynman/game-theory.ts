/**
 * Game Theory Unified Cross-Disciplinary Spine & Strategic Gameplay Mechanics.
 *
 * Bridges intuitive Sunleaf Valley move anticipation, turn-taking, and fair
 * division continuously into:
 *   (a) Normal & extensive-form games, strict dominance, Prisoner's Dilemma,
 *       Stag Hunt (payoff vs risk dominance), Hawk-Dove, backward induction /
 *       subgame perfection, and exact BigRational mixed-strategy Nash equilibria
 *       (2x2 closed-form + general m x n support enumeration).
 *   (b) von Neumann zero-sum minimax theorem <-> Primal-Dual Linear Programming
 *       saddle-point duality & "Nature as Adversarial Opponent" stress-testing.
 *   (c) Maynard Smith Evolutionarily Stable Strategies (ESS via exact Sylvester
 *       inertia) & replicator dynamics <-> ML Multiplicative Weights / Entropic
 *       Mirror Descent on the simplex.
 *   (d) Rosenthal potential routing games (isomorphic to Kirchhoff minimum-power
 *       networks) & exact rational Braess's Paradox counterexample witness.
 *   (e) Exact BigRational Shapley Value attribution for Edumon multi-companion
 *       Fieldwork & ML features, Vickrey/VCG dominant-strategy truthfulness, and
 *       strictly proper scoring rules (Brier & rational-interval log-loss).
 */

import {
  Q,
  dot,
  isPositiveDefinite,
  mat,
  matmul,
  matvec,
  mscale,
  solve,
  transpose,
  vadd,
  vec,
  veq,
  vscale,
  type QLike,
  type QMat,
  type QVec,
} from '../aletheia/rational'
import {
  checkLpOptimalityCertificate,
  lpDualityGap,
  type LpProblem,
} from '../aletheia/oracles'
import { defineIsomorphism, eraseIsomorphism } from '../aletheia/isomorphism'
import type {
  ActivitySpec,
  BoundaryObstruction,
  ComplexityTier,
  ConceptEdge,
  DecaySpec,
  DomainPortal,
  ExecutableIsomorphism,
  GraphNode,
  HyperEdge,
  InvariantNode,
} from '../types'

// ---------------------------------------------------------------------------
// 0. Exact Rational Helpers (Factorials, Combinations, Intervals for ln)
// ---------------------------------------------------------------------------

function factorialBig(n: number): bigint {
  let acc = 1n
  for (let k = 2; k <= n; k++) acc *= BigInt(k)
  return acc
}

function kSubsets(n: number, k: number): number[][] {
  const out: number[][] = []
  const cur: number[] = []
  const rec = (start: number) => {
    if (cur.length === k) {
      out.push([...cur])
      return
    }
    for (let i = start; i <= n - (k - cur.length); i++) {
      cur.push(i)
      rec(i + 1)
      cur.pop()
    }
  }
  if (k >= 0 && k <= n) rec(0)
  return out
}

export function isSimplexVector(p: QVec): boolean {
  if (p.length === 0) return false
  if (!p.every((x) => x.sign() >= 0)) return false
  return Q.sum(p).eq(Q.ONE)
}

export interface RationalInterval {
  readonly lo: Q
  readonly hi: Q
}

/**
 * Self-contained exact rational interval enclosure of ln(x) for x in Q_{>0}
 * via range halving into [1/2, 2] and 2 * atanh((v-1)/(v+1)) geometric tail bounds.
 */
export function lnRationalInterval(xLike: QLike, terms = 32): RationalInterval {
  let v = Q.of(xLike)
  if (v.sign() <= 0) throw new RangeError('LN_NONPOSITIVE_ARGUMENT')
  if (v.eq(Q.ONE)) return { lo: Q.ZERO, hi: Q.ZERO }

  const atanhLogNearOne = (u: Q): RationalInterval => {
    const z = u.sub(1).div(u.add(1))
    if (z.isZero()) return { lo: Q.ZERO, hi: Q.ZERO }
    const z2 = z.mul(z)
    let pow = z
    let sum = Q.ZERO
    for (let k = 0; k < terms; k++) {
      sum = sum.add(pow.div(2 * k + 1))
      pow = pow.mul(z2)
    }
    const tail = pow.abs().div(Q.of(2 * terms + 1).mul(Q.ONE.sub(z2)))
    const center = sum.mul(2)
    const err = tail.mul(2)
    return z.sign() > 0
      ? { lo: center, hi: center.add(err) }
      : { lo: center.sub(err), hi: center }
  }

  let shifts = 0
  while (v.gt(Q.TWO)) {
    v = v.div(2)
    shifts++
  }
  while (v.lt(Q.HALF)) {
    v = v.mul(2)
    shifts--
  }

  const base = atanhLogNearOne(v)
  if (shifts === 0) return base
  const ln2 = atanhLogNearOne(Q.TWO)
  const shiftLo = shifts > 0 ? ln2.lo.mul(shifts) : ln2.hi.mul(shifts)
  const shiftHi = shifts > 0 ? ln2.hi.mul(shifts) : ln2.lo.mul(shifts)
  return {
    lo: base.lo.add(shiftLo),
    hi: base.hi.add(shiftHi),
  }
}

// ---------------------------------------------------------------------------
// 1. Foundations to Equilibrium: Edumon Battle Anticipation, Normal & Extensive Games
// ---------------------------------------------------------------------------

export type SunleafCompanionId = 'pip' | 'ember' | 'dew' | 'volt' | 'stone' | 'luna'

export interface EdumonBattleStateSnapshot {
  readonly companionId: SunleafCompanionId
  readonly companionLevel: number
  readonly companionHp: number
  readonly companionMaxHp: number
  readonly companionMastery: 0 | 1 | 2 | 3
  readonly evolved: boolean
  readonly foeLevel: number
  readonly foeHp: number
  readonly foeMaxHp: number
  readonly turn: number
  readonly testingRank?: number
  readonly observationRank?: number
  readonly gardenCount?: number
}

export interface EdumonMoveStrategicEvaluation {
  readonly moveIndex: number
  readonly damageDealt: number
  readonly foeHpAfter: number
  readonly incomingIntent: 'Strike' | 'Big hit' | 'Light tap'
  readonly incomingRawDamage: number
  readonly damageTaken: number
  readonly selfHeal: number
  readonly netHpSwing: number
  readonly guaranteesHundredPercentCatchAfter: boolean
}

export interface EdumonBattleTurnAnalysis {
  readonly incomingIntent: 'Strike' | 'Big hit' | 'Light tap'
  readonly incomingRawDamage: number
  readonly catchThresholdPercent: number
  readonly evaluations: readonly EdumonMoveStrategicEvaluation[]
  readonly bestSurvivalVictoryMoveIndex: number
  readonly bestCaptureSetupMoveIndex: number | null
}

/**
 * Exact deterministic battle-turn anticipation matching Edumon's 3-turn foe
 * intent cycle (`Strike`, `Big hit`, `Light tap`) and move mechanics.
 */
export function analyzeEdumonBattleTurn(
  snap: EdumonBattleStateSnapshot,
): EdumonBattleTurnAnalysis {
  const intents = ['Strike', 'Big hit', 'Light tap'] as const
  const cycleIdx = (snap.turn - 1) % 3
  const incomingIntent = intents[cycleIdx]
  const incomingRawDamage = snap.foeLevel + [1, 6, -2][cycleIdx]
  const guardAmount = 8 + (snap.testingRank ?? 0)
  const catchThresholdPercent = 40 + 5 * (snap.observationRank ?? 0)
  const power = Math.min(12, snap.companionLevel) + (snap.evolved ? 2 : 0)
  const gardenBonus = snap.gardenCount ?? 0
  const isBigHit = snap.turn % 3 === 2
  const charge = Math.min(2, snap.turn - 1)

  let sigBoost = 0
  let sigSelfHeal = 0
  let sigDodge = false
  switch (snap.companionId) {
    case 'pip':
      sigSelfHeal = 6
      break
    case 'ember':
      sigBoost = snap.foeHp === snap.foeMaxHp ? 12 : 0
      break
    case 'dew':
      break
    case 'volt':
      sigBoost = 6 * charge
      break
    case 'stone':
      sigBoost = isBigHit ? 12 : 0
      break
    case 'luna':
      sigBoost = 3
      sigDodge = isBigHit
      break
  }

  const rawDamages = [
    power + 4 + gardenBonus,
    power + 7,
    power + 2,
    power + 4 + sigBoost,
  ].slice(0, snap.companionMastery + 1)

  const evaluations: EdumonMoveStrategicEvaluation[] = rawDamages.map((rawDmg, idx) => {
    const cap = idx === 1 ? Math.max(0, snap.foeHp - 1) : snap.foeHp
    const damageDealt = Math.min(rawDmg, cap)
    const foeHpAfter = snap.foeHp - damageDealt
    const selfHeal =
      idx === 3 && sigSelfHeal > 0
        ? Math.min(sigSelfHeal, snap.companionMaxHp - snap.companionHp)
        : 0
    let damageTaken = 0
    if (foeHpAfter > 0 && !(idx === 3 && sigDodge)) {
      const shield = idx === 2 ? guardAmount : 0
      damageTaken = Math.min(
        snap.companionHp + selfHeal,
        Math.max(0, incomingRawDamage - shield),
      )
    }
    const guaranteesHundredPercentCatchAfter =
      foeHpAfter > 0 && foeHpAfter * 100 <= catchThresholdPercent * snap.foeMaxHp

    return {
      moveIndex: idx,
      damageDealt,
      foeHpAfter,
      incomingIntent,
      incomingRawDamage,
      damageTaken,
      selfHeal,
      netHpSwing: damageDealt + selfHeal - damageTaken,
      guaranteesHundredPercentCatchAfter,
    }
  })

  let bestSurvivalIdx = 0
  for (let i = 1; i < evaluations.length; i++) {
    const cur = evaluations[i]
    const best = evaluations[bestSurvivalIdx]
    const curKills = cur.foeHpAfter === 0 ? 1 : 0
    const bestKills = best.foeHpAfter === 0 ? 1 : 0
    if (curKills > bestKills || (curKills === bestKills && cur.netHpSwing > best.netHpSwing)) {
      bestSurvivalIdx = i
    }
  }

  const captureCandidates = evaluations.filter((e) => e.guaranteesHundredPercentCatchAfter)
  const bestCaptureSetupMoveIndex =
    captureCandidates.length > 0
      ? captureCandidates.reduce((best, cur) =>
          cur.netHpSwing > best.netHpSwing ? cur : best,
        ).moveIndex
      : null

  return {
    incomingIntent,
    incomingRawDamage,
    catchThresholdPercent,
    evaluations,
    bestSurvivalVictoryMoveIndex: bestSurvivalIdx,
    bestCaptureSetupMoveIndex,
  }
}

export interface BimatrixGame {
  readonly id: string
  readonly title: string
  readonly rowActions: readonly string[]
  readonly colActions: readonly string[]
  /** Row player payoffs A[i][j] in Q */
  readonly rowPayoffs: QMat
  /** Column player payoffs B[i][j] in Q */
  readonly colPayoffs: QMat
}

export function createBimatrixGame(
  id: string,
  title: string,
  rowActions: readonly string[],
  colActions: readonly string[],
  rowPayoffs: readonly (readonly QLike[])[],
  colPayoffs: readonly (readonly QLike[])[],
): BimatrixGame {
  const A = mat(rowPayoffs)
  const B = mat(colPayoffs)
  if (A.length !== rowActions.length || (A[0]?.length ?? 0) !== colActions.length) {
    throw new RangeError('GAME_ROW_PAYOFF_SHAPE_MISMATCH')
  }
  if (B.length !== rowActions.length || (B[0]?.length ?? 0) !== colActions.length) {
    throw new RangeError('GAME_COL_PAYOFF_SHAPE_MISMATCH')
  }
  return { id, title, rowActions, colActions, rowPayoffs: A, colPayoffs: B }
}

export function createZeroSumGame(
  id: string,
  title: string,
  rowActions: readonly string[],
  colActions: readonly string[],
  rowPayoffs: readonly (readonly QLike[])[],
): BimatrixGame {
  const A = mat(rowPayoffs)
  return createBimatrixGame(id, title, rowActions, colActions, A, mscale(A, -1))
}

export function prisonersDilemmaGame(): BimatrixGame {
  return createBimatrixGame(
    'game.prisoners-dilemma',
    'Sunleaf Irrigation Commons (Prisoner\'s Dilemma)',
    ['Share Water (C)', 'Hoard Water (D)'],
    ['Share Water (C)', 'Hoard Water (D)'],
    [
      [3, 0],
      [5, 1],
    ],
    [
      [3, 5],
      [0, 1],
    ],
  )
}

export function stagHuntGame(): BimatrixGame {
  return createBimatrixGame(
    'game.stag-hunt',
    'Two-Partner Fieldwork Expedition (Stag Hunt)',
    ['Joint Canopy Rig (Stag)', 'Solo Berry Forage (Hare)'],
    ['Joint Canopy Rig (Stag)', 'Solo Berry Forage (Hare)'],
    [
      [4, 0],
      [3, 3],
    ],
    [
      [4, 3],
      [0, 3],
    ],
  )
}

export function hawkDoveGame(resourceValue: QLike = 2, conflictCost: QLike = 4): BimatrixGame {
  const v = Q.of(resourceValue)
  const c = Q.of(conflictCost)
  const hh = v.sub(c).div(2)
  const half = v.div(2)
  return createBimatrixGame(
    'game.hawk-dove',
    'Hawk-Dove Territory Contest',
    ['Hawk', 'Dove'],
    ['Hawk', 'Dove'],
    [
      [hh, v],
      [Q.ZERO, half],
    ],
    [
      [hh, Q.ZERO],
      [v, half],
    ],
  )
}

export function matchingPenniesGame(): BimatrixGame {
  return createZeroSumGame(
    'game.matching-pennies',
    'Matching Pennies Anticipation Duel',
    ['Left', 'Right'],
    ['Left', 'Right'],
    [
      [1, -1],
      [-1, 1],
    ],
  )
}

export function edumonTacticalEncounterGame(): BimatrixGame {
  return createZeroSumGame(
    'game.edumon-tactical-stances',
    'Sunleaf Hidden-Stance Encounter (Strike / Shield / Feint)',
    ['Precision Strike', 'Guard Shield', 'Feint Surge'],
    ['Aggressive Lunge', 'Shell Brace', 'Quick Dodge'],
    [
      [0, -2, 3],
      [3, 0, -2],
      [-2, 2, 0],
    ],
  )
}

export function rockPaperScissorsGame(): BimatrixGame {
  return createZeroSumGame(
    'game.rps',
    'Symmetric Rock-Paper-Scissors',
    ['Rock', 'Paper', 'Scissors'],
    ['Rock', 'Paper', 'Scissors'],
    [
      [0, -1, 1],
      [1, 0, -1],
      [-1, 1, 0],
    ],
  )
}

export interface DominanceEliminationResult {
  readonly survivingRowIndices: readonly number[]
  readonly survivingColIndices: readonly number[]
  readonly eliminationRounds: readonly {
    readonly player: 'row' | 'col'
    readonly eliminatedIndex: number
    readonly dominatedByIndex: number
  }[]
}

/**
 * Exact pure-strategy Iterated Elimination of Strictly Dominated Strategies (IESDS) over Q.
 */
export function iteratedStrictDominance(game: BimatrixGame): DominanceEliminationResult {
  let rows = game.rowActions.map((_, i) => i)
  let cols = game.colActions.map((_, j) => j)
  const rounds: { player: 'row' | 'col'; eliminatedIndex: number; dominatedByIndex: number }[] = []

  let changed = true
  while (changed) {
    changed = false
    for (const r of [...rows]) {
      const dominator = rows.find(
        (alt) =>
          alt !== r &&
          cols.every((c) => game.rowPayoffs[alt][c].gt(game.rowPayoffs[r][c])),
      )
      if (dominator !== undefined) {
        rows = rows.filter((x) => x !== r)
        rounds.push({ player: 'row', eliminatedIndex: r, dominatedByIndex: dominator })
        changed = true
        break
      }
    }
    if (changed) continue
    for (const c of [...cols]) {
      const dominator = cols.find(
        (alt) =>
          alt !== c &&
          rows.every((r) => game.colPayoffs[r][alt].gt(game.colPayoffs[r][c])),
      )
      if (dominator !== undefined) {
        cols = cols.filter((y) => y !== c)
        rounds.push({ player: 'col', eliminatedIndex: c, dominatedByIndex: dominator })
        changed = true
        break
      }
    }
  }

  return {
    survivingRowIndices: rows,
    survivingColIndices: cols,
    eliminationRounds: rounds,
  }
}

export interface PureNashProfile {
  readonly rowIndex: number
  readonly colIndex: number
  readonly rowAction: string
  readonly colAction: string
  readonly rowPayoff: Q
  readonly colPayoff: Q
  readonly isParetoOptimal: boolean
}

export function findPureNashEquilibria(game: BimatrixGame): readonly PureNashProfile[] {
  const m = game.rowActions.length
  const n = game.colActions.length
  const out: PureNashProfile[] = []

  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const rPay = game.rowPayoffs[i][j]
      const cPay = game.colPayoffs[i][j]
      let rowBest = true
      for (let ii = 0; ii < m; ii++) {
        if (game.rowPayoffs[ii][j].gt(rPay)) {
          rowBest = false
          break
        }
      }
      if (!rowBest) continue

      let colBest = true
      for (let jj = 0; jj < n; jj++) {
        if (game.colPayoffs[i][jj].gt(cPay)) {
          colBest = false
          break
        }
      }
      if (!colBest) continue

      let paretoDominated = false
      for (let ii = 0; ii < m && !paretoDominated; ii++) {
        for (let jj = 0; jj < n; jj++) {
          const rAlt = game.rowPayoffs[ii][jj]
          const cAlt = game.colPayoffs[ii][jj]
          if (rAlt.ge(rPay) && cAlt.ge(cPay) && (rAlt.gt(rPay) || cAlt.gt(cPay))) {
            paretoDominated = true
            break
          }
        }
      }

      out.push({
        rowIndex: i,
        colIndex: j,
        rowAction: game.rowActions[i],
        colAction: game.colActions[j],
        rowPayoff: rPay,
        colPayoff: cPay,
        isParetoOptimal: !paretoDominated,
      })
    }
  }
  return out
}

/**
 * Compares payoff dominance vs Harsanyi-Selten risk dominance on a 2x2 coordination game.
 */
export function analyze2x2CoordinationDominance(game: BimatrixGame): {
  readonly payoffDominantIndex: 0 | 1 | null
  readonly riskDominantIndex: 0 | 1 | null
  readonly stagRiskThresholdForRow: Q
} {
  if (game.rowActions.length !== 2 || game.colActions.length !== 2) {
    throw new RangeError('COORDINATION_DOMINANCE_REQUIRES_2X2')
  }
  const A = game.rowPayoffs
  const B = game.colPayoffs
  const sum0 = A[0][0].add(B[0][0])
  const sum1 = A[1][1].add(B[1][1])
  const payoffDominantIndex = sum0.gt(sum1) ? 0 : sum1.gt(sum0) ? 1 : null

  // Deviation losses from (0,0) vs (1,1)
  const prod0 = A[0][0].sub(A[1][0]).mul(B[0][0].sub(B[0][1]))
  const prod1 = A[1][1].sub(A[0][1]).mul(B[1][1].sub(B[1][0]))
  const riskDominantIndex = prod0.gt(prod1) ? 0 : prod1.gt(prod0) ? 1 : null

  // Minimum belief p that partner plays action 0 needed for action 0 to be a best reply
  // p * A00 + (1-p) * A01 >= p * A10 + (1-p) * A11 => p * ((A00 - A10) + (A11 - A01)) >= A11 - A01
  const num = A[1][1].sub(A[0][1])
  const den = A[0][0].sub(A[1][0]).add(num)
  const stagRiskThresholdForRow = den.isZero() ? Q.HALF : num.div(den)

  return {
    payoffDominantIndex,
    riskDominantIndex,
    stagRiskThresholdForRow,
  }
}

export interface NashEquilibriumCertificate {
  readonly isNash: boolean
  readonly validSimplex: boolean
  readonly indifferenceHolds: boolean
  readonly rowExpectedPayoff: Q
  readonly colExpectedPayoff: Q
  readonly rowBestResponseValue: Q
  readonly colBestResponseValue: Q
  readonly rowRegret: Q
  readonly colRegret: Q
  readonly rowActionPayoffs: readonly Q[]
  readonly colActionPayoffs: readonly Q[]
}

/**
 * Exact BigRational Nash Equilibrium & Support Indifference Verifier (R7 recomputation).
 */
export function verifyNashEquilibrium(
  game: BimatrixGame,
  rowStrategy: readonly QLike[],
  colStrategy: readonly QLike[],
): NashEquilibriumCertificate {
  const x = vec(rowStrategy)
  const y = vec(colStrategy)
  if (x.length !== game.rowActions.length || y.length !== game.colActions.length) {
    throw new RangeError('NASH_STRATEGY_DIMENSION_MISMATCH')
  }

  const validSimplex = isSimplexVector(x) && isSimplexVector(y)
  const rowActionPayoffs = matvec(game.rowPayoffs, y)
  const colActionPayoffs = matvec(transpose(game.colPayoffs), x)

  const rowExpectedPayoff = dot(x, rowActionPayoffs)
  const colExpectedPayoff = dot(y, colActionPayoffs)
  const rowBestResponseValue = Q.max(...rowActionPayoffs)
  const colBestResponseValue = Q.max(...colActionPayoffs)

  const rowRegret = rowBestResponseValue.sub(rowExpectedPayoff)
  const colRegret = colBestResponseValue.sub(colExpectedPayoff)

  const rowIndifferent = x.every(
    (xi, i) => xi.isZero() || rowActionPayoffs[i].eq(rowBestResponseValue),
  )
  const colIndifferent = y.every(
    (yj, j) => yj.isZero() || colActionPayoffs[j].eq(colBestResponseValue),
  )
  const indifferenceHolds = rowIndifferent && colIndifferent

  return {
    isNash:
      validSimplex &&
      indifferenceHolds &&
      rowRegret.isZero() &&
      colRegret.isZero(),
    validSimplex,
    indifferenceHolds,
    rowExpectedPayoff,
    colExpectedPayoff,
    rowBestResponseValue,
    colBestResponseValue,
    rowRegret,
    colRegret,
    rowActionPayoffs,
    colActionPayoffs,
  }
}

export interface MixedNashEquilibrium {
  readonly rowStrategy: readonly Q[]
  readonly colStrategy: readonly Q[]
  readonly rowSupport: readonly number[]
  readonly colSupport: readonly number[]
  readonly rowPayoff: Q
  readonly colPayoff: Q
  readonly isPure: boolean
}

/**
 * Closed-form exact 2x2 mixed-strategy Nash solver (returns strictly mixed interior
 * equilibrium when one exists, or null when only pure/degenerate equilibria exist).
 */
export function solve2x2InteriorMixedNash(game: BimatrixGame): MixedNashEquilibrium | null {
  if (game.rowActions.length !== 2 || game.colActions.length !== 2) {
    throw new RangeError('SOLVE_2X2_REQUIRES_2X2_GAME')
  }
  const A = game.rowPayoffs
  const B = game.colPayoffs

  // Row player indifference: y0 * A00 + (1 - y0) * A01 = y0 * A10 + (1 - y0) * A11
  const denY = A[0][0].sub(A[0][1]).sub(A[1][0]).add(A[1][1])
  const numY = A[1][1].sub(A[0][1])

  // Col player indifference: x0 * B00 + (1 - x0) * B10 = x0 * B01 + (1 - x0) * B11
  const denX = B[0][0].sub(B[1][0]).sub(B[0][1]).add(B[1][1])
  const numX = B[1][1].sub(B[1][0])

  if (denX.isZero() || denY.isZero()) return null
  const x0 = numX.div(denX)
  const y0 = numY.div(denY)
  if (!x0.gt(Q.ZERO) || !x0.lt(Q.ONE) || !y0.gt(Q.ZERO) || !y0.lt(Q.ONE)) {
    return null
  }

  const rowStrategy = [x0, Q.ONE.sub(x0)]
  const colStrategy = [y0, Q.ONE.sub(y0)]
  const cert = verifyNashEquilibrium(game, rowStrategy, colStrategy)
  if (!cert.isNash) return null

  return {
    rowStrategy,
    colStrategy,
    rowSupport: [0, 1],
    colSupport: [0, 1],
    rowPayoff: cert.rowExpectedPayoff,
    colPayoff: cert.colExpectedPayoff,
    isPure: false,
  }
}

/**
 * General m x n exact BigRational support-enumeration Nash equilibrium solver.
 * Solves exact linear indifference + simplex normalization systems over Q for
 * all balanced and unbalanced support pairs (S_1, S_2).
 */
export function solveMixedNashSupportEnumeration(
  game: BimatrixGame,
): readonly MixedNashEquilibrium[] {
  const m = game.rowActions.length
  const n = game.colActions.length
  const found: MixedNashEquilibrium[] = []
  const seenKeys = new Set<string>()

  const addIfValid = (x: Q[], y: Q[]) => {
    const cert = verifyNashEquilibrium(game, x, y)
    if (!cert.isNash) return
    const key = `${x.map(String).join(',')}|${y.map(String).join(',')}`
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    const rowSupport = x.map((v, i) => (v.sign() > 0 ? i : -1)).filter((i) => i >= 0)
    const colSupport = y.map((v, j) => (v.sign() > 0 ? j : -1)).filter((j) => j >= 0)
    found.push({
      rowStrategy: x,
      colStrategy: y,
      rowSupport,
      colSupport,
      rowPayoff: cert.rowExpectedPayoff,
      colPayoff: cert.colExpectedPayoff,
      isPure: rowSupport.length === 1 && colSupport.length === 1,
    })
  }

  // Enumerate support sizes k1 in 1..m, k2 in 1..n
  for (let k1 = 1; k1 <= m; k1++) {
    const rowSubsets = kSubsets(m, k1)
    for (let k2 = 1; k2 <= n; k2++) {
      const colSubsets = kSubsets(n, k2)
      for (const s1 of rowSubsets) {
        for (const s2 of colSubsets) {
          // Solve for y on S2 (k2 variables) + v1 (1 variable):
          // For each i in S1: sum_{j in S2} A[i][j] * y_j - v1 = 0
          // Plus normalization: sum_{j in S2} y_j = 1
          const sysY: Q[][] = s1.map((i) => [...s2.map((j) => game.rowPayoffs[i][j]), Q.MINUS_ONE])
          sysY.push([...s2.map(() => Q.ONE), Q.ZERO])
          const rhsY: Q[] = [...s1.map(() => Q.ZERO), Q.ONE]
          const solY = solve(sysY, rhsY)
          if (solY.kind !== 'unique') continue
          const ySub = solY.x.slice(0, k2)
          if (!ySub.every((v) => v.sign() > 0)) continue

          // Solve for x on S1 (k1 variables) + v2 (1 variable):
          // For each j in S2: sum_{i in S1} B[i][j] * x_i - v2 = 0
          // Plus normalization: sum_{i in S1} x_i = 1
          const sysX: Q[][] = s2.map((j) => [...s1.map((i) => game.colPayoffs[i][j]), Q.MINUS_ONE])
          sysX.push([...s1.map(() => Q.ONE), Q.ZERO])
          const rhsX: Q[] = [...s2.map(() => Q.ZERO), Q.ONE]
          const solX = solve(sysX, rhsX)
          if (solX.kind !== 'unique') continue
          const xSub = solX.x.slice(0, k1)
          if (!xSub.every((v) => v.sign() > 0)) continue

          const xFull = Array.from({ length: m }, () => Q.ZERO)
          s1.forEach((i, idx) => {
            xFull[i] = xSub[idx]
          })
          const yFull = Array.from({ length: n }, () => Q.ZERO)
          s2.forEach((j, idx) => {
            yFull[j] = ySub[idx]
          })

          addIfValid(xFull, yFull)
        }
      }
    }
  }

  return found
}

// ----- Extensive-Form Games & Backward Induction (Subgame Perfection) ------

export type ExtensiveGameNode =
  | {
      readonly kind: 'terminal'
      readonly id: string
      readonly payoffs: readonly Q[]
    }
  | {
      readonly kind: 'decision'
      readonly id: string
      readonly playerIndex: number
      readonly actions: readonly {
        readonly label: string
        readonly child: ExtensiveGameNode
      }[]
    }

export interface BackwardInductionSolution {
  /** Selected subgame-perfect action label at every decision node ID */
  readonly chosenActionByNodeId: Readonly<Record<string, string>>
  /** Exact subgame value vector at every node ID */
  readonly subgamePayoffsByNodeId: Readonly<Record<string, readonly Q[]>>
  readonly equilibriumPathLabels: readonly string[]
  readonly rootPayoffs: readonly Q[]
}

/**
 * Exact backward-induction solver for finite extensive-form games of perfect information.
 */
export function solveBackwardInduction(root: ExtensiveGameNode): BackwardInductionSolution {
  const chosen: Record<string, string> = {}
  const values: Record<string, readonly Q[]> = {}

  const evalNode = (node: ExtensiveGameNode): readonly Q[] => {
    if (node.kind === 'terminal') {
      values[node.id] = node.payoffs
      return node.payoffs
    }
    if (node.actions.length === 0) {
      throw new RangeError(`EXTENSIVE_EMPTY_DECISION_NODE:${node.id}`)
    }
    let bestAction = node.actions[0]
    let bestPayoffs = evalNode(bestAction.child)
    for (let i = 1; i < node.actions.length; i++) {
      const act = node.actions[i]
      const pay = evalNode(act.child)
      if (pay[node.playerIndex].gt(bestPayoffs[node.playerIndex])) {
        bestAction = act
        bestPayoffs = pay
      }
    }
    chosen[node.id] = bestAction.label
    values[node.id] = bestPayoffs
    return bestPayoffs
  }

  const rootPayoffs = evalNode(root)
  const path: string[] = []
  let cur: ExtensiveGameNode = root
  while (cur.kind === 'decision') {
    const label = chosen[cur.id]
    path.push(label)
    const next = cur.actions.find((a) => a.label === label)!
    cur = next.child
  }

  return {
    chosenActionByNodeId: chosen,
    subgamePayoffsByNodeId: values,
    equilibriumPathLabels: path,
    rootPayoffs,
  }
}

export function verifySubgamePerfectEquilibrium(
  root: ExtensiveGameNode,
  strategyProfile: Readonly<Record<string, string>>,
): boolean {
  const evaluateUnderProfile = (node: ExtensiveGameNode): readonly Q[] | null => {
    if (node.kind === 'terminal') return node.payoffs
    const picked = strategyProfile[node.id]
    const pickedBranch = node.actions.find((a) => a.label === picked)
    if (!pickedBranch) return null

    let pickedPayoff: readonly Q[] | null = null
    const branchPayoffs: (readonly Q[])[] = []
    for (const branch of node.actions) {
      const p = evaluateUnderProfile(branch.child)
      if (!p) return null
      branchPayoffs.push(p)
      if (branch.label === picked) pickedPayoff = p
    }
    if (!pickedPayoff) return null

    // Subgame perfection: at EVERY node (even off the equilibrium path), picked action must maximize player's continuation payoff
    for (const altPay of branchPayoffs) {
      if (altPay[node.playerIndex].gt(pickedPayoff[node.playerIndex])) {
        return null
      }
    }
    return pickedPayoff
  }

  return evaluateUnderProfile(root) !== null
}

/**
 * Canonical Entry-Deterrence game demonstrating a Non-Credible Threat:
 * Normal form admits Nash equilibrium ('Stay Out', 'Fight-if-Enter') with payoffs (0, 3),
 * whereas backward induction proves 'Fight' (-1, -1) is dominated by 'Share' (2, 2) once
 * Entrant enters, leaving unique SPE ('Enter', 'Share')!
 */
export function nonCredibleThreatEntryGame(): ExtensiveGameNode {
  return {
    kind: 'decision',
    id: 'node.entrant',
    playerIndex: 0,
    actions: [
      {
        label: 'Stay Out',
        child: {
          kind: 'terminal',
          id: 'leaf.stay-out',
          payoffs: vec([0, 3]),
        },
      },
      {
        label: 'Enter Valley Grove',
        child: {
          kind: 'decision',
          id: 'node.incumbent',
          playerIndex: 1,
          actions: [
            {
              label: 'Share Grove',
              child: {
                kind: 'terminal',
                id: 'leaf.share',
                payoffs: vec([2, 2]),
              },
            },
            {
              label: 'Destructive Fight',
              child: {
                kind: 'terminal',
                id: 'leaf.fight',
                payoffs: vec([-1, -1]),
              },
            },
          ],
        },
      },
    ],
  }
}

// ---------------------------------------------------------------------------
// 2. von Neumann Zero-Sum Minimax <-> LP Saddle-Point Duality & Adversarial Nature
// ---------------------------------------------------------------------------

export interface MinimaxSolution {
  readonly rowMaximinStrategy: readonly Q[]
  readonly colMinimaxStrategy: readonly Q[]
  readonly maximinValue: Q
  readonly minimaxValue: Q
  readonly saddleValue: Q
  readonly dualityGap: Q
  readonly strongDualityHolds: boolean
}

export function verifyMinimaxSaddlePoint(
  payoffMatrix: QMat,
  xCandidate: readonly QLike[],
  yCandidate: readonly QLike[],
): MinimaxSolution {
  const x = vec(xCandidate)
  const y = vec(yCandidate)
  if (!isSimplexVector(x) || !isSimplexVector(y)) {
    throw new RangeError('MINIMAX_INVALID_SIMPLEX_STRATEGY')
  }
  const colPayoffsUnderX = matvec(transpose(payoffMatrix), x)
  const rowPayoffsUnderY = matvec(payoffMatrix, y)

  // maximin lower bound guaranteed by x: min_j (x^T A)_j
  const maximinValue = Q.min(...colPayoffsUnderX)
  // minimax upper bound guaranteed by y: max_i (A y)_i
  const minimaxValue = Q.max(...rowPayoffsUnderY)
  const saddleValue = dot(x, rowPayoffsUnderY)
  const dualityGap = minimaxValue.sub(maximinValue)

  return {
    rowMaximinStrategy: x,
    colMinimaxStrategy: y,
    maximinValue,
    minimaxValue,
    saddleValue,
    dualityGap,
    strongDualityHolds:
      dualityGap.isZero() &&
      saddleValue.eq(maximinValue) &&
      saddleValue.eq(minimaxValue),
  }
}

export function solveZeroSumMinimax(
  payoffRows: readonly (readonly QLike[])[],
): MinimaxSolution {
  const A = mat(payoffRows)
  const game = createZeroSumGame(
    'game.zero-sum-solve',
    'Zero-Sum Minimax Instance',
    A.map((_, i) => `R${i}`),
    (A[0] ?? []).map((_, j) => `C${j}`),
    A,
  )
  const eqs = solveMixedNashSupportEnumeration(game)
  if (eqs.length === 0) {
    throw new Error('MINIMAX_SOLVER_NO_EQUILIBRIUM_FOUND')
  }
  return verifyMinimaxSaddlePoint(A, eqs[0].rowStrategy, eqs[0].colStrategy)
}

export interface ZeroSumLpCertificate {
  readonly shiftApplied: Q
  readonly shiftedValue: Q
  readonly originalGameValue: Q
  readonly lp: LpProblem
  readonly primalSolution: readonly Q[]
  readonly dualSolution: readonly Q[]
  readonly lpGap: Q
  readonly certifiedOptimal: boolean
}

/**
 * Exact affine shift & reciprocation isomorphism translating a zero-sum matrix game A
 * with saddle point (x*, y*, v*) into a certified Primal-Dual Linear Program:
 *   Primal: max 1^T u  s.t.  A' u <= 1, u >= 0   (u* = y* / v')
 *   Dual:   min 1^T z  s.t.  A'^T z >= 1, z >= 0 (z* = x* / v')
 * verified directly by @aletheia's `checkLpOptimalityCertificate`.
 */
export function zeroSumGameToPrimalDualLP(
  payoffRows: readonly (readonly QLike[])[],
  xStar?: readonly QLike[],
  yStar?: readonly QLike[],
): ZeroSumLpCertificate {
  const A = mat(payoffRows)
  const solved =
    xStar && yStar
      ? verifyMinimaxSaddlePoint(A, xStar, yStar)
      : solveZeroSumMinimax(A)

  const minEntry = Q.min(...A.flatMap((r) => r))
  const shiftApplied = minEntry.le(Q.ZERO) ? minEntry.neg().add(Q.ONE) : Q.ZERO
  const APrime = A.map((row) => row.map((v) => v.add(shiftApplied)))
  const vPrime = solved.saddleValue.add(shiftApplied)

  const primalSolution = solved.colMinimaxStrategy.map((yj) => yj.div(vPrime))
  const dualSolution = solved.rowMaximinStrategy.map((xi) => xi.div(vPrime))

  const lp: LpProblem = {
    a: APrime,
    b: A.map(() => Q.ONE),
    c: (A[0] ?? []).map(() => Q.ONE),
  }

  const gap = lpDualityGap(lp, primalSolution, dualSolution)
  const certifiedOptimal = checkLpOptimalityCertificate(lp, primalSolution, dualSolution)

  return {
    shiftApplied,
    shiftedValue: vPrime,
    originalGameValue: solved.saddleValue,
    lp,
    primalSolution,
    dualSolution,
    lpGap: gap ?? Q.ONE,
    certifiedOptimal,
  }
}

export interface AdversarialNatureStressReport {
  readonly hypotheses: readonly string[]
  readonly environments: readonly string[]
  /** For each deterministic learner hypothesis, Nature's worst-case counterexample environment */
  readonly worstCaseByHypothesis: readonly {
    readonly hypothesisIndex: number
    readonly hypothesis: string
    readonly worstEnvironmentIndex: number
    readonly worstEnvironment: string
    readonly worstCaseLoss: Q
  }[]
  readonly bestDeterministicHypothesisIndex: number
  readonly bestDeterministicWorstLoss: Q
  /** Minimax randomized hypothesis strategy against adversarial Nature */
  readonly minimaxHypothesisWeights: readonly Q[]
  readonly natureAdversarialMix: readonly Q[]
  readonly minimaxExpectedLoss: Q
}

/**
 * "Nature as Adversarial Opponent":
 * Learner minimizes prediction/regret loss L(h, e) while Nature plays the
 * worst-case boundary counterexample environment e*.
 */
export function stressTestHypothesisAgainstNature(
  hypotheses: readonly string[],
  environments: readonly string[],
  lossRows: readonly (readonly QLike[])[],
): AdversarialNatureStressReport {
  const L = mat(lossRows)
  const worstCaseByHypothesis = hypotheses.map((h, i) => {
    let worstJ = 0
    for (let j = 1; j < environments.length; j++) {
      if (L[i][j].gt(L[i][worstJ])) worstJ = j
    }
    return {
      hypothesisIndex: i,
      hypothesis: h,
      worstEnvironmentIndex: worstJ,
      worstEnvironment: environments[worstJ],
      worstCaseLoss: L[i][worstJ],
    }
  })

  let bestDetIdx = 0
  for (let i = 1; i < worstCaseByHypothesis.length; i++) {
    if (worstCaseByHypothesis[i].worstCaseLoss.lt(worstCaseByHypothesis[bestDetIdx].worstCaseLoss)) {
      bestDetIdx = i
    }
  }

  // Learner minimizes L <=> maximizes -L
  const negL = mscale(L, -1)
  const minimax = solveZeroSumMinimax(negL)

  return {
    hypotheses,
    environments,
    worstCaseByHypothesis,
    bestDeterministicHypothesisIndex: bestDetIdx,
    bestDeterministicWorstLoss: worstCaseByHypothesis[bestDetIdx].worstCaseLoss,
    minimaxHypothesisWeights: minimax.rowMaximinStrategy,
    natureAdversarialMix: minimax.colMinimaxStrategy,
    minimaxExpectedLoss: minimax.saddleValue.neg(),
  }
}

// ---------------------------------------------------------------------------
// 3. Evolutionary Game Theory (ESS & Replicator) <-> bi0 & ML Mirror Descent
// ---------------------------------------------------------------------------

export interface EssVerificationReport {
  readonly isESS: boolean
  readonly isSymmetricNash: boolean
  readonly equilibriumPayoff: Q
  readonly bestReplyIndices: readonly number[]
  readonly invasionBarrierHolds: boolean
  readonly reason: string
}

/**
 * Exact BigRational Maynard Smith Evolutionarily Stable Strategy (ESS) verifier.
 *
 * Uses exact Sylvester congruence inertia (`isPositiveDefinite` over Q, zero floats!)
 * to certify second-order strict invasion resistance -(y - x*)^T A (y - x*) > 0 across
 * the ENTIRE continuous face of alternative best responses y != x*.
 */
export function verifyESS(
  payoffRows: readonly (readonly QLike[])[],
  candidateStrategy: readonly QLike[],
): EssVerificationReport {
  const A = mat(payoffRows)
  const x = vec(candidateStrategy)
  const n = A.length
  if (n === 0 || A.some((r) => r.length !== n) || x.length !== n || !isSimplexVector(x)) {
    throw new RangeError('ESS_INVALID_INPUT')
  }

  const Ax = matvec(A, x)
  const eqPayoff = dot(x, Ax)
  const maxReply = Q.max(...Ax)
  if (!eqPayoff.eq(maxReply)) {
    return {
      isESS: false,
      isSymmetricNash: false,
      equilibriumPayoff: eqPayoff,
      bestReplyIndices: [],
      invasionBarrierHolds: false,
      reason: `Not a symmetric Nash equilibrium: best response earns ${maxReply}, exceeding ${eqPayoff}`,
    }
  }

  const bestReplyIndices = Ax.map((v, i) => (v.eq(maxReply) ? i : -1)).filter((i) => i >= 0)
  // Unique pure best reply => strict symmetric Nash => automatically ESS
  if (bestReplyIndices.length === 1) {
    return {
      isESS: true,
      isSymmetricNash: true,
      equilibriumPayoff: eqPayoff,
      bestReplyIndices,
      invasionBarrierHolds: true,
      reason: 'Strict symmetric pure Nash equilibrium has no tied mutant best responses',
    }
  }

  // First check every pure best reply e_k != x*: x*^T A e_k > e_k^T A e_k
  for (const k of bestReplyIndices) {
    if (x[k].eq(Q.ONE)) continue
    const residentVsMutant = dot(x, A.map((row) => row[k]))
    const mutantVsMutant = A[k][k]
    if (!residentVsMutant.gt(mutantVsMutant)) {
      return {
        isESS: false,
        isSymmetricNash: true,
        equilibriumPayoff: eqPayoff,
        bestReplyIndices,
        invasionBarrierHolds: false,
        reason: `Mutant pure action ${k} invades: x*^T A e_${k} (${residentVsMutant}) <= e_${k}^T A e_${k} (${mutantVsMutant})`,
      }
    }
  }

  // Project -(A + A^T)/2 onto the zero-sum tangent space of bestReplyIndices:
  // For y = x* + d on Delta_F (sum_{i in F} d_i = 0, d != 0), d^T A x* = 0 identically,
  // so x*^T A y - y^T A y = -d^T A d = -(1/2) d^T (A + A^T) d.
  const k = bestReplyIndices.length
  const basisCols: Q[][] = []
  const baseIdx = bestReplyIndices[0]
  for (let mIdx = 1; mIdx < k; mIdx++) {
    const col = Array.from({ length: n }, () => Q.ZERO)
    col[baseIdx] = Q.MINUS_ONE
    col[bestReplyIndices[mIdx]] = Q.ONE
    basisCols.push(col)
  }
  const B = transpose(basisCols) // n x (k - 1)
  const negSymA = A.map((row, i) =>
    row.map((aij, j) => aij.add(A[j][i]).div(-2)),
  )
  const projected = matmul(matmul(transpose(B), negSymA), B)
  const pd = isPositiveDefinite(projected)

  return {
    isESS: pd,
    isSymmetricNash: true,
    equilibriumPayoff: eqPayoff,
    bestReplyIndices,
    invasionBarrierHolds: pd,
    reason: pd
      ? 'Exact Sylvester inertia certifies -(y - x*)^T A (y - x*) > 0 for all tied mutant mixes'
      : 'Neutral or unstable tangent direction found: -(A + A^T)/2 is not positive definite on best-reply face',
  }
}

/**
 * Exact continuous-time replicator vector field dx_i/dt = x_i * ((Ax)_i - x^T A x).
 * Satisfies exact simplex tangent conservation sum_i dx_i/dt == 0 over Q.
 */
export function replicatorVectorField(
  populationShare: readonly QLike[],
  fitnessMatrix: readonly (readonly QLike[])[],
): Q[] {
  const x = vec(populationShare)
  const A = mat(fitnessMatrix)
  const Ax = matvec(A, x)
  const meanFitness = dot(x, Ax)
  return x.map((xi, i) => xi.mul(Ax[i].sub(meanFitness)))
}

export function replicatorEulerStep(
  populationShare: readonly QLike[],
  fitnessMatrix: readonly (readonly QLike[])[],
  dt: QLike,
): Q[] {
  const x = vec(populationShare)
  const dx = replicatorVectorField(x, fitnessMatrix)
  return vadd(x, vscale(dx, dt))
}

/**
 * Exact base-2 Multiplicative Weights Update (Hedge) / Entropic Mirror Descent
 * on the probability simplex Delta_n(Q) using integer bit-losses and base-2
 * Shannon entropy Bregman divergence D_KL^(2)(w || w_prev):
 *   w'_i = w_i * 2^{-eta * loss_i} / sum_j w_j * 2^{-eta * loss_j}
 */
export function multiplicativeWeightsBase2Step(
  weights: readonly QLike[],
  integerBitLosses: readonly number[],
  etaSteps = 1,
): Q[] {
  const w = vec(weights)
  if (w.length !== integerBitLosses.length || !isSimplexVector(w)) {
    throw new RangeError('MWU_INVALID_WEIGHTS_OR_LOSSES')
  }
  if (!Number.isSafeInteger(etaSteps) || etaSteps < 0) {
    throw new RangeError('MWU_ETA_MUST_BE_NONNEGATIVE_INTEGER')
  }
  const unnorm = w.map((wi, i) => {
    const l = integerBitLosses[i]
    if (!Number.isSafeInteger(l)) throw new RangeError('MWU_LOSS_NOT_INTEGER')
    return wi.mul(Q.TWO.pow(-etaSteps * l))
  })
  const Z = Q.sum(unnorm)
  return unnorm.map((u) => u.div(Z))
}

// ---------------------------------------------------------------------------
// 4. Network Routing, Rosenthal Potential Games & Braess's Paradox
// ---------------------------------------------------------------------------

export interface AffineLatencyEdge {
  readonly id: string
  readonly from: string
  readonly to: string
  /** Latency l_e(f) = slope * f + intercept (slope >= 0, intercept >= 0) */
  readonly slope: Q
  readonly intercept: Q
}

export interface RoutingNetwork {
  readonly id: string
  readonly title: string
  readonly totalDemand: Q
  readonly edges: readonly AffineLatencyEdge[]
  /** Each path is a list of edge IDs from origin to destination */
  readonly paths: readonly {
    readonly id: string
    readonly edgeIds: readonly string[]
  }[]
}

export function computeEdgeFlows(
  network: RoutingNetwork,
  pathFlows: readonly QLike[],
): Readonly<Record<string, Q>> {
  const pf = vec(pathFlows)
  if (pf.length !== network.paths.length) throw new RangeError('ROUTING_PATH_FLOW_MISMATCH')
  const out: Record<string, Q> = Object.fromEntries(network.edges.map((e) => [e.id, Q.ZERO]))
  network.paths.forEach((p, idx) => {
    for (const eid of p.edgeIds) {
      out[eid] = (out[eid] ?? Q.ZERO).add(pf[idx])
    }
  })
  return out
}

export function evaluateEdgeLatencies(
  network: RoutingNetwork,
  edgeFlows: Readonly<Record<string, Q>>,
): Readonly<Record<string, Q>> {
  const out: Record<string, Q> = {}
  for (const e of network.edges) {
    const f = edgeFlows[e.id] ?? Q.ZERO
    out[e.id] = e.slope.mul(f).add(e.intercept)
  }
  return out
}

export function evaluatePathLatencies(
  network: RoutingNetwork,
  pathFlows: readonly QLike[],
): readonly Q[] {
  const ef = computeEdgeFlows(network, pathFlows)
  const el = evaluateEdgeLatencies(network, ef)
  return network.paths.map((p) =>
    Q.sum(p.edgeIds.map((eid) => el[eid])),
  )
}

/**
 * Exact rational Rosenthal-Beckmann continuous potential function:
 *   Phi(f) = sum_{e in E} int_0^{f_e} (a_e u + b_e) du = sum_{e in E} ((1/2) a_e f_e^2 + b_e f_e)
 * Stationary points of Phi(f) over feasible path flows are EXACTLY Wardrop equilibria!
 */
export function rosenthalPotential(
  network: RoutingNetwork,
  pathFlows: readonly QLike[],
): Q {
  const ef = computeEdgeFlows(network, pathFlows)
  return Q.sum(
    network.edges.map((e) => {
      const f = ef[e.id] ?? Q.ZERO
      return e.slope.mul(f.pow(2)).div(2).add(e.intercept.mul(f))
    }),
  )
}

export function socialTotalTravelCost(
  network: RoutingNetwork,
  pathFlows: readonly QLike[],
): Q {
  const pf = vec(pathFlows)
  const pl = evaluatePathLatencies(network, pf)
  return dot(pf, pl)
}

export function verifyWardropEquilibrium(
  network: RoutingNetwork,
  pathFlows: readonly QLike[],
): {
  readonly isWardrop: boolean
  readonly commonUsedLatency: Q
  readonly pathLatencies: readonly Q[]
  readonly potentialValue: Q
  readonly totalTravelCost: Q
} {
  const pf = vec(pathFlows)
  const validDemand = pf.every((f) => f.sign() >= 0) && Q.sum(pf).eq(network.totalDemand)
  const pathLatencies = evaluatePathLatencies(network, pf)
  const minLatency = Q.min(...pathLatencies)
  const usedEqualMin = pf.every((f, idx) => f.isZero() || pathLatencies[idx].eq(minLatency))

  return {
    isWardrop: validDemand && usedEqualMin,
    commonUsedLatency: minLatency,
    pathLatencies,
    potentialValue: rosenthalPotential(network, pf),
    totalTravelCost: socialTotalTravelCost(network, pf),
  }
}

export interface BraessParadoxWitness {
  readonly networkBefore: RoutingNetwork
  readonly networkAfter: RoutingNetwork
  readonly wardropFlowsBefore: readonly Q[]
  readonly wardropFlowsAfter: readonly Q[]
  readonly socialOptimumFlowsAfter: readonly Q[]
  readonly equilibriumLatencyBefore: Q
  readonly equilibriumLatencyAfter: Q
  readonly latencyDegradation: Q
  readonly priceOfAnarchyAfter: Q
  readonly paradoxVerified: boolean
}

/**
 * Exact rational Braess's Paradox witness on the 4-node Wheatstone-diamond network:
 * - Total flow F = 1.
 * - Before cross-link A->B: paths S-A-T and S-B-T split (1/2, 1/2), equilibrium latency = 3/2.
 * - After adding zero-cost super-fast shortcut A->B (l_AB = 0): selfish Wardrop equilibrium
 *   routes 100% of traffic along S-A-B-T, degrading EVERYONE's latency from 3/2 to 2 (PoA = 4/3)!
 */
export function buildBraessParadoxWitness(): BraessParadoxWitness {
  const baseEdges: AffineLatencyEdge[] = [
    { id: 'S->A', from: 'S', to: 'A', slope: Q.ONE, intercept: Q.ZERO },
    { id: 'A->T', from: 'A', to: 'T', slope: Q.ZERO, intercept: Q.ONE },
    { id: 'S->B', from: 'S', to: 'B', slope: Q.ZERO, intercept: Q.ONE },
    { id: 'B->T', from: 'B', to: 'T', slope: Q.ONE, intercept: Q.ZERO },
  ]

  const networkBefore: RoutingNetwork = {
    id: 'net.braess-before',
    title: 'Two-Bridge Valley Network (Before Shortcut)',
    totalDemand: Q.ONE,
    edges: baseEdges,
    paths: [
      { id: 'P_north', edgeIds: ['S->A', 'A->T'] },
      { id: 'P_south', edgeIds: ['S->B', 'B->T'] },
    ],
  }

  const networkAfter: RoutingNetwork = {
    id: 'net.braess-after',
    title: 'Wheatstone Valley Network (With Zero-Latency Shortcut A->B)',
    totalDemand: Q.ONE,
    edges: [
      ...baseEdges,
      { id: 'A->B', from: 'A', to: 'B', slope: Q.ZERO, intercept: Q.ZERO },
    ],
    paths: [
      { id: 'P_north', edgeIds: ['S->A', 'A->T'] },
      { id: 'P_south', edgeIds: ['S->B', 'B->T'] },
      { id: 'P_zigzag', edgeIds: ['S->A', 'A->B', 'B->T'] },
    ],
  }

  const wardropFlowsBefore = vec(['1/2', '1/2'])
  const wardropFlowsAfter = vec([0, 0, 1])
  const socialOptimumFlowsAfter = vec(['1/2', '1/2', 0])

  const eqBefore = verifyWardropEquilibrium(networkBefore, wardropFlowsBefore)
  const eqAfter = verifyWardropEquilibrium(networkAfter, wardropFlowsAfter)
  const optCostAfter = socialTotalTravelCost(networkAfter, socialOptimumFlowsAfter)

  const latencyDegradation = eqAfter.commonUsedLatency.sub(eqBefore.commonUsedLatency)
  const priceOfAnarchyAfter = eqAfter.totalTravelCost.div(optCostAfter)

  return {
    networkBefore,
    networkAfter,
    wardropFlowsBefore,
    wardropFlowsAfter,
    socialOptimumFlowsAfter,
    equilibriumLatencyBefore: eqBefore.commonUsedLatency,
    equilibriumLatencyAfter: eqAfter.commonUsedLatency,
    latencyDegradation,
    priceOfAnarchyAfter,
    paradoxVerified:
      eqBefore.isWardrop &&
      eqAfter.isWardrop &&
      eqAfter.commonUsedLatency.gt(eqBefore.commonUsedLatency) &&
      priceOfAnarchyAfter.eq(Q.of('4/3')),
  }
}

// ---------------------------------------------------------------------------
// 5. Cooperative Games, Shapley Attribution, VCG & Proper Scoring Rules
// ---------------------------------------------------------------------------

/**
 * Exact BigRational Shapley Value calculator over all 2^n coalitions.
 * `coalitionValue` maps a sorted comma-joined coalition key ("" for empty set) to Q.
 */
export function computeShapleyValues(
  players: readonly string[],
  coalitionValue: (coalition: readonly string[]) => QLike,
): Readonly<Record<string, Q>> {
  const n = players.length
  if (n === 0 || n > 12) {
    throw new RangeError('SHAPLEY_PLAYER_COUNT_OUT_OF_RANGE')
  }
  const emptyVal = Q.of(coalitionValue([]))
  if (!emptyVal.isZero()) {
    throw new RangeError('SHAPLEY_EMPTY_COALITION_MUST_BE_ZERO')
  }

  const nFact = factorialBig(n)
  const valCache = new Map<number, Q>()
  for (let mask = 0; mask < 1 << n; mask++) {
    const subset: string[] = []
    for (let i = 0; i < n; i++) if (mask & (1 << i)) subset.push(players[i])
    valCache.set(mask, Q.of(coalitionValue(subset)))
  }

  const result: Record<string, Q> = {}
  for (let i = 0; i < n; i++) {
    let sum = Q.ZERO
    const bitI = 1 << i
    for (let mask = 0; mask < 1 << n; mask++) {
      if (mask & bitI) continue
      let sSize = 0
      for (let k = 0; k < n; k++) if (mask & (1 << k)) sSize++
      const weight = Q.frac(factorialBig(sSize) * factorialBig(n - sSize - 1), nFact)
      const marginal = valCache.get(mask | bitI)!.sub(valCache.get(mask)!)
      sum = sum.add(weight.mul(marginal))
    }
    result[players[i]] = sum
  }
  return result
}

export interface ShapleyAxiomAudit {
  readonly efficiencyHolds: boolean
  readonly dummyPlayerHolds: boolean
  readonly symmetryHolds: boolean
  readonly additivityHolds?: boolean
  readonly grandCoalitionValue: Q
  readonly sumOfShapleyValues: Q
}

export function verifyShapleyAxioms(
  players: readonly string[],
  v: (coalition: readonly string[]) => QLike,
  shapley: Readonly<Record<string, Q>>,
  secondGameW?: (coalition: readonly string[]) => QLike,
): ShapleyAxiomAudit {
  const n = players.length
  const grandCoalitionValue = Q.of(v(players))
  const sumOfShapleyValues = Q.sum(players.map((p) => shapley[p] ?? Q.ZERO))
  const efficiencyHolds = sumOfShapleyValues.eq(grandCoalitionValue)

  // Check Dummy axiom
  let dummyPlayerHolds = true
  for (let i = 0; i < n; i++) {
    const pi = players[i]
    let isDummy = true
    for (let mask = 0; mask < 1 << n; mask++) {
      if (mask & (1 << i)) continue
      const s: string[] = []
      for (let k = 0; k < n; k++) if (mask & (1 << k)) s.push(players[k])
      if (!Q.of(v([...s, pi])).eq(Q.of(v(s)))) {
        isDummy = false
        break
      }
    }
    if (isDummy && !shapley[pi].isZero()) {
      dummyPlayerHolds = false
    }
  }

  // Check Symmetry axiom
  let symmetryHolds = true
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let symmetric = true
      for (let mask = 0; mask < 1 << n; mask++) {
        if ((mask & (1 << i)) || (mask & (1 << j))) continue
        const s: string[] = []
        for (let k = 0; k < n; k++) if (mask & (1 << k)) s.push(players[k])
        if (!Q.of(v([...s, players[i]])).eq(Q.of(v([...s, players[j]])))) {
          symmetric = false
          break
        }
      }
      if (symmetric && !shapley[players[i]].eq(shapley[players[j]])) {
        symmetryHolds = false
      }
    }
  }

  let additivityHolds: boolean | undefined
  if (secondGameW) {
    const phiW = computeShapleyValues(players, secondGameW)
    const phiSum = computeShapleyValues(players, (c) => Q.of(v(c)).add(Q.of(secondGameW(c))))
    additivityHolds = players.every((p) => phiSum[p].eq(shapley[p].add(phiW[p])))
  }

  return {
    efficiencyHolds,
    dummyPlayerHolds,
    symmetryHolds,
    additivityHolds,
    grandCoalitionValue,
    sumOfShapleyValues,
  }
}

/**
 * Multi-companion Edumon Fieldwork synergy attribution via exact Shapley value.
 */
export function attributeEdumonFieldworkSynergy(
  soloValues: Readonly<Record<string, QLike>>,
  pairwiseSynergies: Readonly<Record<string, QLike>>,
  triadBonus: QLike = 0,
): {
  readonly shapleyByCompanion: Readonly<Record<string, Q>>
  readonly audit: ShapleyAxiomAudit
} {
  const companions = Object.keys(soloValues).sort()
  const v = (coalition: readonly string[]): Q => {
    if (coalition.length === 0) return Q.ZERO
    let total = Q.sum(coalition.map((c) => Q.of(soloValues[c] ?? 0)))
    const sorted = [...coalition].sort()
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const key1 = `${sorted[i]}+${sorted[j]}`
        const key2 = `${sorted[j]}+${sorted[i]}`
        const bonus = pairwiseSynergies[key1] ?? pairwiseSynergies[key2]
        if (bonus !== undefined) total = total.add(Q.of(bonus))
      }
    }
    if (sorted.length >= 3) total = total.add(Q.of(triadBonus))
    return total
  }

  const shapleyByCompanion = computeShapleyValues(companions, v)
  const audit = verifyShapleyAxioms(companions, v, shapleyByCompanion)
  return { shapleyByCompanion, audit }
}

// ----- Vickrey / VCG Dominant-Strategy Truthfulness -------------------------

export interface VcgOutcomeResult {
  readonly chosenOutcome: string
  readonly socialWelfare: Q
  readonly paymentsByAgent: Readonly<Record<string, Q>>
  readonly utilitiesUnderTrueValuations: Readonly<Record<string, Q>>
}

/**
 * General Clarke-Groves VCG mechanism over finite outcome set X:
 * - Selects x* = argmax_{x in X} sum_i b_i(x)
 * - Charges Clarke pivot payment p_i = max_{x in X} sum_{j != i} b_j(x) - sum_{j != i} b_j(x*)
 */
export function runVCGMechanism(
  outcomes: readonly string[],
  reportedBidsByAgent: Readonly<Record<string, Readonly<Record<string, QLike>>>>,
  trueValuationsByAgent?: Readonly<Record<string, Readonly<Record<string, QLike>>>>,
): VcgOutcomeResult {
  const agents = Object.keys(reportedBidsByAgent).sort()
  if (outcomes.length === 0 || agents.length === 0) {
    throw new RangeError('VCG_EMPTY_OUTCOMES_OR_AGENTS')
  }

  const bid = (a: string, x: string): Q => Q.of(reportedBidsByAgent[a]?.[x] ?? 0)
  const trueVal = (a: string, x: string): Q =>
    Q.of((trueValuationsByAgent ?? reportedBidsByAgent)[a]?.[x] ?? 0)

  let bestOutcome = outcomes[0]
  let bestTotal = Q.sum(agents.map((a) => bid(a, bestOutcome)))
  for (let k = 1; k < outcomes.length; k++) {
    const tot = Q.sum(agents.map((a) => bid(a, outcomes[k])))
    if (tot.gt(bestTotal)) {
      bestOutcome = outcomes[k]
      bestTotal = tot
    }
  }

  const paymentsByAgent: Record<string, Q> = {}
  const utilitiesUnderTrueValuations: Record<string, Q> = {}

  for (const i of agents) {
    const others = agents.filter((a) => a !== i)
    const othersAtChosen = Q.sum(others.map((j) => bid(j, bestOutcome)))
    let bestWithoutI = Q.sum(others.map((j) => bid(j, outcomes[0])))
    for (let k = 1; k < outcomes.length; k++) {
      const s = Q.sum(others.map((j) => bid(j, outcomes[k])))
      if (s.gt(bestWithoutI)) bestWithoutI = s
    }
    const payment = bestWithoutI.sub(othersAtChosen)
    paymentsByAgent[i] = payment
    utilitiesUnderTrueValuations[i] = trueVal(i, bestOutcome).sub(payment)
  }

  return {
    chosenOutcome: bestOutcome,
    socialWelfare: Q.sum(agents.map((a) => trueVal(a, bestOutcome))),
    paymentsByAgent,
    utilitiesUnderTrueValuations,
  }
}

export function runVickreySecondPriceAuction(
  bidsByAgent: Readonly<Record<string, QLike>>,
  trueValuesByAgent?: Readonly<Record<string, QLike>>,
): VcgOutcomeResult {
  const agents = Object.keys(bidsByAgent).sort()
  const outcomes = agents.map((a) => `win:${a}`)
  const vcgBids: Record<string, Record<string, QLike>> = {}
  const vcgTrue: Record<string, Record<string, QLike>> = {}

  for (const a of agents) {
    vcgBids[a] = {}
    vcgTrue[a] = {}
    for (const out of outcomes) {
      vcgBids[a][out] = out === `win:${a}` ? bidsByAgent[a] : 0
      vcgTrue[a][out] = out === `win:${a}` ? (trueValuesByAgent ?? bidsByAgent)[a] : 0
    }
  }
  return runVCGMechanism(outcomes, vcgBids, vcgTrue)
}

export function verifyVCGDominantStrategyTruthfulness(
  outcomes: readonly string[],
  agentId: string,
  trueValuationsByAgent: Readonly<Record<string, Readonly<Record<string, QLike>>>>,
  alternativeMisreportsForAgent: readonly Readonly<Record<string, QLike>>[],
): {
  readonly truthfulUtility: Q
  readonly worstRegretFromLying: Q
  readonly dominantStrategyHolds: boolean
} {
  const truthful = runVCGMechanism(outcomes, trueValuationsByAgent, trueValuationsByAgent)
  const uTrue = truthful.utilitiesUnderTrueValuations[agentId]
  let dominant = true
  let maxLoss = Q.ZERO

  for (const lie of alternativeMisreportsForAgent) {
    const liedBids = { ...trueValuationsByAgent, [agentId]: lie }
    const liedRun = runVCGMechanism(outcomes, liedBids, trueValuationsByAgent)
    const uLie = liedRun.utilitiesUnderTrueValuations[agentId]
    if (uLie.gt(uTrue)) {
      dominant = false
    }
    const diff = uTrue.sub(uLie)
    if (diff.gt(maxLoss)) maxLoss = diff
  }

  return {
    truthfulUtility: uTrue,
    worstRegretFromLying: maxLoss,
    dominantStrategyHolds: dominant,
  }
}

// ----- Strictly Proper Scoring Rules (Brier & Log-Loss) ---------------------

/**
 * Expected Brier penalty E_{Y ~ Bern(p)}[(q - Y)^2] = p*(1-q)^2 + (1-p)*q^2.
 */
export function expectedBrierPenalty(trueBelief: QLike, reportedConfidence: QLike): Q {
  const p = Q.of(trueBelief)
  const q = Q.of(reportedConfidence)
  if (p.lt(0) || p.gt(1) || q.lt(0) || q.gt(1)) {
    throw new RangeError('PROPER_SCORING_PROBABILITY_OUT_OF_RANGE')
  }
  return p.mul(Q.ONE.sub(q).pow(2)).add(Q.ONE.sub(p).mul(q.pow(2)))
}

/**
 * Exact Brier truthfulness gap E[B(q, Y)] - E[B(p, Y)] == (q - p)^2 >= 0,
 * strictly positive whenever q != p!
 */
export function brierTruthfulnessGap(trueBelief: QLike, reportedConfidence: QLike): Q {
  const p = Q.of(trueBelief)
  const q = Q.of(reportedConfidence)
  const diff = expectedBrierPenalty(p, q).sub(expectedBrierPenalty(p, p))
  const exactSquare = q.sub(p).pow(2)
  if (!diff.eq(exactSquare)) {
    throw new Error('BRIER_ALGEBRAIC_IDENTITY_VIOLATION')
  }
  return diff
}

/**
 * Exact rational interval enclosure of the Log-Loss truthfulness gap (binary KL divergence):
 *   E_{Y ~ p}[-ln q^Y (1-q)^(1-Y)] - H(p) = D_KL(p || q) = p ln(p/q) + (1-p) ln((1-p)/(1-q))
 * Certifies strict properness (`strictlyPositive: interval.lo > 0`) without floating point!
 */
export function logLossTruthfulnessInterval(
  trueBelief: QLike,
  reportedConfidence: QLike,
): {
  readonly klInterval: RationalInterval
  readonly strictlyProperVerified: boolean
} {
  const p = Q.of(trueBelief)
  const q = Q.of(reportedConfidence)
  if (p.le(0) || p.ge(1) || q.le(0) || q.ge(1)) {
    throw new RangeError('LOG_LOSS_INTERIOR_PROBABILITY_REQUIRED')
  }
  if (p.eq(q)) {
    return { klInterval: { lo: Q.ZERO, hi: Q.ZERO }, strictlyProperVerified: true }
  }
  const term1 = lnRationalInterval(p.div(q))
  const term2 = lnRationalInterval(Q.ONE.sub(p).div(Q.ONE.sub(q)))
  const lo = p.mul(term1.lo).add(Q.ONE.sub(p).mul(term2.lo))
  const hi = p.mul(term1.hi).add(Q.ONE.sub(p).mul(term2.hi))
  return {
    klInterval: { lo, hi },
    strictlyProperVerified: lo.gt(Q.ZERO),
  }
}

/**
 * Evaluates an Edumon experiment prediction + confidence report under Brier reward
 * R(q, y) = 1 - (q - y)^2 in [0, 1], contrasting truthful incentive compatibility
 * against broken linear scoring that rewards 100% overconfidence.
 */
export function evaluateEdumonPredictionConfidence(
  trueBelief: QLike,
  reportedConfidence: QLike,
): {
  readonly expectedBrierRewardTruthful: Q
  readonly expectedBrierRewardReported: Q
  readonly brierIncentiveCompatible: boolean
  readonly naiveLinearScoreTruthful: Q
  readonly naiveLinearScoreExtremeOverconfident: Q
  readonly naiveLinearEncouragesOverconfidence: boolean
} {
  const p = Q.of(trueBelief)
  const q = Q.of(reportedConfidence)
  const rewardTrue = Q.ONE.sub(expectedBrierPenalty(p, p))
  const rewardRep = Q.ONE.sub(expectedBrierPenalty(p, q))

  // Broken linear score S_lin(q, Y) = q*Y + (1-q)*(1-Y)
  const linTrue = p.mul(p).add(Q.ONE.sub(p).pow(2))
  const extremeQ = p.ge(Q.HALF) ? Q.ONE : Q.ZERO
  const linExtreme = p.mul(extremeQ).add(Q.ONE.sub(p).mul(Q.ONE.sub(extremeQ)))

  return {
    expectedBrierRewardTruthful: rewardTrue,
    expectedBrierRewardReported: rewardRep,
    brierIncentiveCompatible: p.eq(q) ? rewardTrue.eq(rewardRep) : rewardTrue.gt(rewardRep),
    naiveLinearScoreTruthful: linTrue,
    naiveLinearScoreExtremeOverconfident: linExtreme,
    naiveLinearEncouragesOverconfidence: !p.eq(Q.HALF) && !p.isZero() && !p.eq(Q.ONE)
      ? linExtreme.gt(linTrue)
      : false,
  }
}

// ---------------------------------------------------------------------------
// 6. Cross-Disciplinary Game Theory Graph Spine (Nodes, Isomorphisms, Obstructions)
// ---------------------------------------------------------------------------

export const GAME_THEORY_SPINE_ID = 'game-theory-strategic-systems' as const

function decayForTier(tier: ComplexityTier): DecaySpec {
  const halfLifeByTier: Record<ComplexityTier, number> = {
    1: 365,
    2: 240,
    3: 180,
    4: 120,
    5: 90,
    6: 60,
  }
  return {
    disuse: {
      decayClass: tier <= 3 ? 'C' : 'D',
      halfLifeDays: halfLifeByTier[tier],
      retentionFloor: tier <= 2 ? 0.55 : 0.25,
    },
  }
}

export const FEYNMAN_INVARIANT_NODES: readonly InvariantNode[] = [
  {
    kind: 'invariant',
    id: 'inv.strategic-dominance',
    title: 'Strategic Dominance & Individual vs Collective Incentive Alignment',
    summary:
      'Separates strictly dominant individual actions from Pareto-efficient collective outcomes when externalities are unpriced.',
    structuralStatement:
      'A_{i*, j} > A_{i, j} for all j => x_{i*} = 0 in every best response; Nash fixed point need not maximize sum_k U_k.',
    operatorSignature: 'DominancePrune(A, B)',
    complexityTier: 2,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(2),
    probeIds: ['probe.feynman.prisoners-dilemma-stag-hunt'],
    axiomIds: ['fp.nash.ax-expected-payoff', 'fp.nash.ax-best-response'],
    projections: [
      {
        lens: 'edumon-world',
        title: 'Sunleaf Battle Move Anticipation & Nursery Commons',
        phenomenon: 'Choosing dominant battle shields vs shared garden irrigation.',
        observables: ['net HP swing', 'shared crop yield'],
        portalId: 'portal.feynman.sunleaf-battle-anticipation',
      },
      {
        lens: 'economic-social',
        title: 'Commons Dilemma & Trust Coordination',
        phenomenon: 'Prisoner\'s Dilemma defection trap vs Stag Hunt risk-dominant coordination.',
        observables: ['individual payoff', 'social surplus'],
        portalId: 'portal.feynman.prisoners-dilemma-commons',
      },
    ],
    tags: ['feynman', 'game-theory', 'dominance'],
  },
  {
    kind: 'invariant',
    id: 'inv.backward-induction-subgame',
    title: 'Backward Induction & Subgame-Perfect Sequential Rationality',
    summary:
      'Eliminates non-credible off-path threats by folding optimal continuation values backward from terminal leaves.',
    structuralStatement:
      'V(u) = argmax_{a in A(u)} V_{player(u)}(child(u, a)) for every subgame root u (on and off equilibrium path).',
    operatorSignature: 'BellmanSubgameFold(T)',
    complexityTier: 3,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(3),
    probeIds: ['probe.feynman.backward-induction-spe'],
    projections: [
      {
        lens: 'strategic-game-theory',
        title: 'Sequential Credibility & Entry Deterrence',
        phenomenon: 'Empty threats collapse once a subgame is actually reached.',
        observables: ['continuation value', 'chosen branch'],
        portalId: 'portal.feynman.sequential-grove-entry',
      },
      {
        lens: 'edumon-world',
        title: 'Multi-Turn Sunleaf Foe Cycle Lookahead',
        phenomenon: 'Planning precision 1-HP spare + orb throw across the 3-turn Strike/Big-hit/Light-tap loop.',
        observables: ['foe remaining HP', 'turn index mod 3'],
        portalId: 'portal.feynman.sunleaf-battle-anticipation',
      },
    ],
    tags: ['feynman', 'game-theory', 'backward-induction'],
  },
  {
    kind: 'invariant',
    id: 'inv.nash-fixed-point-indifference',
    title: 'Mixed-Strategy Nash Equilibrium & Support Indifference Principle',
    summary:
      'In cyclic or adversarial games without pure equilibria, randomized strategies stabilize where every active action yields identical expected payoff.',
    structuralStatement:
      'For all i in supp(x*): (A y*)_i = max_k (A y*)_k; for all j in supp(y*): (x*^T B)_j = max_l (x*^T B)_l.',
    operatorSignature: 'SimplexComplementarity(A, B) =#= 0',
    complexityTier: 4,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(4),
    probeIds: ['probe.feynman.mixed-nash-exact', 'probe.feynman.teachback-nash'],
    axiomIds: ['fp.nash.ax-simplex-counting', 'fp.nash.ax-best-response'],
    projections: [
      {
        lens: 'strategic-game-theory',
        title: 'Support Indifference Linear System',
        phenomenon: 'Opponent mixes to make you indifferent across your active moves.',
        observables: ['action frequencies', 'expected payoff vector'],
        portalId: 'portal.feynman.tactical-mixed-equilibrium',
      },
    ],
    tags: ['feynman', 'game-theory', 'nash-equilibrium'],
  },
  {
    kind: 'invariant',
    id: 'inv.minimax-saddle-duality',
    title: 'von Neumann Minimax Saddle-Point & Linear-Programming Duality',
    summary:
      'Unifies two-player zero-sum game value, primal-dual LP optimality certificates, and worst-case adversarial ML min-max robustness.',
    structuralStatement:
      'max_{x in Delta_m} min_{y in Delta_n} x^T A y = min_{y in Delta_n} max_{x in Delta_m} x^T A y <=> b^T z* - c^T u* = 0.',
    operatorSignature: 'SaddleDuality(A) <=>',
    complexityTier: 5,
    isFrontier: true,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(5),
    probeIds: ['probe.feynman.minimax-lp-exact', 'probe.feynman.transfer-minimax-lp'],
    projections: [
      {
        lens: 'strategic-game-theory',
        title: 'Zero-Sum Game Value & Nature-as-Opponent Stress Test',
        phenomenon: 'Worst-case Nature counterexamples certify robust hypotheses.',
        observables: ['maximin floor', 'minimax ceiling'],
        portalId: 'portal.feynman.nature-adversarial-game',
      },
      {
        lens: 'computational-ml',
        title: 'Adversarial Min-Max Robust Optimization & Primal-Dual LP',
        phenomenon: 'Saddle-point robust loss min_theta max_delta L(theta, x + delta) and zero LP duality gap.',
        observables: ['duality gap', 'dual certificate vector'],
        portalId: 'portal.feynman.ml-adversarial-saddle',
      },
    ],
    tags: ['feynman', 'game-theory', 'minimax', 'frontier'],
  },
  {
    kind: 'invariant',
    id: 'inv.replicator-entropic-mirror-descent',
    title: 'Evolutionary Replicator Dynamics, ESS & Entropic Mirror Descent',
    summary:
      'Unifies Maynard Smith biological selection dynamics and ESS invasion barriers with Multiplicative Weights (Hedge) / KL-Bregman Mirror Descent on the simplex.',
    structuralStatement:
      'dx_i/dt = x_i ((Ax)_i - x^T A x); w^{(t+1)} = argmin_{w in Delta} {<l, w> + (1/eta) D_KL(w || w^{(t)})}.',
    operatorSignature: 'SimplexEntropicFlow(A) (+-0)',
    complexityTier: 5,
    isFrontier: true,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(5),
    probeIds: [
      'probe.feynman.ess-sylvester-exact',
      'probe.feynman.transfer-replicator-hedge',
      'probe.feynman.sampled-hedge-regret',
    ],
    projections: [
      {
        lens: 'life-sciences-physiology',
        title: 'Clonal Strain Competition & Evolutionarily Stable Strategies (bi0)',
        phenomenon: 'Differential reproductive fitness shifts strain frequencies and resists mutant invasion.',
        observables: ['strain frequency x_i', 'invasion curvature -(y-x*)^T A (y-x*)'],
        portalId: 'portal.feynman.bi0-replicator-ecology',
      },
      {
        lens: 'computational-ml',
        title: 'Multiplicative Weights Update (Hedge) & Entropic Mirror Descent',
        phenomenon: 'Exponentially down-weighting high-loss experts minimizes regret on the simplex.',
        observables: ['expert weights w_i', 'cumulative regret'],
        portalId: 'portal.feynman.ml-hedge-mirror-descent',
      },
    ],
    tags: ['feynman', 'game-theory', 'evolutionary', 'mirror-descent', 'frontier'],
  },
  {
    kind: 'invariant',
    id: 'inv.rosenthal-potential-wardrop',
    title: 'Rosenthal Potential Congestion Games & Braess Paradox Obstruction',
    summary:
      'Selfish routing minimizes Rosenthal potential rather than total social latency, allowing a zero-cost shortcut to degrade everyone\'s travel time.',
    structuralStatement:
      'Wardrop equilibrium minimizes Phi(f) = sum_e int_0^{f_e} l_e(u) du != sum_e f_e l_e(f_e) (PoA = 4/3 for affine latencies).',
    operatorSignature: 'PotentialFlow(G, l) [o]',
    complexityTier: 4,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(4),
    probeIds: [
      'probe.feynman.braess-paradox-exact',
      'probe.feynman.transfer-potential-kirchhoff',
      'probe.feynman.anchor-replicator-braess',
    ],
    projections: [
      {
        lens: 'strategic-game-theory',
        title: 'Selfish Routing & Braess Wheatstone Diamond',
        phenomenon: 'Adding a fast cross-bridge shifts selfish traffic into a worse bottleneck for all.',
        observables: ['path latency', 'Price of Anarchy'],
        portalId: 'portal.feynman.braess-routing-network',
      },
      {
        lens: 'engineering-systems',
        title: 'Kirchhoff / Hydraulic Minimum-Power Potential Network',
        phenomenon: 'Linear resistor currents minimize Thomson-Dirichlet dissipated power potential.',
        observables: ['branch current', 'node voltage drop'],
        portalId: 'portal.feynman.kirchhoff-power-network',
      },
    ],
    tags: ['feynman', 'game-theory', 'braess-paradox', 'potential-games'],
  },
  {
    kind: 'invariant',
    id: 'inv.shapley-marginal-symmetry',
    title: 'Shapley Marginal Attribution & Symmetric Coalition Credit',
    summary:
      'Uniquely attributes multi-agent synergy by averaging marginal contributions over all arrival permutations, satisfying efficiency, symmetry, dummy, and additivity.',
    structuralStatement:
      'phi_i(v) = sum_{S subseteq N\\{i}} (|S|!(n-|S|-1)!/n!) (v(S U {i}) - v(S)), sum_i phi_i(v) = v(N).',
    operatorSignature: 'ShapleyAverage(v) =#=',
    complexityTier: 4,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(4),
    probeIds: ['probe.feynman.shapley-exact', 'probe.feynman.transfer-shapley-ml'],
    projections: [
      {
        lens: 'edumon-world',
        title: 'Multi-Companion Fieldwork Synergy Credit',
        phenomenon: 'Fairly splitting discovery credit when Spriglet, Cindrift, and Rillip unlock a combined field project.',
        observables: ['solo output', 'coalition synergy bonus'],
        portalId: 'portal.feynman.fieldwork-shapley-synergy',
      },
      {
        lens: 'computational-ml',
        title: 'Exact Shapley Feature & Training-Data Valuation',
        phenomenon: 'Attributing model prediction gain across interacting input features.',
        observables: ['ablation coalition score', 'feature attribution phi_i'],
        portalId: 'portal.feynman.ml-shapley-attribution',
      },
    ],
    tags: ['feynman', 'game-theory', 'shapley'],
  },
  {
    kind: 'invariant',
    id: 'inv.proper-scoring-truthfulness',
    title: 'Incentive-Compatible Mechanism Design (VCG & Strictly Proper Scoring)',
    summary:
      'Aligns private self-interest with truthful reporting via Clarke externality pivot payments and strictly convex Bregman scoring rules (Brier & log-loss).',
    structuralStatement:
      'E_{Y~p}[S(q, Y)] - E_{Y~p}[S(p, Y)] = D_psi(p || q) > 0 for q != p; u_i(v_i, b_{-i}) >= u_i(b_i, b_{-i}) under VCG.',
    operatorSignature: 'TruthfulBregmanPivot(v, p) _|T',
    complexityTier: 5,
    isFrontier: true,
    spineIds: [GAME_THEORY_SPINE_ID],
    decay: decayForTier(5),
    probeIds: ['probe.feynman.vcg-proper-scoring-exact'],
    projections: [
      {
        lens: 'edumon-world',
        title: 'Honest Confidence Reporting in Sunleaf Experiment Predictions',
        phenomenon: 'Brier and log-loss rewards maximize expected score strictly when you state your true belief.',
        observables: ['stated confidence q', 'Brier regret (q - p)^2'],
        portalId: 'portal.feynman.honest-prediction-scoring',
      },
      {
        lens: 'economic-social',
        title: 'Vickrey Second-Price & VCG Pivot Auctions',
        phenomenon: 'Paying your externality on others makes truthful bidding a dominant strategy.',
        observables: ['Clarke pivot payment', 'bidder net utility'],
        portalId: 'portal.feynman.vcg-externality-mechanism',
      },
    ],
    tags: ['feynman', 'game-theory', 'mechanism-design', 'proper-scoring', 'frontier'],
  },
] as const

export const FEYNMAN_PORTAL_NODES: readonly DomainPortal[] = [
  {
    kind: 'portal',
    id: 'portal.feynman.sunleaf-battle-anticipation',
    title: 'Sunleaf Battle Move Anticipation & Fair Turn-Taking',
    summary:
      'Anticipating the 3-turn Strike / Big hit / Light tap cycle in Sunleaf encounters to time shields, dodges, and 1-HP precision captures.',
    lens: 'edumon-world',
    complexityTier: 1,
    invariantIds: ['inv.strategic-dominance', 'inv.backward-induction-subgame'],
    sourceSystem: 'feynman',
    source: { system: 'edumon', ref: 'battle:intent-cycle' },
    edumonRef: { entityKind: 'move', companionId: 'luna', moveIndex: 3 },
    phenomenon: 'Foe telegraphs Strike, Big hit, and Light tap across turns while companions choose strikes, shields, or signature dodges.',
    observables: ['foe intent banner', 'shielded damage', 'catch certainty threshold'],
    validRegime: 'Turn-based deterministic and hidden-stance encounters',
    decay: decayForTier(1),
    probeIds: ['probe.feynman.prisoners-dilemma-stag-hunt'],
    tags: ['feynman', 'edumon-battle', 'elementary-entry'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.prisoners-dilemma-commons',
    title: 'Sunleaf Shared Irrigation Commons & Stag Hunt Expedition',
    summary:
      'Contrasts Prisoner\'s Dilemma selfish hoarding against Stag Hunt trust vs risk dominance in two-partner valley projects.',
    lens: 'economic-social',
    complexityTier: 2,
    invariantIds: ['inv.strategic-dominance'],
    sourceSystem: 'feynman',
    source: { system: 'feynman', ref: 'portal:commons-coordination' },
    phenomenon: 'Dominant defection traps vs high-reward cooperative expeditions requiring mutual trust.',
    observables: ['dominant strategy', 'Pareto gap', 'risk-dominance threshold'],
    validRegime: '2x2 simultaneous non-cooperative games',
    decay: decayForTier(2),
    probeIds: ['probe.feynman.prisoners-dilemma-stag-hunt'],
    tags: ['feynman', 'coordination', 'elementary-entry'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.sequential-grove-entry',
    title: 'Sequential Grove Entry & Non-Credible Threats',
    summary:
      'Decision-tree analysis showing why empty threats collapse once an entrant actually steps into the grove.',
    lens: 'strategic-game-theory',
    complexityTier: 3,
    invariantIds: ['inv.backward-induction-subgame'],
    sourceSystem: 'feynman',
    phenomenon: 'Backward induction prunes non-credible threats off the equilibrium path.',
    observables: ['subgame continuation payoff', 'credible branch'],
    validRegime: 'Finite sequential perfect-information trees',
    decay: decayForTier(3),
    probeIds: ['probe.feynman.backward-induction-spe'],
    tags: ['feynman', 'extensive-form'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.tactical-mixed-equilibrium',
    title: 'Hidden-Stance Randomization & Indifference Balance',
    summary:
      'Exact rational mixed strategies in cyclic Strike / Shield / Feint encounters where predictability is punished.',
    lens: 'strategic-game-theory',
    complexityTier: 4,
    invariantIds: ['inv.nash-fixed-point-indifference'],
    sourceSystem: 'feynman',
    phenomenon: 'Mixing actions to keep the opponent indifferent across active counter-moves.',
    observables: ['support probabilities', 'equalized expected payoffs'],
    validRegime: 'Finite normal-form games under independent randomization',
    decay: decayForTier(4),
    probeIds: ['probe.feynman.mixed-nash-exact', 'probe.feynman.teachback-nash'],
    tags: ['feynman', 'mixed-nash'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.nature-adversarial-game',
    title: 'Nature as Adversarial Opponent (Boundary Hypothesis Stress-Test)',
    summary:
      'Treats scientific experiment design as a zero-sum game where Nature selects the worst-case boundary counterexample against a naive hypothesis.',
    lens: 'strategic-game-theory',
    complexityTier: 5,
    invariantIds: ['inv.minimax-saddle-duality'],
    sourceSystem: 'feynman',
    phenomenon: 'Maximin hypothesis testing against Nature\'s worst-case regime selection.',
    observables: ['worst-case regret', 'saddle-point game value'],
    validRegime: 'Bilinear / convex-concave saddle domains',
    decay: decayForTier(5),
    probeIds: ['probe.feynman.minimax-lp-exact', 'probe.feynman.transfer-minimax-lp'],
    tags: ['feynman', 'minimax', 'adversarial-nature'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.ml-adversarial-saddle',
    title: 'Adversarial Robust ML & Primal-Dual LP Saddle Certificate',
    summary:
      'Zero-gap primal-dual linear programming certificate and min-max adversarial robustness in machine learning.',
    lens: 'computational-ml',
    complexityTier: 5,
    invariantIds: ['inv.minimax-saddle-duality'],
    sourceSystem: 'feynman',
    phenomenon: 'Primal-dual LP variables certify optimal robust defense against adversarial perturbations.',
    observables: ['primal objective c^T u', 'dual bound b^T z', 'duality gap'],
    validRegime: 'Feasible linear programs and convex-concave min-max losses',
    decay: decayForTier(5),
    probeIds: ['probe.feynman.minimax-lp-exact', 'probe.feynman.transfer-minimax-lp'],
    tags: ['feynman', 'ml-robustness', 'lp-duality'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.bi0-replicator-ecology',
    title: 'Ecological Clonal Competition & ESS Invasion Barriers (bi0)',
    summary:
      'Microbial and ecological population dynamics under frequency-dependent payoffs and Maynard Smith ESS stability.',
    lens: 'life-sciences-physiology',
    complexityTier: 5,
    invariantIds: ['inv.replicator-entropic-mirror-descent'],
    sourceSystem: 'feynman',
    source: { system: 'feynman', ref: 'Foundation-0/bi0:replicator-ess' },
    phenomenon: 'Above-average fitness strains expand proportionally while ESS curvature repels mutant invasions.',
    observables: ['strain share x_i(t)', 'mean population fitness x^T A x'],
    validRegime: 'Large well-mixed populations with positive interior support',
    decay: decayForTier(5),
    probeIds: ['probe.feynman.ess-sylvester-exact', 'probe.feynman.transfer-replicator-hedge'],
    tags: ['feynman', 'bi0', 'evolutionary-dynamics'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.ml-hedge-mirror-descent',
    title: 'Multiplicative Weights Update (Hedge) & Entropic Mirror Descent',
    summary:
      'Online expert aggregation and KL-regularized mirror descent on the probability simplex.',
    lens: 'computational-ml',
    complexityTier: 5,
    invariantIds: ['inv.replicator-entropic-mirror-descent'],
    sourceSystem: 'feynman',
    phenomenon: 'Multiplicative loss discounting matches discrete biological clonal selection.',
    observables: ['simplex weights w_i', 'regret against best expert'],
    validRegime: 'Interior simplex weights w_i > 0 with bounded losses',
    decay: decayForTier(5),
    probeIds: ['probe.feynman.transfer-replicator-hedge', 'probe.feynman.sampled-hedge-regret'],
    tags: ['feynman', 'mirror-descent', 'online-learning'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.braess-routing-network',
    title: 'Valley Bridge Congestion & Braess\'s Paradox Counterexample',
    summary:
      'Selfish path selection on a 4-node diamond network where opening an instant cross-bridge slows every commuter from 3/2 to 2.',
    lens: 'strategic-game-theory',
    complexityTier: 4,
    invariantIds: ['inv.rosenthal-potential-wardrop'],
    sourceSystem: 'feynman',
    phenomenon: 'Wardrop equilibrium minimizes Rosenthal potential rather than total travel time.',
    observables: ['path flow split', 'commuter latency', 'Price of Anarchy 4/3'],
    validRegime: 'Non-atomic congestion games with affine non-decreasing edge latencies',
    decay: decayForTier(4),
    probeIds: [
      'probe.feynman.braess-paradox-exact',
      'probe.feynman.transfer-potential-kirchhoff',
      'probe.feynman.anchor-replicator-braess',
    ],
    tags: ['feynman', 'braess-paradox', 'routing'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.kirchhoff-power-network',
    title: 'Kirchhoff-Thomson Minimum-Power Resistor & Vascular Network',
    summary:
      'Current distribution in linear resistor and vascular networks minimizes quadratic dissipated power potential.',
    lens: 'engineering-systems',
    complexityTier: 4,
    invariantIds: ['inv.rosenthal-potential-wardrop'],
    sourceSystem: 'feynman',
    phenomenon: 'Equal voltage drop across parallel active branches matches Wardrop equal-latency equilibrium.',
    observables: ['branch current i_e', 'half-power potential sum (1/2) R_e i_e^2'],
    validRegime: 'Ohmic linear resistance networks (zero constant offset b_e = 0)',
    decay: decayForTier(4),
    probeIds: ['probe.feynman.transfer-potential-kirchhoff'],
    tags: ['feynman', 'kirchhoff', 'potential-isomorphism'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.fieldwork-shapley-synergy',
    title: 'Multi-Companion Sunleaf Fieldwork Synergy Attribution',
    summary:
      'Exact Shapley credit division across Spriglet, Cindrift, and Rillip when joint fieldwork unlocks superadditive project bonuses.',
    lens: 'edumon-world',
    complexityTier: 3,
    invariantIds: ['inv.shapley-marginal-symmetry'],
    sourceSystem: 'feynman',
    edumonRef: { entityKind: 'fieldwork_project', companionId: 'pip', projectId: 'nursery' },
    phenomenon: 'Averaging marginal contributions across every arrival order rewards true synergy and gives zero to dummy passengers.',
    observables: ['marginal project gain', 'Shapley share phi_i'],
    validRegime: 'Transferable-utility coalition games v(empty) = 0',
    decay: decayForTier(3),
    probeIds: ['probe.feynman.shapley-exact', 'probe.feynman.transfer-shapley-ml'],
    tags: ['feynman', 'fieldwork', 'shapley'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.ml-shapley-attribution',
    title: 'Exact Shapley Feature & Data Valuation in ML',
    summary:
      'Coalitional ablation attribution assigning exact prediction credit across interacting ML features.',
    lens: 'computational-ml',
    complexityTier: 4,
    invariantIds: ['inv.shapley-marginal-symmetry'],
    sourceSystem: 'feynman',
    phenomenon: 'Interacting features (e.g. XOR / conjunctive cues) receive symmetric credit summing to total model lift.',
    observables: ['subset model accuracy v(S)', 'feature Shapley value phi_i'],
    validRegime: 'Exact subset evaluation over feature coalitions',
    decay: decayForTier(4),
    probeIds: ['probe.feynman.transfer-shapley-ml'],
    tags: ['feynman', 'ml-explainability', 'shapley'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.honest-prediction-scoring',
    title: 'Honest Confidence Scoring in Sunleaf Predictions (Brier & Log-Loss)',
    summary:
      'Incentive-compatible confidence reporting for Edumon science predictions where Brier and log-loss penalize bluffing by exact Bregman divergence.',
    lens: 'edumon-world',
    complexityTier: 3,
    invariantIds: ['inv.proper-scoring-truthfulness'],
    sourceSystem: 'feynman',
    edumonRef: { entityKind: 'fieldwork_skill', companionId: 'dew', projectId: 'mist' },
    phenomenon: 'Reporting true belief p uniquely minimizes expected Brier penalty (q - p)^2 and KL log-loss gap.',
    observables: ['reported probability q', 'expected Brier score'],
    validRegime: 'Strictly proper Bregman scoring rules',
    decay: decayForTier(3),
    probeIds: ['probe.feynman.vcg-proper-scoring-exact'],
    tags: ['feynman', 'calibration', 'proper-scoring'],
  },
  {
    kind: 'portal',
    id: 'portal.feynman.vcg-externality-mechanism',
    title: 'Vickrey Second-Price & Clarke-Groves VCG Mechanism',
    summary:
      'Truthful resource allocation where each participant pays the exact externality their presence imposes on others.',
    lens: 'economic-social',
    complexityTier: 5,
    invariantIds: ['inv.proper-scoring-truthfulness'],
    sourceSystem: 'feynman',
    phenomenon: 'Decoupling payment from one\'s own bid eliminates any gain from shading or exaggerating valuations.',
    observables: ['winning allocation x*', 'Clarke pivot tax p_i'],
    validRegime: 'Quasilinear utilities u_i = v_i(x) - p_i without bidder collusion',
    decay: decayForTier(5),
    probeIds: ['probe.feynman.vcg-proper-scoring-exact'],
    tags: ['feynman', 'vcg', 'mechanism-design'],
  },
] as const

export const FEYNMAN_NODES: readonly GraphNode[] = [
  ...FEYNMAN_INVARIANT_NODES,
  ...FEYNMAN_PORTAL_NODES,
] as const

// ---------------------------------------------------------------------------
// 7. Gate 5 Executable Cross-Domain Isomorphisms
// ---------------------------------------------------------------------------

export interface ZeroSumPositiveGameState {
  /** Strictly positive payoff matrix A' in Q^{2x2} */
  readonly matrix: QMat
  readonly rowMix: readonly Q[]
  readonly colMix: readonly Q[]
  /** Positive game value v' = x^T A' y */
  readonly value: Q
}

export interface PrimalDualLpSaddleState {
  readonly constraintMatrix: QMat
  /** Primal vector u = y / v' maximizing 1^T u s.t. A' u <= 1 */
  readonly primalU: readonly Q[]
  /** Dual vector z = x / v' minimizing 1^T z s.t. A'^T z >= 1 */
  readonly dualZ: readonly Q[]
  /** Common LP objective 1^T u = 1 / v' */
  readonly objectiveReciprocal: Q
}

/**
 * Gate 5 Isomorphism 1:
 * Zero-sum minimax saddle-point scaling <-> Primal-Dual LP optimality certificate.
 * Operator Phi scales payoff intensities by factor 2 (halving primal/dual LP ray lengths).
 * Breakdown witness: non-positive / unshifted zero-value game v' = 0 causes singularity in LP reciprocation 1/v'.
 */
export const ISO_MINIMAX_LP_SADDLE = defineIsomorphism<
  ZeroSumPositiveGameState,
  PrimalDualLpSaddleState
>({
  id: 'iso.feynman.minimax-lp-saddle',
  title: 'von Neumann Zero-Sum Minimax <-> Primal-Dual Linear Programming Saddle Duality',
  invariantId: 'inv.minimax-saddle-duality',
  sourceNodeId: 'portal.feynman.nature-adversarial-game',
  targetNodeId: 'portal.feynman.ml-adversarial-saddle',
  sourceLens: 'strategic-game-theory',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Strictly positive zero-sum matrix game saddle state (A\', x*, y*, v\' > 0)',
  targetStateDescription: 'Primal-dual LP saddle certificate (A\', u* = y*/v\', z* = x*/v\', 1/v\')',
  validRegime: 'Convex-concave bilinear saddle games shifted to strictly positive value v\' > 0',
  oracleClass: 'exact',
  mapForward: (s) => {
    if (s.value.le(Q.ZERO)) {
      throw new RangeError('LP_RECIPROCATION_NONPOSITIVE_GAME_VALUE')
    }
    return {
      constraintMatrix: s.matrix.map((r) => [...r]),
      primalU: s.colMix.map((y) => y.div(s.value)),
      dualZ: s.rowMix.map((x) => x.div(s.value)),
      objectiveReciprocal: s.value.inv(),
    }
  },
  mapInverse: (t) => {
    const v = t.objectiveReciprocal.inv()
    return {
      matrix: t.constraintMatrix.map((r) => [...r]),
      rowMix: t.dualZ.map((z) => z.mul(v)),
      colMix: t.primalU.map((u) => u.mul(v)),
      value: v,
    }
  },
  phiA: (s) => ({
    matrix: mscale(s.matrix, 2),
    rowMix: [...s.rowMix],
    colMix: [...s.colMix],
    value: s.value.mul(2),
  }),
  phiB: (t) => ({
    constraintMatrix: mscale(t.constraintMatrix, 2),
    primalU: t.primalU.map((u) => u.div(2)),
    dualZ: t.dualZ.map((z) => z.div(2)),
    objectiveReciprocal: t.objectiveReciprocal.div(2),
  }),
  equalsB: (l, r) =>
    l.objectiveReciprocal.eq(r.objectiveReciprocal) &&
    veq(l.primalU, r.primalU) &&
    veq(l.dualZ, r.dualZ) &&
    l.constraintMatrix.every((row, i) => veq(row, r.constraintMatrix[i])),
  equalsA: (l, r) =>
    l.value.eq(r.value) &&
    veq(l.rowMix, r.rowMix) &&
    veq(l.colMix, r.colMix) &&
    l.matrix.every((row, i) => veq(row, r.matrix[i])),
  testStates: [
    {
      matrix: mat([
        [3, 1],
        [1, 3],
      ]),
      rowMix: vec(['1/2', '1/2']),
      colMix: vec(['1/2', '1/2']),
      value: Q.TWO,
    },
    {
      matrix: mat([
        [4, 1],
        [2, 3],
      ]),
      rowMix: vec(['1/4', '3/4']),
      colMix: vec(['1/2', '1/2']),
      value: Q.of('5/2'),
    },
  ],
  breakdownWitness: {
    description:
      'Non-convex-concave quadratic game perturbation creates a strict maximin < minimax duality gap (+1 gap above bilinear 2*v scaling), breaking primal-dual LP zero-gap reciprocation.',
    violatedAssumption: 'Convex-concave bilinear minimax saddle equality (zero duality gap)',
    stateA: {
      matrix: mat([
        [3, 1],
        [1, 3],
      ]),
      rowMix: vec(['1/2', '1/2']),
      colMix: vec(['1/2', '1/2']),
      value: Q.TWO,
    },
    brokenPhiA: (s) => ({
      matrix: mscale(s.matrix, 2),
      rowMix: [...s.rowMix],
      colMix: [...s.colMix],
      // Non-convex-concave minimax penalty introduces a +1 duality gap
      value: s.value.mul(2).add(Q.ONE),
    }),
  },
})

export interface ClonalPopulationState {
  /** Total clonal population count M > 0 */
  readonly totalMass: Q
  /** Strain proportions x in Delta_n(Q) */
  readonly strainShares: readonly Q[]
  /** Generation doubling exponents g_i in Z */
  readonly doublingRates: readonly number[]
}

export interface HedgeMirrorDescentState {
  /** Tracked partition normalizer Z > 0 */
  readonly partitionMass: Q
  /** Expert simplex distribution w in Delta_n(Q) */
  readonly expertWeights: readonly Q[]
  /** Integer bit-losses l_i = -g_i in Z */
  readonly bitLosses: readonly number[]
}

/**
 * Gate 5 Isomorphism 2:
 * Discrete-generation biological clonal selection (`bi0`) <-> Multiplicative Weights
 * Update (Hedge) / Base-2 Entropic Mirror Descent (`computational-ml`).
 * Breakdown witness: density-dependent carrying-capacity crowding in ecology adds a
 * non-multiplicative quadratic penalty -c * x_i^2 that breaks pure Hedge equivalence.
 */
export const ISO_REPLICATOR_HEDGE_MIRROR_DESCENT = defineIsomorphism<
  ClonalPopulationState,
  HedgeMirrorDescentState
>({
  id: 'iso.feynman.replicator-hedge-mirror',
  title: 'Ecological Clonal Selection (bi0) <-> Multiplicative Weights / Entropic Mirror Descent',
  invariantId: 'inv.replicator-entropic-mirror-descent',
  sourceNodeId: 'portal.feynman.bi0-replicator-ecology',
  targetNodeId: 'portal.feynman.ml-hedge-mirror-descent',
  sourceLens: 'life-sciences-physiology',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Clonal population total mass M, strain frequencies x_i, and integer doubling rates g_i',
  targetStateDescription: 'Partition mass Z, simplex expert weights w_i, and integer bit-losses l_i = -g_i',
  validRegime: 'Density-independent exponential clonal replication on positive interior simplex support',
  oracleClass: 'exact',
  mapForward: (bio) => ({
    partitionMass: bio.totalMass,
    expertWeights: [...bio.strainShares],
    bitLosses: bio.doublingRates.map((g) => -g),
  }),
  mapInverse: (ml) => ({
    totalMass: ml.partitionMass,
    strainShares: [...ml.expertWeights],
    doublingRates: ml.bitLosses.map((l) => -l),
  }),
  phiA: (bio) => {
    const grown = bio.strainShares.map((xi, i) =>
      bio.totalMass.mul(xi).mul(Q.TWO.pow(bio.doublingRates[i])),
    )
    const nextMass = Q.sum(grown)
    return {
      totalMass: nextMass,
      strainShares: grown.map((n) => n.div(nextMass)),
      doublingRates: [...bio.doublingRates],
    }
  },
  phiB: (ml) => {
    const unnorm = ml.expertWeights.map((wi, i) => wi.mul(Q.TWO.pow(-ml.bitLosses[i])))
    const factor = Q.sum(unnorm)
    return {
      partitionMass: ml.partitionMass.mul(factor),
      expertWeights: multiplicativeWeightsBase2Step(ml.expertWeights, ml.bitLosses, 1),
      bitLosses: [...ml.bitLosses],
    }
  },
  equalsB: (l, r) =>
    l.partitionMass.eq(r.partitionMass) &&
    veq(l.expertWeights, r.expertWeights) &&
    l.bitLosses.length === r.bitLosses.length &&
    l.bitLosses.every((v, i) => v === r.bitLosses[i]),
  equalsA: (l, r) =>
    l.totalMass.eq(r.totalMass) &&
    veq(l.strainShares, r.strainShares) &&
    l.doublingRates.length === r.doublingRates.length &&
    l.doublingRates.every((v, i) => v === r.doublingRates[i]),
  testStates: [
    {
      totalMass: Q.of(100),
      strainShares: vec(['1/2', '1/4', '1/4']),
      doublingRates: [1, 0, -1],
    },
    {
      totalMass: Q.of(64),
      strainShares: vec(['1/8', '3/8', '1/2']),
      doublingRates: [2, 1, 0],
    },
  ],
  breakdownWitness: {
    description:
      'Crowded resource saturation (self-limiting carrying-capacity penalty proportional to strain share squared) alters ecological shares away from pure log-linear Hedge updates.',
    violatedAssumption: 'Density-independent log-linear fitness (no intra-strain crowding penalty)',
    stateA: {
      totalMass: Q.of(100),
      strainShares: vec(['3/4', '1/4']),
      doublingRates: [1, 1],
    },
    brokenPhiA: (bio) => {
      // Crowded strain 0 suffers self-inhibition (1 - x_0/2)
      const crowded = bio.strainShares.map((xi, i) =>
        bio.totalMass
          .mul(xi)
          .mul(Q.TWO.pow(bio.doublingRates[i]))
          .mul(Q.ONE.sub(xi.div(2))),
      )
      const tot = Q.sum(crowded)
      return {
        totalMass: tot,
        strainShares: crowded.map((c) => c.div(tot)),
        doublingRates: [...bio.doublingRates],
      }
    },
  },
})

export interface LinearCongestionBranchState {
  readonly totalFlow: Q
  /** Linear latency slopes a_1, a_2 > 0 on two parallel routes (intercepts b = 0) */
  readonly slopes: readonly [Q, Q]
  readonly routeFlows: readonly [Q, Q]
}

export interface ParallelOhmicBranchState {
  readonly totalCurrent: Q
  readonly resistances: readonly [Q, Q]
  readonly branchCurrents: readonly [Q, Q]
}

/**
 * Gate 5 Isomorphism 3:
 * Linear-latency parallel Wardrop congestion game <-> Kirchhoff-Thomson minimum-power
 * parallel resistor network.
 * Operator Phi resolves input flow/current to the unique potential-minimizing equilibrium split.
 * Breakdown witness: nonzero affine latency offset b_1 != b_2 (or nonlinear cubic BPR congestion)
 * shifts Wardrop traffic away from pure Ohmic conductance division R_2 / (R_1 + R_2).
 */
export const ISO_POTENTIAL_KIRCHHOFF_NETWORK = defineIsomorphism<
  LinearCongestionBranchState,
  ParallelOhmicBranchState
>({
  id: 'iso.feynman.potential-kirchhoff',
  title: 'Rosenthal Linear Congestion Game <-> Kirchhoff Minimum-Power Resistor Network',
  invariantId: 'inv.rosenthal-potential-wardrop',
  sourceNodeId: 'portal.feynman.braess-routing-network',
  targetNodeId: 'portal.feynman.kirchhoff-power-network',
  sourceLens: 'strategic-game-theory',
  targetLens: 'engineering-systems',
  sourceStateDescription: 'Two-route linear congestion game (F, slopes [a1, a2], flows [f1, f2])',
  targetStateDescription: 'Two-branch parallel resistor circuit (I, resistances [R1, R2], currents [i1, i2])',
  validRegime: 'Purely linear homogeneous edge latencies l_e(f) = a_e * f (zero fixed offset b_e = 0)',
  oracleClass: 'exact',
  mapForward: (s) => ({
    totalCurrent: s.totalFlow,
    resistances: [s.slopes[0], s.slopes[1]],
    branchCurrents: [s.routeFlows[0], s.routeFlows[1]],
  }),
  mapInverse: (t) => ({
    totalFlow: t.totalCurrent,
    slopes: [t.resistances[0], t.resistances[1]],
    routeFlows: [t.branchCurrents[0], t.branchCurrents[1]],
  }),
  phiA: (s) => {
    const [a1, a2] = s.slopes
    const denom = a1.add(a2)
    const f1 = s.totalFlow.mul(a2).div(denom)
    return {
      totalFlow: s.totalFlow,
      slopes: [a1, a2],
      routeFlows: [f1, s.totalFlow.sub(f1)],
    }
  },
  phiB: (t) => {
    const [r1, r2] = t.resistances
    const denom = r1.add(r2)
    const i1 = t.totalCurrent.mul(r2).div(denom)
    return {
      totalCurrent: t.totalCurrent,
      resistances: [r1, r2],
      branchCurrents: [i1, t.totalCurrent.sub(i1)],
    }
  },
  equalsB: (l, r) =>
    l.totalCurrent.eq(r.totalCurrent) &&
    veq(l.resistances, r.resistances) &&
    veq(l.branchCurrents, r.branchCurrents),
  equalsA: (l, r) =>
    l.totalFlow.eq(r.totalFlow) &&
    veq(l.slopes, r.slopes) &&
    veq(l.routeFlows, r.routeFlows),
  testStates: [
    {
      totalFlow: Q.of(6),
      slopes: [Q.ONE, Q.TWO],
      routeFlows: [Q.of(3), Q.of(3)],
    },
    {
      totalFlow: Q.of(10),
      slopes: [Q.of(2), Q.of(3)],
      routeFlows: [Q.of(1), Q.of(9)],
    },
  ],
  breakdownWitness: {
    description:
      'Fixed base travel-time toll/offset b1 = 3 on Route 1 (equivalent to a diode/voltage source in branch 1) diverts low-demand Wardrop flow entirely onto Route 2, breaking pure resistor-ratio splitting.',
    violatedAssumption: 'Zero base latency intercept b_e = 0 (homogeneous linear Ohm\'s law)',
    stateA: {
      totalFlow: Q.ONE,
      slopes: [Q.ONE, Q.ONE],
      routeFlows: [Q.HALF, Q.HALF],
    },
    brokenPhiA: (s) => ({
      totalFlow: s.totalFlow,
      slopes: [s.slopes[0], s.slopes[1]],
      // With intercept b1 = 3 > a2 * F = 1, 100% of Wardrop flow takes Route 2
      routeFlows: [Q.ZERO, s.totalFlow],
    }),
  },
})

export interface FieldworkTwoPartnerGameState {
  /** [v({1}), v({2}), v({1,2})] */
  readonly coalitionTable: readonly [Q, Q, Q]
  readonly attributedCredit: readonly [Q, Q]
}

export interface MlTwoFeatureAblationState {
  /** [acc({f1}) - acc(0), acc({f2}) - acc(0), acc({f1,f2}) - acc(0)] */
  readonly subsetLifts: readonly [Q, Q, Q]
  readonly featureShapley: readonly [Q, Q]
}

/**
 * Gate 5 Isomorphism 4:
 * Multi-companion Edumon Fieldwork coalition synergy <-> ML Shapley feature valuation.
 * Breakdown witness: non-additive order-dependent fatigue (where arrival order changes
 * total coalition output v(1 then 2) != v(2 then 1)) violates set-function coalition invariance.
 */
export const ISO_SHAPLEY_FIELDWORK_ML = defineIsomorphism<
  FieldworkTwoPartnerGameState,
  MlTwoFeatureAblationState
>({
  id: 'iso.feynman.shapley-fieldwork-ml',
  title: 'Edumon Multi-Companion Fieldwork Credit <-> ML Shapley Feature Attribution',
  invariantId: 'inv.shapley-marginal-symmetry',
  sourceNodeId: 'portal.feynman.fieldwork-shapley-synergy',
  targetNodeId: 'portal.feynman.ml-shapley-attribution',
  sourceLens: 'edumon-world',
  targetLens: 'computational-ml',
  sourceStateDescription: 'Two-companion Fieldwork outputs [v({A}), v({B}), v({A,B})] and credit vector',
  targetStateDescription: 'Two-feature ML ablation lifts [L({f1}), L({f2}), L({f1,f2})] and Shapley attributions',
  validRegime: 'Order-independent set-function coalition games v: 2^N -> Q with v(empty) = 0',
  oracleClass: 'exact',
  mapForward: (s) => ({
    subsetLifts: [s.coalitionTable[0], s.coalitionTable[1], s.coalitionTable[2]],
    featureShapley: [s.attributedCredit[0], s.attributedCredit[1]],
  }),
  mapInverse: (t) => ({
    coalitionTable: [t.subsetLifts[0], t.subsetLifts[1], t.subsetLifts[2]],
    attributedCredit: [t.featureShapley[0], t.featureShapley[1]],
  }),
  phiA: (s) => {
    const [v1, v2, v12] = s.coalitionTable
    const phi = computeShapleyValues(['A', 'B'], (c) => {
      if (c.length === 0) return Q.ZERO
      if (c.length === 2) return v12
      return c[0] === 'A' ? v1 : v2
    })
    return {
      coalitionTable: [v1, v2, v12],
      attributedCredit: [phi.A, phi.B],
    }
  },
  phiB: (t) => {
    const [l1, l2, l12] = t.subsetLifts
    const phi = computeShapleyValues(['f1', 'f2'], (c) => {
      if (c.length === 0) return Q.ZERO
      if (c.length === 2) return l12
      return c[0] === 'f1' ? l1 : l2
    })
    return {
      subsetLifts: [l1, l2, l12],
      featureShapley: [phi.f1, phi.f2],
    }
  },
  equalsB: (l, r) =>
    veq(l.subsetLifts, r.subsetLifts) && veq(l.featureShapley, r.featureShapley),
  equalsA: (l, r) =>
    veq(l.coalitionTable, r.coalitionTable) && veq(l.attributedCredit, r.attributedCredit),
  testStates: [
    {
      coalitionTable: [Q.of(4), Q.of(6), Q.of(14)],
      attributedCredit: [Q.ZERO, Q.ZERO],
    },
    {
      coalitionTable: [Q.ZERO, Q.ZERO, Q.of(10)],
      attributedCredit: [Q.ONE, Q.ONE],
    },
  ],
  breakdownWitness: {
    description:
      'Sequential first-mover credit capture (giving 100% of joint synergy exclusively to whichever companion acted first) breaks permutation-symmetric Shapley attribution.',
    violatedAssumption: 'Permutation symmetry over arrival orders (set-valued characteristic function)',
    stateA: {
      coalitionTable: [Q.of(4), Q.of(4), Q.of(12)],
      attributedCredit: [Q.ZERO, Q.ZERO],
    },
    brokenPhiA: (s) => ({
      coalitionTable: s.coalitionTable,
      // Asymmetric first-mover grab: A takes v({A}) = 4, B takes remainder 8 (or vice versa), violating symmetry
      attributedCredit: [s.coalitionTable[0], s.coalitionTable[2].sub(s.coalitionTable[0])],
    }),
  },
})

export const FEYNMAN_ISOMORPHISMS: readonly ExecutableIsomorphism[] = [
  eraseIsomorphism(ISO_MINIMAX_LP_SADDLE),
  eraseIsomorphism(ISO_REPLICATOR_HEDGE_MIRROR_DESCENT),
  eraseIsomorphism(ISO_POTENTIAL_KIRCHHOFF_NETWORK),
  eraseIsomorphism(ISO_SHAPLEY_FIELDWORK_ML),
] as const

export const FEYNMAN_ISOMORPHISM_BY_ID: Readonly<Record<string, ExecutableIsomorphism>> =
  Object.fromEntries(FEYNMAN_ISOMORPHISMS.map((iso) => [iso.id, iso]))

// ---------------------------------------------------------------------------
// 8. Sharp Boundary Obstructions, Internal/External Edges, HyperEdges & Activities
// ---------------------------------------------------------------------------

export const OBS_PRISONERS_DILEMMA_PARETO: BoundaryObstruction = {
  id: 'obs.feynman.individual-vs-pareto-commons',
  title: 'Individual Dominance vs Collective Pareto Optimality Obstruction',
  summary:
    'Strictly dominant individual optimization does not maximize group welfare when cross-player externalities are negative.',
  regimeBoundary: 'Non-zero cross-player externalities dU_j / dx_i != 0 without binding contracts or VCG taxes',
  violatedInvariant: 'Separability of social welfare into uncoupled private objectives',
  validSubRegime: 'Uncoupled separable payoffs U_i(x_i) or internalized Clarke/Pigouvian externality pricing',
  counterexampleWitness: {
    description: 'Prisoner\'s Dilemma ((3,3) vs (1,1)): Hoard Water strictly dominates Share Water for each player individually (5 > 3 and 1 > 0), yet (D, D) yields (1, 1) < (3, 3).',
    minimalInput: { rowPayoffs: [[3, 0], [5, 1]], colPayoffs: [[3, 5], [0, 1]] },
    naivePrediction: 'Each player picking their strictly best action maximizes total harvest (6)',
    actualOutcome: 'Unique Nash equilibrium (D, D) yields total harvest 2 (loss of 4 units)',
    failureMeasure: 'Pareto welfare deficit = 4',
  },
  resolvingNodeId: 'inv.proper-scoring-truthfulness',
}

export const OBS_CYCLIC_NO_PURE_NASH: BoundaryObstruction = {
  id: 'obs.feynman.cyclic-no-pure-nash',
  title: 'Cyclic Best-Response Pure-Equilibrium Obstruction',
  summary:
    'Deterministic pure-strategy optimization fails to converge in zero-sum anticipation games with cyclic counter-moves.',
  regimeBoundary: 'Strict best-response cycles (anti-symmetric / Matching Pennies / Strike-Shield-Feint games)',
  violatedInvariant: 'Existence of an ordinal potential function decreasing along unilateral pure deviations',
  validSubRegime: 'Dominance-solvable or Rosenthal potential games',
  counterexampleWitness: {
    description: 'Matching Pennies [[1, -1], [-1, 1]] has zero pure Nash equilibria; only mixed (1/2, 1/2) stabilizes.',
    minimalInput: { payoffMatrix: [[1, -1], [-1, 1]] },
    naivePrediction: 'At least one deterministic pure move pair is mutually optimal',
    actualOutcome: '0 pure Nash equilibria exist; every pure profile admits a +2 unilateral gain',
    failureMeasure: 'Minimum pure-profile unilateral regret = 2',
  },
  resolvingNodeId: 'inv.nash-fixed-point-indifference',
}

export const OBS_BRAESS_PARADOX_ROUTING: BoundaryObstruction = {
  id: 'obs.feynman.braess-paradox-selfish-routing',
  title: 'Braess\'s Paradox Selfish Capacity-Addition Obstruction',
  summary:
    'Adding a zero-latency shortcut link to a congested network can strictly degrade every user\'s equilibrium travel time.',
  regimeBoundary: 'Wheatstone-bridge (non-series-parallel) topology under selfish Wardrop routing without marginal-cost tolls',
  violatedInvariant: 'Monotonicity of equilibrium welfare with respect to added network capacity',
  validSubRegime: 'Cooperative social-optimum routing or series-parallel networks with marginal congestion pricing',
  counterexampleWitness: {
    description: '4-node diamond network (F=1, l_SA=f, l_AT=1, l_SB=1, l_BT=f): adding l_AB=0 shifts Wardrop latency from 3/2 to 2 for 100% of commuters.',
    minimalInput: { demand: '1', addedEdge: 'A->B', addedEdgeLatency: '0' },
    naivePrediction: 'New zero-cost shortcut keeps travel time <= 3/2',
    actualOutcome: 'Unique Wardrop equilibrium latency rises to 2 (Price of Anarchy = 4/3)',
    failureMeasure: 'Equilibrium latency increase = +1/2 (+33.3%)',
  },
  resolvingNodeId: 'inv.proper-scoring-truthfulness',
}

export const OBS_NEUTRAL_CYCLE_NOT_ESS: BoundaryObstruction = {
  id: 'obs.feynman.rps-nash-not-ess',
  title: 'Skew-Symmetric Zero-Sum Cycle Obstruction to Evolutionary Stability (ESS)',
  summary:
    'Not every symmetric Nash equilibrium is Evolutionarily Stable: skew-symmetric cycles allow mutants to drift neutrally without restoring force.',
  regimeBoundary: 'Zero tangent curvature (A + A^T = 0) on the best-response support face',
  violatedInvariant: 'Second-order Maynard Smith invasion barrier (x* - y)^T A y > 0',
  validSubRegime: 'Negative-definite symmetric payoff part -(A + A^T)/2 > 0 on tangent simplex (e.g. Hawk-Dove with v < c)',
  counterexampleWitness: {
    description: 'Rock-Paper-Scissors uniform mix x* = (1/3, 1/3, 1/3) is a symmetric Nash equilibrium, but mutant Rock y = (1, 0, 0) achieves x*^T A y = 0 = y^T A y.',
    minimalInput: { strategy: ['1/3', '1/3', '1/3'], mutant: ['1', '0', '0'] },
    naivePrediction: 'Unique interior symmetric Nash equilibrium repels all rare mutants',
    actualOutcome: 'Invasion margin x*^T A y - y^T A y = 0; replicator orbits cycle neutrally without asymptotic return',
    failureMeasure: 'Invasion barrier margin = 0 (fails strict > 0)',
  },
  resolvingNodeId: 'inv.replicator-entropic-mirror-descent',
}

export const OBS_IMPROPER_LINEAR_OVERCONFIDENCE: BoundaryObstruction = {
  id: 'obs.feynman.improper-linear-scoring-bluff',
  title: 'Improper Linear Confidence Scoring Overconfidence Obstruction',
  summary:
    'Rewarding stated confidence linearly E[q Y + (1-q)(1-Y)] destroys truthful calibration by incentivizing extreme 0% or 100% bluffs.',
  regimeBoundary: 'Zero strict convexity of expected score (linear/improper scoring functions)',
  violatedInvariant: 'Strict Bregman convexity E_{Y~p}[S(q, Y)] > E_{Y~p}[S(p, Y)] for q != p',
  validSubRegime: 'Deterministic certainty p in {0, 1} or strictly proper quadratic Brier / logarithmic scoring',
  counterexampleWitness: {
    description: 'At true belief p = 3/4, truthful q = 3/4 earns linear expected score 5/8, whereas bluffing 100% confidence (q = 1) earns 3/4 > 5/8!',
    minimalInput: { trueBelief: '3/4', truthfulReport: '3/4', bluffReport: '1' },
    naivePrediction: 'Reporting true 75% confidence maximizes expected linear accuracy score',
    actualOutcome: 'Bluffing q = 1 gains +1/8 under linear scoring, but loses -(1 - 3/4)^2 = -1/16 under Brier scoring',
    failureMeasure: 'Linear bluff incentive = +1/8; Brier bluff penalty = -1/16',
  },
  resolvingNodeId: 'inv.proper-scoring-truthfulness',
}

export const FEYNMAN_BOUNDARY_OBSTRUCTIONS: readonly BoundaryObstruction[] = [
  OBS_PRISONERS_DILEMMA_PARETO,
  OBS_CYCLIC_NO_PURE_NASH,
  OBS_BRAESS_PARADOX_ROUTING,
  OBS_NEUTRAL_CYCLE_NOT_ESS,
  OBS_IMPROPER_LINEAR_OVERCONFIDENCE,
] as const

export const FEYNMAN_INTERNAL_EDGES: readonly ConceptEdge[] = [
  // Prerequisite & specialization DAG from Tier 1 Sunleaf portals to Tier 5 frontiers
  {
    id: 'edge.feynman.pre.battle-portal--dominance',
    edgeType: 'prerequisite',
    from: 'portal.feynman.sunleaf-battle-anticipation',
    to: 'inv.strategic-dominance',
    requiredMastery: 0.5,
    rationale: 'Anticipating Sunleaf foe moves grounds payoff comparison and dominance.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.commons-portal--dominance',
    edgeType: 'prerequisite',
    from: 'portal.feynman.prisoners-dilemma-commons',
    to: 'inv.strategic-dominance',
    requiredMastery: 0.5,
    rationale: 'Valley commons and two-partner expeditions ground dominance vs coordination.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.dominance--backward-induction',
    edgeType: 'prerequisite',
    from: 'inv.strategic-dominance',
    to: 'inv.backward-induction-subgame',
    requiredMastery: 0.6,
    rationale: 'Sequential backward induction applies dominance recursively from leaf subgames.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.backward-induction--seq-portal',
    edgeType: 'prerequisite',
    from: 'inv.strategic-dominance',
    to: 'portal.feynman.sequential-grove-entry',
    requiredMastery: 0.5,
    rationale: 'Dominance comparison at terminal decision nodes unlocks sequential entry analysis.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.dominance--mixed-nash',
    edgeType: 'prerequisite',
    from: 'inv.strategic-dominance',
    to: 'inv.nash-fixed-point-indifference',
    requiredMastery: 0.6,
    rationale: 'Pruning dominated moves and hitting cyclic games motivates mixed-strategy indifference.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.mixed-nash--tactical-portal',
    edgeType: 'prerequisite',
    from: 'inv.nash-fixed-point-indifference',
    to: 'portal.feynman.tactical-mixed-equilibrium',
    requiredMastery: 0.6,
    rationale: 'Applies support indifference to 3x3 Sunleaf tactical encounters.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.spec.nash--minimax',
    edgeType: 'specialization',
    from: 'inv.nash-fixed-point-indifference',
    to: 'inv.minimax-saddle-duality',
    constraintAdded: 'Zero-sum payoff symmetry B = -A collapses Nash fixed points to convex-concave minimax saddle points.',
    rationale: 'Zero-sum specialization unlocks strong LP duality and unique game value.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.minimax--nature-portal',
    edgeType: 'prerequisite',
    from: 'inv.minimax-saddle-duality',
    to: 'portal.feynman.nature-adversarial-game',
    requiredMastery: 0.6,
    rationale: 'Frames Nature boundary counterexamples as a zero-sum opponent.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.minimax--ml-saddle-portal',
    edgeType: 'prerequisite',
    from: 'inv.minimax-saddle-duality',
    to: 'portal.feynman.ml-adversarial-saddle',
    requiredMastery: 0.6,
    rationale: 'Connects minimax game value to adversarial ML and LP certificates.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.mixed-nash--replicator',
    edgeType: 'prerequisite',
    from: 'inv.nash-fixed-point-indifference',
    to: 'inv.replicator-entropic-mirror-descent',
    requiredMastery: 0.65,
    rationale: 'Rest points and interior averages of replicator / Hedge dynamics correspond to Nash equilibria.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.replicator--bi0-portal',
    edgeType: 'prerequisite',
    from: 'inv.replicator-entropic-mirror-descent',
    to: 'portal.feynman.bi0-replicator-ecology',
    requiredMastery: 0.6,
    rationale: 'Projects simplex selection dynamics into bi0 ecological strain competition.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.replicator--hedge-portal',
    edgeType: 'prerequisite',
    from: 'inv.replicator-entropic-mirror-descent',
    to: 'portal.feynman.ml-hedge-mirror-descent',
    requiredMastery: 0.6,
    rationale: 'Projects simplex selection dynamics into ML Multiplicative Weights / Mirror Descent.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.dominance--potential-wardrop',
    edgeType: 'prerequisite',
    from: 'inv.strategic-dominance',
    to: 'inv.rosenthal-potential-wardrop',
    requiredMastery: 0.6,
    rationale: 'Extends two-player externality dilemmas to N-commuter congestion networks.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.potential--braess-portal',
    edgeType: 'prerequisite',
    from: 'inv.rosenthal-potential-wardrop',
    to: 'portal.feynman.braess-routing-network',
    requiredMastery: 0.55,
    rationale: 'Applies Rosenthal potential to the 4-node Braess diamond.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.potential--kirchhoff-portal',
    edgeType: 'prerequisite',
    from: 'inv.rosenthal-potential-wardrop',
    to: 'portal.feynman.kirchhoff-power-network',
    requiredMastery: 0.55,
    rationale: 'Applies quadratic potential minimization to linear resistor networks.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.commons--shapley',
    edgeType: 'prerequisite',
    from: 'portal.feynman.prisoners-dilemma-commons',
    to: 'inv.shapley-marginal-symmetry',
    requiredMastery: 0.5,
    rationale: 'Cooperative surplus creation raises the question of fair marginal credit division.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.shapley--fieldwork-portal',
    edgeType: 'prerequisite',
    from: 'inv.shapley-marginal-symmetry',
    to: 'portal.feynman.fieldwork-shapley-synergy',
    requiredMastery: 0.5,
    rationale: 'Attributes multi-companion Edumon fieldwork synergy.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.shapley--ml-portal',
    edgeType: 'prerequisite',
    from: 'inv.shapley-marginal-symmetry',
    to: 'portal.feynman.ml-shapley-attribution',
    requiredMastery: 0.6,
    rationale: 'Transfers Shapley marginal averaging to ML feature valuation.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.dominance--proper-scoring',
    edgeType: 'prerequisite',
    from: 'inv.strategic-dominance',
    to: 'inv.proper-scoring-truthfulness',
    requiredMastery: 0.6,
    rationale: 'Designs payment and scoring rules where truthfulness becomes a dominant strategy.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.proper-scoring--honest-portal',
    edgeType: 'prerequisite',
    from: 'inv.proper-scoring-truthfulness',
    to: 'portal.feynman.honest-prediction-scoring',
    requiredMastery: 0.5,
    rationale: 'Applies Brier and log-loss properness to Sunleaf science confidence predictions.',
    tags: ['feynman'],
  },
  {
    id: 'edge.feynman.pre.proper-scoring--vcg-portal',
    edgeType: 'prerequisite',
    from: 'inv.proper-scoring-truthfulness',
    to: 'portal.feynman.vcg-externality-mechanism',
    requiredMastery: 0.65,
    rationale: 'Applies Clarke externality pivot pricing to auctions and public choices.',
    tags: ['feynman'],
  },

  // Gate 5 Isomorphism Edges
  {
    id: 'edge.feynman.iso.minimax-lp',
    edgeType: 'isomorphism',
    from: 'portal.feynman.nature-adversarial-game',
    to: 'portal.feynman.ml-adversarial-saddle',
    isomorphismId: 'iso.feynman.minimax-lp-saddle',
    bidirectional: true,
    validRegime: ISO_MINIMAX_LP_SADDLE.validRegime,
    rationale: 'Exact projective reciprocation equates zero-sum minimax equilibria and primal-dual LP certificates.',
    tags: ['feynman', 'gate-5'],
  },
  {
    id: 'edge.feynman.iso.replicator-hedge',
    edgeType: 'isomorphism',
    from: 'portal.feynman.bi0-replicator-ecology',
    to: 'portal.feynman.ml-hedge-mirror-descent',
    isomorphismId: 'iso.feynman.replicator-hedge-mirror',
    bidirectional: true,
    validRegime: ISO_REPLICATOR_HEDGE_MIRROR_DESCENT.validRegime,
    rationale: 'Clonal fitness multiplication in bi0 commutes identically with base-2 Entropic Mirror Descent (Hedge).',
    tags: ['feynman', 'gate-5'],
  },
  {
    id: 'edge.feynman.iso.potential-kirchhoff',
    edgeType: 'isomorphism',
    from: 'portal.feynman.braess-routing-network',
    to: 'portal.feynman.kirchhoff-power-network',
    isomorphismId: 'iso.feynman.potential-kirchhoff',
    bidirectional: true,
    validRegime: ISO_POTENTIAL_KIRCHHOFF_NETWORK.validRegime,
    rationale: 'Linear Wardrop equilibrium minimizes the same quadratic potential as Kirchhoff resistor currents.',
    tags: ['feynman', 'gate-5'],
  },
  {
    id: 'edge.feynman.iso.shapley-fieldwork-ml',
    edgeType: 'isomorphism',
    from: 'portal.feynman.fieldwork-shapley-synergy',
    to: 'portal.feynman.ml-shapley-attribution',
    isomorphismId: 'iso.feynman.shapley-fieldwork-ml',
    bidirectional: true,
    validRegime: ISO_SHAPLEY_FIELDWORK_ML.validRegime,
    rationale: 'Coalitional fieldwork synergy attribution and ML feature Shapley values share the exact same operator.',
    tags: ['feynman', 'gate-5'],
  },

  // Boundary Obstruction Edges
  {
    id: 'edge.feynman.obs.dominance-pareto',
    edgeType: 'boundary_obstruction',
    from: 'inv.strategic-dominance',
    to: 'inv.proper-scoring-truthfulness',
    obstruction: OBS_PRISONERS_DILEMMA_PARETO,
    rationale: OBS_PRISONERS_DILEMMA_PARETO.regimeBoundary,
    tags: ['feynman', 'law-2b'],
  },
  {
    id: 'edge.feynman.obs.cyclic-pure',
    edgeType: 'boundary_obstruction',
    from: 'inv.strategic-dominance',
    to: 'inv.nash-fixed-point-indifference',
    obstruction: OBS_CYCLIC_NO_PURE_NASH,
    rationale: OBS_CYCLIC_NO_PURE_NASH.regimeBoundary,
    tags: ['feynman', 'law-2b'],
  },
  {
    id: 'edge.feynman.obs.braess-selfish',
    edgeType: 'boundary_obstruction',
    from: 'inv.rosenthal-potential-wardrop',
    to: 'inv.proper-scoring-truthfulness',
    obstruction: OBS_BRAESS_PARADOX_ROUTING,
    rationale: OBS_BRAESS_PARADOX_ROUTING.regimeBoundary,
    tags: ['feynman', 'law-2b'],
  },
  {
    id: 'edge.feynman.obs.rps-neutral-ess',
    edgeType: 'boundary_obstruction',
    from: 'inv.nash-fixed-point-indifference',
    to: 'inv.replicator-entropic-mirror-descent',
    obstruction: OBS_NEUTRAL_CYCLE_NOT_ESS,
    rationale: OBS_NEUTRAL_CYCLE_NOT_ESS.regimeBoundary,
    tags: ['feynman', 'law-2b'],
  },
  {
    id: 'edge.feynman.obs.improper-linear-bluff',
    edgeType: 'boundary_obstruction',
    from: 'portal.feynman.sunleaf-battle-anticipation',
    to: 'inv.proper-scoring-truthfulness',
    obstruction: OBS_IMPROPER_LINEAR_OVERCONFIDENCE,
    rationale: OBS_IMPROPER_LINEAR_OVERCONFIDENCE.regimeBoundary,
    tags: ['feynman', 'law-2b'],
  },
] as const

/**
 * Cross-module edges connecting Feynman's Game Theory spine to @canon, @natsci,
 * and @metamap slugs (#14, #15, #20, #24). Exported separately so standalone
 * Feynman bundle validation has zero dangling external node IDs, and @bridge
 * merges them into the unified graph.
 */
export const FEYNMAN_EXTERNAL_EDGES: readonly ConceptEdge[] = [
  {
    id: 'edge.feynman.ext.kkt--minimax',
    edgeType: 'prerequisite',
    from: 'inv.lagrange-kkt-duality',
    to: 'inv.minimax-saddle-duality',
    requiredMastery: 0.65,
    rationale: 'Lagrangian saddle-point and LP duality underpin von Neumann zero-sum minimax value.',
    tags: ['feynman', 'cross-spine', 'canon'],
  },
  {
    id: 'edge.feynman.ext.laplacian--potential',
    edgeType: 'prerequisite',
    from: 'inv.graph-laplacian-dirichlet',
    to: 'inv.rosenthal-potential-wardrop',
    requiredMastery: 0.6,
    rationale: 'Dirichlet energy on resistor networks is the homogeneous quadratic case of Rosenthal routing potential.',
    tags: ['feynman', 'cross-spine', 'canon'],
  },
  {
    id: 'edge.feynman.ext.barycentric--nash',
    edgeType: 'prerequisite',
    from: 'inv.convex-combination-barycentric',
    to: 'inv.nash-fixed-point-indifference',
    requiredMastery: 0.55,
    rationale: 'Mixed strategies live on the probability simplex of barycentric convex combinations.',
    tags: ['feynman', 'cross-spine', 'canon'],
  },
  {
    id: 'edge.feynman.ext.barycentric--shapley',
    edgeType: 'prerequisite',
    from: 'inv.convex-combination-barycentric',
    to: 'inv.shapley-marginal-symmetry',
    requiredMastery: 0.55,
    rationale: 'Shapley weights form a probability distribution over coalition sizes and arrival orders.',
    tags: ['feynman', 'cross-spine', 'canon'],
  },
  {
    id: 'edge.feynman.ext.relaxation--replicator',
    edgeType: 'prerequisite',
    from: 'inv.exponential-relaxation',
    to: 'inv.replicator-entropic-mirror-descent',
    requiredMastery: 0.6,
    rationale: 'Exponential mode growth and decay in log-odds coordinates projects onto simplex replicator dynamics.',
    tags: ['feynman', 'cross-spine', 'canon'],
  },
  {
    id: 'edge.feynman.ext.saturation--replicator',
    edgeType: 'prerequisite',
    from: 'inv.saturation-hyperbola',
    to: 'portal.feynman.bi0-replicator-ecology',
    requiredMastery: 0.55,
    rationale: 'Resource uptake saturation in bi0 determines density-dependent ecological fitness matrices.',
    tags: ['feynman', 'cross-spine', 'natsci'],
  },
  {
    id: 'edge.feynman.ext.sub-observation--battle',
    edgeType: 'substrate_support',
    from: 'observation',
    to: 'portal.feynman.sunleaf-battle-anticipation',
    influenceScore: 7,
    rationale: 'MetaMap observation substrate supports tracking foe 3-turn intent cycles.',
    tags: ['feynman', 'cross-spine', 'metamap'],
  },
  {
    id: 'edge.feynman.ext.sub-arithmetic--shapley',
    edgeType: 'substrate_support',
    from: 'arithmetic',
    to: 'inv.shapley-marginal-symmetry',
    influenceScore: 8,
    rationale: 'Exact rational permutation averaging builds on foundational arithmetic.',
    tags: ['feynman', 'cross-spine', 'metamap'],
  },
] as const

export const FEYNMAN_HYPEREDGES: readonly HyperEdge[] = [
  {
    id: 'he.feynman.truthful-congestion-tolling',
    edgeType: 'composition',
    sources: ['inv.rosenthal-potential-wardrop', 'inv.proper-scoring-truthfulness'],
    target: 'portal.feynman.vcg-externality-mechanism',
    synthesisCondition:
      'Charging each selfish commuter their exact marginal congestion externality f_e * l\'_e(f_e) aligns Rosenthal potential Phi(f) with total social cost, eliminating Braess\'s Paradox.',
    conditions: [
      'Marginal Pigouvian / Clarke externality toll tau_e(f_e) = f_e * a_e',
      'Quasilinear commuter cost l_e(f_e) + tau_e(f_e)',
    ],
    probeId: 'probe.feynman.vcg-proper-scoring-exact',
    activityId: 'act.feynman.mechanism-design-lab',
    tags: ['feynman', 'synthesis'],
  },
  {
    id: 'he.feynman.adversarial-mirror-saddle',
    edgeType: 'composition',
    sources: ['inv.minimax-saddle-duality', 'inv.replicator-entropic-mirror-descent'],
    target: 'portal.feynman.ml-adversarial-saddle',
    synthesisCondition:
      'Simultaneous Multiplicative Weights / Entropic Mirror Descent by two zero-sum players converges in time-average (1/T) sum_t (x_t, y_t) to the exact von Neumann minimax saddle equilibrium.',
    conditions: [
      'Bounded payoff matrix ||A||_inf <= M',
      'Decreasing learning rate eta ~ sqrt(ln(n) / T)',
    ],
    probeId: 'probe.feynman.sampled-hedge-regret',
    tags: ['feynman', 'synthesis', 'ml-frontier'],
  },
] as const

export const FEYNMAN_ACTIVITIES: readonly ActivitySpec[] = [
  {
    id: 'act.feynman.teach-companion-nash',
    title: 'Teach Your Companion: Why Predictable Moves Lose in Cyclic Encounters',
    summary:
      'Reconstruct mixed-strategy Nash equilibrium and support indifference in plain words for Horolune without ungrounded buzzwords, then re-express across lenses.',
    kind: 'feynman-teachback',
    primaryLens: 'strategic-game-theory',
    secondaryLenses: ['edumon-world', 'computational-ml'],
    complexityTier: 4,
    evidenceChannel: 'study',
    provenanceRequired: false,
    estimatedMinutes: 15,
    prerequisiteNodeIds: ['inv.strategic-dominance'],
    evidenceWeights: [
      {
        nodeId: 'inv.nash-fixed-point-indifference',
        weight: 0.6,
        lens: 'strategic-game-theory',
        role: 'primary',
      },
      {
        nodeId: 'portal.feynman.tactical-mixed-equilibrium',
        weight: 0.4,
        lens: 'strategic-game-theory',
        role: 'secondary',
      },
    ],
    probeIds: ['probe.feynman.teachback-nash', 'probe.feynman.mixed-nash-exact'],
    edumonRef: { entityKind: 'move', companionId: 'luna', moveIndex: 3 },
    tags: ['feynman', 'teach-back'],
  },
  {
    id: 'act.feynman.sunleaf-synergy-attribution',
    title: 'Sunleaf Multi-Partner Fieldwork Credit & Feature Valuation',
    summary:
      'Compute exact Shapley marginal credit for a 3-companion valley nursery experiment and transfer the operator to ML feature ablation.',
    kind: 'edumon-fieldwork',
    primaryLens: 'edumon-world',
    secondaryLenses: ['computational-ml'],
    complexityTier: 3,
    evidenceChannel: 'drill',
    provenanceRequired: false,
    estimatedMinutes: 12,
    prerequisiteNodeIds: ['portal.feynman.prisoners-dilemma-commons'],
    evidenceWeights: [
      {
        nodeId: 'inv.shapley-marginal-symmetry',
        weight: 0.5,
        lens: 'edumon-world',
        role: 'primary',
      },
      {
        nodeId: 'portal.feynman.fieldwork-shapley-synergy',
        weight: 0.3,
        lens: 'edumon-world',
        role: 'secondary',
      },
      {
        nodeId: 'portal.feynman.ml-shapley-attribution',
        weight: 0.2,
        lens: 'computational-ml',
        role: 'synthesis',
      },
    ],
    probeIds: ['probe.feynman.shapley-exact', 'probe.feynman.transfer-shapley-ml'],
    edumonRef: { entityKind: 'fieldwork_project', companionId: 'pip', projectId: 'nursery' },
    tags: ['feynman', 'shapley', 'fieldwork'],
  },
  {
    id: 'act.feynman.mechanism-design-lab',
    title: 'Braess Bridge Tolling, VCG Auctions & Honest Prediction Calibration',
    summary:
      'Test why adding a free valley shortcut causes a traffic jam, repair it with Clarke externality pricing, and verify Brier truthful confidence scoring.',
    kind: 'strategic-encounter',
    primaryLens: 'strategic-game-theory',
    secondaryLenses: ['economic-social', 'edumon-world'],
    complexityTier: 5,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 20,
    prerequisiteNodeIds: ['inv.rosenthal-potential-wardrop', 'inv.proper-scoring-truthfulness'],
    evidenceWeights: [
      {
        nodeId: 'inv.proper-scoring-truthfulness',
        weight: 0.45,
        lens: 'economic-social',
        role: 'primary',
      },
      {
        nodeId: 'inv.rosenthal-potential-wardrop',
        weight: 0.35,
        lens: 'strategic-game-theory',
        role: 'secondary',
      },
      {
        nodeId: 'portal.feynman.vcg-externality-mechanism',
        weight: 0.2,
        lens: 'economic-social',
        role: 'synthesis',
      },
    ],
    hyperEdgeId: 'he.feynman.truthful-congestion-tolling',
    probeIds: ['probe.feynman.braess-paradox-exact', 'probe.feynman.vcg-proper-scoring-exact'],
    tags: ['feynman', 'mechanism-design', 'braess'],
  },
] as const
