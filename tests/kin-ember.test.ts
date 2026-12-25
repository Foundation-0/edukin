import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HAND_C, heatStep, lizard, paceOf, PART, STEP_C, STEPS, warmthOf } from '../src/kin/families/ember'
import { calmSense, FAMILIES, kinPixels, newKin, stepKin, type Act, type Intent, type Kin, type KinSense, type Rock, type Stage } from '../src/kin/index'
import { newRock } from '../src/kin/touch'
import { heatIn, heatOf, lean, newHeat, rockFace } from '../src/physics/bodyheat'
import { TOUCH_K, waterK } from '../src/physics/surface'

type Over = NonNullable<Parameters<typeof calmSense>[0]>
const SHADE = { lit: 0, beam: 0 }
const rock = (c: number) => ({ kind: 'rock' as const, bed: 'rock' as const, surfaceC: c, touchK: TOUCH_K.rock })
/** Shade, under cloud, where air and ground are the same. The air is dry. */
const even = (c: number, more: Over = {}) => calmSense({ airC: c, dewPointC: c - 15, humidity: 30, cover: 1, wind: () => ({ x: 1, y: 0 }), ground: { surfaceC: c }, sun: SHADE, ...more })
const kin = (stage: Stage, warm?: number, facing = 0.8, sense?: KinSense) =>
  newKin('ember', stage, 4, warm === undefined ? undefined : { warm: new Array(14).fill(warm) }, { facing }, sense ?? even(warm ?? 20))
const go = (k: Kin, sense: KinSense, secs: number, act: Act = 'stand', still = false, facing = 0.8) => {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, act, still }, sense)
}
const at = (k: Kin, p: keyof typeof PART) => warmthOf(k).t[PART[p]]
const mean = (k: Kin) => heatOf(warmthOf(k)) / warmthOf(k).plan.parts.reduce((s, p) => s + p.holds, 0)
const scene = (k: Kin) => (k.p as { scene: string }).scene

const act = (k: Kin, sense: KinSense, secs: number, more: Partial<Intent> = {}) => {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: 0.8, ...more }, sense)
}
/**
 * Where those parts of its body are seen in the picture. Two of them live the same film, and only those parts have another
 * warmth and so another colour: the pixels that differ are theirs. `each` gets them, x and y from its feet, frame by frame.
 */
function dyed(stage: Stage, parts: (k: Kin) => number[], facing: number, secs: number, want: (t: number) => Partial<Intent>, each: (k: Kin, seen: [number, number][], t: number) => void) {
  const s = even(23)
  const two = [8, 33].map((c) => ({ c, k: kin(stage, 23, facing, s) }))
  for (let i = 0; i < secs * 60; i++) {
    for (const { c, k } of two) {
      warmthOf(k).t.fill(23)
      for (const p of parts(k)) warmthOf(k).t[p] = c
      stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, ...want(i / 60) }, s)
    }
    if (i % 3) continue
    const { px, w, ox, oy } = kinPixels(two[0].k, true)
    const a = px.slice()
    const b = kinPixels(two[1].k, true).px
    const seen: [number, number][] = []
    for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) seen.push([(j % w) - ox, ((j / w) | 0) - oy])
    each(two[0].k, seen, i / 60)
  }
}

/** Red, green and blue of a pixel, and how light it is to an eye that sees no colour, 0 to 255. */
const rgb = (c: number) => [c & 255, (c >> 8) & 255, (c >> 16) & 255]
const light = (c: number) => {
  const [r, g, b] = rgb(c)
  return 0.299 * r + 0.587 * g + 0.114 * b
}
/** The commonest colour in the middle of its sail, as it is drawn. */
function sailColour(k: Kin): number {
  const { px, w, ox, oy } = kinPixels(k, true)
  const { sail } = k.o as { sail: { o: ArrayLike<number>; U: ArrayLike<number> } }
  const r = { small: 21, young: 31, grown: 43 }[k.stage]
  const x0 = Math.round(sail.o[0]) + ox
  const y0 = Math.round(sail.o[1] + sail.U[1] * r * 0.66) + oy
  const n = new Map<number, number>()
  for (let j = -3; j <= 3; j++)
    for (let i = -6; i <= 6; i++) {
      const c = px[(y0 + j) * w + x0 + i]
      if (c >>> 24 > 200) n.set(c, (n.get(c) ?? 0) + 1)
    }
  return [...n].sort((a, b) => b[1] - a[1])[0][0]
}

/** The Sun is out, so its sail stands open, but it gives no heat. */
const open = (c: number) => even(c, { sun: { lit: 1, beam: 0 } })

test('ember: a warmer sail is lighter, all the way from frost to 36 C, for an eye that sees no colour as well', () => {
  for (const stage of ['small', 'young', 'grown'] as const) {
    let was = 0
    const all: number[] = []
    for (let c = -STEP_C / 2; c < 36; c += STEP_C) {
      const l = light(sailColour(kin(stage, c, 0.8, open(c))))
      assert.ok(l > was + 4, `${stage} at ${c} C: ${l.toFixed(0)} after ${was.toFixed(0)}`)
      was = l
      all.push(l)
    }
    // The cold half has its share of the way from dark to light: 5 C and 14 C are told apart at night too.
    assert.ok(all[7] - all[3] > 25, `${all.map((l) => l.toFixed(0))}`)
    assert.equal(all.length, STEPS)
  }
})

test('ember: one colour is one warmth, whatever its size and its way, whichever way it stands', () => {
  for (const c of [7, 17, 27, 33]) {
    const seen = new Set<number>()
    for (const stage of ['small', 'young', 'grown'] as const) for (const facing of [0.8, 2.4, 0, -0.9]) seen.add(sailColour(kin(stage, c, facing, open(c))))
    assert.equal(seen.size, 1, `${c} C has ${seen.size} colours`)
  }
  assert.equal(new Set(Array.from({ length: STEPS }, (_, i) => sailColour(kin('young', i * STEP_C - 1, 0.8, open(i * STEP_C - 1))))).size, STEPS, 'each step has its colour')
  assert.deepEqual([-3, -0.1, 0, 1.9, 2, 20, 34, 55].map(heatStep), [0, 0, 1, 1, 2, 11, 18, 18])
})

test('ember: on an ordinary noon three warmths or more stand on its sail, and its body is another one', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (const facing of [0, 0.8, Math.PI / 2, -0.8, -Math.PI / 2]) {
      const { t } = warmthOf(newKin('ember', stage, 4, undefined, { facing }, calmSense()))
      const [body, root, rim] = [t[PART.chest], t[PART.back], t[PART.rim]].map(heatStep)
      assert.ok(rim - root >= 2 && rim - body >= 3, `${stage} at ${facing}: ${body}, ${root}, ${rim}`)
    }
})

test('ember: turning round does not change what it shows by much', () => {
  const at = [0, 0.8, 1.6, 2.4, 3.1, -0.8, -1.6].map((facing) => warmthOf(newKin('ember', 'small', 4, undefined, { facing }, calmSense())).t)
  for (const p of [PART.head, PART.chest, PART.belly, PART.tail]) {
    const all = at.map((t) => t[p])
    assert.ok(Math.max(...all) - Math.min(...all) < 0.5, `part ${p}: ${all.map((v) => v.toFixed(1))}`)
  }
})

test('ember: after a night that was skipped it is as warm as one that lived through it', () => {
  const dusk = calmSense({ airC: 22, ground: { surfaceC: 26 } })
  const k = kin('grown', undefined, 0.8, dusk)
  go(k, dusk, 1)
  const dawn = { ...even(14), minute: dusk.minute + 14 * 60 }
  stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: 0.8 }, dawn)
  assert.ok(Math.abs(mean(k) - mean(kin('grown', undefined, 0.8, dawn))) < 0.7, `${mean(k).toFixed(1)}`)
})

test('ember: cold and without Sun its sail is half shut, and it opens for the Sun, for warmth and for a hand', () => {
  const fold = (k: Kin) => (k.o as { fold: { x: number } }).fold.x
  const cold = even(3)
  const k = kin('young', 3, 0.8, cold)
  go(k, cold, 4)
  assert.ok(fold(k) > 0.25)
  go(k, open(3), 3)
  assert.ok(fold(k) < 0.03, 'the Sun')
  go(k, cold, 3)
  const hand = { x: 0, y: 0, vx: 0, vy: 0, facing: 0.8, hand: true }
  for (let i = 0; i < 180; i++) stepKin(k, 1 / 60, hand, cold)
  assert.ok(fold(k) < 0.03, 'a hand')
  assert.ok(fold(kin('young', 20)) < 0.03, 'warmth')
})

/** How many pixels are lighter, and how many darker, than those of one that lives the same without it. */
function marks(warm: number, sense: KinSense, other: KinSense, hand: boolean, after: number) {
  const a = kin('grown', warm, 0.8, sense)
  const b = kin('grown', warm, 0.8, other)
  for (let i = 0; i < 180 + after * 60; i++) {
    const q = { x: 0, y: 0, vx: 0, vy: 0, facing: 0.8 }
    stepKin(a, 1 / 60, { ...q, hand: hand && i < 180 }, sense)
    stepKin(b, 1 / 60, q, other)
  }
  a.blink = b.blink = 0
  const [p, q] = [kinPixels(a, true).px, kinPixels(b, true).px]
  let more = 0
  let less = 0
  for (let i = 0; i < p.length; i++)
    if (p[i] !== q[i]) {
      if (light(p[i]) > light(q[i])) more++
      else less++
    }
  return { more, less }
}

test('ember: a hand leaves a light print on a cool sail, a dark one on a hot one, none on one as warm, and it fades', () => {
  const cool = marks(16, even(16), even(16), true, 1)
  assert.ok(cool.more > 25 && cool.less < 5, JSON.stringify(cool))
  assert.deepEqual(marks(16, even(16), even(16), true, 60), { more: 0, less: 0 }, 'gone after a minute')
  const hot = marks(38, even(38), even(38), true, 0)
  assert.ok(hot.less > 15 && hot.less > hot.more * 3, JSON.stringify(hot))
  assert.deepEqual(marks(HAND_C + 0.5, even(HAND_C + 0.5), even(HAND_C + 0.5), true, 0), { more: 0, less: 0 })
})

test('ember: cold rain leaves dark spots on a warm sail, and none on a cold one', () => {
  const rain = (c: number) => even(c, { rain: 4, dewPointC: c - 1 })
  const count = (warm: number, c: number) => {
    const k = kin('grown', warm, 0.8, rain(c))
    go(k, rain(c), 1.5)
    const drops = (k.o as { drops: unknown[] }).drops
    assert.ok(drops.length > 2, 'it does rain on it')
    const wet = kinPixels(k, true).px.slice()
    drops.length = 0
    const dry = kinPixels(k, true).px
    let n = 0
    for (let i = 0; i < wet.length; i++) if (wet[i] !== dry[i] && light(wet[i]) < light(dry[i])) n++
    return n
  }
  assert.ok(count(28, 12) > 5)
  assert.equal(count(8, 12), 0)
})

test('ember: whichever way it goes, there is an eye to be seen', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (let i = 0; i < 24; i++) {
      const facing = (i * Math.PI) / 12
      const k = kin(stage, 20, facing)
      go(k, even(20), 1.2, 'stand', false, facing)
      k.blink = 0
      kinPixels(k, true)
      assert.ok((k.o as { seen: unknown[] }).seen.length > 0, `${stage}, heading ${i}`)
    }
})

test('ember: lying beside the child it lays its tail round their feet', () => {
  for (const side of [-1, 1]) {
    const k = kin('young', 20, 0)
    const child = { x: 0, y: 14 * side }
    for (let i = 0; i < 150; i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: 0, act: 'lie', child }, even(20))
    const { rest } = k.strands[0]
    assert.ok(rest[rest.length - 2] * side > 8, `${rest[rest.length - 2].toFixed(1)}`)
  }
})

test('ember: it has no heat of its own', () => {
  for (const [from, to] of [[34, 12], [5, 24]]) {
    const k = kin('young', from)
    // A small thing in dry air under cloud ends a little under the air, never over it.
    go(k, even(to, { cover: 1 }), 500)
    for (const t of warmthOf(k).t) assert.ok(t < to + 0.05 && t > to - 3, `${from} to ${to}: ${t.toFixed(2)}`)
  }
  // Running does not warm it.
  const run = kin('young', 15)
  for (let i = 0; i < 1800; i++) stepKin(run, 1 / 60, { x: 0, y: 0, vx: Math.cos(i / 90) * 130, vy: Math.sin(i / 90) * 130 }, even(15))
  assert.ok(Math.max(...warmthOf(run).t) < 15.05)
})

test('ember: what it holds is what came in, whatever it does', () => {
  const k = kin('grown', 18)
  const b = warmthOf(k)
  const e0 = heatOf(b) - heatIn(b)
  const noon = calmSense({ ground: rock(34) })
  const ford = calmSense({ water: { depth: 0.15, tempC: 11 } })
  go(k, noon, 6, 'lie')
  go(k, ford, 6)
  go(k, even(9, { rain: 3 }), 6, 'sleep')
  go(k, noon, 3, 'shake')
  assert.ok(Math.abs(heatOf(b) - heatIn(b) - e0) < 1e-3 * Math.abs(heatOf(b)), 'joule for joule')
  assert.ok(Math.abs(b.flows.sun) > 100 && b.flows.water < -100 && b.flows.ground > 100)
})

test('ember: on a warm rock the warmth starts at its feet and belly and climbs; the rim of the sail is last', () => {
  for (const stage of ['small', 'young', 'grown'] as const) {
    const k = kin(stage, 5)
    const sense = even(6, { ground: rock(30) })
    const when: Partial<Record<keyof typeof PART, number>> = {}
    for (let i = 0; i < 60 * 60; i++) {
      go(k, sense, 1 / 60, 'lie')
      for (const p of ['foot', 'belly', 'back', 'low', 'rim'] as const) if (when[p] === undefined && at(k, p) > 8) when[p] = i / 60
    }
    const { foot = 99, belly = 99, back = 99, low = 99, rim = 99 } = when
    assert.ok(foot < back && belly < back && back < low && low <= rim, `${stage}: ${JSON.stringify(when)}`)
    assert.ok(back < 30, 'and a child can wait for it')
  }
})

test('ember: a river takes warmth much faster than air that is as cold, and from below', () => {
  const wade = kin('young', 28)
  const air = kin('young', 28)
  go(wade, even(12, { water: { depth: 0.13, tempC: 12, k: waterK(0.4) } } as Over), 5)
  go(air, even(12), 5)
  assert.ok(28 - mean(wade) > 2 * (28 - mean(air)), `${mean(wade).toFixed(1)} against ${mean(air).toFixed(1)}`)
  assert.ok(at(wade, 'foot') < 18 && at(wade, 'foot') < at(wade, 'belly') - 2 && at(wade, 'belly') < at(wade, 'back') - 2, 'its feet and belly first')
})

test('ember: wind cools it faster, and its thin sail before its back', () => {
  const calm = kin('young', 30)
  const windy = kin('young', 30)
  go(calm, even(8, { wind: () => ({ x: 0.3, y: 0 }) }), 6)
  go(windy, even(8, { wind: () => ({ x: 8, y: 0 }) }), 6)
  assert.ok(mean(windy) < mean(calm) - 2)
  assert.ok(at(windy, 'rim') < at(windy, 'back') - 3)
})

test('ember: side on to the Sun its sail gathers more than edge on', () => {
  // The Sun stands low in the east. A sail that is seen from the side stands along the way from west to east.
  const sun = (bearing: number) => calmSense({ airC: 10, sun: { bearing, height: 15, lit: 1, beam: 800 } })
  const a = kin('young', 10, 0)
  const b = kin('young', 10, 0)
  go(a, sun(90), 20, 'stand', false, 0)
  go(b, sun(180), 20, 'stand', false, 0)
  assert.ok(at(b, 'rim') > at(a, 'rim') + 4, `${at(b, 'rim').toFixed(1)} against ${at(a, 'rim').toFixed(1)}`)
})

test('ember: the grown one takes longer', () => {
  const half = (stage: Stage) => {
    const k = kin(stage, 5)
    const s = even(25)
    for (let i = 0; i < 6000; i++) {
      go(k, s, 1 / 60)
      if (mean(k) > 13) return i / 60
    }
    return 999
  }
  const [s, y, g] = [half('small'), half('young'), half('grown')]
  assert.ok(y > s * 1.15 && g > y * 1.15 && g < 90, `${s.toFixed(1)}, ${y.toFixed(1)}, ${g.toFixed(1)} s`)
})

test('ember: leaning on a cold rock dims it and warms the rock by the same heat', () => {
  const k = kin('grown', 30)
  const stone = newHeat(rockFace(0.05), 8)
  const own = heatOf(warmthOf(k))
  const its = heatOf(stone)
  const before = light(sailColour(k))
  let got = 0
  for (let i = 0; i < 40; i++) for (const p of [PART.chest, PART.belly, PART.back, PART.low, PART.middle, PART.rim]) got += lean(warmthOf(k), p, stone, 0, TOUCH_K.rock * 0.02, 0.5)
  assert.ok(got < -500)
  assert.ok(Math.abs(own + got - heatOf(warmthOf(k))) < 1e-6 * own, 'it lost that')
  assert.ok(Math.abs(its - got - heatOf(stone)) < 1e-6 * own, 'and the rock has it')
  go(k, even(20), 1 / 60)
  assert.ok(light(sailColour(k)) < before - 10, 'and it shows')
})

test('ember: a portrait shows at once where the warmth belongs, but with less motion it warms as slowly as ever', () => {
  // The Sun is out but gives no heat, so its sail is open from the start.
  const warm = even(5, { ground: rock(31), sun: { lit: 1, beam: 0 } })
  const lives = (secs: number, more: Partial<Intent>) => {
    const k = kin('young', 5)
    act(k, warm, secs, more)
    return k
  }
  const near = (a: Kin, b: Kin, c: number, what: string) => {
    for (let i = 0; i < 14; i++) assert.ok(Math.abs(warmthOf(a).t[i] - warmthOf(b).t[i]) < c, `${what}: part ${i}`)
  }
  near(lives(3, { still: true, settle: true }), lives(240, {}), 1.5, 'portrait')
  near(lives(10, { still: true }), lives(10, {}), 0.05, 'less motion')
  // Its colours then change seldom, but they are never far from the truth.
  const k = kin('young', 5)
  let changes = 0
  let was = light(sailColour(k))
  for (let i = 0; i < 60; i++) {
    act(k, warm, 1, { still: true })
    const now = light(sailColour(k))
    assert.ok(now >= was, 'it warms, so it never gets darker')
    if (now !== was) changes++
    was = now
  }
  assert.ok(changes >= 2 && changes <= 12, `${changes} changes in an hour`)
})

test('ember: its warmth is kept, and a new one starts as warm as its place lets it be', () => {
  const kept = new Array(14).fill(0).map((_, i) => 8 + i * 2)
  const k = newKin('ember', 'young', 4, { warm: kept }, { facing: 0.8 }, even(20))
  kept.forEach((c, i) => assert.ok(Math.abs(warmthOf(k).t[i] - c) < 1e-9))
  const cold = kin('grown', undefined, 0.8, even(3))
  const hot = kin('grown', undefined, 0.8, even(33))
  assert.ok(mean(cold) < 5 && mean(hot) > 29)
  assert.ok(paceOf(cold) < 0.6 || (go(cold, even(3), 0.1), paceOf(cold) < 0.6), 'slow when cold')
  go(hot, even(33), 0.1)
  assert.ok(paceOf(hot) > 1, 'lively when hot')
})

test('ember: it nods off when nothing happens, freezes in a wave when it is cold, and lifts its feet on hot ground', () => {
  const during = (sense: KinSense, warm: number, secs: number, still = false) => {
    const k = kin('young', warm, 0.8, sense)
    const seen = new Set<string>()
    let up = 0
    for (let i = 0; i < secs * 60; i++) {
      go(k, sense, 1 / 60, 'stand', still)
      seen.add(scene(k))
      up = Math.max(up, ...(k.p as { feet: { h: number }[] }).feet.map((f) => f.h))
    }
    seen.delete('none')
    return { seen: [...seen], up }
  }
  assert.deepEqual(during(even(24), 24, 14).seen, ['doze'])
  const cold = during(even(4), 4, 14)
  assert.deepEqual(cold.seen, ['hello'])
  assert.ok(cold.up > 8, 'its foot is up')
  assert.deepEqual(during(even(28, { ground: rock(42) }), 28, 6).seen, ['dance'])
  for (const s of [even(24), even(4), even(28, { ground: rock(42) })]) assert.deepEqual(during(s, 20, 14, true).seen, [], 'none of it when less motion is wished for')
})

test('ember: the wave that froze goes on when the warmth comes', () => {
  const k = kin('young', 4)
  go(k, even(4), 13)
  assert.equal(scene(k), 'hello')
  const h = () => Math.max(...(k.p as { feet: { h: number }[] }).feet.map((f) => f.h))
  const quiet: number[] = []
  for (let i = 0; i < 60; i++) go(k, even(4), 1 / 60), quiet.push(h())
  warmthOf(k).t.fill(24)
  const lively: number[] = []
  go(k, even(24), 0.6)
  for (let i = 0; i < 50; i++) go(k, even(24), 1 / 60), lively.push(h())
  const span = (a: number[]) => Math.max(...a) - Math.min(...a)
  assert.ok(span(quiet) < 0.5 && span(lively) > 1.5, `${span(quiet).toFixed(2)}, ${span(lively).toFixed(2)}`)
})

test('ember: warm air wavers over it only when it is really hot, and it never sparks', () => {
  const free = (c: number) => {
    const k = kin('young', c)
    const { px, w, h } = kinPixels(k)
    let n = 0
    // The wavering air is the only thing about it that can be seen through.
    for (let i = 0; i < w * h; i++) if (px[i] >>> 24 === 0x70) n++
    return n
  }
  assert.equal(free(30), 0)
  assert.equal(free(35), 0)
  assert.ok(free(39) > 5)
})

test('ember: its parts and joins are whole, and size changes them by the laws of surface and bulk', () => {
  const [a, b] = [lizard(1), lizard(2)]
  assert.equal(a.parts.length, 14)
  assert.ok(Math.abs(b.parts[5].holds / a.parts[5].holds - 8) < 1e-9 && Math.abs(b.parts[5].skin / a.parts[5].skin - 4) < 1e-9)
  for (const [i, j, w] of a.joins) assert.ok(i !== j && a.parts[i] && a.parts[j] && w > 0)
})

// ---- what it looks like ----
test('ember: going away from us its tail lies in the middle of its rump in every frame, and swings to both sides', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (const v of [0, 45, 95, 165]) {
      let left = 0
      let right = 0
      let frames = 0
      const up = -Math.PI / 2
      dyed(stage, () => [PART.tail, PART.tip], up, v ? 3 : 1.5, (t) => ({ y: -v * t, vy: -v }), (k, seen, t) => {
        if (t < 0.8) return
        frames++
        const mid = k.frames.rump.o[0]
        const here = seen.filter(([x]) => Math.abs(x + 0.5 - mid) <= 3)
        assert.ok(here.length >= 8, `${stage} at ${v} px/s, ${t.toFixed(2)} s: ${here.length} px of its tail in the middle`)
        const low = Math.max(...seen.map(([, y]) => y))
        const tip = seen.filter(([, y]) => y > low - 3)
        const x = tip.reduce((n, [q]) => n + q + 0.5, 0) / tip.length - mid
        if (x < -1) left++
        if (x > 1) right++
      })
      if (v) assert.ok(left > frames * 0.15 && right > frames * 0.15, `${stage} at ${v} px/s: ${left} left and ${right} right of ${frames}`)
    }
})

test('ember: in the cold its sail is still a fan with points, at least 60 percent as wide as when it is open', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (const facing of [0, Math.PI]) {
      const fan = (c: number, lit: number) => {
        const s = even(c, { sun: { lit, beam: 0 } })
        const k = kin(stage, c, facing, s)
        go(k, s, 3, 'stand', false, facing)
        const { px, w, h, ox, oy } = kinPixels(k, true)
        const { sail } = k.o as { sail: { o: ArrayLike<number> } }
        const r = { small: 21, young: 31, grown: 43 }[stage]
        const row = Math.round(sail.o[1] - r * 0.42) + oy
        let x0 = w
        let x1 = 0
        const top: number[] = []
        for (let x = 0; x < w; x++)
          for (let y = 0; y <= Math.min(row, h - 1); y++) if (px[y * w + x] >>> 24 > 200) {
            x0 = Math.min(x0, x)
            x1 = Math.max(x1, x)
            top.push(y)
            break
          }
        assert.ok(x1 > x0 && ox > 0)
        // A point is a column that stands higher than what is two and three beside it.
        let points = 0
        for (let i = 0; i < top.length; i++) {
          const beside = (d: number) => Math.max(top[i + d] ?? 99, top[i + 2 * d] ?? 99)
          if (top[i] < beside(1) - 0.5 && top[i] < beside(-1) - 0.5 && top[i] <= (top[i - 1] ?? 99) && top[i] < (top[i + 1] ?? 99) + 0.5 && top[i] !== top[i + 1]) points++
        }
        return { wide: x1 - x0 + 1, points }
      }
      const cold = fan(4, 0)
      const wide = fan(22, 1)
      assert.ok(cold.wide >= wide.wide * 0.6, `${stage} at ${facing}: ${cold.wide} px of ${wide.wide}`)
      assert.ok(cold.points >= 4, `${stage} at ${facing}: ${cold.points} points`)
    }
})

test('ember: in one even cold its legs and its face are still a tone apart from its back', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (const facing of [0, Math.PI]) {
      const s = even(4)
      const k = kin(stage, 4, facing, s)
      go(k, s, 2, 'stand', false, facing)
      const { px, w, ox, oy } = kinPixels(k, true)
      // The light of the commonest colour there, without its outline.
      const tone = (x: number, y: number, r: number) => {
        const n = new Map<number, number>()
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          const c = px[(Math.round(y) + oy + j) * w + Math.round(x) + ox + i]
          if (c >>> 24 > 200 && light(c) > 36) n.set(c, (n.get(c) ?? 0) + 1)
        }
        return light([...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0)
      }
      const { mid, head } = k.frames
      const up = (f: typeof mid, u: number, a = 0) => [f.o[0] + f.U[0] * u + f.F[0] * a, f.o[1] + f.U[1] * u + f.F[1] * a] as const
      const size = { small: 0.7, young: 1, grown: 1.35 }[stage]
      const back = tone(...up(mid, 4.5 * size), 2)
      const face = tone(...up(head, 4 * size), 2)
      const feet = (k.p as unknown as { feet: { x: number; y: number }[] }).feet
      const legs = Math.max(...feet.map((q) => tone(q.x - k.x, q.y - k.y - 4 * size, 1)))
      assert.ok(face > back + 14 && legs > back + 14, `${stage} at ${facing}: back ${back.toFixed(0)}, face ${face.toFixed(0)}, legs ${legs.toFixed(0)}`)
    }
})

test('ember: the arm that waves is a short one, and its hand is two px and more from its eyes', () => {
  for (const stage of ['small', 'young', 'grown'] as const) {
    const size = { small: 0.7, young: 1, grown: 1.35 }[stage]
    for (let h = 0; h < 16; h++) {
      const facing = (h * Math.PI) / 8
      let waves = 0
      const up = (k: Kin) => {
        const { feet } = k.p as unknown as { feet: { h: number }[] }
        return feet[3].h > feet[1].h ? 3 : 1
      }
      dyed(stage, (k) => [PART.foot + up(k)], facing, 2.4, () => ({ act: 'ask' }), (k, seen) => {
        const { feet } = k.p as unknown as { feet: { h: number }[] }
        if (feet[up(k)].h < 11.5 * size || !seen.length) return
        waves++
        const top = Math.min(...seen.map(([, y]) => y))
        const { seen: eyes } = k.o as { seen: { x: number; y: number; w: number; h: number }[] }
        for (const e of eyes) for (const [x, y] of seen) {
          const d = Math.max(e.x - x - 1, x - (e.x + e.w), e.y - y - 1, y - (e.y + e.h))
          assert.ok(d >= (y < top + 4 * size ? 2 : 0), `${stage} at heading ${h}: ${d} px from an eye`)
        }
        assert.ok(top > k.frames.head.o[1] - 10.5 * size - 3.5, `${stage} at heading ${h}: it reaches ${(k.frames.head.o[1] - top).toFixed(0)} px over the middle of its head`)
      })
      assert.ok(waves > 10 || Math.sin(facing) < -0.3, `${stage} at heading ${h}: it does wave`)
    }
  }
})

test('ember: sitting, its rump is on the ground and its head is up', () => {
  for (const stage of ['small', 'young', 'grown'] as const) {
    const k = kin(stage, 24)
    const stands = kin(stage, 24)
    act(k, even(24), 2, { act: 'sit' })
    act(stands, even(24), 2)
    const low = (q: Kin) => q.frames.rump.o[1]
    assert.ok(low(k) > low(stands) + 1, `${stage}: its rump goes down`)
    assert.ok(k.frames.head.o[1] <= stands.frames.head.o[1] + 0.5, `${stage}: its head does not`)
  }
})

// ---- touching ----
/**
 * By how much a kin is lighter than another in the same pose, on its right and on its left: the mean over the pixels that
 * differ, seen from in front.
 */
const lighter = (a: Kin, b: Kin) => {
  const { px, w, ox } = kinPixels(a, true)
  const p = px.slice()
  const q = kinPixels(b, true).px
  const n = [0, 0]
  const l = [0, 0]
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) {
    // Looking at us, its right is at our left.
    const side = (i % w) - ox < a.frames.mid.o[0] ? 0 : 1
    n[side]++
    l[side] += light(p[i]) - light(q[i])
  }
  return l.map((v, i) => (n[i] > 12 ? v / n[i] : 0))
}
const leans = (stage: Stage, warm: number, on: number, way: number, secs: number) => {
  const facing = Math.PI / 2
  const s = even(warm, { ground: { surfaceC: warm, rockC: on } } as Over)
  s.ground.rockWas = on
  const k = kin(stage, warm, facing, s)
  const stone: Rock = newRock(s)
  const e0 = heatOf(warmthOf(k)) - heatIn(warmthOf(k))
  const r0 = heatOf(stone.heat) - heatIn(stone.heat)
  act(k, s, secs, { facing, touch: [{ on: stone, way: facing + way }] })
  k.blink = 0
  assert.ok(Math.abs(heatOf(warmthOf(k)) - heatIn(warmthOf(k)) - e0) < 1e-3 * Math.abs(heatOf(warmthOf(k))), 'its own joules')
  assert.ok(Math.abs(heatOf(stone.heat) - heatIn(stone.heat) - r0) < 1e-3 * Math.abs(heatOf(stone.heat)), 'the joules of the rock')
  return { k, stone }
}

test('ember: leaning on a cold rock that side of it grows darker first, and the rock gets the heat', () => {
  const R = Math.PI / 2
  for (const stage of ['small', 'young', 'grown'] as const) {
    const right = leans(stage, 27, 6, R, 12)
    const left = leans(stage, 27, 6, -R, 12)
    const [r, l] = lighter(right.k, left.k)
    assert.ok(r < -8, `${stage}: its right is ${r.toFixed(0)} darker with the rock there than with it at its left`)
    assert.ok(l > 8, `${stage}: its left is ${l.toFixed(0)} lighter`)
    assert.ok(right.stone.heat.t[0] > 6.2, 'the rock is warmer')
    // The longer the darker, and never lighter.
    assert.ok(lighter(leans(stage, 27, 6, R, 30).k, right.k)[0] < 0, 'longer is darker')
    // A warm rock does the opposite.
    const [wr, wl] = lighter(leans(stage, 14, 34, R, 12).k, leans(stage, 14, 34, -R, 12).k)
    assert.ok(wr > 3 && wl < -3, `${stage}, warm rock: ${wr.toFixed(0)}, ${wl.toFixed(0)}`)
  }
})

test('ember: up on a rock it is warmed as on the ground, and in a leap over it not at all', () => {
  for (const act_ of ['stand', 'lie'] as Act[]) {
    const hot = even(8, { ground: rock(33) })
    const [low, high, over] = [0, 14, 0].map((floor, i) => {
      const k = kin('young', 8, 0.8, even(8))
      act(k, hot, 10, i < 2 ? { act: act_, z: floor, floor } : { act: act_, z: 14, floor: 0 })
      return k
    })
    for (let i = 0; i < 14; i++) assert.ok(Math.abs(warmthOf(low).t[i] - warmthOf(high).t[i]) < 0.3, `${act_}, part ${i}`)
    assert.ok(at(low, 'foot') > 14 && warmthOf(high).flows.ground > 100)
    assert.ok(Math.abs(warmthOf(over).flows.ground) < 1e-6, 'nothing comes out of the ground while it is in the air')
  }
})

// ---- which way each thing goes ----
test('ember: more of a thing never shows as less of it', () => {
  const after = (sense: KinSense, warm = 16, what: Act = 'stand', secs = 8) => {
    const k = kin('young', warm, 0.8, sense)
    go(k, sense, secs, what)
    return k
  }
  const goes = (name: string, list: number[], way: 1 | -1, least: number) => {
    for (let i = 1; i < list.length; i++) assert.ok((list[i] - list[i - 1]) * way >= -1e-6, `${name}: ${list.map((v) => v.toFixed(2))}`)
    assert.ok((list[list.length - 1] - list[0]) * way > least, `${name}: ${list.map((v) => v.toFixed(2))}`)
  }
  goes('warmer rock, warmer belly', [2, 8, 14, 20, 26, 32].map((c) => at(after(even(14, { ground: rock(c) }), 16, 'lie'), 'belly')), 1, 8)
  goes('more wind, colder sail', [0.2, 1, 3, 6, 10].map((v) => at(after(even(4, { wind: () => ({ x: v, y: 0 }) }), 25), 'middle')), -1, 2)
  goes('more Sun, warmer sail', [0, 200, 400, 600, 800].map((beam) => at(after(calmSense({ airC: 12, sun: { bearing: 180, height: 50, lit: beam ? 1 : 0, beam } }), 12), 'middle')), 1, 2)
  goes('deeper cold water, colder kin', [0, 0.05, 0.1, 0.2, 0.4].map((depth) => mean(after(even(14, depth ? { water: { depth, tempC: 8 } } : {}), 25))), -1, 2)
  goes('warmer all over, lighter to the eye', [2, 8, 14, 20, 26, 32].map((c) => {
    const { px } = kinPixels(kin('young', c, 0.8, open(c)), true)
    let n = 0
    let l = 0
    for (const p of px) if (p >>> 24 > 200) (n++, (l += light(p)))
    return l / n
  }), 1, 40)
})

test('ember: so many game minutes give the numbers of its body, step by step or fast', () => {
  // One second is one game minute, unless the clock runs faster: the same minutes, the same warmth.
  const lives = (rate: number, secs: number) => {
    const s = { ...even(5, { ground: rock(28) }), rate }
    const k = kin('young', 5)
    // It lies down first, and no time goes by.
    act(k, { ...s, rate: 0 }, 1.5, { act: 'lie' })
    act(k, s, secs, { act: 'lie' })
    return k
  }
  const a = lives(1, 20)
  const b = lives(5, 4)
  for (let i = 0; i < 14; i++) assert.ok(Math.abs(warmthOf(a).t[i] - warmthOf(b).t[i]) < 1.2, `part ${i}: ${warmthOf(a).t[i].toFixed(1)}, ${warmthOf(b).t[i].toFixed(1)}`)
  assert.ok(mean(a) > 10 && mean(a) < 26, `after 20 minutes on warm rock: ${mean(a).toFixed(1)} C`)
})

test('ember: what is told of it is true of it', () => {
  const said = FAMILIES.ember.late.join(' ')
  assert.match(said, /that side of it grows darker first/)
  assert.doesNotMatch(said, /[\u2013\u2014]/)
  assert.doesNotMatch(said, /Every bit came from the Sun or the ground/)
})
