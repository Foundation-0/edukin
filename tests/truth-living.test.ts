// Truth and bug fixes in the living world (alpha package p1-truth): specimens off the trails, river specimens in the
// wider valley, a hollow that is a hollow, honest stone labels and look-alike rocks, no 'Undefined rock', and a
// ready stamp that is not lost to trimming.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trails } from '../src/land'
import { hollowDepth, specimensOf, trailDistance } from '../src/living/specimens'
import { investigations, plan, record } from '../src/living/investigations'
import { untestedRock } from '../src/living/lenshelp'
import { freshLiving } from '../src/living/state'
import { PLACES, heightAt } from '../src/curiosity/geography'
import { FROST_SPOT, HIVES } from '../src/field/places'
import { DAY, type Reading } from '../src/living/types'

const all = specimensOf('valley')

test('trail legs: the straight L legs of the wider valley count, so no specimen centre lies on a trail', () => {
  assert.ok(trails.some((d) => /L-?\d/.test(d)), 'the wider valley has L legs')
  // A point halfway along a long straight leg is a trail.
  const leg = trails.find((d) => /M-301 -258 L/.test(d))
  assert.ok(leg)
  assert.ok(trailDistance(-245, -296.5) < 3, 'the middle of the first switchback leg is on the trail')
  let worst = Infinity
  for (const s of all) {
    // Buildings, bridges, signs and the stones stand where the map puts them, and so do the named landmark trees.
    if (s.kind === 'water' || s.kind === 'structure' || s.feature) continue
    worst = Math.min(worst, trailDistance(s.x, s.y))
  }
  assert.ok(worst >= 6, 'nearest specimen to a trail: ' + worst)
})

test('the frost cuttings and the beehives lie on open ground', () => {
  for (const site of [FROST_SPOT, HIVES])
    for (const s of all)
      if ((s.kind === 'tree' || s.kind === 'shrub' || s.kind === 'rock') && !s.feature)
        assert.ok(Math.hypot(s.x - site.x, s.y - site.y) >= 70, `${s.taxon} at ${s.x},${s.y} is on an event site`)
})

test('river specimens exist in the north and south spans of the wider valley', () => {
  const river = all.filter((s) => s.taxon === 'river')
  assert.ok(river.some((s) => s.y < -470), 'north span')
  assert.ok(river.some((s) => s.y > 470), 'south span')
  assert.ok(river.length >= 30, 'river specimens: ' + river.length)
})

test('hollows: cold air only pools where the ground rises on every side; the standing stones are no hollow', () => {
  const stones = all.filter((s) => s.taxon === 'standingstone')
  assert.equal(stones.length, 9)
  for (const s of stones) assert.ok(hollowDepth(s.x, s.y) < 2, `stone at ${s.x},${s.y}: ${hollowDepth(s.x, s.y)} m`)
  const pond = PLACES['reed-pond']
  assert.ok(hollowDepth(pond.x, pond.y) >= 5, 'the Reed Pond bowl is still a hollow')
  assert.ok(all.some((s) => s.taxon === 'pond' && hollowDepth(s.x, s.y) >= 2))
  // A made-up basin with its rim on all four sides is a hollow; open one side and it is not.
  const rim = (x: number, y: number) => Math.min(heightAt(x - 230, y), heightAt(x + 230, y), heightAt(x, y - 230), heightAt(x, y + 230)) - heightAt(x, y)
  for (const s of stones) assert.ok(rim(s.x, s.y) < 2, 'a side of the ring is open')
})

const ring = () => all.filter((s) => s.taxon === 'standingstone')[0]
const sunny = (l: ReturnType<typeof freshLiving>) => {
  for (let t = 0; t < 3 * DAY; t += 30) {
    l.t = t
    const p = plan('stone-sight', ring(), l)
    if (p.steps[0].scene) return p
  }
  throw new Error('no plan')
}

test('stone labels are blank plates until the stone calendar is earned', () => {
  const l = freshLiving(7)
  l.kit = ['stick', 'lens']
  const before = sunny(l)
  assert.equal(before.steps[0].scene!.params.named, 0)
  l.patterns.push('stone-calendar')
  const after = sunny(l)
  assert.equal(after.steps[0].scene!.params.named, 1)
})

test('a look-alike rock is not named by family before a decisive test', () => {
  const marble = all.find((s) => s.taxon === 'marble')!
  const l = freshLiving(7)
  l.t = 10 * DAY + 600
  const p = plan('rock-look', marble, l)
  assert.doesNotMatch(p.result.text, /metamorphic|mineral|igneous|sedimentary/i)
  assert.match(p.result.text, /^A rock with /)
  assert.equal(p.result.value, 0)
})

test('the lens never prints "Undefined rock" for an untested look-alike', () => {
  assert.equal(untestedRock(undefined), 'Unidentified rock')
  assert.equal(untestedRock(''), 'Unidentified rock')
  assert.equal(untestedRock('igneous'), 'Igneous rock')
})

test('the ready stamp runs after the reading is added and before a full log is trimmed', () => {
  const l = freshLiving(7)
  l.t = 10 * DAY + 600
  const s = all.find((x) => x.taxon === 'oak')!
  const p = plan('tree-girth', s, l)
  const old = Array.from({ length: 240 }, (_, i) => ({ n: 1000 + i, investigation: 'tree-girth', specimen: s.id, taxon: s.taxon, region: 'valley', t: 1, value: 1, unit: 'm', grade: 'exact' }) as Reading)
  l.readings = old
  l.next = 5000
  let seen = -1
  let lastNew = false
  record(l, p, 'exact', () => {
    seen = l.readings.length
    lastNew = l.readings[l.readings.length - 1].n === 5000
  })
  assert.equal(seen, 241, 'the log is still whole, with the new reading in it')
  assert.ok(lastNew)
  assert.equal(l.readings.length, 240, 'and then it is trimmed')
  void investigations
})

// ---------- almanac boundaries ----------
import { nextTime, skyAt } from '../src/living/almanac'

test('almanac: an event exactly at t is not "after" t, so a rest at exactly 06:00 or noon never skips a day by mistake', () => {
  for (const day of [3, 100, 200, 320]) {
    const noon = day * DAY + 720
    assert.equal(nextTime(noon - 1, 7, 'noon'), noon, 'one minute before noon gives noon')
    assert.equal(nextTime(noon, 7, 'noon'), noon + DAY, 'at noon gives the next noon, not the same one')
    assert.equal(nextTime(day * DAY, 7, 'midnight'), (day + 1) * DAY)
    assert.equal(nextTime(day * DAY - 1, 7, 'midnight'), day * DAY)
  }
})

test('almanac: sunrise rounds up and sunset rounds down, so the Sun is up on the minute it names', () => {
  for (const day of [5, 80, 172, 260, 355]) {
    let t = day * DAY
    const rise = nextTime(t, 7, 'sunrise')
    assert.ok(skyAt(rise, 7).sun.elevation >= -0.05, `day ${day}: the Sun is at the horizon or above at the named sunrise minute`)
    assert.ok(skyAt(rise - 1, 7).sun.elevation < skyAt(rise, 7).sun.elevation, 'and it was lower a minute before')
    assert.equal(nextTime(rise, 7, 'sunrise') > rise, true, 'the same sunrise is never named twice')
    assert.ok(nextTime(rise - 1, 7, 'sunrise') === rise, 'one minute before names it')
    t = rise
    const set = nextTime(t, 7, 'sunset')
    assert.ok(skyAt(set, 7).sun.elevation >= -0.05, `day ${day}: the Sun is still up at the named sunset minute`)
    assert.ok(skyAt(set + 1, 7).sun.elevation < skyAt(set, 7).sun.elevation)
    assert.ok(nextTime(set, 7, 'sunset') > set)
    assert.equal(nextTime(set - 1, 7, 'sunset'), set)
  }
})
