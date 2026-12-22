/**
 * Where a name may stand. Every name and button on the ground goes by this one rule: it is never over the hero's face,
 * nor over a kin of theirs, beside them or in the line behind (its face is what the child looks for, and a tap there is
 * for the kin), nor over the shy kin or a ripe seed head (a hand that comes for one of them would press the name
 * instead). It only ever moves up.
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
    /** The companion, and the friends in the line. */
    kin?: readonly Point[]
    /** The top of what the hand may come for under a box (the shy kin, a ripe seed head), or nothing. */
    under?: (box: { x: number; y: number; w: number; h: number }) => number | undefined
  },
): number {
  const { x, w, more } = o
  let { y } = o
  const onto = (p: Point, s: { wide: number; tall: number }) => Math.abs(x - p.x) < w / 2 + s.wide && y + 5 > p.y - s.tall && y - 12 - more < p.y + 2
  // Each time it moves up it may come to lie over the next one.
  const kin = o.kin ?? []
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
