/**
 * Headless Edumon MVP Adapter & Cross-Disciplinary Graph Bridge.
 *
 * Imports only pure, DOM-free Edumon game data and rules (`src/game.ts`,
 * `src/lessons.ts`, `src/origin-rules.ts`, `src/breeding.ts`, `src/fieldwork.ts`,
 * `src/projects.ts`, `src/land.ts`, `src/sites.ts`) so it runs identically in
 * Node (`tsx --test`) and browsers with zero `window`/`document` side effects.
 *
 * Maps every existing Edumon companion, lesson, battle move/intent prediction,
 * Origins discovery (with explicit pressure/heat/oxidation assumptions),
 * Breeding lineage (including Gen-2 Caldera polymerization), and two-partner
 * Fieldwork project into first-class `UnifiedConceptGraph` primitives, and
 * provides lossless `Game` save hydration and live gameplay event translation.
 */

import {
  evolved,
  ids as companionIds,
  maxHp,
  moves as companionMoves,
  species,
  type Game,
  type Id as CompanionId,
  type Mon,
} from '../game'
import { lessons, type Lesson } from '../lessons'
import {
  discoveries,
  earnedOrigins,
  origins,
  pairFor,
  starters,
  type Discovery,
  type DiscoveryId,
  type OriginId,
} from '../origin-rules'
import {
  earnedGarden,
  recipeFor,
  recipes,
  type ChildId,
  type ParentId,
  type Recipe,
} from '../breeding'
import { earnedProjects, rank as fieldworkRank, skillNames, type Skill as FieldworkSkill } from '../fieldwork'
import { projects, type Project } from '../projects'
import { region, wild } from '../land'
import { sites } from '../sites'

import { UnifiedConceptGraph } from './graph'
import type { Q, QLike } from './aletheia/rational'
import {
  getFirstPrinciplesTree,
  type FirstPrinciplesTree,
} from './feynman/first-principles'
import {
  analyzeEdumonBattleTurn,
  attributeEdumonFieldworkSynergy,
  evaluateEdumonPredictionConfidence,
  stressTestHypothesisAgainstNature,
  type AdversarialNatureStressReport,
  type EdumonBattleStateSnapshot,
  type EdumonBattleTurnAnalysis,
  type ShapleyAxiomAudit,
} from './feynman/game-theory'
import {
  applyActivityOutcome,
  applyProbeResult,
  createInitialLearnerState,
} from './metamap/mastery'
import {
  LAW2B_TRANSFORM_FAMILIES,
  type ActivityNodeEvidence,
  type ActivitySpec,
  type BoundaryObstructionEdge,
  type ConceptEdge,
  type DomainLens,
  type DomainPortal,
  type EdumonHydratedSummary,
  type ExecutableIsomorphism,
  type GraphBundle,
  type GraphNode,
  type HyperEdge,
  type InvariantNode,
  type IsomorphismEdge,
  type LearnerState,
  type ProbeEvaluationResult,
  type ProbeSpec,
  type SteelmanDiagnosis,
} from './types'

// ---------------------------------------------------------------------------
// 1. Canonical Edumon Node / Activity / Probe / HyperEdge ID Helpers
// ---------------------------------------------------------------------------

export const EDUMON_INVARIANT_IDS = {
  energyConversionLimitingRate: 'edumon.inv.energy-conversion-limiting-rate',
  controlledExperimentIsolation: 'edumon.inv.controlled-experiment-isolation',
  thermalTransportMechanisms: 'edumon.inv.thermal-transport-mechanisms',
  phaseChangeMassConservation: 'edumon.inv.phase-change-mass-conservation',
  circuitElectromagneticCoupling: 'edumon.inv.circuit-electromagnetic-coupling',
  thermomechanicalPhaseTransformation: 'edumon.inv.thermomechanical-phase-transformation',
  gravitationalKinematicTimeRate: 'edumon.inv.gravitational-kinematic-time-rate',
  tacticalTurnAnticipation: 'edumon.inv.tactical-turn-anticipation',
} as const

export const edumonCompanionPortalId = (id: CompanionId): string => `edumon.portal.companion.${id}`
export const edumonLessonPortalId = (id: CompanionId, lessonIndex: number): string =>
  `edumon.portal.lesson.${id}.${lessonIndex}`
export const edumonLessonActivityId = (id: CompanionId, lessonIndex: number): string =>
  `edumon.activity.lesson.${id}.${lessonIndex}`
export const edumonLessonProbeId = (id: CompanionId, lessonIndex: number): string =>
  `edumon.probe.lesson.${id}.${lessonIndex}`
export const edumonBattleActivityId = (id: CompanionId): string => `edumon.activity.battle.${id}`
export const edumonBattleProbeId = (id: CompanionId): string => `edumon.probe.battle.${id}`

export const edumonOriginPortalId = (id: OriginId): string => `edumon.portal.origin.${id}`
export const edumonOriginHyperEdgeId = (id: DiscoveryId): string => `edumon.hyperedge.origin.${id}`
export const edumonOriginActivityId = (id: DiscoveryId): string => `edumon.activity.origin.${id}`
export const edumonOriginProbeId = (id: DiscoveryId): string => `edumon.probe.origin.${id}`

export const edumonBreedingPortalId = (id: ChildId): string => `edumon.portal.breeding.${id}`
export const edumonBreedingHyperEdgeId = (id: ChildId): string => `edumon.hyperedge.breeding.${id}`
export const edumonBreedingActivityId = (id: ChildId): string => `edumon.activity.breeding.${id}`
export const edumonBreedingProbeId = (id: ChildId): string => `edumon.probe.breeding.${id}`

export const edumonFieldworkSkillPortalId = (skill: FieldworkSkill): string => `edumon.portal.skill.${skill}`
export const edumonFieldworkPortalId = (projectId: string): string => `edumon.portal.fieldwork.${projectId}`
export const edumonFieldworkHyperEdgeId = (projectId: string): string =>
  `edumon.hyperedge.fieldwork.${projectId}`
export const edumonFieldworkActivityId = (projectId: string): string =>
  `edumon.activity.fieldwork.${projectId}`
export const edumonFieldworkProbeId = (projectId: string): string => `edumon.probe.fieldwork.${projectId}`

export type SunleafValleyPortalKey = 'ratios' | 'slopes' | 'heat' | 'plants' | 'levers' | 'sparks'

export const SUNLEAF_VALLEY_PORTAL_KEYS: readonly SunleafValleyPortalKey[] = [
  'ratios',
  'slopes',
  'heat',
  'plants',
  'levers',
  'sparks',
] as const

export const edumonValleyPortalId = (key: SunleafValleyPortalKey): string =>
  `edumon.portal.valley.${key}`

export interface SunleafValleyPortalSpec {
  readonly key: SunleafValleyPortalKey
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly phenomenon: string
  readonly observables: readonly string[]
  readonly validRegime: string
  readonly companionIds: readonly CompanionId[]
  readonly invariantIds: readonly string[]
  readonly primaryInvariantId: string
  readonly feynmanTreeId: string
  readonly recommendedCrossLens: DomainLens
  readonly recommendedIsomorphismId: string
  readonly bannedJargonTokens: readonly string[]
  readonly teachBackPrompt: string
}

export const SUNLEAF_VALLEY_PORTAL_SPECS: Readonly<
  Record<SunleafValleyPortalKey, SunleafValleyPortalSpec>
> = {
  ratios: {
    key: 'ratios',
    id: edumonValleyPortalId('ratios'),
    title: 'Sunleaf Valley Portal: Ratios & Conserved Mixtures',
    summary:
      'Water balance, reactant mixing, and two-partner synthesis ratios show how pooled quantities conserve total mass and stay bounded between parent ratios.',
    phenomenon: 'Pooling water, air, and reactants across valley ponds, clouds, and Origins pairs',
    observables: ['reactant ratio', 'liquid-vapor mass sum', 'mixture concentration'],
    validRegime: 'Closed control volumes conserving mass and stoichiometry without unmeasured leaks',
    companionIds: ['dew', 'pip'],
    invariantIds: [
      EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
      EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    ],
    primaryInvariantId: EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
    feynmanTreeId: 'fp.nernst-membrane-equilibrium',
    recommendedCrossLens: 'life-sciences-physiology',
    recommendedIsomorphismId: 'iso.natsci.eutectic-lever-to-steelyard',
    bannedJargonTokens: ['osmosis', 'equilibrium'],
    teachBackPrompt:
      'Explain to Rillip in plain words how two mixtures or opposing ion flows settle at a balanced ratio without disappearing.',
  },
  slopes: {
    key: 'slopes',
    id: edumonValleyPortalId('slopes'),
    title: 'Sunleaf Valley Portal: Slopes, Drift & Steepness Ratios',
    summary:
      'Comparing steep stone runoff against absorbent soil and balancing altitude vs speed clock drift introduces directional slopes, conditioning, and step-size limits.',
    phenomenon: 'Rain runoff on steep vs porous slopes and net GPS clock drift (+45 - 7 = +38 us/day)',
    observables: ['slope steepness', 'runoff vs infiltration split', 'net clock drift per day'],
    validRegime: 'Linearized local slope response and weak-field drift superposition',
    companionIds: ['luna', 'dew'],
    invariantIds: [
      EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
    ],
    primaryInvariantId: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
    feynmanTreeId: 'fp.muon-spectral-preconditioning',
    recommendedCrossLens: 'computational-ml',
    recommendedIsomorphismId: 'edumon.iso.gps-clock-drift-superposition',
    bannedJargonTokens: ['conditioning', 'preconditioning', 'momentum'],
    teachBackPrompt:
      'Explain to Horolune in plain words why different steepness along two directions causes bouncing steps unless the coordinates are rescaled.',
  },
  heat: {
    key: 'heat',
    id: edumonValleyPortalId('heat'),
    title: 'Sunleaf Valley Portal: Heat Flow & Thermal Exchange',
    summary:
      'Soup spoons, rising warm air, and sunlight across vacuum separate conduction, convection, and radiation as temperature differences drive heat flux.',
    phenomenon: 'Hot metal vs wood spoons, warm buoyant plumes, and radiative warming in vacuum',
    observables: ['temperature gap', 'warming speed', 'flow direction'],
    validRegime: 'Macroscopic thermal transport with explicit medium and boundary conditions',
    companionIds: ['ember'],
    invariantIds: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
    primaryInvariantId: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    feynmanTreeId: 'fp.counterflow-heat-exchanger',
    recommendedCrossLens: 'industrial-physical-engineering',
    recommendedIsomorphismId: 'iso.natsci.counterflow-heat-to-renal-vascular',
    bannedJargonTokens: ['entropy', 'equilibrium'],
    teachBackPrompt:
      'Explain to Kindlit in plain words why running hot and cold streams in opposite directions beats co-current mixing past the 50% ceiling.',
  },
  plants: {
    key: 'plants',
    id: edumonValleyPortalId('plants'),
    title: 'Sunleaf Valley Portal: Plants, Fair Tests & Bottlenecks',
    summary:
      'Leaf Kitchen photosynthesis, Garden Fair Tests, and Sugar Slows Down show single-variable causal isolation and scarce-ingredient rate saturation.',
    phenomenon: 'Matched twin seedlings under varying light, water, and CO2 supply',
    observables: ['sugar production rate', 'held-constant controls', 'limiting ingredient plateau'],
    validRegime: 'Controlled single-factor intervention and multi-input saturation kinetics',
    companionIds: ['pip'],
    invariantIds: [
      EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
    ],
    primaryInvariantId: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    feynmanTreeId: 'fp.ibn-sahl-anaclastic-optics',
    recommendedCrossLens: 'historical-science',
    recommendedIsomorphismId: 'iso.natsci.abcd-optics-to-symplectic-oscillator',
    bannedJargonTokens: ['catalysis', 'equilibrium'],
    teachBackPrompt:
      'Explain to Spriglet in plain words why changing only one input at a time exposes the true bottleneck when brighter light stops making more sugar.',
  },
  levers: {
    key: 'levers',
    id: edumonValleyPortalId('levers'),
    title: 'Sunleaf Valley Portal: Levers, Pressure & Material Balance',
    summary:
      'Harvest Lift fulcrums, solid-state marble compression, and pure iron melting reveal torque balance, stress concentration, and phase-boundary limits.',
    phenomenon: 'Balancing lever arms, compressing limestone below melting, and heating iron above 1,538 C',
    observables: ['fulcrum arm ratio', 'applied load', 'solid vs melt boundary'],
    validRegime: 'Static force-moment equilibrium and stated temperature/pressure regimes',
    companionIds: ['stone'],
    invariantIds: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
    primaryInvariantId: EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
    feynmanTreeId: 'fp.lame-thick-wall-stress',
    recommendedCrossLens: 'industrial-physical-engineering',
    recommendedIsomorphismId: 'iso.natsci.eutectic-lever-to-steelyard',
    bannedJargonTokens: ['equilibrium', 'duality'],
    teachBackPrompt:
      'Explain to Craggit in plain words why internal bore pressure concentrates hoop stress faster than a thin-wall average predicts.',
  },
  sparks: {
    key: 'sparks',
    id: edumonValleyPortalId('sparks'),
    title: 'Sunleaf Valley Portal: Sparks, Closed Loops & Strategic Cycles',
    summary:
      'Lantern Loop circuits, fixed-current coils, air breakdown sparks, and period-3 battle telegraphs link Kirchhoff conservation to strategic best responses.',
    phenomenon: 'Closed battery-bulb loops, regulated solenoids, dielectric sparks, and enemy turn cycles',
    observables: ['closed loop continuity', 'coil turns at fixed current', 'turn mod 3 intent'],
    validRegime: 'Steady closed-loop circuits below core saturation and deterministic 3-turn intent cycles',
    companionIds: ['volt', 'luna'],
    invariantIds: [
      EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
      EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
    ],
    primaryInvariantId: EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
    feynmanTreeId: 'fp.mixed-nash-indifference',
    recommendedCrossLens: 'strategic-game-theory',
    recommendedIsomorphismId: 'edumon.iso.battle-intent-mod3-cycle',
    bannedJargonTokens: ['nash', 'equilibrium', 'resonance'],
    teachBackPrompt:
      'Explain to Zipfinch in plain words why every branch in a loop or every active move in a mixed tactic must balance out so nobody gains by switching alone.',
  },
}

const COMPANION_PRIMARY_VALLEY_PORTAL: Readonly<Record<CompanionId, SunleafValleyPortalKey>> = {
  pip: 'plants',
  ember: 'heat',
  dew: 'ratios',
  volt: 'sparks',
  stone: 'levers',
  luna: 'slopes',
}

export function edumonParentPortalId(parent: ParentId): string {
  if ((companionIds as readonly string[]).includes(parent)) {
    return edumonCompanionPortalId(parent as CompanionId)
  }
  return edumonBreedingPortalId(parent as ChildId)
}

// ---------------------------------------------------------------------------
// 2. Scientific Metadata Tables (Grounded in src/lessons.ts & docs/science.md)
// ---------------------------------------------------------------------------

const COMPANION_INVARIANT_MAP: Readonly<Record<CompanionId, readonly string[]>> = {
  pip: [
    EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
  ],
  ember: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
  dew: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
  volt: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
  stone: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
  luna: [EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate],
}

const LESSON_META: Readonly<
  Record<
    CompanionId,
    readonly [
      { invariantIds: readonly string[]; assumptions: readonly string[]; validRegime: string },
      { invariantIds: readonly string[]; assumptions: readonly string[]; validRegime: string },
      { invariantIds: readonly string[]; assumptions: readonly string[]; validRegime: string },
    ]
  >
> = {
  pip: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.energyConversionLimitingRate],
      assumptions: ['both plants receive equal air and water', 'photosynthesis requires light energy'],
      validRegime: 'Non-saturated light-limited photosynthesis with adequate water and CO2',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.controlledExperimentIsolation],
      assumptions: ['matching twin plants', 'hold water and all other inputs constant while varying only light'],
      validRegime: 'Controlled single-factor intervention with no unmeasured confounders',
    },
    {
      invariantIds: [
        EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
        EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      ],
      assumptions: ['water is sufficient', 'brighter light has reached plateau', 'adding CO2 increases rate'],
      validRegime: 'Multi-input Michaelis/Blackman limiting-factor saturation regime',
    },
  ],
  ember: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
      assumptions: ['both spoons immersed in same hot soup', 'direct solid thermal contact'],
      validRegime: 'Fourier heat conduction comparing high-k metal vs low-k wood',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
      assumptions: ['gravity present so density difference drives buoyancy', 'fluid free to circulate'],
      validRegime: 'Natural thermal convection in a gravitational field',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
      assumptions: ['vacuum gap with negligible matter', 'absorbing black surface exposed to sunlight'],
      validRegime: 'Electromagnetic radiative heat transfer across vacuum',
    },
  ],
  dew: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
      assumptions: ['non-porous dry stone prevents soaking', 'no liquid spilled'],
      validRegime: 'Liquid-to-vapor evaporation conserving total H2O mass',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
      assumptions: ['sealed jar retains damp air', 'chilled lid drops adjacent air below dew point'],
      validRegime: 'Vapor-to-liquid condensation on a sub-dew-point surface',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
      assumptions: ['equal rainfall intensity on both slopes', 'deep dry soil porous vs smooth stone impermeable'],
      validRegime: 'Surface water balance partitioning rain into infiltration plus runoff',
    },
  ],
  volt: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
      assumptions: ['single series loop with battery, switch, and bulb', 'DC steady circuit'],
      validRegime: 'Kirchhoff current conservation requiring a closed conducting path',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
      assumptions: ['current flowing through coil', 'soft iron core enhances magnetic field', 'ferromagnetic steel clips'],
      validRegime: 'Ampere electromagnet attracting ferromagnetic materials only',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
      assumptions: ['identical iron bars', 'same spatial coil length', 'current explicitly held fixed across both coils'],
      validRegime: 'Fixed-current solenoid scaling B = mu_0 * n * I below core saturation',
    },
  ],
  stone: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
      assumptions: ['molten rock (lava) cools below solidification temperature'],
      validRegime: 'Liquid-to-solid crystallization forming igneous rock',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
      assumptions: ['loose sand sediment buried under overburden layers', 'compaction and mineral cementation'],
      validRegime: 'Low-temperature diagenesis forming sedimentary sandstone',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
      assumptions: ['solid limestone protolith', 'elevated heat and pressure strictly below melting point'],
      validRegime: 'Solid-state metamorphic recrystallization below solidus',
    },
  ],
  luna: [
    {
      invariantIds: [EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate],
      assumptions: ['identical atomic clocks at rest', 'different gravitational potentials near Earth'],
      validRegime: 'Weak-field gravitational redshift / time dilation delta_t / t ~ g * delta_h / c^2',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate],
      assumptions: ['speed effect isolated from altitude change', 'compared from hangar reference frame'],
      validRegime: 'Special-relativistic kinematic time dilation isolated at fixed height',
    },
    {
      invariantIds: [EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate],
      assumptions: ['GPS orbit altitude gain +45 us/day', 'orbital speed loss -7 us/day', 'weak-field linear superposition'],
      validRegime: 'Combined general + special relativistic GPS net drift (+38 us/day)',
    },
  ],
}

const ORIGIN_STARTER_INVARIANTS: Readonly<Record<(typeof starters)[number], readonly string[]>> = {
  gravity: [EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate],
  cloud: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
  em: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
  iron: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
  air: [EDUMON_INVARIANT_IDS.phaseChangeMassConservation],
  fuel: [EDUMON_INVARIANT_IDS.energyConversionLimitingRate],
  heat: [EDUMON_INVARIANT_IDS.thermalTransportMechanisms],
  rock: [EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation],
}

export interface OriginPhysicalAssumptions {
  readonly invariantIds: readonly string[]
  readonly conditions: readonly string[]
  readonly validRegime: string
  readonly violatedHeuristic: string
  readonly missingInvariant: string
}

export const ORIGIN_PHYSICAL_ASSUMPTIONS: Readonly<Record<DiscoveryId, OriginPhysicalAssumptions>> = {
  star: {
    invariantIds: [
      EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    ],
    conditions: [
      'cold, dense gas cloud region',
      'cloud mass exceeds Jeans stability threshold',
      'inward gravitational pull overcomes outward thermal gas pressure',
    ],
    validRegime: 'Self-gravitating molecular cloud core exceeding Jeans mass',
    violatedHeuristic: 'Any gas cloud in space collapses automatically under gravity regardless of temperature or density',
    missingInvariant: 'Force/pressure balance (Jeans instability criterion: gravitational binding must exceed thermal pressure support)',
  },
  magnet: {
    invariantIds: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
    conditions: [
      'iron bar is cool (below Curie temperature)',
      'strong external magnetic field applied',
      'ferromagnetic domains align along field direction (temporary for soft iron)',
    ],
    validRegime: 'Ferromagnetic domain alignment below Curie temperature in an external magnetic field',
    violatedHeuristic: 'Visible light or darkness can align magnetic domains inside iron',
    missingInvariant: 'Magnetic dipole torque requires a magnetic field B, not optical illumination',
  },
  spark: {
    invariantIds: [EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling],
    conditions: [
      'insulating air gap between conductors',
      'electric field exceeds air dielectric breakdown threshold (~3 MV/m at 1 atm)',
      'accelerated free electrons ionize air molecules in an avalanche discharge',
    ],
    validRegime: 'Gas dielectric breakdown above critical electric field strength',
    violatedHeuristic: 'Air either always conducts or can be broken down by airflow or a weak static magnet',
    missingInvariant: 'Electric field threshold for impact ionization (Paschen / dielectric breakdown law)',
  },
  fire: {
    invariantIds: [
      EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    ],
    conditions: [
      'dry combustible fuel present',
      'oxidizer (oxygen) present',
      'ignition heat supplied (e.g., from spark) exceeding activation energy (fire triangle)',
    ],
    validRegime: 'Exothermic combustion requiring all three sides of the fire triangle (fuel, oxygen, heat)',
    violatedHeuristic: 'Heat alone without oxygen, or oxygen without sufficient ignition energy, starts combustion',
    missingInvariant: 'Stoichiometric reactant plus activation-energy threshold (conjunctive fire triangle)',
  },
  melt: {
    invariantIds: [
      EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
      EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    ],
    conditions: [
      'pure iron sample at normal pressure (1 atm)',
      'inert gas atmosphere keeps oxygen away to prevent oxidation',
      'temperature exceeds pure iron melting point (~1,538 C)',
    ],
    validRegime: 'Isobaric solid-to-liquid phase transition of pure iron in an inert atmosphere above 1,538 C',
    violatedHeuristic: 'Red-hot glowing iron at 800 C is already molten, or melting changes iron into a different element',
    missingInvariant: 'Thermal radiation glow occurs below melting point; phase change preserves chemical identity at fixed pressure melting threshold',
  },
  magma: {
    invariantIds: [
      EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
      EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    ],
    conditions: [
      'buried multi-mineral rock heated at constant pressure',
      'temperature crosses solidus of lower-melting mineral phases',
      'partial melting creates magma (molten rock + crystals + dissolved gas) before full liquefaction',
    ],
    validRegime: 'Isobaric partial melting of buried multi-mineral rock above solidus',
    violatedHeuristic: 'Cracking solid rock creates magma, or all minerals must fully melt at a single temperature',
    missingInvariant: 'Multi-component rock melts over a solidus-liquidus interval; brittle fracture remains solid',
  },
}

const BREEDING_INVARIANTS: Readonly<Record<ChildId, readonly string[]>> = {
  sunpetal: [
    EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
  ],
  bloom: [
    EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
  ],
  lava: [
    EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
  ],
  pulse: [
    EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
    EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
  ],
  grove: [
    EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
  ],
}

const FIELDWORK_INVARIANTS: Readonly<Record<string, readonly string[]>> = {
  nursery: [
    EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
    EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
  ],
  mist: [
    EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
    EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
  ],
  lift: [
    EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
    EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
  ],
  ridge: [
    EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
    EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
  ],
  rain: [
    EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
    EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
  ],
  beacon: [
    EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
    EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
    EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
  ],
}

const SIGNATURE_BATTLE_SCENARIO: Readonly<
  Record<
    CompanionId,
    {
      readonly prompt: string
      readonly choices: readonly [string, string, string]
      readonly answer: number
      readonly validSubRegime: string
      readonly repairedRule: string
      readonly missingInvariant: string
    }
  >
> = {
  pip: {
    prompt: 'Spriglet is missing 6 HP before an incoming Strike. Which move restores stored-sugar HP while attacking?',
    choices: ['Tail Sweep (basic hit)', 'Sun Sip (leaves 1 HP)', 'Sugar Rush (heals 6 HP)'],
    answer: 2,
    validSubRegime: 'When companion HP is below max HP and survival matters more than catch precision',
    repairedRule: 'Use Sugar Rush when damaged to recover up to 6 HP; switch to shield or precision hit at full HP.',
    missingInvariant: 'State-dependent utility: healing yields zero marginal value at full HP',
  },
  ember: {
    prompt: 'A wild Shardle enters battle at full HP. When does Solar Flare deal its +12 bonus damage?',
    choices: ['On turn 1 while the foe is at full HP', 'Only when the foe has 1 HP left', 'Only during a Big hit'],
    answer: 0,
    validSubRegime: 'Opening strike against an undamaged opponent (foe.hp === maxHp)',
    repairedRule: 'Open with Solar Flare at full foe HP for +12 burst damage; use regular or guard moves afterward.',
    missingInvariant: 'Boundary condition check on foe health state (hp == maxHp)',
  },
  dew: {
    prompt: 'An ally on the bench has 0 HP. Which Rillip move restores up to 4 HP to sidelined teammates?',
    choices: ['Vapor Veil', 'Flash Flood', 'Cloud Cover'],
    answer: 1,
    validSubRegime: 'Multi-partner team recovery when sidelined allies need HP restoration',
    repairedRule: 'Use Flash Flood to revive or heal sidelined allies by 4 HP while Rillip absorbs the incoming turn.',
    missingInvariant: 'Resource allocation across team state rather than active-only state',
  },
  volt: {
    prompt: 'Zipfinch stays in battle across turns 1, 2, and 3. How does Coil Surge bonus damage scale?',
    choices: ['+0 on turn 1, +6 on turn 2, +12 from turn 3 onward', 'Always +12 on turn 1', 'Drops to 0 after turn 2'],
    answer: 0,
    validSubRegime: 'Multi-turn charge accumulation capped at 2 charge steps (+12)',
    repairedRule: 'Charge Coil Surge across turns (`min(2, turn - 1) * 6`) to peak at +12 from turn 3 onward.',
    missingInvariant: 'Bounded state accumulation (clamped ramp function)',
  },
  stone: {
    prompt: 'The enemy intent banner reads "Big hit" on turn 2. When does Marble Crush trigger its +12 pressure bonus?',
    choices: ['Only on Light tap (turn 3)', 'On Big hit (turn % 3 === 2)', 'On every turn equally'],
    answer: 1,
    validSubRegime: 'High-pressure incoming turn (turn % 3 === 2) matching metamorphic pressure cue',
    repairedRule: 'Time Marble Crush with telegraphed Big hit turns (`turn % 3 === 2`) for +12 damage.',
    missingInvariant: 'Periodic phase alignment with observable opponent intent cycle',
  },
  luna: {
    prompt: 'The enemy telegraphs a Big hit on turn 2. What happens when Horolune uses Orbit Shift?',
    choices: ['Takes full Big hit damage', 'Dodges the Big hit and advances the enemy cycle to Light tap', 'Ends the battle immediately'],
    answer: 1,
    validSubRegime: 'Telegraphed Big hit turns (`turn % 3 === 2`) where dodging avoids maximum incoming damage',
    repairedRule: 'Use Orbit Shift on Big hit turns to negate damage and step the turn counter cleanly past the spike.',
    missingInvariant: 'Lookahead best-response over deterministic period-3 telegraph cycle',
  },
}

// ---------------------------------------------------------------------------
// 3. Helper: Build Structured Edumon Probe + Law 2b Steelman Diagnosis
// ---------------------------------------------------------------------------

function makeChoiceSteelman(
  ruleSummary: string,
  minimalInput: unknown,
  naivePrediction: unknown,
  actualOutcome: unknown,
  validSubRegime: string,
  repairedScopedRule: string,
  missingInvariant: string,
  recommendedBridgeNodeIds: readonly string[],
  obstructionId?: string,
): SteelmanDiagnosis {
  return {
    classification: 'regime_boundary_violation',
    learnerRuleSummary: ruleSummary,
    counterexampleWitness: {
      description: `Choice '${String(naivePrediction)}' fails under stated physical conditions; expected '${String(actualOutcome)}'.`,
      minimalInput,
      naivePrediction,
      actualOutcome,
    },
    validSubRegime,
    repairedScopedRule,
    missingInvariant,
    transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
    winningTransformFamily: 'T7_ORDER_DOMAIN_RESIDUAL',
    recommendedBridgeNodeIds,
    ...(obstructionId ? { obstructionId } : {}),
  }
}

function createMultipleChoiceProbe(params: {
  id: string
  title: string
  prompt: string
  choices: readonly string[]
  answer: number
  why: string
  targetNodeIds: readonly string[]
  complexityTier: 1 | 2 | 3
  validRegime: string
  missingInvariant: string
  obstructionIds?: readonly string[]
  sourceRef: string
  tags: readonly string[]
}): ProbeSpec<number, number> {
  const mustFailControls = params.choices
    .map((_, idx) => idx)
    .filter((idx) => idx !== params.answer)

  return {
    id: params.id,
    title: params.title,
    prompt: params.prompt,
    oracleClass: 'exact',
    targetNodeIds: params.targetNodeIds,
    lens: 'edumon-world',
    complexityTier: params.complexityTier,
    expectedRegime: params.validRegime,
    mustFailControls,
    ...(params.obstructionIds ? { obstructionIds: params.obstructionIds } : {}),
    sampleInput: params.answer,
    expectedCertificate: params.answer,
    source: { system: 'edumon-mvp', ref: params.sourceRef },
    tags: params.tags,
    evaluate: (choiceIndex: number): ProbeEvaluationResult => {
      const validChoice =
        Number.isInteger(choiceIndex) && choiceIndex >= 0 && choiceIndex < params.choices.length
      if (!validChoice) {
        return {
          probeId: params.id,
          oracleClass: 'exact',
          passed: false,
          verdict: 'FALSIFIED',
          score: 0,
          lens: 'edumon-world',
          exactResidualZero: false,
          negativeControlsRejected: true,
          diagnosis: {
            classification: 'slip_or_syntax',
            learnerRuleSummary: `Out-of-range choice index (${String(choiceIndex)})`,
            counterexampleWitness: {
              description: `Choice index must be an integer in 0..${params.choices.length - 1}.`,
              minimalInput: { choiceIndex },
              naivePrediction: choiceIndex,
              actualOutcome: params.answer,
            },
            validSubRegime: `Integer index in [0, ${params.choices.length - 1}]`,
            repairedScopedRule: `Select a valid prediction option (0..${params.choices.length - 1}).`,
            missingInvariant: 'Valid discrete choice domain',
            transformFamiliesSearched: [...LAW2B_TRANSFORM_FAMILIES],
            recommendedBridgeNodeIds: params.targetNodeIds,
          },
          explanation: `Invalid choice index ${String(choiceIndex)}; choose an option in 0..${params.choices.length - 1}.`,
        }
      }

      const passed = choiceIndex === params.answer
      if (passed) {
        return {
          probeId: params.id,
          oracleClass: 'exact',
          passed: true,
          verdict: 'VERIFIED',
          score: 1,
          lens: 'edumon-world',
          exactResidualZero: true,
          negativeControlsRejected: true,
          explanation: params.why,
        }
      }

      return {
        probeId: params.id,
        oracleClass: 'exact',
        passed: false,
        verdict: 'FALSIFIED',
        score: 0,
        lens: 'edumon-world',
        exactResidualZero: false,
        negativeControlsRejected: true,
        diagnosis: makeChoiceSteelman(
          `Predicted "${params.choices[choiceIndex]}" instead of "${params.choices[params.answer]}"`,
          { prompt: params.prompt, submittedChoiceIndex: choiceIndex },
          params.choices[choiceIndex],
          params.choices[params.answer],
          params.validRegime,
          params.why,
          params.missingInvariant,
          params.targetNodeIds,
          params.obstructionIds?.[0],
        ),
        explanation: `Incorrect prediction ("${params.choices[choiceIndex]}"). ${params.why}`,
      }
    },
  }
}

// ---------------------------------------------------------------------------
// 4. Build Standalone Valid Edumon GraphBundle
// ---------------------------------------------------------------------------

function buildEdumonInvariants(): InvariantNode[] {
  const baseDecay = { disuse: { decayClass: 'D' as const, halfLifeDays: 180, retentionFloor: 0.5 } }
  return [
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      title: 'Energy Conversion & Limiting-Ingredient Rate Law',
      summary: 'A synthesis rate grows with driving input only until another required ingredient becomes the bottleneck.',
      structuralStatement: 'rate = min_i f_i(resource_i), bounded above by the scarce reactant or energy flux',
      operatorSignature: 'MinRate / Saturation',
      complexityTier: 1,
      spineIds: ['natsci-life-physiology', 'balance-flow-spectral-ml'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'docs/science.md#botany' },
      tags: ['edumon', 'botany', 'rate-limiting'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      title: 'Single-Variable Isolation & Fair Comparison',
      summary: 'Causal attribution requires holding confounders fixed while varying one factor between matched trials.',
      structuralStatement: 'Delta Y = f(x_1, z) - f(x_0, z) isolates x only when nuisance vector z is held identical',
      operatorSignature: 'Do(x | z=const)',
      complexityTier: 1,
      spineIds: ['information-calibration-coding', 'constraints-duality-matching-pruning'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#pip[1]' },
      tags: ['edumon', 'fair-test', 'experimental-design'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      title: 'Thermal Energy Transport Modes (Conduction, Convection, Radiation)',
      summary: 'Heat flows down temperature gradients through solid contact, buoyant fluid motion, or radiation across vacuum.',
      structuralStatement: 'q_total = -k grad(T) + rho c_p v T + sigma epsilon (T^4 - T_env^4)',
      operatorSignature: 'HeatFlux(k, v, rad)',
      complexityTier: 1,
      spineIds: ['balance-flow-spectral-ml', 'natsci-chemistry-materials-energy'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#ember' },
      tags: ['edumon', 'heat-transfer', 'thermodynamics'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
      title: 'Phase Transitions & Surface-Subsurface Mass Balance',
      summary: 'Matter changes state between liquid and vapor or partitions into runoff and infiltration without disappearing.',
      structuralStatement: 'm_liquid + m_vapor = const; P_rain = Q_runoff + Q_infiltration + E_evap',
      operatorSignature: 'MassBalance(phase)',
      complexityTier: 1,
      spineIds: ['natsci-chemistry-materials-energy', 'balance-flow-spectral-ml'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#dew' },
      tags: ['edumon', 'water-cycle', 'conservation'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
      title: 'Closed-Loop Charge Flow & Current-Field Scaling',
      summary: 'Steady electric current requires a closed loop; current through a coil generates a magnetic field scaling with turns.',
      structuralStatement: 'div(J) = 0 on closed loop; B = mu_0 * n * I (at fixed current I); E > E_crit => breakdown',
      operatorSignature: 'Kirchhoff / Ampere',
      complexityTier: 1,
      spineIds: ['balance-flow-spectral-ml', 'natsci-optics-mechanics-gravity'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#volt' },
      tags: ['edumon', 'electricity', 'magnetism'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
      title: 'Thermomechanical Material Transformation & Polymer Assembly',
      summary: 'Temperature, pressure, compaction, and covalent linking transform materials across solid, melt, and polymer states.',
      structuralStatement: 'State(T, P, bonds): melt (T > T_m), solid-state metamorphism (T < T_m, high P), polymer (n * M -> M_n)',
      operatorSignature: 'PhaseDiagram(T, P)',
      complexityTier: 2,
      spineIds: ['natsci-chemistry-materials-energy'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#stone' },
      tags: ['edumon', 'rock-cycle', 'materials', 'polymerization'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      title: 'Gravitational & Kinematic Clock Rate Superposition',
      summary: 'Clocks higher in a gravity well tick faster while moving clocks tick slower; net orbital drift adds both terms.',
      structuralStatement: 'Delta t / t = Delta Phi / c^2 - v^2 / (2 c^2) (+45 - 7 = +38 us/day for GPS)',
      operatorSignature: 'RelativisticDrift(Phi, v)',
      complexityTier: 2,
      spineIds: ['natsci-optics-mechanics-gravity', 'waves-tomography-bilinear-rope'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/lessons.ts#luna' },
      tags: ['edumon', 'relativity', 'time-dilation', 'gravity'],
    },
    {
      kind: 'invariant',
      id: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      title: 'Observable Intent Cycling & Dominant Turn Response',
      summary: 'Reading a visible periodic enemy intent cycle lets a player select strictly dominant defensive or bonus moves.',
      structuralStatement: 'a*(s_t, intent_{t mod 3}) = argmax_a E[Delta HP_foe - Delta HP_self | a, intent]',
      operatorSignature: 'BestResponse(turn mod 3)',
      complexityTier: 1,
      spineIds: ['game-theory-strategic-systems', 'constraints-duality-matching-pruning'],
      decay: baseDecay,
      source: { system: 'edumon-mvp', ref: 'src/game.ts#signature' },
      tags: ['edumon', 'battle-strategy', 'game-theory'],
    },
  ]
}

function buildEdumonIsomorphisms(): {
  isomorphisms: ExecutableIsomorphism[]
  edges: IsomorphismEdge[]
} {
  type GpsDriftState = { gravUsPerDay: bigint; speedUsPerDay: bigint; accumulatedUs: bigint }
  type BalanceState = { creditPerStep: bigint; debitPerStep: bigint; balance: bigint }

  const gpsIso: ExecutableIsomorphism<GpsDriftState, BalanceState> = {
    id: 'edumon.iso.gps-clock-drift-superposition',
    title: 'GPS Relativistic Clock Drift Superposition <-> Net Stock-Flow Ledger Step',
    invariantId: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
    sourceNodeId: edumonLessonPortalId('luna', 2),
    targetNodeId: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
    sourceLens: 'edumon-world',
    targetLens: 'fundamental-physics-gravity',
    sourceStateDescription: 'Exact integer microsecond/day gravitational gain, speed loss, and accumulated GPS clock lead',
    targetStateDescription: 'Exact additive net-flux accumulator (creditPerStep - debitPerStep)',
    validRegime: 'Weak-field low-velocity linear superposition (|Phi|/c^2 << 1, v^2/c^2 << 1)',
    oracleClass: 'exact',
    mapForward: (s) => ({
      creditPerStep: s.gravUsPerDay,
      debitPerStep: s.speedUsPerDay,
      balance: s.accumulatedUs,
    }),
    mapInverse: (b) => ({
      gravUsPerDay: b.creditPerStep,
      speedUsPerDay: b.debitPerStep,
      accumulatedUs: b.balance,
    }),
    phiA: (s) => ({
      ...s,
      accumulatedUs: s.accumulatedUs + s.gravUsPerDay - s.speedUsPerDay,
    }),
    phiB: (b) => ({
      ...b,
      balance: b.balance + b.creditPerStep - b.debitPerStep,
    }),
    equalsB: (x, y) =>
      x.creditPerStep === y.creditPerStep &&
      x.debitPerStep === y.debitPerStep &&
      x.balance === y.balance,
    equalsA: (x, y) =>
      x.gravUsPerDay === y.gravUsPerDay &&
      x.speedUsPerDay === y.speedUsPerDay &&
      x.accumulatedUs === y.accumulatedUs,
    testStates: [
      { gravUsPerDay: 45n, speedUsPerDay: 7n, accumulatedUs: 0n },
      { gravUsPerDay: 45n, speedUsPerDay: 7n, accumulatedUs: 38n },
      { gravUsPerDay: 12n, speedUsPerDay: 5n, accumulatedUs: 100n },
    ],
    breakdownWitness: {
      description: 'At strong gravity / relativistic speed, nonlinear Schwarzschild cross-term breaks linear addition',
      violatedAssumption: 'Weak-field low-velocity linearization (|Phi|/c^2 << 1 and v/c << 1)',
      stateA: { gravUsPerDay: 450_000n, speedUsPerDay: 300_000n, accumulatedUs: 0n },
      brokenPhiA: (s) => ({
        ...s,
        // Nonlinear cross-term coupling between deep potential and high velocity
        accumulatedUs: s.accumulatedUs + s.gravUsPerDay - s.speedUsPerDay - 17_500n,
      }),
    },
  }

  type BattleIntentState = { turn: number }
  type Mod3State = { residue: number }

  const intentIso: ExecutableIsomorphism<BattleIntentState, Mod3State> = {
    id: 'edumon.iso.battle-intent-mod3-cycle',
    title: 'Edumon Enemy Intent Cycle (Strike / Big hit / Light tap) <-> Z/3Z Modular Clock',
    invariantId: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
    sourceNodeId: edumonCompanionPortalId('luna'),
    targetNodeId: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
    sourceLens: 'edumon-world',
    targetLens: 'strategic-game-theory',
    sourceStateDescription: '1-indexed battle turn number indexing [Strike, Big hit, Light tap]',
    targetStateDescription: 'Canonical residue in Z/3Z ({0, 1, 2})',
    validRegime: 'Deterministic enemy intent schedule advancing +1 turn per round',
    oracleClass: 'exact',
    mapForward: (s) => ({ residue: (((s.turn - 1) % 3) + 3) % 3 }),
    phiA: (s) => ({ turn: s.turn + 1 }),
    phiB: (m) => ({ residue: (m.residue + 1) % 3 }),
    equalsB: (x, y) => x.residue === y.residue,
    testStates: [{ turn: 1 }, { turn: 2 }, { turn: 3 }, { turn: 7 }],
    breakdownWitness: {
      description: 'An unpredictable enemy that jumps two phases breaks the Z/3Z +1 shift homomorphism',
      violatedAssumption: 'Deterministic unit-step periodic intent schedule',
      stateA: { turn: 2 },
      brokenPhiA: (s) => ({ turn: s.turn + 2 }),
    },
  }

  const edges: IsomorphismEdge[] = [
    {
      id: 'edumon.edge.iso.gps-clock-drift',
      edgeType: 'isomorphism',
      from: edumonLessonPortalId('luna', 2),
      to: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      isomorphismId: gpsIso.id,
      bidirectional: true,
      validRegime: gpsIso.validRegime,
      rationale: 'GPS height gain (+45 us/day) and speed loss (-7 us/day) combine by exact weak-field linear superposition.',
    },
    {
      id: 'edumon.edge.iso.battle-intent-mod3',
      edgeType: 'isomorphism',
      from: edumonCompanionPortalId('luna'),
      to: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      isomorphismId: intentIso.id,
      bidirectional: true,
      validRegime: intentIso.validRegime,
      rationale: 'Enemy intent cycle in Edumon battles is isomorphic to modular clock stepping in Z/3Z.',
    },
  ]

  return { isomorphisms: [gpsIso, intentIso], edges }
}

function buildEdumonBoundaryObstructions(): BoundaryObstructionEdge[] {
  return [
    {
      id: 'edumon.edge.obs.limiting-factor-saturation',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('pip', 0),
      to: edumonLessonPortalId('pip', 2),
      obstruction: {
        id: 'edumon.obs.limiting-factor-saturation',
        title: 'Light-Rate Plateau When CO2 Limits Photosynthesis',
        summary: 'Increasing lamp brightness stops raising sugar production once carbon dioxide becomes the scarce ingredient.',
        regimeBoundary: 'Light intensity above CO2-limited saturation knee',
        violatedInvariant: 'Naive linear scaling ("more light always makes proportionally more sugar")',
        validSubRegime: 'Low-to-moderate light intensity when water and CO2 are in excess',
        counterexampleWitness: {
          description: 'Brighter lamps yield zero extra sugar rate until CO2 concentration is raised.',
          minimalInput: { lightLevel: 'high', water: 'sufficient', co2: 'scarce' },
          naivePrediction: 'Higher light further increases sugar rate',
          actualOutcome: 'Rate stays flat until CO2 is added',
          failureMeasure: 'marginal_rate_wrt_light == 0',
        },
        resolvingNodeId: edumonLessonPortalId('pip', 2),
      },
      rationale: 'Forces progression from single-factor cause (Leaf Kitchen) to multi-factor saturation (Sugar Slows Down).',
    },
    {
      id: 'edumon.edge.obs.confounded-fair-test',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('pip', 0),
      to: edumonLessonPortalId('pip', 1),
      obstruction: {
        id: 'edumon.obs.confounded-fair-test',
        title: 'Confounded Multi-Variable Change Breaks Causal Attribution',
        summary: 'Changing both water and light at the same time prevents attributing sugar changes to light.',
        regimeBoundary: 'More than one uncontrolled input varied across compared trials',
        violatedInvariant: 'Single-variable causal identifiability',
        validSubRegime: 'Matched twin trials differing in exactly one controlled variable',
        counterexampleWitness: {
          description: 'Plant A gets sun + dry soil while Plant B gets shade + wet soil; outcome cannot isolate light.',
          minimalInput: { trialA: { light: 'sun', water: 'low' }, trialB: { light: 'dark', water: 'high' } },
          naivePrediction: 'Difference measures light effect',
          actualOutcome: 'Light and water effects are confounded',
        },
        resolvingNodeId: edumonLessonPortalId('pip', 1),
      },
      rationale: 'Establishes why fair tests isolate one control variable at a time.',
    },
    {
      id: 'edumon.edge.obs.vacuum-no-medium-heat',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('ember', 0),
      to: edumonLessonPortalId('ember', 2),
      obstruction: {
        id: 'edumon.obs.vacuum-no-medium-heat',
        title: 'Conduction & Convection Fail Across Empty Space',
        summary: 'Rules requiring touching solids or moving air fail for sunlight warming an object across space.',
        regimeBoundary: 'Near-vacuum gap with negligible matter density',
        violatedInvariant: 'Matter-mediated heat transport assumption',
        validSubRegime: 'Touching solids (conduction) or fluid media in gravity (convection)',
        counterexampleWitness: {
          description: 'Black tile in vacuum still heats up under sunlight despite zero touching solids or air.',
          minimalInput: { medium: 'vacuum', lightExposure: true },
          naivePrediction: 'Zero heat transfer without air or solid contact',
          actualOutcome: 'Tile warms by electromagnetic radiation',
        },
        resolvingNodeId: edumonLessonPortalId('ember', 2),
      },
      rationale: 'Marks the boundary separating conduction/convection from radiative transfer.',
    },
    {
      id: 'edumon.edge.obs.solenoid-fixed-current',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('volt', 1),
      to: edumonLessonPortalId('volt', 2),
      obstruction: {
        id: 'edumon.obs.solenoid-fixed-current',
        title: 'Wire Resistance Confounds Solenoid Turn Count Unless Current Is Fixed',
        summary: 'Adding turns strengthens an electromagnet proportionally only when current per turn is held constant.',
        regimeBoundary: 'Fixed-voltage battery with non-negligible coil wire resistance',
        violatedInvariant: 'Unqualified "more wire always gives a proportionally stronger magnet"',
        validSubRegime: 'Identical iron core, fixed coil length, and explicitly held constant current I',
        counterexampleWitness: {
          description: 'Doubling thin wire length at fixed battery voltage doubles resistance, halving current I so n*I stays flat.',
          minimalInput: { turnsMultiplier: 2, voltageFixed: true, wireResistanceDominant: true },
          naivePrediction: 'Magnetic pull doubles automatically',
          actualOutcome: 'Current drops unless regulated; B = mu_0 * n * I stays unchanged',
        },
        resolvingNodeId: edumonLessonPortalId('volt', 2),
      },
      rationale: 'Matches docs/science.md explicit fixed-current comparison requirement in Coil Contest.',
    },
    {
      id: 'edumon.edge.obs.metamorphism-below-melting',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('stone', 0),
      to: edumonLessonPortalId('stone', 2),
      obstruction: {
        id: 'edumon.obs.metamorphism-below-melting',
        title: 'Melting Destroys Solid-State Metamorphic Pathway',
        summary: 'Heating limestone past its melting point produces magma/igneous rock rather than metamorphic marble.',
        regimeBoundary: 'Temperature crossing solidus (melting threshold)',
        violatedInvariant: 'Solid-state recrystallization boundary (T < T_solidus)',
        validSubRegime: 'Elevated heat and pressure keeping limestone completely solid',
        counterexampleWitness: {
          description: 'Melting rock completely and cooling it yields igneous rock, not marble.',
          minimalInput: { protolith: 'limestone', melted: true },
          naivePrediction: 'Marble forms from melted and cooled limestone',
          actualOutcome: 'Cooled melt forms igneous rock; marble requires solid-state heat and pressure',
        },
        resolvingNodeId: edumonLessonPortalId('stone', 2),
      },
      rationale: 'Distinguishes igneous crystallization from solid-state metamorphism.',
    },
    {
      id: 'edumon.edge.obs.gps-single-effect-clock',
      edgeType: 'boundary_obstruction',
      from: edumonLessonPortalId('luna', 0),
      to: edumonLessonPortalId('luna', 2),
      obstruction: {
        id: 'edumon.obs.gps-single-effect-clock',
        title: 'Single-Effect Relativity Mispredicts GPS Satellite Drift',
        summary: 'Counting only altitude gain (+45 us/day) or adding instead of subtracting speed loss (-7 us/day) corrupts GPS timing.',
        regimeBoundary: 'Orbiting satellite experiencing both higher gravitational potential and high orbital speed',
        violatedInvariant: 'Combined net drift = +45 - 7 = +38 us/day',
        validSubRegime: 'Stationary clocks at different altitudes (height alone) or level-track motion (speed alone)',
        counterexampleWitness: {
          description: 'Ignoring -7 us/day speed slowdown predicts +45 us/day (or adding predicts +52 us/day) instead of +38 us/day.',
          minimalInput: { gravGainUsPerDay: 45, speedLossUsPerDay: 7 },
          naivePrediction: 52,
          actualOutcome: 38,
          failureMeasure: '14 us/day clock error (~4.2 km/day range error)',
        },
        resolvingNodeId: edumonLessonPortalId('luna', 2),
      },
      rationale: 'Forces combining gravitational and kinematic time dilation in Satellite Drift.',
    },
    {
      id: 'edumon.edge.obs.iron-melting-oxidation-regime',
      edgeType: 'boundary_obstruction',
      from: edumonOriginPortalId('fire'),
      to: edumonOriginPortalId('melt'),
      obstruction: {
        id: 'edumon.obs.iron-melting-oxidation-regime',
        title: 'Red-Hot Glow Below 1,538 C & Air Oxidation Obstruct Pure Iron Melting',
        summary: 'Iron glows red at 800 C while still solid, and heating in open air oxidizes it unless inert gas excludes oxygen.',
        regimeBoundary: 'Temperature < 1,538 C at 1 atm or oxygen present in furnace atmosphere',
        violatedInvariant: 'Isobaric melting point threshold (1,538 C) and non-oxidizing atmosphere',
        validSubRegime: 'Pure iron at 1 atm in inert gas heated strictly above 1,538 C',
        counterexampleWitness: {
          description: 'Pure iron glowing red at 800 C remains solid; only above 1,538 C at 1 atm does it liquefy.',
          minimalInput: { material: 'pure iron', tempC: 800, pressureAtm: 1, atmosphere: 'inert' },
          naivePrediction: 'Liquid molten iron',
          actualOutcome: 'Solid glowing iron (requires > 1,538 C)',
        },
        resolvingNodeId: edumonOriginPortalId('melt'),
      },
      rationale: 'Encodes the exact pressure, temperature, and inert-gas assumptions from src/origin-rules.ts.',
    },
  ]
}

/**
 * Builds the complete, standalone-valid `GraphBundle` representing every entity
 * in the existing Edumon MVP (6 companions, 18 lessons, 6 battle tactics,
 * 8 Origin starters + 6 Origin discoveries, 5 Breeding hatchlings, 3 Fieldwork
 * skills + 6 two-partner Fieldwork projects, 8 subject-free elementary invariants,
 * 17 multi-parent composition HyperEdges, 7 BoundaryObstructions, 2 exact
 * ExecutableIsomorphisms, and 41 runnable Probes).
 */
export function buildEdumonGraphBundle(): GraphBundle {
  const nodes: GraphNode[] = []
  const edges: ConceptEdge[] = []
  const hyperEdges: HyperEdge[] = []
  const activities: ActivitySpec[] = []
  const probes: ProbeSpec[] = []

  // 1. Elementary subject-free invariants anchored in Sunleaf Valley phenomena
  nodes.push(...buildEdumonInvariants())

  // 1b. Six Sunleaf Valley thematic portals (ratios, slopes, heat, plants, levers, sparks)
  for (const key of SUNLEAF_VALLEY_PORTAL_KEYS) {
    const spec = SUNLEAF_VALLEY_PORTAL_SPECS[key]
    nodes.push({
      kind: 'portal',
      id: spec.id,
      title: spec.title,
      summary: spec.summary,
      lens: 'edumon-world',
      complexityTier: 1,
      invariantIds: spec.invariantIds,
      sourceSystem: 'edumon-mvp',
      source: {
        system: 'edumon-mvp',
        ref: `sunleaf-valley:${key}`,
        details: {
          valleyPortalKey: key,
          companionIds: spec.companionIds,
          feynmanTreeId: spec.feynmanTreeId,
        },
      },
      phenomenon: spec.phenomenon,
      observables: spec.observables,
      validRegime: spec.validRegime,
      tags: ['edumon', 'sunleaf-valley', `valley:${key}`],
    })

    for (const invId of spec.invariantIds) {
      edges.push({
        id: `edumon.edge.valley.${key}.to.${invId}`,
        edgeType: 'specialization',
        from: spec.id,
        to: invId,
        constraintAdded: `Formalizes Sunleaf Valley '${key}' experiments into ${invId}.`,
        rationale: `Connects elementary Sunleaf Valley portal '${key}' directly to its underlying invariant.`,
      })
    }
  }

  // Spawn region metadata per companion from src/land.ts
  const regionsByCompanion = new Map<CompanionId, string[]>()
  for (const pt of wild) {
    const loc = region(pt)
    const arr = regionsByCompanion.get(pt.id) ?? []
    if (!arr.includes(loc)) arr.push(loc)
    regionsByCompanion.set(pt.id, arr)
  }

  // 2. Companions, 18 Lessons, and 6 Battle Prediction Activities/Probes
  for (const cid of companionIds) {
    const sp = species[cid]
    const compPortalId = edumonCompanionPortalId(cid)
    const compInvIds = [...COMPANION_INVARIANT_MAP[cid], EDUMON_INVARIANT_IDS.tacticalTurnAnticipation]
    const sampleMon: Mon = { id: cid, level: sp.level, xp: 0, hp: 18 + sp.level * 3, mastery: 3, battles: 1 }
    const habitats = regionsByCompanion.get(cid) ?? ['Sunleaf Meadow']

    const compPortal: DomainPortal = {
      kind: 'portal',
      id: compPortalId,
      title: `${sp.name} -> ${sp.evolution} (${sp.domain})`,
      summary: `${sp.element}-element Sunleaf Valley companion teaching ${sp.domain} through 3 ordered predictions and tactical battle moves.`,
      lens: 'edumon-world',
      complexityTier: cid === 'luna' ? 2 : 1,
      invariantIds: compInvIds,
      sourceSystem: 'edumon-mvp',
      source: {
        system: 'edumon-mvp',
        ref: `src/game.ts#species.${cid}`,
        details: {
          evolution: sp.evolution,
          element: sp.element,
          baseLevel: sp.level,
          evolvedMaxHp: maxHp(sampleMon),
          moves: sp.moves,
          habitats,
        },
      },
      phenomenon: `${sp.domain} predictions and battle tactics with ${sp.name}`,
      observables: [...sp.moves],
      validRegime: cid === 'luna' ? 'Unlocks on Starfall Ridge once team has >= 3 companions' : 'Available in Sunleaf Valley',
      edumonRef: { entityKind: 'companion', companionId: cid },
      probeIds: [edumonBattleProbeId(cid)],
      tags: ['edumon', 'companion', `element:${sp.element.toLowerCase()}`, `companion:${cid}`],
    }
    nodes.push(compPortal)

    // 3 ordered lessons per companion
    const compLessons: Lesson[] = lessons[cid]
    for (let idx = 0; idx < compLessons.length; idx++) {
      const lesson = compLessons[idx]
      const meta = LESSON_META[cid][idx]
      const lessonPortalId = edumonLessonPortalId(cid, idx)
      const lessonActId = edumonLessonActivityId(cid, idx)
      const lessonProbeId = edumonLessonProbeId(cid, idx)
      const tier: 1 | 2 = idx === 2 || cid === 'luna' ? 2 : 1
      const unlockedMove = sp.moves[idx + 1]

      const lessonPortal: DomainPortal = {
        kind: 'portal',
        id: lessonPortalId,
        title: `${sp.name} Lesson ${idx + 1}: ${lesson.title}`,
        summary: lesson.clue,
        lens: 'edumon-world',
        complexityTier: tier,
        invariantIds: meta.invariantIds,
        sourceSystem: 'edumon-mvp',
        source: {
          system: 'edumon-mvp',
          ref: `src/lessons.ts#${cid}[${idx}]`,
          details: { unlockedMove, question: lesson.question },
        },
        phenomenon: lesson.clue,
        observables: [lesson.question, `Unlocks move: ${unlockedMove}`],
        validRegime: meta.validRegime,
        edumonRef: {
          entityKind: 'lesson',
          companionId: cid,
          lessonIndex: idx,
          moveIndex: idx + 1,
          physicalAssumptions: meta.assumptions,
        },
        probeIds: [lessonProbeId],
        tags: ['edumon', 'lesson', `companion:${cid}`, `lesson-index:${idx}`],
      }
      nodes.push(lessonPortal)

      // Prerequisite progression: companion -> lesson 0 -> lesson 1 -> lesson 2
      edges.push({
        id: `edumon.edge.prereq.${cid}.lesson.${idx}`,
        edgeType: 'prerequisite',
        from: idx === 0 ? compPortalId : edumonLessonPortalId(cid, idx - 1),
        to: lessonPortalId,
        requiredMastery: idx === 0 ? 0.1 : 0.4,
        rationale:
          idx === 0
            ? `Meeting ${sp.name} opens its first prediction (${lesson.title}).`
            : `Completing ${compLessons[idx - 1].title} unlocks ${lesson.title} (src/game.ts lessonIndex <= mastery).`,
      })

      const lessonObsIds: string[] = []
      if (cid === 'pip' && idx === 1) lessonObsIds.push('edumon.obs.confounded-fair-test')
      if (cid === 'pip' && idx === 2) lessonObsIds.push('edumon.obs.limiting-factor-saturation')
      if (cid === 'ember' && idx === 2) lessonObsIds.push('edumon.obs.vacuum-no-medium-heat')
      if (cid === 'volt' && idx === 2) lessonObsIds.push('edumon.obs.solenoid-fixed-current')
      if (cid === 'stone' && idx === 2) lessonObsIds.push('edumon.obs.metamorphism-below-melting')
      if (cid === 'luna' && idx === 2) lessonObsIds.push('edumon.obs.gps-single-effect-clock')

      const lessonProbe = createMultipleChoiceProbe({
        id: lessonProbeId,
        title: `Prediction: ${lesson.title}`,
        prompt: `${lesson.clue} ${lesson.question}`,
        choices: lesson.choices,
        answer: lesson.answer,
        why: lesson.why,
        targetNodeIds: [lessonPortalId, ...meta.invariantIds],
        complexityTier: tier,
        validRegime: meta.validRegime,
        missingInvariant: meta.assumptions.join('; '),
        obstructionIds: lessonObsIds.length > 0 ? lessonObsIds : undefined,
        sourceRef: `src/lessons.ts#${cid}[${idx}]`,
        tags: ['edumon', 'lesson-probe', `companion:${cid}`],
      })
      probes.push(lessonProbe)

      const valleyPortalId = edumonValleyPortalId(COMPANION_PRIMARY_VALLEY_PORTAL[cid])
      const evidenceWeights: ActivityNodeEvidence[] = [
        { nodeId: lessonPortalId, weight: 0.45, lens: 'edumon-world', channel: 'study', role: 'primary' },
        { nodeId: compPortalId, weight: 0.15, lens: 'edumon-world', channel: 'study', role: 'secondary' },
        { nodeId: valleyPortalId, weight: 0.15, lens: 'edumon-world', channel: 'study', role: 'secondary' },
        ...meta.invariantIds.map((invId) => ({
          nodeId: invId,
          weight: Number((0.25 / meta.invariantIds.length).toFixed(4)),
          lens: 'edumon-world' as const,
          channel: 'study' as const,
          role: 'primary' as const,
        })),
      ]

      activities.push({
        id: lessonActId,
        title: `Study ${lesson.title} with ${sp.name}`,
        summary: `Make a science prediction with ${sp.name} to unlock ${unlockedMove} (+6 XP).`,
        kind: 'edumon-lesson',
        primaryLens: 'edumon-world',
        complexityTier: tier,
        evidenceChannel: 'study',
        provenanceRequired: false,
        estimatedMinutes: 4,
        prerequisiteNodeIds: idx === 0 ? [compPortalId] : [edumonLessonPortalId(cid, idx - 1)],
        evidenceWeights,
        probeIds: [lessonProbeId],
        source: { system: 'edumon-mvp', ref: `src/lessons.ts#${cid}[${idx}]` },
        edumonRef: {
          entityKind: 'lesson',
          companionId: cid,
          lessonIndex: idx,
          moveIndex: idx + 1,
          physicalAssumptions: meta.assumptions,
        },
        tags: ['edumon', 'lesson', `companion:${cid}`],
      })
    }

    // Battle prediction & move mastery activity + probe for this companion
    const sig = SIGNATURE_BATTLE_SCENARIO[cid]
    const battleProbeId = edumonBattleProbeId(cid)
    const battleActId = edumonBattleActivityId(cid)
    const movePreview = companionMoves(sampleMon)

    probes.push(
      createMultipleChoiceProbe({
        id: battleProbeId,
        title: `Battle Tactics: ${sp.name} (${sp.moves[3]})`,
        prompt: sig.prompt,
        choices: sig.choices,
        answer: sig.answer,
        why: sig.repairedRule,
        targetNodeIds: [compPortalId, EDUMON_INVARIANT_IDS.tacticalTurnAnticipation],
        complexityTier: 2,
        validRegime: sig.validSubRegime,
        missingInvariant: sig.missingInvariant,
        sourceRef: `src/game.ts#signature.${cid}`,
        tags: ['edumon', 'battle-probe', `companion:${cid}`],
      }),
    )

    activities.push({
      id: battleActId,
      title: `Battle Mastery with ${sp.name}`,
      summary: `Apply ${sp.name}'s moves (${movePreview.map((m) => m.name).join(', ')}) against telegraphed enemy intent (+18 XP per participant).`,
      kind: 'edumon-battle',
      primaryLens: 'edumon-world',
      secondaryLenses: ['strategic-game-theory'],
      complexityTier: 2,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 5,
      prerequisiteNodeIds: [compPortalId],
      evidenceWeights: [
        { nodeId: compPortalId, weight: 0.5, lens: 'edumon-world', channel: 'application', role: 'primary' },
        {
          nodeId: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
          weight: 0.3,
          lens: 'edumon-world',
          channel: 'application',
          role: 'primary',
        },
        {
          nodeId: COMPANION_INVARIANT_MAP[cid][0],
          weight: 0.2,
          lens: 'edumon-world',
          channel: 'drill',
          role: 'secondary',
        },
      ],
      probeIds: [battleProbeId],
      source: { system: 'edumon-mvp', ref: `src/game.ts#fight.${cid}` },
      edumonRef: { entityKind: 'move', companionId: cid, moveIndex: 3 },
      tags: ['edumon', 'battle', `companion:${cid}`],
    })
  }

  // 3. Origins Starters (8) & Discoveries (6) with Explicit Pressure/Heat Conditions
  for (const sid of starters) {
    const o = origins[sid]
    nodes.push({
      kind: 'portal',
      id: edumonOriginPortalId(sid),
      title: `Origin Starter: ${o.name} (${o.concept})`,
      summary: `Foundational physical ingredient or interaction (${o.concept}) available immediately in Edumon Origins.`,
      lens: 'edumon-world',
      complexityTier: 1,
      invariantIds: ORIGIN_STARTER_INVARIANTS[sid],
      sourceSystem: 'edumon-mvp',
      source: { system: 'edumon-mvp', ref: `src/origin-rules.ts#origins.${sid}` },
      phenomenon: o.concept,
      observables: [`Starter element: ${o.name} (${o.concept})`],
      edumonRef: { entityKind: 'origin_starter', originId: sid },
      tags: ['edumon', 'origin', 'origin-starter', `origin:${sid}`],
    })
  }

  for (const d of discoveries) {
    const o = origins[d.id]
    const meta = ORIGIN_PHYSICAL_ASSUMPTIONS[d.id]
    const portalId = edumonOriginPortalId(d.id)
    const heId = edumonOriginHyperEdgeId(d.id)
    const actId = edumonOriginActivityId(d.id)
    const probeId = edumonOriginProbeId(d.id)
    const [pA, pB] = d.pair
    const srcA = edumonOriginPortalId(pA)
    const srcB = edumonOriginPortalId(pB)

    nodes.push({
      kind: 'portal',
      id: portalId,
      title: `Origin Discovery: ${o.name} (${o.concept})`,
      summary: `${origins[pA].name} + ${origins[pB].name} -> ${o.name} (${o.concept}). ${d.why}`,
      lens: 'edumon-world',
      complexityTier: 2,
      invariantIds: meta.invariantIds,
      sourceSystem: 'edumon-mvp',
      source: {
        system: 'edumon-mvp',
        ref: `src/origin-rules.ts#discoveries.${d.id}`,
        details: { pair: d.pair, concept: o.concept, conditions: meta.conditions },
      },
      phenomenon: d.question,
      observables: [...meta.conditions],
      validRegime: meta.validRegime,
      edumonRef: {
        entityKind: 'origin_discovery',
        originId: d.id,
        physicalAssumptions: meta.conditions,
      },
      probeIds: [probeId],
      tags: ['edumon', 'origin', 'origin-discovery', `origin:${d.id}`],
    })

    hyperEdges.push({
      id: heId,
      edgeType: 'composition',
      sources: [srcA, srcB],
      target: portalId,
      synthesisCondition: `${origins[pA].concept} + ${origins[pB].concept} => ${o.concept}: ${meta.conditions.join('; ')}`,
      conditions: meta.conditions,
      requiredMasteryBySource: {
        [srcA]: (starters as readonly string[]).includes(pA) ? 0 : 0.4,
        [srcB]: (starters as readonly string[]).includes(pB) ? 0 : 0.4,
      },
      probeId,
      activityId: actId,
      rationale: d.why,
      source: { system: 'edumon-mvp', ref: `src/origin-rules.ts#discoveries.${d.id}` },
      tags: ['edumon', 'origin-composition'],
    })

    probes.push(
      createMultipleChoiceProbe({
        id: probeId,
        title: `Origin Condition: ${o.name} (${o.concept})`,
        prompt: d.question,
        choices: d.choices,
        answer: d.answer,
        why: d.why,
        targetNodeIds: [portalId, ...meta.invariantIds],
        complexityTier: 2,
        validRegime: meta.validRegime,
        missingInvariant: meta.missingInvariant,
        obstructionIds: d.id === 'melt' ? ['edumon.obs.iron-melting-oxidation-regime'] : undefined,
        sourceRef: `src/origin-rules.ts#discoveries.${d.id}`,
        tags: ['edumon', 'origin-probe', `origin:${d.id}`],
      }),
    )

    activities.push({
      id: actId,
      title: `Synthesize ${o.name} (${o.concept})`,
      summary: `Combine ${origins[pA].name} and ${origins[pB].name} by identifying the exact physical conditions.`,
      kind: 'edumon-origin',
      primaryLens: 'edumon-world',
      complexityTier: 2,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 4,
      prerequisiteNodeIds: [srcA, srcB],
      evidenceWeights: [
        { nodeId: portalId, weight: 0.5, lens: 'edumon-world', channel: 'application', role: 'synthesis' },
        { nodeId: srcA, weight: 0.15, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        { nodeId: srcB, weight: 0.15, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        ...meta.invariantIds.map((invId) => ({
          nodeId: invId,
          weight: Number((0.2 / meta.invariantIds.length).toFixed(4)),
          lens: 'edumon-world' as const,
          channel: 'application' as const,
          role: 'primary' as const,
        })),
      ],
      probeIds: [probeId],
      hyperEdgeId: heId,
      source: { system: 'edumon-mvp', ref: `src/origin-rules.ts#discoveries.${d.id}` },
      edumonRef: {
        entityKind: 'origin_discovery',
        originId: d.id,
        physicalAssumptions: meta.conditions,
      },
      tags: ['edumon', 'origin', `origin:${d.id}`],
    })
  }

  // 4. Breeding Genetic Clue Synthesis (5 Recipes, incl. Gen-2 Caldera Polymerization)
  for (const r of recipes) {
    const invIds = BREEDING_INVARIANTS[r.id]
    const portalId = edumonBreedingPortalId(r.id)
    const heId = edumonBreedingHyperEdgeId(r.id)
    const actId = edumonBreedingActivityId(r.id)
    const probeId = edumonBreedingProbeId(r.id)
    const [pA, pB] = r.parents
    const srcA = edumonParentPortalId(pA)
    const srcB = edumonParentPortalId(pB)
    const isGen2 = r.id === 'grove'
    const tier: 2 | 3 = isGen2 ? 3 : 2
    const conditions = isGen2
      ? [
          'both Gen-1 hatchlings Dewbud (bloom) and Magmite (lava) already hatched',
          'glucose monomers linked via chemical bonds into cellulose polymer chains',
        ]
      : [
          `parent ${pA} caught and lesson 1 mastered (mastery >= 1)`,
          `parent ${pB} caught and lesson 1 mastered (mastery >= 1)`,
          `inherits elements [${r.elements.join(', ')}] and requires cross-domain prediction`,
        ]

    nodes.push({
      kind: 'portal',
      id: portalId,
      title: `Garden Hatchling: ${r.name} (${r.elements.join(' + ')})`,
      summary: `${r.name} synthesizes ${r.elements.join(', ')} clues. ${r.why}`,
      lens: 'edumon-world',
      complexityTier: tier,
      invariantIds: invIds,
      sourceSystem: 'edumon-mvp',
      source: {
        system: 'edumon-mvp',
        ref: `src/breeding.ts#recipes.${r.id}`,
        details: { parents: r.parents, elements: r.elements, perk: r.perk },
      },
      phenomenon: r.question,
      observables: [...r.elements, r.perk],
      validRegime: isGen2
        ? 'Polymerization linking monomer units with covalent bonds (glucose -> cellulose)'
        : `Two-parent cross-element synthesis (${r.parents.join(' + ')})`,
      edumonRef: {
        entityKind: 'breeding_recipe',
        childId: r.id,
        physicalAssumptions: conditions,
      },
      probeIds: [probeId],
      tags: ['edumon', 'breeding', isGen2 ? 'generation-2' : 'generation-1', `child:${r.id}`],
    })

    hyperEdges.push({
      id: heId,
      edgeType: 'composition',
      sources: [srcA, srcB],
      target: portalId,
      synthesisCondition: `Hatch ${r.name} from ${r.parents[0]} + ${r.parents[1]} (${r.elements.join(', ')})`,
      conditions,
      requiredMasteryBySource: { [srcA]: 0.35, [srcB]: 0.35 },
      probeId,
      activityId: actId,
      rationale: r.why,
      source: { system: 'edumon-mvp', ref: `src/breeding.ts#recipes.${r.id}` },
      tags: ['edumon', 'breeding-composition'],
    })

    probes.push(
      createMultipleChoiceProbe({
        id: probeId,
        title: `Breeding Synthesis: ${r.name}`,
        prompt: r.question,
        choices: r.choices,
        answer: r.answer,
        why: r.why,
        targetNodeIds: [portalId, ...invIds],
        complexityTier: tier,
        validRegime: conditions.join('; '),
        missingInvariant: r.hint,
        sourceRef: `src/breeding.ts#recipes.${r.id}`,
        tags: ['edumon', 'breeding-probe', `child:${r.id}`],
      }),
    )

    activities.push({
      id: actId,
      title: `Hatch ${r.name} in the Garden`,
      summary: `Combine clues from ${r.parents[0]} and ${r.parents[1]} to hatch ${r.name} (${r.perk}).`,
      kind: 'edumon-breeding',
      primaryLens: 'edumon-world',
      complexityTier: tier,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 5,
      prerequisiteNodeIds: [srcA, srcB],
      evidenceWeights: [
        { nodeId: portalId, weight: 0.5, lens: 'edumon-world', channel: 'application', role: 'synthesis' },
        { nodeId: srcA, weight: 0.15, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        { nodeId: srcB, weight: 0.15, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        ...invIds.map((invId) => ({
          nodeId: invId,
          weight: Number((0.2 / invIds.length).toFixed(4)),
          lens: 'edumon-world' as const,
          channel: 'application' as const,
          role: 'primary' as const,
        })),
      ],
      probeIds: [probeId],
      hyperEdgeId: heId,
      source: { system: 'edumon-mvp', ref: `src/breeding.ts#recipes.${r.id}` },
      edumonRef: { entityKind: 'breeding_recipe', childId: r.id, physicalAssumptions: conditions },
      tags: ['edumon', 'breeding', `child:${r.id}`],
    })
  }

  // 5. Fieldwork Skills (3) & Two-Partner Fieldwork Projects (6)
  const skillInvariants: Readonly<Record<FieldworkSkill, readonly string[]>> = {
    observation: [EDUMON_INVARIANT_IDS.controlledExperimentIsolation],
    testing: [EDUMON_INVARIANT_IDS.controlledExperimentIsolation],
    prediction: [
      EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
    ],
  }
  for (const sk of Object.keys(skillNames) as FieldworkSkill[]) {
    nodes.push({
      kind: 'portal',
      id: edumonFieldworkSkillPortalId(sk),
      title: `Fieldwork Skill: ${skillNames[sk]}`,
      summary: `Shared valley fieldwork skill (${skillNames[sk]}) raised by completing two-companion synthesis projects.`,
      lens: 'edumon-world',
      complexityTier: 2,
      invariantIds: skillInvariants[sk],
      sourceSystem: 'edumon-mvp',
      source: { system: 'edumon-mvp', ref: `src/fieldwork.ts#skillNames.${sk}` },
      edumonRef: { entityKind: 'fieldwork_skill' },
      tags: ['edumon', 'fieldwork-skill', `skill:${sk}`],
    })
  }

  const siteById = new Map(sites.map((s) => [s.project.id, s]))

  for (const project of projects) {
    const invIds = FIELDWORK_INVARIANTS[project.id] ?? [EDUMON_INVARIANT_IDS.controlledExperimentIsolation]
    const portalId = edumonFieldworkPortalId(project.id)
    const heId = edumonFieldworkHyperEdgeId(project.id)
    const actId = edumonFieldworkActivityId(project.id)
    const probeId = edumonFieldworkProbeId(project.id)
    const skillPortalId = edumonFieldworkSkillPortalId(project.skill)
    const [needA, needB] = project.needs
    const srcLessonA = edumonLessonPortalId(needA.id, needA.lesson - 1)
    const srcLessonB = edumonLessonPortalId(needB.id, needB.lesson - 1)
    const site = siteById.get(project.id)
    const siteRegion = site ? region(site) : 'Sunleaf Valley'
    const expectedAnswers = project.steps.map((s) => s.answer)

    nodes.push({
      kind: 'portal',
      id: portalId,
      title: `Fieldwork Project: ${project.title} (${skillNames[project.skill]})`,
      summary: `${project.story} Outcome: ${project.outcome}`,
      lens: 'edumon-world',
      complexityTier: 2,
      invariantIds: invIds,
      sourceSystem: 'edumon-mvp',
      source: {
        system: 'edumon-mvp',
        ref: `src/projects.ts#${project.id}`,
        details: { skill: project.skill, needs: project.needs, region: siteRegion },
      },
      phenomenon: project.story,
      observables: project.steps.map((s) => s.question),
      validRegime: `Two-companion synthesis applying ${species[needA.id].name} lesson ${needA.lesson} + ${species[needB.id].name} lesson ${needB.lesson}`,
      edumonRef: {
        entityKind: 'fieldwork_project',
        projectId: project.id,
        physicalAssumptions: project.steps.map((s) => s.why),
      },
      probeIds: [probeId],
      tags: ['edumon', 'fieldwork', `skill:${project.skill}`, `project:${project.id}`],
    })

    hyperEdges.push({
      id: heId,
      edgeType: 'composition',
      sources: [srcLessonA, srcLessonB],
      target: portalId,
      synthesisCondition: `Apply ${species[needA.id].name} L${needA.lesson} and ${species[needB.id].name} L${needB.lesson} together at ${project.title}`,
      conditions: [
        `${species[needA.id].name} mastery >= ${needA.lesson}`,
        `${species[needB.id].name} mastery >= ${needB.lesson}`,
        ...project.steps.map((s, idx) => `Step ${idx + 1}: ${s.choices[s.answer]}`),
      ],
      requiredMasteryBySource: { [srcLessonA]: 0.4, [srcLessonB]: 0.4 },
      probeId,
      activityId: actId,
      rationale: project.outcome,
      source: { system: 'edumon-mvp', ref: `src/projects.ts#${project.id}` },
      tags: ['edumon', 'fieldwork-composition', `skill:${project.skill}`],
    })

    // Multi-step exact probe evaluating both steps of the fieldwork project
    const mustFailSteps: number[][] = project.steps.map((step, i) => {
      const wrong = [...expectedAnswers]
      wrong[i] = (step.answer + 1) % step.choices.length
      return wrong
    })

    const fwProbe: ProbeSpec<readonly number[], readonly number[]> = {
      id: probeId,
      title: `Fieldwork Two-Step Challenge: ${project.title}`,
      prompt: `${project.story} (${project.steps.map((s, i) => `Step ${i + 1}: ${s.question}`).join(' | ')})`,
      oracleClass: 'exact',
      targetNodeIds: [portalId, skillPortalId, ...invIds],
      lens: 'edumon-world',
      complexityTier: 2,
      expectedRegime: project.outcome,
      mustFailControls: mustFailSteps,
      sampleInput: expectedAnswers,
      expectedCertificate: expectedAnswers,
      source: { system: 'edumon-mvp', ref: `src/projects.ts#${project.id}` },
      tags: ['edumon', 'fieldwork-probe', `project:${project.id}`],
      evaluate: (submitted: readonly number[]): ProbeEvaluationResult => {
        if (!Array.isArray(submitted) || submitted.length !== project.steps.length) {
          return {
            probeId,
            oracleClass: 'exact',
            passed: false,
            verdict: 'FALSIFIED',
            score: 0,
            lens: 'edumon-world',
            exactResidualZero: false,
            negativeControlsRejected: true,
            explanation: `Fieldwork project ${project.title} requires exactly ${project.steps.length} step answers.`,
          }
        }
        for (let i = 0; i < project.steps.length; i++) {
          const step = project.steps[i]
          const ans = submitted[i]
          if (!Number.isInteger(ans) || ans < 0 || ans >= step.choices.length) {
            return {
              probeId,
              oracleClass: 'exact',
              passed: false,
              verdict: 'FALSIFIED',
              score: 0,
              lens: 'edumon-world',
              exactResidualZero: false,
              negativeControlsRejected: true,
              explanation: `Invalid choice at step ${i + 1} for ${project.title}.`,
            }
          }
          if (ans !== step.answer) {
            return {
              probeId,
              oracleClass: 'exact',
              passed: false,
              verdict: 'FALSIFIED',
              score: 0,
              lens: 'edumon-world',
              exactResidualZero: false,
              negativeControlsRejected: true,
              diagnosis: makeChoiceSteelman(
                `Step ${i + 1}: chose "${step.choices[ans]}"`,
                { projectId: project.id, stepIndex: i, submitted },
                step.choices[ans],
                step.choices[step.answer],
                project.outcome,
                step.why,
                step.hint,
                [portalId, srcLessonA, srcLessonB, ...invIds],
                project.id === 'beacon' ? 'edumon.obs.confounded-fair-test' : undefined,
              ),
              explanation: `Step ${i + 1} missed: ${step.hint}`,
            }
          }
        }
        return {
          probeId,
          oracleClass: 'exact',
          passed: true,
          verdict: 'VERIFIED',
          score: 1,
          lens: 'edumon-world',
          exactResidualZero: true,
          negativeControlsRejected: true,
          explanation: `${project.outcome} (${skillNames[project.skill]} rank earned!)`,
        }
      },
    }
    probes.push(fwProbe)

    activities.push({
      id: actId,
      title: `Fieldwork: ${project.title}`,
      summary: `${project.story} Grants +3 XP to ${species[needA.id].name} & ${species[needB.id].name} and +1 ${skillNames[project.skill]} rank.`,
      kind: 'edumon-fieldwork',
      primaryLens: 'edumon-world',
      secondaryLenses: ['physical-natural', 'engineering-systems'],
      complexityTier: 2,
      evidenceChannel: 'application',
      provenanceRequired: true,
      estimatedMinutes: 7,
      prerequisiteNodeIds: [srcLessonA, srcLessonB],
      evidenceWeights: [
        { nodeId: portalId, weight: 0.4, lens: 'edumon-world', channel: 'application', role: 'synthesis' },
        { nodeId: skillPortalId, weight: 0.2, lens: 'edumon-world', channel: 'application', role: 'primary' },
        { nodeId: srcLessonA, weight: 0.1, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        { nodeId: srcLessonB, weight: 0.1, lens: 'edumon-world', channel: 'drill', role: 'secondary' },
        ...invIds.map((invId) => ({
          nodeId: invId,
          weight: Number((0.2 / invIds.length).toFixed(4)),
          lens: 'edumon-world' as const,
          channel: 'application' as const,
          role: 'primary' as const,
        })),
      ],
      probeIds: [probeId],
      hyperEdgeId: heId,
      source: { system: 'edumon-mvp', ref: `src/projects.ts#${project.id}` },
      edumonRef: { entityKind: 'fieldwork_project', projectId: project.id },
      tags: ['edumon', 'fieldwork', `skill:${project.skill}`, `project:${project.id}`],
    })
  }

  // 6. Executable Isomorphisms & Sharp Boundary Obstructions
  const { isomorphisms, edges: isoEdges } = buildEdumonIsomorphisms()
  edges.push(...isoEdges)
  edges.push(...buildEdumonBoundaryObstructions())

  return {
    nodes,
    edges,
    hyperEdges,
    activities,
    isomorphisms,
    probes,
  }
}

// ---------------------------------------------------------------------------
// 5. Cross-System Bridges (Edumon <-> MetaMap, Canon, NatSci, Feynman)
// ---------------------------------------------------------------------------

/**
 * Generates typed `substrate_support` and `prerequisite`/`specialization` edges
 * linking MetaMap's root substrates into Edumon's elementary invariants/portals,
 * and linking Edumon forward into MetaMap skills, Canon ML-optimization spines,
 * NatSci physics/chemistry/biology spines, and Feynman/Game-Theory spines.
 *
 * Only emits edges whose both endpoints exist in `presentNodeIds`, ensuring
 * zero dangling references whether mounted on a partial or full unified graph.
 */
export function buildEdumonCrossSystemBridgeBundle(
  presentNodeIds: ReadonlySet<string>,
): GraphBundle {
  const candidates: ConceptEdge[] = [
    // A. MetaMap Substrates -> Edumon Invariants & Skills (strictly substrate_support, no cycle)
    {
      id: 'bridge.mm.observation-to-fair-test',
      edgeType: 'substrate_support',
      from: 'observation',
      to: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      influenceScore: 8,
      rationale: 'Careful observation underpins fair-test experimental comparisons in Sunleaf Valley.',
    },
    {
      id: 'bridge.mm.curiosity-to-energy-conversion',
      edgeType: 'substrate_support',
      from: 'curiosity',
      to: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      influenceScore: 7,
      rationale: 'Curiosity drives testing why seedlings slow down under bright lamps.',
    },
    {
      id: 'bridge.mm.attention-to-tactical-anticipation',
      edgeType: 'substrate_support',
      from: 'attention',
      to: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      influenceScore: 7,
      rationale: 'Sustained attention to telegraphed enemy intent enables dominant turn responses.',
    },
    {
      id: 'bridge.mm.arithmetic-to-time-drift',
      edgeType: 'substrate_support',
      from: 'arithmetic',
      to: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      influenceScore: 8,
      rationale: 'Signed arithmetic (+45 - 7 = +38 us/day) combines opposing relativistic clock effects.',
    },
    {
      id: 'bridge.mm.reading-to-thermal-transport',
      edgeType: 'substrate_support',
      from: 'reading_comprehension',
      to: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      influenceScore: 6,
      rationale: 'Extracting explicit physical conditions from clues supports heat-transfer reasoning.',
    },
    {
      id: 'bridge.mm.observation-to-edumon-skill-obs',
      edgeType: 'substrate_support',
      from: 'observation',
      to: edumonFieldworkSkillPortalId('observation'),
      influenceScore: 9,
      rationale: 'MetaMap observation substrate directly supports Edumon Fieldwork Observation rank.',
    },
    {
      id: 'bridge.mm.attention-to-edumon-skill-test',
      edgeType: 'substrate_support',
      from: 'attention',
      to: edumonFieldworkSkillPortalId('testing'),
      influenceScore: 8,
      rationale: 'MetaMap attention substrate supports holding control variables fixed in Fair Tests.',
    },
    {
      id: 'bridge.mm.memory-to-edumon-skill-pred',
      edgeType: 'substrate_support',
      from: 'memory',
      to: edumonFieldworkSkillPortalId('prediction'),
      influenceScore: 7,
      rationale: 'Recalling prior companion clues across domains enables two-partner Fieldwork predictions.',
    },
    {
      id: 'bridge.mm.arithmetic-to-valley-ratios',
      edgeType: 'substrate_support',
      from: 'arithmetic',
      to: edumonValleyPortalId('ratios'),
      influenceScore: 8,
      rationale: 'Exact ratio and sum accounting underpins Sunleaf Valley mixture and conservation experiments.',
    },
    {
      id: 'bridge.mm.arithmetic-to-valley-slopes',
      edgeType: 'substrate_support',
      from: 'arithmetic',
      to: edumonValleyPortalId('slopes'),
      influenceScore: 8,
      rationale: 'Rate differences and signed drift arithmetic underpin Sunleaf Valley slope and clock comparisons.',
    },
    {
      id: 'bridge.mm.observation-to-valley-heat',
      edgeType: 'substrate_support',
      from: 'observation',
      to: edumonValleyPortalId('heat'),
      influenceScore: 7,
      rationale: 'Observing warming rates across solids, air, and vacuum anchors Sunleaf Valley thermal reasoning.',
    },
    {
      id: 'bridge.mm.curiosity-to-valley-plants',
      edgeType: 'substrate_support',
      from: 'curiosity',
      to: edumonValleyPortalId('plants'),
      influenceScore: 8,
      rationale: 'Testing one variable at a time in Leaf Kitchen grows directly from structured curiosity.',
    },
    {
      id: 'bridge.mm.observation-to-valley-levers',
      edgeType: 'substrate_support',
      from: 'observation',
      to: edumonValleyPortalId('levers'),
      influenceScore: 7,
      rationale: 'Comparing lever arms and rock state boundaries builds directly on careful physical observation.',
    },
    {
      id: 'bridge.mm.attention-to-valley-sparks',
      edgeType: 'substrate_support',
      from: 'attention',
      to: edumonValleyPortalId('sparks'),
      influenceScore: 8,
      rationale: 'Tracing closed circuits and tracking period-3 enemy battle intents both rely on sustained attention.',
    },

    // B. Edumon Elementary Invariants -> MetaMap Structural Invariants & Domain Skills (forward only)
    {
      id: 'bridge.edumon.fair-test-to-mm-diagnostic',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'mm.inv.diagnostic-hypothesis-elimination',
      constraintAdded: 'Generalizes single-variable fair tests to sequential information-maximizing diagnostics.',
    },
    {
      id: 'bridge.edumon.thermal-to-mm-empirical',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'mm.inv.empirical-evidence-synthesis',
      constraintAdded: 'Embeds valley thermal conduction/convection/radiation into quantitative energy conservation.',
    },
    {
      id: 'bridge.edumon.phase-to-mm-compounding',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
      to: 'mm.inv.compounding-flow-accumulation',
      constraintAdded: 'Generalizes puddle/slope mass conservation to continuous stock-flow balance equations.',
    },
    {
      id: 'bridge.edumon.tactical-to-mm-strategic',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      to: 'mm.inv.strategic-multi-agent-equilibrium',
      constraintAdded: 'Extends deterministic turn-cycle best-response into interactive multi-agent equilibrium.',
    },
    {
      id: 'bridge.edumon.fair-test-to-mm-scientific-method',
      edgeType: 'substrate_support',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'scientific_method',
      influenceScore: 8,
      rationale: 'Garden Fair Test and Harvest Lift provide concrete elementary scaffolding for scientific method.',
    },
    {
      id: 'bridge.edumon.thermal-to-mm-physics',
      edgeType: 'substrate_support',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'physics',
      influenceScore: 7,
      rationale: 'Soup Spoons, Warm Air Ride, and Sun Across Space seed physics energy transport.',
    },
    {
      id: 'bridge.edumon.circuit-to-mm-electronics',
      edgeType: 'substrate_support',
      from: EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
      to: 'electronics_circuits',
      influenceScore: 8,
      rationale: 'Lantern Loop and Magnetic Lift directly scaffold electrical circuits and solenoids.',
    },
    {
      id: 'bridge.edumon.energy-to-mm-biology',
      edgeType: 'substrate_support',
      from: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      to: 'biology',
      influenceScore: 7,
      rationale: 'Leaf Kitchen and Caldera cellulose polymerization scaffold cellular biology.',
    },
    {
      id: 'bridge.edumon.phase-to-mm-chemistry',
      edgeType: 'substrate_support',
      from: EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
      to: 'chemistry',
      influenceScore: 7,
      rationale: 'Origins melting, combustion, and polymerization scaffold chemical thermodynamics.',
    },

    // C. Edumon -> Canon Math & ML Optimization Spines (continuous trajectory without walls!)
    {
      id: 'bridge.edumon.thermal-to-canon-proportional-rate',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'inv.proportional-rate-flux',
      constraintAdded: 'Soup Spoons conduction and Warm Air Ride flux formalize as linear proportional flow rates.',
    },
    {
      id: 'bridge.edumon.tactical-to-canon-modular-clock',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      to: 'inv.modular-clock-quotient',
      constraintAdded: 'Period-3 enemy intent cycles generalize to canonical modular quotient and residue arithmetic.',
    },
    {
      id: 'bridge.edumon.fair-test-to-canon-bayes-odds',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'inv.bayes-odds-evidence',
      constraintAdded: 'Updating predictions from controlled Edumon clues generalizes to exact Bayesian likelihood-ratio updates.',
    },
    {
      id: 'bridge.edumon.time-to-canon-harmonic-phase',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      to: 'inv.harmonic-superposition-phase',
      constraintAdded: 'Atomic clock tick rates and phase drift generalize to harmonic wave superposition and phase rotation.',
    },
    {
      id: 'bridge.edumon.energy-to-canon-torque-balance',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      to: 'inv.torque-balance',
      constraintAdded: 'Balancing competing physical inputs and lever arms formalizes as exact equilibrium constraints.',
    },
    {
      id: 'bridge.edumon.thermal-to-canon-exp-relaxation',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'inv.exponential-relaxation',
      constraintAdded: 'Linearized thermal cooling/diffusion maps directly onto exponential mode decay (1 - eta*lambda)^k.',
    },
    {
      id: 'bridge.edumon.circuit-to-canon-laplacian',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.circuitElectromagneticCoupling,
      to: 'inv.graph-laplacian-dirichlet',
      constraintAdded: 'Closed circuit current conservation generalizes to resistor networks, Graph Laplacians, and Dirichlet energy.',
    },
    {
      id: 'bridge.edumon.phase-to-canon-markov-cheeger',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.phaseChangeMassConservation,
      to: 'inv.markov-conductance-cheeger',
      constraintAdded: 'Conserved flow across porous/stone bottlenecks generalizes to Markov chain conductance and mixing.',
    },
    {
      id: 'bridge.edumon.energy-to-canon-convex-barycentric',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      to: 'inv.convex-combination-barycentric',
      constraintAdded: 'Resource mixing ratios and two-parent syntheses generalize to barycentric weights and Mixup.',
    },
    {
      id: 'bridge.edumon.fair-test-to-canon-condition-number',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'inv.condition-number',
      constraintAdded: 'Separating coupled effects across axes generalizes to conditioning and anisotropic Hessian ravines.',
    },
    {
      id: 'bridge.edumon.time-to-canon-symplectic',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      to: 'inv.symplectic-2x2-step',
      constraintAdded: 'Orbital/oscillator phase dynamics connect gravitational motion to symplectic 2x2 momentum updates.',
    },
    {
      id: 'bridge.edumon.fair-test-to-canon-lagrange-kkt',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'inv.lagrange-kkt-duality',
      constraintAdded: 'Bottleneck constraints in Leaf Kitchen and Fieldwork generalize to active KKT multipliers.',
    },

    // D. Edumon -> NatSci (Foundation-0 physics0/gravity/bayt-al-hikma/bi0/virtual-human & aska-physical)
    {
      id: 'bridge.edumon.energy-to-natsci-saturation',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.energyConversionLimitingRate,
      to: 'inv.saturation-hyperbola',
      constraintAdded: 'Sugar Slows Down CO2-limiting plateau formalizes directly as Michaelis-Menten hyperbolic saturation.',
    },
    {
      id: 'bridge.edumon.thermal-to-natsci-counterflow',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'inv.counterflow-exchange',
      constraintAdded: 'Soup Spoons conduction & Mist Catcher heat exchange scale to counter-flow epsilon-NTU & renal exchange.',
    },
    {
      id: 'bridge.edumon.gravity-to-natsci-inverse-square',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.gravitationalKinematicTimeRate,
      to: 'inv.inverse-square-flux',
      constraintAdded: 'Starbud collapse and Horolune height dilation generalize to inverse-square gravitational potentials.',
    },
    {
      id: 'bridge.edumon.phase-to-natsci-stoichiometry',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermomechanicalPhaseTransformation,
      to: 'inv.stoichiometric-nullspace',
      constraintAdded: 'Fire triangle combustion, iron melting, and cellulose chains formalize as stoichiometric conservation.',
    },
    {
      id: 'bridge.edumon.radiation-to-natsci-ratio-of-sines',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.thermalTransportMechanisms,
      to: 'inv.ratio-of-sines',
      constraintAdded: 'Sunlight ray propagation in Sun Across Space extends to Ibn Sahl/Snell optical refraction.',
    },

    // E. Edumon -> Feynman & Game Theory Spine
    {
      id: 'bridge.edumon.tactical-to-feynman-dominance',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      to: 'inv.strategic-dominance',
      constraintAdded: 'Choosing Orbit Shift or guard against a telegraphed Big hit formalizes strict dominance.',
    },
    {
      id: 'bridge.edumon.tactical-to-feynman-backward-induction',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.tacticalTurnAnticipation,
      to: 'inv.backward-induction-subgame',
      constraintAdded: 'Multi-turn Coil Surge charging and HP management generalize to backward induction.',
    },
    {
      id: 'bridge.edumon.fair-test-to-feynman-proper-scoring',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'inv.proper-scoring-truthfulness',
      constraintAdded: 'Prediction honesty in Edumon lessons formalizes via strictly proper Brier and log-loss rules.',
    },
    {
      id: 'bridge.edumon.fieldwork-to-feynman-shapley',
      edgeType: 'specialization',
      from: EDUMON_INVARIANT_IDS.controlledExperimentIsolation,
      to: 'inv.shapley-marginal-symmetry',
      constraintAdded: 'Two-companion Fieldwork synergy attribution formalizes via exact rational Shapley values.',
    },
  ]

  return {
    edges: candidates.filter((e) => presentNodeIds.has(e.from) && presentNodeIds.has(e.to)),
  }
}

// ---------------------------------------------------------------------------
// 6. Lossless Edumon Save-State Hydration & Live Gameplay Event Translation
// ---------------------------------------------------------------------------

export interface EdumonSaveHydrationOptions {
  readonly learnerId?: string
  readonly displayName?: string
  readonly asOf?: string
  /** Optional existing UnifiedConceptGraph (defaults to standalone Edumon graph). */
  readonly graph?: UnifiedConceptGraph
}

export interface EdumonSaveHydrationReport {
  readonly state: LearnerState
  readonly summary: EdumonHydratedSummary
  readonly appliedActivityIds: readonly string[]
  readonly passedProbeIds: readonly string[]
  readonly unlockedSynthesisIds: readonly string[]
  readonly sanitizedDroppedItems: {
    readonly projects: readonly string[]
    readonly origins: readonly string[]
    readonly garden: readonly string[]
  }
}

function parseRawEdumonSave(input: Game | string): Game {
  const parsed: unknown = typeof input === 'string' ? JSON.parse(input) : input
  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as Game).team)) {
    throw new Error('Invalid Edumon save payload: expected Game object with team array')
  }
  const raw = parsed as Game
  // Deep-clone without mutating caller's Game object
  return {
    team: raw.team.map((m) => ({ ...m })),
    lead: raw.lead,
    position: raw.position ? { x: raw.position.x, y: raw.position.y } : { x: 0, y: 0 },
    audio: Boolean(raw.audio),
    bag: raw.bag ? { berries: raw.bag.berries, orbs: raw.bag.orbs } : { berries: 3, orbs: 6 },
    battle: raw.battle
      ? {
          foe: { ...raw.battle.foe },
          turn: raw.battle.turn,
          participants: [...raw.battle.participants],
          log: raw.battle.log,
          ...(raw.battle.fromProject ? { fromProject: raw.battle.fromProject } : {}),
        }
      : null,
    wins: Number.isFinite(raw.wins) ? raw.wins : 0,
    completedProjects: Array.isArray(raw.completedProjects) ? [...raw.completedProjects] : [],
    garden: Array.isArray(raw.garden) ? [...raw.garden] : [],
    origins: Array.isArray(raw.origins) ? [...raw.origins] : [],
  }
}

function buildEdumonSummary(g: Game, validProjects: string[], validOrigins: DiscoveryId[], validGarden: ChildId[]): EdumonHydratedSummary {
  const masteryById: Record<string, number> = {}
  for (const m of g.team) {
    masteryById[m.id] = m.mastery
  }
  return {
    leadCompanionId: g.lead,
    teamCompanionIds: g.team.map((m) => m.id),
    companionMasteryById: masteryById,
    wins: g.wins,
    completedProjectIds: [...validProjects],
    discoveredOriginIds: [...validOrigins],
    hatchedGardenIds: [...validGarden],
  }
}

function addUniqueSorted(list: readonly string[], item: string): string[] {
  return list.includes(item) ? [...list] : [...list, item].sort()
}

/**
 * Losslessly hydrates a unified `LearnerState` from an existing Edumon `Game`
 * save (or raw `edumon.save.v1` JSON string). Enforces the exact same lineage
 * sanitization rules as `src/game.ts` (`earnedProjects`, `earnedGarden`,
 * `earnedOrigins`) without mutating the input save.
 */
export function hydrateFromEdumonSave(
  save: Game | string,
  options: EdumonSaveHydrationOptions = {},
): EdumonSaveHydrationReport {
  const g = parseRawEdumonSave(save)
  const graph = options.graph ?? UnifiedConceptGraph.fromBundle(buildEdumonGraphBundle())
  const asOf = options.asOf ?? '2026-08-05'

  const validProjects = earnedProjects(g)
  const validOrigins = earnedOrigins(g)
  const validGarden = earnedGarden(g)

  const droppedProjects = (g.completedProjects ?? []).filter((id) => !validProjects.includes(id))
  const droppedOrigins = (g.origins ?? []).filter((id) => !validOrigins.includes(id))
  const droppedGarden = (g.garden ?? []).filter((id) => !validGarden.includes(id))

  let state = createInitialLearnerState({
    learnerId: options.learnerId ?? 'edumon-player',
    displayName: options.displayName,
    asOf,
  })

  const appliedActivityIds: string[] = []
  const unlockedSynthesisIds: string[] = []
  const passedProbeIds: string[] = []

  const runActivity = (actId: string, score = 1.0) => {
    if (!graph.getActivity(actId)) return
    state = applyActivityOutcome(graph, state, {
      activity: actId,
      outcome: 'success',
      score,
      performedAt: asOf,
      provenance: {
        attestedBy: 'oracle',
        method: 'telemetry',
        confidence: 0.9,
        timestampStart: asOf,
        timestampEnd: asOf,
      },
    })
    appliedActivityIds.push(actId)
  }

  const runExactProbe = (probeId: string, correctInput: unknown) => {
    const probe = graph.getProbe(probeId)
    if (!probe || !probe.evaluate) return
    const evalResult = probe.evaluate(correctInput)
    if (evalResult.passed) {
      state = applyProbeResult(graph, state, probe, evalResult, asOf)
      passedProbeIds.push(probeId)
    }
  }

  // 1. Hydrate each companion's lessons (0..mastery-1) and battle participation
  for (const mon of g.team) {
    const compLessons = lessons[mon.id] ?? []
    const masteredCount = Math.min(mon.mastery, compLessons.length)
    for (let idx = 0; idx < masteredCount; idx++) {
      runActivity(edumonLessonActivityId(mon.id, idx), 1.0)
      runExactProbe(edumonLessonProbeId(mon.id, idx), compLessons[idx].answer)
    }
    if (mon.battles > 0 || evolved(mon)) {
      const battleScore = evolved(mon) ? 1.0 : Math.min(0.9, 0.65 + 0.1 * mon.battles)
      runActivity(edumonBattleActivityId(mon.id), battleScore)
      if (evolved(mon)) {
        runExactProbe(edumonBattleProbeId(mon.id), SIGNATURE_BATTLE_SCENARIO[mon.id].answer)
      }
    }
  }

  // 2. Hydrate validated Origins discoveries
  for (const originId of validOrigins) {
    const d = discoveries.find((x) => x.id === originId)
    if (!d) continue
    runActivity(edumonOriginActivityId(originId), 1.0)
    runExactProbe(edumonOriginProbeId(originId), d.answer)
    const heId = edumonOriginHyperEdgeId(originId)
    if (!unlockedSynthesisIds.includes(heId)) unlockedSynthesisIds.push(heId)
  }

  // 3. Hydrate validated Garden breeding hatchlings
  for (const childId of validGarden) {
    const r = recipes.find((x) => x.id === childId)
    if (!r) continue
    runActivity(edumonBreedingActivityId(childId), 1.0)
    runExactProbe(edumonBreedingProbeId(childId), r.answer)
    const heId = edumonBreedingHyperEdgeId(childId)
    if (!unlockedSynthesisIds.includes(heId)) unlockedSynthesisIds.push(heId)
  }

  // 4. Hydrate validated Fieldwork two-partner projects
  for (const projId of validProjects) {
    const p = projects.find((x) => x.id === projId)
    if (!p) continue
    runActivity(edumonFieldworkActivityId(projId), 1.0)
    runExactProbe(
      edumonFieldworkProbeId(projId),
      p.steps.map((s) => s.answer),
    )
    const heId = edumonFieldworkHyperEdgeId(projId)
    if (!unlockedSynthesisIds.includes(heId)) unlockedSynthesisIds.push(heId)
  }

  const summary = buildEdumonSummary(g, validProjects, validOrigins, validGarden)
  const mergedUnlocks = [...new Set([...state.unlockedSynthesisIds, ...unlockedSynthesisIds])].sort()

  const hydratedState: LearnerState = {
    ...state,
    unlockedSynthesisIds: mergedUnlocks,
    edumonProgress: summary,
  }

  return {
    state: hydratedState,
    summary,
    appliedActivityIds,
    passedProbeIds: [...new Set(passedProbeIds)].sort(),
    unlockedSynthesisIds: mergedUnlocks,
    sanitizedDroppedItems: {
      projects: droppedProjects,
      origins: droppedOrigins,
      garden: droppedGarden,
    },
  }
}

// ---------------------------------------------------------------------------
// 7. Live Gameplay Event Translation
// ---------------------------------------------------------------------------

export type EdumonGameplayEvent =
  | {
      readonly type: 'lesson_answered'
      readonly companionId: CompanionId
      readonly lessonIndex: number
      readonly choiceIndex: number
      readonly timestamp?: string
    }
  | {
      readonly type: 'battle_completed'
      readonly participantIds: readonly CompanionId[]
      readonly foeId: CompanionId
      readonly outcome: 'victory' | 'capture' | 'retreat' | 'team_rest'
      readonly signatureMoveUsed?: boolean
      readonly turnCount?: number
      readonly timestamp?: string
    }
  | {
      readonly type: 'origin_attempted'
      readonly pair: readonly [OriginId, OriginId]
      readonly choiceIndex: number
      readonly timestamp?: string
    }
  | {
      readonly type: 'breeding_attempted'
      readonly parents: readonly [ParentId, ParentId]
      readonly choiceIndex: number
      readonly timestamp?: string
    }
  | {
      readonly type: 'fieldwork_attempted'
      readonly projectId: string
      readonly answers: readonly number[]
      readonly timestamp?: string
    }
  | {
      readonly type: 'companion_caught'
      readonly companionId: CompanionId
      readonly participantIds: readonly CompanionId[]
      readonly timestamp?: string
    }
  | {
      readonly type: 'companion_evolved'
      readonly companionId: CompanionId
      readonly timestamp?: string
    }

export interface GameplayEventApplicationResult {
  readonly state: LearnerState
  readonly accepted: boolean
  readonly correct: boolean
  readonly activityId?: string
  readonly probeResult?: ProbeEvaluationResult
  readonly unlockedSynthesisId?: string
  readonly diagnosis?: SteelmanDiagnosis
  readonly feynmanTrigger?: EdumonFeynmanTeachBackTrigger
  readonly affectedNodeIds: readonly string[]
  readonly explanation: string
}

function updateEdumonSummary(
  prev: EdumonHydratedSummary | undefined,
  updater: (base: EdumonHydratedSummary) => EdumonHydratedSummary,
): EdumonHydratedSummary {
  // New games start with no companion: the first one joins when it emerges (or with its first lesson event).
  // The lead id is a placeholder until then, as in `newGame()`.
  const base: EdumonHydratedSummary = prev ?? {
    leadCompanionId: 'pip',
    teamCompanionIds: [],
    companionMasteryById: {},
    wins: 0,
    completedProjectIds: [],
    discoveredOriginIds: [],
    hatchedGardenIds: [],
  }
  return updater(base)
}

/**
 * Translates an incremental Edumon gameplay event into unified graph mastery,
 * probe evaluation, Law 2b misconception diagnosis, and synthesis unlock updates.
 */
export function applyGameplayEvent(
  state: LearnerState,
  event: EdumonGameplayEvent,
  graph: UnifiedConceptGraph = UnifiedConceptGraph.fromBundle(buildEdumonGraphBundle()),
): GameplayEventApplicationResult {
  const at = event.timestamp ?? state.asOf
  const telemetryProvenance = {
    attestedBy: 'oracle' as const,
    method: 'telemetry' as const,
    confidence: 0.9,
    timestampStart: at,
    timestampEnd: at,
  }

  switch (event.type) {
    case 'lesson_answered': {
      const lesson = lessons[event.companionId]?.[event.lessonIndex]
      if (!lesson) {
        return {
          state,
          accepted: false,
          correct: false,
          affectedNodeIds: [],
          explanation: `Unknown Edumon lesson ${event.companionId}[${event.lessonIndex}].`,
        }
      }
      const probeId = edumonLessonProbeId(event.companionId, event.lessonIndex)
      const actId = edumonLessonActivityId(event.companionId, event.lessonIndex)
      const probe = graph.getProbe(probeId)
      const probeResult = probe?.evaluate?.(event.choiceIndex)
      let next = state
      if (probe && probeResult) {
        next = applyProbeResult(graph, next, probe, probeResult, at)
      }
      const correct = probeResult ? probeResult.passed : event.choiceIndex === lesson.answer
      if (correct) {
        if (graph.getActivity(actId)) {
          next = applyActivityOutcome(graph, next, {
            activity: actId,
            outcome: 'success',
            score: 1.0,
            performedAt: at,
            provenance: telemetryProvenance,
          })
        }
        next = {
          ...next,
          edumonProgress: updateEdumonSummary(next.edumonProgress, (s) => {
            const cur = s.companionMasteryById[event.companionId] ?? 0
            const nextMastery = Math.max(cur, event.lessonIndex + 1)
            return {
              ...s,
              teamCompanionIds: s.teamCompanionIds.includes(event.companionId)
                ? s.teamCompanionIds
                : [...s.teamCompanionIds, event.companionId],
              companionMasteryById: { ...s.companionMasteryById, [event.companionId]: nextMastery },
            }
          }),
        }
      }
      return {
        state: next,
        accepted: true,
        correct,
        activityId: actId,
        probeResult,
        diagnosis: probeResult?.diagnosis,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: probe?.targetNodeIds ?? [edumonLessonPortalId(event.companionId, event.lessonIndex)],
        explanation: probeResult?.explanation ?? (correct ? lesson.why : `Try another prediction. ${lesson.why}`),
      }
    }

    case 'origin_attempted': {
      const d: Discovery | undefined = pairFor(event.pair[0], event.pair[1])
      if (!d) {
        return {
          state,
          accepted: false,
          correct: false,
          affectedNodeIds: [],
          explanation: `No Origins discovery recipe for pair (${event.pair[0]}, ${event.pair[1]}).`,
        }
      }
      const probeId = edumonOriginProbeId(d.id)
      const actId = edumonOriginActivityId(d.id)
      const heId = edumonOriginHyperEdgeId(d.id)
      const probe = graph.getProbe(probeId)
      const probeResult = probe?.evaluate?.(event.choiceIndex)
      let next = state
      if (probe && probeResult) {
        next = applyProbeResult(graph, next, probe, probeResult, at)
      }
      const correct = probeResult ? probeResult.passed : event.choiceIndex === d.answer
      if (correct) {
        if (graph.getActivity(actId)) {
          next = applyActivityOutcome(graph, next, {
            activity: actId,
            outcome: 'success',
            score: 1.0,
            performedAt: at,
            provenance: telemetryProvenance,
          })
        }
        next = {
          ...next,
          unlockedSynthesisIds: addUniqueSorted(next.unlockedSynthesisIds, heId),
          edumonProgress: updateEdumonSummary(next.edumonProgress, (s) => ({
            ...s,
            discoveredOriginIds: s.discoveredOriginIds.includes(d.id)
              ? s.discoveredOriginIds
              : [...s.discoveredOriginIds, d.id],
          })),
        }
      }
      return {
        state: next,
        accepted: true,
        correct,
        activityId: actId,
        probeResult,
        unlockedSynthesisId: correct ? heId : undefined,
        diagnosis: probeResult?.diagnosis,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: probe?.targetNodeIds ?? [edumonOriginPortalId(d.id)],
        explanation: probeResult?.explanation ?? (correct ? d.why : d.hint),
      }
    }

    case 'breeding_attempted': {
      const r: Recipe | undefined = recipeFor(event.parents[0], event.parents[1])
      if (!r) {
        return {
          state,
          accepted: false,
          correct: false,
          affectedNodeIds: [],
          explanation: `No Breeding recipe for parents (${event.parents[0]}, ${event.parents[1]}).`,
        }
      }
      const probeId = edumonBreedingProbeId(r.id)
      const actId = edumonBreedingActivityId(r.id)
      const heId = edumonBreedingHyperEdgeId(r.id)
      const probe = graph.getProbe(probeId)
      const probeResult = probe?.evaluate?.(event.choiceIndex)
      let next = state
      if (probe && probeResult) {
        next = applyProbeResult(graph, next, probe, probeResult, at)
      }
      const correct = probeResult ? probeResult.passed : event.choiceIndex === r.answer
      if (correct) {
        if (graph.getActivity(actId)) {
          next = applyActivityOutcome(graph, next, {
            activity: actId,
            outcome: 'success',
            score: 1.0,
            performedAt: at,
            provenance: telemetryProvenance,
          })
        }
        next = {
          ...next,
          unlockedSynthesisIds: addUniqueSorted(next.unlockedSynthesisIds, heId),
          edumonProgress: updateEdumonSummary(next.edumonProgress, (s) => ({
            ...s,
            hatchedGardenIds: s.hatchedGardenIds.includes(r.id)
              ? s.hatchedGardenIds
              : [...s.hatchedGardenIds, r.id],
          })),
        }
      }
      return {
        state: next,
        accepted: true,
        correct,
        activityId: actId,
        probeResult,
        unlockedSynthesisId: correct ? heId : undefined,
        diagnosis: probeResult?.diagnosis,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: probe?.targetNodeIds ?? [edumonBreedingPortalId(r.id)],
        explanation: probeResult?.explanation ?? (correct ? `${r.name} hatched! ${r.why}` : r.hint),
      }
    }

    case 'fieldwork_attempted': {
      const project: Project | undefined = projects.find((p) => p.id === event.projectId)
      if (!project) {
        return {
          state,
          accepted: false,
          correct: false,
          affectedNodeIds: [],
          explanation: `Unknown Fieldwork project '${event.projectId}'.`,
        }
      }
      const probeId = edumonFieldworkProbeId(project.id)
      const actId = edumonFieldworkActivityId(project.id)
      const heId = edumonFieldworkHyperEdgeId(project.id)
      const probe = graph.getProbe(probeId)
      const probeResult = probe?.evaluate?.(event.answers)
      let next = state
      if (probe && probeResult) {
        next = applyProbeResult(graph, next, probe, probeResult, at)
      }
      const correct = probeResult
        ? probeResult.passed
        : event.answers.length === project.steps.length &&
          project.steps.every((s, idx) => event.answers[idx] === s.answer)
      if (correct) {
        if (graph.getActivity(actId)) {
          next = applyActivityOutcome(graph, next, {
            activity: actId,
            outcome: 'success',
            score: 1.0,
            performedAt: at,
            provenance: telemetryProvenance,
          })
        }
        next = {
          ...next,
          unlockedSynthesisIds: addUniqueSorted(next.unlockedSynthesisIds, heId),
          edumonProgress: updateEdumonSummary(next.edumonProgress, (s) => ({
            ...s,
            completedProjectIds: s.completedProjectIds.includes(project.id)
              ? s.completedProjectIds
              : [...s.completedProjectIds, project.id],
          })),
        }
      }
      return {
        state: next,
        accepted: true,
        correct,
        activityId: actId,
        probeResult,
        unlockedSynthesisId: correct ? heId : undefined,
        diagnosis: probeResult?.diagnosis,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: probe?.targetNodeIds ?? [edumonFieldworkPortalId(project.id)],
        explanation: probeResult?.explanation ?? project.outcome,
      }
    }

    case 'battle_completed': {
      const isWinOrCatch = event.outcome === 'victory' || event.outcome === 'capture'
      let next = state
      const affected = new Set<string>()
      let primaryActId: string | undefined

      for (const pid of event.participantIds) {
        const actId = edumonBattleActivityId(pid)
        if (!primaryActId) primaryActId = actId
        if (graph.getActivity(actId)) {
          next = applyActivityOutcome(graph, next, {
            activity: actId,
            outcome: isWinOrCatch ? 'success' : 'failure',
            score: isWinOrCatch ? (event.signatureMoveUsed ? 1.0 : 0.78) : 0.25,
            performedAt: at,
            provenance: telemetryProvenance,
          })
          affected.add(edumonCompanionPortalId(pid))
          affected.add(EDUMON_INVARIANT_IDS.tacticalTurnAnticipation)
        }
      }

      if (isWinOrCatch) {
        next = {
          ...next,
          edumonProgress: updateEdumonSummary(next.edumonProgress, (s) => ({
            ...s,
            wins: s.wins + 1,
            teamCompanionIds:
              event.outcome === 'capture' && !s.teamCompanionIds.includes(event.foeId)
                ? [...s.teamCompanionIds, event.foeId]
                : s.teamCompanionIds,
          })),
        }
      }

      return {
        state: next,
        accepted: true,
        correct: isWinOrCatch,
        activityId: primaryActId,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: [...affected].sort(),
        explanation: isWinOrCatch
          ? `Recorded battle ${event.outcome} against ${species[event.foeId].name} with ${event.participantIds.length} participant(s).`
          : `Battle ended in ${event.outcome}; prior learning preserved.`,
      }
    }

    case 'companion_caught': {
      return applyGameplayEvent(
        state,
        {
          type: 'battle_completed',
          participantIds: event.participantIds,
          foeId: event.companionId,
          outcome: 'capture',
          timestamp: at,
        },
        graph,
      )
    }

    case 'companion_evolved': {
      const actId = edumonBattleActivityId(event.companionId)
      const probeId = edumonBattleProbeId(event.companionId)
      let next = state
      if (graph.getActivity(actId)) {
        next = applyActivityOutcome(graph, next, {
          activity: actId,
          outcome: 'success',
          score: 1.0,
          performedAt: at,
          provenance: telemetryProvenance,
        })
      }
      const probe = graph.getProbe(probeId)
      const probeResult = probe?.evaluate?.(SIGNATURE_BATTLE_SCENARIO[event.companionId].answer)
      if (probe && probeResult) {
        next = applyProbeResult(graph, next, probe, probeResult, at)
      }
      return {
        state: next,
        accepted: true,
        correct: true,
        activityId: actId,
        probeResult,
        feynmanTrigger: getFeynmanTeachBackTriggerForEvent(event) ?? undefined,
        affectedNodeIds: [edumonCompanionPortalId(event.companionId), EDUMON_INVARIANT_IDS.tacticalTurnAnticipation],
        explanation: `${species[event.companionId].name} evolved into ${species[event.companionId].evolution}.`,
      }
    }
  }
}

/** Convenience helper summarizing an Edumon Game's Fieldwork skill ranks without DOM access. */
export function computeEdumonFieldworkRanks(g: Game): Readonly<Record<FieldworkSkill, number>> {
  return {
    observation: fieldworkRank(g, 'observation'),
    testing: fieldworkRank(g, 'testing'),
    prediction: fieldworkRank(g, 'prediction'),
  }
}

// ---------------------------------------------------------------------------
// 8. Feynman Teach-Back Triggers & Game-Theory Strategic Hooks
// ---------------------------------------------------------------------------

export interface EdumonFeynmanTeachBackTrigger {
  readonly triggerId: string
  readonly sourceEventKind: 'lesson' | 'battle' | 'origin' | 'breeding' | 'fieldwork' | 'valley_portal'
  readonly sourceRef: string
  readonly valleyPortalKey: SunleafValleyPortalKey
  readonly companionId: CompanionId
  readonly conceptId: string
  readonly treeId: string
  readonly prompt: string
  readonly bannedJargonTokens: readonly string[]
  readonly recommendedCrossLens: DomainLens
  readonly recommendedIsomorphismId: string
}

export function getFeynmanTeachBackTriggerForValleyPortal(
  key: SunleafValleyPortalKey,
): EdumonFeynmanTeachBackTrigger {
  const spec = SUNLEAF_VALLEY_PORTAL_SPECS[key]
  const tree: FirstPrinciplesTree | undefined = getFirstPrinciplesTree(spec.feynmanTreeId)
  return {
    triggerId: `edumon.feynman.trigger.valley.${key}`,
    sourceEventKind: 'valley_portal',
    sourceRef: spec.id,
    valleyPortalKey: key,
    companionId: spec.companionIds[0],
    conceptId: tree?.targetConceptId ?? spec.primaryInvariantId,
    treeId: spec.feynmanTreeId,
    prompt: spec.teachBackPrompt,
    bannedJargonTokens: spec.bannedJargonTokens,
    recommendedCrossLens: spec.recommendedCrossLens,
    recommendedIsomorphismId: spec.recommendedIsomorphismId,
  }
}

export function listEdumonFeynmanTeachBackTriggers(): readonly EdumonFeynmanTeachBackTrigger[] {
  return SUNLEAF_VALLEY_PORTAL_KEYS.map(getFeynmanTeachBackTriggerForValleyPortal)
}

export function getFeynmanTeachBackTriggerForEvent(
  event: EdumonGameplayEvent,
): EdumonFeynmanTeachBackTrigger | null {
  switch (event.type) {
    case 'lesson_answered': {
      const key = COMPANION_PRIMARY_VALLEY_PORTAL[event.companionId]
      const base = getFeynmanTeachBackTriggerForValleyPortal(key)
      const lesson = lessons[event.companionId]?.[event.lessonIndex]
      return {
        ...base,
        triggerId: `edumon.feynman.trigger.lesson.${event.companionId}.${event.lessonIndex}`,
        sourceEventKind: 'lesson',
        sourceRef: edumonLessonPortalId(event.companionId, event.lessonIndex),
        companionId: event.companionId,
        prompt: lesson
          ? `Teach ${species[event.companionId].name} why "${lesson.title}" works in plain words without leaning on buzzwords.`
          : base.prompt,
      }
    }
    case 'battle_completed':
    case 'companion_caught':
    case 'companion_evolved': {
      const companionId: CompanionId =
        event.type === 'battle_completed'
          ? (event.participantIds[0] ?? 'luna')
          : event.companionId
      const base = getFeynmanTeachBackTriggerForValleyPortal('sparks')
      return {
        ...base,
        triggerId: `edumon.feynman.trigger.battle.${companionId}`,
        sourceEventKind: 'battle',
        sourceRef: edumonCompanionPortalId(companionId),
        companionId,
        conceptId: 'inv.nash-fixed-point-indifference',
        treeId: 'fp.mixed-nash-indifference',
        prompt: `Teach ${species[companionId].name} how reading the enemy's 3-turn cycle beats a fixed move, and why mixed tactics equalize payoffs when an opponent adapts.`,
      }
    }
    case 'origin_attempted': {
      const d = pairFor(event.pair[0], event.pair[1])
      if (!d) return null
      const key: SunleafValleyPortalKey =
        d.id === 'star'
          ? 'slopes'
          : d.id === 'magnet' || d.id === 'spark'
            ? 'sparks'
            : d.id === 'fire'
              ? 'heat'
              : 'levers'
      const base = getFeynmanTeachBackTriggerForValleyPortal(key)
      return {
        ...base,
        triggerId: `edumon.feynman.trigger.origin.${d.id}`,
        sourceEventKind: 'origin',
        sourceRef: edumonOriginPortalId(d.id),
        prompt: `Teach your companion the exact physical conditions that turn ${origins[d.pair[0]].name} + ${origins[d.pair[1]].name} into ${origins[d.id].name}, and what happens if one condition fails.`,
      }
    }
    case 'breeding_attempted': {
      const r = recipeFor(event.parents[0], event.parents[1])
      if (!r) return null
      const key: SunleafValleyPortalKey =
        r.id === 'pulse' ? 'sparks' : r.id === 'lava' ? 'levers' : 'plants'
      const base = getFeynmanTeachBackTriggerForValleyPortal(key)
      return {
        ...base,
        triggerId: `edumon.feynman.trigger.breeding.${r.id}`,
        sourceEventKind: 'breeding',
        sourceRef: edumonBreedingPortalId(r.id),
        prompt: `Teach ${r.name} in plain language how its two parent clues combine to make its garden trait work.`,
      }
    }
    case 'fieldwork_attempted': {
      const project = projects.find((p) => p.id === event.projectId)
      if (!project) return null
      const key: SunleafValleyPortalKey =
        project.id === 'nursery'
          ? 'plants'
          : project.id === 'mist'
            ? 'heat'
            : project.id === 'lift'
              ? 'levers'
              : project.id === 'rain'
                ? 'ratios'
                : project.id === 'ridge'
                  ? 'slopes'
                  : 'sparks'
      const base = getFeynmanTeachBackTriggerForValleyPortal(key)
      return {
        ...base,
        triggerId: `edumon.feynman.trigger.fieldwork.${project.id}`,
        sourceEventKind: 'fieldwork',
        sourceRef: edumonFieldworkPortalId(project.id),
        companionId: project.needs[0].id,
        prompt: `Explain to ${species[project.needs[0].id].name} and ${species[project.needs[1].id].name} how both lessons were needed together to finish ${project.title}.`,
      }
    }
  }
}

/**
 * Extracts the live battle snapshot from a pure Edumon `Game` object and runs
 * exact deterministic turn-anticipation game-theory analysis.
 * Returns null if `game.battle` is null.
 */
export function analyzeEdumonBattleSnapshot(
  game: Game,
  options: { readonly turnOverride?: number; readonly foeHpOverride?: number } = {},
): EdumonBattleTurnAnalysis | null {
  if (!game.battle) return null
  const lead = game.team.find((m) => m.id === game.lead) ?? game.team[0]
  if (!lead) return null
  const clampedMastery = Math.max(0, Math.min(3, Math.trunc(lead.mastery))) as 0 | 1 | 2 | 3
  const snap: EdumonBattleStateSnapshot = {
    companionId: lead.id,
    companionLevel: lead.level,
    companionMastery: clampedMastery,
    companionHp: lead.hp,
    companionMaxHp: maxHp(lead),
    evolved: evolved(lead),
    foeLevel: game.battle.foe.level,
    foeHp: options.foeHpOverride ?? game.battle.foe.hp,
    foeMaxHp: maxHp(game.battle.foe),
    turn: options.turnOverride ?? game.battle.turn,
    testingRank: fieldworkRank(game, 'testing'),
    observationRank: fieldworkRank(game, 'observation'),
    gardenCount: earnedGarden(game).length,
  }
  return analyzeEdumonBattleTurn(snap)
}

export interface EdumonFieldworkSynergyReport {
  readonly projectId: string
  readonly projectTitle: string
  readonly partnerIds: readonly [CompanionId, CompanionId]
  readonly shapleyByCompanion: Readonly<Record<string, Q>>
  readonly audit: ShapleyAxiomAudit
}

/**
 * Computes exact BigRational Shapley credit attribution across the two companion
 * partners required for a Sunleaf Valley Fieldwork project.
 */
export function attributeEdumonFieldworkProjectSynergy(
  projectId: string,
  options: {
    readonly soloScores?: Readonly<Record<string, QLike>>
    readonly synergyBonus?: QLike
  } = {},
): EdumonFieldworkSynergyReport {
  const project = projects.find((p) => p.id === projectId)
  if (!project) {
    throw new Error(`Unknown Edumon fieldwork project '${projectId}'`)
  }
  const [needA, needB] = project.needs
  const soloValues: Record<string, QLike> = {
    [needA.id]: options.soloScores?.[needA.id] ?? needA.lesson,
    [needB.id]: options.soloScores?.[needB.id] ?? needB.lesson,
  }
  const pairwiseSynergies: Record<string, QLike> = {
    [`${needA.id}+${needB.id}`]: options.synergyBonus ?? 4,
  }
  const { shapleyByCompanion, audit } = attributeEdumonFieldworkSynergy(
    soloValues,
    pairwiseSynergies,
  )
  return {
    projectId: project.id,
    projectTitle: project.title,
    partnerIds: [needA.id, needB.id],
    shapleyByCompanion,
    audit,
  }
}

/**
 * Scores a learner's reported prediction confidence on an Edumon lesson using
 * exact rational Brier proper scoring vs broken linear scoring.
 */
export const scoreEdumonLessonPredictionConfidence = evaluateEdumonPredictionConfidence

/**
 * Stress-tests competing Edumon physical/scientific hypotheses against adversarial
 * Nature environments using exact rational zero-sum minimax duality.
 */
export const stressTestEdumonHypothesisAgainstNature = stressTestHypothesisAgainstNature

export type { AdversarialNatureStressReport, EdumonBattleStateSnapshot, EdumonBattleTurnAnalysis }
