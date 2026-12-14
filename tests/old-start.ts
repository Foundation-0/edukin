// A game as it began before the Curious Valley: Spriglet on the team, no curiosity data, and lessons that grant
// instruments. Old saves still look like this when they load, so the battle, catch, fieldwork and garden rules
// they rely on are tested from here. New games start empty (see tests/curiosity-game.test.ts).
import { companion, newGame, type Game } from '../src/game'
import { restoreCuriosity } from '../src/curiosity/state'

export function oldStart(position = { x: 0, y: 0 }): Game {
  const g = newGame(position)
  delete g.curiosity
  delete g.findKit
  g.team = [companion('pip')]
  g.lead = 'pip'
  return g
}

/**
 * What loading adds to an old save, applied in place: curiosity data with every team species emerged at minute 0,
 * and the evolved mark on companions that had evolved by the old rule (three lessons and a battle).
 */
export function reloaded(g: Game): Game {
  g.curiosity = restoreCuriosity(
    undefined,
    g.team.map((m) => m.id),
  )
  // A saved encounter from the old rules counts as met.
  if (g.battle) g.curiosity.emerged[g.battle.foe.id] = 0
  for (const m of g.team) if (m.evolved === undefined && m.mastery === 3 && m.battles > 0) m.evolved = true
  return g
}
