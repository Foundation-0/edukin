// The words on the card when a kin has grown. They are built from the save, so the card only ever says what this
// child really did. Pure: no DOM.
import type { Game, Id } from '../game'
import { TOLD_TO_GROW } from './emergence'
import { LORE } from './lore'

export interface Grew {
  /** What the child told this kin, in the child's own words: the different things that let it grow. */
  told: string[]
  /** The long story line, only when every pattern it speaks of is in the field book. */
  story?: string
  /** How the kin is different now. */
  close: string
}

/**
 * What to say about how `id` grew. The first two different things it was told are the ones the growing rule counted
 * (see `understoodBy`), so watching the moment again later tells the same story.
 */
export function grewBy(g: Game, id: Id): Grew {
  const lines = new Map<string, string>()
  for (const e of g.explained ?? []) if (e.kin === id && !lines.has(e.id)) lines.set(e.id, e.line)
  const found = g.living?.patterns ?? []
  const lore = LORE[id]
  return {
    told: [...lines.values()].slice(0, TOLD_TO_GROW),
    ...(lore.evolvePatterns.every((p) => found.includes(p)) ? { story: lore.evolveLine } : {}),
    close: lore.grows,
  }
}
