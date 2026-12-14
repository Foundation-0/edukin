import { skyRoute } from '../src/sky/learning'
import assert from 'node:assert/strict'
import test from 'node:test'
import { courseVelocity } from '../src/sky/flight'
import { act, preview, startDuel } from '../src/sky/encounter'
import { freshSky, restoreSky, type Sky } from '../src/sky/state'
import {
  trailMove,
  active,
  berryCapacity,
  capture,
  encounter,
  fight,
  loadGame,
  newGame,
  rest,
  saveGame,
} from '../src/game'
import { oldStart } from './old-start'
import { guard, berryHealing, catchThreshold } from '../src/fieldwork'
import { restoreNotes } from '../src/notes-save'
import { deliver, loadStation } from '../src/contracts'
import { freshBeds } from '../src/bean-model'

test('wind changes travel time without changing the requested heading or airspeed', () => {
  for (const wind of [-12, -4, 0, 4, 12]) {
    assert.equal(courseVelocity(1, 0, 15, wind).x, 15 + wind)
    assert.equal(courseVelocity(-1, 0, 15, wind).x, wind - 15)
    assert.deepEqual(courseVelocity(0, 0, 15, wind), { x: 0, y: 0 })
    for (const air of [15, 20]) {
      for (let a = 0; a < 360; a++) {
        const x = Math.cos((a * Math.PI) / 180),
          y = Math.sin((a * Math.PI) / 180)
        const v = courseVelocity(x, y, air, wind)
        assert.ok(Math.abs(Math.hypot(v.x - wind, v.y) - air) < 1e-9)
        assert.ok(Math.abs(v.x * y - v.y * x) < 1e-9 && v.x * x + v.y * y > 0)
      }
    }
  }
})

function play(sky: Sky, i: number) {
  sky.port = i
  if (!sky.solved.includes(i)) sky.solved.push(i)
  assert.ok(startDuel(sky, i))
  assert.equal(act(sky, 'ring', 0).status, 'invalid')
  assert.equal(act(sky, 'special', 0).status, 'invalid')
  for (let turn = 0; turn < 12; turn++) {
    const state = preview(sky, 0)
    if (state.ringing) return act(sky, 'ring', 0)
    assert.equal(
      act(sky, state.moves.special.enabled ? 'special' : 'rush', 0, { stars: 3, dodged: true }).status,
      'turn',
    )
  }
  throw new Error('Duel did not end')
}
test('every island order reaches the beacon, with rematches for the final evolution', () => {
  for (const route of [
    [0, 1, 2],
    [1, 0, 2],
    [1, 2, 0],
    [0, 2, 1],
    [2, 0, 1],
    [2, 1, 0],
  ]) {
    const sky = freshSky()
    sky.aboard = true
    for (const i of [...route, 3]) assert.equal(play(sky, i).status, 'won')
    assert.deepEqual(sky.crew, [...route, 3])
    assert.deepEqual(sky.evolved, route)
    assert.deepEqual(play(sky, 0), { status: 'won', first: false, evolved: 3 })
    assert.deepEqual(play(sky, 0), { status: 'won', first: false, evolved: null })
    assert.equal(sky.crew.length, 4)
    assert.equal(sky.evolved.length, 4)
  }
})
test('a defeat keeps the repair and the player can retry. Malformed sky data cannot erase a valley save', () => {
  const g = oldStart()
  const sky = (g.sky = freshSky())
  sky.aboard = true
  sky.port = 3
  sky.solved = [3]
  assert.ok(!startDuel(sky, 3))
  sky.solved = [0, 1, 2, 3]
  sky.crew = [0, 1, 2]
  assert.ok(startDuel(sky, 3))
  assert.equal(act(sky, 'rush', 0).status, 'turn')
  let saved = ''
  const storage = {
    setItem: (_: string, v: string) => {
      saved = v
    },
    getItem: () => saved,
  }
  assert.ok(saveGame(g, storage))
  assert.deepEqual(loadGame(storage)?.sky?.duel, sky.duel)
  assert.equal(act(sky, 'rush', 0).status, 'turn')
  assert.equal(act(sky, 'rush', 0).status, 'lost')
  assert.ok(startDuel(sky, 3))
  assert.equal(restoreSky(sky, true).duel, null)
  saved = JSON.stringify({ ...g, sky: { ...sky, crew: [1, 3, 3, 8], lead: 3, evolved: [3] } })
  const restored = loadGame(storage)!
  assert.deepEqual(restored.team, g.team)
  assert.deepEqual(restored.sky?.crew, [1])
  assert.deepEqual(restored.sky?.evolved, [])
  assert.equal(restored.sky?.duel, null)
  assert.equal(restored.sky?.lead, null)
})
test('the trail rewards stars and evasion, catches spare the target and sky crew help once', () => {
  const g = oldStart()
  g.sky = { ...freshSky(), solved: [0, 1], crew: [0, 1] }
  encounter(g, 'ember')
  const full = active(g).hp
  fight(g, 0, { stars: 3, dodged: true })
  assert.equal(g.battle?.foe.hp, 18)
  assert.equal(active(g).hp, full)
  fight(g, 0, { stars: 0, dodged: true })
  assert.equal(active(g).hp, full - 11)
  fight(g, 0, { stars: 3, dodged: true })
  assert.equal(g.battle?.foe.hp, 1)
  capture(g, () => 0)
  assert.equal(active(g).hp, full - 7)
})
test('contracts require practice, then the correct work, and grant each perk once', () => {
  const g = oldStart()
  const s = loadStation()
  s.light = 3
  s.extra[1] = true
  assert.ok(!deliver(g, 'grower', s))
  g.beds = { ...freshBeds(), fairTest: true }
  g.team[0].mastery = 1
  g.team.push({ ...g.team[0], id: 'volt', level: 6 }, { ...g.team[0], id: 'dew', level: 4, hp: 30 })
  g.sky = { ...freshSky(), solved: [0, 1, 2, 3], crew: [0, 1, 2] }
  s.lamps = [true, false, true, false, true]
  assert.ok(!deliver(g, 'beacon', s))
  assert.ok(deliver(g, 'grower', s))
  assert.ok(!deliver(g, 'grower', s))
  rest(g)
  assert.equal(berryCapacity(g), 4)
  assert.equal(g.bag.berries, 4)
  assert.ok(!deliver(g, 'water', s))
  s.tanks = [5, 3, 2]
  assert.ok(deliver(g, 'water', s))
  assert.equal(berryHealing(g), 24)
  s.scoops = 5
  s.turns = 3
  assert.ok(!deliver(g, 'mill', s))
  s.closed = true
  assert.ok(deliver(g, 'mill', s))
  assert.equal(guard(g), 10)
  assert.ok(deliver(g, 'beacon', s))
  assert.equal(catchThreshold(g), 50)
})
test('notebook keeps plain text, removes broken or duplicate entries and never grants a level', () => {
  const entry = { id: 'pip1', topic: 'Botany', idea: 'Light and growth', plan: '<test>', finding: '3' }
  assert.deepEqual(
    restoreNotes([entry, null, 3, { id: '?' }, entry, { ...entry, id: 'pip2', plan: 'x'.repeat(1201) }]),
    [entry],
  )
})

test('precision trails spare recruits but finish a rematch or an encounter with no orbs', () => {
  for (const mode of ['new', 'rematch', 'empty']) {
    const g = oldStart()
    active(g).mastery = 1
    encounter(g, 'ember')
    if (mode === 'rematch') g.team.push({ ...g.battle!.foe })
    if (mode === 'empty') g.bag.orbs = 0
    g.battle!.foe.hp = 1
    fight(g, trailMove(g), { stars: 2, dodged: true })
    if (mode === 'new') assert.equal(g.battle?.foe.hp, 1)
    else assert.equal(g.battle, null)
  }
})

test('both paths reach the foe and only the applied insight boosts the strike', () => {
  const hits = [false, true].map((insight) => {
    const g = oldStart()
    active(g).mastery = 1
    encounter(g, 'ember')
    fight(g, trailMove(g), { stars: 3, dodged: true, insight })
    return g.battle!.foe.hp
  })
  assert.deepEqual(hits, [15, 11])
  for (let i = 0; i < 4; i++)
    for (let round = 1; round < 13; round++) {
      const paths = skyRoute(i, round).paths
      assert.equal(paths.length, 2)
      assert.equal(paths.filter((p) => p.bonus).length, 1)
    }
})
