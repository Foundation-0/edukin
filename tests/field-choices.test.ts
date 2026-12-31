// What the child does must help: a good idea is never worse than watching, a kin goes where it is sent (by a safe way
// round), and the team can be met from any side. Rates are measured over seeds, on the valley's own events.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companion, type Id } from '../src/game'
import { arrive } from '../src/field/arrive'
import { FROST_TUNE, loneBare } from '../src/field/goals'
import { dangerAt } from '../src/field/mind'
import { answer, openPuzzle } from '../src/field/notice'
import { drainEvents, startEvent, step, type EventKind } from '../src/field/sim'
import { cellsWithin, dist } from '../src/field/surfaces'
import { FROST_SPOT } from '../src/field/places'
import { eventSpot } from '../src/field/valley'
import { PRESETS, playtestGame } from '../src/playtest'
import type { Command, FieldEvent, Moment, Point } from '../src/field/types'
import { blank, calmMoment, eventMoment, game, NIGHT } from './field-helpers'

const preset = (id: string) => structuredClone(PRESETS.find((p) => p.id === id)!)
/** A valley event at its own place: with the preset's team, or with a lone young Spriglet (a wild kin comes to help). */
function valley(kind: EventKind, lone: boolean, salt: number): { f: Moment; at: Point } {
  const g = playtestGame(preset(kind))
  if (lone) {
    g.team = [companion('pip')]
    g.lead = 'pip'
    g.reactions = []
  }
  const at = eventSpot(g, kind)
  return { f: startEvent(g, kind, at, { force: true, salt })!, at }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length

test('good thinking helps: right answers keep at least as much safe as only watching', () => {
  for (const kind of ['flood', 'fire'] as const)
    for (const lone of [true, false]) {
      const run = (answers: number) => {
        const scores: number[] = []
        for (let salt = 0; salt < 8; salt++) {
          const { f, at } = valley(kind, lone, salt)
          arrive(f, { x: at.x + 30, y: at.y + 30 })
          let n = 0,
            last = -9
          while (!f.over && f.time < 200) {
            if (n < answers && f.time - last > 8) {
              last = f.time
              const p = openPuzzle(f, f.player)
              if (p) {
                while (f.puzzle) answer(f, p.id, f.puzzle.right[f.puzzle.step].split(',')[0])
                n++
              }
            }
            step(f, 0.5)
            drainEvents(f)
          }
          scores.push(f.score)
        }
        return mean(scores)
      }
      const watched = run(0),
        thought = run(3)
      assert.ok(thought >= watched - 0.1, `${kind}${lone ? ' (lone Spriglet)' : ''}: watched ${watched.toFixed(2)}, thought ${thought.toFixed(2)}`)
      if (kind === 'flood') assert.ok(thought > watched && thought >= 0.5, `good ideas hold a flood better: watched ${watched.toFixed(2)}, thought ${thought.toFixed(2)}`)
    }
})

test('Together helps too: pressing it often is no worse than leaving the kin to it', () => {
  const run = (often: boolean) => {
    const scores: number[] = []
    for (let salt = 0; salt < 8; salt++) {
      const { f, at } = valley('fire', false, salt)
      arrive(f, { x: at.x + 30, y: at.y + 30 })
      let last = -9
      while (!f.over && f.time < 200) {
        const now = often && f.time - last > 5
        if (now) last = f.time
        step(f, 0.5, now ? [{ kind: 'focus' }] : [])
        drainEvents(f)
      }
      scores.push(f.score)
    }
    return mean(scores)
  }
  assert.ok(run(true) >= run(false) - 0.1)
})

test('a fire can be met from any side: the team arrives in the clear and goes round the flames', () => {
  let won = 0,
    all = 0
  for (const lone of [true, false])
    for (let d = 0; d < 8; d++)
      for (let salt = 0; salt < 3; salt++) {
        const { f, at } = valley('fire', lone, salt)
        const hero = { x: at.x + Math.sin((d * Math.PI) / 4) * 95, y: at.y - Math.cos((d * Math.PI) / 4) * 95 }
        arrive(f, hero)
        for (const u of f.units) assert.ok(!dangerAt(f, u.pos), `${u.key} starts in the clear, side ${d}`)
        while (!f.over && f.time < 200) step(f, 0.5)
        all++
        if (f.over === 'won') won++
      }
  assert.ok(won / all >= 0.85, `${won} of ${all}`)
})

const run = (f: Moment, seconds: number, first: Command[] = []): FieldEvent[] => {
  const out: FieldEvent[] = []
  for (let t = 0; t < seconds; t += 0.1) {
    step(f, 0.1, t === 0 ? first : [])
    out.push(...drainEvents(f))
  }
  return out
}

test('a picked kin goes where it is sent and does the move that helps there', () => {
  const f = eventMoment(['stone', 'dew'], 'fire')
  blank(f)
  const spot = { x: f.centre.x + 60, y: f.centre.y + 40 }
  const ev = run(f, 6, [{ kind: 'pick', ids: ['dew'] }, { kind: 'send', to: spot }])
  assert.ok(ev.some((e) => e.kind === 'sent' && e.who === 'dew' && e.ok))
  const m = ev.find((e) => e.kind === 'move' && e.by === 'dew')
  assert.ok(m && m.kind === 'move' && dist(m.to, spot) < 1, 'it landed on the spot')
  assert.ok(cellsWithin(f.grid, spot, 16).some((i) => f.grid.ground[i] === 'wet' || f.grid.ground[i] === 'mud' || f.grid.ground[i] === 'puddle'), 'the ground there is wet now')
  assert.ok(!ev.some((e) => e.kind === 'sent' && e.who === 'stone'), 'only the picked one was sent')
  assert.deepEqual(f.picked, [])
})

test('with nobody picked nobody is sent, and no kin is sent into the flames', () => {
  const f = eventMoment(['dew', 'stone'], 'fire')
  blank(f)
  assert.ok(!run(f, 0.2, [{ kind: 'send', to: { ...f.centre } }]).some((e) => e.kind === 'sent'))
  const spot = { x: f.centre.x + 80, y: f.centre.y }
  for (const i of cellsWithin(f.grid, spot, 130)) if (dist(f.units[0].pos, spot) > 10) f.grid.ground[i] = 'fire'
  const before = { ...f.units[0].plan }
  const ev = run(f, 0.05, [{ kind: 'pick', ids: ['dew'] }, { kind: 'send', to: spot }])
  const s = ev.find((e) => e.kind === 'sent')
  assert.ok(s && s.kind === 'sent' && !s.ok, 'it says it cannot get there')
  assert.notEqual(f.units[0].plan.who, 'sent')
  void before
})

test('sent near the wild kin, a kin does what the wild kin needs', () => {
  const f = calmMoment(['dew', 'pip'], 'ember')
  const w = f.units.find((u) => u.side === 'wild')!
  const ev = run(f, 6, [{ kind: 'pick', ids: ['dew'] }, { kind: 'send', to: { x: w.pos.x + 20, y: w.pos.y + 10 } }])
  assert.ok(ev.some((e) => e.kind === 'calm' && !!e.why), 'the need was met')
})

test('a frost night leaves one cutting for the child: bare it freezes, and coming near saves it', () => {
  const play = (near: boolean) => {
    const f = eventMoment(['dew', 'pip'], 'frost', { sky: { air: -4, night: true, cover: 0.1, windSpeed: 1 } }, NIGHT)
    blank(f, { air: -4, night: true, sunElevation: -30, sunny: false })
    arrive(f, { ...f.centre })
    assert.ok(f.goal.kind === 'frost')
    const left = f.goal.seedlings.filter((s) => s.wait)
    assert.equal(left.length, 1)
    assert.ok(f.goal.seedlings.every((s) => dist(s.at, f.player) <= dist(left[0].at, f.player)), 'it is the farthest one')
    while (!f.over) {
      if (near && f.time > 10) f.player = { x: left[0].at.x, y: left[0].at.y + FROST_TUNE.near - 4 }
      step(f, 0.5)
    }
    return { f, left: left[0], alive: f.goal.seedlings.filter((s) => !s.lost).length }
  }
  const away = play(false)
  assert.equal(away.alive, 3)
  assert.ok(away.left.lost, 'the bare one froze beside the covered ones')
  assert.equal(play(true).alive, 4)
  // Another way to see to it: send a kin.
  const f = eventMoment(['pip'], 'frost', { sky: { air: -4, night: true, cover: 0.1, windSpeed: 1 } }, NIGHT)
  assert.ok(f.goal.kind === 'frost')
  const s = f.goal.seedlings.find((x) => x.wait)!
  step(f, 0.05, [{ kind: 'pick', ids: ['pip'] }, { kind: 'send', to: { ...s.at } }])
  assert.equal(s.wait, undefined)
})

test('the newest call is the one a kin follows, even when it comes in the middle of a move', () => {
  const { f } = valley('fire', false, 1)
  // Watch until a kin is in the middle of a move, then call it over and, before the move lands, gather everyone.
  for (let n = 0; n < 600 && !f.units.some((u) => u.casting !== null); n++) step(f, 0.05, [])
  const busy = f.units.find((u) => u.casting !== null)
  assert.ok(busy, 'a kin starts a move by itself')
  const cast = busy.casting
  step(f, 0.05, [{ kind: 'come', to: { x: busy.pos.x + 60, y: busy.pos.y } }])
  step(f, 0.05, [{ kind: 'focus' }])
  assert.equal(busy.plan.kind, 'focus')
  assert.ok(busy.casting === cast || busy.casting === null, 'the move it had begun is not cut short')
})

// Three real nights with a frost at Reed Pond (seed 7). The last is only just cold enough, so the kin start later.
const FROST_NIGHTS = [15960, 37560, 75000]
const frostNight = (team: Id[], t: number, mastery: number) => {
  const by = { x: FROST_SPOT.x - 60, y: FROST_SPOT.y - 60 }
  const f = startEvent(game(team, t, by, mastery), 'frost', FROST_SPOT)
  assert.ok(f && f.goal.kind === 'frost', team.join())
  arrive(f, by)
  return f
}

test('warming helps no cutting without a rock beside it: a Cindrift that knows it still gets a wild helper, and can win', () => {
  for (const t of FROST_NIGHTS)
    for (const team of [['ember'], ['ember', 'volt'], ['ember', 'luna', 'stone']] as Id[][])
      for (const mastery of [0, 1, 2, 3]) {
        const f = frostNight(team, t, mastery)
        assert.equal(f.guest, 'dew', `${team} at mastery ${mastery}`)
        while (!f.over) step(f, 0.5)
        assert.ok(f.goal.kind === 'frost' && f.goal.seedlings.filter((s) => !s.lost).length >= 2, `${team} at mastery ${mastery} on night ${t}: ${f.score}`)
      }
})

test('"one plant is still bare" is only said when one is: the others are covered or sprayed first', () => {
  let said = 0,
    waited = 0
  for (const t of FROST_NIGHTS)
    for (const team of [['dew'], ['pip'], ['volt'], ['ember'], ['stone', 'luna'], ['dew', 'pip']] as Id[][])
      for (const mastery of [0, 3]) {
        const f = frostNight(team, t, mastery)
        assert.ok(f.goal.kind === 'frost')
        while (!f.over) {
          step(f, 0.5)
          const bare = f.goal.seedlings.filter((s) => !s.lost && s.cover <= 0 && s.spray <= 0)
          const one = loneBare(f)
          if (one) assert.ok(bare.length === 1 && bare[0] === one && one.wait, `${bare.length} bare`)
          if (f.time < 9) continue
          if (!one && bare.length > 1) waited++
          if (one) {
            said++
            break
          }
        }
      }
  assert.ok(said >= 30, 'and it does come: in ' + said + ' of 36 nights')
  assert.ok(waited > 0, 'some teams are slower than nine seconds')
})
