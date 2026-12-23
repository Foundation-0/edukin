// What makes the kin of Afield feel alive and touchable, and how the next wonder is found: tapping, the walking
// stick, who is heard first, the guess about two rocks, and what a kin is curious about.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { faceAlong, LEAP, newLife, poseOf, stepLife } from '../src/afield/alive'
import { INKLINGS, KNACKS, NAMES, WONDERS, type ShowId } from '../src/afield/content'
import {
  aimOf,
  leadOf,
  newGame,
  newSpring,
  newKin,
  nextTalk,
  stepGame,
  type Air,
  type Game,
  type Happening,
  type Rock,
} from '../src/afield/game'
import { FEEL, LEFT_FOR, sunPair } from '../src/afield/guess'
import { nearestTo, STICK, stickTo } from '../src/afield/hands'
import { inklingOf } from '../src/afield/inkling'
import { newHero, type Hero } from '../src/afield/play'
import { RUN, showAt } from '../src/afield/shows'
import { species } from '../src/species'

const close = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)
const morning: Air = { air: 13, sun: 0.6, clear: 0.9, wind: 1, water: 9, blow: [1, 0] }
const rock = (name: string, x: number, z: number, temp: number, dark: number): Rock => ({
  id: name,
  name,
  x,
  y: 0,
  z,
  tall: 12,
  body: { temp, mass: 40, dark, wet: 0 },
  dried: 0,
})

// ---- Touch ----------------------------------------------------------------------------------------------

test('a tap finds the nearest kin within reach, and nothing beyond it', () => {
  const marks = [
    { id: 'ember', x: 100, y: 100 },
    { id: 'dew', x: 150, y: 100 },
  ]
  assert.equal(nearestTo(marks, 110, 104, 44), 'ember')
  assert.equal(nearestTo(marks, 140, 100, 44), 'dew')
  assert.equal(nearestTo(marks, 100, 145, 44), undefined)
  assert.equal(nearestTo(marks, 100, 145, 56), 'ember')
})

test('the walking stick is pushed by length, and a long drag tows it so turning back answers at once', () => {
  let s = stickTo({ x0: 80, y0: 600 }, 80, 577)
  close(s.along, 0.5)
  close(s.across, 0)
  // A slanting push is no faster than a straight one.
  s = stickTo({ x0: 80, y0: 600 }, 180, 500)
  close(Math.hypot(s.across, s.along), 1)
  // A drag of 300 pixels up, then one ring's width back: the hero is no longer going forward, and a little more
  // is already the other way.
  s = stickTo({ x0: 80, y0: 600 }, 80, 300)
  close(s.along, 1)
  assert.equal(s.y0, 300 + STICK)
  s = stickTo(s, 80, 300 + STICK)
  close(s.along, 0)
  s = stickTo(s, 80, 300 + STICK + 23)
  close(s.along, -0.5)
})

// ---- Alive ----------------------------------------------------------------------------------------------

test('a kin faces what it is doing, and a direction straight in or out of the picture does not make it flicker', () => {
  const k = { x: 0, y: 0, z: 0, hop: 0, flip: false }
  faceAlong(k, -10, 0, [1, 0, 0])
  assert.ok(k.flip)
  faceAlong(k, 1, -10, [1, 0, 0])
  assert.ok(k.flip, 'almost straight away from the camera should change nothing')
  faceAlong(k, 10, 0, [1, 0, 0])
  assert.ok(!k.flip)
})

test('a leap goes up and comes down, and with reduced motion nothing bobs or stretches', () => {
  const l = newLife(),
    k = { x: 0, y: 0, z: 0, hop: 0, flip: false }
  for (let i = 0; i < 60; i++) stepLife(l, k, 1 / 60)
  assert.equal(poseOf(l, 1, 1, 0, false).up, 0)
  l.leap = LEAP
  let top = 0
  for (let i = 0; i < 60; i++) {
    stepLife(l, k, 1 / 60)
    top = Math.max(top, poseOf(l, 1, 1, 0, false).up)
    assert.equal(poseOf(l, 1, 1, 0, true).up, 0)
    assert.equal(poseOf(l, 1, 1, 0, true).tall, 1)
  }
  assert.ok(top > 7)
  assert.equal(poseOf(l, 1, 1, 0, false).up, 0)
  // The whole belly spreads wider than an ordinary hug.
  assert.ok(poseOf(l, 1, 1, 2, false).wide > poseOf(l, 1, 1, 1, false).wide + 0.05)
})

// ---- Who is heard ---------------------------------------------------------------------------------------

test('the kin that is tapped is the one that asks; else the question just asked; else the leading kin', () => {
  const g = newGame([newKin('ember', 0, 0, true), newKin('dew', 0, 0, true)], [])
  assert.equal(nextTalk(g), undefined)
  g.wonders = { 'warmth-moves': 'open', 'cold-slow': 'open', downhill: 'open' }
  assert.equal(nextTalk(g, 'dew'), 'cold-slow')
  assert.equal(nextTalk(g, 'ember'), 'warmth-moves')
  assert.equal(nextTalk(g, undefined, 'downhill'), 'downhill')
  g.lead = 1
  assert.equal(nextTalk(g), 'cold-slow')
  assert.equal(nextTalk(g, 'ember', 'cold-slow'), 'warmth-moves')
  g.wonders['cold-slow'] = 'told'
  assert.equal(nextTalk(g, undefined, 'cold-slow'), 'warmth-moves', 'a question already settled came back')
  assert.equal(nextTalk(g, 'dew'), undefined)
})

// ---- Two rocks, one Sun -----------------------------------------------------------------------------------

function yard(dark = 22, pale = 15) {
  const slate = rock('slate', 0, -30, dark, 0.8),
    quartz = rock('quartz', 0, 40, pale, 0.3),
    hero = newHero(0, 0, 0),
    ember = newKin('ember', 0, 8, true)
  hero.heading = 0
  ember.body.temp = 18
  const g = newGame([ember, newKin('dew', 400, 0, false)], [slate, quartz])
  g.wonders['warmth-moves'] = 'told'
  return { g, hero, slate, quartz }
}
const idle = (g: Game, hero: Hero, air: Air, seconds: number) => {
  const all: Happening[] = []
  for (let t = 0; t < seconds; t += 1 / 30)
    all.push(...stepGame(g, hero, undefined, { act: false, soaring: false, bow: 0 }, air, 1 / 30, () => 0))
  return all
}
const hug = (g: Game, hero: Hero, to: Rock, seconds: number) => {
  hero.heading = to.z < 0 ? 0 : Math.PI
  const all: Happening[] = []
  for (let t = 0; t < seconds; t += 1 / 30) {
    const aim = aimOf(g, hero, () => undefined)!,
      lead = leadOf(g)!
    assert.ok(aim.kind === 'rock' && aim.rock === to)
    lead.x = to.x
    lead.z = to.z + 8
    all.push(...stepGame(g, hero, aim, { act: true, soaring: false, bow: 0 }, morning, 1 / 30, () => 0))
  }
  return all
}

test('Cindrift asks which of two sunlit rocks is warmer, and the one hugged first is the guess', () => {
  for (const first of ['dark', 'pale'] as const) {
    const { g, hero, slate, quartz } = yard(),
      [a, b] = first === 'dark' ? [slate, quartz] : [quartz, slate]
    assert.equal(idle(g, hero, morning, 1).filter((h) => h.kind === 'ask').length, 1)
    const temp = a.body.temp,
      one = hug(g, hero, a, FEEL + 0.6)
    assert.equal(g.guess?.first, first)
    const felt = one.filter((h) => h.kind === 'felt')
    assert.equal(felt.length, 1)
    assert.ok(felt[0].kind === 'felt' && Math.abs(felt[0].temp - temp) < 0.2)
    assert.equal(g.wonders['dark-warms'], undefined, 'it asked why before both were felt')
    // The other one: both numbers are kept, and only then the wonder, which still knows which came first.
    hug(g, hero, b, FEEL + 0.6)
    assert.equal(g.wonders['dark-warms'], 'open')
    assert.equal(g.guess?.first, first)
    assert.ok(g.guess!.felt.dark! - g.guess!.felt.pale! >= 6)
  }
})

test('nothing is asked under cloud, at night, in shade, before the first talk, or twice', () => {
  const none = (air: Air, change: (y: ReturnType<typeof yard>) => void = () => {}) => {
    const y = yard()
    change(y)
    assert.ok(!idle(y.g, y.hero, air, 1).some((h) => h.kind === 'ask'))
  }
  none({ ...morning, clear: 0.1 })
  none({ ...morning, sun: 0 })
  none(morning, (y) => (y.slate.body.shaded = true))
  none(morning, (y) => (y.g.wonders = { 'warmth-moves': 'open' }))
  none(morning, (y) => (y.g.wonders['dark-warms'] = 'told'))
  none(morning, (y) => (y.quartz.body.temp = 20))
  // Walking away ends it with nothing said, and it is not asked again.
  const { g, hero } = yard()
  idle(g, hero, morning, 0.2)
  assert.ok(g.guess)
  hero.x = 500
  assert.deepEqual(
    idle(g, hero, morning, LEFT_FOR + 1).filter((h) => h.kind !== 'wisp'),
    [],
  )
  assert.equal(g.guess, undefined)
  hero.x = 0
  assert.ok(!idle(g, hero, morning, 1).some((h) => h.kind === 'ask'))
})

test('two rocks that feel alike are said to feel alike, and open no question', () => {
  const { g, hero, slate, quartz } = yard()
  idle(g, hero, morning, 0.2)
  hug(g, hero, slate, FEEL + 0.3)
  quartz.body.temp = 20
  const seen = hug(g, hero, quartz, FEEL + 0.3)
  assert.ok(seen.some((h) => h.kind === 'alike'))
  assert.equal(g.wonders['dark-warms'], undefined)
})

test('rocks felt hours apart are not compared as if they shared one Sun', () => {
  const { g, hero, slate, quartz } = yard()
  g.asked = true
  hug(g, hero, slate, FEEL + 0.3)
  idle(g, hero, morning, 200)
  quartz.body.temp = 10
  hug(g, hero, quartz, FEEL + 0.3)
  assert.equal(g.wonders['dark-warms'], undefined)
})

// ---- What next --------------------------------------------------------------------------------------------

test('after the first talk a kin is curious about the nearest thing that could really surprise it', () => {
  const { g, slate, quartz } = yard(),
    spring = newSpring(200, 0, 0),
    at = { x: 10, z: 5 },
    places = { spring, river: { x: 900, z: 0 }, falls: { x: 1500, z: 0 } }
  g.rocks.push(spring)
  g.wonders = { 'warmth-moves': 'open' }
  assert.equal(inklingOf(g, at, morning, places), undefined, 'the first wonder has its own beginning')
  g.wonders = { 'warmth-moves': 'told' }
  assert.equal(inklingOf(g, at, morning, places)?.id, 'pair')
  // Under cloud there is nothing to see in the two rocks, so they are not pointed at.
  assert.equal(inklingOf(g, at, { ...morning, clear: 0 }, places)?.id, 'fluff')
  assert.equal(inklingOf(g, at, morning, places, new Set(['pair', 'fluff']))?.id, 'someone')
  const dew = g.kin[1]
  dew.joined = true
  g.wonders = { 'warmth-moves': 'told', 'dark-warms': 'told', 'warm-air-rises': 'told', downhill: 'told' }
  assert.equal(inklingOf(g, at, morning, places)?.id, 'thirsty')
  dew.cups = 5
  assert.equal(inklingOf(g, at, morning, places)?.id, 'steam')
  g.wonders['wet-cools'] = 'told'
  assert.equal(inklingOf(g, at, morning, places)?.id, 'falls')
  assert.equal(inklingOf(g, at, { ...morning, sun: 0 }, places), undefined, 'no colours without the Sun')
  assert.equal(sunPair([slate, quartz], morning, at, 5), undefined)
  for (const words of Object.values(INKLINGS)) assert.ok(words.length > 20 && words.length < 90)
})

// ---- The pictures beside a reply ----------------------------------------------------------------------------

test('the picture beside a reply keeps the rules: what one side gains the other loses, or nothing passes', () => {
  const ids = new Set<ShowId>()
  for (const w of Object.values(WONDERS))
    for (const s of w.steps) for (const c of s.choices) if (c.show) ids.add(c.show)
  // The first two talks have one for every answer.
  for (const id of ['warmth-moves', 'cold-slow'] as const)
    for (const s of WONDERS[id].steps) assert.ok(s.choices.every((c) => c.show))
  for (const id of ids) {
    const a = showAt(id, 0),
      b = showAt(id, RUN - 0.1)
    assert.ok(a.labels.length >= 1 && a.labels.every((l) => l.length <= 18), `${id}: ${a.labels}`)
    if (a.matter.kind !== 'touch' || b.matter.kind !== 'touch') continue
    const l = b.matter.left.temp - a.matter.left.temp,
      r = b.matter.right.temp - a.matter.right.temp
    // Never both warmer, never both cooler, and they never pass one another.
    assert.ok(l * r <= 0, `${id} made warmth from nothing`)
    assert.ok(
      (a.matter.left.temp - a.matter.right.temp) * (b.matter.left.temp - b.matter.right.temp) >= -1e-9,
    )
  }
})

// ---- Names ----------------------------------------------------------------------------------------------------

test('a kin is called in Afield what it is called in the valley, and no text spells its name by hand', () => {
  assert.deepEqual(NAMES, { ember: species.ember.name, dew: species.dew.name })
  for (const id of ['belly-hug', 'feel-first', 'soot-coat', 'updraft'] as const) assert.ok(KNACKS[id].does.includes(NAMES.ember))
  for (const id of ['fine-mist', 'bow-sense'] as const) assert.ok(KNACKS[id].does.includes(NAMES.dew))
  const folder = new URL('../src/afield/', import.meta.url)
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.ts')))
    readFileSync(new URL(file, folder), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/^\s*(\/\/|\/?\*)/.test(line)) return
        for (const { name, evolution } of Object.values(species))
          assert.ok(!line.includes(name) && !line.includes(evolution), `${file}:${i + 1} spells a name: ${line.trim()}`)
      })
})
