/**
 * The real valley, for `senseOf`: how the land lies at a spot, and the whole of its fields without the game round them
 * (for tests, sheets and pages). In a file of its own so that sense.ts does not pull in every specimen.
 */
import { heightAt, RIVER_HEAD } from '../curiosity/geography'
import { onBridge, river, riverWidth, water } from '../land'
import { airTemperature, leafState, rainSince, riverFactor, skyAt } from '../living/almanac'
import { altitudeAt, hollowDepth, specimensOf, trailDistance } from '../living/specimens'
import { shelterIndex, type Shelter, type ShelterIndex } from '../physics/air'
import { fieldsOf, type LiveFields } from '../physics/fields'
import type { Patch } from '../physics/heat'
import { MAP } from '../physics/units'
import { dewAt, type SenseWorld } from './sense'

const memo = new Map<number, { altitude: number; hollow: number }>()
/**
 * For `lies` of `SenseWorld`: the same two numbers a thermometer reading uses (`air-temp` in the investigations).
 * Remembered on a grid of 16 units, since each answer looks at five places.
 */
export function valleyLies(x: number, y: number): { altitude: number; hollow: number } {
  const ix = Math.round(x / 16),
    iy = Math.round(y / 16),
    key = (ix + 4096) * 8192 + iy + 4096
  let v = memo.get(key)
  if (!v) {
    if (memo.size > 2000) memo.clear()
    memo.set(key, (v = { altitude: altitudeAt('valley', ix * 16, iy * 16), hollow: hollowDepth(ix * 16, iy * 16) }))
  }
  return v
}

/** The rocks of the valley as patches of warm ground, as src/world.ts makes them. */
export const valleyRocks = (): Patch[] =>
  specimensOf('valley')
    .filter((s) => s.kind === 'rock')
    .map((s) => ({ x: s.x, y: s.y, r: (s.block?.rx ?? 10) + 6, surface: 'rock' }))

function sheltersOn(dayOfYear: number): ShelterIndex {
  const list: Shelter[] = []
  for (const s of specimensOf('valley')) {
    if (s.kind === 'tree') {
      const h = s.tree?.height ?? 8
      list.push({ x: s.x, y: s.y, r: s.block?.rx ?? 0.4 * h, h, porosity: leafState(s.taxon, dayOfYear, s.seed).leaf >= 0.5 ? 0.35 : 0.7 })
    } else if (s.kind === 'rock') {
      const r = s.block?.rx ?? 10
      list.push({ x: s.x, y: s.y, r, h: r / MAP, porosity: 0 })
    }
  }
  return shelterIndex(list)
}

/** Signed curvature of the river's centre line, as in src/world.ts. */
const bend = (y: number): number =>
  (river(y + 6) - 2 * river(y) + river(y - 6)) / 36 / (1 + ((river(y + 2) - river(y - 2)) / 4) ** 2) ** 1.5

/** The clock of a valley without a game: set `minute` (game minutes) and `sim` (seconds) as you like. */
export interface ValleyClock {
  minute: number
  sim: number
}
/** The fields of the real valley, built from the same parts as in src/world.ts. */
export function valleyFields(seed: number, clock: ValleyClock): LiveFields {
  const m = () => Math.floor(clock.minute),
    wet = () => Math.min(1, rainSince(m(), seed, 3) / 3)
  let day = -1,
    shelter: ShelterIndex | undefined
  return fieldsOf({
    seed,
    sim: () => clock.sim,
    minute: () => clock.minute,
    breeze: () => skyAt(m(), seed).weather,
    airC: () => airTemperature(m(), seed, { altitude: 0 }),
    wet,
    frost: () => airTemperature(m(), seed, { altitude: 0 }) < 0 && (dewAt(m(), seed) > 0 || wet() > 0),
    riverFactor: () => riverFactor(m(), seed),
    water,
    walkable: (x, y) => !water(x, y) || onBridge(x, y),
    heightAt,
    onPath: (x, y) => trailDistance(x, y, 26) < 26,
    river: {
      centre: river,
      half: riverWidth,
      curvature: bend,
      runs: (y) => y >= RIVER_HEAD.y,
    },
    patches: valleyRocks(),
    get shelters() {
      const d = skyAt(m(), seed).dayOfYear
      if (!shelter || d !== day) shelter = sheltersOn((day = d))
      return shelter
    },
  })
}
/** Everything `senseOf` wants, for the real valley at the time on `clock`. */
export const valleyWorld = (seed: number, clock: ValleyClock): SenseWorld => ({
  fields: valleyFields(seed, clock),
  seed,
  get minute() {
    return clock.minute
  },
  lies: valleyLies,
  sunAt: () => 1,
})
