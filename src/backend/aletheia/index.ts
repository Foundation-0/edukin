/**
 * Public barrel for the Aletheia Epistemic Verification & Steelman Engine (`src/backend/aletheia/`).
 *
 * Exports:
 *   - `rational.ts`: BigInt-backed exact `Q` (`BigRational`), exact rational vectors/matrices,
 *     Gaussian elimination (`rref`, `solve`, `inverse`, `det`, `nullspace`), Schur complements,
 *     exact `ldlt` & `congruenceDiagonalize` Sylvester inertia / PD certificates (zero floats),
 *     polynomial algebra (`charPoly`, `schurCohnStable`, `spectralRadiusBelow`, `sturmRootCount`),
 *     and exact SI dimensional-analysis exponent vectors (`dim`, `buckinghamPi`).
 *   - `oracles.ts`: Three-class epistemic oracles (`ExactOracle`, `SampledOracle` with `SplitMix64`
 *     and matched adversarial nulls, `AnchorOracle`), proper-scoring calibration metrics,
 *     two-direction R3 & sampled NOT_SHOWN integrity gates, `defineExactProbe`,
 *     `defineSampledProbe`, `defineAnchorProbe`, and `ProbeRegistry`.
 *   - `isomorphism.ts`: Aletheia Gate 5 `ExecutableIsomorphism` verifier (`verifyIsomorphism`,
 *     `verifyRejectsFakeMaps`), categorical `invertIsomorphism` & `composeIsomorphisms`,
 *     `defineTransferProbe`, and `IsomorphismRegistry`.
 *   - `tomography.ts`: Multi-axis parameterized regime tomography (`runRegimeTomography`,
 *     `buildCartesianRegimeSlices`, `bisectRationalRegimeBoundary`) separating slips from
 *     regime boundaries and isolating minimal counterexample witnesses.
 *   - `steelman.ts`: Law 2 / Law 2b pure-Q Transformational Steelman gate
 *     (`certifyTransformationalSteelman`), 7-family transformational rescue search
 *     (`diagnoseWithSteelman`, `diagnoseFromBoundaryObstruction`), and exact rational
 *     canonical ML & cross-domain misconception diagnostics (`diagnoseQuadraticStepSize`,
 *     `diagnoseBatchNormSmallBatch`, `diagnoseRoPELinearInterpolation`,
 *     `diagnoseFp8DelayedScalingAmax`, `diagnoseDiagonalAdamRotatedRavine`).
 */

export * from './rational'
export { Q as BigRational } from './rational'
export * from './oracles'
export * from './isomorphism'
export * from './tomography'
export * from './steelman'
