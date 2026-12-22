import test from 'node:test'
import assert from 'node:assert/strict'
import type { Look } from '../src/art/creatures'
import { staticLean } from '../src/physics/sway'
import { UPRIGHT, type Pose } from '../src/play/kinlife'
import {
  BLINK,
  BLINK_FROM,
  BLINK_TO,
  earTarget,
  EAR_LIMBER,
  freshLook,
  GLAD,
  held,
  lookStep,
  SLOW_AFTER,
  SLOW_BLINK,
  stanceOf,
  type LookIn,
} from '../src/play/look'
import { FADE, FADE_AFTER, freshRest, hushOf, restStep, SIT_DOWN, type RestIn } from '../src/play/rest'

const H = 1 / 60
const calm: LookIn = {
  asleep: false,
  stance: 'stand',
  glad: 0,
  wonders: false,
  low: false,
  breath: 1,
  drowsy: false,
  beside: 0,
  wind: { x: 0, y: 0 },
  vel: { vx: 0, vy: 0 },
  face: -1,
  landed: 0,
  reduced: false,
}
const run = (seconds: number, now: (t: number) => Partial<LookIn>, s = freshLook(7)) => {
  const out: Look[] = []
  for (let i = 0; i < Math.round(seconds / H); i++) out.push(lookStep(s, { ...calm, ...now(i * H) }, H))
  return out
}
/** The stretches of one face: which, and how many seconds. */
const spells = (looks: Look[]) => {
  const out: { face: Look['face']; from: number; s: number }[] = []
  looks.forEach((l, i) => {
    const last = out[out.length - 1]
    if (last?.face === l.face) last.s += H
    else out.push({ face: l.face, from: i * H, s: H })
  })
  return out
}

test('the first thing that holds decides the face: sleep, gladness, wondering, a seed, a thing at its feet, no breath', () => {
  const all: Partial<LookIn> = { asleep: true, glad: 1, wonders: true, seed: 'sent', low: true, gust: 'squints', breath: 0.1 }
  const face = (over: Partial<LookIn>) => lookStep(freshLook(3), { ...calm, ...all, ...over }, H)
  assert.equal(face({}).face, 'shut')
  assert.equal(face({ asleep: false }).face, 'glad')
  const wonders = face({ asleep: false, glad: 0 })
  assert.deepEqual([wonders.face, Math.abs(wonders.tilt)], ['open', 1], 'its head on one side, looking at the child')
  assert.equal(face({ asleep: false, glad: 0, wonders: false }).face, 'up')
  assert.equal(face({ asleep: false, glad: 0, wonders: false, seed: undefined }).face, 'down')
  assert.equal(face({ asleep: false, glad: 0, wonders: false, seed: undefined, low: false }).face, 'sleepy')
  assert.equal(face({ asleep: false, glad: 0, wonders: false, seed: undefined, low: false, gust: 'shuts' }).face, 'shut')
  assert.equal(face({ asleep: false, glad: 0, wonders: false, seed: undefined, low: false, gust: undefined }).face, 'sleepy', 'out of breath')
  assert.equal(lookStep(freshLook(3), calm, H).face, 'open')
  assert.equal(lookStep(freshLook(3), { ...calm, drowsy: true }, H).face, 'sleepy', 'about to sleep')
})

test('it is glad for as long as it was told, and no longer', () => {
  for (const seconds of Object.values(GLAD)) {
    const looks = run(3, (t) => ({ glad: t === 0 ? seconds : 0 }))
    assert.ok(Math.abs(looks.filter((l) => l.face === 'glad').length * H - seconds) < 0.05)
    assert.equal(looks[0].face, 'glad')
  }
})

test('it blinks every three to six seconds for about an eighth of a second, and one in five is double', () => {
  // (The last stretch is cut off by the end of the twenty minutes.)
  const s = spells(run(1200, () => ({}))).slice(0, -1)
  const shut = s.filter((x) => x.face === 'shut')
  for (const x of shut) assert.ok(Math.abs(x.s - BLINK) < 0.03, `${x.s}`)
  let single = 0,
    double = 0
  const starts: number[] = []
  shut.forEach((x, i) => {
    if (i && x.from - shut[i - 1].from < 0.5) double++
    else starts.push(x.from)
  })
  single = starts.length - double
  for (let i = 1; i < starts.length; i++) {
    const gap = starts[i] - starts[i - 1]
    assert.ok(gap > BLINK_FROM && gap < BLINK_TO + 3 * BLINK + 0.1, `${gap}`)
  }
  assert.ok(double / (single + double) > 0.12 && double / (single + double) < 0.3, `${double} of ${single + double}`)
  assert.ok(s.every((x) => x.face === 'open' || x.face === 'shut'))
})

test('it blinks slowly at whoever sits by it: once, after eight seconds, and again only at the next sitting', () => {
  const slow = (looks: Look[]) => {
    const s = spells(looks)
    return s.filter((x, i) => x.face === 'shut' && s[i - 1]?.face === 'sleepy' && s[i + 1]?.face === 'sleepy').map((x) => ({ from: x.from, s: x.s }))
  }
  const once = slow(run(60, (t) => ({ beside: t })))
  assert.equal(once.length, 1, JSON.stringify(once))
  assert.ok(once[0].from >= SLOW_AFTER && once[0].from < SLOW_AFTER + 1, `${once[0].from}`)
  assert.ok(once[0].s > 0.2 && once[0].s < SLOW_BLINK)
  // The child gets up after half a minute, and sits down again.
  assert.equal(slow(run(60, (t) => ({ beside: t < 30 ? t : Math.max(0, t - 32) }))).length, 2)
  assert.equal(slow(run(60, () => ({ beside: 0 }))).length, 0, 'nobody sits there')
})

test('the ears go where the wind goes, whichever way the kin looks', () => {
  const at = (x: number, face: 1 | -1) => run(4, () => ({ wind: { x, y: 0 }, face })).pop()!.ear
  assert.ok(at(4, -1) > 0, 'an east wind of the picture blows them to its tail')
  assert.ok(at(-4, -1) < 0)
  // Turned round, the picture is mirrored, and so is what is asked of it.
  assert.equal(at(4, 1), -at(4, -1))
  assert.equal(at(-4, 1), -at(-4, -1))
  assert.equal(Math.sign(earTarget({ x: 3, y: 0 })), 1)
  assert.equal(earTarget({ x: 3, y: 1 }), staticLean(3, Math.hypot(3, 1), EAR_LIMBER), 'the lean of the flowers beside it')
  // More wind, more lean, in five steps.
  const steps = [0, 1, 2, 3, 4, 6, 9].map((v) => at(v, -1))
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i] >= steps[i - 1])
  assert.deepEqual([steps[0], steps[steps.length - 1]], [0, 2])
})

test('in still air they hang still, and stream back as it runs', () => {
  assert.ok(run(20, () => ({})).every((l) => l.ear === 0))
  // Looking west it runs west, so its ears go east; looking east the picture is turned, and they go to its tail again.
  assert.ok(run(3, () => ({ vel: { vx: -240, vy: 0 }, face: -1 })).pop()!.ear > 0)
  assert.ok(run(3, () => ({ vel: { vx: 240, vy: 0 }, face: 1 })).pop()!.ear > 0)
  // Running before a wind of its own speed it feels none.
  assert.equal(run(3, () => ({ vel: { vx: 240, vy: 0 }, wind: { x: 4, y: 0 }, face: 1 })).pop()!.ear, 0)
})

test('a landing flaps them, and they settle; with less motion nothing swings', () => {
  const flap = (reduced: boolean) => run(3, (t) => ({ landed: t === 0 ? 150 : 0, reduced }))
  const looks = flap(false)
  assert.ok(looks.slice(0, 20).some((l) => l.ear > 0), 'they go toward the tail')
  assert.ok(looks.slice(0, 40).some((l) => l.ear < 0), 'and swing past')
  assert.ok(looks.slice(120).every((l) => l.ear === 0))
  assert.ok(flap(true).every((l) => l.ear === 0))
  // A gust that comes at once: with less motion they go over, once, and stay.
  const ears = run(3, () => ({ wind: { x: 9, y: 0 }, reduced: true })).map((l) => l.ear)
  for (let i = 1; i < ears.length; i++) assert.ok(ears[i] >= ears[i - 1])
})

test('it breathes in its sleep, and not with less motion', () => {
  const slept = run(8, () => ({ asleep: true, stance: 'asleep' }))
  assert.ok(slept.every((l) => l.face === 'shut' && l.stance === 'asleep'))
  assert.deepEqual(new Set(slept.map((l) => l.breath)), new Set([0, 1]))
  assert.ok(run(8, () => ({ asleep: true, reduced: true })).every((l) => l.breath === 0))
})

test('a wild seed holds its eyes for a moment, one the child sent for as long as it flies', () => {
  assert.ok(run(12, () => ({ seed: 'sent' })).every((l) => l.face === 'up'))
  const wild = run(6, () => ({ seed: 'wild' }))
  assert.equal(wild[0].face, 'up')
  assert.equal(wild[wild.length - 1].face === 'up', false)
})

test('the same things happen in the same way: what goes in decides what comes out', () => {
  const now = (t: number): Partial<LookIn> => ({
    wind: { x: 4 * Math.sin(t), y: 1 },
    glad: Math.abs(t - 5) < H ? 1.6 : 0,
    beside: Math.max(0, t - 8),
    landed: Math.abs(t - 3) < H ? 90 : 0,
  })
  assert.deepEqual(run(40, now, freshLook(11)), run(40, now, freshLook(11)))
  assert.notDeepEqual(run(40, now, freshLook(11)), run(40, now, freshLook(12)), 'each game blinks in its own time')
})

test('it goes down in three pictures and stands up in one', () => {
  const sleeps: Pose = { sy: 0.7, rot: 0, dx: 0, lie: true },
    sits: Pose = { sy: 0.9, rot: 0, dx: 0, lie: false, sits: true }
  assert.equal(stanceOf(UPRIGHT, UPRIGHT), 'stand')
  assert.equal(stanceOf(UPRIGHT, sleeps), 'stand', 'not before it has begun to go down')
  assert.equal(stanceOf({ ...sleeps, sy: 0.72 }, sleeps), 'asleep')
  assert.equal(stanceOf({ ...sits, sy: 0.92 }, sits), 'sit')
  assert.equal(stanceOf({ ...sleeps, sy: 0.72 }, UPRIGHT), 'stand')
  // A picture that lies already is not squashed as well.
  assert.equal(held('asleep', sleeps), undefined)
  assert.equal(held('sit', sits), undefined)
  assert.equal(held('stand', { ...sits, sy: 0.93 })?.sy, 0.93)
  assert.ok(held('asleep', { ...sleeps, sy: 0.62 })!.sy < 0.92, 'a chest that heaves')
})

test('a child who touches nothing sits down with a friend, and later the page is quiet', () => {
  const alone: RestIn = { friend: true, busy: false, waits: false }
  const after = (seconds: number, now: (t: number) => Partial<RestIn> = () => ({})) => {
    const r = freshRest()
    let is = restStep(r, alone, 0)
    for (let t = 0; t < seconds; t += 0.02) is = restStep(r, { ...alone, ...now(t) }, 0.02)
    return is
  }
  assert.equal(after(SIT_DOWN - 0.5), 'up')
  assert.equal(after(SIT_DOWN + 0.5), 'sits')
  assert.equal(after(SIT_DOWN + FADE_AFTER - 0.5), 'sits')
  assert.equal(after(SIT_DOWN + FADE_AFTER + 0.5), 'quiet')
  assert.equal(after(100, () => ({ friend: false })), 'up', 'nobody to sit with yet')
  assert.equal(after(100, (t) => ({ busy: t > 99 })), 'up', 'on their feet at once')
  assert.equal(after(SIT_DOWN + 5, (t) => ({ waits: t < 10 })), 'up', 'the time a note is up does not count')
})

test('what is written in the world goes with the buttons: slowly, or at once with less motion', () => {
  const at = (idle: number, reduced = false) => hushOf({ idle }, reduced),
    from = SIT_DOWN + FADE_AFTER
  assert.equal(at(from - 0.1), 0)
  assert.ok(Math.abs(at(from + FADE / 2) - 0.5) < 1e-9)
  assert.equal(at(from + FADE), 1)
  assert.equal(at(from + 500), 1)
  assert.equal(at(from - 0.1, true), 0)
  assert.equal(at(from, true), 1)
  assert.equal(at(0), 0, 'and is there again at the first touch')
})
