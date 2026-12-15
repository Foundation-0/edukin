// Stands every plant, rock and building of the classic valley on the land, as figures.
import type { Placed } from '../scenery'
import type { Cell, Figures } from './cutouts'
import { footing } from './land'

/** Pictures that are a view from above (a fairy ring, lily pads, a row of stepping stones): these lie on the ground. */
const LYING = new Set(['waterlily', 'champignon', 'steppingstones'])
/** How far the top of each kind of thing moves in the wind, as a share of its height. */
const SWAY: Record<string, number> = { tree: 0.045, shrub: 0.05, flower: 0.09 }

export function stand(placed: readonly Placed[], cells: Map<HTMLCanvasElement, Cell>, out: Figures) {
  for (const p of placed) {
    const s = p.specimen
    // The valley's water is drawn as surfaces, not as pictures of water; and what hangs inside the cave stays there.
    if (s.kind === 'water' || s.taxon === 'flowstone') continue
    const c = cells.get(p.art)
    if (!c) continue
    const w = c.w * p.scale,
      h = c.h * p.scale,
      x = p.x,
      z = p.y
    if (LYING.has(s.taxon)) {
      const y = (px: number, pz: number) => footing(px, pz) + 0.4
      out.fix(c, [
        [x - w / 2, y(x - w / 2, z), z],
        [x + w / 2, y(x + w / 2, z), z],
        [x + w / 2, y(x + w / 2, z - h), z - h],
        [x - w / 2, y(x - w / 2, z - h), z - h],
      ])
    } else if (p.cast === 'wall') {
      const a = footing(x - w / 2, z),
        b = footing(x + w / 2, z)
      out.fix(c, [
        [x - w / 2, a, z],
        [x + w / 2, b, z],
        [x + w / 2, b + h, z],
        [x - w / 2, a + h, z],
      ])
    } else {
      const sway = (SWAY[s.kind] ?? 0) * h * (s.taxon === 'reed' ? 1.5 : 1),
        e = 4
      out.stand(c, x, footing(x, z) - 0.5, z, w, h, sway, (x * 0.37 + z * 0.91) % 6.283, false, undefined, [
        (footing(x + e, z) - footing(x - e, z)) / (2 * e),
        (footing(x, z + e) - footing(x, z - e)) / (2 * e),
        0,
      ])
    }
  }
}
