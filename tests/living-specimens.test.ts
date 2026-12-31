import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  altitudeAt,
  dryYears,
  fruiting,
  fruitState,
  inFlower,
  onTrail,
  ripeCount,
  ringsOf,
  specimen,
  specimenBlocks,
  specimensOf,
  trailDistance,
  treeDrawnHeight,
  treeScale,
  stoneRing,
  visitorsIn30s,
} from '../src/living/specimens'
import { skyAt, soilMoisture } from '../src/living/almanac'
import { lookOf } from '../src/scenery'
import { advance, freshLiving, restoreLiving, NEW_GAME_START } from '../src/living/state'
import { taxon } from '../src/living/taxa'
import { bridges, home, river, riverWidth, sign, Trails, water, wild } from '../src/land'
import { sites } from '../src/sites'
import { BOUNDS, LANDMARKS, heightAt, placeAt } from '../src/curiosity/geography'
import { type Sky, type Specimen, type TreeId } from '../src/living/types'
import { DAY, START } from '../src/living/types'

const all = specimensOf('valley')
const of = (taxonId: string) => all.filter((s) => s.taxon === taxonId)
const byKind = (kind: string) => all.filter((s) => s.kind === kind)
const metres = 0.5
/** True for a specimen of the first valley. */
const oldValley = (s: Specimen) => Math.abs(s.x) < 620 && Math.abs(s.y) < 468

test('placement is deterministic, memoised and has stable unique ids', () => {
  assert.equal(specimensOf('valley'), all)
  assert.deepEqual(specimensOf('shore'), [])
  assert.equal(new Set(all.map((s) => s.id)).size, all.length)
  for (const s of all) {
    assert.match(s.id, /^valley:[a-z]+:\d+$/)
    assert.equal(specimen(s.id), s)
    assert.equal(s.region, 'valley')
    assert.ok(Number.isInteger(s.seed) && s.seed >= 0)
  }
  assert.equal(specimen('valley:tree:999999'), undefined)
  // Rebuilding from scratch gives the same world.
  const fresh = JSON.stringify(all)
  const again: string = '../src/living/specimens.ts?again'
  return import(again).then((m) => {
    assert.equal(JSON.stringify(m.specimensOf('valley')), fresh)
  })
})

test('every taxon the valley is meant to show has examples, in the right numbers to find', () => {
  const need: Record<string, number> = {
    oak: 10,
    willow: 4,
    birch: 10,
    alder: 4,
    apple: 6,
    pine: 10,
    spruce: 10,
    bramble: 5,
    hazel: 3,
    bilberry: 5,
    dogrose: 3,
    clover: 4,
    dandelion: 4,
    daisy: 4,
    foxglove: 4,
    waterlily: 3,
    flyagaric: 5,
    bracket: 2,
    granite: 3,
    basalt: 3,
    sandstone: 3,
    limestone: 3,
    marble: 3,
    slate: 3,
    quartz: 3,
    beech: 20,
    holly: 5,
    heather: 20,
    bluebell: 10,
    sundew: 2,
    reed: 6,
    sphagnum: 4,
    champignon: 2,
    flowstone: 3,
    deadlog: 8,
  }
  for (const [id, n] of Object.entries(need)) assert.ok(of(id).length >= n, `${id}: ${of(id).length} < ${n}`)
  assert.equal(of('cottage').length, 1)
  assert.equal(of('signpost').length, 2, 'the meadow post and the summit post')
  for (const id of ['magnetite', 'waterfall', 'waterwheel', 'millstone', 'steppingstones'])
    assert.equal(of(id).length, 1, id)
  assert.equal(of('millrace').length, 2)
  assert.equal(of('pond').length, 2)
  assert.equal(of('fence').length, 3)
  assert.equal(of('bridge').length, 3)
  assert.equal(of('standingstone').length, 9)
  for (const s of all) assert.equal(taxon(s.taxon).kind, s.kind, s.id)
})

test('altitude: the meadow is flat and the ridge climbs to the summit, from the one height model', () => {
  assert.ok(Math.abs(altitudeAt('valley', 0, 0)) < 1.5)
  assert.ok(Math.abs(altitudeAt('valley', 100, 200)) < 2.5)
  assert.equal(altitudeAt('shore', 0, -400), 0)
  const summit = altitudeAt('valley', LANDMARKS.summit.x, LANDMARKS.summit.y)
  assert.ok(summit > 150 && summit < 200, `summit ${summit} m`)
  assert.ok(altitudeAt('valley', -77, -328) < summit)
  for (const s of all) assert.ok(Math.abs(s.altitude - heightAt(s.x, s.y)) <= 0.05, s.id)
  assert.equal(altitudeAt('valley', -77, -328), Math.round(heightAt(-77, -328) * 10) / 10)
})

// An independent distance to water: search outward ring by ring using only `water()`.
function nearestWaterMetres(x: number, y: number) {
  for (let r = 0; r <= 140; r += 1)
    for (let a = 0; a < 360; a += 3)
      if (water(x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)))
        return r * metres
  return Infinity
}

test('ecology: willows and alders line the water, conifers keep to the ridge, apples to the orchard', () => {
  for (const s of [...of('willow'), ...of('alder')]) {
    assert.ok(s.tree!.toWater <= 45, `${s.id} toWater ${s.tree!.toWater}`)
    assert.ok(nearestWaterMetres(s.x, s.y) <= 45 + 2, `${s.id} is not near water`)
    assert.ok(Math.abs(nearestWaterMetres(s.x, s.y) - s.tree!.toWater) < 3, `${s.id} toWater disagrees`)
    assert.ok(!water(s.x, s.y), `${s.id} stands in the river`)
  }
  for (const s of [...of('pine'), ...of('spruce')].filter(oldValley)) assert.ok(s.y < -204, `${s.id} below the ridge`)
  for (const s of of('apple').filter(oldValley)) assert.ok(s.y > 182, `${s.id} outside the orchard`)
  for (const s of byKind('tree').filter(oldValley)) if (s.y < -204) assert.ok(['pine', 'spruce'].includes(s.taxon))
  assert.ok(of('bilberry').filter(oldValley).every((s) => s.y < -204))
  assert.ok(of('dogrose').length > 0)
  // A tree is never in the channel.
  for (const s of byKind('tree')) assert.ok(!water(s.x, s.y), s.id)
})

test('everything stands on dry land inside the map, but for what belongs in the water', () => {
  const wet = ['waterlily', 'bridge', 'steppingstones']
  for (const s of all) {
    assert.ok(Math.abs(s.x) < BOUNDS.halfW && Math.abs(s.y) < BOUNDS.halfH, `${s.id} ${s.taxon} is outside the map`)
    // A river spot is measured from its bank. The river test checks that.
    if (s.kind === 'water') continue
    assert.equal(water(s.x, s.y), wet.includes(s.taxon), `${s.id} ${s.taxon} at ${s.x}, ${s.y}: in the water or not`)
  }
})

test('no small plant grows on a path', () => {
  for (const s of all) {
    if (!['flower', 'shrub', 'fungus', 'moss'].includes(s.kind)) continue
    assert.ok(!onTrail(s.x, s.y, 24), `${s.id} ${s.taxon} is ${trailDistance(s.x, s.y)} from the middle of a path`)
  }
})

test('a flower is called shaded just when a tree stands over it', () => {
  // The child reads this word: "Trees shade this daisy for most of the day".
  const trees = byKind('tree')
  for (const s of byKind('flower')) {
    const under = trees.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < 26 * t.scale)
    assert.equal(s.patch!.shaded, under, `${s.id} ${s.taxon} should say ${under ? 'shade' : 'sun'}`)
  }
})

test('geology the player can work out', () => {
  for (const s of of('granite').filter(oldValley)) assert.ok(s.y < -204, 'granite only on the ridge')
  for (const s of [...of('marble'), ...of('slate'), ...of('quartz')].filter(oldValley))
    assert.ok(s.x < -257 && s.y >= -204, s.id)
  for (const s of of('basalt').filter(oldValley)) assert.ok(s.y > 320, s.id)
  for (const s of of('limestone').filter(oldValley)) assert.ok(s.x > river(s.y) - 110, s.id)
  for (const s of of('sandstone').filter(oldValley)) assert.ok(s.x < river(s.y) - 110 && s.x >= -257, s.id)
  for (const s of byKind('rock')) {
    const t = taxon(s.taxon).rock!,
      r = s.rock!
    assert.ok(
      Math.abs(r.sampleMass / r.sampleVolume - t.density) < 0.03,
      `${s.id} mass and volume disagree with density`,
    )
    assert.ok(r.lichen >= 0 && r.lichen <= 1)
    if (r.hasFossil) assert.ok(t.fossils, `${s.id} has fossils its rock cannot hold`)
  }
  assert.ok(of('limestone').some((s) => s.rock!.hasFossil))
})

test('every fly agaric is within 12 m of a partner tree; brackets sit on old birch', () => {
  const partners = taxon('flyagaric').fungus!.partners
  for (const f of of('flyagaric')) {
    const d = Math.min(
      ...byKind('tree')
        .filter((t) => partners.includes(t.taxon as never))
        .map((t) => Math.hypot(t.x - f.x, t.y - f.y)),
    )
    assert.ok(d * metres <= 12, `${f.id} is ${d * metres} m from a partner`)
  }
  for (const b of of('bracket')) {
    const host = byKind('tree').find((t) => Math.hypot(t.x - b.x, t.y - b.y) < 5)!
    assert.equal(host.taxon, 'birch')
    assert.ok(host.tree!.age >= taxon(host.taxon).tree!.maxAge / 2)
  }
})

test('trees: size follows the growth law, never beyond the species maximum', () => {
  for (const s of byKind('tree')) {
    const t = taxon(s.taxon).tree!,
      d = s.tree!
    assert.ok(d.height <= t.maxHeight, `${s.id} too tall`)
    assert.ok(d.height > 0 && d.age >= 5 && d.girth > 0)
    const law = t.maxHeight * (1 - Math.exp(-t.k * d.age))
    assert.ok(
      Math.abs(d.height - law) <= 0.05 * t.maxHeight + 0.2,
      `${s.id} height ${d.height} vs law ${law}`,
    )
    const round = t.girthRate * d.age
    assert.ok(Math.abs(d.girth / round - 1) <= 0.2, `${s.id} girth ${d.girth} vs law ${round}`)
    assert.ok(s.scale >= 0.3 && s.scale <= 1.2)
    assert.equal(s.scale, treeScale(s.taxon as TreeId, d.height))
    assert.deepEqual(s.block, {
      rx: Math.round(13 * s.scale * 100) / 100,
      ry: Math.round(10 * s.scale * 100) / 100,
      dy: -8,
    })
  }
})

test('a bush or a rock is walked around a little above its foot', () => {
  for (const s of byKind('shrub')) assert.equal(s.block!.dy, -4, s.id)
  for (const s of byKind('rock')) assert.equal(s.block!.dy, -5, s.id)
})

test('rings: one per year, add up to the trunk, thin in the valley dry years', () => {
  assert.deepEqual(dryYears(), [4, 11, 12, 23, 37])
  const dry = dryYears()
  dry.push(99)
  assert.deepEqual(dryYears(), [4, 11, 12, 23, 37], 'dryYears hands out a copy')
  let checked = 0
  for (const s of byKind('tree')) {
    const rings = ringsOf(s),
      age = s.tree!.age
    assert.equal(rings.length, age)
    assert.equal(ringsOf(s), rings, 'memoised')
    assert.ok(rings.every((w) => w > 0))
    const radiusMm = rings.reduce((a, b) => a + b, 0)
    assert.ok(
      Math.abs((radiusMm * 2 * Math.PI) / 10 - s.tree!.girth) <= 0.5 + age * 0.01,
      `${s.id} rings vs tape`,
    )
    if (age >= 25) {
      const plain = rings.filter((_, j) => !dryYears().includes(age - j))
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
      assert.ok(mean(plain.slice(0, 4)) > mean(plain.slice(-4)), `${s.id}: young rings are wider`)
    }
    for (const y of dryYears()) {
      if (y > age) continue
      const i = age - y
      const around = rings.filter((_, j) => Math.abs(j - i) <= 3 && !dryYears().includes(age - j))
      if (!around.length) continue
      const mean = around.reduce((a, b) => a + b, 0) / around.length
      assert.ok(rings[i] < 0.7 * mean, `${s.id} year ${y} ring ${rings[i]} vs ${mean}`)
      checked++
    }
  }
  assert.ok(checked > 200)
  assert.deepEqual(ringsOf(of('standingstone')[0]), [])
})

test('cross-dating works: two different trees are thin in the same years', () => {
  const old = byKind('tree').filter((s) => s.tree!.age >= 40)
  const [a, b] = [old[0], old[old.length - 1]]
  assert.notEqual(a.taxon === b.taxon && a.tree!.age === b.tree!.age, true)
  for (const s of [a, b]) {
    const rings = ringsOf(s)
    const thin = rings.flatMap((w, i) =>
      w < 0.7 * (rings[i - 1] ?? w * 2) && w < 0.7 * (rings[i + 1] ?? w * 2) ? [s.tree!.age - i] : [],
    )
    for (const y of [4, 23, 37])
      assert.ok(thin.includes(y) || y > s.tree!.age, `${s.id} not thin in ${y}: ${thin}`)
  }
})

test('river: banks are classified from the bend and speeds follow the bank', () => {
  const banks = of('river')
  assert.ok(banks.length >= 16)
  for (const s of banks) {
    const w = s.water!
    assert.ok(!water(s.x, s.y), `${s.id} is in the water`)
    assert.ok(Math.abs(s.x - river(s.y)) < riverWidth(s.y) + 30, `${s.id} is away from the bank`)
    assert.ok(!bridges.some((b) => Math.abs(b - s.y) < 30), `${s.id} is at a bridge`)
    assert.ok(w.baseSpeed >= 0.3 && w.baseSpeed <= 0.9 && w.depth > 0.5 && w.width > 10)
    assert.ok(Math.abs(w.width - riverWidth(s.y)) <= 0.051, `${s.id} width ${w.width}`)
    if (w.bank === 'outer') assert.ok(w.baseSpeed > 0.7)
    if (w.bank === 'inner') assert.ok(w.baseSpeed < 0.5)
    if (w.bank === 'straight') assert.ok(w.baseSpeed > 0.5 && w.baseSpeed < 0.7)
    if (w.pair) {
      const other = specimen(w.pair)!
      assert.equal(other.water!.pair, s.id)
      assert.notEqual(other.water!.bank, w.bank)
      assert.ok(Math.abs(other.y - s.y) < 15)
      assert.ok((other.x - river(other.y)) * (s.x - river(s.y)) < 0, 'banks face each other')
    }
  }
  // On the inside of a bend the centre of curvature is on that side: the river turns toward it.
  for (const s of banks.filter((b) => b.water!.bank !== 'straight')) {
    const side = Math.sign(s.x - river(s.y)),
      h = 8
    const turn = river(s.y + h) - 2 * river(s.y) + river(s.y - h)
    assert.equal(Math.sign(turn), s.water!.bank === 'inner' ? side : -side, s.id)
  }
  assert.ok(banks.some((b) => b.water!.pair))
})

test('structures and the standing stones', () => {
  const c = of('cottage')[0]
  assert.deepEqual([c.x, c.y], [home.x, home.y])
  assert.deepEqual(c.block, { rx: 52, ry: 29, dy: -28 })
  const g = of('signpost')[0]
  assert.deepEqual([g.x, g.y], [sign.x, sign.y])
  assert.deepEqual(g.block, { rx: 5, ry: 4, dy: -3 })
  for (const f of of('fence')) assert.equal(f.block!.rx, (17 * f.patch!.count) / 2 + 3)
  for (const b of of('bridge')) {
    assert.equal(b.block, undefined)
    assert.ok(bridges.includes(b.y))
  }
  const ring = stoneRing()
  // Azimuth of the Sun at elevation 0 with a different formula: cos(az) = sin(dec) / cos(lat).
  const az = (dec: number) =>
    (Math.acos(Math.sin((dec * Math.PI) / 180) / Math.cos((45 * Math.PI) / 180)) * 180) / Math.PI
  assert.ok(Math.abs(ring.june - az(23.44)) < 0.01, `${ring.june}`)
  assert.ok(Math.abs(ring.december - az(-23.44)) < 0.01, `${ring.december}`)
  assert.ok(Math.abs(ring.equinox - 90) < 0.01)
  assert.ok(ring.june < ring.equinox && ring.equinox < ring.december)
  assert.equal(ring.stones.length, 8)
  assert.equal(ring.centre.block, undefined, 'the centre stone can be stepped over')
  for (const st of ring.stones) {
    const dx = st.specimen.x - ring.centre.x,
      dy = st.specimen.y - ring.centre.y
    const bearing = ((((Math.atan2(dx, -dy) * 180) / Math.PI) % 360) + 360) % 360
    assert.ok(Math.abs(bearing - st.azimuth) < 0.1, `${st.name}: ${bearing} vs ${st.azimuth}`)
    assert.equal(st.specimen.structure!.material, 'granite')
  }
  const names = ring.stones.map((s) => s.name)
  assert.ok(names.includes('Midsummer sunrise stone') && names.includes('Midwinter sunrise stone'))
  const june = ring.stones.find((s) => s.name === 'Midsummer sunrise stone')!
  assert.ok(Math.abs(june.azimuth - ring.june) < 0.01)
})

test('every block leaves spawn points, the cottage door, the sign and the project sites reachable', () => {
  const trails = new Trails(specimenBlocks('valley'))
  const targets = [
    ...wild.map((p) => ({ x: p.x, y: p.y })),
    ...sites.map((p) => ({ x: p.x, y: p.y })),
    { x: home.x, y: home.y + 8 },
    { x: sign.x, y: sign.y + 8 },
  ]
  for (const p of targets) {
    assert.ok(trails.walkable(p.x, p.y), `blocked at ${p.x},${p.y}`)
    const route = trails.route({ x: 0, y: 4 }, p)
    const end = route.at(-1) ?? { x: 0, y: 4 }
    assert.ok(Math.hypot(end.x - p.x, end.y - p.y) < 10, `cannot reach ${p.x},${p.y}, got ${end.x},${end.y}`)
  }
  // The centre of the ring is a place to stand.
  assert.ok(trails.walkable(stoneRing().centre.x, stoneRing().centre.y))
  assert.ok(BOUNDS.halfW > 0 && BOUNDS.halfH > 0)
})

test('trails are sampled from the same curves the ground painter strokes', () => {
  assert.ok(onTrail(0, 0), 'the crossroads is on a trail')
  assert.ok(onTrail(-156, -65), 'the cottage path')
  assert.ok(!onTrail(100, 130))
  assert.ok(!onTrail(-400, 300))
})

test('shrubs and fruit follow the calendar', () => {
  const bramble = of('bramble')[0],
    bil = of('bilberry')[0],
    apple = of('apple')[0],
    oak = of('oak')[0]
  const [b0, b1] = taxon('bramble').shrub!.fruit!
  assert.equal(fruitState(bramble, 5), 'bare')
  assert.equal(fruitState(bramble, b0), 'ripe')
  assert.equal(fruitState(bramble, b1), 'ripe')
  assert.equal(fruitState(bramble, b1 + 1), 'bare')
  const [f0, f1] = taxon('bramble').shrub!.flowers
  assert.equal(fruitState(bramble, f0), 'flower')
  assert.ok(inFlower(bramble, f0) && !inFlower(bramble, f0 - 1))
  if (f1 + 1 < b0) assert.equal(fruitState(bramble, f1 + 1), 'unripe')
  assert.equal(fruitState(bramble, b0 + 2, b0 + 1 + 365, b0 + 2 + 365), 'picked')
  assert.equal(fruitState(bramble, b0 + 2, b0 + 1), 'picked', 'with no `today`, picked day is a day of year')
  assert.equal(
    fruitState(bramble, b0 + 2, b0 + 1, b0 + 2 + 365),
    'ripe',
    "last year's picking does not count",
  )
  assert.equal(fruitState(bramble, b1 + 3, b0 + 1, b1 + 3), 'bare')
  assert.equal(fruitState(oak, 200), 'bare')
  assert.equal(fruitState(apple, 120), 'flower')
  assert.equal(fruitState(apple, 270), 'ripe')
  assert.equal(fruitState(apple, 200), 'unripe')
  assert.equal(fruitState(apple, 330), 'bare')
  assert.equal(ripeCount(oak, 270), 0)
  assert.equal(ripeCount(bramble, 5), 0)
  const [r0, r1] = taxon('bilberry').shrub!.fruit!
  const mid = Math.floor((r0 + r1) / 2)
  assert.ok(ripeCount(bil, mid) >= 4 && ripeCount(bil, mid) <= 20)
  assert.ok(ripeCount(bil, r0) < ripeCount(bil, mid) && ripeCount(bil, r0) >= 1)
  assert.equal(ripeCount(bil, mid), ripeCount(bil, mid), 'same question, same answer')
})

test('fungi fruit only in season and when damp', () => {
  const fly = of('flyagaric')[0],
    bracket = of('bracket')[0]
  const need = taxon('flyagaric').fungus!.moisture
  assert.equal(fruiting(fly, need, 270), true)
  assert.equal(fruiting(fly, need - 0.05, 270), false)
  assert.equal(fruiting(fly, 1, 100), false)
  assert.equal(fruiting(fly, 1, 340), false)
  assert.equal(fruiting(bracket, 1, 300), true)
  assert.equal(fruiting(bracket, 1, 20), true)
  for (let day = 0; day < 365; day++) assert.equal(fruiting(bracket, 1, day), true, `bracket day ${day}`)
  assert.equal(fruiting(of('oak')[0], 1, 270), false)
})

const sky = (over: Partial<Sky> = {}, wx: Partial<Sky['weather']> = {}): Sky =>
  ({
    t: 200 * 1440 + 720,
    day: 200,
    dayOfYear: 200,
    year: 1,
    hour: 12,
    season: 'summer',
    sun: { elevation: 55, azimuth: 180 },
    sunrise: 4.5,
    sunset: 19.5,
    daylight: true,
    sunny: true,
    moon: { elevation: 0, azimuth: 0, phase: 0.5, lit: 1, name: 'Full Moon' },
    weather: {
      state: 'clear',
      cloud: 'none',
      cover: 0,
      windFrom: 270,
      windSpeed: 2,
      rain: 0,
      pressure: 1020,
      fog: false,
      thunder: false,
      ...wx,
    },
    light: 1,
    ...over,
  }) as Sky

test('pollinators: more visits in warm sun, none at night, in rain or out of season', () => {
  const patch = of('clover')[0]
  const day = taxon('clover').flower!.flowers[0] + 5
  const base = sky({ dayOfYear: day })
  const warm = visitorsIn30s(patch, base, 24),
    cool = visitorsIn30s(patch, base, 12)
  assert.ok(warm > cool && cool >= 0, `${warm} vs ${cool}`)
  assert.equal(warm, visitorsIn30s(patch, base, 24))
  assert.ok(visitorsIn30s(patch, sky({ dayOfYear: day, sunny: false }, { state: 'overcast' }), 24) < warm)
  assert.equal(visitorsIn30s(patch, sky({ dayOfYear: day, sunny: false }, { state: 'rain' }), 24), 0)
  assert.equal(visitorsIn30s(patch, sky({ dayOfYear: day, daylight: false, sunny: false }), 24), 0)
  assert.equal(visitorsIn30s(patch, sky({ dayOfYear: 5 }), 24), 0)
  assert.equal(visitorsIn30s(of('oak')[0], base, 24), 0)
  assert.ok(visitorsIn30s(patch, base, 5) === 0)
  for (const p of byKind('flower')) assert.ok(visitorsIn30s(p, sky({ dayOfYear: day }), 24) <= 16)
})

test('state: fresh, restore, advance', () => {
  const l = freshLiving(42)
  assert.equal(l.t, NEW_GAME_START, 'a new game starts on 15 May at 08:00')
  assert.equal(l.t, 134 * 1440 + 8 * 60)
  assert.equal(l.seed, 42)
  assert.deepEqual(l.kit, ['stick', 'lens'])
  assert.deepEqual([l.readings, l.known, l.seen, l.patterns, l.picked, l.next], [[], [], [], [], {}, 1])
  advance(l, 90)
  assert.equal(l.t, NEW_GAME_START + 90)
  advance(l, -5)
  advance(l, Number.NaN)
  assert.equal(l.t, NEW_GAME_START + 90)
  // A real save survives a round trip.
  const s = of('oak')[0]
  l.kit.push('tally')
  l.known.push('oak')
  l.seen.push(s.id)
  l.patterns.push('one-sun')
  l.picked[of('bramble')[0].id] = 250
  l.readings.push({
    n: 1,
    investigation: 'tree-height',
    specimen: s.id,
    taxon: 'oak',
    region: 'valley',
    t: l.t,
    value: 12.5,
    unit: 'm',
    grade: 'close',
    extra: { stickShadow: 1.2, treeShadow: 14.4 },
  })
  l.next = 2
  assert.deepEqual(restoreLiving(JSON.parse(JSON.stringify(l))), l)
})

test('restoreLiving drops unknown ids and never throws on junk', () => {
  const real = of('oak')[0].id
  const l = restoreLiving({
    t: 5000,
    seed: 9,
    kit: ['borer', 'laser', 'borer', 7],
    known: ['oak', 'dragon', null],
    seen: [real, 'valley:tree:99999', 'x', 4],
    patterns: ['noon-shadow', 'nonsense'],
    picked: { [real]: 100, nope: 5, [of('bramble')[0].id]: 'x' },
    next: 'many',
    readings: [
      {
        n: 3,
        investigation: 'tree-height',
        specimen: real,
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: 3,
        unit: 'm',
        grade: 'exact',
      },
      {
        n: 3,
        investigation: 'tree-height',
        specimen: real,
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: 3,
        unit: 'm',
        grade: 'exact',
      },
      {
        n: 4,
        investigation: 'nope',
        specimen: real,
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: 3,
        unit: 'm',
        grade: 'exact',
      },
      {
        n: 5,
        investigation: 'tree-height',
        specimen: 'ghost',
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: 3,
        unit: 'm',
        grade: 'exact',
      },
      {
        n: 6,
        investigation: 'tree-height',
        specimen: real,
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: Number.NaN,
        unit: 'm',
        grade: 'exact',
      },
      {
        n: 7,
        investigation: 'tree-height',
        specimen: real,
        taxon: 'oak',
        region: 'valley',
        t: 1,
        value: 3,
        unit: 'm',
        grade: 'off',
      },
      null,
      'text',
    ],
  })
  assert.equal(l.t, 5000)
  assert.equal(l.seed, 9)
  assert.deepEqual(l.kit, ['stick', 'lens', 'borer'])
  assert.deepEqual(l.known, ['oak'])
  assert.deepEqual(l.seen, [real])
  assert.deepEqual(l.patterns, ['noon-shadow'])
  assert.deepEqual(l.picked, { [real]: 100 })
  assert.equal(l.readings.length, 1)
  assert.equal(l.next, 4)
  const junk: unknown[] = [
    undefined,
    null,
    0,
    'x',
    [],
    {},
    { readings: 'a', kit: {}, picked: [] },
    { t: Infinity, seed: NaN },
    { picked: { __proto__: 1 } },
    () => 1,
    Symbol.iterator.toString(),
  ]
  for (const j of junk) {
    const r = restoreLiving(j)
    assert.ok(r.kit.includes('stick') && r.kit.includes('lens') && Number.isFinite(r.t) && r.next >= 1)
  }
  // Hostile getters must not escape either.
  const trap = new Proxy(
    {},
    {
      get() {
        throw new Error('boom')
      },
    },
  )
  assert.doesNotThrow(() => restoreLiving(trap))
  // At most 240 readings are kept, newest last.
  const many = Array.from({ length: 300 }, (_, i) => ({
    n: i + 1,
    investigation: 'tree-height',
    specimen: real,
    taxon: 'oak',
    region: 'valley',
    t: 1,
    value: 3,
    unit: 'm',
    grade: 'exact',
  }))
  const kept = restoreLiving({ readings: many }).readings
  assert.equal(kept.length, 240)
  assert.equal(kept.at(-1)!.n, 300)
})

test('specimen type checks: data matches kind', () => {
  const has = (s: Specimen, k: 'tree' | 'rock' | 'water' | 'patch' | 'structure') => s[k] !== undefined
  for (const s of all) {
    assert.equal(has(s, 'tree'), s.kind === 'tree', s.id)
    assert.equal(has(s, 'rock'), s.kind === 'rock', s.id)
    assert.equal(has(s, 'water'), s.kind === 'water', s.id)
    assert.equal(has(s, 'structure'), s.kind === 'structure', s.id)
    if (s.kind === 'flower' || s.kind === 'fungus') assert.ok(s.patch && s.patch.count >= 1, s.id)
    if (s.block) assert.ok(s.block.rx > 0 && s.block.ry > 0)
  }
})

test('a taller tree is never drawn smaller, and the hit box follows the drawn size', () => {
  const trees = specimensOf('valley').filter((s) => s.kind === 'tree')
  const drawn = (s: (typeof trees)[number]) => treeDrawnHeight(s.tree!.height)
  assert.ok(treeScale('apple', 5.6) < 0.6 * treeScale('oak', 15) + 0.2)
  assert.ok(treeScale('apple', 5.6) * 75 < treeScale('oak', 15) * 101 - 20, 'apple clearly smaller than oak')
  const ratio: Record<string, number> = {
    apple: 75,
    willow: 94,
    oak: 101,
    alder: 103,
    birch: 109,
    pine: 115,
    spruce: 130,
    beech: 114,
    holly: 83,
  }
  const px = (s: (typeof trees)[number]) => s.scale * ratio[s.taxon]
  for (const a of trees)
    for (const b of trees)
      if (a.tree!.height > b.tree!.height + 1) assert.ok(px(a) > px(b) - 0.5, `${a.id} vs ${b.id}`)
  for (const s of trees)
    assert.ok(Math.abs(px(s) - drawn(s)) < 0.01 * drawn(s) + 0.5 || s.scale <= 0.3 || s.scale >= 1.2)
})

test('no tree crown hides a wild creature', () => {
  for (const s of specimensOf('valley').filter((q) => q.kind === 'tree'))
    for (const w of wild) {
      const hides = Math.abs(s.x - w.x) < 45 * s.scale && s.y - w.y > 0 && s.y - w.y < 110 * s.scale
      assert.ok(!hides, `${s.id} hides ${w.id} at ${w.x},${w.y}`)
    }
})

test('water lilies float on Reed Pond, none on the river', () => {
  const lilies = of('waterlily')
  assert.ok(lilies.length >= 3)
  for (const l of lilies) {
    assert.ok(water(l.x, l.y), `${l.id} floats`)
    assert.equal(placeAt(l), 'reed-pond', l.id)
  }
})

test('fungi fruit after autumn rain on damp ground, not on most dry days', () => {
  const fly = of('flyagaric')[0]
  for (const seed of [1, 7, 42]) {
    let showing = 0
    for (let d = 230; d <= 320; d++) if (fruiting(fly, soilMoisture(d * 1440 + 720, seed), d)) showing++
    assert.ok(
      showing >= 8 && showing <= 60,
      `seed ${seed}: fly agaric showing on ${showing} of 91 autumn days`,
    )
  }
})

test('the valley holds exactly 1,682 specimens, and the docs state the same total and kind counts', () => {
  const counts: Record<string, number> = {}
  for (const s of all) counts[s.kind] = (counts[s.kind] ?? 0) + 1
  assert.equal(all.length, 1682)
  assert.deepEqual(counts, { tree: 748, shrub: 235, rock: 126, structure: 34, fungus: 98, flower: 392, water: 41, moss: 8 })
  assert.equal(new Set(all.map((s) => s.taxon)).size, 48)
  // The docs: game-design.md says "1,682 of them across 48 kinds: 748 trees, ..."; science.md must not give another total.
  const root = new URL('../docs/', import.meta.url)
  const design = readFileSync(new URL('game-design.md', root), 'utf8')
  const m = design.match(/([\d,]+) of them across (\d+) kinds: ([^.]*)\./)
  assert.ok(m, 'game-design.md no longer says "N of them across K kinds"')
  assert.equal(Number(m[1].replace(/,/g, '')), all.length, 'game-design.md total')
  assert.equal(Number(m[2]), new Set(all.map((x) => x.taxon)).size, 'game-design.md kinds')
  const word: Record<string, string> = { trees: 'tree', flowers: 'flower', rocks: 'rock', shrubs: 'shrub', fungi: 'fungus', 'river reaches': 'water', structures: 'structure', mosses: 'moss' }
  for (const [, n, name] of m[3].matchAll(/(\d+) ([a-z ]+?)(?:,| and |$)/g)) assert.equal(Number(n), (counts as Record<string, number>)[word[name.trim()]], `game-design.md ${name}`)
  const science = readFileSync(new URL('science.md', root), 'utf8')
  for (const [, n] of science.matchAll(/(\d[\d,]{2,5}) (?:specimens|of them)/g)) assert.equal(Number(n.replace(/,/g, '')), all.length, 'science.md total')
  assert.equal(of('bracket').length, 16)
  assert.equal(of('flyagaric').length, 78)
  const ages = byKind('tree').map((s) => s.tree!.age)
  assert.equal(Math.min(...ages), 6)
  assert.equal(Math.max(...ages), 420)
})

test('bramble, bilberry and dogrose show unripe fruit between blossom and ripe fruit', () => {
  for (const id of ['bramble', 'bilberry', 'dogrose', 'hazel', 'apple']) {
    const s = of(id)[0]
    const seen = new Set<string>()
    for (let d = 0; d < 365; d++) seen.add(fruitState(s, d))
    for (const state of ['flower', 'unripe', 'ripe', 'bare']) assert.ok(seen.has(state), `${id} never ${state}`)
  }
})

test('the map sprite draws no blossom once the fruit is forming (unripe or later), so it matches the close-up', () => {
  for (const id of ['bramble', 'bilberry', 'dogrose']) {
    const s = of(id)[0]
    let unripe = 0
    for (let d = 0; d < 365; d++) {
      const sky = skyAt(d * 1440 + 720, 7)
      const look = lookOf(s, sky, 0.5)
      if (look.fruit === 'unripe' || look.fruit === 'ripe' || look.fruit === 'picked') {
        assert.ok(!look.flowering, `${id} day ${d}: ${look.fruit} fruit with blossom drawn`)
        if (look.fruit === 'unripe') unripe++
      }
      if (look.fruit === 'flower') assert.ok(look.flowering, `${id} day ${d}: flower state without blossom`)
    }
    assert.ok(unripe > 0, `${id} never unripe`)
  }
})

test('each shrub flowers as a state for only its first days, and the map agrees', () => {
  for (const id of ['bramble', 'bilberry', 'dogrose']) {
    const s = of(id)[0]
    let flowerState = 0
    let inFlowerDays = 0
    for (let d = 0; d < 365; d++) {
      if (fruitState(s, d) === 'flower') flowerState++
      if (inFlower(s, d)) inFlowerDays++
      const sky = skyAt(d * DAY + 720, 7)
      const look = lookOf(s, sky, 0.5)
      assert.equal(look.flowering, look.fruit === 'flower', `${id} day ${d}`)
    }
    assert.equal(flowerState, 10, `${id} blossom state days`)
    assert.ok(inFlowerDays > flowerState, `${id} season runs past the drawn blossom`)
  }
})
