/**
 * Public barrel for the Feynman Pedagogical, First-Principles & Game Theory Module
 * (`src/backend/feynman/`).
 *
 * Exports:
 *   - `first-principles.ts`: `FirstPrinciplesTree` axiomatic derivation DAGs across
 *     ML optimization, physics/gravity, Bayt al-Hikma optics, thermodynamics,
 *     thick-walled mechanics, cellular physiology, and game theory; exact rational
 *     dimensional/Buckingham-Pi/scaling verifiers; extreme limiting-case falsifiers;
 *     and `drillDownToAxiomGap` bottom-up reconstruction.
 *   - `feynman-method.ts`: 4-step deterministic Feynman Technique engine
 *     (`evaluateJargonLockGate`, `pinpointCausalGaps`, `routeToConcretePortal`,
 *     `verifyCrossLensReExpression`, `evaluateFeynmanTeachBack`, and
 *     `applyFeynmanMasteryUpdate`).
 *   - `game-theory.ts`: Cross-disciplinary Game Theory spine (`FEYNMAN_NODES`,
 *     `FEYNMAN_INTERNAL_EDGES`, `FEYNMAN_EXTERNAL_EDGES`, `FEYNMAN_HYPEREDGES`,
 *     `FEYNMAN_ISOMORPHISMS`, `FEYNMAN_BOUNDARY_OBSTRUCTIONS`, `FEYNMAN_ACTIVITIES`)
 *     plus exact BigRational solvers for Sunleaf battle move anticipation,
 *     dominance, pure/mixed Nash equilibria (2x2 & general support enumeration),
 *     backward induction SPE, von Neumann minimax <-> LP duality, "Nature as
 *     Adversarial Opponent", Maynard Smith ESS (Sylvester inertia), replicator <->
 *     Multiplicative Weights / Entropic Mirror Descent, Rosenthal potential &
 *     Braess's Paradox, exact Shapley attribution, Vickrey/VCG, and Brier/log-loss
 *     proper scoring incentives.
 *   - `probes.ts`: 15 executable `exact`, `sampled`, `anchor`, `transfer`, and
 *     Feynman teach-back `ProbeSpec`s (`FEYNMAN_PROBES`).
 */

import type { IsomorphismRegistry } from '../aletheia/isomorphism'
import type { ProbeRegistry } from '../aletheia/oracles'
import type { GraphBundle } from '../types'
import {
  FEYNMAN_ACTIVITIES,
  FEYNMAN_EXTERNAL_EDGES,
  FEYNMAN_HYPEREDGES,
  FEYNMAN_INTERNAL_EDGES,
  FEYNMAN_ISOMORPHISMS,
  FEYNMAN_NODES,
} from './game-theory'
import { FEYNMAN_PROBES } from './probes'

export * from './first-principles'
export * from './feynman-method'
export * from './game-theory'
export * from './probes'

export interface FeynmanBundleOptions {
  /**
   * Include cross-module prerequisite and substrate_support edges pointing to
   * @canon, @natsci, and @metamap node IDs (default: false for standalone
   * validation; set true when merging into the unified cross-module graph).
   */
  readonly includeExternalEdges?: boolean
  /**
   * Optional set of node IDs present in the host graph; when supplied alongside
   * `includeExternalEdges: true`, filters external edges to those whose endpoints
   * are already present in `availableNodeIds` or `FEYNMAN_NODES`.
   */
  readonly availableNodeIds?: ReadonlySet<string>
}

export function buildFeynmanGraphBundle(options: FeynmanBundleOptions = {}): GraphBundle {
  const localIds = new Set(FEYNMAN_NODES.map((n) => n.id))
  const extEdges = options.includeExternalEdges
    ? options.availableNodeIds
      ? FEYNMAN_EXTERNAL_EDGES.filter(
          (e) =>
            (localIds.has(e.from) || options.availableNodeIds!.has(e.from)) &&
            (localIds.has(e.to) || options.availableNodeIds!.has(e.to)),
        )
      : FEYNMAN_EXTERNAL_EDGES
    : []
  const edges = [...FEYNMAN_INTERNAL_EDGES, ...extEdges]

  return {
    nodes: FEYNMAN_NODES,
    edges,
    hyperEdges: FEYNMAN_HYPEREDGES,
    activities: FEYNMAN_ACTIVITIES,
    isomorphisms: FEYNMAN_ISOMORPHISMS,
    probes: FEYNMAN_PROBES,
  }
}

/** Standalone self-contained Feynman + Game Theory GraphBundle. */
export const FEYNMAN_GRAPH_BUNDLE: GraphBundle = buildFeynmanGraphBundle({
  includeExternalEdges: false,
})

/** Full Feynman + Game Theory GraphBundle including cross-spine external links. */
export const FEYNMAN_MERGED_GRAPH_BUNDLE: GraphBundle = buildFeynmanGraphBundle({
  includeExternalEdges: true,
})

export function registerFeynmanArtifacts(
  isomorphismRegistry?: IsomorphismRegistry,
  probeRegistry?: ProbeRegistry,
): void {
  isomorphismRegistry?.registerAll(FEYNMAN_ISOMORPHISMS)
  probeRegistry?.registerAll(FEYNMAN_PROBES)
}
