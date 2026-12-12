/**
 * Immutable, deterministic UnifiedConceptGraph engine & contract validator.
 *
 * Unifies MetaMap v0.4 graph validation (Rules 1-14: band contiguity, channel-cap
 * reachability sum >= 1.0, contribution conservation, substrate omission tells,
 * fixpoint root reachability) with Aletheia Gate 5 & Law 2b structural invariants
 * (strict prerequisite/specialization DAG acyclicity, zero dangling IDs, mandatory
 * executable isomorphismId bindings, mandatory counterexample witnesses on
 * boundary_obstruction edges, and elementary-to-frontier continuity).
 */

import {
  EVIDENCE_CHANNELS,
  METAMAP_BAND_MULTIPLIERS,
  METAMAP_BAND_RANGES,
  type ActivitySpec,
  type BoundaryObstructionEdge,
  type ConceptEdge,
  type ConceptUnificationView,
  type CrossLensBridge,
  type DomainLens,
  type DomainPortal,
  type EdgeType,
  type ExecutableIsomorphism,
  type GraphBundle,
  type GraphNode,
  type GraphValidationIssue,
  type GraphValidationOptions,
  type GraphValidationReport,
  type HyperEdge,
  type InvariantNode,
  type IsomorphismEdge,
  type LearnerState,
  type NodeMasteryRecord,
  type ProbeSpec,
  type SpineId,
  type SubstrateNode,
  type SynthesisReadinessStatus,
} from './types'

/** Ported directly from MetaMap validate.py Rule 6 (word-boundary substrate tells). */
const SUBSTRATE_TELLS: Readonly<Record<string, readonly string[]>> = {
  fine_motor_dexterity: [
    'solder',
    'crimp',
    'screw',
    'assembl',
    'suture',
    'stitch',
    'sew',
    'fingering',
    'knife',
    'needle',
    'wire',
    'precision',
    'hand-tool',
  ],
  attention: [
    'sustained attention',
    'sustained focus',
    'sustained concentration',
    'continuous attention',
    'continuously monitor',
    'continuously observ',
    'uninterrupted attention',
    'uninterrupted focus',
    'for hours',
    'hours at a stretch',
    'vigilance',
  ],
  memory: ['from memory', 'memoris', 'memoriz', 'recall', 'repertoire'],
  emotional_recognition: [
    'attest',
    'felt understood',
    'counterparty',
    'mediate',
    'mediation',
    'mediator',
    'mediating',
  ],
  reading_comprehension: ['primary source', 'literature', 'refereed', 'publication'],
}

const RESERVED_METAMAP_ACTIVITY_IDS = new Set(['any_assay_event'])

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function sortById<T extends { readonly id: string }>(items: Iterable<T>): T[] {
  return [...items].sort((a, b) => compareIds(a.id, b.id))
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function primaryLensOfNode(node: GraphNode): DomainLens {
  if (node.kind === 'portal') return node.lens
  if (node.kind === 'substrate') return node.primaryLens
  if (node.projections && node.projections.length > 0) return node.projections[0].lens
  return 'mathematical-formal'
}

export function isFrontierNode(node: GraphNode): boolean {
  if (node.kind === 'invariant' && node.isFrontier === true) return true
  return node.complexityTier >= 5
}

export function isElementaryEntryNode(node: GraphNode): boolean {
  if (node.kind === 'substrate' && node.isRoot) return true
  return node.complexityTier <= 2
}

export interface TraversalOptions {
  readonly edgeTypes?: readonly EdgeType[]
  readonly includeHyperEdges?: boolean
  readonly includePortalProjections?: boolean
  readonly maxDepth?: number
}

export interface SubgraphExtractionOptions {
  readonly includeAttachedPortals?: boolean
  readonly includeSupportingSubstrates?: boolean
  readonly includeAncestorPrerequisites?: boolean
}

export interface SynthesisQueryOptions {
  readonly defaultRequiredMastery?: number
  readonly completedSynthesisIds?: readonly string[]
}

export class GraphContractError extends Error {
  readonly report: GraphValidationReport

  constructor(report: GraphValidationReport) {
    const summary = report.errors
      .slice(0, 8)
      .map((e) => `[${e.rule}] ${e.message}`)
      .join('; ')
    super(`UnifiedConceptGraph failed contract validation (${report.errors.length} error(s)): ${summary}`)
    this.name = 'GraphContractError'
    this.report = report
  }
}

export class UnifiedConceptGraph {
  private readonly nodesById: ReadonlyMap<string, GraphNode>
  private readonly edgesById: ReadonlyMap<string, ConceptEdge>
  private readonly hyperEdgesById: ReadonlyMap<string, HyperEdge>
  private readonly activitiesById: ReadonlyMap<string, ActivitySpec>
  private readonly isomorphismsById: ReadonlyMap<string, ExecutableIsomorphism>
  private readonly probesById: ReadonlyMap<string, ProbeSpec>

  private readonly outgoingByNode: ReadonlyMap<string, readonly ConceptEdge[]>
  private readonly incomingByNode: ReadonlyMap<string, readonly ConceptEdge[]>
  private readonly hyperEdgesByTarget: ReadonlyMap<string, readonly HyperEdge[]>
  private readonly hyperEdgesBySource: ReadonlyMap<string, readonly HyperEdge[]>
  private readonly portalsByInvariant: ReadonlyMap<string, readonly DomainPortal[]>
  private readonly activitiesByNode: ReadonlyMap<string, readonly ActivitySpec[]>
  private readonly probesByNode: ReadonlyMap<string, readonly ProbeSpec[]>

  constructor(bundle: GraphBundle = {}) {
    const nodeMap = new Map<string, GraphNode>()
    for (const node of sortById(bundle.nodes ?? [])) {
      nodeMap.set(node.id, node)
    }
    this.nodesById = nodeMap

    const edgeMap = new Map<string, ConceptEdge>()
    for (const edge of sortById(bundle.edges ?? [])) {
      edgeMap.set(edge.id, edge)
    }
    this.edgesById = edgeMap

    const hyperMap = new Map<string, HyperEdge>()
    for (const he of sortById(bundle.hyperEdges ?? [])) {
      hyperMap.set(he.id, he)
    }
    this.hyperEdgesById = hyperMap

    const actMap = new Map<string, ActivitySpec>()
    for (const act of sortById(bundle.activities ?? [])) {
      actMap.set(act.id, act)
    }
    this.activitiesById = actMap

    const isoMap = new Map<string, ExecutableIsomorphism>()
    for (const iso of sortById(bundle.isomorphisms ?? [])) {
      isoMap.set(iso.id, iso)
    }
    this.isomorphismsById = isoMap

    const probeMap = new Map<string, ProbeSpec>()
    for (const probe of sortById(bundle.probes ?? [])) {
      probeMap.set(probe.id, probe)
    }
    this.probesById = probeMap

    // Build deterministic sorted adjacency tables
    const outTmp = new Map<string, ConceptEdge[]>()
    const inTmp = new Map<string, ConceptEdge[]>()
    for (const edge of this.edgesById.values()) {
      let outList = outTmp.get(edge.from)
      if (!outList) {
        outList = []
        outTmp.set(edge.from, outList)
      }
      outList.push(edge)

      let inList = inTmp.get(edge.to)
      if (!inList) {
        inList = []
        inTmp.set(edge.to, inList)
      }
      inList.push(edge)
    }
    this.outgoingByNode = outTmp
    this.incomingByNode = inTmp

    const heByTargetTmp = new Map<string, HyperEdge[]>()
    const heBySourceTmp = new Map<string, HyperEdge[]>()
    for (const he of this.hyperEdgesById.values()) {
      let tList = heByTargetTmp.get(he.target)
      if (!tList) {
        tList = []
        heByTargetTmp.set(he.target, tList)
      }
      tList.push(he)

      for (const src of he.sources) {
        let sList = heBySourceTmp.get(src)
        if (!sList) {
          sList = []
          heBySourceTmp.set(src, sList)
        }
        sList.push(he)
      }
    }
    this.hyperEdgesByTarget = heByTargetTmp
    this.hyperEdgesBySource = heBySourceTmp

    const portalsByInvTmp = new Map<string, DomainPortal[]>()
    for (const node of this.nodesById.values()) {
      if (node.kind !== 'portal') continue
      for (const invId of node.invariantIds) {
        let pList = portalsByInvTmp.get(invId)
        if (!pList) {
          pList = []
          portalsByInvTmp.set(invId, pList)
        }
        pList.push(node)
      }
    }
    this.portalsByInvariant = portalsByInvTmp

    const actByNodeTmp = new Map<string, ActivitySpec[]>()
    for (const act of this.activitiesById.values()) {
      const seen = new Set<string>()
      for (const ew of act.evidenceWeights) {
        if (seen.has(ew.nodeId)) continue
        seen.add(ew.nodeId)
        let list = actByNodeTmp.get(ew.nodeId)
        if (!list) {
          list = []
          actByNodeTmp.set(ew.nodeId, list)
        }
        list.push(act)
      }
    }
    this.activitiesByNode = actByNodeTmp

    const probeByNodeTmp = new Map<string, ProbeSpec[]>()
    for (const probe of this.probesById.values()) {
      const seen = new Set<string>()
      for (const targetId of probe.targetNodeIds) {
        if (seen.has(targetId)) continue
        seen.add(targetId)
        let list = probeByNodeTmp.get(targetId)
        if (!list) {
          list = []
          probeByNodeTmp.set(targetId, list)
        }
        list.push(probe)
      }
    }
    this.probesByNode = probeByNodeTmp
  }

  static empty(): UnifiedConceptGraph {
    return new UnifiedConceptGraph()
  }

  static fromBundle(bundle: GraphBundle): UnifiedConceptGraph {
    return new UnifiedConceptGraph(bundle)
  }

  // -------------------------------------------------------------------------
  // Immutable Builders & Mergers
  // -------------------------------------------------------------------------

  toBundle(): GraphBundle {
    return {
      nodes: this.getAllNodes(),
      edges: this.getAllEdges(),
      hyperEdges: this.getAllHyperEdges(),
      activities: this.getAllActivities(),
      isomorphisms: this.getAllIsomorphisms(),
      probes: this.getAllProbes(),
    }
  }

  withBundle(addition: GraphBundle): UnifiedConceptGraph {
    return new UnifiedConceptGraph({
      nodes: [...this.nodesById.values(), ...(addition.nodes ?? [])],
      edges: [...this.edgesById.values(), ...(addition.edges ?? [])],
      hyperEdges: [...this.hyperEdgesById.values(), ...(addition.hyperEdges ?? [])],
      activities: [...this.activitiesById.values(), ...(addition.activities ?? [])],
      isomorphisms: [...this.isomorphismsById.values(), ...(addition.isomorphisms ?? [])],
      probes: [...this.probesById.values(), ...(addition.probes ?? [])],
    })
  }

  merge(other: UnifiedConceptGraph | GraphBundle): UnifiedConceptGraph {
    const bundle = other instanceof UnifiedConceptGraph ? other.toBundle() : other
    return this.withBundle(bundle)
  }

  withNode(node: GraphNode): UnifiedConceptGraph {
    return this.withBundle({ nodes: [node] })
  }

  withNodes(nodes: readonly GraphNode[]): UnifiedConceptGraph {
    return this.withBundle({ nodes })
  }

  withEdge(edge: ConceptEdge): UnifiedConceptGraph {
    return this.withBundle({ edges: [edge] })
  }

  withEdges(edges: readonly ConceptEdge[]): UnifiedConceptGraph {
    return this.withBundle({ edges })
  }

  withHyperEdge(hyperEdge: HyperEdge): UnifiedConceptGraph {
    return this.withBundle({ hyperEdges: [hyperEdge] })
  }

  withHyperEdges(hyperEdges: readonly HyperEdge[]): UnifiedConceptGraph {
    return this.withBundle({ hyperEdges })
  }

  withActivity(activity: ActivitySpec): UnifiedConceptGraph {
    return this.withBundle({ activities: [activity] })
  }

  withActivities(activities: readonly ActivitySpec[]): UnifiedConceptGraph {
    return this.withBundle({ activities })
  }

  withIsomorphism(isomorphism: ExecutableIsomorphism): UnifiedConceptGraph {
    return this.withBundle({ isomorphisms: [isomorphism] })
  }

  withIsomorphisms(isomorphisms: readonly ExecutableIsomorphism[]): UnifiedConceptGraph {
    return this.withBundle({ isomorphisms })
  }

  withProbe(probe: ProbeSpec): UnifiedConceptGraph {
    return this.withBundle({ probes: [probe] })
  }

  withProbes(probes: readonly ProbeSpec[]): UnifiedConceptGraph {
    return this.withBundle({ probes })
  }

  // -------------------------------------------------------------------------
  // Deterministic Entity Accessors
  // -------------------------------------------------------------------------

  hasNode(id: string): boolean {
    return this.nodesById.has(id)
  }

  getNode(id: string): GraphNode | undefined {
    return this.nodesById.get(id)
  }

  getSubstrate(id: string): SubstrateNode | undefined {
    const node = this.nodesById.get(id)
    return node?.kind === 'substrate' ? node : undefined
  }

  getInvariant(id: string): InvariantNode | undefined {
    const node = this.nodesById.get(id)
    return node?.kind === 'invariant' ? node : undefined
  }

  getPortal(id: string): DomainPortal | undefined {
    const node = this.nodesById.get(id)
    return node?.kind === 'portal' ? node : undefined
  }

  getAllNodes(): GraphNode[] {
    return [...this.nodesById.values()]
  }

  getSubstrates(): SubstrateNode[] {
    return [...this.nodesById.values()].filter((n): n is SubstrateNode => n.kind === 'substrate')
  }

  getInvariants(): InvariantNode[] {
    return [...this.nodesById.values()].filter((n): n is InvariantNode => n.kind === 'invariant')
  }

  getPortals(): DomainPortal[] {
    return [...this.nodesById.values()].filter((n): n is DomainPortal => n.kind === 'portal')
  }

  getPortalsForInvariant(invariantId: string): DomainPortal[] {
    return [...(this.portalsByInvariant.get(invariantId) ?? [])]
  }

  getPortalsByLens(lens: DomainLens): DomainPortal[] {
    return this.getPortals().filter((p) => p.lens === lens)
  }

  getFrontierNodes(): GraphNode[] {
    return [...this.nodesById.values()].filter(isFrontierNode)
  }

  getEdge(id: string): ConceptEdge | undefined {
    return this.edgesById.get(id)
  }

  getAllEdges(): ConceptEdge[] {
    return [...this.edgesById.values()]
  }

  getOutgoingEdges(nodeId: string, edgeTypes?: readonly EdgeType[]): ConceptEdge[] {
    const edges = this.outgoingByNode.get(nodeId) ?? []
    if (!edgeTypes) return [...edges]
    const allowed = new Set(edgeTypes)
    return edges.filter((e) => allowed.has(e.edgeType))
  }

  getIncomingEdges(nodeId: string, edgeTypes?: readonly EdgeType[]): ConceptEdge[] {
    const edges = this.incomingByNode.get(nodeId) ?? []
    if (!edgeTypes) return [...edges]
    const allowed = new Set(edgeTypes)
    return edges.filter((e) => allowed.has(e.edgeType))
  }

  getHyperEdge(id: string): HyperEdge | undefined {
    return this.hyperEdgesById.get(id)
  }

  getAllHyperEdges(): HyperEdge[] {
    return [...this.hyperEdgesById.values()]
  }

  getHyperEdgesTargeting(nodeId: string): HyperEdge[] {
    return [...(this.hyperEdgesByTarget.get(nodeId) ?? [])]
  }

  getHyperEdgesFromSource(nodeId: string): HyperEdge[] {
    return [...(this.hyperEdgesBySource.get(nodeId) ?? [])]
  }

  getActivity(id: string): ActivitySpec | undefined {
    return this.activitiesById.get(id)
  }

  getAllActivities(): ActivitySpec[] {
    return [...this.activitiesById.values()]
  }

  getActivitiesForNode(nodeId: string): ActivitySpec[] {
    return [...(this.activitiesByNode.get(nodeId) ?? [])]
  }

  getIsomorphism(id: string): ExecutableIsomorphism | undefined {
    return this.isomorphismsById.get(id)
  }

  getAllIsomorphisms(): ExecutableIsomorphism[] {
    return [...this.isomorphismsById.values()]
  }

  getIsomorphismsForNode(nodeId: string): ExecutableIsomorphism[] {
    return [...this.isomorphismsById.values()].filter(
      (iso) =>
        iso.sourceNodeId === nodeId ||
        iso.targetNodeId === nodeId ||
        iso.invariantId === nodeId,
    )
  }

  getProbe(id: string): ProbeSpec | undefined {
    return this.probesById.get(id)
  }

  getAllProbes(): ProbeSpec[] {
    return [...this.probesById.values()]
  }

  getProbesForNode(nodeId: string): ProbeSpec[] {
    return [...(this.probesByNode.get(nodeId) ?? [])]
  }

  // -------------------------------------------------------------------------
  // Strict Contract Validator (MetaMap validate.py + Aletheia Gate 5)
  // -------------------------------------------------------------------------

  validate(options: GraphValidationOptions = {}): GraphValidationReport {
    const errors: GraphValidationIssue[] = []
    const warnings: GraphValidationIssue[] = []

    const err = (rule: string, message: string, entityId?: string) => {
      errors.push({ severity: 'error', rule, message, entityId })
    }
    const warn = (rule: string, message: string, entityId?: string) => {
      warnings.push({ severity: 'warning', rule, message, entityId })
    }

    const requireRegisteredIsomorphisms = options.requireRegisteredIsomorphisms ?? true
    const executeIsomorphismChecks = options.executeIsomorphismChecks ?? false
    const requireFrontierReachability = options.requireElementaryToFrontierReachability ?? true

    let substrateCount = 0
    let invariantCount = 0
    let portalCount = 0
    let frontierNodeCount = 0

    // 1. Validate Nodes & MetaMap Node Rules (Rules 1, 2, 7, 9, 11, 12, 14)
    for (const node of this.nodesById.values()) {
      if (!node.id || !node.id.trim()) {
        err('node.id_required', 'Node id must be non-empty', node.id)
      }
      if (!node.title || !node.title.trim()) {
        err('node.title_required', `Node ${node.id}: title must be non-empty`, node.id)
      }

      if (node.kind === 'substrate') substrateCount++
      else if (node.kind === 'invariant') invariantCount++
      else if (node.kind === 'portal') portalCount++
      if (isFrontierNode(node)) frontierNodeCount++

      if (node.kind === 'invariant') {
        if (!node.structuralStatement || !node.structuralStatement.trim()) {
          err(
            'invariant.statement_required',
            `Invariant ${node.id}: structuralStatement must be non-empty`,
            node.id,
          )
        }
        if (!node.spineIds || node.spineIds.length === 0) {
          err(
            'invariant.spine_required',
            `Invariant ${node.id}: must declare at least one spineId`,
            node.id,
          )
        }
      }

      if (node.kind === 'portal') {
        for (const invId of node.invariantIds) {
          const target = this.nodesById.get(invId)
          if (!target) {
            err(
              'orphan.portal_invariant',
              `Portal ${node.id} references unknown invariantId '${invId}'`,
              node.id,
            )
          } else if (target.kind !== 'invariant') {
            err(
              'portal.non_invariant_target',
              `Portal ${node.id} references '${invId}' (kind '${target.kind}'), expected 'invariant'`,
              node.id,
            )
          }
        }
      }

      // Probe references on invariants/portals (when probes are registered in graph)
      if ((node.kind === 'invariant' || node.kind === 'portal') && node.probeIds) {
        for (const pid of node.probeIds) {
          if (this.probesById.size > 0 && !this.probesById.has(pid)) {
            err('orphan.node_probe', `Node ${node.id} references unregistered probeId '${pid}'`, node.id)
          }
        }
      }

      // MetaMap Rules 1 & 2: 7-band structure & depth-class conformance
      if (node.bands) {
        if (node.bands.length !== 7) {
          err('bands.count', `${node.id}: ${node.bands.length} bands, expected 7`, node.id)
        } else {
          const ranges = node.bands.map((b) => b.levels)
          if (ranges[0][0] !== 0) {
            err('bands.start', `${node.id}: first band starts at ${ranges[0][0]}, expected 0`, node.id)
          }
          for (let i = 0; i < ranges.length - 1; i++) {
            if (ranges[i][1] + 1 !== ranges[i + 1][0]) {
              err(
                'bands.contiguity',
                `${node.id}: gap or overlap between band ${i + 1} [${ranges[i]}] and band ${i + 2} [${ranges[i + 1]}]`,
                node.id,
              )
            }
          }
          if (node.maxKnownLevel !== undefined && ranges[6][1] !== node.maxKnownLevel) {
            err(
              'bands.max',
              `${node.id}: last band ends at ${ranges[6][1]}, maxKnownLevel is ${node.maxKnownLevel}`,
              node.id,
            )
          }
          if (node.depthClass) {
            const expectedRanges = METAMAP_BAND_RANGES[node.depthClass]
            const matches = ranges.every(
              (r, idx) => r[0] === expectedRanges[idx][0] && r[1] === expectedRanges[idx][1],
            )
            if (!matches) {
              err(
                'bands.depth_class',
                `${node.id}: band ranges do not match ${node.depthClass} table`,
                node.id,
              )
            }
          }
          for (let i = 0; i < node.bands.length; i++) {
            const b = node.bands[i]
            const expectedIdx = i + 1
            if (b.bandIndex !== expectedIdx) {
              err(
                'bands.index',
                `${node.id} band at position ${i}: bandIndex is ${String(b.bandIndex)}, expected ${expectedIdx}`,
                node.id,
              )
            }
            if (node.spBase !== undefined) {
              const expectedSp = node.spBase * METAMAP_BAND_MULTIPLIERS[i]
              if (b.spPerLevel !== expectedSp) {
                err(
                  'bands.cost',
                  `${node.id} band ${expectedIdx}: spPerLevel ${b.spPerLevel}, expected ${expectedSp}`,
                  node.id,
                )
              }
            }
          }
        }

        // Rule 7: monotonic time floors
        const floors = node.bands
          .map((b) => b.minElapsedDays)
          .filter((d): d is number => d !== undefined)
        for (let i = 0; i < floors.length - 1; i++) {
          if (floors[i] > floors[i + 1]) {
            err(
              'time_floors.monotonic',
              `${node.id}: minElapsedDays not monotonic across bands`,
              node.id,
            )
            break
          }
        }
      }

      // MetaMap Rules 9 & 14: channel caps in [0,1], all 7 bands covered, and sum >= 1.0
      if (node.channelCapOverride) {
        const bandKeys = Object.keys(node.channelCapOverride).map(Number).sort((a, b) => a - b)
        if (
          bandKeys.length !== 7 ||
          bandKeys.some((k, idx) => k !== idx + 1)
        ) {
          err(
            'caps.coverage',
            `${node.id}: channelCapOverride must cover all 7 bands (1..7)`,
            node.id,
          )
        }
        for (const bKey of bandKeys) {
          const capRow = node.channelCapOverride[bKey]
          if (!capRow) continue
          let sum = 0
          for (const ch of EVIDENCE_CHANNELS) {
            const val = capRow[ch]
            if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > 1) {
              err(
                'caps.range',
                `${node.id} band ${bKey} ${ch}: ${String(val)} outside [0, 1]`,
                node.id,
              )
            } else {
              sum += val
            }
          }
          if (sum < 1.0 - 1e-9) {
            err(
              'caps.sum',
              `${node.id} band ${bKey}: channel caps sum to ${sum.toFixed(2)} (< 1.0); level structurally unreachable`,
              node.id,
            )
          }
        }
      }

      // MetaMap Rule 11: risk & overuse safety checks
      if (node.kind === 'substrate' || node.kind === 'portal') {
        if (node.risk && (node.risk.riskClass === 'moderate' || node.risk.riskClass === 'high')) {
          const hasHazards = Array.isArray(node.risk.hazards) && node.risk.hazards.length > 0
          if (!node.risk.ageCapCurve && !hasHazards) {
            err(
              'risk.cap',
              `${node.id}: riskClass '${node.risk.riskClass}' requires ageCapCurve or hazards`,
              node.id,
            )
          }
          if (node.risk.supervisorLiftable === undefined) {
            warn(
              'risk.liftable',
              `${node.id}: riskClass '${node.risk.riskClass}' without supervisorLiftable set`,
              node.id,
            )
          }
        }
        if (node.overuse && !(node.overuse.drillRateLimitMinPerDay > 0)) {
          err(
            'risk.overuse',
            `${node.id}: overuse block requires positive drillRateLimitMinPerDay`,
            node.id,
          )
        }
        if (node.evidenceTopology === 'derived' && (!node.derivedContributionInbound || node.derivedContributionInbound.length === 0)) {
          warn(
            'topology.ledger',
            `${node.id}: evidenceTopology 'derived' without derivedContributionInbound ledger`,
            node.id,
          )
        }
      }
    }

    // 2. Validate Edges (Dangling IDs, Self-Loops, Gate 5 Isomorphisms, Boundary Obstructions)
    for (const edge of this.edgesById.values()) {
      if (!this.nodesById.has(edge.from)) {
        err('orphan.edge_from', `Edge ${edge.id}: unknown source node '${edge.from}'`, edge.id)
      }
      if (!this.nodesById.has(edge.to)) {
        err('orphan.edge_to', `Edge ${edge.id}: unknown target node '${edge.to}'`, edge.id)
      }
      if (edge.from === edge.to) {
        err('edge.self_loop', `Edge ${edge.id}: self-loop on '${edge.from}' is forbidden`, edge.id)
      }

      if (edge.edgeType === 'substrate_support' && edge.influenceScore !== undefined) {
        if (!Number.isInteger(edge.influenceScore) || edge.influenceScore < 1 || edge.influenceScore > 10) {
          err(
            'influence.score',
            `Edge ${edge.id}: influenceScore ${edge.influenceScore} must be an integer in 1..10`,
            edge.id,
          )
        }
      }

      if (edge.edgeType === 'isomorphism') {
        if (!edge.isomorphismId || !edge.isomorphismId.trim()) {
          err(
            'isomorphism.id_required',
            `IsomorphismEdge ${edge.id} (${edge.from} -> ${edge.to}): mandatory isomorphismId missing (Aletheia Gate 5)`,
            edge.id,
          )
        } else if (requireRegisteredIsomorphisms && !this.isomorphismsById.has(edge.isomorphismId)) {
          err(
            'isomorphism.unregistered',
            `IsomorphismEdge ${edge.id}: isomorphismId '${edge.isomorphismId}' is not registered in graph.isomorphisms`,
            edge.id,
          )
        }
      }

      if (edge.edgeType === 'boundary_obstruction') {
        const obs = edge.obstruction
        if (!obs) {
          err(
            'obstruction.missing',
            `BoundaryObstructionEdge ${edge.id}: mandatory obstruction metadata missing`,
            edge.id,
          )
        } else {
          if (!obs.id || !obs.id.trim()) {
            err('obstruction.id_required', `Edge ${edge.id}: obstruction.id must be non-empty`, edge.id)
          }
          if (!obs.regimeBoundary || !obs.regimeBoundary.trim()) {
            err(
              'obstruction.regime_required',
              `Edge ${edge.id}: obstruction.regimeBoundary must be non-empty`,
              edge.id,
            )
          }
          if (!obs.violatedInvariant || !obs.violatedInvariant.trim()) {
            err(
              'obstruction.invariant_required',
              `Edge ${edge.id}: obstruction.violatedInvariant must be non-empty`,
              edge.id,
            )
          }
          if (!obs.validSubRegime || !obs.validSubRegime.trim()) {
            err(
              'obstruction.subregime_required',
              `Edge ${edge.id}: obstruction.validSubRegime must be non-empty (Law 2b)`,
              edge.id,
            )
          }
          const w = obs.counterexampleWitness
          if (
            !w ||
            !w.description ||
            !w.description.trim() ||
            w.minimalInput === undefined ||
            w.naivePrediction === undefined ||
            w.actualOutcome === undefined
          ) {
            err(
              'obstruction.witness_required',
              `Edge ${edge.id}: boundary_obstruction requires concrete counterexampleWitness (description, minimalInput, naivePrediction, actualOutcome)`,
              edge.id,
            )
          }
          if (obs.resolvingNodeId && !this.nodesById.has(obs.resolvingNodeId)) {
            err(
              'orphan.obstruction_resolver',
              `Edge ${edge.id}: obstruction.resolvingNodeId '${obs.resolvingNodeId}' does not exist`,
              edge.id,
            )
          }
          if (obs.negativeInfluence) {
            const sc = obs.negativeInfluence.score
            if (!Number.isInteger(sc) || sc < 1 || sc > 10) {
              err(
                'influence.score',
                `Edge ${edge.id}: negativeInfluence.score ${sc} must be integer in 1..10`,
                edge.id,
              )
            }
          }
        }
      }
    }

    // 3. Validate Registered ExecutableIsomorphisms
    for (const iso of this.isomorphismsById.values()) {
      const invNode = this.nodesById.get(iso.invariantId)
      if (!invNode) {
        err(
          'orphan.isomorphism_invariant',
          `ExecutableIsomorphism ${iso.id}: unknown invariantId '${iso.invariantId}'`,
          iso.id,
        )
      } else if (invNode.kind !== 'invariant') {
        err(
          'isomorphism.non_invariant',
          `ExecutableIsomorphism ${iso.id}: '${iso.invariantId}' has kind '${invNode.kind}', expected 'invariant'`,
          iso.id,
        )
      }
      if (!this.nodesById.has(iso.sourceNodeId)) {
        err(
          'orphan.isomorphism_source',
          `ExecutableIsomorphism ${iso.id}: unknown sourceNodeId '${iso.sourceNodeId}'`,
          iso.id,
        )
      }
      if (!this.nodesById.has(iso.targetNodeId)) {
        err(
          'orphan.isomorphism_target',
          `ExecutableIsomorphism ${iso.id}: unknown targetNodeId '${iso.targetNodeId}'`,
          iso.id,
        )
      }
      if (
        typeof iso.mapForward !== 'function' ||
        typeof iso.phiA !== 'function' ||
        typeof iso.phiB !== 'function' ||
        typeof iso.equalsB !== 'function' ||
        (iso.mapInverse !== undefined && typeof iso.mapInverse !== 'function') ||
        (iso.equalsA !== undefined && typeof iso.equalsA !== 'function')
      ) {
        err(
          'isomorphism.executable_functions',
          `ExecutableIsomorphism ${iso.id}: mapForward, phiA, phiB, equalsB (and optional mapInverse/equalsA) must be executable functions`,
          iso.id,
        )
      }
      if (!Array.isArray(iso.testStates) || iso.testStates.length === 0) {
        err(
          'isomorphism.test_states_required',
          `ExecutableIsomorphism ${iso.id}: must supply non-empty testStates`,
          iso.id,
        )
      }
      const bw = iso.breakdownWitness
      if (
        !bw ||
        !bw.description?.trim() ||
        !bw.violatedAssumption?.trim() ||
        bw.stateA === undefined
      ) {
        err(
          'isomorphism.breakdown_witness_required',
          `ExecutableIsomorphism ${iso.id}: must supply breakdownWitness (description, violatedAssumption, stateA)`,
          iso.id,
        )
      }

      if (
        executeIsomorphismChecks &&
        typeof iso.mapForward === 'function' &&
        typeof iso.phiA === 'function' &&
        typeof iso.phiB === 'function' &&
        typeof iso.equalsB === 'function' &&
        Array.isArray(iso.testStates)
      ) {
        for (let idx = 0; idx < iso.testStates.length; idx++) {
          const stateA = iso.testStates[idx]
          const lhs = iso.phiB(iso.mapForward(stateA))
          const rhs = iso.mapForward(iso.phiA(stateA))
          if (!iso.equalsB(lhs, rhs)) {
            err(
              'isomorphism.intertwining_failed',
              `ExecutableIsomorphism ${iso.id}: PhiB(T(x)) != T(PhiA(x)) at testStates[${idx}]`,
              iso.id,
            )
            break
          }
        }
        if (typeof iso.mapInverse === 'function' && typeof iso.equalsA === 'function') {
          for (let idx = 0; idx < iso.testStates.length; idx++) {
            const stateA = iso.testStates[idx]
            const roundTripped = iso.mapInverse(iso.mapForward(stateA))
            if (!iso.equalsA(roundTripped, stateA)) {
              err(
                'isomorphism.inverse_roundtrip_failed',
                `ExecutableIsomorphism ${iso.id}: mapInverse(mapForward(x)) != x at testStates[${idx}]`,
                iso.id,
              )
              break
            }
          }
        }
        if (bw && bw.stateA !== undefined) {
          const effPhiA = bw.brokenPhiA ?? iso.phiA
          const effPhiB = bw.brokenPhiB ?? iso.phiB
          const lhs = effPhiB(iso.mapForward(bw.stateA))
          const rhs = iso.mapForward(effPhiA(bw.stateA))
          if (iso.equalsB(lhs, rhs)) {
            err(
              'isomorphism.breakdown_not_triggered',
              `ExecutableIsomorphism ${iso.id}: breakdownWitness failed to break intertwining outside validRegime`,
              iso.id,
            )
          }
        }
      }
    }

    // 4. Validate HyperEdges
    for (const he of this.hyperEdgesById.values()) {
      if (!Array.isArray(he.sources) || he.sources.length < 2) {
        err(
          'hyperedge.min_sources',
          `HyperEdge ${he.id}: must declare at least 2 parent source nodes`,
          he.id,
        )
      }
      const uniqueSources = new Set(he.sources)
      if (uniqueSources.size !== he.sources.length) {
        err(
          'hyperedge.duplicate_source',
          `HyperEdge ${he.id}: duplicate node IDs in sources`,
          he.id,
        )
      }
      if (uniqueSources.has(he.target)) {
        err(
          'hyperedge.self_target',
          `HyperEdge ${he.id}: target '${he.target}' cannot also be a source`,
          he.id,
        )
      }
      for (const src of he.sources) {
        if (!this.nodesById.has(src)) {
          err('orphan.hyperedge_source', `HyperEdge ${he.id}: unknown source node '${src}'`, he.id)
        }
      }
      if (!this.nodesById.has(he.target)) {
        err('orphan.hyperedge_target', `HyperEdge ${he.id}: unknown target node '${he.target}'`, he.id)
      }
      const hasCondition =
        (he.synthesisCondition && he.synthesisCondition.trim().length > 0) ||
        (Array.isArray(he.conditions) && he.conditions.length > 0)
      if (!hasCondition) {
        err(
          'hyperedge.condition_required',
          `HyperEdge ${he.id}: must declare synthesisCondition or non-empty conditions`,
          he.id,
        )
      }
      if (he.probeId && this.probesById.size > 0 && !this.probesById.has(he.probeId)) {
        err(
          'orphan.hyperedge_probe',
          `HyperEdge ${he.id}: references unknown probeId '${he.probeId}'`,
          he.id,
        )
      }
      if (he.activityId && this.activitiesById.size > 0 && !this.activitiesById.has(he.activityId)) {
        err(
          'orphan.hyperedge_activity',
          `HyperEdge ${he.id}: references unknown activityId '${he.activityId}'`,
          he.id,
        )
      }
    }

    // 5. Validate Activities (MetaMap Rules 3, 4, 6, 10, 12)
    for (const act of this.activitiesById.values()) {
      if (!(act.estimatedMinutes > 0) || !Number.isFinite(act.estimatedMinutes)) {
        err(
          'activity.invalid_duration',
          `Activity ${act.id}: estimatedMinutes must be finite and > 0`,
          act.id,
        )
      }
      if (
        (act.evidenceChannel === 'application' || act.evidenceChannel === 'consequence') &&
        !act.provenanceRequired
      ) {
        warn(
          'provenance.binding',
          `Activity ${act.id}: channel '${act.evidenceChannel}' should set provenanceRequired: true`,
          act.id,
        )
      }
      for (const prereqId of act.prerequisiteNodeIds) {
        if (!this.nodesById.has(prereqId)) {
          err(
            'orphan.activity_prereq',
            `Activity ${act.id}: unknown prerequisiteNodeId '${prereqId}'`,
            act.id,
          )
        }
      }
      for (const gate of act.prerequisiteGates ?? []) {
        if (!this.nodesById.has(gate.nodeId)) {
          err(
            'orphan.activity_gate_node',
            `Activity ${act.id}: unknown prerequisiteGate nodeId '${gate.nodeId}'`,
            act.id,
          )
        }
      }
      if (!act.evidenceWeights || act.evidenceWeights.length === 0) {
        err(
          'activity.empty_evidence',
          `Activity ${act.id}: must declare at least one evidenceWeight`,
          act.id,
        )
      } else {
        for (const ew of act.evidenceWeights) {
          if (!this.nodesById.has(ew.nodeId)) {
            err(
              'orphan.activity_evidence_node',
              `Activity ${act.id}: evidenceWeight references unknown nodeId '${ew.nodeId}'`,
              act.id,
            )
          }
          if (!(ew.weight > 0) || !Number.isFinite(ew.weight)) {
            err(
              'activity.invalid_weight',
              `Activity ${act.id}: evidenceWeight for '${ew.nodeId}' must have finite weight > 0`,
              act.id,
            )
          }
        }
      }
      if (act.hyperEdgeId && !this.hyperEdgesById.has(act.hyperEdgeId)) {
        err(
          'orphan.activity_hyperedge',
          `Activity ${act.id}: unknown hyperEdgeId '${act.hyperEdgeId}'`,
          act.id,
        )
      }
      for (const pid of act.probeIds ?? []) {
        if (this.probesById.size > 0 && !this.probesById.has(pid)) {
          err('orphan.activity_probe', `Activity ${act.id}: unknown probeId '${pid}'`, act.id)
        }
      }

      // MetaMap multi-tier Rules 3, 6, 10
      if (act.tiers && act.tiers.length > 0) {
        const tierNums = act.tiers.map((t) => t.tier)
        for (let i = 0; i < tierNums.length - 1; i++) {
          if (tierNums[i] >= tierNums[i + 1]) {
            err('tiers.order', `Activity ${act.id}: tiers not in ascending order`, act.id)
            break
          }
          if (tierNums[i] + 1 !== tierNums[i + 1]) {
            err('tiers.contiguity', `Activity ${act.id}: tier numbers not contiguous`, act.id)
            break
          }
        }
        for (const t of act.tiers) {
          let shareSum = 0
          let spSum = 0
          const contributedIds = new Set<string>()
          for (const c of t.contribution) {
            shareSum += c.share
            spSum += c.sp
            contributedIds.add(c.skill)
            if (!this.nodesById.has(c.skill)) {
              err(
                'orphan.activity_tier_skill',
                `Activity ${act.id} T${t.tier}: contribution references unknown skill '${c.skill}'`,
                act.id,
              )
            }
          }
          if (shareSum !== 100) {
            err(
              'contrib.share',
              `Activity ${act.id} T${t.tier}: shares sum to ${shareSum}, expected 100`,
              act.id,
            )
          }
          if (spSum !== t.poolSp) {
            err(
              'contrib.sp',
              `Activity ${act.id} T${t.tier}: SP sums to ${spSum}, poolSp is ${t.poolSp}`,
              act.id,
            )
          }
          for (const g of t.gate) {
            if (!this.nodesById.has(g.skill)) {
              err(
                'orphan.activity_tier_gate',
                `Activity ${act.id} T${t.tier}: gate references unknown skill '${g.skill}'`,
                act.id,
              )
            }
          }
          for (const ag of t.activityGate ?? []) {
            if (!this.activitiesById.has(ag.activity) && !RESERVED_METAMAP_ACTIVITY_IDS.has(ag.activity)) {
              warn(
                'orphan.activity_ref',
                `Activity ${act.id} T${t.tier}: activityGate '${ag.activity}' not loaded in bundle`,
                act.id,
              )
            }
          }

          // Rule 6: substrate omission warning
          const text = `${t.instanceDefinition} ${t.name}`.toLowerCase()
          for (const [subId, tells] of Object.entries(SUBSTRATE_TELLS)) {
            if (!this.nodesById.has(subId) || contributedIds.has(subId)) continue
            const hits = tells.filter((w) => new RegExp(`\\b${escapeRegExp(w)}`).test(text))
            if (hits.length > 0) {
              warn(
                'substrate.omission',
                `Activity ${act.id} T${t.tier}: mentions [${hits.join(', ')}] but omits substrate '${subId}'`,
                act.id,
              )
            }
          }
        }
      }
    }

    // 6. Validate Probes
    for (const probe of this.probesById.values()) {
      if (!probe.targetNodeIds || probe.targetNodeIds.length === 0) {
        err('probe.targets_required', `Probe ${probe.id}: must target at least one node`, probe.id)
      } else {
        for (const nid of probe.targetNodeIds) {
          if (!this.nodesById.has(nid)) {
            err('orphan.probe_node', `Probe ${probe.id}: unknown targetNodeId '${nid}'`, probe.id)
          }
        }
      }
      if (probe.oracleClass === 'transfer') {
        if (!probe.targetLens || probe.targetLens === probe.lens) {
          err(
            'probe.transfer_disjoint_lens',
            `Transfer probe ${probe.id}: must specify targetLens distinct from source lens '${probe.lens}'`,
            probe.id,
          )
        }
        if (!probe.isomorphismId || !probe.isomorphismId.trim()) {
          err(
            'probe.transfer_isomorphism_required',
            `Transfer probe ${probe.id}: requires isomorphismId`,
            probe.id,
          )
        } else if (requireRegisteredIsomorphisms && !this.isomorphismsById.has(probe.isomorphismId)) {
          err(
            'probe.unregistered_isomorphism',
            `Transfer probe ${probe.id}: isomorphismId '${probe.isomorphismId}' is not registered`,
            probe.id,
          )
        }
      }
    }

    // 7. DAG Acyclicity on prerequisite + specialization subgraph (and composition hyperedges)
    const prereqSpecCycle = this.detectDirectedCycle(['prerequisite', 'specialization'], false)
    if (prereqSpecCycle) {
      err(
        'dag.cycle',
        `Cycle detected in prerequisite/specialization DAG: ${prereqSpecCycle.join(' -> ')}`,
        prereqSpecCycle[0],
      )
    }

    const synthesisCycle = this.detectDirectedCycle(['prerequisite', 'composition'], true)
    if (synthesisCycle) {
      err(
        'dag.synthesis_cycle',
        `Cycle detected in prerequisite/composition synthesis graph: ${synthesisCycle.join(' -> ')}`,
        synthesisCycle[0],
      )
    }

    // 8. Fixpoint Prerequisite & HyperEdge Unlock Reachability (MetaMap Rule 5)
    const unlockable = this.computeFixpointUnlockableNodes()
    for (const node of this.nodesById.values()) {
      if (!unlockable.has(node.id)) {
        const prereqs = this.getIncomingEdges(node.id, ['prerequisite']).map((e) => e.from)
        err(
          'reachability.deadlock',
          `Node ${node.id} is unreachable from roots via prerequisite gates (requires: ${prereqs.join(', ') || 'hyperedge sources'})`,
          node.id,
        )
      }
    }
    for (const act of this.activitiesById.values()) {
      const gatedNodeIds = new Set<string>(act.prerequisiteNodeIds)
      for (const gate of act.prerequisiteGates ?? []) {
        gatedNodeIds.add(gate.nodeId)
      }
      if (act.tiers && act.tiers.length > 0) {
        for (const req of act.tiers[0].gate) {
          gatedNodeIds.add(req.skill)
        }
      }
      for (const reqId of gatedNodeIds) {
        if (this.nodesById.has(reqId) && !unlockable.has(reqId)) {
          err(
            'reachability.activity_deadlock',
            `Activity ${act.id} gates on unreachable node '${reqId}'`,
            act.id,
          )
        }
      }
    }

    // 9. Elementary-to-Frontier Cross-Disciplinary Continuity
    if (requireFrontierReachability && frontierNodeCount > 0) {
      const elementaryNodes = [...this.nodesById.values()].filter(isElementaryEntryNode)
      if (elementaryNodes.length === 0) {
        err(
          'reachability.no_elementary_roots',
          `Graph contains ${frontierNodeCount} frontier node(s) but zero elementary portals or root substrates (complexityTier <= 2 or isRoot)`,
        )
      } else {
        const reachableFromElementary = this.computeStructuralForwardClosure(
          elementaryNodes.map((n) => n.id),
        )
        for (const node of this.nodesById.values()) {
          if (isFrontierNode(node) && !reachableFromElementary.has(node.id)) {
            err(
              'reachability.frontier_disconnected',
              `Frontier node '${node.id}' (tier ${node.complexityTier}) is not reachable from any elementary portal or root substrate`,
              node.id,
            )
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      stats: {
        totalNodes: this.nodesById.size,
        substrateCount,
        invariantCount,
        portalCount,
        edgeCount: this.edgesById.size,
        hyperEdgeCount: this.hyperEdgesById.size,
        activityCount: this.activitiesById.size,
        isomorphismCount: this.isomorphismsById.size,
        probeCount: this.probesById.size,
        frontierNodeCount,
      },
    }
  }

  assertValid(options: GraphValidationOptions = {}): GraphValidationReport {
    const report = this.validate(options)
    if (!report.valid) {
      throw new GraphContractError(report)
    }
    return report
  }

  // -------------------------------------------------------------------------
  // Topological Order, Ancestor/Descendant Closure & Pathfinding
  // -------------------------------------------------------------------------

  /**
   * Deterministic lexicographically tie-broken Kahn topological order over the
   * specified DAG edge types (defaults to ['prerequisite', 'specialization']).
   */
  topologicalOrder(
    edgeTypes: readonly EdgeType[] = ['prerequisite', 'specialization'],
  ): string[] {
    const allowed = new Set(edgeTypes)
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()

    for (const id of this.nodesById.keys()) {
      inDegree.set(id, 0)
      adj.set(id, [])
    }

    for (const edge of this.edgesById.values()) {
      if (!allowed.has(edge.edgeType)) continue
      if (!this.nodesById.has(edge.from) || !this.nodesById.has(edge.to)) continue
      adj.get(edge.from)!.push(edge.to)
      inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1)
    }

    const ready = [...inDegree.entries()]
      .filter(([, deg]) => deg === 0)
      .map(([id]) => id)
      .sort(compareIds)

    const order: string[] = []
    while (ready.length > 0) {
      const current = ready.shift()!
      order.push(current)
      for (const next of adj.get(current) ?? []) {
        const nextDeg = (inDegree.get(next) ?? 0) - 1
        inDegree.set(next, nextDeg)
        if (nextDeg === 0) {
          ready.push(next)
          ready.sort(compareIds)
        }
      }
    }

    if (order.length !== this.nodesById.size) {
      const cycle = this.detectDirectedCycle(edgeTypes, false)
      throw new Error(
        `Cannot compute topologicalOrder: cycle exists (${cycle ? cycle.join(' -> ') : 'unknown cycle'})`,
      )
    }
    return order
  }

  /**
   * Deterministic ancestor closure (all upstream nodes leading into nodeId).
   */
  getAncestors(nodeId: string, options: TraversalOptions = {}): GraphNode[] {
    const allowed = new Set<EdgeType>(
      options.edgeTypes ?? ['prerequisite', 'specialization', 'substrate_support', 'composition'],
    )
    const includeHyper = options.includeHyperEdges ?? true
    const includePortals = options.includePortalProjections ?? false
    const maxDepth = options.maxDepth ?? Infinity

    const visited = new Set<string>()
    const queue: Array<{ id: string; depth: number }> = [{ id: nodeId, depth: 0 }]
    const resultIds: string[] = []

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!
      if (depth >= maxDepth) continue

      const upstream: string[] = []
      for (const edge of this.incomingByNode.get(id) ?? []) {
        if (allowed.has(edge.edgeType)) upstream.push(edge.from)
      }
      if (includeHyper) {
        for (const he of this.hyperEdgesByTarget.get(id) ?? []) {
          upstream.push(...he.sources)
        }
      }
      if (includePortals) {
        const node = this.nodesById.get(id)
        if (node?.kind === 'invariant') {
          for (const p of this.portalsByInvariant.get(id) ?? []) upstream.push(p.id)
        } else if (node?.kind === 'portal') {
          upstream.push(...node.invariantIds)
        }
      }

      upstream.sort(compareIds)
      for (const prev of upstream) {
        if (prev === nodeId || visited.has(prev) || !this.nodesById.has(prev)) continue
        visited.add(prev)
        resultIds.push(prev)
        queue.push({ id: prev, depth: depth + 1 })
      }
    }

    return resultIds.map((id) => this.nodesById.get(id)!)
  }

  /**
   * Deterministic descendant closure (all downstream nodes reachable from nodeId).
   */
  getDescendants(nodeId: string, options: TraversalOptions = {}): GraphNode[] {
    const allowed = new Set<EdgeType>(
      options.edgeTypes ?? ['prerequisite', 'specialization', 'substrate_support', 'composition'],
    )
    const includeHyper = options.includeHyperEdges ?? true
    const includePortals = options.includePortalProjections ?? false
    const maxDepth = options.maxDepth ?? Infinity

    const visited = new Set<string>()
    const queue: Array<{ id: string; depth: number }> = [{ id: nodeId, depth: 0 }]
    const resultIds: string[] = []

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!
      if (depth >= maxDepth) continue

      const downstream: string[] = []
      for (const edge of this.outgoingByNode.get(id) ?? []) {
        if (allowed.has(edge.edgeType)) downstream.push(edge.to)
      }
      if (includeHyper) {
        for (const he of this.hyperEdgesBySource.get(id) ?? []) {
          downstream.push(he.target)
        }
      }
      if (includePortals) {
        const node = this.nodesById.get(id)
        if (node?.kind === 'portal') {
          downstream.push(...node.invariantIds)
        } else if (node?.kind === 'invariant') {
          for (const p of this.portalsByInvariant.get(id) ?? []) downstream.push(p.id)
        }
      }

      downstream.sort(compareIds)
      for (const next of downstream) {
        if (next === nodeId || visited.has(next) || !this.nodesById.has(next)) continue
        visited.add(next)
        resultIds.push(next)
        queue.push({ id: next, depth: depth + 1 })
      }
    }

    return resultIds.map((id) => this.nodesById.get(id)!)
  }

  /**
   * Finds a deterministic shortest directed structural path from any start node in
   * `sourceNodeIds` to `targetNodeId` (traversing forward edges, hyperedges, and portal<->invariant links).
   */
  findShortestConceptPath(
    sourceNodeIds: readonly string[],
    targetNodeId: string,
  ): GraphNode[] | null {
    if (!this.nodesById.has(targetNodeId)) return null
    const parent = new Map<string, string | null>()
    const queue: string[] = []

    for (const src of [...sourceNodeIds].sort(compareIds)) {
      if (!this.nodesById.has(src) || parent.has(src)) continue
      parent.set(src, null)
      queue.push(src)
    }

    while (queue.length > 0) {
      const cur = queue.shift()!
      if (cur === targetNodeId) {
        const pathIds: string[] = []
        let walk: string | null = cur
        while (walk !== null) {
          pathIds.push(walk)
          walk = parent.get(walk) ?? null
        }
        pathIds.reverse()
        return pathIds.map((id) => this.nodesById.get(id)!)
      }

      const neighbors = this.getStructuralForwardNeighbors(cur)
      for (const nxt of neighbors) {
        if (!parent.has(nxt)) {
          parent.set(nxt, cur)
          queue.push(nxt)
        }
      }
    }

    return null
  }

  // -------------------------------------------------------------------------
  // Subgraph & Spine Extraction
  // -------------------------------------------------------------------------

  /**
   * Extracts a clean, self-contained induced subgraph over `seedNodeIds`, optionally
   * pulling in attached DomainPortals, supporting SubstrateNodes, and prerequisite ancestors.
   */
  extractSubgraph(
    seedNodeIds: Iterable<string>,
    options: SubgraphExtractionOptions = {},
  ): UnifiedConceptGraph {
    const selected = new Set<string>()
    for (const id of seedNodeIds) {
      if (this.nodesById.has(id)) selected.add(id)
    }

    if (options.includeAncestorPrerequisites) {
      for (const id of [...selected]) {
        for (const anc of this.getAncestors(id, {
          edgeTypes: ['prerequisite', 'specialization'],
          includeHyperEdges: true,
        })) {
          selected.add(anc.id)
        }
      }
    }

    if (options.includeAttachedPortals) {
      for (const id of [...selected]) {
        const node = this.nodesById.get(id)
        if (node?.kind === 'invariant') {
          for (const p of this.portalsByInvariant.get(id) ?? []) {
            if (p.invariantIds.every((invId) => selected.has(invId))) {
              selected.add(p.id)
            }
          }
        }
      }
    }

    if (options.includeSupportingSubstrates) {
      for (const id of [...selected]) {
        for (const edge of this.incomingByNode.get(id) ?? []) {
          if (edge.edgeType === 'substrate_support' && this.nodesById.get(edge.from)?.kind === 'substrate') {
            selected.add(edge.from)
          }
        }
      }
    }

    // Ensure any included portal has its referenced invariants included so zero dangling refs arise
    for (const id of [...selected]) {
      const node = this.nodesById.get(id)
      if (node?.kind === 'portal') {
        for (const invId of node.invariantIds) {
          if (this.nodesById.has(invId)) selected.add(invId)
        }
      }
    }

    const isomorphisms = [...this.isomorphismsById.values()].filter(
      (iso) =>
        selected.has(iso.invariantId) &&
        selected.has(iso.sourceNodeId) &&
        selected.has(iso.targetNodeId),
    )
    const keptIsoIds = new Set(isomorphisms.map((iso) => iso.id))

    const probes = [...this.probesById.values()].filter(
      (p) =>
        p.targetNodeIds.every((nid) => selected.has(nid)) &&
        (!p.isomorphismId || keptIsoIds.has(p.isomorphismId) || !this.isomorphismsById.has(p.isomorphismId)),
    )
    const keptProbeIds = new Set(probes.map((p) => p.id))

    let activities = [...this.activitiesById.values()]
      .filter(
        (act) =>
          act.prerequisiteNodeIds.every((nid) => selected.has(nid)) &&
          (act.prerequisiteGates ?? []).every((g) => selected.has(g.nodeId)) &&
          act.evidenceWeights.every((ew) => selected.has(ew.nodeId)) &&
          (act.tiers ?? []).every(
            (t) =>
              t.gate.every((g) => selected.has(g.skill)) &&
              t.contribution.every((c) => selected.has(c.skill)),
          ),
      )
      .map((act) =>
        act.probeIds
          ? {
              ...act,
              probeIds: act.probeIds.filter(
                (pid) => keptProbeIds.has(pid) || !this.probesById.has(pid),
              ),
            }
          : act,
      )

    let hyperEdges = [...this.hyperEdgesById.values()].filter(
      (he) =>
        selected.has(he.target) &&
        he.sources.every((s) => selected.has(s)) &&
        (!he.probeId || keptProbeIds.has(he.probeId) || !this.probesById.has(he.probeId)),
    )

    // Mutual consistency fixpoint between act.hyperEdgeId and he.activityId
    let changed = true
    while (changed) {
      changed = false
      const keptHeIds = new Set(hyperEdges.map((he) => he.id))
      const nextActivities = activities.filter(
        (act) =>
          !act.hyperEdgeId ||
          keptHeIds.has(act.hyperEdgeId) ||
          !this.hyperEdgesById.has(act.hyperEdgeId),
      )
      if (nextActivities.length !== activities.length) {
        activities = nextActivities
        changed = true
      }

      const keptActIds = new Set(activities.map((a) => a.id))
      const nextHyperEdges = hyperEdges.filter(
        (he) =>
          !he.activityId ||
          keptActIds.has(he.activityId) ||
          !this.activitiesById.has(he.activityId),
      )
      if (nextHyperEdges.length !== hyperEdges.length) {
        hyperEdges = nextHyperEdges
        changed = true
      }
    }

    const finalHeIds = new Set(hyperEdges.map((he) => he.id))

    const edges = [...this.edgesById.values()].filter((e) => {
      if (!selected.has(e.from) || !selected.has(e.to)) return false
      if (e.edgeType === 'isomorphism' && this.isomorphismsById.size > 0 && !keptIsoIds.has(e.isomorphismId)) {
        return false
      }
      if (
        e.edgeType === 'boundary_obstruction' &&
        e.obstruction.resolvingNodeId &&
        !selected.has(e.obstruction.resolvingNodeId)
      ) {
        return false
      }
      if (
        e.edgeType === 'composition' &&
        e.hyperEdgeId &&
        this.hyperEdgesById.has(e.hyperEdgeId) &&
        !finalHeIds.has(e.hyperEdgeId)
      ) {
        return false
      }
      return true
    })

    const nodes = [...selected]
      .sort(compareIds)
      .map((id) => {
        const node = this.nodesById.get(id)!
        if ((node.kind === 'invariant' || node.kind === 'portal') && node.probeIds) {
          const filteredProbes = node.probeIds.filter(
            (pid) => keptProbeIds.has(pid) || !this.probesById.has(pid),
          )
          if (filteredProbes.length !== node.probeIds.length) {
            return { ...node, probeIds: filteredProbes }
          }
        }
        return node
      })

    return new UnifiedConceptGraph({
      nodes,
      edges,
      hyperEdges,
      activities,
      isomorphisms,
      probes,
    })
  }

  /**
   * Extracts an interlocking concept spine by `spineId`, including its invariants,
   * attached portals, and supporting substrates.
   */
  extractSpine(
    spineId: SpineId,
    options: SubgraphExtractionOptions = {
      includeAttachedPortals: true,
      includeSupportingSubstrates: true,
      includeAncestorPrerequisites: false,
    },
  ): UnifiedConceptGraph {
    const spineInvariantIds = this.getInvariants()
      .filter((inv) => inv.spineIds.includes(spineId))
      .map((inv) => inv.id)
    return this.extractSubgraph(spineInvariantIds, options)
  }

  // -------------------------------------------------------------------------
  // Cross-Lens Bridge Discovery & Multi-Parent Synthesis Readiness
  // -------------------------------------------------------------------------

  /**
   * Discovers cross-lens transfer bridges eliminating subject walls, either across the
   * entire graph or scoped to a specific node (invariant or portal).
   */
  discoverCrossLensBridges(focusNodeId?: string): CrossLensBridge[] {
    const bridges: CrossLensBridge[] = []
    const seenKeys = new Set<string>()

    const recordBridge = (b: CrossLensBridge) => {
      if (b.sourceLens === b.targetLens) return
      const key = `${b.bridgeKind}|${b.invariantId}|${b.sourceNodeId}|${b.targetNodeId}|${b.sourceLens}|${b.targetLens}|${b.isomorphismId ?? ''}`
      if (seenKeys.has(key)) return
      seenKeys.add(key)
      bridges.push(b)
    }

    // 1. Executable Isomorphism Bridges across disjoint lenses
    for (const edge of this.edgesById.values()) {
      if (edge.edgeType !== 'isomorphism') continue
      const fromNode = this.nodesById.get(edge.from)
      const toNode = this.nodesById.get(edge.to)
      if (!fromNode || !toNode) continue

      const iso = this.isomorphismsById.get(edge.isomorphismId)
      const sourceLens = iso ? iso.sourceLens : primaryLensOfNode(fromNode)
      const targetLens = iso ? iso.targetLens : primaryLensOfNode(toNode)
      const invariantId =
        iso?.invariantId ??
        (fromNode.kind === 'invariant'
          ? fromNode.id
          : toNode.kind === 'invariant'
            ? toNode.id
            : fromNode.kind === 'portal' && fromNode.invariantIds[0]
              ? fromNode.invariantIds[0]
              : edge.id)

      if (
        focusNodeId &&
        edge.from !== focusNodeId &&
        edge.to !== focusNodeId &&
        invariantId !== focusNodeId
      ) {
        continue
      }

      const tier = Math.max(fromNode.complexityTier, toNode.complexityTier) as CrossLensBridge['complexityTier']
      recordBridge({
        bridgeKind: 'executable_isomorphism',
        invariantId,
        sourceNodeId: edge.from,
        targetNodeId: edge.to,
        sourceLens,
        targetLens,
        isomorphismId: edge.isomorphismId,
        complexityTier: tier,
      })

      if (edge.bidirectional !== false || iso?.mapInverse) {
        recordBridge({
          bridgeKind: 'executable_isomorphism',
          invariantId,
          sourceNodeId: edge.to,
          targetNodeId: edge.from,
          sourceLens: targetLens,
          targetLens: sourceLens,
          isomorphismId: edge.isomorphismId,
          complexityTier: tier,
        })
      }
    }

    // Also include registered ExecutableIsomorphisms directly if scoped by invariant/node
    for (const iso of this.isomorphismsById.values()) {
      if (
        focusNodeId &&
        iso.invariantId !== focusNodeId &&
        iso.sourceNodeId !== focusNodeId &&
        iso.targetNodeId !== focusNodeId
      ) {
        continue
      }
      const fromNode = this.nodesById.get(iso.sourceNodeId)
      const toNode = this.nodesById.get(iso.targetNodeId)
      const tier = (
        fromNode && toNode
          ? Math.max(fromNode.complexityTier, toNode.complexityTier)
          : 3
      ) as CrossLensBridge['complexityTier']
      recordBridge({
        bridgeKind: 'executable_isomorphism',
        invariantId: iso.invariantId,
        sourceNodeId: iso.sourceNodeId,
        targetNodeId: iso.targetNodeId,
        sourceLens: iso.sourceLens,
        targetLens: iso.targetLens,
        isomorphismId: iso.id,
        complexityTier: tier,
      })
    }

    // 2. Shared-Invariant Portal Pairs across disjoint DomainLenses
    for (const inv of this.getInvariants()) {
      const portals = this.portalsByInvariant.get(inv.id) ?? []
      for (let i = 0; i < portals.length; i++) {
        for (let j = i + 1; j < portals.length; j++) {
          const pA = portals[i]
          const pB = portals[j]
          if (pA.lens === pB.lens) continue
          if (
            focusNodeId &&
            inv.id !== focusNodeId &&
            pA.id !== focusNodeId &&
            pB.id !== focusNodeId
          ) {
            continue
          }
          const tier = Math.max(pA.complexityTier, pB.complexityTier) as CrossLensBridge['complexityTier']
          recordBridge({
            bridgeKind: 'shared_invariant',
            invariantId: inv.id,
            sourceNodeId: pA.id,
            targetNodeId: pB.id,
            sourceLens: pA.lens,
            targetLens: pB.lens,
            complexityTier: tier,
          })
          recordBridge({
            bridgeKind: 'shared_invariant',
            invariantId: inv.id,
            sourceNodeId: pB.id,
            targetNodeId: pA.id,
            sourceLens: pB.lens,
            targetLens: pA.lens,
            complexityTier: tier,
          })
        }
      }
    }

    return bridges.sort((a, b) =>
      compareIds(
        `${a.invariantId}|${a.sourceNodeId}|${a.targetNodeId}`,
        `${b.invariantId}|${b.sourceNodeId}|${b.targetNodeId}`,
      ),
    )
  }

  /**
   * Evaluates multi-parent synthesis readiness across all `composition` and
   * `prerequisite_conjunction` HyperEdges for a given learner mastery profile.
   * Lists `'ready'` syntheses first, followed by lowest remaining mastery deficit.
   */
  getSynthesisReadiness(
    learnerOrMastery:
      | LearnerState
      | Readonly<Record<string, number | NodeMasteryRecord>>,
    options: SynthesisQueryOptions = {},
  ): SynthesisReadinessStatus[] {
    const defaultThreshold = options.defaultRequiredMastery ?? 0.5
    const isLearnerState =
      typeof learnerOrMastery === 'object' &&
      learnerOrMastery !== null &&
      'version' in learnerOrMastery &&
      'nodes' in learnerOrMastery

    const nodesRecord: Readonly<Record<string, number | NodeMasteryRecord>> = isLearnerState
      ? (learnerOrMastery as LearnerState).nodes
      : (learnerOrMastery as Readonly<Record<string, number | NodeMasteryRecord>>)

    const completedSet = new Set<string>(
      options.completedSynthesisIds ??
        (isLearnerState ? (learnerOrMastery as LearnerState).unlockedSynthesisIds : []),
    )

    const masteryOf = (nodeId: string): number => {
      const entry = nodesRecord[nodeId]
      if (entry === undefined) return 0
      return typeof entry === 'number' ? entry : entry.mastery
    }

    const levelOf = (nodeId: string): number => {
      const entry = nodesRecord[nodeId]
      if (!entry || typeof entry === 'number') return 0
      return entry.metaMap?.verifiedLevel ?? entry.metaMap?.level ?? 0
    }

    const results: SynthesisReadinessStatus[] = []
    for (const he of this.hyperEdgesById.values()) {
      if (he.edgeType !== 'composition' && he.edgeType !== 'prerequisite_conjunction') continue

      const sources = he.sources.map((srcId) => {
        const reqMastery = he.requiredMasteryBySource?.[srcId] ?? defaultThreshold
        const reqLevel = he.requiredLevelBySource?.[srcId]
        const curMastery = masteryOf(srcId)
        const levelOk = reqLevel === undefined || levelOf(srcId) >= reqLevel
        const masteryOk = curMastery + 1e-9 >= reqMastery
        return {
          nodeId: srcId,
          requiredMastery: reqMastery,
          currentMastery: curMastery,
          satisfied: masteryOk && levelOk,
        }
      })

      const missingSourceIds = sources.filter((s) => !s.satisfied).map((s) => s.nodeId)
      const totalMasteryDeficit = sources.reduce(
        (acc, s) => acc + Math.max(0, s.requiredMastery - s.currentMastery),
        0,
      )

      const status: SynthesisReadinessStatus['status'] = completedSet.has(he.id)
        ? 'completed'
        : missingSourceIds.length === 0
          ? 'ready'
          : 'locked'

      results.push({
        hyperEdgeId: he.id,
        targetNodeId: he.target,
        status,
        sources,
        missingSourceIds,
        totalMasteryDeficit: Number(totalMasteryDeficit.toFixed(6)),
        synthesisCondition: he.synthesisCondition,
        conditions: he.conditions,
      })
    }

    const rankOf = (s: SynthesisReadinessStatus['status']) =>
      s === 'ready' ? 0 : s === 'locked' ? 1 : 2

    return results.sort((a, b) => {
      const rDiff = rankOf(a.status) - rankOf(b.status)
      if (rDiff !== 0) return rDiff
      if (Math.abs(a.totalMasteryDeficit - b.totalMasteryDeficit) > 1e-9) {
        return a.totalMasteryDeficit - b.totalMasteryDeficit
      }
      return compareIds(a.hyperEdgeId, b.hyperEdgeId)
    })
  }

  /**
   * Builds a complete cross-disciplinary ConceptUnificationView for any node
   * (invariant, portal, or substrate), showing all domain portals grouped by lens,
   * executable isomorphism bridges, supporting substrates, prerequisites,
   * specializations, multi-parent compositions, and boundary obstructions.
   */
  inspectConceptUnification(nodeId: string): ConceptUnificationView | null {
    const focusNode = this.nodesById.get(nodeId)
    if (!focusNode) return null

    const invariant: InvariantNode | null =
      focusNode.kind === 'invariant'
        ? focusNode
        : focusNode.kind === 'portal' && focusNode.invariantIds.length > 0
          ? this.getInvariant(focusNode.invariantIds[0]) ?? null
          : null

    const anchorIds = new Set<string>([focusNode.id])
    if (invariant) {
      anchorIds.add(invariant.id)
      for (const p of this.portalsByInvariant.get(invariant.id) ?? []) {
        anchorIds.add(p.id)
      }
    }

    const portalsByLens: Record<string, DomainPortal[]> = {}
    if (invariant) {
      for (const portal of this.portalsByInvariant.get(invariant.id) ?? []) {
        ;(portalsByLens[portal.lens] ??= []).push(portal)
      }
    } else if (focusNode.kind === 'portal') {
      portalsByLens[focusNode.lens] = [focusNode]
    }

    const substrateSet = new Map<string, SubstrateNode>()
    const prereqSet = new Map<string, GraphNode>()
    const specSet = new Map<string, GraphNode>()
    const isoBridges: Array<{
      readonly edge: IsomorphismEdge
      readonly isomorphism?: ExecutableIsomorphism
      readonly peerNode: GraphNode
    }> = []
    const seenIsoEdges = new Set<string>()
    const obstructions: Array<{
      readonly edge: BoundaryObstructionEdge
      readonly sourceNode: GraphNode
      readonly targetNode: GraphNode
    }> = []
    const seenObsEdges = new Set<string>()

    for (const aid of anchorIds) {
      for (const edge of this.incomingByNode.get(aid) ?? []) {
        const src = this.nodesById.get(edge.from)
        if (!src) continue
        if (edge.edgeType === 'substrate_support' && src.kind === 'substrate') {
          substrateSet.set(src.id, src)
        } else if (edge.edgeType === 'prerequisite' && !anchorIds.has(src.id)) {
          prereqSet.set(src.id, src)
        } else if (edge.edgeType === 'isomorphism' && !seenIsoEdges.has(edge.id)) {
          seenIsoEdges.add(edge.id)
          isoBridges.push({
            edge,
            isomorphism: this.isomorphismsById.get(edge.isomorphismId),
            peerNode: src,
          })
        } else if (edge.edgeType === 'boundary_obstruction' && !seenObsEdges.has(edge.id)) {
          const tgt = this.nodesById.get(edge.to)
          if (tgt) {
            seenObsEdges.add(edge.id)
            obstructions.push({ edge, sourceNode: src, targetNode: tgt })
          }
        }
      }

      for (const edge of this.outgoingByNode.get(aid) ?? []) {
        const tgt = this.nodesById.get(edge.to)
        if (!tgt) continue
        if (edge.edgeType === 'specialization' && !anchorIds.has(tgt.id)) {
          specSet.set(tgt.id, tgt)
        } else if (edge.edgeType === 'isomorphism' && !seenIsoEdges.has(edge.id)) {
          seenIsoEdges.add(edge.id)
          isoBridges.push({
            edge,
            isomorphism: this.isomorphismsById.get(edge.isomorphismId),
            peerNode: tgt,
          })
        } else if (edge.edgeType === 'boundary_obstruction' && !seenObsEdges.has(edge.id)) {
          const src = this.nodesById.get(edge.from)
          if (src) {
            seenObsEdges.add(edge.id)
            obstructions.push({ edge, sourceNode: src, targetNode: tgt })
          }
        }
      }
    }

    const hyperSet = new Map<string, HyperEdge>()
    for (const aid of anchorIds) {
      for (const he of this.hyperEdgesByTarget.get(aid) ?? []) hyperSet.set(he.id, he)
      for (const he of this.hyperEdgesBySource.get(aid) ?? []) hyperSet.set(he.id, he)
    }

    const probeSet = new Map<string, ProbeSpec>()
    const activitySet = new Map<string, ActivitySpec>()
    for (const aid of anchorIds) {
      for (const p of this.probesByNode.get(aid) ?? []) probeSet.set(p.id, p)
      for (const a of this.activitiesByNode.get(aid) ?? []) activitySet.set(a.id, a)
    }

    return {
      focusNode,
      invariant,
      portalsByLens,
      supportingSubstrates: sortById(substrateSet.values()),
      prerequisites: sortById(prereqSet.values()),
      specializations: sortById(specSet.values()),
      isomorphismBridges: isoBridges,
      compositionHyperEdges: sortById(hyperSet.values()),
      boundaryObstructions: obstructions,
      probes: sortById(probeSet.values()),
      activities: sortById(activitySet.values()),
    }
  }

  // -------------------------------------------------------------------------
  // Internal Graph Algorithms (Cycle Witness DFS & Fixpoint Closures)
  // -------------------------------------------------------------------------

  private detectDirectedCycle(
    edgeTypes: readonly EdgeType[],
    includeHyperEdges: boolean,
  ): string[] | null {
    const allowed = new Set(edgeTypes)
    const adj = new Map<string, string[]>()
    for (const id of this.nodesById.keys()) adj.set(id, [])

    for (const edge of this.edgesById.values()) {
      if (!allowed.has(edge.edgeType)) continue
      if (!this.nodesById.has(edge.from) || !this.nodesById.has(edge.to)) continue
      adj.get(edge.from)!.push(edge.to)
    }

    if (includeHyperEdges) {
      for (const he of this.hyperEdgesById.values()) {
        if (he.edgeType !== 'composition' && he.edgeType !== 'prerequisite_conjunction') continue
        if (!this.nodesById.has(he.target)) continue
        for (const src of he.sources) {
          if (this.nodesById.has(src)) {
            adj.get(src)!.push(he.target)
          }
        }
      }
    }

    for (const list of adj.values()) list.sort(compareIds)

    // 0 = unvisited, 1 = visiting (on current stack), 2 = done
    const color = new Map<string, 0 | 1 | 2>()
    const stack: string[] = []

    const dfs = (u: string): string[] | null => {
      color.set(u, 1)
      stack.push(u)
      for (const v of adj.get(u) ?? []) {
        const state = color.get(v) ?? 0
        if (state === 1) {
          const idx = stack.indexOf(v)
          return [...stack.slice(idx), v]
        }
        if (state === 0) {
          const found = dfs(v)
          if (found) return found
        }
      }
      stack.pop()
      color.set(u, 2)
      return null
    }

    for (const id of this.nodesById.keys()) {
      if ((color.get(id) ?? 0) === 0) {
        const cycle = dfs(id)
        if (cycle) return cycle
      }
    }
    return null
  }

  private computeFixpointUnlockableNodes(): Set<string> {
    const unlocked = new Set<string>()

    // Seed with nodes that have zero incoming prerequisite edges and zero incoming conjunctive hyperedges
    for (const node of this.nodesById.values()) {
      const inPrereqs = this.getIncomingEdges(node.id, ['prerequisite'])
      const inHyper = (this.hyperEdgesByTarget.get(node.id) ?? []).filter(
        (he) => he.edgeType === 'composition' || he.edgeType === 'prerequisite_conjunction',
      )
      if ((node.kind === 'substrate' && node.isRoot) || (inPrereqs.length === 0 && inHyper.length === 0)) {
        unlocked.add(node.id)
      }
    }

    let changed = true
    while (changed) {
      changed = false
      for (const node of this.nodesById.values()) {
        if (unlocked.has(node.id)) continue

        const inPrereqs = this.getIncomingEdges(node.id, ['prerequisite'])
        const prereqsOk = inPrereqs.every((e) => unlocked.has(e.from))
        if (!prereqsOk) continue

        const inHyper = (this.hyperEdgesByTarget.get(node.id) ?? []).filter(
          (he) => he.edgeType === 'composition' || he.edgeType === 'prerequisite_conjunction',
        )
        const conjunctive = inHyper.filter((he) => he.edgeType === 'prerequisite_conjunction')
        const compositions = inHyper.filter((he) => he.edgeType === 'composition')

        const conjOk = conjunctive.every((he) => he.sources.every((s) => unlocked.has(s)))
        const compOk =
          compositions.length === 0 ||
          inPrereqs.length > 0 ||
          compositions.some((he) => he.sources.every((s) => unlocked.has(s)))

        if (conjOk && compOk) {
          unlocked.add(node.id)
          changed = true
        }
      }
    }

    return unlocked
  }

  private getStructuralForwardNeighbors(nodeId: string): string[] {
    const next = new Set<string>()
    const node = this.nodesById.get(nodeId)
    if (!node) return []

    for (const edge of this.outgoingByNode.get(nodeId) ?? []) {
      if (this.nodesById.has(edge.to)) next.add(edge.to)
      if (
        edge.edgeType === 'boundary_obstruction' &&
        edge.obstruction.resolvingNodeId &&
        this.nodesById.has(edge.obstruction.resolvingNodeId)
      ) {
        next.add(edge.obstruction.resolvingNodeId)
      }
    }

    // Bidirectional isomorphism edges also allow forward cross-lens bridging
    for (const edge of this.incomingByNode.get(nodeId) ?? []) {
      if (edge.edgeType === 'isomorphism' && edge.bidirectional !== false && this.nodesById.has(edge.from)) {
        next.add(edge.from)
      }
    }

    for (const he of this.hyperEdgesBySource.get(nodeId) ?? []) {
      if (this.nodesById.has(he.target)) next.add(he.target)
    }

    // Portal <-> Invariant bidirectional attachment
    if (node.kind === 'portal') {
      for (const invId of node.invariantIds) {
        if (this.nodesById.has(invId)) next.add(invId)
      }
    } else if (node.kind === 'invariant') {
      for (const p of this.portalsByInvariant.get(node.id) ?? []) {
        next.add(p.id)
      }
    }

    return [...next].sort(compareIds)
  }

  private computeStructuralForwardClosure(startIds: readonly string[]): Set<string> {
    const visited = new Set<string>()
    const queue: string[] = []
    for (const id of startIds) {
      if (this.nodesById.has(id) && !visited.has(id)) {
        visited.add(id)
        queue.push(id)
      }
    }
    while (queue.length > 0) {
      const cur = queue.shift()!
      for (const nxt of this.getStructuralForwardNeighbors(cur)) {
        if (!visited.has(nxt)) {
          visited.add(nxt)
          queue.push(nxt)
        }
      }
    }
    return visited
  }
}
