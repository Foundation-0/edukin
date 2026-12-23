/**
 * Where a name may stand. Every name and button on the ground goes by this one rule: it is never over the hero's face,
 * nor over a kin of theirs, beside them or in the line behind (its face is what the child looks for, and a tap there is
 * for the kin), nor over the shy kin or a ripe seed head (a hand that comes for one of them would press the name
 * instead). It moves up out of the way. Where friends in a row would carry it far from its own thing, and there is room
 * nearer by under them all, it goes there.
 */
import type { Point } from '../land'

export interface NameBox {
  /** The middle of the name and the line it is written on. */
  x: number
  y: number
  w: number
  /** What it is taller by on a small screen. */
  more: number
}

const HERO = { wide: 9, tall: 38 }
const KIN = { wide: 14, tall: 38 }

export function nameSpot(
  o: NameBox & {
    hero: Point
    /** The companion. */
    kin?: readonly Point[]
    /** The friends in the line. */
    line?: readonly Point[]
    /** The top of what the hand may come for under a box (the shy kin, a ripe seed head), or nothing. */
    under?: (box: { x: number; y: number; w: number; h: number }) => number | undefined
  },
): number {
  const by = clearOf(o, o.kin ?? []),
    all = [...(o.kin ?? []), ...(o.line ?? [])],
    up = o.line?.length ? clearOf(o, all) : by
  if (by - up <= KIN.tall + 6) return up
  const down = under(o, all)
  return down !== undefined && down - o.y < o.y - up ? down : up
}

/**
 * Where the second of two buttons goes that belong to one thing ("Throw" and "Drop"). It keeps its own place unless the
 * first has it. Then it stands right under that one, or right over it, wherever there is nobody and the picture goes on.
 */
export function secondSpot(o: Parameters<typeof nameSpot>[0] & { first: { x: number; y: number; w: number }; top: number; bottom: number }): number {
  const { x, w, more, first } = o,
    y = Math.min(o.bottom, Math.max(o.top, nameSpot(o))),
    tall = 17 + more
  if (Math.abs(x - first.x) >= (w + first.w) / 2 || Math.abs(y - first.y) >= tall) return y
  const inside = (at: number) => at >= o.top && at <= o.bottom,
    free = (at: number) => inside(at) && nameSpot({ ...o, y: at }) === at,
    below = first.y + tall + 2,
    over = first.y - tall - 2
  return free(below) ? below : free(over) ? over : inside(over) ? over : below
}

/** Down past everybody who stands in the way, if nothing the hand may come for is there. */
function under(o: Parameters<typeof nameSpot>[0], kin: readonly Point[]): number | undefined {
  const { x, w, more } = o,
    folk = [...kin.map((p) => ({ p, wide: KIN.wide, tall: KIN.tall })), { p: o.hero, ...HERO }].filter((f) => Math.abs(x - f.p.x) < w / 2 + f.wide)
  let { y } = o
  // From the topmost down: each step may bring it onto the next.
  for (const f of folk.sort((a, b) => a.p.y - b.p.y)) if (y + 5 > f.p.y - f.tall && y - 12 - more < f.p.y + 2) y = f.p.y + 15 + more
  return o.under?.({ x: x - w / 2, y: y - 12 - more, w, h: 17 + more }) === undefined ? y : undefined
}

function clearOf(o: Parameters<typeof nameSpot>[0], kin: readonly Point[]): number {
  const { x, w, more } = o
  let { y } = o
  const onto = (p: Point, s: { wide: number; tall: number }) => Math.abs(x - p.x) < w / 2 + s.wide && y + 5 > p.y - s.tall && y - 12 - more < p.y + 2
  // Each time it moves up it may come to lie over the next one.
  for (let tries = 0; tries < 6 + kin.length; tries++) {
    const was = y
    for (const k of kin) if (onto(k, KIN)) y = Math.min(y, k.y - KIN.tall - 6)
    if (onto(o.hero, HERO)) y = Math.min(y, o.hero.y - HERO.tall - 6)
    const top = o.under?.({ x: x - w / 2, y: y - 12 - more, w, h: 17 + more })
    if (top !== undefined) y = Math.min(y, top - 6)
    if (y === was) break
  }
  return y
}
