# Edumon unified learning backend

This backend is a headless TypeScript engine that connects Edumon valley gameplay to science, math, engineering, game theory, and machine learning. It tracks what a learner knows, tests predictions with runnable checks, repairs misconceptions, and plans the next study step without any browser or screen code. Game screens, automated tests, and command tools import it directly from `src/backend/index.ts`.

## How the graph removes subject walls

Traditional courses split science and math into separate boxes that rarely talk to each other. This backend separates three kinds of records inside `UnifiedConceptGraph` so one underlying rule can show up across many fields.

| Record type | What it holds | Concrete example |
| --- | --- | --- |
| `SubstrateNode` | Base human capacities that support later learning | Observation, attention, memory, arithmetic, curiosity |
| `InvariantNode` | A shared structural or mathematical rule written without subject labels | Rate limits, flux balance, matrix conditioning, saddle duality |
| `DomainPortal` | A concrete experiment, game activity, or real problem linked to a shared rule | Leaf Kitchen, Soup Spoons, GPS Satellite Drift, Muon optimization |

Connections between records carry strict types instead of loose tags. A `prerequisite` edge marks study order, and a `substrate_support` edge shows which base capacity accelerates a topic. An `isomorphism` edge requires a registered runnable map (`ExecutableIsomorphism`) that translates states and steps between two fields and proves both sides agree.

A `boundary_obstruction` edge records where a simple rule breaks down and stores a minimal failing example. Multi-parent synthesis rules use `HyperEdge` records, such as Edumon Origins pairs with explicit temperature and pressure conditions or two-companion Fieldwork projects.

## Module layout

All backend code lives under `src/backend/` and leaves existing MVP screens, styles, sprites, and gameplay files untouched.

| Path | Responsibility |
| --- | --- |
| `src/backend/types.ts` | Shared TypeScript types for nodes, edges, probes, activities, and plain JSON learner state |
| `src/backend/graph.ts` | Immutable `UnifiedConceptGraph` store, contract validator, cycle checks, subgraph extraction, and unification views |
| `src/backend/edumon-bridge.ts` | DOM-free adapter mapping Edumon companions, lessons, battles, Origins, Breeding, and Fieldwork plus save hydration |
| `src/backend/metamap/` | 9 substrates, 149 cross-domain skills, 72 multi-tier activities, mastery and decay math, orientation, daily loop, and path planner |
| `src/backend/aletheia/` | Exact `BigInt` rational math (`Q`), exact/sampled/anchor/transfer oracles, runnable isomorphism verifier, and misconception repair |
| `src/backend/canon/` | Five math and machine learning spines from elementary rates to Muon, Shampoo, FP8 training, rANS coding, RoPE/YaRN, and token merging |
| `src/backend/natsci/` | Physics, optics, gravity, chemistry, materials, industrial heat/structures, and human physiology models with exact checks |
| `src/backend/feynman/` | First-principles derivation trees, dimensional and limiting-case checks, four-step Feynman teach-back, and game theory mechanics |
| `src/backend/engine.ts` | Top-level `UnifiedLearningEngine` uniting all bundles, oracles, planners, teach-back tools, and versioned snapshots |
| `src/backend/index.ts` | Public package barrel exporting the engine factory, graph classes, domain adapters, and types |

## Connecting Edumon MVP gameplay

The adapter in `src/backend/edumon-bridge.ts` reads pure game data from `src/game.ts`, `src/lessons.ts`, `src/origin-rules.ts`, `src/breeding.ts`, `src/fieldwork.ts`, `src/projects.ts`, `src/land.ts`, and `src/sites.ts`. None of those files touch browser globals at load time, so the adapter runs cleanly inside Node and browser bundlers.

Every Sunleaf Valley activity feeds structured evidence into the shared graph. Six valley entry portals (`ratios`, `slopes`, `heat`, `plants`, `levers`, and `sparks`) anchor companion lessons, battles, Origins discoveries, Breeding recipes, and Fieldwork projects to subject-free rules.

Answering one of the 18 companion lessons updates the lesson portal, its valley entry portal, and its shared rule. Wrong choices return a structured repair showing which physical condition was missed.

Origins discoveries store explicit physical assumptions on their `HyperEdge` records, such as normal pressure and an inert atmosphere for melting pure iron above 1,538 C. Breeding recipes track multi-generation traits up to Caldera cellulose polymerization, and Fieldwork projects link two companion lessons into one shared application check.

Four helper groups keep existing player saves compatible and connect valley play to teach-back and game theory:

- `hydrateFromEdumonSave` reads an existing `Game` object or saved JSON string, applies the same lineage checks as `src/game.ts`, and builds a plain JSON `LearnerState` without mutating the save.
- `applyGameplayEvent` converts live game events (lessons, battles, Origins, Breeding, Fieldwork, captures, evolutions) into mastery updates, probe evaluations, synthesis unlocks, and a ready Feynman teach-back trigger (`feynmanTrigger`).
- `getFeynmanTeachBackTriggerForEvent` and `getFeynmanTeachBackTriggerForValleyPortal` map valley gameplay directly onto registered `FirstPrinciplesTree` prompts.
- `analyzeEdumonBattleSnapshot`, `attributeEdumonFieldworkProjectSynergy`, `scoreEdumonLessonPredictionConfidence`, and `stressTestEdumonHypothesisAgainstNature` expose exact rational game-theory checks for battles, two-partner credit sharing, honest confidence scoring, and worst-case testing against Nature.

## Verification, fragility, and misconception repair

Practicing a topic inside only one domain raises local skill while keeping its `fragility` score high. A learner cannot fake cross-domain understanding by repeating the same valley lesson or drill. Fragility drops only when the learner demonstrates the same shared rule in a second domain lens or passes a `transfer` probe backed by a runnable isomorphism.

Four oracle classes evaluate learner submissions:

| Oracle class | How it checks a submission |
| --- | --- |
| `exact` | Uses arbitrary-precision `BigInt` rationals with zero floating-point tolerances and checks that tampered answers fail |
| `sampled` | Runs deterministic seeded trials (`SplitMix64`) on held-out inputs against matched random nulls so noise cannot pass |
| `anchor` | Compares learner predictions against reference physical or dynamical steppers |
| `transfer` | Translates a state from one domain lens to another via an `ExecutableIsomorphism` and checks that both dynamics agree |

When a learner submits a broken rule, the engine avoids returning a bare pass/fail flag. It runs regime tomography and Law 2b Steelman repair (`diagnoseHypothesis`) to separate careless slips from real boundary errors, return a minimal counterexample, name the smaller regime where the learner's rule still holds, and point to the missing assumption needed to generalize.

## First principles, Feynman teach-back, and game theory

The `feynman` module adds three learning tools that work across all spines:

- **First-principles breakdown**: `drillDownToAxiomGap` walks down a concept's `FirstPrinciplesTree` from a failed advanced topic (such as Muon optimization, counter-flow heat exchangers, thick-walled pressure vessels, Nernst membrane voltage, or Nash equilibrium) to find the deepest unmastered axiom. Dimensional and limiting-case checks catch broken formulas immediately.
- **Four-step Feynman teach-back**: `evaluateTeachBack` checks a learner's plain-language causal explanation. It flags ungrounded jargon terms (such as using "entropy" or "conditioning" without stating the conserved quantities or rates), finds missing or reversed causal steps against the derivation tree, routes gaps back to a concrete Sunleaf Valley experiment or MetaMap activity, and checks re-expression in a second domain lens.
- **Game theory mechanics**: Exact rational calculators verify mixed-strategy Nash equilibria, minimax saddle-point duality, evolutionary replicator dynamics linked to mirror descent, Braess's paradox routing counterexamples, Shapley credit sharing for two-companion Fieldwork, and proper scoring rules (Brier and log-loss) that reward honest confidence predictions.

## Top-level runtime API

Call `createUnifiedLearningEngine(options)` from `src/backend/index.ts` to build and validate the merged graph across MetaMap, Canon, NatSci, Feynman, and Edumon. The default merged graph validates with 0 errors and 0 warnings across 386 nodes (9 substrates, 78 invariants, 299 portals), 1,375 edges, 32 hyperedges, 127 activities, 28 executable isomorphisms, and 103 probes.

| Method | Plain-language purpose |
| --- | --- |
| `createLearner(options)` | Creates a fresh, plain JSON `LearnerState` stamped with schema `version: 1` |
| `hydrateEdumonSave(save, options)` | Seeds a `LearnerState` from an existing Edumon `Game` object or JSON save string |
| `hydrateMetaMapLedger(meta, ledger, asOf)` | Projects a MetaMap event ledger into a unified `LearnerState` with band and channel accounting |
| `advanceTime(state, newAsOf)` | Applies retention-floor time decay forward to `newAsOf` without erasing personal peaks |
| `recordActivity(state, input)` | Applies an Edumon, MetaMap, or lab activity outcome across target portals, shared rules, and substrates |
| `ingestEdumonEvent(state, event)` | Translates a live valley gameplay event into updated mastery, synthesis unlocks, diagnostics, and a teach-back trigger |
| `evaluateProbe(state, probeId, submission)` | Runs an exact, sampled, anchor, or transfer probe and updates mastery, fragility, and verified bridges |
| `verifyCrossDomainTransfer(state, isomorphismId, options)` | Executes an `ExecutableIsomorphism` check and unlocks cross-lens mastery propagation when it passes |
| `diagnoseHypothesis(input)` | Runs Law 2b Steelman misconception repair and returns a minimal counterexample plus valid sub-regime |
| `evaluateTeachBack(state, submission)` | Runs the four-step Feynman teach-back gate and updates mastery and fragility when plain-language transfer succeeds |
| `drillDownFirstPrinciples(conceptOrTreeId, state)` | Traces a failed advanced concept down its axiom tree to locate the deepest missing step |
| `analyzeBattleTurn(input)` | Runs exact battle-turn move anticipation from a live `Game` object or battle snapshot |
| `stressTestAgainstNature(hyps, envs, losses)` | Runs exact rational zero-sum minimax testing of learner hypotheses against worst-case Nature environments |
| `attributeFieldworkSynergy(input)` | Computes exact rational Shapley credit attribution and axiom checks for two-partner Fieldwork or coalitions |
| `scorePredictionConfidence(trueBelief, reported)` | Compares strictly proper Brier reward against overconfidence-inducing linear scoring |
| `startOrientation(options)` | Starts a cold-start adaptive diagnostic picking high-information graph cutpoints |
| `answerOrientation(orientation, response)` | Records an orientation answer, updates posterior estimates, and returns the next best question |
| `applyOrientation(orientation, baseState)` | Materializes orientation posteriors into a `LearnerState` ready for daily loop planning |
| `buildDailyLoop(state, options)` | Builds a time-budgeted study plan mixing frontier steps, spaced review, multi-parent syntheses, and transfer checks |
| `planJourneyToConcept(targetNodeId, state)` | Traces a step-by-step route from Sunleaf Valley and base substrates up to any frontier target |
| `inspectConceptUnification(nodeId)` | Lists every domain lens, runnable isomorphism bridge, base substrate, and boundary obstruction for one concept |
| `discoverCrossLensBridges(focusNodeId)` | Finds cross-lens transfer links backed by shared invariants or executable isomorphisms |
| `getSynthesisReadiness(state, options)` | Ranks ready, locked, and completed multi-parent `HyperEdge` syntheses |
| `serializeLearnerState(state)` | Encodes `LearnerState` to deterministic versioned JSON |
| `deserializeLearnerState(json)` | Validates and migrates a JSON snapshot back into a lossless `LearnerState` |

## Headless usage example

```ts
import { createUnifiedLearningEngine } from './src/backend'
import { newGame } from './src/game'

const engine = createUnifiedLearningEngine()
const hydrated = engine.hydrateEdumonSave(newGame(), { learnerId: 'player-1' })

const afterLesson = engine.ingestEdumonEvent(hydrated.state, {
  type: 'lesson_answered',
  companionId: 'pip',
  lessonIndex: 0,
  choiceIndex: 1,
})

const journey = engine.planJourneyToConcept('inv.spectral-steepest-muon', afterLesson.state)
const daily = engine.buildDailyLoop(afterLesson.state, { timeBudgetMinutes: 25 })
const snapshot = engine.serializeLearnerState(afterLesson.state)
const restored = engine.deserializeLearnerState(snapshot)
```

## Verification commands

Run all TypeScript checks, unit tests, adversarial tests, and production builds from the repository root:

```bash
npx tsc --noEmit
npm test
npm run build
```

Run the clean-room Python mathematical cross-checker under all three runtime modes:

```bash
python3 -I -B tools/verify-aletheia-backend.py
python3 -I -O -B tools/verify-aletheia-backend.py
python3 -I -B -W error tools/verify-aletheia-backend.py
```
