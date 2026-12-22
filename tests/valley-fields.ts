/**
 * The real valley as the physics modules meet it: the land, the rocks and trees that break the wind, the walls
 * and the river, with the almanac's own weather for any game minute. Put together the way src/world.ts does it,
 * so that a rule can be tested on the map the child walks on and not only on a small made up world.
 */
import { heightAt, RIVER_HEAD } from '../src/curiosity/geography'
import { onBridge, river, riverWidth, Trails, water } from '../src/land'
import { airTemperature, leafState, riverFactor, skyAt } from '../src/living/almanac'
import { Reach } from '../src/living/reach'
import { specimenBlocks, specimensOf, trailDistance } from '../src/living/specimens'
import type { Sky } from '../src/living/types'
import { shelterIndex, type Shelter } from '../src/physics/air'
import { fieldsOf, type LiveFields } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import type { Patch } from '../src/physics/heat'
import { MAP } from '../src/physics/units'
import type { RiverGeom } from '../src/physics/water'

/** The same curvature the world reads off the river's centre line. */
export function bend(y: number): number {
  const d1 = (river(y + 2) - river(y - 2)) / 4
  const d2 = (river(y + 6) - 2 * river(y) + river(y - 6)) / 36
  return d2 / (1 + d1 * d1) ** 1.5
}
export const RIVER: RiverGeom = {
  centre: river,
  half: riverWidth,
  curvature: bend,
  runs: (y) => y >= RIVER_HEAD.y,
}

const specs = specimensOf('valley')
const paths = new Trails(specimenBlocks('valley'))
export const walkable = (x: number, y: number): boolean => paths.walkable(x, y)
/** A way on foot round what is in between, as the world finds one. */
export const route = (from: { x: number; y: number }, to: { x: number; y: number }) => paths.route(from, to)
/** Dry ground to stand on, and of that what can be walked to from the middle of the valley. */
export const dry = (x: number, y: number): boolean => walkable(x, y) && !water(x, y)
const reach = new Reach(paths, { x: 0, y: 0 })
/** The trees as they are drawn, near enough: a crown on its trunk hides who stands behind it. */
const crowns = specs
  .filter((s) => s.kind === 'tree')
  .map((s) => ({ x: s.x, y: s.y, tall: 24 + 2.7 * (s.tree?.height ?? 12) }))
/** Dry ground that can be walked to, where a kin is seen whole. */
export const inSight = (x: number, y: number): boolean =>
  dry(x, y) &&
  !!reach.open[paths.index(x, y)] &&
  !crowns.some((c) => c.y > y + 2 && c.y - c.tall < y - 6 && Math.abs(c.x - x) < 0.3 * c.tall + 8)
export const ROCKS: Patch[] = specs
  .filter((s) => s.kind === 'rock')
  .map((s) => ({ x: s.x, y: s.y, r: (s.block?.rx ?? 10) + 6, surface: 'rock' }))

export type Obstacle = Shelter & { kind: 'tree' | 'rock' }
/** What breaks the wind on a day of the year. */
export function obstacles(day: number): Obstacle[] {
  const out: Obstacle[] = []
  for (const s of specs) {
    if (s.kind === 'tree') {
      const h = s.tree?.height ?? 8
      const porosity = leafState(s.taxon, day, s.seed).leaf >= 0.5 ? 0.35 : 0.7
      out.push({ kind: 'tree', x: s.x, y: s.y, r: s.block?.rx ?? 0.4 * h, h, porosity })
    } else if (s.kind === 'rock') {
      const r = s.block?.rx ?? 10
      out.push({ kind: 'rock', x: s.x, y: s.y, r, h: r / MAP, porosity: 0 })
    }
  }
  return out
}

export interface Valley {
  sky: Sky
  obstacles: Obstacle[]
  /** The unit vector the wind blows toward. */
  down: { x: number; y: number }
  /** The fields as they are at a sim second. Each call gives its own. */
  at(sim: () => number): LiveFields & { deck(x: number, y: number): boolean }
}

/** The valley at one game minute of one save. */
export function valley(seed: number, minute: number): Valley {
  const sky = skyAt(minute, seed)
  const airC = airTemperature(minute, seed, { altitude: 0 })
  const flow = riverFactor(minute, seed)
  const list = obstacles(sky.dayOfYear)
  const shelters = shelterIndex(list)
  const from = (sky.weather.windFrom * Math.PI) / 180
  return {
    sky,
    obstacles: list,
    down: { x: -Math.sin(from), y: Math.cos(from) },
    at(sim) {
      const f = fieldsOf({
        seed,
        sim,
        minute: () => minute,
        breeze: () => sky.weather,
        airC: () => airC,
        wet: () => 0,
        white: () => BARE,
        riverFactor: () => flow,
        water,
        walkable,
        heightAt,
        onPath: (x, y) => trailDistance(x, y, 26) < 26,
        river: RIVER,
        patches: ROCKS,
        shelters,
      })
      return Object.assign(f, { deck: onBridge })
    },
  }
}
