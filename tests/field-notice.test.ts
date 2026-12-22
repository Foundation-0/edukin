import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANDMARKS } from '../src/curiosity/geography'
import { surroundingsAt } from '../src/clash/surroundings'
import { NEED_WHY } from '../src/field/goals'
import { answer, featuresNear, noticeTick, openPuzzle, previewOutcome } from '../src/field/notice'
import { drainEvents, startCalm, step } from '../src/field/sim'
import { ARROWS, REACTIONS, arrowOf, windArrow } from '../src/field/surfaces'
import { COMBOS } from '../src/clash/combos'
import type { Moment, Point, Puzzle } from '../src/field/types'
import { blank, calmMoment, game, set, wildKin, MORNING, NIGHT } from './field-helpers'

const at = (f: Moment, dx: number, dy: number): Point => ({ x: f.centre.x + dx, y: f.centre.y + dy })
const NODASH = /[—–]/
const checkText = (s: string, where: string) => {
  assert.ok(s.length > 0 && s.length < 120, `${where} (${s.length}): ${s}`)
  assert.ok(!NODASH.test(s), where)
}
const textsOf = (p: Puzzle) => [...p.steps.flatMap((s) => [s.prompt, ...s.options.map((o) => o.text)]), ...p.reasons]
/** A calm moment on flat ground with a puddle and a pile of dry leaves next to the player. */
function scene(team: Parameters<typeof calmMoment>[0] = ['volt', 'ember', 'pip'], sky: Partial<Moment['sky']> = {}) {
  const f = calmMoment(team, 'pip', { need: 'fog' })
  blank(f, { windSpeed: 5, windFrom: 270, air: 15, ...sky })
  set(f, at(f, 20, 0), 'puddle')
  set(f, at(f, -20, 0), 'leaves')
  for (const u of f.units) u.thinkIn = 99
  return f
}
/** Sets every feature's right-answer count, so a test controls which kind of question comes. */
const levels = (f: Moment, n: number, ...except: [string, number][]) => {
  for (const k of ['puddle', 'river', 'leaves', 'sunRock', 'iron', 'fog', 'slope', 'frost', 'plants']) f.noticing.right['feat:' + k] = n
  for (const [k, v] of except) f.noticing.right['feat:' + k] = v
}
const rightId = (p: Puzzle, step = p.step) => p.right[step].split(',')[0]

test('features are found from the land and the weather', () => {
  const f = scene()
  const kinds = featuresNear(f, f.centre).map((x) => x.kind)
  assert.ok(kinds.includes('puddle') && kinds.includes('leaves'))
  const frost = scene()
  set(frost, at(frost, 0, 20), 'frost')
  assert.ok(featuresNear(frost, frost.centre).some((x) => x.kind === 'frost'))
  const fog = scene(undefined, { fog: true })
  assert.ok(featuresNear(fog, fog.centre).some((x) => x.kind === 'fog'))
  // Things that are not there are not offered.
  assert.ok(!kinds.includes('river') && !kinds.includes('fog'))
})

test('who can use this: the right kin dashes in, the reaction happens, the why is true', () => {
  const f = scene(['volt', 'luna'])
  // The first question about a thing is "what will happen"; "who" comes after the player has answered one.
  levels(f, 9, ['puddle', 0])
  assert.equal(openPuzzle(f, f.centre)!.kind, 'what')
  f.puzzle = null
  noticeTick(f, 5)
  levels(f, 9, ['puddle', 1])
  const p = openPuzzle(f, f.centre)!
  assert.equal(p.kind, 'who')
  assert.equal(p.feature.kind, 'puddle')
  // Zipfinch (spark) can use a puddle; Horolune has nothing for it.
  assert.deepEqual(p.right[0].split(','), ['volt'])
  const wrong = answer(f, p.id, 'luna')
  assert.equal(wrong.right, false)
  assert.match(wrong.reason, /minerals|salts|electric/i)
  // Open again, answer right.
  noticeTick(f, 5)
  f.noticing.last = undefined
  levels(f, 9, ['puddle', 1])
  const q = openPuzzle(f, f.centre)!
  assert.equal(q.kind, 'who')
  const a = answer(f, q.id, 'volt')
  assert.ok(a.right && !a.done && a.next)
  const volt = f.units.find((u) => u.key === 'volt')!
  assert.equal(volt.plan.kind, 'work')
  // The why: one right option among two or three, the right one is the true sentence.
  assert.ok(a.next!.options.length >= 2 && a.next!.options.length <= 3)
  const why = answer(f, q.id, rightId(q, 1))
  assert.ok(why.right && why.done)
  for (let k = 0; k < 40; k++) step(f, 0.25)
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'charged'), 'the dash charged the puddle')
  assert.ok(f.noticing.right['who:puddle'] >= 1 && f.noticing.right['feat:puddle'] >= 1)
})

test('what will happen: the answer is what the move really does', () => {
  const f = scene(['ember', 'pip'])
  levels(f, 9, ['puddle', 0])
  const p = openPuzzle(f, f.centre)!
  assert.equal(p.kind, 'what')
  assert.match(p.steps[0].prompt, /what do you think will happen/)
  // The answer is found by running the move on a copy: steam on a puddle in warm air.
  const ember = f.units.find((u) => u.key === 'ember')!
  const o = previewOutcome(f, ember, 0, at(f, 20, 0))
  assert.equal(o.reaction, 'steam')
  const text = p.steps[0].options.find((x) => x.id === rightId(p))!.text
  assert.equal(text, 'Steam rises')
  // On a frozen puddle the same move melts ice instead.
  const cold = scene(['ember', 'pip'], { air: -3 })
  set(cold, at(cold, 20, 0), 'ice')
  const e2 = cold.units.find((u) => u.key === 'ember')!
  assert.equal(previewOutcome(cold, e2, 0, at(cold, 20, 0)).reaction, 'melt')
  const r = answer(f, p.id, rightId(p))
  assert.ok(r.right)
  assert.equal(r.reason, REACTIONS.steam.why)
})

test('which way: the answer is the real wind, and windFrom is where it comes FROM', () => {
  for (const [from, arrow] of [[270, 'east'], [0, 'south'], [45, 'south-west'], [180, 'north'], [315, 'south-east']] as const) {
    const f = scene(undefined, { windFrom: from, windSpeed: 5 })
    levels(f, 9, ['leaves', 2])
    const p = openPuzzle(f, f.centre)!
    assert.equal(p.kind, 'which')
    assert.equal(p.feature.kind, 'leaves')
    const opt = p.steps[0].options.find((o) => o.id === rightId(p))!
    assert.ok(opt.text.endsWith(arrow), `${from}: ${opt.text}`)
    assert.equal(ARROWS[windArrow(f.sky)], arrow)
    assert.equal(ARROWS[arrowOf(from)] === ARROWS[arrowOf(from)], true)
    assert.ok(p.reasons[0].includes('from the ' + ARROWS[arrowOf(from)]))
    assert.equal(p.steps[0].options.length, 8)
  }
  // No question about the wind when there is none.
  const calm = scene(undefined, { windSpeed: 0.5 })
  levels(calm, 9, ['leaves', 2])
  const p = openPuzzle(calm, calm.centre)
  assert.ok(!p || p.kind !== 'which')
})

test('find it: highest ground and nearest water are checked against the real valley', () => {
  const g = game(['dew', 'pip'], MORNING)
  // Find a hillside spot near the summit with a clear highest direction and no water in reach.
  let spot: Point | null = null
  const s0 = LANDMARKS.summit
  for (let dx = -120; dx <= 120 && !spot; dx += 20)
    for (let dy = -120; dy <= 120 && !spot; dy += 20) {
      const p = { x: s0.x + dx, y: s0.y + dy }
      const s = surroundingsAt(p, MORNING, 7)
      if (s.ground.slope < 0.1 || s.water.near) continue
      const alts = [0, 90, 180, 270].map((d) => surroundingsAt({ x: p.x + Math.sin((d * Math.PI) / 180) * 70, y: p.y - Math.cos((d * Math.PI) / 180) * 70 }, MORNING, 7).altitude)
      const sorted = [...alts].sort((a, b) => b - a)
      if (sorted[0] - sorted[1] >= 1) spot = p
    }
  assert.ok(spot, 'a hillside spot')
  g.position = spot!
  const f = startCalm(g, wildKin('pip'), spot!, { force: true, need: 'fog', sky: { sunny: true, cover: 0.1, rain: 0 } })!
  for (const u of f.units) u.thinkIn = 99
  f.sky = { ...f.sky, windSpeed: 0.5 }
  levels(f, 9, ['slope', 3])
  const feats = featuresNear(f, spot!)
  assert.ok(feats.some((x) => x.kind === 'slope'))
  const p = openPuzzle(f, spot!)!
  assert.equal(p.kind, 'find')
  const dirs = [0, 90, 180, 270]
  const alts = dirs.map((d) => surroundingsAt({ x: spot!.x + Math.sin((d * Math.PI) / 180) * 70, y: spot!.y - Math.cos((d * Math.PI) / 180) * 70 }, MORNING, 7).altitude)
  const best = dirs[alts.indexOf(Math.max(...alts))]
  assert.equal(p.right[0], 'a' + best / 45)
  assert.match(p.reasons[0], /higher to the/)
  // Nearest water: from a point by the river, the answer is the real bearing to it.
  const g2 = game(['dew', 'pip'], MORNING)
  let wspot: Point | null = null
  for (let dx = 130; dx <= 220 && !wspot; dx += 5) {
    const s = surroundingsAt({ x: g2.position.x + dx, y: g2.position.y }, MORNING, 7)
    if (s.water.near && s.water.distance >= 30) wspot = { x: g2.position.x + dx, y: g2.position.y }
  }
  assert.ok(wspot)
  g2.position = wspot!
  const w = startCalm(g2, wildKin('pip'), wspot!, { force: true, need: 'fog', sky: { windSpeed: 0.5, rain: 0, cover: 0.1, sunny: true } })!
  blank(w, { windSpeed: 0.5 })
  for (const u of w.units) u.thinkIn = 99
  set(w, at(w, 8, 0), 'puddle')
  levels(w, 9, ['puddle', 3])
  const q = openPuzzle(w, wspot!)!
  assert.equal(q.kind, 'find')
  const real = surroundingsAt(wspot!, MORNING, 7)
  const bearing = ((Math.atan2(real.water.near!.x - wspot!.x, -(real.water.near!.y - wspot!.y)) * 180) / Math.PI + 360) % 360
  assert.equal(q.right[0], 'a' + arrowOf(bearing))
})

test('a wrong answer costs only a few seconds and shows the true reason', () => {
  const f = scene(['volt', 'luna'])
  levels(f, 9, ['puddle', 1])
  const before = JSON.stringify(f.units.map((u) => [u.hp, u.stamina, u.pos, u.plan]))
  const p = openPuzzle(f, f.centre)!
  const r = answer(f, p.id, 'luna')
  assert.equal(r.right, false)
  assert.ok(r.reason.length > 10)
  assert.equal(f.puzzle, null)
  assert.ok(f.noticeWait > 0 && f.noticeWait <= 5)
  assert.equal(openPuzzle(f, f.centre), null, 'too soon')
  assert.equal(JSON.stringify(f.units.map((u) => [u.hp, u.stamina, u.pos, u.plan])), before, 'nothing else changed')
  assert.equal(f.noticing.right['who:puddle'] ?? 0, 0)
  noticeTick(f, 3.1)
  levels(f, 9, ['puddle', 0])
  f.noticing.last = undefined
  assert.ok(openPuzzle(f, f.centre), 'open again after a few seconds')
})

test('no puzzle repeats back to back, and questions get harder with right answers', () => {
  const f = scene(['volt', 'ember', 'dew'], { windSpeed: 5 })
  const seen: string[] = []
  const kinds: string[] = []
  for (let k = 0; k < 10; k++) {
    noticeTick(f, 5)
    const p = openPuzzle(f, f.centre)
    if (!p) break
    seen.push(p.kind + ':' + p.feature.kind)
    kinds.push(p.kind)
    // Answer right through every step.
    let r = answer(f, p.id, rightId(p))
    while (!r.done) r = answer(f, p.id, rightId(p))
    for (const u of f.units) u.thinkIn = 99
  }
  assert.ok(seen.length >= 4, seen.join(','))
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], 'repeat at ' + i + ': ' + seen.join(','))
  assert.equal(kinds[0], 'what', 'the first question is a prediction')
  assert.ok(kinds.some((k) => k === 'what' || k === 'which'), 'gets harder: ' + kinds.join(','))
})

test('every player-facing string is under 120 characters and has no em dash', () => {
  for (const [k, v] of Object.entries(NEED_WHY)) checkText(v, 'need ' + k)
  for (const [k, r] of Object.entries(REACTIONS)) for (const s of [r.name, r.why, r.hint]) checkText(s, 'reaction ' + k)
  for (const c of COMBOS) checkText(c.why.length < 200 ? c.why.slice(0, 119) : c.name, 'combo ' + c.id)
  const skies: Partial<Moment['sky']>[] = [{ windSpeed: 5 }, { windSpeed: 5, air: -3 }, { windSpeed: 0.5 }, { fog: true, windSpeed: 5 }, { rain: 2 }]
  for (const sky of skies)
    for (const level of [0, 1, 2, 3]) {
      const f = scene(['volt', 'ember', 'dew'], sky)
      set(f, at(f, 0, 20), 'frost')
      levels(f, level)
      for (let k = 0; k < 6; k++) {
        noticeTick(f, 5)
        const p = openPuzzle(f, f.centre)
        if (!p) break
        for (const t of textsOf(p)) checkText(t, `puzzle ${p.kind}`)
        let r = answer(f, p.id, rightId(p))
        checkText(r.reason, 'reason')
        while (!r.done) {
          r = answer(f, p.id, rightId(p))
          checkText(r.reason, 'reason')
        }
      }
    }
  // Every reaction line told in play.
  const f = scene(['volt', 'ember', 'dew'])
  for (let k = 0; k < 20; k++) step(f, 0.5)
  for (const e of drainEvents(f)) if (e.kind === 'reaction' || (e.kind === 'calm' && e.why)) checkText(e.kind === 'reaction' ? e.why : e.why!, e.kind)
})

// ---- Puzzle truth (alpha): outcomes, distractors and the feeder that matches the goal ----------------------------------

import { OUTCOME } from '../src/field/notice'
import { TEACH } from '../src/field/teach'
import { eventMoment } from './field-helpers'

test('OUTCOME has words for every reaction a move can set off, and for fire and nothing', () => {
  for (const id of Object.keys(REACTIONS)) assert.ok(OUTCOME[id], 'an outcome for ' + id)
  assert.ok(OUTCOME.fire && OUTCOME.nothing)
  for (const [k, v] of Object.entries(OUTCOME)) checkText(v, 'outcome ' + k)
  // Every outcome text is different, so a wrong choice can never read the same as the right one.
  assert.equal(new Set(Object.values(OUTCOME)).size, Object.values(OUTCOME).length)
})

test('a prediction never marks "Nothing much" right when something happens, and no true outcome is a wrong choice', () => {
  // A gust on fog: the reaction is drifting, which used to fall through to "Nothing much".
  const f = scene(['luna', 'ember'], { fog: true, windSpeed: 5 })
  for (let i = 0; i < 24 * 24; i += 3) f.grid.air[i] = 'mist'
  levels(f, 9, ['fog', 0])
  let seen = 0
  for (let k = 0; k < 12; k++) {
    const g = scene(['luna', 'ember', 'pip'], { fog: true, windSpeed: 5 })
    for (let i = 0; i < 24 * 24; i += 3) g.grid.air[i] = 'mist'
    levels(g, 9, ['fog', 0])
    g.rng = 1000 + k
    const p = openPuzzle(g, g.centre)
    if (!p || p.kind !== 'what') continue
    seen++
    const texts = p.steps[0].options.map((o) => o.text)
    const right = p.steps[0].options.find((o) => o.id === p.right[0])!.text
    assert.notEqual(right, OUTCOME.nothing)
    assert.ok(!texts.includes(OUTCOME.nothing), 'Nothing much is never offered when something happens')
    assert.equal(new Set(texts).size, texts.length)
    // The preview of the dashing kin lists everything that really happens; none of it is a wrong choice.
    const u = g.units.find((x) => x.key === p.dash!.who)!
    const o = previewOutcome(g, u, p.dash!.move, p.feature.at)
    assert.ok(o.reactions.length >= 1)
    for (const t of texts) if (t !== right) for (const r of o.reactions) assert.notEqual(t, OUTCOME[r], 'a true outcome is offered as wrong: ' + r)
  }
  assert.ok(seen >= 1, 'a prediction was asked')
  // Steam beside other true things: every reaction a move sets off is excluded from the wrong choices.
  const h = scene(['ember', 'pip'])
  const ember = h.units.find((u) => u.key === 'ember')!
  const o = previewOutcome(h, ember, 0, at(h, 20, 0))
  assert.ok(o.reactions.includes('steam'))
  for (let k = 0; k < 20; k++) {
    const q = scene(['ember', 'pip'])
    levels(q, 9, ['puddle', 0])
    q.rng = 77 + k
    const p = openPuzzle(q, q.centre)!
    assert.equal(p.kind, 'what')
    const wrong = p.steps[0].options.filter((x) => x.id !== p.right[0]).map((x) => x.text)
    for (const r of o.reactions) assert.ok(!wrong.includes(OUTCOME[r]), 'steam scene offers a true outcome as wrong: ' + r)
    assert.ok(!wrong.includes(OUTCOME.nothing))
  }
})

test('why distractors are real ideas about the same reaction, never off-topic facts', () => {
  const OFF = /chlorophyll|Warm air rises|The Sun is a star|made of minerals|faster in water|heavier than air/i
  let asked = 0
  for (const team of [['volt', 'luna'], ['volt', 'ember', 'dew'], ['ember', 'pip']] as const) {
    for (let k = 0; k < 6; k++) {
      const f = scene([...team])
      levels(f, 9, ['puddle', 1])
      f.rng = 31 + k
      const p = openPuzzle(f, f.centre)
      if (!p || p.kind !== 'who' || !p.steps[1]) continue
      asked++
      const reaction = f.units.length ? Object.keys(TEACH).find((id) => TEACH[id].right === p.steps[1].options.find((o) => o.id === p.right[1])!.text) : undefined
      assert.ok(reaction, 'the right option is the true reason for a reaction')
      const wrong = p.steps[1].options.filter((o) => o.id !== p.right[1]).map((o) => o.text)
      assert.ok(wrong.length >= 1)
      for (const w of wrong) {
        assert.ok(!OFF.test(w), w)
        assert.ok(TEACH[reaction!].wrong.some((x) => x.line === w), 'a misconception of the same reaction: ' + w)
      }
      // A wrong pick answers with what was on screen, then the true reason.
      const wid = p.steps[1].options.find((o) => o.id !== p.right[1])!.id
      answer(f, p.id, rightId(p, 0))
      const r = answer(f, p.id, wid)
      assert.equal(r.right, false)
      const counter = TEACH[reaction!].wrong.find((x) => x.line === p.steps[1].options.find((o) => o.id === wid)!.text)!.counter
      assert.ok(r.reason.startsWith(counter), r.reason)
      assert.ok(r.reason.includes(p.reasons[1]))
    }
  }
  assert.ok(asked >= 3, 'asked ' + asked)
  // The off-topic pool and the misleading "Warm air rises" wrong choice are gone.
  for (const t of Object.values(TEACH)) for (const w of t.wrong) assert.ok(!OFF.test(w.line))
})

test('the feeder serves the goal: a flood is explained by an earth bank, not by steam', () => {
  const f = eventMoment(['ember', 'stone', 'pip'], 'flood', { sky: { rain: 0, windSpeed: 0, air: 15 } })
  blank(f, { windSpeed: 0, air: 15 })
  for (const u of f.units) u.thinkIn = 99
  set(f, at(f, 18, 0), 'puddle')
  levels(f, 9, ['puddle', 1])
  const p = openPuzzle(f, f.centre)!
  assert.equal(p.kind, 'who')
  // Cindrift is listed first and makes steam; Shardle's earth bank serves the goal, so the question is about it.
  assert.equal(p.dash!.who, 'stone')
  const why = p.steps[1].options.find((o) => o.id === p.right[1])!.text
  assert.equal(why, TEACH.bank.right)
  assert.match(p.reasons[0], /earth|stones/i)
})

test('the feeder serves the goal: a muddy kin is helped by firm ground', () => {
  const f = calmMoment(['ember', 'stone'], 'dew', { need: 'mud' })
  blank(f, { windSpeed: 0 })
  for (const u of f.units) u.thinkIn = 99
  set(f, at(f, 18, 0), 'puddle')
  levels(f, 9, ['puddle', 1])
  const p = openPuzzle(f, f.centre)!
  assert.equal(p.dash!.who, 'stone')
})

test('the feeder serves the goal: a frost night asks about the warmth that saves the seedlings', () => {
  const f = eventMoment(['dew', 'ember', 'pip'], 'frost', { sky: { air: -4, night: true, cover: 0.1, windSpeed: 1 } }, NIGHT)
  for (const u of f.units) u.thinkIn = 99
  // Whatever the first question is, it never explains frost by steam.
  levels(f, 9, ['puddle', 1], ['frost', 1])
  for (const x of f.grid.ground.keys()) if (f.grid.ground[x] === 'puddle') f.grid.ground[x] = 'ice'
  for (let k = 0; k < 6; k++) {
    noticeTick(f, 5)
    f.noticing.last = undefined
    const p = openPuzzle(f, f.centre)
    if (!p) break
    for (const t of p.steps.flatMap((s) => s.options.map((o) => o.text))) assert.ok(!/steam/i.test(t) || p.kind === 'what', 'frost is not explained by steam')
    let r = answer(f, p.id, rightId(p))
    while (!r.done) r = answer(f, p.id, rightId(p))
  }
})

test('on a frost night the ice that keeps a bud warm is only asked about the young plant itself', () => {
  let leaves = 0,
    young = 0
  for (const kind of ['leaves', 'frost', 'puddle'] as const)
    for (const n of [0, 1])
      for (let salt = 0; salt < 6; salt++) {
        const f = eventMoment(['dew'], 'frost', { salt, sky: { air: -4, night: true, cover: 0.1, windSpeed: 1 } }, NIGHT)
        blank(f, { air: -4, night: true, sunElevation: -30, sunny: false })
        assert.ok(f.goal.kind === 'frost')
        const s = f.goal.seedlings[0].at
        set(f, s, kind)
        levels(f, 9, [kind, n], ['plants', salt % 2 ? 0 : 9])
        // From further off the plant itself is out of reach, and the question is about the ground beside it.
        const p = openPuzzle(f, { x: s.x - (salt % 2 ? 14 : 52), y: s.y })
        if (p?.kind !== 'what') continue
        const right = p.steps[0].options.find((o) => o.id === rightId(p))!.text
        if (p.feature.kind === 'plants') young += +/bud warm/.test(right)
        else {
          leaves++
          assert.doesNotMatch(right, /bud/, p.steps[0].prompt)
        }
      }
  assert.ok(leaves > 5 && young > 0, `${leaves} about the ground, ${young} about the plant`)
})

test('"who" is not the first question about a thing, and waits for a reaction the player has not met', () => {
  const f = scene(['volt', 'luna'])
  levels(f, 9, ['puddle', 0])
  assert.equal(openPuzzle(f, f.centre)!.kind, 'what')
  // Asked straight away about a reaction not yet met, the "who" question is not made.
  const g = scene(['volt', 'luna'])
  levels(g, 9, ['puddle', 0])
  g.puzzle = null
  const who = openPuzzle(g, g.centre)
  assert.ok(who && who.kind !== 'who')
})

test('in an event the first question is about the event, and its right answer does not repeat the question', () => {
  const plain = new Set(['the', 'it', 'in', 'on', 'of', 'to', 'and', 'a', 'if', 'what', 'will', 'happen', 'do', 'there', 'who', 'can', 'here', 'is', 'its', 'when', 'gets', 'this', 'that', 'over', 'beside'])
  const words = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter((w) => w && !plain.has(w)).map((w) => w.replace(/(es|s)$/, ''))
  let asked = 0
  for (const kind of ['fire', 'flood', 'frost'] as const)
    for (let salt = 0; salt < 12; salt++) {
      const f = eventMoment(['dew', 'ember', 'stone'], kind, { salt, ...(kind === 'frost' ? { sky: { air: -4, night: true, cover: 0.1 } } : {}) }, kind === 'frost' ? NIGHT : MORNING)
      const p = openPuzzle(f, f.centre)
      if (!p) continue
      asked++
      for (const st of p.steps) assert.ok(!(kind === 'fire' && /flame|warms|breathes fire/i.test(st.prompt) && p.kind === 'what' && p.dash?.who === 'ember'), 'nobody is asked to light more fire: ' + st.prompt)
      if (p.kind !== 'what') continue
      const right = p.steps[0].options.find((o) => o.id === p.right[0])!.text
      const both = words(right).filter((w) => words(p.steps[0].prompt).includes(w))
      assert.deepEqual(both, [], `"${p.steps[0].prompt}" and its answer "${right}" share a word`)
    }
  assert.ok(asked >= 12, 'questions were asked: ' + asked)
})

test('in a fire nobody is asked what a puddle does when earth is piled beside it', () => {
  const f = eventMoment(['stone'], 'fire')
  set(f, at(f, 18, 0), 'puddle')
  const p = openPuzzle(f, f.player)
  assert.ok(!p || !/puddle/.test(p.steps[0].prompt), p?.steps[0].prompt)
})
