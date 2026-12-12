/**
 * Public barrel for the five-spine Cross-Disciplinary Concept, Isomorphism,
 * ML Optimization & Probe Canon (`src/backend/canon/`).
 */

import type { GraphBundle } from '../types'
import { UnifiedConceptGraph } from '../graph'
import { CANON_ACTIVITIES, CANON_EDGES, CANON_HYPEREDGES, CANON_NODES } from './spines'
import { CANON_ISOMORPHISMS } from './isomorphisms'
import { CANON_PROBES } from './probes'

export {
  Q as CanonQ,
  q as canonQ,
  type QLike as CanonQLike,
  type Vec as CanonVec,
  type Mat as CanonMat,
  vec as canonVec,
  mat as canonMat,
  zeros as canonZeros,
  eye as canonEye,
  dot as canonDot,
  vadd as canonVadd,
  vsub as canonVsub,
  vscale as canonVscale,
  norm2 as canonNorm2,
  veq as canonVeq,
  transpose as canonTranspose,
  matMul as canonMatMul,
  matVec as canonMatVec,
  msub as canonMsub,
  mscale as canonMscale,
  meq as canonMeq,
  trace as canonTrace,
  frob2 as canonFrob2,
  isSymmetric as canonIsSymmetric,
  matPow as canonMatPow,
  det as canonDet,
  inverse as canonInverse,
  solve as canonSolve,
  ldlPivots as canonLdlPivots,
  isPD as canonIsPD,
  isPSD as canonIsPSD,
  charPoly as canonCharPoly,
  polyEval as canonPolyEval,
  schurComplement as canonSchurComplement,
  kron as canonKron,
  vecCol as canonVecCol,
  rationalRotation,
  isOrthogonal as canonIsOrthogonal,
  sqrtBounds,
  isqrt as canonIsqrt,
  floorLog2,
  pow2,
  roundHalfEven,
  mulberry32,
  gaussian,
  randomRational,
  shuffle,
} from './exact'

export * from './ml-optimization'
export * from './certs'
export * from './spines'
export * from './isomorphisms'
export * from './probes'

export const CANON_BUNDLE: GraphBundle = {
  nodes: CANON_NODES,
  edges: CANON_EDGES,
  hyperEdges: CANON_HYPEREDGES,
  activities: CANON_ACTIVITIES,
  isomorphisms: CANON_ISOMORPHISMS,
  probes: CANON_PROBES,
}

export function buildCanonConceptGraph(): UnifiedConceptGraph {
  return UnifiedConceptGraph.fromBundle(CANON_BUNDLE)
}
