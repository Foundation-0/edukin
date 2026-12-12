/**
 * Unified Natural Sciences, Bayt al-Hikma, Foundation-0/{physics0, gravity,
 * bi0, virtual-human} and aska-physical domain spine bundle.
 *
 * Exports:
 *   - NATSCI_BUNDLE: self-contained GraphBundle (validates standalone with 0 errors, 0 warnings).
 *   - NATSCI_CANON_BRIDGE_BUNDLE: cross-spine ExecutableIsomorphisms, edges and transfer probes
 *     connecting NatSci nodes directly to @canon's locked invariants and computational-ml portals.
 *   - NATSCI_MERGED_BUNDLE: NATSCI_BUNDLE + NATSCI_CANON_BRIDGE_BUNDLE for unified engine assembly.
 *   - buildNatSciConceptGraph() & attachNatSciToGraph(graph): convenience builders.
 *   - runAllNatSciCertificates(): executes all 40 exact/anchor physical, chemical and physiological certificates.
 */

import { UnifiedConceptGraph } from '../graph'
import type { ActivitySpec, BoundaryObstruction, ConceptEdge, GraphBundle, GraphNode, HyperEdge } from '../types'
import { ASKA_EDGES, ASKA_IDS, ASKA_INVARIANTS, ASKA_PORTALS, askaPhysicalCertificates } from './aska-physical'
import { CANON_REFS, OPTICS_EDGES, OPTICS_IDS, OPTICS_INVARIANTS, OPTICS_PORTALS, opticsCertificates } from './bayt-al-hikma'
import { BIO_EDGES, BIO_IDS, BIO_INVARIANTS, BIO_PORTALS, bioVirtualHumanCertificates } from './bio-virtual-human'
import { hyper, LENS } from './builders'
import { CHEM_EDGES, CHEM_IDS, CHEM_INVARIANTS, CHEM_PORTALS, chemistryCertificates } from './chemistry-materials'
import {
  ALL_NATSCI_ISOMORPHISMS,
  CANON_ML_PORTALS,
  NATSCI_CANON_BRIDGE_EDGES,
  NATSCI_CANON_ISOMORPHISMS,
  NATSCI_INTERNAL_ISOMORPHISM_EDGES,
  NATSCI_INTERNAL_ISOMORPHISMS,
} from './isomorphisms'
import type { CertResult } from './kernels'
import { PHYSICS_EDGES, PHYSICS_IDS, PHYSICS_INVARIANTS, PHYSICS_PORTALS, physicsCertificates } from './physics-gravity'
import {
  ALL_NATSCI_PROBES,
  NATSCI_CANON_TRANSFER_PROBES,
  NATSCI_INTERNAL_PROBES,
  PROBE_EXACT_COUNTERFLOW_CEILING,
  PROBE_EXACT_LAME_FRACTURE,
  PROBE_EXACT_MIRROR_ABERRATION,
  PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE,
  PROBE_TRANSFER_COUNTERFLOW_TO_RENAL,
  PROBE_TRANSFER_LEVER_TO_STEELYARD,
} from './probes'

export * from './kernels'
export * from './builders'
export * from './bayt-al-hikma'
export * from './physics-gravity'
export * from './chemistry-materials'
export * from './aska-physical'
export * from './bio-virtual-human'
export * from './isomorphisms'
export * from './probes'

// ---------------------------------------------------------------------------
// Multi-parent synthesis HyperEdges & cross-domain Activities
// ---------------------------------------------------------------------------

export const NATSCI_HYPEREDGES: readonly HyperEdge[] = [
  hyper(
    'he.natsci.combustion-photosynthesis-stoichiometry',
    [BIO_IDS.leafKitchen, CHEM_IDS.kindlitFire],
    CHEM_IDS.stoichiometryGibbs,
    'Pair photosynthetic carbon fixation with combustion mass accounting to derive the reversible C/H/O stoichiometric conservation nullspace.',
  ),
  hyper(
    'he.natsci.anaclastic-mirror-synthesis',
    [OPTICS_IDS.ibnSahl, OPTICS_IDS.sphericalMirror],
    OPTICS_IDS.parabolicMirror,
    'Combine Ibn Sahl geometric refraction/reflection construction with spherical caustic breakdown to synthesize the exact parabolic focus.',
    PROBE_EXACT_MIRROR_ABERRATION.id,
  ),
  hyper(
    'he.natsci.whole-body-pbpk-synthesis',
    [BIO_IDS.windkesselVascular, BIO_IDS.michaelisFlux],
    BIO_IDS.pbpkLinear,
    'Compose ICRP-89 organ blood-flow networks with scaled microsomal enzyme kinetics to build the virtual-human whole-body PBPK engine.',
    PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE.id,
  ),
  hyper(
    'he.natsci.countercurrent-optifab-synthesis',
    [ASKA_IDS.counterExchanger, BIO_IDS.renalCounterCurrent],
    ASKA_IDS.braytonOptifab,
    'Unify industrial counter-flow recuperators and biological counter-current exchange into coupled optifab datacenter liquid-cooling loops.',
    PROBE_TRANSFER_COUNTERFLOW_TO_RENAL.id,
  ),
  hyper(
    'he.natsci.structural-metallurgy-fracture-synthesis',
    [ASKA_IDS.lameBuckling, CHEM_IDS.scheilHallPetch],
    ASKA_IDS.griffithParis,
    'Combine triaxial Lame bore stresses with microstructural alloy toughness to certify leak-before-break fracture safety.',
    PROBE_EXACT_LAME_FRACTURE.id,
  ),
]

export const NATSCI_ACTIVITIES: readonly ActivitySpec[] = [
  {
    id: 'act.natsci.bayt-optical-bench',
    title: 'Bayt al-Hikma Optical Bench & Anaclastic Mirror Lab',
    summary: 'Trace Fluxi rays across water/glass boundaries (Ibn Sahl ratio of sines) and compare spherical caustics against parabolic focusing.',
    kind: 'natsci-experiment',
    primaryLens: LENS.history,
    secondaryLenses: [LENS.physics, LENS.edumon],
    complexityTier: 4,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 25,
    prerequisiteNodeIds: [OPTICS_IDS.fluxiLight, OPTICS_IDS.ratioOfSines],
    evidenceWeights: [
      { nodeId: OPTICS_IDS.ratioOfSines, weight: 0.35, lens: LENS.history, role: 'primary' },
      { nodeId: OPTICS_IDS.ibnSahl, weight: 0.3, lens: LENS.history, role: 'secondary' },
      { nodeId: OPTICS_IDS.parabolicMirror, weight: 0.35, lens: LENS.physics, role: 'synthesis' },
    ],
    probeIds: [PROBE_EXACT_MIRROR_ABERRATION.id],
    hyperEdgeId: 'he.natsci.anaclastic-mirror-synthesis',
    tags: ['natsci', 'bayt-al-hikma', 'optics'],
  },
  {
    id: 'act.natsci.steelyard-to-eutectic-foundry',
    title: 'From Harvest Lift Steelyard to Binary Eutectic Alloy Foundry',
    summary: 'Transfer mechanical fulcrum balance on a Bayt al-Hikma steelyard directly into Al-7%Si eutectic tie-line mass conservation (107/219).',
    kind: 'transfer-challenge',
    primaryLens: LENS.chemistry,
    secondaryLenses: [LENS.history, LENS.edumon],
    complexityTier: 4,
    evidenceChannel: 'drill',
    provenanceRequired: false,
    estimatedMinutes: 20,
    prerequisiteNodeIds: [OPTICS_IDS.harvestLift, CHEM_IDS.ferrushMelt],
    evidenceWeights: [
      { nodeId: CHEM_IDS.barycentricLever, weight: 0.4, lens: LENS.chemistry, role: 'primary' },
      { nodeId: OPTICS_IDS.steelyard, weight: 0.3, lens: LENS.history, role: 'secondary' },
      { nodeId: CHEM_IDS.eutecticLever, weight: 0.3, lens: LENS.chemistry, role: 'synthesis' },
    ],
    probeIds: [PROBE_TRANSFER_LEVER_TO_STEELYARD.id],
    tags: ['natsci', 'metallurgy', 'transfer'],
  },
  {
    id: 'act.natsci.counterflow-recuperator-and-kidney',
    title: 'Counter-Current Exchange Lab: Soup Spoons to Recuperators & Renal Vasa Recta',
    summary: 'Break past the 50% co-current mixing ceiling in both an industrial epsilon-NTU heat exchanger and a virtual-human counter-current capillary loop.',
    kind: 'transfer-challenge',
    primaryLens: LENS.industry,
    secondaryLenses: [LENS.life],
    complexityTier: 5,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 30,
    prerequisiteNodeIds: [ASKA_IDS.soupSpoons, BIO_IDS.leafKitchen],
    evidenceWeights: [
      { nodeId: ASKA_IDS.counterflowExchange, weight: 0.4, lens: LENS.industry, role: 'primary' },
      { nodeId: ASKA_IDS.counterExchanger, weight: 0.3, lens: LENS.industry, role: 'secondary' },
      { nodeId: BIO_IDS.renalCounterCurrent, weight: 0.3, lens: LENS.life, role: 'synthesis' },
    ],
    probeIds: [PROBE_EXACT_COUNTERFLOW_CEILING.id, PROBE_TRANSFER_COUNTERFLOW_TO_RENAL.id],
    tags: ['natsci', 'thermodynamics', 'virtual-human'],
  },
  {
    id: 'act.natsci.virtual-human-pbpk-dosing-clinic',
    title: 'Virtual-Human Whole-Body PBPK & Saturation Safety Clinic',
    summary: 'Compose ICRP-89 organ blood flows with hepatic Michaelis-Menten kinetics to identify where linear drug dosing breaks into zero-order toxicity.',
    kind: 'aletheia-lab',
    primaryLens: LENS.life,
    secondaryLenses: [LENS.chemistry],
    complexityTier: 6,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 30,
    prerequisiteNodeIds: [BIO_IDS.leafKitchen, BIO_IDS.sugarSlowsDown],
    evidenceWeights: [
      { nodeId: BIO_IDS.saturationHyperbola, weight: 0.35, lens: LENS.life, role: 'primary' },
      { nodeId: BIO_IDS.pbpkLinear, weight: 0.3, lens: LENS.life, role: 'secondary' },
      { nodeId: BIO_IDS.pbpkSaturableHomeostasis, weight: 0.35, lens: LENS.life, role: 'synthesis' },
    ],
    probeIds: [PROBE_EXACT_VIRTUAL_HUMAN_CLEARANCE.id],
    hyperEdgeId: 'he.natsci.whole-body-pbpk-synthesis',
    tags: ['natsci', 'virtual-human', 'pbpk'],
  },
  {
    id: 'act.natsci.aska-pressure-vessel-fracture-audit',
    title: 'Aska-Physical Pressure Vessel Lame Stress & Leak-Before-Break Audit',
    summary: 'Audit a R/t = 10 pressure shell where thin-wall hoop stress looks safe (+3 MPa) while exact triaxial Lame bore stress yields (-257/21 MPa) and sub-yield cracks propagate.',
    kind: 'aletheia-lab',
    primaryLens: LENS.industry,
    secondaryLenses: [LENS.chemistry],
    complexityTier: 6,
    evidenceChannel: 'application',
    provenanceRequired: true,
    estimatedMinutes: 25,
    prerequisiteNodeIds: [ASKA_IDS.stoneRock, CHEM_IDS.ferrushMelt],
    evidenceWeights: [
      { nodeId: ASKA_IDS.tensorEquilibriumFailure, weight: 0.4, lens: LENS.industry, role: 'primary' },
      { nodeId: ASKA_IDS.lameBuckling, weight: 0.3, lens: LENS.industry, role: 'secondary' },
      { nodeId: ASKA_IDS.griffithParis, weight: 0.3, lens: LENS.industry, role: 'synthesis' },
    ],
    probeIds: [PROBE_EXACT_LAME_FRACTURE.id],
    hyperEdgeId: 'he.natsci.structural-metallurgy-fracture-synthesis',
    tags: ['natsci', 'aska-physical', 'structures'],
  },
]

// ---------------------------------------------------------------------------
// Aggregated Nodes, Edges, Obstructions, Certificates & GraphBundles
// ---------------------------------------------------------------------------

export const NATSCI_INVARIANTS = [
  ...OPTICS_INVARIANTS,
  ...PHYSICS_INVARIANTS,
  ...CHEM_INVARIANTS,
  ...ASKA_INVARIANTS,
  ...BIO_INVARIANTS,
] as const

export const NATSCI_PORTALS = [
  ...OPTICS_PORTALS,
  ...PHYSICS_PORTALS,
  ...CHEM_PORTALS,
  ...ASKA_PORTALS,
  ...BIO_PORTALS,
] as const

export const NATSCI_NODES: readonly GraphNode[] = [...NATSCI_INVARIANTS, ...NATSCI_PORTALS]

export const NATSCI_INTERNAL_EDGES: readonly ConceptEdge[] = [
  ...OPTICS_EDGES,
  ...PHYSICS_EDGES,
  ...CHEM_EDGES,
  ...ASKA_EDGES,
  ...BIO_EDGES,
  ...NATSCI_INTERNAL_ISOMORPHISM_EDGES,
]

export const NATSCI_BOUNDARY_OBSTRUCTIONS: readonly BoundaryObstruction[] = NATSCI_INTERNAL_EDGES.flatMap((e) =>
  e.edgeType === 'boundary_obstruction' ? [e.obstruction] : [],
)

/** Self-contained NatSci bundle: validates standalone with 0 errors and 0 warnings. */
export const NATSCI_BUNDLE: GraphBundle = {
  nodes: NATSCI_NODES,
  edges: NATSCI_INTERNAL_EDGES,
  hyperEdges: NATSCI_HYPEREDGES,
  activities: NATSCI_ACTIVITIES,
  isomorphisms: NATSCI_INTERNAL_ISOMORPHISMS,
  probes: NATSCI_INTERNAL_PROBES,
}

/** Cross-spine bridge bundle wiring NatSci nodes directly into @canon's invariants and ML portals. */
export const NATSCI_CANON_BRIDGE_BUNDLE: GraphBundle = {
  edges: NATSCI_CANON_BRIDGE_EDGES,
  isomorphisms: NATSCI_CANON_ISOMORPHISMS,
  probes: NATSCI_CANON_TRANSFER_PROBES,
}

/** Combined NatSci + cross-Canon bridge bundle for full unified engine assembly. */
export const NATSCI_MERGED_BUNDLE: GraphBundle = {
  nodes: NATSCI_NODES,
  edges: [...NATSCI_INTERNAL_EDGES, ...NATSCI_CANON_BRIDGE_EDGES],
  hyperEdges: NATSCI_HYPEREDGES,
  activities: NATSCI_ACTIVITIES,
  isomorphisms: ALL_NATSCI_ISOMORPHISMS,
  probes: ALL_NATSCI_PROBES,
}

export function buildNatSciConceptGraph(): UnifiedConceptGraph {
  return UnifiedConceptGraph.fromBundle(NATSCI_BUNDLE)
}

/**
 * Merges NATSCI_BUNDLE into an existing UnifiedConceptGraph, and automatically
 * attaches NATSCI_CANON_BRIDGE_BUNDLE whenever @canon's target nodes are present.
 */
export function attachNatSciToGraph(graph: UnifiedConceptGraph): UnifiedConceptGraph {
  const withCore = graph.merge(NATSCI_BUNDLE)
  const canonReady =
    withCore.hasNode(CANON_ML_PORTALS.heavyBall) &&
    withCore.hasNode(CANON_ML_PORTALS.emaMoment) &&
    withCore.hasNode(CANON_ML_PORTALS.mixupBarycentric) &&
    withCore.hasNode(CANON_REFS.symplectic) &&
    withCore.hasNode(CANON_REFS.exponentialRelaxation) &&
    withCore.hasNode(CANON_REFS.torqueBalance) &&
    withCore.hasNode(CANON_REFS.convexCombination) &&
    withCore.hasNode(CANON_REFS.laplacian) &&
    withCore.hasNode(CANON_REFS.schur) &&
    withCore.hasNode(CANON_REFS.kkt)
  return canonReady ? withCore.merge(NATSCI_CANON_BRIDGE_BUNDLE) : withCore
}

export function runAllNatSciCertificates(): CertResult[] {
  return [
    ...opticsCertificates(),
    ...physicsCertificates(),
    ...chemistryCertificates(),
    ...askaPhysicalCertificates(),
    ...bioVirtualHumanCertificates(),
  ]
}
