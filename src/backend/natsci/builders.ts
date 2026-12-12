/**
 * Small typed builders so the natsci domain files stay declarative.
 * Edge direction follows the shared contract: `from` is the prerequisite,
 * the more general node or the naive model; `to` is the dependent, the
 * specialization or the resolving model.
 */

import type {
  BoundaryObstruction,
  BoundaryObstructionEdge,
  ComplexityTier,
  CompositionEdge,
  DecaySpec,
  DomainLens,
  DomainPortal,
  EdumonSourceRef,
  HyperEdge,
  InvariantNode,
  IsomorphismEdge,
  LensProjection,
  PrerequisiteEdge,
  SpecializationEdge,
  SpineId,
  SubstrateSupportEdge,
} from '../types'

/** Lenses introduced for natural science and engineering (see types.ts DomainLens). */
export const LENS = {
  physics: 'fundamental-physics-gravity',
  chemistry: 'chemistry-materials',
  life: 'life-sciences-physiology',
  industry: 'industrial-physical-engineering',
  history: 'historical-science',
  edumon: 'edumon-world',
  ml: 'computational-ml',
  math: 'mathematical-formal',
  engineering: 'engineering-systems',
  natural: 'physical-natural',
} as const satisfies Record<string, DomainLens>

export const NATSCI_SPINES = {
  opticsGravity: 'natsci-optics-mechanics-gravity',
  chemistryEnergy: 'natsci-chemistry-materials-energy',
  lifePhysiology: 'natsci-life-physiology',
  balance: 'balance-flow-spectral-ml',
  constraints: 'constraints-duality-matching-pruning',
  waves: 'waves-tomography-bilinear-rope',
} as const satisfies Record<string, SpineId>

const DECAY_BY_TIER: Record<ComplexityTier, DecaySpec> = {
  1: { disuse: { decayClass: 'C', halfLifeDays: 365, retentionFloor: 0.6 } },
  2: { disuse: { decayClass: 'C', halfLifeDays: 240, retentionFloor: 0.5 } },
  3: { disuse: { decayClass: 'C', halfLifeDays: 180, retentionFloor: 0.4 } },
  4: { disuse: { decayClass: 'D', halfLifeDays: 120, retentionFloor: 0.3 } },
  5: { disuse: { decayClass: 'D', halfLifeDays: 90, retentionFloor: 0.25 } },
  6: { disuse: { decayClass: 'D', halfLifeDays: 60, retentionFloor: 0.2 } },
}

export function decayFor(tier: ComplexityTier): DecaySpec {
  return DECAY_BY_TIER[tier]
}

export interface InvariantInit {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly structuralStatement: string
  readonly tier: ComplexityTier
  readonly spines: readonly SpineId[]
  readonly operatorSignature?: string
  readonly frontier?: boolean
  readonly projections?: readonly LensProjection[]
  readonly probeIds?: readonly string[]
  readonly tags?: readonly string[]
}

export function invariant(i: InvariantInit): InvariantNode {
  return {
    kind: 'invariant',
    id: i.id,
    title: i.title,
    summary: i.summary,
    structuralStatement: i.structuralStatement,
    operatorSignature: i.operatorSignature,
    complexityTier: i.tier,
    spineIds: i.spines,
    isFrontier: i.frontier ?? i.tier >= 5,
    projections: i.projections,
    decay: decayFor(i.tier),
    probeIds: i.probeIds,
    tags: ['natsci', ...(i.tags ?? [])],
  }
}

export interface PortalInit {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly lens: DomainLens
  readonly tier: ComplexityTier
  readonly invariantIds: readonly string[]
  readonly phenomenon: string
  readonly observables: readonly string[]
  readonly validRegime: string
  /** Upstream research home, e.g. `aska-physical/heat-exchanger-ntu-lmtd-certs`. */
  readonly sourceRepo?: string
  readonly edumonRef?: EdumonSourceRef
  readonly probeIds?: readonly string[]
  readonly tags?: readonly string[]
}

export function portal(p: PortalInit): DomainPortal {
  const tags = ['natsci', ...(p.sourceRepo ? [`repo:${p.sourceRepo}`] : []), ...(p.tags ?? [])]
  return {
    kind: 'portal',
    id: p.id,
    title: p.title,
    summary: p.summary,
    lens: p.lens,
    complexityTier: p.tier,
    invariantIds: p.invariantIds,
    sourceSystem: p.edumonRef ? 'edumon-mvp' : 'natsci',
    phenomenon: p.phenomenon,
    observables: p.observables,
    validRegime: p.validRegime,
    edumonRef: p.edumonRef,
    decay: decayFor(p.tier),
    probeIds: p.probeIds,
    tags,
  }
}

const eid = (kind: string, from: string, to: string): string =>
  `edge.natsci.${kind}.${from.replace(/^(portal|inv)\.(natsci\.)?/, '')}--${to.replace(/^(portal|inv)\.(natsci\.)?/, '')}`

export function prereq(from: string, to: string, rationale: string, requiredMastery = 0.6): PrerequisiteEdge {
  return { id: eid('pre', from, to), edgeType: 'prerequisite', from, to, rationale, requiredMastery, tags: ['natsci'] }
}

export function specializes(from: string, to: string, constraintAdded: string): SpecializationEdge {
  return { id: eid('spec', from, to), edgeType: 'specialization', from, to, constraintAdded, rationale: constraintAdded, tags: ['natsci'] }
}

export function substrate(from: string, to: string, rationale: string, influenceScore = 6): SubstrateSupportEdge {
  return { id: eid('sub', from, to), edgeType: 'substrate_support', from, to, rationale, influenceScore, tags: ['natsci'] }
}

export function isoEdge(from: string, to: string, isomorphismId: string, validRegime: string): IsomorphismEdge {
  return {
    id: eid('iso', from, to),
    edgeType: 'isomorphism',
    from,
    to,
    isomorphismId,
    bidirectional: true,
    validRegime,
    rationale: `Executable intertwining map ${isomorphismId}`,
    tags: ['natsci'],
  }
}

export function composes(from: string, to: string, hyperEdgeId: string, role: string): CompositionEdge {
  return { id: eid('comp', from, to), edgeType: 'composition', from, to, hyperEdgeId, role, tags: ['natsci'] }
}

export function obstructs(from: string, to: string, obstruction: BoundaryObstruction): BoundaryObstructionEdge {
  return {
    id: eid('obs', from, to),
    edgeType: 'boundary_obstruction',
    from,
    to,
    obstruction: { ...obstruction, resolvingNodeId: obstruction.resolvingNodeId ?? to },
    rationale: obstruction.regimeBoundary,
    tags: ['natsci'],
  }
}

export function hyper(
  id: string,
  sources: readonly string[],
  target: string,
  synthesisCondition: string,
  probeId?: string,
): HyperEdge {
  return { id, edgeType: 'composition', sources, target, synthesisCondition, probeId, tags: ['natsci'] }
}
