// The play of Afield: kin that carry warmth and water about the valley, and what the valley does in answer.
// No drawing and no input devices here. `stepGame` is told what the player is doing and what the weather is,
// moves warmth and water by the rules in rules.ts, and reports what happened so it can be shown and heard.
import { KNACKS, WONDER_ORDER, WONDERS, type KinId, type KnackId, type WonderId } from './content'
import type { Vec3 } from './gl/math'
import {
  APART,
  ASK_WITHIN,
  FEEL,
  LEFT,
  LEFT_FOR,
  newGuess,
  shadeOf,
  sideOf,
  sunny,
  sunPair,
  type Guess,
  type Shade,
} from './guess'
import type { Follower, Hero } from './play'
import {
  CUP,
  drying,
  LATENT,
  lively,
  pour,
  rising,
  ROCK_DARK,
  settled,
  touch,
  TOUCH,
  weather,
  type Body,
  type Weather,
} from './rules'

export interface Kin extends Follower {
  id: KinId
  body: Body
  /** Cups of water it is carrying (Rillip only). */
  cups: number
  joined: boolean
}
export interface Rock {
  id: string
  /** What to call it: "basalt", "marble", "standing stone". */
  name: string
  x: number
  y: number
  z: number
  /** About how tall it stands, for placing what rises off it. */
  tall: number
  body: Body
  /** Pots carried off by drying since water was last poured on it while it was hot. */
  dried: number
  /** How warm it was as the last drop landed on it: only what it loses after that is the drying's own work. */
  poured?: number
  /** Warm water rises out of the ground against it: how warm that water is. */
  fed?: number
}
/** A patch of ground that has been wetted or warmed. */
export interface Patch {
  x: number
  y: number
  z: number
  body: Body
  age: number
}
/** A cloud of fine drops hanging in the air. */
export interface Mist {
  x: number
  y: number
  z: number
  r: number
  life: number
}

/** The weather where the hero is, and what the Sun is doing. */
export interface Air extends Weather {
  /** The river's temperature, degrees C. */
  water: number
  /** Which way the wind blows toward, as a unit vector over the ground. */
  blow: readonly [number, number]
}

export interface Game {
  kin: Kin[]
  /** Which kin acts when asked. */
  lead: number
  rocks: Rock[]
  patches: Patch[]
  mists: Mist[]
  wonders: Partial<Record<WonderId, 'open' | 'told'>>
  knacks: KnackId[]
  /** The hug going on now: who with, and the pots gained and lost so far. */
  hug: { body?: Body; gained: number; lost: number; held: number }
  /**
   * The stone Cindrift hugged last and what it got from it, over all its hugs of that one, and what it has given away
   * to stones since it last got any warmth.
   */
  stone: { body?: Body; got: number; gave: number }
  /** Sunlit rocks felt lately: how warm the last dark one and the last pale one were, and how many seconds ago. */
  felt: Partial<Record<Shade, { temp: number; ago: number }>>
  /** Two rocks in one Sun that Cindrift has asked about, and whether it has asked on this visit. */
  guess?: Guess
  asked: boolean
  /** Seconds spent being carried up by rising air, and seconds with a rainbow in view. */
  soared: number
  bowed: number
  /** Seconds until the rocks next sit in the weather (they are slow, so not every frame). */
  due: number
}

export type Happening =
  /** Warmth passing this frame: `pots` of it, from one place to another. */
  | { kind: 'flow'; from: Vec3; to: Vec3; pots: number }
  | { kind: 'pour'; at: Vec3; steam: boolean }
  | { kind: 'fill'; at: Vec3 }
  | { kind: 'spray'; at: Vec3 }
  | { kind: 'vent'; at: Vec3 }
  | { kind: 'wisp'; at: Vec3 }
  | { kind: 'wonder'; id: WonderId }
  | { kind: 'join'; id: KinId }
  /** Two rocks in one Sun: Cindrift asks which is warmer, then says what the first one it was taken to feels like. */
  | { kind: 'ask' }
  | { kind: 'felt'; temp: number }
  /** Both have been felt and there was no difference to speak of (a cloud came, or one was hugged cool). */
  | { kind: 'alike' }

export type Aim =
  | { kind: 'rock'; rock: Rock; body: Body; at: Vec3; name: string }
  | { kind: 'kin'; kin: Kin; body: Body; at: Vec3; name: string }
  | { kind: 'patch'; patch: Patch; body: Body; at: Vec3; name: string }
  | { kind: 'water'; at: Vec3; name: string }

export const REACH = 50,
  /** Cups Rillip can carry, and how fast it fills and pours (cups a second). */
  CUPS = 6,
  FILL = 2.4,
  POUR = 1.1,
  /** A kin that takes its warmth from outside will follow once it is this warm. */
  JOINS_AT = 17,
  /** Seconds after which a rock felt earlier no longer counts as "just now": the Sun has moved on. */
  FELT_FOR = 180

const KIN_BODY: Record<KinId, () => Body> = {
  // Pale coats: on their own the kin take in little of the Sun, so their warmth has to come from somewhere.
  ember: () => ({ temp: 9, mass: 6, dark: 0.25, wet: 0, bare: 0.35 }),
  dew: () => ({ temp: 9, mass: 5, dark: 0.2, wet: 0, bare: 0.35 }),
}

/** What dries off can be seen as a wisp only where it is warm and the air over it is a good deal cooler. */
const steams = (b: Body, air: Air) => drying(b, air) > 0.04 && b.temp > air.air + 8

export const newKin = (id: KinId, x: number, z: number, joined: boolean): Kin => ({
  id,
  x,
  y: 0,
  z,
  hop: 0,
  flip: false,
  body: KIN_BODY[id](),
  cups: 0,
  joined,
})

export interface RockSource {
  id: string
  taxon: string
  x: number
  z: number
  /** Half its width on the map, in units. */
  half: number
}
/**
 * A ring of stones round a small warm spring. The water was warmed deep underground and comes up at `fed` degrees, day
 * and night. That is a little above a warm bath, and the stones round it rest a few degrees below.
 */
export const newSpring = (x: number, y: number, z: number, fed = 42): Rock => ({
  id: 'spring',
  name: 'spring stones',
  x,
  y,
  z,
  tall: 9,
  // Where they have come to rest long before anybody is there to feel them.
  body: { temp: fed - 4, mass: 30, dark: 0.6, wet: 0, shaded: true },
  dried: 0,
  fed,
})

/** A rock as a body: the bigger it is the more warmth it holds, and its kind of stone sets how dark it is. */
export function newRock(s: RockSource, y: number, shaded: boolean, w: Weather): Rock {
  const body: Body = {
    temp: 0,
    mass: Math.round(8 + s.half * s.half * 0.09),
    dark: ROCK_DARK[s.taxon] ?? 0.55,
    wet: 0,
    shaded,
  }
  body.temp = settled(body, w)
  return {
    id: s.id,
    name: s.taxon === 'standingstone' ? 'standing stone' : s.taxon,
    x: s.x,
    y,
    z: s.z,
    tall: s.half * 1.1,
    body,
    dried: 0,
  }
}

export const newGame = (kin: Kin[], rocks: Rock[]): Game => ({
  kin,
  lead: 0,
  rocks,
  patches: [],
  mists: [],
  wonders: {},
  knacks: [],
  hug: { gained: 0, lost: 0, held: 0 },
  stone: { got: 0, gave: 0 },
  felt: {},
  asked: false,
  soared: 0,
  bowed: 0,
  due: 0,
})

export const has = (g: Game, k: KnackId) => g.knacks.includes(k)
export const leadOf = (g: Game): Kin | undefined => {
  const k = g.kin[g.lead]
  return k?.joined ? k : g.kin.find((x) => x.joined)
}
/** Wonders the kin are waiting to talk about, in the order they bring them up. */
export const waiting = (g: Game): WonderId[] => WONDER_ORDER.filter((id) => g.wonders[id] === 'open')

/**
 * Which question a talk is about. The kin that was tapped is heard first (`who`); then the question just asked out
 * loud (`fresh`); then whatever the leading kin is waiting to ask; then the oldest.
 */
export function nextTalk(g: Game, who?: KinId, fresh?: WonderId): WonderId | undefined {
  const open = waiting(g),
    of = (id: KinId | undefined) => open.find((w) => WONDERS[w].kin === id)
  if (who) return of(who)
  return fresh && open.includes(fresh) ? fresh : (of(leadOf(g)?.id) ?? open[0])
}

/** The talk is done: the wonder is settled and the kin has its knack. */
export function settle(g: Game, id: WonderId, knack: KnackId) {
  g.wonders[id] = 'told'
  if (id === 'dark-warms') g.guess = undefined
  if (!has(g, knack)) g.knacks.push(knack)
  const ember = g.kin.find((k) => k.id === 'ember')
  if (knack === 'soot-coat' && ember) ember.body.dark = 0.95
  return KNACKS[knack]
}

/** Passes the lead to the next kin that has joined. */
export function nextLead(g: Game) {
  for (let i = 1; i <= g.kin.length; i++) {
    const j = (g.lead + i) % g.kin.length
    if (g.kin[j].joined) {
      g.lead = j
      return
    }
  }
}

/**
 * What the hero is facing: the nearest rock, kin or patch within reach and ahead of them (or right beside
 * them), or open water if the lead kin carries water and the hero stands at its edge.
 */
export function aimOf(
  g: Game,
  hero: Hero,
  waterOver: (x: number, z: number) => number | undefined,
): Aim | undefined {
  const lead = leadOf(g),
    fx = Math.sin(hero.heading),
    fz = -Math.cos(hero.heading)
  let best: Aim | undefined,
    score = Infinity
  // `strict` is for a kin that is already walking with the hero: it is always close by, so it only counts
  // when the hero has turned to face it.
  const offer = (x: number, y: number, z: number, make: () => Aim, strict = false) => {
    const dx = x - hero.x,
      dz = z - hero.z,
      d = Math.hypot(dx, dz)
    if (d > (strict ? 40 : REACH)) return
    const ahead = d < 1 ? 1 : (dx * fx + dz * fz) / d
    if (strict ? ahead < 0.75 : ahead < 0.15 && d > 18) return
    // Nearer is better, and straight ahead is better than off to the side.
    const s = d * (1.6 - ahead) * (strict ? 1.6 : 1)
    if (s < score) {
      score = s
      best = make()
    }
  }
  for (const r of g.rocks)
    offer(r.x, r.y, r.z, () => ({
      kind: 'rock',
      rock: r,
      body: r.body,
      at: [r.x, r.y + r.tall * 0.5, r.z],
      name: r.name,
    }))
  for (const k of g.kin)
    if (k !== lead && (!k.joined || lead?.id === 'ember'))
      offer(
        k.x,
        k.y,
        k.z,
        () => ({ kind: 'kin', kin: k, body: k.body, at: [k.x, k.y + 10, k.z], name: k.id }),
        k.joined,
      )
  for (const p of g.patches)
    offer(p.x, p.y, p.z, () => ({
      kind: 'patch',
      patch: p,
      body: p.body,
      at: [p.x, p.y + 2, p.z],
      name: p.body.wet > 0.05 ? 'puddle' : 'warm ground',
    }))
  if (lead?.id === 'dew') {
    // Water to fill from. With room for more, water a step or two ahead comes before anything else in reach;
    // water underfoot, or any water once it is full, counts only when nothing else is faced.
    const thirsty = lead.cups < CUPS - 0.05
    for (const reach of [14, 28, 0]) {
      if (best && !(thirsty && reach > 0)) continue
      const x = hero.x + fx * reach,
        z = hero.z + fz * reach,
        top = waterOver(x, z)
      if (top !== undefined) return { kind: 'water', at: [x, top, z], name: 'water' }
    }
  }
  return best
}

function open(g: Game, id: WonderId, out: Happening[]) {
  if (g.wonders[id]) return
  g.wonders[id] = 'open'
  out.push({ kind: 'wonder', id })
}

/** Cindrift notices a dark and a pale rock in one Sun and asks which is warmer; walking right away ends it. */
function wonderWhich(g: Game, hero: Hero, lead: Kin | undefined, air: Air, dt: number, out: Happening[]) {
  const q = g.guess
  if (q) {
    const far = Math.min(
      Math.hypot(q.dark.x - hero.x, q.dark.z - hero.z),
      Math.hypot(q.pale.x - hero.x, q.pale.z - hero.z),
    )
    q.away = far > LEFT ? q.away + dt : 0
    if (q.away > LEFT_FOR) g.guess = undefined
    return
  }
  if (g.asked || g.wonders['warmth-moves'] !== 'told' || g.wonders['dark-warms']) return
  if (lead?.id !== 'ember' || !hero.grounded) return
  // One of the two hugged a moment ago would give it away.
  if (g.felt.dark || g.felt.pale) return
  const pair = sunPair(g.rocks, air, hero, ASK_WITHIN)
  if (!pair) return
  g.guess = newGuess(pair)
  g.asked = true
  out.push({ kind: 'ask' })
}

/** A rock has been held long enough to know how warm it is. */
function feltRock(g: Game, r: Rock, out: Happening[]) {
  const q = g.guess,
    side = sideOf(q, r),
    { dark, pale } = side && q ? q.felt : { dark: g.felt.dark?.temp, pale: g.felt.pale?.temp }
  if (!shadeOf(r)) return
  if (dark !== undefined && pale !== undefined) {
    if (dark - pale >= APART) open(g, 'dark-warms', out)
    else if (side) {
      out.push({ kind: 'alike' })
      g.guess = undefined
    }
  } else if (side) out.push({ kind: 'felt', temp: q!.felt[side]! })
}

const chest = (k: Kin): Vec3 => [k.x, k.y + 9, k.z]

/** Finds the patch of ground at (x, z), or makes one. Ground starts at the air's temperature. */
function patchAt(g: Game, x: number, y: number, z: number, air: number): Patch {
  let p = g.patches.find((q) => Math.hypot(q.x - x, q.z - z) < 22)
  if (!p) {
    p = { x, y, z, body: { temp: air, mass: 14, dark: 0.6, wet: 0 }, age: 0 }
    g.patches.push(p)
    if (g.patches.length > 10) g.patches.shift()
  }
  return p
}

export interface Doing {
  /** The act button is held. */
  act: boolean
  /** The hero is riding rising air under the kite, and a rainbow is in view (0 to 1). */
  soaring: boolean
  bow: number
}

/**
 * One step of the play. `aim` is what the hero faces (from aimOf), `footing` gives the height of the ground.
 * Returns what happened, for showing and sounding.
 */
export function stepGame(
  g: Game,
  hero: Hero,
  aim: Aim | undefined,
  doing: Doing,
  air: Air,
  dt: number,
  footing: (x: number, z: number) => number,
): Happening[] {
  const out: Happening[] = [],
    lead = leadOf(g)

  // The rocks sit in the weather. They change slowly, so a few times a second is plenty.
  g.due -= dt
  if (g.due <= 0) {
    const span = 0.25 - g.due
    g.due = 0.25
    for (const r of g.rocks) {
      const wet = r.body.wet > 0,
        a = weather(r.body, air, span)
      // The spring goes on putting warmth into its stones, a little at a time. While they are wet all of it goes into
      // making the water fly off, so the stones go on cooling until they are dry.
      let vapour = a.vapour
      if (r.fed !== undefined && r.body.temp < r.fed) {
        const given = (r.fed - r.body.temp) * (1 - Math.exp(-span / 12))
        if (r.body.wet > 0.02) {
          const cups = Math.min(r.body.wet, (given * r.body.mass) / LATENT)
          r.body.wet -= cups
          vapour += cups * LATENT
        } else r.body.temp += given
      }
      if (wet) {
        r.dried += vapour
        if (steams(r.body, air))
          out.push({ kind: 'wisp', at: [r.x, r.y + r.tall, r.z] })
        // The surprise is that it goes on cooling after the last drop, so that has to have happened.
        if (r.dried > 300 && r.poured !== undefined && r.body.temp < r.poured - 1) open(g, 'wet-cools', out)
      } else {
        r.dried = 0
        r.poured = undefined
      }
    }
    for (const p of g.patches) {
      p.age += span
      weather(p.body, air, span)
      if (p.body.wet > 0 && steams(p.body, air)) out.push({ kind: 'wisp', at: [p.x, p.y + 3, p.z] })
    }
    g.patches = g.patches.filter((p) => p.body.wet > 0.02 || p.body.temp - air.air > 1.5 || p.age < 4)
  }
  for (const m of g.mists) m.life -= dt
  g.mists = g.mists.filter((m) => m.life > 0)

  // The kin sit in the weather too. One that knows how stretches out in the Sun while the hero stands still.
  const basking = has(g, 'sun-seeker') && hero.pace < 0.1 && hero.grounded
  for (const k of g.kin) {
    const b = k.body
    if (k.joined && basking) {
      // Spread flat, it shows the Sun (and the air) far more of itself.
      const spread: Body = { ...b, bare: 0.9, dark: Math.max(b.dark, 0.9) }
      weather(spread, air, dt)
      b.temp = spread.temp
      b.wet = spread.wet
    } else if (k.joined) weather(b, air, dt)
    // A kin by the river that has not joined yet stays as cold as the water it sits beside.
    if (!k.joined) {
      b.temp += (air.water - b.temp) * (1 - Math.exp(-dt / 25))
      if (b.temp >= JOINS_AT) {
        k.joined = true
        out.push({ kind: 'join', id: k.id })
        open(g, 'cold-slow', out)
      }
    }
  }

  if (doing.soaring) {
    g.soared += dt
    if (g.soared > 1) open(g, 'warm-air-rises', out)
  }
  if (doing.bow > 0.35) {
    g.bowed += dt
    if (g.bowed > 1) open(g, 'mist-bow', out)
  }

  for (const s of ['dark', 'pale'] as const) {
    const f = g.felt[s]
    if (f && (f.ago += dt) > FELT_FOR) delete g.felt[s]
  }
  wonderWhich(g, hero, lead, air, dt, out)

  if (!doing.act || !lead) {
    g.hug = { gained: 0, lost: 0, held: 0 }
    return out
  }
  const target = aim && aim.kind !== 'water' ? aim : undefined

  if (lead.id === 'ember') {
    if (target) {
      // The kin has to be up against the thing before any warmth can pass.
      if (Math.hypot(lead.x - target.at[0], lead.z - target.at[2]) > 24) return out
      if (g.hug.body !== target.body) {
        g.hug = { body: target.body, gained: 0, lost: 0, held: 0 }
        const s = target.kind === 'rock' ? shadeOf(target.rock) : undefined
        if (s && !target.body.shaded && sunny(air)) g.felt[s] = { temp: target.body.temp, ago: 0 }
        const side = target.kind === 'rock' ? sideOf(g.guess, target.rock) : undefined
        if (g.guess && side) {
          g.guess.first ??= side
          g.guess.felt[side] ??= target.body.temp
        }
      }
      // It takes a moment up against a rock to know how warm it is.
      const before = g.hug.held
      g.hug.held += dt
      if (before < FEEL && g.hug.held >= FEEL && target.kind === 'rock') feltRock(g, target.rock, out)
      const moved = touch(target.body, lead.body, dt, has(g, 'belly-hug') ? TOUCH * 2 : TOUCH)
      if (moved > 0) g.hug.gained += moved
      else g.hug.lost -= moved
      if (Math.abs(moved) > 0.02 * dt)
        out.push(
          moved > 0
            ? { kind: 'flow', from: target.at, to: chest(lead), pots: moved }
            : { kind: 'flow', from: chest(lead), to: target.at, pots: -moved },
        )
      // Short hugs count together, so a child who taps comes to the same question as one who holds. What it gets counts
      // for one stone only: a little from each of many, and none of them would have grown cooler that anyone could see.
      // What it gives counts for all of them, for there the thing to see is Cindrift growing colder.
      if (target.kind === 'rock') {
        if (g.stone.body !== target.body) g.stone = { body: target.body, got: 0, gave: g.stone.gave }
        if (moved > 0) {
          g.stone.got += moved
          g.stone.gave = 0
        } else g.stone.gave -= moved
        if (g.stone.got > 45) open(g, 'warmth-moves', out)
        if (g.stone.gave > 35 && g.wonders['warmth-moves']) open(g, 'downhill', out)
      }
    } else if (has(g, 'updraft') && lead.body.temp > air.air + 2) {
      // Breathing warmth into the ground: the same rule as a hug, with the ground as the cooler thing.
      const p = patchAt(g, lead.x, footing(lead.x, lead.z), lead.z, air.air),
        moved = touch(lead.body, p.body, dt, TOUCH * 4)
      p.age = 0
      if (moved > 0) out.push({ kind: 'vent', at: [p.x, p.y + 2, p.z] })
    }
    return out
  }

  // Rillip: fill at water, pour on what is faced, or spray into the air.
  if (aim?.kind === 'water') {
    if (lead.cups < CUPS) {
      const took = Math.min(CUPS - lead.cups, FILL * dt)
      // The water it takes in is as cold as the river, and it shares its own warmth with it.
      const m = lead.body.mass + lead.cups * CUP
      lead.body.temp = (m * lead.body.temp + took * CUP * air.water) / (m + took * CUP)
      lead.cups += took
      out.push({ kind: 'fill', at: aim.at })
    }
    return out
  }
  if (lead.cups <= 0) return out
  if (target) {
    if (Math.hypot(lead.x - target.at[0], lead.z - target.at[2]) > 30) return out
    const gave = Math.min(lead.cups, POUR * dt),
      over = target.body.temp - air.air,
      dry = target.body.wet <= 0,
      hot = over > 10
    pour(target.body, gave, lead.body.temp)
    // Only a rock that was warm to begin with can go cold: the others are wetted and nothing is made of it.
    if (target.kind === 'rock' && ((dry && over > 5) || target.rock.poured !== undefined)) target.rock.poured = target.body.temp
    lead.cups -= gave
    if (target.kind === 'rock' && hot && target.rock.dried === 0) target.rock.dried = 0.001
    out.push({ kind: 'pour', at: target.at, steam: target.body.temp - air.air > 14 })
    return out
  }
  const fx = Math.sin(hero.heading),
    fz = -Math.cos(hero.heading)
  if (has(g, 'fine-mist')) {
    // A tall fan of fine drops, thrown well ahead: it has to be big for the Sun's colours to find room in it.
    const gave = Math.min(lead.cups, 0.7 * dt),
      x = hero.x + fx * 64,
      z = hero.z + fz * 64,
      y = footing(x, z) + 40
    lead.cups -= gave
    const near = g.mists.find((m) => Math.hypot(m.x - x, m.z - z) < 40)
    if (near) {
      near.life = Math.min(10, near.life + dt * 3)
      near.r = Math.min(72, near.r + dt * 16)
    } else g.mists.push({ x, y, z, r: 26, life: 3 })
    out.push({ kind: 'spray', at: [x, y, z] })
  } else {
    const gave = Math.min(lead.cups, POUR * dt),
      x = hero.x + fx * 26,
      z = hero.z + fz * 26,
      p = patchAt(g, x, footing(x, z), z, air.air)
    pour(p.body, gave, lead.body.temp)
    p.age = 0
    lead.cups -= gave
    out.push({ kind: 'pour', at: [p.x, p.y + 2, p.z], steam: false })
  }
  return out
}

/**
 * How fast the air is rising at a point, units a second: over every warm rock, warmed patch and hot kin, and
 * where the wind is pushed up a slope (`slope` is the ground's rise east and south at the point).
 */
export function liftAt(
  g: Game,
  air: Air,
  x: number,
  y: number,
  z: number,
  ground: number,
  slope: readonly [number, number],
) {
  let up = 0
  for (const r of g.rocks) {
    const out = Math.hypot(r.x - x, r.z - z)
    if (out < 70) up += rising(r.body, air.air, out, y - r.y)
  }
  for (const p of g.patches) up += rising(p.body, air.air, Math.hypot(p.x - x, p.z - z), y - p.y)
  // Wind meeting a hill has nowhere to go but up it.
  const climb = air.wind * (air.blow[0] * slope[0] + air.blow[1] * slope[1])
  if (climb > 0) up += climb * 5 * Math.max(0, 1 - (y - ground) / 320)
  return up
}

/**
 * A rainbow hangs 42 degrees out from the point straight opposite the Sun, and only where there are drops to
 * make it. Given where the eye is, this finds the mist whose direction lies on that ring. Returns how strongly
 * it shows (0 to 1), the direction to the mist, and the cosine of how wide the mist looks.
 */
export function bowOf(mists: readonly Mist[], eye: Vec3, sun: Vec3, sunShow: number) {
  let best = { strength: 0, toward: [0, 0, 1] as Vec3, cos: 1 }
  if (sun[1] <= 0.02 || sunShow <= 0) return best
  for (const m of mists) {
    const dx = m.x - eye[0],
      dy = m.y - eye[1],
      dz = m.z - eye[2],
      d = Math.hypot(dx, dy, dz)
    if (d < 1) continue
    const off =
        (Math.acos(Math.max(-1, Math.min(1, -(dx * sun[0] + dy * sun[1] + dz * sun[2]) / d))) * 180) /
        Math.PI,
      wide = (Math.atan(m.r / d) * 180) / Math.PI,
      miss = Math.abs(off - 41.2) - wide
    if (miss > 2) continue
    const strength = sunShow * Math.min(1, m.life / 2) * Math.min(1, 1 - miss / 2) * Math.min(1, 260 / d)
    if (strength > best.strength)
      best = { strength, toward: [dx / d, dy / d, dz / d], cos: Math.cos(Math.atan(m.r / d) + 0.05) }
  }
  return best
}

export { lively }
