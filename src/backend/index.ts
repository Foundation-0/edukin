/**
 * Public headless barrel for the Edumon Unified Cross-Disciplinary Learning Backend.
 *
 * Exports:
 *   - Core contracts & graph engine (`types`, `graph`)
 *   - Top-level runtime engine (`engine`: `UnifiedLearningEngine`, `createUnifiedLearningEngine`)
 *   - Edumon Valley MVP adapter (`edumon-bridge`)
 *   - Domain namespaces (`aletheia`, `metamap`, `canon`, `natsci`, `feynman`, `edumonBridge`)
 *   - Direct convenience re-exports for high-frequency runtime functions and bundles
 */

export * from './types'
export * from './graph'
export * from './edumon-bridge'
export * from './engine'

export * as aletheia from './aletheia'
export * as metamap from './metamap'
export * as canon from './canon'
export * as natsci from './natsci'
export * as feynman from './feynman'
export * as edumonBridge from './edumon-bridge'

// Direct convenience re-exports from Aletheia epistemic core
export {
  Q,
  BigRational,
  q,
  IsomorphismRegistry,
  ProbeRegistry,
  verifyIsomorphism,
  verifyExactClaim,
  verifySampledClaim,
  verifyAnchorClaim,
  defineIsomorphism,
  eraseIsomorphism,
  defineTransferProbe,
  certifyTransformationalSteelman,
  diagnoseWithSteelman,
  diagnoseFromBoundaryObstruction,
  diagnoseCanonicalMisconception,
  runRegimeTomography,
} from './aletheia'

// Direct convenience re-exports from MetaMap mastery, orientation & planning
export {
  MetaMapCatalog,
  builtInCatalog,
  builtInMetaMapGraphBundle,
  LEARNER_STATE_VERSION,
  SINGLE_LENS_INVARIANT_CAP,
  CORROBORATION_LENS_THRESHOLD,
  createInitialLearnerState,
  advanceLearnerTime,
  applyActivityOutcome,
  applyProbeResult,
  computeEpistemicFragility,
  aggregateNodeMastery,
  retentionMultiplier,
  verifyAndApplyIsomorphismTransfer,
  hydrateLearnerFromMetaMapLedger,
  serializeLearnerState,
  deserializeLearnerState,
  startOrientation,
  answerOrientationQuestion,
  applyOrientationToLearnerState,
  buildDailyLoop,
  planPathToTarget,
} from './metamap'

// Direct convenience re-exports from Canon, NatSci & Feynman bundles
export { CANON_BUNDLE, buildCanonConceptGraph } from './canon'
export {
  NATSCI_BUNDLE,
  NATSCI_CANON_BRIDGE_BUNDLE,
  NATSCI_MERGED_BUNDLE,
  buildNatSciConceptGraph,
  attachNatSciToGraph,
  runAllNatSciCertificates,
} from './natsci'
export {
  BUILT_IN_FIRST_PRINCIPLES_TREES,
  FEYNMAN_GRAPH_BUNDLE,
  FEYNMAN_MERGED_GRAPH_BUNDLE,
  buildFeynmanGraphBundle,
  getFirstPrinciplesTree,
  validateFirstPrinciplesTree,
  drillDownToAxiomGap,
  evaluateFeynmanTeachBack,
  applyFeynmanMasteryUpdate,
  analyzeEdumonBattleTurn,
  solve2x2InteriorMixedNash,
  solveMixedNashSupportEnumeration,
  verifyNashEquilibrium,
  solveZeroSumMinimax,
  stressTestHypothesisAgainstNature,
  verifyESS,
  buildBraessParadoxWitness,
  computeShapleyValues,
  verifyShapleyAxioms,
  attributeEdumonFieldworkSynergy,
  evaluateEdumonPredictionConfidence,
} from './feynman'
