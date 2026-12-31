/**
 * The squirrel's hollow, without drawing. The finger is a breath of air, never a hand: where it moves, fur and leaves stir.
 *
 *   const h = hollow({ tree: false })   // tree: the child already knows what grows out of an acorn
 *   h.air(x, y)                         // the finger is here now (places of the round picture, whose hole has the radius 97)
 *   h.puff(x, y)                        // it has just come down: one small puff
 *   h.lift()                            // it is gone
 *   h.step()                            // 1/60 s
 *   h.news()                            // lines to be said
 *
 * Four things answer, in any order, each within two seconds: the tail, an acorn, the leaves at the edge, and stillness.
 * Nothing wakes the squirrel for good, nothing can go wrong, and nothing says how many there are.
 */
export type Place = [number, number]
export const DT = 1 / 60
export const LINES = {
  tail: 'Its tail is its blanket.',
  nut: ['It buries them one by one,', 'and remembers many of the places.'],
  leaf: ['This one it forgot.', 'A forgotten acorn can become an oak.'],
  bye: ['Real ones too: look and keep still.', 'Let them sleep.'],
}
/** The tail as it lies, from the root to the tip on the nose; the three acorns of the store; the heap of leaves at the edge. */
export const TAIL: Place[] = [[56, 36], [58, 52], [38, 66], [10, 69], [-16, 65], [-33, 54]], NUTS: Place[] = [[-59, 40], [-52, 55], [-67, 52]], LEAF: Place = [62, 59], REST = 1
/** How near the finger must be: every place is a good deal more than 40 px wide on a phone. */
const WIDE = { tail: 15, nut: 17, leaf: 22 }
const seg = (x: number, y: number, a: Place, b: Place) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) }
export const over = (x: number, y: number): 'tail' | 'nut' | 'leaf' | '' => {
  if (Math.hypot(x - LEAF[0], (y - LEAF[1]) * 0.8) < WIDE.leaf) return 'leaf'
  if (NUTS.some(([a, b]) => Math.hypot(x - a, y - b) < WIDE.nut)) return 'nut'
  for (let i = 1; i < TAIL.length; i++) if (seg(x, y, TAIL[i - 1], TAIL[i]) < WIDE.tail) return 'tail'
  return ''
}
/** How long each answer takes, in seconds. */
export const LONG = { tail: 3.4, nut: 3.2, leaf: 1.6, eye: 2.4 }
export const hollow = (o: { tree?: boolean } = {}) => {
  let at: Place | null = null, from: Place = [0, 0], calm = 0, looked = false, wait = 0
  const said = new Set<string>(), line: string[] = [], out: string[] = []
  const h = {
    /** Seconds since each thing began to answer; under 0 it is at rest. The leaves stay where the air has laid them. */
    tail: -1, nut: -1, leaf: -1, eye: -1,
    /** The acorn that is being fetched, and how many already lie under the chin. */
    which: 0, under: 0,
    /** The air: where it is, how fast it goes (units a second), and how strong the last puff still is. */
    x: 0, y: 0, vx: 0, vy: 0, puffs: 0,
    /** A puff on the back or the ears: they twitch. */
    ear: 0,
    air(x: number, y: number) { if (at) { h.vx += (x - at[0]) * 9; h.vy += (y - at[1]) * 9; const v = Math.hypot(h.vx, h.vy); if (v > 260) { h.vx *= 260 / v; h.vy *= 260 / v } } at = [x, y]; h.x = x; h.y = y; if (Math.hypot(x - from[0], y - from[1]) > 5) { from = [x, y]; calm = 0; looked = false; h.meet(x, y) } },
    puff(x: number, y: number) { at = from = [x, y]; h.x = x; h.y = y; calm = 0; looked = false; h.puffs = 1; if (Math.hypot(x + 14, y - 32) < 30) h.ear = 1; h.meet(x, y) },
    lift() { at = null; calm = 0; looked = false },
    /** What the air has met there. */
    meet(x: number, y: number) {
      const k = over(x, y); if (!k || h[k] >= 0) return
      if (k === 'nut') { if (h.under < NUTS.length) h.which = h.under }
      h[k] = 0; if (!said.has(k)) { said.add(k); if (k !== 'leaf' || !o.tree) line.push(...[LINES[k]].flat()) }
    },
    step() {
      const c = Math.exp(-DT * 5); h.vx *= c; h.vy *= c; h.puffs *= Math.exp(-DT * 3.2); h.ear = Math.max(0, h.ear - DT * 1.6)
      if (at) { calm += DT; if (calm >= REST && !looked && h.eye < 0) { looked = true; h.eye = 0 } }
      for (const k of ['tail', 'nut', 'eye'] as const) if (h[k] >= 0) { h[k] += DT; if (h[k] > LONG[k]) { h[k] = -1; if (k === 'nut' && h.under < NUTS.length) h.under++ } }
      if (h.leaf >= 0) h.leaf = Math.min(LONG.leaf, h.leaf + DT)
      // One line at a time, long enough to be read.
      wait = Math.max(0, wait - DT); if (line.length && !wait) { const t = line.shift()!; out.push(t); wait = 2.6 + t.length * 0.04 }
    },
    news: () => out.splice(0),
    /** Everything at once, for the test and for whoever draws without motion. */
    get met() { return said.size },
  }
  return h
}
export type Hollow = ReturnType<typeof hollow>
