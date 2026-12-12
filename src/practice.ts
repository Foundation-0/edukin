import { getFeynmanTeachBackTriggerForEvent } from './backend/edumon-bridge'
import type { Game } from './game'
import { lessons } from './lessons'
import { scienceRoute } from './route-science'

export function practiceDetail(g: Game, nodeId: string) {
  const m = g.team.find((m) => nodeId.slice(0, -1) === m.id)
  const n = Number(nodeId.slice(-1))
  if (!m || !Number.isInteger(n) || n < 1 || n > m.mastery) return
  const pending = [0, 1].filter((i) => !g.applied?.includes(nodeId + '-' + i))
  const trigger = getFeynmanTeachBackTriggerForEvent({
    type: 'lesson_answered',
    companionId: m.id,
    lessonIndex: n - 1,
    choiceIndex: lessons[m.id][n - 1].answer,
  })
  return {
    applied: 2 - pending.length,
    next: pending.length ? scienceRoute(m.id, n, 1 + pending[0] * n)!.goal : '',
    prompt: trigger?.prompt ?? '',
  }
}
