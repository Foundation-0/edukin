/** Name plates over creatures never overlap: this slides plates that come close apart. Pure, so it can be tested. */
export interface PlateBox {
  /** Centre x and top y, in world units. */
  x: number
  y: number
  w: number
  h: number
  /** How far down the creature stands (the one further back is moved up if two sit nearly on each other). */
  depth: number
}

const overlap = (a: PlateBox, b: PlateBox) => ({
  x: (a.w + b.w) / 2 + 4 - Math.abs(a.x - b.x),
  y: (a.h + b.h) / 2 + 2 - Math.abs(a.y - b.y),
})

export function nudgePlates<T extends PlateBox>(plates: T[]): T[] {
  for (let pass = 0; pass < 12; pass++) {
    let moved = false
    for (let i = 0; i < plates.length; i++)
      for (let j = i + 1; j < plates.length; j++) {
        const a = plates[i],
          b = plates[j],
          o = overlap(a, b)
        if (o.x <= 0 || o.y <= 0) continue
        moved = true
        const dir = a.x <= b.x ? 1 : -1
        if (o.x < o.y * 2.2) {
          a.x -= (dir * o.x) / 2
          b.x += (dir * o.x) / 2
        } else {
          // Nearly on top of each other: the one standing further back goes up.
          const back = a.depth < b.depth ? a : b
          back.y -= o.y
        }
      }
    if (!moved) break
  }
  return plates
}
