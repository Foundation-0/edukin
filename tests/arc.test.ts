// A new friend stays, a glad kin, a new morning, and a flag that shows the wind (docs/trail.md, "Friends and mornings").
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTail, EACH_BACK, FIRST_BACK, LOST } from '../src/play/tail'
import { AHEAD, NOTE, startCheer, stepCheer } from '../src/play/cheer'
import { AWAY_MS, beenAway, grewBetween, stageOf } from '../src/play/grown'
import { GROWS } from '../src/play/clocks'
import { restorePlay } from '../src/play/save'
import { cloth, flagSays, onWindFlag } from '../src/art/wind-flag'
import { AFTER_JOIN_MS, arrowShown, hushTrail, pillShown, resetTrailClock } from '../src/curiosity/trail'
import { join, newGame, howToMeet, species, type Id } from '../src/game'
import { freshCuriosity } from '../src/curiosity/state'
import { sharedBefore } from '../src/main-cards'
import { WonderWatch } from '../src/curiosity/worldlayer'

const free = () => true
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

test('friends follow in the hero\'s footsteps, in the order they joined, and stand apart', () => {
  const tail = createTail<string>(),
    hero = { x: 0, y: 0 },
    walked: { x: number; y: number }[] = []
  for (let i = 0; i < 900; i++) {
    // Round a corner: east, then south.
    if (i < 400) hero.x += 1
    else if (i < 700) hero.y += 1
    walked.push({ ...hero })
    tail.step(1 / 60, hero, ['a', 'b', 'c'], free)
  }
  assert.deepEqual(tail.line.map((f) => f.id), ['a', 'b', 'c'])
  tail.line.forEach((f, i) => {
    assert.ok(Math.min(...walked.map((p) => far(p, f))) < 8, f.id + ' stands where the hero walked')
    assert.ok(Math.abs(hero.y - f.y - (FIRST_BACK + EACH_BACK * i)) < 12, f.id + ' keeps its place: ' + (hero.y - f.y))
  })
})

test('a new friend starts where it came out and comes over by itself; one left far behind is simply there', () => {
  const tail = createTail<string>(),
    hero = { x: 0, y: 0 }
  tail.step(1 / 60, hero, ['a'], free)
  tail.start('b', { x: 150, y: 40 })
  tail.step(1 / 60, hero, ['a', 'b'], free)
  assert.ok(far(tail.line[1], { x: 150, y: 40 }) < 12, 'it has only just set off')
  for (let i = 0; i < 300; i++) tail.step(1 / 60, hero, ['a', 'b'], free)
  assert.ok(far(tail.line[1], hero) < FIRST_BACK + EACH_BACK + 5, 'and it is with the others soon')
  hero.x += LOST + 200
  tail.step(1 / 60, hero, ['a', 'b'], free)
  for (const f of tail.line) assert.ok(far(f, hero) < FIRST_BACK + EACH_BACK + 5)
  // A tap near a friend finds that one; a tap on the grass finds nobody.
  assert.equal(tail.at({ x: tail.line[0].x, y: tail.line[0].y - 12 }), 'a')
  assert.equal(tail.at({ x: hero.x, y: hero.y + 200 }), undefined)
})

test('where the way behind the hero is short the friends still stand apart', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'],
    // A ledge between a wall and the water; a bend in a path; a small yard.
    places = [
      (x: number, y: number) => Math.abs(x) < 50 && Math.abs(y) < 34,
      (x: number, y: number) => (Math.abs(y) < 10 && x > -40 && x < 12) || (Math.abs(x + 32) < 9 && y > -10 && y < 200),
      (x: number, y: number) => Math.hypot(x, y) < 56,
    ]
  places.forEach((open, n) => {
    const tail = createTail<string>()
    tail.step(1 / 60, { x: 0, y: 0 }, ids.slice(0, 3), open)
    tail.line.forEach((f, i) => {
      assert.ok(open(f.x, f.y), 'on open ground')
      for (const g of tail.line.slice(i + 1)) assert.ok(far(f, g) > 12, `place ${n}: ${f.id} and ${g.id} are ${far(f, g)} apart`)
    })
  })
  // With no room at all they are where the hero is, and nothing breaks.
  const shut = createTail<string>()
  shut.step(1 / 60, { x: 0, y: 0 }, ids, () => false)
  assert.equal(shut.line.length, 5)
})

test('a friend on its way knows how fast it goes and which way, and one that stands has no speed', () => {
  const tail = createTail<string>(),
    hero = { x: 0, y: 0 }
  tail.step(1 / 60, hero, ['a'], free)
  tail.start('a', { x: 150, y: 40 })
  const from = { ...tail.line[0] }
  tail.step(1 / 60, hero, ['a'], free)
  const on = tail.line[0]
  assert.ok(Math.hypot(on.vx, on.vy) > 40, 'it runs')
  assert.ok(Math.abs(from.x + on.vx / 60 - on.x) < 1e-9 && Math.abs(from.y + on.vy / 60 - on.y) < 1e-9, 'by just as much as its speed says')
  for (let i = 0; i < 300; i++) tail.step(1 / 60, hero, ['a'], free)
  assert.equal(tail.line[0].trotting, false)
  assert.deepEqual([tail.line[0].vx, tail.line[0].vy], [0, 0])
})

test('the join: a bounce on each of three notes, then once round the hero, and back where it began', () => {
  const hero = { x: 0, y: 0 },
    c = startCheer('join', { x: -30, y: 4 })
  let air = 0,
    was = 0,
    turned = 0,
    angle = Math.atan2(c.y, c.x)
  for (let i = 0; i < 600; i++) {
    const go = stepCheer(c, 1 / 60, hero, free)
    if (c.t < NOTE * 4) {
      if (c.hop > 6 && was <= 6) air++
      was = c.hop
    }
    const a = Math.atan2(c.y, c.x)
    turned += Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)))
    angle = a
    if (!go) break
  }
  assert.equal(air, 3)
  assert.ok(Math.abs(turned - Math.PI * 2) < 0.6, 'once round: ' + turned)
  assert.ok(far(c, { x: -30, y: 4 }) < 12, 'it ends at the side it came from')
  assert.ok(c.t < 2.4, 'and it is short')
  // By the water it does its bounces and leaves the run out.
  const d = startCheer('join', { x: -30, y: 4 })
  let steps = 0
  while (stepCheer(d, 1 / 60, hero, () => false) && steps < 600) steps++
  assert.deepEqual([d.x, d.y], [-30, 4])
})

test('a morning run heads for the plant, goes round a trunk, stays in sight, and ends when the child follows', () => {
  const hero = { x: 0, y: 0 },
    c = startCheer('morning', { x: 20, y: 5 }, { x: 400, y: 0 }),
    trunk = (x: number, y: number) => !(x > 44 && x < 52 && y > -6 && y < 12)
  for (let i = 0; i < 180; i++) stepCheer(c, 1 / 60, hero, trunk)
  assert.ok(c.x > 60, 'it got past the trunk: ' + c.x)
  assert.ok(far(c, hero) <= AHEAD + 3)
  assert.equal(c.waiting, true)
  assert.equal(c.face, -1, 'it looks back')
  assert.equal(stepCheer(c, 1 / 60, { x: c.x - 10, y: c.y }, trunk), false)
})

test('a night shows on the plants: only one that looks different is news, the nearest first, and not one already blown', () => {
  const hero = { x: 0, y: 0 },
    day = () => 134,
    t = 10000
  assert.deepEqual([10, GROWS.sprout, GROWS.rosette, GROWS.flower, GROWS.clock].map((age) => stageOf({ x: 0, y: 0, t: 0 }, age, 134)), [0, 1, 2, 3, 4])
  assert.equal(stageOf({ x: 0, y: 0, t: 0 }, GROWS.clock, 340), 2, 'in winter it stays in leaf')
  const near = { x: 50, y: 0, t: t - 100 },
    nearer = { x: 20, y: 0, t: t - 5000 }
  const found = grewBetween({ sown: [near, nearer], blown: {} }, t, t + 600, day, hero)
  assert.deepEqual(found, { at: { x: 50, y: 0 }, stage: 2 }, 'the nearer one was full grown already')
  assert.equal(grewBetween({ sown: [near], blown: { [`o:${near.t}:50:0`]: t } }, t, t + 600, day, hero), undefined)
  assert.equal(grewBetween({ sown: [{ ...near, x: 5000 }], blown: {} }, t, t + 600, day, hero), undefined, 'not across the whole valley')
})

test('coming back: only after real hours, never from an old save or a clock set back; the stamp is checked on load', () => {
  assert.equal(beenAway(undefined, 1e12), false)
  assert.equal(beenAway(1e12, 1e12 + AWAY_MS - 1), false)
  assert.equal(beenAway(1e12, 1e12 + AWAY_MS), true)
  assert.equal(beenAway(1e12, 1e12 - AWAY_MS * 3), false)
  assert.equal(restorePlay({ left: 1e12 }).left, 1e12)
  for (const left of ['soon', -4, NaN, null, {}]) assert.equal(restorePlay({ left }).left, undefined)
  assert.equal('left' in restorePlay({}), false)
})

test('after a join the pill waits for the kin\'s plate, and the arrow for the pill', () => {
  const g = newGame({ x: 0, y: 0 })
  join(g, 'pip', 1)
  resetTrailClock()
  assert.equal(pillShown(g, 5000), true)
  hushTrail(5000)
  assert.equal(pillShown(g, 5100), false)
  assert.equal(pillShown(g, 5000 + AFTER_JOIN_MS), true)
  assert.equal(arrowShown(g, 5000 + AFTER_JOIN_MS), false)
  assert.equal(arrowShown(g, 5000 + AFTER_JOIN_MS * 2), true)
  resetTrailClock()
})

test('a wonder seen with nobody to share it is news again once they come', () => {
  const w = new WonderWatch(),
    now = new Map([['rainbow' as const, 1]]),
    view = new Set(['rainbow' as const])
  assert.equal(w.update(now, view).length, 1)
  assert.equal(w.update(now, view).length, 0)
  w.forget()
  assert.equal(w.update(now, view).length, 1)
})

test('a wonder noted before the first friend came still counts as new; one seen together does not', () => {
  assert.equal(sharedBefore(undefined, 100), false)
  assert.equal(sharedBefore([20, 60], null), false, 'nobody has come yet')
  assert.equal(sharedBefore([20, 60], 100), false)
  assert.equal(sharedBefore([20, 60, 130], 100), true)
  assert.equal(sharedBefore([20], -Infinity), true, 'an old save with no join stamp is not told everything again')
})

test('a flag is only where its pole and its cloth are: beside them a tap is for whoever stands there', () => {
  const east = { windFrom: 270, windSpeed: 7 }
  assert.ok(onWindFlag(0, -10, east, 0, true), 'the pole')
  assert.ok(onWindFlag(10, -24, east, 0, true), 'the cloth')
  assert.ok(!onWindFlag(-10, -24, east, 0, true), 'the side it does not fly to')
  assert.ok(!onWindFlag(12, -6, east, 0, true), 'the air under the cloth')
  assert.ok(onWindFlag(-10, -24, { windFrom: 90, windSpeed: 7 }, 0, true), 'it flies the other way')
})

test('the flag flies the way the wind goes, and hangs in a calm, and its words say the same', () => {
  const tip = (windFrom: number, windSpeed: number) => cloth({ windFrom, windSpeed }, 0, true).at(-1)!
  assert.ok(tip(270, 6).dx > 12, 'a west wind blows it east')
  assert.ok(tip(90, 6).dx < -12)
  assert.ok(Math.abs(tip(180, 6).dx) < 1 && tip(180, 6).dy < 0, 'a south wind blows it north, up the screen')
  assert.ok(Math.abs(tip(270, 0.3).dx) < 3 && tip(270, 0.3).dy > 9, 'it hangs')
  assert.match(flagSays({ windFrom: 270, windSpeed: 5 }), /flies east/)
  assert.match(flagSays({ windFrom: 0, windSpeed: 2 }), /going south/)
  assert.match(flagSays({ windFrom: 0, windSpeed: 0.2 }), /hardly any wind/)
})

test('nobody hears the name of a kin they have not met from the way to meet it', () => {
  const g = newGame({ x: 0, y: 0 })
  g.curiosity = freshCuriosity()
  for (const id of Object.keys(species) as Id[]) assert.ok(!howToMeet(g, id).includes(species[id].name), id)
})
