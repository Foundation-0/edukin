/**
 * What a moment is for. Each goal hands out objectives to the kin's minds, runs its own dynamics, and says when the
 * moment is over and how much was saved. Goals: calm a wild kin, grass fire, flood, frost night. A new kind of moment
 * (a crossing, a contest) is one more entry in `DEFS`; the surfaces, minds, dodging and noticing stay as they are.
 */
import { skyAt } from '../living/almanac'
import { species, type Id } from '../game'
import { moveEffect, moveName } from './moves'
import { rand } from './mind'
import {
  CELL, COLS, ROWS,
  type Area, type Effect, type Goal, type Moment, type Need, type Objective, type Point, type Unit, type Windup,
} from './types'
import {
  applyEffect, cellAt, cellCentre, cellsWithin, clamp, dist, flammable, neighbours, push, setGround, surr, tell, windToward, SIZE,
} from './surfaces'

// ---- Helpers shared with sim.ts -------------------------------------------------------------------------------------

export const unitOf = (f: Moment, key: string) => f.units.find((u) => u.key === key)
const allies = (f: Moment) => f.units.filter((u) => u.side === 'ally')

/** A move from the world (an ember, a frightened kin's spark) that lands on a place after a visible wind-up. */
export function hazard(f: Moment, by: string, name: string, effect: Effect, from: Point, to: Point, radius: number, damage: number, time = 0.9): Windup {
  const w: Windup = {
    id: f.nextId++, by, move: -1, name, element: 'fire', effect, from: { ...from }, to: { ...to }, at: null,
    total: time, left: time, damage, radius, source: null, sourceKind: 'none', boosted: false, rolled: false, dodged: [],
  }
  f.windups.push(w)
  push(f, { kind: 'windup', id: w.id, by, name, element: w.element, from: w.from, to: w.to, time, at: null, sourceKind: 'none' })
  return w
}

export interface GoalDef {
  /** Called when the moment starts, to lay the land for it. */
  prepare(f: Moment): void
  objectives(f: Moment): Objective[]
  /** Called every TICK. */
  tick(f: Moment, dt: number): void
  /** A kin's move landed at `at`. */
  onEffect(f: Moment, effect: Effect, at: Point, by: Unit | null): void
  score(f: Moment): number
  /** Whether the danger has passed or the time is up. */
  done(f: Moment): boolean
  /** Won, given a score. */
  won(f: Moment, score: number): boolean
}

// ---- Calm a wild kin ----------------------------------------------------------------------------------------------

export const NEED_WANTS: Record<Need, Effect[]> = {
  hot: ['drench', 'shade', 'mist'],
  coldwet: ['warm'],
  fog: ['gust'],
  mud: ['roll', 'bank'],
  fright: ['soothe', 'bank'],
}
export const NEED_TEXT: Record<Need, string> = {
  hot: 'is overheated in the Sun',
  coldwet: 'is cold and wet',
  fog: 'is lost in the fog',
  mud: 'is stuck in the mud',
  fright: 'is frightened by the thunder',
}
export const NEED_WHY: Record<Need, string> = {
  hot: 'Water soaks up the heat and takes it away as it dries, so the kin cools down.',
  coldwet: 'A warm spot gives heat back, so the kin dries off and stops shivering.',
  fog: 'Wind blows the fog away, so the kin can see where it is.',
  mud: 'Stones and packed earth are firm, so the kin can step out of the mud.',
  fright: 'A calm friend close by helps a frightened animal settle.',
}
/** What happened differs by the move that helped, so the line for a move that is not the usual one says its own reason. */
const WHY_BY_EFFECT: Partial<Record<Need, Partial<Record<Effect, string>>>> = {
  hot: {
    shade: 'Shade keeps the Sun off the kin, so it stops getting hotter.',
    mist: 'Tiny drops of water take heat away as they dry, so the kin cools down.',
  },
  fright: { bank: 'A bank of earth gives a little shelter, so a frightened animal settles.' },
}
export const whyFor = (need: Need, effect: Effect): string => WHY_BY_EFFECT[need]?.[effect] ?? NEED_WHY[need]

/** The trouble a wild kin could really be in under this sky, or null when none fits. */
export function needFor(sky: Moment['sky'], wetGround: boolean): Need | null {
  if (sky.thunder) return 'fright'
  if (sky.fog) return 'fog'
  if (sky.air <= 8 && sky.rain > 0) return 'coldwet'
  if (sky.air >= 24 && sky.sunny && sky.sunElevation > 20) return 'hot'
  if (sky.rain > 0 || wetGround) return 'mud'
  return null
}

const ACCIDENTS: Partial<Record<Effect, string>> = {
  zap: 'Frightened zap',
  ignite: 'Scorching flare',
  drench: 'Panicked splash',
  roll: 'Kicked rocks',
}

/**
 * How a wild kin settles, tuned so a calm takes about 30 to 60 seconds with the right helper and two minutes or more
 * with none: `start` is the calm it begins with, `idle` the slow drift when nobody is near, `steady` and `curious` the
 * rates a gentle kin near it adds each second, and `help` the calm one met need gives (halving each time after).
 */
export const CALM_TUNE = {
  start: 10,
  idle: -0.15,
  steady: 0.3,
  curious: 0.2,
  near: 0.05,
  /** How far a gentle kin's company reaches. The wild kin waits about 100 units from the party when the moment opens. */
  reach: 150,
  /** Seconds a calm moment stays quiet at the start: the kin look and arrive before anything is urgent. */
  quiet: 4,
  /** Per trouble: how many kin can fix it and how fast differs, so the same care takes about the same time. */
  help: { hot: 14, coldwet: 20, fog: 24, mud: 15, fright: 20 } as Record<Need, number>,
}

const calmDef: GoalDef = {
  prepare(f) {
    const g = f.goal
    if (g.kind !== 'calm') return
    const w = unitOf(f, g.wild)
    if (!w) return
    const cells = cellsWithin(f.grid, w.pos, 30)
    if (g.need === 'mud') for (const i of cells) if (f.grid.ground[i] !== 'water') setGround(f, i, 'mud')
    if (g.need === 'fog') for (const i of cellsWithin(f.grid, w.pos, 56)) { f.grid.air[i] = 'mist'; f.grid.airT[i] = 30 }
  },
  objectives(f) {
    const g = f.goal
    if (g.kind !== 'calm' || g.calm >= 100) return []
    const w = unitOf(f, g.wild)
    return w ? [{ id: 'calm', at: { ...w.pos }, wants: NEED_WANTS[g.need], urgency: 2 }] : []
  },
  tick(f, dt) {
    const g = f.goal
    if (g.kind !== 'calm') return
    const w = unitOf(f, g.wild)
    if (!w) return
    let rate = CALM_TUNE.idle
    for (const a of allies(f)) {
      if (a.downed) continue
      const d = dist(a.pos, w.pos)
      if (a.temper === 'steady' && d < CALM_TUNE.reach) rate += CALM_TUNE.steady
      else if (a.temper === 'curious' && d < CALM_TUNE.reach) rate += CALM_TUNE.curious
      else if (a.temper === 'bold') rate += d < 45 && Math.hypot(a.vel.x, a.vel.y) > 10 ? -2.5 : d < 60 ? CALM_TUNE.near : 0
    }
    const before = g.calm
    g.calm = clamp(g.calm + rate * dt, 0, 100)
    if (Math.floor(before) !== Math.floor(g.calm) && Math.floor(g.calm) % 5 === 0) push(f, { kind: 'calm', calm: g.calm, delta: g.calm - before })
    // A kin that is upset does things by accident. (Its cooldown ticks down once, in the moment loop.)
    const accident = ACCIDENTS[moveEffect(w.species, 0)]
    if (g.calm < 60 && w.cd[0] <= 0 && accident) {
      w.cd[0] = 3.5 + rand(f) * 2
      const a = rand(f) * Math.PI * 2,
        r = 14 + rand(f) * 22
      hazard(f, w.key, accident, moveEffect(w.species, 0), w.pos, { x: w.pos.x + Math.cos(a) * r, y: w.pos.y + Math.sin(a) * r }, 26, 3, 0.9)
    }
  },
  onEffect(f, effect, at, by) {
    const g = f.goal
    if (g.kind !== 'calm' || !by || by.side !== 'ally') return
    const w = unitOf(f, g.wild)
    if (!w || !NEED_WANTS[g.need].includes(effect)) return
    if (dist(at, w.pos) > (g.need === 'mud' ? 24 : 46)) return
    const gain = CALM_TUNE.help[g.need] / (1 + g.met * 0.5)
    g.met++
    g.calm = clamp(g.calm + gain, 0, 100)
    push(f, { kind: 'calm', calm: g.calm, delta: gain, why: whyFor(g.need, effect) })
  },
  score: (f) => (f.goal.kind === 'calm' ? f.goal.calm / 100 : 0),
  done: (f) => f.goal.kind === 'calm' && (f.goal.calm >= 100 || f.time >= f.goal.limit),
  won: (f, s) => s >= 1,
}

// ---- Grass fire -----------------------------------------------------------------------------------------------------

const areaCells = (f: Moment, a: Area) => cellsWithin(f.grid, a.at, a.r)
function noteHits(f: Moment, a: Area, test: (i: number) => boolean) {
  for (const i of areaCells(f, a)) if (test(i) && !a.hits.includes(i)) a.hits.push(i)
}
const nearestTo = (f: Moment, to: Point, test: (i: number) => boolean): number => {
  let best = -1,
    bd = Infinity
  for (let i = 0; i < SIZE; i++) {
    if (!test(i)) continue
    const d = dist(cellCentre(f.grid, i), to)
    if (d < bd) {
      bd = d
      best = i
    }
  }
  return best
}
const toward = (from: Point, to: Point, by: number): Point => {
  const d = dist(from, to) || 1
  return { x: from.x + ((to.x - from.x) / d) * by, y: from.y + ((to.y - from.y) / d) * by }
}

/**
 * Where the grass fire sits: the orchard this far downwind of the moment's centre, the fire starting this far upwind of
 * the orchard in a patch of this radius, and the seconds with no flame left before the fire counts as out.
 */
export const FIRE_SETUP = { orchardAhead: 100, startBack: 130, startRadius: 50, startWithin: 150, coolDown: 18 }

const fireDef: GoalDef = {
  prepare(f) {
    const g = f.goal
    if (g.kind !== 'fire') return
    const grid = f.grid
    const leafy = surr(f, f.centre).plants.leafFall
    for (let i = 0; i < SIZE; i++)
      if ((grid.ground[i] === 'bare' || grid.ground[i] === 'ash') && grid.soil[i] !== 'rock' && grid.soil[i] !== 'sand' && ((i * 2654435761) >>> 0) / 4294967296 < 0.6) grid.ground[i] = leafy ? 'leaves' : 'grass'
    for (const a of g.areas) a.fuel = areaCells(f, a).filter((i) => flammable(grid.ground[i])).length
    // The fire starts upwind of the area, so the wind carries it toward it.
    const w = windToward(f.sky)
    const a = g.areas[0]
    let start = { x: a.at.x - w.x * FIRE_SETUP.startBack, y: a.at.y - w.y * FIRE_SETUP.startBack }
    // The patch must lie on the moment's ground, even if the wind has turned since the event rose.
    if (dist(start, f.centre) > FIRE_SETUP.startWithin) start = toward(f.centre, start, FIRE_SETUP.startWithin)
    for (const i of cellsWithin(grid, start, FIRE_SETUP.startRadius)) if (flammable(grid.ground[i])) setGround(f, i, 'fire', 6)
  },
  objectives(f) {
    const g = f.goal
    if (g.kind !== 'fire') return []
    const a = g.areas[0]
    const out: Objective[] = []
    const inside = nearestTo(f, a.at, (i) => f.grid.ground[i] === 'fire' && dist(cellCentre(f.grid, i), a.at) <= a.r + CELL)
    if (inside >= 0) out.push({ id: 'fire-in', at: cellCentre(f.grid, inside), wants: ['drench', 'flood', 'bank'], urgency: 5 })
    const front = nearestTo(f, a.at, (i) => f.grid.ground[i] === 'fire')
    if (front >= 0) {
      const c = cellCentre(f.grid, front)
      const d = dist(c, a.at)
      // Wet the fuel just ahead of the flames, and pile earth further on to make a strip with nothing to burn.
      out.push({ id: 'fire-front', at: toward(c, a.at, 14), wants: ['drench', 'flood', 'bank'], urgency: 4 - d / 200 })
      if (d > a.r + 40) out.push({ id: 'fire-strip', at: toward(c, a.at, Math.min(d - a.r - 10, 48)), wants: ['bank'], urgency: 3 - d / 200 })
      // A kin that cannot get at the front (the fire is in its way) works on the flames nearest to it.
      for (const u of allies(f)) {
        const near = u.downed ? -1 : nearestTo(f, u.pos, (i) => f.grid.ground[i] === 'fire')
        if (near >= 0) out.push({ id: 'fire-near-' + u.key, at: cellCentre(f.grid, near), wants: ['drench', 'flood'], urgency: 1 })
      }
    }
    return out
  },
  tick(f) {
    const g = f.goal
    if (g.kind !== 'fire') return
    if (Math.floor(f.time * 2) !== Math.floor((f.time - 0.05) * 2)) for (const a of g.areas) noteHits(f, a, (i) => f.grid.ground[i] === 'fire' || f.grid.ground[i] === 'ash')
    // Embers fly downwind in a breeze and start new fires, so the shadow on the ground is a warning to step away.
    if (f.sky.windSpeed >= 3 && Math.floor(f.time / 7) !== Math.floor((f.time - 0.05) / 7)) {
      const burning: number[] = []
      for (let i = 0; i < SIZE; i++) if (f.grid.ground[i] === 'fire') burning.push(i)
      if (burning.length) {
        const from = cellCentre(f.grid, burning[Math.floor(rand(f) * burning.length)])
        const w = windToward(f.sky)
        const d = 40 + rand(f) * 30
        hazard(f, 'world', 'Falling ember', 'ignite', from, { x: from.x + w.x * d, y: from.y + w.y * d }, 14, 2, 1.1)
      }
    }
  },
  onEffect() {},
  score(f) {
    const g = f.goal
    if (g.kind !== 'fire') return 0
    const fuel = g.areas.reduce((n, a) => n + a.fuel, 0)
    const burnt = g.areas.reduce((n, a) => n + a.hits.length, 0)
    return fuel <= 0 ? 1 : clamp(1 - burnt / fuel, 0, 1)
  },
  done(f) {
    if (f.goal.kind !== 'fire') return false
    if (f.time >= f.goal.limit) return true
    if (f.time < 2) return false
    for (let i = 0; i < SIZE; i++)
      if (f.grid.ground[i] === 'fire') {
        f.goal.out = 0
        return false
      }
    // The last flame is out; the embers cool for a few seconds before anyone calls it over.
    f.goal.out = (f.goal.out ?? 0) + 0.05
    return f.goal.out >= FIRE_SETUP.coolDown
  },
  won: (f, s) => s >= 0.5,
}

// ---- Flood ----------------------------------------------------------------------------------------------------------

/** How fast the river spreads over low ground: the chance per half second that a wet cell floods a neighbour (before downhill). */
export const FLOOD_TUNE = { spread: 0.06, /** The river rises gradually: seconds to full speed, and the share of it at the start. */ opening: 40, slowStart: 0.3 }

const floodDef: GoalDef = {
  prepare() {},
  objectives(f) {
    const g = f.goal
    if (g.kind !== 'flood') return []
    const a = g.areas[0]
    const front = nearestTo(f, a.at, (i) => f.grid.ground[i] === 'flood' || f.grid.ground[i] === 'water')
    if (front < 0) return []
    const c = cellCentre(f.grid, front)
    const d = dist(c, a.at)
    if (d < 6) return []
    return [{ id: 'flood-bank', at: toward(c, a.at, Math.min(30, d * 0.4)), wants: ['bank', 'roll'], urgency: 3 }]
  },
  tick(f, dt) {
    const g = f.goal
    if (g.kind !== 'flood') return
    const grid = f.grid
    const half = Math.floor(f.time * 2) !== Math.floor((f.time - dt) * 2)
    g.rise -= dt
    if (!half) return
    if (g.rise > 0) {
      const ease = clamp(FLOOD_TUNE.slowStart + (1 - FLOOD_TUNE.slowStart) * (f.time / FLOOD_TUNE.opening), FLOOD_TUNE.slowStart, 1)
      const wet: number[] = []
      for (let i = 0; i < SIZE; i++) if (grid.ground[i] === 'water' || grid.ground[i] === 'flood') wet.push(i)
      for (const i of wet) {
        const ci = cellCentre(grid, i)
        for (const j of neighbours(i)) {
          const k = grid.ground[j]
          if (k === 'water' || k === 'flood') continue
          const cj = cellCentre(grid, j)
          const d = dist(ci, cj)
          const dot = ((cj.x - ci.x) * grid.downX[i] + (cj.y - ci.y) * grid.downY[i]) / d
          const align = dot > 0.3 ? 1.6 : dot < -0.3 ? 0.4 : 1
          if (rand(f) > FLOOD_TUNE.spread * align * ease) continue
          if (k === 'rocks' || k === 'bank') {
            tell(f, 'divert', cj)
            continue
          }
          setGround(f, j, 'flood')
          if (dot > 0.3) tell(f, 'floodRuns', cj)
        }
      }
    } else {
      for (let i = 0; i < SIZE; i++) if (grid.ground[i] === 'flood' && rand(f) < 0.25) setGround(f, i, grid.soil[i] === 'dirt' ? 'mud' : 'wet')
    }
    for (const a of g.areas) noteHits(f, a, (i) => grid.ground[i] === 'flood')
  },
  onEffect() {},
  score(f) {
    const g = f.goal
    if (g.kind !== 'flood') return 0
    const total = g.areas.reduce((n, a) => n + areaCells(f, a).length, 0)
    const hit = g.areas.reduce((n, a) => n + a.hits.length, 0)
    return total ? clamp(1 - hit / total, 0, 1) : 1
  },
  done(f) {
    if (f.goal.kind !== 'flood') return false
    if (f.time >= f.goal.limit) return true
    return f.goal.rise <= 0 && !f.grid.ground.includes('flood')
  },
  won: (f, s) => s >= 0.5,
}

// ---- Frost night ------------------------------------------------------------------------------------------------------

export const HURT_LIMIT = 12
/** Seedlings take hurt at or below this temperature (degrees). */
export const HURT_AT = -2
/** A frost night needs the air this cold or colder: cold enough that seedlings are hurt with nobody helping. */
export const FROST_COLD = HURT_AT - 0.5
/** A frost settles: the cuttings start this many degrees warmer than the air, and the cold closes in over `opening` seconds. */
export const FROST_TUNE = {
  settle: 6, opening: 30,
  /** The longest a frost night lasts: time for a bare cutting to freeze and for a covered one to come through. */
  limit: 60,
  /** How near a move has to land to help a cutting: only that one, so a bare one beside it stays bare. */
  radius: 16,
  /** How near the child has to come to the cutting the kin left, for them to see to it too. */
  near: 28,
}
/**
 * The kin see to the cuttings by themselves, all but one: the one farthest from the child. Come near it and they help
 * it too. Left alone it stays bare beside the covered ones, and what the cold does to it can be seen.
 */
export function leaveOne(f: Moment) {
  if (f.goal.kind !== 'frost' || f.goal.seedlings.length < 2) return
  const far = [...f.goal.seedlings].sort((a, b) => dist(b.at, f.player) - dist(a.at, f.player))[0]
  for (const s of f.goal.seedlings) {
    if (s === far) s.wait = true
    else delete s.wait
  }
}

/** Whether a rock stands close enough to a young plant for its warmth to reach it. */
export const rockBy = (f: Moment, at: Point): boolean => {
  const rock = surr(f, at).ground.nearRock
  return !!rock && dist(rock, at) <= 36
}

/**
 * The cutting the kin left for the child, once it really is the only one that nobody has covered or sprayed. While others
 * are bare too there is nothing to compare, and "one is still bare" would not be so.
 */
export function loneBare(f: Moment) {
  if (f.goal.kind !== 'frost') return null
  const bare = f.goal.seedlings.filter((s) => !s.lost && s.cover <= 0 && s.spray <= 0)
  return bare.length === 1 && bare[0].wait ? bare[0] : null
}

const frostDef: GoalDef = {
  prepare(f) {
    const g = f.goal
    if (g.kind !== 'frost') return
    const m = Math.floor(f.t0)
    const day = skyAt(m - 12 * 60, f.seed)
    const warmDay = day.sun.elevation > 20 && day.weather.cover < 0.6
    for (const s of g.seedlings) {
      s.temp = f.sky.air + FROST_TUNE.settle
      s.rock = warmDay && rockBy(f, s.at)
    }
    leaveOne(f)
  },
  objectives(f) {
    const g = f.goal
    if (g.kind !== 'frost') return []
    const out: Objective[] = []
    g.seedlings.forEach((s, i) => {
      if (s.lost || s.wait) return
      const wants: Effect[] = []
      if (s.cover < 15) wants.push('cover')
      if (f.sky.air < 0 && s.spray < 8) wants.push('drench')
      if (!s.rock && rockBy(f, s.at)) wants.push('warm')
      if (wants.length && s.temp < 3) out.push({ id: 'seedling-' + i, at: { ...s.at }, wants, urgency: 3 - s.temp / 4 })
    })
    return out
  },
  tick(f, dt) {
    const g = f.goal
    if (g.kind !== 'frost') return
    for (let i = 0; i < g.seedlings.length; i++) {
      const s = g.seedlings[i]
      if (s.lost) continue
      if (s.wait && dist(s.at, f.player) <= FROST_TUNE.near) delete s.wait
      s.cover = Math.max(0, s.cover - dt)
      s.spray = Math.max(0, s.spray - dt)
      let eq = f.sky.air + (s.cover > 0 ? 2.5 : 0) + (s.rock ? 2 : 0) + FROST_TUNE.settle * Math.max(0, 1 - f.time / FROST_TUNE.opening)
      if (s.spray > 0) eq = Math.max(eq, -0.5)
      s.temp += (eq - s.temp) * 0.2 * dt
      if (s.temp <= HURT_AT) s.hurt += dt
      if (s.hurt >= HURT_LIMIT) {
        s.lost = true
        push(f, { kind: 'seedling', index: i, temp: s.temp, lost: true })
      } else if (Math.floor(f.time) !== Math.floor(f.time - dt)) push(f, { kind: 'seedling', index: i, temp: s.temp, lost: false })
    }
  },
  onEffect(f, effect, at) {
    const g = f.goal
    if (g.kind !== 'frost') return
    g.seedlings.forEach((s, i) => {
      if (s.lost || dist(s.at, at) > FROST_TUNE.radius) return
      if (effect === 'cover') {
        s.cover = 60
        tell(f, 'cover', at)
        push(f, { kind: 'seedling', index: i, temp: s.temp, lost: false, why: 'A covering traps the warmth that comes up from the ground.' })
      } else if (effect === 'drench' && f.sky.air < 0) {
        s.spray = 25
        tell(f, 'freezeHeat', at)
      } else if (effect === 'warm' && !s.rock) {
        if (rockBy(f, s.at)) {
          s.rock = true
          tell(f, 'rockHeat', at)
        }
      }
    })
  },
  score(f) {
    const g = f.goal
    if (g.kind !== 'frost') return 0
    return g.seedlings.length ? g.seedlings.filter((s) => !s.lost).length / g.seedlings.length : 1
  },
  done(f) {
    return f.goal.kind === 'frost' && (f.time >= f.goal.limit || f.goal.seedlings.every((s) => s.lost))
  },
  won: (f, s) => s >= 0.5,
}

const DEFS: Record<Goal['kind'], GoalDef> = { calm: calmDef, fire: fireDef, flood: floodDef, frost: frostDef }
export const goalDef = (f: Moment): GoalDef => DEFS[f.goal.kind]
export { COLS, ROWS, cellAt, species }
export type { Id }
