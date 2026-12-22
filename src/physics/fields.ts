/**
 * The fields provider. The world hands over what it knows (the weather, the river, the paths, the rocks and
 * the trees) and gets back the one `Fields` object every body reads: air, rising air, water and ground.
 *
 * Nothing here keeps time by itself. The sim clock and the game minute are asked for each time, so the same
 * sources always give the same answers.
 */
import { downwind, type Breeze } from '../play/wind'
import { airAt, type Front, type Jet, type ShelterIndex } from './air'
import { heatFlux, plumeSpeed, riseAt, type Patch, type Surface } from './heat'
import type { Vec } from './num'
import type { Fields, GroundInfo, GroundKind } from './types'
import { AIR, MAP } from './units'
import { currentAt, type RiverGeom } from './water'

export interface FieldSources {
  seed: number
  /** Sim seconds. */
  sim(): number
  /** Game minutes. */
  minute(): number
  breeze(): Breeze
  /** Air temperature at the valley floor, C. */
  airC(): number
  /** How wet the ground is from recent rain, 0 dry .. 1 soaked. */
  wet(): number
  /** Frost on the ground: the air is below freezing and there is dew or rain water to freeze. */
  frost(): boolean
  riverFactor(): number
  water(x: number, y: number): boolean
  walkable(x: number, y: number): boolean
  /** Height of the land in METRES. */
  heightAt(x: number, y: number): number
  onPath(x: number, y: number): boolean
  river: RiverGeom
  patches: readonly Patch[]
  shelters: ShelterIndex
}

export interface LiveFields extends Fields {
  jets: Jet[]
  fronts: Front[]
  /** Heat excess over grass per surface, refreshed when the 10 minute bucket changes. */
  dQ(): Record<Surface, number>
  /** Drops jets and fronts whose life is over. Called once per step. */
  tidy(): void
}

/** Ground wetter than this counts as wet for grip. The same line the rest of the game draws for "wet". */
export const WET_AT = 0.3
/** Ground wetter than this is soaked: a path turns to mud. */
export const SOAKED_AT = 0.7
/** Spacing of the ground memo lattice, map units. */
export const GROUND_CELL = 8
/** The spacing of the grid that feet go by (`Trails.step` in src/land.ts). */
const WALK_CELL = 4
/** The most ground answers remembered at once. */
export const GROUND_MEMO_CAP = 4096
/** How far from the river bank the ground is sand, map units. */
const SAND_REACH = 10
/** Half span of the slope reading, map units. */
const SLOPE_REACH = 6
/** The farthest a plume leans downwind, map units. */
const LEAN_MAX = 20
/** Depth of water that is not the river (the pond, the pool, the mill race), metres. A game value. */
const STILL_DEPTH = 0.5

/**
 * Traction against dry grass. Game ratios, not measured: dry 1; wet grass or path 0.7; mud 0.45; frost 0.3;
 * rock 0.9, wet rock 0.6. Never below 0.3.
 */
export function gripOf(kind: GroundKind, wet: number, frost: boolean): number {
  if (frost) return 0.3
  const damp = wet > WET_AT
  if (kind === 'mud') return 0.45
  if (kind === 'rock') return damp ? 0.6 : 0.9
  return damp ? 0.7 : 1
}

export function fieldsOf(src: FieldSources): LiveFields {
  const jets: Jet[] = []
  const fronts: Front[] = []

  // ---- rising air ----
  let bucket = NaN
  let heat: Record<Surface, number> = { grass: 0, soil: 0, rock: 0 }
  function dQ(): Record<Surface, number> {
    const m = src.minute()
    const b = Math.floor(m / 10)
    // A broken clock reading keeps the last answer.
    if (b !== bucket && Number.isFinite(b)) {
      bucket = b
      const grass = heatFlux('grass', m, src.seed)
      heat = {
        grass: 0,
        soil: heatFlux('soil', m, src.seed) - grass,
        rock: heatFlux('rock', m, src.seed) - grass,
      }
    }
    return heat
  }

  // ---- air ----
  function wind(x: number, y: number, z: number): Vec {
    return airAt({ breeze: src.breeze(), t: src.sim(), shelters: src.shelters, fronts, jets }, x, y, z)
  }

  function rise(x: number, y: number, z: number): number {
    const q = dQ()
    if (!(q.rock > 0) && !(q.soil > 0)) return 0
    // A plume leans with the wind: the higher up, the farther downwind of its patch it is found.
    const w = wind(x, y, z)
    const speed = Math.hypot(w.x, w.y)
    const reach = Math.min(LEAN_MAX, AIR * (Number.isFinite(speed) ? speed : 0) * Math.max(0, z))
    const d = downwind(src.breeze().windFrom)
    const lean = { x: d.x * reach, y: d.y * reach }
    const airC = src.airC()
    let up = riseAt(src.patches, q, airC, x, y, z, lean)
    // Bare paths are warm soil. They are too many to list as patches, so the path is asked directly.
    if (q.soil > 0 && src.onPath(x - lean.x, y - lean.y)) up = Math.max(up, plumeSpeed(q.soil, z, airC))
    return up > 0 ? up : 0
  }

  // ---- water ----
  function current(x: number, y: number): Vec | null {
    const c = currentAt(src.river, x, y, src.riverFactor())
    if (c) return c.v
    // The pond, the pool and the mill race: water that stands still.
    return src.water(x, y) ? { x: 0, y: 0 } : null
  }
  function depth(x: number, y: number): number {
    const c = currentAt(src.river, x, y, src.riverFactor())
    if (c) return c.depth
    return src.water(x, y) ? STILL_DEPTH : 0
  }

  // ---- ground ----
  const memo = new Map<number, GroundInfo>()
  let memoState = ''
  function nearBank(x: number, y: number): boolean {
    if (!src.river.runs(y)) return false
    const half = src.river.half(y)
    return half > 0 && Math.abs(x - src.river.centre(y)) < half + SAND_REACH
  }
  function kindAt(x: number, y: number, wet: number): GroundKind {
    if (src.water(x, y)) return 'water'
    if (!src.walkable(x, y)) return 'wall'
    if (src.onPath(x, y)) return wet > SOAKED_AT ? 'mud' : 'path'
    for (const p of src.patches)
      if (p.surface === 'rock' && Math.hypot(x - p.x, y - p.y) <= p.r) return 'rock'
    if (nearBank(x, y)) return 'sand'
    return 'grass'
  }
  function ground(x: number, y: number): GroundInfo {
    const raw = src.wet()
    const wet = raw > 0 ? Math.min(1, raw) : 0
    const frost = src.frost()
    // The answers depend on how wet the ground is and on frost. When either changes, start again. The two
    // lines that change a kind or a grip are part of the state, so every remembered answer agrees with the
    // ground as it is now, whenever it was first asked for.
    const state = `${Math.round(wet * 20)}:${wet > WET_AT ? 1 : 0}${wet > SOAKED_AT ? 1 : 0}${frost ? 1 : 0}`
    if (state !== memoState) {
      memoState = state
      memo.clear()
    }
    const ix = Math.round(x / GROUND_CELL)
    const iy = Math.round(y / GROUND_CELL)
    const safe = Number.isFinite(ix) && Number.isFinite(iy)
    const key = (ix + 32768) * 65536 + (iy + 32768)
    let info = safe ? memo.get(key) : undefined
    if (!info) {
      // Every point of a lattice cell gets the slope, and the kind of land, of the cell's own centre.
      const cx = safe ? ix * GROUND_CELL : x
      const cy = safe ? iy * GROUND_CELL : y
      const kind = kindAt(cx, cy, wet)
      const span = (2 * SLOPE_REACH) / MAP
      const sx = (src.heightAt(cx + SLOPE_REACH, cy) - src.heightAt(cx - SLOPE_REACH, cy)) / span
      const sy = (src.heightAt(cx, cy + SLOPE_REACH) - src.heightAt(cx, cy - SLOPE_REACH)) / span
      info = {
        kind,
        slope: { x: Number.isFinite(sx) ? sx : 0, y: Number.isFinite(sy) ? sy : 0 },
        grip: gripOf(kind, wet, frost),
        wet,
      }
      if (safe) {
        if (memo.size >= GROUND_MEMO_CAP) memo.clear()
        memo.set(key, info)
      }
    }
    // The water's edge is exact, not rounded to the lattice: where `current` finds water the ground is water,
    // and where it finds land the ground is land. Only a cell the edge runs through needs this second look.
    const wetHere = src.water(x, y)
    if (wetHere === (info.kind === 'water')) return info
    let kind: GroundKind = wetHere ? 'water' : kindAt(x, y, wet)
    // Feet go by a grid, and at the brink its nearest point can lie in the water: nobody stands there. It is still a
    // strip of shore, a unit or two wide, and not a wall that turns back a stick thrown at the river.
    if (kind === 'wall' && src.water(Math.round(x / WALK_CELL) * WALK_CELL, Math.round(y / WALK_CELL) * WALK_CELL)) kind = 'sand'
    return { kind, slope: info.slope, grip: gripOf(kind, wet, frost), wet: info.wet }
  }

  function tidy(): void {
    const t = src.sim()
    for (let i = jets.length - 1; i >= 0; i--) if (!(t <= jets[i].born + jets[i].life)) jets.splice(i, 1)
    for (let i = fronts.length - 1; i >= 0; i--)
      if (!(t <= fronts[i].born + fronts[i].life)) fronts.splice(i, 1)
  }

  return {
    get t() {
      return src.sim()
    },
    jets,
    fronts,
    wind,
    rise,
    current,
    depth,
    ground,
    dQ,
    tidy,
  }
}
