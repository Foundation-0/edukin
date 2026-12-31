/**
 * The land under a field fight: a grid of surfaces seeded from the real valley, the reactions between them, and
 * how fire, steam, mist, charge and ice spread and fade. Pure. Every reaction carries one true sentence.
 */
import { rainSince } from '../living/almanac'
import { surroundingsAt } from '../clash/surroundings'
import { CELL, COLS, ROWS, type Air, type Effect, type FieldEvent, type Moment, type Grid, type Ground, type Point, type Sky, type Soil, type Surroundings } from './types'

export const SIZE = COLS * ROWS
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// ---- Grid addressing -------------------------------------------------------------------------------------------

/** Cell index of a world point, or -1 outside the grid. */
export function cellAt(g: Grid, p: Point): number {
  const c = Math.floor((p.x - g.origin.x) / CELL),
    r = Math.floor((p.y - g.origin.y) / CELL)
  return c < 0 || r < 0 || c >= COLS || r >= ROWS ? -1 : r * COLS + c
}
export function cellCentre(g: Grid, i: number): Point {
  return { x: g.origin.x + ((i % COLS) + 0.5) * CELL, y: g.origin.y + (Math.floor(i / COLS) + 0.5) * CELL }
}
/** The up to 8 neighbours of a cell. */
export function neighbours(i: number): number[] {
  const c = i % COLS,
    r = Math.floor(i / COLS),
    out: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const cc = c + dc,
        rr = r + dr
      if (cc >= 0 && rr >= 0 && cc < COLS && rr < ROWS) out.push(rr * COLS + cc)
    }
  return out
}
export function cellsWithin(g: Grid, at: Point, radius: number): number[] {
  const out: number[] = []
  const c0 = Math.floor((at.x - radius - g.origin.x) / CELL),
    c1 = Math.floor((at.x + radius - g.origin.x) / CELL),
    r0 = Math.floor((at.y - radius - g.origin.y) / CELL),
    r1 = Math.floor((at.y + radius - g.origin.y) / CELL)
  for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++)
    for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
      const i = r * COLS + c
      if (dist(cellCentre(g, i), at) <= radius + CELL / 2) out.push(i)
    }
  return out
}

// ---- Wind ------------------------------------------------------------------------------------------------------

const RAD = Math.PI / 180
/** Unit vector the wind blows TOWARD. `windFrom` is where it comes FROM, in degrees clockwise from north; north is up. */
export function windToward(sky: Pick<Sky, 'windFrom'>): Point {
  const to = (sky.windFrom + 180) * RAD
  return { x: Math.sin(to), y: -Math.cos(to) }
}
export const ARROWS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const
/** Index into ARROWS (0 = north, clockwise) of a compass bearing. */
export const arrowOf = (bearing: number) => Math.round((((bearing % 360) + 360) % 360) / 45) % 8
/** The arrow a wind from `windFrom` blows toward. */
export const windArrow = (sky: Pick<Sky, 'windFrom'>) => arrowOf(sky.windFrom + 180)

// ---- Seeding from the real valley ------------------------------------------------------------------------------

const hash = (seed: number, i: number) => {
  let h = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

const cache = new Map<string, Surroundings>()
/** The real surroundings of a point with the fight's own sky laid over them. Terrain is cached, it does not change. */
export function surr(f: Pick<Moment, 't0' | 'seed' | 'sky'>, p: Point): Surroundings {
  const k = f.t0 + '|' + f.seed + '|' + Math.round(p.x / 6) + '|' + Math.round(p.y / 6)
  let s = cache.get(k)
  if (!s) {
    if (cache.size > 6000) cache.clear()
    s = surroundingsAt({ x: Math.round(p.x / 6) * 6, y: Math.round(p.y / 6) * 6 }, f.t0, f.seed)
    cache.set(k, s)
  }
  return { ...s, at: { x: p.x, y: p.y }, sky: f.sky }
}

/** A grid for a fight centred on `centre`, from the real water, plants, ground and weather of that minute. */
export function seedGrid(centre: Point, t0: number, seed: number, sky: Sky): Grid {
  const origin = { x: centre.x - (COLS * CELL) / 2, y: centre.y - (ROWS * CELL) / 2 }
  const g: Grid = {
    origin,
    ground: new Array(SIZE).fill('bare'),
    timer: new Array(SIZE).fill(0),
    charge: new Array(SIZE).fill(0),
    air: new Array(SIZE).fill('none'),
    airT: new Array(SIZE).fill(0),
    soil: new Array(SIZE).fill('grass'),
    downX: new Array(SIZE).fill(0),
    downY: new Array(SIZE).fill(0),
    slope: new Array(SIZE).fill(0),
  }
  const minute = Math.floor(t0)
  const raining = sky.rain > 0
  const recent = !raining && rainSince(minute, seed, 6) >= 0.3
  const droughty = rainSince(minute, seed, 48) < 0.2
  const cold = sky.air < 0
  for (let i = 0; i < SIZE; i++) {
    const s = surroundingsAt(cellCentre(g, i), t0, seed)
    const h = hash(seed + Math.floor(t0), i)
    g.soil[i] = s.ground.kind
    g.downX[i] = Math.round(s.ground.downhill.x * 100) / 100
    g.downY[i] = Math.round(s.ground.downhill.y * 100) / 100
    g.slope[i] = Math.round(s.ground.slope * 100) / 100
    let k: Ground = 'bare'
    if (s.water.near && s.water.distance <= 4 && s.water.kind !== 'sea') k = 'water'
    else if (raining) k = h < 0.25 ? 'puddle' : 'wet'
    else if (recent) k = h < 0.12 ? 'puddle' : h < 0.4 ? 'wet' : 'bare'
    else if (s.plants.leafFall && (s.ground.kind === 'grass' || s.ground.kind === 'dirt') && h < 0.35) k = 'leaves'
    else if (droughty && sky.sunny && sky.air >= 10 && s.ground.kind === 'grass' && h < 0.2) k = 'grass'
    if (cold && k !== 'water') {
      if (k === 'puddle') k = 'ice'
      else if (k === 'wet' || (k === 'bare' && h > 0.6 && s.ground.kind !== 'rock')) k = 'frost'
    }
    g.ground[i] = k
    if (sky.fog && hash(seed + 99, i) < 0.5) {
      g.air[i] = 'mist'
      g.airT[i] = 10
    }
  }
  return g
}

// ---- Reactions: names and true sentences ----------------------------------------------------------------------

export interface ReactionInfo {
  name: string
  /** The sentence shown with the reaction (some reactions pick a more exact one at the time). */
  why: string
  /** Shown on the silhouette in the Reactions book before it is found. */
  hint: string
}
export const REACTIONS: Record<string, ReactionInfo> = {
  spread: {
    name: 'Fire spreads',
    why: 'Dry leaves and grass catch fire from a burning neighbour, and wind pushes the flames on.',
    hint: 'Fire and dry leaves or grass.',
  },
  wetStops: {
    name: 'Fire stops',
    why: 'Wet ground does not burn, so the fire stops at the damp patch.',
    hint: 'Fire meets something wet.',
  },
  rainOut: {
    name: 'Rain puts it out',
    why: 'Rain soaks the fuel and cools the flames, so the fire goes out.',
    hint: 'Fire in the rain.',
  },
  steam: {
    name: 'Steam',
    why: 'Fire heats water until it boils off as steam, which rises in a hot cloud.',
    hint: 'Fire meets water.',
  },
  charged: {
    name: 'Charged water',
    why: 'Water with minerals dissolved in it carries electricity, so a zap spreads through it.',
    hint: 'A zap meets water.',
  },
  freeze: {
    name: 'Ice',
    why: 'Water freezes at 0 degrees Celsius, and the air here is colder than that.',
    hint: 'Water on a freezing day.',
  },
  mud: {
    name: 'Mud',
    why: 'Water mixes with loose soil into sticky mud that slows feet.',
    hint: 'Water meets bare soil.',
  },
  rockslide: {
    name: 'Rocks roll',
    why: 'Gravity pulls loose rocks downhill, so they roll down the slope.',
    hint: 'Loose rocks on a slope.',
  },
  rocksSplash: {
    name: 'Rock splash',
    why: 'A rock falling into water pushes the water aside and up, so it splashes.',
    hint: 'Rocks roll into water.',
  },
  vines: {
    name: 'Tangling shoots',
    why: 'With sunlight and soil a plant puts out shoots, and the shoots tangle up.',
    hint: 'Leaves, soil and sunshine.',
  },
  mist: {
    name: 'Mist',
    why: 'Damp air that cools a little cannot hold all its water, so the extra turns into tiny drops: mist.',
    hint: 'Water in damp air.',
  },
  melt: {
    name: 'Melting',
    why: 'Heat melts ice back into water.',
    hint: 'Heat meets ice.',
  },
  bank: {
    name: 'Earth bank',
    why: 'Heaped earth cannot burn, and water has to flow around it.',
    hint: 'Earth piled against fire or water.',
  },
  divert: {
    name: 'Water turned aside',
    why: 'Water cannot flow through stones or heaped earth, so it runs around them.',
    hint: 'Water meets stones or earth.',
  },
  floodRuns: {
    name: 'Water runs downhill',
    why: 'Water flows downhill, so low ground floods first.',
    hint: 'A river rising over low land.',
  },
  cover: {
    name: 'Covering',
    why: 'A covering traps the warmth that comes up from the ground, so it stays warmer underneath.',
    hint: 'Covering plants on a cold night.',
  },
  rockHeat: {
    name: 'Rock warmth',
    why: 'A rock the Sun warmed in the day gives its heat back slowly at night.',
    hint: 'A sun-warmed rock at night.',
  },
  freezeHeat: {
    name: 'Freezing gives off heat',
    why: 'Freezing water gives off heat, so a coat of ice keeps a bud near 0 degrees. Growers use it.',
    hint: 'Spraying water on a frosty night.',
  },
  calm: {
    name: 'Calming',
    why: 'An animal settles when what troubles it is fixed: cooled, warmed, cleared of fog, or given firm ground.',
    hint: 'Help a frightened kin.',
  },
  ash: {
    name: 'Ash',
    why: 'The fire used up its fuel, so it dies down to ash.',
    hint: 'A fire with nothing left to burn.',
  },
  drift: {
    name: 'Drifting',
    why: 'Wind carries steam and mist along, the same way it carries smoke.',
    hint: 'Wind and a cloud.',
  },
}
export const REACTION_IDS = Object.keys(REACTIONS)

const TOLD_GAP = 4
/** Tells the player about a reaction (rate-limited per id) and records it for the Reactions book. */
export function tell(f: Moment, id: string, at: Point, why?: string) {
  const info = REACTIONS[id]
  if (!info) return
  if (f.time - (f.told[id] ?? -99) < TOLD_GAP) return
  f.told[id] = f.time
  const firstTime = !f.known.reactions.includes(id) && !f.found.reactions.includes(id)
  if (firstTime) f.found.reactions.push(id)
  push(f, { kind: 'reaction', id, name: info.name, why: why ?? info.why, at, firstTime })
}
export function push(f: Moment, e: FieldEvent) {
  f.events.push(e)
  if (f.events.length > 400) f.events.splice(0, f.events.length - 400)
}

// ---- Changing cells --------------------------------------------------------------------------------------------

const wetKinds: Ground[] = ['puddle', 'wet', 'mud', 'water', 'flood']
export const isWet = (k: Ground) => wetKinds.includes(k)
export const flammable = (k: Ground) => k === 'leaves' || k === 'grass' || k === 'vines'
export const conducts = (k: Ground) => isWet(k)

export function setGround(f: Moment, i: number, to: Ground, timer = 0) {
  const g = f.grid
  const from = g.ground[i]
  g.timer[i] = timer
  if (from === to) return
  g.ground[i] = to
  push(f, { kind: 'surface', cell: i, at: cellCentre(g, i), from, to, layer: 'ground' })
}
export function setAir(f: Moment, i: number, to: Air, timer = 0) {
  const g = f.grid
  const from = g.air[i]
  g.airT[i] = timer
  if (from === to) return
  g.air[i] = to
  push(f, { kind: 'surface', cell: i, at: cellCentre(g, i), from, to, layer: 'air' })
}
export function setCharge(f: Moment, i: number, seconds: number) {
  const g = f.grid
  const was = g.charge[i] > 0
  g.charge[i] = seconds
  if (was !== seconds > 0)
    push(f, { kind: 'surface', cell: i, at: cellCentre(g, i), from: was ? 'puddle' : 'bare', to: seconds > 0 ? 'puddle' : 'bare', layer: 'charge' })
}

const FUEL_TIME: Partial<Record<Ground, number>> = { leaves: 10, grass: 9, vines: 6 }

/** Sets a cell alight if it is fuel and nothing wet is on it. Returns whether it caught. */
function kindle(f: Moment, i: number, chance: number): boolean {
  const k = f.grid.ground[i]
  if (!flammable(k) || f.sky.rain > 0) return false
  if (hash(f.rng + i, Math.floor(f.time * 20)) > chance) return false
  setGround(f, i, 'fire', FUEL_TIME[k] ?? 4)
  return true
}

export interface EffectOpts {
  by: string
  flint?: boolean
  wire?: boolean
  /** How much farther than usual the move reaches (1 when not given). */
  wide?: number
}
export const EFFECT_RADIUS: Record<Effect, number> = { ignite: 14, drench: 20, mist: 36, flood: 30, zap: 16, roll: 10, vines: 20, gust: 40, warm: 22, bank: 20, cover: 0, shade: 0, soothe: 0, none: 0 }

/** A move lands on the land at `at`. Changes the surfaces and tells the player which reactions happened. */
export function applyEffect(f: Moment, e: Effect, at: Point, o: EffectOpts) {
  const g = f.grid
  const cells = cellsWithin(g, at, EFFECT_RADIUS[e] * (o.wide ?? 1))
  const cold = f.sky.air < 0
  switch (e) {
    case 'ignite': {
      if (f.sky.rain > 0) {
        // Rain keeps the fuel too wet to catch.
        if (cells.some((i) => flammable(g.ground[i]) || g.ground[i] === 'bare')) tell(f, 'rainOut', at)
        break
      }
      for (const i of cells) {
        const k = g.ground[i]
        if (flammable(k)) kindle(f, i, o.flint ? 1 : 0.75)
        else if (k === 'puddle' || k === 'water' || k === 'flood' || k === 'wet' || k === 'mud') {
          if (k !== 'water' && k !== 'flood') setGround(f, i, k === 'mud' ? 'wet' : k === 'wet' ? 'bare' : 'wet')
          setAir(f, i, 'steam', 6)
          setCharge(f, i, 0)
          tell(f, 'steam', cellCentre(g, i))
        } else if (k === 'ice' || k === 'frost') {
          setGround(f, i, k === 'ice' ? 'puddle' : 'wet')
          tell(f, 'melt', cellCentre(g, i))
        }
      }
      break
    }
    case 'warm': {
      for (const i of cells) {
        const k = g.ground[i]
        if (k === 'ice' || k === 'frost') {
          setGround(f, i, k === 'ice' ? 'puddle' : 'wet')
          tell(f, 'melt', cellCentre(g, i))
        }
      }
      break
    }
    case 'drench':
    case 'flood': {
      for (const i of cells) {
        const k = g.ground[i]
        const c = cellCentre(g, i)
        if (k === 'water' || k === 'flood') continue
        if (cold) {
          if (k === 'puddle' || k === 'wet' || k === 'mud') setGround(f, i, 'ice')
          else if (k !== 'rocks' && k !== 'bank') setGround(f, i, 'frost')
          tell(f, 'freeze', c)
          continue
        }
        if (k === 'fire') {
          setGround(f, i, 'wet')
          setAir(f, i, 'steam', 5)
          tell(f, 'wetStops', c, 'Water soaks the fuel and takes heat from the flames, so the fire goes out.')
          tell(f, 'steam', c)
        } else if (k === 'leaves' || k === 'grass') setGround(f, i, 'wet')
        else if (k === 'ice' || k === 'frost') setGround(f, i, 'puddle')
        else if (k === 'bare' || k === 'ash' || k === 'wet') {
          if (f.grid.soil[i] === 'dirt' && (k === 'wet' || e === 'flood')) {
            setGround(f, i, 'mud')
            tell(f, 'mud', c)
          } else setGround(f, i, e === 'flood' ? 'puddle' : 'wet')
        }
      }
      break
    }
    case 'mist': {
      const s = surr(f, at)
      if (f.sky.dewGap > 3 && !f.sky.fog) {
        // Dry air: only a light wetting, no mist.
        for (const i of cellsWithin(g, at, 14)) if (g.ground[i] === 'bare') setGround(f, i, 'wet')
        break
      }
      for (const i of cells) {
        if (g.ground[i] === 'fire') continue
        setAir(f, i, 'mist', 12)
      }
      tell(f, 'mist', at)
      void s
      break
    }
    case 'zap': {
      const start = cells.filter((i) => conducts(g.ground[i]))
      if (!start.length) break
      const depth = o.wire ? 5 : 3
      const secs = o.wire ? 5.5 : 4
      const seen = new Set<number>()
      let front = start
      for (let d = 0; d <= depth && front.length; d++) {
        const next: number[] = []
        for (const i of front) {
          if (seen.has(i)) continue
          seen.add(i)
          setCharge(f, i, secs)
          const k = g.ground[i]
          const why =
            k === 'water'
              ? 'River water has salts and minerals in it, so electricity travels through it.'
              : k === 'puddle'
                ? 'Puddle water has dust and minerals dissolved in it, so a zap spreads through it.'
                : 'Wet ground carries electricity much better than dry ground does.'
          tell(f, 'charged', cellCentre(g, i), why)
          // The charge runs on through water and puddles, not far through wet ground.
          for (const j of neighbours(i)) if (!seen.has(j) && (g.ground[j] === 'water' || g.ground[j] === 'puddle' || (d < 1 && conducts(g.ground[j])))) next.push(j)
        }
        front = next
      }
      break
    }
    case 'vines': {
      const s = surr(f, at)
      const sunny = f.sky.sunElevation > 10 && f.sky.cover < 0.7 && !f.sky.night
      if (!sunny) break
      for (const i of cells) {
        const k = g.ground[i]
        if ((g.soil[i] === 'grass' || g.soil[i] === 'dirt') && (k === 'bare' || k === 'wet' || k === 'leaves' || k === 'grass' || k === 'ash')) {
          setGround(f, i, 'vines', 8)
          tell(f, 'vines', cellCentre(g, i))
        }
      }
      void s
      break
    }
    case 'roll': {
      const i = cellAt(g, at)
      if (i < 0) break
      const sl = g.slope[i]
      if (sl >= 0.08 && (g.downX[i] || g.downY[i])) {
        f.rolls.push({ pos: { ...at }, dir: { x: g.downX[i], y: g.downY[i] }, life: 2.4, hit: [], by: o.by })
        tell(f, 'rockslide', at)
      } else for (const c of o.wide ? cells : [i]) if (g.ground[c] !== 'water') setGround(f, c, 'rocks')
      break
    }
    case 'bank': {
      let any = false
      for (const i of cells) {
        const k = g.ground[i]
        if (k === 'water' || k === 'flood' || k === 'bank') continue
        setGround(f, i, 'bank')
        any = true
      }
      if (any) tell(f, 'bank', at)
      break
    }
    case 'gust': {
      // Wind carries mist and steam away.
      let cleared = false
      for (const i of cells) if (g.air[i] !== 'none') {
        setAir(f, i, 'none')
        cleared = true
      }
      if (cleared) tell(f, 'drift', at, 'Wind carries mist and steam away, the same way it carries smoke.')
      // A gust fans fire downwind: each burning cell tries once to light its downwind neighbour.
      const w = windToward(f.sky)
      for (let i = 0; i < SIZE; i++) {
        if (g.ground[i] !== 'fire') continue
        const c = cellCentre(g, i)
        const j = cellAt(g, { x: c.x + w.x * CELL, y: c.y + w.y * CELL })
        if (j >= 0 && kindle(f, j, 0.9)) tell(f, 'spread', cellCentre(g, j), spreadWhy(f))
      }
      break
    }
    default:
      break
  }
  void o
}

function spreadWhy(f: Moment) {
  return f.sky.windSpeed >= 2 ? REACTIONS.spread.why : 'Dry leaves and grass catch fire from a burning neighbour.'
}

// ---- Time passing ----------------------------------------------------------------------------------------------

/** Moves rolling rocks and returns the units hit is left to sim; here they only change the land. */
export function stepRolls(f: Moment, dt: number) {
  const g = f.grid
  for (const r of f.rolls) {
    r.life -= dt
    const speed = 70
    r.pos = { x: r.pos.x + r.dir.x * speed * dt, y: r.pos.y + r.dir.y * speed * dt }
    const i = cellAt(g, r.pos)
    if (i < 0) {
      r.life = 0
      continue
    }
    if (g.ground[i] === 'water') {
      r.life = 0
      tell(f, 'rocksSplash', r.pos)
      for (const j of [i, ...neighbours(i)]) if (g.ground[j] !== 'water' && g.ground[j] !== 'fire') setGround(f, j, 'wet')
    } else if (g.ground[i] === 'fire') {
      // Rocks do not burn and do not put fire out.
    }
    if (r.life <= 0) continue
  }
  const done = f.rolls.filter((r) => r.life <= 0)
  for (const r of done) {
    const i = cellAt(g, r.pos)
    if (i >= 0 && g.ground[i] !== 'water' && g.ground[i] !== 'fire') setGround(f, i, 'rocks')
  }
  f.rolls = f.rolls.filter((r) => r.life > 0)
}

/** Advances the land by dt seconds: fire spreads and burns out, rain puts it out, gas drifts and fades. */
/** How fast a grass fire spreads: the chance per half second that a burning cell lights a dry neighbour (before wind). */
export const FIRE_TUNE = { spread: 0.14 }
/** Burnt ground stays black for as long as a fire can last, so what was lost can be seen at the end. */
const ASH_SECONDS = 130

export function tickSurfaces(f: Moment, dt: number) {
  const g = f.grid
  const acc = (f.told.__slow ?? 0) + dt
  const slow = acc >= 0.5
  f.told.__slow = slow ? acc - 0.5 : acc
  const w = windToward(f.sky)
  const ws = f.sky.windSpeed
  // Charge fades every tick.
  for (let i = 0; i < SIZE; i++) if (g.charge[i] > 0) setCharge(f, i, Math.max(0, g.charge[i] - dt) <= 0.0001 ? 0 : g.charge[i] - dt)
  // Timers.
  for (let i = 0; i < SIZE; i++) {
    const k = g.ground[i]
    if (k === 'fire') {
      g.timer[i] -= dt
      if (f.sky.rain > 0 && hash(f.rng ^ 77, i * 977 + Math.floor(f.time * 20)) < (clamp(0.25 + 0.25 * f.sky.rain, 0, 0.9) * dt)) {
        setGround(f, i, 'ash', ASH_SECONDS)
        tell(f, 'rainOut', cellCentre(g, i))
      } else if (g.timer[i] <= 0) {
        setGround(f, i, 'ash', ASH_SECONDS)
        tell(f, 'ash', cellCentre(g, i))
      }
    } else if (k === 'vines' || k === 'ash') {
      g.timer[i] -= dt
      if (g.timer[i] <= 0) setGround(f, i, 'bare')
    } else if (k === 'ice' || k === 'frost') {
      if (f.sky.air >= 0) {
        // Ice only stays below 0 degrees.
        g.timer[i] += dt
        if (g.timer[i] >= 2) {
          setGround(f, i, k === 'ice' ? 'puddle' : 'wet')
          tell(f, 'melt', cellCentre(g, i), 'Above 0 degrees Celsius ice melts back into water.')
        }
      } else g.timer[i] = 0
    } else if (k === 'puddle' && f.sky.air < 0) {
      g.timer[i] += dt
      if (g.timer[i] >= 6) {
        setGround(f, i, 'ice')
        tell(f, 'freeze', cellCentre(g, i))
      }
    }
  }
  if (!slow) return
  // Fire spreads every half second to dry neighbours, faster downwind and slower upwind.
  const burning: number[] = []
  for (let i = 0; i < SIZE; i++) if (g.ground[i] === 'fire') burning.push(i)
  // A fire starts small: it spreads slowly for its first half minute, then at its full rate.
  const ramp = f.goal.kind === 'fire' ? clamp(0.6 + (0.4 * f.time) / 30, 0.6, 1) : 1
  for (const i of burning) {
    const ci = cellCentre(g, i)
    for (const j of neighbours(i)) {
      const cj = cellCentre(g, j)
      const d = dist(ci, cj)
      const dx = (cj.x - ci.x) / d,
        dy = (cj.y - ci.y) / d
      const cos = dx * w.x + dy * w.y
      const factor = clamp(1 + 2.2 * cos * Math.min(ws, 9) / 6, 0.12, 3.5) * (d > CELL * 1.2 ? 0.7 : 1)
      const k = g.ground[j]
      if (flammable(k)) {
        if (kindle(f, j, FIRE_TUNE.spread * factor * ramp)) tell(f, 'spread', cj, spreadWhy(f))
      } else if (isWet(k) || k === 'ice' || k === 'frost') tell(f, 'wetStops', cj)
    }
  }
  // Gas drifts downwind and fades; mist dries up faster in sunshine.
  const sun = f.sky.sunElevation > 5 && f.sky.cover < 0.6
  const moves: [number, number][] = []
  for (let i = 0; i < SIZE; i++) {
    const a = g.air[i]
    if (a === 'none') continue
    g.airT[i] -= 0.5 * (a === 'mist' && sun ? 2 : 1)
    if (g.airT[i] <= 0) {
      setAir(f, i, 'none')
      continue
    }
    if (ws >= 1 && hash(f.rng ^ 5, i * 31 + Math.floor(f.time * 2)) < clamp(ws * 0.12, 0, 0.8)) {
      const c = i % COLS + (w.x > 0.38 ? 1 : w.x < -0.38 ? -1 : 0),
        r = Math.floor(i / COLS) + (w.y > 0.38 ? 1 : w.y < -0.38 ? -1 : 0)
      moves.push([i, c >= 0 && r >= 0 && c < COLS && r < ROWS ? r * COLS + c : -1])
    }
  }
  for (const [i, j] of moves) {
    const a = g.air[i],
      t = g.airT[i]
    if (a === 'none') continue
    setAir(f, i, 'none')
    if (j >= 0) {
      setAir(f, j, a, t)
      tell(f, 'drift', cellCentre(g, j))
    }
  }
}
