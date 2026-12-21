// Wave 4, world feel: emergence felt in the world, signs in the open, the summit, habitats, loading safely.
import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, type Game, type Id } from '../src/game'
import { freshLiving } from '../src/living/state'
import { airTemperature, dewPoint, rainSince, skyAt } from '../src/living/almanac'
import { specimen, specimensOf, specimenBlocks } from '../src/living/specimens'
import { taxa } from '../src/living/taxa'
import { Reach, BEANS_AT } from '../src/living/reach'
import { DAY, type InvestigationId, type Reading, type Specimen, type TaxonId } from '../src/living/types'
import { Trails, home, river, steppingStones, wild, water } from '../src/land'
import { LANDMARKS, PLACES, placeAt } from '../src/curiosity/geography'
import { freshCuriosity, restoreCuriosity } from '../src/curiosity/state'
import {
  RULES,
  byWater,
  lastStudied,
  newestSign,
  progressOf,
  revealLine,
  signAnchor,
  signLabel,
  spotsFor,
  stageOf,
  type Spot,
} from '../src/curiosity/emergence'
import {
  REVEAL_RANGE,
  carveLedges,
  hiddenAt,
  openSpotNear,
  revealDue,
  settleOnLoad,
  sitSpot,
  stampBoxes,
} from '../src/curiosity/worldlayer'
import { wildShown } from '../src/curiosity/wild'

const SEED = 7
const valley = specimensOf('valley')
const blocks = [...specimenBlocks('valley'), { x: BEANS_AT.x, y: BEANS_AT.y - 7, rx: 27, ry: 6 }]
function grid(open: { stones?: boolean; cave?: boolean } = {}) {
  const t = new Trails([])
  if (open.stones) t.setOpen('stepping-stones', true)
  if (open.cave) t.setOpen('echo-cave', true)
  stampBoxes(t, blocks)
  carveLedges(t)
  return t
}
const game = (): Game => {
  const g = newGame()
  g.team = []
  g.living = freshLiving(SEED)
  g.curiosity = freshCuriosity()
  return g
}
let n = 1
const reading = (investigation: InvestigationId, s: Specimen, t: number, extra?: Reading['extra'], value = 1): Reading => ({
  n: n++,
  investigation,
  specimen: s.id,
  taxon: s.taxon,
  region: 'valley',
  t,
  value,
  unit: 'x',
  grade: 'exact',
  ...(extra ? { extra } : {}),
})
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const NOON = 100 * DAY + 12 * 60
/** Names a plant the way the lens does: a reading on it, its taxon known, the specimen seen. */
function name(g: Game, s: Specimen, t = NOON - 60) {
  g.living!.readings.push(reading('flower-look', s, t))
  if (!g.living!.known.includes(s.taxon)) g.living!.known.push(s.taxon)
  if (!g.living!.seen.includes(s.id)) g.living!.seen.push(s.id)
}
// Three plants of different kinds near the start, as a child would find them.
const plants = (() => {
  const out: Specimen[] = []
  for (const s of [...valley].filter((s) => s.kind === 'flower' || s.kind === 'shrub').sort((a, b) => dist(a, { x: 0, y: 0 }) - dist(b, { x: 0, y: 0 })))
    if (!out.some((o) => o.taxon === s.taxon)) out.push(s)
  return out.slice(0, 3)
})()

// ---------- R3-1: progress and the reveal ----------

test('after each plant is named, the leaf sign moves to an unexamined plant near it and counts 1/3, 2/3', () => {
  const g = game()
  assert.equal(stageOf(g, 'pip'), 'hidden')
  name(g, plants[0])
  assert.equal(stageOf(g, 'pip'), 'stirring')
  assert.equal(lastStudied(g, 'pip')?.id, plants[0].id)
  const a1 = signAnchor(g, 'pip')
  assert.ok(a1.specimen && a1.specimen !== plants[0].id, 'the sign is by another plant')
  assert.ok(dist(a1, plants[0]) <= 150, 'near the plant just named')
  assert.ok(!g.living!.seen.includes(a1.specimen!), 'one the child has not looked at yet')
  assert.equal(signLabel(g, 'pip'), 'A leaf turns · 1/3')
  name(g, plants[1])
  assert.equal(signLabel(g, 'pip'), 'A leaf turns · 2/3')
  assert.ok(dist(signAnchor(g, 'pip'), plants[1]) <= 150)
  const sign = newestSign(g)!
  assert.equal(sign.id, 'pip')
  assert.equal(sign.place, placeAt(signAnchor(g, 'pip')))
})

test('Spriglet comes out of the plant named last, on open ground in view, with words true to it', () => {
  const g = game()
  for (const p of plants) name(g, p)
  assert.equal(stageOf(g, 'pip'), 'ready')
  const last = plants[2]
  assert.equal(spotsFor(g, 'pip')[0].specimen, last.id)
  const t = grid()
  const hero = { x: last.x + 30, y: last.y + 20 }
  const open = (x: number, y: number) => t.walkable(x, y) && !water(x, y) && !hiddenAt({ x, y }, valley)
  const due = revealDue(g, NOON, hero, { walkable: open })!
  assert.ok(due, 'it shows itself when the hero is by the plant in daylight')
  assert.equal(due.id, 'pip')
  assert.ok(open(due.spot.x, due.spot.y), 'on walkable ground with no crown or roof in front')
  assert.ok(dist(due.spot, hero) <= REVEAL_RANGE + 24, 'close to the hero, so the view can pan to it')
  assert.ok(dist(due.spot, last) <= 40, 'right by the plant it came from')
  const line = revealLine(g, 'pip', due.spot as Spot)!
  assert.match(line, new RegExp(taxa[last.taxon].common.toLowerCase()))
  assert.doesNotMatch(line, /first plant/)
  assert.ok(!line.includes('—'))
  assert.equal(revealDue(g, 100 * DAY, hero, { walkable: open }), null, 'not at midnight')
})

test('each companion shows itself where the child last worked in its domain, and its card says so', () => {
  const g = game()
  const rocks = valley.filter((s) => s.kind === 'rock' && s.feature !== 'geode')
  const rock = rocks[3]
  g.living!.readings.push(reading('rock-look', rock, NOON))
  g.living!.seen.push(rock.id)
  assert.equal(spotsFor(g, 'stone')[0].specimen, rock.id)
  assert.match(revealLine(g, 'stone', spotsFor(g, 'stone')[0])!, new RegExp(taxa[rock.taxon].common.toLowerCase()))
  // Zipfinch always at the lodestone, where its lore says the spark jumps off a dark, heavy stone.
  for (const s of RULES.volt.spots) assert.ok(dist(s, LANDMARKS.lodestone) < 4)
  assert.ok(dist(signAnchor(g, 'volt'), LANDMARKS.lodestone) < 4)
  assert.equal(revealLine(g, 'volt', RULES.volt.spots[0]), undefined, 'the lore line already fits')
  // Cindrift: the hearth has its own words.
  const hearth = RULES.ember.spots[RULES.ember.spots.length - 1] as Spot
  assert.match(revealLine(g, 'ember', hearth)!, /hearth/)
  // Rillip rises where the river was timed.
  const reach = valley.find((s) => s.taxon === 'river' && s.y > 100)!
  g.living!.readings.push(reading('water-speed', reach, NOON))
  const dew = spotsFor(g, 'dew')[0]
  assert.ok(Math.abs(dew.y - reach.y) < 1 && Math.abs(dew.x - river(reach.y)) < 1)
  assert.match(revealLine(g, 'dew', dew)!, /where you measured/)
})

test('newestSign follows the most recent work, and a ready one says where to look', () => {
  const g = game()
  name(g, plants[0])
  const rock = valley.find((s) => s.kind === 'rock' && placeAt(s) === 'crystal-grove')!
  g.living!.readings.push(reading('rock-look', rock, NOON))
  g.living!.seen.push(rock.id)
  const s = newestSign(g)!
  assert.equal(s.id, 'stone')
  assert.equal(s.place, placeAt(signAnchor(g, 'stone')), 'the place named is where the sign lies')
  assert.ok(dist(signAnchor(g, 'stone'), rock) <= 220, 'by the rock just studied')
  // Name two more plants: Spriglet is ready, and the newest sign is where it will come out.
  name(g, plants[1], NOON + 10)
  name(g, plants[2], NOON + 20)
  const r = newestSign(g)!
  assert.deepEqual([r.id, r.stage], ['pip', 'ready'])
  assert.equal(r.place, placeAt(plants[2]))
  assert.ok(PLACES[r.place].name.length > 3)
})

test('a met need stays met after old readings are trimmed, and old saves keep the stamp', () => {
  const g = game()
  for (const p of plants) name(g, p)
  assert.equal(stageOf(g, 'pip'), 'ready')
  assert.ok(g.curiosity!.ready?.pip !== undefined, 'the stage is stamped')
  g.living!.readings = []
  g.living!.known = []
  assert.equal(stageOf(g, 'pip'), 'ready', 'trimming the log does not unmeet it')
  assert.ok(progressOf(g, 'pip').every((p) => p.done && p.have >= p.need))
  const back = restoreCuriosity(JSON.parse(JSON.stringify(g.curiosity)), [])
  assert.equal(back.ready?.pip, g.curiosity!.ready!.pip)
  assert.equal(restoreCuriosity({ ready: { pip: -1, ghost: 3 } }, []).ready, undefined)
  assert.equal(restoreCuriosity({}, []).ready, undefined, 'old saves without the field stay valid')
})

// ---------- R2-6, R2-7, R2-8: the emergence rules reject the old loose cases ----------

test('Rillip: only a temperature taken by the water, in the wet itself, counts', () => {
  const far = valley.find((s) => s.kind === 'tree' && Math.abs(s.x - river(s.y)) > 300 && placeAt(s) === 'sunleaf-meadow')!
  const bank = valley.find((s) => s.kind === 'tree' && Math.abs(s.x - river(s.y)) - 40 < 40 && s.y > -200)!
  const pool = valley.find((s) => s.taxon === 'river')!
  // A dry minute some hours after a good rain: the old 24 hour lookback counted it, the new rule does not.
  let after = -1,
    rainy = -1
  for (let t = 60 * DAY; t < 300 * DAY && (after < 0 || rainy < 0); t += 30) {
    const sky = skyAt(t, SEED)
    if (rainy < 0 && sky.weather.rain > 0) rainy = t
    const dry = sky.weather.rain === 0 && !sky.weather.fog && airTemperature(t, SEED, { altitude: 0 }) - dewPoint(t, SEED, 0) > 3
    if (after < 0 && dry && rainSince(t, SEED, 24) >= 1) after = t
  }
  assert.ok(after > 0 && rainy > 0)
  const wetNeed = (r: Reading) => {
    const g = game()
    g.living!.readings.push(reading('water-speed', pool, NOON), r)
    return progressOf(g, 'dew').find((p) => /water in dew/.test(p.label))!.done
  }
  assert.equal(wetNeed(reading('water-temp', pool, after)), false, 'rain hours ago is not rain now')
  assert.equal(wetNeed(reading('air-temp', far, rainy)), false, 'in the rain but far from water')
  assert.ok(!byWater(reading('air-temp', far, rainy)))
  assert.ok(byWater(reading('air-temp', bank, rainy)), `${bank.id} is by the river`)
  assert.equal(wetNeed(reading('air-temp', bank, rainy)), true, 'in the rain, by the river')
  assert.equal(wetNeed(reading('water-temp', pool, rainy)), true)
})

test('Cindrift: only a real sun and shade pair of air readings counts', () => {
  const tree = valley.find((s) => s.kind === 'tree')!
  const pairOf = (rs: Reading[]) => {
    const g = game()
    g.living!.readings.push(...rs)
    return progressOf(g, 'ember').find((p) => /sun and in shade/.test(p.label))!.done
  }
  assert.equal(pairOf([reading('air-temp', tree, NOON, { inSun: 1 }), reading('water-temp', tree, NOON + 5)]), false, 'air and water is no pair')
  assert.equal(pairOf([reading('air-temp', tree, NOON, { inSun: 1 }), reading('air-temp', tree, NOON + DAY, { inSun: 0 })]), false, 'a day apart')
  assert.equal(pairOf([reading('air-temp', tree, NOON, { inSun: 1 }), reading('air-temp', tree, NOON + 40, { inSun: 0 })]), true)
})

test('Horolune: two Moon sightings must find the Moon at two different bearings on two nights', () => {
  const ring = valley.find((s) => s.taxon === 'standingstone')!
  const moon = { moon: 1, phase: 0.5 }
  const night = 100 * DAY + 23 * 60
  const count = (rs: Reading[]) => {
    const g = game()
    g.living!.readings.push(...rs)
    return progressOf(g, 'luna').find((p) => /Moon/.test(p.label))!.have
  }
  assert.equal(count([reading('stone-sight', ring, night, moon, 120), reading('stone-sight', ring, night + DAY, moon, 124)]), 1, 'the same place twice')
  assert.equal(count([reading('stone-sight', ring, night, moon, 120), reading('stone-sight', ring, night + 60, moon, 160)]), 1, 'the same night')
  assert.equal(count([reading('stone-sight', ring, night, moon, 120), reading('stone-sight', ring, night + DAY, moon, 160)]), 2)
})

// ---------- R1-2: loading a save made on the stepping stones or in the cave ----------

test('a save on the stepping stones while they close loads walkable; so does one in the cave', () => {
  const stones = steppingStones(),
    mid = stones[Math.floor(stones.length / 2)]
  const t = grid()
  assert.equal(t.walkable(mid.x, mid.y), false, 'closed stones are river')
  const at = settleOnLoad(t, { ...mid }, () => stampBoxes(t, blocks))
  assert.ok(t.isOpen('stepping-stones'), 'opened for the hero to walk off')
  assert.ok(t.walkable(at.x, at.y))
  const reach = new Reach(t, at)
  assert.ok(reach.open[t.index(home.x, home.y + 8)], 'and from there the way home is open')
  const cave = PLACES['echo-cave']
  const c = grid()
  const inCave = { x: cave.x + 16, y: cave.y + 6 }
  const there = settleOnLoad(c, inCave, () => stampBoxes(c, blocks))
  assert.ok(c.isOpen('echo-cave') && c.walkable(there.x, there.y))
  // A hero saved inside a boulder steps to the nearest open ground.
  const rock = valley.find((s) => s.kind === 'rock' && s.block && s.block.rx > 10)!
  const g2 = grid()
  const inside = { x: rock.x, y: rock.y + rock.block!.dy }
  assert.equal(g2.walkable(inside.x, inside.y), false)
  const out = settleOnLoad(g2, inside, () => stampBoxes(g2, blocks))
  assert.ok(g2.walkable(out.x, out.y) && dist(out, inside) < 60)
})

// ---------- reach: the waterfall and the flowstones ----------

test('the waterfall and every flowstone have a standing spot when the cave is open', () => {
  const t = grid({ cave: true })
  const reach = new Reach(t, { x: home.x, y: home.y + 8 })
  const things = valley.filter((s) => s.taxon === 'waterfall' || s.taxon === 'flowstone')
  assert.ok(things.length >= 6)
  for (const s of things) assert.ok(reach.inspectable(s), `${s.id} ${s.taxon} can be stood beside`)
  const shut = grid()
  const fall = things.find((s) => s.taxon === 'waterfall')!
  assert.ok(new Reach(shut, { x: home.x, y: home.y + 8 }).inspectable(fall), 'the falls can be named without the lantern too')
})

// ---------- R3-8: habitats ----------

test('wild companions live in the new places too, each on walkable, reachable ground', () => {
  const t = grid()
  const reach = new Reach(t, { x: home.x, y: home.y + 8 })
  for (const w of wild) {
    assert.ok(t.walkable(w.x, w.y), `${w.id} at ${w.x},${w.y}`)
    assert.ok(reach.open[t.index(w.x, w.y)], `${w.id} at ${w.x},${w.y} can be reached`)
    assert.ok(!water(w.x, w.y))
  }
  const at = (id: Id, place: string) => wild.some((w) => w.id === id && placeAt(w) === place)
  assert.ok(at('pip', 'old-wood'), 'Spriglet in the bluebell wood')
  assert.ok(at('dew', 'reed-pond'), 'Rillip at the pond')
  assert.ok(wild.some((w) => w.id === 'dew' && dist(w, LANDMARKS.plungePool) < 90), 'Rillip at the falls')
  assert.ok(at('ember', 'heath'), 'Cindrift on the heath')
  assert.ok(wild.some((w) => w.id === 'stone' && dist(w, LANDMARKS.caveMouth) < 90), 'Shardle at the cave mouth')
  assert.ok(at('volt', 'old-mill'), 'Zipfinch at the mill')
  assert.ok(at('luna', 'ridge-summit'), 'Horolune on the summit')
  // The cottage pin no longer sits on a Cindrift pin.
  for (const w of wild) assert.ok(dist(w, home) > 90, `${w.id} at ${w.x},${w.y} is clear of the cottage`)
})

test('a wild Horolune shows only in the sky its reveal asks for', () => {
  const g = game()
  g.curiosity!.emerged.luna = 1
  const ring = { ...valley.find((s) => s.taxon === 'standingstone')!, altitude: 0 }
  let nights = 0
  for (let t = 0; t < 120 * DAY; t += 47) {
    const sky = skyAt(t, SEED)
    if (sky.sun.elevation >= -6) continue
    nights++
    assert.equal(wildShown(g, 'luna', sky), RULES.luna.worldReady(t, SEED, ring), `minute ${t}`)
  }
  assert.ok(nights > 100)
})

// ---------- open spots, sitting spots ----------

test('signs and sitting spots are found on open ground, and a crown hides what stands behind it', () => {
  const tree = valley.find((s) => s.kind === 'tree' && (s.tree?.height ?? 0) > 15)!
  assert.ok(hiddenAt({ x: tree.x, y: tree.y - 30 }, [tree]), 'behind the trunk, under the crown')
  assert.ok(!hiddenAt({ x: tree.x, y: tree.y + 10 }, [tree]), 'in front of it')
  const t = grid()
  const ok = (x: number, y: number) => t.walkable(x, y) && !hiddenAt({ x, y }, valley)
  for (const id of ['volt', 'stone', 'ember', 'luna'] as Id[]) {
    const a = signAnchor(game(), id),
      p = openSpotNear(a, ok)
    assert.ok(ok(p.x, p.y), `${id} sign at ${p.x},${p.y}`)
    assert.ok(dist(p, a) <= 72)
  }
  const flower = plants[0]
  const sit = sitSpot(flower, { x: flower.x - 40, y: flower.y }, ok)
  assert.ok(ok(sit.x, sit.y) && dist(sit, flower) < 32)
})

test('the plants used here are real specimens', () => {
  for (const p of plants) assert.equal(specimen(p.id)?.taxon, p.taxon as TaxonId)
})
