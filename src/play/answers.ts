/**
 * What a hand does to each kind of thing, and how the thing answers, before any closer look through the lens.
 * Rules and words only; `view.ts` plays them.
 *
 * What is true here:
 * - Rock rings when its grains are locked tight together, and thuds when it is made of loose, weakly glued grains with
 *   gaps between them. Geologists knock on rock to hear which it is.
 * - Mushrooms let their spores fall from under the cap. They are finer than flour, and the slightest air carries them
 *   off. The three kinds in the valley all have white spores.
 * - Beetles and woodlice hide under dead wood, where it is dark and damp, and hurry back into the dark.
 */
import type { Specimen, TaxonId } from '../living/types'

export type Answer = 'leaves' | 'brush' | 'ring' | 'thud' | 'wood' | 'splash' | 'spores' | 'roll'

/** Structures a hand can do something to. The cottage and the signpost have doors and words of their own. */
const BUILT: Partial<Record<TaxonId, Answer>> = {
  fence: 'wood',
  bridge: 'wood',
  waterwheel: 'wood',
  standingstone: 'ring',
  steppingstones: 'ring',
  // Cut from gritstone, a coarse sandstone.
  millstone: 'thud',
  deadlog: 'roll',
}

/** How a specimen answers a hand, or nothing when it is not a thing to touch. */
export function answerOf(s: Pick<Specimen, 'kind' | 'taxon' | 'rock'>): Answer | undefined {
  switch (s.kind) {
    case 'tree':
    case 'shrub':
      return 'leaves'
    case 'flower':
    case 'moss':
      return 'brush'
    case 'water':
      return 'splash'
    case 'fungus':
      return 'spores'
    case 'rock':
      return grainy(s) ? 'thud' : 'ring'
    default:
      return BUILT[s.taxon]
  }
}
/** Sandstone and limestone: grains glued together, not grown into each other. */
const grainy = (s: Pick<Specimen, 'taxon'>) => s.taxon === 'sandstone' || s.taxon === 'limestone'

const VERB: Record<Answer, string> = {
  leaves: 'Shake',
  brush: 'Brush',
  ring: 'Knock on',
  thud: 'Knock on',
  wood: 'Knock on',
  splash: 'Dip a hand in',
  spores: 'Blow on',
  roll: 'Roll',
}
/** The word for it on the button. */
export function touchVerb(s: Pick<Specimen, 'kind' | 'taxon' | 'rock'>): string | undefined {
  if (s.kind === 'shrub') return 'Rustle'
  if (s.taxon === 'bridge') return 'Stamp on'
  const a = answerOf(s)
  return a && VERB[a]
}

/** The colour of the grains a soft rock sheds. */
export const GRAIN: Partial<Record<TaxonId, string>> = { sandstone: '#d9b27a', limestone: '#e6dfc8', millstone: '#c9b48c' }

/** Two sounds make a question: true once the player has knocked on something that rang and something that did not. */
export const heardBoth = (tally: Record<string, number>) => (tally.rang ?? 0) > 0 && (tally.thud ?? 0) > 0
