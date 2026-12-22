import assert from 'node:assert/strict'
import { test } from 'node:test'
import { awaitingEvolution, join, newGame, type Game } from '../src/game'
import { freshLiving } from '../src/living/state'
import { freshPlay } from '../src/play/save'
import { river, riverWidth } from '../src/land'
import { hash } from '../src/field/paint'
import { CHANCE, FIRST_AFTER, WAIT, brew, brewFirst, eventSpot, lasts, order, passLine, resetValleyClock, rise, tickValley } from '../src/field/valley'
import { eventPossible, weatherReason } from '../src/field/sim'
import { KINDS, type EventKind } from '../src/field/places'
import { kinCall } from '../src/curiosity/calls'
import { noteOvernight } from '../src/play/grown'
import { EVENT_PATIENCE, GREW, HINTS, nextQuestion, noteSeeds, noteShy, SHY_ASKS, pillShown, resetTrailClock, riverDownwind, QUIET_START_MS, SEED_QUIET_MS, EVENT_QUESTION } from '../src/curiosity/trail'
import { DEFAULT_T, surroundingsAt } from '../src/clash/surroundings'
import type { Point } from '../src/field/types'
import { skyAt } from '../src/living/almanac'
import { specimensOf } from '../src/living/specimens'
import type { Sighting } from '../src/patterns/sightings'

// ---- the hash ----------------------------------------------------------------------------------------------------

test('hash is a fair number in 0 to 1: mean near half, never negative, a fifth under 0.2', () => {
  let sum = 0,
    low = 0,
    min = 1,
    max = 0
  const N = 100000
  for (let i = 0; i < N; i++) {
    const x = hash(i * 7 - 50000, (i * 31) % 977)
    if (x < min) min = x
    if (x > max) max = x
    sum += x
    if (x < 0.2) low++
  }
  assert.ok(min >= 0 && max < 1, `in [0,1): ${min} .. ${max}`)
  assert.ok(Math.abs(sum / N - 0.5) < 0.01, 'mean ' + sum / N)
  assert.ok(Math.abs(low / N - 0.2) < 0.01, 'P(x<0.2) ' + low / N)
})

// ---- valley events -----------------------------------------------------------------------------------------------

const hero: Point = { x: 0, y: 0 }
/**
 * A game whose first kin joined at `join` (game minute) in the living world of `seed`, `t` minutes in. Two more kin
 * with no join stamp ride along so the team can help with every kind of event (an event nobody can help with never
 * starts), while the join time still comes from the first kin alone.
 */
function fixture(seed: number, joinAt: number, t: number): Game {
  const g = newGame(hero)
  g.living = freshLiving(seed)
  g.living.t = t
  join(g, 'pip', joinAt)
  g.curiosity!.emerged.pip = joinAt
  join(g, 'dew', joinAt)
  join(g, 'stone', joinAt)
  delete g.curiosity!.emerged.dew
  delete g.curiosity!.emerged.stone
  return g
}
const eligible = (g: Game): EventKind[] => KINDS.filter((k) => !eventPossible(g, k, (rise(g, k, hero, 0) as { at: Point }).at))

test('the dice are the stated chance: of the hours the weather allows exactly one kind, about CHANCE of them brew', () => {
  let hours = 0,
    brewed = 0
  for (let seed = 1; seed <= 150; seed++)
    for (let day = 0; day < 6; day++)
      for (let h = 0; h < 24; h++) {
        const t = (100 + day * 11) * 1440 + h * 60
        const g = fixture(seed, 0, t)
        if (eligible(g).length !== 1) continue
        hours++
        if (brew(g, hero, t)) brewed++
      }
  assert.ok(hours > 300, 'enough hours to measure: ' + hours)
  const rate = brewed / hours
  console.log(`brew rate over ${hours} one-kind hours: ${rate.toFixed(3)} (CHANCE ${CHANCE})`)
  assert.ok(Math.abs(rate - CHANCE) < 0.05, 'rate ' + rate)
})

test('the order the kinds are looked at turns each hour, so fire does not always win', () => {
  const first = [0, 1, 2, 3, 4, 5].map((h) => KINDS[order(h * 60)[0]])
  assert.deepEqual(new Set(first), new Set(KINDS), 'every kind leads in turn: ' + first)
  for (let h = 0; h < 30; h++) assert.deepEqual([...order(h * 60)].sort(), [0, 1, 2], 'every kind is still looked at')
  assert.deepEqual(order(0), order(59), 'the order holds within an hour')
})

test('the guaranteed first event: after the join delay it rises only what the weather allows, and never from nothing', () => {
  let landed = 0,
    runs = 0,
    waiting = 0
  for (let seed = 1; seed <= 120; seed++)
    for (const startHour of [2, 7, 12, 17, 22]) {
      const day = 90 + (seed % 40)
      const joinAt = day * 1440 + startHour * 60
      const g = fixture(seed, joinAt, joinAt)
      resetValleyClock()
      const heard: string[] = []
      tickValley(g, hero, (l) => heard.push(l))
      runs++
      let risen: { kind: EventKind; hour: number } | null = null
      for (let h = 1; h <= 3 && !risen; h++) {
        g.living!.t = joinAt + h * 60
        // Hours before the delay never use the guarantee.
        const before = g.valley?.brewing
        tickValley(g, hero, (l) => heard.push(l))
        const b = g.valley!.brewing
        if (b && !before) {
          assert.ok(h * 60 >= FIRST_AFTER || (g.valley!.day ?? -1) >= 0, 'only a dice event can rise before the delay')
          assert.equal(eventPossible(g, b.kind, b.at), null, `the real weather allows a ${b.kind} at hour ${h}`)
          risen = { kind: b.kind, hour: h }
        }
      }
      if (risen) landed++
      else {
        waiting++
        assert.equal(g.valley!.day, -1, 'nothing risen, nothing marked')
      }
    }
  console.log(`first event within 3 game hours of the join: ${landed}/${runs} (${((100 * landed) / runs).toFixed(1)}%); ${waiting} runs had no allowed weather in the window`)
  assert.ok(landed > 0, 'it does land when the weather allows')
})

test('brewFirst rises nothing the rules reject, and keeps looking each hour when nothing is allowed', () => {
  let none = 0,
    some = 0
  for (let seed = 1; seed <= 80; seed++)
    for (let h = 0; h < 48; h++) {
      const t = 120 * 1440 + h * 60,
        g = fixture(seed, 0, t)
      const b = brewFirst(g, hero, t)
      if (b) {
        some++
        assert.equal(eventPossible(g, b.kind, b.at), null)
      } else {
        none++
        assert.ok(eligible(g).every((k) => !lasts(g, k, eventSpot(g, k))), 'it only holds back when no kind is allowed for the next two hours')
      }
    }
  assert.ok(none > 0 && some > 0, `both happen: ${some} rose, ${none} held back`)
})

test('a join under two hours ago never uses the guarantee: brewFirst is not called, only the dice decide', () => {
  let risenByGuarantee = 0
  for (let seed = 1; seed <= 60; seed++) {
    const joinAt = (90 + (seed % 40)) * 1440 + 600
    const g = fixture(seed, joinAt, joinAt + 30)
    resetValleyClock()
    tickValley(g, hero, () => {})
    g.living!.t = joinAt + 60 // one game hour after the join: under FIRST_AFTER
    tickValley(g, hero, () => {})
    const b = g.valley!.brewing
    // Whatever rose must be what the dice give for this hour.
    const dice = brew(fixture(seed, joinAt, joinAt + 60), hero, joinAt + 60)
    if (b) risenByGuarantee += dice && dice.kind === b.kind ? 0 : 1
    else assert.equal(dice, null, 'the dice would have raised one')
  }
  assert.equal(risenByGuarantee, 0)
})

test('the guarantee waits for the kin: no join, no event; a join under two hours ago uses only the dice; the save needs no new field', () => {
  const t = 150 * 1440 + 600
  const g = newGame(hero)
  g.living = freshLiving(3)
  g.living.t = t
  resetValleyClock()
  tickValley(g, hero, () => {})
  g.living.t = t + 60
  tickValley(g, hero, () => {})
  assert.equal(g.valley!.brewing, null, 'nobody has joined')
  assert.deepEqual(Object.keys(g.valley!).sort(), ['brewing', 'day'])
})

test('what an event says when it passes matches the weather: no rain line without rain, no fog as rain, no warming that did not happen', () => {
  const spot = (g: Game, kind: EventKind) => rise(g, kind, hero, 0)
  let fireRain = 0,
    fireFog = 0,
    flood = 0,
    frost = 0
  for (let seed = 1; seed <= 200; seed++)
    for (let h = 0; h < 24; h += 3) {
      const t = (60 + (seed % 200)) * 1440 + h * 60
      const g = fixture(seed, 0, t)
      const s = (k: EventKind) => surroundingsAt(spot(g, k).at, t, seed)
      const fire = spot(g, 'fire'),
        fs = s('fire').sky
      const line = passLine(g, fire)
      if (/rain put the heath fire out/i.test(line)) {
        fireRain++
        assert.ok(fs.rain > 0, 'rain line needs rain: ' + JSON.stringify({ rain: fs.rain, fog: fs.fog }))
      }
      if (fs.fog && fs.rain <= 0) {
        fireFog++
        assert.ok(!/rain put/i.test(line), 'fog is not rain: ' + line)
      }
      const fl = spot(g, 'flood')
      const lf = passLine(g, fl)
      if (/river went down/.test(lf)) {
        flood++
        assert.ok(s('flood').water.riverFactor <= 1.1 && s('flood').sky.rain <= 0)
      }
      const fr = spot(g, 'frost')
      const lr = passLine(g, fr)
      if (/night air warmed up a little/.test(lr)) {
        frost++
        assert.ok(s('frost').sky.night && s('frost').sky.cover < 0.5)
        assert.ok(eventPossible(g, 'frost', fr.at) !== null, 'warmed means the frost is no longer allowed')
      }
      for (const l of [line, lf, lr]) assert.ok(l.length < 80, l)
    }
  console.log(`passLine cases seen: rain ${fireRain}, fog ${fireFog}, river down ${flood}, warmed ${frost}`)
})

// ---- the trail ---------------------------------------------------------------------------------------------------

function game(): Game {
  const g = fixture(7, 0, 100 * 1440 + 480)
  g.team = []
  g.curiosity!.emerged = {}
  g.play = freshPlay()
  return g
}

test('trail step 1: before any kin it asks about the shy one and points at where it hides, only if it has a den', () => {
  const g = game()
  assert.equal(nextQuestion(g, hero).step, 'shy')
  assert.equal(nextQuestion(g, hero).target, undefined)
  g.play!.den = { x: 40, y: 20 }
  const q = nextQuestion(g, hero)
  assert.match(q.text, /shy one/)
  assert.deepEqual(q.target, { x: 40, y: 20 })
})

test('trail step 2: after the join it asks where the wind seeds go, pointing at the river downwind', () => {
  const g = game()
  join(g, 'pip', 10)
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'water')
  assert.match(q.text, /wind seeds/)
  const at = q.target!
  assert.ok(Math.abs(at.x - river(at.y)) <= riverWidth(at.y), 'it is on the river')
  assert.deepEqual(riverDownwind(g, hero), at)
  // Downwind means the way the wind blows: from the hero, the target lies along it.
  const sky = surroundingsAt(hero, g.living!.t, g.living!.seed).sky
  const to = ((sky.windFrom + 180) * Math.PI) / 180
  const d = { x: at.x - hero.x, y: at.y - hero.y }
  if (Math.hypot(d.x, d.y) > 20) assert.ok(d.x * Math.sin(to) - d.y * Math.cos(to) > 0 || Math.abs(at.y - hero.y) < 1, 'target is on the downwind side or the nearest bank')
})

// It used to wait here with "What will the sky do next?" and nothing to do. The next kin still hiding is asked about
// instead, and an event that rises still comes first. The wait is only for a game where all six have come out.
test('trail step 3: once first-water is seen, it leads to the next kin while the sky makes up its mind; a brewing event asks about itself', () => {
  const g = game()
  join(g, 'pip', g.living!.t)
  g.play!.firsts['first-water'] = 5
  const q = nextQuestion(g, hero)
  const call = kinCall(g)!
  assert.equal(q.step, 'kin')
  assert.deepEqual([q.text, q.hint, q.target], [call.text, call.hint, call.target])
  const all = game()
  for (const id of ['pip', 'dew', 'stone', 'ember', 'volt', 'luna'] as const) join(all, id, all.living!.t)
  all.play!.firsts['first-water'] = 5
  assert.equal(nextQuestion(all, hero).step, 'event-wait')
  assert.equal(nextQuestion(all, hero).target, undefined, 'nothing real to point at')
  for (const kind of KINDS) {
    g.valley = { day: 100, brewing: rise(g, kind, hero, g.living!.t) }
    const e = nextQuestion(g, hero)
    assert.equal(e.step, 'event')
    assert.equal(e.text, EVENT_QUESTION[kind])
    assert.deepEqual(e.target, g.valley.brewing!.at)
  }
})

/** Two different things that show one pattern in two places: seeds on the wind, and mist that drifts. */
const PUFF: Sighting = { pattern: 'wind-carries', field: 'plants', source: 'first:first-puff', place: 'Meadow', t: 10 }
const DRIFT: Sighting = { pattern: 'wind-carries', field: 'air', source: 'reaction:drift', place: 'Willow Banks', t: 200 }

test('with only seeds seen on the wind, the trail asks about other light things and points at the nearest tree', () => {
  const g = game()
  join(g, 'pip', 10)
  g.play!.firsts['first-water'] = 5
  g.valley = { day: 100, brewing: null }
  g.sightings = [PUFF]
  g.living!.t = DEFAULT_T
  g.curiosity!.emerged.pip = DEFAULT_T - 5000
  const summer = skyAt(DEFAULT_T, g.living!.seed).dayOfYear
  assert.ok(summer > 100 && summer < 300, 'the trees are in leaf')
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'leaves')
  const trees = specimensOf('valley').filter((s) => s.kind === 'tree')
  const far = (p: Point) => Math.hypot(p.x - hero.x, p.y - hero.y)
  assert.ok(trees.some((s) => s.x === q.target!.x && s.y === q.target!.y), 'a real tree')
  assert.equal(far(q.target!), Math.min(...trees.map(far)))
  g.play!.firsts['first-shake'] = 300
  // Past the pictures there is always the next kin to look for now, so these go on to that and not to 'more'.
  assert.equal(nextQuestion(g, hero).step, 'kin', 'once a tree is shaken it asks no more')
  delete g.play!.firsts['first-shake']
  g.living!.t += 200 * 1440
  assert.equal(nextQuestion(g, hero).step, 'kin', 'bare trees drop nothing, so it does not send anyone there')
})

test('trail step 4: after the first event, a page to link is a question that opens the book; linking moves on', () => {
  const g = game()
  join(g, 'pip', 10)
  g.play!.firsts['first-water'] = 5
  g.valley = { day: 100, brewing: null }
  // With nothing to compare it asks about the next kin (it used to ask 'What else is out there?').
  assert.equal(nextQuestion(g, hero).step, 'kin', 'nothing to link yet, so nothing to ask')
  // One sketch alone has nothing to be the same as, so it is no longer enough: the step needs a pair to compare.
  g.sightings = [DRIFT]
  assert.notEqual(nextQuestion(g, hero).step, 'pattern', 'one sketch is not a pair')
  g.sightings = [PUFF, DRIFT]
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'pattern')
  assert.equal(q.opens, 'book')
  assert.match(q.text, /seen this before/)
  ;(g as { linked?: string[] }).linked = ['wind-carries']
  assert.equal(nextQuestion(g, hero).step, 'kin')
})

test('a lone Spriglet gets a wild helper for events; on a calm spell the trail still moves on after a few hours of waiting', () => {
  const g = game()
  const t = g.living!.t
  join(g, 'pip', t)
  g.play!.firsts['first-water'] = 5
  g.sightings = [PUFF, DRIFT]
  assert.equal(nextQuestion(g, hero).step, 'kin', 'just joined: the pictures wait for the first event, and the next kin is there meanwhile')
  // Only the weather holds an event back now: a lone Spriglet knows no move for fire or flood, and a wild kin of the
  // place comes to help, so every kind the weather allows is possible.
  for (const kind of KINDS) {
    const at = eventSpot(g, kind)
    if (!weatherReason(g, kind, at)) assert.equal(eventPossible(g, kind, at), null, kind)
  }
  g.living!.t = t + EVENT_PATIENCE + 1
  assert.equal(nextQuestion(g, hero).step, 'pattern', 'waited long enough, a pattern to link is next')
  g.sightings = []
  assert.equal(nextQuestion(g, hero).step, 'kin', 'with nothing to link it moves on rather than wait for ever')
})

test('trail step 5: a kin that is ready to change comes first and points at the companion', () => {
  const g = game()
  const m = join(g, 'pip', 10)
  g.play!.firsts['first-water'] = 5
  m.mastery = 3
  g.living!.patterns = [g.living!.patterns[0] ?? ('wind-carries' as never)]
  m.evolved = true
  g.evolutionsSeen = []
  assert.ok(awaitingEvolution(g), 'fixture is waiting')
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'evolve')
  assert.match(q.text, /glowing/)
  assert.equal(q.opens, 'kin')
  assert.deepEqual(q.target, hero)
})

test('once the shy kin has left the grass and come over, the question is what it asks for, and points at the kin', () => {
  const g = game()
  g.play!.den = { x: -200, y: 80 }
  assert.deepEqual([nextQuestion(g, hero).text, nextQuestion(g, hero).target], ['What does the shy one in the grass want?', { x: -200, y: 80 }])
  noteShy({ x: 30, y: 4 })
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'shy')
  assert.equal(q.text, SHY_ASKS)
  assert.doesNotMatch(q.text, /grass/)
  assert.deepEqual(q.target, { x: 30, y: 4 }, 'where it is, not its empty den')
  noteShy(undefined)
  assert.match(nextQuestion(g, hero).text, /in the grass/)
})

test('a plant that grew in the night is asked about until the child has been to see it', () => {
  const g = game()
  join(g, 'pip', 10)
  g.play!.firsts['first-water'] = 5
  noteOvernight({ at: { x: 90, y: 12 }, stage: 3 })
  const q = nextQuestion(g, hero)
  assert.equal(q.step, 'grown')
  assert.equal(q.text, GREW[3])
  assert.deepEqual(q.target, { x: 90, y: 12 })
  noteOvernight(undefined)
  assert.notEqual(nextQuestion(g, hero).step, 'grown')
})

test('every question is short plain words, never a move to learn, and every hint is one short line', () => {
  const texts = [...Object.values(EVENT_QUESTION), ...Object.values(GREW), 'What does the shy one in the grass want?', SHY_ASKS, 'Where do the wind seeds go?', 'Where have you seen this before?', 'Does everything light go where the wind goes?', 'Your kin is glowing. What happens if you tap it?', 'What will the sky do next?', 'What else is out there?']
  for (const t of texts) {
    assert.ok(t.length <= 50 && !/—/.test(t) && !/Learn a new move/i.test(t), t)
    assert.ok(/\?$/.test(t.split('. ').pop()!), 'a question: ' + t)
  }
  for (const h of Object.values(HINTS)) assert.ok(h.length <= 70 && !/—/.test(h), h)
})

test('the pill: before the first kin it waits 60 s and stays away while seeds are being sent; after the join it always shows', () => {
  const g = game()
  resetTrailClock()
  const t0 = performance.now()
  assert.equal(pillShown(g, t0 + 1000), false, 'quiet at the start')
  assert.equal(pillShown(g, t0 + QUIET_START_MS + SEED_QUIET_MS + 5000), true, 'shown later')
  noteSeeds(g, t0 + 70000)
  g.play!.blown['w:1:1'] = 5
  noteSeeds(g, t0 + 80000)
  assert.equal(pillShown(g, t0 + 90000), false, 'a seed was sent ten seconds ago')
  assert.equal(pillShown(g, t0 + 101000), true, 'twenty seconds later')
  join(g, 'pip', 1)
  assert.equal(pillShown(g, t0 + 1), true)
})
