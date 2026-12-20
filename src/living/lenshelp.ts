// Pure helpers for the lens, kept apart so tests can load them without the stylesheet.
const LETTERS = 'ABCDEFGH'

/** The note text without its closing full stop, so a sentence can add its own. */
export const bare = (text: string) => text.trim().replace(/[.!?]+$/, '')
/** The choice a key press picks: A to H or 1 to 9, as the badges show. Null for any other key. */
export function choiceKey(key: string, count: number): number | null {
  const k = key.length === 1 ? key.toUpperCase() : ''
  const at = k ? LETTERS.indexOf(k) : -1
  const n = /^[1-9]$/.test(k) ? Number(k) - 1 : -1
  const i = at >= 0 ? at : n
  return i >= 0 && i < count ? i : null
}
/** What the result card says about the run: an exact or close reading, or null for a choice-only run. */
export function badgeFor(steps: { type: string }[], grade: 'exact' | 'close', missed: boolean) {
  const measured = steps.some((x) => x.type === 'gauge' || x.type === 'count' || x.type === 'timing')
  if (measured) return grade === 'exact' ? 'Exact reading' : 'Close reading'
  return missed ? 'Done with a hint' : null
}
/** A rock whose family is not settled yet (a look-alike with no test): never "Undefined rock". */
export const untestedRock = (family: unknown) =>
  typeof family === 'string' && family ? `${family[0].toUpperCase()}${family.slice(1)} rock` : 'Unidentified rock'
