// The calm screen's pure rules: which HUD pieces a game has earned, the kin plate's mood heart and learned icons,
// and how the page address turns the alpha on or off. No DOM here, so the rules can be tested.
import type { Game, Mon } from './game'
import { maxHp } from './game'

/** The pieces of the screen that are revealed one at a time, in the order a child usually earns them. */
export type Piece = 'kin' | 'team' | 'bag' | 'map' | 'journal'
export const PIECES: Piece[] = ['kin', 'team', 'bag', 'map', 'journal']

/** The same test as ALPHA in flags.ts, on any address: the alpha is on unless #full (or &full) is in the hash. */
export const alphaFrom = (hash: string) => !/[#&]full(?:&|$)/.test(hash)

/** True on a touch screen: no keyboard hints. */
export const isTouch = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches

const MEADOW = 'sunleaf-meadow'

/**
 * What the child has earned to see. Every rule is something the child did:
 * - kin: a kin has joined the team.
 * - team: a second kin has joined, so there is something to choose between.
 * - bag: the child picked fruit from a plant, or found a tool lying in the world (the kit starts with two).
 * - map: the child has been named a place that is not the starting meadow.
 * - journal: a sketch other than the friendship, a found name, a reading, a pattern or an explanation is written down.
 */
export function earnedPieces(g: Game, hereName?: string): Record<Piece, boolean> {
  const l = g.living
  const c = g.curiosity
  const kin = g.team.length > 0
  const left = !!c && c.places.some((id) => id !== MEADOW)
  return {
    kin,
    team: g.team.length >= 2,
    bag: !!l && (Object.keys(l.picked ?? {}).length > 0 || l.kit.length > 2),
    map: kin && (left || (!!hereName && hereName !== 'Sunleaf Meadow')),
    journal:
      kin &&
      !!(
        // The sketch of the friendship is the book's, not the journal's: the journal waits for a second thing.
        (g.play && Object.keys(g.play.firsts).some((id) => id !== 'first-friend')) ||
        ((g as { explained?: unknown[] }).explained?.length ?? 0) > 0 ||
        (l && (l.seen.length || l.known.length || l.readings.length || l.patterns.length))
      ),
  }
}

/** Pieces earned now that have not been shown yet this session: only these get the pop. */
export const newPieces = (earned: Record<Piece, boolean>, shown: ReadonlySet<Piece>) =>
  PIECES.filter((p) => earned[p] && !shown.has(p))

export type Mood = 'happy' | 'calm' | 'tired'
/** How the kin is, as a word and a heart: from its health, without a number. */
export function mood(m: Mon): { mood: Mood; hearts: 1 | 2 | 3; label: string } {
  const ratio = m.hp / Math.max(1, maxHp(m))
  if (ratio > 0.66) return { mood: 'happy', hearts: 3, label: 'Happy' }
  if (ratio > 0.33) return { mood: 'calm', hearts: 2, label: 'Calm' }
  return { mood: 'tired', hearts: 1, label: 'Tired' }
}

export interface Explained {
  kin: string
  id: string
  line: string
}
/** What a kin has learned, one icon per different idea, at most four. */
export function learnedIcons(explained: readonly Explained[] | undefined, kin: string, max = 4): string[] {
  const ids: string[] = []
  for (const e of explained ?? []) if (e.kin === kin && !ids.includes(e.id)) ids.push(e.id)
  return ids.slice(0, max)
}
