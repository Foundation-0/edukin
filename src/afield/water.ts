// The valley's water as surfaces: the river from the falls to the sea, the plunge pool, the mill race, the
// pond and the sea. Numbers only; the renderer draws them.
import { LANDMARKS, RIVER_HEAD } from '../curiosity/geography'
import { halfH, POOL, RACE_HALF, raceCentre, river, riverWidth } from '../land'
import { level, pondSurface, poolSurface, riverSurface, SEA } from './land'

/** One vertex: where it is, where it sits in the ripple pattern, which way and how fast it runs, how white it is. */
export const WATER_LAYOUT = [
  ['aPos', 3],
  ['aCoord', 2],
  ['aFlow', 2],
  ['aFoam', 1],
] as const

type P = [number, number, number]

export function waterSurfaces(): Float32Array {
  const out: number[] = []
  const vertex = (p: P, cu: number, cv: number, fu: number, fv: number, foam: number) =>
    out.push(p[0], p[1], p[2], cu, cv, fu, fv, foam)
  /** A four-cornered piece (a, b, c, d going round), each corner patterned by its own x and z. */
  const quad = (a: P, b: P, c: P, d: P, fu: number, fv: number, foam = 0) => {
    for (const p of [a, b, c, a, c, d]) vertex(p, p[0], p[2], fu, fv, foam)
  }
  const ribbon = (
    z0: number,
    z1: number,
    mid: (z: number) => number,
    half: (z: number) => number,
    speed: number,
  ) => {
    const step = 6
    for (let z = z0; z < z1; z += step) {
      const n = Math.min(z1, z + step),
        ya = riverSurface(z),
        yb = riverSurface(n),
        // Steep water runs fast and white.
        fall = Math.max(0, ya - yb) / step,
        lean = (mid(n) - mid(z)) / step
      quad(
        [mid(z) - half(z), ya, z],
        [mid(n) - half(n), yb, n],
        [mid(n) + half(n), yb, n],
        [mid(z) + half(z), ya, z],
        lean * speed,
        speed * (1 + fall * 3),
        Math.min(0.75, fall * 1.6),
      )
    }
  }
  const disc = (c: { x: number; y: number; rx: number; ry: number }, y: number, north = -Infinity) => {
    const n = 20
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        at = (t: number): P => [c.x + Math.cos(t) * c.rx, y, Math.max(north, c.y + Math.sin(t) * c.ry)]
      for (const p of [[c.x, y, Math.max(north, c.y)] as P, at(a), at(b)])
        vertex(p, p[0], p[2], 0.02, 0.03, 0)
    }
  }
  ribbon(RIVER_HEAD.y, halfH + 60, river, (z) => riverWidth(z) + 1, 0.5)
  ribbon(LANDMARKS.millRace.from, LANDMARKS.millRace.to, raceCentre, () => RACE_HALF + 1, 0.9)
  disc({ ...LANDMARKS.plungePool, ...POOL }, poolSurface, RIVER_HEAD.y)
  disc(LANDMARKS.pond, pondSurface)
  // The sea, out to where the haze hides its edge.
  quad([-9000, SEA, 880], [-9000, SEA, 9000], [9000, SEA, 9000], [9000, SEA, 880], 0.05, -0.12)
  // The falls: a sheet of white water from the lip of the rock to the pool, patterned by x and height.
  const x = river(RIVER_HEAD.y),
    lip = level(x, RIVER_HEAD.y - 10) - 0.5,
    w = 13
  for (const p of [
    [x - w, lip, RIVER_HEAD.y - 6],
    [x - w, poolSurface, RIVER_HEAD.y + 5],
    [x + w, poolSurface, RIVER_HEAD.y + 5],
    [x - w, lip, RIVER_HEAD.y - 6],
    [x + w, poolSurface, RIVER_HEAD.y + 5],
    [x + w, lip, RIVER_HEAD.y - 6],
  ] as P[])
    vertex(p, p[0], -p[1], 0, 3.2, 1)
  return new Float32Array(out)
}
