/**
 * What a note picked, worked out once. Rules only, so it runs in the node tests. See docs/stir.md.
 *
 * Which of a crowd of things a note picks never changes while the note lasts: only how far through its answer each
 * one is. So a crowd of thousands (every blade of grass in view) is gone through once for each note and the few it
 * picked are remembered until the note has died away, instead of the whole crowd being asked again every frame.
 */
import type { Hit } from './stream'

/**
 * Remembers what `make` worked out for each note still being answered, and forgets it when the note is no longer
 * among those asked about. `serves`, when given, says whether what was kept still does (the view has not moved off
 * it); when it does not, it is made again. `c` is whatever `make` needs to know about the moment.
 *
 * The list it gives back is in the order of `hits` and is used again on the next call: read it, do not keep it.
 */
export function keeper<T, C = undefined>(
  make: (hit: Hit, c: C) => T,
  serves?: (kept: T, c: C) => boolean,
): (hits: readonly Hit[], c: C) => readonly T[] {
  const kept = new Map<number, T>(),
    out: T[] = []
  return (hits, c) => {
    if (kept.size > hits.length)
      for (const n of kept.keys()) {
        let live = false
        for (let i = 0; i < hits.length && !live; i++) live = hits[i].n === n
        if (!live) kept.delete(n)
      }
    out.length = 0
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i]
      let t = kept.get(hit.n)
      if (t === undefined || (serves && !serves(t, c))) kept.set(hit.n, (t = make(hit, c)))
      out.push(t)
    }
    return out
  }
}
