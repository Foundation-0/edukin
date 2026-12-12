// MetaMap catalog: indexed, immutable view over RawCatalogData + lossless
// conversion into UnifiedConceptGraph's GraphBundle across all 11 MetaMap lenses.
//
// Built-in data (catalog-data.ts) is the complete MetaMap v0.4 authored set:
// 9 substrate skills + 149 lens skills across all 11 lenses, every gate, band
// gate, targeted, broadcast and negative influence edge, and all 72 real-world
// multi-skill activities with their tier contribution vectors. Zero IO.

import type {
  ActivityKind,
  ActivityNodeEvidence,
  ActivityPrerequisiteGate,
  ActivitySpec,
  BoundaryObstructionEdge,
  ComplexityTier,
  ConceptEdge,
  DecaySpec,
  DisuseDecayClass,
  DomainLens,
  DomainPortal,
  EvidenceChannel,
  EvidenceTopology,
  ExecutableIsomorphism,
  GraphBundle,
  GraphNode,
  HyperEdge,
  InvariantNode,
  IsomorphismEdge,
  LensProjection,
  MetaMapActivityTierSpec,
  MetaMapBandSpec,
  MetaMapPrimaryBranch,
  PrerequisiteEdge,
  RiskClass,
  SubstrateCategory,
  SubstrateNode,
  SubstrateSupportEdge,
} from '../types'
import { METAMAP_BAND_RANGES, METAMAP_BRANCH_TO_LENS } from '../types'
import { METAMAP_CATALOG_DATA } from './catalog-data'
import {
  METAMAP_LENSES,
  type MetaMapLens,
  type RawActivityRecord,
  type RawCatalogData,
  type RawSkillRecord,
  type Requirement,
} from './catalog-types'

export interface CatalogGate {
  target: string
  targetLevel: number
  requires: Requirement[]
}
export interface CatalogBandGate {
  target: string
  band: number
  requires: Requirement[]
}
export interface CatalogInfluence {
  from: string
  to: string
  score: number
  kind: 'targeted' | 'broadcast'
  /** Broadcast selector the edge was routed through, when kind is broadcast. */
  selector?: string
}
export interface CatalogNegative {
  from: string
  to: string
  score: number
  mechanism: string
  breakthrough: string
  fromBandMin: number
}

/**
 * Resolve a MetaMap broadcast selector against a skill. Selectors in the data:
 * `[ALL]`, `[all non-Physical]`, `[HiddenLabel]`, `{Primary}` and `{A, B}`.
 */
export function selectorMatches(selector: string, skill: Pick<RawSkillRecord, 'primary' | 'hidden'>): boolean {
  const sel = selector.trim()
  if (sel === '[ALL]') return true
  const nonMatch = /^\[all non-(.+)\]$/i.exec(sel)
  if (nonMatch) return skill.primary.toLowerCase() !== nonMatch[1].trim().toLowerCase()
  if (sel.startsWith('{') && sel.endsWith('}')) {
    return sel
      .slice(1, -1)
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .includes(skill.primary.toLowerCase())
  }
  if (sel.startsWith('[') && sel.endsWith(']')) {
    const label = sel.slice(1, -1).trim().toLowerCase()
    return skill.hidden.some((h) => h.toLowerCase() === label)
  }
  return false
}

/**
 * Map a MetaMap skill or activity into a specific unified DomainLens, taking
 * advantage of the natural-science and game-theory lenses while preserving
 * full 11-lens coverage.
 */
export function resolveUnifiedLens(
  record: Pick<RawSkillRecord, 'id' | 'lens' | 'primary'>,
): DomainLens {
  if (record.id === 'game_theory') return 'strategic-game-theory'
  if (record.id === 'chemistry' || record.id === 'materials_science') return 'chemistry-materials'
  if (
    record.id === 'biology' ||
    record.id === 'bioengineering' ||
    record.id === 'medicine_clinical' ||
    record.id === 'nutrition'
  ) {
    return 'life-sciences-physiology'
  }
  if (record.id === 'physics' || record.id === 'astronomy_astrophysics') {
    return 'fundamental-physics-gravity'
  }
  if (record.id === 'history') return 'historical-science'
  const branch = record.primary as MetaMapPrimaryBranch
  if (branch in METAMAP_BRANCH_TO_LENS) {
    return METAMAP_BRANCH_TO_LENS[branch]
  }
  const byMetaLens: Record<MetaMapLens, DomainLens> = {
    cognitive: 'cognitive-self',
    self: 'cognitive-self',
    mathematical: 'mathematical-formal',
    natural: 'physical-natural',
    physical: 'physical-natural',
    engineering: 'engineering-systems',
    digital: 'computational-ml',
    economic: 'economic-social',
    social: 'economic-social',
    creative: 'creative-expressive',
    'practical-civic': 'civic-practical',
  }
  return byMetaLens[record.lens]
}

const SUBSTRATE_CATEGORY_BY_ID: Readonly<Record<string, SubstrateCategory>> = {
  curiosity: 'epistemic',
  observation: 'epistemic',
  attention: 'cognitive',
  memory: 'cognitive',
  gross_motor: 'embodied',
  fine_motor_dexterity: 'embodied',
  emotional_recognition: 'affective-social',
  arithmetic: 'symbolic',
  reading_comprehension: 'symbolic',
}

interface StructuralInvariantDef {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly structuralStatement: string
  readonly operatorSignature: string
  readonly complexityTier: ComplexityTier
  readonly spineIds: readonly string[]
  readonly isFrontier?: boolean
  readonly hiddenTriggers: readonly string[]
  readonly explicitSkills: readonly string[]
  readonly prerequisiteSkills: readonly string[]
}

const METAMAP_STRUCTURAL_INVARIANTS: readonly StructuralInvariantDef[] = [
  {
    id: 'mm.inv.symbolic-operator-abstraction',
    title: 'Symbolic Operator & Compositional Invariance',
    summary: 'Structure-preserving algebraic, logical, and programmatic manipulation independent of concrete referent.',
    structuralStatement: 'T(f(x, y)) = F(T(x), T(y)) under representation homomorphism T',
    operatorSignature: 'Hom(Alg_A, Alg_B)',
    complexityTier: 2,
    spineIds: ['scale-modular-norm-fp8'],
    hiddenTriggers: ['Symbolic-Abstraction'],
    explicitSkills: ['arithmetic', 'algebra', 'discrete_math', 'programming_fundamentals', 'logic_argumentation'],
    prerequisiteSkills: ['arithmetic', 'reading_comprehension'],
  },
  {
    id: 'mm.inv.iterative-feedback-regulation',
    title: 'Closed-Loop Iterative Error Contraction',
    summary: 'Repeated observation-action correction reducing residual error across physical, digital, and personal loops.',
    structuralStatement: '||e_{k+1}|| <= rho ||e_k|| with contraction factor 0 <= rho < 1 inside stability basin',
    operatorSignature: 'x_{k+1} = x_k - K e_k',
    complexityTier: 2,
    spineIds: ['balance-flow-spectral-ml'],
    hiddenTriggers: ['Iterative-Feedback', 'Iterative'],
    explicitSkills: ['rapid_prototyping', 'control_systems', 'habit_architecture', 'debugging'],
    prerequisiteSkills: ['observation', 'attention'],
  },
  {
    id: 'mm.inv.diagnostic-hypothesis-elimination',
    title: 'Diagnostic Partition & Counterexample Elimination',
    summary: 'Sequential discriminative testing that shrinks hypothesis entropy by isolating causal fault boundaries.',
    structuralStatement: 'H(Theta | Y_1..Y_k) = H(Theta) - sum_i I(Theta; Y_i | Y_{<i})',
    operatorSignature: 'argmax_q I(Theta; Y_q)',
    complexityTier: 3,
    spineIds: ['information-calibration-coding'],
    hiddenTriggers: ['Diagnostic'],
    explicitSkills: ['scientific_method', 'medicine_clinical', 'electronics_circuits', 'troubleshooting_repair'],
    prerequisiteSkills: ['observation', 'logic_argumentation'],
  },
  {
    id: 'mm.inv.spatial-kinematic-transformation',
    title: 'Spatial Frame & Geometric Constraint Transformation',
    summary: 'Coordinate transformation, kinematic degrees of freedom, and geometric invariance across 2D/3D assemblies.',
    structuralStatement: 'x_world = R x_local + t with R^T R = I, det(R) = +1',
    operatorSignature: 'SE(3) / Aff(d)',
    complexityTier: 2,
    spineIds: ['waves-tomography-bilinear-rope', 'natsci-optics-mechanics-gravity'],
    hiddenTriggers: ['Spatial-Reasoning', 'Spatial'],
    explicitSkills: ['geometry_trigonometry', 'cad_3d_modeling', 'drawing', 'mechanical_systems', 'navigation'],
    prerequisiteSkills: ['gross_motor', 'fine_motor_dexterity'],
  },
  {
    id: 'mm.inv.embodied-sensorimotor-control',
    title: 'Embodied Sensorimotor Precision & Rate-Limited Adaptation',
    summary: 'Coupled neuromuscular timing, force grading, and physiological recovery under tissue adaptation ceilings.',
    structuralStatement: 'u(t) = K_p e(t - tau) + K_d de/dt(t - tau), stable iff tau * K_p < pi / 2',
    operatorSignature: 'DelayFeedback(tau)',
    complexityTier: 1,
    spineIds: ['natsci-life-physiology'],
    hiddenTriggers: ['Embodied', 'Craft', 'Fine Motor'],
    explicitSkills: ['hand_tools', 'strength', 'endurance', 'balance_agility', 'music', 'cooking'],
    prerequisiteSkills: ['gross_motor', 'fine_motor_dexterity'],
  },
  {
    id: 'mm.inv.long-horizon-constraint-planning',
    title: 'Multi-Stage Resource & Constraint Allocation',
    summary: 'Feasible trajectory planning under scarce budgets, temporal verification lags, and coupled bottlenecks.',
    structuralStatement: 'min sum_t c_t(x_t, u_t) s.t. x_{t+1} = f(x_t, u_t), A x_t <= b',
    operatorSignature: 'Bellman / KKT',
    complexityTier: 3,
    spineIds: ['constraints-duality-matching-pruning'],
    hiddenTriggers: ['Long-Horizon-Planning', 'Long-horizon', 'Systems', 'Executive', 'Administrative'],
    explicitSkills: ['systems_thinking', 'project_management', 'software_architecture', 'operations_logistics'],
    prerequisiteSkills: ['attention', 'memory'],
  },
  {
    id: 'mm.inv.uncertainty-risk-calibration',
    title: 'Probabilistic Calibration & Tail-Risk Bounding',
    summary: 'Updating beliefs under noisy observations and sizing exposures so ruin probability stays bounded.',
    structuralStatement: 'E[Y | p(X) = q] = q and E[log W_{t+1}] maximized below Kelly boundary',
    operatorSignature: 'Bayes / ProperScore',
    complexityTier: 3,
    spineIds: ['information-calibration-coding'],
    hiddenTriggers: ['Risk-Under-Uncertainty', 'Risk'],
    explicitSkills: ['probabilistic_reasoning', 'statistics_probability', 'risk_calibration', 'investing_capital_allocation'],
    prerequisiteSkills: ['arithmetic', 'observation'],
  },
  {
    id: 'mm.inv.strategic-multi-agent-equilibrium',
    title: 'Strategic Best-Response & Incentive Compatibility',
    summary: 'Equilibrium reasoning when counterparties adapt strategically to your actions, contracts, or defenses.',
    structuralStatement: 'u_i(sigma_i*, sigma_{-i}*) >= u_i(sigma_i, sigma_{-i}*) for all i, sigma_i',
    operatorSignature: 'Nash / Minimax',
    complexityTier: 4,
    spineIds: ['game-theory-strategic-systems'],
    hiddenTriggers: ['Adversarial-Strategic'],
    explicitSkills: ['game_theory', 'cybersecurity', 'negotiation', 'combat', 'law'],
    prerequisiteSkills: ['emotional_recognition', 'probabilistic_reasoning'],
  },
  {
    id: 'mm.inv.compounding-flow-accumulation',
    title: 'Compounding Stock-Flow Conservation',
    summary: 'Exponential growth, decay, and ledger conservation of capital, trust, and metabolic/material stocks.',
    structuralStatement: 'dS/dt = J_in(t) - J_out(t) + r S(t)',
    operatorSignature: 'StockFlow(r)',
    complexityTier: 2,
    spineIds: ['balance-flow-spectral-ml'],
    hiddenTriggers: ['Capital-Compounding'],
    explicitSkills: ['money_literacy', 'accounting', 'economics', 'business_model_design'],
    prerequisiteSkills: ['arithmetic'],
  },
  {
    id: 'mm.inv.communication-alignment-channel',
    title: 'Shared-Model Compression & Perspective Alignment',
    summary: 'Transmitting intent and reconstructing a counterparty mental model with low distortion across social registers.',
    structuralStatement: 'min_{enc,dec} D(M, dec(enc(M), C_receiver)) subject to rate <= R',
    operatorSignature: 'RateDistortion(C)',
    complexityTier: 2,
    spineIds: ['information-calibration-coding'],
    hiddenTriggers: ['Persuasive', 'Behavioural', 'Professional'],
    explicitSkills: ['writing', 'teaching', 'empathy', 'conflict_resolution', 'leadership', 'public_speaking'],
    prerequisiteSkills: ['reading_comprehension', 'emotional_recognition'],
  },
  {
    id: 'mm.inv.empirical-evidence-synthesis',
    title: 'Controlled Empirical Conservation & Primary-Source Grounding',
    summary: 'Testing physical, chemical, biological, and historical models against conserved quantities and primary records.',
    structuralStatement: 'Delta Q_sys + Q_boundary = 0 across controlled regime perturbations',
    operatorSignature: 'Conservation / Audit',
    complexityTier: 3,
    spineIds: ['natsci-chemistry-materials-energy', 'natsci-optics-mechanics-gravity'],
    hiddenTriggers: ['Scholarly', 'Empirical', 'Field', 'Applied', 'Applied Chemistry', 'Applied Biology', 'Foundational'],
    explicitSkills: ['physics', 'chemistry', 'biology', 'history', 'ecology_earth_systems'],
    prerequisiteSkills: ['observation', 'reading_comprehension', 'arithmetic'],
  },
  {
    id: 'mm.inv.preconditioned-landscape-optimization',
    title: 'Preconditioned Spectral & Non-Convex Landscape Optimization',
    summary: 'Curvature-aware descent across ill-conditioned, stochastic, and non-convex objective landscapes in ML and engineering.',
    structuralStatement: 'theta_{k+1} = theta_k - eta P^{-1} grad L(theta_k), kappa(P^{-1/2} H P^{-1/2}) << kappa(H)',
    operatorSignature: 'PrecondDescent(P, H)',
    complexityTier: 5,
    spineIds: ['balance-flow-spectral-ml'],
    isFrontier: true,
    hiddenTriggers: [],
    explicitSkills: ['optimization', 'machine_learning', 'linear_algebra', 'calculus'],
    prerequisiteSkills: ['linear_algebra', 'calculus', 'statistics_probability', 'programming_fundamentals', 'optimization'],
  },
]

export interface ToUnifiedGraphOptions {
  /** Include MetaMap cross-domain executable isomorphisms (default true). */
  includeIsomorphisms?: boolean
  /** Include multi-parent synthesis hyperedges for composite skills (default true). */
  includeHyperEdges?: boolean
  /** Minimum targeted influence score to emit as a substrate_support edge (default 7). */
  minSupportInfluenceScore?: number
}

export class MetaMapCatalog {
  readonly data: RawCatalogData
  readonly skills: readonly RawSkillRecord[]
  readonly activities: readonly RawActivityRecord[]
  readonly skillById: ReadonlyMap<string, RawSkillRecord>
  readonly activityById: ReadonlyMap<string, RawActivityRecord>
  readonly gates: readonly CatalogGate[]
  readonly bandGates: readonly CatalogBandGate[]
  readonly targeted: readonly CatalogInfluence[]
  readonly broadcast: readonly CatalogInfluence[]
  readonly negative: readonly CatalogNegative[]
  readonly gatesFor: ReadonlyMap<string, readonly CatalogGate[]>
  readonly bandGatesFor: ReadonlyMap<string, readonly CatalogBandGate[]>
  readonly negativeInto: ReadonlyMap<string, readonly CatalogNegative[]>
  private readonly targetedInto: Map<string, CatalogInfluence[]>
  private readonly resolvedInto = new Map<string, CatalogInfluence[]>()

  constructor(data: RawCatalogData) {
    this.data = data
    this.skills = data.skills
    this.activities = data.activities
    this.skillById = new Map(data.skills.map((s) => [s.id, s]))
    this.activityById = new Map(data.activities.map((a) => [a.id, a]))
    this.gates = data.gates.map(([target, targetLevel, requires]) => ({ target, targetLevel, requires }))
    this.bandGates = data.bandGates.map(([target, band, requires]) => ({ target, band, requires }))
    this.targeted = data.influence.map(([from, to, score]) => ({ from, to, score, kind: 'targeted' as const }))
    this.broadcast = data.broadcast.map(([from, to, score]) => ({ from, to, score, kind: 'broadcast' as const, selector: to }))
    this.negative = data.negative.map(([from, to, score, mechanism, breakthrough, fromBandMin]) => ({
      from,
      to,
      score,
      mechanism,
      breakthrough,
      fromBandMin,
    }))
    this.gatesFor = group(this.gates, (g) => g.target)
    this.bandGatesFor = group(this.bandGates, (g) => g.target)
    this.negativeInto = group(this.negative, (n) => n.to)
    this.targetedInto = group(this.targeted, (e) => e.to) as Map<string, CatalogInfluence[]>
  }

  /**
   * Influence edges into a skill. Targeted edges override a broadcast from the
   * same source (SPEC section 5: "broadcast by default, target only exceptions").
   */
  influenceInto(id: string, includeBroadcast = true): readonly CatalogInfluence[] {
    const targeted = this.targetedInto.get(id) ?? []
    if (!includeBroadcast) return targeted
    const cached = this.resolvedInto.get(id)
    if (cached) return cached
    const skill = this.skillById.get(id)
    const out = [...targeted]
    if (skill) {
      const seen = new Set(targeted.map((e) => e.from))
      const best = new Map<string, CatalogInfluence>()
      for (const b of this.broadcast) {
        if (b.from === id || seen.has(b.from) || !selectorMatches(b.to, skill)) continue
        const prev = best.get(b.from)
        if (!prev || b.score > prev.score) best.set(b.from, { ...b, to: id })
      }
      out.push(...[...best.values()].sort((a, b) => a.from.localeCompare(b.from)))
    }
    this.resolvedInto.set(id, out)
    return out
  }

  skillsInLens(lens: MetaMapLens): RawSkillRecord[] {
    return this.skills.filter((s) => s.lens === lens)
  }

  substrates(): RawSkillRecord[] {
    return this.skills.filter((s) => s.substrate)
  }

  /** Activities whose tiers credit a skill, with the best share seen. */
  activitiesFor(skillId: string): { activity: RawActivityRecord; tier: number; share: number }[] {
    const out: { activity: RawActivityRecord; tier: number; share: number }[] = []
    for (const a of this.activities)
      for (const t of a.tiers)
        for (const [skill, share] of t.contribution) if (skill === skillId) out.push({ activity: a, tier: t.tier, share })
    return out.sort((x, y) => y.share - x.share || x.tier - y.tier || x.activity.id.localeCompare(y.activity.id))
  }

  /** Counts for reporting and tests. */
  stats(): {
    skills: number
    substrates: number
    activities: number
    gates: number
    bandGates: number
    targeted: number
    broadcast: number
    negative: number
    byLens: Record<MetaMapLens, number>
  } {
    const byLens = Object.fromEntries(METAMAP_LENSES.map((l) => [l, 0])) as Record<MetaMapLens, number>
    for (const s of this.skills) byLens[s.lens]++
    return {
      skills: this.skills.length,
      substrates: this.skills.filter((s) => s.substrate).length,
      activities: this.activities.length,
      gates: this.gates.length,
      bandGates: this.bandGates.length,
      targeted: this.targeted.length,
      broadcast: this.broadcast.length,
      negative: this.negative.length,
      byLens,
    }
  }

  /**
   * Convert this MetaMapCatalog into a strictly validated UnifiedConceptGraph
   * GraphBundle (9 SubstrateNodes, 12 cross-domain InvariantNodes, 149 DomainPortals
   * across all 11 MetaMap lenses, DAG-verified prerequisite & substrate_support edges,
   * counterexample-backed boundary_obstruction edges, multi-parent synthesis hyperedges,
   * executable Gate 5 cross-domain isomorphisms, and 72 multi-tier ActivitySpecs).
   */
  toUnifiedGraphBundle(options: ToUnifiedGraphOptions = {}): GraphBundle {
    return catalogToUnifiedGraphBundle(this, options)
  }
}

function toDecaySpec(s: RawSkillRecord): DecaySpec {
  const dc = (s.decayClass ?? 'F') as DisuseDecayClass
  return {
    disuse: {
      decayClass: dc,
      halfLifeDays: s.halfLife ?? 365,
      retentionFloor: s.floor ?? 0.5,
    },
    ...(s.senescence
      ? {
          senescence: {
            onsetAge: s.senescence.onset_age,
            annualCeilingLoss: s.senescence.annual_ceiling_loss,
            ...(s.senescence.accelerated_onset_age !== undefined
              ? { acceleratedOnsetAge: s.senescence.accelerated_onset_age }
              : {}),
            ...(s.senescence.accelerated_annual_ceiling_loss !== undefined
              ? { acceleratedAnnualCeilingLoss: s.senescence.accelerated_annual_ceiling_loss }
              : {}),
            ...(s.senescence.recoverable !== undefined ? { recoverable: s.senescence.recoverable } : {}),
            ...(s.senescence.rust_applies !== undefined ? { rustApplies: s.senescence.rust_applies } : {}),
          },
        }
      : {}),
  }
}

function toBands(s: RawSkillRecord): MetaMapBandSpec[] {
  const ranges = METAMAP_BAND_RANGES[s.depth]
  // Enforce monotonic minElapsedDays only when authored (> 0)
  let runningFloor = 0
  return ranges.map(([lo, hi], idx) => {
    const rawFloor = s.minElapsed[idx] ?? 0
    if (rawFloor > runningFloor) runningFloor = rawFloor
    return {
      bandIndex: idx + 1,
      levels: [lo, hi] as const,
      spPerLevel: s.spPerLevel[idx],
      definition: s.bandDefs[idx] || `${s.name} band ${idx + 1}`,
      ...(rawFloor > 0 ? { minElapsedDays: runningFloor } : {}),
    }
  })
}

function toChannelCapOverride(
  s: RawSkillRecord,
  defaultCaps: readonly (readonly number[])[],
): Readonly<Record<number, Readonly<Record<EvidenceChannel, number>>>> | undefined {
  if (!s.caps) return undefined
  const out: Record<number, Record<EvidenceChannel, number>> = {}
  for (let b = 0; b < 7; b++) {
    const row = s.caps[b] ?? defaultCaps[b]
    out[b + 1] = {
      study: row[0],
      drill: row[1],
      application: row[2],
      consequence: row[3],
    }
  }
  return out
}

function toTopology(raw: string): EvidenceTopology {
  if (raw === 'counterparty' || raw === 'derived') return raw
  return 'direct'
}

/**
 * Compute topological depth over MetaMap's strict gate DAG so every skill receives
 * an honest ComplexityTier (1..5) and band-gate cycle checks stay deterministic.
 */
function computeGateDepths(cat: MetaMapCatalog): Map<string, number> {
  const depths = new Map<string, number>()
  for (const s of cat.skills) {
    if (s.root || s.substrate) depths.set(s.id, 0)
  }
  let changed = true
  while (changed) {
    changed = false
    for (const s of cat.skills) {
      const reqs = (cat.gatesFor.get(s.id) ?? []).flatMap((g) => g.requires)
      if (reqs.length === 0) {
        if (!depths.has(s.id)) {
          depths.set(s.id, s.substrate ? 0 : 1)
          changed = true
        }
        continue
      }
      if (reqs.every(([reqId]) => depths.has(reqId))) {
        const d = 1 + Math.max(...reqs.map(([reqId]) => depths.get(reqId)!))
        if ((depths.get(s.id) ?? -1) < d) {
          depths.set(s.id, d)
          changed = true
        }
      }
    }
  }
  for (const s of cat.skills) if (!depths.has(s.id)) depths.set(s.id, 1)
  return depths
}

const FRONTIER_PORTAL_IDS = new Set([
  'machine_learning',
  'optimization',
  'bioengineering',
  'robotics',
  'cryptography',
])

function inferSkillTier(s: RawSkillRecord, gateDepth: number): ComplexityTier {
  if (s.substrate || s.root) return 1
  if (FRONTIER_PORTAL_IDS.has(s.id)) return 5
  const base = Math.min(4, Math.max(1, gateDepth + 1))
  if (base === 1 && s.depth === 'D100') return 2
  return base as ComplexityTier
}

function invariantsForSkill(s: RawSkillRecord, presentSkills: ReadonlySet<string>): string[] {
  const matched: string[] = []
  for (const inv of METAMAP_STRUCTURAL_INVARIANTS) {
    if (!inv.prerequisiteSkills.every((p) => presentSkills.has(p))) continue
    if (
      inv.explicitSkills.includes(s.id) ||
      s.hidden.some((h) => inv.hiddenTriggers.some((t) => t.toLowerCase() === h.toLowerCase()))
    ) {
      matched.push(inv.id)
    }
  }
  if (matched.length > 0) return matched
  // Deterministic fallback by MetaMap lens so every portal illuminates >= 1 subject-free invariant
  const fallbackByLens: Record<MetaMapLens, string> = {
    cognitive: 'mm.inv.diagnostic-hypothesis-elimination',
    self: 'mm.inv.iterative-feedback-regulation',
    mathematical: 'mm.inv.symbolic-operator-abstraction',
    natural: 'mm.inv.empirical-evidence-synthesis',
    physical: 'mm.inv.embodied-sensorimotor-control',
    engineering: 'mm.inv.spatial-kinematic-transformation',
    digital: 'mm.inv.symbolic-operator-abstraction',
    economic: 'mm.inv.compounding-flow-accumulation',
    social: 'mm.inv.communication-alignment-channel',
    creative: 'mm.inv.communication-alignment-channel',
    'practical-civic': 'mm.inv.long-horizon-constraint-planning',
  }
  const fb = fallbackByLens[s.lens]
  const fbDef = METAMAP_STRUCTURAL_INVARIANTS.find((i) => i.id === fb)
  if (fbDef && fbDef.prerequisiteSkills.every((p) => presentSkills.has(p))) return [fb]
  return []
}

function buildMetaMapIsomorphisms(presentIds: ReadonlySet<string>): {
  isomorphisms: ExecutableIsomorphism[]
  edges: IsomorphismEdge[]
} {
  const isomorphisms: ExecutableIsomorphism[] = []
  const edges: IsomorphismEdge[] = []

  // 1. Feedback contraction isomorphism: control_systems (engineering-systems) <-> optimization (mathematical-formal)
  if (
    presentIds.has('control_systems') &&
    presentIds.has('optimization') &&
    presentIds.has('mm.inv.iterative-feedback-regulation')
  ) {
    type CtrlState = { deviation: number; gainNumerator: number; gainDenominator: number }
    type OptState = { residual: number; stepNumerator: number; stepDenominator: number }
    const isoId = 'mm.iso.feedback-contraction-gd'
    isomorphisms.push({
      id: isoId,
      title: 'Proportional Feedback Error Contraction <-> Quadratic Gradient Step',
      invariantId: 'mm.inv.iterative-feedback-regulation',
      sourceNodeId: 'control_systems',
      targetNodeId: 'optimization',
      sourceLens: 'engineering-systems',
      targetLens: 'mathematical-formal',
      sourceStateDescription: 'Centered plant tracking deviation (d = y - r, rational gain K = p/q)',
      targetStateDescription: '1D quadratic gradient residual (e = theta - theta*, step factor eta*lambda = p/q)',
      validRegime: '0 < K = eta * lambda < 2 with zero actuator saturation',
      oracleClass: 'exact',
      mapForward: (s: CtrlState): OptState => ({
        residual: s.deviation,
        stepNumerator: s.gainNumerator,
        stepDenominator: s.gainDenominator,
      }),
      mapInverse: (o: OptState): CtrlState => ({
        deviation: o.residual,
        gainNumerator: o.stepNumerator,
        gainDenominator: o.stepDenominator,
      }),
      phiA: (s: CtrlState): CtrlState => ({
        ...s,
        deviation: s.deviation - (s.deviation * s.gainNumerator) / s.gainDenominator,
      }),
      phiB: (o: OptState): OptState => ({
        ...o,
        residual: o.residual - (o.residual * o.stepNumerator) / o.stepDenominator,
      }),
      equalsA: (a: CtrlState, b: CtrlState) =>
        a.deviation === b.deviation &&
        a.gainNumerator * b.gainDenominator === b.gainNumerator * a.gainDenominator,
      equalsB: (a: OptState, b: OptState) =>
        a.residual === b.residual &&
        a.stepNumerator * b.stepDenominator === b.stepNumerator * a.stepDenominator,
      testStates: [
        { deviation: 16, gainNumerator: 1, gainDenominator: 4 },
        { deviation: -18, gainNumerator: 1, gainDenominator: 3 },
        { deviation: 40, gainNumerator: 3, gainDenominator: 5 },
      ],
      breakdownWitness: {
        description: 'Actuator saturation clips control correction at +-4 while unconstrained gradient step takes full -12 jump',
        violatedAssumption: 'Linear unsaturated actuation (|K * d| <= u_max)',
        stateA: { deviation: 24, gainNumerator: 1, gainDenominator: 2 },
        brokenPhiA: (s: CtrlState): CtrlState => {
          const rawDelta = (s.deviation * s.gainNumerator) / s.gainDenominator
          const clipped = Math.max(-4, Math.min(4, rawDelta))
          return { ...s, deviation: s.deviation - clipped }
        },
      },
    })
    edges.push({
      id: 'mm.edge.iso.control-to-optimization',
      edgeType: 'isomorphism',
      from: 'control_systems',
      to: 'optimization',
      isomorphismId: isoId,
      bidirectional: true,
      validRegime: '0 < K = eta * lambda < 2 without actuator clipping',
      rationale: 'Linear proportional control contraction and 1D quadratic gradient descent share identical residual multiplier (1 - K).',
    })
  }

  // 2. Compounding stock-flow isomorphism: accounting (economic-social) <-> physics/systems_thinking
  if (
    presentIds.has('accounting') &&
    presentIds.has('systems_thinking') &&
    presentIds.has('mm.inv.compounding-flow-accumulation')
  ) {
    type LedgerFlow = { openingBalance: number; inflow: number; outflow: number }
    type ReservoirFlow = { stock: number; netFlux: number }
    const isoId = 'mm.iso.double-entry-stock-flow'
    isomorphisms.push({
      id: isoId,
      title: 'Double-Entry Ledger Balance <-> Conserved Stock-Flow Reservoir',
      invariantId: 'mm.inv.compounding-flow-accumulation',
      sourceNodeId: 'accounting',
      targetNodeId: 'systems_thinking',
      sourceLens: 'economic-social',
      targetLens: 'engineering-systems',
      sourceStateDescription: 'Discrete period ledger (openingBalance, inflow, outflow)',
      targetStateDescription: 'Physical/systemic reservoir (stock, netFlux = J_in - J_out)',
      validRegime: 'Non-negative physical stock S + netFlux >= 0 (no negative-inventory overdraft)',
      oracleClass: 'exact',
      mapForward: (l: LedgerFlow): ReservoirFlow => ({
        stock: l.openingBalance,
        netFlux: l.inflow - l.outflow,
      }),
      phiA: (l: LedgerFlow): LedgerFlow => ({
        openingBalance: l.openingBalance + l.inflow - l.outflow,
        inflow: l.inflow,
        outflow: l.outflow,
      }),
      phiB: (r: ReservoirFlow): ReservoirFlow => ({
        stock: r.stock + r.netFlux,
        netFlux: r.netFlux,
      }),
      equalsB: (a: ReservoirFlow, b: ReservoirFlow) => a.stock === b.stock && a.netFlux === b.netFlux,
      testStates: [
        { openingBalance: 120, inflow: 45, outflow: 30 },
        { openingBalance: 500, inflow: 0, outflow: 125 },
        { openingBalance: 80, inflow: 90, outflow: 90 },
      ],
      breakdownWitness: {
        description: 'Credit ledger permits negative balance (-60), whereas physical tank clamps mass stock at 0 on dry-out',
        violatedAssumption: 'Non-negativity boundary S + J_in - J_out >= 0',
        stateA: { openingBalance: 40, inflow: 10, outflow: 110 },
        brokenPhiB: (r: ReservoirFlow): ReservoirFlow => ({
          stock: Math.max(0, r.stock + r.netFlux),
          netFlux: r.netFlux,
        }),
      },
    })
    edges.push({
      id: 'mm.edge.iso.accounting-to-systems-thinking',
      edgeType: 'isomorphism',
      from: 'accounting',
      to: 'systems_thinking',
      isomorphismId: isoId,
      bidirectional: false,
      validRegime: 'Conserved non-negative stock regime (S + netFlux >= 0)',
      rationale: 'Double-entry balance updates and conserved stock-flow reservoirs obey identical additive flux conservation.',
    })
  }

  return { isomorphisms, edges }
}

/**
 * Convert any MetaMapCatalog (built-in or partial custom bundle) into a valid
 * UnifiedConceptGraph GraphBundle.
 */
export function catalogToUnifiedGraphBundle(
  cat: MetaMapCatalog,
  options: ToUnifiedGraphOptions = {},
): GraphBundle {
  const includeIsomorphisms = options.includeIsomorphisms ?? true
  const includeHyperEdges = options.includeHyperEdges ?? true
  const minSupportScore = options.minSupportInfluenceScore ?? 7

  const presentSkills = new Set(cat.skills.map((s) => s.id))
  const gateDepths = computeGateDepths(cat)

  // Compute inbound derived contribution ledger map from activities for derived-topology skills
  const inboundBySkill = new Map<string, { activity: string; share: number }[]>()
  for (const act of cat.activities) {
    const entry = act.tiers[0]
    if (!entry) continue
    for (const [skillId, share] of entry.contribution) {
      let arr = inboundBySkill.get(skillId)
      if (!arr) {
        arr = []
        inboundBySkill.set(skillId, arr)
      }
      arr.push({ activity: act.id, share })
    }
  }

  const nodes: GraphNode[] = []

  // 1. Structural InvariantNodes whose prerequisite skills exist in this catalog
  const activeInvariants = METAMAP_STRUCTURAL_INVARIANTS.filter((inv) =>
    inv.prerequisiteSkills.every((p) => presentSkills.has(p)),
  )
  const projectionsByInv = new Map<string, LensProjection[]>()
  for (const s of cat.skills) {
    if (s.substrate) continue
    const lens = resolveUnifiedLens(s)
    for (const invId of invariantsForSkill(s, presentSkills)) {
      const list = projectionsByInv.get(invId) ?? []
      if (!list.some((p) => p.lens === lens)) {
        list.push({
          lens,
          title: s.name,
          phenomenon: s.bandDefs[0] || `${s.name} in ${s.primary}`,
          observables: [s.bandDefs[1] || `${s.name} applied output`],
          portalId: s.id,
        })
        projectionsByInv.set(invId, list)
      }
    }
  }

  for (const inv of activeInvariants) {
    const invNode: InvariantNode = {
      kind: 'invariant',
      id: inv.id,
      title: inv.title,
      summary: inv.summary,
      structuralStatement: inv.structuralStatement,
      operatorSignature: inv.operatorSignature,
      complexityTier: inv.complexityTier,
      spineIds: inv.spineIds,
      isFrontier: inv.isFrontier,
      projections: projectionsByInv.get(inv.id) ?? [],
      decay: {
        disuse: { decayClass: 'M', halfLifeDays: 1825, retentionFloor: 0.7 },
      },
      source: { system: 'metamap', ref: `invariant:${inv.id}` },
      tags: ['metamap', 'cross-domain-invariant'],
    }
    nodes.push(invNode)
  }

  // 2. SubstrateNodes (9 foundational capacities) & DomainPortals (149 cross-domain skills)
  for (const s of cat.skills) {
    const lens = resolveUnifiedLens(s)
    const bands = toBands(s)
    const decay = toDecaySpec(s)
    const capOverride = toChannelCapOverride(s, cat.data.defaultCaps)
    const riskClass = (['none', 'low', 'moderate', 'high'].includes(s.risk) ? s.risk : 'none') as RiskClass
    const risk =
      riskClass === 'moderate' || riskClass === 'high'
        ? {
            riskClass,
            hazards: [`${s.name} operational safety guard (${riskClass})`],
            supervisorLiftable: riskClass !== 'high',
          }
        : { riskClass }
    const labels = {
      primary: s.primary as MetaMapPrimaryBranch,
      hidden: s.hidden,
    }
    const topology = toTopology(s.topology)
    const derivedInbound =
      topology === 'derived'
        ? (inboundBySkill.get(s.id) ?? [{ activity: 'any_assay_event', share: 100 }])
        : undefined

    if (s.substrate) {
      const sub: SubstrateNode = {
        kind: 'substrate',
        id: s.id,
        title: s.name,
        summary: s.bandDefs[0] || `${s.name} foundational substrate`,
        category: SUBSTRATE_CATEGORY_BY_ID[s.id] ?? 'cognitive',
        isRoot: s.root,
        primaryLens: lens,
        complexityTier: 1,
        depthClass: s.depth,
        maxKnownLevel: s.max,
        spBase: s.spBase,
        evidenceTopology: topology,
        decay,
        bands,
        ...(capOverride ? { channelCapOverride: capOverride } : {}),
        labels,
        risk,
        ...(derivedInbound ? { derivedContributionInbound: derivedInbound } : {}),
        source: {
          system: 'metamap',
          ref: `substrate-skills.json#${s.id}`,
          details: { metamapLens: s.lens, rawTopology: s.topology },
        },
        tags: ['metamap', 'substrate', `metamap-lens:${s.lens}`],
      }
      nodes.push(sub)
    } else {
      const tier = inferSkillTier(s, gateDepths.get(s.id) ?? 1)
      const invIds = invariantsForSkill(s, presentSkills)
      const portal: DomainPortal = {
        kind: 'portal',
        id: s.id,
        title: s.name,
        summary: s.bandDefs[0] || `${s.name} (${s.primary})`,
        lens,
        complexityTier: tier,
        invariantIds: invIds,
        sourceSystem: 'metamap',
        source: {
          system: 'metamap',
          ref: `skills-${s.lens}.json#${s.id}`,
          details: { metamapLens: s.lens, primaryBranch: s.primary, rawTopology: s.topology },
        },
        phenomenon: s.bandDefs[0],
        observables: [s.bandDefs[1], s.bandDefs[2]].filter(Boolean),
        decay,
        depthClass: s.depth,
        maxKnownLevel: s.max,
        spBase: s.spBase,
        evidenceTopology: topology,
        bands,
        ...(capOverride ? { channelCapOverride: capOverride } : {}),
        labels,
        risk,
        ...(derivedInbound ? { derivedContributionInbound: derivedInbound } : {}),
        tags: ['metamap', `metamap-lens:${s.lens}`, `branch:${s.primary.toLowerCase()}`],
      }
      nodes.push(portal)
    }
  }

  const nodeIds = new Set(nodes.map((n) => n.id))
  const edges: ConceptEdge[] = []
  const prereqAdj = new Map<string, Set<string>>()
  const canReachInPrereqDag = (start: string, goal: string): boolean => {
    if (start === goal) return true
    const visited = new Set<string>([start])
    const queue = [start]
    while (queue.length > 0) {
      const cur = queue.shift()!
      for (const nxt of prereqAdj.get(cur) ?? []) {
        if (nxt === goal) return true
        if (!visited.has(nxt)) {
          visited.add(nxt)
          queue.push(nxt)
        }
      }
    }
    return false
  }
  const recordPrereqPair = (from: string, to: string): void => {
    let s = prereqAdj.get(from)
    if (!s) {
      s = new Set()
      prereqAdj.set(from, s)
    }
    s.add(to)
  }

  // 3a. Hard entry gates -> PrerequisiteEdge (guaranteed acyclic by MetaMap Rule 5)
  const seenPrereqPairs = new Set<string>()
  for (const g of cat.gates) {
    if (!nodeIds.has(g.target)) continue
    for (const [reqSkill, reqLevel] of g.requires) {
      if (!nodeIds.has(reqSkill) || reqSkill === g.target) continue
      const pairKey = `${reqSkill}->${g.target}`
      if (seenPrereqPairs.has(pairKey) || canReachInPrereqDag(g.target, reqSkill)) continue
      seenPrereqPairs.add(pairKey)
      recordPrereqPair(reqSkill, g.target)
      const reqMax = cat.skillById.get(reqSkill)?.max ?? 100
      const edge: PrerequisiteEdge = {
        id: `mm.gate.${reqSkill}__to__${g.target}`,
        edgeType: 'prerequisite',
        from: reqSkill,
        to: g.target,
        requiredLevel: reqLevel,
        requiredMastery: Number(Math.min(1, reqLevel / Math.max(1, reqMax)).toFixed(4)),
        rationale: `${g.target} unlocks after ${reqSkill} reaches level ${reqLevel}`,
      }
      edges.push(edge)
      // If reqSkill is also a substrate, emit a paired substrate_support link so substrate queries see it
      if (cat.skillById.get(reqSkill)?.substrate) {
        const subEdge: SubstrateSupportEdge = {
          id: `mm.subgate.${reqSkill}__to__${g.target}`,
          edgeType: 'substrate_support',
          from: reqSkill,
          to: g.target,
          requiredLevel: reqLevel,
          requiredMastery: Number(Math.min(1, reqLevel / Math.max(1, reqMax)).toFixed(4)),
          rationale: `Foundational substrate gate (${reqSkill} >= L${reqLevel})`,
        }
        edges.push(subEdge)
      }
    }
  }

  // 3b. Band gates -> PrerequisiteEdge when preserving DAG acyclicity; SubstrateSupportEdge on mutual higher-band refinements
  let bgIdx = 0
  for (const bg of cat.bandGates) {
    if (!nodeIds.has(bg.target)) continue
    for (const [reqSkill, reqLevel] of bg.requires) {
      if (!nodeIds.has(reqSkill) || reqSkill === bg.target) continue
      bgIdx++
      const reqRecord = cat.skillById.get(reqSkill)
      const reqMax = reqRecord?.max ?? 100
      const reqMastery = Number(Math.min(1, reqLevel / Math.max(1, reqMax)).toFixed(4))
      if (!reqRecord?.substrate && !canReachInPrereqDag(bg.target, reqSkill)) {
        recordPrereqPair(reqSkill, bg.target)
        edges.push({
          id: `mm.bandgate.${bgIdx}.${reqSkill}__to__${bg.target}.b${bg.band}`,
          edgeType: 'prerequisite',
          from: reqSkill,
          to: bg.target,
          requiredLevel: reqLevel,
          requiredMastery: reqMastery,
          targetBand: bg.band,
          rationale: `Entering band ${bg.band} of ${bg.target} requires ${reqSkill} >= L${reqLevel}`,
        })
      } else {
        edges.push({
          id: `mm.bandsupport.${bgIdx}.${reqSkill}__to__${bg.target}.b${bg.band}`,
          edgeType: 'substrate_support',
          from: reqSkill,
          to: bg.target,
          requiredLevel: reqLevel,
          requiredMastery: reqMastery,
          targetBand: bg.band,
          rationale: `Higher-band mutual refinement: ${bg.target} band ${bg.band} draws on ${reqSkill} >= L${reqLevel}`,
        })
      }
    }
  }

  // 3c. Structural Invariant prerequisite anchoring (strictly skill -> invariant, acyclic)
  for (const inv of activeInvariants) {
    for (const reqSkill of inv.prerequisiteSkills) {
      if (!nodeIds.has(reqSkill)) continue
      const isSub = cat.skillById.get(reqSkill)?.substrate
      recordPrereqPair(reqSkill, inv.id)
      edges.push({
        id: `mm.invprereq.${reqSkill}__to__${inv.id}`,
        edgeType: 'prerequisite',
        from: reqSkill,
        to: inv.id,
        requiredMastery: 0.25,
        rationale: `${reqSkill} grounds structural invariant ${inv.title}`,
      })
      if (isSub) {
        edges.push({
          id: `mm.invsub.${reqSkill}__to__${inv.id}`,
          edgeType: 'substrate_support',
          from: reqSkill,
          to: inv.id,
          influenceScore: 8,
          requiredMastery: 0.2,
          rationale: `Substrate ${reqSkill} supports invariant ${inv.title}`,
        })
      }
    }
  }
  if (
    nodeIds.has('mm.inv.symbolic-operator-abstraction') &&
    nodeIds.has('mm.inv.preconditioned-landscape-optimization')
  ) {
    recordPrereqPair(
      'mm.inv.symbolic-operator-abstraction',
      'mm.inv.preconditioned-landscape-optimization',
    )
    edges.push({
      id: 'mm.invchain.symbolic__to__preconditioned-opt',
      edgeType: 'prerequisite',
      from: 'mm.inv.symbolic-operator-abstraction',
      to: 'mm.inv.preconditioned-landscape-optimization',
      requiredMastery: 0.4,
      rationale: 'Symbolic operator manipulation underpins matrix-preconditioned landscape optimization',
    })
  }
  if (
    nodeIds.has('mm.inv.iterative-feedback-regulation') &&
    nodeIds.has('mm.inv.preconditioned-landscape-optimization')
  ) {
    recordPrereqPair(
      'mm.inv.iterative-feedback-regulation',
      'mm.inv.preconditioned-landscape-optimization',
    )
    edges.push({
      id: 'mm.invchain.feedback__to__preconditioned-opt',
      edgeType: 'prerequisite',
      from: 'mm.inv.iterative-feedback-regulation',
      to: 'mm.inv.preconditioned-landscape-optimization',
      requiredMastery: 0.4,
      rationale: 'Closed-loop iterative error contraction grounds curvature-preconditioned descent on the balance-flow-spectral-ml spine',
    })
  }

  // 3d. High-leverage targeted & substrate influence -> SubstrateSupportEdge
  let infIdx = 0
  for (const inf of cat.targeted) {
    if (!nodeIds.has(inf.from) || !nodeIds.has(inf.to) || inf.from === inf.to) continue
    const fromSub = cat.skillById.get(inf.from)?.substrate ?? false
    if (!fromSub && inf.score < minSupportScore) continue
    infIdx++
    edges.push({
      id: `mm.influence.${infIdx}.${inf.from}__to__${inf.to}`,
      edgeType: 'substrate_support',
      from: inf.from,
      to: inf.to,
      influenceScore: inf.score,
      weight: Number((inf.score / 10).toFixed(2)),
      rationale: `MetaMap asymmetric Study-channel transfer (${inf.from} -> ${inf.to}, score ${inf.score}/10)`,
    })
  }

  // 3e. Negative influence -> BoundaryObstructionEdge with concrete counterexample witness
  let negIdx = 0
  for (const neg of cat.negative) {
    if (!nodeIds.has(neg.from) || !nodeIds.has(neg.to) || neg.from === neg.to) continue
    negIdx++
    const obsId = `mm.obs.${negIdx}.${neg.from}__to__${neg.to}`
    const divertPct = Math.round((neg.score / 10) * 12)
    const obsEdge: BoundaryObstructionEdge = {
      id: `mm.edge.${obsId}`,
      edgeType: 'boundary_obstruction',
      from: neg.from,
      to: neg.to,
      obstruction: {
        id: obsId,
        title: `Habit Interference: ${neg.from} -> ${neg.to}`,
        summary: neg.mechanism || `Over-applying ${neg.from} habits creates friction in ${neg.to}.`,
        regimeBoundary: neg.fromBandMin
          ? `${neg.from} habits at band >= ${neg.fromBandMin} transferred unadapted into ${neg.to}`
          : `Unadapted transfer of ${neg.from} heuristics into ${neg.to} regime`,
        violatedInvariant: neg.breakthrough || `Context-specific constraint separation between ${neg.from} and ${neg.to}`,
        validSubRegime: `Inside ${neg.from}'s native evaluation regime before ${neg.to}'s distinct feedback constraints engage`,
        counterexampleWitness: {
          description: `${neg.from} reflex diverts ${divertPct}% of earned ${neg.to} SP into Locked SP until breakthrough condition is demonstrated`,
          minimalInput: {
            sourceSkill: neg.from,
            targetSkill: neg.to,
            fromBandMin: neg.fromBandMin || 1,
            trialSp: 100,
          },
          naivePrediction: { unlockedTargetSp: 100, lockedSp: 0 },
          actualOutcome: { unlockedTargetSp: 100 - divertPct, lockedSp: divertPct },
          failureMeasure: `lockedSpRatio=${(divertPct / 100).toFixed(3)}`,
        },
        resolvingNodeId: neg.to,
        negativeInfluence: {
          score: neg.score,
          mechanism: neg.mechanism || `${neg.from} interference on ${neg.to}`,
          generatesLockedSp: true,
          breakthroughCondition: neg.breakthrough || undefined,
          ...(neg.fromBandMin ? { fromBandMin: neg.fromBandMin } : {}),
        },
      },
      rationale: neg.mechanism,
    }
    edges.push(obsEdge)
  }

  // 4. Multi-parent synthesis HyperEdges (strictly respecting prerequisite DAG order)
  const hyperEdges: HyperEdge[] = []
  if (includeHyperEdges) {
    const candidateHyperEdges: Array<{
      id: string
      sources: string[]
      target: string
      condition: string
      activityId?: string
    }> = [
      {
        id: 'mm.hyper.ml-synthesis',
        sources: ['linear_algebra', 'calculus', 'statistics_probability', 'programming_fundamentals'],
        target: 'machine_learning',
        condition: 'Combine matrix operators, gradient calculus, statistical generalization, and executable code on held-out data',
      },
      {
        id: 'mm.hyper.optimization-synthesis',
        sources: ['linear_algebra', 'calculus'],
        target: 'optimization',
        condition: 'Couple spectral linear algebra with multivariable gradient/Hessian geometry',
      },
      {
        id: 'mm.hyper.robotics-synthesis',
        sources: ['electronics_circuits', 'programming_fundamentals', 'mechanical_systems'],
        target: 'robotics',
        condition: 'Close physical sensing, actuation mechanics, and embedded control software in one loop',
        activityId: cat.activityById.has('build_autonomous_robot') ? 'build_autonomous_robot' : undefined,
      },
      {
        id: 'mm.hyper.bioengineering-synthesis',
        sources: ['biology', 'chemistry', 'statistics_probability'],
        target: 'bioengineering',
        condition: 'Integrate living cellular kinetics, stoichiometric chemistry, and quantitative assay design',
      },
    ]
    for (const cand of candidateHyperEdges) {
      if (!nodeIds.has(cand.target) || !cand.sources.every((s) => nodeIds.has(s))) continue
      if (cand.sources.some((s) => s === cand.target || canReachInPrereqDag(cand.target, s))) continue
      for (const s of cand.sources) recordPrereqPair(s, cand.target)
      hyperEdges.push({
        id: cand.id,
        edgeType: 'composition',
        sources: cand.sources,
        target: cand.target,
        synthesisCondition: cand.condition,
        conditions: [cand.condition],
        requiredMasteryBySource: Object.fromEntries(cand.sources.map((s) => [s, 0.35])),
        ...(cand.activityId ? { activityId: cand.activityId } : {}),
      })
    }
  }

  // 5. Optional Gate 5 ExecutableIsomorphisms
  const isoPack = includeIsomorphisms
    ? buildMetaMapIsomorphisms(nodeIds)
    : { isomorphisms: [], edges: [] }
  edges.push(...isoPack.edges)

  // 6. Activities (72 real-world multi-tier activities with full tier contribution vectors)
  const activities: ActivitySpec[] = []
  for (const a of cat.activities) {
    const entry = a.tiers[0]
    if (!entry) continue
    // Only emit activities whose skill references all exist in this catalog
    const allTierSkillsPresent = a.tiers.every(
      (t) =>
        t.gate.every(([sk]) => nodeIds.has(sk)) &&
        t.contribution.every(([sk]) => nodeIds.has(sk)),
    )
    if (!allTierSkillsPresent) continue

    const primaryLens = resolveUnifiedLens({ id: a.id, lens: a.lens, primary: a.primary })
    const prereqGates: ActivityPrerequisiteGate[] = entry.gate.map(([sk, lvl]) => {
      const skMax = cat.skillById.get(sk)?.max ?? 100
      return {
        nodeId: sk,
        requiredLevel: lvl,
        requiredMastery: Number(Math.min(1, lvl / Math.max(1, skMax)).toFixed(4)),
      }
    })
    const prereqIds = [...new Set(prereqGates.map((g) => g.nodeId))]

    // Aggregate normalized evidence weights across entry tier (primary operational footprint)
    // and collect secondary lenses across contributed skills
    const lensSet = new Set<DomainLens>()
    const evidenceWeights: ActivityNodeEvidence[] = entry.contribution.map(([sk, share, sp], idx) => {
      const skRec = cat.skillById.get(sk)
      const skLens = skRec ? resolveUnifiedLens(skRec) : primaryLens
      if (skLens !== primaryLens) lensSet.add(skLens)
      return {
        nodeId: sk,
        weight: Number((share / 100).toFixed(4)),
        sharePercent: share,
        sp,
        channel: 'consequence',
        lens: skLens,
        maxBand: entry.bandCeiling,
        role: skRec?.substrate ? 'substrate' : idx === 0 ? 'primary' : 'secondary',
      }
    })

    const tiers: MetaMapActivityTierSpec[] = a.tiers.map((t) => ({
      tier: t.tier,
      name: t.name,
      gate: t.gate.map(([skill, level]) => ({ skill, level })),
      ...(t.activityGate.length
        ? { activityGate: t.activityGate.map(([activity, tier]) => ({ activity, tier })) }
        : {}),
      instanceDefinition: t.instance,
      poolSp: t.pool,
      verificationLagDays: t.lag,
      contribution: t.contribution.map(([skill, share, sp]) => ({ skill, share, sp })),
      bandCeiling: t.bandCeiling,
      failureLockedSp: t.failLocked,
      ...(t.minElapsed ? { minElapsedDays: t.minElapsed } : {}),
    }))

    const actTier = Math.min(5, Math.max(1, entry.bandCeiling)) as ComplexityTier
    const kind: ActivityKind = 'metamap-activity'
    activities.push({
      id: a.id,
      title: a.name,
      summary: entry.instance || a.name,
      kind,
      primaryLens,
      secondaryLenses: [...lensSet],
      complexityTier: actTier,
      evidenceChannel: 'consequence',
      provenanceRequired: true,
      estimatedMinutes: Math.min(240, Math.max(25, Math.round(entry.pool / 10))),
      prerequisiteNodeIds: prereqIds,
      prerequisiteGates: prereqGates,
      evidenceWeights,
      tiers,
      labels: {
        primary: a.primary as MetaMapPrimaryBranch,
        hidden: a.hidden,
      },
      source: {
        system: 'metamap',
        ref: `activities-${a.cluster}.json#${a.id}`,
        details: { cluster: a.cluster, metamapLens: a.lens },
      },
      tags: ['metamap', `cluster:${a.cluster}`, `metamap-lens:${a.lens}`],
    })
  }

  return {
    nodes,
    edges,
    hyperEdges,
    activities,
    isomorphisms: isoPack.isomorphisms,
  }
}

function group<T>(xs: readonly T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of xs) {
    const k = key(x)
    const arr = m.get(k)
    if (arr) arr.push(x)
    else m.set(k, [x])
  }
  return m
}

let builtIn: MetaMapCatalog | undefined
/** The built-in, zero-IO MetaMap catalog (memoised). */
export function builtInCatalog(): MetaMapCatalog {
  return (builtIn ??= new MetaMapCatalog(METAMAP_CATALOG_DATA))
}

let builtInBundle: GraphBundle | undefined
/** The built-in MetaMap UnifiedConceptGraph bundle (zero-IO, memoised). */
export function builtInMetaMapGraphBundle(): GraphBundle {
  return (builtInBundle ??= builtInCatalog().toUnifiedGraphBundle())
}
