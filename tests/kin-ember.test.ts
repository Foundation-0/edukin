import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HAND_C, heatStep, lizard, paceOf, PART, STEP_C, STEPS, warmthOf } from '../src/kin/families/ember'
import { calmSense, kinPixels, newKin, stepKin, type Act, type Kin, type KinSense, type Stage } from '../src/kin/index'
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

test('ember: with less motion the picture is where the warmth belongs at once, and stands still', () => {
  const warm = even(6, { ground: rock(31) })
  const long = kin('young', 6)
  go(long, warm, 240, 'stand')
  const k = kin('young', 6)
  go(k, warm, 3, 'stand', true)
  for (let i = 0; i < 14; i++) assert.ok(Math.abs(warmthOf(k).t[i] - warmthOf(long).t[i]) < 1.5, `part ${i}`)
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
