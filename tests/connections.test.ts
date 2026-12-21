import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildEdumonGraphBundle,
  edumonBreedingHyperEdgeId,
  edumonFieldworkHyperEdgeId,
  edumonLessonActivityId,
  edumonOriginHyperEdgeId,
  hydrateFromEdumonSave,
} from '../src/backend/edumon-bridge'
import { UnifiedConceptGraph } from '../src/backend/graph'
import { recipes } from '../src/breeding'
import { newGame } from '../src/game'
import { oldStart } from './old-start'
import { discoveries } from '../src/origin-rules'
import { projects } from '../src/projects'
import { insights, learningGraph } from '../src/sky/learning'

const graph = UnifiedConceptGraph.fromBundle(buildEdumonGraphBundle())

// The journal follows these edges to choose a portrait and a playable action.
// Guard the mapping while the learning backend and game evolve independently.
test('Living collection links every picture to the actual playable prerequisites', () => {
  function pair(edge: string) {
    return graph.getHyperEdge(edge)!.sources.map((source) => graph.getPortal(source)!.edumonRef!)
  }
  for (const p of projects) {
    assert.deepEqual(
      pair(edumonFieldworkHyperEdgeId(p.id)).map((ref) => ({
        id: ref.companionId,
        lesson: ref.lessonIndex! + 1,
      })),
      p.needs,
    )
  }
  for (const r of recipes) {
    assert.deepEqual(
      pair(edumonBreedingHyperEdgeId(r.id)).map((ref) => ref.childId ?? ref.companionId),
      r.parents,
    )
  }
  for (const d of discoveries) {
    assert.deepEqual(
      pair(edumonOriginHyperEdgeId(d.id)).map((ref) => ref.originId),
      d.pair,
    )
  }
  const beacon = learningGraph.getHyperEdge('sky.stormcrown')!
  assert.deepEqual(
    [...beacon.sources, beacon.target].map((id) => learningGraph.getNode(id)!.title),
    insights.map((idea) => idea.title),
  )
})

test('The journal recognizes a learned lesson without granting its project or descendants', () => {
  const g = oldStart()
  g.team[0].mastery = 1
  g.completedProjects = ['nursery']
  g.garden = ['grove']
  g.origins = ['melt']
  const before = structuredClone(g)
  const { summary, appliedActivityIds } = hydrateFromEdumonSave(g, { graph })
  assert.ok(appliedActivityIds.includes(edumonLessonActivityId('pip', 0)))
  assert.ok(!appliedActivityIds.includes(edumonLessonActivityId('pip', 1)))
  assert.deepEqual(summary.completedProjectIds, [])
  assert.deepEqual(summary.hatchedGardenIds, [])
  assert.deepEqual(summary.discoveredOriginIds, [])
  assert.deepEqual(g, before)
})
