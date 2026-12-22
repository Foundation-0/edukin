/**
 * The plain words a valley event's goal line and end card use. The same moment rules run at the valley's own places
 * (beehives on the heath, willow nests on the bank, willow cuttings by the pond) and anywhere else (the older orchard,
 * seed beds and seedlings), so the words follow what the goal protects.
 */
import { species } from '../game'
import { CUTTINGS } from './places'
import { CALM_TEACH, GOAL_REACTIONS, TEACH } from './teach'
import type { Effect, Goal, Moment, Need, Point } from './types'

const cuttings = (goal: Extract<Goal, { kind: 'frost' }>) => goal.seedlings.length > 0 && goal.seedlings[0].at.x === CUTTINGS[0].x && goal.seedlings[0].at.y === CUTTINGS[0].y

/** The goal line: a title with the share saved, and a short line under it. */
export function goalWords(goal: Exclude<Goal, { kind: 'calm' }>, score: number): { title: string; sub: string } {
  const pc = Math.round(score * 100)
  if (goal.kind === 'fire') {
    const hives = goal.areas[0]?.name === 'the beehives'
    return hives ? { title: `Beehives safe ${pc}%`, sub: 'Keep the fire off the beehives' } : { title: `Orchard safe ${pc}%`, sub: 'Keep the fire off the orchard' }
  }
  if (goal.kind === 'flood') {
    const nests = goal.areas[0]?.name === 'the willow nests'
    return nests ? { title: `Nests dry ${pc}%`, sub: 'Keep the river off the willow nests' } : { title: `Beds dry ${pc}%`, sub: 'Keep the river off the seed beds' }
  }
  const alive = goal.seedlings.filter((s) => !s.lost).length
  const noun = cuttings(goal) ? 'Cuttings' : 'Seedlings'
  return { title: `${noun} ${alive} of ${goal.seedlings.length}`, sub: 'Help them through the hard frost' }
}

/** Where the thing a moment is about stands, and a short word for it: what the arrow at the screen's edge says when it is out of sight. */
export function goalPlace(f: Moment): { at: Point; word: string } | null {
  const goal = f.goal
  if (goal.kind === 'calm') {
    const w = f.units.find((u) => u.key === goal.wild)
    return w ? { at: w.pos, word: species[w.species].name } : null
  }
  if (goal.kind === 'frost') {
    const n = goal.seedlings.length
    return n ? { at: { x: goal.seedlings.reduce((a, s) => a + s.at.x, 0) / n, y: goal.seedlings.reduce((a, s) => a + s.at.y, 0) / n }, word: cuttings(goal) ? 'Cuttings' : 'Seedlings' } : null
  }
  const a = goal.areas[0]
  return a ? { at: a.at, word: AREA_WORD[a.name] ?? 'Look' } : null
}
const AREA_WORD: Record<string, string> = { 'the beehives': 'Beehives', 'the orchard': 'Orchard', 'the willow nests': 'Nests', 'the seed beds': 'Beds' }

/** What could be seen side by side: a helped one that came through next to a bare one that froze. Empty when it was not so. */
function beside(goal: Extract<Goal, { kind: 'frost' }>): string {
  const lost = goal.seedlings.filter((s) => s.lost),
    up = goal.seedlings.filter((s) => !s.lost)
  if (!lost.length || !up.length || lost.some((s) => s.cover > 0 || s.spray > 0 || s.rock)) return ''
  const froze = lost.length === 1 ? 'The bare one froze.' : 'The bare ones froze.'
  if (up.every((s) => s.cover > 0)) return ` The covered ones did not freeze. ${froze}`
  if (up.every((s) => s.spray > 0)) return ` The ones your kin sprayed came through. ${froze}`
  return ''
}

/** The end card: a title and one line saying what was saved. */
export function endWords(goal: Exclude<Goal, { kind: 'calm' }>, won: boolean, score: number): { title: string; line: string } {
  const pc = Math.round(score * 100)
  if (goal.kind === 'fire') {
    if (goal.areas[0]?.name === 'the beehives') return { title: won ? 'The beehives are safe' : 'The beehives burned', line: `${pc}% of the heath round the hives did not burn.` }
    return { title: won ? 'The orchard is safe' : 'The orchard burned', line: `${pc}% of the orchard did not burn.` }
  }
  if (goal.kind === 'flood') {
    if (goal.areas[0]?.name === 'the willow nests') return { title: won ? 'The willow nests stayed dry' : 'The water reached the willow nests', line: `${pc}% of the ground round the nests stayed dry.` }
    return { title: won ? 'The seed beds stayed dry' : 'The water reached the seed beds', line: `${pc}% of the beds stayed dry.` }
  }
  const alive = goal.seedlings.filter((s) => !s.lost).length
  const noun = cuttings(goal) ? 'willow cuttings' : 'seedlings'
  return {
    title: won ? (cuttings(goal) ? 'The cuttings came through the hard frost' : 'The seedlings came through the hard frost') : 'The frost was too hard',
    line: `${alive} of ${goal.seedlings.length} ${noun} saved.${beside(goal)}`,
  }
}

/** What the Leave button says about what is left behind (true for every goal: nothing more was done). */
export function leftWords(kind: Goal['kind']): string {
  if (kind === 'calm') return 'It went off to rest. You can help it another time.'
  if (kind === 'fire') return 'Your kin are resting. The fire goes on without you.'
  if (kind === 'flood') return 'Your kin are resting. The river goes on without you.'
  return 'Your kin are resting. The night goes on without you.'
}

/**
 * The true cause of a win, only from what really happened in the moment: the reaction the team set off that serves the
 * goal (a calm by the fix that met its need). Nothing is said that was not seen. Frost can name several.
 */
export function causeLines(kind: Goal['kind'], need: Need | undefined, happened: string[], helped: Effect[], teamActed: boolean): string[] {
  if (!teamActed) return []
  if (kind === 'calm') {
    for (const fx of helped) {
      const t = need ? CALM_TEACH[need + ':' + fx] : undefined
      if (t) return [t.right]
    }
    return []
  }
  const seen = new Set(happened)
  const ids = (GOAL_REACTIONS[kind] ?? []).filter((id) => seen.has(id) && TEACH[id])
  return ids.slice(0, kind === 'frost' ? 2 : 1).map((id) => TEACH[id].right)
}
