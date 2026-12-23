import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KNACKS, REMARKS, WONDER_ORDER, WONDERS } from '../src/afield/content'
import { pack } from '../src/afield/cutouts'
import {
  aimOf,
  bowOf,
  CUPS,
  JOINS_AT,
  leadOf,
  liftAt,
  newGame,
  newSpring,
  newKin,
  nextLead,
  settle,
  stepGame,
  waiting,
  type Air,
  type Game,
  type Happening,
  type Rock,
} from '../src/afield/game'
import { deck, footing, ground, riverSurface, SEA, waterOver } from '../src/afield/land'
import {
  facing,
  follow,
  followHero,
  framing,
  GRAVITY,
  holdFrame,
  kinSlot,
  JUMP,
  newCamera,
  newHero,
  PACE,
  SIDE,
  SINK,
  SPIN,
  stepHero,
  viewOf,
  type Hero,
  type Steer,
  type Terrain,
} from '../src/afield/play'
import { LATENT, pots, weather } from '../src/afield/rules'
import { turn } from '../src/afield/gl/math'
import { bridges, river, riverWidth } from '../src/land'

const close = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)
const flat = (over: Partial<Terrain> = {}): Terrain => ({
  footing: () => 0,
  waterOver: () => undefined,
  blocked: () => false,
  lift: () => 0,
  edge: { x: 1000, z: 1000 },
  ...over,
})
const still: Steer = { across: 0, along: 0, up: false }
const run = (h: Hero, steer: Steer, seconds: number, land: Terrain, yaw = 0, jump = false) => {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) stepHero(h, steer, yaw, 1 / 60, land, jump && t === 0)
}

// ---- Walking, jumping, the kite ---------------------------------------------------------------------

test('forward is away from the camera, at a steady pace', () => {
  const h = newHero(0, 0, 0)
  h.heading = 0
  run(h, { ...still, along: 1 }, 2, flat())
  close(h.z, -PACE * 2, 1.5)
  close(h.x, 0, 0.01)
  // With the camera looking east, forward is east.
  const e = newHero(0, 0, 0)
  e.heading = Math.PI / 2
  run(e, { ...still, along: 1 }, 2, flat(), Math.PI / 2)
  close(e.x, PACE * 2, 1.5)
})

test('something solid stops the hero, and they slide along it', () => {
  const h = newHero(0, 0, 0)
  h.heading = Math.PI / 4
  // A wall across the way north: nothing may pass z < -10.
  run(h, { across: 1, along: 1, up: false }, 2, flat({ blocked: (_x, z) => z < -10 }))
  assert.ok(h.z >= -10.01, `went through the wall to ${h.z}`)
  assert.ok(h.x > 40, `did not slide east, x is ${h.x}`)
})

test('a slope too steep to climb, and water too deep to wade, turn the hero back', () => {
  const cliff = newHero(0, 0, 0)
  cliff.heading = 0
  run(cliff, { ...still, along: 1 }, 2, flat({ footing: (_x, z) => (z < -20 ? 60 : 0) }))
  assert.ok(cliff.z >= -20.01 && cliff.y === 0)
  const pool = newHero(0, 0, 0)
  pool.heading = 0
  run(
    pool,
    { ...still, along: 1 },
    2,
    flat({ footing: (_x, z) => (z < -20 ? -30 : 0), waterOver: (_x, z) => (z < -20 ? 0 : undefined) }),
  )
  assert.ok(pool.z >= -20.01)
})

test('a jump goes as high as its speed allows and comes back down', () => {
  const h = newHero(0, 0, 0)
  let top = 0
  stepHero(h, still, 0, 1 / 240, flat(), true)
  for (let i = 0; i < 480 && !h.grounded; i++) {
    stepHero(h, still, 0, 1 / 240, flat(), false)
    top = Math.max(top, h.y)
  }
  close(top, (JUMP * JUMP) / (2 * GRAVITY), 0.6)
  assert.ok(h.grounded && h.y === 0)
})

test('the kite sinks slowly in still air, rises in rising air, and stays open while it rises', () => {
  const up: Steer = { ...still, up: true }
  const calm = newHero(0, 0, 0)
  calm.y = 200
  calm.grounded = false
  run(calm, up, 3, flat())
  assert.ok(calm.gliding)
  close(calm.vy, -SINK, 0.2)
  const lifted = newHero(0, 0, 0)
  lifted.y = 50
  lifted.grounded = false
  const land = flat({ lift: () => 20 })
  for (let i = 0; i < 600; i++) {
    stepHero(lifted, up, 0, 1 / 60, land, false)
    if (i > 30) assert.ok(lifted.gliding, `the kite closed at step ${i}`)
  }
  close(lifted.vy, 20 - SINK, 0.2)
  assert.ok(lifted.y > 50 + 9 * (20 - SINK), 'ten seconds of lift did not carry the hero up')
  // Let go and the hero drops.
  run(lifted, still, 0.5, land)
  assert.ok(!lifted.gliding && lifted.vy < -60)
})

test('the camera never goes under the ground, and the hero is seen from the side they face', () => {
  const cam = newCamera(),
    h = newHero(0, 0, 0)
  cam.pitch = -0.3
  const hill = (x: number, z: number) => (z > 50 ? 400 : 0)
  const { eye } = viewOf(cam, h, hill)
  assert.ok(eye[1] >= hill(eye[0], eye[2]) + 6)
  assert.equal(facing(0, 0), 'up')
  assert.equal(facing(Math.PI, 0), 'down')
  assert.equal(facing(Math.PI / 2, 0), 'right')
  assert.equal(facing(-Math.PI / 2, 0), 'left')
})

test('a kin keeps its distance behind, and catches up', () => {
  const k = { x: 0, y: 0, z: 0, hop: 0, flip: false }
  for (let i = 0; i < 300; i++) follow(k, { x: 200, z: 0 }, 26, 1 / 60, () => 0, [1, 0, 0])
  close(Math.hypot(200 - k.x, k.z), 26, 0.5)
  assert.ok(k.hop > 150 && !k.flip)
})

// ---- The land ---------------------------------------------------------------------------------------

test('the river has water in it, the meadow has none, and a bridge is above the water', () => {
  for (const z of [-400, -100, 150, 500]) {
    const x = river(z)
    assert.ok(waterOver(x, z) !== undefined, `no water in the river at ${z}`)
    close(waterOver(x, z)!, riverSurface(z), 1e-9)
    assert.ok(ground(x, z) < riverSurface(z), 'the bed is not below the surface')
    assert.equal(waterOver(x - riverWidth(z) - 60, z), undefined)
  }
  for (const b of bridges) {
    const d = deck(river(b), b)
    assert.ok(d !== undefined && d > riverSurface(b), `the deck at ${b} is not over the water`)
    close(footing(river(b), b), d!, 1e-9)
    // Stepping onto the deck from either bank is a small step, not a wall.
    for (const side of [-1, 1]) assert.ok(Math.abs(footing(river(b) + side * 66, b) - d!) < 8)
  }
  assert.ok(waterOver(300, 925) !== undefined && waterOver(300, 925)! === SEA)
})

// ---- What the kin do ----------------------------------------------------------------------------------

const calm: Air = { air: 15, sun: 0, clear: 1, wind: 0, water: 11, blow: [1, 0] }
const stone = (x: number, z: number, temp: number, dark = 0.9, mass = 30): Rock => ({
  id: `r${x},${z}`,
  name: 'basalt',
  x,
  y: 0,
  z,
  tall: 14,
  body: { temp, mass, dark, wet: 0 },
  dried: 0,
})
/** A game with Cindrift beside the hero at the origin, the hero facing north, and whatever rocks are given. */
function setup(rocks: Rock[], dewJoined = false) {
  const hero = newHero(0, 0, 0)
  hero.heading = 0
  const ember = newKin('ember', 0, 10, true),
    dew = newKin('dew', 300, 0, dewJoined)
  ember.body.temp = dew.body.temp = 12
  if (dewJoined) dew.x = 10
  return { hero, g: newGame([ember, dew], rocks), ember, dew }
}
/** Holds the act button for `seconds` with the lead kin already up against the thing faced. */
function act(
  g: Game,
  hero: Hero,
  seconds: number,
  air = calm,
  water: (x: number, z: number) => number | undefined = () => undefined,
) {
  const all: Happening[] = []
  for (let t = 0; t < seconds - 1e-9; t += 1 / 30) {
    const aim = aimOf(g, hero, water),
      lead = leadOf(g)!
    if (aim) {
      lead.x = aim.at[0]
      lead.z = aim.at[2] + 8
    }
    all.push(...stepGame(g, hero, aim, { act: true, soaring: false, bow: 0 }, air, 1 / 30, () => 0))
  }
  return all
}

test('the hero faces the nearest thing ahead, not what is behind', () => {
  const ahead = stone(0, -30, 20),
    further = stone(10, -45, 20),
    behind = stone(0, 25, 20)
  const { hero, g } = setup([further, behind, ahead])
  const aim = aimOf(g, hero, () => undefined)
  assert.ok(aim?.kind === 'rock' && aim.rock === ahead)
  hero.heading = Math.PI
  const back = aimOf(g, hero, () => undefined)
  assert.ok(back?.kind === 'rock' && back.rock === behind)
  // Out of reach: nothing.
  hero.x = 400
  assert.equal(
    aimOf(g, hero, () => undefined),
    undefined,
  )
})

test('a hug at a warm rock warms the kin, cools the rock, and makes the kin wonder why', () => {
  const rock = stone(0, -30, 45)
  const { hero, g, ember } = setup([rock])
  const before = pots(rock.body) + pots(ember.body)
  const seen = act(g, hero, 6)
  assert.ok(ember.body.temp > 22 && rock.body.temp < 43, `kin ${ember.body.temp}, rock ${rock.body.temp}`)
  // Warmth only moved: the two together hold no more than before, and less only by what the cool night air took.
  const lost = before - pots(rock.body) - pots(ember.body)
  assert.ok(lost >= 0 && lost < 60, `the pair lost ${lost}`)
  const flows = seen.filter((h) => h.kind === 'flow')
  assert.ok(flows.length > 10 && flows.every((f) => f.kind === 'flow' && f.to[2] === ember.z))
  assert.equal(g.wonders['warmth-moves'], 'open')
  assert.ok(seen.some((h) => h.kind === 'wonder' && h.id === 'warmth-moves'))
  assert.deepEqual(waiting(g), ['warmth-moves'])
})

test('a hug at a cooler rock takes warmth away, and that is the second wonder', () => {
  const warm = stone(0, -30, 45),
    cool = stone(0, 30, 10)
  const { hero, g, ember } = setup([warm, cool])
  act(g, hero, 6)
  const had = ember.body.temp
  stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
  hero.heading = Math.PI
  const seen = act(g, hero, 6)
  assert.ok(ember.body.temp < had - 5 && cool.body.temp > 10, `kin ${had} to ${ember.body.temp}`)
  assert.ok(
    seen.some((h) => h.kind === 'flow' && h.from[2] === ember.z),
    'no warmth was shown leaving the kin',
  )
  assert.equal(g.wonders.downhill, 'open')
})

test('a kin too cold to move joins once it has been hugged warm, and not before', () => {
  const { hero, g, ember, dew } = setup([])
  dew.x = 0
  dew.z = -30
  dew.body.temp = calm.water
  // Cindrift is no warmer than the river: a hug gives nothing.
  ember.body.temp = 11
  act(g, hero, 4)
  assert.ok(!dew.joined)
  ember.body.temp = 34
  const seen = act(g, hero, 8)
  assert.ok(dew.joined && dew.body.temp >= JOINS_AT - 0.01)
  assert.ok(seen.some((h) => h.kind === 'join' && h.id === 'dew'))
  assert.equal(g.wonders['cold-slow'], 'open')
  // The warmth came out of Cindrift.
  assert.ok(ember.body.temp < 30)
})

test('Rillip fills at water, pours on what is faced, and a hot wet rock dries itself cold', () => {
  const rock = stone(0, -30, 55)
  const { hero, g, dew } = setup([rock], true)
  nextLead(g)
  assert.equal(leadOf(g), dew)
  // Facing the rock with water nowhere: it is empty, so nothing happens.
  act(g, hero, 1)
  assert.equal(rock.body.wet, 0)
  // Turn to face water: with room for more, water comes before the rock even though the rock is in reach.
  const water = (_x: number, z: number) => (z > 10 ? 0 : undefined)
  hero.heading = Math.PI
  assert.equal(aimOf(g, hero, water)?.kind, 'water')
  dew.body.temp = 20
  act(g, hero, 5, calm, water)
  close(dew.cups, CUPS, 1e-9)
  assert.ok(dew.body.temp < 13, 'six cups of river water did not cool it')
  // Full now: facing the rock again, the rock is what is aimed at.
  hero.heading = 0
  assert.equal(aimOf(g, hero, water)?.kind, 'rock')
  const seen = act(g, hero, 3, calm, water)
  assert.ok(
    seen.some((h) => h.kind === 'pour' && h.steam),
    'no steam off a hot rock',
  )
  assert.ok(rock.body.wet > 0 && rock.body.temp < 55 && dew.cups < CUPS)
  // Left alone, the water leaves and takes warmth with it.
  for (let i = 0; i < 2400 && !g.wonders['wet-cools']; i++)
    stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
  assert.equal(g.wonders['wet-cools'], 'open')
})

test('a kin that walks with the hero is only aimed at when faced, and never by Rillip', () => {
  const { hero, g, dew } = setup([], true)
  dew.x = 20
  dew.z = 20
  assert.equal(
    aimOf(g, hero, () => undefined),
    undefined,
  )
  hero.heading = (Math.PI * 3) / 4
  assert.equal(aimOf(g, hero, () => undefined)?.kind, 'kin')
  nextLead(g)
  const ember = g.kin[0]
  ember.x = 20
  ember.z = 20
  assert.equal(
    aimOf(g, hero, () => undefined),
    undefined,
  )
})

test('the spring keeps its stones warm: a hug cools them and they come back', () => {
  const spring = newSpring(0, 0, -30)
  const { hero, g } = setup([spring])
  const idle = () => {
    for (let i = 0; i < 2400; i++)
      stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
  }
  // Left alone it rests where what the spring gives matches what the air takes: well above the air, below the water.
  idle()
  const rest = spring.body.temp
  assert.ok(rest > calm.air + 18 && rest < 42, `it rests at ${rest}`)
  act(g, hero, 5)
  assert.ok(spring.body.temp < rest - 1.5, 'the hug took nothing from the stones')
  idle()
  close(spring.body.temp, rest, 0.3)
})

test('cold water on the warm stones: they go on cooling until they are dry, and then the spring warms them again', () => {
  const spring = newSpring(0, 0, -30)
  spring.body.temp = 39
  const { hero, g, dew } = setup([spring], true)
  nextLead(g)
  dew.cups = 4
  dew.body.temp = 12
  act(g, hero, 4)
  assert.ok(dew.cups < 0.05 && spring.body.wet > 0.5)
  // How warm they were as the last drop landed.
  const poured = spring.poured!
  let coldest = poured,
    asked = Infinity,
    dry = Infinity
  for (let i = 0; i < 30 * 120; i++) {
    stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
    // While there is water on them they never warm up: the spring's warmth goes off with the water.
    if (spring.body.wet > 0.05) assert.ok(spring.body.temp <= coldest + 1e-6, 'wet stones warmed up')
    coldest = Math.min(coldest, spring.body.temp)
    if (g.wonders['wet-cools'] && asked === Infinity) asked = spring.body.temp
    if (spring.body.wet <= 0 && dry === Infinity) dry = i / 30
  }
  assert.ok(coldest < poured - 2, `they only went from ${poured} to ${coldest} after the last drop`)
  // Rillip asks only once that has happened, so what the talk says about it was there to be seen.
  assert.ok(asked <= poured - 1, `it asked at ${asked}, with ${poured} at the last drop`)
  assert.ok(dry > 5 && dry < 60, `they took ${dry} s to dry`)
  assert.ok(spring.body.temp > 35, `the spring did not warm them again: ${spring.body.temp}`)
})

test('while the stones are wet, all that the spring gives them goes off with the water, and none is lost', () => {
  const spring = newSpring(0, 0, -30),
    { hero, g } = setup([spring])
  spring.body.wet = 2
  spring.body.temp = 30
  // The same stones with no spring under them, for the same quarter of a second.
  const alone = structuredClone(spring.body)
  weather(alone, calm, 0.25)
  const given = (42 - alone.temp) * (1 - Math.exp(-0.25 / 12)) * spring.body.mass
  g.due = 0
  stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 0, () => 0)
  close(spring.body.temp, alone.temp)
  close((alone.wet - spring.body.wet) * LATENT, given)
})

test('a child who taps comes to the first question, and to the second, as one who holds does', () => {
  const spring = newSpring(0, 0, -30),
    cold = stone(0, -30, 8),
    { hero, g } = setup([spring])
  // A tap is a whole hug, a little over two seconds.
  const taps = (rock: Rock, id: 'warmth-moves' | 'downhill') => {
    g.rocks = [rock]
    let n = 0
    for (; n < 8 && !g.wonders[id]; n++) {
      act(g, hero, 2.2)
      for (let i = 0; i < 30; i++) stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
    }
    return n
  }
  assert.ok(taps(spring, 'warmth-moves') <= 3, 'three short hugs were not enough')
  for (let i = 0; i < 4; i++) act(g, hero, 2.2)
  assert.ok(taps(cold, 'downhill') <= 4, 'nor were four at a cold stone')
})

test('a little warmth from each of many stones opens no question, and a little given to each of many does', () => {
  const { hero, g, ember } = setup([]),
    // Each of these gives less than what the question is about, and all of them together give more.
    warm = [30, 30, 30, 30, 30].map((temp) => stone(0, -30, temp)),
    cold = [10, 10, 10, 10, 10].map((temp) => stone(0, -30, temp))
  const round = (stones: Rock[], temp: number) => {
    let sum = 0,
      most = 0
    for (const s of stones) {
      ember.body.temp = temp
      g.rocks = [s]
      const before = pots(s.body)
      act(g, hero, 1.2)
      const passed = Math.abs(pots(s.body) - before)
      sum += passed
      most = Math.max(most, passed)
    }
    assert.ok(most < 30, `one stone alone passed ${most}`)
    return sum
  }
  assert.ok(round(warm, 13) > 45, 'too little passed to tell')
  assert.equal(g.wonders['warmth-moves'], undefined)
  g.wonders['warmth-moves'] = 'told'
  assert.ok(round(cold, 25) > 35, 'too little passed to tell')
  // Cindrift itself has grown colder by all of it, and that is what the question is about.
  assert.equal(g.wonders.downhill, 'open')
})

test('a wisp is seen off warm wet stones in cool air, and not off cool ones', () => {
  const wisps = (temp: number) => {
    const rock = stone(0, -30, temp),
      { hero, g } = setup([rock])
    rock.body.wet = 3
    let n = 0
    for (let i = 0; i < 60; i++)
      n += stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0).filter((h) => h.kind === 'wisp').length
    return n
  }
  assert.ok(wisps(calm.air + 25) > 0)
  assert.equal(wisps(calm.air + 3), 0)
})

test('a rock that was never warm is only wetted: nobody says it went cold', () => {
  const after = (temp: number, water = calm.water) => {
    const rock = stone(0, -30, temp),
      { hero, g, dew } = setup([rock], true)
    nextLead(g)
    dew.body.temp = water
    dew.cups = 3
    act(g, hero, 3)
    assert.ok(rock.body.wet > 0.5)
    for (let i = 0; i < 6000 && !g.wonders['wet-cools']; i++)
      stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, calm, 1 / 30, () => 0)
    return g.wonders['wet-cools']
  }
  assert.equal(after(calm.air), undefined)
  // Not even when Rillip has basked, and it is the water that warms the rock.
  assert.equal(after(calm.air, calm.air + 20), undefined)
  assert.equal(after(calm.air + 20), 'open')
})

test('air rises over what is warm, and where the wind meets a slope', () => {
  const hot = stone(0, 0, 45),
    cold = stone(200, 0, 15)
  const { g } = setup([hot, cold])
  assert.ok(liftAt(g, calm, 0, 30, 0, 0, [0, 0]) > SINK, 'a hot rock should carry the kite')
  assert.equal(liftAt(g, calm, 200, 30, 0, 0, [0, 0]), 0)
  assert.equal(liftAt(g, calm, 60, 30, 60, 0, [0, 0]), 0)
  const windy: Air = { ...calm, wind: 6 }
  // Wind blowing east up a slope that rises to the east lifts; down the far side it does not.
  assert.ok(liftAt(g, windy, 500, 30, 500, 0, [0.4, 0]) > 0)
  assert.equal(liftAt(g, windy, 500, 30, 500, 0, [-0.4, 0]), 0)
})

test('a rainbow hangs 42 degrees from the point opposite the Sun, and only with the Sun up', () => {
  const eye: [number, number, number] = [0, 0, 0],
    deg = Math.PI / 180,
    // The Sun low in the south: the point opposite is low in the north (north is -z).
    sun: [number, number, number] = [0, Math.sin(20 * deg), Math.cos(20 * deg)],
    at = (off: number) => {
      // A mist straight north, `off` degrees up from the point opposite the Sun.
      const up = (off - 20) * deg
      return { x: 0, y: Math.sin(up) * 300, z: -Math.cos(up) * 300, r: 20, life: 5 }
    }
  assert.ok(bowOf([at(42)], eye, sun, 1).strength > 0.6)
  assert.equal(bowOf([at(0)], eye, sun, 1).strength, 0)
  assert.equal(bowOf([at(80)], eye, sun, 1).strength, 0)
  // No Sun, no bow: behind cloud, or below the horizon.
  assert.equal(bowOf([at(42)], eye, sun, 0).strength, 0)
  assert.equal(bowOf([at(42)], eye, [0, -0.2, 0.98], 1).strength, 0)
  const b = bowOf([at(0), at(42)], eye, sun, 1)
  close(b.toward[1], Math.sin(22 * deg), 1e-6)
})

test('telling a wonder back settles it and gives the knack', () => {
  const { g, ember } = setup([])
  g.wonders['dark-warms'] = 'open'
  const knack = settle(g, 'dark-warms', WONDERS['dark-warms'].knack)
  assert.equal(knack, KNACKS['soot-coat'])
  assert.equal(g.wonders['dark-warms'], 'told')
  assert.deepEqual(g.knacks, ['soot-coat'])
  assert.ok(ember.body.dark > 0.9, 'the soot coat did not darken the kin')
  assert.deepEqual(waiting(g), [])
})

// ---- What is said ---------------------------------------------------------------------------------------

test('every wonder can be talked through: one answer fits at each step, and each has a knack', () => {
  assert.deepEqual([...WONDER_ORDER].sort(), Object.keys(WONDERS).sort())
  const knacks = new Set<string>()
  for (const id of WONDER_ORDER) {
    const w = WONDERS[id]
    assert.equal(w.id, id)
    assert.ok(w.noticed && w.retold && w.steps.length >= 2, `${id} is thin`)
    for (const s of w.steps) {
      assert.equal(
        s.choices.filter((c) => c.fits).length,
        1,
        `${id}: "${s.ask}" needs exactly one fitting answer`,
      )
      assert.ok(s.choices.length >= 3)
      for (const c of s.choices) assert.ok(c.say && c.back, `${id}: an answer has nothing said back`)
    }
    assert.ok(KNACKS[w.knack], `${id} gives no knack`)
    knacks.add(w.knack)
  }
  assert.equal(knacks.size, WONDER_ORDER.length, 'two wonders give the same knack')
  for (const r of Object.values(REMARKS)) assert.ok(r.say.length > 10)
})

test('pictures are packed on the sheet without touching', () => {
  const sizes = Array.from({ length: 200 }, (_, i) => ({ w: 8 + ((i * 37) % 120), h: 6 + ((i * 53) % 130) }))
  const { places, height } = pack(sizes, 1024, 2)
  sizes.forEach((a, i) => {
    const p = places[i]
    assert.ok(p.x >= 2 && p.y >= 2 && p.x + a.w + 2 <= 1024 && p.y + a.h + 2 <= height)
    for (let j = 0; j < i; j++) {
      const q = places[j],
        b = sizes[j]
      assert.ok(
        p.x >= q.x + b.w + 2 || q.x >= p.x + a.w + 2 || p.y >= q.y + b.h + 2 || q.y >= p.y + a.h + 2,
        `${i} touches ${j}`,
      )
    }
  })
  assert.throws(() => pack([{ w: 2000, h: 4 }], 1024))
})

// ---- Seeing the exchange: the camera and where the kin stand ------------------------------------------

test('a hug is framed from the side: the camera looks across the line between kin and target', () => {
  const kin = { x: 0, z: 0 },
    target = { x: 40, z: 0 }
  for (const yaw of [0, 1, -1, 2.5, -2.5, 3.1]) {
    const f = framing(kin, target, yaw),
      line = Math.atan2(40, 0) // east
    // The view is SIDE off the line, on whichever side is nearer to where the camera already looks.
    close(Math.abs(turn(f.yaw, line)), SIDE, 1e-9)
    const other = line + Math.sign(turn(line, f.yaw)) * -SIDE
    assert.ok(Math.abs(turn(yaw, f.yaw)) <= Math.abs(turn(yaw, other)) + 1e-9, 'it chose the far side')
    assert.deepEqual(f.mid, [20, 0])
    close(f.span, 40)
  }
  // With the hero behind the camera's usual side, the other side is taken, so the hero is not in the way.
  const hero = { x: 60, z: 0 }
  for (const yaw of [0, 1.5, -1.5, 3]) {
    const f = framing(kin, target, yaw, hero),
      cameraAt = f.yaw + Math.PI,
      heroAt = Math.atan2(hero.x - f.mid[0], f.mid[1] - hero.z)
    assert.ok(Math.abs(turn(cameraAt, heroAt)) >= 1, `the hero stands in front of the camera (yaw ${yaw})`)
    close(Math.abs(turn(f.yaw, Math.atan2(40, 0))), SIDE, 1e-9)
  }
  // On top of one another there is no line: the view is left as it is.
  assert.equal(framing(kin, kin, 1.3).yaw, 1.3)
})

test('while a hug is held the camera eases round and looks at the middle; let go and it eases back', () => {
  const h = newHero(0, 0, 0),
    pair = { a: { x: 0, z: 0 }, b: { x: 30, z: 20 } },
    line = Math.atan2(30, -20),
    // Looking almost along the line, so that one hides the other. (A view that already has them side by side is
    // now left alone: see the next test. This one used to start from such a view.)
    start = line + 0.2,
    cam = { ...newCamera(), yaw: start }
  let last = cam.yaw,
    fastest = 0,
    jerk = 0,
    speed = 0
  for (let i = 0; i < 240; i++) {
    holdFrame(cam, pair, false, 1 / 60)
    const now = (cam.yaw - last) * 60
    // A short press does not turn the view at all.
    if (i < 15) assert.equal(cam.yaw, start)
    fastest = Math.max(fastest, Math.abs(now))
    jerk = Math.max(jerk, Math.abs(now - speed))
    speed = now
    last = cam.yaw
  }
  assert.ok(cam.frame > 0.95)
  close(Math.abs(turn(cam.yaw, line)), SIDE, 0.02)
  assert.ok(fastest <= SPIN + 1e-9, `it turned at ${fastest}`)
  assert.ok(jerk < 0.2, `its speed jumped by ${jerk} in one frame`)
  const { target } = viewOf(cam, h, () => 0)
  assert.ok(target[0] > 8 && target[2] > 5, 'the camera still looks at the hero alone')
  // Let go: the view goes back to the hero but stays turned, and a second hug does not swing it again.
  const turned = cam.yaw
  for (let i = 0; i < 400; i++) holdFrame(cam, undefined, false, 1 / 60)
  assert.ok(cam.frame < 0.01)
  close(cam.yaw, turned, 0.01)
  const again = cam.yaw
  for (let i = 0; i < 120; i++) holdFrame(cam, pair, false, 1 / 60)
  assert.equal(cam.yaw, again)
  // A player turning the camera by hand keeps their turn; a walking hero is not framed.
  const hand = { ...newCamera(), yaw: start, idle: 0 }
  holdFrame(hand, pair, false, 1)
  assert.equal(hand.yaw, start)
  const walker = newCamera()
  holdFrame(walker, pair, true, 1)
  assert.equal(walker.frame, 0)
})

test('the camera is not turned when the two are already side by side, and with reduced motion it cuts instead of swinging', () => {
  const pair = { a: { x: 0, z: 0 }, b: { x: 40, z: 0 } },
    hold = (yaw: number, from?: { x: number; z: number }, quiet = false) => {
      const cam = { ...newCamera(), yaw },
        views = new Set([yaw])
      for (let i = 0; i < 180; i++) {
        holdFrame(cam, { ...pair, from }, false, 1 / 60, quiet)
        views.add(cam.yaw)
      }
      // With motion kept down there is one view and then the other, and nothing in between.
      if (quiet) assert.ok(views.size <= 2, `${views.size} views`)
      return cam.yaw
    }
  // Looking north at two things that lie east and west of each other.
  assert.equal(hold(0), 0)
  assert.equal(hold(0.5), 0.5)
  // The same view with the hero standing in front of them is no good.
  assert.notEqual(hold(0, { x: 20, z: 30 }), 0)
  // Along the line one hides the other, so the view goes round to the side, either way.
  close(Math.abs(turn(hold(Math.PI / 2), Math.PI / 2)), SIDE, 0.02)
  close(Math.abs(turn(hold(Math.PI / 2, undefined, true), Math.PI / 2)), SIDE, 1e-9)
})

test('the view lags behind a jump, so the hero is seen to go up', () => {
  const cam = newCamera(),
    h = newHero(0, 0, 0)
  followHero(cam, h, 1 / 60)
  let gap = 0
  stepHero(h, still, 0, 1 / 60, flat(), true)
  for (let i = 0; i < 120; i++) {
    stepHero(h, still, 0, 1 / 60, flat(), false)
    followHero(cam, h, 1 / 60)
    gap = Math.max(gap, h.y + 27 - viewOf(cam, h, () => 0).target[1])
  }
  assert.ok(gap > 6, `the hero rose only ${gap} up the picture`)
  close(viewOf(cam, h, () => 0).target[1], 27, 0.1)
})

test('kin stand beside the hero and a little ahead, never directly behind', () => {
  for (const heading of [0, 1, 2, Math.PI, -2.2]) {
    const h = { x: 10, z: -5, heading },
      fx = Math.sin(heading),
      fz = -Math.cos(heading)
    const sides: number[] = []
    for (let n = 0; n < 4; n++) {
      const slot = kinSlot(h, n),
        dx = slot.x - h.x,
        dz = slot.z - h.z,
        ahead = dx * fx + dz * fz,
        side = dx * Math.cos(heading) + dz * Math.sin(heading)
      assert.ok(ahead > 0, `kin ${n} stands behind the hero`)
      assert.ok(Math.abs(side) > 20, `kin ${n} is not clear of the hero`)
      sides.push(Math.sign(side))
    }
    assert.deepEqual(sides, [1, -1, 1, -1])
  }
})
