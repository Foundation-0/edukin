import type { ScienceRoute } from '../route-science'
import { UnifiedConceptGraph } from '../backend/graph'
import type { InvariantNode } from '../backend/types'
import { q, vec, veq } from '../backend/canon/exact'
import { checkIntegerIdentity } from '../backend/aletheia/oracles'

export const insights = [
  {
    title: 'Scoop Power',
    fact: 'Each scoop lifts one drop per turn. Double the scoops and you double the water.',
    hint: 'Multiply scoops by turns to count the drops.',
  },
  {
    title: 'Equal Share',
    fact: 'Pouring between tanks moves water without changing the total.',
    hint: 'Divide the total by three to find each tank’s share.',
  },
  {
    title: 'Mirror Light',
    fact: 'Matching lanterns come in pairs. The middle lantern can shine alone.',
    hint: 'For an odd count, light the middle lantern.',
  },
  {
    title: 'Beacon Song',
    fact: 'Three scoops make nine drops in three turns. Each tank gets three drops, enough for three lights in a row.',
    hint: 'Pump nine drops, share them evenly, then mirror the lights.',
  },
]

const laws = [
  ['product', 'volume = scoops × turns'],
  ['share', 'left = middle = right = volume / 3'],
  ['reflection', 'light(i) = light(4 − i)'],
  ['beacon', 'sum(lights) = scoops × turns / 3 under equal sharing and reflection'],
]
const nodes: InvariantNode[] = insights.map(({ title, fact }, i) => ({
  id: 'sky.' + laws[i][0],
  kind: 'invariant',
  title,
  summary: fact,
  structuralStatement: laws[i][1],
  complexityTier: i === 3 ? 2 : 1,
  spineIds: ['balance-flow-spectral-ml'],
  decay: { disuse: { decayClass: 'D', halfLifeDays: 365, retentionFloor: 0.5 } },
}))

export const learningGraph = new UnifiedConceptGraph({
  nodes,
  hyperEdges: [
    {
      id: 'sky.stormcrown',
      edgeType: 'composition',
      sources: nodes.slice(0, 3).map((n) => n.id),
      target: nodes[3].id,
      synthesisCondition: 'Win the three island encounters to repair the beacon.',
    },
  ],
})

// A win supplies binary game progress. It is not a measured learner score.
export function available(i: number, completed: number[]): boolean {
  if (!Number.isInteger(i) || !nodes[i]) return false
  const mastery = Object.fromEntries(nodes.map((node, j) => [node.id, Number(completed.includes(j))]))
  return learningGraph
    .getSynthesisReadiness(mastery, { defaultRequiredMastery: 1 })
    .every((gate) => gate.targetNodeId !== nodes[i].id || gate.status === 'ready')
}

export type Tanks = [number, number, number]
export function pour(tanks: Tanks, from: number, to: number): Tanks {
  const next: Tanks = [...tanks]
  if (next[from] > 0 && next[to] < 8 && Math.abs(from - to) === 1) {
    next[from]--
    next[to]++
  }
  return next
}

export function pumped(scoops: number, turns: number) {
  return q(scoops).mul(turns)
}

export function balanced(tanks: Tanks, drops: number): boolean {
  const share = q(drops, 3)
  return veq(vec(tanks), [share, share, share])
}

export function mirrored(lights: boolean[]): boolean {
  return (
    lights.length === 5 &&
    checkIntegerIdentity(
      (i) => BigInt(lights[Number(i)]),
      (i) => BigInt(lights[4 - Number(i)]),
      [0n, 1n],
    )
  )
}

// Charged moves give the pilot a new instance of the repair they made.
// Both paths land a hit. Only the one that meets the target earns extra power.
export function skyRoute(island: number, turn: number): ScienceRoute {
  const n = 2 + (turn % 4)
  const drops = 3 * n
  const target = island === 3 ? turn % 3 : island
  const paths: ScienceRoute['paths'] =
    target === 0
      ? ([n, n + 1].map((scoops) => {
          const count = pumped(scoops, 3).toNumber()
          return {
            label: scoops + ' × 3',
            feedback: count + ' drops reach the orchard.',
            bonus: count === drops,
          }
        }) as ScienceRoute['paths'])
      : target === 1
        ? ([n, n - 1].map((share) => ({
            label: share + ' each',
            feedback: share * 3 + ' of ' + drops + ' drops shared.',
            bonus: balanced([share, share, share], drops),
          })) as ScienceRoute['paths'])
        : ([
            [true, false, true, false, true],
            [true, true, false, false, true],
          ].map((lamps) => {
            const match = mirrored(lamps)
            return {
              label: lamps.map((on) => (on ? '●' : '○')).join(''),
              bonus: match,
              feedback: match ? 'Both pairs match across the center.' : 'The inner pair does not match.',
            }
          }) as ScienceRoute['paths'])
  if ((island + turn) % 2) paths.reverse()
  return {
    goal: [`Pump exactly ${drops} drops`, `Share ${drops} drops among 3 pools`, 'Mirror the lanterns'][
      target
    ],
    paths,
  }
}
