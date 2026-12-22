import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calmSense, kinPixels, newKin, senseOf, stepKin, STAGES, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { SIDES } from '../src/kin/plans/hare'
import { valleyWorld } from '../src/kin/sense-valley'
import { BAND, bandsFor, bandsUp, type Sock } from '../src/physics/sock'
import { specimensOf } from '../src/living/specimens'

interface EarAt {
  sock: Sock
  hoop: number[]
  line: Float64Array
  felt: { x: number; y: number }
}
const ears = (k: Kin) => (k.o as { ears: EarAt[] }).ears
/** The wind as it is over a meadow: slower near the ground. `v` at 2 m, m/s, going to the angle `a` on the map. */
const meadow = (v: number, a = 0) => calmSense({ wind: (z) => ({ x: v * Math.cos(a) * (z / 2) ** 0.28, y: v * Math.sin(a) * (z / 2) ** 0.28 }) })
const stand = (k: Kin, sense: KinSense, secs: number, facing: number, more: Partial<Intent> = {}) => {
  for (let i = 0; i < secs * 60; i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, ...more }, sense)
}
const born = (stage: Stage, facing: number, sense: KinSense = meadow(0), more: Partial<Intent> = {}) => newKin('gale', stage, 3, undefined, { facing, ...more }, sense)
const BANDS = { small: 3, young: 4, grown: 5 }

test('gale: each ear shows the wind at its own hoop, one band for each 3 knots', () => {
  for (const stage of STAGES)
    for (const v of [0, 2.5, 4.9, 7, 14]) {
      const sense = meadow(v, 0.4)
      const k = born(stage, 0.8)
      stand(k, sense, 6, 0.8)
      for (const e of ears(k)) {
        // From the ground to the hoop, metres, from the place on the paper.
        const high = (-e.hoop[1] * Math.sqrt(1 - 0.45 * 0.45) + e.hoop[2] * 0.45) / 60
        const w = sense.wind(high)
        assert.ok(Math.abs(Math.hypot(e.felt.x, e.felt.y) - Math.hypot(w.x, w.y)) < 0.02, `it reads the air at ${high.toFixed(2)} m`)
        const want = bandsFor(Math.hypot(w.x, w.y), BANDS[stage])
        assert.equal(e.sock.bands.length, BANDS[stage])
        assert.ok(Math.abs(bandsUp(e.sock) - want) < 0.12, `${stage} at ${v} m/s: ${bandsUp(e.sock).toFixed(2)} bands, the wind says ${want.toFixed(2)}`)
      }
    }
})

const isBand = (c: number) => {
  const r = c & 255
  const g = (c >> 8) & 255
  const b = (c >> 16) & 255
  return r > 200 && g > 120 && b < 100 && r - b > 120
}
test('gale: on the picture the bands lie where the wind goes, whichever way it faces', () => {
  for (const facing of [0.7, Math.PI / 2, 2.4, Math.PI, -2.2, -0.8])
    for (const to of [0, Math.PI]) {
      const k = born('grown', facing)
      stand(k, meadow(12, to), 6, facing)
      const p = kinPixels(k, true)
      let sum = 0
      let n = 0
      for (let i = 0; i < p.px.length; i++) if (isBand(p.px[i])) (sum += (i % p.w) - p.ox), n++
      const from = (ears(k)[0].hoop[0] + ears(k)[1].hoop[0]) / 2
      assert.ok(n > 60, 'the honey bands are seen')
      assert.ok((sum / n - from) * Math.cos(to) > 6, `facing ${facing.toFixed(1)}, wind to ${to ? 'the west' : 'the east'}: ${(sum / n - from).toFixed(1)}`)
    }
})

test('gale: in still air both ears hang straight down', () => {
  const k = born('young', 2)
  stand(k, meadow(0), 4, 2)
  for (const e of ears(k)) {
    const n = e.line.length
    assert.ok(Math.abs(e.line[n - 3] - e.line[0]) < 1.5)
    assert.ok(e.line[n - 2] - e.line[1] > 14)
  }
})

test('gale: wind to us or away from us makes the ears look short, as it does with a flag', () => {
  const across = (a: number) => {
    const k = born('grown', 2.2)
    stand(k, meadow(14, a), 5, 2.2)
    const { line } = ears(k)[0]
    return Math.hypot(line[15] - line[0], line[16] - line[1])
  }
  assert.ok(across(0) > 24)
  assert.ok(across(Math.PI / 2) < across(0) * 0.55)
  assert.ok(across(-Math.PI / 2) < across(0) * 0.55)
})

test('gale: grown up, its ears are higher and stand in faster air', () => {
  const read = (stage: Stage) => {
    const k = born(stage, 0.8)
    stand(k, meadow(4.4), 6, 0.8)
    return Math.max(...ears(k).map((e) => bandsUp(e.sock)))
  }
  assert.ok(read('young') > read('small') + 0.1)
  assert.ok(read('grown') > read('young') + 0.2)
})

test('gale: rising air tips the ears up', () => {
  const tip = (rise: number) => {
    const k = born('young', 0.8)
    stand(k, calmSense({ wind: () => ({ x: 1.7, y: 0 }), rise: () => rise }), 5, 0.8)
    return ears(k)[0].line[4] - ears(k)[0].line[1]
  }
  assert.ok(tip(0.6) < tip(0) - 0.8)
})

test('gale: beside a real rock of the valley one ear hangs while the other streams', () => {
  const clock = { minute: 0, sim: 0 }
  const world = valleyWorld(7, clock)
  let best = 0
  let at = ''
  const rocks = specimensOf('valley').filter((s) => s.kind === 'rock')
  for (const day of [100, 130, 200])
    for (const r of rocks) {
      clock.minute = day * 1440 + 780
      for (let i = 0; i < 24; i++) {
        const x = r.x + Math.cos(i * 0.262) * ((r.block?.rx ?? 10) + 8)
        const y = r.y + Math.sin(i * 0.262) * ((r.block?.rx ?? 10) + 8)
        const s = senseOf(world, { x, y })
        const l = s.wind(0.8, -10, 0)
        const m = s.wind(0.8, 10, 0)
        const d = Math.abs(bandsFor(Math.hypot(l.x, l.y), 5) - bandsFor(Math.hypot(m.x, m.y), 5))
        if (d <= best) continue
        const k = born('grown', Math.PI / 2, s, { x, y })
        // It sways a little as it stands, and at the very edge of a shelter a pixel is much: so it has a second to agree.
        let a = 0
        let b = 0
        let off = 9
        for (let n = 0; n < 360 && (n < 240 || off > 0.2); n++) {
          stepKin(k, 1 / 60, { x, y, vx: 0, vy: 0, facing: Math.PI / 2 }, s)
          ;[a, b] = ears(k).map((e) => bandsUp(e.sock))
          off = Math.max(...ears(k).map((e) => Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 5))))
        }
        assert.ok(off < 0.2, `each tells its own air: ${off.toFixed(2)} bands off`)
        best = Math.abs(a - b)
        at = `${x.toFixed()}, ${y.toFixed()} on day ${day}`
      }
    }
  console.log(`# one ear ${best.toFixed(1)} bands over the other at ${at}`)
  assert.ok(best > 0.8, `the most is ${best.toFixed(2)} bands apart, at ${at}`)
})

test('gale: running fills its ears, and when it stops they tell the wind again', () => {
  const k = born('young', 0)
  let x = 0
  for (let i = 0; i < 180; i++) stepKin(k, 1 / 60, { x: (x += 160 / 60), y: 0, vx: 160, vy: 0 }, meadow(0))
  for (const e of ears(k)) {
    assert.ok(bandsUp(e.sock) > 1.2, 'its own way through the air')
    assert.ok(e.line[3] < e.line[0] - 2, 'back over its shoulders')
  }
  for (let i = 0; i < 150; i++) stepKin(k, 1 / 60, { x, y: 0, vx: 0, vy: 0 }, meadow(0))
  for (const e of ears(k)) assert.ok(bandsUp(e.sock) < 0.1)
})

test('gale: with its ears folded away it gives no answer: the picture is the same in any wind', () => {
  for (const stage of STAGES)
    for (const facing of [0.7, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const film = (s: KinSense) => {
        const k = born(stage, facing, s, { tuck: true })
        stand(k, s, 3, facing, { tuck: true })
        const { px } = kinPixels(k, true)
        return px.slice()
      }
      const a = film(meadow(1))
      const b = film(meadow(12, 2))
      assert.ok(a.every((v, i) => v === b[i]), `${stage} at ${facing.toFixed(1)}`)
    }
  // Tied away while the wind blows, they come to lie as they would in any other.
  const tied = (v: number) => {
    const k = born('grown', 0.8, meadow(v))
    stand(k, meadow(v), 1, 0.8)
    stand(k, meadow(v), 3, 0.8, { act: 'ask' })
    return ears(k).flatMap((e) => [...e.line])
  }
  const [low, hard] = [tied(1), tied(12)]
  low.forEach((v, i) => i % 3 < 2 && assert.ok(Math.abs(v - hard[i]) < 1.6, `${v.toFixed(1)} and ${hard[i].toFixed(1)}`))
  // Let go again, they fill.
  const k = born('young', 0.7, meadow(6), { tuck: true })
  stand(k, meadow(6), 2, 0.7, { tuck: true })
  assert.ok(bandsUp(ears(k)[0].sock) < 0.05)
  stand(k, meadow(6), 3, 0.7)
  assert.ok(bandsUp(ears(k)[0].sock) > 2)
})

test('gale: when less motion is wished for the reading is there at once, and the same', () => {
  const s = meadow(5, 0.5)
  const a = born('grown', 0.8)
  stand(a, s, 7, 0.8)
  const b = born('grown', 0.8)
  stand(b, s, 0.05, 0.8, { still: true })
  for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(bandsUp(ears(a)[i].sock) - bandsUp(ears(b)[i].sock)) < 0.1)
    for (let j = 0; j < 5; j++) assert.ok(Math.abs(ears(a)[i].sock.bands[j].x - ears(b)[i].sock.bands[j].x) < 0.12)
  }
})

test('gale: its joke is rare and comes only in air that lifts no band, and the other ear goes on telling the truth', () => {
  const most = (v: number, more: Partial<Intent> = {}) => {
    const k = born('young', 0.8, meadow(v))
    let over = 0
    let up = 0
    let off = 0
    for (let i = 0; i < 15 * 60; i++) {
      stand(k, meadow(v), 1 / 60, 0.8, more)
      const j = (k.o as { joke: { over: number; ear: number } }).joke
      over = Math.max(over, j.over)
      if (j.over > 0.5) {
        const mine = ears(k)[j.ear].line
        const e = ears(k)[1 - j.ear]
        up = Math.max(up, mine[1] - mine[mine.length - 2])
        off = Math.max(off, Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 4)))
      }
    }
    return { over, up, off }
  }
  const calm = most(1)
  assert.ok(calm.over > 0.9, 'an ear falls over its nose')
  assert.ok(calm.up > 10, 'and is blown up into the air')
  assert.ok(calm.off < 0.25, `the other ear: ${calm.off.toFixed(2)}`)
  assert.equal(most(9).over, 0, 'not when there is a wind to read')
  assert.equal(most(2.4).over, 0, 'nor when there is a light one')
  assert.equal(most(1, { still: true }).over, 0)
})

test('gale: it hops: hind feet together, and off the ground with all four when it is fast', () => {
  const k = born('grown', 0)
  let x = 0
  let flying = 0
  let apart = 0
  let n = 0
  let ahead = 0
  for (let i = 0; i < 240; i++) {
    stepKin(k, 1 / 60, { x: (x += 170 / 60), y: 0, vx: 170, vy: 0 }, calmSense())
    if (i < 60) continue
    const f = k.design.plan.feet(k)
    n++
    if (f.every((a) => a.swing)) flying++
    if (f[0].swing !== f[2].swing) apart++
    if (Math.max(f[0].x, f[2].x) > Math.max(f[1].x, f[3].x)) ahead++
  }
  assert.equal(SIDES.length, 4)
  assert.ok(flying / n > 0.12, `in the air ${flying} of ${n}`)
  assert.ok(apart / n < 0.2, `hind feet apart ${apart} of ${n}`)
  assert.ok(ahead > 10, 'its hind feet swing past the fore feet')
})

test('gale: one band is 3 knots', () => assert.ok(Math.abs(BAND * 3.6 - 5.556) < 0.01))

test('gale: no ear hangs before an eye, whichever way it faces and wherever the wind goes', () => {
  let hidden = 0
  let looks = 0
  for (const stage of STAGES)
    for (const facing of [0, 0.5, 0.8, 1.2, Math.PI / 2, 2, 2.35, 2.7, Math.PI])
      for (const [v, a] of [[0, 0], [2, 0], [3.5, 0], [5, 0], [8, 0], [2, Math.PI], [3.5, Math.PI], [5, Math.PI], [8, Math.PI], [5, 1.6], [5, -1.6]]) {
        const k = born(stage, facing, meadow(v, a))
        stand(k, meadow(v, a), 3, facing)
        k.blink = 0
        const p = kinPixels(k, true)
        for (const e of (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen) {
          looks++
          // The dark of the eye must be seen along its middle row.
          let dark = 0
          for (let i = 0; i < e.w; i++) if (((p.px[(e.y + 3 + p.oy) * p.w + e.x + i + p.ox] >> 8) & 255) < 60) dark++
          if (dark < Math.min(3, e.w)) hidden++
        }
      }
  console.log(`# ${hidden} of ${looks} eyes are partly behind an ear`)
  assert.ok(hidden / looks < 0.04, `${hidden} of ${looks}`)
})

test('gale: when it asks, its ears are tied under its chin and no down flies: the wind is a riddle', () => {
  const k = born('grown', 0.8, meadow(7))
  stand(k, meadow(7), 2, 0.8)
  assert.ok(bandsUp(ears(k)[0].sock) > 2)
  stand(k, meadow(7), 2, 0.8, { act: 'ask' })
  for (const e of ears(k)) assert.ok(bandsUp(e.sock) < 0.05)
  assert.equal((k.o as { downs: unknown[] }).downs.length, 0)
})

test('gale: down that comes loose goes where the wind goes, and as fast as the air of the picture', () => {
  const k = born('young', 0.8, meadow(5, Math.PI))
  stand(k, meadow(5, Math.PI), 0.6, 0.8, { act: 'shake' })
  const { downs } = k.o as { downs: { x: number; h: number }[] }
  assert.ok(downs.length > 2, `${downs.length} bits of down`)
  const d = downs[downs.length - 1]
  const x = d.x
  const h = d.h
  stand(k, meadow(5, Math.PI), 0.2, 0.8, { act: 'shake' })
  const v = (x - d.x) / 0.2
  const w = Math.abs(meadow(5, Math.PI).wind(h / 60).x) * 24
  assert.ok(Math.abs(v - w) < w * 0.2, `${v.toFixed(0)} px a second, the air ${w.toFixed(0)}`)
})

test('gale: the stowaway: only two ears over the rail, then eyes, then all of its face', () => {
  const RAIL = 16
  const row = -Math.round(RAIL * Math.sqrt(1 - 0.45 * 0.45))
  const see = (up: number, v = 0.2) => {
    const k = born('young', Math.PI / 2, meadow(v), { peek: { rail: RAIL, up } })
    stand(k, meadow(v), 2, Math.PI / 2, { peek: { rail: RAIL, up } })
    k.blink = 0
    const p = kinPixels(k, true)
    let blue = 0
    let eyes = 0
    let under = 0
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const c = p.px[y * p.w + x]
        if (!c) continue
        const [r, g, b] = [c & 255, (c >> 8) & 255, (c >> 16) & 255]
        if (b > r + 20) blue++
        if (r === 0x24 && g === 0x1c && b === 0x2c) eyes++
        if (y - p.oy > row + 1 && b > r + 20 && Math.abs(x - p.ox) < 5) under++
      }
    return { blue, eyes, under, k }
  }
  const none = see(0)
  const some = see(0.5)
  const all = see(1)
  assert.equal(none.eyes, 0, 'no eye is seen')
  assert.ok(some.eyes > 20, `two eyes over the rail: ${some.eyes}`)
  assert.ok(all.blue > some.blue && some.blue > none.blue)
  for (const s of [none, some, all]) assert.equal(s.under, 0, 'nothing of its body below the rail')
  // The two on the rail show the wind from the first minute.
  const { k } = see(0, 5)
  for (const e of ears(k)) assert.ok(Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 4)) < 0.2)
})

test('gale: air that rises near by: it leans to it with its nose', () => {
  const near = (x: number) => calmSense({ wind: () => ({ x: 0.5, y: 0 }), rise: (_z, dx = 0) => (dx * x > 20 ? 1 : 0) })
  const lean = (sense: KinSense) => {
    const k = born('grown', Math.PI / 2, sense)
    stand(k, sense, 4, Math.PI / 2)
    return k.frames.head.F[0]
  }
  assert.ok(lean(near(1)) > 0.15 && lean(near(-1)) < -0.15)
})

test('gale: grown, set down turned another way, all its feet come along', () => {
  const k = born('grown', 0)
  stand(k, meadow(0), 3, 2.6)
  const f = k.design.plan.feet(k)
  for (const i of [0, 2]) {
    const ahead = (f[i].x - k.x) * Math.cos(2.6) + ((f[i].y - k.y) / 0.45) * Math.sin(2.6)
    assert.ok(Math.abs(ahead) < 6, `hind foot ${ahead.toFixed(1)} px ahead`)
  }
})
